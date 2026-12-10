"""T-011 phase 1: the story loop (PRISM_STORY_LOOP=off|shadow|on).

A new record used to reach its story only inside the debounced analysis, 90 s
out and behind a serial queue of analyses: placement p95 526 s on production
(2026-12-11). The loop places it as soon as its founding commits; the analysis
keeps assign_story as the fallback, so both paths race for one record and
exactly one may write. Shadow decides early, writes nothing, and the later
assign logs whether the two agreed.

Jev is faked (tests/test_stories.jev). DB and Redis; the Redis keys are this
test's own.
"""

import asyncio
import time
import uuid

import pytest
import pytest_asyncio
import structlog
from sqlalchemy import text
from structlog.testing import capture_logs

import correlation.consumer as consumer
import correlation.stories as stories
from common.config import get_settings
from common.db import session_scope, wait_for_xact_lock
from common.stream import get_redis
from tests.test_optimistic_attach import _records_of, _seeded
from tests.test_stories import _story_of, jev  # noqa: F401 — the fixture
from tests.test_verified_tier import _at, _db_reachable, _direction, _event_with_member

pytestmark = pytest.mark.asyncio(loop_scope="session")

LOCK_WAIT_S = 10  # a racer that never reaches the lock fails instead of hanging the suite
JUDGE_S = 0.2


async def _redis_ok() -> bool:
    try:
        await get_redis().ping()
        return True
    except Exception:
        return False


@pytest_asyncio.fixture(loop_scope="session")
async def keys(monkeypatch):
    """This test's own queues and shadow hash."""
    if not await _redis_ok():
        pytest.skip("no redis")
    tag = uuid.uuid4().hex[:8]
    monkeypatch.setattr(consumer, "STORY_KEY", f"test.stories.{tag}")
    monkeypatch.setattr(consumer, "DIRTY_KEY", f"test.events.{tag}")
    monkeypatch.setattr(stories, "SHADOW_KEY", f"test.shadow.{tag}")
    yield
    await get_redis().delete(
        consumer.STORY_KEY,
        f"{consumer.STORY_KEY}:attempts",
        consumer.DIRTY_KEY,
        f"{consumer.DIRTY_KEY}:attempts",
        stories.SHADOW_KEY,
    )


def _loop(monkeypatch, mode: str) -> None:
    monkeypatch.setattr(get_settings(), "prism_story_loop", mode)


async def _committed_record(title: str | None = None, gist: list[float] | None = None) -> uuid.UUID:
    async with session_scope() as s:
        return await _event_with_member(
            s, title or f"Loop record {uuid.uuid4().hex[:6]}", gist or _direction()
        )


async def _count(sql: str, ids: list[uuid.UUID]) -> int:
    async with session_scope() as s:
        return (await s.execute(text(sql), {"ids": [str(i) for i in ids]})).scalar_one()


# ── T1: the mark ─────────────────────────────────────────────────────────────


async def test_the_loop_places_a_new_record_before_its_analysis_is_due(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "on")
    aid, payload = await _seeded(gist=_direction())
    await consumer.handle_enriched_item(payload)
    [(eid, _)] = await _records_of(aid)

    assert await get_redis().zscore(consumer.DIRTY_KEY, str(eid)) > time.time(), (
        "the analysis is still 90 s out"
    )
    assert await consumer.run_due_stories() == 1
    async with session_scope() as s:
        assert await _story_of(s, eid) is not None


async def test_with_the_loop_off_nothing_is_queued(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "off")
    _, payload = await _seeded(gist=_direction())
    await consumer.handle_enriched_item(payload)
    assert await get_redis().zcard(consumer.STORY_KEY) == 0


# ── T2: one placement per record ─────────────────────────────────────────────


async def test_the_fallback_does_not_queue_behind_the_lock_for_a_placed_record(
    monkeypatch,
    jev,  # noqa: F811
    keys,
):
    if not await _db_reachable():
        pytest.skip("no database")
    eid = await _committed_record()
    async with session_scope() as s:
        await stories.assign_story(s, eid)
    async with session_scope() as holder:
        await wait_for_xact_lock(holder, "stories.assign")
        async with session_scope() as s:
            assert await asyncio.wait_for(stories.assign_story(s, eid), 2) is None


async def _until_waiting(session, n: int) -> None:
    """Until n sessions wait on an advisory lock."""
    deadline = time.monotonic() + LOCK_WAIT_S
    while time.monotonic() < deadline:
        waiting = (
            await session.execute(
                text("SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND NOT granted")
            )
        ).scalar_one()
        if waiting >= n:
            return
        await asyncio.sleep(0.05)
    raise AssertionError(f"fewer than {n} sessions reached the lock")


async def test_the_loop_and_the_fallback_place_a_record_once(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "on")
    eid = await _committed_record()
    await get_redis().zadd(consumer.STORY_KEY, {str(eid): time.time() - 1})

    async def fallback():  # analyze_event_now's assign
        async with session_scope() as s:
            return await stories.assign_story(s, eid)

    async with session_scope() as holder:
        await wait_for_xact_lock(holder, "stories.assign")
        racers = asyncio.gather(consumer.run_due_stories(), fallback(), return_exceptions=True)
        await _until_waiting(holder, 2)  # both read the record unplaced before either took the lock
    loop_done, fallback_sid = await asyncio.wait_for(racers, LOCK_WAIT_S)

    assert loop_done == 1 and not isinstance(fallback_sid, BaseException)
    assert await get_redis().hget(f"{consumer.STORY_KEY}:attempts", str(eid)) is None, (
        "the loop did not fail"
    )
    assert (
        await _count(
            "SELECT count(*) FROM story_events WHERE event_id = ANY(CAST(:ids AS uuid[]))", [eid]
        )
        == 1
    )
    assert (
        await _count(
            "SELECT count(*) FROM stories WHERE anchor_event_id = ANY(CAST(:ids AS uuid[]))", [eid]
        )
        == 1
    )


# ── T3: the mark comes after the founding commit ─────────────────────────────


@pytest.mark.parametrize("match", ["legacy", "optimistic"])
async def test_the_mark_sees_its_record_committed(monkeypatch, jev, keys, match):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "on")
    monkeypatch.setattr(get_settings(), "prism_match", match)
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    seen: list[int] = []

    async def mark(event_id):
        seen.append(
            await _count(
                "SELECT count(*) FROM events e JOIN event_memberships m ON m.event_id = e.id "
                "AND m.match_type = 'new_event' WHERE e.id = ANY(CAST(:ids AS uuid[]))",
                [event_id],
            )
        )

    monkeypatch.setattr(consumer, "mark_story_due", mark)
    _, payload = await _seeded(gist=_direction())
    await consumer.handle_enriched_item(payload)
    assert seen == [1]


# ── T4: retries back off, then give up loudly ────────────────────────────────


async def test_a_failing_placement_backs_off_then_is_abandoned(monkeypatch, keys):
    monkeypatch.setattr(
        consumer, "logger", structlog.get_logger()
    )  # a pinned module logger escapes capture_logs

    async def boom(_event_id):
        raise RuntimeError("judge down")

    monkeypatch.setattr(consumer, "_place_early", boom)
    r, eid = get_redis(), str(uuid.uuid4())
    attempts = f"{consumer.STORY_KEY}:attempts"
    await r.zadd(consumer.STORY_KEY, {eid: time.time() - 1})
    for n in range(1, consumer.MAX_RETRIES + 1):
        before = time.time()
        assert await consumer.run_due_stories() == 0
        assert int(await r.hget(attempts, eid)) == n
        backoff = consumer.RETRY_BACKOFF_S * 2 ** (n - 1)
        assert before + backoff <= await r.zscore(consumer.STORY_KEY, eid) <= time.time() + backoff
        await r.zadd(consumer.STORY_KEY, {eid: time.time() - 1}, xx=True)  # due again

    with capture_logs() as logs:
        await consumer.run_due_stories()

    assert await r.zscore(consumer.STORY_KEY, eid) is None
    assert await r.hget(attempts, eid) is None
    assert [
        e["log_level"] for e in logs if e["event"] == "story_abandoned" and e["event_id"] == eid
    ] == ["error"]


# ── T5: shadow decides, writes nothing, and is compared ──────────────────────


async def test_shadow_writes_nothing_and_the_later_assign_reports_agreement(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "shadow")
    monkeypatch.setattr(stories, "logger", structlog.get_logger())
    _, answers = jev
    g, tag = _direction(), uuid.uuid4().hex[:6]
    anchor_title = f"Dam breach floods villages {tag}"
    anchor = await _committed_record(anchor_title, g)
    async with session_scope() as s:
        await stories.assign_story(s, anchor)
    agrees = await _committed_record(f"Rescue teams reach the dam {tag}", _at(g, 0.05))
    differs = await _committed_record(f"Dam inquiry ordered {tag}", _at(g, 0.05))
    answers[anchor_title] = 0.9

    for eid in (agrees, differs):
        await consumer._place_early(eid)

    ids = [agrees, differs]
    for table, col in (
        ("story_events", "event_id"),
        ("stories", "anchor_event_id"),
        ("story_verdicts", "event_id"),
    ):
        assert (
            await _count(
                f"SELECT count(*) FROM {table} WHERE {col} = ANY(CAST(:ids AS uuid[]))", ids
            )
            == 0
        ), table
    with capture_logs() as logs:
        async with session_scope() as s:
            await stories.assign_story(s, agrees)
        answers[anchor_title] = 0.0  # the judge changes its mind: the late assign founds a story
        async with session_scope() as s:
            await stories.assign_story(s, differs)

    lines = [(e["event_id"], e["same"]) for e in logs if e["event"] == "story_loop_shadow"]
    assert lines == [(str(agrees), True), (str(differs), False)]
    assert await get_redis().hlen(stories.SHADOW_KEY) == 0


# ── T6: a placement is stamped when it is written ────────────────────────────


async def test_a_placement_is_stamped_after_the_judge_not_at_transaction_start(monkeypatch, jev):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    _, answers = jev
    fake = stories.decide

    async def slow(*a, **k):
        await asyncio.sleep(JUDGE_S)
        return await fake(*a, **k)

    monkeypatch.setattr(stories, "decide", slow)
    g, h, tag = _direction(), _direction(), uuid.uuid4().hex[:6]
    async with session_scope() as s:
        for title, gist in ((f"Bridge collapses {tag}", g), (f"Port strike begins {tag}", h)):
            await stories.assign_story(s, await _event_with_member(s, title, gist))
        joins = await _event_with_member(s, f"Bridge contractor arrested {tag}", _at(g, 0.05))
        founds = await _event_with_member(s, f"Port strike called off {tag}", _at(h, 0.05))
        answers[f"Bridge collapses {tag}"] = (
            0.9  # the port story is refused (0.0): `founds` founds one
        )
        began = (await s.execute(text("SELECT now()"))).scalar_one()
        await stories.assign_story(s, joins)
        await stories.assign_story(s, founds)
        rows = (
            await s.execute(
                text(
                    "SELECT event_id, created_at FROM story_events WHERE event_id = ANY(CAST(:ids AS uuid[]))"
                ),
                {"ids": [str(joins), str(founds)]},
            )
        ).all()
        assert len(rows) == 2
        for row in rows:
            assert (row.created_at - began).total_seconds() >= JUDGE_S, row.event_id
        await s.rollback()
