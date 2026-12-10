"""The Stories list reads one stored column (stories.summary, written by
api/queries/stories.refresh_summaries on the worker's trending tick) and joins no
member: on production the live counts and photos took ~1.2 s per request (T-007-b).
A story without a summary is served live, and the two print the same."""

from datetime import timedelta

import pytest
from sqlalchemy import text

from api.queries.stories import refresh_summaries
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


async def _story_with(world, s, n: int, source_count: int) -> str:  # noqa: F811
    """A listed story of `n` records, one report each from one feed, the first with a photo."""
    feed = await world.source(s, f"m{n}", "en")
    sid = await world.story_row(s)
    members = [await world.record(s, T0 + timedelta(days=k), story=sid, facet="event") for k in range(n)]
    for ev in members:
        await world.report(s, ev, feed, T0)
    await s.execute(text("UPDATE raw_items SET image_url = :u WHERE id = :r"),
                    {"u": f"https://example.org/{world.tag}-{n}.jpg", "r": str(world.raws[-n])})
    return await world.attach(s, sid, members, source_count=source_count)


async def test_a_page_of_stored_and_live_rows_gives_each_story_its_own(world):  # noqa: F811
    async with session_scope() as s:
        slugs = [await _story_with(world, s, n, 50 - n) for n in (1, 2, 3)]  # listed in this order
    await _refresh()
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET summary = NULL WHERE slug = :s"), {"s": slugs[1]})
    listed = [await _listed(slug) for slug in slugs]
    assert [x["developments"] for x in listed] == [1, 2, 3]
    assert [[p["url"] for p in x["photos"]] for x in listed] == [
        [f"https://example.org/{world.tag}-{n}.jpg"] for n in (1, 2, 3)]


async def test_a_summary_missing_a_key_is_counted_live(world):  # noqa: F811
    slug = await _seeded(world)
    await _refresh()
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET summary = summary - 'filed' WHERE slug = :s"), {"s": slug})
    listed = await _listed(slug)
    assert (listed["developments"], listed["days"], listed["source_count"]) == (3, 4, 2)
    page = (await _get(f"/api/v1/trending/{slug}")).json()
    assert page["counts"]["developments"] == 3


async def _xmin(slug: str) -> str:
    async with session_scope() as s:
        return (await s.execute(text("SELECT xmin::text FROM stories WHERE slug = :s"), {"s": slug})).scalar()


async def test_an_unchanged_story_is_not_rewritten(world):  # noqa: F811
    slug = await _seeded(world)
    await _refresh()
    before = await _xmin(slug)
    await _refresh()
    assert await _xmin(slug) == before


async def test_a_failing_summary_writer_is_logged_and_the_tick_goes_on(monkeypatch):
    """The writer raises: logged at error with the exception, the next tick still runs,
    and its transaction is held to a 30 s statement timeout."""
    import asyncio
    from contextlib import asynccontextmanager

    from structlog.testing import capture_logs

    from api.queries import stories as trending
    from common import db
    from common.config import get_settings
    from correlation import heat, stories
    from worker import __main__ as worker_main

    calls: list[str] = []
    timeouts: list[str | None] = []

    @asynccontextmanager
    async def scope(statement_timeout=None):
        timeouts.append(statement_timeout)
        yield None

    async def refresh(session, **kwargs):
        calls.append("refresh_stories")
        if calls.count("refresh_stories") == 2:
            raise asyncio.CancelledError

    async def breaking(session):
        calls.append("breaking")

    async def summaries(session):
        calls.append("summaries")
        raise RuntimeError("boom")

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(stories, "refresh_stories", refresh)
    monkeypatch.setattr(heat, "mark_breaking", breaking)
    monkeypatch.setattr(trending, "refresh_summaries", summaries)
    monkeypatch.setattr(get_settings(), "prism_stories", "live")
    monkeypatch.setattr(worker_main, "TRENDING_INTERVAL_S", 0)
    with capture_logs() as logs, pytest.raises(asyncio.CancelledError):
        await worker_main._trending_reconciler()
    assert calls == ["refresh_stories", "breaking", "summaries", "refresh_stories"]
    assert timeouts[2] == "30s"
    said = [x for x in logs if x["event"] == "story_summaries_error"]
    assert [(x["log_level"], x.get("exc_info")) for x in said] == [("error", True)]
