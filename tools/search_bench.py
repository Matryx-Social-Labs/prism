"""Search bench (T-037): MRR@10 and latency of the live search over the judged set
tools/gold_search.jsonl, against production through the read-only role.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a
    uv run python -m tools.search_bench [--partial] [--dump-unjudged PATH]
    uv run python -m tools.search_bench --apply-judgements PATH --judge "model-judged (MODEL) DATE"   # no database

Search runs exactly as the web's request does (api/routes/search.py): the route's word
split, api.queries.search.search_rows(db, q, kept, SEARCH_DEFAULT_LIMIT + 1) — the web sends no
limit; the extra row says whether a next page exists — then _story_groups over the page and
the first page's people and story labels, timed together as one search. Only the first
10 rows are scored. The outlet registry the route also reads is a ten-minute cache of a
forty-row table, so it is left out. A result with no judgement counts as a miss;
--dump-unjudged writes those with the question a judge answers in `relevant`, and
--apply-judgements merges the answers back into `judged`, and who judged each into `judged_by`.
--partial asks the search for its partial lookup (records holding most of the words), as the web
does on every page until partial rows arrive; off by default.

    PRISM_EMBED_MODEL=intfloat/multilingual-e5-base PRISM_EMBED_DIM=768 \
        uv run python -m tools.search_bench --knn [--limit-queries N] [--dump-unjudged PATH]

--knn (T-037 phase 3e-1, measurement only) embeds each query on this machine (embed_query, refused
unless the corpus was written by the configured model), reads the nearest KNN_ARTICLES articles by
gist on production (HNSW, its own transaction) and their listed records, and scores five arms run
interleaved: BASE_P (served today, partial on), BASE_0 (partial off), TAIL_P / TAIL_0 (the text
list, then kNN records within the distance cap not already listed, to 10) and RRF_P (reciprocal
rank fusion of BASE_P's list and the capped kNN list). The cap is cross-fitted: each id-parity
half is capped at the 90th percentile of the OTHER half's query-to-own-seed distances. The dump
is the union of every arm's unjudged top 10, without arm names; full results go to RESULTS_DIR.
"""

import argparse
import asyncio
import collections
import json
import math
import os
import statistics
import sys
import time
import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from api.queries.listing import LISTED
from api.queries.search import _story_groups, label_stories, search_people, search_rows
from api.routes.search import PEOPLE_TYPES, SEARCH_DEFAULT_LIMIT, search_words
from common.embeddings import check_corpus_model, embed_query
from correlation.verify import ann_scan
from tools._tls import engine_tls

GOLD = Path(__file__).with_name("gold_search.jsonl")
K = 10
RUNS = 3
PING_RUNS = 20
# A hung search is a failed run, not a stalled bench (the role's own cap is 30 s).
STATEMENT_TIMEOUT_MS = 10_000
SNIPPET = 200
SAME_HAPPENING = "Is this record the same happening as the seed record?"
QUESTIONS = {
    "known-item": SAME_HAPPENING,
    "cross-language": SAME_HAPPENING,
    "entity": "Does this record feature the entity the query names?",
}
# --knn: the scan clustering.py's gist candidates use, then the page's public rule.
KNN_ARTICLES = 200
KNN_RECORDS = 30
KNN_TIMEOUT = "5s"
EXACT_TIMEOUT = "60s"
EXACT_PER_GROUP = 10  # the exact-scan recall check: first 10 English and first 10 Indian ids
RRF_C = 60
CAP_PERCENTILE = 0.9
BAND = 0.025  # width of the distance bands in the kNN-only precision table (information only)
TEXT_ARMS = {"BASE_P": True, "BASE_0": False}  # arm -> partial
ARMS = ("BASE_P", "BASE_0", "TAIL_P", "TAIL_0", "RRF_P")
RESULTS_DIR = Path(__file__).resolve().parents[1] / ".context" / "tmp" / "p3e"
KNN_SQL = f"""
    WITH near AS MATERIALIZED (
        SELECT a.id, a.gist_embedding <=> CAST(:vec AS vector) AS dist
        FROM articles a
        WHERE a.gist_embedding IS NOT NULL
        ORDER BY a.gist_embedding <=> CAST(:vec AS vector)
        LIMIT {KNN_ARTICLES}
    )
    SELECT e.id::text AS id, e.title, e.summary, min(near.dist) AS dist, count(*) OVER () AS survived
    FROM near
    JOIN event_memberships m ON m.article_id = near.id
    JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
    JOIN event_listing l ON l.event_id = e.id AND {LISTED}
    GROUP BY e.id
    ORDER BY dist, e.id
    LIMIT {KNN_RECORDS}
"""
# Exact, no index: the query's distance to the nearest article of any of its seed records.
SEED_SQL = """
    SELECT min(a.gist_embedding <=> CAST(:vec AS vector))
    FROM event_memberships m JOIN articles a ON a.id = m.article_id
    WHERE a.gist_embedding IS NOT NULL AND m.event_id = ANY(CAST(:ids AS uuid[]))
"""


def reciprocal_rank(ranked: list[str], judged: dict[str, bool]) -> float:
    """1/rank of the first result judged relevant in the top K; unjudged is a miss."""
    for rank, event_id in enumerate(ranked[:K], 1):
        if judged.get(event_id) is True:
            return 1 / rank
    return 0.0


def by_group(scored: list[tuple[dict, float]], key: str) -> dict[str, tuple[float, int]]:
    """Mean reciprocal rank per value of `key`, each with its n."""
    groups: dict[str, list[float]] = collections.defaultdict(list)
    for row, rr in scored:
        groups[row[key]].append(rr)
    return {g: (statistics.fmean(rrs), len(rrs)) for g, rrs in sorted(groups.items())}


def kept_rows(runs: list[list | None]) -> list | None:
    """The rows of a query's last successful run (None = that run failed); None if every run failed."""
    return next((rows for rows in reversed(runs) if rows is not None), None)


def nearest_rank(values: list[float], q: float) -> float | None:
    """The q-quantile of values by nearest rank; None when there are none."""
    ordered = sorted(values)
    return ordered[math.ceil(q * len(ordered)) - 1] if ordered else None


def id_parity(qid: str) -> int:
    """A gold query's cross-fit half: the parity of its number ("en-07" -> 1)."""
    return int(qid.rsplit("-", 1)[1]) % 2


def cross_fit_caps(seed_dist: dict[str, float]) -> dict[int, float | None]:
    """Per id-parity half, the kNN distance cap: the 90th percentile of the OTHER half's
    query-to-own-seed distances, so no query's cap is fitted on its own seed."""
    return {
        half: nearest_rank(
            [d for qid, d in seed_dist.items() if id_parity(qid) != half], CAP_PERCENTILE
        )
        for half in (0, 1)
    }


def capped(knn: list[tuple[str, float]], cap: float | None) -> list[str]:
    """The kNN records (id, distance) within the cap, in their order; none without a cap."""
    return [eid for eid, dist in knn if cap is not None and dist <= cap]


def tail(base: list[str], knn: list[str]) -> list[str]:
    """The text list's top K, then kNN records not already listed, to K."""
    return list(dict.fromkeys([*base[:K], *knn]))[:K]


def rrf(text_list: list[str], knn: list[str]) -> list[str]:
    """Top K by summed 1/(RRF_C + rank) over both lists; a tie goes to the first seen, text first."""
    scores: dict[str, float] = collections.defaultdict(float)
    for ranked in (text_list, knn):
        for rank, eid in enumerate(ranked, 1):
            scores[eid] += 1 / (RRF_C + rank)
    return sorted(scores, key=lambda eid: -scores[eid])[:K]


def unjudged_pairs(lists: dict[str, dict[str, list[str]]], judged: dict[str, dict]) -> list[tuple[str, str]]:
    """Every (query id, event id) any arm shows unjudged, once, sorted: the order says nothing of the arm."""
    return sorted({(q, e) for per_arm in lists.values() for q, top in per_arm.items() for e in top if e not in judged[q]})


def noise_pass(wins: int, losses: int) -> bool:
    """The paired clause: per-query wins at least twice the losses against BASE_P."""
    return wins >= 2 * losses


def apply_judgements(gold: list[dict], judgements: list[dict], judge: str) -> list[dict]:
    """New gold rows with each judgement merged into `judged` and `judge` into `judged_by` under the
    same event id (the file's provenance form, a free string); a seed target stays true and unattributed.
    Raises ValueError on an unknown query id, a malformed event id or a non-bool `relevant`."""
    known = {row["id"] for row in gold}
    added: dict[str, dict[str, bool]] = collections.defaultdict(dict)
    for j in judgements:
        if j.get("id") not in known:
            raise ValueError(f"unknown query id {j.get('id')!r}")
        try:
            event_id = str(uuid.UUID(str(j.get("event_id"))))
        except ValueError:
            raise ValueError(f"not an event id: {j.get('event_id')!r}") from None
        if not isinstance(j.get("relevant"), bool):
            raise ValueError(
                f"relevant must be true or false ({j['id']} {event_id}): {j.get('relevant')!r}"
            )
        added[j["id"]][event_id] = j["relevant"]

    def merged(row: dict) -> dict:
        judged = {**row["judged"], **added[row["id"]], **dict.fromkeys(row["targets"], True)}
        by = {e: judge for e in added[row["id"]] if e not in row["targets"]}
        out = {**row, "judged": judged}
        return {**out, "judged_by": {**row.get("judged_by", {}), **by}} if by else out

    return [merged(row) for row in gold]


def _engine(url: str):
    # postgres://, postgresql:// and postgresql+asyncpg:// all name the same database; a
    # non-local one is reached over TLS, the mode handed to asyncpg and not left in the URL.
    url, tls = engine_tls(url)
    # Startup settings, not SET: a rollback after a failed run would undo a SET.
    settings = {
        "statement_timeout": str(STATEMENT_TIMEOUT_MS),
        "default_transaction_read_only": "on",
    }
    return create_async_engine(url, poolclass=NullPool, connect_args={**tls, "server_settings": settings})


async def _preamble(db: AsyncSession) -> tuple:
    """(current_date, live events) and PING_RUNS SELECT 1 round trips in seconds."""
    dated = (
        await db.execute(
            text("SELECT current_date, count(*) FROM events WHERE merged_into IS NULL")
        )
    ).one()
    pings = []
    for _ in range(PING_RUNS):
        t0 = time.perf_counter()
        await db.execute(text("SELECT 1"))
        pings.append(time.perf_counter() - t0)
    return dated, pings


async def _search_once(db: AsyncSession, row: dict, partial: bool, statements: list[int]) -> tuple:
    """One search as the web's request runs it: (rows, wall seconds, statements issued)."""
    t0, n0 = time.perf_counter(), statements[0]
    rows = await search_rows(
        db, row["query"], search_words(row["query"]), SEARCH_DEFAULT_LIMIT + 1, partial=partial
    )
    groups = await _story_groups(db, rows[:SEARCH_DEFAULT_LIMIT])
    await search_people(db, row["query"], PEOPLE_TYPES)
    await label_stories(db, row["query"], [g.slug for g in groups])
    return rows, time.perf_counter() - t0, statements[0] - n0


async def _seeds(db: AsyncSession, gold: list[dict]) -> dict:
    targets = [t for row in gold for t in row["targets"]]
    seeds = (
        (
            await db.execute(
                text(
                    "SELECT id::text AS id, title, summary FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"
                ),
                {"ids": targets},
            )
        )
        .mappings()
        .all()
    )
    return {s["id"]: s for s in seeds}


async def _measure(db: AsyncSession, gold: list[dict], statements: list[int], partial: bool) -> dict:
    """Every search RUNS times; per query the outcome of each run (None = failed)."""
    dated, pings = await _preamble(db)
    runs: dict[str, list] = collections.defaultdict(list)
    walls: list[tuple[float, str, int]] = []  # (seconds, query id, statements issued)
    errors: dict[str, str] = {}
    timed_out = 0  # runs whose partial lookup ran out of time: scored on the every-word rows alone
    for _ in range(RUNS):
        for row in gold:
            try:
                rows, wall, issued = await _search_once(db, row, partial, statements)
                timed_out += rows.partial_timed_out
            except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                await db.rollback()
                errors[row["id"]] = _error(exc)
                runs[row["id"]].append(None)
                continue
            walls.append((wall, row["id"], issued))
            runs[row["id"]].append(rows)
    return {
        "dated": dated,
        "pings": pings,
        "runs": runs,
        "walls": walls,
        "errors": errors,
        "seeds": await _seeds(db, gold),
        "partial": partial,
        "partial_timed_out": timed_out,
    }


def _report(gold: list[dict], m: dict, dump: Path | None) -> None:
    top = {row["id"]: kept_rows(m["runs"][row["id"]]) for row in gold}
    never = [qid for qid, rows in top.items() if rows is None]
    failed_runs = sum(r is None for outs in m["runs"].values() for r in outs)
    top = {qid: (rows or [])[:K] for qid, rows in top.items()}
    scored = [
        (row, reciprocal_rank([str(r["id"]) for r in top[row["id"]]], row["judged"]))
        for row in gold
    ]
    today, live = m["dated"]
    print(f"search bench · {today} · {live} live events · production read-only")
    print(
        f"{len(gold)} queries · {RUNS} runs · search_rows(limit {SEARCH_DEFAULT_LIMIT + 1}) + groups + people + labels, "
        f"first {K} scored · outlet registry cached, excluded · partial lookup {'on' if m['partial'] else 'off'}"
    )
    print(f"{'group':<26}{'MRR@10':>8}{'n':>5}")
    print(f"{'overall':<26}{statistics.fmean(rr for _, rr in scored):>8.3f}{len(scored):>5}")
    for key in ("lang", "kind"):
        for g, (mrr, n) in by_group(scored, key).items():
            print(f"{key + ' ' + g:<26}{mrr:>8.3f}{n:>5}")
    print(
        f"{len(never)} queries failed in every run (counted as misses): {', '.join(never) or '-'}"
    )
    print(f"failed runs overall: {failed_runs} of {len(gold) * RUNS}")
    if m["partial"]:
        print(f"partial lookup out of time (scored on every-word rows only): {m['partial_timed_out']} runs")
    misses = sum(1 for _, rr in scored if rr == 0)
    print(f"no relevant result in top {K}: {misses}/{len(scored)} ({misses / len(scored):.0%})")
    unjudged = [
        _unjudged(row, r, m["seeds"])
        for row in gold
        for r in top[row["id"]]
        if str(r["id"]) not in row["judged"]
    ]
    shown = sum(len(rows) for rows in top.values())
    print(f"unjudged results in top {K}: {len(unjudged)} of {shown} shown (counted as misses)")
    if unjudged:
        print(f"MRR@10 above is a lower bound: {len(unjudged)} unjudged rows scored as misses")
    _latency(m, failed_runs)
    for qid, err in m["errors"].items():
        print(f"last error {qid}: {err}")
    if dump:
        _dump(dump, unjudged)


def _error(exc: BaseException) -> str:
    """The exception's class and SQLSTATE only: a message can carry a host name (the repo is public)."""
    names, sqlstate, seen = [], None, set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        names.append(type(exc).__name__)
        sqlstate = sqlstate or getattr(exc, "sqlstate", None)
        exc = exc.__cause__ or exc.__context__
    return " <- ".join(names) + (f" (SQLSTATE {sqlstate})" if sqlstate else "")


def _unjudged(row: dict, r, seeds: dict) -> dict:
    """A row for a judge: the question, the seed record and the result, `relevant` to fill in."""
    return {
        "id": row["id"],
        "query": row["query"],
        "kind": row["kind"],
        "question": QUESTIONS[row["kind"]],
        "seed": _snippet(seeds.get(row["targets"][0], {})),
        "event_id": str(r["id"]),
        **_snippet(r),
        "relevant": None,
    }


def _dump(path: Path, unjudged: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(u, ensure_ascii=False) + "\n" for u in unjudged))
    print(f"wrote {len(unjudged)} unjudged rows to {path}")


def _snippet(r) -> dict:
    return {"title": r.get("title"), "summary": (r.get("summary") or "")[:SNIPPET]}


def _latency(m: dict, failed_runs: int) -> None:
    walls = sorted(m["walls"])
    if not walls:
        return
    rtt = statistics.median(m["pings"]) * 1000
    p95_wall, _, p95_statements = walls[math.ceil(0.95 * len(walls)) - 1]  # nearest rank
    p95 = p95_wall * 1000
    print(
        f"latency per search (wall, n={len(walls)}, {failed_runs} failed runs excluded): "
        f"p50 {statistics.median(w for w, _, _ in walls) * 1000:.0f} ms · p95 {p95:.0f} ms · "
        f"SELECT 1 round trip median {rtt:.0f} ms (public proxy) · "
        f"statements per search median {statistics.median(s for _, _, s in walls):.0f}"
    )
    print(
        f"p95 less round trips: {p95 - p95_statements * rtt:.0f} ms "
        f"(estimate of database time: {p95:.0f} ms − {p95_statements} statements × {rtt:.0f} ms)"
    )
    slow = collections.defaultdict(list)
    for w, qid, _ in walls:
        slow[qid].append(w * 1000)
    worst = sorted(slow.items(), key=lambda kv: -statistics.median(kv[1]))[:5]
    print(
        "slowest (median ms): " + ", ".join(f"{qid} {statistics.median(v):.0f}" for qid, v in worst)
    )


async def _run(gold: list[dict], dump: Path | None, partial: bool, knn: bool = False) -> None:
    url = os.environ.get("PROD_RO_DATABASE_URL")
    if not url:
        sys.exit("PROD_RO_DATABASE_URL is not set (this bench never uses DATABASE_URL)")
    engine = _engine(url)
    statements = [0]

    @event.listens_for(engine.sync_engine, "before_cursor_execute")
    def _count(*_args) -> None:
        statements[0] += 1

    try:
        async with AsyncSession(engine) as db:
            granted = await db.execute(
                text("SELECT has_table_privilege('event_listing', 'SELECT')")
            )
            if not granted.scalar():
                sys.exit(
                    "the read-only role cannot read event_listing, which search joins: GRANT SELECT first"
                )
            if knn:
                measured = await _measure_knn(db, gold, statements)
            else:
                measured = await _measure(db, gold, statements, partial)
    finally:
        await engine.dispose()
    if knn:
        _knn_report(gold, measured, dump)
    else:
        _report(gold, measured, dump)


async def _knn(db: AsyncSession, vec: str, exact: bool = False) -> tuple[list[dict], float]:
    """The kNN statement in its own transaction (the SET LOCALs end with it): (records, wall seconds).
    exact: no index (a sequential scan), the reference for the recall check."""
    await db.rollback()
    try:
        await db.execute(
            text(f"SET LOCAL statement_timeout = '{EXACT_TIMEOUT if exact else KNN_TIMEOUT}'")
        )
        if exact:
            await db.execute(text("SET LOCAL enable_indexscan = off"))
        else:
            await ann_scan(db)
        t0 = time.perf_counter()
        rows = (await db.execute(text(KNN_SQL), {"vec": vec})).mappings().all()
        return [dict(r) for r in rows], time.perf_counter() - t0
    finally:
        await db.rollback()


def _exact_sample(gold: list[dict]) -> list[dict]:
    ids = sorted(gold, key=lambda row: row["id"])
    en = [row for row in ids if row["lang"] == "en"]
    return en[:EXACT_PER_GROUP] + [row for row in ids if row["lang"] != "en"][:EXACT_PER_GROUP]


async def _embed_all(gold: list[dict]) -> tuple[dict[str, str], list[float]]:
    """Each query's vector as a pgvector literal, and RUNS embed timings per query (this machine)."""
    await embed_query("warm up")  # loads the model, untimed
    vecs, walls = {}, []
    for _ in range(RUNS):
        for row in gold:
            t0 = time.perf_counter()
            vec = await embed_query(row["query"])
            walls.append(time.perf_counter() - t0)
            vecs[row["id"]] = "[" + ",".join(f"{v:.6f}" for v in vec) + "]"
    return vecs, walls


async def _measure_knn(db: AsyncSession, gold: list[dict], statements: list[int]) -> dict:
    """The text arms and the kNN statement, RUNS times each, interleaved per query (the order
    rotating by run); the seed distances, the caps and the exact-scan reference."""
    dated, pings = await _preamble(db)
    corpus = await check_corpus_model(db)
    await db.rollback()
    if corpus["ok"] is not True:
        sys.exit(
            f"refusing --knn: the corpus model is {corpus.get('corpus')!r}, this process embeds with "
            f"{corpus['configured']!r} (set PRISM_EMBED_MODEL / PRISM_EMBED_DIM)"
        )
    vecs, embed_walls = await _embed_all(gold)
    seed_dist = {}
    errors: dict[str, str] = {}
    for row in gold:
        try:
            dist = (
                await db.execute(text(SEED_SQL), {"vec": vecs[row["id"]], "ids": row["targets"]})
            ).scalar()
        except Exception as exc:  # noqa: BLE001 — that query has no seed distance; the run goes on
            await db.rollback()
            errors[f"SEED {row['id']}"] = _error(exc)
            continue
        if dist is not None:
            seed_dist[row["id"]] = float(dist)
    runs: dict[str, dict[str, list]] = {
        arm: collections.defaultdict(list) for arm in (*TEXT_ARMS, "KNN")
    }
    walls: dict[str, list[float]] = {arm: [] for arm in runs}
    order = list(runs)
    for r in range(RUNS):
        for row in gold:
            for arm in order[r % len(order) :] + order[: r % len(order)]:
                try:
                    if arm == "KNN":
                        out, wall = await _knn(db, vecs[row["id"]])
                    else:
                        out, wall, _ = await _search_once(db, row, TEXT_ARMS[arm], statements)
                        out = [dict(x) for x in out]
                except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                    await db.rollback()
                    errors[f"{arm} {row['id']}"] = _error(exc)
                    runs[arm][row["id"]].append(None)
                    continue
                walls[arm].append(wall)
                runs[arm][row["id"]].append(out)
    exact = {}
    for row in _exact_sample(gold):
        try:
            exact[row["id"]] = (await _knn(db, vecs[row["id"]], exact=True))[0]
        except Exception as exc:  # noqa: BLE001
            await db.rollback()
            errors[f"EXACT {row['id']}"] = _error(exc)
            exact[row["id"]] = None
    return {
        "dated": dated,
        "pings": pings,
        "corpus": corpus,
        "seed_dist": seed_dist,
        "caps": cross_fit_caps(seed_dist),
        "runs": runs,
        "walls": walls,
        "embed_walls": embed_walls,
        "exact": exact,
        "errors": errors,
        "seeds": await _seeds(db, gold),
    }


def _ms(values: list[float], q: float) -> str:
    v = nearest_rank(values, q)
    return "-" if v is None else f"{v * 1000:.0f}"


def _ids(rows: list | None) -> list[str]:
    return [str(r["id"]) for r in rows or []]


def _arm_lists(gold: list[dict], m: dict) -> tuple[dict, dict, dict]:
    """Per arm, per query, the ranked ids scored; the kept kNN rows; the capped kNN ids."""
    text_lists = {
        arm: {row["id"]: _ids(kept_rows(m["runs"][arm][row["id"]])) for row in gold}
        for arm in TEXT_ARMS
    }
    knn = {row["id"]: kept_rows(m["runs"]["KNN"][row["id"]]) or [] for row in gold}
    knn_capped = {
        q: capped([(r["id"], r["dist"]) for r in rows], m["caps"][id_parity(q)])
        for q, rows in knn.items()
    }
    bp, b0 = text_lists["BASE_P"], text_lists["BASE_0"]
    lists = {
        "BASE_P": {q: bp[q][:K] for q in bp},
        "BASE_0": {q: b0[q][:K] for q in b0},
        "TAIL_P": {q: tail(bp[q], knn_capped[q]) for q in bp},
        "TAIL_0": {q: tail(b0[q], knn_capped[q]) for q in b0},
        # RRF reads the whole text list (SEARCH_DEFAULT_LIMIT + 1 rows): it can lift a row from below 10.
        "RRF_P": {q: rrf(bp[q], knn_capped[q]) for q in bp},
    }
    return lists, knn, knn_capped


def _mrr_table(gold: list[dict], rr: dict) -> tuple[dict, dict]:
    """MRR@10 per group and arm (overall, each language, mean Indian, each kind), and each group's n."""
    groups = {"overall": [row["id"] for row in gold]}
    for key in ("lang", "kind"):
        for row in gold:
            groups.setdefault(f"{key} {row[key]}", []).append(row["id"])
    table = {
        g: {arm: statistics.fmean(rr[arm][q] for q in qs) for arm in ARMS}
        for g, qs in groups.items()
    }
    n = {g: len(qs) for g, qs in groups.items()}
    indian = sorted({row["lang"] for row in gold} - {"en"})
    if indian:
        table["mean Indian"] = {
            arm: statistics.fmean(table[f"lang {lang}"][arm] for lang in indian) for arm in ARMS
        }
        n["mean Indian"] = sum(n[f"lang {lang}"] for lang in indian)
    return table, n


def _recall(m: dict, knn: dict, knn_capped: dict) -> tuple[list[float], list[float]]:
    """recall@10 of the ANN list against the exact scan's, capped (where the exact capped list has
    rows) and uncapped."""
    capped_r, uncapped_r = [], []
    for q, ex in m["exact"].items():
        if ex is None:
            continue
        ex_capped = capped([(r["id"], r["dist"]) for r in ex], m["caps"][id_parity(q)])[:K]
        if ex_capped:
            capped_r.append(len(set(knn_capped[q][:K]) & set(ex_capped)) / len(ex_capped))
        if ex_ids := _ids(ex)[:K]:
            uncapped_r.append(len(set(_ids(knn[q])[:K]) & set(ex_ids)) / len(ex_ids))
    return capped_r, uncapped_r


def _bands(knn: dict, base: dict, judged: dict) -> dict[float, list[int]]:
    """kNN top-10 rows not in the BASE_P list, by distance band: [relevant, judged, unjudged]."""
    bands: dict[float, list[int]] = collections.defaultdict(lambda: [0, 0, 0])
    for q, rows in knn.items():
        for r in rows[:K]:
            if r["id"] in base[q]:
                continue
            band = bands[math.floor(r["dist"] / BAND) * BAND]
            verdict = judged[q].get(r["id"])
            band[2 if verdict is None else 1] += 1
            band[0] += verdict is True
    return dict(sorted(bands.items()))


def _cap(cap: float | None) -> str:
    return "none" if cap is None else f"{cap:.4f}"


def _mean(values: list[float]) -> str:
    return f"{statistics.fmean(values):.3f}" if values else "-"


def _knn_report(gold: list[dict], m: dict, dump: Path | None) -> None:
    lists, knn, knn_capped = _arm_lists(gold, m)
    judged = {row["id"]: row["judged"] for row in gold}
    rr = {arm: {q: reciprocal_rank(lists[arm][q], judged[q]) for q in judged} for arm in ARMS}
    today, live = m["dated"]
    print(
        f"search bench --knn · {today} · {live} live events · production read-only · corpus {m['corpus']['corpus']}"
    )
    print(
        f"{len(gold)} queries · {RUNS} runs per arm, interleaved · kNN {KNN_ARTICLES} articles -> {KNN_RECORDS} "
        f"listed records · ef_search 100, relaxed_order · first {K} scored, unjudged = miss"
    )
    print(
        f"seed distance known for {len(m['seed_dist'])} of {len(gold)} queries · cross-fitted caps: "
        f"even ids {_cap(m['caps'][0])} (from odd), odd ids {_cap(m['caps'][1])} (from even)"
    )
    table, n = _mrr_table(gold, rr)
    print(f"{'MRR@10':<22}" + "".join(f"{arm:>9}" for arm in ARMS) + f"{'n':>5}")
    for g, mrr in table.items():
        print(f"{g:<22}" + "".join(f"{mrr[arm]:>9.3f}" for arm in ARMS) + f"{n[g]:>5}")
    wins = {
        arm: [
            sum(rr[arm][q] > rr["BASE_P"][q] for q in judged),
            sum(rr[arm][q] < rr["BASE_P"][q] for q in judged),
        ]
        for arm in ARMS[1:]
    }
    print(
        "per query vs BASE_P (wins/losses, wins >= 2 x losses): "
        + " · ".join(f"{a} {w}/{lo} {'pass' if noise_pass(w, lo) else 'FAIL'}" for a, (w, lo) in wins.items())
    )
    unj = {
        arm: sum(e not in judged[q] for q, top in lists[arm].items() for e in top) for arm in ARMS
    }
    print(
        "unjudged in top 10 (scored as misses): " + " · ".join(f"{a} {c}" for a, c in unj.items())
    )
    failed = {
        arm: sum(r is None for outs in m["runs"][arm].values() for r in outs) for arm in m["runs"]
    }
    print("failed runs: " + " · ".join(f"{a} {c}" for a, c in failed.items()))
    survived = [rows[0]["survived"] if rows else 0 for rows in knn.values()]
    print(
        f"records surviving the {KNN_ARTICLES}-article scan per query: min {min(survived)} · "
        f"median {statistics.median(survived):.0f}"
    )
    recall_capped, recall_uncapped = _recall(m, knn, knn_capped)
    print(
        f"recall@10 vs exact scan ({len(m['exact'])} queries): capped {_mean(recall_capped)} "
        f"(n={len(recall_capped)} with a non-empty capped exact list) · uncapped {_mean(recall_uncapped)} "
        f"(n={len(recall_uncapped)})"
    )
    bands = _bands(knn, lists["BASE_P"], judged)
    print(
        "UNCAPPED kNN top 10, rows not in BASE_P's list, by distance band (information only): "
        "band  relevant/judged  unjudged"
    )
    for lo, (rel, n_judged, n_unj) in bands.items():
        print(f"  {lo:.3f}-{lo + BAND:.3f}  {rel}/{n_judged}  {n_unj}")
    _knn_latency(m)
    for key, err in m["errors"].items():
        print(f"last error {key}: {err}")
    info = {
        str(r["id"]): r
        for runs in m["runs"].values()
        for outs in runs.values()
        for rows in outs
        for r in rows or []
    }
    by_id = {row["id"]: row for row in gold}
    # Blind: one row per (query, record) whichever arms showed it, no arm named.
    union = [_unjudged(by_id[q], info[e], m["seeds"]) for q, e in unjudged_pairs(lists, judged)]
    print(f"unjudged top-10 rows across all arms: {len(union)}")
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    out = RESULTS_DIR / f"knn-{datetime.now(UTC):%Y%m%dT%H%M%SZ}.json"
    results = {
        "dated": [str(today), live],
        "corpus": m["corpus"],
        "caps": m["caps"],
        "seed_dist": m["seed_dist"],
        "mrr": table,
        "n": n,
        "wins_losses_vs_BASE_P": wins,
        "unjudged": unj,
        "failed_runs": failed,
        "recall_capped": recall_capped,
        "recall_uncapped": recall_uncapped,
        "bands": {f"{lo:.3f}": v for lo, v in bands.items()},
        "lists": lists,
        "rr": rr,
        "knn": {
            q: [{k: r[k] for k in ("id", "dist", "survived")} for r in rows]
            for q, rows in knn.items()
        },
        "exact": {
            q: ex and [{"id": r["id"], "dist": r["dist"]} for r in ex]
            for q, ex in m["exact"].items()
        },
        "walls_s": m["walls"],
        "embed_walls_s": m["embed_walls"],
        "pings_s": m["pings"],
        "errors": m["errors"],
    }
    out.write_text(json.dumps(results, ensure_ascii=False, indent=1, default=str))
    print(f"wrote {out}")
    if dump:
        _dump(dump, union)


def _knn_latency(m: dict) -> None:
    w = m["walls"]
    for arm, walls in w.items():
        what = "kNN SQL" if arm == "KNN" else "text search (rows + groups + people + labels)"
        print(
            f"latency {arm} {what}: p50 {_ms(walls, 0.5)} ms · p95 {_ms(walls, 0.95)} ms (n={len(walls)})"
        )
    print(
        f"latency embed (LAPTOP CPU, not production): p50 {_ms(m['embed_walls'], 0.5)} ms · "
        f"p95 {_ms(m['embed_walls'], 0.95)} ms (n={len(m['embed_walls'])})"
    )
    p95 = [nearest_rank(v, 0.95) for v in (w["BASE_0"], w["KNN"], m["embed_walls"])]
    total = "-" if None in p95 else f"{sum(p95) * 1000:.0f}"
    print(
        f"PROVISIONAL p95 sum text(BASE_0) + kNN SQL + embed (laptop): {total} ms · SELECT 1 round trip "
        f"median {statistics.median(m['pings']) * 1000:.0f} ms (public proxy, inside every wall)"
    )


def _read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dump-unjudged", type=Path, help="write each unjudged top-10 result as jsonl")
    ap.add_argument(
        "--apply-judgements", type=Path, help="merge a judged dump into the gold set (no database)"
    )
    ap.add_argument("--judge", help="with --apply-judgements: who judged, stored per judgement in judged_by")
    ap.add_argument("--partial", action="store_true", help="fill a short page with the partial lookup")
    ap.add_argument(
        "--knn", action="store_true", help="score the text arms against kNN tails and fusion (3e-1)"
    )
    ap.add_argument("--limit-queries", type=int, help="the first N gold queries only (a smoke run)")
    args = ap.parse_args()
    if args.knn and (args.partial or args.apply_judgements):
        ap.error(
            "--knn runs both partial settings and a search; not with --partial or --apply-judgements"
        )
    if args.limit_queries is not None and (args.apply_judgements or args.limit_queries < 1):
        ap.error(
            "--limit-queries takes N >= 1 and measures a search; --apply-judgements rewrites the whole gold set"
        )
    if args.judge is not None and not args.apply_judgements:
        ap.error("--judge goes with --apply-judgements")
    if args.partial and args.apply_judgements:
        ap.error("--partial measures a search; --apply-judgements runs none")
    gold = _read_jsonl(GOLD)[: args.limit_queries]
    if args.apply_judgements:
        if not (args.judge or "").strip():
            sys.exit("--apply-judgements needs --judge (which model or person judged)")
        judgements = _read_jsonl(args.apply_judgements)
        merged = apply_judgements(gold, judgements, args.judge.strip())
        GOLD.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in merged))
        seeds = {row["id"]: set(row["targets"]) for row in gold}
        kept = sum(j["relevant"] is False and j["event_id"] in seeds[j["id"]] for j in judgements)
        print(
            f"applied {len(judgements)} judgements to {GOLD.name} ({kept} that would unmark a seed target ignored)"
        )
        return
    asyncio.run(_run(gold, args.dump_unjudged, args.partial, args.knn))


if __name__ == "__main__":
    main()
