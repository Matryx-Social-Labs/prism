"""The search route's SQL (api/routes/search.py). Moved out of the route module (T-031)."""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.stories import story_members_sql
from api.schemas import SearchStoryOut
from common.images import placeholders, report_photo_join
from common.stories import boundary_status

# Two matches in one story make a group; a lone match stays a row of its own.
SEARCH_GROUP_MIN = 2


async def search_rows(db: AsyncSession, q: str, kept: list[str], limit: int):
    # Served by the GIN trigram indexes on events.title/summary (migration
    # c8a3f5d21b74) and entities.name (d4b7e2a9c1f3). Substring matching is kept
    # deliberately — switching to tsvector would change what a query MEANS
    # ("modi" would stop finding "Modinagar") and would have to pick a stemming
    # language the multilingual corpus does not have. Trigrams need a query of
    # >=3 characters to use the index, so a 2-character search still scans; that
    # is the documented floor, not an oversight.
    #
    # The cast is searched as well as the words. The search page offers the
    # names in the news now — the cast of the trending stories — and a name like
    # "Nanavati Hospital" sits in a record's cast without being in its headline
    # or summary: 4 of the 6 names offered on 2026-09-25 returned nothing.
    #
    # Every word must be found in the title, summary or a cast name, not the whole
    # phrase: "earthquake Nepal" missed "earthquake strikes Nepal's" (2026-12-04).
    # Only the parameter names are generated; the reader's words stay bound.
    pattern = f"%{q.strip()}%"
    words = {f"w{i}": f"%{w}%" for i, w in enumerate(kept)}
    def in_cast(k: str) -> str:
        return f"""e.id IN (
                       SELECT ee.event_id FROM event_entities ee
                       JOIN entities ent ON ent.id = ee.entity_id
                       WHERE ent.name ILIKE :{k}
                   )"""

    every_word = " AND ".join(f"(e.title ILIKE :{k} OR e.summary ILIKE :{k} OR {in_cast(k)})" for k in words)
    every_word_in_title = " AND ".join(f"e.title ILIKE :{k}" for k in words)
    # One rank, so a later tier never re-sorts an earlier one (as separate ORDER BY keys, a
    # summary match lifted an old title match over a fresh one). With one word the phrase IS
    # the word: title match or not, as before, and no second cast lookup.
    rank = "CASE WHEN e.title ILIKE :q THEN 0 ELSE 1 END" if len(words) == 1 else f"""CASE
                    WHEN e.title ILIKE :q THEN 0
                    WHEN e.summary ILIKE :q OR {in_cast("q")} THEN 1
                    WHEN {every_word_in_title} THEN 2 ELSE 3 END"""
    return (
        await db.execute(
            text(
                f"""
                SELECT e.id, e.title, e.summary, e.sector, e.subsector, e.subject_path, e.regions,
                       img.image_url AS image_url, img.slug AS image_source_slug,
                       e.projection, e.last_updated_at, e.occurred_at,
                       COALESCE(e.first_published_at, e.first_seen_at) AS first_published_at
                FROM events e
                {report_photo_join("e")}
                WHERE {every_word}
                  AND e.merged_into IS NULL
                  AND COALESCE(jsonb_array_length(e.projection->'source_slugs'), 0) > 0
                -- The record the query NAMES leads: a title match outranks a
                -- fresher record that only mentions it in its summary or cast
                -- ("Sun Pharma" sank below the day's market wraps, audit
                -- 2026-09-27 P0 #7). Nothing found as a phrase is displaced by
                -- scattered words; recency orders within each tier.
                ORDER BY {rank}, e.last_updated_at DESC
                LIMIT :limit
                """
            ),
            {"q": pattern, **words, "limit": limit, "placeholders": list(await placeholders(db))},
        )
    ).mappings().all()


async def _story_groups(db: AsyncSession, rows) -> list[SearchStoryOut]:
    """The stories two or more matches belong to, each with its matches in the
    order they were first reported; groups in the order of their best match.

    A record's story is resolved as the record page resolves it
    (api/routes/events.get_event): a judge-built story first, else the newest
    unmerged story whose frozen member set holds it. One pass over the unmerged stories' members (343 stories,
    ~8k members on 2026-10-01), not a containment scan per match."""
    if not rows:
        return []
    owners = (
        await db.execute(
            text(
                f"""
                SELECT o.event_id, o.slug, o.label, o.anchor_event_id,
                       (SELECT count(*) FROM {story_members_sql("a.id = o.id")} m) AS developments,
                       (SELECT max(COALESCE(e.first_published_at, e.first_seen_at)) FROM events e
                        WHERE e.id IN (SELECT m.event_id FROM {story_members_sql("a.id = o.id")} m)
                       ) AS latest
                FROM (
                    -- the owner first, then its counts: per owner, not per candidate row
                    SELECT DISTINCT ON (m.event_id) m.event_id::text AS event_id, st.id, st.slug, st.label,
                           st.anchor_event_id
                    FROM {story_members_sql("a.merged_into IS NULL")} m JOIN stories st ON st.id = m.story_id
                    WHERE m.event_id = ANY(CAST(:ids AS uuid[]))
                    ORDER BY m.event_id, (st.anchor_event_id IS NOT NULL) DESC, st.last_updated_at DESC
                ) o
                """
            ),
            {"ids": [str(r["id"]) for r in rows]},
        )
    ).mappings().all()
    story_of = {o["event_id"]: o for o in owners}
    members: dict[str, list] = {}
    for r in rows:  # search order, so the first group seen holds the best match
        if (o := story_of.get(str(r["id"]))) is not None:
            members.setdefault(o["slug"], []).append(r)
    groups = []
    for slug, matched in members.items():
        if len(matched) < SEARCH_GROUP_MIN:
            continue
        o = story_of[str(matched[0]["id"])]
        groups.append(
            SearchStoryOut(
                slug=slug,
                label=o["label"],
                developments=o["developments"],
                latest_published_at=o["latest"].isoformat() if o["latest"] else None,
                event_ids=[str(r["id"]) for r in sorted(matched, key=lambda r: (r["first_published_at"], str(r["id"])))],
                boundary_status=boundary_status(o["anchor_event_id"]),
            )
        )
    return groups
