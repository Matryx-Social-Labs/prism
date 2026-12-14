"""Search route: keyword lookup across event titles, summaries and cast, with
the matches that share a story collapsed under it."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.search import _story_groups, search_rows
from api.schemas import SearchResponse
from api.serialization import build_feed_item
from common import outlets
from common.db import get_db
from common.lenses import get_lens

router = APIRouter()

# Words beyond this are ignored: each one adds a clause and a cast subquery.
SEARCH_MAX_WORDS = 6
# What the web gets: it sends no limit (also the page tools/search_bench times).
SEARCH_DEFAULT_LIMIT = 30


def search_words(q: str) -> list[str]:
    """The words a query is matched on (also run by tools/search_bench)."""
    # A single letter filters nothing as a substring; a digit is kept ("Class 9").
    distinct = list(dict.fromkeys(q.split()))
    return ([w for w in distinct if len(w) > 1 or w.isdigit()] or distinct)[:SEARCH_MAX_WORDS]


@router.get("/api/v1/search", response_model=SearchResponse)
async def search(
    q: str = Query(..., min_length=2, max_length=100),
    limit: int = SEARCH_DEFAULT_LIMIT,
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 50)
    # Neutral lens for serialization — search spans sectors; results order by
    # where the query matched, then recency, never lens score. No CVE-only filter here: an explicit query is
    # intent, so a searched CVE record should surface.
    active_lens = get_lens("reader")
    kept = search_words(q)
    if not kept:  # spaces only: nothing was asked
        return SearchResponse(items=[], lens=active_lens.slug, stories=[])
    rows = await search_rows(db, q, kept, limit)
    reg = await outlets.registry(db)
    items = [build_feed_item(row, active_lens, None, registry=reg) for row in rows]
    return SearchResponse(items=items, lens=active_lens.slug, stories=await _story_groups(db, rows))
