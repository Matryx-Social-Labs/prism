"""Trending stories: the persistent, shareable community layer.

GET /api/v1/trending            — scoped, ranked list for the feed block + /trending page
GET /api/v1/trending/{slug}     — a shareable story (follows merges): whole-story counts and the
                                  first page of its developments, newest first (?limit=)
GET /api/v1/trending/{slug}/developments — the next pages, rows only (?limit=&before=&facet=)

Stories are made in correlation/stories.py (a record joins one at birth); this route
only serves them. Scope filters (state, sector) mirror the feed's axes.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.stories import (
    _blank_placeholders,
    _facet_counts,
    _list_counts_and_photos,
    _next_before,
    _parse_cursor,
    _related_stories,
    _resolve_story,
    _story_counts_and_ends,
    listed_stories,
    served_source_count,
    story_members,
    story_photos,
)
from api.routes.entity import indexable_sql
from api.schemas import StoryDevelopmentsPage, TrendingResponse, TrendingStoryDetail
from common.db import get_db
from common.stories import boundary_status, story_indexable
from common.taxonomy import TAXONOMY
from correlation.verify import FACETS

router = APIRouter()


@router.get("/api/v1/trending", response_model=TrendingResponse)
async def trending(
    state: str | None = None,  # ISO 3166-2, e.g. IN-KA — reuses the feed's geo axis
    sector: str | None = None,
    # A subject node (`education`, `civic.crime`): the hero record's
    # subject_path is the node or under it. Education and Civic & Safety are
    # records of sector `other`, so ?sector= cannot reach them.
    subject: str | None = None,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 50)
    # Comma-separated like the feed's: the reader's six subjects are groups of
    # the pipeline's ten (Business & Markets is business+finance). Unknown names
    # are dropped rather than 400'd; an all-unknown list matches nothing.
    sectors = None
    if sector:
        sectors = [x for x in (t.strip() for t in sector.split(",")) if x in TAXONOMY] or [sector]
    rows = await listed_stories(db, state, sectors, subject, limit)
    counts, photos = await _list_counts_and_photos(db, rows)
    return {
        "stories": [
            {
                "route": None,
                "boundary_status": boundary_status(r["anchor_event_id"]),
                "indexable": story_indexable(boundary_status(r["anchor_event_id"]), c["developments"],
                                             served_source_count(c, r["source_count"])),
                "pinned": r["pinned"],
                "slug": r["slug"],
                "label": r["label"],
                "photos": pics,
                "cast": (r["cast"] or [])[:3],
                "source_count": served_source_count(c, r["source_count"]),
                "velocity": r["velocity"],  # distinct new outlets in the last 6h
                "developments": c["developments"],
                "days": c["days"],
                "sector": r["sector"],
                "hero_title": r["hero_title"],
                "hero_image": r["hero_image"],
                # The chart of arcs prints LAST MOVED and SPAN, and a row opens
                # the ticket of the story's hero event with the route in view.
                "hero_event_id": str(r["hero_event_id"]) if r["hero_event_id"] else None,
                "first_seen_at": r["first_seen_at"].isoformat() if r["first_seen_at"] else None,
                "last_updated_at": r["last_updated_at"].isoformat() if r["last_updated_at"] else None,
            }
            for r, pics, c in zip(rows, photos, counts, strict=True)
        ]
    }


async def _cast_refs(db: AsyncSession, names: list[str]) -> list[dict]:
    """[{name, slug, indexable}] for the cast, slug omitted where no entity row matches."""
    if not names:
        return []
    rows = (
        await db.execute(
            text(f"SELECT en.name, en.slug, {indexable_sql('en.id')} FROM entities en WHERE en.name = ANY(CAST(:names AS text[]))"),
            {"names": names},
        )
    ).all()
    by_name = {r[0]: (r[1], r[2]) for r in rows}
    refs = []
    for n in names:
        slug, indexable = by_name.get(n, (None, False))
        refs.append({"name": n, "slug": slug, "indexable": indexable})
    return refs


def _check_facet(facet: str | None) -> None:
    if facet is not None and facet not in FACETS:
        raise HTTPException(status_code=422, detail=f"facet must be one of {sorted(FACETS)}")


@router.get("/api/v1/trending/{slug}/developments", response_model=StoryDevelopmentsPage)
async def trending_story_developments(
    slug: str,
    limit: int = Query(30, ge=1, le=100),
    before: str | None = None,  # `next_before` of the previous page
    facet: str | None = None,  # one of correlation/verify.FACETS
    db: AsyncSession = Depends(get_db),
):
    """One page of a story's developments, newest first, and nothing else: the story
    page's "Older" and its facet filter, without re-running the header."""
    from correlation.threads import story_developments_page

    cursor = _parse_cursor(before)
    _check_facet(facet)
    story = await _resolve_story(db, slug)
    devs, more = [], False
    if story["hero_event_id"]:
        devs, more = await story_developments_page(
            uuid.UUID(str(story["hero_event_id"])), story_members(story), limit=limit, before=cursor, facet=facet,
            session=db,
        )
    await _blank_placeholders(db, devs)
    return {"developments": devs, "next_before": _next_before(devs, more)}


@router.get("/api/v1/trending/{slug}", response_model=TrendingStoryDetail)
async def trending_story(slug: str, limit: int = Query(30, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    """A shareable story: its header and the first page of its developments, newest first
    (the next pages: /developments). Follows a merge and returns `canonical_slug` for the
    client to swap the URL. The counts, facets and the latest and first records are the
    whole story's."""
    story = await _resolve_story(db, slug)
    members = story_members(story)
    from correlation.threads import story_timeline_from_members

    timeline: dict = {"developments": [], "cast": [], "more": False}
    if story["hero_event_id"]:
        # Pin the share view to the member set this slug EARNED, so a shared link
        # keeps its identity as coverage and boundaries shift.
        timeline = await story_timeline_from_members(uuid.UUID(str(story["hero_event_id"])), members, limit=limit,
                                                     session=db)
    related = await _related_stories(db, story["id"], story["member_event_ids"] or [], story["cast"] or [])
    photos = (await story_photos(db, [story["member_event_ids"] or []], limit=8))[0]
    devs = timeline["developments"]
    ends = [d for d in (timeline.get("latest"), timeline.get("first")) if d]
    counts, ends = await _story_counts_and_ends(db, members, ends, story["summary"])
    await _blank_placeholders(db, devs + ends)
    latest, first = ends or [None, None]
    return {
        "photos": photos,
        "outlets": counts["outlets"],
        # A judge-built story is verified (common/stories.boundary_status); an anchorless
        # one fails closed: related coverage, never verified chronology.
        "boundary_status": boundary_status(story["anchor_event_id"]),
        "indexable": story_indexable(boundary_status(story["anchor_event_id"]), counts["developments"],
                                     served_source_count(counts, story["source_count"])),
        "related": related,
        "slug": story["slug"],
        "canonical_slug": story["slug"],  # if != the requested slug, the client should redirect
        "label": story["label"],
        "cast": story["cast"] or [],
        # The same names with the address of each actor's page, where one exists.
        # Resolved here because identity is the server's (common.text.slugify is
        # Unicode-aware so an Indic name does not fold to nothing in a browser).
        "cast_refs": await _cast_refs(db, story["cast"] or []),
        "sector": story["sector"],
        "source_count": served_source_count(counts, story["source_count"]),
        "velocity": story["velocity"],
        "status": story["status"],
        "developments": devs,
        "next_before": _next_before(devs, timeline.get("more", False)),
        "counts": {**{k: counts[k] for k in ("days", "developments", "languages")}, "outlets": counts["mastheads"]},
        "facets": await _facet_counts(db, members),
        "latest": latest,
        "first": first,
        "timeline_cast": timeline.get("cast", []),
        "branches": None,
    }
