"""T-035-b: the migration that drops `watchlist` refuses while a row's account has no reader.

Runs the migration's upgrade() inside one transaction on a stand-in `watchlist` and rolls
back, so the test database's schema is never changed.
"""

import importlib.util
import uuid
from pathlib import Path

import pytest
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import text

from common.db import get_engine

_PATH = Path(__file__).resolve().parent.parent / "db/versions/3a7538dd9a80_drop_watchlist.py"
_spec = importlib.util.spec_from_file_location("drop_watchlist", _PATH)
drop_watchlist = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(drop_watchlist)


def _upgrade(sync_conn) -> None:
    with Operations.context(MigrationContext.configure(sync_conn)):
        drop_watchlist.upgrade()


async def _run(with_orphan: bool) -> bool:
    """Seed one watch with a reader (and, if asked, one without), run upgrade(); True if the table survived."""
    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            await conn.execute(text("DROP TABLE IF EXISTS watchlist"))
            await conn.execute(text("CREATE TABLE watchlist (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL)"))
            uid = uuid.uuid4()
            await conn.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"{uid}@example.invalid"})
            await conn.execute(text("INSERT INTO readers (user_id) VALUES (:i)"), {"i": uid})
            await conn.execute(text("INSERT INTO watchlist (user_id) VALUES (:i)"), {"i": uid})
            if with_orphan:
                await conn.execute(text("INSERT INTO watchlist (user_id) VALUES (:i)"), {"i": uuid.uuid4()})
            if with_orphan:
                with pytest.raises(RuntimeError, match="1 watchlist rows"):
                    await conn.run_sync(_upgrade)
            else:
                await conn.run_sync(_upgrade)
            return await conn.scalar(text("SELECT to_regclass('public.watchlist')")) is not None
        finally:
            await tx.rollback()


async def test_a_watch_whose_account_has_no_reader_stops_the_drop():
    assert await _run(with_orphan=True), "the table must survive a refused upgrade"


async def test_every_watch_with_a_reader_lets_the_drop_run():
    assert not await _run(with_orphan=False)
