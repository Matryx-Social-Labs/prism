"""Serving reads a story's members from story_events (T-031 phase 4): a judge-built story
(an anchor) is served from its story_events rows even where its frozen member_event_ids
says otherwise, and an anchorless story, which has no story_events rows, from the JSON.
The two member sets are made to differ so each test fails on the wrong store."""

import uuid
from datetime import timedelta

import pytest
from fastapi import Response
from sqlalchemy import text

from api.queries.records import event_story_slug
from api.queries.stories import _related_stories, refresh_summaries
from api.routes.admin_stories import list_stories
from common.db import session_scope
from tests.test_story_paging import T0, _get, world  # noqa: F401 — world is a fixture

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _story(world, *, joined: int, listed: list[int], anchored: bool) -> tuple[str, list]:  # noqa: F811
    """Records r0..r3, searchable by the world's tag; r0..r(joined-1) in story_events, the JSON
    lists r_i for i in `listed`; r0 is the hero (and the anchor when `anchored`)."""
    async with session_scope() as s:
        sid = await world.story_row(s)
        recs = [await world.record(s, T0 + timedelta(hours=i), story=sid if i < joined else None, facet="event")
                for i in range(4)]
        await s.execute(text("UPDATE events SET projection = '{\"source_slugs\": [\"thehindu\"]}' "
                             "WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": [str(r) for r in recs]})
        slug = await world.attach(s, sid, [recs[i] for i in listed], hero=recs[0])
        await s.execute(text("UPDATE stories SET anchor_event_id = :a, label = :s WHERE id = :i"),
                        {"a": str(recs[0]) if anchored else None, "s": slug, "i": str(sid)})
    return slug, recs


async def _related_developments(world, slug: str, linked) -> int | None:  # noqa: F811
    """`developments` of the story in the related stories of a record linked to `linked`
    (the causal lookup), or None when the story is not related."""
    async with session_scope() as s:
        probe = await world.record(s, T0)
        await s.execute(text("INSERT INTO event_links (id, from_event_id, to_event_id, relation, method) "
                             "VALUES (gen_random_uuid(), :f, :t, 'related', 'thread')"), {"f": str(probe), "t": str(linked)})
    try:
        async with session_scope() as s:
            related = await _related_stories(s, uuid.uuid4(), [probe], [])
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM event_links WHERE from_event_id = :f"), {"f": str(probe)})
    return {r["slug"]: r["developments"] for r in related}.get(slug)


async def _admin_developments(slug: str) -> int | None:
    """/admin/stories' `developments` for the story (its label is its slug), called past the founder check."""
    async with session_scope() as s:
        rows = (await list_stories(Response(), q=slug, _="founder", db=s))["stories"]
    return {r["slug"]: r["developments"] for r in rows}.get(slug)


async def _served(world, slug: str) -> dict:  # noqa: F811
    """What each serving reader says the story holds."""
    page = (await _get(f"/api/v1/trending/{slug}")).json()
    listed = {x["slug"]: x for x in (await _get("/api/v1/trending", limit=50)).json()["stories"]}[slug]
    async with session_scope() as s:
        await refresh_summaries(s)
    stored = {x["slug"]: x for x in (await _get("/api/v1/trending", limit=50)).json()["stories"]}[slug]
    group = {g["slug"]: g for g in (await _get("/api/v1/search", q=world.tag)).json()["stories"]}.get(slug, {})
    return {
        "page": {d["id"] for d in page["developments"]},
        "page_count": page["counts"]["developments"],
        "listed_live": listed["developments"],
        "listed_stored": stored["developments"],
        "search": (group.get("developments"), set(group.get("event_ids", []))),
    }


async def test_an_anchored_story_is_served_from_story_events_not_its_json(world):  # noqa: F811
    slug, r = await _story(world, joined=3, listed=[3], anchored=True)
    async with session_scope() as s:  # two mastheads in story_events (r0, r1); one in the JSON's (r3, hero r0)
        p, q = await world.source(s, "p", "en"), await world.source(s, "q", "en")
        for ev, feed in ((r[0], p), (r[1], q), (r[3], p)):
            await world.report(s, ev, feed, T0)
    members = {str(x) for x in r[:3]}
    assert await _served(world, slug) == {
        "page": members, "page_count": 3, "listed_live": 3, "listed_stored": 3, "search": (3, members),
    }
    assert await _related_developments(world, slug, r[1]) == 3, "r1 is in story_events only"
    assert await _admin_developments(slug) == 3
    sitemap = {x["slug"] for x in (await _get("/api/v1/sitemap/stories")).json()["stories"]}
    assert slug in sitemap, "two developments from two mastheads, counted over story_events"
    async with session_scope() as s:
        # r1 is in story_events only; the JSON lists one record, which the lookup would refuse.
        assert (await event_story_slug(s, r[1]))["slug"] == slug


async def test_an_anchorless_story_without_story_events_rows_is_served_from_its_json(world):  # noqa: F811
    slug, r = await _story(world, joined=0, listed=[0, 3], anchored=False)
    members = {str(r[0]), str(r[3])}
    assert await _served(world, slug) == {
        "page": members, "page_count": 2, "listed_live": 2, "listed_stored": 2, "search": (2, members),
    }
    assert await _related_developments(world, slug, r[3]) == 2, "r3 is in the JSON only"
    async with session_scope() as s:
        assert (await event_story_slug(s, r[3]))["slug"] == slug
