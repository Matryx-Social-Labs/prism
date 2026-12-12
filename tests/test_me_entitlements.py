"""What the account may still spend today (T-035 phase 3): GET /api/v1/me/entitlements.

Drives the real app over ASGI against the workspace test database. Pinned: the figures
are the ones the gates themselves count (common/quota.py), a day old no longer counts,
Plus is not metered on lenses, and the answer is one reader's: 401 signed out, never cached.
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import text

from common import quota
from common.db import session_scope
from tests.test_me_profile import _account, _as

pytestmark = pytest.mark.asyncio(loop_scope="session")

ENTITLEMENTS = "/api/v1/me/entitlements"


async def _spend(uid: uuid.UUID, lens_reads: int = 0, questions: int = 0, age: str = "1 hour") -> None:
    """`lens_reads` lenses opened and `questions` asked (each with its answer) by this account, `age` ago."""
    async with session_scope() as s:
        eid = uuid.uuid4()
        await s.execute(text("INSERT INTO events (id, title, summary, sector) VALUES (:i, 'Entitlements record', 's', 'business')"),
                        {"i": eid})
        for n in range(lens_reads):
            await s.execute(text("INSERT INTO lens_unlocks (id, user_id, event_id, lens, created_at) "
                                 f"VALUES (gen_random_uuid(), :u, :e, :l, now() - interval '{age}')"),
                            {"u": uid, "e": eid, "l": f"lens-{n}"})
        if questions:
            sid = uuid.uuid4()
            await s.execute(text("INSERT INTO agent_sessions (id, user_ref, event_id) VALUES (:i, :u, :e)"),
                            {"i": sid, "u": str(uid), "e": eid})
            for role in ("user", "assistant"):
                for _ in range(questions):
                    await s.execute(text("INSERT INTO agent_messages (id, session_id, role, content, created_at) "
                                         f"VALUES (gen_random_uuid(), :s, :r, 'x', now() - interval '{age}')"),
                                    {"s": sid, "r": role})


async def _plus(uid: uuid.UUID) -> None:
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO subscriptions (id, user_id, provider, plan, status, price_paise, current_period_end) "
                 "VALUES (gen_random_uuid(), :u, 'razorpay', 'plus_yearly', 'active', 149900, :e)"),
            {"u": uid, "e": datetime.now(UTC) + timedelta(days=300)},
        )


async def test_a_fresh_free_account_has_its_whole_allowance():
    # Arrange
    _, bearer = await _account()

    # Act
    async with _as(bearer) as c:
        r = await c.get(ENTITLEMENTS)

    # Assert
    assert r.status_code == 200, r.text
    assert r.json() == {
        "plan": "free",
        "window_hours": 24,
        "lens_reads": {"used": 0, "limit": quota.USER_LENS_PER_DAY, "remaining": quota.USER_LENS_PER_DAY},
        "ask": {"used": 0, "limit": quota.USER_ASK_PER_DAY, "remaining": quota.USER_ASK_PER_DAY},
    }


async def test_what_was_spent_today_is_counted_as_the_gates_count_it():
    """A question is one row of role 'user', not its answer too; a lens read is one unlock."""
    # Arrange
    uid, bearer = await _account()
    await _spend(uid, lens_reads=3, questions=2)

    # Act
    async with _as(bearer) as c:
        body = (await c.get(ENTITLEMENTS)).json()

    # Assert
    assert body["lens_reads"] == {"used": 3, "limit": quota.USER_LENS_PER_DAY, "remaining": quota.USER_LENS_PER_DAY - 3}
    assert body["ask"] == {"used": 2, "limit": quota.USER_ASK_PER_DAY, "remaining": quota.USER_ASK_PER_DAY - 2}


async def test_spending_older_than_a_day_and_another_accounts_do_not_count():
    # Arrange
    uid, bearer = await _account()
    other, _ = await _account()
    await _spend(uid, lens_reads=4, questions=4, age="25 hours")
    await _spend(other, lens_reads=2, questions=2)

    # Act
    async with _as(bearer) as c:
        body = (await c.get(ENTITLEMENTS)).json()

    # Assert
    assert (body["lens_reads"]["used"], body["ask"]["used"]) == (0, 0)


async def test_remaining_never_goes_below_zero():
    """The lens gate counts after the claim, so simultaneous opens can pass the cap."""
    # Arrange
    uid, bearer = await _account()
    await _spend(uid, lens_reads=quota.USER_LENS_PER_DAY + 2)

    # Act
    async with _as(bearer) as c:
        lens = (await c.get(ENTITLEMENTS)).json()["lens_reads"]

    # Assert
    assert (lens["used"], lens["remaining"]) == (quota.USER_LENS_PER_DAY + 2, 0)


async def test_plus_is_not_metered_on_lenses_and_has_the_plus_ask_cap():
    """Plus opens every lens without an unlock row, so a count would be a made-up number: null."""
    # Arrange
    uid, bearer = await _account()
    await _spend(uid, lens_reads=2, questions=5)  # the unlocks date from before the subscription
    await _plus(uid)

    # Act
    async with _as(bearer) as c:
        body = (await c.get(ENTITLEMENTS)).json()

    # Assert
    assert body["plan"] == "plus"
    assert body["lens_reads"] == {"used": None, "limit": None, "remaining": None}
    assert body["ask"] == {"used": 5, "limit": quota.PLUS_ASK_PER_DAY, "remaining": quota.PLUS_ASK_PER_DAY - 5}


async def test_signed_out_is_401_and_no_answer_is_ever_cached():
    # Arrange
    _, bearer = await _account()

    # Act
    async with _as(bearer) as c:
        mine = await c.get(ENTITLEMENTS)
    async with _as("not-a-session") as c:
        nobody = await c.get(ENTITLEMENTS)

    # Assert
    assert nobody.status_code == 401
    assert mine.headers["cache-control"] == nobody.headers["cache-control"] == "private, no-store"
