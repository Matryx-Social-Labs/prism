"""Search route: keyword lookup across event titles, summaries and cast, with
the matches that share a story collapsed under it."""

import asyncio
import string
from datetime import UTC, datetime
from typing import Annotated, Self
from urllib.parse import urlsplit

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import AwareDatetime, BaseModel, StringConstraints, model_validator
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import client_ip
from api.queries.search import (
    SEARCH_HEADLINE_TIER,
    SEARCH_MAX_TIER,
    SEARCH_PARTIAL_TIER,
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
from common.db import QUERY_CANCELED, get_db, sqlstate_in_chain
from common.lenses import get_lens
from common.quota import _issue_address
from common.stream import get_redis
from common.urls import canonicalize_url

logger = structlog.get_logger()

router = APIRouter()

# Words beyond this are ignored: each one adds a clause (and the partial lookup's OR, 15 arms at six).
SEARCH_MAX_WORDS = 6
# What the web gets: it sends no limit (also the page tools/search_bench times).
SEARCH_DEFAULT_LIMIT = 30
# The entity types the entity page calls a Person or an *Organization (api/routes/entity.schema_type).
PEOPLE_TYPES = ["company", "government", "news_agency", "organization", "person"]
# Trigrams need three characters: a shorter phrase would scan every entity and story for the groups
# (and a forward's shorter words are not checked).
GROUPS_MIN_CHARS = 3
# A forward's "word" longer than this is not one (a hash, a pasted blob): GET /search takes 100 characters in all.
CHECK_MAX_WORD_CHARS = 30
# A text check is a search on words the caller picked: it gives up (no match) rather than hold a pooled connection.
CHECK_TEXT_TIMEOUT = "3s"
# Checks one address may run a day (a text check is a search); Redis away → not counted.
CHECKS_PER_ADDRESS_PER_DAY = 300
# The page sends one search per 250 ms pause: 60 a minute is a search a second, bounding partial lookups to
# 60 x 300 ms an address a minute (a clock-minute window: up to twice that across a minute's edge).
SEARCHES_PER_ADDRESS_PER_MINUTE = 60
# Seconds the limiter waits on Redis (salt included) before it lets the request through uncounted.
LIMIT_REDIS_WAIT_S = 0.25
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
    if tier not in {str(t) for t in range(SEARCH_MAX_TIER + 1)}:  # the tiers of api/queries/search.search_rows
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


async def _over_cap(scope: str, ip: str | None, bucket: str, limit: int, ttl_s: int) -> bool:
    """Count one request against this address (an IPv6 one by its /64) in the `bucket` (a strftime of IST now)
    window, under a salted hash as grievances. Redis away or slow → allowed: a read."""
    if not ip:
        return False
    try:
        async with asyncio.timeout(LIMIT_REDIS_WAIT_S):
            r = get_redis()
            now = datetime.now(usage.IST)
            salt = await usage.day_salt(r, now.date().isoformat())
            key = f"prism:{scope}:ip:{now.strftime(bucket)}:{usage.visitor(salt, _issue_address(ip), '')}"
            # One round trip: a key is never left without its expiry (re-set each time: the window is in the key).
            n, _ = await r.pipeline(transaction=True).incr(key).expire(key, ttl_s).execute()
        return n > limit
    except Exception as exc:  # noqa: BLE001 — see the docstring
        logger.warning(f"{scope}_limit_unavailable", error_type=type(exc).__name__)
        return False


async def _search_limit(request: Request) -> None:
    # Before get_db (its SET LOCAL is database work). The address decides only 200 or an uncached 429, never the
    # body, so the public cache (api/cache_headers.py) still holds.
    if await _over_cap("search", client_ip(request), "%Y-%m-%dT%H:%M", SEARCHES_PER_ADDRESS_PER_MINUTE, 120):
        raise HTTPException(status_code=429, detail="Too many searches from this connection. Try again in a minute.",
                            headers={"Retry-After": "60", "Cache-Control": "no-store"})


@router.get("/api/v1/search", response_model=SearchResponse, dependencies=[Depends(_search_limit)])
async def search(
    q: str = Query(..., min_length=2, max_length=100),
    limit: int = SEARCH_DEFAULT_LIMIT,
    before: str | None = Query(default=None, max_length=100, description="`next_before` of the previous page"),
    # Records first seen in [since, until), with a timezone.
    # No `lang` until the languages sit on event_listing: joining events read ~55k projections for a common word.
    since: AwareDatetime | None = None,
    until: AwareDatetime | None = None,
    partial: bool = Query(
        False, description="Fill a short page with records holding most of the words, listed in `partial_ids`."
    ),
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 50)
    cursor = search_cursor(before)
    if cursor is not None and cursor[0] >= SEARCH_PARTIAL_TIER and not partial:
        raise HTTPException(status_code=422, detail="a cursor in the partial matches needs partial=true")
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
    rows = await search_rows(db, q, kept, limit + 1, before=cursor, since=since, until=until, partial=partial)
    timed_out, more, rows = rows.partial_timed_out, len(rows) > limit, rows[:limit]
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
        partial_ids=[str(r["id"]) for r in rows if r["search_tier"] >= SEARCH_PARTIAL_TIER],
        partial_timed_out=timed_out,
    )


def check_words(message: str) -> list[str]:
    """The longest distinct words of a pasted message (at most SEARCH_MAX_WORDS, in its order):
    links dropped, punctuation stripped from the ends. Split on spaces, never a regex word split, which cuts
    Devanagari at its vowel signs. Every word must be found, so the filler goes first."""
    words = [w.strip(EDGE_PUNCTUATION) for w in message.split()]
    # A link is dropped after the strip ("(https://…)"); so is a word with no letter or digit (emoji).
    words = [w for w in words if "://" not in w and not w.lower().startswith("www.") and any(c.isalnum() for c in w)]
    distinct = [w for w in dict.fromkeys(words) if GROUPS_MIN_CHARS <= len(w) <= CHECK_MAX_WORD_CHARS]
    longest = set(sorted(distinct, key=len, reverse=True)[:SEARCH_MAX_WORDS])
    return [w for w in distinct if w in longest]


class CheckIn(BaseModel):
    # A link, or the message itself: one of the two.
    url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2048)] | None = None
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=4000)] | None = None

    @model_validator(mode="after")
    def one_of_the_two(self) -> Self:
        if (self.url is None) == (self.text is None):
            raise ValueError("send exactly one of url or text")
        if "\x00" in (self.url or self.text):  # Postgres refuses NUL in text: a 500 otherwise
            raise ValueError("NUL is not allowed")
        if self.url is not None:
            try:
                parts = urlsplit(self.url)
                ok = parts.scheme.lower() in {"http", "https"} and bool(parts.hostname)
            except ValueError:
                ok = False
            if not ok:
                raise ValueError("url must be an http(s) link")
        return self


@router.post("/api/v1/check", response_model=CheckResponse)
async def check(body: CheckIn, request: Request, db: AsyncSession = Depends(get_db)):
    """A pasted forward → the record that reported it, or nothing. A link is matched against the reports'
    stored addresses, never fetched; a message by its longest words through the search (top row)."""
    if await _over_cap("check", client_ip(request), "%Y-%m-%d", CHECKS_PER_ADDRESS_PER_DAY, usage.TWO_DAYS_S):
        raise HTTPException(status_code=429, detail="Too many checks from this connection today.",
                            headers={"Cache-Control": "no-store"})
    # Read before the lookup: a text check's 3 s limit outlives its savepoint (SET LOCAL lasts the transaction).
    reg = await outlets.registry(db)
    row = await record_by_url(db, canonicalize_url(body.url)) if body.url is not None else await _by_words(db, body.text)
    if row is None:
        return CheckResponse()
    return CheckResponse(item=build_feed_item(row, get_lens("reader"), None, registry=reg))


async def _by_words(db: AsyncSession, message: str):
    """The search's top row for the message's words, or None (no words, no match, out of time)."""
    # ponytail: top search row, every kept word required; T-060 calibrates on 20 labelled forwards.
    kept = check_words(message)
    if not kept:
        return None
    try:
        async with db.begin_nested():  # a cancel aborts the savepoint only
            await db.execute(text(f"SET LOCAL statement_timeout = '{CHECK_TEXT_TIMEOUT}'"))
            rows = await search_rows(db, " ".join(kept), kept, 1)
    except DBAPIError as exc:
        if not sqlstate_in_chain(exc, {QUERY_CANCELED}):
            raise
        logger.warning("check_text_timed_out", words=len(kept))
        return None
    # "Reported" on every word in the title, summary or cast: a headline-only row sorts below every such one.
    return rows[0] if rows and rows[0]["search_tier"] < SEARCH_HEADLINE_TIER else None
