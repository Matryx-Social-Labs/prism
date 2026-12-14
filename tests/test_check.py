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
    forward = "Forwarded as received: BREAKING!! Govt announced, https://x.example/a free laptops… for all students"
    assert check_words(forward) == ["Forwarded", "received", "BREAKING", "announced", "laptops", "students"]
    # Devanagari stays whole (\w+ would cut "सरकार" at its vowel sign), and the danda is punctuation.
    assert check_words("सरकार ने मुफ्त लैपटॉप देने की घोषणा की।") == ["सरकार", "मुफ्त", "लैपटॉप", "देने", "घोषणा"]
    assert check_words("is it so? ok") == []  # nothing a trigram index can serve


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


async def _seed(tag: str, title: str, url: str, *, listed: bool = True) -> uuid.UUID:
    """A record reported at `url` (stored as ingestion stores it), listed when it has a source."""
    eid, src, raw, art = (uuid.uuid4() for _ in range(4))
    slugs = [f"chk-{tag}"] if listed else []
    async with session_scope() as s:
        await s.execute(text("INSERT INTO events (id, title, summary, sector, projection) VALUES "
                             "(:i, :t, 'a summary', 'policy', jsonb_build_object('source_slugs', CAST(:slugs AS jsonb)))"),
                        {"i": eid, "t": title, "slugs": json.dumps(slugs)})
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
    eid = await _seed(tag, f"Quorvant-{tag} school laptops scheme", f"https://news.example/{tag}/laptops")
    hidden = await _seed(tag, f"Unlisted-{tag} record", f"https://news.example/{tag}/hidden", listed=False)
    try:
        async with _client() as c:
            got = (await c.post("/api/v1/check", json={"url": f"http://NEWS.example/{tag}/laptops?utm_source=wa#top"})).json()
            assert got["matched"] == "url" and got["item"]["id"] == str(eid)
            assert got["item"]["source_count"] >= 1, "the counts ride on the record"
            miss = (await c.post("/api/v1/check", json={"url": f"https://news.example/{tag}/never"})).json()
            assert miss == {"item": None, "matched": None}
            gone = (await c.post("/api/v1/check", json={"url": f"https://news.example/{tag}/hidden"})).json()
            assert gone["item"] is None, f"an unlisted record ({hidden}) is never served"
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_a_message_finds_the_record_by_its_words_and_short_words_ask_nothing():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    eid = await _seed(tag, f"Quorvant{tag} pledges free laptops to students", f"https://news.example/{tag}/m")
    try:
        async with _client() as c:
            got = (await c.post("/api/v1/check", json={"text": f"Quorvant{tag} PLEDGES free laptops to students!! is it so?"})).json()
            assert got["matched"] == "text" and got["item"]["id"] == str(eid)
            assert (await c.post("/api/v1/check", json={"text": "is it so? ok"})).json() == {"item": None, "matched": None}
    finally:
        await _cleanup(tag)


@on_session_loop
async def test_a_check_takes_one_link_or_one_message():
    async with _client() as c:
        for body in ({}, {"url": "https://a.example/x", "text": "both given here"}, {"url": "javascript:alert(1)"},
                     {"url": "ftp://a.example/x"}, {"url": "https://"}, {"text": "x" * 4001}):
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
