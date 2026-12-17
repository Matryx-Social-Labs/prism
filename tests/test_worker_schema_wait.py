"""The worker waits for the schema it names (the API migrates in its pre-deploy step, the
worker may start first), and exits for a platform restart if it never arrives."""

import asyncio
import re
import uuid
from pathlib import Path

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


def test_the_worker_waits_for_the_newest_column_it_names():
    """Every ORM read of an article names articles.origin_id (T-014, 3b8e6d1f0a27), the
    newest column the worker names; migrations apply in order, so waiting for it also
    waits for everything older (notification_log, sources.enabled), without which the
    stages fail on UndefinedColumn."""
    assert worker_main.SCHEMA_COLUMN == ("articles", "origin_id")


def test_the_waited_column_is_one_the_head_migration_adds():
    # shortcut: fires only when the head migration adds a column; one that adds a column the worker
    # never names fails here and needs an explicit exemption (its revision id) in this test.
    texts, downs = {}, set()
    for path in (Path(__file__).parents[1] / "db" / "versions").glob("*.py"):
        text_ = path.read_text()
        ids = dict(re.findall(r"^(revision|down_revision)\b[^=]*=\s*['\"](\w+)['\"]", text_, re.M))
        texts[ids["revision"]] = text_
        downs.add(ids.get("down_revision"))
    (head,) = set(texts) - downs
    if re.search(r"add column|add_column", texts[head], re.I):
        table, column = worker_main.SCHEMA_COLUMN
        assert table in texts[head] and column in texts[head], f"head {head} adds a column the wait skips"
