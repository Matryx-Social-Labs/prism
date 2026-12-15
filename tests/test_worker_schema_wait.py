"""The worker waits for the schema it names (the API migrates before or at its boot, the
worker may start first), and exits for a platform restart if it never arrives."""

import asyncio
import uuid

import pytest
from sqlalchemy import text

from common.db import session_scope
from tests.test_verified_tier import _db_reachable
from worker import __main__ as worker_main

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _ddl(sql: str) -> None:
    async with session_scope() as s:
        await s.execute(text(sql))


async def test_the_worker_waits_for_a_column_and_proceeds_once_it_exists():
    if not await _db_reachable():
        pytest.skip("no database")
    table = f"t011_probe_{uuid.uuid4().hex[:8]}"
    await _ddl(f"CREATE TABLE {table} (id int)")
    try:
        wait = asyncio.create_task(worker_main.wait_for_schema(table, "late", wait_s=5, poll_s=0.02))
        await asyncio.sleep(0.2)
        assert not wait.done(), "started before the column existed"
        await _ddl(f"ALTER TABLE {table} ADD COLUMN late int")
        await asyncio.wait_for(wait, 2)
    finally:
        await _ddl(f"DROP TABLE IF EXISTS {table}")


async def test_the_worker_exits_non_zero_when_the_column_never_arrives():
    if not await _db_reachable():
        pytest.skip("no database")
    with pytest.raises(SystemExit) as exited:
        await asyncio.wait_for(worker_main.wait_for_schema("stories", "never_added", wait_s=0.1, poll_s=0.02), 2)
    assert exited.value.code == 1


def test_the_worker_waits_for_the_newest_table_it_writes():
    """The notify tick writes notification_log (T-036), the newest thing the worker
    names; migrations apply in order, so waiting for it also waits for the registry
    columns (sources.enabled) the collector selects, without which every raw item
    dead-letters on UndefinedColumn."""
    assert worker_main.SCHEMA_COLUMN == ("notification_log", "dedupe")
