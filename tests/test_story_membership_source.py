"""Serving reads a story's members from story_events only (T-031 phase 4, T-028 phase 3): a
judge-built story (an anchor) is served from its story_events rows even where its frozen
member_event_ids says otherwise, and an anchorless story, which has no rows, holds nothing:
its page is gone. The two member sets are made to differ so each test fails on the wrong store."""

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


async def test_a_second_development_links_the_record_but_a_second_report_does_not(world):  # noqa: F811
    async with session_scope() as s:
        feed = await world.source(s, "p", "en")
        sid = await world.story_row(s)
        first = await world.record(s, T0, story=sid, facet="event")
        await world.report(s, first, feed, T0)
        slug = await world.attach(s, sid, [first], source_count=1)

    response = await _get(f"/api/v1/events/{first}")
    assert response.status_code == 200
    single = response.json()
    assert len(single["sources"]) == 1
    assert single["story_slug"] is None

    async with session_scope() as s:
        await world.report(s, first, feed, T0 + timedelta(minutes=5))
    record = (await _get(f"/api/v1/events/{first}")).json()
    assert len(record["sources"]) == 2
    assert len({r["article_id"] for r in record["sources"]}) == 2
    assert {r["source_slug"] for r in record["sources"]} == {feed}
    assert record["story_slug"] is None

    # The same outlet covers a new event. Only story_events gains a member.
    async with session_scope() as s:
        later = T0 + timedelta(hours=1)
        second = await world.record(s, later, story=sid, facet="event")
        await world.report(s, second, feed, later)

    for event in (first, second):
        assert (await _get(f"/api/v1/events/{event}")).json()["story_slug"] == slug
    page = (await _get(f"/api/v1/trending/{slug}")).json()
    assert page["boundary_status"] == "verified"
    assert [d["id"] for d in page["developments"]] == [str(second), str(first)]
    assert page["counts"]["developments"] == 2
    assert page["counts"]["outlets"] == 1
    assert page["indexable"] is False


@pytest.mark.parametrize("survivors", [1, 2])
async def test_the_record_link_counts_surviving_members_even_when_unlisted(world, survivors):  # noqa: F811
    # After a merge the copy redirects and has no story_events row. Leave it in the old JSON.
    slug, records = await _story(world, joined=survivors, listed=list(range(survivors + 1)), anchored=True)
    survivor, copy = records[0], records[survivors]
    async with session_scope() as s:
        await s.execute(text("UPDATE events SET merged_into = :winner WHERE id = :copy"),
                        {"winner": str(survivor), "copy": str(copy)})
        await s.execute(text("UPDATE stories SET status = 'dormant', pinned_until = NULL WHERE slug = :slug"),
                        {"slug": slug})

    moved = await _get(f"/api/v1/events/{copy}")
    assert moved.status_code == 308
    assert moved.headers["location"] == f"/api/v1/events/{survivor}"
    record = (await _get(moved.headers["location"])).json()
    assert record["story_slug"] == (slug if survivors >= 2 else None)


async def test_an_anchorless_story_holds_nothing_and_its_page_answers_404(world):  # noqa: F811
    # Retired from serving, not backfilled (T-028 phase 3): stories grouped before the judge,
    # all dormant in production. Their JSON is never read again.
    slug, r = await _story(world, joined=0, listed=[0, 3], anchored=False)
    assert (await _get(f"/api/v1/trending/{slug}")).status_code == 404
    assert (await _get(f"/api/v1/trending/{slug}/developments")).status_code == 404
    found = (await _get("/api/v1/search", q=world.tag)).json()
    assert slug not in {g["slug"] for g in found["stories"]}, "search groups no record under it"
    assert slug not in {g["slug"] for g in found["story_matches"]}, "nor offers it by its label"
    assert await _related_developments(world, slug, r[3]) is None
    async with session_scope() as s:
        assert (await event_story_slug(s, r[3]))["slug"] is None, "the record page offers no grouping"


async def test_a_merged_story_that_holds_only_its_json_still_redirects_to_the_winner(world):  # noqa: F811
    # Merged stories hold no story_events rows (absorb moves them to the winner), so their
    # members are only in the JSON; their address keeps following the merge, as before.
    winner, _ = await _story(world, joined=2, listed=[0, 1], anchored=True)
    loser, _ = await _story(world, joined=0, listed=[2, 3], anchored=True)
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET merged_into = (SELECT id FROM stories WHERE slug = :w), status = 'dormant' "
                             "WHERE slug = :l"), {"w": winner, "l": loser})
    page = await _get(f"/api/v1/trending/{loser}")
    assert page.status_code == 200
    assert page.json()["canonical_slug"] == winner


async def test_a_merged_story_whose_chain_ends_at_an_anchorless_one_answers_404(world):  # noqa: F811
    # Pre-October merges among the anchorless groupings: the destination is retired, so a
    # redirect would only lead to a 404 (T-028 phase 3; production: 1,946 merged into 64).
    retired, _ = await _story(world, joined=0, listed=[0, 1], anchored=False)
    loser, _ = await _story(world, joined=0, listed=[2, 3], anchored=False)
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET merged_into = (SELECT id FROM stories WHERE slug = :w), status = 'dormant' "
                             "WHERE slug = :l"), {"w": retired, "l": loser})
    assert (await _get(f"/api/v1/trending/{loser}")).status_code == 404


async def test_a_shadow_story_and_one_merged_into_it_answer_404(world):  # noqa: F811
    # A shadow story is never served, also not at the end of a merge chain.
    shadow, records = await _story(world, joined=2, listed=[0, 1], anchored=True)
    loser, _ = await _story(world, joined=0, listed=[2, 3], anchored=True)
    async with session_scope() as s:
        await s.execute(text("UPDATE stories SET status = 'shadow', pinned_until = NULL WHERE slug = :w"), {"w": shadow})
        await s.execute(text("UPDATE stories SET merged_into = (SELECT id FROM stories WHERE slug = :w), status = 'dormant' "
                             "WHERE slug = :l"), {"w": shadow, "l": loser})
    record = await _get(f"/api/v1/events/{records[0]}")
    assert record.status_code == 200
    assert record.json()["story_slug"] is None
    assert (await _get(f"/api/v1/trending/{shadow}")).status_code == 404
    assert (await _get(f"/api/v1/trending/{loser}")).status_code == 404


async def test_a_merge_chain_of_the_full_eight_hops_is_checked_at_its_end(world):  # noqa: F811
    # The 404 is decided where the chain ends, even on its last allowed hop.
    async with session_scope() as s:
        chain = [await world.story_row(s) for _ in range(9)]
        for a, b in zip(chain, chain[1:], strict=False):
            await s.execute(text("UPDATE stories SET merged_into = :b, status = 'dormant' WHERE id = :a"),
                            {"a": str(a), "b": str(b)})
        await s.execute(text("UPDATE stories SET status = 'dormant' WHERE id = :i"), {"i": str(chain[-1])})
    assert (await _get(f"/api/v1/trending/tmp-{chain[0].hex}")).status_code == 404


async def test_related_stories_leave_out_an_anchorless_one_that_shares_the_cast(world):  # noqa: F811
    name = f"Cast {world.tag}"
    async with session_scope() as s:
        anchorless = await world.story_row(s)
        await s.execute(text("UPDATE stories SET status = 'active', \"cast\" = CAST(:c AS jsonb) WHERE id = :i"),
                        {"c": f'["{name}"]', "i": str(anchorless)})
        related = await _related_stories(s, uuid.uuid4(), [], [name])
    assert f"tmp-{anchorless.hex}" not in {r["slug"] for r in related}


@pytest.mark.parametrize("end_anchored", [True, False])
async def test_a_two_step_chain_redirects_to_a_live_end_and_is_gone_at_a_retired_one(world, end_anchored):  # noqa: F811
    # The 404 is decided at the END of the chain (ruling 20261217-194220): through a merged
    # middle story to a live judge-built one is a redirect; to a retired anchorless one, a 404.
    end, _ = await _story(world, joined=2 if end_anchored else 0, listed=[0, 1], anchored=end_anchored)
    async with session_scope() as s:
        middle, first = await world.story_row(s), await world.story_row(s)
        await s.execute(text("UPDATE stories SET merged_into = (SELECT id FROM stories WHERE slug = :e), status = 'dormant' "
                             "WHERE id = :m"), {"e": end, "m": str(middle)})
        await s.execute(text("UPDATE stories SET merged_into = :m, status = 'dormant' WHERE id = :f"),
                        {"m": str(middle), "f": str(first)})
    page = await _get(f"/api/v1/trending/tmp-{first.hex}")
    if end_anchored:
        assert (page.status_code, page.json()["canonical_slug"]) == (200, end)
    else:
        assert page.status_code == 404
