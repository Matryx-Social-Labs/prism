"""POST /api/v1/check — a pasted link or message → the record that reported it, or null (T-037 phase 4).

Drives the real app against a live Postgres (skips without one)."""

import json
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.routes import search as search_route
from api.routes.search import check_words
from common import stream
from common.db import session_scope
from common.urls import canonicalize_url

on_session_loop = pytest.mark.asyncio(loop_scope="session")


@pytest.fixture(autouse=True)
def _fresh_redis(monkeypatch):
    monkeypatch.setattr(stream, "_redis", None)  # bound to another test module's loop otherwise


def test_a_forward_is_matched_on_its_longest_words_whole_and_unpunctuated():
    forward = ("Forwarded as received: BREAKING!! Govt announced, (https://x.in/a) free laptops… "
               "🙏🙏🙏 for all students " + "x" * 31)  # a link in brackets, emoji and a 31-letter blob are not words
    assert check_words(forward) == ["Forwarded", "received", "BREAKING", "announced", "laptops", "students"]
    # Devanagari stays whole (\w+ would cut "सरकार" at its vowel sign), and the danda is punctuation.
    assert check_words("सरकार ने मुफ्त लैपटॉप देने की घोषणा की।") == ["सरकार", "मुफ्त", "लैपटॉप", "देने", "घोषणा"]
    assert check_words("is it so? ok") == []  # nothing a trigram index can serve
    assert check_words("🙏🙏🙏 laptops") == ["laptops"]


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


def _client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://t")


def _address() -> str:
    n = uuid.uuid4().int
    return f"10.{n % 256}.{(n >> 8) % 256}.{(n >> 16) % 256}"


async def _seed(tag: str, title: str, url: str, *, listed: bool = True, days_old: int = 0) -> uuid.UUID:
    """A record reported at `url` (stored as ingestion stores it), listed when it has a source."""
    eid, src, raw, art = (uuid.uuid4() for _ in range(4))
    slugs = [f"chk-{tag}"] if listed else []
    async with session_scope() as s:
        await s.execute(text("INSERT INTO events (id, title, summary, sector, projection, last_updated_at) VALUES "
                             "(:i, :t, 'a summary', 'policy', jsonb_build_object('source_slugs', CAST(:slugs AS jsonb)), "
                             "now() - make_interval(days => :d))"),
                        {"i": eid, "t": title, "slugs": json.dumps(slugs), "d": days_old})
        await s.execute(text("INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'rss')"),
                        {"i": src, "s": f"chk-{tag}-{src.hex[:6]}"})
        await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, url_canonical, title, raw, relevance) "
                             "VALUES (:r, :s, :x, :u, :c, 't', '{}', 'relevant')"),
                        {"r": raw, "s": src, "x": f"chk-{raw.hex}", "u": url, "c": canonicalize_url(url)})
        await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                             "VALUES (:a, :r, 'x', 'feed', 1)"), {"a": art, "r": raw})
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                             "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": eid, "a": art})
    return eid


async def _cleanup(tag: str) -> None:
    async with session_scope() as s:
        await s.execute(text("""DELETE FROM event_memberships WHERE article_id IN (SELECT a.id FROM articles a
                                JOIN raw_items r ON r.id = a.raw_item_id WHERE r.external_id LIKE 'chk-%'
                                AND r.source_id IN (SELECT id FROM sources WHERE slug LIKE :t))"""), {"t": f"chk-{tag}-%"})
        await s.execute(text("""DELETE FROM articles WHERE raw_item_id IN (SELECT id FROM raw_items
                                WHERE source_id IN (SELECT id FROM sources WHERE slug LIKE :t))"""), {"t": f"chk-{tag}-%"})
        await s.execute(text("DELETE FROM raw_items WHERE source_id IN (SELECT id FROM sources WHERE slug LIKE :t)"),
                        {"t": f"chk-{tag}-%"})
        await s.execute(text("DELETE FROM sources WHERE slug LIKE :t"), {"t": f"chk-{tag}-%"})
        await s.execute(text("DELETE FROM events WHERE title LIKE :t"), {"t": f"%{tag}%"})


@on_session_loop
async def test_a_link_finds_the_record_that_reported_it_through_tracking_and_scheme():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    url = f"https://news.example/{tag}/laptops"
    try:
        await _seed(tag, f"Older-{tag} laptops report", url, days_old=3)
        eid = await _seed(tag, f"Quorvant-{tag} school laptops scheme", url)
        hidden = await _seed(tag, f"Unlisted-{tag} record", f"https://news.example/{tag}/hidden", listed=False)
        async with _client() as c:
            got = (await c.post("/api/v1/check", json={"url": f"http://NEWS.example/{tag}/laptops?utm_source=wa#top"})).json()
            assert got["item"]["id"] == str(eid), "the newest record holding the link"
            assert got["item"]["source_count"] == 1, "the counts ride on the record"
            miss = (await c.post("/api/v1/check", json={"url": f"https://news.example/{tag}/never"})).json()
            assert miss == {"item": None}
            gone = (await c.post("/api/v1/check", json={"url": f"https://news.example/{tag}/hidden"})).json()
            assert gone["item"] is None, f"an unlisted record ({hidden}) is never served"
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_a_message_finds_the_record_by_its_words_and_short_words_ask_nothing(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    try:
        eid = await _seed(tag, f"Quorvant{tag} pledges free laptops to students", f"https://news.example/{tag}/m")
        async with _client() as c:
            got = (await c.post("/api/v1/check", json={"text": f"Quorvant{tag} PLEDGES free laptops to students!! is it so?"})).json()
            assert got["item"]["id"] == str(eid)
            one_missing = {"text": f"Quorvant{tag} pledges zzunmatched{tag}"}
            assert (await c.post("/api/v1/check", json=one_missing)).json() == {"item": None}, "every word is required"

            async def no_search(*_a, **_k):
                raise AssertionError("short words alone must not reach the search")
            monkeypatch.setattr(search_route, "search_rows", no_search)
            assert (await c.post("/api/v1/check", json={"text": "is it so? ok"})).json() == {"item": None}
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_check_text_still_needs_every_word():
    # A forward is "reported" only on every word: the search's partial lookup (4 of 6) never answers a check.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    words = [f"Quorvant{tag}", f"pledges{tag}", f"laptops{tag}", f"students{tag}", f"tablets{tag}", f"teachers{tag}"]
    try:
        eid = await _seed(tag, " ".join(words[:4]), f"https://news.example/{tag}/p")
        async with _client() as c:
            searched = (await c.get("/api/v1/search", params={"q": " ".join(words), "partial": "true"})).json()
            assert searched["partial_ids"] == [str(eid)], "the record is a partial match of the six words"
            got = await c.post("/api/v1/check", json={"text": " ".join(words)}, headers={"x-forwarded-for": _address()})
            assert got.json() == {"item": None}
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_check_text_never_matches_on_member_headlines_alone():
    # The search finds words in member headlines (tier 4); a check counts the title, summary or cast only.
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    words = f"Quorvant{tag} pledges{tag}"
    try:
        eid = await _seed(tag, f"Quiet-{tag} day", f"https://news.example/{tag}/h")
        async with session_scope() as s:
            await s.execute(text("UPDATE events SET projection = projection || CAST(:h AS jsonb) WHERE id = :i"),
                            {"h": json.dumps({"headlines": [{"title": f"{words} laptops"}]}), "i": str(eid)})
        async with _client() as c:
            searched = (await c.get("/api/v1/search", params={"q": words})).json()
            assert [i["id"] for i in searched["items"]] == [str(eid)], "the search finds it in a member headline"
            got = await c.post("/api/v1/check", json={"text": words}, headers={"x-forwarded-for": _address()})
            assert got.json() == {"item": None}
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_a_text_check_out_of_time_is_no_match_not_an_error(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    try:
        await _seed(tag, f"Quorvant{tag} pledges laptops", f"https://news.example/{tag}/t")
        monkeypatch.setattr(search_route, "CHECK_TEXT_TIMEOUT", "1ms")
        real = search_route.search_rows

        async def slow(db, *a, **k):
            await db.execute(text("SELECT pg_sleep(0.05)"))
            return await real(db, *a, **k)
        monkeypatch.setattr(search_route, "search_rows", slow)
        async with _client() as c:
            r = await c.post("/api/v1/check", json={"text": f"Quorvant{tag} pledges laptops"})
        assert r.status_code == 200 and r.json() == {"item": None}
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_a_check_takes_one_link_or_one_message():
    async with _client() as c:
        for body in ({}, {"url": "https://a.example/x", "text": "both given here"}, {"url": "javascript:alert(1)"},
                     {"url": "ftp://a.example/x"}, {"url": "https://"}, {"text": "x" * 4001}, {"url": "   "},
                     {"text": "   "}, {"text": "nul\x00here"}, {"url": "https://a.example/\x00"}):
            assert (await c.post("/api/v1/check", json=body)).status_code == 422, body


@on_session_loop
async def test_one_address_is_capped_per_day(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(search_route, "CHECKS_PER_ADDRESS_PER_DAY", 2)
    h = {"x-forwarded-for": _address()}
    body = {"url": f"https://news.example/{uuid.uuid4().hex}"}
    async with _client() as c:
        codes = [(await c.post("/api/v1/check", json=body, headers=h)).status_code for _ in range(3)]
        assert codes == [200, 200, 429]
        other = await c.post("/api/v1/check", json=body, headers={"x-forwarded-for": _address()})
        assert other.status_code == 200, "the cap is per address"


@on_session_loop
async def test_a_counting_outage_lets_checks_through(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")

    def down():
        raise ConnectionError("redis away")
    monkeypatch.setattr(search_route, "get_redis", down)
    monkeypatch.setattr(search_route, "CHECKS_PER_ADDRESS_PER_DAY", 0)
    async with _client() as c:
        r = await c.post("/api/v1/check", json={"url": f"https://news.example/{uuid.uuid4().hex}"},
                         headers={"x-forwarded-for": _address()})
    assert r.status_code == 200


@on_session_loop
async def test_a_capped_check_is_never_stored_and_names_no_retry_time(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(search_route, "CHECKS_PER_ADDRESS_PER_DAY", 0)
    async with _client() as c:
        r = await c.post("/api/v1/check", json={"url": f"https://news.example/{uuid.uuid4().hex}"},
                         headers={"x-forwarded-for": _address()})
    # The cap lasts until the IST day ends: no single wait is true for every caller.
    assert r.status_code == 429 and r.headers["cache-control"] == "no-store" and "retry-after" not in r.headers


@on_session_loop
async def test_a_text_check_gives_the_request_its_own_limit_back_and_survives_a_slow_round_trip(monkeypatch):
    # The text check ran in a savepoint that was RELEASEd: its 3 s SET LOCAL then held for the rest of the
    # request, and the RELEASE went prepared under that limit, so a slow client round trip between Parse and
    # Execute let the server cancel it and abort the request (the partial lookup's 500, T-037 phase 3d).
    # Here every prepare of a RELEASE or ROLLBACK TO waits past the limit before its Execute.
    if not await _db_reachable():
        pytest.skip("no database")
    import asyncio

    import asyncpg
    from sqlalchemy.exc import DBAPIError
    from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
    from sqlalchemy.pool import NullPool

    from common.config import get_settings
    from common.db import QUERY_CANCELED, engine_url, sqlstate_in_chain

    real_prepare = asyncpg.Connection.prepare

    async def prepare(self, query, *a, **k):
        stmt = await real_prepare(self, query, *a, **k)
        if query.startswith(("RELEASE SAVEPOINT", "ROLLBACK TO SAVEPOINT")):
            await asyncio.sleep(0.8)  # a slow round trip between Parse and Execute, past the limit below
        return stmt

    tag = uuid.uuid4().hex[:8]
    engine = create_async_engine(engine_url(get_settings().database_url), poolclass=NullPool)  # nothing cached
    try:
        eid = await _seed(tag, f"Quorvant{tag} pledges laptops", f"https://news.example/{tag}/s")
        monkeypatch.setattr(asyncpg.Connection, "prepare", prepare)
        monkeypatch.setattr(search_route, "CHECK_TEXT_TIMEOUT", "500ms")  # roomy for the lookup itself
        async with AsyncSession(engine) as s:  # the harness reproduces the server-side cancel of a prepared RELEASE
            await s.execute(text("SAVEPOINT probe"))
            await s.execute(text(f"SET LOCAL statement_timeout = '{search_route.CHECK_TEXT_TIMEOUT}'"))
            with pytest.raises(DBAPIError) as cancelled:
                await s.execute(text("RELEASE SAVEPOINT probe"))
            assert sqlstate_in_chain(cancelled.value, {QUERY_CANCELED}), "the harness tested nothing"
        async with AsyncSession(engine) as s:
            await s.execute(text("SET LOCAL statement_timeout = '30s'"))
            row = await search_route._by_words(s, f"Quorvant{tag} pledges laptops")
            assert row is not None and row["id"] == eid
            assert (await s.execute(text("SHOW statement_timeout"))).scalar() == "30s"
    finally:
        await engine.dispose()
        await _cleanup(tag)
