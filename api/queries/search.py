"""The search route's SQL (api/routes/search.py). Moved out of the route module (T-031)."""

import functools
import itertools
import time
import uuid
from datetime import datetime

import structlog
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.listing import LISTED
from api.queries.stories import like_literal, story_members_sql
from api.request_trace import mark
from api.schemas import SearchStoryOut
from common.db import QUERY_CANCELED, sqlstate_in_chain
from common.images import placeholders, report_photo_join
from common.stories import boundary_status

logger = structlog.get_logger()

# Two matches in one story make a group; a lone match stays a row of its own.
SEARCH_GROUP_MIN = 2
# The first page's two short lists: the names and the story labels holding the phrase.
SEARCH_PEOPLE_MAX = 5
SEARCH_STORY_MATCHES_MAX = 5
# The best-ordered names checked for a listed record, of which SEARCH_PEOPLE_MAX are kept.
SEARCH_PEOPLE_WINDOW = 50

# A search cursor: (tier, the listing's last_updated_at, id) of the last row served.
Cursor = tuple[int, datetime, uuid.UUID]
# Tiers 0-4 hold every word; from 5, 4 + the words a record is missing (search_rows' partial lookup).
SEARCH_PARTIAL_TIER = 5
# A word found only in a member headline: a search match, never a check's (api/routes/search._by_words).
SEARCH_HEADLINE_TIER = 4
SEARCH_MAX_TIER = 6
# The partial lookup gives up past this (its OR of index ANDs can read a lot for common words): the
# every-word rows are served alone. A worst case measured 551 ms on a local copy of production.
SEARCH_PARTIAL_TIMEOUT = "300ms"
# Trigrams need three characters: a shorter word is counted, never looked up on its own.
TRIGRAM_MIN_CHARS = 3

# What api/serialization.build_feed_item reads of a record `e` (with report_photo_join's `img`).
RECORD_COLUMNS = """e.id, e.title, e.summary, e.sector, e.subsector, e.subject_path, e.regions,
                       img.image_url AS image_url, img.slug AS image_source_slug,
                       e.projection, e.last_updated_at, e.occurred_at,
                       COALESCE(e.first_published_at, e.first_seen_at) AS first_published_at"""


class SearchRows(list):
    """search_rows' rows, and whether its partial lookup was asked for and ran out of time."""

    def __init__(self, rows, partial_timed_out: bool = False) -> None:
        super().__init__(rows)
        self.partial_timed_out = partial_timed_out


def contains(typed: str) -> str:
    return f"%{like_literal(typed)}%"


def _narrowing(before: Cursor | None, since: datetime | None, until: datetime | None) -> tuple[str, dict]:
    """(more ON-clause on the listing `l`, its params) for the cursor and the filters: each a
    constant clause added only when asked, so a plain first page runs the SQL it always did."""
    clauses, params = [], {}
    if before is not None:
        # The order is tier ASC, last_updated_at DESC, id ASC: mixed directions, no row compare.
        clauses.append("(m.tier > :b_tier OR (m.tier = :b_tier AND (l.last_updated_at < :b_at"
                       " OR (l.last_updated_at = :b_at AND m.id > CAST(:b_id AS uuid)))))")
        params |= {"b_tier": before[0], "b_at": before[1], "b_id": str(before[2])}
    if since is not None:
        clauses.append("l.first_seen_at >= :since")
        params["since"] = since
    if until is not None:
        clauses.append("l.first_seen_at < :until")
        params["until"] = until
    return "".join(f" AND {c}" for c in clauses), params


def _every_word(words: dict[str, str], phrase: str) -> str:
    """The every-word statement, tiers 0-4.

    Served by the GIN trigram index on event_search.doc (migration 9e4b2c7a1f05): one
    document per record, its title, summary and cast names, then its member headlines.
    Substring matching is kept deliberately — switching to tsvector would change what a
    query MEANS ("modi" would stop finding "Modinagar") and would have to pick a stemming
    language the multilingual corpus does not have. Trigrams need a word of >=3
    characters to use the index, so a search whose words are all shorter still scans;
    that is the documented floor, not an oversight.

    The cast is searched as well as the words. The search page offers the
    names in the news now — the cast of the trending stories — and a name like
    "Nanavati Hospital" sits in a record's cast without being in its headline
    or summary: 4 of the 6 names offered on 2026-09-25 returned nothing.

    Every word must be found, not the whole phrase: "earthquake Nepal" missed
    "earthquake strikes Nepal's" (2026-12-04). Only parameter names are generated;
    the reader's words stay bound.
    """
    # The bare `doc ILIKE` is what the index answers; `core` is the document's length before
    # its member headlines, so `left()` tells a title, summary or cast match from a headline one.
    # As three lookups a word (title, summary, the cast by entity name) a common name was a
    # hash join over every link: p95 505 ms against 14 on a copy of production (T-037).
    found = " AND ".join(f"s.doc ILIKE :{k}" for k in words)
    in_title = " AND ".join(f"s.title ILIKE :{k}" for k in words)
    in_core = " AND ".join(f"left(s.doc, s.core) ILIKE :{k}" for k in words)
    # One rank, so a later tier never re-sorts an earlier one (as separate ORDER BY keys, a
    # summary match lifted an old title match over a fresh one): the phrase in the title, the
    # phrase in the summary or cast, every word in the title, every word in those, then a word
    # found only in a member headline.
    return f"""SELECT s.event_id AS id,
                      CASE WHEN s.title ILIKE :{phrase} THEN 0
                           WHEN left(s.doc, s.core) ILIKE :{phrase} THEN 1
                           WHEN {in_title} THEN 2 WHEN {in_core} THEN 3 ELSE {SEARCH_HEADLINE_TIER} END AS tier
               FROM event_search s WHERE {found}"""


async def _page(db: AsyncSession, params: dict, narrow: str, matched: str, n: int):
    """The first n listed records of `matched` (id, tier), in tier then recency order."""
    return (
        await db.execute(
            text(
                f"""
            SELECT {RECORD_COLUMNS}, top.tier AS search_tier, top.last_updated_at AS listed_at
            FROM (
                -- A merged record has no listing row.
                SELECT m.id, m.tier, l.last_updated_at
                FROM ({matched}) m
                JOIN event_listing l ON l.event_id = m.id AND {LISTED}{narrow}
                -- The record the query NAMES leads: a title match outranks a
                -- fresher record that only mentions it in its summary or cast
                -- ("Sun Pharma" sank below the day's market wraps, audit
                -- 2026-09-27 P0 #7). Nothing found as a phrase is displaced by
                -- scattered words; recency orders within each tier.
                ORDER BY m.tier, l.last_updated_at DESC, m.id
                LIMIT :limit
            ) top
            JOIN events e ON e.id = top.id
            {report_photo_join("e")}
            ORDER BY top.tier, top.last_updated_at DESC, top.id
            """
            ),
            params | {"limit": n},
        )
    ).mappings().all()


async def search_rows(db: AsyncSession, q: str, kept: list[str], limit: int, *, before: Cursor | None = None,
                      since: datetime | None = None, until: datetime | None = None, partial: bool = False):
    """Records holding every word (_every_word), ranked; with `partial`, a page still short is
    filled with records holding most of the words (_some_words), ranked below."""
    words = {f"w{i}": contains(w) for i, w in enumerate(kept)}
    # With one word the phrase IS the word (a dropped one-letter word or repeat aside).
    phrase = "w0" if len(words) == 1 else "q"
    narrow, narrowed = _narrowing(before, since, until)
    params = {"q": contains(q.strip()), **words, "placeholders": list(await placeholders(db)), **narrowed}
    page = functools.partial(_page, db, params, narrow)
    # A common word ("india": 55k matches, a quarter of the records) fills the page from the
    # first tier alone, so ask for that tier first, on events.title's own index. A cursor
    # past the first tier has nothing left there.
    rows = []
    if before is None or before[0] == 0:
        rows = await page(f"SELECT e.id, 0 AS tier FROM events e WHERE e.title ILIKE :{phrase}", limit)
        if len(rows) >= limit:
            return SearchRows(rows)
    if before is None or before[0] < SEARCH_PARTIAL_TIER:
        rows = await page(_every_word(words, phrase), limit)
    # Still run when only the caller's "is there a next page" row is missing: without it a full
    # page of every-word rows could not say whether partial rows follow.
    some = _some_words(kept) if partial and len(rows) < limit else None
    return SearchRows(rows) if some is None else await _filled(db, page, rows, some, limit, len(kept))


async def _filled(db: AsyncSession, page, rows: list, some: str, limit: int, words: int) -> SearchRows:
    """rows, then the partial lookup's up to the limit; rows alone (timed out) when it runs out of time."""
    more = await _partial_page(db, page, some, limit - len(rows), words)
    if more is None:
        return SearchRows(rows, partial_timed_out=True)
    # Two statements, two snapshots: a record edited between them could be in both.
    served = {r["id"] for r in rows}
    return SearchRows([*rows, *(r for r in more if r["id"] not in served)])


def partial_k(n: int) -> int:
    """Of n words, how many a partial match must hold: two of four can be two filler words."""
    return n - 1 if n <= 4 else n - 2


def _some_words(kept: list[str]) -> str | None:
    """The partial lookup's SQL: records holding at least partial_k of the words, short of every
    one, tier 4 + the words missed. The OR lists every k-combination of the words a trigram can
    serve, so each arm is an index AND; a shorter word only counts. None when it does not apply.
    kept is at most six words (api/routes/search.SEARCH_MAX_WORDS): at most 15 arms."""
    n = len(kept)
    k = partial_k(n)
    served = [i for i, w in enumerate(kept) if len(w) >= TRIGRAM_MIN_CHARS]
    if n < 3 or len(served) < k:
        return None
    arms = " OR ".join("(" + " AND ".join(f"s.doc ILIKE :w{i}" for i in c) + ")"
                       for c in itertools.combinations(served, k))
    count = " + ".join(f"(s.doc ILIKE :w{i})::int" for i in range(n))
    return f"""SELECT x.id, 4 + {n} - x.found AS tier FROM (
                   SELECT s.event_id AS id, {count} AS found FROM event_search s WHERE {arms}) x
               WHERE x.found < {n}"""


async def _partial_page(db: AsyncSession, page, some: str, n: int, words: int):
    """page(some, n) under SEARCH_PARTIAL_TIMEOUT; out of time, None (and a warning)."""
    rows = await under_limit(db, SEARCH_PARTIAL_TIMEOUT, lambda: page(some, n))
    if rows is None:
        logger.warning("search_partial_timed_out", words=words)
    return rows


async def under_limit(db: AsyncSession, timeout: str, run):
    """await run() under its own statement limit, in a savepoint: its result, or None when the limit
    cancelled it. Ended by ROLLBACK TO, never RELEASE: that undoes the SET LOCAL (a RELEASE would keep it
    for the rest of the request) and, after a cancel, the aborted state. Any other database error raises,
    not ours to clean up: a rollback here could only replace it. `timeout` is a constant of ours."""
    await db.execute(text("SAVEPOINT under_limit"))  # a cancel aborts the savepoint, not the request
    try:
        await db.execute(text(f"SET LOCAL statement_timeout = '{timeout}'"))
        result = await run()
    except DBAPIError as exc:
        if not sqlstate_in_chain(exc, {QUERY_CANCELED}):
            raise
        result = None
    await _undo_savepoint(db)
    return result


UNDO_SAVEPOINT = "ROLLBACK TO SAVEPOINT under_limit; RELEASE SAVEPOINT under_limit"


async def _undo_savepoint(db: AsyncSession) -> None:
    """ROLLBACK TO under_limit's savepoint, then RELEASE it: ROLLBACK TO keeps the savepoint, and a nested
    under_limit's undo would otherwise go back to the inner one of the same name and leave the outer limit
    on. The rollback still runs under the short limit, so both go as one simple-protocol Query: a prepared
    statement's Parse starts the server's timer and the client round trip before Execute counts against it
    (a cancelled rollback left the request's transaction aborted, a 500); the RELEASE runs under the limit
    the rollback put back. A failure here raises (a 57014 on a GET is get_db's 503; on a POST a 500)."""
    raw = await (await db.connection()).get_raw_connection()
    began = time.perf_counter()  # sent past SQLAlchemy, so past request_trace's listeners: marked here
    try:
        await raw.driver_connection.execute(UNDO_SAVEPOINT)
    except Exception:
        mark(f"sql! {UNDO_SAVEPOINT}", began)
        raise
    mark(f"sql {UNDO_SAVEPOINT}", began)


async def _story_groups(db: AsyncSession, rows) -> list[SearchStoryOut]:
    """The stories two or more matches belong to, each with its matches in the
    order they were first reported; groups in the order of their best match.

    A record's story is resolved as the record page resolves it
    (api/routes/events.get_event): the judge-built story whose story_events holds it
    (T-028 phase 3 retired the anchorless groupings). One pass over the unmerged
    stories' members, not a lookup per match."""
    if not rows:
        return []
    owners = (
        await db.execute(
            text(
                f"""
                SELECT o.event_id, o.slug, o.label, o.anchor_event_id, {_story_size_sql("o")}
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
    for matched in members.values():
        if len(matched) < SEARCH_GROUP_MIN:
            continue
        ordered = sorted(matched, key=lambda r: (r["first_published_at"], str(r["id"])))
        groups.append(_story_out(story_of[str(matched[0]["id"])], [str(r["id"]) for r in ordered]))
    return groups


def _story_size_sql(alias: str) -> str:
    """SQL, two columns of the story row `alias` (a literal): `developments`, every record in
    it, and `latest`, its newest record by first report."""
    members = story_members_sql(f"a.id = {alias}.id")
    return f"""(SELECT count(*) FROM {members} m) AS developments,
                       (SELECT max(COALESCE(e.first_published_at, e.first_seen_at)) FROM events e
                        WHERE e.id IN (SELECT m.event_id FROM {members} m)
                       ) AS latest"""


def _story_out(o, event_ids: list[str]) -> SearchStoryOut:
    return SearchStoryOut(
        slug=o["slug"],
        label=o["label"],
        developments=o["developments"],
        latest_published_at=o["latest"].isoformat() if o["latest"] else None,
        event_ids=event_ids,
        boundary_status=boundary_status(o["anchor_event_id"]),
    )


async def label_stories(db: AsyncSession, q: str, shown: list[str]) -> list[SearchStoryOut]:
    """The stories whose own label holds the phrase (ix_stories_label_trgm), newest first, none
    in `shown`; served as the story page serves them: never merged, never shadow, judge-built."""
    rows = (
        await db.execute(
            text(
                f"""
                SELECT st.slug, st.label, st.anchor_event_id, {_story_size_sql("st")}
                FROM (
                    SELECT id, slug, label, anchor_event_id, last_updated_at FROM stories
                    WHERE label ILIKE :q AND merged_into IS NULL AND status <> 'shadow' AND anchor_event_id IS NOT NULL
                      AND slug <> ALL(CAST(:shown AS text[]))
                    ORDER BY last_updated_at DESC, id
                    LIMIT :n
                ) st
                ORDER BY st.last_updated_at DESC, st.id
                """
            ),
            {"q": contains(q.strip()), "shown": shown, "n": SEARCH_STORY_MATCHES_MAX},
        )
    ).mappings().all()
    return [_story_out(r, []) for r in rows]


async def search_people(db: AsyncSession, q: str, types: list[str]):
    """The people and organisations (`types`) whose name holds the phrase (ix_entities_name_trgm),
    unfolded and in a listed record, so a name never leads to an empty page. "india" names
    thousands of 518k entities, so nothing is counted: exact name, then prefix, then shortest."""
    # ponytail: only the best SEARCH_PEOPLE_WINDOW names are checked for a listed record.
    typed = like_literal(q.strip())
    return (
        await db.execute(
            text(
                f"""
                SELECT c.slug, c.name, c.entity_type
                FROM (
                    SELECT ent.id, ent.slug, ent.name, ent.entity_type,
                           ent.name ILIKE :exact AS exact, ent.name ILIKE :prefix AS prefix
                    FROM entities ent
                    WHERE ent.name ILIKE :q AND ent.merged_into IS NULL
                      AND split_part(lower(btrim(ent.entity_type)), '|', 1) = ANY(CAST(:types AS text[]))
                    ORDER BY exact DESC, prefix DESC, length(ent.name), ent.name, ent.slug
                    LIMIT :window
                ) c
                WHERE EXISTS (SELECT 1 FROM event_entities ee JOIN event_listing l ON l.event_id = ee.event_id
                              WHERE ee.entity_id = c.id AND {LISTED})
                ORDER BY c.exact DESC, c.prefix DESC, length(c.name), c.name, c.slug
                LIMIT :n
                """
            ),
            {"q": contains(q.strip()), "exact": typed, "prefix": f"{typed}%", "types": types,
             "window": SEARCH_PEOPLE_WINDOW, "n": SEARCH_PEOPLE_MAX},
        )
    ).mappings().all()


async def record_by_url(db: AsyncSession, canonical: str):
    """The listed record a report at this address belongs to (`common.urls.canonicalize_url`
    form), newest if several, else None. Bare equality, so ix_raw_items_url_canonical serves it;
    a merged record's reports already belong to its survivor (correlation/merge.py)."""
    return (
        await db.execute(
            text(
                f"""
                SELECT {RECORD_COLUMNS}
                FROM raw_items ri
                JOIN articles a ON a.raw_item_id = ri.id
                JOIN event_memberships em ON em.article_id = a.id
                JOIN event_listing l ON l.event_id = em.event_id AND {LISTED}
                JOIN events e ON e.id = em.event_id
                {report_photo_join("e")}
                WHERE ri.url_canonical = :c
                ORDER BY l.last_updated_at DESC, e.id
                LIMIT 1
                """
            ),
            {"c": canonical, "placeholders": list(await placeholders(db))},
        )
    ).mappings().first()
