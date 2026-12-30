"""Feed route: the personalized, lens-ranked event list."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.records import attach_clip_shows, event_story_slugs, feed_window, with_photos
from api.schemas import FeedItem, FeedResponse
from api.serialization import build_feed_item
from common import outlets
from common.db import get_db
from common.lenses import get_lens
from common.taxonomy import TAXONOMY
from correlation.briefs import available_lenses

router = APIRouter()


@router.get("/api/v1/feed", response_model=FeedResponse)
async def get_feed(
    lens: str | None = None,
    sector: str | None = None,
    interests: str | None = None,
    region: str | None = None,
    state: str | None = None,  # ISO 3166-2 (e.g. IN-KA) — surfaces the reader's state first
    # Which slice the page is: `region` = events placed in the reader's state;
    # `national` = India-wide events carrying no state at all; `world` = events
    # that do not involve India at all; `all` = everything, newest first. Filtered HERE, not on the client: the
    # page used to be sorted state-first and then filtered in the browser, so a
    # reader in a state with more than a page of news (Karnataka: 35% of two
    # days' events) saw "National" empty and "All" identical to "Your state".
    scope: str | None = None,
    languages: str | None = None,  # comma-sep, preference order; ranks + localises (never filters)
    sort: str = "latest",
    limit: int = 30,
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 100)
    active_lens = get_lens(lens)
    langs = [c.strip() for c in (languages or "").split(",") if c.strip()] or None
    # Interest pairs from the profile: "sports:cricket,politics,technology:ai".
    # A bare sector means the whole sector; explicit ?sector= wins over both.
    interest_pairs: dict[str, set[str]] = {}
    for token in (interests or "").split(","):
        token = token.strip()
        if not token:
            continue
        sec, _, sub = token.partition(":")
        if sec not in TAXONOMY:
            continue
        interest_pairs.setdefault(sec, set())
        if sub and sub in TAXONOMY[sec]:
            interest_pairs[sec].add(sub)
    if sector:
        # An explicit ?sector= is the reader asking for exactly that — honour it.
        # Comma-separated, because the reader's six subjects are groups of the
        # pipeline's ten: Business & Markets is business+finance, Tech & Cyber is
        # technology+cybersecurity, Health & Science is health+science. Unknown
        # names are dropped rather than 400'd — a stale link still shows a feed.
        sectors = [x for x in (t.strip() for t in sector.split(",")) if x in TAXONOMY]
        if not sectors:
            sectors = [sector]  # unknown single: let the query return nothing, as before
    elif interest_pairs:
        sectors = list(interest_pairs)
    else:
        # NOT active_lens.sectors. A lens is a way of RE-READING the world, not a
        # filter that shrinks it: the cyber lens declares sectors=["cybersecurity"],
        # so this line turned the entire feed into a cybersecurity-only feed for a
        # signed-in cyber reader — no elections, no markets, no world news at all.
        #
        # The lens still shapes the feed through score_event()'s RankingWeights
        # (severity, exploited, price_impact), which is the right lever: it moves
        # relevant stories UP without making everything else disappear.
        #
        # Same principle already settled for languages: hard-filtering a news feed
        # hides major events from the reader entirely. Rank, don't filter; leave
        # hard filters to explicit user action.
        sectors = None
    reg = await outlets.registry(db)
    rows = await feed_window(db, sectors, state, scope)

    items: list[FeedItem] = []
    projections = {}
    for row in rows:
        # Subsector narrowing: an interest like sports:cricket drops other
        # subsectors of that sector (unclassified subsectors stay visible
        # only when the whole sector was selected).
        wanted_subs = interest_pairs.get(row["sector"] or "")
        if wanted_subs and row["subsector"] not in wanted_subs:
            continue
        # is_regional reflects the state when the reader gave one (India-first
        # tiering), else the country region.
        item = build_feed_item(row, active_lens, state or region, langs, reg)
        items.append(item)
        projections[item.id] = row["projection"]

    if sort == "top":
        items.sort(key=lambda i: i.score, reverse=True)
    else:  # latest — a news feed reads newest-first by default
        items.sort(key=lambda i: i.last_updated_at, reverse=True)
    # Geo tier: the reader's state first, then the rest (national). Stable sort
    # keeps the score/recency order within each band.
    if state and scope is None:
        items.sort(key=lambda i: not i.is_regional)
    page = await with_photos(db, items[:limit], reg)
    # Reuse the window's projections, but resolve offers and story links only for the page.
    slugs = await event_story_slugs(db, [item.id for item in page])
    for item in page:
        item.available_lenses = available_lenses(projections[item.id], item.sector)
        item.story_slug = slugs.get(item.id)
    await attach_clip_shows(db, page)
    return FeedResponse(items=page, lens=active_lens.slug)
