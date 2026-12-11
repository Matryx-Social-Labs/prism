"""The sources table is the registry (T-015): the migration's frozen seed and its upsert.

The literal is loaded from the migration file itself, never from app code, so
what is pinned here is exactly what production receives.
"""

import importlib.util
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

MIGRATION = Path(__file__).resolve().parent.parent / "db" / "versions" / "d9fa96a99d12_sources_registry.py"
_spec = importlib.util.spec_from_file_location("sources_registry_migration", MIGRATION)
mig = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mig)

ROWS = {r["slug"]: {c: r.get(c) for c in mig.COLUMNS} for r in mig.SOURCES}


def test_slugs_are_unique():
    assert len(ROWS) == len(mig.SOURCES)


def test_feeds_off_today_arrive_off_each_with_a_reason():
    from ingestion.rss import FEEDS

    off = {slug for slug, r in ROWS.items() if not r["enabled"]}
    assert off == {f.slug for f in FEEDS if not f.enabled}
    assert all(ROWS[slug]["paused_reason"] for slug in off)
    assert "PRISM-104" in ROWS["madhyamam"]["paused_reason"]


def test_every_enabled_row_has_a_url():
    assert all(r["url"] for r in ROWS.values() if r["enabled"])


# TEMPORARY (T-015 part B rewrites this when FEEDS and ingestion/seed.py are deleted).
def test_literal_equals_feeds_and_seed_sources_field_for_field():
    from ingestion.rss import FEEDS
    from ingestion.seed import SOURCES

    feeds = {f.slug: f for f in FEEDS}
    expected = {}
    for s in SOURCES:
        f = feeds[s["slug"]]
        expected[s["slug"]] = {c: s.get(c) for c in mig.COLUMNS} | {
            "url": f.url, "sector": f.sector, "subsector": f.subsector, "state": f.state, "enabled": f.enabled,
            "paused_reason": ROWS[s["slug"]]["paused_reason"],
        }
    assert ROWS == expected
    assert {slug for slug, r in ROWS.items() if r["paused_reason"]} == {s for s, f in feeds.items() if not f.enabled}


# ── DB: the upsert over rows that already exist ──

FEED_FIELDS = ("url", "sector", "subsector", "state", "enabled", "paused_reason")


async def _db_reachable() -> bool:
    from common.db import session_scope

    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _snapshot(conn) -> dict:
    cols = ", ".join(c for c in mig.COLUMNS if c != "slug")
    rows = (await conn.execute(text(f"SELECT slug, {cols} FROM sources WHERE slug = ANY(:s)"), {"s": list(ROWS)})).mappings()
    return {r["slug"]: dict(r) for r in rows}


async def test_seed_twice_over_existing_rows_fills_feed_fields_and_never_touches_identity_or_a_set_url():
    if not await _db_reachable():
        pytest.skip("no database")
    from common.db import get_engine

    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            # Production before the migration: every row exists, no feed fields.
            await conn.execute(
                text("UPDATE sources SET url = NULL, sector = NULL, subsector = NULL, state = NULL,"
                     " enabled = false, paused_reason = NULL WHERE slug = ANY(:s)"),
                {"s": list(ROWS)},
            )
            # A publisher a later migration fixed: identity stays as the database has it.
            await conn.execute(text("UPDATE sources SET name = 'Renamed' WHERE slug = 'thehindu'"))
            # A row the founder already set (here: paused with a url): left exactly as it is.
            await conn.execute(text(
                "UPDATE sources SET url = 'https://feed.example/x', enabled = false,"
                " paused_reason = 'founder' WHERE slug = 'ndtv'"
            ))
            await conn.execute(mig.seed_statement())
            first = await _snapshot(conn)
            await conn.execute(mig.seed_statement())
            assert await _snapshot(conn) == first

            assert first["thehindu"]["name"] == "Renamed"
            assert first["thehindu"]["url"] == ROWS["thehindu"]["url"]
            assert {c: first["ndtv"][c] for c in FEED_FIELDS} == {
                "url": "https://feed.example/x", "sector": None, "subsector": None, "state": None,
                "enabled": False, "paused_reason": "founder",
            }
            for slug in set(ROWS) - {"thehindu", "ndtv"}:
                assert {c: first[slug][c] for c in FEED_FIELDS} == {c: ROWS[slug][c] for c in FEED_FIELDS}, slug
            assert first["madhyamam"]["enabled"] is False
        finally:
            await tx.rollback()


async def test_check_refuses_an_enabled_source_with_no_url():
    if not await _db_reachable():
        pytest.skip("no database")
    from common.db import get_engine

    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            with pytest.raises(IntegrityError):
                await conn.execute(text("UPDATE sources SET enabled = true, url = NULL WHERE slug = 'thehindu'"))
        finally:
            await tx.rollback()
