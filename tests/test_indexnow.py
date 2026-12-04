"""IndexNow: the records that moved go to the index at once; CVE-only records,
which the feed never serves, are never pinged; a dev host never pings; a
refusal is a zero, not an exception into the worker."""

import uuid

import httpx
import pytest
from sqlalchemy import text

from common import indexnow
from common.config import get_settings
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


def test_the_key_is_served_from_the_web_root():
    # The protocol verifies ownership by fetching /<key>.txt; the file must
    # exist and hold exactly the key the module posts.
    from pathlib import Path

    f = Path(__file__).resolve().parents[1] / "web" / "public" / f"{indexnow.KEY}.txt"
    assert f.exists(), f
    assert f.read_text().strip() == indexnow.KEY
    assert len(indexnow.KEY) == 32 and all(c in "0123456789abcdef" for c in indexnow.KEY)


async def test_submit_posts_the_batch_with_the_key_and_reads_the_answer(monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_web_url", "https://www.readprism.news")
    seen: list = []

    def handler(req: httpx.Request) -> httpx.Response:
        import json

        seen.append(json.loads(req.content))
        return httpx.Response(202)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as c:
        n = await indexnow.submit(["https://www.readprism.news/story/1", "https://www.readprism.news/feed"], c)
    assert n == 2
    assert seen[0]["host"] == "www.readprism.news" and seen[0]["key"] == indexnow.KEY
    assert seen[0]["keyLocation"] == f"https://www.readprism.news/{indexnow.KEY}.txt"
    assert seen[0]["urlList"] == ["https://www.readprism.news/story/1", "https://www.readprism.news/feed"]

    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(422, text="bad key"))) as c:
        assert await indexnow.submit(["https://www.readprism.news/story/1"], c) == 0, "a refusal is a zero, never a raise"
    assert await indexnow.submit([]) == 0

    monkeypatch.setattr(get_settings(), "prism_web_url", "http://localhost:3000")
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as c:
        assert await indexnow.submit(["http://localhost:3000/story/1"], c) == 0, "a dev machine never pings"
    assert len(seen) == 1


async def test_changed_urls_are_the_served_records_that_moved_and_never_cve_only(monkeypatch):
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no local database")
    monkeypatch.setattr(get_settings(), "prism_web_url", "https://www.readprism.news")
    fresh, stale, cve = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    try:
        async with session_scope() as s:
            # Two outlets: a one-outlet record asks not to be indexed and is never
            # announced (tests/test_record_indexing.py).
            await s.execute(
                text("INSERT INTO events (id,title,summary,last_updated_at,projection) VALUES (:i,'moved','s',now(), '{\"source_slugs\": [\"zz_a\", \"zz_b\"]}'::jsonb)"),
                {"i": str(fresh)},
            )
            await s.execute(text("INSERT INTO events (id,title,summary,last_updated_at) VALUES (:i,'old','s',now() - interval '3 hours')"), {"i": str(stale)})
            await s.execute(
                text("INSERT INTO events (id,title,summary,last_updated_at,projection) VALUES (:i,'cve','s',now(), '{\"source_slugs\": [\"nvd\"]}'::jsonb)"),
                {"i": str(cve)},
            )
        async with session_scope() as s:
            urls = await indexnow.changed_urls(s, since_minutes=70)

        async def _fails(*_):
            raise RuntimeError("the story count timed out")

        monkeypatch.setattr(indexnow, "_stories_to_announce", _fails)
        async with session_scope() as s:
            without_stories = await indexnow.changed_urls(s, since_minutes=70)
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"), {"ids": [str(fresh), str(stale), str(cve)]})
    assert f"https://www.readprism.news/story/{fresh}" in without_stories, "a failing story count never costs the records"
    assert f"https://www.readprism.news/story/{fresh}" in urls
    assert f"https://www.readprism.news/story/{stale}" not in urls
    assert f"https://www.readprism.news/story/{cve}" not in urls
    assert "https://www.readprism.news/feed" in urls and "https://www.readprism.news/trending" in urls


async def test_changed_urls_announce_a_story_exactly_when_its_page_asks_to_be_indexed(monkeypatch):
    # The story page's rule (common/stories.story_indexable): judge-built, two
    # developments, two outlets — counted as the page counts them, mastheads first.
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no local database")
    from common import outlets

    monkeypatch.setattr(get_settings(), "prism_web_url", "https://www.readprism.news")
    tag = uuid.uuid4().hex[:6]
    src = {p: (str(uuid.uuid4()), f"zz_{tag}_{p}") for p in ("x", "y")}
    # story → (judge-built, the outlet of each of its two records, stored source_count, minutes ago)
    plan = {"a": (True, "xy", 2, 0), "b": (False, "xy", 2, 0), "c": (True, "xx", 1, 0), "d": (True, "xy", 2, 180)}
    events = {k: [str(uuid.uuid4()), str(uuid.uuid4())] for k in plan}
    raws = {e: str(uuid.uuid4()) for ids in events.values() for e in ids}
    slugs = {k: f"zz-{tag}-{k}" for k in plan}
    all_events = list(raws)
    try:
        async with session_scope() as s:
            for p, (sid, slug) in src.items():
                await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher) VALUES (:i, :s, :s, 'rss', :p)"),
                                {"i": sid, "s": slug, "p": f"zz_{tag}_house_{p}"})
            for k, (judged, feeds, stored, ago) in plan.items():
                for e, p in zip(events[k], feeds, strict=True):
                    await s.execute(text("INSERT INTO events (id,title,summary) VALUES (:i,'r','s')"), {"i": e})
                    await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance) VALUES (:r, :s, :x, 't', '{}'::jsonb, 'relevant')"),
                                    {"r": raws[e], "s": src[p][0], "x": raws[e]})
                    await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) VALUES (:r, :r, 'x', 'full', 1)"), {"r": raws[e]})  # article id = raw id
                    await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) VALUES (:m, :e, :r, 'new', true)"),
                                    {"m": str(uuid.uuid4()), "e": e, "r": raws[e]})
                await s.execute(
                    text("INSERT INTO stories (id, slug, label, \"cast\", member_event_ids, source_count, anchor_event_id, last_updated_at) "
                         "VALUES (:i, :s, 'l', '[]'::jsonb, CAST(:m AS jsonb), :n, :a, now() - make_interval(mins => :ago))"),
                    {"i": str(uuid.uuid4()), "s": slugs[k], "m": f'["{events[k][0]}", "{events[k][1]}"]', "n": stored,
                     "a": events[k][0] if judged else None, "ago": ago},
                )
        outlets.reset_cache()
        async with session_scope() as s:
            urls = await indexnow.changed_urls(s, since_minutes=70)
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE slug = ANY(:s)"), {"s": list(slugs.values())})
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": all_events})
            await s.execute(text("DELETE FROM articles WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": list(raws.values())})
            await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": list(raws.values())})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": all_events})
            await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [slug for _, slug in src.values()]})
        outlets.reset_cache()
    story = {k: f"https://www.readprism.news/trending/{slug}" for k, slug in slugs.items()}
    assert story["a"] in urls, "a judge-built story with two developments from two outlets is announced"
    assert story["b"] not in urls, "a Leiden-era story is provisional and asks not to be indexed"
    assert story["c"] not in urls, "one masthead is one outlet, whatever the feed count"
    assert story["d"] not in urls, "a story that did not move in the window is not announced"
