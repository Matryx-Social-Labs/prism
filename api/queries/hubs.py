"""The SQL behind the state hubs and the day archive (api/routes/hubs.py).
Moved out of the route module word for word (T-031)."""

import datetime as dt

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.entities import indexable_sql
from api.queries.listing import CVE_ONLY_JSON, SERVED
from common.images import placeholders, report_photo_join

_RECENT_HUB_RECORDS = text(
    f"""
    SELECT DISTINCT l.event_id AS id, r.code, l.source_slugs AS slugs
    FROM event_listing l CROSS JOIN LATERAL unnest(l.regions) AS r(code)
    WHERE r.code = ANY(:codes)
      AND l.first_seen_at >= now() - make_interval(days => :days)
      AND COALESCE(jsonb_array_length(l.source_slugs), 0) >= 2
      AND {SERVED}
    """
)

# Subject and languages only for records of two or more slugs: the route reads
# them only for records that pass record_indexable, which needs two outlets.
_PLACED_RECORDS = text(
    f"""
    SELECT l.event_id AS id, e.subject_path, l.source_slugs AS slugs, e.projection->'languages' AS langs
    FROM event_listing l
    LEFT JOIN events e ON e.id = l.event_id AND jsonb_array_length(l.source_slugs) >= 2
    WHERE :code = ANY(l.regions) AND l.first_seen_at >= now() - make_interval(days => :days)
      AND {SERVED}
    ORDER BY l.first_seen_at DESC
    """
)

_FIRST_SEEN_DAYS = text(
    f"""
    SELECT (l.first_seen_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
           CASE WHEN jsonb_array_length(l.source_slugs) >= 2 THEN l.source_slugs END AS slugs
    FROM event_listing l WHERE {SERVED}
    """
)

_DAY_RECORDS = text(
    f"""
    SELECT l.event_id AS id, l.source_slugs AS slugs FROM event_listing l
    WHERE l.first_seen_at >= :start AND l.first_seen_at < :end AND {SERVED}
    """
)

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
        await db.execute(_RECENT_HUB_RECORDS, {"codes": codes, "days": days, "cve_only": CVE_ONLY_JSON})
    ).all()


async def placed_records(db: AsyncSession, code: str, days: int):
    """The served records placed in one state over the window, newest first; subject_path
    and langs are NULL for a record of fewer than two slugs."""
    return (
        (await db.execute(_PLACED_RECORDS, {"code": code, "days": days, "cve_only": CVE_ONLY_JSON}))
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


# articles.fetched_at, not created_at: both are the insert's now() (equal on every row on
# 2026-12-17; nothing writes fetched_at), and only fetched_at is indexed. Aggregating
# created_at walked every article per uncached archive page (T-091-c).

# From each read day's first fetch to the next day's: two index probes per day read.
_READ_DAYS = text(
    """
    WITH RECURSIVE d(first) AS (
        SELECT min(fetched_at) FROM articles
        UNION ALL
        SELECT (SELECT min(a.fetched_at) FROM articles a
                WHERE a.fetched_at >= ((d.first AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp
                                      AT TIME ZONE 'Asia/Kolkata')
        FROM d WHERE d.first IS NOT NULL
    )
    SELECT (first AT TIME ZONE 'Asia/Kolkata')::date AS day, first,
           (SELECT max(a.fetched_at) FROM articles a
            WHERE a.fetched_at < ((d.first AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp
                                 AT TIME ZONE 'Asia/Kolkata')
    FROM d WHERE first IS NOT NULL
    """
)


async def read_days(db: AsyncSession):
    """Per IST day, the first and last article Prism fetched."""
    return (await db.execute(_READ_DAYS)).all()


async def first_seen_days(db: AsyncSession):
    """Per served record, its first-seen IST day and, from two slugs up, its slugs.
    No date bound or LIMIT is possible (every day from the first read): it reads
    event_listing whole, about 25 MB, never a projection."""
    return (await db.execute(_FIRST_SEEN_DAYS, {"cve_only": CVE_ONLY_JSON})).all()


async def reading_window(db: AsyncSession, start: dt.datetime, end: dt.datetime):
    return (
        (
            await db.execute(
                text(
                    """
                SELECT (SELECT min(fetched_at) FROM articles) AS first_ever,
                       (SELECT min(fetched_at) FROM articles WHERE fetched_at >= :start AND fetched_at < :end) AS first,
                       (SELECT max(fetched_at) FROM articles WHERE fetched_at >= :start AND fetched_at < :end) AS last,
                       (SELECT max(fetched_at) FROM articles WHERE fetched_at < :start) AS prev_read,
                       (SELECT min(fetched_at) FROM articles WHERE fetched_at >= :end) AS next_read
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
        await db.execute(_DAY_RECORDS, {"start": start, "end": end, "cve_only": CVE_ONLY_JSON})
    ).all()
