"""/healthz freshness on a real database (T-091-b): the figures, and a plan that
reads no whole table. Each test runs in one transaction that is rolled back, so
the TRUNCATE leaves the database as it found it and the figures see only the seed."""

import uuid
from datetime import datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common import freshness
from common.db import get_session_factory, session_scope

pytestmark = pytest.mark.asyncio

H = 60  # minutes in an hour; the seed is in minutes before now()

# name: (observed, published, classified, relevance, article fetched, membership created)
SEED = {
    "old_done": (48 * H, 49 * H, 47 * H, "relevant", 46 * H, 45 * H),
    "old_pending": (50 * H, None, None, "pending", None, None),
    "new_pending": (120, None, None, "pending", None, None),
    "old_unenriched": (40 * H, None, 39 * H, "relevant", None, None),
    "new_unenriched": (180, None, 120, "relevant", None, None),
    "old_uncorrelated": (30 * H, None, 29 * H, "relevant", 28 * H, None),
    "new_uncorrelated": (300, None, 240, "relevant", 180, None),
    "failed": (60 * H, None, 59 * H, "failed", 58 * H, None),
    "new_done": (60, 70, 50, "relevant", 40, 30),
    "new_rejected": (90, None, 80, "rejected", None, None),
}


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


def _ago(minutes):
    return None if minutes is None else timedelta(minutes=minutes)


async def _seed(s, rows) -> datetime:
    await s.execute(text("TRUNCATE raw_items CASCADE"))  # rolled back with the test
    src, event = uuid.uuid4(), uuid.uuid4()
    await s.execute(
        text(
            "INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
            "VALUES (:i, :s, :s, 'rss', :s, 'IN', 'en')"
        ),
        {"i": src, "s": f"fp-{src.hex[:10]}"},
    )
    await s.execute(
        text(
            "INSERT INTO events (id, title, summary, last_updated_at) VALUES (:e, 't', 's', now())"
        ),
        {"e": event},
    )
    now = (await s.execute(text("SELECT now()"))).scalar_one()
    for observed, published, classified, relevance, fetched, member in rows:
        raw, art = uuid.uuid4(), uuid.uuid4()
        await s.execute(
            text(
                "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance, observed_at, "
                "published_at, classified_at) VALUES (:r, :s, :x, 't', '{}', :rel, now() - CAST(:o AS interval), now() - CAST(:p AS interval), now() - CAST(:c AS interval))"
            ),
            {
                "r": raw,
                "s": src,
                "x": str(raw),
                "rel": relevance,
                "o": _ago(observed),
                "p": _ago(published),
                "c": _ago(classified),
            },
        )
        if fetched is not None:
            await s.execute(
                text(
                    "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, fetched_at) "
                    "VALUES (:a, :r, 'x', 'feed', 1, now() - CAST(:f AS interval))"
                ),
                {"a": art, "r": raw, "f": _ago(fetched)},
            )
        if member is not None:
            await s.execute(
                text(
                    "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor, created_at) "
                    "VALUES (gen_random_uuid(), :e, :a, 'new_event', true, now() - CAST(:c AS interval))"
                ),
                {"e": event, "a": art, "c": _ago(member)},
            )
    return now


async def test_the_figures_count_the_window_and_age_every_stuck_item():
    if not await _db_reachable():
        pytest.skip("no database")
    async with get_session_factory()() as s:
        try:
            now = await _seed(s, SEED.values())
            out = await freshness.pipeline_freshness(s, window_hours=24)
            costs = (await s.execute(text("SHOW random_page_cost"))).scalar_one()
        finally:
            await s.rollback()

    assert costs == "1.1"  # the costs the plan test below plans with (_PLANNER_COSTS)

    assert (out["ok"], out["stalled"]) == (True, False)
    assert out["observation"]["count"] == 5
    assert datetime.fromisoformat(out["newest_observed_at"]) == now - timedelta(minutes=60)
    assert out["observation"]["publish_to_observe"] == {
        "samples": 1,
        "p50_s": 600.0,
        "p95_s": 600.0,
    }
    # Oldest pending: all-time, older than the window; 'failed' (58 h) is never waiting.
    assert out["classification"] | {"latency": None} == {
        "completed": 4,
        "pending": 1,
        "oldest_pending_s": 50 * 3600.0,
        "latency": None,
    }
    assert out["classification"]["latency"] == {"samples": 4, "p50_s": 2100.0, "p95_s": 3600.0}
    assert out["enrichment"] | {"latency": None} == {
        "eligible": 3,
        "completed": 2,
        "pending": 1,
        "oldest_pending_s": 39 * 3600.0,
        "latency": None,
    }
    assert out["enrichment"]["latency"] == {"samples": 2, "p50_s": 2100.0, "p95_s": 3450.0}
    correlation = out["correlation"]
    assert (correlation["eligible"], correlation["completed"], correlation["pending"]) == (2, 1, 1)
    assert correlation["oldest_pending_s"] == 28 * 3600.0
    assert datetime.fromisoformat(correlation["latest_at"]) == now - timedelta(minutes=30)
    assert correlation["latency"] == {"samples": 1, "p50_s": 600.0, "p95_s": 600.0}
    story = out["story_visibility"]
    assert (story["eligible"], story["completed"], story["pending"], story["oldest_pending_s"]) == (
        1,
        0,
        1,
        1800.0,
    )


async def test_an_empty_window_names_the_newest_observation_of_all_time():
    if not await _db_reachable():
        pytest.skip("no database")
    async with get_session_factory()() as s:
        try:
            now = await _seed(s, [SEED["old_done"], SEED["old_uncorrelated"]])
            out = await freshness.pipeline_freshness(s, window_hours=24)
        finally:
            await s.rollback()

    assert (out["ok"], out["stalled"], out["observation"]["count"]) == (False, True, 0)
    assert datetime.fromisoformat(out["newest_observed_at"]) == now - timedelta(hours=30)
    assert out["correlation"]["oldest_pending_s"] == 28 * 3600.0


# A pipeline in miniature: a third relevant (each with its article and membership), the rest rejected.
_BULK = (
    "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance, observed_at, classified_at) "
    "SELECT gen_random_uuid(), (SELECT id FROM sources LIMIT 1), 'plan-' || g, 't', '{}', "
    "CASE WHEN g % 3 = 0 THEN 'relevant' ELSE 'rejected' END, "
    "now() - g * interval '10 minutes', now() - g * interval '10 minutes' FROM generate_series(1, 300) g",
    "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, fetched_at) "
    "SELECT gen_random_uuid(), id, 'x', 'feed', 1, classified_at FROM raw_items WHERE relevance = 'relevant'",
    "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
    "SELECT gen_random_uuid(), (SELECT id FROM events LIMIT 1), id, 'new_event', true FROM articles",
)
_TABLES = ("raw_items", "articles", "event_memberships")


async def test_freshness_reads_no_whole_table():
    """The plan production gets (the T-091-b bench: production's row counts, default
    settings) made on a test database: statistics from a seed of our own, the heap
    all-visible as VACUUM leaves it, seq scans priced out (every test table is small
    enough to scan whole), and the planner costs freshness sets itself. No table is
    walked; each index c5a89f55cbb7 built is read, the anti-joins' index-only."""
    if not await _db_reachable():
        pytest.skip("no database")
    async with get_session_factory()() as s:
        try:  # everything here, pg_class included, is rolled back
            await _seed(s, [])  # empty tables, a source and an event for the bulk rows
            for statement in _BULK:
                await s.execute(text(statement))
            for table in _TABLES:
                await s.execute(text(f"ANALYZE {table}"))
            await s.execute(
                text(
                    "UPDATE pg_class SET relallvisible = relpages WHERE oid = ANY(CAST(:t AS regclass[]))"
                ),
                {"t": list(_TABLES)},
            )
            await s.execute(text("SET LOCAL enable_seqscan = off"))
            await s.execute(freshness._PLANNER_COSTS)
            plan = ""
            for sql, params in (
                (freshness._FRESHNESS_SQL, {"window_hours": 24}),
                (freshness._NEWEST_OBSERVED_SQL, {}),
            ):
                plan += (
                    "\n".join(r[0] for r in await s.execute(text(f"EXPLAIN {sql.text}"), params))
                    + "\n"
                )
        finally:
            await s.rollback()

    for table in _TABLES:
        assert f"Seq Scan on {table} " not in plan, plan  # "Parallel Seq Scan on" contains it too
    assert "Index Scan using ix_raw_items_observed_at on raw_items" in plan, plan  # the window
    assert "Index Only Scan Backward using ix_raw_items_observed_at" in plan, (
        plan
    )  # max(observed_at)
    for index in (  # the oldest-pending ages
        "ix_raw_items_pending_observed_at",
        "ix_raw_items_relevant_classified_at",
        "ix_articles_fetched_at_covering",
        "uq_event_memberships_article",
    ):
        assert f"Index Only Scan using {index} " in plan, plan
