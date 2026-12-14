"""Search bench (T-037): MRR@10 and latency of the live search over the judged set
tools/gold_search.jsonl, against production through the read-only role.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a
    uv run python -m tools.search_bench [--dump-unjudged PATH]

Search runs exactly as the route does (api/routes/search.py): its word split, then
api.queries.search.search_rows(db, q, kept, 10). A result with no judgement counts as
a miss; --dump-unjudged writes those for a separate judge to fill `judged`.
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

from api.queries.search import search_rows
from api.routes.search import search_words

GOLD = Path(__file__).with_name("gold_search.jsonl")
K = 10
RUNS = 3
PING_RUNS = 20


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


def _pct(values: list[float], p: int) -> float:
    return statistics.quantiles(values, n=100, method="inclusive")[p - 1]


async def _run(gold: list[dict], dump: Path | None) -> None:
    url = os.environ.get("PROD_RO_DATABASE_URL")
    if not url:
        sys.exit("PROD_RO_DATABASE_URL is not set (this bench never uses DATABASE_URL)")
    url = url.replace("postgresql+asyncpg://", "postgresql://", 1).replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, poolclass=NullPool)
    try:
        async with AsyncSession(engine) as db:
            if not (await db.execute(text("SELECT has_table_privilege('event_listing', 'SELECT')"))).scalar():
                sys.exit("the read-only role cannot read event_listing, which search joins: GRANT SELECT first")
            pings = []
            for _ in range(PING_RUNS):
                t0 = time.perf_counter()
                await db.execute(text("SELECT 1"))
                pings.append(time.perf_counter() - t0)
            top: dict[str, list] = {}
            failed: dict[str, str] = {}
            walls: list[tuple[float, str]] = []
            for _ in range(RUNS):
                for row in gold:
                    t0 = time.perf_counter()
                    try:
                        rows = await search_rows(db, row["query"], search_words(row["query"]), K)
                    except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                        await db.rollback()
                        failed[row["id"]] = f"{type(exc).__name__}: {str(exc).splitlines()[0][:120]}"
                        rows = []
                    walls.append((time.perf_counter() - t0, row["id"]))
                    top.setdefault(row["id"], rows)
    finally:
        await engine.dispose()

    scored = [(row, reciprocal_rank([str(r["id"]) for r in top[row["id"]]], row["judged"])) for row in gold]
    unjudged = [
        {"query_id": row["id"], "query": row["query"], "event_id": str(r["id"]), "title": r["title"],
         "summary": (r["summary"] or "")[:200]}
        for row in gold for r in top[row["id"]] if str(r["id"]) not in row["judged"]
    ]
    print(f"search bench · {len(gold)} queries · top {K} · {RUNS} runs · production read-only")
    print(f"{'group':<26}{'MRR@10':>8}{'n':>5}")
    print(f"{'overall':<26}{statistics.fmean(rr for _, rr in scored):>8.3f}{len(scored):>5}")
    for key in ("lang", "kind"):
        for g, (mrr, n) in by_group(scored, key).items():
            print(f"{key + ' ' + g:<26}{mrr:>8.3f}{n:>5}")
    misses = sum(1 for _, rr in scored if rr == 0)
    print(f"no relevant result in top {K}: {misses}/{len(scored)} ({misses / len(scored):.0%})")
    shown = sum(len(top[row["id"]]) for row in gold)
    print(f"unjudged results in top {K}: {len(unjudged)} of {shown} shown (counted as misses)")
    ms = [w * 1000 for w, _ in walls]
    print(
        f"latency per search (wall, n={len(ms)}): p50 {statistics.median(ms):.0f} ms · p95 {_pct(ms, 95):.0f} ms"
        f" · SELECT 1 round trip median {statistics.median(pings) * 1000:.0f} ms (public proxy)"
    )
    slow = collections.defaultdict(list)
    for w, qid in walls:
        slow[qid].append(w * 1000)
    worst = sorted(slow.items(), key=lambda kv: -statistics.median(kv[1]))[:5]
    print("slowest (median ms): " + ", ".join(f"{qid} {statistics.median(v):.0f}" for qid, v in worst))
    for qid, err in failed.items():
        print(f"FAILED {qid}: {err}")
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
