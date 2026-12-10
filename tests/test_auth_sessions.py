"""Device sessions: sliding expiry, the touch throttle, per-user device scoping,
and listing/revoking a reader's own sessions (T-034).

Runs the logic layer (common/auth.py) against the test database, like test_auth.py.
"""

import uuid
from collections.abc import AsyncIterator
from datetime import timedelta

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common import auth
from common.config import get_settings
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")

PHONE = auth.Device(id="device-a", platform="ios", app_version="1.0.0")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


@pytest_asyncio.fixture(loop_scope="session")
async def users() -> AsyncIterator[list[uuid.UUID]]:
    """Two fresh users; their sessions and rows are removed afterwards."""
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    ids = [uuid.uuid4(), uuid.uuid4()]
    async with session_scope() as s:
        for uid in ids:
            await s.execute(
                text("INSERT INTO users (id, email) VALUES (:i, :e)"),
                {"i": str(uid), "e": f"sess-{uid}@example.test"},
            )
    yield ids
    async with session_scope() as s:
        await s.execute(text("DELETE FROM sessions WHERE user_id = ANY(:ids)"), {"ids": ids})
        await s.execute(text("DELETE FROM users WHERE id = ANY(:ids)"), {"ids": ids})


async def _set(token: str, **fields: object) -> None:
    """Move a session's clock: each field is a timedelta offset from now(), or None."""
    sets = ", ".join(f"{k} = NULL" if v is None else f"{k} = now() + :{k}" for k, v in fields.items())
    params = {k: v for k, v in fields.items() if v is not None}
    async with session_scope() as s:
        await s.execute(text(f"UPDATE sessions SET {sets} WHERE token_hash = :h"), {**params, "h": auth._hash(token)})


async def _row(token: str):
    async with session_scope() as s:
        return (
            await s.execute(
                text("SELECT expires_at, last_seen_at, now() AS now FROM sessions WHERE token_hash = :h"),
                {"h": auth._hash(token)},
            )
        ).one_or_none()


async def _create(user_id: uuid.UUID, device: auth.Device | None = None) -> str:
    async with session_scope() as s:
        return await auth.create_session(s, user_id, device)


async def _resolve(token: str) -> uuid.UUID | None:
    async with session_scope() as s:
        return await auth.resolve_session(s, token)


async def test_resolve_slides_a_device_sessions_expiry_once_the_touch_interval_has_passed(users):
    token = await _create(users[0], PHONE)
    await _set(token, expires_at=timedelta(days=1), last_seen_at=timedelta(hours=-2))

    assert await _resolve(token) == users[0]

    row = await _row(token)
    assert row.expires_at > row.now + timedelta(days=get_settings().prism_session_ttl_days, minutes=-1)
    assert row.now - row.last_seen_at < timedelta(minutes=1)


async def test_a_web_session_gets_last_seen_but_its_expiry_does_not_move(users):
    token = await _create(users[0])
    await _set(token, expires_at=timedelta(days=1), last_seen_at=None)

    assert await _resolve(token) == users[0]

    row = await _row(token)
    assert row.last_seen_at is not None
    assert row.expires_at < row.now + timedelta(days=2)


async def test_resolve_does_not_write_inside_the_touch_interval(users):
    token = await _create(users[0], PHONE)
    await _set(token, expires_at=timedelta(days=1), last_seen_at=timedelta(minutes=-10))
    before = await _row(token)

    assert await _resolve(token) == users[0]

    after = await _row(token)
    assert (after.expires_at, after.last_seen_at) == (before.expires_at, before.last_seen_at)


async def _tuple(token: str):
    """xmax keeps a FOR UPDATE locker's id after it commits; ctid moves on any write."""
    async with session_scope() as s:
        return (
            await s.execute(text("SELECT xmax::text, ctid::text FROM sessions WHERE token_hash = :h"),
                            {"h": auth._hash(token)})
        ).one()


async def test_resolve_inside_the_touch_interval_takes_no_row_lock(users):
    token = await _create(users[0], PHONE)
    await _set(token, expires_at=timedelta(days=1), last_seen_at=timedelta(minutes=-10))
    # The plan a full table gets (token_hash index first): on a near-empty table the planner
    # filters the outer scan first, finds nothing stale, and never reaches the lock at all.
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sessions (id, user_id, token_hash, expires_at) SELECT gen_random_uuid(), :u, "
                 "md5(random()::text || g), now() + interval '1 day' FROM generate_series(1, 1000) g"),
            {"u": str(users[1])},
        )
        await s.execute(text("ANALYZE sessions"))
    before = await _tuple(token)

    async with session_scope() as s:
        assert await auth.resolve_session(s, token) == users[0]
        # A row lock (or any write) assigns this transaction an id; a plain read does not.
        assert (await s.execute(text("SELECT pg_current_xact_id_if_assigned()"))).scalar_one() is None

    assert await _tuple(token) == before


async def test_a_session_another_transaction_has_locked_still_resolves(users):
    token = await _create(users[0], PHONE)
    await _set(token, expires_at=timedelta(days=1), last_seen_at=timedelta(hours=-2))

    async with session_scope() as holder:
        await holder.execute(text("SELECT 1 FROM sessions WHERE token_hash = :h FOR UPDATE"), {"h": auth._hash(token)})
        async with session_scope() as s:
            await s.execute(text("SET LOCAL lock_timeout = '2s'"))  # a wait fails here rather than hangs
            assert await auth.resolve_session(s, token) == users[0]


async def test_an_expired_session_is_not_revived_by_the_sliding_update(users):
    token = await _create(users[0], PHONE)
    await _set(token, expires_at=timedelta(seconds=-1), last_seen_at=None)

    assert await _resolve(token) is None

    row = await _row(token)
    assert row.expires_at < row.now
    assert row.last_seen_at is None


async def test_a_revoked_token_is_refused_at_once(users):
    token = await _create(users[0], PHONE)
    async with session_scope() as s:
        assert await auth.revoke_session(s, token) is True

    assert await _resolve(token) is None


async def test_sign_in_with_a_device_id_another_user_holds_leaves_their_session_alive(users):
    theirs = await _create(users[1], PHONE)

    await _create(users[0], PHONE)

    assert await _resolve(theirs) == users[1]


async def test_signing_in_again_on_the_same_device_id_replaces_that_users_earlier_row_whatever_the_platform(users):
    first = await _create(users[0], PHONE)

    second = await _create(users[0], auth.Device(id=PHONE.id, platform="android", app_version="2.0"))

    assert await _resolve(first) is None
    assert await _resolve(second) == users[0]
    async with session_scope() as s:
        count = (
            await s.execute(text("SELECT count(*) FROM sessions WHERE user_id = :u"), {"u": str(users[0])})
        ).scalar_one()
    assert count == 1


async def test_list_shows_only_my_live_sessions_and_marks_the_current_one(users):
    current = await _create(users[0], PHONE)
    await _create(users[0])  # a web session: listed, not current
    expired = await _create(users[0], auth.Device(id="device-b", platform="android", app_version="0.9"))
    await _set(expired, expires_at=timedelta(seconds=-1))
    await _create(users[1], PHONE)

    async with session_scope() as s:
        rows = await auth.list_sessions(s, users[0], current)

    assert len(rows) == 2
    assert [r["current"] for r in rows].count(True) == 1
    mine = next(r for r in rows if r["current"])
    assert (mine["platform"], mine["app_version"]) == ("ios", "1.0.0")
    assert {"id", "platform", "app_version", "last_seen_at", "created_at", "current"} <= set(mine)
    assert rows[0]["created_at"] >= rows[1]["created_at"]


async def test_revoke_session_id_with_another_users_id_returns_false_and_their_row_survives(users):
    theirs = await _create(users[1], PHONE)
    async with session_scope() as s:
        (their_row,) = await auth.list_sessions(s, users[1], theirs)

    async with session_scope() as s:
        assert await auth.revoke_session_id(s, users[0], their_row["id"]) is False

    assert await _resolve(theirs) == users[1]
    async with session_scope() as s:
        assert await auth.revoke_session_id(s, users[1], their_row["id"]) is True
    assert await _resolve(theirs) is None


async def test_revoke_other_sessions_keeps_the_current_one(users):
    current = await _create(users[0], PHONE)
    stale = await _create(users[0])
    bystander = await _create(users[1])

    async with session_scope() as s:
        assert await auth.revoke_other_sessions(s, users[0], current) == 1

    assert await _resolve(current) == users[0]
    assert await _resolve(stale) is None
    assert await _resolve(bystander) == users[1]
