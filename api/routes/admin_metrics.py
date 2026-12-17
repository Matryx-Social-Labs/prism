"""/admin: the product's numbers (admin dashboard, phase C).

GET /api/v1/admin/metrics?days=28        — visits, sign-ups, engagement, money, demand, supply
GET /api/v1/admin/metrics/weekly.csv     — one row per IST week, counts only, for investors
GET /api/v1/admin/coverage?days=28       — outlets linked by the stories they share (common/coverage)
GET /api/v1/admin/spend?days=14          — model spend per stage per day (common/spend) + the balance
GET /api/v1/admin/pipeline?days=7        — lock/Jev timings + dead letters (common/timings), the analysis
                                           queue, and items per hour per stage (common/freshness); each
                                           part is null when its store cannot be read
GET /api/v1/admin/notifications?days=7   — the notification dry run (notify/run.report, T-036)
GET /api/v1/admin/quality?days=7         — the pipeline's daily quality figures, UTC days (common/quality)

Founder-only (api/deps.require_admin_user). common/metrics says what every
number is, where it is counted, and what is deliberately not computed.
"""

from __future__ import annotations

import csv
import io
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import require_admin_user
from common import budget, coverage, freshness, metrics, quality, spend, timings
from common.config import get_settings
from common.db import get_db
from common.logging import get_logger
from notify import run as notify

logger = get_logger(__name__)
router = APIRouter()
PRIVATE = {"Cache-Control": "no-store"}


@router.get("/api/v1/admin/metrics")
async def dashboard(
    response: Response,
    # Bounded: every section scans its window twice (this period and the last).
    days: Annotated[int, Query(ge=1, le=366)] = 28,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    response.headers.update(PRIVATE)
    return await metrics.dashboard(db, days)


@router.get("/api/v1/admin/metrics/weekly.csv")
async def weekly_csv(
    weeks: Annotated[int, Query(ge=1, le=104)] = 12,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=metrics.WEEKLY_COLUMNS)
    writer.writeheader()
    writer.writerows(await metrics.weekly(db, weeks))
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={**PRIVATE, "Content-Disposition": 'attachment; filename="prism-weekly.csv"'})


@router.get("/api/v1/admin/coverage")
async def coverage_network(
    response: Response,
    days: Annotated[int, Query(ge=1, le=366)] = 28,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    response.headers.update(PRIVATE)
    return await coverage.network(db, metrics.window(days))


@router.get("/api/v1/admin/spend")
async def model_spend(
    response: Response,
    days: Annotated[int, Query(ge=1, le=spend.KEEP_DAYS)] = 14,
    _: str = Depends(require_admin_user),
):
    """What the models cost, per stage per day, from the ledger every model call
    writes (common/spend). Days before the ledger existed come back
    `recorded: false` — absent, not zero."""
    response.headers.update(PRIVATE)
    return {"days": await spend.days(days), "balance": await budget.current(),
            "floor": get_settings().prism_llm_budget_floor_usd}


@router.get("/api/v1/admin/pipeline")
async def pipeline(
    response: Response,
    days: Annotated[int, Query(ge=1, le=timings.KEEP_DAYS)] = 7,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """Where the pipeline's time goes: per-day timing buckets and counters
    (common/timings; unrecorded days come back `recorded: false`), the analysis
    sweeper's queue, and items per hour per stage over the last day. Each part
    degrades on its own: `days` and `sweeper` are null when Redis cannot be
    read, `throughput` when the query fails."""
    # Here, not at the top: the API need not import the worker module at boot for one ZSET read.
    from correlation.consumer import analysis_queue

    response.headers.update(PRIVATE)
    try:
        timed = await timings.days(days)
    except Exception as exc:  # noqa: BLE001 — one unreadable part must not blank the page
        logger.warning("pipeline_timings_unavailable", error=str(exc)[:200])
        timed = None
    sweeper = await analysis_queue()
    # Last, so a failed query leaves nothing else to run in the aborted transaction.
    try:
        throughput = await freshness.stage_throughput(db)
    except Exception as exc:  # noqa: BLE001
        logger.warning("pipeline_throughput_unavailable", error=str(exc)[:200])
        throughput = None
    return {"days": timed, "sweeper": sweeper, "throughput": throughput}


@router.get("/api/v1/admin/notifications")
async def notifications(
    response: Response,
    days: Annotated[int, Query(ge=1, le=notify.LOG_RETENTION_DAYS)] = 7,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    response.headers.update(PRIVATE)
    return await notify.report(db, days)


@router.get("/api/v1/admin/quality")
async def daily_quality(
    response: Response,
    days: Annotated[int, Query(ge=1, le=timings.KEEP_DAYS)] = 7,
    _: str = Depends(require_admin_user),
):
    """Cost per article, copies the judges found, re-reads whose orders disagree
    and watched-story fragmentation, per UTC day, each with its n. A figure that
    cannot be read comes back `absent: "unavailable"`; the rest still answer."""
    response.headers.update(PRIVATE)
    return await quality.quality(days)
