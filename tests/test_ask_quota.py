"""Ask is the only endpoint whose cost scales with USERS, and it had no limit.

A lens brief is generated once and cached for every reader. A question runs
retrieval plus generation, every time, for whoever asks. It was unlimited and
unauthenticated — one script overnight is the entire remaining budget.

The cap must not become a login wall. Anonymous reading is the product's funnel,
so anonymous gets a small per-session allowance and hitting it prompts sign-in.
"""

import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

from common.db import session_scope
from common.quota import (
    ANON_ASK_PER_SESSION,
    USER_ASK_PER_DAY,
    ask_allowance,
    ask_questions_used,
)

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest_asyncio.fixture(autouse=True, loop_scope="session")
async def _cleanup():
    """Delete what this module seeds.

    loop_scope="session" matches the module's pytestmark. Without it the fixture
    runs on a different event loop from the tests and asyncpg tears the
    connection down across loops — which surfaces as an unrelated-looking
    "attached to a different loop" error at teardown, not as a failing test.

    Every test in a run shares one database, so rows left behind are not merely untidy: test_personalization
    asserts over the whole `events` table and started failing on ordering when
    this module seeded events and walked away. A test that breaks another test
    is a broken test.
    """
    yield
    async with session_scope() as s:
        await s.execute(text("DELETE FROM agent_messages WHERE content = 'x'"))
        await s.execute(
            text("DELETE FROM agent_sessions WHERE id NOT IN "
                 "(SELECT session_id FROM agent_messages)")
        )
        await s.execute(text("DELETE FROM lens_unlocks"))
        await s.execute(text("DELETE FROM usage_quota WHERE user_id IN "
                             "(SELECT id FROM users WHERE email LIKE '%@t.test')"))
        await s.execute(text("DELETE FROM events WHERE title = 't' AND summary = 's'"))
        await s.execute(text("DELETE FROM users WHERE email LIKE '%@t.test'"))


async def _db() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


async def _session_with(s, user_ref, n_user_msgs, n_assistant_msgs=0):
    eid = uuid.uuid4()
    await s.execute(
        text("INSERT INTO events (id,title,summary,last_updated_at) VALUES (:i,'t','s',now())"),
        {"i": str(eid)},
    )
    sid = uuid.uuid4()
    await s.execute(
        text("INSERT INTO agent_sessions (id, event_id, user_ref) VALUES (:i,:e,:u)"),
        {"i": str(sid), "e": str(eid), "u": user_ref},
    )
    for role, n in (("user", n_user_msgs), ("assistant", n_assistant_msgs)):
        for _ in range(n):
            await s.execute(
                text(
                    "INSERT INTO agent_messages (id, session_id, role, content) "
                    "VALUES (gen_random_uuid(), :s, :r, 'x')"
                ),
                {"s": str(sid), "r": role},
            )
    return sid


async def test_assistant_replies_do_not_count_against_the_cap():
    """A completed turn writes TWO rows. Counting both halves every cap and makes
    the model's own replies look like user activity."""
    if not await _db():
        pytest.skip("no database")
    async with session_scope() as s:
        sid = await _session_with(s, None, n_user_msgs=2, n_assistant_msgs=2)
        assert await ask_questions_used(s, None, sid) == 2


async def test_an_anonymous_session_is_capped_but_not_walled():
    if not await _db():
        pytest.skip("no database")
    async with session_scope() as s:
        sid = await _session_with(s, None, n_user_msgs=ANON_ASK_PER_SESSION - 1)
        allowed, used, cap = await ask_allowance(s, None, sid)
        assert allowed is True and cap == ANON_ASK_PER_SESSION

        sid2 = await _session_with(s, None, n_user_msgs=ANON_ASK_PER_SESSION)
        allowed, used, cap = await ask_allowance(s, None, sid2)
        assert allowed is False and used == ANON_ASK_PER_SESSION


async def test_a_signed_in_reader_gets_the_larger_daily_window():
    if not await _db():
        pytest.skip("no database")
    async with session_scope() as s:
        ref = str(uuid.uuid4())
        await _session_with(s, ref, n_user_msgs=ANON_ASK_PER_SESSION + 1)
        sid = await _session_with(s, ref, n_user_msgs=0)
        allowed, used, cap = await ask_allowance(s, ref, sid)
        # Counted ACROSS the account's sessions, not per session.
        assert cap == USER_ASK_PER_DAY
        assert used == ANON_ASK_PER_SESSION + 1
        assert allowed is True


async def test_an_accounts_questions_are_counted_across_its_sessions():
    """Otherwise a new session per question resets the allowance, which is the
    same bypass the anonymous cap accepts and a signed-in cap must not."""
    if not await _db():
        pytest.skip("no database")
    async with session_scope() as s:
        ref = str(uuid.uuid4())
        for _ in range(3):
            await _session_with(s, ref, n_user_msgs=2)
        sid = await _session_with(s, ref, n_user_msgs=0)
        assert await ask_questions_used(s, ref, sid) == 6


async def test_one_readers_questions_never_count_against_another():
    if not await _db():
        pytest.skip("no database")
    async with session_scope() as s:
        a, b = str(uuid.uuid4()), str(uuid.uuid4())
        await _session_with(s, a, n_user_msgs=5)
        sid_b = await _session_with(s, b, n_user_msgs=0)
        assert await ask_questions_used(s, b, sid_b) == 0


async def test_signing_in_mid_conversation_adopts_the_anonymous_session():
    """REGRESSION (quota bypass): ensure_session resumed on (session_id, event_id)
    with no ownership check, so a reader who signed in kept writing into a
    NULL-user_ref session and their questions stayed uncounted against the
    account. Triggering it required no effort — just signing in mid-chat.
    """
    if not await _db():
        pytest.skip("no database")
    from agent.rag import ensure_session

    async with session_scope() as s:
        sid = await _session_with(s, None, n_user_msgs=2)
        eid = (
            await s.execute(
                text("SELECT event_id FROM agent_sessions WHERE id = :i"), {"i": str(sid)}
            )
        ).scalar_one()

    ref = str(uuid.uuid4())
    await ensure_session(eid, sid, user_ref=ref)

    async with session_scope() as s:
        owner = (
            await s.execute(
                text("SELECT user_ref FROM agent_sessions WHERE id = :i"), {"i": str(sid)}
            )
        ).scalar_one()
        assert owner == ref, "the session stayed anonymous after sign-in"
        # And the questions asked while anonymous now count against the account.
        assert await ask_questions_used(s, ref, sid) == 2


async def test_a_session_already_owned_is_never_reassigned():
    """Adoption claims an UNOWNED session once. Transferring one that already has
    an owner would let a second reader inherit someone else's conversation."""
    if not await _db():
        pytest.skip("no database")
    from agent.rag import ensure_session

    first = str(uuid.uuid4())
    async with session_scope() as s:
        sid = await _session_with(s, first, n_user_msgs=1)
        eid = (
            await s.execute(
                text("SELECT event_id FROM agent_sessions WHERE id = :i"), {"i": str(sid)}
            )
        ).scalar_one()

    await ensure_session(eid, sid, user_ref=str(uuid.uuid4()))

    async with session_scope() as s:
        owner = (
            await s.execute(
                text("SELECT user_ref FROM agent_sessions WHERE id = :i"), {"i": str(sid)}
            )
        ).scalar_one()
        assert owner == first, "an owned session was transferred to another reader"


async def test_a_refused_question_is_counted_as_demand():
    """The 429 rolls the request's transaction back; the count must survive it
    (admin dashboard: people who wanted another answer are the Plus signal)."""
    if not await _db():
        pytest.skip("no database")
    from httpx import ASGITransport, AsyncClient

    from api.main import app
    from common import usage

    async with session_scope() as s:
        sid = await _session_with(s, None, n_user_msgs=ANON_ASK_PER_SESSION)
        eid = (await s.execute(text("SELECT event_id FROM agent_sessions WHERE id = :i"), {"i": str(sid)})).scalar()

    async def refused() -> int:
        async with session_scope() as s:
            return (await s.execute(text("SELECT coalesce(sum(count), 0) FROM usage_daily "
                                         "WHERE day = :d AND event = 'ask_limit' AND dim = 'anonymous'"),
                                    {"d": usage.today()})).scalar()

    before = await refused()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.post(f"/api/v1/events/{eid}/ask", json={"question": "and then?", "session_id": str(sid)})
    assert r.status_code == 429
    assert await refused() == before + 1


async def test_the_address_hash_is_salted():
    """Unsalted sha256 of an IPv4 address is reversible by brute force (2^32),
    which made the privacy policy's promise untrue."""
    import hashlib

    from common.quota import _ip_key

    assert _ip_key("203.0.113.7", "day-a") != _ip_key("203.0.113.7", "day-b")
    assert _ip_key("203.0.113.7", "day-a") != hashlib.sha256(b"203.0.113.7").hexdigest()[:24]


async def test_resume_requires_both_event_and_owner():
    from agent.rag import ensure_session
    from common.models import AgentSession

    ref = str(uuid.uuid4())
    async with session_scope() as s:
        sid = await _session_with(s, ref, 1)
        other = await _session_with(s, None, 2)
        eid = (await s.get(AgentSession, sid)).event_id
        other_event = (await s.get(AgentSession, other)).event_id

    assert await ensure_session(eid, sid, ref) == sid
    assert await ensure_session(other_event, other) == other
    for supplied, owner in [(sid, None), (sid, str(uuid.uuid4())), (other, ref), (uuid.uuid4(), ref)]:
        resolved = await ensure_session(eid, supplied, owner)
        assert resolved not in (sid, other, supplied)
        async with session_scope() as s:
            new = await s.get(AgentSession, resolved)
            assert (new.event_id, new.user_ref) == (eid, owner)
            assert (await s.get(AgentSession, other)).user_ref is None
            assert await ask_questions_used(s, None, resolved) == 0
            assert await ask_questions_used(s, ref, sid) == 1


async def test_competing_sign_ins_meter_stream_and_write_to_the_resolved_session(monkeypatch):
    import asyncio
    import json
    from unittest.mock import AsyncMock

    from starlette.requests import Request

    from agent import rag
    from api.routes import events
    from api.schemas import AskRequest
    from common.models import AgentSession

    async with session_scope() as s:
        sid = await _session_with(s, None, 2)
        eid = (await s.get(AgentSession, sid)).event_id

    measured = {}

    async def meter(db, ref, resolved, plan):
        result = await ask_allowance(db, ref, resolved, plan)
        measured[ref] = (resolved, result[1])
        return result

    monkeypatch.setattr(events, "plan_for", AsyncMock(return_value="free"))
    monkeypatch.setattr(events, "ask_allowance", meter)
    monkeypatch.setattr(events, "ask_burst_ok", AsyncMock(return_value=None))
    monkeypatch.setattr(events, "ask_record_spend", AsyncMock())
    monkeypatch.setattr(events, "client_ip", lambda _: "127.0.0.1")
    # Exercise real refusal persistence without calling a provider.
    monkeypatch.setattr(rag, "guard_question", AsyncMock(return_value=type("Guard", (), {"allowed": False})))
    monkeypatch.setattr(rag, "REFUSAL", "x")
    start = asyncio.Barrier(2)

    async def claim(user):
        async with session_scope() as db:
            await db.execute(text("SELECT 1"))
            await start.wait()
            response = await events.ask(
                eid, AskRequest(question="x", session_id=str(sid)), Request({"type": "http"}), db, user
            )
            frames = [frame async for frame in response.body_iterator]
            assert frames[-1].startswith("event: done")
            return uuid.UUID(json.loads(frames[0].split("data: ")[1])["session_id"])

    users = [uuid.uuid4(), uuid.uuid4()]
    ids = await asyncio.gather(*(claim(user) for user in users))
    assert ids.count(sid) == 1
    async with session_scope() as s:
        for user, resolved in zip(users, ids, strict=True):
            prior = 2 if resolved == sid else 0
            assert measured[str(user)] == (resolved, prior)
            assert (await s.get(AgentSession, resolved)).user_ref == str(user)
            assert await ask_questions_used(s, str(user), resolved) == prior + 1
            roles = (await s.execute(text("SELECT role FROM agent_messages WHERE session_id=:sid"),
                                     {"sid": resolved})).scalars().all()
            assert sorted(roles) == ["assistant"] + ["user"] * (prior + 1)
