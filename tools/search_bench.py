"""Search bench (T-037): MRR@10 and latency of the live search over the judged set
tools/gold_search.jsonl, against production through the read-only role.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a
    uv run python -m tools.search_bench [--dump-unjudged PATH]

Search runs exactly as the route does (api/routes/search.py): its word split, then
api.queries.search.search_rows(db, q, kept, 10) and _story_groups over its rows; both
are timed as one search. The outlet registry the route also reads is a ten-minute cache
of a forty-row table, so it is left out. A result with no judgement counts as a miss;
--dump-unjudged writes those for a separate judge to fill `judged`.
"""

import argparse
import asyncio
import collections
import json
import os
import statistics
import sys
import time
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from api.queries.search import _story_groups, search_rows
from api.routes.search import search_words

GOLD = Path(__file__).with_name("gold_search.jsonl")
K = 10
RUNS = 3
PING_RUNS = 20
# A hung search is a failed run, not a stalled bench (the role's own cap is 30 s).
STATEMENT_TIMEOUT_MS = 10_000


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


async def _run(gold: list[dict], dump: Path | None) -> None:
    url = os.environ.get("PROD_RO_DATABASE_URL")
    if not url:
        sys.exit("PROD_RO_DATABASE_URL is not set (this bench never uses DATABASE_URL)")
    # postgres://, postgresql:// and postgresql+asyncpg:// all name the same database.
    url = "postgresql+asyncpg://" + url.split("://", 1)[1]
    # A startup setting, not SET: a rollback after a failed run would undo a SET.
    engine = create_async_engine(
        url,
        poolclass=NullPool,
        connect_args={"server_settings": {"statement_timeout": str(STATEMENT_TIMEOUT_MS)}},
    )
    runs: dict[str, list] = collections.defaultdict(list)
    walls: list[tuple[float, str]] = []
    errors: dict[str, str] = {}
    try:
        async with AsyncSession(engine) as db:
            if not (
                await db.execute(text("SELECT has_table_privilege('event_listing', 'SELECT')"))
            ).scalar():
                sys.exit(
                    "the read-only role cannot read event_listing, which search joins: GRANT SELECT first"
                )
            pings = []
            for _ in range(PING_RUNS):
                t0 = time.perf_counter()
                await db.execute(text("SELECT 1"))
                pings.append(time.perf_counter() - t0)
            for _ in range(RUNS):
                for row in gold:
                    t0 = time.perf_counter()
                    try:
                        rows = await search_rows(db, row["query"], search_words(row["query"]), K)
                        await _story_groups(db, rows)
                    except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                        await db.rollback()
                        errors[row["id"]] = (
                            f"{type(exc).__name__}: {str(exc).splitlines()[0][:120]}"
                        )
                        runs[row["id"]].append(None)
                        continue
                    walls.append((time.perf_counter() - t0, row["id"]))
                    runs[row["id"]].append(rows)
    finally:
        await engine.dispose()

    top = {row["id"]: kept_rows(runs[row["id"]]) for row in gold}
    never = [qid for qid, rows in top.items() if rows is None]
    failed_runs = sum(r is None for outs in runs.values() for r in outs)
    top = {qid: rows or [] for qid, rows in top.items()}
    scored = [
        (row, reciprocal_rank([str(r["id"]) for r in top[row["id"]]], row["judged"]))
        for row in gold
    ]
    unjudged = [
        {
            "query_id": row["id"],
            "query": row["query"],
            "event_id": str(r["id"]),
            "title": r["title"],
            "summary": (r["summary"] or "")[:200],
        }
        for row in gold
        for r in top[row["id"]]
        if str(r["id"]) not in row["judged"]
    ]
    print(
        f"search bench · {len(gold)} queries · top {K} · {RUNS} runs · search_rows + _story_groups (registry cached, excluded)"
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
    misses = sum(1 for _, rr in scored if rr == 0)
    print(f"no relevant result in top {K}: {misses}/{len(scored)} ({misses / len(scored):.0%})")
    shown = sum(len(rows) for rows in top.values())
    print(f"unjudged results in top {K}: {len(unjudged)} of {shown} shown (counted as misses)")
    ms = [w * 1000 for w, _ in walls]
    if len(ms) >= 2:
        p95 = statistics.quantiles(ms, n=100, method="inclusive")[94]
        print(
            f"latency per search (wall, n={len(ms)}, {failed_runs} failed runs excluded): "
            f"p50 {statistics.median(ms):.0f} ms · p95 {p95:.0f} ms"
            f" · SELECT 1 round trip median {statistics.median(pings) * 1000:.0f} ms (public proxy)"
        )
    slow = collections.defaultdict(list)
    for w, qid in walls:
        slow[qid].append(w * 1000)
    worst = sorted(slow.items(), key=lambda kv: -statistics.median(kv[1]))[:5]
    print(
        "slowest (median ms): " + ", ".join(f"{qid} {statistics.median(v):.0f}" for qid, v in worst)
    )
    for qid, err in errors.items():
        print(f"last error {qid}: {err}")
    if dump:
        dump.parent.mkdir(parents=True, exist_ok=True)
        dump.write_text("".join(json.dumps(u, ensure_ascii=False) + "\n" for u in unjudged))
        print(f"wrote {len(unjudged)} unjudged rows to {dump}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dump-unjudged", type=Path, help="write each unjudged top-10 result as jsonl")
    args = ap.parse_args()
    gold = [json.loads(line) for line in GOLD.read_text().splitlines() if line.strip()]
    asyncio.run(_run(gold, args.dump_unjudged))


if __name__ == "__main__":
    main()
