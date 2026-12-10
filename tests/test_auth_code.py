"""The emailed sign-in code (T-034 phase 2): it rides on the magic link's row, so
spending either spends both; guesses are capped per code and per email per hour,
and only the newest request's code is ever checked.

Runs the logic layer (common/auth.py) against the test database, like test_auth_sessions.py.
"""

import asyncio
import uuid
from collections.abc import AsyncIterator
from datetime import timedelta

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common import auth
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")

CODE = "123456"
WRONG = "000000"


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


@pytest_asyncio.fixture(loop_scope="session")
async def emails() -> AsyncIterator[list[str]]:
    """Two fresh addresses; their tokens and any account are removed afterwards."""
    if not await _db_reachable():
        pytest.skip("no database — run `docker compose up -d postgres`")
    addrs = [f"code-{uuid.uuid4()}@example.test" for _ in range(2)]
    yield addrs
    async with session_scope() as s:
        await s.execute(text("DELETE FROM auth_tokens WHERE email = ANY(:e)"), {"e": addrs})
        await s.execute(text("DELETE FROM users WHERE email = ANY(:e)"), {"e": addrs})


async def _request(email: str, code: str | None = CODE) -> str:
    async with session_scope() as s:
        return await auth.request_magic_link(s, email, code=code)


async def _verify(email: str, code: str) -> str | None:
    async with session_scope() as s:
        return await auth.verify_code(s, email, code)


async def _consume(raw: str) -> str | None:
    async with session_scope() as s:
        return await auth.consume_magic_token(s, raw)


async def _age(email: str, by: timedelta) -> None:
    """Move every row of `email` into the past, past the request cooldown."""
    async with session_scope() as s:
        await s.execute(
            text("UPDATE auth_tokens SET created_at = created_at - CAST(:d AS interval) WHERE email = :e"), {"d": by, "e": email}
        )


async def _attempts(email: str) -> list[int]:
    async with session_scope() as s:
        rows = await s.execute(
            text("SELECT attempts FROM auth_tokens WHERE email = :e ORDER BY created_at"), {"e": email}
        )
        return [r[0] for r in rows]


async def _guess_wrong(email: str, times: int) -> None:
    for _ in range(times):
        assert await _verify(email, WRONG) is None


async def test_the_right_code_signs_in_and_returns_the_email(emails):
    await _request(emails[0])
    assert await _verify(emails[0], CODE) == emails[0]


async def test_the_email_is_normalised_on_request_and_on_verify(emails):
    await _request(emails[0].upper() + " ")
    assert await _verify(" " + emails[0].upper(), CODE) == emails[0]


async def test_a_sixth_guess_fails_even_with_the_right_code(emails):
    await _request(emails[0])
    await _guess_wrong(emails[0], 5)
    assert await _verify(emails[0], CODE) is None
    assert await _attempts(emails[0]) == [5]


async def test_a_used_code_cannot_be_replayed(emails):
    await _request(emails[0])
    assert await _verify(emails[0], CODE) == emails[0]
    assert await _verify(emails[0], CODE) is None


async def test_a_code_for_one_email_fails_with_another(emails):
    await _request(emails[0], code=CODE)
    await _request(emails[1], code="654321")
    assert await _verify(emails[1], CODE) is None
    assert await _verify(emails[0], CODE) == emails[0]


async def test_an_unknown_email_gets_the_same_none_as_a_wrong_code(emails):
    await _request(emails[0])
    assert await _verify(emails[1], CODE) is None
    assert await _verify(emails[0], WRONG) is None


async def test_the_hourly_guess_cap_is_not_reset_by_a_new_request(emails):
    email = emails[0]
    await _request(email, code="111111")
    await _guess_wrong(email, 5)
    await _age(email, timedelta(minutes=10))
    await _request(email, code="222222")
    await _guess_wrong(email, 5)
    await _age(email, timedelta(minutes=10))
    await _request(email, code=CODE)
    # the newest code is untouched (0 attempts) but the email has spent 10 this hour
    assert await _verify(email, CODE) is None
    assert await _attempts(email) == [5, 5, 0]


async def test_guesses_older_than_an_hour_do_not_count(emails):
    email = emails[0]
    await _request(email, code="111111")
    await _guess_wrong(email, 5)
    await _age(email, timedelta(minutes=10))
    await _request(email, code="222222")
    await _guess_wrong(email, 5)
    await _age(email, timedelta(minutes=61))
    await _request(email, code=CODE)
    assert await _verify(email, CODE) == email


async def test_the_hourly_send_cap_refuses_the_eleventh_request(emails):
    email = emails[0]
    for _ in range(auth.CODE_SENDS_PER_HOUR - 1):
        await _request(email)
        await _age(email, timedelta(minutes=1))
    await _request(email)  # the tenth is still sent
    await _age(email, timedelta(minutes=1))
    with pytest.raises(auth.RateLimited):
        await _request(email)


async def test_the_send_cap_counts_only_the_last_hour(emails):
    email = emails[0]
    for _ in range(auth.CODE_SENDS_PER_HOUR):
        await _request(email)
        await _age(email, timedelta(minutes=1))
    await _age(email, timedelta(minutes=60))
    await _request(email)


async def test_the_link_still_works_after_the_code_is_exhausted(emails):
    raw = await _request(emails[0])
    await _guess_wrong(emails[0], 5)
    assert await _consume(raw) == emails[0]


async def test_the_code_is_dead_after_the_link_is_used(emails):
    raw = await _request(emails[0])
    assert await _consume(raw) == emails[0]
    assert await _verify(emails[0], CODE) is None


async def test_the_link_is_dead_after_the_code_is_used(emails):
    raw = await _request(emails[0])
    assert await _verify(emails[0], CODE) == emails[0]
    assert await _consume(raw) is None


async def test_an_earlier_code_is_dead_after_a_new_request(emails):
    email = emails[0]
    await _request(email, code="111111")
    await _age(email, timedelta(minutes=1))
    await _request(email, code="222222")
    assert await _verify(email, "111111") is None
    assert await _verify(email, "222222") == email


async def test_a_row_without_a_code_never_matches_and_is_never_counted(emails):
    raw = await _request(emails[0], code=None)
    assert await _verify(emails[0], CODE) is None
    assert await _attempts(emails[0]) == [0]
    assert await _consume(raw) == emails[0]


async def test_an_expired_code_fails(emails):
    await _request(emails[0])
    async with session_scope() as s:
        await s.execute(
            text("UPDATE auth_tokens SET expires_at = now() - interval '1 minute' WHERE email = :e"),
            {"e": emails[0]},
        )
    assert await _verify(emails[0], CODE) is None


async def test_a_wrong_guess_is_counted_even_when_the_request_rolls_back(emails):
    """The route answers a wrong guess with a 401, and get_db rolls back on any
    exception: the attempt must already be committed by then."""
    await _request(emails[0])
    with pytest.raises(RuntimeError):
        async with session_scope() as s:
            assert await auth.verify_code(s, emails[0], WRONG) is None
            raise RuntimeError("401")
    assert await _attempts(emails[0]) == [1]


async def test_the_statement_timeout_survives_a_wrong_guess(emails):
    await _request(emails[0])
    async with session_scope() as s:
        await s.execute(text("SET LOCAL statement_timeout = '7s'"))
        assert await auth.verify_code(s, emails[0], WRONG) is None
        assert (await s.execute(text("SELECT current_setting('statement_timeout')"))).scalar() == "7s"


async def test_concurrent_requests_for_one_email_send_one_code(emails):
    # The first request holds its transaction open (as the route does across the send);
    # a second one on another connection is turned away at once — not queued on a
    # pooled connection, and not counting zero rows and inserting a second code.
    async with session_scope() as first:
        await auth.request_magic_link(first, emails[0], code=CODE)
        with pytest.raises(auth.RateLimited):
            await asyncio.wait_for(_request(emails[0]), timeout=1)
    assert len(await _attempts(emails[0])) == 1


async def test_the_daily_guess_cap_refuses_the_right_code_and_spares_the_link(emails):
    email = emails[0]
    for n in range(auth.CODE_ATTEMPTS_PER_DAY // auth.CODE_ATTEMPTS_PER_CODE):
        await _request(email, code=f"11111{n}")
        await _guess_wrong(email, auth.CODE_ATTEMPTS_PER_CODE)
        await _age(email, timedelta(minutes=61))  # out of the hourly window
    raw = await _request(email, code=CODE)
    assert await _verify(email, CODE) is None
    assert await _consume(raw) == email


async def test_a_guess_whose_row_was_spent_meanwhile_is_still_counted(emails, monkeypatch):
    # The link spent between the attempt and the consume: verify_code returns None and
    # must commit the attempt, or the route's rollback refunds it.
    await _request(emails[0])
    with pytest.raises(RuntimeError):
        async with session_scope() as s:
            execute = s.execute

            async def _spend_first(stmt, *args, **kw):
                if "SET consumed_at" in str(stmt):
                    await execute(text("UPDATE auth_tokens SET consumed_at = now() WHERE email = :e"), {"e": emails[0]})
                return await execute(stmt, *args, **kw)

            monkeypatch.setattr(s, "execute", _spend_first)
            assert await auth.verify_code(s, emails[0], CODE) is None
            raise RuntimeError("401")
    assert await _attempts(emails[0]) == [1]


async def test_concurrent_guesses_cannot_pass_the_per_code_cap(emails):
    await _request(emails[0])
    results = await asyncio.gather(*(_verify(emails[0], WRONG) for _ in range(8)))
    assert results == [None] * 8
    assert await _attempts(emails[0]) == [auth.CODE_ATTEMPTS_PER_CODE]


async def test_a_guess_behind_one_in_flight_still_sees_the_hourly_cap(emails, monkeypatch):
    # 9 of the hour's 10 spent on earlier codes. The newest row's lock alone would let a
    # second guess wait, re-check only that row, and count an 11th: the per-email lock
    # makes it wait before it reads the sum.
    email = emails[0]
    await _request(email, code="111111")
    await _guess_wrong(email, 5)
    await _age(email, timedelta(minutes=1))
    await _request(email, code="222222")
    await _guess_wrong(email, 4)
    await _age(email, timedelta(minutes=1))
    await _request(email, code=CODE)
    paused, release = asyncio.Event(), asyncio.Event()

    async def _first() -> str | None:
        async with session_scope() as s:
            execute = s.execute

            async def _pause_after_the_attempt(stmt, *args, **kw):
                result = await execute(stmt, *args, **kw)
                if "SET attempts" in str(stmt):
                    paused.set()
                    await release.wait()
                return result

            monkeypatch.setattr(s, "execute", _pause_after_the_attempt)
            return await auth.verify_code(s, email, WRONG)

    first = asyncio.create_task(_first())
    await paused.wait()  # the first attempt is written, not committed
    second = asyncio.create_task(_verify(email, WRONG))
    await asyncio.sleep(0.3)  # the second is waiting on a lock
    release.set()
    assert await asyncio.gather(first, second) == [None, None]
    assert await _attempts(email) == [5, 4, 1]
