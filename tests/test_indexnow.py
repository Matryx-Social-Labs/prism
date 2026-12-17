"""IndexNow: the records that moved go to the index at once; CVE-only records,
which the feed never serves, are never pinged; a dev host never pings; a
refusal is a zero, not an exception into the worker."""

import json
import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from sqlalchemy import text

from common import indexnow, outlets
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
            urls = await indexnow.changed_urls(s, _seventy_minutes_ago())
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"), {"ids": [str(fresh), str(stale), str(cve)]})
    assert f"https://www.readprism.news/story/{fresh}" in urls
    assert f"https://www.readprism.news/story/{stale}" not in urls
    assert f"https://www.readprism.news/story/{cve}" not in urls
    assert "https://www.readprism.news/feed" in urls and "https://www.readprism.news/trending" in urls


def _seventy_minutes_ago() -> datetime:
    return datetime.now(UTC) - timedelta(minutes=70)


async def _skip_without_db() -> None:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no local database")


@asynccontextmanager
async def seeded_stories(plan: dict[str, dict]):
    """Stories over real reports, removed afterwards; yields {key: slug}. Per story:
    `records`, one string per record with a character per outlet reporting it (x and y
    are two publishers; "xx" is one masthead twice); `judged` (an anchor, default
    True), `ago` (minutes since it moved, default 0), `status` (default active),
    `pinned`, `merged` (absorbed: its rows moved to the winner, so it holds none), `hero_apart`
    (the story holds the first record only, the second is the hero: story_members adds it back),
    `json_only` (the old member_event_ids list holds the records, story_events one of them:
    serving must not count the list). Every story stores source_count 2, so only the page's own count
    of mastheads can keep a one-masthead story out; velocity 1000 leads the list.
    event_memberships is UNIQUE(article_id): one report per membership."""
    tag = uuid.uuid4().hex[:6]
    src = {p: (str(uuid.uuid4()), f"zz_{tag}_{p}") for p in ("x", "y")}
    events = {k: [str(uuid.uuid4()) for _ in spec["records"]] for k, spec in plan.items()}
    reports = [(e, p, str(uuid.uuid4())) for k, spec in plan.items()
               for e, feeds in zip(events[k], spec["records"], strict=True) for p in feeds]
    slugs = {k: f"zz-{tag}-{k}" for k in plan}
    all_events = [e for ids in events.values() for e in ids]
    raws = [r for _, _, r in reports]
    try:
        async with session_scope() as s:
            for p, (sid, slug) in src.items():
                await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher) VALUES (:i, :s, :s, 'rss', :p)"),
                                {"i": sid, "s": slug, "p": f"zz_{tag}_house_{p}"})
            for e in all_events:
                await s.execute(text("INSERT INTO events (id,title,summary) VALUES (:i,'r','s')"), {"i": e})
            for e, p, raw in reports:  # one report: a raw item, its article (same id), its membership
                await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance) VALUES (:r, :s, :x, 't', '{}'::jsonb, 'relevant')"),
                                {"r": raw, "s": src[p][0], "x": raw})
                await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) VALUES (:r, :r, 'x', 'full', 1)"), {"r": raw})
                await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) VALUES (:m, :e, :r, 'new', true)"),
                                {"m": str(uuid.uuid4()), "e": e, "r": raw})
            for k, spec in plan.items():
                story_id, members = str(uuid.uuid4()), events[k][:1] if spec.get("hero_apart") else events[k]
                await s.execute(
                    text("INSERT INTO stories (id, slug, label, \"cast\", member_event_ids, hero_event_id, source_count, velocity, "
                         "anchor_event_id, status, pinned_until, merged_into, last_updated_at) "
                         "VALUES (:i, :s, 'l', '[]'::jsonb, CAST(:m AS jsonb), :h, 2, 1000, :a, :st, "
                         "CASE WHEN CAST(:pin AS boolean) THEN now() + interval '1 day' END, :into, now() - make_interval(mins => :ago))"),
                    {"i": story_id, "s": slugs[k], "m": json.dumps(members),
                     "h": events[k][1] if spec.get("hero_apart") else None,
                     "a": events[k][0] if spec.get("judged", True) else None, "st": spec.get("status", "active"),
                     "pin": spec.get("pinned", False), "into": str(uuid.uuid4()) if spec.get("merged") else None,
                     "ago": spec.get("ago", 0)},
                )
                # a judge-built story's members are its story_events rows; a merged one holds none
                if spec.get("judged", True) and not spec.get("merged"):
                    for e in members[:1] if spec.get("json_only") else members:
                        await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"),
                                        {"e": e, "s": story_id})
        outlets.reset_cache()
        yield slugs
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE slug = ANY(:s)"), {"s": list(slugs.values())})
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": all_events})
            await s.execute(text("DELETE FROM articles WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": raws})
            await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": raws})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": all_events})
            await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [slug for _, slug in src.values()]})
        outlets.reset_cache()


async def _announced(plan: dict[str, dict], monkeypatch) -> tuple[dict[str, str], list[str]]:
    """Seed the plan, run changed_urls over the last 70 minutes; ({key: story url}, urls)."""
    await _skip_without_db()
    monkeypatch.setattr(get_settings(), "prism_web_url", "https://www.readprism.news")
    async with seeded_stories(plan) as slugs:
        async with session_scope() as s:
            urls = await indexnow.changed_urls(s, _seventy_minutes_ago())
    return {k: f"https://www.readprism.news/trending/{slug}" for k, slug in slugs.items()}, urls


async def test_changed_urls_announce_a_story_exactly_when_its_page_asks_to_be_indexed(monkeypatch):
    # The story page's rule (common/stories.story_indexable): judge-built, two
    # developments, two outlets — counted as the page counts them, mastheads first.
    story, urls = await _announced(
        {"a": {"records": ("x", "y")}, "b": {"records": ("x", "y"), "judged": False}, "c": {"records": ("x", "x")},
         "d": {"records": ("x", "y"), "ago": 180}, "e": {"records": ("xy",)}},
        monkeypatch,
    )
    assert story["a"] in urls, "a judge-built story with two developments from two outlets is announced"
    assert story["b"] not in urls, "an anchorless story is provisional and asks not to be indexed"
    assert story["c"] not in urls, "one masthead is one outlet, whatever the feed count"
    assert story["d"] not in urls, "a story that did not move in the window is not announced"
    assert story["e"] not in urls, "one development is a record, not a story, however many outlets report it"


async def test_changed_urls_announce_a_pinned_story_the_list_shows_and_never_a_shadow_one(monkeypatch):
    # A pinned dormant story is announced like any judge-built one; a shadow story is
    # never served, pinned or not (common/stories.INDEX_CANDIDATE_SQL).
    story, urls = await _announced(
        {"pinned": {"records": ("x", "y"), "status": "dormant", "pinned": True},
         "shadow": {"records": ("x", "y"), "status": "shadow", "pinned": True}},
        monkeypatch,
    )
    assert story["pinned"] in urls
    assert story["shadow"] not in urls


async def test_changed_urls_announce_a_dormant_story_that_moved(monkeypatch):
    # A story is founded dormant and listed up to ten minutes later (refresh_stories);
    # a run in that gap advances the window, so a listed-only rule would lose it.
    story, urls = await _announced({"dormant": {"records": ("x", "y"), "status": "dormant"}}, monkeypatch)
    assert story["dormant"] in urls


async def test_changed_urls_announce_an_absorbed_story_whatever_it_held(monkeypatch):
    # Its page answers a permanent redirect to the story that absorbed it, so the
    # index moves the URL over. Absorb moves its story_events rows to the winner, so
    # what it held is no longer counted: every judge-built one goes out (T-028 phase 3).
    story, urls = await _announced(
        {"two": {"records": ("x", "y"), "status": "dormant", "merged": True},
         "one": {"records": ("xy",), "status": "dormant", "merged": True},
         "unjudged": {"records": ("x", "y"), "status": "dormant", "merged": True, "judged": False},
         "shadow": {"records": ("x", "y"), "status": "shadow", "merged": True}},
        monkeypatch,
    )
    assert story["two"] in urls
    assert story["one"] in urls
    assert story["unjudged"] not in urls, "an anchorless story never asked to be indexed"
    assert story["shadow"] not in urls, "a shadow story was never served"


async def test_changed_urls_count_a_story_on_story_events_never_the_old_list(monkeypatch):
    # The old member_event_ids list is retired (T-028): a story whose list says two
    # records but whose story_events hold one is one record, and is not announced.
    story, urls = await _announced({"json": {"records": ("x", "y"), "json_only": True}}, monkeypatch)
    assert story["json"] not in urls


class FakeRedis:
    """The two calls ping_changed makes; `broken` raises on both, as a down Redis does."""

    def __init__(self, stored: str | None = None, broken: bool = False):
        self.store = {} if stored is None else {indexnow.SINCE_KEY: stored}
        self.broken = broken

    async def get(self, key: str) -> str | None:
        if self.broken:
            raise ConnectionError("redis down")
        return self.store.get(key)

    async def set(self, key: str, value: str) -> None:
        if self.broken:
            raise ConnectionError("redis down")
        self.store[key] = value


def _answer(monkeypatch, status: int) -> list[list[str]]:
    """Every POST submit makes is answered `status`; returns the url lists sent."""
    monkeypatch.setattr(get_settings(), "prism_web_url", "https://www.readprism.news")
    sent: list[list[str]] = []
    real = httpx.AsyncClient

    def handler(req: httpx.Request) -> httpx.Response:
        sent.append(json.loads(req.content)["urlList"])
        return httpx.Response(status)

    monkeypatch.setattr(httpx, "AsyncClient", lambda **_: real(transport=httpx.MockTransport(handler)))
    return sent


async def _db_now() -> datetime:
    async with session_scope() as s:
        return (await s.execute(text("SELECT now()"))).scalar_one()


async def _ping_over_records(monkeypatch, stored: datetime, minutes_ago: list[int]) -> tuple[list[str], FakeRedis]:
    """Records of two outlets that moved `minutes_ago`, one ping_changed answered 200 with
    `stored` as the last accepted run; (the record URLs sent, in seed order, else None; the Redis)."""
    redis = FakeRedis(stored.isoformat())
    monkeypatch.setattr(indexnow, "get_redis", lambda: redis)
    sent = _answer(monkeypatch, 200)
    ids = [uuid.uuid4() for _ in minutes_ago]
    try:
        async with session_scope() as s:
            for i, ago in zip(ids, minutes_ago, strict=True):
                await s.execute(text("INSERT INTO events (id,title,summary,last_updated_at,projection) "
                                     "VALUES (:i,'r','s',now() - make_interval(mins => :ago), CAST(:p AS jsonb))"),
                                {"i": str(i), "ago": ago, "p": '{"source_slugs": ["zz_a", "zz_b"]}'})
        async with session_scope() as s:
            await indexnow.ping_changed(s)
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"), {"ids": [str(i) for i in ids]})
    urls = [f"https://www.readprism.news/story/{i}" for i in ids]
    return [u if sent and u in sent[0] else None for u in urls], redis


async def test_ping_changed_sends_what_moved_since_the_last_accepted_run_less_the_overlap(monkeypatch):
    await _skip_without_db()
    stored = await _db_now() - timedelta(minutes=30)
    # Before the stored run less the ten-minute overlap, and inside the overlap.
    older, newer = (await _ping_over_records(monkeypatch, stored, [45, 35]))[0]
    assert newer is not None, "a row stamped inside the overlap is sent"
    assert older is None, "a row before the overlap was sent by an earlier run"


async def test_an_accepted_post_advances_the_key(monkeypatch):
    await _skip_without_db()
    stored = await _db_now() - timedelta(minutes=30)
    _, redis = await _ping_over_records(monkeypatch, stored, [5])
    assert datetime.fromisoformat(redis.store[indexnow.SINCE_KEY]) > stored


async def test_a_key_days_old_reaches_back_one_day_at_most(monkeypatch):
    await _skip_without_db()
    stored = await _db_now() - timedelta(days=3)
    thirty_hours, twenty_hours = (await _ping_over_records(monkeypatch, stored, [30 * 60, 20 * 60]))[0]
    assert twenty_hours is not None
    assert thirty_hours is None, "the window opens 24 hours back, not at a stale key"


async def test_a_refused_post_leaves_the_key_so_the_next_run_covers_it(monkeypatch):
    await _skip_without_db()
    stored = (await _db_now() - timedelta(minutes=30)).isoformat()
    redis = FakeRedis(stored)
    monkeypatch.setattr(indexnow, "get_redis", lambda: redis)
    sent = _answer(monkeypatch, 403)
    monkeypatch.setattr(indexnow, "changed_urls", _returning(["https://www.readprism.news/story/1"]))
    async with session_scope() as s:
        assert await indexnow.ping_changed(s) == 0
    assert sent, "the POST was made"
    assert redis.store[indexnow.SINCE_KEY] == stored


async def test_nothing_to_send_advances_the_key(monkeypatch):
    await _skip_without_db()
    stored = await _db_now() - timedelta(minutes=30)
    redis = FakeRedis(stored.isoformat())
    monkeypatch.setattr(indexnow, "get_redis", lambda: redis)
    monkeypatch.setattr(indexnow, "changed_urls", _returning([]))
    async with session_scope() as s:
        await indexnow.ping_changed(s)
    assert datetime.fromisoformat(redis.store[indexnow.SINCE_KEY]) > stored


def _returning(urls: list[str], seen: list | None = None):
    async def changed_urls(_db, since: datetime) -> list[str]:
        if seen is not None:
            seen.append(since)
        return urls

    return changed_urls


class _Warnings:
    def __init__(self):
        self.seen: list[str] = []

    def warning(self, name: str, **_) -> None:
        self.seen.append(name)

    def info(self, *_, **__) -> None:
        pass


@pytest.mark.parametrize(("redis", "warns"), [(FakeRedis(broken=True), True), (FakeRedis(), False),
                                               (FakeRedis("not a time"), True)],
                         ids=["redis down", "no key", "unreadable"])
async def test_ping_changed_falls_back_to_seventy_minutes_without_raising(monkeypatch, redis, warns):
    # No key is the first run in production and every run on a dev host (submit never
    # sends there, so the key is never written): quiet. A broken or unreadable one warns.
    await _skip_without_db()
    monkeypatch.setattr(indexnow, "get_redis", lambda: redis)
    log = _Warnings()
    monkeypatch.setattr(indexnow, "logger", log)
    seen: list[datetime] = []
    monkeypatch.setattr(indexnow, "changed_urls", _returning([], seen))
    async with session_scope() as s:
        await indexnow.ping_changed(s)
    behind = await _db_now() - seen[0]
    assert timedelta(minutes=70) <= behind < timedelta(minutes=71)
    assert ("indexnow_since_unread" in log.seen) is warns


async def test_a_query_that_returns_its_limit_warns_that_the_oldest_were_cut(monkeypatch):
    await _skip_without_db()
    log = _Warnings()
    monkeypatch.setattr(indexnow, "logger", log)
    monkeypatch.setattr(indexnow, "RECORDS_LIMIT", 1)
    await _ping_over_records(monkeypatch, await _db_now() - timedelta(minutes=30), [5, 6])
    assert "indexnow_truncated" in log.seen
