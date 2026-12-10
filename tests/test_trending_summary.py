"""The Stories list reads one stored column (stories.summary, written by
api/routes/trending.refresh_summaries on the worker's trending tick) and joins no
member: on production the live counts and photos took ~1.2 s per request (T-007-b).
A story without a summary is served live, and the two print the same."""

from datetime import timedelta

import pytest
from sqlalchemy import text

from api.routes.trending import refresh_summaries
from common.db import session_scope
from tests.test_feed_curation import _captured_sql
from tests.test_story_paging import T0, _get, world  # noqa: F401 — world is a fixture

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _seeded(world) -> str:  # noqa: F811
    """Two members and a hero outside member_event_ids; publishers P and Q each file in
    English and Hindi; one report carries a photograph."""
    async with session_scope() as s:
        feeds = [await world.source(s, p, lang) for p in ("p", "q") for lang in ("en", "hi")]
        sid = await world.story_row(s)
        a = await world.record(s, T0, story=sid, facet="event")
        b = await world.record(s, T0 + timedelta(days=1), story=sid, facet="event")
        hero = await world.record(s, T0 + timedelta(days=3), story=sid, facet="event")
        for ev, feed in ((a, feeds[0]), (a, feeds[1]), (b, feeds[2]), (hero, feeds[3]), (hero, feeds[0])):
            await world.report(s, ev, feed, T0)
        await s.execute(text("UPDATE raw_items SET image_url = :u, image_phash = :h WHERE id = :r"),
                        {"u": f"https://example.org/{world.tag}.jpg", "h": f"h-{world.tag}", "r": str(world.raws[0])})
        return await world.attach(s, sid, [a, b], hero=hero)


async def _listed(slug: str) -> dict:
    return {x["slug"]: x for x in (await _get("/api/v1/trending", limit=50)).json()["stories"]}[slug]


async def _refresh() -> None:
    async with session_scope() as s:
        await refresh_summaries(s)


async def test_the_list_joins_no_member_once_summaries_are_written(world):  # noqa: F811
    await _seeded(world)
    await _refresh()
    with _captured_sql() as sent:
        assert (await _get("/api/v1/trending", limit=50)).status_code == 200
    joined = [q for q, _ in sent if any(k in q for k in ("event_memberships", "unnest(", "raw_items"))]
    assert not joined, joined
    assert len(sent) <= 2, [q for q, _ in sent]


async def test_stored_counts_and_photos_equal_the_live_ones_and_the_page(world):  # noqa: F811
    slug = await _seeded(world)
    await _refresh()
    async with session_scope() as s:
        assert (await s.execute(text("SELECT summary FROM stories WHERE slug = :s"), {"s": slug})).scalar() is not None
    stored = await _listed(slug)
    page = (await _get(f"/api/v1/trending/{slug}")).json()
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET summary = NULL WHERE slug = :s"), {"s": slug})
    live = await _listed(slug)
    keys = ("developments", "days", "source_count", "photos")
    assert {k: stored[k] for k in keys} == {k: live[k] for k in keys}
    assert (stored["developments"], stored["days"], stored["source_count"]) == (3, 4, 2)
    assert len(stored["photos"]) == 1
    assert page["counts"] == {"days": stored["days"], "developments": stored["developments"],
                              "outlets": stored["source_count"], "languages": 2}


async def test_a_story_without_a_summary_is_counted_live(world):  # noqa: F811
    slug = await _seeded(world)
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET summary = NULL WHERE slug = :s"), {"s": slug})
    listed = await _listed(slug)
    assert (listed["developments"], listed["days"], listed["source_count"]) == (3, 4, 2)
    assert len(listed["photos"]) == 1


async def test_an_unlisted_story_loses_its_summary(world):  # noqa: F811
    async with session_scope() as s:
        sid = await world.story_row(s)
        await s.execute(text("UPDATE stories SET status = 'dormant', summary = '{\"n\": 1}' WHERE id = :i"),
                        {"i": str(sid)})
    await _refresh()
    async with session_scope() as s:
        assert (await s.execute(text("SELECT summary FROM stories WHERE id = :i"), {"i": str(sid)})).scalar() is None
