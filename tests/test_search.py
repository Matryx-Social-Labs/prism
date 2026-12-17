"""Search route over HTTP — keyword match on title/summary, recency order.

Drives the real FastAPI app via httpx/ASGITransport against a live Postgres.
Skips without a database.
"""

import asyncio
import datetime as dt
import json
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.routes import search as search_route
from common import stream
from common.db import get_db, session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest.fixture(autouse=True)
def _searches_uncounted():
    """Every test here searches from the transport's one address (127.0.0.1): far past 60 a minute in all, on a
    key later files would be refused on. Only the limit's own tests count (`counted`)."""
    app.dependency_overrides[search_route._search_limit] = lambda: None
    yield
    app.dependency_overrides.pop(search_route._search_limit, None)


@pytest.fixture
def counted(monkeypatch):
    app.dependency_overrides.pop(search_route._search_limit)
    monkeypatch.setattr(stream, "_redis", None)  # bound to another test module's loop otherwise


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _seed(title: str, summary: str, sector: str, source_slugs: tuple[str, ...] = ("thehindu",)) -> uuid.UUID:
    # A served record has at least one source, as on every other list.
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, sector, projection) "
                "VALUES (:i, :t, :s, :sec, jsonb_build_object('source_slugs', CAST(:slugs AS jsonb)))"
            ),
            {"i": str(eid), "t": title, "s": summary, "sec": sector, "slugs": json.dumps(list(source_slugs))},
        )
    return eid


async def test_search_matches_title_and_summary():
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    tag = uuid.uuid4().hex[:8]
    e_title = await _seed(f"Zephyron-{tag} raises Series B", "Funding news", "business")
    e_summary = await _seed("A quiet day in markets", f"analysts cite Zephyron-{tag} exposure", "finance")
    e_miss = await _seed("Unrelated cricket result", "no keyword here", "sports")
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://t") as ac:
            # too-short query is rejected by validation
            assert (await ac.get("/api/v1/search", params={"q": "a"})).status_code == 422

            got = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": tag})).json()["items"]}
            assert str(e_title) in got  # matched in title
            assert str(e_summary) in got  # matched in summary
            assert str(e_miss) not in got  # no keyword → excluded

            # empty result set is a clean empty list, not an error
            assert (await ac.get("/api/v1/search", params={"q": "zzz-no-such-" + tag})).json()["items"] == []
    finally:
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM events WHERE id = ANY(:ids)"),
                {"ids": [str(e_title), str(e_summary), str(e_miss)]},
            )


async def test_search_items_carry_their_subject_path():
    """The search page's EDU and CIV chips filter what came back by subject root:
    Education and Civic & Safety records are sector `other`, so without the path
    the chips lit up and filtered nothing."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO events (id, title, sector, subject_path, projection) "
                "VALUES (:i, :t, 'other', 'education.exams', '{\"source_slugs\": [\"thehindu\"]}')"
            ),
            {"i": str(eid), "t": f"Board exam {tag} postponed"},
        )
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            items = (await ac.get("/api/v1/search", params={"q": tag})).json()["items"]
        assert [(i["id"], i["subject_path"]) for i in items] == [(str(eid), "education.exams")]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(eid)})


# --- the index that keeps this route off a full table scan ----------------------
# Measured on production before migration c8a3f5d21b74: Seq Scan, ~100ms per query
# over 19,356 events, growing linearly. The route's leading-wildcard ILIKE cannot
# use a btree, so it needs GIN over trigrams.
#
# This asserts the SCHEMA rather than a query plan on purpose. The local test
# database holds a couple of hundred rows, where Postgres correctly prefers a
# sequential scan whatever indexes exist — so an EXPLAIN assertion here would fail
# for a reason that has nothing to do with the thing being tested.


async def test_search_columns_have_trigram_indexes():
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        rows = await s.execute(
            text(
                "SELECT indexdef FROM pg_indexes "
                "WHERE tablename = 'events' AND indexdef ILIKE '%gin_trgm_ops%'"
            )
        )
        defs = " ".join(r[0] for r in rows.all())
    assert "title" in defs, "events.title has no trigram index; search full-scans"
    assert "summary" in defs, "events.summary has no trigram index; search full-scans"


async def test_search_still_matches_inside_a_word():
    """Substring semantics are the reason this used ILIKE and not tsvector. A
    lexeme index would quietly stop matching mid-word, which is a product change,
    not a performance one — so it is pinned here."""
    if not await _db_reachable():
        pytest.skip("no database")
    token = uuid.uuid4().hex[:10]
    await _seed(f"Prefix{token}Suffix headline", "body", "politics")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://t") as client:
        r = await client.get("/api/v1/search", params={"q": token})
    assert r.status_code == 200
    assert any(token in i["title"] for i in r.json()["items"]), (
        "a mid-word substring stopped matching — search semantics changed"
    )


# --- the names the search page offers --------------------------------------------
# The start screen offers "In the news now": the cast of the trending stories. A
# cast name need not appear in any headline or summary — on 2026-09-25, 4 of the 6
# names offered ("Nanavati Hospital", "Mahesh Bhatt", …) returned no records.


async def _cast(event_id: uuid.UUID, name: str) -> None:
    async with session_scope() as s:
        ent_id = (await s.execute(
            text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :n, 'organization') RETURNING id"),
            {"i": str(uuid.uuid4()), "s": name.lower().replace(" ", "-"), "n": name},
        )).scalar_one()
        await s.execute(
            text("INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:i, :e, :n, 'subject')"),
            {"i": str(uuid.uuid4()), "e": str(event_id), "n": str(ent_id)},
        )


async def test_search_finds_a_record_by_a_name_in_its_cast_only():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = await _seed("Actor dies at 56 after cancer battle", "The actor died in Mumbai.", "entertainment")
    await _cast(eid, f"Nanavati{tag} Hospital")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        got = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Nanavati{tag} Hospital"})).json()["items"]}
    assert str(eid) in got, "a name in the record's cast found nothing — the search chips go blank"


# --- the row's photograph is never an outlet's fallback art -----------------------
# REGRESSION: the feed filtered placeholder photos and search did not, so a search
# row showed Prajavani's `prajavani_fallback_image.webp` — a logo on 141 reports —
# that the opened story (which filters) did not show.


async def _report(event_id: uuid.UUID, image_url: str, url: str, first: bool = False) -> None:
    from datetime import UTC, datetime

    async with session_scope() as s:
        src_id = (await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, country) VALUES (:i, :s, 't', 'rss', 'IN') RETURNING id"),
            {"i": str(uuid.uuid4()), "s": f"t-{uuid.uuid4().hex[:8]}"},
        )).scalar_one()
        raw_id = (await s.execute(
            text("INSERT INTO raw_items (id, source_id, external_id, url, title, body, observed_at, raw, relevance, image_url) "
                 "VALUES (:i, :src, :x, :u, 't', 'b', :now, '{}', 'relevant', :img) RETURNING id"),
            {"i": str(uuid.uuid4()), "src": str(src_id), "x": uuid.uuid4().hex, "u": url, "now": datetime.now(UTC), "img": image_url},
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


async def test_search_never_shows_a_fallback_image_as_the_rows_photo():
    if not await _db_reachable():
        pytest.skip("no database")
    from common import images

    images._placeholders = (0.0, frozenset())  # the set is cached for five minutes
    tag = uuid.uuid4().hex[:8]
    fallback = f"https://media.example/{tag}/fallback_image.webp"
    own = f"https://media.example/{tag}/the-match.jpg"
    # The fallback sits on four DIFFERENT articles (no hash: the fetch failed, as
    # for 16% of reports), so it is furniture; the story's own photo is on one.
    hit = await _seed(f"Hockey{tag} team records big win", "India beat Sri Lanka", "sports")
    await _report(hit, fallback, f"https://news.example/{tag}/0", first=True)
    for n in range(1, 4):
        other = await _seed(f"Unrelated {tag} {n}", "x", "sports")
        await _report(other, fallback, f"https://news.example/{tag}/{n}", first=True)
    real = await _seed(f"Hockey{tag} semifinal preview", "x", "sports")
    await _report(real, own, f"https://news.example/{tag}/own", first=True)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        rows = {i["id"]: i for i in (await ac.get("/api/v1/search", params={"q": f"Hockey{tag}"})).json()["items"]}
    assert rows[str(hit)]["image_url"] is None, "the outlet's fallback art was served as the story's photo"
    assert rows[str(real)]["image_url"] == own, "a story's own photograph must still show"


async def test_search_ranks_a_title_match_above_newer_summary_mentions():
    # "Sun Pharma" found the TNPCB/Sun Pharma record in the API but ranked it by
    # recency alone, so a fresher market wrap that only named the company in its
    # summary could lead (audit 2026-09-27, P0 #7). The record the query names
    # comes first; recency orders within each tier.
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    tag = uuid.uuid4().hex[:8]
    named = await _seed(f"Regulator pauses Quorvex-{tag} plant expansion", "Environmental clearance pending", "business")
    mention = await _seed("Markets close higher", f"pharma names including Quorvex-{tag} gained", "finance")
    async with session_scope() as s:
        await s.execute(
            text("UPDATE events SET last_updated_at = now() - (CASE WHEN id = :n THEN interval '2 days' ELSE interval '0' END) WHERE id = ANY(:ids)"),
            {"n": str(named), "ids": [str(named), str(mention)]},
        )
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://t") as ac:
            ids = [i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Quorvex-{tag}"})).json()["items"]]
        assert ids == [str(named), str(mention)]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": [str(named), str(mention)]})


# --- words in any order ------------------------------------------------------------
# REGRESSION: "earthquake Nepal" found nothing on production while the day's lead
# was "Magnitude 5.3 earthquake strikes Nepal's Koshi province" — the query was
# matched as one phrase. Every word must be found; order and adjacency do not matter.


async def test_search_finds_words_in_another_order_and_apart():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = await _seed(f"Magnitude 5.3 Quake{tag} strikes Nepal{tag}'s Koshi province", "Tremors felt", "civic")
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Nepal{tag} Quake{tag}"})).json()["items"]}
        assert str(eid) in got
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(eid)})


async def test_search_needs_every_word_but_each_may_sit_in_a_different_field():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = await _seed(f"Alpha{tag} wins the vote", f"Observers credit Beta{tag}", "politics")
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            both = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Alpha{tag} Beta{tag}"})).json()["items"]}
            one_absent = (await ac.get("/api/v1/search", params={"q": f"Alpha{tag} Gamma{tag}"})).json()["items"]
        assert str(eid) in both
        assert one_absent == []
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(eid)})


async def test_search_ranks_phrase_in_title_then_all_words_in_title_then_recency():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    phrase = await _seed(f"Orvin{tag} Delta{tag} talks resume", "x", "politics")
    apart = await _seed(f"Delta{tag} rejects Orvin{tag} offer", "x", "politics")
    split = await _seed(f"Orvin{tag} rally draws crowds", f"Delta{tag} absent", "politics")
    ids = [str(phrase), str(apart), str(split)]
    try:
        async with session_scope() as s:
            await s.execute(
                text("UPDATE events SET last_updated_at = now() - CASE id WHEN :p THEN interval '2 days' "
                     "WHEN :a THEN interval '1 day' ELSE interval '0' END WHERE id = ANY(:ids)"),
                {"p": str(phrase), "a": str(apart), "ids": ids},
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = [i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Orvin{tag} Delta{tag}"})).json()["items"]]
        assert got == ids
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": ids})


async def test_search_ranks_phrase_in_summary_or_cast_above_scattered_words_in_title():
    # Before words were searched apart, only phrase matches came back at all; a
    # phrase in the summary must not tie with, and be cut behind, scattered words.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    in_title = await _seed(f"Kestro{tag} Lumen{tag} pact signed", "x", "politics")
    in_summary = await _seed("Ministers meet", f"Talks on the Kestro{tag} Lumen{tag} pact", "politics")
    apart = await _seed(f"Lumen{tag} snubs Kestro{tag}", "x", "politics")
    ids = [str(in_title), str(in_summary), str(apart)]
    try:
        async with session_scope() as s:
            await s.execute(
                text("UPDATE events SET last_updated_at = now() - CASE id WHEN :t THEN interval '2 days' "
                     "WHEN :s THEN interval '1 day' ELSE interval '0' END WHERE id = ANY(:ids)"),
                {"t": str(in_title), "s": str(in_summary), "ids": ids},
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = [i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Kestro{tag} Lumen{tag}"})).json()["items"]]
        assert got == ids
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": ids})


async def test_search_keeps_a_one_digit_word():
    # "Class 9 exam" lost its "9" with the one-letter words and found Class 7 too.
    if not await _db_reachable():
        pytest.skip("no database")
    word = "Zq" + uuid.uuid4().hex[:8].translate(str.maketrans("0123456789", "ghijklmnop"))  # no digits
    nine = await _seed(f"Class 9 exam {word}", "x", "civic")
    seven = await _seed(f"Class 7 exam {word}", "x", "civic")
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Class 9 {word}"})).json()["items"]}
        assert got == {str(nine)}
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": [str(nine), str(seven)]})


async def test_search_ignores_repeats_one_letter_words_and_words_past_the_cap():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = await _seed(f"Brelvik{tag} council opens the Tarn{tag} bridge", "x", "politics")
    q = lambda text_: {"q": text_}  # noqa: E731
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            ids = lambda r: {i["id"] for i in r.json()["items"]}  # noqa: E731
            # "z" is in no word of the record: alone it would exclude it; beside a longer word it is dropped.
            assert str(eid) in ids(await ac.get("/api/v1/search", params=q(f"z Tarn{tag}")))
            # Six distinct words are searched; the seventh, which matches nothing, is not.
            assert str(eid) in ids(await ac.get(
                "/api/v1/search", params=q(f"Brelvik{tag} Brelvik{tag} council opens the Tarn{tag} bridge zzqx")))
            # Spaces only ask for nothing: not the 30 newest records.
            assert (await ac.get("/api/v1/search", params=q("   "))).json()["items"] == []
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": eid})


async def test_search_one_word_orders_title_matches_by_recency_alone():
    # REGRESSION (T-008 final review): the summary tier was its own ORDER BY key, so among
    # title matches an OLD record that also had the word in its summary came above a FRESH one.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    old = await _seed(f"Quake{tag} hits the valley", f"Quake{tag} damage is counted", "politics")
    fresh = await _seed(f"Quake{tag} relief arrives", "Tremors continue", "politics")
    ids = [str(fresh), str(old)]
    try:
        async with session_scope() as s:
            await s.execute(
                text("UPDATE events SET last_updated_at = now() - interval '2 days' WHERE id = :o"), {"o": str(old)}
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = [i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Quake{tag}"})).json()["items"]]
        assert got == ids
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": ids})


async def test_search_never_returns_a_record_with_no_sources():
    # tools/repair --fulltext hides a record built from a bio or navigation page
    # by emptying its sources, which every list filters on — search did not, so
    # "Journalist Biography Profile" would have stayed findable (audit 2026-09-27).
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    tag = uuid.uuid4().hex[:8]
    served = await _seed(f"Velmora-{tag} opens a plant", "Business news", "business")
    hidden = await _seed(f"Velmora-{tag} journalist profile", "Biographical text", "business", source_slugs=())
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://t") as ac:
            ids = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Velmora-{tag}"})).json()["items"]}
        assert ids == {str(served)}
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": [str(served), str(hidden)]})


async def test_search_still_finds_a_record_sourced_only_from_a_raw_record_feed():
    # Kept out of the feed (SERVED), never out of search (LISTED): it is still a record.
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    from api.queries.records import CVE_ONLY_SOURCES

    tag = uuid.uuid4().hex[:8]
    record = await _seed(f"Quorlex-{tag} flaw", "A vulnerability", "cybersecurity",
                         source_slugs=tuple(sorted(CVE_ONLY_SOURCES)[:1]))
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            ids = {i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"Quorlex-{tag}"})).json()["items"]}
        assert ids == {str(record)}
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(record)})


async def test_matches_that_share_a_story_collapse_under_it_in_the_order_first_reported():
    """A search for "pilot" listed 20 sibling records of the Flydubai story, four
    of them one Gujarat award (2026-10-01). Two or more matches in one story are
    a group; a lone match in a story, and a match in none, stay rows."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=60)
    h = dt.timedelta(hours=1)
    # name: (matches the query, search rank by last_updated_at, first reported)
    spec = {"award_a": (True, 4, t0 - 1 * h), "rescue": (True, 1, t0 - 10 * h), "award_b": (True, 5, t0 - 5 * h),
            "newest": (False, 0, t0), "alone": (True, 6, t0 - 2 * h), "unstoried": (True, 2, t0 - 3 * h)}
    ids = {k: uuid.uuid4() for k in spec}
    story, lone = (uuid.uuid4(), f"group-{tag}"), (uuid.uuid4(), f"lone-{tag}")
    async with session_scope() as s:
        for k, (hit, rank, reported) in spec.items():
            await s.execute(
                text("INSERT INTO events (id, title, sector, projection, first_seen_at, first_published_at, last_updated_at) "
                     "VALUES (:i, :t, 'civic', '{\"source_slugs\": [\"thehindu\"]}', :w, :p, :u)"),
                {"i": str(ids[k]), "t": f"{'Pilot-' + tag if hit else 'Other'} {k}", "w": t0, "p": reported,
                 "u": t0 + rank * h},
            )
        for (sid, slug), members in ((story, ["award_a", "rescue", "award_b", "newest"]), (lone, ["alone"])):
            await s.execute(
                text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, hero_event_id, anchor_event_id, '
                     "sector, regions, source_count, velocity, status, first_seen_at, last_updated_at) "
                     "VALUES (:i, :s, :s, '[]', '[]', :h, :h, 'civic', '{}', 2, 0, 'active', :w, :w)"),
                {"i": str(sid), "s": slug, "h": str(ids[members[0]]), "w": t0},
            )
            for m in members:  # a judge-built story's members are its story_events rows
                await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"),
                                {"e": str(ids[m]), "s": str(sid)})
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            body = (await ac.get("/api/v1/search", params={"q": f"Pilot-{tag}"})).json()
        assert [i["id"] for i in body["items"]] == [str(ids[k]) for k in ("alone", "award_b", "award_a", "unstoried", "rescue")]
        assert body["stories"] == [{
            "slug": story[1], "label": story[1], "developments": 4, "latest_published_at": t0.isoformat(),
            "event_ids": [str(ids[k]) for k in ("rescue", "award_b", "award_a")], "boundary_status": "verified",
        }]
        assert body["items"][0]["first_published_at"] == (t0 - 2 * h).isoformat()
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(story[0]), str(lone[0])]})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(v) for v in ids.values()]})


# --- the statement (T-096-e) -------------------------------------------------------
# As one OR over `events` (title, summary, or an id in the cast set) no index could serve
# the search: every query read every record, 27 s on a cold cache for "india". The matched
# ids now come from one lookup per place a word may sit, and a common word's page from the
# title lookup alone.


class _Statements:
    """A session that runs every statement and keeps them all."""

    def __init__(self, s) -> None:
        self.s, self.seen = s, []

    async def execute(self, stmt, params=None):
        self.seen.append((stmt, params or {}))
        return await self.s.execute(stmt, params or {})

    def connection(self):
        return self.s.connection()


@pytest.mark.parametrize("more", ["", " dam breach"])
async def test_search_never_has_to_read_every_record(more):
    # A plan on a test database of a few hundred rows prefers a sequential scan whatever
    # exists, so the planner is told not to: what is left says whether an index CAN serve
    # each lookup. The one-OR statement still scanned `events` here. Nor may it walk the
    # documents by their primary key, which reads every one of them just the same.
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    q = f"Zorvath{uuid.uuid4().hex[:8]}{more}"  # in no record: both statements are sent
    async with session_scope() as s:
        db = _Statements(s)
        await search_rows(db, q, q.split(), 30, partial=True)
        statements = [(stmt, params) for stmt, params in db.seen if "ILIKE" in stmt.text]
        # nothing in the title: the first tier, then every place a word may sit, then (3 words) k of them
        assert len(statements) == (3 if more else 2), [stmt.text for stmt, _ in statements]
        await s.execute(text("SET LOCAL enable_seqscan = off"))
        await s.execute(text("SET LOCAL enable_indexscan = off"))
        plans = ["\n".join(r[0] for r in await s.execute(text(f"EXPLAIN {stmt.text}"), params))
                 for stmt, params in statements[1:]]
    for plan in plans:
        assert "Seq Scan on event" not in plan, plan
        assert "Bitmap Index Scan on ix_event_search_doc_trgm" in plan, plan


async def test_search_fills_a_page_from_title_matches_alone_in_one_statement():
    # The short cut must give the page the whole statement would: the newest records with the
    # phrase in the title, and nothing from a later tier however fresh.
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    tag = uuid.uuid4().hex[:8]
    titled = [await _seed(f"Dravon{tag} river rises {n}", "x", "civic") for n in range(3)]
    apart = await _seed(f"River Dravon{tag} falls", "x", "civic")  # both words, not the phrase; the oldest
    mention = await _seed("Rain continues", f"Dravon{tag} river is watched", "civic")
    ids = [str(i) for i in (*titled, apart, mention)]
    try:
        async with session_scope() as s:
            for age, eid in enumerate((*titled, apart), start=1):  # titled[0] is the newest of them
                await s.execute(
                    text("UPDATE events SET last_updated_at = now() - make_interval(days => :d) WHERE id = :i"),
                    {"d": age, "i": str(eid)},
                )
        for q in (f"Dravon{tag}", f"Dravon{tag} river"):
            async with session_scope() as s:
                db = _Statements(s)
                full = [str(r["id"]) for r in await search_rows(db, q, q.split(), 2)]
                assert full == [str(titled[0]), str(titled[1])], q
                assert sum("ILIKE" in stmt.text for stmt, _ in db.seen) == 1, "the page was full after the first tier"
                # one short of a page: the later tiers are asked for, and follow in their order
                rest = [str(r["id"]) for r in await search_rows(s, q, q.split(), 5)]
                # one word: `apart` has it in the title; two: the phrase in a summary leads scattered words
                later = [apart, mention] if " " not in q else [mention, apart]
                assert rest == [str(i) for i in (*titled, *later)], q
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": ids})


async def test_search_matches_member_headlines_below_every_core_match():
    # Phase 3c: a word found only in a member headline matches, in tier 4, under every match in
    # the title, summary or cast however old. The parts are a line apart, so a title's last word
    # and the summary's first are two words found, never the phrase (tier 3, not 0 or 1); nor is
    # a phrase found in a headline ever a phrase tier.
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    tag = uuid.uuid4().hex[:8]
    headline_only = await _seed("A quiet day", "x", "civic")
    both = await _seed("Markets close", f"Mirvan{tag} is watched", "civic")
    across = await _seed(f"Rain at Orlak{tag}", f"Pevin{tag} is watched", "civic")
    try:
        async with session_scope() as s:
            await s.execute(
                text("UPDATE events SET projection = projection || CAST(:h AS jsonb) WHERE id = ANY(CAST(:ids AS uuid[]))"),
                {"h": json.dumps({"headlines": [{"title": f"Mirvan{tag} speaks at Orlak{tag} Pevin{tag}"}]}),
                 "ids": [str(headline_only), str(both)]},
            )
            await s.execute(  # the core match is the older: the tier, not recency, puts it first
                text("UPDATE events SET last_updated_at = now() - interval '2 days' WHERE id = :b"), {"b": str(both)}
            )
        async with session_scope() as s:
            got = [(r["id"], r["search_tier"]) for r in await search_rows(s, f"Mirvan{tag}", [f"Mirvan{tag}"], 5)]
            assert got == [(both, 1), (headline_only, 4)]
            q = f"Orlak{tag} Pevin{tag}"
            got = [(r["id"], r["search_tier"]) for r in await search_rows(s, q, q.split(), 5)]
            assert got == [(across, 3), (headline_only, 4), (both, 4)]
    finally:
        await _drop_events([headline_only, both, across])


async def test_search_ranks_by_the_word_that_is_left_when_a_one_letter_word_is_dropped():
    # "a Velquor": only "Velquor" is searched, so it is also what the title is ranked on. The
    # rank used to ask for the typed phrase "a Velquor" in the title, which no title holds, and
    # the record the query names sank under a fresher mention.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    named = await _seed(f"Velquor{tag} opens a plant", "x", "business")
    mention = await _seed("Markets close higher", f"names including Velquor{tag} gained", "finance")
    ids = [str(named), str(mention)]
    try:
        async with session_scope() as s:
            await s.execute(
                text("UPDATE events SET last_updated_at = now() - interval '2 days' WHERE id = :n"), {"n": str(named)}
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            got = [i["id"] for i in (await ac.get("/api/v1/search", params={"q": f"a Velquor{tag}"})).json()["items"]]
        assert got == ids
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": ids})


def _letters() -> str:
    return "Zq" + uuid.uuid4().hex[:8].translate(str.maketrans("0123456789", "ghijklmnop"))  # no digits


@pytest.mark.parametrize(
    ("typed", "hit", "miss"),
    [
        ("100% {w}", "Tariff of 100% on {w}", "Fine of 1000 crore on {w}"),  # % is not "any run"
        ("a_b{w}", "Unit a_b{w} opens", "Unit axb{w} opens"),  # _ is not "any character"
        ("{w}\\", "Folder {w}\\ shared", "Folder {w} shared"),  # a trailing backslash is a backslash
        ("{w}\\x", "Folder {w}\\x shared", "Folder {w}x shared"),  # and so is one inside a word
    ],
)
async def test_search_matches_what_was_typed_as_text_not_as_a_like_pattern(typed, hit, miss):
    # The reader's words went into ILIKE unescaped: "100%" also found "1000 crore", and a word
    # ending in a backslash turned the closing % into a literal one and found nothing (T-096-f).
    if not await _db_reachable():
        pytest.skip("no database")
    w = _letters()
    # In the title and in the summary: both tiers' patterns are checked.
    wanted = [await _seed(hit.format(w=w), "x", "civic"), await _seed("x", hit.format(w=w), "civic")]
    unwanted = [await _seed(miss.format(w=w), "x", "civic"), await _seed("x", miss.format(w=w), "civic")]
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            r = await ac.get("/api/v1/search", params={"q": typed.format(w=w)})
        assert r.status_code == 200
        assert {i["id"] for i in r.json()["items"]} == {str(i) for i in wanted}
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": [str(i) for i in wanted + unwanted]})


# --- T-037 phase 2: the next page, the filters and the two groups -------------------


async def _seed_at(title: str, summary: str, *, updated: dt.datetime, seen: dt.datetime | None = None) -> uuid.UUID:
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, sector, projection, first_seen_at, last_updated_at) "
                "VALUES (:i, :t, :s, 'civic', '{\"source_slugs\": [\"thehindu\"]}', :w, :u)"
            ),
            {"i": str(eid), "t": title, "s": summary, "w": seen or updated, "u": updated},
        )
    return eid


async def _drop_events(ids) -> None:
    async with session_scope() as s:
        await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"), {"ids": [str(i) for i in ids]})


async def test_search_pages_on_with_next_before_across_tiers_and_never_repeats_a_row():
    # Three title matches (tier 0), two summary matches (tier 1), a page of two: the second page
    # starts inside tier 0 (the title-only short cut may serve it) and the third in tier 1.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=3)
    h = dt.timedelta(hours=1)
    titled = [await _seed_at(f"Skarn{tag} vote {n}", "x", updated=t0 - n * h) for n in range(3)]
    mentioned = [await _seed_at("Other news", f"names Skarn{tag}", updated=t0 - n * h) for n in range(2)]
    saga = await _story(f"saga-{tag}", f"The Skarn{tag} saga", [titled[0]], updated=t0)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            whole = (await ac.get("/api/v1/search", params={"q": f"Skarn{tag}"})).json()
            assert whole["next_before"] is None
            assert [m["slug"] for m in whole["story_matches"]] == [f"saga-{tag}"]
            exactly = (await ac.get("/api/v1/search", params={"q": f"Skarn{tag}", "limit": 5})).json()
            assert len(exactly["items"]) == 5 and exactly["next_before"] is None, "a full last page has no next"
            pages, before = [], None
            for _ in range(4):
                params = {"q": f"Skarn{tag}", "limit": 2, **({"before": before} if before else {})}
                body = (await ac.get("/api/v1/search", params=params)).json()
                pages.append([i["id"] for i in body["items"]])
                if before:  # the groups are the first page's
                    assert body["people"] == [] and body["story_matches"] == []
                before = body["next_before"]
                if before is None:
                    break
        assert [i["id"] for i in whole["items"]] == [str(i) for i in (*titled, *mentioned)]
        assert pages == [[str(titled[0]), str(titled[1])], [str(titled[2]), str(mentioned[0])], [str(mentioned[1])]]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = :i"), {"i": str(saga)})
        await _drop_events([*titled, *mentioned])


@pytest.mark.parametrize("before", [
    "nonsense", "7~2026-01-01T00:00:00+00:00~" + str(uuid.UUID(int=1)), "0~2026-01-01T00:00:00~" + str(uuid.UUID(int=1)),
    "0~2026-01-01T00:00:00+00:00~not-a-uuid", "~2026-01-01T00:00:00+00:00~" + str(uuid.UUID(int=1)), "0~",
])
async def test_search_refuses_a_malformed_cursor(before):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        r = await ac.get("/api/v1/search", params={"q": "anything", "before": before})
    assert r.status_code == 422, r.text


@pytest.mark.parametrize("params", [
    {"since": "yesterday"}, {"until": "2026-12-01T00:00:00"},  # no timezone
    # past the calendar's edge in UTC: asyncpg raised, a 500
    {"since": "0001-01-01T00:00:00+05:00"}, {"until": "9999-12-31T23:59:59-05:00"},
])
async def test_search_refuses_a_bad_time(params):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        r = await ac.get("/api/v1/search", params={"q": "anything", **params})
    assert r.status_code == 422, r.text


async def test_search_refuses_an_empty_window():
    at = "2026-12-01T00:00:00+00:00"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        for until in (at, "2026-11-30T00:00:00+00:00", "2026-12-01T05:00:00+05:00"):  # equal, before, equal
            r = await ac.get("/api/v1/search", params={"q": "anything", "since": at, "until": until})
            assert r.status_code == 422, (until, r.text)


async def test_search_filters_records_by_first_seen_on_both_paths_and_across_pages():
    # Title matches only, so the title-only short cut serves a page of one: a filter it
    # ignored would show there. since is inclusive, until exclusive; the groups stay unfiltered.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=10)
    d = dt.timedelta(days=1)
    # first seen on day n, the later the older by last_updated_at
    days = [await _seed_at(f"Tolvar{tag} day {n}", "x", seen=t0 + n * d, updated=t0 + (9 - n) * d) for n in range(5)]
    ent, ent_record = await _entity(f"Tolvar{tag} Party", "organization")  # its record: first seen now
    saga = await _story(f"tolvar-{tag}", f"Tolvar{tag} saga", [days[0]], updated=t0)
    iso = lambda t: t.isoformat()  # noqa: E731
    window = {"since": iso(t0 + d), "until": iso(t0 + 4 * d)}
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            async def get(limit: int, **f) -> dict:
                r = await ac.get("/api/v1/search", params={"q": f"Tolvar{tag}", "limit": limit, **f})
                assert r.status_code == 200, r.text
                return r.json()

            ids = lambda body: [i["id"] for i in body["items"]]  # noqa: E731
            for limit in (1, 10):
                n = None if limit == 10 else 1
                # the party's own record matches by its cast (tier 1) and was first seen now
                assert ids(await get(limit, since=iso(t0 + 3 * d))) == [str(days[3]), str(days[4]), str(ent_record)][:n]
                assert ids(await get(limit, until=iso(t0 + d))) == [str(days[0])]
            first = await get(10, **window)
            assert ids(first) == [str(days[n]) for n in (1, 2, 3)]
            assert [p["slug"] for p in first["people"]] != [] and [m["slug"] for m in first["story_matches"]] == [
                f"tolvar-{tag}"]
            walked, before = [], None
            for _ in range(5):
                body = await get(1, **window, **({"before": before} if before else {}))
                walked += ids(body)
                before = body["next_before"]
                if before is None:
                    break
            assert walked == [str(days[n]) for n in (1, 2, 3)]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = :i"), {"i": str(saga)})
        await _drop_entities([(ent, ent_record)])
        await _drop_events(days)


async def test_search_pages_through_rows_that_tie_on_time_by_id():
    # Rows that share last_updated_at (to the microsecond) are ordered by id: a page of one
    # must serve each exactly once, the short cut and the full statement alike.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    at = dt.datetime.now(dt.UTC).replace(microsecond=123457) - dt.timedelta(days=2)
    tied = [await _seed_at(f"Moskel{tag} {n}", "x", updated=at) for n in range(3)]
    tied += [await _seed_at("Other", f"Moskel{tag} {n}", updated=at) for n in range(3)]  # tier 1
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            walked, before = [], None
            for _ in range(10):
                params = {"q": f"Moskel{tag}", "limit": 1, **({"before": before} if before else {})}
                body = (await ac.get("/api/v1/search", params=params)).json()
                walked += [i["id"] for i in body["items"]]
                before = body["next_before"]
                if before is None:
                    break
        titled, mentioned = sorted(map(str, tied[:3])), sorted(map(str, tied[3:]))
        assert walked == titled + mentioned
    finally:
        await _drop_events(tied)


async def test_search_skips_the_groups_for_a_phrase_too_short_for_trigrams():
    # Under three characters no trigram index serves ILIKE: the groups would scan every
    # entity (518k) and story (149k). The records are still searched.
    if not await _db_reachable():
        pytest.skip("no database")
    pair = await _entity("Qv", "person")
    saga = await _story(f"qv-{uuid.uuid4().hex[:8]}", "Qv", [pair[1]], updated=dt.datetime.now(dt.UTC))
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            r = await ac.get("/api/v1/search", params={"q": "Qv"})
        assert r.status_code == 200
        assert r.json()["people"] == [] and r.json()["story_matches"] == []
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = :i"), {"i": str(saga)})
        await _drop_entities([pair])


async def _entity(name: str, entity_type: str, *, listed: bool = True,
                  merged_into: uuid.UUID | None = None) -> tuple[uuid.UUID, uuid.UUID]:
    """(entity, the record it is cast in)."""
    ent = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO entities (id, slug, name, entity_type, merged_into) VALUES (:i, :s, :n, :t, :m)"),
            {"i": str(ent), "s": f"{name.lower().replace(' ', '-')}-{ent.hex[:6]}", "n": name, "t": entity_type,
             "m": str(merged_into) if merged_into else None},
        )
    eid = await _seed("Unrelated record", "x", "civic", source_slugs=("thehindu",) if listed else ())
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:i, :e, :n, 'subject')"),
            {"i": str(uuid.uuid4()), "e": str(eid), "n": str(ent)},
        )
    return ent, eid


async def _drop_entities(pairs) -> None:
    async with session_scope() as s:
        await s.execute(text("DELETE FROM event_entities WHERE event_id = ANY(CAST(:e AS uuid[]))"),
                        {"e": [str(e) for _, e in pairs]})
        await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": [str(e) for _, e in pairs]})
        # the folded ones first: merged_into points at another of these
        await s.execute(text("DELETE FROM entities WHERE id = ANY(CAST(:n AS uuid[])) AND merged_into IS NOT NULL"),
                        {"n": [str(n) for n, _ in pairs]})
        await s.execute(text("DELETE FROM entities WHERE id = ANY(CAST(:n AS uuid[]))"), {"n": [str(n) for n, _ in pairs]})


async def test_search_names_people_and_organisations_exact_then_prefix_then_shortest():
    if not await _db_reachable():
        pytest.skip("no database")
    w = _letters()
    made = [await _entity(w, "person")]
    try:
        for name, kind in ((f"{w} Industries Limited", "company"), (f"The {w} Trust", "organization"),
                           (f"Office of the {w} Commissioner", "government|agency"),
                           (f"Friends of the {w} Wetland Society", "person"),
                           (f"The Very Long Named {w} Wetland Society of the Coast", "person"),  # the sixth: past the cap
                           (f"{w} Nagar", "place")):  # not a person or an organisation
            made.append(await _entity(name, kind))
        made.append(await _entity(f"{w} Old Name", "person", merged_into=made[0][0]))  # folded into another
        made.append(await _entity(f"{w} Bureau", "organization", listed=False))  # in no listed record
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            body = (await ac.get("/api/v1/search", params={"q": w.lower()})).json()
        people = body["people"]
        assert [p["name"] for p in people] == [w, f"{w} Industries Limited", f"The {w} Trust",
                                               f"Office of the {w} Commissioner", f"Friends of the {w} Wetland Society"]
        assert people[0]["schema_type"] == "Person" and people[3]["schema_type"] == "GovernmentOrganization"
        assert all(p["slug"] for p in people)
    finally:
        await _drop_entities(made)


async def _story(slug: str, label: str, members: list[uuid.UUID], *, status: str = "active",
                 merged_into: uuid.UUID | None = None, updated: dt.datetime) -> uuid.UUID:
    sid = uuid.uuid4()
    held = [] if merged_into else members  # absorb moves a merged story's rows and anchor to the survivor
    async with session_scope() as s:
        await s.execute(
            text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, hero_event_id, anchor_event_id, '
                 "sector, regions, source_count, velocity, status, merged_into, first_seen_at, last_updated_at) "
                 "VALUES (:i, :s, :l, '[]', CAST(:m AS jsonb), :h, :a, 'civic', '{}', 2, 0, :st, :mi, :w, :w)"),
            {"i": str(sid), "s": slug, "l": label, "m": json.dumps([str(m) for m in members]),
             "h": str(members[0]) if members else None, "a": str(held[0]) if held else None, "st": status,
             "mi": str(merged_into) if merged_into else None, "w": updated},
        )
        for m in held:
            await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"),
                            {"e": str(m), "s": str(sid)})
    return sid


async def test_search_lists_stories_by_their_own_label_newest_first_once():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=5)
    h = dt.timedelta(hours=1)
    # Two matched records in one story: it is a group in `stories`, so not repeated below.
    pair = [await _seed_at(f"Varnak{tag} flood {n}", "x", updated=t0) for n in range(2)]
    # One unmatched record per story: a record sits in one story's story_events.
    plain = [await _seed_at("Water levels", "x", updated=t0) for _ in range(7)]
    grouped = await _story(f"grouped-{tag}", f"Varnak{tag} floods", pair, updated=t0 + 9 * h)
    stories = [await _story(f"s{n}-{tag}", f"The Varnak{tag} story {n}", [plain[n]], updated=t0 + n * h)
               for n in range(6)]
    merged = await _story(f"merged-{tag}", f"Varnak{tag} merged", [plain[6]], merged_into=stories[0], updated=t0 + 8 * h)
    shadow = await _story(f"shadow-{tag}", f"Varnak{tag} shadow", [], status="shadow", updated=t0 + 7 * h)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            body = (await ac.get("/api/v1/search", params={"q": f"varnak{tag}"})).json()
        assert [g["slug"] for g in body["stories"]] == [f"grouped-{tag}"]
        assert [m["slug"] for m in body["story_matches"]] == [f"s{n}-{tag}" for n in (5, 4, 3, 2, 1)]
        first = body["story_matches"][0]
        assert first["event_ids"] == [] and first["developments"] == 1 and first["label"] == f"The Varnak{tag} story 5"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(x) for x in (merged, shadow, grouped, *stories)]})
        await _drop_events([*pair, *plain])


async def test_story_labels_have_a_trigram_index():
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        found = (await s.execute(text(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'stories' AND indexname = 'ix_stories_label_trgm'"))).scalar()
    assert found and "gin_trgm_ops" in found and "label" in found, "stories.label has no trigram index; it full-scans"


# --- T-037 phase 3c: records holding k of the n words, only when asked for ------------------


@pytest.mark.parametrize(("n", "k"), [(3, 2), (4, 3), (5, 3), (6, 4)])
async def test_the_partial_lookup_needs_k_of_n_words(n, k):
    # Two of four can be two filler words: k = n-1 up to four words, n-2 from five.
    from api.queries.search import partial_k

    assert partial_k(n) == k


async def _ids_tiers(q: str, words: list[str], limit: int = 10, **kw) -> list[tuple[uuid.UUID, int]]:
    from api.queries.search import search_rows

    async with session_scope() as s:
        return [(r["id"], r["search_tier"]) for r in await search_rows(s, q, words, limit, **kw)]


async def test_search_ranks_by_words_found_below_every_word_matches():
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(5)]  # five words: k = 3
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=3)
    d = dt.timedelta(days=1)
    every = await _seed_at(" ".join(w), "x", updated=t0 - 2 * d)  # the oldest
    four = await _seed_at(" ".join(w[:4]), "x", updated=t0 - d)
    three = await _seed_at(f"{w[0]} {w[2]} {w[4]}", "x", updated=t0)  # the freshest
    two = await _seed_at(f"{w[0]} {w[1]}", "x", updated=t0)
    try:
        q = " ".join(w)
        assert await _ids_tiers(q, w, partial=True) == [(every, 0), (four, 5), (three, 6)]
        assert await _ids_tiers(q, w) == [(every, 0)], "partial rows only when asked for"
        # four words: k = 3, so two of four is no match
        q4 = " ".join(w[:4])
        assert await _ids_tiers(q4, w[:4], partial=True) == [(four, 0), (every, 0)]
    finally:
        await _drop_events([every, four, three, two])


async def test_search_four_words_need_three():
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(4)]
    three = await _seed(f"{w[0]} {w[1]} {w[3]}", "x", "civic")
    two = await _seed(f"{w[0]} {w[2]}", "x", "civic")
    try:
        assert await _ids_tiers(" ".join(w), w, partial=True) == [(three, 5)]
    finally:
        await _drop_events([three, two])


async def test_search_six_words_need_four_in_fifteen_index_arms():
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import _some_words

    w = [_letters() for _ in range(6)]
    assert _some_words(w).count(" OR ") == 14, "C(6, 4) = 15 arms"
    four = await _seed(f"{w[0]} {w[2]} {w[3]} {w[5]}", "x", "civic")
    three = await _seed(f"{w[1]} {w[2]} {w[4]}", "x", "civic")
    try:
        assert await _ids_tiers(" ".join(w), w, partial=True) == [(four, 6)]
    finally:
        await _drop_events([four, three])


async def test_search_never_matches_on_one_word_of_several():
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(3)]
    one = await _seed(f"{w[0]} alone", "x", "civic")
    try:
        assert await _ids_tiers(" ".join(w), w, partial=True) == []
        assert await _ids_tiers(" ".join(w[:2]), w[:2], partial=True) == [], "two words: no partial lookup"
    finally:
        await _drop_events([one])


async def test_search_short_words_count_but_never_drive_the_partial_lookup():
    # "xw" is two characters: no trigram serves it, so no arm of the OR is built on it, but a
    # record holding it has found one more word. ("x", "w", "y", "v" are in no _letters() word.)
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    w = [_letters() for _ in range(4)]
    kept = ["xw", *w]  # five words: k = 3, of the four long ones
    with_short = await _seed(f"xw {w[0]} {w[1]} {w[2]}", "x", "civic")  # 4 of 5
    long_only = await _seed(f"{w[0]} {w[1]} {w[2]}", "x", "civic")  # 3 of 5
    two_long = await _seed(f"xw {w[0]} {w[1]}", "x", "civic")  # 3 of 5, two long: no arm holds it
    try:
        assert await _ids_tiers(" ".join(kept), kept, partial=True) == [(with_short, 5), (long_only, 6)]
        # fewer than k long words: no partial lookup at all, however many words a record holds
        few = ["xw", "yv", w[0]]
        async with session_scope() as s:
            db = _Statements(s)
            assert await search_rows(db, " ".join(few), few, 10, partial=True) == []
            assert sum("ILIKE" in stmt.text for stmt, _ in db.seen) == 2
    finally:
        await _drop_events([with_short, long_only, two_long])


async def test_search_partial_misses_by_design_a_record_whose_long_words_number_fewer_than_k():
    # The documented recall limit: every arm of the OR is k long words, so a record holding the
    # short word and k - 1 long ones has found k words yet no arm reaches it.
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(3)]
    kept = ["xw", *w]  # four words: k = 3
    short_and_two = await _seed(f"xw {w[0]} {w[1]}", "x", "civic")  # 3 of 4, two long
    try:
        assert await _ids_tiers(" ".join(kept), kept, partial=True) == []
    finally:
        await _drop_events([short_and_two])


async def test_search_asks_for_partial_matches_only_when_the_page_is_short():
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    w = [_letters() for _ in range(3)]
    q = " ".join(w)
    every = await _seed("x", q, "civic")  # in the summary: not the title short cut
    partial = await _seed(f"{w[0]} {w[1]}", "x", "civic")
    try:
        for limit, asked, want in ((1, True, [every]), (2, True, [every, partial]), (2, False, [every])):
            async with session_scope() as s:
                db = _Statements(s)
                assert [r["id"] for r in await search_rows(db, q, w, limit, partial=asked)] == want
                sent = sum("ILIKE" in stmt.text for stmt, _ in db.seen)
                assert sent == (3 if limit == 2 and asked else 2), (limit, asked)
    finally:
        await _drop_events([every, partial])


async def _seed_tiers(w: list[str]) -> dict[str, uuid.UUID]:
    """One record per tier 3..6 for the five words `w`, the freshest in the lowest tier."""
    t0 = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=3)
    h = dt.timedelta(hours=1)
    made = {
        "core": await _seed_at("x", " ".join(reversed(w)), updated=t0),
        "headline": await _seed_at(" ".join(w[:4]), "x", updated=t0 - h),
        "four": await _seed_at(" ".join(w[:4]), "x", updated=t0 - 2 * h),
        "three": await _seed_at(" ".join(w[:3]), "x", updated=t0 - 3 * h),
    }
    await _add_headline(made["headline"], f"Report on {w[4]}")
    return made


async def _add_headline(eid: uuid.UUID, headline: str) -> None:
    async with session_scope() as s:
        await s.execute(
            text("UPDATE events SET projection = projection || CAST(:h AS jsonb) WHERE id = :i"),
            {"h": json.dumps({"headlines": [{"title": headline}]}), "i": str(eid)},
        )


async def test_search_pages_on_across_partial_tiers_and_never_repeats_a_row():
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(5)]
    made = await _seed_tiers(w)
    # A second tier-4 row (the oldest), and a second tier-5 row at the same time as the first: id breaks the tie.
    old = dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(days=9)
    made["headline2"] = await _seed_at(" ".join(w[:4]), "x", updated=old)
    await _add_headline(made["headline2"], f"Report on {w[4]}")
    made["four2"] = await _seed_at(" ".join(w[:4]), "x", updated=old)
    async with session_scope() as s:
        await s.execute(text("UPDATE events SET last_updated_at = (SELECT last_updated_at FROM events WHERE id = :f)"
                             " WHERE id = :g"), {"f": str(made["four"]), "g": str(made["four2"])})
    tied = sorted(str(made[k]) for k in ("four", "four2"))
    order = [str(made[k]) for k in ("core", "headline", "headline2")] + tied + [str(made["three"])]
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            async def walk(partial: bool) -> tuple[list[str], list[str]]:
                walked, cursors, before = [], [], None
                for _ in range(len(order) + 2):
                    params = {"q": " ".join(w), "limit": 1, "partial": partial, **({"before": before} if before else {})}
                    body = (await ac.get("/api/v1/search", params=params)).json()
                    walked += [i["id"] for i in body["items"]]
                    before = body["next_before"]
                    if before is None:
                        return walked, cursors
                    cursors.append(before)
                raise AssertionError(walked)

            on, cursors = await walk(True)
            assert on == order
            assert [c.split("~")[0] for c in cursors] == ["3", "4", "4", "5", "5"]
            off, off_cursors = await walk(False)
            assert off == order[:3], "partial off: the walk pages through tier 4 and ends there"
            assert off_cursors == cursors[:2]
            body = (await ac.get("/api/v1/search", params={"q": " ".join(w), "before": cursors[2]})).json()
            assert body["items"] == [] and body["next_before"] is None, "the last tier-4 row, partial off: no more"
            for cursor in (*cursors[3:], f"6{cursors[3][1:]}"):  # a tier-5 or tier-6 cursor needs partial=true
                r = await ac.get("/api/v1/search", params={"q": " ".join(w), "before": cursor})
                assert r.status_code == 422, cursor
    finally:
        await _drop_events(made.values())


async def test_search_names_the_partial_rows_on_its_page():
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(5)]
    made = await _seed_tiers(w)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            on = (await ac.get("/api/v1/search", params={"q": " ".join(w), "partial": "true"})).json()
            off = (await ac.get("/api/v1/search", params={"q": " ".join(w)})).json()
        assert [i["id"] for i in on["items"]] == [str(made[k]) for k in ("core", "headline", "four", "three")]
        assert on["partial_ids"] == [str(made["four"]), str(made["three"])]
        assert [i["id"] for i in off["items"]] == [str(made["core"]), str(made["headline"])]
        assert off["partial_ids"] == []
    finally:
        await _drop_events(made.values())


class _Slow(_Statements):
    """The partial lookup takes 0.2 s."""

    async def execute(self, stmt, params=None):
        if "AS found" in getattr(stmt, "text", ""):
            await self.s.execute(text("SELECT pg_sleep(0.2)"))
        return await super().execute(stmt, params)


async def test_search_partial_lookup_out_of_time_returns_the_every_word_rows_and_logs(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    from structlog.testing import capture_logs

    import api.queries.search as queries

    w = [_letters() for _ in range(3)]
    q = " ".join(w)
    every = await _seed("x", q, "civic")
    partial = await _seed(f"{w[0]} {w[1]}", "x", "civic")

    monkeypatch.setattr(queries, "SEARCH_PARTIAL_TIMEOUT", "20ms")
    try:
        async with session_scope() as s:
            await s.execute(text("SET LOCAL statement_timeout = '30s'"))
            with capture_logs() as logs:
                rows = await queries.search_rows(_Slow(s), q, w, 10, partial=True)
            assert [r["id"] for r in rows] == [every]
            assert rows.partial_timed_out is True
            assert logs == [{"event": "search_partial_timed_out", "log_level": "warning", "words": 3}]
            # the request's transaction is still usable, under its own limit
            assert (await s.execute(text("SHOW statement_timeout"))).scalar() == "30s"
    finally:
        await _drop_events([every, partial])


async def test_search_partial_lookup_whose_rollback_round_trip_is_slow_leaves_the_transaction_usable(monkeypatch):
    # A lookup that finishes in time leaves the short SET LOCAL in force for the ROLLBACK TO that
    # ends it. Sent prepared, that rollback's Parse starts the server's timer and the client round
    # trip before Execute counts against it: on production the server cancelled the rollback, the
    # search reported a timeout and left the request's transaction aborted, its next statement a
    # 500 (T-037 phase 3d). Here every prepare of a ROLLBACK TO waits past the limit before Execute.
    # (After a lookup that timed out, the savepoint is aborted and Postgres runs the rollback with
    # no timer: that path never failed this way.)
    if not await _db_reachable():
        pytest.skip("no database")
    import asyncio

    import asyncpg
    from sqlalchemy.exc import DBAPIError
    from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
    from sqlalchemy.pool import NullPool

    import api.queries.search as queries
    from common.config import get_settings
    from common.db import QUERY_CANCELED, engine_url, sqlstate_in_chain

    real_prepare = asyncpg.Connection.prepare

    async def prepare(self, query, *a, **k):
        stmt = await real_prepare(self, query, *a, **k)
        if query.startswith("ROLLBACK TO SAVEPOINT"):
            await asyncio.sleep(1.5)  # a slow round trip between Parse and Execute, well past the limit
        return stmt

    monkeypatch.setattr(asyncpg.Connection, "prepare", prepare)
    # roomy enough for the real lookup on a cold connection of a slow runner (it must not time out)
    monkeypatch.setattr(queries, "SEARCH_PARTIAL_TIMEOUT", "500ms")
    engine = create_async_engine(engine_url(get_settings().database_url), poolclass=NullPool)  # nothing cached
    w = [_letters() for _ in range(3)]
    partial = await _seed(f"{w[0]} {w[1]}", "x", "civic")
    try:
        async with AsyncSession(engine) as s:  # the harness reproduces the server-side cancel
            await s.execute(text("SAVEPOINT probe"))
            await s.execute(text(f"SET LOCAL statement_timeout = '{queries.SEARCH_PARTIAL_TIMEOUT}'"))
            with pytest.raises(DBAPIError) as cancelled:
                await s.execute(text("ROLLBACK TO SAVEPOINT probe"))
            assert sqlstate_in_chain(cancelled.value, {QUERY_CANCELED}), "the harness tested nothing"
        async with AsyncSession(engine) as s:
            await s.execute(text("SET LOCAL statement_timeout = '30s'"))
            rows = await queries.search_rows(s, " ".join(w), w, 10, partial=True)
            assert (await s.execute(text("SHOW statement_timeout"))).scalar() == "30s"
            assert [r["id"] for r in rows] == [partial] and rows.partial_timed_out is False
    finally:
        await engine.dispose()
        await _drop_events([partial])


async def test_search_partial_lookup_leaves_the_requests_time_limit_as_it_was():
    # SET LOCAL in a savepoint that is RELEASEd lasts the whole transaction: the people, labels
    # and groups after it would run under the partial lookup's short limit.
    if not await _db_reachable():
        pytest.skip("no database")
    w = [_letters() for _ in range(3)]
    q = " ".join(w)
    partial = await _seed(f"{w[0]} {w[1]}", "x", "civic")
    try:
        from api.queries.search import search_rows

        async with session_scope() as s:
            await s.execute(text("SET LOCAL statement_timeout = '30s'"))
            rows = await search_rows(s, q, w, 10, partial=True)
            assert [r["id"] for r in rows] == [partial] and rows.partial_timed_out is False
            assert (await s.execute(text("SHOW statement_timeout"))).scalar() == "30s"
    finally:
        await _drop_events([partial])


async def test_search_partial_lookup_raises_a_database_error_that_is_not_a_timeout():
    if not await _db_reachable():
        pytest.skip("no database")
    from sqlalchemy.exc import DBAPIError

    from api.queries.search import search_rows

    class _Broken(_Statements):
        async def execute(self, stmt, params=None):
            if "AS found" in getattr(stmt, "text", ""):
                await self.s.execute(text("SELECT 1/0"))
            return await super().execute(stmt, params)

    w = [_letters() for _ in range(3)]
    async with session_scope() as s:
        with pytest.raises(DBAPIError, match="division by zero"):
            await search_rows(_Broken(s), " ".join(w), w, 10, partial=True)


async def test_search_says_when_its_partial_lookup_ran_out_of_time(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    import api.queries.search as queries
    import api.routes.search as route

    w = [_letters() for _ in range(3)]
    partial = await _seed(f"{w[0]} {w[1]}", "x", "civic")
    real = route.search_rows

    async def slow(db, *a, **k):
        return await real(_Slow(db), *a, **k)

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            async def get(**params) -> dict:
                return (await ac.get("/api/v1/search", params={"q": " ".join(w), **params})).json()

            on = await get(partial="true")
            assert on["partial_ids"] == [str(partial)] and on["partial_timed_out"] is False
            assert (await get())["partial_timed_out"] is False
            monkeypatch.setattr(queries, "SEARCH_PARTIAL_TIMEOUT", "20ms")
            monkeypatch.setattr(route, "search_rows", slow)
            timed = await get(partial="true")
            assert timed["items"] == [] and timed["partial_timed_out"] is True
            assert (await get())["partial_timed_out"] is False, "not asked for: never timed out"
    finally:
        await _drop_events([partial])


async def test_search_serves_a_record_once_when_it_changes_between_its_two_statements():
    # Each statement reads its own snapshot: a record edited between them can hold every word
    # for the first and k of n for the partial lookup.
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import search_rows

    w = [_letters() for _ in range(3)]
    record = await _seed("x", " ".join(w), "civic")

    class _Edited(_Statements):
        async def execute(self, stmt, params=None):
            if "AS found" in getattr(stmt, "text", ""):
                await self.s.execute(text("UPDATE events SET summary = :s WHERE id = :i"),
                                     {"s": f"{w[0]} {w[1]}", "i": str(record)})
            return await super().execute(stmt, params)

    try:
        async with session_scope() as s:
            assert [r["id"] for r in await search_rows(_Edited(s), " ".join(w), w, 10, partial=True)] == [record]
    finally:
        await _drop_events([record])


# --- the per-address limit (T-037-b) ---------------------------------------------------------------------------


def _address() -> str:
    n = uuid.uuid4().int
    return f"10.{n % 256}.{(n >> 8) % 256}.{(n >> 16) % 256}"


async def _within_one_minute(seconds_needed: int = 15) -> None:
    """The limit counts a clock minute: a run that must fit in one starts with time to spare."""
    left = 60 - dt.datetime.now(dt.UTC).second
    if left < seconds_needed:
        await asyncio.sleep(left)


def _search(ac: AsyncClient, address: str):
    return ac.get("/api/v1/search", params={"q": _letters()}, headers={"x-forwarded-for": address})


async def _no_database():
    raise AssertionError("the database was asked")
    yield  # pragma: no cover — a generator, as get_db is


async def test_one_address_gets_sixty_searches_a_minute_then_a_429_before_any_database_work(counted):
    if not await _db_reachable():
        pytest.skip("no database")
    assert search_route.SEARCHES_PER_ADDRESS_PER_MINUTE == 60
    address = _address()
    await _within_one_minute()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        codes = [(await _search(ac, address)).status_code for _ in range(60)]
        app.dependency_overrides[get_db] = _no_database
        try:
            refused = await _search(ac, address)
        finally:
            app.dependency_overrides.pop(get_db)
    assert codes == [200] * 60
    assert refused.status_code == 429 and refused.headers["retry-after"] == "60"
    assert refused.json()["detail"] == "Too many searches from this connection. Try again in a minute."


async def test_the_search_limit_is_per_address_and_an_ipv6_one_counts_by_its_64(counted, monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(search_route, "SEARCHES_PER_ADDRESS_PER_MINUTE", 1)
    first = _address()
    net = uuid.uuid4().hex[:12]
    v6 = [f"2001:db8:{net[:4]}:{net[4:8]}::{i}" for i in (1, 2)]  # one /64: what a carrier hands one subscriber
    await _within_one_minute()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        codes = [(await _search(ac, a)).status_code for a in (first, first, _address(), *v6)]
    assert codes == [200, 429, 200, 200, 429]


async def test_a_search_count_expires_after_two_minutes(counted):
    if not await _db_reachable():
        pytest.skip("no database")
    from common import usage

    address = _address()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        assert (await _search(ac, address)).status_code == 200
    r = stream.get_redis()
    now = dt.datetime.now(usage.IST)
    salt = await r.get(f"prism:usage:salt:{now.date().isoformat()}")
    key = f"prism:search:ip:{now.strftime('%Y-%m-%dT%H:%M')}:{usage.visitor(salt, address, '')}"
    assert 0 < await r.ttl(key) <= 120


async def test_a_stalled_redis_lets_the_search_through_within_its_bound(counted, monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")

    class Stalled:
        async def set(self, *a, **k):
            await asyncio.Event().wait()  # never answers
    monkeypatch.setattr(search_route, "get_redis", Stalled)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        r = await asyncio.wait_for(_search(ac, _address()), 5)
    assert r.status_code == 200


async def test_a_counting_outage_lets_searches_through(counted, monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")

    def down():
        raise ConnectionError("redis away")
    monkeypatch.setattr(search_route, "get_redis", down)
    monkeypatch.setattr(search_route, "SEARCHES_PER_ADDRESS_PER_MINUTE", 0)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        assert (await _search(ac, _address())).status_code == 200


async def test_a_checks_word_search_does_not_spend_the_search_allowance(counted, monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(search_route, "SEARCHES_PER_ADDRESS_PER_MINUTE", 1)
    address = _address()
    await _within_one_minute()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        for _ in range(2):
            r = await ac.post("/api/v1/check", json={"text": f"{_letters()} {_letters()} pledges"},
                              headers={"x-forwarded-for": address})
            assert r.status_code == 200
        assert (await _search(ac, address)).status_code == 200


async def test_a_refused_search_is_never_stored(counted, monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(search_route, "SEARCHES_PER_ADDRESS_PER_MINUTE", 0)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
        r = await _search(ac, _address())
    assert r.status_code == 429
    assert r.headers["cache-control"] == "no-store" and "etag" not in r.headers


async def test_a_limit_inside_a_limit_gives_the_request_its_own_limit_back():
    # Both savepoints share one name and ROLLBACK TO keeps the savepoint: without its RELEASE the outer undo
    # went back to the inner one and the outer 3 s limit held for the rest of the request.
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.search import under_limit

    async with session_scope() as s:
        await s.execute(text("SET LOCAL statement_timeout = '30s'"))

        async def inner():
            return await under_limit(s, "300ms", lambda: s.execute(text("SELECT 1")))

        assert await under_limit(s, "3s", inner) is not None
        assert (await s.execute(text("SHOW statement_timeout"))).scalar() == "30s"
