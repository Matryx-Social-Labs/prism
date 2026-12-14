"""T-035-d: a follow left on a folded entity or an absorbed story is moved to the survivor.

The fold and the absorb move the follows they can see. A follow inserted while one of
them commits, or made before the fold learned to move follows, stays on a row no page
shows. `sweep_follows` is what finds those afterwards.
"""

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common.db import session_scope
from correlation.stories import sweep_follows

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _reader(s) -> uuid.UUID:
    return await s.scalar(text("INSERT INTO readers (token_hash) VALUES (:h) RETURNING id"), {"h": uuid.uuid4().hex})


async def _entity(s, merged_into: uuid.UUID | None = None) -> uuid.UUID:
    eid = uuid.uuid4()
    await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, 'X', 'person')"),
                    {"i": str(eid), "s": f"sw-{eid.hex[:12]}"})
    await _point(s, "entities", eid, merged_into)
    return eid


async def _story(s, merged_into: uuid.UUID | None = None) -> uuid.UUID:
    sid = uuid.uuid4()
    await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, status) '
                         "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb, 'active')"),
                    {"i": str(sid), "sl": f"sw-{sid.hex[:12]}"})
    await _point(s, "stories", sid, merged_into)
    return sid


async def _point(s, table: str, row: uuid.UUID, at: uuid.UUID | None) -> None:
    if at:
        await s.execute(text(f"UPDATE {table} SET merged_into = :m WHERE id = :i"), {"m": str(at), "i": str(row)})


async def _follow(s, reader: uuid.UUID, kind: str, value: uuid.UUID, alerts: bool = False) -> None:
    await s.execute(text("INSERT INTO follows (reader_id, kind, value, alerts) VALUES (:r, :k, :v, :a)"),
                    {"r": str(reader), "k": kind, "v": str(value), "a": alerts})


async def _follows(s, *readers: uuid.UUID) -> list[tuple]:
    rows = (await s.execute(text("SELECT reader_id, kind, value, alerts FROM follows WHERE reader_id = ANY(:r)"),
                            {"r": list(readers)})).all()
    return sorted(tuple(r) for r in rows)


async def test_a_stranded_follow_moves_to_the_last_survivor_of_a_chain_of_folds():
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        # Arrange: first -> middle -> last, and one absorbed story
        before = await sweep_follows(s, apply=False)
        last = await _entity(s)
        middle = await _entity(s, merged_into=last)
        first = await _entity(s, merged_into=middle)
        survivor = await _story(s)
        absorbed = await _story(s, merged_into=survivor)
        one, every, other = [await _reader(s) for _ in range(3)]
        await _follow(s, one, "entity", first)
        await _follow(s, one, "story", absorbed, alerts=True)
        await _follow(s, every, "entity", first, alerts=True)
        await _follow(s, every, "entity", middle)
        await _follow(s, every, "entity", last)
        await _follow(s, other, "entity", last)
        await _follow(s, other, "story", survivor)

        # Act
        seen = await sweep_follows(s, apply=False)
        untouched = await _follows(s, one)
        moved = await sweep_follows(s, apply=True)
        after = await sweep_follows(s, apply=False)

        # Assert
        stranded = {"entity": before["entity"] + 3, "story": before["story"] + 1}
        assert seen == stranded
        assert untouched == sorted([(one, "entity", str(first), False), (one, "story", str(absorbed), True)])
        assert moved == stranded
        assert after == {"entity": 0, "story": 0}
        assert await _follows(s, one, every, other) == sorted([
            (one, "entity", str(last), False), (one, "story", str(survivor), True),
            (every, "entity", str(last), True),  # three follows are one; alerts on because one had them on
            (other, "entity", str(last), False), (other, "story", str(survivor), False),
        ])
        await s.rollback()


async def test_a_follow_on_a_fold_that_never_ends_is_left_where_it_is():
    """A cycle has no survivor. The follow is counted, never deleted."""
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        # Arrange
        a = await _entity(s)
        b = await _entity(s, merged_into=a)
        await _point(s, "entities", a, b)
        reader = await _reader(s)
        await _follow(s, reader, "entity", a)
        before = (await sweep_follows(s, apply=False))["entity"]

        # Act
        moved = await sweep_follows(s, apply=True)

        # Assert
        assert moved["entity"] == before - 1
        assert await _follows(s, reader) == [(reader, "entity", str(a), False)]
        await s.rollback()


@pytest.mark.parametrize("fails", [False, True])
async def test_the_worker_sweeps_on_its_tick_and_a_failing_sweep_stops_nothing(monkeypatch, fails):
    import asyncio
    from contextlib import asynccontextmanager

    from structlog.testing import capture_logs

    from common import db
    from common.config import get_settings
    from correlation import heat, stories
    from worker import __main__ as worker_main

    applied: list[bool] = []

    @asynccontextmanager
    async def scope(statement_timeout=None):
        yield None

    async def breaking(session):  # the second tick's ends the loop
        breaking.calls += 1
        if breaking.calls == 2:
            raise asyncio.CancelledError

    breaking.calls = 0

    async def sweep(session, *, apply):
        applied.append(apply)
        if fails:
            raise RuntimeError("boom")
        return {"entity": 2, "story": 0}

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(heat, "mark_breaking", breaking)
    monkeypatch.setattr(stories, "sweep_follows", sweep)
    monkeypatch.setattr(get_settings(), "prism_stories", "off")  # follows do not wait for live stories
    monkeypatch.setattr(worker_main, "TRENDING_INTERVAL_S", 0)

    # Act
    with capture_logs() as logs, pytest.raises(asyncio.CancelledError):
        await worker_main._trending_reconciler()

    # Assert
    assert applied == [True]
    said = [(x["event"], x.get("entity"), x.get("story")) for x in logs if x["event"].startswith("follows_")]
    assert said == ([("follows_sweep_error", None, None)] if fails else [("follows_swept", 2, 0)])
