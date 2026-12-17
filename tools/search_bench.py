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
from pathlib import Path

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from api.queries.search import _story_groups, label_stories, search_people, search_rows
from api.routes.search import PEOPLE_TYPES, SEARCH_DEFAULT_LIMIT, search_words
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


async def _measure(db: AsyncSession, gold: list[dict], statements: list[int], partial: bool) -> dict:
    """Every search RUNS times; per query the outcome of each run (None = failed)."""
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
    runs: dict[str, list] = collections.defaultdict(list)
    walls: list[tuple[float, str, int]] = []  # (seconds, query id, statements issued)
    errors: dict[str, str] = {}
    timed_out = 0  # runs whose partial lookup ran out of time: scored on the every-word rows alone
    for _ in range(RUNS):
        for row in gold:
            t0, n0 = time.perf_counter(), statements[0]
            try:
                rows = await search_rows(
                    db, row["query"], search_words(row["query"]), SEARCH_DEFAULT_LIMIT + 1, partial=partial
                )
                timed_out += rows.partial_timed_out
                groups = await _story_groups(db, rows[:SEARCH_DEFAULT_LIMIT])
                await search_people(db, row["query"], PEOPLE_TYPES)
                await label_stories(db, row["query"], [g.slug for g in groups])
            except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                await db.rollback()
                errors[row["id"]] = f"{type(exc).__name__}: {str(exc).splitlines()[0][:120]}"
                runs[row["id"]].append(None)
                continue
            walls.append((time.perf_counter() - t0, row["id"], statements[0] - n0))
            runs[row["id"]].append(rows)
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
    return {
        "dated": dated,
        "pings": pings,
        "runs": runs,
        "walls": walls,
        "errors": errors,
        "seeds": {s["id"]: s for s in seeds},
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
        {
            "id": row["id"],
            "query": row["query"],
            "kind": row["kind"],
            "question": QUESTIONS[row["kind"]],
            "seed": _snippet(m["seeds"].get(row["targets"][0], {})),
            "event_id": str(r["id"]),
            **_snippet(r),
            "relevant": None,
        }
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
        dump.parent.mkdir(parents=True, exist_ok=True)
        dump.write_text("".join(json.dumps(u, ensure_ascii=False) + "\n" for u in unjudged))
        print(f"wrote {len(unjudged)} unjudged rows to {dump}")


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


async def _run(gold: list[dict], dump: Path | None, partial: bool) -> None:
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
            measured = await _measure(db, gold, statements, partial)
    finally:
        await engine.dispose()
    _report(gold, measured, dump)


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
    args = ap.parse_args()
    if args.judge is not None and not args.apply_judgements:
        ap.error("--judge goes with --apply-judgements")
    if args.partial and args.apply_judgements:
        ap.error("--partial measures a search; --apply-judgements runs none")
    gold = _read_jsonl(GOLD)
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
    asyncio.run(_run(gold, args.dump_unjudged, args.partial))


if __name__ == "__main__":
    main()
