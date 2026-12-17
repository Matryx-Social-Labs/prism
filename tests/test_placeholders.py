"""placeholders() against a real database: which repeated pictures it blocks.

Seeds inside one transaction and rolls it back, so no row outlives the test.
Other tests' leftover raw_items may share the window, so the result is read
through this test's tag: the exact set among its own keys.
"""

import uuid

import pytest
from sqlalchemy import text

from common import images
from common.db import session_scope


async def _db_reachable() -> bool:
    from sqlalchemy.exc import SQLAlchemyError

    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _row(s, source_id, *, days: int, phash: str | None, image_url: str | None, canonical: str | None, url: str | None = None) -> None:
    await s.execute(
        text(
            "INSERT INTO raw_items (id, source_id, external_id, url, url_canonical, title, raw, relevance, "
            "image_phash, image_url, created_at) "
            "VALUES (:i, :src, :x, :u, :c, 't', '{}', 'relevant', :h, :img, now() - make_interval(days => :d))"
        ),
        {"i": str(uuid.uuid4()), "src": source_id, "x": uuid.uuid4().hex, "u": url or f"{canonical}?feed={uuid.uuid4().hex}",
         "c": canonical, "h": phash, "img": image_url, "d": days},
    )


async def test_a_picture_is_a_placeholder_only_on_enough_reports_inside_the_window(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(images, "_placeholders", (0.0, frozenset()))  # cached for five minutes
    n = images.PLACEHOLDER_REPEATS
    tag = uuid.uuid4().hex[:8]

    def article() -> str:
        return f"https://news.example/{tag}/{uuid.uuid4().hex}"

    async with session_scope() as s:
        try:
            source_id = (await s.execute(
                text("INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'rss') RETURNING id"),
                {"i": str(uuid.uuid4()), "s": f"t-{tag}"},
            )).scalar_one()
            hashes = {k: f"{tag}-{k}" for k in ("in", "few", "old")}
            urls = {k: f"https://media.example/{tag}/{k}.jpg" for k in ("in", "one-article", "no-canonical", "same-url")}
            for _ in range(n):  # n reports, 13 days old: in
                await _row(s, source_id, days=13, phash=hashes["in"], image_url=None, canonical=article())
            for _ in range(n - 1):  # one report short: out
                await _row(s, source_id, days=0, phash=hashes["few"], image_url=None, canonical=article())
            for days in [13] * (n - 1) + [15]:  # the n-th report is outside the 14 days: out
                await _row(s, source_id, days=days, phash=hashes["old"], image_url=None, canonical=article())
            for _ in range(n):  # by URL, n different articles: in
                await _row(s, source_id, days=1, phash=None, image_url=urls["in"], canonical=article())
            one = article()
            for _ in range(n):  # by URL, n feed rows of ONE article: one use, out
                await _row(s, source_id, days=1, phash=None, image_url=urls["one-article"], canonical=one)
            for _ in range(n):  # no canonical URL: n different publisher URLs count, in
                await _row(s, source_id, days=1, phash=None, image_url=urls["no-canonical"], canonical=None, url=article())
            same = article()
            for _ in range(n):  # no canonical URL, one publisher URL: one use, out
                await _row(s, source_id, days=1, phash=None, image_url=urls["same-url"], canonical=None, url=same)
            await _row(s, source_id, days=1, phash=None, image_url=None, canonical=article())  # no picture at all

            got = await images.placeholders(s)
        finally:
            await s.rollback()

    assert {k for k in got if tag in k} == {hashes["in"], urls["in"], urls["no-canonical"]}


async def test_the_window_rides_a_valid_index_on_created_at():
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        row = (await s.execute(text(
            "SELECT i.indisvalid, pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
            "WHERE c.relname = 'ix_raw_items_created_at' AND i.indrelid = 'raw_items'::regclass"
        ))).first()
    assert row is not None, "ix_raw_items_created_at is missing: migrate the test database (make fresh-test-db)"
    valid, definition = row
    assert valid and "(created_at)" in definition, definition
