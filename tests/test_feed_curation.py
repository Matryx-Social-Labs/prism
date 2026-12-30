"""Feed curation rules, exercised without a corpus.

The live-corpus tests in test_personalization.py can only assert these on a
populated database — on CI's empty Postgres they skip, so the rules that decide
what a reader actually sees ship untested. Here the route runs for real against
a stubbed session, so the sector filter and the raw-record exclusion are
covered on every run.

What this deliberately does NOT cover: the per-sector ROW_NUMBER quota in the
window, and whether the record predicate really rides the index. Both need a
real Postgres with thousands of rows — the seeded corpus test in
test_personalization.py is the right home for them.
"""

import contextlib
import datetime as dt
import json
import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app
from api.queries.records import CVE_ONLY_SOURCES
from common.db import get_db

pytestmark = pytest.mark.asyncio(loop_scope="session")

NOW = dt.datetime.now(dt.UTC)


class _Rows:
    """Stands in for a SQLAlchemy Result: .mappings().all()."""

    def __init__(self, rows: list[dict]):
        self._rows = rows

    def mappings(self):
        return self

    def scalars(self):
        return self

    def all(self):
        return self._rows


def _is_record(row: dict) -> bool:
    """Mirrors the SQL predicate: sourced WHOLLY from the raw-record feeds."""
    slugs = set((row.get("projection") or {}).get("source_slugs") or [])
    return bool(slugs) and slugs <= CVE_ONLY_SOURCES


class _FakeSession:
    """Emulates what the route's SQL does that the route can observe: the sector
    WHERE clause and the record exclusion. Everything after it is real route code.

    The exclusion lives in SQL (it has to: leaving it to Python let raw records
    fill the window and evict the news before the ranker ever saw it), so a stub
    that ignored it would let these tests pass against a route that filtered
    nothing.
    """

    def __init__(self, rows: list[dict]):
        self.rows = rows
        self.params: dict = {}
        self.queries: list[dict] = []
        self.photo_queries: list[dict] = []
        self.story_queries: list[dict] = []

    async def execute(self, _stmt, params=None):
        if "FROM sources" in str(_stmt):  # the outlet registry: no outlets in this corpus
            return _Rows([])
        if "GROUP BY image_phash" in str(_stmt):  # placeholder photographs: none in this corpus
            return _Rows([])
        if "event_memberships" in str(_stmt):  # the page's photographs: none in this corpus
            self.photo_queries.append(params)
            return _Rows([])
        if "FROM story_events" in str(_stmt):
            self.story_queries.append(params)
            return _Rows([])
        self.params = params or {}
        self.queries.append(self.params)
        wanted = self.params.get("sectors")
        rows = self.rows if wanted is None else [r for r in self.rows if r["sector"] in wanted]
        if self.params.get("cve_only") is not None:  # the news window excludes raw records
            rows = [r for r in rows if not _is_record(r)]
        # The scope predicates, as the SQL has them: bound by the route, or absent.
        state_only = self.params.get("state_only")
        if state_only:
            rows = [r for r in rows if state_only in (r.get("regions") or [])]
        if self.params.get("national"):
            rows = [r for r in rows if "IN" in (r.get("regions") or []) and not any(x.startswith("IN-") for x in r["regions"])]
        if self.params.get("world"):
            rows = [r for r in rows if not any(x == "IN" or x.startswith("IN-") for x in (r.get("regions") or []))]
        return _Rows(rows)


@contextlib.contextmanager
def _corpus(rows: list[dict]):
    fake = _FakeSession(rows)
    app.dependency_overrides[get_db] = lambda: fake
    try:
        yield fake
    finally:
        app.dependency_overrides.pop(get_db, None)


def _row(title: str, sector: str, *, record: bool = False, age_min: int = 0) -> dict:
    """A raw CVE record is an event whose only sources are the vulnerability feeds."""
    return {
        "id": uuid.uuid4(),
        "title": title,
        "summary": "s",
        "sector": sector,
        "subsector": None,
        "regions": [],
        "image_url": None,
        "projection": {"source_slugs": ["nvd"] if record else ["thehindu", "reuters"]},
        "last_updated_at": NOW - dt.timedelta(minutes=age_min),
        "occurred_at": None,
    }


async def _feed(**params) -> list[dict]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get("/api/v1/feed", params=params)
        assert r.status_code == 200, r.text
        return r.json()["items"]


async def test_a_lens_ranks_the_world_instead_of_filtering_it():
    """REGRESSION (ISSUE-003): `sectors = active_lens.sectors` made the cyber
    lens a cybersecurity-only feed — no elections, no markets, no world news."""
    rows = [_row("Election result", "politics"), _row("Breach at a bank", "cybersecurity")]
    with _corpus(rows) as db:
        items = await _feed(lens="cyber", limit=30)
    assert db.params["sectors"] is None, "the lens is being pushed into the SQL filter"
    assert {i["sector"] for i in items} == {"politics", "cybersecurity"}


async def test_an_explicit_sector_is_still_honoured():
    """Removing the lens filter must not remove the reader's own filter."""
    rows = [_row("Election result", "politics"), _row("Breach at a bank", "cybersecurity")]
    with _corpus(rows) as db:
        items = await _feed(sector="politics", limit=30)
    assert db.params["sectors"] == ["politics"]
    assert [i["sector"] for i in items] == ["politics"]


async def test_profile_interests_still_narrow_the_feed():
    rows = [_row("Election result", "politics"), _row("Breach at a bank", "cybersecurity")]
    with _corpus(rows) as db:
        items = await _feed(interests="politics", lens="cyber", limit=30)
    assert db.params["sectors"] == ["politics"]
    assert [i["title"] for i in items] == ["Election result"]


async def test_the_general_reader_never_sees_a_raw_cve_record():
    rows = [_row("CVE-2026-1", "cybersecurity", record=True), _row("Breach at a bank", "cybersecurity")]
    with _corpus(rows):
        items = await _feed(limit=30)  # no lens → the general reader
    assert [i["title"] for i in items] == ["Breach at a bank"]


async def test_no_lens_weaves_raw_records_into_the_feed():
    """Founder, 2026-09-27: no vulnerability-record feeds — cyber comes from news
    that reports a story. The cyber lens used to weave raw NVD/KEV rows in, one
    in every three; the rows that remain are never served, to any lens."""
    rows = [_row(f"CVE-2026-{i}", "cybersecurity", record=True, age_min=i) for i in range(10)]
    rows += [_row(f"Story {i}", "cybersecurity", age_min=100 + i) for i in range(3)]
    with _corpus(rows):
        for lens in ("cyber", "reader", "markets"):
            titles = [i["title"] for i in await _feed(lens=lens, limit=30)]
            assert titles == ["Story 0", "Story 1", "Story 2"], (lens, titles)


async def test_sort_top_stays_score_ordered():
    """REVIEW (api-contract): the interleave ran unconditionally, so sort=top was
    no longer score-descending. The feed's lead rail reads items[:3] straight off
    it, so slot 3 became a changelog row regardless of score."""
    rows = [_row(f"CVE-2026-{i}", "cybersecurity", record=True, age_min=i) for i in range(10)]
    rows += [_row(f"Story {i}", "cybersecurity", age_min=100 + i) for i in range(10)]
    with _corpus(rows):
        items = await _feed(lens="cyber", limit=12, sort="top")
    scores = [i["score"] for i in items]
    assert scores == sorted(scores, reverse=True), scores


async def test_a_comma_separated_sector_means_the_union():
    """The reader's six subjects are groups of the pipeline's ten. "Business &
    Markets" is business+finance, and a single-sector parameter could only ever
    show half of it."""
    rows = [_row("Rupee falls", "finance"), _row("Tata results", "business"), _row("Poll result", "politics")]
    with _corpus(rows):
        titles = {i["title"] for i in await _feed(sector="business,finance", limit=30)}
    assert titles == {"Rupee falls", "Tata results"}


async def test_an_unknown_name_in_the_list_is_dropped_not_fatal():
    rows = [_row("Tata results", "business"), _row("Poll result", "politics")]
    with _corpus(rows):
        titles = {i["title"] for i in await _feed(sector="business,nonsense", limit=30)}
    assert titles == {"Tata results"}


async def test_the_scope_is_a_server_slice_not_a_filter_over_the_state_first_page():
    """REGRESSION: the page was sorted state-first and the three pills filtered it
    in the browser. A Karnataka reader (35% of two days' events) got a page that
    was all Karnataka, so "National" was empty and "All" was "Your state" again."""
    # The India-wide and foreign rows are the NEWEST, so an unfiltered page would
    # lead with them and a state-first page would bury them: each slice differs.
    rows = [dict(_row(f"India {i}", "politics", age_min=i), regions=["IN"]) for i in range(3)]
    rows += [dict(_row("Kerala", "politics", age_min=3), regions=["IN", "IN-KL"]), dict(_row("Washington", "politics", age_min=4), regions=["US"])]
    rows += [dict(_row(f"KA {i}", "politics", age_min=10 + i), regions=["IN", "IN-KA"]) for i in range(40)]
    with _corpus(rows):
        region = await _feed(state="IN-KA", scope="region", limit=30)
        national = await _feed(state="IN-KA", scope="national", limit=30)
        everything = await _feed(state="IN-KA", scope="all", limit=30)
    assert all(t["title"].startswith("KA") for t in region) and len(region) == 30
    assert {t["title"] for t in national} == {"India 0", "India 1", "India 2"}, "national is India-wide, no state — not 'not my state'"
    # All is newest-first, not state-first: India-wide and foreign lead because they are newer.
    assert [t["title"] for t in everything][:5] == ["India 0", "India 1", "India 2", "Kerala", "Washington"] and len(everything) == 30
    with _corpus(rows):
        world = await _feed(state="IN-KA", scope="world", limit=30)
    assert [t["title"] for t in world] == ["Washington"], "world is what does not involve India"
    # Without a scope the old state-first tiering still stands for other callers.
    with _corpus(rows):
        legacy = await _feed(state="IN-KA", limit=45)
    assert all(t["title"].startswith("KA") for t in legacy[:40])


# --- the window's bounds, on a real Postgres -------------------------------------
# B7 (T-030): `SELECT DISTINCT sector` cost 112 ms of a 357 ms feed on prod, and the
# photo lateral ran once per candidate (1,200 loops) for a page of at most 100. The
# sector list is TAXONOMY now and the photo is fetched for the page alone.


async def _db_reachable() -> bool:
    from sqlalchemy import text
    from sqlalchemy.exc import SQLAlchemyError

    from common.db import session_scope

    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _seed_event(sector: str | None, region: str, age_min: int) -> uuid.UUID:
    from sqlalchemy import text

    from common.db import session_scope

    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO events (id, title, summary, sector, regions, last_updated_at, projection) "
                 "VALUES (:i, :t, 's', :sec, CAST(:r AS text[]), now() - make_interval(mins => :age), '{}'::jsonb)"),
            {"i": str(eid), "t": f"event {age_min}", "sec": sector, "r": [region], "age": age_min},
        )
    return eid


async def _seed_source(slug: str) -> str:
    from sqlalchemy import text

    from common.db import session_scope

    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, country) VALUES (:i, :s, :s, 'rss', 'IN')"),
            {"i": str(uuid.uuid4()), "s": slug},
        )
    return slug


async def _seed_report(event_id: uuid.UUID, slug: str, image_url: str | None, *, age_min: int, first: bool = False) -> None:
    """One outlet's report on the event; `first` makes its photo the event's own."""
    from sqlalchemy import text

    from common.db import session_scope

    async with session_scope() as s:
        raw_id = (await s.execute(
            text("INSERT INTO raw_items (id, source_id, external_id, url, title, body, observed_at, published_at, raw, relevance, image_url) "
                 "SELECT :i, id, :x, :u, 't', 'b', now(), now() - make_interval(mins => :age), '{}', 'relevant', :img "
                 "FROM sources WHERE slug = :slug RETURNING id"),
            {"i": str(uuid.uuid4()), "x": uuid.uuid4().hex, "u": f"https://news.example/{uuid.uuid4().hex}",
             "age": age_min, "img": image_url, "slug": slug},
        )).scalar_one()
        art_id = (await s.execute(
            text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) VALUES (:i, :r, 'x', 'direct', 1) RETURNING id"),
            {"i": str(uuid.uuid4()), "r": str(raw_id)},
        )).scalar_one()
        await s.execute(
            text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) VALUES (:i, :e, :a, 'new_event', :f)"),
            {"i": str(uuid.uuid4()), "e": str(event_id), "a": str(art_id), "f": first},
        )
        if first:
            await s.execute(text("UPDATE events SET image_url = :img WHERE id = :e"), {"img": image_url, "e": str(event_id)})


async def _drop_seeded(region: str, slugs: list[str]) -> None:
    """The seeded rows go: fresh events left behind crowd other tests' feeds."""
    from sqlalchemy import text

    from common.db import session_scope

    async with session_scope() as s:
        for stmt in (
            "DELETE FROM event_memberships m USING events e WHERE m.event_id = e.id AND :r = ANY(e.regions)",
            "DELETE FROM articles a USING raw_items ri, sources s WHERE a.raw_item_id = ri.id AND ri.source_id = s.id AND s.slug = ANY(:s)",
            "DELETE FROM raw_items ri USING sources s WHERE ri.source_id = s.id AND s.slug = ANY(:s)",
            "DELETE FROM sources WHERE slug = ANY(:s)",
            "DELETE FROM events WHERE :r = ANY(regions)",
        ):
            await s.execute(text(stmt), {"r": region, "s": slugs})


@contextlib.contextmanager
def _captured_sql():
    """Every (statement, parameters) the engine sends while the block runs."""
    from sqlalchemy import event

    from common.db import get_engine

    sent: list[tuple[str, object]] = []

    def listen(_conn, _cursor, statement, parameters, _context, _many):
        sent.append((statement, parameters))

    engine = get_engine().sync_engine
    event.listen(engine, "before_cursor_execute", listen)
    try:
        yield sent
    finally:
        event.remove(engine, "before_cursor_execute", listen)


async def test_the_photo_is_fetched_for_the_page_not_every_candidate(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    from common import images, outlets

    tag = uuid.uuid4().hex[:8]
    region = f"XT-{tag}"  # a region no other test writes: the window holds only these rows
    a, b = f"t-{tag}-a", f"t-{tag}-b"
    tag_url = f"https://media.example/{tag}"
    monkeypatch.setattr(images, "_placeholders", (0.0, frozenset()))  # cached for five minutes
    try:
        await _seed_source(a)
        await _seed_source(b)
        # newest: its own photo wins over an earlier report's from another outlet
        own = await _seed_event("sports", region, age_min=1)
        await _seed_report(own, a, f"{tag_url}/own.jpg", age_min=5, first=True)
        await _seed_report(own, b, f"{tag_url}/earlier.jpg", age_min=50)
        bare = await _seed_event("politics", region, age_min=2)  # no report carries a photo
        # the first report has no photo, so the picture and its credit are the second outlet's
        second = await _seed_event("sports", region, age_min=3)
        await _seed_report(second, a, None, age_min=10, first=True)
        await _seed_report(second, b, f"{tag_url}/second.jpg", age_min=8)
        # older candidates with photos: in the window, below the page
        for age in (4, 5, 6):
            older = await _seed_event("business", region, age_min=age)
            await _seed_report(older, a, f"{tag_url}/older-{age}.jpg", age_min=age, first=True)
        outlets.reset_cache()  # the two sources above are new
        with _captured_sql() as sent:
            items = await _feed(state=region, scope="region", limit=3)
    finally:
        await _drop_seeded(region, [a, b])
        outlets.reset_cache()  # nor do they outlive the test in the registry

    page = [str(own), str(bare), str(second)]
    assert [i["id"] for i in items] == page
    got = {i["id"]: (i["image_url"], (i["image_outlet"] or {}).get("slug")) for i in items}
    assert got == {
        str(own): (f"{tag_url}/own.jpg", a),
        str(bare): (None, None),
        str(second): (f"{tag_url}/second.jpg", b),
    }
    assert not [s for s, _ in sent if "DISTINCT sector" in s], "the sector list is read off the table again"
    photo = [p for s, p in sent if "event_memberships" in s]
    assert len(photo) == 1, "one photo query per page"
    id_lists = [sorted(map(str, x)) for x in photo[0] if isinstance(x, list | tuple) and len(x) and str(x[0]) in page]
    assert id_lists == [sorted(page)], f"the photo query must receive the page's ids alone, got {photo[0]!r}"


async def test_a_repeated_sector_is_one_window_not_two():
    """The old DISTINCT folded `politics,politics` into one window; unnest would
    walk it twice and serve every row twice."""
    with _corpus([_row("Poll result", "politics")]) as db:
        titles = [i["title"] for i in await _feed(sector="politics,politics", limit=30)]
    assert db.params["sectors"] == ["politics"]
    assert titles == ["Poll result"]


async def test_an_empty_page_asks_for_no_photographs_or_stories():
    with _corpus([]) as db:
        items = await _feed(limit=30)
    assert items == []
    assert db.photo_queries == [], "with_photos queried for a page of nothing"
    assert db.story_queries == []


@pytest.mark.parametrize("limit", [1, 100])
async def test_discovery_only_enriches_the_ranked_page(limit, monkeypatch):
    from unittest.mock import Mock

    from api.routes import feed
    from correlation.briefs import available_lenses

    offered = Mock(wraps=available_lenses)
    monkeypatch.setattr(feed, "available_lenses", offered)
    rows = [_row(str(i), "sports", age_min=i) for i in range(105)]
    # An older regional event moves to the front before slicing.
    rows[-1]["regions"] = ["IN-KA"]
    rows[-1]["projection"]["role_interests"] = ["markets"]
    with _corpus(rows) as db:
        items = await _feed(limit=limit, state="IN-KA")
    page = [str(r["id"]) for r in [rows[-1], *rows[:limit - 1]]]
    assert [i["id"] for i in items] == page
    assert db.story_queries == [{"ids": page}]
    assert offered.call_count == limit
    assert items[0]["available_lenses"] == ["markets", "reader"]
    assert all(i["available_lenses"] == ["reader"] for i in items[1:])
    assert all(i["story_slug"] is None for i in items)


@pytest.mark.parametrize(("status", "anchored", "merged", "members", "linked"), [
    ("active", True, False, 2, True),
    ("dormant", True, False, 2, True),
    ("dormant", True, True, 2, False),  # stale rows left on the absorbed story
    ("shadow", True, False, 2, False),
    ("active", False, False, 2, False),
    ("active", True, False, 1, False),
])
async def test_public_feed_matches_detail_for_offers_and_surviving_stories(
    status, anchored, merged, members, linked, monkeypatch,
):
    if not await _db_reachable():
        pytest.skip("no database")
    from sqlalchemy import text

    from common.config import get_settings
    from common.db import get_session_factory

    monkeypatch.setattr(get_settings(), "prism_podcasts_serve", False)
    monkeypatch.setattr(get_settings(), "prism_x_serve", False)
    sid, first, second, standalone = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    region, slug, private = f"XT-{sid.hex}", sid.hex, uuid.uuid4().hex
    projection = {"lens_briefs": {"cyber": private, "health": private}, "lens_points": {"cyber": [private]}}
    # Both anonymous routes read the same uncommitted rows. Closing the session rolls them back.
    async with get_session_factory()() as db:
        monkeypatch.setitem(app.dependency_overrides, get_db, lambda: db)
        await db.execute(text("""
            INSERT INTO events (id, title, sector, regions, projection) VALUES
              (:first, '', 'business', ARRAY[:region], CAST(:projection AS jsonb)),
              (:second, '', 'sports', ARRAY[:region], '{}'),
              (:standalone, '', 'sports', ARRAY[:region], '{}')
        """), {"first": first, "second": second, "standalone": standalone,
               "region": region, "projection": json.dumps(projection)})
        await db.execute(text("""
            INSERT INTO stories (id, slug, label, "cast", status, anchor_event_id, merged_into)
            VALUES (:sid, :slug, '', '[]', :status, :anchor, :merged)
        """), {"sid": sid, "slug": slug, "status": status, "anchor": first if anchored else None,
               "merged": uuid.uuid4() if merged else None})
        await db.execute(text("INSERT INTO story_events (story_id, event_id) VALUES (:sid, :eid)"),
                         [{"sid": sid, "eid": eid} for eid in (first, second)[:members]])
        with _captured_sql() as sent:
            items = await _feed(state=region, scope="region")
        assert sum("FROM story_events" in sql for sql, _ in sent) == 1
        assert not any("event_clips" in sql or "event_x_posts" in sql for sql, _ in sent)
        assert private not in json.dumps(items)
        assert {i["id"] for i in items} == {str(first), str(second), str(standalone)}
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as client:
            for item in items:
                detail = (await client.get(f"/api/v1/events/{item['id']}")).raise_for_status().json()
                expected = ["cyber", "markets", "reader"] if item["id"] == str(first) else ["reader"]
                assert item["available_lenses"] == detail["available_lenses"] == expected
                expected_slug = slug if linked and item["id"] != str(standalone) else None
                assert item["story_slug"] == detail["story_slug"] == expected_slug
                assert item["clip_shows"] == []
                assert not {"projection", "lens_briefs", "lens_points", "unlocked_lenses"} & item.keys()


async def test_shared_feed_item_defaults_to_unknown_discovery_metadata():
    from api.serialization import build_feed_item
    from common.lenses import get_lens

    # Search, hubs, entities and subjects build the same row without feed enrichment.
    row = build_feed_item(_row("", "business"), get_lens("reader"), None)
    assert row.available_lenses is None and row.story_slug is None
    assert {"available_lenses", "story_slug"}.isdisjoint(row.model_fields_set)


async def test_an_event_with_no_sector_is_still_on_the_default_feed():
    """TAXONOMY lists sectors, so the NULL-sector events ride their own branch."""
    if not await _db_reachable():
        pytest.skip("no database")
    region = f"XT-{uuid.uuid4().hex[:8]}"
    try:
        unsorted = await _seed_event(None, region, age_min=1)
        items = await _feed(state=region, scope="region", limit=30)
    finally:
        await _drop_seeded(region, [])
    assert [i["id"] for i in items] == [str(unsorted)]


async def test_a_feed_photo_stored_as_http_is_served_as_https():
    """with_photos replaces the row's photo with the page's pick: that pick is lifted too."""
    row = _row("Poll result", "politics")

    class _WithPhoto(_FakeSession):
        async def execute(self, stmt, params=None):
            if "event_memberships" in str(stmt):
                return _Rows([{"id": row["id"], "image_url": "http://p.imgci.com/a.jpg", "slug": None}])
            return await super().execute(stmt, params)

    app.dependency_overrides[get_db] = lambda: _WithPhoto([row])
    try:
        items = await _feed(limit=30)
    finally:
        app.dependency_overrides.pop(get_db, None)
    assert [i["image_url"] for i in items] == ["https://p.imgci.com/a.jpg"]


def test_a_row_photo_stored_as_http_is_served_as_https():
    """build_feed_item serves the state hubs, entity pages, subjects and search."""
    from api.serialization import build_feed_item
    from common.lenses import get_lens

    row = {**_row("Poll result", "politics"), "image_url": "http://cms.therecord.media/a.png"}
    assert build_feed_item(row, get_lens("reader"), None).image_url == "https://cms.therecord.media/a.png"
