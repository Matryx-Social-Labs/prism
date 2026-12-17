"""T-091-c: the per-request reads behind /trending and the archive go through an index, never
a walk of the `stories` or `articles` heap. Production (2026-12-17): `stories` has 152k rows of
which 3 are active, and the /trending list's pin clause made it a parallel seq scan per request;
the day page and the archive index aggregated every article."""

import datetime as dt

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.queries import hubs
from api.queries.stories import listed_stories
from common.db import session_scope
from common.stories import listed_sql


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


class _Recorder:
    """A session that runs every statement and keeps the last: the query function's own."""

    def __init__(self, s) -> None:
        self.s, self.last = s, None

    async def execute(self, stmt, params=None):
        self.last = (stmt, params or {})
        return await self.s.execute(stmt, params or {})


async def _plan_of(call, without: tuple[str, ...] = ()) -> str:
    """The plan of the statement `call(db)` runs, with seq scans priced out: a test database's
    few rows make a heap walk the cheapest plan whatever the statement, so only a statement no
    index can serve still names one. The indexes in `without` are dropped for the plan, inside
    the transaction, which is rolled back."""
    async with session_scope() as s:
        db = _Recorder(s)
        await call(db)
        stmt, params = db.last
        try:
            for index in without:
                await s.execute(text(f"DROP INDEX {index}"))
            await s.execute(text("SET LOCAL enable_seqscan = off"))
            return "\n".join(r[0] for r in await s.execute(text(f"EXPLAIN {stmt.text}"), params))
        finally:
            await s.rollback()


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize(
    ("status", "pinned", "listed"),
    [
        ("active", None, True),
        ("dormant", None, False),
        ("dormant", "future", True),
        ("dormant", "past", False),
        ("shadow", "future", False),
        ("active", "past", True),
        ("shadow", None, False),
    ],
)
async def test_the_listed_rule_is_true_or_false_never_null(status, pinned, listed):
    """refresh_summaries clears the summary of `NOT listed_sql`: a NULL would leave a row in neither set."""
    if not await _db_reachable():
        pytest.skip("no database")
    at = {
        None: None,
        "future": dt.datetime.now(dt.UTC) + dt.timedelta(hours=1),
        "past": dt.datetime.now(dt.UTC) - dt.timedelta(hours=1),
    }[pinned]
    async with session_scope() as s:
        got = await s.scalar(
            text(
                f"SELECT {listed_sql('x')} FROM (SELECT CAST(:st AS text) AS status, CAST(:p AS timestamptz) AS "
                "pinned_until, CAST(NULL AS uuid) AS merged_into, gen_random_uuid() AS anchor_event_id) x"
            ),
            {"st": status, "p": at},
        )
    assert got is listed


@pytest.mark.asyncio(loop_scope="session")
async def test_the_trending_list_reads_stories_by_index():
    if not await _db_reachable():
        pytest.skip("no database")
    # On production the list's other clauses select nearly every story (148k unmerged and
    # anchored of 152k); on a test database's few rows their indexes look selective. Without
    # them, only the listed rule itself can pick the rows: status by ix_stories_status_velocity,
    # the pin by ix_stories_pinned_until.
    plan = await _plan_of(
        lambda db: listed_stories(db, None, None, None, 20),
        without=("ix_stories_merged_into", "ix_stories_anchor_event"),
    )
    lines = [ln.strip().removeprefix("->").strip() for ln in plan.splitlines()]
    # The list's own read (alias st), not a subplan's; the first condition under it is its own.
    scan = next((i for i, ln in enumerate(lines) if " on stories st " in ln), None)
    assert scan is not None, plan
    cond = next(
        (ln for ln in lines[scan + 1 :] if ln.startswith(("Index Cond", "Recheck Cond"))), ""
    )
    assert "pinned_until" in cond and "status" in cond, plan


@pytest.mark.asyncio(loop_scope="session")
async def test_the_archive_day_reads_articles_by_index():
    if not await _db_reachable():
        pytest.skip("no database")
    end = dt.datetime.now(dt.UTC)
    plan = await _plan_of(lambda db: hubs.reading_window(db, end - dt.timedelta(days=1), end))
    assert "Seq Scan on articles" not in plan, plan


@pytest.mark.asyncio(loop_scope="session")
async def test_the_archive_index_reads_articles_by_index():
    if not await _db_reachable():
        pytest.skip("no database")
    plan = await _plan_of(hubs.read_days)
    assert "Seq Scan on articles" not in plan, plan
