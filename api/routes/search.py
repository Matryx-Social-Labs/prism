"""Search route: keyword lookup across event titles, summaries and cast, with
the matches that share a story collapsed under it."""

from datetime import UTC

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.search import Cursor, _story_groups, label_stories, search_people, search_rows
from api.queries.stories import _parse_cursor
from api.routes.entity import schema_type
from api.schemas import EntityRef, SearchResponse
from api.serialization import build_feed_item
from common import outlets
from common.db import get_db
from common.lenses import get_lens

router = APIRouter()

# Words beyond this are ignored: each one adds a clause and a cast subquery.
SEARCH_MAX_WORDS = 6
# What the web gets: it sends no limit (also the page tools/search_bench times).
SEARCH_DEFAULT_LIMIT = 30
# The entity types the entity page calls a Person or an *Organization (api/routes/entity.schema_type).
PEOPLE_TYPES = ["company", "government", "news_agency", "organization", "person"]
# Trigrams need three characters: a shorter phrase would scan every entity and story for the groups.
GROUPS_MIN_CHARS = 3


def search_words(q: str) -> list[str]:
    """The words a query is matched on (also run by tools/search_bench)."""
    # A single letter filters nothing as a substring; a digit is kept ("Class 9").
    distinct = list(dict.fromkeys(q.split()))
    return ([w for w in distinct if len(w) > 1 or w.isdigit()] or distinct)[:SEARCH_MAX_WORDS]


def search_cursor(before: str | None) -> Cursor | None:
    """`<tier>~<iso8601>~<uuid>`, as `next_before` prints it; anything else is a 422."""
    if before is None:
        return None
    tier, _, rest = before.partition("~")
    if tier not in {"0", "1", "2", "3"}:  # the four tiers of api/queries/search.search_rows
        raise HTTPException(status_code=422, detail="malformed cursor")
    at, eid = _parse_cursor(rest)
    return int(tier), at, eid


def _utc(at: AwareDatetime | None) -> AwareDatetime | None:
    # In UTC, so a time at the calendar's edge fails here, not in asyncpg (a 500).
    try:
        return at.astimezone(UTC) if at is not None else None
    except OverflowError as exc:
        raise HTTPException(status_code=422, detail="time out of range") from exc


def _next_page(row) -> str:
    return f"{row['search_tier']}~{row['listed_at'].isoformat()}~{row['id']}"


@router.get("/api/v1/search", response_model=SearchResponse)
async def search(
    q: str = Query(..., min_length=2, max_length=100),
    limit: int = SEARCH_DEFAULT_LIMIT,
    before: str | None = Query(default=None, max_length=100, description="`next_before` of the previous page"),
    # Records first seen in [since, until), with a timezone.
    # No `lang` until the languages sit on event_listing: joining events read ~55k projections for a common word.
    since: AwareDatetime | None = None,
    until: AwareDatetime | None = None,
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 50)
    cursor = search_cursor(before)
    since, until = _utc(since), _utc(until)
    if since is not None and until is not None and since >= until:
        raise HTTPException(status_code=422, detail="since must be before until")
    # Neutral lens for serialization — search spans sectors; results order by
    # where the query matched, then recency, never lens score. No CVE-only filter here: an explicit query is
    # intent, so a searched CVE record should surface.
    active_lens = get_lens("reader")
    kept = search_words(q)
    if not kept:  # spaces only: nothing was asked
        return SearchResponse(items=[], lens=active_lens.slug, stories=[])
    # One row past the page says whether there is a next one.
    rows = await search_rows(db, q, kept, limit + 1, before=cursor, since=since, until=until)
    more, rows = len(rows) > limit, rows[:limit]
    reg = await outlets.registry(db)
    items = [build_feed_item(row, active_lens, None, registry=reg) for row in rows]
    groups = await _story_groups(db, rows)
    first = cursor is None and len(q.strip()) >= GROUPS_MIN_CHARS  # the short lists: first page only
    people = await search_people(db, q, PEOPLE_TYPES) if first else []
    return SearchResponse(
        items=items, lens=active_lens.slug, stories=groups, next_before=_next_page(rows[-1]) if more else None,
        people=[EntityRef(slug=p["slug"], name=p["name"], entity_type=p["entity_type"],
                          schema_type=schema_type(p["entity_type"])) for p in people],
        story_matches=await label_stories(db, q, [g.slug for g in groups]) if first else [],
    )
