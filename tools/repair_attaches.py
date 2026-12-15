"""Re-judge what the fuzzy tiers attached, and move what is not the same happening.

Until PRISM_EVENT_VERIFY=confirm, the title, embedding and entity tiers attached
on their own. Measured 2026-09-29 against Jev's same-happening test, 781
attaches: entity_overlap 44%, embedding 76%, title 92% — mostly follow-ups
swept into the first record (the parents' hunger strike into the student's
death), sometimes unrelated (a cricketer's milestone into another's century).

For every such membership in the window this asks Jev, on the record's founding
headline and summary, whether the article reports the same happening and
whether it is a later development of it — the same two questions the live path
asks now. A verdict already on record for the pair, in any mode, is reused (the
live path asks the same two questions, its record block adding up to two member
headlines); the CSV says which mode each score came from.

The dry run writes nothing to the database (production's read-only role is
enough): each fresh answer is appended to .context/repair_verdicts.jsonl as it
comes, so a run that stops is resumed by running it again, and --apply loads the
file into event_match_verdicts (mode 'repair') before it moves anything.

  DATABASE_URL=<read-only> uv run python -m tools.repair_attaches --days 400 --count-only  # judge calls it would make
  DATABASE_URL=<read-only> uv run python -m tools.repair_attaches --days 400 --budget-usd 5  # dry run: CSV + 60-row sample
  python -m tools.repair_attaches --days 400 --apply --plan <dry run>.csv --budget-usd 0 --limit 120   # on the worker
  python -m tools.repair_attaches --revert-run <run>      # undo a run from the database's journal
  python -m tools.repair_attaches --print-journal <run>   # the run's journal, as JSON lines
  DATABASE_URL=<read-only> uv run python -m tools.repair_attaches --read-sample <journal>.jsonl  # 36 moves to read

--apply journals every move twice: a row in the table repair_journal, written in
the move's own transaction (so the journal survives the container the tool ran
in, and holds exactly the moves that committed), and a JSONL line (flushed
before the move commits; --journal <path> to choose the file). --revert-run
<run> undoes a run from the table, --revert <file> from the file, newest first.
--plan <csv> moves only what a dry run's CSV marked "move": with --budget-usd 0
the plan applied is the plan that was read, or nothing is. Moves are dealt across
tier and month (a fixed shuffle), so --limit N is a spread canary, not the N
oldest. A move whose re-homing the judge could not answer is rolled back, and
the run stops there (the same command resumes it). A
revert puts the article and its URL copies back in the record they left, with
the actors and image the move pruned, and redirects a record the move founded
that is left empty, and gives the record back its perspectives and lens briefs
unless they were written again since. NOT restored: the answers --apply loaded
into event_match_verdicts and those the re-homing wrote there, a follow-up link
the move made, the actors and image the article added to a record it joined, the
story placement of a record the move founded, and pages already served. A pair a
revert put back is marked in repair_journal and left alone by every later
--apply. A revert is refused when other articles have joined a record the move
founded.

--apply moves each membership judged under --detach-below: the article leaves
the record and goes back through the live matching path (correlation/consumer
._attach, which must be running in mode `confirm`), so it joins the record it
does report or founds its own — linked as a later development when Jev says so.
The article keeps the time it first arrived — its record's and its membership's,
never "now", or trending would count it as the last six hours' coverage — and the
records it touches are rebuilt in the same transaction without moving up the
feed. The record it left drops its perspectives and is queued for the ordinary
analysis pass: its briefs described the article that left (about $0.0005 a
record at glm-5.3-flash; 1,891 moves in 7 days touch ~1,500). Run --apply on the
worker: it needs production's Redis for that queue.

A founder never moves: the record is about its founding article. Idempotent: a
membership already moved or re-judged is skipped.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import json
import os
import random
import uuid
from collections import Counter
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from itertools import zip_longest
from pathlib import Path

from sqlalchemy import select, text

from common.config import get_settings
from common.db import session_scope, wait_for_xact_lock
from common.models import Article, Enrichment
from common.stream import get_redis
from correlation import clustering, consumer
from correlation.verify import Candidate, article_block, event_block, judge_story

FUZZY = ("title_time", "headline_xlang", "embedding", "entity_overlap")
MODE = "repair"
OUT = Path(".context")
VERDICTS = OUT / "repair_verdicts.jsonl"  # the dry run's answers, one JSON line each
TIMEOUT = "30s"  # production's read-only role caps every statement here anyway
SAMPLE, SEED = 60, 63  # the founder's sample: rows, and a fixed shuffle
# Jev's same-happening answer, in bands a founder can read a sample of.
BANDS = ((0.85, "same"), (0.5, "likely same"), (0.15, "likely different"), (0.0, "different"))
CONCURRENCY = 8
TOOL = "repair_attaches"
MATCH_LOCK = "correlation.match_or_create"  # correlation.merge.MATCH_OR_CREATE_LOCK's key: the live attach's lock
MOVE_TIMEOUT = "30s"  # any one statement of a move or a revert; the lock is held meanwhile, so never unbounded
# Written with the article that leaves (the analysis pass, the lens briefs): dropped with it, journalled, restored by a revert.
WRITTEN_WITH_MEMBERS = ("analysed_members", "lens_briefs", "lens_points")


def band(p: float) -> str:
    return next(name for floor, name in BANDS if p >= floor)


async def load(days: int) -> list[dict]:
    """Fuzzy-tier memberships of the window, on unmerged records, that no
    verdict has already confirmed; each with what Jev reads on both sides."""
    async with session_scope() as s:
        await s.execute(text("SET TRANSACTION READ ONLY"))
        await s.execute(text(f"SET LOCAL statement_timeout = '{TIMEOUT}'"))  # all history: 7.9 s on 2026-12-12
        rows = (
            await s.execute(
                text(
                    """
                    SELECT m.id AS membership, m.event_id, m.article_id, m.match_type, m.created_at AS attached_at,
                           e.title AS event_title, e.summary AS event_summary, e.first_seen_at,
                           src.slug AS source, src.language, ri.published_at, ri.title AS raw_title,
                           en.summary AS article_summary, en.shared_fields->>'headline' AS headline
                    FROM event_memberships m
                    JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
                    JOIN articles a ON a.id = m.article_id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    JOIN sources src ON src.id = ri.source_id
                    JOIN enrichments en ON en.article_id = a.id
                    -- url_exact too, but only where this repair already judged the pair:
                    -- a copy of the same article (one URL in two feeds) pulled the
                    -- moved one back by URL before copies moved together (2026-10-01).
                    WHERE (m.match_type = ANY(:fuzzy) OR (m.match_type = 'url_exact' AND EXISTS (
                               SELECT 1 FROM event_match_verdicts r
                               WHERE r.article_id = m.article_id AND r.event_id = m.event_id AND r.mode = :mode)))
                      AND m.created_at > now() - make_interval(days => :days)
                      AND NOT EXISTS (
                          SELECT 1 FROM event_match_verdicts v
                          WHERE v.article_id = m.article_id AND v.event_id = m.event_id AND v.noul >= :floor
                      )
                    ORDER BY m.created_at, m.id
                    """
                ),
                {"fuzzy": list(FUZZY), "days": days, "floor": get_settings().prism_event_verify_min, "mode": MODE},
            )
        ).mappings().all()
    return [dict(r) for r in rows]


def _key(r: dict) -> str:
    return f"{r['article_id']}|{r['event_id']}"


async def answered(rows: list[dict]) -> dict[str, list]:
    """The answers already on record for these memberships, in any mode (one row
    per pair, the latest answer): [same, follows, mode]."""
    if not rows:
        return {}
    async with session_scope() as s:
        found = (
            await s.execute(
                text(
                    "SELECT v.article_id, v.event_id, v.noul, v.story_noul, v.mode FROM event_match_verdicts v "
                    "JOIN unnest(CAST(:a AS uuid[]), CAST(:e AS uuid[])) AS p(article_id, event_id) "
                    "ON p.article_id = v.article_id AND p.event_id = v.event_id"
                ),
                {"a": [str(r["article_id"]) for r in rows], "e": [str(r["event_id"]) for r in rows]},
            )
        ).all()
    return {f"{a}|{e}": [n, st, mode] for a, e, n, st, mode in found}


def _lines(path: Path) -> list[dict]:
    """A JSONL file's entries. A torn LAST line (a crash mid-write) is skipped,
    and said; a torn line anywhere else is not a crash, and raises ValueError."""
    if not path.exists():
        return []
    text_ = path.read_text()
    lines = text_.splitlines()
    out = []
    for n, line in enumerate(lines, 1):
        try:
            out.append(json.loads(line))
        except json.JSONDecodeError as exc:
            if n < len(lines) or text_.endswith("\n"):
                raise ValueError(f"{path}:{n} is not a JSON line, and not the last") from exc
            print(f"  {path}: a torn last line skipped (a crash mid-write)")
    return out


_mended: set[Path] = set()


def append_line(path: Path, entry: dict) -> None:
    """One JSON line, on disk (flushed and synced) before this returns. A torn
    tail a crash left is cut first, so a torn line is only ever the last."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path not in _mended and path.exists():
        data = path.read_bytes()
        if data and not data.endswith(b"\n"):
            path.write_bytes(data[: data.rfind(b"\n") + 1])
    _mended.add(path)
    with path.open("a") as f:
        f.write(json.dumps(entry, default=str) + "\n")
        f.flush()
        os.fsync(f.fileno())


def filed() -> dict[str, list]:
    """This tool's answers kept in VERDICTS by earlier dry runs: [same, follows, mode]."""
    return {f"{v['article_id']}|{v['event_id']}": [v["same"], v["follows"], MODE] for v in _lines(VERDICTS)}


def _keep(article_id, event_id, same: float, follows: float | None, model: str) -> None:
    """One answer, on disk as it comes: a crash loses at most the line it tore."""
    append_line(VERDICTS, {"article_id": str(article_id), "event_id": str(event_id), "same": same,
                           "follows": follows, "model": model})


async def store_verdicts(rows: list[dict]) -> int:
    """Answers kept by a dry run into event_match_verdicts, never over an answer
    on record (it may be newer). Rows: article_id, event_id, noul, story_noul,
    gist_distance, model, mode. Returns how many went in."""
    if not rows:
        return 0
    async with session_scope() as s:
        return len((await s.execute(text(
            "INSERT INTO event_match_verdicts (article_id, event_id, noul, story_noul, gist_distance, model, mode) "
            "SELECT * FROM jsonb_to_recordset(CAST(:r AS jsonb)) AS r(article_id uuid, event_id uuid, noul float8, "
            "story_noul float8, gist_distance float8, model text, mode text) "
            "ON CONFLICT (article_id, event_id) DO NOTHING RETURNING 1"
        ), {"r": json.dumps(rows)})).all())


def _filed_rows() -> list[dict]:
    return [{"article_id": v["article_id"], "event_id": v["event_id"], "noul": v["same"], "story_noul": v["follows"],
             "gist_distance": None, "model": v["model"], "mode": MODE} for v in _lines(VERDICTS)]


async def judge_all(rows: list[dict], cache: dict, budget: float) -> tuple[float, int, int]:
    """Jev on every row without an answer, until `budget` (USD) is spent; each
    answer goes to the file as it comes. Returns (spent, left unasked, failed).
    The check is before each call, so up to CONCURRENCY calls can land past it."""
    todo = [r for r in rows if _key(r) not in cache]
    sem, spent, unasked, failed = asyncio.Semaphore(CONCURRENCY), [0.0], [0], [0]

    async def one(r: dict) -> None:
        block = article_block(source=r["source"], published_at=r["published_at"],
                              headline=r["headline"] or r["raw_title"], summary=r["article_summary"] or "")
        cand = Candidate(event_id=r["event_id"], distance=None)
        async with sem:
            if spent[0] >= budget:
                unasked[0] += 1
                return
            try:
                verdicts, model, cost = await judge_story(
                    article_id=r["article_id"], block=block, candidates=[cand],
                    blocks={r["event_id"]: event_block(r["event_title"], r["event_summary"], r["first_seen_at"])},
                )
            except Exception as exc:  # noqa: BLE001 — unjudged this run, asked again on the next; counted
                print(f"  unjudged {r['membership']}: {type(exc).__name__}: {str(exc)[:120]}")
                failed[0] += 1
                return
        spent[0] += cost
        cache[_key(r)] = [verdicts[0].same, verdicts[0].follows, MODE]
        _keep(r["article_id"], r["event_id"], verdicts[0].same, verdicts[0].follows, model)

    for i in range(0, len(todo), 200):
        await asyncio.gather(*(one(r) for r in todo[i : i + 200]))
        print(f"  judged {min(i + 200, len(todo))}/{len(todo)}  ${spent[0]:.3f}", flush=True)
    return spent[0], unasked[0], failed[0]


def deal(rows: list[dict], stratum: Callable[[dict], object]) -> list[dict]:
    """Every row, dealt round-robin across strata (each shuffled by SEED): any
    prefix shows every stratum, and the same rows give the same order."""
    groups: dict[str, list[dict]] = {}
    for r in rows:
        groups.setdefault(str(stratum(r)), []).append(r)
    rng = random.Random(SEED)
    lanes = [g for _, g in sorted(groups.items())]
    for g in lanes:
        rng.shuffle(g)
    return [r for hand in zip_longest(*lanes) for r in hand if r is not None]


def sample(rows: list[dict], stratum: Callable[[dict], object], path: Path) -> Path:
    """SAMPLE rows for the founder, dealt round-robin across strata (each
    shuffled by SEED): every stratum shows, and the same plan gives the same sample."""
    picked = deal(rows, stratum)[:SAMPLE]
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]) if rows else [])
        w.writeheader()
        w.writerows(picked)
    return path


def report(rows: list[dict], cache: dict, detach_below: float, partial: bool = False) -> Path | None:
    """The counts, a CSV of every judged membership and the founder's sample;
    `partial` (the budget ran out, or calls failed) marks both files' names."""
    judged = [r for r in rows if _key(r) in cache]
    if not judged:
        print("0 rows judged: no CSV written")
        return None
    by = Counter((r["match_type"], band(cache[_key(r)][0])) for r in judged)
    print(f"\n{len(rows)} fuzzy attaches in the window, {len(judged)} judged")
    print(f"{'tier':16}" + "".join(f"{name:>18}" for _, name in BANDS))
    for tier in FUZZY:
        if any(t == tier for t, _ in by):
            print(f"{tier:16}" + "".join(f"{by[(tier, name)]:>18}" for _, name in BANDS))
    moving = [r for r in judged if cache[_key(r)][0] < detach_below]
    follow = [r for r in moving if (cache[_key(r)][1] or 0) >= get_settings().prism_follow_up_min]
    print(f"\nat --detach-below {detach_below}: {len(moving)} would move, {len(follow)} of them as follow-ups of their record")
    OUT.mkdir(exist_ok=True)
    path = OUT / f"repair_attaches_{datetime.now(UTC):%Y%m%dT%H%M%SZ}{'_PARTIAL' if partial else ''}.csv"
    out = []
    for r in judged:
        same, story, mode = cache[_key(r)]
        out.append({"membership": r["membership"], "tier": r["match_type"], "same": f"{same:.3f}", "band": band(same),
                    "follow_up": "" if story is None else f"{story:.3f}", "verdict_mode": mode,
                    "decision": "move" if same < detach_below else "keep",
                    "record": r["event_id"], "record_title": r["event_title"], "record_first_seen": r["first_seen_at"],
                    "article": r["article_id"], "source": r["source"],
                    "article_headline": r["headline"] or r["raw_title"], "article_published": r["published_at"]})
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    print(f"wrote {path}")
    print(f"wrote {sample(out, lambda x: (x['tier'], x['band']), path.with_suffix('.sample.csv'))}")
    return path


async def _prune_actors(s, event_id: uuid.UUID, article_id: uuid.UUID) -> list[dict]:
    """The actors the record held only through the article that left, deleted
    and returned. Before the re-match: the entity tier reads event_entities, and
    the article's own actors would propose the record it has just left."""
    return list((await s.execute(
        text(
            """
            DELETE FROM event_entities ee
            WHERE ee.event_id = :e
              AND ee.entity_id IN (SELECT entity_id FROM article_entities WHERE article_id = :a)
              AND NOT EXISTS (
                  SELECT 1 FROM event_memberships m JOIN article_entities ae ON ae.article_id = m.article_id
                  WHERE m.event_id = :e AND ae.entity_id = ee.entity_id
              )
            RETURNING to_jsonb(ee)
            """
        ),
        {"e": str(event_id), "a": str(article_id)},
    )).scalars().all())


async def _put_back(s, table: str, rows: list[dict], skip: tuple[str, ...] = (), where: str = "true",
                    conflict: str = "") -> None:
    """Journalled rows into `table`, by the columns journalled: a column added
    since takes its default, where SELECT * would write NULL into it."""
    if not rows:
        return
    names = [c for c in rows[0] if c not in skip]
    if not all(c.isidentifier() for c in names):
        raise ValueError(f"not column names: {names}")
    cols = ", ".join(f'"{c}"' for c in names)
    await s.execute(text(f"INSERT INTO {table} ({cols}) SELECT {cols} FROM "
                         f"jsonb_populate_recordset(NULL::{table}, CAST(:r AS jsonb)) r WHERE {where} {conflict}"),
                    {"r": json.dumps(rows)})


# An actor folded or deleted since is not brought back: the fold stands, and a deleted one has no row to point at.
LIVE_ACTOR = "EXISTS (SELECT 1 FROM entities n WHERE n.id = r.entity_id AND n.merged_into IS NULL)"


async def _prune_image(s, event_id: uuid.UUID, article_id: uuid.UUID) -> None:
    """An image the record held only through the article that left."""
    await s.execute(
        text(
            """
            UPDATE events e SET image_url = (
                SELECT ri.image_url FROM event_memberships m
                JOIN articles a ON a.id = m.article_id JOIN raw_items ri ON ri.id = a.raw_item_id
                WHERE m.event_id = e.id AND ri.image_url IS NOT NULL
                ORDER BY (m.match_type = 'new_event') DESC, m.created_at, m.id LIMIT 1)
            WHERE e.id = :e AND e.image_url = (
                SELECT ri.image_url FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id WHERE a.id = :a)
            """
        ),
        {"e": str(event_id), "a": str(article_id)},
    )


class _JudgeUnanswered(Exception):
    """The judge failed while the article was being re-homed: the live path
    would have let it found its own record (or go back by title) unjudged."""


_unanswered: list[str] = []


def watch_judges() -> None:
    """Note every judge call of the live path that raises. correlation/clustering
    swallows them (ingestion must not stop on an outage); a repair can wait."""
    for name in ("judge_story", "judge_ledes"):
        real = getattr(clustering, name)

        async def watched(*a, _real=real, **k):
            try:
                return await _real(*a, **k)
            except Exception as exc:
                _unanswered.append(f"{type(exc).__name__}: {str(exc)[:120]}")
                raise

        setattr(clustering, name, watched)


class _Unjudged(Exception):
    """The live path attached the article on a fuzzy tier with no answer of the
    judge at the floor (no text to judge: its title fallback): the very kind of
    attach this repair undoes."""


class _SameAsFounder(Exception):
    """The membership is a copy of the record's own founding article."""


class _LastMember(Exception):
    """Nothing else is left in the record (its founder is no longer a member):
    moved, the record would stay on the site with no article under it."""


async def _detach_copies(s, event_id: uuid.UUID, article_id: uuid.UUID) -> list[tuple[uuid.UUID, object]] | None:
    """Take every other copy of the article (one URL, ingested from two feeds)
    out of the record with it, returning (article, attached_at) to re-home. A
    copy left behind pulled the moved one straight back by URL: 31 of the
    first 250 moves on 2026-10-01. None when the record's founder is a copy —
    the record is about this article, whatever the verdict said."""
    rows = (await s.execute(
        text(f"""
            SELECT m.id, m.article_id, m.match_type, m.created_at
            FROM event_memberships m JOIN articles a ON a.id = m.article_id JOIN raw_items ri ON ri.id = a.raw_item_id
            WHERE m.event_id = :e AND m.article_id <> :a
              AND {URL} = (SELECT {URL} FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id WHERE a.id = :a)
        """),
        {"e": str(event_id), "a": str(article_id)},
    )).all()
    if any(r.match_type == "new_event" for r in rows):
        return None
    if rows:
        await s.execute(text("DELETE FROM event_memberships WHERE id = ANY(CAST(:ids AS uuid[]))"),
                        {"ids": [str(r.id) for r in rows]})
    return [(r.article_id, r.created_at) for r in rows]


URL = "coalesce(ri.url_canonical, ri.url)"


def open_journal(path: Path | None, tool: str) -> Path:
    """The --apply journal's path, proved appendable; an OSError here refuses the run."""
    path = path or OUT / f"{tool}_journal_{datetime.now(UTC):%Y%m%dT%H%M%SZ}.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.open("a").close()
    return path


journal = append_line  # a journal line is on disk before the change it describes commits


async def revert_journal(path: Path, revert: Callable[[dict], Awaitable[str]], name: Callable[[dict], str]) -> int:
    """Every entry of a journal file, newest first. Non-zero when the journal is
    missing or empty, or when any entry was skipped."""
    return await revert_entries(_lines(path), str(path), revert, name)


async def journalled(run: str, pending: bool = False) -> list[dict]:
    """A run's moves from the table repair_journal, oldest first; `pending`: only
    those no revert has put back, so a revert run again finishes what is left."""
    async with session_scope() as s:
        return list((await s.execute(
            text("SELECT entry || jsonb_build_object('journal_id', id) FROM repair_journal WHERE tool = :t AND run = :r "
                 "AND NOT (:pending AND entry ? 'reverted_at') ORDER BY id"), {"t": TOOL, "r": run, "pending": pending}
        )).scalars().all())


async def reverted() -> set[str]:
    """The pairs a revert put back, the article's URL copies with it (moving a
    copy would drag the article out again): an --apply leaves them where the
    revert left them."""
    async with session_scope() as s:
        return {f"{a}|{e}" for a, e in (await s.execute(text(
            "SELECT entry->>'article_id', entry->>'event_id' FROM repair_journal WHERE tool = :t AND entry ? 'reverted_at' "
            "UNION SELECT m->>'article_id', m->>'event_id' FROM repair_journal, jsonb_array_elements(entry->'memberships') m "
            "WHERE tool = :t AND entry ? 'reverted_at'"
        ), {"t": TOOL})).all()}


async def revert_entries(entries: list[dict], path: str, revert: Callable[[dict], Awaitable[str]],
                         name: Callable[[dict], str]) -> int:
    """Every journal entry, newest first; `path` says where they came from."""
    if not entries:
        print(f"refusing: {path} is missing or empty")
        return 1
    said = Counter()
    for n, entry in reversed(list(enumerate(entries, 1))):
        try:
            out = await revert(entry)
        except Exception as exc:  # noqa: BLE001 — one entry that cannot go back must not strand every older one
            out = f"failed: {type(exc).__name__}: {str(exc)[:160]}"
        said[out.split(":")[0]] += 1
        print(f"  {n}: {name(entry)}: {out}", flush=True)
    print(f"{len(entries)} journal entries read from {path}, newest first: "
          + ", ".join(f"{k} {v}" for k, v in said.most_common()))
    return 0 if set(said) == {"restored"} else 1


async def _before_move(s, r: dict) -> dict:
    """What a revert needs, bar the actors the move prunes (move() adds those):
    the article's and its URL copies' memberships, the record's image, and what
    was written with the article in it (perspectives, analysis marker, lens briefs)."""
    ids = {"e": str(r["event_id"]), "a": str(r["article_id"])}
    members = (await s.execute(text(f"""
        SELECT to_jsonb(m) FROM event_memberships m
        JOIN articles a ON a.id = m.article_id JOIN raw_items ri ON ri.id = a.raw_item_id
        WHERE m.event_id = :e
          AND {URL} = (SELECT {URL} FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id WHERE a.id = :a)
    """), ids)).scalars().all()
    image = (await s.execute(text("SELECT image_url FROM events WHERE id = :e"), ids)).scalar()
    views = (await s.execute(text("SELECT to_jsonb(x) FROM perspectives x WHERE x.event_id = :e"), ids)).scalars().all()
    written = (await s.execute(text(
        "SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) FROM events, jsonb_each(projection) "
        "WHERE id = :e AND key = ANY(:k)"), {**ids, "k": list(WRITTEN_WITH_MEMBERS)})).scalar()
    return {"kind": "move", "event_id": ids["e"], "article_id": ids["a"], "memberships": members,
            "image_url": image, "perspectives": views, "projection": written}


async def move(r: dict, same: float, story: float | None, note: Callable[[dict], None] | None = None,
               run: str | None = None) -> tuple[uuid.UUID, bool] | None:
    """Detach one membership and re-home its article through the live path.
    Returns (the record it landed in, whether it founded it); None when it had
    already moved. What a revert needs goes to `note` and, under `run`, into
    repair_journal, both inside the transaction: if either raises, nothing moves.
    Nothing moves either when a judge call failed on the way (watch_judges)."""
    asked = len(_unanswered)
    async with session_scope(statement_timeout=MOVE_TIMEOUT) as s:
        await wait_for_xact_lock(s, MATCH_LOCK)
        before = await _before_move(s, r) if note or run else None
        gone = (
            await s.execute(
                text("DELETE FROM event_memberships WHERE id = :m AND event_id = :e AND match_type <> 'new_event' "
                     "RETURNING id"),
                {"m": str(r["membership"]), "e": str(r["event_id"])},
            )
        ).first()
        if gone is None:
            return None
        copies = await _detach_copies(s, r["event_id"], r["article_id"])
        if copies is None:  # the record's founder is this very article: nothing to move
            raise _SameAsFounder
        if not (await s.execute(text("SELECT 1 FROM event_memberships WHERE event_id = :e LIMIT 1"),
                                {"e": str(r["event_id"])})).first():
            raise _LastMember
        pruned = await _prune_actors(s, r["event_id"], r["article_id"])
        article = await s.get(Article, r["article_id"])
        enrichment = (await s.execute(
            select(Enrichment).where(Enrichment.article_id == r["article_id"]).order_by(Enrichment.created_at.desc())
        )).scalars().first()
        landed, is_new = await consumer._attach(
            s, article, enrichment, enrichment.shared_fields or {}, r["article_id"], consumer.cve_ids_of(enrichment)
        )
        await s.flush()
        # When the article arrived, not now: a repaired record is not news, and
        # trending counts a membership's created_at as recent coverage.
        await s.execute(
            text("UPDATE event_memberships SET created_at = :t WHERE article_id = :a"),
            {"t": r["attached_at"], "a": str(r["article_id"])},
        )
        for copy_id, attached_at in copies:  # follows the article by URL, wherever it went
            copy = await s.get(Article, copy_id)
            found = (await s.execute(
                select(Enrichment).where(Enrichment.article_id == copy_id).order_by(Enrichment.created_at.desc())
            )).scalars().first()
            await consumer._attach(s, copy, found, found.shared_fields or {}, copy_id, consumer.cve_ids_of(found))
            await s.flush()
            await s.execute(text("UPDATE event_memberships SET created_at = :t WHERE article_id = :a"),
                            {"t": attached_at, "a": str(copy_id)})
        if is_new:
            await s.execute(
                text("UPDATE events SET first_seen_at = :t, last_updated_at = :t WHERE id = :e"),
                {"t": r["attached_at"], "e": str(landed)},
            )
        if len(_unanswered) > asked:
            raise _JudgeUnanswered(_unanswered[-1])
        if (await s.execute(text(
            "SELECT 1 FROM event_memberships m WHERE m.article_id = :a AND m.match_type = ANY(:fuzzy) AND NOT EXISTS ("
            "SELECT 1 FROM event_match_verdicts v WHERE v.article_id = m.article_id AND v.event_id = m.event_id "
            "AND v.noul >= :floor)"
        ), {"a": str(r["article_id"]), "fuzzy": list(FUZZY), "floor": min(  # a proposal attaches from the lower floor
            get_settings().prism_event_verify_min, get_settings().prism_proposal_verify_min)})).first():
            raise _Unjudged
        if landed == r["event_id"]:  # back in its record: the record is as it was, nothing to prune or rewrite
            await _put_back(s, "event_entities", pruned, conflict="ON CONFLICT DO NOTHING")
            pruned = []
        else:
            # Only now, so the record's row is locked for these last statements and not across the judge.
            await _prune_image(s, r["event_id"], r["article_id"])
            # Its perspectives and briefs were written with the article that left.
            await s.execute(text("DELETE FROM perspectives WHERE event_id = :e"), {"e": str(r["event_id"])})
            await s.execute(text("UPDATE events SET projection = projection - CAST(:k AS text[]) WHERE id = :e"),
                            {"e": str(r["event_id"]), "k": list(WRITTEN_WITH_MEMBERS)})
        for event_id in {r["event_id"], landed}:
            await consumer._rebuild_projection(event_id, s, touch=False)
        if before:  # last, still inside the transaction: journalled before the move commits
            left = (await s.execute(text("SELECT image_url FROM events WHERE id = :e"), {"e": str(r["event_id"])})).scalar()
            entry = {**before, "event_entities": pruned, "image_left": left, "landed": str(landed), "founded": is_new}
            if run:
                await s.execute(text("INSERT INTO repair_journal (tool, run, entry) VALUES (:t, :r, CAST(:e AS jsonb))"),
                                {"t": TOOL, "r": run, "e": json.dumps(entry, default=str)})
            if note:
                note(entry)
    for event_id in {r["event_id"], landed}:
        await consumer.mark_event_dirty(event_id)
    return landed, is_new


async def revert_move(entry: dict) -> str:
    """Put a journalled move back; says what it restored and what it did not."""
    e, rows = entry["event_id"], entry["memberships"]
    ids, arts = [m["id"] for m in rows], [m["article_id"] for m in rows]
    async with session_scope(statement_timeout=MOVE_TIMEOUT) as s:
        await wait_for_xact_lock(s, MATCH_LOCK)
        if (await s.execute(text("SELECT 1 FROM event_memberships WHERE id = ANY(CAST(:i AS uuid[]))"), {"i": ids})).first():
            return "skipped: never moved (its transaction rolled back), or already reverted"
        if (await s.execute(text("SELECT merged_into FROM events WHERE id = :e"), {"e": e})).scalar() is not None:
            return "skipped: the record it left has been folded into another since; revert that fold first"
        homes = {str(x) for x in (await s.execute(
            text("SELECT event_id FROM event_memberships WHERE article_id = ANY(CAST(:a AS uuid[]))"), {"a": arts}
        )).scalars().all()} - {e}
        joined = (await s.execute(text(
            "SELECT count(*) FROM event_memberships m WHERE NOT m.article_id = ANY(CAST(:a AS uuid[])) AND m.event_id IN "
            "(SELECT event_id FROM event_memberships WHERE article_id = ANY(CAST(:a AS uuid[])) AND match_type = 'new_event')"
        ), {"a": arts})).scalar_one()
        if joined:
            return f"skipped: {joined} article(s) have joined the record it founded since; revert that one by hand"
        await s.execute(text("DELETE FROM event_memberships WHERE article_id = ANY(CAST(:a AS uuid[]))"), {"a": arts})
        # A new seq, not the old one: the optimistic attach counts as a rival only what was written after it looked.
        await _put_back(s, "event_memberships", rows, skip=("seq",))
        await _put_back(s, "event_entities", entry["event_entities"], where=LIVE_ACTOR, conflict="ON CONFLICT DO NOTHING")
        await s.execute(text("UPDATE events SET image_url = :i WHERE id = :e AND image_url IS NOT DISTINCT FROM :left"),
                        {"i": entry["image_url"], "e": e, "left": entry["image_left"]})  # unless it changed since
        # What was written with the article in the record, unless it has been written again since.
        if entry.get("perspectives") and not (await s.execute(
                text("SELECT 1 FROM perspectives WHERE event_id = :e LIMIT 1"), {"e": e})).first():
            await _put_back(s, "perspectives", entry["perspectives"], conflict="ON CONFLICT DO NOTHING")
        await s.execute(text("UPDATE events SET projection = CAST(:p AS jsonb) || coalesce(projection, '{}'::jsonb) WHERE id = :e"),
                        {"p": json.dumps(entry.get("projection") or {}), "e": e})
        # So the next --apply leaves the pair alone: its verdict is still under the floor.
        # By its row when the entry came from the table; a file's entry has none, and is found by its pair.
        await s.execute(text(
            "UPDATE repair_journal SET entry = entry || jsonb_build_object('reverted_at', now()) WHERE tool = :t AND "
            + ("id = :id" if entry.get("journal_id") else
               "entry->>'article_id' = :a AND entry->>'event_id' = :e AND NOT entry ? 'reverted_at'")
        ), {"t": TOOL, "id": entry["journal_id"]} if entry.get("journal_id") else {"t": TOOL, "a": entry["article_id"], "e": e})
        emptied = set((await s.execute(text(
            "UPDATE events x SET merged_into = :e WHERE x.id = ANY(CAST(:h AS uuid[])) "
            "AND NOT EXISTS (SELECT 1 FROM event_memberships m WHERE m.event_id = x.id) RETURNING x.id::text"
        ), {"e": e, "h": sorted(homes)})).scalars().all())
        kept = [uuid.UUID(x) for x in sorted(homes - emptied | {e})]
        for event_id in kept:
            await consumer._rebuild_projection(event_id, s, touch=False)
    for event_id in kept:
        await consumer.mark_event_dirty(event_id)
    return (f"restored: {len(rows)} membership(s) into {e}, its actors, image, perspectives and briefs"
            + (f"; {len(emptied)} emptied record(s) now redirect to it" if emptied else "")
            + ". Not restored: a follow-up link the move made, what the article added to a record it joined")


READ = 36  # moves of a canary a person reads before the rest is applied
READ_SQL = """
    SELECT p.article_id AS article, src.slug AS source, ri.published_at AS article_published,
           coalesce(en.shared_fields->>'headline', ri.title) AS article_headline,
           p.left_id AS record_left, el.title AS left_title, el.first_seen_at AS left_first_seen,
           (SELECT count(*) FROM event_memberships x WHERE x.event_id = p.left_id) AS left_members_now,
           v.noul AS same_as_left, v.story_noul AS follows_left, v.mode AS verdict_mode,
           m.event_id AS now_in, m.match_type AS now_tier, m.match_score AS now_score, en2.title AS now_title,
           (SELECT count(*) FROM event_memberships x WHERE x.event_id = m.event_id) AS now_members,
           EXISTS (SELECT 1 FROM story_events se WHERE se.event_id = m.event_id) AS now_in_a_story,
           (SELECT l.relation FROM event_links l WHERE (l.from_event_id, l.to_event_id) IN
                ((p.left_id, m.event_id), (m.event_id, p.left_id)) LIMIT 1) AS linked_to_left
    FROM unnest(CAST(:a AS uuid[]), CAST(:e AS uuid[])) AS p(article_id, left_id)
    JOIN articles a ON a.id = p.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id
    LEFT JOIN LATERAL (SELECT shared_fields FROM enrichments x WHERE x.article_id = a.id
                       ORDER BY x.created_at DESC LIMIT 1) en ON true
    JOIN events el ON el.id = p.left_id
    LEFT JOIN event_match_verdicts v ON v.article_id = p.article_id AND v.event_id = p.left_id
    LEFT JOIN event_memberships m ON m.article_id = p.article_id
    LEFT JOIN events en2 ON en2.id = m.event_id
"""


async def read_sample(path: Path) -> int:
    """Every move of a journal file as it stands now, counted; and READ of them,
    dealt across what happened and the tier, in a CSV with two empty columns for
    the reader. Reads only (production's read-only role is enough)."""
    entries = [e for e in _lines(path) if e.get("kind") == "move"]
    if not entries:
        print(f"refusing: {path} is missing or holds no move")
        return 1

    def tier(e: dict) -> str:
        return next((m["match_type"] for m in e["memberships"] if m["article_id"] == e["article_id"]), "")

    picked = deal(entries, lambda e: (e.get("founded"), e.get("landed") == e["event_id"], tier(e)))
    async with session_scope() as s:
        await s.execute(text("SET TRANSACTION READ ONLY"))
        await s.execute(text(f"SET LOCAL statement_timeout = '{TIMEOUT}'"))
        now = {str(r["article"]): dict(r) for r in (await s.execute(text(READ_SQL), {
            "a": [e["article_id"] for e in picked], "e": [e["event_id"] for e in picked]})).mappings().all()}
    out, said = [], Counter()
    for e in picked:
        r = now.get(e["article_id"]) or {"article": e["article_id"], "record_left": e["event_id"]}
        where = r.get("now_in")
        outcome = ("NO MEMBERSHIP" if where is None else "back in the record it left" if str(where) == e["event_id"]
                   else "founded its own record" if r["now_tier"] == "new_event" else "joined another record")
        out.append({"left_right": "", "landing_right": "", "outcome": outcome, "tier_before": tier(e),
                    "moved_since": "" if where is None or str(where) == e.get("landed") else "yes", **r})
        said.update([outcome] + [k for k, hit in (
            ("moved again since", out[-1]["moved_since"]), ("the record it left now holds no article", r.get("left_members_now") == 0),
            ("linked to the record it left", r.get("linked_to_left")), ("its record is in no story", where and not r.get("now_in_a_story")),
        ) if hit])
    out = out[:READ]
    OUT.mkdir(exist_ok=True)
    dest = OUT / f"{TOOL}_read_{datetime.now(UTC):%Y%m%dT%H%M%SZ}.csv"
    with dest.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(dict.fromkeys(k for row in out for k in row)))
        w.writeheader()
        w.writerows(out)
    print(f"{len(entries)} moves in {path}, as they stand now: " + ", ".join(f"{n} {k}" for k, n in said.most_common()))
    print(f"{len(out)} to read: " + ", ".join(f"{n} {k}" for k, n in Counter(r["outcome"] for r in out).most_common()))
    print(f"wrote {dest}")
    return 0


def _name(entry: dict) -> str:
    return f"{entry['event_id']} <- {entry['article_id']}"


async def _revert(path: Path) -> int:
    return await revert_journal(path, revert_move, _name)


async def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--detach-below", type=float, default=0.5, help="move memberships Jev scores under this")
    ap.add_argument("--budget-usd", type=float, default=1.0, help="stop asking Jev once this run has spent this")
    ap.add_argument("--count-only", action="store_true", help="print the judge calls a run would make; ask none")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--limit", type=int, default=None, help="with --apply: move only the first N (a canary)")
    ap.add_argument("--journal", type=Path, default=None, help="with --apply: the journal file (default under .context/)")
    ap.add_argument("--revert", type=Path, default=None, help="undo the moves a journal file holds, newest first")
    ap.add_argument("--revert-run", default=None, help="undo a run's moves from the table repair_journal, newest first")
    ap.add_argument("--print-journal", default=None, metavar="RUN", help="a run's journal from the table, as JSON lines")
    ap.add_argument("--read-sample", type=Path, default=None, metavar="JOURNAL",
                    help=f"{READ} moves of a journal file as they stand now, for a person to read (reads only)")
    ap.add_argument("--plan", type=Path, default=None,
                    help="a dry run's CSV: only the memberships it marked 'move' are considered")
    a = ap.parse_args(argv)
    if a.revert:
        return await _revert(a.revert)
    if a.revert_run:
        left = await journalled(a.revert_run, pending=True)
        if not left and (done := len(await journalled(a.revert_run))):
            print(f"nothing left to revert: all {done} entries of run {a.revert_run} are already put back")
            return 0
        return await revert_entries(left, f"repair_journal run {a.revert_run} (entries not yet reverted)",
                                    revert_move, _name)
    if a.read_sample:
        return await read_sample(a.read_sample)
    if a.print_journal:
        entries = await journalled(a.print_journal)
        print("\n".join(json.dumps(e) for e in entries))
        return 0 if entries else 1
    run = f"{datetime.now(UTC):%Y%m%dT%H%M%SZ}"
    if a.apply:
        if get_settings().prism_event_verify != "confirm":
            print("refusing: PRISM_EVENT_VERIFY must be 'confirm' here, or re-homed articles would be matched the old way")
            return 1
        try:
            jpath = open_journal(a.journal or OUT / f"{TOOL}_journal_{run}.jsonl", TOOL)
        except OSError as exc:
            print(f"refusing: the journal cannot be opened for append ({exc})")
            return 1
        try:  # mark_event_dirty swallows a Redis failure: the records left would never be analysed again
            await get_redis().ping()
        except Exception as exc:  # noqa: BLE001 — any failure to reach it refuses the run
            print(f"refusing: Redis does not answer ({type(exc).__name__}); the records left could not be queued for analysis")
            return 1
        print(f"journal: repair_journal run {run}, and {jpath}")
        st = get_settings()
        print(f"re-homing with: attach floor {st.prism_event_verify_min}, proposal floor {st.prism_proposal_verify_min}, "
              f"follow-up floor {st.prism_follow_up_min}, second reading {st.prism_event_escalate}, judge {st.prism_model_decide}")
        watch_judges()

    rows = await load(a.days)
    if a.plan:
        with a.plan.open() as f:
            planned = {r["membership"] for r in csv.DictReader(f) if r["decision"] == "move"}
        rows = [r for r in rows if str(r["membership"]) in planned]
        print(f"--plan {a.plan}: {len(planned)} marked move, {len(rows)} of them still fuzzy memberships without a confirming verdict")
    cache = {**filed(), **await answered(rows)}  # on record wins over the file
    modes = Counter(cache[_key(r)][2] for r in rows if _key(r) in cache)
    todo = sum(_key(r) not in cache for r in rows)
    print(f"{len(rows)} fuzzy attaches in {a.days} days; answered before: "
          + (", ".join(f"{n} {m}" for m, n in modes.most_common()) or "none"))
    if a.count_only:
        print(f"would ask Jev {todo} times (one membership a call); none asked")
        return 0
    spent, unasked, failed = await judge_all(rows, cache, a.budget_usd)
    print(f"Jev: ${spent:.3f} this run")
    if unasked:
        print(f"budget exhausted (${a.budget_usd:.2f}): {unasked} left unasked")
    if failed:
        print(f"{failed} failed: unjudged, asked again on the next run")
    report(rows, cache, a.detach_below, partial=bool(unasked or failed))
    if unasked or failed:
        print("incomplete: the CSV and sample are marked PARTIAL; nothing applied")
        return 1
    if not a.apply:
        print("dry run — pass --apply to move")
        return 0
    print(f"kept {await store_verdicts(_filed_rows())} filed answers in event_match_verdicts (mode '{MODE}'); "
          "the rest were on record already")
    back = await reverted()
    todo = [r for r in rows if _key(r) in cache and cache[_key(r)][0] < a.detach_below and _key(r) not in back]
    if back:
        print(f"{len(back)} pair(s) a revert put back are left alone")
    todo = deal(todo, lambda r: (r["match_type"], f"{r['attached_at']:%Y-%m}"))  # a canary spread over tier and month
    todo = todo[: a.limit] if a.limit is not None else todo
    outcome = Counter()
    for r in todo:
        same, story, _ = cache[_key(r)]
        try:
            done = await move(r, same, story, note=lambda entry: journal(jpath, entry), run=run)
        except _SameAsFounder:
            outcome["kept: a copy of the record's founding article"] += 1
            continue
        except _LastMember:
            outcome["kept: the last article of its record"] += 1
            continue
        except _Unjudged:
            outcome["kept: the live path would attach it without the judge's word"] += 1
            continue
        except _JudgeUnanswered as exc:
            # The next call would wait out a quota pause (120 s, 900 s on a weekly
            # limit) INSIDE the match lock, with ingestion queued behind it: stop.
            print(f"  failed {r['membership']}: the judge did not answer ({exc}); rolled back")
            print("stopping: nothing more moves until the judge answers; run the same command again")
            outcome["failed"] += 1
            break
        except Exception as exc:  # noqa: BLE001 — one bad row must not stop the batch; it is retried next run
            print(f"  failed {r['membership']}: {type(exc).__name__}: {str(exc)[:120]}")
            outcome["failed"] += 1
            continue
        if done is None:
            said = "already moved"
        elif done[0] == r["event_id"]:
            said = "back in its record (the live path attached it again)"
        else:
            said = "founded a record" if done[1] else "joined another record"
        outcome[said] += 1
        print(f"  {sum(outcome.values())}/{len(todo)} {r['membership']}: {said}", flush=True)  # a silent batch looks like a dead one
    print(f"{len(todo)} to move: " + ", ".join(f"{n} {k}" for k, n in outcome.items()))
    print(f"journal: repair_journal run {run}, and {jpath}")
    return 1 if outcome["failed"] else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
