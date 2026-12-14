"""Search route: keyword lookup across event titles, summaries and cast, with
the matches that share a story collapsed under it."""

import string
from datetime import UTC
from typing import Annotated, Self
from urllib.parse import urlsplit

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import AwareDatetime, BaseModel, StringConstraints, model_validator
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import client_ip
from api.queries.search import (
    Cursor,
    _story_groups,
    label_stories,
    record_by_url,
    search_people,
    search_rows,
)
from api.queries.stories import _parse_cursor
from api.routes.entity import schema_type
from api.schemas import CheckResponse, EntityRef, SearchResponse
from api.serialization import build_feed_item
from common import outlets, usage
from common.db import get_db
from common.lenses import get_lens
from common.stream import get_redis
from common.urls import canonicalize_url

logger = structlog.get_logger()

router = APIRouter()

# Words beyond this are ignored: each one adds a clause and a cast subquery.
SEARCH_MAX_WORDS = 6
# What the web gets: it sends no limit (also the page tools/search_bench times).
SEARCH_DEFAULT_LIMIT = 30
# The entity types the entity page calls a Person or an *Organization (api/routes/entity.schema_type).
PEOPLE_TYPES = ["company", "government", "news_agency", "organization", "person"]
# Trigrams need three characters: a shorter phrase would scan every entity and story for the groups.
GROUPS_MIN_CHARS = 3
# A forward checked: its longest words, each long enough for the trigram indexes.
CHECK_MIN_WORD_CHARS = 3
# Checks one address may run a day (a text check is a search); Redis away → not counted.
CHECKS_PER_ADDRESS_PER_DAY = 300
# Stripped from a word's ends: ASCII, the danda, curly quotes and the ellipsis a forward carries.
EDGE_PUNCTUATION = string.punctuation + "।॥“”‘’…«»"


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


def check_words(message: str) -> list[str]:
    """The longest distinct words of a pasted message (at most SEARCH_MAX_WORDS, in its order):
    links dropped, punctuation stripped from the ends. Split on spaces, never a regex word split, which cuts
    Devanagari at its vowel signs. Every word must be found, so the filler goes first."""
    words = [w.strip(EDGE_PUNCTUATION) for w in message.split()
             if not w.lower().startswith(("http://", "https://", "www."))]
    distinct = [w for w in dict.fromkeys(words) if len(w) >= CHECK_MIN_WORD_CHARS]
    longest = set(sorted(distinct, key=len, reverse=True)[:SEARCH_MAX_WORDS])
    return [w for w in distinct if w in longest]


class CheckIn(BaseModel):
    # A link, or the message itself: one of the two.
    url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2048)] | None = None
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=4000)] | None = None

    @model_validator(mode="after")
    def one_of_the_two(self) -> Self:
        if (self.url is None) == (self.text is None):
            raise ValueError("send a url or a text, not both")
        if self.url is not None:
            try:
                parts = urlsplit(self.url)
                ok = parts.scheme.lower() in {"http", "https"} and bool(parts.hostname)
            except ValueError:
                ok = False
            if not ok:
                raise ValueError("url must be an http(s) link")
        return self


async def _over_check_cap(ip: str | None) -> bool:
    """Count one check against this address today (a salted hash, as grievances). Redis away → allowed: a read."""
    if not ip:
        return False
    try:
        r = get_redis()
        day = usage.today().isoformat()
        key = f"prism:check:ip:{day}:{usage.visitor(await usage.day_salt(r, day), ip, '')}"
        n = await r.incr(key)
        if n == 1:
            await r.expire(key, usage.TWO_DAYS_S)
        return n > CHECKS_PER_ADDRESS_PER_DAY
    except Exception as exc:  # noqa: BLE001 — see the docstring
        logger.warning("check_limit_unavailable", error_type=type(exc).__name__)
        return False


@router.post("/api/v1/check", response_model=CheckResponse)
async def check(body: CheckIn, request: Request, db: AsyncSession = Depends(get_db)):
    """A pasted forward → the record that reported it, or nothing. A link is matched against the reports'
    stored addresses, never fetched; a message by its longest words through the search (top row)."""
    if await _over_check_cap(client_ip(request)):
        raise HTTPException(status_code=429, detail="Too many checks from this connection today.")
    if body.url is not None:
        row, matched = await record_by_url(db, canonicalize_url(body.url)), "url"
    else:
        # ponytail: top search row, every kept word required; T-060 calibrates on 20 labelled forwards.
        kept = check_words(body.text)
        rows = await search_rows(db, " ".join(kept), kept, 1) if kept else []
        row, matched = (rows[0] if rows else None), "text"
    if row is None:
        return CheckResponse()
    reg = await outlets.registry(db)
    return CheckResponse(item=build_feed_item(row, get_lens("reader"), None, registry=reg), matched=matched)
