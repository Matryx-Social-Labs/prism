"""The SQL behind the state hubs and the day archive (api/routes/hubs.py).
Moved out of the route module word for word (T-031)."""

import datetime as dt

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.entities import indexable_sql
from api.queries.records import CVE_ONLY_JSON
from common.images import placeholders, report_photo_join

# A served record, as the feed serves it: not merged away, from at least one
# report, and not wholly a raw-record feed (api/queries/records._WINDOW_FILTERS).
# first_seen_days carries an inlined copy (its CTE): change it with this.
_SERVED = """e.merged_into IS NULL
    AND COALESCE(jsonb_array_length(e.projection->'source_slugs'), 0) > 0
    AND NOT ((e.projection->'source_slugs') <@ CAST(:cve_only AS jsonb))"""

# Every report of the given records with its stored claims, as the story page
# reads them (api/queries/entities._QUOTED_RECORD_SOURCES); the text only where
# there are claims to check against it.
_RECORD_SOURCES = text(
    """
    SELECT em.event_id, a.id AS article_id, src.name AS source_name, ri.url, ri.url_canonical,
           ri.published_at, ri.language AS lang, c.claims,
           CASE WHEN jsonb_array_length(c.claims) > 0 THEN a.clean_text END AS clean_text
    FROM event_memberships em
    JOIN articles a ON a.id = em.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id
    LEFT JOIN enrichments en ON en.article_id = a.id
    CROSS JOIN LATERAL (SELECT CASE WHEN jsonb_typeof(en.shared_fields -> 'claims') = 'array'
                                    THEN en.shared_fields -> 'claims' END AS claims) c
    WHERE em.event_id = ANY(CAST(:ids AS uuid[]))
    ORDER BY em.event_id, ri.published_at DESC NULLS LAST, a.id
    """
)


async def record_sources(db: AsyncSession, event_ids: list[str]):
    return (await db.execute(_RECORD_SOURCES, {"ids": event_ids})).mappings().all()


async def recent_hub_records(db: AsyncSession, codes: list[str], days: int):
    """Every served record of two or more slugs placed in one of these states in the window."""
    return (
        await db.execute(
            text(
                f"""
                SELECT DISTINCT e.id, r.code, e.projection->'source_slugs' AS slugs
                FROM events e CROSS JOIN LATERAL unnest(e.regions) AS r(code)
                WHERE r.code = ANY(:codes)
                  AND e.first_seen_at >= now() - make_interval(days => :days)
                  AND COALESCE(jsonb_array_length(e.projection->'source_slugs'), 0) >= 2
                  AND {_SERVED}
                """
            ),
            {"codes": codes, "days": days, "cve_only": CVE_ONLY_JSON},
        )
    ).all()


async def placed_records(db: AsyncSession, code: str, days: int):
    """The served records placed in one state over the window, newest first."""
    return (
        (
            await db.execute(
                text(
                    # The state and the window first: the projection is TOASTed,
                    # and unpacking it for every event is most of a scan's cost.
                    f"""
                WITH placed AS MATERIALIZED (
                    SELECT e.id, e.subject_path, e.first_seen_at, e.merged_into, e.projection FROM events e
                    WHERE :code = ANY(e.regions) AND e.first_seen_at >= now() - make_interval(days => :days)
                )
                SELECT e.id, e.subject_path, e.projection->'source_slugs' AS slugs,
                       e.projection->'languages' AS langs
                FROM placed e
                WHERE {_SERVED}
                ORDER BY e.first_seen_at DESC
                """
                ),
                {"code": code, "days": days, "cve_only": CVE_ONLY_JSON},
            )
        )
        .mappings()
        .all()
    )


async def entity_qid(db: AsyncSession, slug: str):
    return (
        await db.execute(text("SELECT qid FROM entities WHERE slug = :s"), {"s": slug})
    ).scalar_one_or_none()


async def feed_item_rows(db: AsyncSession, ids: list[str]):
    return (
        (
            await db.execute(
                text(
                    f"""
                SELECT e.id, e.title, e.summary, e.sector, e.subsector, e.subject_path, e.regions,
                       img.image_url AS image_url, e.projection, e.last_updated_at, e.occurred_at,
                       img.slug AS image_source_slug
                FROM events e
                {report_photo_join("e")}
                WHERE e.id = ANY(CAST(:ids AS uuid[]))
                """
                ),
                {"ids": ids, "placeholders": list(await placeholders(db))},
            )
        )
        .mappings()
        .all()
    )


async def record_cast(db: AsyncSession, event_ids: list[str]):
    """The entities named in each of these records, with their names and aliases."""
    return (
        (
            await db.execute(
                text(
                    "SELECT ee.event_id, en.slug, en.name, en.aliases FROM event_entities ee "
                    "JOIN entities en ON en.id = ee.entity_id WHERE ee.event_id = ANY(CAST(:ids AS uuid[]))"
                ),
                {"ids": event_ids},
            )
        )
        .mappings()
        .all()
    )


async def indexable_slugs(db: AsyncSession, slugs: list[str]):
    """(slug, does its page ask to be indexed) for these entities."""
    return (
        await db.execute(
            text(
                f"SELECT en.slug, {indexable_sql('en.id')} FROM entities en WHERE en.slug = ANY(:s)"
            ),
            {"s": slugs},
        )
    ).all()


async def read_days(db: AsyncSession):
    """Per IST day, the first and last article Prism fetched."""
    return (
        await db.execute(
            text(
                "SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS day, min(created_at), max(created_at) "
                "FROM articles GROUP BY 1"
            )
        )
    ).all()


async def first_seen_days(db: AsyncSession):
    """Per served record (the _SERVED rule, inlined), its first-seen IST day and, from two
    slugs up, its slugs. The CTE detoasts each projection once, not ~4 times: prod
    2026-12-10, 224k rows, 4.9-5.2 s → 2.5-3.4 s exec, same rows. No date bound or
    LIMIT is possible (every day from the first read); the real bound is a rollup (T-033)."""
    return (
        await db.execute(
            text(
                """
                WITH p AS MATERIALIZED (
                    SELECT e.first_seen_at, e.projection->'source_slugs' AS slugs FROM events e WHERE e.merged_into IS NULL
                )
                SELECT (p.first_seen_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
                       CASE WHEN jsonb_array_length(p.slugs) >= 2 THEN p.slugs END AS slugs
                FROM p WHERE COALESCE(jsonb_array_length(p.slugs), 0) > 0 AND NOT (p.slugs <@ CAST(:cve_only AS jsonb))
                """
            ),
            {"cve_only": CVE_ONLY_JSON},
        )
    ).all()


async def reading_window(db: AsyncSession, start: dt.datetime, end: dt.datetime):
    return (
        (
            await db.execute(
                text(
                    """
                SELECT min(created_at) AS first_ever,
                       min(created_at) FILTER (WHERE created_at >= :start AND created_at < :end) AS first,
                       max(created_at) FILTER (WHERE created_at >= :start AND created_at < :end) AS last,
                       max(created_at) FILTER (WHERE created_at < :start) AS prev_read,
                       min(created_at) FILTER (WHERE created_at >= :end) AS next_read
                FROM articles
                """
                ),
                {"start": start, "end": end},
            )
        )
        .mappings()
        .one()
    )


async def day_records(db: AsyncSession, start: dt.datetime, end: dt.datetime):
    return (
        await db.execute(
            text(
                f"""
                SELECT e.id, e.projection->'source_slugs' AS slugs FROM events e
                WHERE e.first_seen_at >= :start AND e.first_seen_at < :end AND {_SERVED}
                """
            ),
            {"start": start, "end": end, "cve_only": CVE_ONLY_JSON},
        )
    ).all()
