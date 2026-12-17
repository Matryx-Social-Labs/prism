"""A story page that asks to be indexed (common/stories.story_indexable) is offered to
Google by the stories sitemap, and the list and the page say so themselves, so the web
never re-derives the rule. The sitemap reads every such story, dormant ones included:
the page's robots do not read the status, and the list's 50 rows were all it used to see."""

import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app
from api.queries import stories as trending
from common.stories import story_indexable
from tests.test_indexnow import _skip_without_db, seeded_stories

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _get(path: str) -> dict:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(path)
    assert r.status_code == 200, r.text
    return r.json()


async def test_the_stories_sitemap_lists_every_story_whose_page_asks_to_be_indexed_in_order(monkeypatch):
    await _skip_without_db()
    # Two stories per story_counts call: three qualifying stories cross a chunk edge.
    monkeypatch.setattr(trending, "STORY_COUNTS_CHUNK", 2)
    plan = {
        "dormant": {"records": ("x", "y"), "status": "dormant"},
        "merged": {"records": ("x", "y"), "merged": True, "ago": 3},
        "unjudged": {"records": ("x", "y"), "judged": False, "ago": 5},
        "shadow": {"records": ("x", "y"), "status": "shadow", "ago": 8},
        "second": {"records": ("x", "y"), "ago": 10},
        "one_masthead": {"records": ("x", "x"), "ago": 15},
        "third": {"records": ("x", "y"), "status": "dormant", "ago": 20},
        "one_record": {"records": ("xy",), "ago": 25},
    }
    async with seeded_stories(plan) as slugs:
        body = await _get("/api/v1/sitemap/stories")
    ours = {slug: k for k, slug in slugs.items()}
    listed = [ours[s["slug"]] for s in body["stories"] if s["slug"] in ours]
    assert listed == ["dormant", "second", "third"], "newest first, across the chunk edge, and only these"
    assert all(s["lastmod"] for s in body["stories"] if s["slug"] in ours)


async def test_the_list_and_the_page_say_whether_the_story_asks_to_be_indexed():
    await _skip_without_db()
    plan = {"yes": {"records": ("x", "y")}, "one_masthead": {"records": ("x", "x")},
            "unjudged": {"records": ("x", "y"), "judged": False}}
    async with seeded_stories(plan) as slugs:
        listing = await _get("/api/v1/trending?limit=50")
        # An anchorless story holds nothing and its page is gone (T-028 phase 3); the list never
        # meets one in production (every one is dormant), and says it is not indexable here.
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            assert (await c.get(f"/api/v1/trending/{slugs['unjudged']}")).status_code == 404
        pages = {k: await _get(f"/api/v1/trending/{slug}") for k, slug in slugs.items() if k != "unjudged"}
    served = {s["slug"]: s for s in listing["stories"]}
    expected = {"yes": True, "one_masthead": False, "unjudged": False}
    for k, slug in slugs.items():
        row = served[slug]
        assert row["indexable"] is expected[k], k
        assert row["indexable"] == story_indexable(row["boundary_status"], row["developments"], row["source_count"])
        if k == "unjudged":
            continue
        page = pages[k]
        assert page["indexable"] is expected[k], k
        assert page["indexable"] == story_indexable(page["boundary_status"], page["counts"]["developments"],
                                                    page["source_count"])


async def test_the_stories_sitemap_counts_a_hero_kept_outside_the_member_list():
    # One member in the list plus a different hero is two records (story_members).
    await _skip_without_db()
    async with seeded_stories({"apart": {"records": ("x", "y"), "hero_apart": True}}) as slugs:
        body = await _get("/api/v1/sitemap/stories")
    assert slugs["apart"] in {s["slug"] for s in body["stories"]}
