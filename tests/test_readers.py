"""Reader state is kept only so long (T-035): read marks for READS_RETENTION_DAYS after the
reader last opened the story, a signed-out device reader (and its follows) for
IDLE_DEVICE_READER_DAYS after it was last written to. An account's reader row is never
purged, and deleting an account takes its read marks with it.
"""

import uuid

import pytest
from sqlalchemy import text

from common import readers
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _scalar(sql: str, **params) -> object:
    async with session_scope() as s:
        return (await s.execute(text(sql), params)).scalar()


async def _user() -> uuid.UUID:
    uid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"),
                        {"i": str(uid), "e": f"rd-{uid.hex[:10]}@example.com"})
    return uid


async def _story() -> uuid.UUID:
    sid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids) '
                             "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb)"),
                        {"i": str(sid), "sl": f"rd-{sid.hex[:12]}"})
    return sid


async def _read(user: uuid.UUID, story: uuid.UUID, days_ago: int) -> None:
    async with session_scope() as s:
        await s.execute(text("INSERT INTO reads (user_id, story_id, last_seen_at) "
                             "VALUES (:u, :s, now() - make_interval(days => :d))"),
                        {"u": str(user), "s": str(story), "d": days_ago})


async def _reader(days_idle: int, user: uuid.UUID | None = None) -> uuid.UUID:
    async with session_scope() as s:
        rid = await s.scalar(text("INSERT INTO readers (user_id, token_hash, last_seen_at) "
                                  "VALUES (:u, :h, now() - make_interval(days => :d)) RETURNING id"),
                             {"u": str(user) if user else None, "h": None if user else uuid.uuid4().hex,
                              "d": days_idle})
        await s.execute(text("INSERT INTO follows (reader_id, kind, value) VALUES (:r, 'subject', 'health')"),
                        {"r": str(rid)})
    return rid


async def _purge() -> tuple[int, int]:
    async with session_scope() as s:
        return await readers.purge(s)


async def test_purge_removes_a_read_mark_past_the_retention_and_keeps_one_inside_it():
    # Arrange
    user, old, recent = await _user(), await _story(), await _story()
    await _read(user, old, readers.READS_RETENTION_DAYS + 1)
    await _read(user, recent, readers.READS_RETENTION_DAYS - 1)
    # Act
    await _purge()
    # Assert
    kept = await _scalar("SELECT array_agg(story_id) FROM reads WHERE user_id = :u", u=str(user))
    assert kept == [recent]


async def test_purge_removes_an_idle_device_reader_with_its_follows_and_keeps_a_recent_one():
    # Arrange
    idle = await _reader(readers.IDLE_DEVICE_READER_DAYS + 1)
    recent = await _reader(readers.IDLE_DEVICE_READER_DAYS - 1)
    # Act
    await _purge()
    # Assert
    assert await _scalar("SELECT count(*) FROM readers WHERE id = :r", r=str(idle)) == 0
    assert await _scalar("SELECT count(*) FROM follows WHERE reader_id = :r", r=str(idle)) == 0
    assert await _scalar("SELECT count(*) FROM follows WHERE reader_id = :r", r=str(recent)) == 1


async def test_purge_never_removes_an_accounts_reader_however_old():
    # Arrange
    account = await _reader(readers.IDLE_DEVICE_READER_DAYS * 10, user=await _user())
    # Act
    await _purge()
    # Assert
    assert await _scalar("SELECT count(*) FROM readers WHERE id = :r", r=str(account)) == 1


async def test_deleting_an_account_deletes_its_read_marks():
    # Arrange
    user = await _user()
    await _read(user, await _story(), 1)
    # Act
    async with session_scope() as s:
        await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": str(user)})
    # Assert
    assert await _scalar("SELECT count(*) FROM reads WHERE user_id = :u", u=str(user)) == 0
