"""The actors' SQL and speaker matching shared by the entity page, the record page, the
stories and the state hubs. Moved out of api/routes/entity.py (T-031)."""

import re
import uuid
from collections.abc import Sequence
from datetime import datetime
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.listing import LISTED
from common.images import placeholders, report_photo_join
from common.outlets import RECORD_MIN_OUTLETS, record_indexable_sql
from common.regions import HUB_SLUGS
from enrichment.claims import speaker_key

# Below this an entity page exists but asks not to be indexed: a stub would
# spend the crawl budget the records need. Measured on prod 2026-09-22: 55,214
# entities, 5,995 with >= 3. Raised 3 -> 4 on 2026-09-27: 29 of 100 indexable
# pages had under 150 words and 28 of them were three-record actors, the kind
# Google files as "crawled - currently not indexed"; at four, 1 of 71 was thin.
# Since 2026-11-02 the four are INDEXED records (two outlets or more): 11,120 of
# 27,824 indexable actors listed fewer than two of those, a page of one-outlet
# rewrites, and Search Console held 7,953 pages discovered but never crawled.
# Indexable actors 27,824 -> 9,200. The page still lists every served record.
INDEXABLE_MIN_RECORDS = 4
MAX_RECORDS = 60


def speaker_fold(name: str) -> str:
    """speaker_key with the spaces taken out: "D.K. Shivakumar", "D K Shivakumar"
    and "DK Shivakumar" are one string."""
    return speaker_key(name).replace(" ", "")


def speaker_keys(name: str, aliases: Sequence[str] | None) -> set[str]:
    """The folded strings a speaker must equal IN FULL to be this entity: its name
    and its aliases. A one-word alias of a longer name is a surname or a first
    name ("Reddy", "Modi"), which names nobody in particular (two different
    Reddys: enrichment/claims.speaker_key), so it never counts."""
    one_word = len(speaker_key(name).split()) == 1
    keys = {speaker_fold(name)} | {
        speaker_fold(a) for a in aliases or []
        if isinstance(a, str) and (one_word or len(speaker_key(a).split()) > 1)
    }
    return keys - {""}


def indexable_sql(id_column: str) -> str:
    """SQL: does this entity's page ask to be indexed? The rule get_entity and the
    sitemap apply, for the chips that link to it: 85% of crawled entity pages were
    stubs (2026-09-27), found through links that could have said nofollow. Stops
    at the floor, so a national magnet costs three index probes, not a count.

    `id_column` is a column reference ("en.id"), pasted into the SQL — never a
    value, so anything but an identifier is refused."""
    if not re.fullmatch(r"[a-z_]+(\.[a-z_]+)?", id_column):
        raise ValueError(f"not a column reference: {id_column!r}")
    return f"""(SELECT count(*) FROM (
        SELECT 1 FROM event_entities ee_i JOIN events e_i ON e_i.id = ee_i.event_id
        WHERE ee_i.entity_id = {id_column} AND {record_indexable_sql("e_i")}
        LIMIT {INDEXABLE_MIN_RECORDS}) indexed) >= {INDEXABLE_MIN_RECORDS}"""


# An actor's records newest first, in a total order, cut on the listing before events is
# opened: sorting on events read the heap for every record of the actor (a magnet has 15k).
# `{keyset}` is a constant clause or nothing; the caller adds LIMIT.
_NEWEST = f"""
    SELECT l.event_id, l.last_updated_at
    FROM event_entities ee JOIN event_listing l ON l.event_id = ee.event_id
    WHERE ee.entity_id = :eid AND {LISTED} {{keyset}}
    ORDER BY l.last_updated_at DESC, l.event_id"""


# The story page's article rows (api/routes/events.get_event), for each of the
# entity's newest records whose stored claims name it. The speaker test here is
# only a pre-filter (Postgres lower() is not Python's casefold): entity_quotes
# decides, and a speaker the filter misses loses a quote, never gains one.
_QUOTED_RECORD_SOURCES = text(
    f"""
    WITH recent AS MATERIALIZED (
        SELECT e.id, e.title, e.last_updated_at
        FROM ({_NEWEST.replace("{keyset}", "")} LIMIT :window) page
        JOIN events e ON e.id = page.event_id
    ), said AS MATERIALIZED (
        SELECT r.id AS event_id, r.title, r.last_updated_at, em.article_id,
               CASE WHEN jsonb_typeof(en.shared_fields -> 'claims') = 'array'
                    THEN en.shared_fields -> 'claims' END AS claims
        FROM recent r
        JOIN event_memberships em ON em.event_id = r.id
        LEFT JOIN enrichments en ON en.article_id = em.article_id
    ), quoted AS (
        SELECT DISTINCT s.event_id FROM said s, jsonb_array_elements(COALESCE(s.claims, '[]'::jsonb)) c
        WHERE lower(regexp_replace(c ->> 'speaker', '[.\\s]+', '', 'g')) = ANY(:keys)
    )
    SELECT s.event_id, s.title AS event_title,
           a.id AS article_id, src.name AS source_name, ri.url, ri.url_canonical,
           ri.published_at, ri.language AS lang, s.claims,
           CASE WHEN jsonb_array_length(s.claims) > 0 THEN a.clean_text END AS clean_text
    FROM said s
    JOIN quoted q ON q.event_id = s.event_id
    JOIN articles a ON a.id = s.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id
    ORDER BY s.last_updated_at DESC, s.event_id, ri.published_at DESC NULLS LAST, a.id
    """
)


async def _quoted_records(db: AsyncSession, entity_id: Any, keys: set[str]) -> list[tuple[str, str, list]]:
    rows = (
        await db.execute(_QUOTED_RECORD_SOURCES, {"eid": entity_id, "window": MAX_RECORDS, "keys": sorted(keys)})
    ).mappings().all()
    records: dict[str, tuple[str, list]] = {}
    for r in rows:
        records.setdefault(str(r["event_id"]), (r["event_title"], []))[1].append(r)
    return [(eid, title, rs) for eid, (title, rs) in records.items()]


async def entity_by_slug(db: AsyncSession, slug: str):
    return (
        await db.execute(
            text("SELECT id, slug, name, entity_type, aliases, qid FROM entities WHERE slug = :slug"),
            {"slug": slug},
        )
    ).mappings().first()


async def entity_record_counts(db: AsyncSession, entity_id: Any):
    """(records served, of them indexable — counted only as far as INDEXABLE_MIN_RECORDS).

    One read of the actor's records; the outlet rule stops at the floor instead of running on
    every record (T-031-b, prod, 15,619 records: 450-620 ms → about 220 ms). event_entities is
    unique on (event_id, entity_id), so rows are records: no DISTINCT, no sort."""
    return (
        await db.execute(
            text(
                f"""
                WITH mine AS MATERIALIZED (
                    SELECT jsonb_build_object('source_slugs', l.source_slugs) AS projection
                    FROM event_entities ee
                    JOIN event_listing l ON l.event_id = ee.event_id
                    WHERE ee.entity_id = :eid AND {LISTED}
                )
                SELECT (SELECT count(*) FROM mine),
                       (SELECT count(*) FROM (SELECT 1 FROM mine m WHERE {record_indexable_sql("m")}
                                              LIMIT {INDEXABLE_MIN_RECORDS}) floor)
                """
            ),
            {"eid": entity_id},
        )
    ).one()


async def entity_records(db: AsyncSession, entity_id: Any, limit: int, offset: int,
                         before: tuple[datetime, uuid.UUID] | None = None):
    """Newest first, in a total order (one row per record). `before` (a parsed `next_before`)
    starts after that row. The actor's rows are read from the listing, sorted and cut there
    (bounded by the listing, never events); events is opened by key for the page alone. The
    `<= :t` is load-bearing (the OR alone admits newer rows) and lets a deep page start from the
    listing rows older than the cursor. A separate text, not `:t IS NULL OR`."""
    keyset, params = "", {}
    if before is not None:
        keyset = "AND l.last_updated_at <= :t AND (l.last_updated_at < :t OR l.event_id > CAST(:bid AS uuid))"
        params = {"t": before[0], "bid": str(before[1])}
    # asyncpg prepares statements; from a connection's 6th run a generic plan cannot see how few
    # listing rows `<= :t` leaves and hashes every record of the actor; a custom plan starts a deep
    # page from those rows (checked locally, T-096-b: nested loop from the listing vs hash join).
    await db.execute(text("SELECT set_config('plan_cache_mode', 'force_custom_plan', true)"))
    return (
        await db.execute(
            text(
                f"""
                SELECT e.id, e.title, e.summary, e.sector, e.subsector, e.regions,
                       img.image_url AS image_url, e.projection, e.last_updated_at,
                       e.occurred_at, img.slug AS image_source_slug
                FROM ({_NEWEST.replace("{keyset}", keyset)} LIMIT :limit OFFSET :offset) page
                JOIN events e ON e.id = page.event_id
                {report_photo_join("e")}
                ORDER BY page.last_updated_at DESC, page.event_id
                """
            ),
            {"eid": entity_id, "limit": limit, "offset": offset, "placeholders": list(await placeholders(db)),
             **params},
        )
    ).mappings().all()


async def sitemap_entity_rows(db: AsyncSession):
    """(slug, last change, indexed records) per actor at the floor, not a state's own name."""
    return (
        await db.execute(
            text(
                f"""
                -- Two slugs at least before the outlet rule (it can pass no fewer): the rule
                -- then runs on those records alone, and on the listing, never a projection.
                WITH two AS MATERIALIZED (
                    SELECT l.event_id, l.last_updated_at,
                           jsonb_build_object('source_slugs', l.source_slugs) AS projection
                    FROM event_listing l WHERE jsonb_array_length(l.source_slugs) >= {RECORD_MIN_OUTLETS}
                ), indexed AS MATERIALIZED (
                    SELECT t.event_id, t.last_updated_at FROM two t WHERE {record_indexable_sql("t")}
                ), busy AS (
                    -- event_entities is unique on (event_id, entity_id): rows are records.
                    SELECT ee.entity_id, max(i.last_updated_at) AS last_updated_at, count(*) AS n
                    FROM indexed i JOIN event_entities ee ON ee.event_id = i.event_id
                    GROUP BY ee.entity_id
                    HAVING count(*) >= :floor
                )
                SELECT en.slug, f.last_updated_at, f.n
                FROM busy f JOIN entities en ON en.id = f.entity_id
                WHERE en.slug <> ALL(:state_hubs)
                ORDER BY f.n DESC
                LIMIT 50000
                """
            ),
            {"floor": INDEXABLE_MIN_RECORDS, "state_hubs": sorted(HUB_SLUGS)},
        )
    ).all()
