"""Admin routes: static-token guarded operational triggers, and the /admin
dashboard's own account-guarded routes (founder decision D1, 2026-09-23).

GET  /api/v1/admin/sources?days=7          — every source, its last poll and its counters (T-015)
POST /api/v1/admin/sources                 — add a feed; collected from the next cycle (audited)
POST /api/v1/admin/sources/{slug}/enabled  — pause (a reason is required) or resume (audited)
"""

import asyncio
import datetime as dt
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import AfterValidator, BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import require_admin, require_admin_user
from common import admin_audit, budget, outlets, spend, stream
from common.config import get_settings
from common.db import QUERY_CANCELED, get_db, sqlstate_in_chain
from common.imagehash import public_http_url
from common.languages import LANGUAGES
from common.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)
PRIVATE = {"Cache-Control": "no-store"}


@router.get("/api/v1/admin/status", dependencies=[Depends(require_admin)])
async def pipeline_status():
    """What the pipeline knows about itself: the LLM balance the worker last
    recorded and the floor it stops collecting under. Absent until the worker
    has asked OpenRouter once."""
    rec = await budget.current()
    return {
        "llm_balance_usd": rec["balance"] if rec else None,
        "llm_balance_at": rec["at"] if rec else None,
        "llm_budget_floor_usd": get_settings().prism_llm_budget_floor_usd,
        "collecting": not budget.below_floor(rec),
    }


@router.post("/api/v1/admin/pipeline/run", dependencies=[Depends(require_admin)])
async def trigger_pipeline():
    # Ingestion runs in the worker; the API only signals it. Running
    # collectors in-process doubled GDELT load and starved API workers.
    await stream.publish(stream.ADMIN_TRIGGERS, {"requested_by": "admin-endpoint"})
    logger.info("admin_trigger_published")
    return {"status": "ingestion trigger queued for worker"}


@router.get("/api/v1/admin/me")
async def admin_me(email: str = Depends(require_admin_user)):
    """Whether this account may open /admin. The page asks before it shows
    anything; the routes behind it check again on every call."""
    return {"email": email}


@router.get("/api/v1/admin/audit")
async def admin_audit_log(
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    return {"entries": await admin_audit.recent(db, limit)}


# ── /admin/sources (T-015) ──────────────────────────────────────────────────
# One scan of the window's raw_items, joined one-to-one to its article
# (uq_articles_raw_item, migration b8c4f1d20e57) and its membership
# (uq_event_memberships_article), so plain counts never double. Measured on production 2026-12-12 (7 days, 43k of 448k rows): 0.45 s
# with no index on created_at; the timeout bounds a bad day. ix_raw_items_created_at
# (migration c3f7b5364927, for the placeholder block-list) lets the planner read the window instead of the whole table.
COUNTERS_TIMEOUT = "10s"
COST_TIMEOUT_S = 3  # a hung Redis must not hang the page: the cost then reads as unknown
_COUNTERS = text(
    """
    SELECT r.source_id,
           CASE WHEN GROUPING((r.created_at AT TIME ZONE 'UTC')::date) = 0
                THEN (r.created_at AT TIME ZONE 'UTC')::date END AS day,
           count(*) AS fetched,
           count(*) FILTER (WHERE r.relevance = 'rejected') AS rejected,
           count(*) FILTER (WHERE r.relevance IN ('relevant', 'rejected')) AS gated,
           count(*) FILTER (WHERE r.relevance = 'duplicate') AS duplicates,
           count(a.id) FILTER (WHERE a.retrieval_tier IN ('body', 'title')) AS snippets,
           count(a.id) FILTER (WHERE a.retrieval_tier <> 'duplicate_url') AS articles,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY a.word_count)
               FILTER (WHERE a.retrieval_tier <> 'duplicate_url') AS median_words,
           count(m.id) FILTER (WHERE m.match_type <> 'new_event' AND a.retrieval_tier <> 'duplicate_url') AS attached,
           count(m.id) FILTER (WHERE a.retrieval_tier <> 'duplicate_url') AS placed
    FROM raw_items r
    LEFT JOIN articles a ON a.raw_item_id = r.id
    LEFT JOIN event_memberships m ON m.article_id = a.id
    WHERE r.created_at >= :since
    GROUP BY GROUPING SETS ((r.source_id), (r.source_id, (r.created_at AT TIME ZONE 'UTC')::date))
    """
)


def _kn(k: int, n: int) -> dict[str, int] | None:
    return {"k": k, "n": n} if n else None


async def _counters(db: AsyncSession, since: dt.datetime) -> tuple[dict, dict] | None:
    """(totals by source id, fetched by source id and day), or None when the
    query ran out of time. It runs in a savepoint, so a cancel aborts only it
    and the page still reads every source and its controls."""
    try:
        async with db.begin_nested():
            await db.execute(text(f"SET LOCAL statement_timeout = '{COUNTERS_TIMEOUT}'"))
            counted = (await db.execute(_COUNTERS, {"since": since})).mappings().all()
    except DBAPIError as exc:
        if not sqlstate_in_chain(exc, {QUERY_CANCELED}):
            raise
        logger.warning("source_counters_timed_out", timeout=COUNTERS_TIMEOUT)
        return None
    totals: dict[Any, Any] = {}
    per_day: dict[Any, dict[dt.date, int]] = {}
    for r in counted:
        if r["day"] is None:
            totals[r["source_id"]] = r
        else:
            per_day.setdefault(r["source_id"], {})[r["day"]] = r["fetched"]
    return totals, per_day


async def _costs(days: int, today: dt.date) -> tuple[int, dict[str, float]]:
    """Attributed cost, or none at all when Redis is away or hung."""
    try:
        return await asyncio.wait_for(spend.by_source(days, today), COST_TIMEOUT_S)
    except Exception as exc:  # noqa: BLE001 — the counters stand without the cost; it prints as unknown
        logger.warning("source_cost_unreadable", error=str(exc)[:160] or type(exc).__name__)
        return 0, {}


_UNCOUNTED = dict.fromkeys(("fetched", "fetched_by_day", "rejected", "duplicate", "snippet", "median_words", "attached"))


def _counted(t: Any, by_day: dict[dt.date, int], window: list[dt.date]) -> dict[str, Any]:
    """One source's counters as k and n, null when n is 0; a source with no
    item in the window fetched 0 and has nothing else to count."""
    strip = [{"day": d.isoformat(), "fetched": by_day.get(d, 0)} for d in window]
    if t is None:
        return {**_UNCOUNTED, "fetched": 0, "fetched_by_day": strip}
    return {
        "fetched": t["fetched"],
        "fetched_by_day": strip,
        "rejected": _kn(t["rejected"], t["gated"]),
        "duplicate": _kn(t["duplicates"], t["fetched"]),
        "snippet": _kn(t["snippets"], t["articles"]),
        "median_words": {"value": round(t["median_words"]), "n": t["articles"]} if t["articles"] else None,
        "attached": _kn(t["attached"], t["placed"]),
    }


@router.get("/api/v1/admin/sources")
async def list_sources(
    response: Response,
    days: Annotated[int, Query(ge=1, le=31)] = 7,
    _: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """Every source with its last poll and, over the last `days` UTC days, the
    counters as raw k and n (null when n is 0), fetched per day, and the cost
    attributed to it (null when nothing was attributed). When the counters
    time out every row still comes back, its counters null, with
    `counters_unavailable` set, so pause and resume stay usable."""
    response.headers.update(PRIVATE)
    today = dt.datetime.now(dt.UTC).date()
    window = [today - dt.timedelta(days=i) for i in range(days - 1, -1, -1)]
    counted = await _counters(db, dt.datetime.combine(window[0], dt.time(), dt.UTC))
    sources = (await db.execute(text(
        "SELECT id, slug, name, source_type, publisher, country, language, state, sector, url, enabled, "
        "paused_reason, watermark FROM sources ORDER BY slug"))).mappings().all()
    cost_days, costs = await _costs(days, today)
    out = []
    for s in sources:
        wm = s["watermark"] or {}
        out.append({
            **{k: s[k] for k in ("slug", "name", "source_type", "publisher", "country", "language", "state",
                                 "sector", "url", "enabled", "paused_reason")},
            "checked_at": wm.get("rss_last_checked_at"),
            "ok_at": wm.get("rss_last_success_at"),
            "fail_count": int(wm.get("rss_fail_count") or 0),
            **(_counted(counted[0].get(s["id"]), counted[1].get(s["id"], {}), window) if counted else _UNCOUNTED),
            "cost_usd": round(costs[s["slug"]], 5) if s["slug"] in costs else None,
        })
    return {"days": days, "window_start": window[0].isoformat(), "cost_recorded_days": cost_days,
            "counters_unavailable": counted is None, "sources": out}


def _known_language(code: str) -> str:
    if code not in LANGUAGES:
        raise ValueError(f"not a language Prism reads: {code}")
    return code


class SourceIn(BaseModel):
    slug: Annotated[str, Field(pattern=r"^[a-z0-9_]{2,40}$")]
    name: Annotated[str, Field(min_length=1, max_length=200)]
    url: Annotated[str, Field(max_length=2000)]  # http(s) and a public host: public_http_url, in the route
    publisher: Annotated[str | None, Field(pattern=r"^[a-z0-9_]{2,40}$")] = None
    country: Annotated[str, Field(pattern=r"^[A-Z]{2}$")]
    language: Annotated[str, AfterValidator(_known_language)]
    state: Annotated[str | None, Field(pattern=r"^IN-[A-Z]{2}$")] = None


@router.post("/api/v1/admin/sources")
async def add_source(
    body: SourceIn,
    response: Response,
    actor: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """A new rss row, enabled: the collector reads it on its next cycle. No
    sector: the gate and the classifier decide what a feed's items are about."""
    response.headers.update(PRIVATE)
    # The worker will fetch this from inside the deployment (getaddrinfo blocks).
    if not await asyncio.to_thread(public_http_url, body.url):
        raise HTTPException(status_code=422, detail="the feed address is not a public http(s) host")
    if taken := await _taken(db, body.slug, body.url):
        raise HTTPException(status_code=409, detail=f"already a source: {taken}")
    try:
        await db.execute(text(
            "INSERT INTO sources (id, slug, name, source_type, publisher, country, language, state, url, enabled) "
            "VALUES (gen_random_uuid(), :slug, :name, 'rss', :publisher, :country, :language, :state, :url, true)"),
            body.model_dump())
    except IntegrityError as exc:  # the slug was taken between the check and the insert
        raise HTTPException(status_code=409, detail=f"already a source: {body.slug}") from exc
    await admin_audit.audit(db, actor, "source.add", body.slug, body.model_dump())
    await db.commit()
    _sources_changed()
    return {"slug": body.slug, "enabled": True}


async def _taken(db: AsyncSession, slug: str, url: str) -> str | None:
    """The source already holding this slug or feed address.
    ponytail: sources.url has no unique index, so two adds of one URL racing
    under different slugs both land; add one if the form ever has more than founders."""
    return (await db.execute(text("SELECT slug FROM sources WHERE slug = :s OR url = :u LIMIT 1"),
                             {"s": slug, "u": url})).scalar()


class EnabledIn(BaseModel):
    enabled: bool
    reason: Annotated[str | None, Field(max_length=500)] = None


@router.post("/api/v1/admin/sources/{slug}/enabled")
async def set_source_enabled(
    slug: str,
    body: EnabledIn,
    response: Response,
    actor: str = Depends(require_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """Pause (the reason is kept on the row: it is where a legal hold is
    written) or resume (the reason is cleared, and kept in the audit)."""
    response.headers.update(PRIVATE)
    reason = (body.reason or "").strip() or None
    if not body.enabled and not reason:
        raise HTTPException(status_code=422, detail="say why the source is paused")
    row = (await db.execute(text("SELECT url, paused_reason FROM sources WHERE slug = :s FOR UPDATE"),
                            {"s": slug})).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="no such source")
    if body.enabled and not row["url"]:
        raise HTTPException(status_code=422, detail="this source has no feed address to collect")
    # A resume also clears the refusal rest (ingestion/rss._resting), so a feed
    # paused after repeated refusals is collected on the next cycle as promised.
    await db.execute(text(
        "UPDATE sources SET enabled = :e, paused_reason = :r, watermark = CASE WHEN :e "
        "THEN coalesce(watermark, '{}'::jsonb) - 'rss_fail_count' - 'rss_last_checked_at' ELSE watermark END "
        "WHERE slug = :s"), {"e": body.enabled, "r": None if body.enabled else reason, "s": slug})
    # The reason it replaces (a legal hold, on a pause or a resume) stays in the audit as "was".
    await admin_audit.audit(db, actor, "source.resume" if body.enabled else "source.pause", slug,
                            {"reason": reason, "was": row["paused_reason"]})
    await db.commit()
    _sources_changed()
    return {"slug": slug, "enabled": body.enabled, "paused_reason": None if body.enabled else reason}


def _sources_changed() -> None:
    """This process's outlet caches read the change now; another API process
    within its TTL (10 min registry, 5 min monitored). The collector reads the
    table itself every cycle, so collection never waits on these."""
    outlets.reset_cache()
    outlets.reset_monitored_cache()
