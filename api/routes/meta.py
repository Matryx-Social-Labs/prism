"""Meta routes: health, lens registry, taxonomy. No LLM, no heavy queries."""

import json
import time
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.stories import indexable_stories, members_sql
from api.schemas import (
    ConfigResponse,
    Features,
    FeedOut,
    LensesResponse,
    LensOut,
    SectorOut,
    SourcesResponse,
    SubsectorOut,
    TaxonomyResponse,
)
from common import freshness, outlets
from common.config import get_settings
from common.db import get_db
from common.embeddings import check_corpus_model
from common.freshness import MAX_WINDOW_HOURS, MIN_WINDOW_HOURS, WINDOW_HOURS
from common.lenses import DEFAULT_LENS, active_lenses
from common.logging import get_logger
from common.outlets import monitored, record_indexable, record_indexable_sql
from common.stories import INDEX_CANDIDATE_SQL
from common.stream import backlog
from common.taxonomy import TAXONOMY, display_name

router = APIRouter()
logger = get_logger(__name__)


def _unreachable() -> JSONResponse:
    return JSONResponse({"status": "error", "database": "unreachable"}, status_code=503)


async def _db_or_none() -> AsyncIterator[AsyncSession | None]:
    """get_db, but a session that cannot be had (pool timeout, refused) is None: /healthz
    answers its 503, not a bare 500. Closed without commit: the probe writes nothing."""
    gen = get_db()
    try:
        db = await anext(gen)
    except Exception:  # noqa: BLE001 - reported as 503 by the route
        logger.exception("healthz_database_unreachable")
        db = None
    try:
        yield db
    finally:
        await gen.aclose()


@router.get("/healthz", include_in_schema=False)
async def healthz(
    db: AsyncSession | None = Depends(_db_or_none),
    freshness_window_hours: int = Query(
        default=WINDOW_HOURS,
        ge=MIN_WINDOW_HOURS,
        le=MAX_WINDOW_HOURS,
        description="Recent observation window used for stage-latency telemetry.",
    ),
):
    """Liveness, plus the queue depth behind each stage.

    `SELECT 1` alone was the whole check, and it is exactly the wrong thing to
    measure: the pipeline's characteristic failure is not a database that stopped
    answering, it is a stage that keeps answering while its backlog grows. On
    2026-09-03 the gate approved items ~35x faster than enrichment consumed them,
    1,023 relevant articles were collected and never enriched, and nothing
    anywhere reported it. The only stream-size code in the repo was STREAM_MAXLEN,
    which silently DISCARDS old entries at 100k.

    Never fails the check on a backlog. A deep queue is a capacity problem, not a
    liveness problem, and a health endpoint that goes red on one would take the
    API out of rotation for a condition the API cannot cause or fix.

    503 when the database cannot serve: `SELECT 1` fails, or the freshness query
    failed with a connection error or a full disk (DB_DOWN_SQLSTATES; that answer is
    cached DB_DOWN_CACHE_S = 10 s, the rest 60 s). A slow freshness query (statement timeout) stays 200. Railway
    calls this only while a deployment starts, so red fails that deploy.
    """
    if db is None:
        return _unreachable()
    try:
        await db.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - reported as 503, not raised as a 500
        logger.exception("healthz_database_unreachable")
        return _unreachable()
    fresh = await freshness.cached(db, window_hours=freshness_window_hours)
    body = {
        "status": "ok",
        "streams": await backlog(),
        "freshness": {k: v for k, v in fresh.items() if k != "database_failed"},  # the route's flag
        "embeddings": await check_corpus_model(db),
    }
    if fresh.get("database_failed"):
        return JSONResponse({**body, "status": "error"}, status_code=503)
    return body


@router.get("/api/v1/lenses", response_model=LensesResponse)
async def get_lenses():
    return LensesResponse(
        lenses=[
            LensOut(slug=lens.slug, name=lens.name, tagline=lens.tagline)
            for lens in active_lenses()  # shipped lenses only; upcoming drafts excluded
        ],
        default=DEFAULT_LENS,
    )


@router.get("/api/v1/config", response_model=ConfigResponse)
async def get_config():
    """Public, the same for everyone, cached five minutes (api/cache_headers.py)."""
    settings = get_settings()
    lenses = await get_lenses()
    return ConfigResponse(
        lenses=lenses.lenses,
        default_lens=lenses.default,
        features=Features(
            podcasts=settings.prism_podcasts_serve,
            x_posts=settings.prism_x_serve,
            weekly_digest=settings.prism_digest_enabled,
        ),
        min_app_version=settings.prism_min_app_version.strip() or None,
        kill_switch_message=settings.prism_kill_switch_message.strip() or None,
    )


@router.get("/api/v1/sources", response_model=SourcesResponse)
async def get_sources(db: AsyncSession = Depends(get_db)):
    """The outlets Prism monitors, each with its last poll: the public source
    list, and the denominator every story's outlet count is out of. No feed URL,
    no error text: what is read and whether it answered, nothing operational."""
    m = await monitored(db)
    return SourcesResponse(
        outlets=m.outlets,
        checked_at=m.checked_at,
        feeds=[FeedOut(**{k: getattr(f, k) for k in FeedOut.model_fields}) for f in m.feeds],
    )


# A browser posts a CSP violation here while the policy is report-only
# (web/next.config.ts). Logged in one compact line so a wrong allowance shows up
# in the API logs before anything is enforced. Public and unauthenticated by
# nature, so the body is capped and at most CSP_LOGS_PER_MINUTE are logged.
# ponytail: a per-process minute window; a shared counter if it ever matters.
CSP_LOGS_PER_MINUTE = 60
_csp_window: list[float] = [0.0, 0]


@router.post("/api/v1/csp-report", status_code=204)
async def csp_report(request: Request):
    body = (await request.body())[:8192]
    now = time.monotonic()
    if now - _csp_window[0] >= 60:
        _csp_window[0], _csp_window[1] = now, 0
    if _csp_window[1] >= CSP_LOGS_PER_MINUTE:
        return Response(status_code=204)
    _csp_window[1] += 1
    try:
        data = json.loads(body or b"{}")
    except ValueError:
        return Response(status_code=204)
    # application/csp-report wraps it in "csp-report"; Reporting API sends a list.
    report = data.get("csp-report", data) if isinstance(data, dict) else (data[0].get("body", {}) if data else {})
    if isinstance(report, dict):
        logger.warning(
            "csp_violation",
            directive=str(report.get("effective-directive") or report.get("violated-directive") or report.get("effectiveDirective"))[:80],
            blocked=str(report.get("blocked-uri") or report.get("blockedURL") or "")[:200],
            page=str(report.get("document-uri") or report.get("documentURL") or "")[:200],
        )
    return Response(status_code=204)


class RegionOut(BaseModel):
    code: str
    name: str
    covered: bool


class RegionsResponse(BaseModel):
    country: str
    states: list[RegionOut]


@router.get("/api/v1/regions", response_model=RegionsResponse)
async def get_regions():
    """Indian states/UTs for onboarding (with a `covered` flag per state)."""
    from common.regions import states_payload

    return {"country": "IN", "states": states_payload()}


# The sitemaps read event_listing `l`, never events.projection: the month count
# opened every record's projection and was cancelled at 30 s (T-096-i).
# The records sitemap's newest-report clock, never after the rebuild that took it in.
_RECORD_LASTMOD = "LEAST(COALESCE(l.latest_published_at::timestamptz, l.last_updated_at), l.last_updated_at)"
# A record's month in the sitemap: when Prism first saw it, which never changes,
# so a record never moves between files.
_RECORD_MONTH = "to_char(l.first_seen_at AT TIME ZONE 'UTC', 'YYYY-MM')"
# Two slugs first: the cheap test spares the outlet count for the five records in six with one.
_RECORD_INDEXABLE = f"jsonb_array_length(l.source_slugs) >= 2 AND {record_indexable_sql('l', listing=True)}"
SITEMAP_MAX_URLS = 50000  # the sitemap protocol's ceiling per file


# The sitemap replies' times are already ISO strings (isoformat(), "+00:00"), so
# they are typed str: a datetime field would re-print them with "Z". Validating
# 50,000 rows costs ~45 ms and serves faster than the untyped path (T-031).
class SitemapMonth(BaseModel):
    month: str
    records: int
    lastmod: str | None


class SitemapMonths(BaseModel):
    months: list[SitemapMonth]


class SitemapRecord(BaseModel):
    id: str
    lastmod: str | None


class SitemapRecords(BaseModel):
    records: list[SitemapRecord]


class SitemapStory(BaseModel):
    slug: str
    lastmod: str | None


class SitemapStories(BaseModel):
    stories: list[SitemapStory]


class NewsRecord(BaseModel):
    id: str
    title: str
    published_at: str


class NewsRecords(BaseModel):
    records: list[NewsRecord]


class AtomRecord(BaseModel):
    id: str
    title: str
    summary: str | None
    updated: str


class AtomRecords(BaseModel):
    records: list[AtomRecord]


@router.get("/api/v1/sitemap/records/months", response_model=SitemapMonths)
async def sitemap_record_months(db: AsyncSession = Depends(get_db)):
    """The files of the records sitemap index: one per month with an indexed
    record, newest first, with how many it lists and its newest lastmod. One file
    stopped at 50,000 URLs and, at ~300 indexable records a day, would have
    dropped the oldest without a word within three months (2026-11-02)."""
    rows = (
        await db.execute(
            text(
                f"""
                SELECT {_RECORD_MONTH}, count(*), max({_RECORD_LASTMOD})
                FROM event_listing l
                WHERE {_RECORD_INDEXABLE}
                GROUP BY 1 ORDER BY 1 DESC
                """
            )
        )
    ).all()
    return {"months": [{"month": r[0], "records": r[1], "lastmod": r[2].isoformat() if r[2] else None} for r in rows]}


@router.get("/api/v1/sitemap/records", response_model=SitemapRecords)
async def sitemap_records(
    month: Annotated[str | None, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")] = None,
    db: AsyncSession = Depends(get_db),
):
    """Every indexed record's id and last change, newest first: one month's file
    of the records sitemap (`month=YYYY-MM`), or all of them up to the protocol's
    ceiling when no month is given (the single file's old answer).

    Only records that ask to be indexed (common/outlets.record_indexable: two
    outlets or more), so the sitemap never offers a page whose robots say no.

    `lastmod` is the newest report's publication (the projection's
    `latest_published_at`), never after the record was last rebuilt with it:
    `last_updated_at` alone is the rebuild clock, and hundreds of URLs sharing
    one rebuild hour is what makes Google stop trusting lastmod (audit 01
    P2-11). A record without a dated report falls back to the rebuild clock."""
    rows = (
        await db.execute(
            text(
                f"""
                SELECT l.event_id, {_RECORD_LASTMOD}
                FROM event_listing l
                WHERE {_RECORD_INDEXABLE}
                  AND (CAST(:month AS text) IS NULL OR {_RECORD_MONTH} = :month)
                ORDER BY l.last_updated_at DESC LIMIT {SITEMAP_MAX_URLS}
                """
            ),
            {"month": month},
        )
    ).all()
    return {"records": [{"id": str(r[0]), "lastmod": r[1].isoformat() if r[1] else None} for r in rows]}


@router.get("/api/v1/sitemap/stories", response_model=SitemapStories)
async def sitemap_stories(db: AsyncSession = Depends(get_db)):
    """Every story whose page asks to be indexed (common/stories.story_indexable:
    judge-built, two developments, two outlets), newest change first, up to the
    protocol's ceiling. Dormant stories too: the page's robots do not read the status,
    and the list's 50 rows were all the sitemap used to see. Merged and shadow stories
    are never served. `lastmod` is the story's last change."""
    rows = (
        await db.execute(
            text(
                f"""
                SELECT slug, last_updated_at, {members_sql("stories")} AS member_event_ids, hero_event_id, anchor_event_id,
                       source_count
                FROM stories WHERE {INDEX_CANDIDATE_SQL}
                ORDER BY last_updated_at DESC LIMIT {SITEMAP_MAX_URLS}
                """
            )
        )
    ).mappings().all()
    stories = await indexable_stories(db, rows)
    return {"stories": [{"slug": r["slug"], "lastmod": r["last_updated_at"].isoformat() if r["last_updated_at"] else None}
                        for r in stories]}


NEWS_SITEMAP_CAP = 1000  # Google News reads at most 1,000 URLs per sitemap


@router.get("/api/v1/sitemap/news", response_model=NewsRecords)
async def sitemap_news(db: AsyncSession = Depends(get_db)):
    """The news sitemap's records: every served record that asks to be indexed
    (the records sitemap's rule) and was FIRST reported in the last 48 hours,
    which is all Google News reads. Its own query: the web used to filter the
    feed's newest hundred and listed about 10 of the hundreds eligible (audit
    A4). The date is the first report's publication, never when we last
    touched the record, and a record whose reports carry no date is not listed.

    `last_updated_at` bounds the scan first (its index): a record first
    reported in the window was necessarily rebuilt inside it."""
    rows = (
        await db.execute(
            text(
                """
                SELECT e.id, e.title, f.published_at, e.projection->'source_slugs' FROM events e
                CROSS JOIN LATERAL (
                    SELECT min(ri.published_at) AS published_at
                    FROM event_memberships em
                    JOIN articles a ON a.id = em.article_id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    WHERE em.event_id = e.id
                ) f
                WHERE COALESCE(jsonb_array_length(e.projection->'source_slugs'), 0) >= 2
                  AND e.merged_into IS NULL
                  AND e.last_updated_at >= now() - interval '48 hours'
                  AND f.published_at >= now() - interval '48 hours'
                ORDER BY f.published_at DESC
                """
            )
        )
    ).all()
    reg = await outlets.registry(db)
    listed = [r for r in rows if record_indexable(r[3] or [], reg)][:NEWS_SITEMAP_CAP]
    return {"records": [{"id": str(r[0]), "title": r[1], "published_at": r[2].isoformat()} for r in listed]}


ATOM_ENTRIES = 50
_ATOM_SCAN = 200  # two sources in SQL can be one publisher (two feeds of one masthead)


@router.get("/api/v1/sitemap/atom", response_model=AtomRecords)
async def sitemap_atom(db: AsyncSession = Depends(get_db)):
    """The Atom feed's records (web /feed.xml): the newest records that ask to
    be indexed (the records sitemap's rule), newest report first. `updated` is
    the newest report's publication, never when Prism last rebuilt the record,
    and never later than that rebuild: a feed that stamps its report in the
    future cannot pin a record to the top. A record whose reports carry no
    date is not listed. `summary` is the record's own, never article text."""
    rows = (
        await db.execute(
            text(
                """
                SELECT e.id, e.title, e.summary, t.slugs, t.updated
                FROM (
                    SELECT l.event_id, l.source_slugs AS slugs,
                           LEAST(l.latest_published_at::timestamptz, l.last_updated_at) AS updated
                    FROM event_listing l
                    WHERE jsonb_array_length(l.source_slugs) >= 2 AND l.latest_published_at IS NOT NULL
                    ORDER BY updated DESC LIMIT :scan
                ) t JOIN events e ON e.id = t.event_id
                ORDER BY t.updated DESC
                """
            ),
            {"scan": _ATOM_SCAN},
        )
    ).mappings().all()
    reg = await outlets.registry(db)
    listed = [r for r in rows if record_indexable(r["slugs"] or [], reg)][:ATOM_ENTRIES]
    return {"records": [
        {"id": str(r["id"]), "title": r["title"], "summary": r["summary"] or None, "updated": r["updated"].isoformat()}
        for r in listed
    ]}


@router.get("/api/v1/taxonomy", response_model=TaxonomyResponse)
async def get_taxonomy():
    return TaxonomyResponse(
        sectors=[
            SectorOut(
                slug=sector,
                name=display_name(sector),
                subsectors=[SubsectorOut(slug=sub, name=display_name(sub)) for sub in subs],
            )
            for sector, subs in TAXONOMY.items()
        ]
    )
