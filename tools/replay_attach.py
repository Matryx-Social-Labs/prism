"""Replay one UTC day of production articles through BOTH match paths (T-010 phase 4).

  PROD_RO_DATABASE_URL=<read-only role> uv run python -m tools.replay_attach 2026-12-09 [--concurrency 4]

It reads production only through PROD_RO_DATABASE_URL and refuses to run without it.

WHAT THIS DOES NOT TEST. Articles go one at a time, so nothing can commit between the
optimistic path's first transaction and its locked one: no membership ever has
seq > s0, _rivals is always empty, and _judge_rivals, the retry, the still-racing
ruling and the merged-target fold never run. Agreement here shows the two paths
decide alike when nothing is racing. The race handling is covered by
tests/test_optimistic_attach.py, not by this replay.

Production is read once, read-only, into the local scratch schema
(tools/scratch.build_scratch): the records alive at the day's start (founded before it,
touched in the 5 days before it or since), their members as of then, and the day's
articles. The day's articles then go through, in the order production correlated them
(event_memberships.created_at).

Both paths on one state, which never forks: for each article the optimistic path
(consumer._attach_optimistic) runs first, every one of its transactions a SAVEPOINT
inside one outer transaction that is then rolled back; then the legacy path
(consumer._attach) runs on the same state and is committed. So the next article sees
legacy's outcome only, and each comparison is of two decisions taken on identical state.

The judge is an oracle over production's stored verdicts (event_match_verdicts),
keyed by (article, record) for records copied from production and by (article,
the record's founding article) for records the replay founds: scratch ids are new,
founders are not. No model key, no network call. When any candidate of a call has no
stored verdict the call raises TimeoutError, which is what a live judge timeout raises,
so both paths take the same fallback. Every call goes through one oracle, so a miss
cannot make the paths differ unless one path asked a question the other did not.

Compared per article: the record (by founding article; "new" when the article founded
one) and the record a new one was linked to by _link_follow_up. NOT_REPRODUCED below
lists what is not as production had it; all of it is the same for both paths.
"""

from __future__ import annotations

import argparse
import asyncio
import contextvars
import os
import re
import uuid
from collections import Counter
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime

import asyncpg
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import common.db
import correlation.clustering as clustering
import correlation.consumer as consumer
from common.config import get_settings
from common.models import Article, Enrichment
from correlation.verify import Verdict
from tools import scratch
from tools._tls import require_tls

S = scratch.SCRATCH
NOT_REPRODUCED = (
    "the projection rebuild: a record founded in the replay has no CVE list",
    "the HNSW index: the gist and vector scans are exact",
    "as-of record state: title, embedding, summary, last_updated_at, merged_into and the event_entities rows "
    "are today's values, not the day's (so the 4-day windows are generous)",
    "settings: the floors and the escalate mode printed above are this process's (local env), not read from "
    "production; the verify mode is forced to confirm",
    "verdicts: confirm-mode rows only; when two production records share a founding article, the last row "
    "read per (article, founder) is the one kept",
)
DAY = "SELECT article_id FROM event_memberships WHERE created_at >= $1 AND created_at < $1 + interval '1 day'"
ALIVE = "SELECT id FROM events WHERE first_seen_at < $1 AND last_updated_at >= $1 - interval '5 days'"
MEMBERS = f"SELECT article_id FROM event_memberships WHERE created_at < $1 AND event_id IN ({ALIVE})"
ARTICLES = f"{MEMBERS} UNION {DAY}"
COLUMNS = {
    "events": "id, title, headline_by, summary, sector, occurred_at, first_seen_at, last_updated_at, embedding, "
              "projection, merged_into, image_url",
    "entities": "id, slug, name, entity_type, merged_into",
    "event_entities": scratch.COLUMNS["event_entities"],
    "article_entities": scratch.COLUMNS["article_entities"],
    "event_memberships": "id, event_id, article_id, match_type, match_score, is_survivor, created_at",
    "articles": "id, raw_item_id, clean_text, retrieval_tier, word_count, gist_embedding, created_at",
    "raw_items": "id, source_id, external_id, url, url_canonical, title, raw, relevance, published_at, "
                 "classification, image_url",
    "sources": "id, slug, name, source_type, country, language, publisher",
    "enrichments": "id, article_id, event_type, summary, occurred_at, shared_fields, lens_fields",
    "article_chunks": "id, article_id, chunk_index, text, embedding",
}
WHERE = {
    "events": f"WHERE id IN ({ALIVE})",
    # The matcher reaches an entity only through event_entities (ent_df); the consumer writes
    # an article's entity rows together with its record's.
    "entities": f"WHERE id IN (SELECT entity_id FROM event_entities WHERE event_id IN ({ALIVE}))",
    "event_entities": f"WHERE event_id IN ({ALIVE})",
    "article_entities": f"WHERE article_id IN ({MEMBERS})",
    "event_memberships": f"WHERE created_at < $1 AND event_id IN ({ALIVE})",
    "articles": f"WHERE id IN ({ARTICLES})",
    "raw_items": f"WHERE id IN (SELECT raw_item_id FROM articles WHERE id IN ({ARTICLES}))",
    "enrichments": f"WHERE article_id IN ({DAY})",
    "article_chunks": f"WHERE chunk_index = 0 AND article_id IN ({DAY})",
}
# What the consumer's writes need that build_scratch does not make: ON CONFLICT targets and lookups by id.
EXTRA = (
    f"CREATE TABLE {S}.event_links (LIKE public.event_links INCLUDING DEFAULTS)",
    f"ALTER TABLE {S}.event_links ADD CONSTRAINT uq_event_links_pair UNIQUE (from_event_id, to_event_id)",
    f"CREATE UNIQUE INDEX ON {S}.entities (slug)",
    f"CREATE UNIQUE INDEX ON {S}.event_entities (event_id, entity_id)",
    *(f"CREATE UNIQUE INDEX ON {S}.{t} (id)" for t in ("events", "entities", "articles", "raw_items", "sources")),
    f"CREATE INDEX ON {S}.raw_items ((coalesce(url_canonical, url)))",  # the URL tier's lookup
    f"CREATE INDEX ON {S}.enrichments (article_id)",
    f"CREATE INDEX ON {S}.article_chunks (article_id)",
)
VERDICTS = """
    SELECT v.article_id, v.event_id, v.noul, v.story_noul, v.lede_noul, v.lede_story_noul, f.article_id AS founder
    FROM event_match_verdicts v
    LEFT JOIN LATERAL (SELECT article_id FROM event_memberships WHERE event_id = v.event_id AND match_type = 'new_event'
                       ORDER BY created_at LIMIT 1) f ON true
    WHERE v.article_id = ANY($1::uuid[]) AND v.mode = 'confirm'
"""

LEDE_EVENT: contextvars.ContextVar = contextvars.ContextVar("lede_event", default=None)


class Oracle:
    """Production's stored answers in place of Jev. A call with any candidate it has
    no answer for raises TimeoutError, as a live judge timeout does."""

    def __init__(self, rows: list[dict], founders: dict):
        self.by_record = {(r["article_id"], r["event_id"]): r for r in rows}
        self.by_founder = {(r["article_id"], r["founder"]): r for r in rows if r["founder"] is not None}
        self.founders = founders  # scratch record -> its founding article; the replay adds to it
        self.calls = self.misses = 0

    def _row(self, article_id, event_id) -> dict | None:
        return self.by_record.get((article_id, event_id)) or self.by_founder.get((article_id, self.founders.get(event_id)))

    async def judge_story(self, *, article_id, block, candidates, blocks, follows=True):
        asked = [c for c in candidates if c.event_id in blocks]  # verify.judge_story's own rule
        if not asked:
            return [], "", 0.0
        self.calls += 1
        rows = [self._row(article_id, c.event_id) for c in asked]
        if any(r is None for r in rows):
            self.misses += 1
            raise TimeoutError("oracle: no stored verdict")
        return [Verdict(c, r["noul"], r["story_noul"] if follows else None) for c, r in zip(asked, rows, strict=True)], \
            "oracle", 0.0

    async def judge_ledes(self, *, article_id, report, record):
        self.calls += 1
        r = self._row(article_id, LEDE_EVENT.get())
        if r is None or r["lede_noul"] is None:
            self.misses += 1
            raise TimeoutError("oracle: no stored second reading")
        return r["lede_noul"], r["lede_story_noul"], "oracle", 0.0


async def _noop(*_a, **_k) -> None:
    return None


def install(oracle: Oracle, set_=setattr) -> None:
    """The oracle where both paths call the judge (`set_` is monkeypatch.setattr in a test)."""
    real_lede_blocks = clustering.lede_blocks

    async def lede_blocks(session, block, article_id, event_id):
        LEDE_EVENT.set(event_id)  # per task: judge_ledes is told only the texts
        return await real_lede_blocks(session, block, article_id, event_id)

    set_(clustering, "judge_story", oracle.judge_story)
    set_(consumer, "judge_story", oracle.judge_story)
    set_(clustering, "judge_ledes", oracle.judge_ledes)
    set_(clustering, "lede_blocks", lede_blocks)
    set_(consumer, "_record_match_lock", _noop)  # lock timings go to Redis; not what is measured here


@dataclass(frozen=True)
class Outcome:
    record: str  # "new", or the founding article of the record joined; "error: ..." when the path raised
    follow: str | None  # the founding article of the record a new one was linked to
    misses: int = 0  # oracle misses during this path's decision


def differs(legacy: Outcome, optimistic: Outcome) -> str | None:
    """None when the paths agree; else what differs and the reason category."""
    what = [k for k in ("record", "follow") if getattr(legacy, k) != getattr(optimistic, k)]
    if not what:
        return None
    if legacy.record.startswith("error") or optimistic.record.startswith("error"):
        cause = "a path raised"
    elif legacy.misses != optimistic.misses:
        cause = "oracle miss on one path only (tool artefact)"
    else:
        cause = "unexplained (read it)"
    return f"{'+'.join(what)}: {cause}"


async def _follow(conn, event_id) -> uuid.UUID | None:
    return (await conn.execute(
        text("SELECT CASE WHEN from_event_id = :e THEN to_event_id ELSE from_event_id END AS other FROM event_links "
             "WHERE :e IN (from_event_id, to_event_id) AND method = 'verified' ORDER BY created_at, other"),
        {"e": str(event_id)},
    )).scalar()  # the first row's: _link_follow_up writes one, but never raise on more


def _outcome(founders: dict, event_id, is_new: bool, follow, misses: int) -> Outcome:
    name = lambda e: str(founders.get(e, e))  # noqa: E731
    return Outcome("new" if is_new else name(event_id), name(follow) if follow else None, misses)


async def _inputs(Session, aid) -> tuple:
    async with Session() as s:
        article = await s.get(Article, aid)
        enrichment = (await s.execute(select(Enrichment).where(Enrichment.article_id == aid))).scalar_one()
    return article, enrichment, enrichment.shared_fields or {}, aid, consumer.cve_ids_of(enrichment)


async def _optimistic(engine, oracle: Oracle, args: tuple) -> Outcome:
    """Every transaction of the optimistic path is a savepoint of one outer
    transaction, rolled back after: it decides, and leaves no trace."""
    async with engine.connect() as conn:
        outer = await conn.begin()

        @asynccontextmanager
        async def savepoint_scope(statement_timeout=None):
            async with AsyncSession(bind=conn, join_transaction_mode="create_savepoint",
                                    expire_on_commit=False) as s:
                try:
                    yield s
                    await s.commit()
                except Exception:
                    await s.rollback()
                    raise

        real, consumer.session_scope = consumer.session_scope, savepoint_scope
        before = oracle.misses
        try:
            event_id, is_new = await consumer._attach_optimistic(*args)
            follow = await _follow(conn, event_id) if is_new else None
            return _outcome(oracle.founders, event_id, is_new, follow, oracle.misses - before)
        except Exception as exc:  # noqa: BLE001 — reported per article as an outcome, not swallowed
            return Outcome(f"error: {type(exc).__name__}: {str(exc)[:80]}", None, oracle.misses - before)
        finally:
            consumer.session_scope = real
            await outer.rollback()


async def _legacy(Session, oracle: Oracle, args: tuple) -> Outcome:
    """The legacy decision, committed: the state every later article sees."""
    before = oracle.misses
    async with Session() as s:
        try:
            event_id, is_new = await consumer._attach(s, *args)
            follow = await _follow(s, event_id) if is_new else None
            await s.commit()
        except Exception as exc:  # noqa: BLE001 — reported per article as an outcome, not swallowed
            await s.rollback()
            return Outcome(f"error: {type(exc).__name__}: {str(exc)[:80]}", None, oracle.misses - before)
    if is_new:
        oracle.founders[event_id] = args[3]
    return _outcome(oracle.founders, event_id, is_new, follow, oracle.misses - before)


async def _build(prod, local, day: datetime) -> dict:
    await scratch.build_scratch(prod, local, [], columns=COLUMNS, where=WHERE, arg=day)
    for stmt in EXTRA:
        await local.execute(stmt)
    founders: dict = {}
    for r in await local.fetch(f"SELECT event_id, article_id FROM {S}.event_memberships "
                               "WHERE match_type = 'new_event' ORDER BY created_at"):
        founders.setdefault(r["event_id"], r["article_id"])
    return founders


def _engine():
    url = scratch._local_url().replace("postgresql://", "postgresql+asyncpg://")
    engine = create_async_engine(url, pool_size=8, connect_args={"server_settings": {"search_path": f"{S},public"}})
    # Every session_scope() in the code under test now lands in scratch.
    common.db._engine = engine
    common.db._session_factory = async_sessionmaker(engine, expire_on_commit=False)
    return engine, common.db._session_factory


async def replay(prod, local, day: datetime, day_rows: list, verdicts: list[dict]) -> int:
    founders = await _build(prod, local, day)
    oracle = Oracle(verdicts, founders)
    install(oracle)
    engine, Session = _engine()
    calls = Counter()
    diffs, same_as_prod = [], 0
    try:
        for i, row in enumerate(day_rows, 1):
            args = await _inputs(Session, row["article_id"])
            c0 = oracle.calls
            opt = await _optimistic(engine, oracle, args)
            calls["optimistic"] += oracle.calls - c0
            c1 = oracle.calls
            leg = await _legacy(Session, oracle, args)
            calls["legacy"] += oracle.calls - c1
            for path, o in (("legacy", leg), ("optimistic", opt)):
                calls[f"{path} misses"] += o.misses
                kind = "error" if o.record.startswith("error") else "founded" if o.record == "new" else "attached"
                calls[f"{path} {kind}"] += 1
                calls[f"{path} follow-up"] += o.follow is not None
            same_as_prod += leg.record == row["prod"]
            if (why := differs(leg, opt)) is not None:
                diffs.append((row["article_id"], leg, opt, why))
            if i % 500 == 0:
                print(f"  ... {i} replayed, {len(diffs)} differ, oracle misses {oracle.misses} of {oracle.calls}",
                      flush=True)
    finally:
        await engine.dispose()
    n = len(day_rows)
    print(f"\narticles replayed: {n}")
    for path in ("legacy", "optimistic"):
        print(f"{path:10}: attached {calls[f'{path} attached']}, founded {calls[f'{path} founded']}, "
              f"errors {calls[f'{path} error']}; follow-up links {calls[f'{path} follow-up']}; "
              f"judge calls {calls[path]}, oracle misses {calls[f'{path} misses']}")
    print(f"legacy's record is production's for {same_as_prod} of {n} "
          f"(production's record today, by founding article; repairs and merges since move some)")
    print(f"differ: {len(diffs)} of {n} ({100 * len(diffs) / n:.2f}%)  "
          f"record {sum('record' in d[3] for d in diffs)}, follow-up {sum('follow' in d[3] for d in diffs)}")
    for why, k in Counter(d[3] for d in diffs).most_common():
        print(f"  {k:>5}  {why}")
    for aid, leg, opt, why in diffs:
        print(f"  {aid}  legacy {leg.record} -> {leg.follow}  |  optimistic {opt.record} -> {opt.follow}  |  {why}")
    print("\nNOT TESTED HERE: one article at a time, no membership ever has seq > s0, so the optimistic path's "
          "rivals are always empty and its rival judge, retry, still-racing ruling and merged-target fold never ran. "
          "This shows the paths agree when nothing is racing; the race handling is covered by "
          "tests/test_optimistic_attach.py.")
    print("not reproduced (the same for both paths):")
    for item in NOT_REPRODUCED:
        print(f"  - {item}")
    return calls["legacy founded"]


async def concurrent(prod, local, day: datetime, day_rows: list, verdicts: list[dict], workers: int,
                     legacy_founded: int) -> None:
    """Informational: the optimistic path alone, `workers` at once, on a fresh scratch.
    The oracle answers instantly, so the race windows are narrower than live."""
    founders = await _build(prod, local, day)
    oracle = Oracle(verdicts, founders)
    install(oracle)
    engine, Session = _engine()
    queue = list(day_rows)
    founded = 0

    async def worker():
        nonlocal founded
        while queue:
            args = await _inputs(Session, queue.pop(0)["article_id"])
            event_id, is_new = await consumer._attach_optimistic(*args)
            if is_new:
                founded += 1
                founders[event_id] = args[3]

    try:
        await asyncio.gather(*(worker() for _ in range(workers)))
    finally:
        await engine.dispose()
    print(f"\nconcurrency {workers}, optimistic only: {founded} records founded against the sequential legacy "
          f"replay's {legacy_founded}: {founded - legacy_founded} more")
    print(f"  CAVEAT: a fresh scratch from live production (another snapshot), and {oracle.misses} of "
          f"{oracle.calls} judge calls missed the oracle: a rival founded in this run was never judged against "
          "this article in production, so its judgement times out. The difference measures that miss fallback, "
          "not the algorithm.")


def _prod_ro_url() -> str:
    """The read-only role this tool was given, and nothing else: never scratch._prod_url's
    fallback to production's full-privilege URL."""
    raw = os.environ.get("PROD_RO_DATABASE_URL")
    if not raw:
        raise SystemExit("set PROD_RO_DATABASE_URL (production's read-only role); this tool reads no other URL")
    return require_tls(re.sub(r"^postgres(ql)?(\+asyncpg)?://", "postgresql://", raw))


async def main(day: datetime, workers: int | None, limit: int | None = None) -> None:
    get_settings().prism_event_verify = "confirm"
    get_settings().prism_langfuse_enabled = False
    s = get_settings()
    print(f"replay of {day:%Y-%m-%d} (UTC); verify {s.prism_event_verify}, escalate {s.prism_event_escalate}; floors: "
          f"gist-only {s.prism_event_verify_min}, proposal {s.prism_proposal_verify_min}, follow-up "
          f"{s.prism_follow_up_min}, escalate {s.prism_event_escalate_floor}/{s.prism_event_escalate_min}")
    prod = await asyncpg.connect(_prod_ro_url(), timeout=60, command_timeout=120)  # a dropped link raises
    await prod.execute("SET default_transaction_read_only = on")
    local = await asyncpg.connect(scratch._local_url(), timeout=60)
    try:
        rows = await prod.fetch(
            f"""SELECT m.article_id, m.event_id, f.article_id AS founder FROM event_memberships m
                LEFT JOIN LATERAL (SELECT article_id FROM event_memberships x WHERE x.event_id = m.event_id
                                   AND x.match_type = 'new_event' ORDER BY x.created_at LIMIT 1) f ON true
                WHERE m.article_id IN ({DAY}) ORDER BY m.created_at, m.id""", day)
        day_rows = [{"article_id": r["article_id"],
                     "prod": "new" if r["founder"] == r["article_id"] else str(r["founder"] or r["event_id"])}
                    for r in rows][:limit]
        verdicts = [dict(r) for r in await prod.fetch(VERDICTS, [r["article_id"] for r in day_rows])]
        print(f"{len(day_rows)} articles correlated that day; {len(verdicts)} stored verdicts on them")
        if not day_rows:
            return
        legacy_founded = await replay(prod, local, day, day_rows, verdicts)
        if workers:
            await concurrent(prod, local, day, day_rows, verdicts, workers, legacy_founded)
        print("\nProduction was read-only throughout.")
    finally:
        await prod.close()
        await local.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("day", type=lambda v: datetime.fromisoformat(v).replace(tzinfo=UTC), help="UTC date, YYYY-MM-DD")
    ap.add_argument("--concurrency", type=int, help="also run the optimistic path alone at this concurrency")
    ap.add_argument("--limit", type=int, help="only the day's first N articles (a smoke run)")
    a = ap.parse_args()
    asyncio.run(main(a.day, a.concurrency, a.limit))
