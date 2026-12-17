"""A story page is paged, newest first, and its header counts come from the one
function the list uses too (api/queries/stories.story_counts).

One production story had 5,690 developments and served all of them, oldest
first, in a 7.5 MB page. And the list and the page disagreed: the list printed
the stored source_count and the pipeline's day span while the page counted
mastheads in its header and feeds under "Who reported it" (31 against 47).
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from api.main import app
from common import outlets
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")

T0 = datetime(2019, 3, 1, 6, 0, tzinfo=UTC)


class World:
    """Rows for one test, deleted afterwards."""

    def __init__(self) -> None:
        self.tag = uuid.uuid4().hex[:8]
        self.events: list[uuid.UUID] = []
        self.stories: list[uuid.UUID] = []
        self.sources: list[uuid.UUID] = []
        self.raws: list[uuid.UUID] = []

    async def record(self, s, published: datetime, *, facet: str | None = None, story=None,
                     headline_by: str | None = None) -> uuid.UUID:
        eid = uuid.uuid4()
        self.events.append(eid)
        await s.execute(
            text("INSERT INTO events (id, title, sector, headline_by, first_seen_at, first_published_at, last_updated_at) "
                 "VALUES (:i, :t, 'politics', :hb, :p, :p, :p)"),
            {"i": str(eid), "t": f"dev {self.tag} {len(self.events)}", "hb": headline_by, "p": published},
        )
        if story is not None:
            await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, :f)"),
                            {"e": str(eid), "s": str(story), "f": facet})
        return eid

    async def source(self, s, publisher: str, language: str | None) -> str:
        sid = uuid.uuid4()
        self.sources.append(sid)
        slug = f"pg-{self.tag}-{len(self.sources)}"
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                 "VALUES (:i, :s, :n, 'rss', :p, 'IN', :l)"),
            {"i": str(sid), "s": slug, "n": f"Feed {slug}", "p": f"{publisher}-{self.tag}", "l": language},
        )
        outlets.reset_cache()
        return slug

    async def report(self, s, event: uuid.UUID, slug: str, published: datetime, *, own_headline: bool = False) -> None:
        """A report on the record; `own_headline` files it under the record's own title."""
        raw, art = uuid.uuid4(), uuid.uuid4()
        self.raws.append(raw)
        await s.execute(
            text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance) "
                 "SELECT :r, id, :x, :u, CASE WHEN :h THEN (SELECT title FROM events WHERE id = CAST(:e AS uuid)) ELSE 't' END, "
                 ":p, language, '{}', 'relevant' FROM sources WHERE slug = :s"),
            {"r": str(raw), "x": f"pg-{raw}", "u": f"https://example.org/pg/{raw}", "p": published, "s": slug,
             "h": own_headline, "e": str(event)},
        )
        await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                             "VALUES (:a, :r, 'x', 'feed', 1)"), {"a": str(art), "r": str(raw)})
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                             "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": str(event), "a": str(art)})

    async def story_row(self, s) -> uuid.UUID:
        """The stories row must exist before story_events points at it."""
        sid = uuid.uuid4()
        await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, source_count, velocity, '
                             "status) VALUES (:i, :s, 'x', '[]'::jsonb, '[]'::jsonb, 0, 0, 'shadow')"),
                        {"i": str(sid), "s": f"tmp-{sid.hex}"})
        self.stories.append(sid)
        return sid

    async def attach(self, s, sid: uuid.UUID, members: list[uuid.UUID], source_count: int = 47,
                     hero: uuid.UUID | None = None) -> str:
        """Fill the story row in: listed, pinned so it leads the list, anchored on the first member (its
        story_events rows are written by `record`), the last member its hero."""
        ids = "[" + ",".join(f'"{m}"' for m in members) + "]"
        slug = f"paging-{self.tag}-{len(self.stories)}"
        await s.execute(
            text("UPDATE stories SET slug = :s, label = 'Paging story', member_event_ids = CAST(:m AS jsonb), "
                 "anchor_event_id = :a, hero_event_id = :h, sector = 'politics', regions = '{}', source_count = :sc, velocity = 1, "
                 "status = 'active', pinned_until = now() + interval '1 hour', "
                 "first_seen_at = '2019-01-01', last_updated_at = '2019-01-01' WHERE id = :i"),
            {"i": str(sid), "s": slug, "m": ids, "a": str(members[0]), "h": str(hero or members[-1]), "sc": source_count},
        )
        return slug

    async def cleanup(self) -> None:
        async with session_scope() as s:
            ev = [str(e) for e in self.events]
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": ev})
            await s.execute(text("DELETE FROM articles WHERE raw_item_id = ANY(CAST(:r AS uuid[]))"),
                            {"r": [str(r) for r in self.raws]})
            await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:r AS uuid[]))"),
                            {"r": [str(r) for r in self.raws]})
            await s.execute(text("DELETE FROM sources WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(x) for x in self.sources]})
            await s.execute(text("DELETE FROM stories WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(x) for x in self.stories]})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": ev})
        outlets.reset_cache()


@pytest_asyncio.fixture(loop_scope="session")
async def world():
    w = World()
    yield w
    await w.cleanup()


async def _get(path: str, **params):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        return await c.get(path, params=params)


async def _paging_story(world: World) -> tuple[str, list[uuid.UUID]]:
    """35 developments, two at each hour (ties broken by id), every third a reaction."""
    async with session_scope() as s:
        sid = await world.story_row(s)
        members = [
            await world.record(s, T0 + timedelta(hours=i // 2), story=sid, facet="reactions" if i % 3 == 0 else "event")
            for i in range(35)
        ]
        slug = await world.attach(s, sid, members)
    return slug, members


async def _walk(slug: str, limit: int | None = None, **params) -> list[str]:
    """Every row a reader can reach: the story's first page, then the lean route's."""
    page = (await _get(f"/api/v1/trending/{slug}", **({"limit": limit} if limit else {}))).json()
    seen = [d["id"] for d in page["developments"]]
    for _ in range(100):
        if page["next_before"] is None:
            return seen
        page = (await _get(f"/api/v1/trending/{slug}/developments", before=page["next_before"],
                           **({"limit": limit} if limit else {}), **params)).json()
        assert set(page) == {"developments", "next_before"}, "the lean route carries rows and a cursor, nothing else"
        if limit:
            assert len(page["developments"]) <= limit
        seen += [d["id"] for d in page["developments"]]
    raise AssertionError("the cursor never ended")


def _newest_first(world: World, members: list[uuid.UUID]) -> list[str]:
    order = sorted(((i // 2, str(m)) for i, m in enumerate(members)), reverse=True)
    return [m for _, m in order]


async def test_a_story_pages_newest_first_and_the_cursor_walks_every_row_once(world):
    slug, members = await _paging_story(world)
    first = (await _get(f"/api/v1/trending/{slug}")).json()
    assert len(first["developments"]) == 30 and first["next_before"]
    lean = (await _get(f"/api/v1/trending/{slug}/developments")).json()
    assert lean == {"developments": first["developments"], "next_before": first["next_before"]}
    assert await _walk(slug) == _newest_first(world, members), "newest first, ties by id, nothing repeated or skipped"


async def test_a_small_limit_walks_ties_without_repeating_or_skipping(world):
    slug, members = await _paging_story(world)
    assert await _walk(slug, limit=3) == _newest_first(world, members)


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"before": "yesterday"},
                                    {"before": "2019-03-01T06:00:00+00:00~not-a-uuid"},
                                    {"before": "2019-03-01T06:00:00~" + str(uuid.uuid4())},
                                    {"before": "0001-01-01T00:00:00+05:00~" + str(uuid.uuid4())},
                                    {"before": f"{uuid.uuid4()}"}, {"facet": "gossip"}])
async def test_a_bad_parameter_is_a_422(world, params):
    slug, _ = await _paging_story(world)
    assert (await _get(f"/api/v1/trending/{slug}/developments", **params)).status_code == 422
    if "limit" in params:
        assert (await _get(f"/api/v1/trending/{slug}", **params)).status_code == 422


async def test_the_lean_route_404s_an_unknown_story_and_follows_a_merge(world):
    slug, members = await _paging_story(world)
    assert (await _get(f"/api/v1/trending/no-such-{world.tag}/developments")).status_code == 404
    async with session_scope() as s:
        old = uuid.uuid4()
        world.stories.append(old)
        await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, source_count, velocity, '
                             "status, merged_into) VALUES (:i, :s, 'Old', '[]'::jsonb, '[]'::jsonb, 0, 0, 'dormant', "
                             "(SELECT id FROM stories WHERE slug = :to))"),
                        {"i": str(old), "s": f"old-{world.tag}", "to": slug})
    merged = (await _get(f"/api/v1/trending/old-{world.tag}/developments", limit=5)).json()
    assert [d["id"] for d in merged["developments"]] == _newest_first(world, members)[:5]


async def test_limit_is_honoured(world):
    slug, _ = await _paging_story(world)
    assert len((await _get(f"/api/v1/trending/{slug}", limit=7)).json()["developments"]) == 7
    assert len((await _get(f"/api/v1/trending/{slug}", limit=100)).json()["developments"]) == 35


async def test_facet_filters_the_rows_but_not_the_counts(world):
    slug, members = await _paging_story(world)
    whole = (await _get(f"/api/v1/trending/{slug}")).json()
    reactions = (await _get(f"/api/v1/trending/{slug}/developments", facet="reactions", limit=5)).json()
    assert {d["facet"] for d in reactions["developments"]} == {"reactions"}
    assert len(reactions["developments"]) == 5 and reactions["next_before"]
    tail = (await _get(f"/api/v1/trending/{slug}/developments", facet="reactions", limit=50,
                       before=reactions["next_before"])).json()
    assert {d["facet"] for d in tail["developments"]} == {"reactions"} and tail["next_before"] is None
    assert len(reactions["developments"]) + len(tail["developments"]) == 12  # i % 3 == 0 for i < 35
    assert {f["facet"]: f["n"] for f in whole["facets"]} == {"reactions": 12, "event": 23}
    small = (await _get(f"/api/v1/trending/{slug}", limit=2)).json()
    assert small["facets"] == whole["facets"] and small["counts"] == whole["counts"]
    assert small["latest"] == whole["latest"] and small["first"] == whole["first"]
    assert whole["counts"]["developments"] == 35


async def _counted_story(world: World) -> tuple[str, dict]:
    """Three developments over two and a half days; publisher P files on two feeds
    (en and hi), Q on one with no language set."""
    async with session_scope() as s:
        p_en = await world.source(s, "p", "en")
        p_hi = await world.source(s, "p", "hi")
        q = await world.source(s, "q", None)
        sid = await world.story_row(s)
        first = await world.record(s, T0, story=sid, facet="event")
        mid = await world.record(s, T0 + timedelta(days=1), story=sid, facet="response")
        latest = await world.record(s, T0 + timedelta(days=2, hours=12), story=sid, facet="event", headline_by="prism")
        await world.report(s, first, p_en, T0 + timedelta(hours=1))
        # Two reports carry the record's own headline: the earlier one is whose headline it is.
        await world.report(s, first, p_hi, T0 + timedelta(hours=2), own_headline=True)
        await world.report(s, first, p_en, T0 + timedelta(hours=3), own_headline=True)
        await world.report(s, mid, q, T0 + timedelta(days=1))
        await world.report(s, latest, p_hi, T0 + timedelta(days=2, hours=13))
        await world.report(s, latest, p_hi, T0 + timedelta(days=2, hours=14))
        slug = await world.attach(s, sid, [first, mid, latest])
    return slug, {"first": first, "mid": mid, "latest": latest, "p_en": p_en, "p_hi": p_hi, "q": q}


async def test_counts_are_inclusive_days_and_outlets_by_masthead(world):
    slug, w = await _counted_story(world)
    d = (await _get(f"/api/v1/trending/{slug}")).json()
    assert d["counts"] == {"days": 3, "developments": 3, "outlets": 2, "languages": 2}
    # One entry per masthead and language: P's English and Hindi feeds are two entries
    # of one masthead; Q's unset language reads as English.
    assert [(o["outlet"]["slug"], o["reports"]) for o in d["outlets"]] == [(w["p_hi"], 3), (w["p_en"], 2), (w["q"], 1)]
    assert d["source_count"] == 2, "the served count is the mastheads, not the stored 47"


async def test_one_development_is_one_day(world):
    async with session_scope() as s:
        sid = await world.story_row(s)
        only = await world.record(s, T0, story=sid, facet="event")
        slug = await world.attach(s, sid, [only])
    d = (await _get(f"/api/v1/trending/{slug}")).json()
    assert d["counts"] == {"days": 1, "developments": 1, "outlets": 0, "languages": 0}
    assert d["source_count"] == 47, "no reports counted: the stored count stands"
    assert d["latest"]["id"] == d["first"]["id"] == str(only)


async def test_the_list_and_the_page_print_the_same_counts(world):
    slug, _ = await _counted_story(world)
    detail = (await _get(f"/api/v1/trending/{slug}")).json()
    listed = {x["slug"]: x for x in (await _get("/api/v1/trending", limit=50)).json()["stories"]}
    assert slug in listed, "pinned, so it leads the list"
    assert listed[slug]["days"] == detail["counts"]["days"] == 3
    assert listed[slug]["source_count"] == detail["counts"]["outlets"] == detail["source_count"] == 2
    assert len({o["outlet"]["publisher"] for o in detail["outlets"]}) == detail["counts"]["outlets"]
    assert len({o["outlet"]["language"] or "en" for o in detail["outlets"]}) == detail["counts"]["languages"]


async def test_a_masthead_is_one_entry_per_language_its_feeds_summed(world):
    """Two English feeds of one publisher are one entry (reports summed, named by the
    busier); its Hindi feed is a second entry of the same masthead."""
    async with session_scope() as s:
        en_a = await world.source(s, "p", "en")
        en_b = await world.source(s, "p", "en")
        hi = await world.source(s, "p", "hi")
        sid = await world.story_row(s)
        ev = await world.record(s, T0, story=sid, facet="event")
        for slug, n in ((en_a, 1), (en_b, 2), (hi, 1)):
            for k in range(n):
                await world.report(s, ev, slug, T0 + timedelta(minutes=k))
        slug = await world.attach(s, sid, [ev])
    d = (await _get(f"/api/v1/trending/{slug}")).json()
    assert [(o["outlet"]["slug"], o["reports"]) for o in d["outlets"]] == [(en_b, 3), (hi, 1)]
    assert (d["counts"]["outlets"], d["counts"]["languages"], d["source_count"]) == (1, 2, 1)
    assert (d["latest"]["outlets"], d["latest"]["languages"], d["latest"]["reports"]) == (1, 2, 4)


async def test_latest_and_first_carry_their_own_record_and_counts(world):
    slug, w = await _counted_story(world)
    d = (await _get(f"/api/v1/trending/{slug}", limit=1)).json()
    latest, first = d["latest"], d["first"]
    assert latest["id"] == str(w["latest"]) and first["id"] == str(w["first"])
    assert latest["headline_by"] == "prism" and first["headline_by"] is None
    assert first["lead_outlet"] == f"Feed {w['p_hi']}", "the earliest report carrying the record's own title"
    assert latest["lead_outlet"] is None, "no report carries Prism's headline, so no outlet is credited"
    assert (first["headline_lang"], latest["headline_lang"]) == ("hi", "en"), "the report's language; Prism writes in English"
    assert (first["reports"], first["outlets"], first["languages"]) == (3, 1, 2)
    assert (latest["reports"], latest["outlets"], latest["languages"]) == (2, 1, 1)
    assert latest["facet"] == "event" and latest["first_published_at"].startswith("2019-03-03T18:00")


async def test_one_member_set_for_the_list_the_counts_and_the_pages(world):
    """The story's members are its story_events rows (the hero's included); the JSON
    member_event_ids (`kept` and a real record outside the story) is never read: the list, the header and
    the pages all agree."""
    async with session_scope() as s:
        sid = await world.story_row(s)
        kept = await world.record(s, T0, story=sid, facet="event")
        hero = await world.record(s, T0 + timedelta(hours=5), story=sid, facet="reactions")
        stray = await world.record(s, T0 + timedelta(hours=1))  # a real event: counts skip ids that don't exist
        slug = await world.attach(s, sid, [kept, stray], hero=hero)
    detail = (await _get(f"/api/v1/trending/{slug}", limit=1)).json()
    listed = {x["slug"]: x for x in (await _get("/api/v1/trending", limit=50)).json()["stories"]}
    walked = await _walk(slug, limit=1)
    assert walked == [str(hero), str(kept)]
    assert listed[slug]["developments"] == detail["counts"]["developments"] == len(walked) == 2
    assert {f["facet"]: f["n"] for f in detail["facets"]} == {"event": 1, "reactions": 1}
    assert detail["latest"]["id"] == str(hero)


async def test_raw_record_feeds_are_not_outlets(world):
    """NVD and CISA KEV carry records, not reporting (common/outlets.RAW_RECORD_FEEDS):
    one newsroom plus NVD is one outlet, as record_indexable counts it."""
    async with session_scope() as s:
        if not (await s.execute(text("SELECT 1 FROM sources WHERE slug = 'nvd'"))).first():
            nvd = uuid.uuid4()
            world.sources.append(nvd)  # ours to delete; a pre-existing row is left alone
            await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                                 "VALUES (:i, 'nvd', 'NVD', 'api', 'nvd', 'US', 'en')"), {"i": str(nvd)})
            outlets.reset_cache()
        paper = await world.source(s, "paper", "hi")
        sid = await world.story_row(s)
        ev = await world.record(s, T0, story=sid, facet="event")
        await world.report(s, ev, paper, T0)
        await world.report(s, ev, "nvd", T0)
        slug = await world.attach(s, sid, [ev])
    d = (await _get(f"/api/v1/trending/{slug}")).json()
    assert [o["outlet"]["slug"] for o in d["outlets"]] == [paper]
    assert (d["counts"]["outlets"], d["counts"]["languages"], d["source_count"]) == (1, 1, 1)
    assert (d["latest"]["outlets"], d["latest"]["languages"]) == (1, 1)


async def test_the_routes_read_on_the_requests_own_session(world, monkeypatch):
    """The timeline runs on the request's session (its 30 s statement timeout, one pooled
    connection), never a second one of its own."""
    import correlation.threads as threads

    slug, _ = await _paging_story(world)

    def second_session():
        raise AssertionError("the timeline opened a session of its own")

    monkeypatch.setattr(threads, "session_scope", second_session)
    first = await _get(f"/api/v1/trending/{slug}", limit=5)
    assert first.status_code == 200 and len(first.json()["developments"]) == 5
    older = await _get(f"/api/v1/trending/{slug}/developments", limit=5, before=first.json()["next_before"])
    assert older.status_code == 200 and len(older.json()["developments"]) == 5


async def test_a_placeholder_picture_is_blanked_on_the_story_and_on_its_pages(world, monkeypatch):
    """A record whose picture is an outlet's placeholder (its report's hash is a known one)
    is served without it, by both routes; a real picture stays."""
    from api.queries import stories as route

    async def known(_db):
        return frozenset({"hash-of-a-logo"})

    monkeypatch.setattr(route, "placeholders", known)
    async with session_scope() as s:
        feed = await world.source(s, "p", "en")
        sid = await world.story_row(s)
        logo = await world.record(s, T0, story=sid, facet="event")
        photo = await world.record(s, T0 + timedelta(hours=1), story=sid, facet="event")
        for ev, url, phash in ((logo, "https://example.org/logo.png", "hash-of-a-logo"),
                               (photo, "https://example.org/photo.jpg", "hash-of-a-photo")):
            await world.report(s, ev, feed, T0)
            await s.execute(text("UPDATE events SET image_url = :u WHERE id = :e"), {"u": url, "e": str(ev)})
            await s.execute(text("UPDATE raw_items SET image_url = :u, image_phash = :h WHERE id = :r"),
                            {"u": url, "h": phash, "r": str(world.raws[-1])})
        slug = await world.attach(s, sid, [logo, photo])
    expected = [("https://example.org/photo.jpg"), None]  # newest first
    story = (await _get(f"/api/v1/trending/{slug}")).json()
    page = (await _get(f"/api/v1/trending/{slug}/developments")).json()
    assert [d["image_url"] for d in story["developments"]] == expected
    assert [d["image_url"] for d in page["developments"]] == expected
    assert story["first"]["image_url"] is None and story["latest"]["image_url"] == expected[0]


async def test_the_story_cast_always_plans_for_its_own_members(world):
    """T-096-i phase 2: asyncpg prepares statements, and from a pooled connection's 6th
    run the cast's generic plan guessed 133 members of a 6,146-record story (prod: 6.98 s
    against a 326 ms custom plan). The cast runs before _timeline_page sets the mode, so
    it must set it itself, before its own statement."""
    # Arrange
    from correlation.threads import _story_cast

    _, members = await _paging_story(world)
    at_cast: list[str] = []

    # Act
    async with session_scope() as s:
        execute = s.execute

        async def spied(statement, *args, **kwargs):
            if "count(DISTINCT ee.event_id)" in str(statement):
                at_cast.append((await execute(text("SHOW plan_cache_mode"))).scalar_one())
            return await execute(statement, *args, **kwargs)

        s.execute = spied
        await _story_cast(s, [str(m) for m in members])
        mode = (await execute(text("SELECT current_setting('plan_cache_mode')"))).scalar_one()

    # Assert
    assert at_cast == ["force_custom_plan"], "the cast statement ran without a custom plan"
    assert mode == "force_custom_plan"
