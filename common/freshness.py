"""Truthful stage-latency telemetry for the news pipeline.

These numbers describe observations from the last 24 hours, while oldest
pending ages cover all unfinished work. The helper is best-effort because it is
called by ``/healthz``: observability may be unavailable, but must never make
the API unavailable.
"""

import asyncio
import time
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common.db import DB_DOWN_SQLSTATES, sqlstate_in_chain
from common.logging import get_logger

logger = get_logger(__name__)

WINDOW_HOURS = 24
MIN_WINDOW_HOURS = 1
MAX_WINDOW_HOURS = 168

# One bounded pass over the recent raw-item window. DISTINCT ON protects the
# timings from historical duplicate article rows while choosing the first time
# each item reached the next stage.
_FRESHNESS_SQL = text(
    """
    WITH recent_raw AS (
        SELECT id, published_at, observed_at, classified_at, relevance
        FROM raw_items
        WHERE observed_at >= now() - make_interval(hours => :window_hours)
    ),
    first_article AS (
        SELECT DISTINCT ON (a.raw_item_id)
               a.raw_item_id, a.id AS article_id, a.fetched_at
        FROM articles a
        JOIN recent_raw r ON r.id = a.raw_item_id
        ORDER BY a.raw_item_id, a.fetched_at, a.id
    ),
    first_membership AS (
        SELECT DISTINCT ON (m.article_id)
               m.article_id, m.event_id, m.created_at AS event_at
        FROM event_memberships m
        JOIN first_article a ON a.article_id = m.article_id
        ORDER BY m.article_id, m.created_at, m.id
    ),
    journeys AS (
        SELECT r.*, a.article_id, a.fetched_at, m.event_id, m.event_at,
               se.created_at AS story_at
        FROM recent_raw r
        LEFT JOIN first_article a ON a.raw_item_id = r.id
        LEFT JOIN first_membership m ON m.article_id = a.article_id
        -- story_events is keyed on event_id: one row per event, never a fan-out.
        LEFT JOIN (story_events se JOIN stories st ON st.id = se.story_id AND st.status <> 'shadow')
               ON se.event_id = m.event_id
    )
    SELECT
        count(*)::int AS observed_count,
        max(observed_at) AS latest_observed_at,

        count(*) FILTER (
            WHERE published_at IS NOT NULL
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        )::int AS publish_observe_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY greatest(0, extract(epoch FROM (observed_at - published_at)))
        ) FILTER (
            WHERE published_at IS NOT NULL
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS publish_observe_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY greatest(0, extract(epoch FROM (observed_at - published_at)))
        ) FILTER (
            WHERE published_at IS NOT NULL
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS publish_observe_p95_s,

        count(*) FILTER (WHERE classified_at IS NOT NULL)::int AS classified_count,
        count(*) FILTER (WHERE relevance = 'pending')::int AS classification_pending,
        count(*) FILTER (WHERE classified_at >= observed_at)::int AS classify_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (classified_at - observed_at))
        ) FILTER (WHERE classified_at >= observed_at) AS classify_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (classified_at - observed_at))
        ) FILTER (WHERE classified_at >= observed_at) AS classify_p95_s,

        count(*) FILTER (WHERE relevance = 'relevant')::int AS enrichment_eligible,
        count(*) FILTER (WHERE relevance = 'relevant' AND article_id IS NOT NULL)::int
            AS enriched_count,
        count(*) FILTER (WHERE relevance = 'relevant' AND article_id IS NULL)::int
            AS enrichment_pending,
        count(*) FILTER (WHERE fetched_at >= classified_at)::int AS enrich_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (fetched_at - classified_at))
        ) FILTER (WHERE fetched_at >= classified_at) AS enrich_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (fetched_at - classified_at))
        ) FILTER (WHERE fetched_at >= classified_at) AS enrich_p95_s,

        count(*) FILTER (WHERE article_id IS NOT NULL AND event_at IS NOT NULL)::int
            AS correlated_count,
        count(*) FILTER (WHERE article_id IS NOT NULL AND event_at IS NULL)::int
            AS correlation_pending,
        max(event_at) AS latest_event_at,
        count(*) FILTER (WHERE event_at >= fetched_at)::int AS correlate_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - fetched_at))
        ) FILTER (WHERE event_at >= fetched_at) AS correlate_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - fetched_at))
        ) FILTER (WHERE event_at >= fetched_at) AS correlate_p95_s,
        count(*) FILTER (WHERE event_at >= observed_at)::int AS observed_event_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - observed_at))
        ) FILTER (WHERE event_at >= observed_at) AS observed_event_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - observed_at))
        ) FILTER (WHERE event_at >= observed_at) AS observed_event_p95_s,

        count(*) FILTER (WHERE event_at IS NOT NULL AND story_at IS NOT NULL)::int
            AS story_visible_count,
        count(*) FILTER (WHERE event_at IS NOT NULL AND story_at IS NULL)::int
            AS story_pending,
        count(*) FILTER (WHERE story_at IS NOT NULL)::int AS story_samples,
        max(story_at) AS latest_story_at,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - event_at))
        ) FILTER (WHERE story_at IS NOT NULL) AS story_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - event_at))
        ) FILTER (WHERE story_at IS NOT NULL) AS story_p95_s,
        extract(epoch FROM (
            now() - min(event_at) FILTER (
                WHERE event_at IS NOT NULL AND story_at IS NULL
            )
        )) AS oldest_story_pending_s,
        count(*) FILTER (
            WHERE story_at IS NOT NULL AND event_at >= observed_at
        )::int AS observed_story_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - observed_at))
        ) FILTER (
            WHERE story_at IS NOT NULL AND event_at >= observed_at
        ) AS observed_story_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - observed_at))
        ) FILTER (
            WHERE story_at IS NOT NULL AND event_at >= observed_at
        ) AS observed_story_p95_s,
        count(*) FILTER (
            WHERE event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        )::int AS published_event_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - published_at))
        ) FILTER (
            WHERE event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS published_event_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (event_at - published_at))
        ) FILTER (
            WHERE event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS published_event_p95_s,
        count(*) FILTER (
            WHERE story_at IS NOT NULL
              AND event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        )::int AS published_story_samples,
        percentile_cont(0.5) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - published_at))
        ) FILTER (
            WHERE story_at IS NOT NULL
              AND event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS published_story_p50_s,
        percentile_cont(0.95) WITHIN GROUP (
            ORDER BY extract(epoch FROM (greatest(story_at, event_at) - published_at))
        ) FILTER (
            WHERE story_at IS NOT NULL
              AND event_at >= published_at
              AND published_at >= observed_at - interval '7 days'
              AND published_at <= observed_at + interval '5 minutes'
        ) AS published_story_p95_s,

        (SELECT extract(epoch FROM (now() - min(observed_at)))
         FROM raw_items WHERE relevance = 'pending') AS oldest_classification_pending_s,
        (SELECT extract(epoch FROM (now() - min(r.classified_at)))
         FROM raw_items r
         WHERE r.relevance = 'relevant' AND r.classified_at IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM articles a WHERE a.raw_item_id = r.id))
            AS oldest_enrichment_pending_s,
        (SELECT extract(epoch FROM (now() - min(a.fetched_at)))
         FROM articles a
         JOIN raw_items r ON r.id = a.raw_item_id
         WHERE r.relevance <> 'failed' AND NOT EXISTS (
             SELECT 1 FROM event_memberships m WHERE m.article_id = a.id
         )) AS oldest_correlation_pending_s
    FROM journeys
    """
)


# The default random_page_cost (4, spinning disks) prices an index-only scan of the
# anti-joins' few-MB indexes (c5a89f55cbb7) above walking event_memberships whole; the
# database is on SSDs, where 1.1 is the usual figure. Until the end of the transaction.
_PLANNER_COSTS = text("SELECT set_config('random_page_cost', '1.1', true)")

# Only read when the window saw nothing: when it saw something, the newest
# observation is the window's own `latest_observed_at`.
_NEWEST_OBSERVED_SQL = text("SELECT max(observed_at) AS newest_observed_at FROM raw_items")


def _int(row: Any, key: str) -> int:
    return int(row.get(key) or 0)


def _float(row: Any, key: str) -> float | None:
    value = row.get(key)
    return round(float(value), 3) if value is not None else None


def _time(row: Any, key: str) -> str | None:
    value = row.get(key)
    if value is None:
        return None
    return value.isoformat() if isinstance(value, datetime) else str(value)


def _latency(row: Any, prefix: str, samples: int) -> dict[str, int | float | None]:
    return {
        "samples": samples,
        "p50_s": _float(row, f"{prefix}_p50_s"),
        "p95_s": _float(row, f"{prefix}_p95_s"),
    }


def _clamped(window_hours: int) -> int:
    return max(MIN_WINDOW_HOURS, min(MAX_WINDOW_HOURS, int(window_hours)))


# /healthz reads freshness from here: the query reads the whole pipeline, and a probe
# every few seconds must not be able to pile copies onto a struggling database.
CACHE_TTL_S = 60
# A database-down answer (database_failed) is kept only this long: probes must not hammer a
# down database, and a recovered one must not read as down for a minute.
DB_DOWN_CACHE_S = 10
_cache: dict[int, tuple[float, dict[str, Any]]] = {}
_cache_lock = asyncio.Lock()


def reset_cache() -> None:
    """Forget every cached result (tests: each runs on its own event loop)."""
    global _cache_lock
    _cache.clear()
    _cache_lock = asyncio.Lock()


async def cached(db: AsyncSession, *, window_hours: int = WINDOW_HOURS) -> dict[str, Any]:
    """`pipeline_freshness`, at most once a minute per window in this process.
    The "unavailable" answer is cached too: that is when a re-run hurts most. One that says
    the database is down (database_failed) is cached for DB_DOWN_CACHE_S only."""
    window_hours = _clamped(window_hours)
    # ponytail: one lock for all windows; probes ask for one window in practice.
    async with _cache_lock:
        hit = _cache.get(window_hours)
        if hit is not None:
            ttl = DB_DOWN_CACHE_S if hit[1].get("database_failed") else CACHE_TTL_S
            if time.monotonic() - hit[0] < ttl:
                return hit[1]
        # as_of: when the query ran, so a cached answer is not read as now.
        result = {**await pipeline_freshness(db, window_hours=window_hours), "as_of": datetime.now(UTC).isoformat()}
        _cache[window_hours] = (time.monotonic(), result)
        return result


async def pipeline_freshness(
    db: AsyncSession,
    *,
    window_hours: int = WINDOW_HOURS,
) -> dict[str, Any]:
    """Return stage counts and clocks without ever raising to ``/healthz``.

    A bounded window lets operators distinguish a recovered live path from an
    older catch-up cohort. The default remains 24 hours for existing callers.

    ``ok`` is False and ``stalled`` True when the window observed nothing: the
    collector stopped, and every stage clock below is empty rather than fast
    (2026-09-29: ``ok: true`` beside ``observation.count: 0`` for a day).
    ``newest_observed_at`` then says since when. It is telemetry, not
    liveness: ``/healthz`` still answers "ok" on a paused pipeline.
    """
    window_hours = _clamped(window_hours)
    try:
        await db.execute(_PLANNER_COSTS)
        result = await db.execute(_FRESHNESS_SQL, {"window_hours": window_hours})
        row = result.mappings().one()
    except Exception as exc:  # noqa: BLE001 - a slow or failed telemetry query is not an outage
        logger.exception("pipeline_freshness_unavailable")
        out = {"ok": None, "window_hours": window_hours, "error": "unavailable"}
        # Unless the database is down: /healthz answers 503 on it (SELECT 1 passes while /dev/shm is full).
        return {**out, "database_failed": True} if sqlstate_in_chain(exc, DB_DOWN_SQLSTATES) else out

    observed = _int(row, "observed_count")
    newest = _time(row, "latest_observed_at")
    if not observed:
        try:
            newest = _time((await db.execute(_NEWEST_OBSERVED_SQL)).mappings().one(), "newest_observed_at")
        except Exception:  # noqa: BLE001 - still stalled; only "since when" is unknown
            logger.exception("newest_observation_unavailable")
    published_samples = _int(row, "publish_observe_samples")
    enriched = _int(row, "enriched_count")
    return {
        "ok": observed > 0,
        "stalled": not observed,
        "newest_observed_at": newest,
        "window_hours": window_hours,
        "observation": {
            "count": observed,
            "latest_at": _time(row, "latest_observed_at"),
            "publish_to_observe": _latency(row, "publish_observe", published_samples),
        },
        "classification": {
            "completed": _int(row, "classified_count"),
            "pending": _int(row, "classification_pending"),
            "oldest_pending_s": _float(row, "oldest_classification_pending_s"),
            "latency": _latency(row, "classify", _int(row, "classify_samples")),
        },
        "enrichment": {
            "eligible": _int(row, "enrichment_eligible"),
            "completed": enriched,
            "pending": _int(row, "enrichment_pending"),
            "oldest_pending_s": _float(row, "oldest_enrichment_pending_s"),
            "latency": _latency(row, "enrich", _int(row, "enrich_samples")),
        },
        "correlation": {
            "eligible": enriched,
            "completed": _int(row, "correlated_count"),
            "pending": _int(row, "correlation_pending"),
            "oldest_pending_s": _float(row, "oldest_correlation_pending_s"),
            "latest_at": _time(row, "latest_event_at"),
            "latency": _latency(row, "correlate", _int(row, "correlate_samples")),
        },
        "story_visibility": {
            "eligible": _int(row, "correlated_count"),
            "completed": _int(row, "story_visible_count"),
            "pending": _int(row, "story_pending"),
            "oldest_pending_s": _float(row, "oldest_story_pending_s"),
            "latest_at": _time(row, "latest_story_at"),
            "latency": _latency(row, "story", _int(row, "story_samples")),
        },
        "end_to_end": {
            "observe_to_event": _latency(
                row, "observed_event", _int(row, "observed_event_samples")
            ),
            "publish_to_event": _latency(
                row, "published_event", _int(row, "published_event_samples")
            ),
            "observe_to_story": _latency(
                row, "observed_story", _int(row, "observed_story_samples")
            ),
            "publish_to_story": _latency(
                row, "published_story", _int(row, "published_story_samples")
            ),
        },
    }


# Each stage's completion clock, as _FRESHNESS_SQL reads it: observed_at and
# classified_at on raw_items, an enriched (relevant) item's article fetched_at, an
# article's membership created_at. One row per raw item and per article
# (uq_articles_raw_item, uq_event_memberships_article), so no first-of-many here.
# raw_items (with its article) is read once; each row stamps up to three stages.
_THROUGHPUT_SQL = text(
    """
    WITH since AS (SELECT date_trunc('hour', now(), 'UTC') - make_interval(hours => :hours - 1) AS t),
    stamps AS (
        SELECT s.stage, s.at
        FROM raw_items r
        LEFT JOIN articles a ON a.raw_item_id = r.id
        CROSS JOIN LATERAL (VALUES ('observed', r.observed_at), ('classified', r.classified_at),
                                   ('enriched', CASE WHEN r.relevance = 'relevant' THEN a.fetched_at END)) s(stage, at)
        UNION ALL
        SELECT 'correlated', m.created_at FROM event_memberships m
    )
    SELECT date_trunc('hour', at, 'UTC') AS hour,
           count(*) FILTER (WHERE stage = 'observed')::int AS observed,
           count(*) FILTER (WHERE stage = 'classified')::int AS classified,
           count(*) FILTER (WHERE stage = 'enriched')::int AS enriched,
           count(*) FILTER (WHERE stage = 'correlated')::int AS correlated
    FROM stamps, since WHERE at >= since.t
    GROUP BY 1 ORDER BY 1 DESC
    """
)


async def stage_throughput(db: AsyncSession, hours: int = WINDOW_HOURS) -> list[dict[str, Any]]:
    """Items completing each stage per UTC hour over the last `hours` hours
    (clamped 1..168; the current hour is partial), newest first. Hours where
    nothing completed are absent."""
    # No index on these clocks: whole-table scans. Parallel workers' shared memory filling
    # /dev/shm took the database down on 2026-10-16 and 2026-10-20; a founder page must not.
    await db.execute(text("SELECT set_config('max_parallel_workers_per_gather', '0', true)"))
    rows = (await db.execute(_THROUGHPUT_SQL, {"hours": _clamped(hours)})).mappings().all()
    return [{**r, "hour": r["hour"].isoformat()} for r in rows]
