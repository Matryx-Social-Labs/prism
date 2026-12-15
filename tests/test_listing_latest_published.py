"""event_listing.latest_published_at is the projection's, word for word: kept by the
trigger on every write, and filled for the records that existed before it by the
migration's backfill (T-096-i). The sitemaps read it instead of the projection."""

import importlib.util
import json
import uuid
from pathlib import Path

import pytest
from sqlalchemy import text

from common.db import get_engine, session_scope
from tests.test_sitemap_lastmod import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

_LISTED = text("SELECT latest_published_at FROM event_listing WHERE event_id = :i")
_FIRST, _LATER = "2020-03-02T10:00:00+00:00", "2020-03-03T10:00:00+00:00"


def _load(name: str):
    path = Path(__file__).parent.parent / "db/versions" / name
    spec = importlib.util.spec_from_file_location(name.removesuffix(".py"), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _migration():
    return _load("b4e1f7a92c05_event_listing_latest_published.py")


@pytest.mark.asyncio(loop_scope="function")
async def test_the_downgrade_puts_back_the_trigger_function_the_listing_was_created_with():
    """Word for word but for white space: the function is rebuilt from a column list."""
    created = Path(_load("c6d9e7b01c93_event_listing.py").__file__).read_text()
    squeeze = lambda sql: "".join(sql.split())  # noqa: E731

    assert squeeze(_migration()._function(_migration()._COLUMNS)) in squeeze(created)


def _projection(published: str | None, outlets: int = 2) -> str:
    return json.dumps({"source_slugs": ["zz_lp_a", "zz_lp_b"][:outlets], "latest_published_at": published})


async def _record(published: str | None, outlets: int = 2) -> str:
    eid = str(uuid.uuid4())
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, sector, regions, projection) "
                "VALUES (:i, 'A record', 's', 'politics', ARRAY['IN'], CAST(:p AS jsonb))"
            ),
            {"i": eid, "p": _projection(published, outlets)},
        )
    return eid


async def test_the_trigger_keeps_the_newest_report_time_through_every_write():
    if not await _db_reachable():
        pytest.skip("no database")
    eid = await _record(_FIRST)
    try:
        async with session_scope() as s:
            assert (await s.execute(_LISTED, {"i": eid})).scalar() == _FIRST
            await s.execute(
                text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :i"),
                {"i": eid, "p": _projection(_LATER)},
            )
            assert (await s.execute(_LISTED, {"i": eid})).scalar() == _LATER
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": eid})


async def test_the_backfill_fills_the_records_that_existed_before_the_column():
    if not await _db_reachable():
        pytest.skip("no database")
    migration = _migration()
    # One outlet: the sweep skips it, so only a batch can have filled it.
    dated, undated = await _record(_FIRST, outlets=1), await _record(None)
    swept = await _record(_FIRST)
    try:
        async with session_scope() as s:  # as before the migration: the column empty
            await s.execute(
                text("UPDATE event_listing SET latest_published_at = NULL WHERE event_id = ANY(CAST(:i AS uuid[]))"),
                {"i": [dated, undated, swept]},
            )
        async with get_engine().connect() as conn:
            conn = await conn.execution_options(isolation_level="AUTOCOMMIT")
            blocks = max(1, -(-((await conn.execute(migration._BLOCK_COUNT)).scalar() + 1) // 3))
            await conn.run_sync(migration.backfill, blocks)
            assert (await conn.execute(_LISTED, {"i": dated})).scalar() == _FIRST
            assert (await conn.execute(_LISTED, {"i": undated})).scalar() is None
            # A value already there is the trigger's, newer than what a batch read: left alone.
            await conn.execute(
                text("UPDATE event_listing SET latest_published_at = :v WHERE event_id = :i"),
                {"v": _LATER, "i": dated},
            )
            await conn.run_sync(migration.backfill, blocks)
            assert (await conn.execute(_LISTED, {"i": dated})).scalar() == _LATER
            # The sweep alone, as for a record the batches never saw.
            await conn.execute(
                text("UPDATE event_listing SET latest_published_at = NULL WHERE event_id = :i"), {"i": swept}
            )
            await conn.execute(migration._MISSED)
            assert (await conn.execute(_LISTED, {"i": swept})).scalar() == _FIRST
            plan = await conn.execute(text(f"EXPLAIN {migration._BATCH.text}"), {"lo": 0, "hi": 1})
            assert "Tid Range Scan on events" in "\n".join(r[0] for r in plan), "a batch reads its blocks only"

    finally:
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM events WHERE id = ANY(CAST(:i AS uuid[]))"), {"i": [dated, undated, swept]}
            )

async def test_a_batch_passes_over_a_row_a_writer_holds_instead_of_waiting_for_it():
    if not await _db_reachable():
        pytest.skip("no database")
    migration = _migration()
    held = await _record(_FIRST, outlets=1)
    try:
        async with session_scope() as s:
            await s.execute(text("UPDATE event_listing SET latest_published_at = NULL WHERE event_id = :i"), {"i": held})
        async with get_engine().connect() as writer, get_engine().connect() as conn:
            await writer.execute(text("SELECT 1 FROM event_listing WHERE event_id = :i FOR UPDATE"), {"i": held})
            conn = await conn.execution_options(isolation_level="AUTOCOMMIT")
            await conn.execute(text("SET lock_timeout = '2s'"))  # a batch that waited would fail here
            try:
                blocks = (await conn.execute(migration._BLOCK_COUNT)).scalar() + 1
                await conn.execute(migration._BATCH, {"lo": 0, "hi": blocks})
            finally:
                await conn.execute(text("RESET lock_timeout"))
            await writer.rollback()
            assert (await conn.execute(_LISTED, {"i": held})).scalar() is None
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": held})


async def test_adding_the_column_waits_out_a_transaction_that_holds_the_table():
    """A pipeline transaction holds the listing past the lock timeout: tried again, not a failed deploy."""
    if not await _db_reachable():
        pytest.skip("no database")
    import asyncio

    migration = _migration()
    async with get_engine().connect() as holder, get_engine().connect() as deploy:
        await holder.execute(text("LOCK TABLE event_listing IN ACCESS SHARE MODE"))

        async def commit_later():
            await asyncio.sleep(0.4)
            await holder.rollback()

        release = asyncio.create_task(commit_later())
        try:
            await deploy.execute(text("SET LOCAL lock_timeout = '200ms'"))
            await deploy.run_sync(migration._add_column)  # the first try times out; a later one gets the table
        finally:
            await release
            await deploy.rollback()


async def test_adding_the_column_gives_up_when_the_table_is_never_free():
    if not await _db_reachable():
        pytest.skip("no database")
    from sqlalchemy.exc import DBAPIError

    migration = _migration()
    async with get_engine().connect() as holder, get_engine().connect() as deploy:
        await holder.execute(text("LOCK TABLE event_listing IN ACCESS SHARE MODE"))
        try:
            await deploy.execute(text("SET LOCAL lock_timeout = '50ms'"))
            with pytest.raises(DBAPIError):
                await deploy.run_sync(migration._add_column)
        finally:
            await holder.rollback()
            await deploy.rollback()
