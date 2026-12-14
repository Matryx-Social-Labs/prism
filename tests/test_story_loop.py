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
    """This test's own queues and shadow keys."""
    if not await _redis_ok():
        pytest.skip("no redis")
    tag = uuid.uuid4().hex[:8]
    monkeypatch.setattr(consumer, "STORY_KEY", f"test.stories.{tag}")
    monkeypatch.setattr(consumer, "DIRTY_KEY", f"test.events.{tag}")
    monkeypatch.setattr(consumer, "STORY_RETRY_KEY", f"test.retry.{tag}")
    monkeypatch.setattr(stories, "SHADOW_PREFIX", f"test.shadow.{tag}:")
    yield
    r = get_redis()
    shadows = [k async for k in r.scan_iter(match=f"{stories.SHADOW_PREFIX}*")]
    await r.delete(
        consumer.STORY_KEY,
        f"{consumer.STORY_KEY}:attempts",
        consumer.DIRTY_KEY,
        f"{consumer.DIRTY_KEY}:attempts",
        consumer.STORY_RETRY_KEY,
        f"{consumer.STORY_RETRY_KEY}:attempts",
        *shadows,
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


async def _until_waiting(session, pids: list[int], n: int) -> None:
    """Until n of this test's racers (their backend pids) wait on an advisory lock:
    on a shared Postgres, a stranger's waiting lock must not count."""
    deadline = time.monotonic() + LOCK_WAIT_S
    while time.monotonic() < deadline:
        waiting = (
            await session.execute(
                text(
                    "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND NOT granted "
                    "AND pid = ANY(CAST(:pids AS int[]))"
                ),
                {"pids": pids},
            )
        ).scalar_one()
        if len(pids) >= n and waiting >= n:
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

    pids: list[int] = []
    take_lock = stories.wait_for_xact_lock

    async def recording(session, key):
        pids.append((await session.execute(text("SELECT pg_backend_pid()"))).scalar_one())
        await take_lock(session, key)

    monkeypatch.setattr(stories, "wait_for_xact_lock", recording)

    async with session_scope() as holder:
        await wait_for_xact_lock(holder, "stories.assign")
        racers = asyncio.gather(consumer.run_due_stories(), fallback(), return_exceptions=True)
        await _until_waiting(
            holder, pids, 2
        )  # both read the record unplaced before either took the lock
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


@pytest.mark.parametrize(
    "queue, sweep, work, abandoned",
    [
        ("STORY_KEY", "run_due_stories", "_place_early", "story_abandoned"),
        ("STORY_RETRY_KEY", "run_story_retries", "_place_now", "story_retry_abandoned"),
        # the analysis queue retried every 300 s for ever before T-011
        ("DIRTY_KEY", "run_due_analyses", "analyze_event_now", "analysis_abandoned"),
    ],
)
async def test_a_failing_item_backs_off_then_is_abandoned(
    monkeypatch, keys, queue, sweep, work, abandoned
):
    monkeypatch.setattr(
        consumer, "logger", structlog.get_logger()
    )  # a pinned module logger escapes capture_logs

    async def boom(_event_id):
        raise RuntimeError("judge down")

    monkeypatch.setattr(consumer, work, boom)
    key, run = getattr(consumer, queue), getattr(consumer, sweep)
    r, eid = get_redis(), str(uuid.uuid4())
    attempts = f"{key}:attempts"
    await r.zadd(key, {eid: time.time() - 1})
    for n in range(1, consumer.MAX_RETRIES + 1):
        before = time.time()
        assert await run() == 0
        assert int(await r.hget(attempts, eid)) == n
        backoff = consumer.RETRY_BACKOFF_S * 2 ** (n - 1)
        assert before + backoff <= await r.zscore(key, eid) <= time.time() + backoff
        await r.zadd(key, {eid: time.time() - 1}, xx=True)  # due again

    with capture_logs() as logs:
        await run()

    assert await r.zscore(key, eid) is None
    assert await r.hget(attempts, eid) is None
    assert [e["log_level"] for e in logs if e["event"] == abandoned and e["event_id"] == eid] == [
        "error"
    ]


async def test_a_sweep_cancelled_mid_work_puts_its_item_back(monkeypatch, keys):
    started = asyncio.Event()

    async def hang(_event_id):
        started.set()
        await asyncio.Event().wait()

    monkeypatch.setattr(consumer, "_place_early", hang)
    r, eid = get_redis(), str(uuid.uuid4())
    await r.zadd(consumer.STORY_KEY, {eid: time.time() - 60})
    sweep = asyncio.create_task(consumer.run_due_stories())
    await asyncio.wait_for(started.wait(), LOCK_WAIT_S)
    assert await r.zscore(consumer.STORY_KEY, eid) is None, "claimed"
    sweep.cancel()
    with pytest.raises(asyncio.CancelledError):
        await sweep
    assert await r.zscore(consumer.STORY_KEY, eid) <= time.time(), "back, and due"


class _RedisFailing:
    """The real client, except that `method` raises: Redis going away mid-call."""

    def __init__(self, method: str):
        self.method, self.real = method, get_redis()

    def __getattr__(self, name):
        if name == self.method:

            async def down(*_a, **_k):
                raise ConnectionError("redis down")

            return down
        return getattr(self.real, name)


async def test_a_cancelled_sweep_stays_cancelled_when_redis_cannot_take_the_item_back(
    monkeypatch, keys
):
    started = asyncio.Event()

    async def hang(_event_id):
        started.set()
        await asyncio.Event().wait()

    monkeypatch.setattr(consumer, "_place_early", hang)
    await get_redis().zadd(consumer.STORY_KEY, {str(uuid.uuid4()): time.time() - 60})
    monkeypatch.setattr(consumer, "get_redis", lambda: _RedisFailing("zadd"))
    sweep = asyncio.create_task(consumer.run_due_stories())
    await asyncio.wait_for(started.wait(), LOCK_WAIT_S)
    sweep.cancel()
    with pytest.raises(asyncio.CancelledError):  # not the Redis error: shutdown must not hang
        await sweep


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
    unseen = await _committed_record(
        f"Dam toll rises {tag}", _at(g, 0.05)
    )  # the loop never got to it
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
            await stories.assign_story(s, unseen)

    lines = [
        (e["event_id"], e["early"] == "none", e["same"])
        for e in logs
        if e["event"] == "story_loop_shadow"
    ]
    assert lines == [
        (str(agrees), False, True),
        (str(differs), False, False),
        (str(unseen), True, None),  # the denominator: placed late, never decided early
    ]
    assert [k async for k in get_redis().scan_iter(match=f"{stories.SHADOW_PREFIX}*")] == []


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


# ── a failed judge ───────────────────────────────────────────────────────────


async def _judge_down(*_a, **_k):
    raise TimeoutError("judge down")


async def _story_and_neighbour(tag: str) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID, str]:
    """A placed record (its story) and an unplaced one near it: (story, anchor, near, title)."""
    g, title = _direction(), f"Flood warning issued {tag}"
    anchor = await _committed_record(title, g)
    async with session_scope() as s:
        sid = await stories.assign_story(s, anchor)
    return sid, anchor, await _committed_record(f"Flood waters rise {tag}", _at(g, 0.05)), title


async def test_with_the_loop_on_a_failed_judge_is_retried_and_the_fallback_still_places(
    monkeypatch,
    jev,  # noqa: F811
    keys,
):
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "on")
    _, _, near, _ = await _story_and_neighbour(uuid.uuid4().hex[:6])
    monkeypatch.setattr(stories, "decide", _judge_down)
    await get_redis().zadd(consumer.STORY_KEY, {str(near): time.time() - 1})

    assert await consumer.run_due_stories() == 0
    assert await get_redis().hget(f"{consumer.STORY_KEY}:attempts", str(near)) == "1"
    async with session_scope() as s:
        assert await _story_of(s, near) is None, "the loop does not found on a failed judge"
    async with session_scope() as s:  # the analysis' assign: today's behaviour, it founds
        assert await stories.assign_story(s, near) is not None


async def test_in_shadow_a_failed_judge_is_neither_agreement_nor_disagreement(
    monkeypatch,
    jev,  # noqa: F811
    keys,
):
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "shadow")
    monkeypatch.setattr(stories, "logger", structlog.get_logger())
    _, answers = jev
    tag = uuid.uuid4().hex[:6]
    sid, _, decided, title = await _story_and_neighbour(tag)
    _, _, undecided, _ = await _story_and_neighbour(tag + "b")
    answers[title] = 0.9
    await consumer._place_early(decided)
    judge = stories.decide
    monkeypatch.setattr(stories, "decide", _judge_down)
    await consumer._place_early(undecided)
    assert await get_redis().get(f"{stories.SHADOW_PREFIX}{undecided}") is None

    with capture_logs() as logs:  # the late judge is down too
        for eid in (decided, undecided):
            async with session_scope() as s:
                await stories.assign_story(s, eid)
    monkeypatch.setattr(stories, "decide", judge)

    lines = {
        e["event_id"]: (e["early"], e["late"], e["same"])
        for e in logs
        if e["event"] == "story_loop_shadow"
    }
    assert lines == {
        str(decided): (str(sid), "judge_failed", None),
        str(undecided): ("none", "judge_failed", None),
    }


async def test_an_article_joining_an_existing_record_is_not_queued(
    monkeypatch,
    jev,  # noqa: F811
    keys,
):
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "on")
    url = f"https://example.test/{uuid.uuid4().hex}"
    first, payload = await _seeded(gist=_direction(), url=url)
    await consumer.handle_enriched_item(payload)
    await get_redis().delete(consumer.STORY_KEY)
    second, payload = await _seeded(gist=_direction(), url=url)
    await consumer.handle_enriched_item(payload)

    [(founded, _)], [(joined, how)] = await _records_of(first), await _records_of(second)
    assert joined == founded and how == "url_exact"
    assert await get_redis().zcard(consumer.STORY_KEY) == 0


async def test_in_shadow_an_unstored_decision_is_not_retried(
    monkeypatch,
    jev,  # noqa: F811
    keys,
):
    """A retry would buy another judge call for a comparison only."""
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, "shadow")
    _, _, near, _ = await _story_and_neighbour(uuid.uuid4().hex[:6])
    await get_redis().zadd(consumer.STORY_KEY, {str(near): time.time() - 1})
    monkeypatch.setattr(stories, "get_redis", lambda: _RedisFailing("set"))

    assert await consumer.run_due_stories() == 1
    assert await get_redis().hget(f"{consumer.STORY_KEY}:attempts", str(near)) is None
    assert await get_redis().zscore(consumer.STORY_KEY, str(near)) is None


# ── T-096-d: a placement that raised is retried, and a record left unplaced is seen ──


@pytest.mark.parametrize("mode", ["off", "shadow", "on"])
async def test_a_placement_that_raises_in_the_analysis_is_retried_and_placed(
    monkeypatch,
    jev,  # noqa: F811
    keys,
    mode,
):
    """A statement timeout in assign_story was logged and dropped: the record
    stayed live with no story for good. Production runs the loop off/shadow."""
    if not await _db_reachable():
        pytest.skip("no database")
    _loop(monkeypatch, mode)
    eid = await _committed_record()
    real, calls = consumer.assign_story, []

    async def times_out_once(session, event_id, **kw):
        calls.append(event_id)
        if len(calls) == 1:
            raise RuntimeError("canceling statement due to statement timeout")
        return await real(session, event_id, **kw)

    async def no_analysis(_event_id):
        return False, False

    monkeypatch.setattr(consumer, "assign_story", times_out_once)
    monkeypatch.setattr(consumer, "_analyze_event", no_analysis)
    r = get_redis()

    before = time.time()
    await consumer.analyze_event_now(eid)

    assert await r.zscore(consumer.STORY_RETRY_KEY, str(eid)) >= before + consumer.RETRY_BACKOFF_S
    await r.zadd(consumer.STORY_RETRY_KEY, {str(eid): time.time() - 1}, xx=True)  # due
    assert await consumer.run_story_retries() == 1
    async with session_scope() as s:
        assert await _story_of(s, eid) is not None


# Just inside the watch's 72 h window: older than what other suites leave unplaced,
# so this test's records lead the watch's first-seen order.
OLDEST_H = 71.5


async def _unplaced(hours_ago: list[float]) -> list[uuid.UUID]:
    """Committed records first seen (and last updated) `hours_ago`, none placed."""
    ids = [await _committed_record() for _ in hours_ago]
    async with session_scope() as s:
        for eid, h in zip(ids, hours_ago, strict=True):
            await s.execute(
                text(
                    "UPDATE events SET first_seen_at = now() - make_interval(secs => :s), "
                    "last_updated_at = now() - make_interval(secs => :s) WHERE id = :e"
                ),
                {"s": h * 3600, "e": str(eid)},
            )
    return ids


async def test_a_record_left_unplaced_for_an_hour_is_queued_and_alerted(monkeypatch, jev, keys):  # noqa: F811
    """The orphans already in production (oldest ~80,000 s) and any a lost queue
    item leaves: the hourly watch finds them, retries them, and says so at error."""
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(consumer, "logger", structlog.get_logger())
    orphan, second, placed, merged = await _unplaced([OLDEST_H, OLDEST_H - 0.1, 2, 2])
    fresh = await _committed_record()
    async with session_scope() as s:
        await stories.assign_story(s, placed)
        # assign_story never places a merged record (_placeable): neither may the watch queue it
        await s.execute(
            text("UPDATE events SET merged_into = :p WHERE id = :m"),
            {"p": str(placed), "m": str(merged)},
        )
    r = get_redis()

    with capture_logs() as logs:
        await consumer.queue_unplaced()

    gap = await r.zscore(consumer.STORY_RETRY_KEY, str(second)) - await r.zscore(
        consumer.STORY_RETRY_KEY, str(orphan)
    )
    assert gap == pytest.approx(consumer.UNPLACED_STAGGER_S, abs=1), (
        "staggered, not 50 placements back to back behind the stories lock"
    )
    for eid, why in (
        (fresh, "its analysis is still to come"),
        (placed, "placed"),
        (merged, "merged"),
    ):
        assert await r.zscore(consumer.STORY_RETRY_KEY, str(eid)) is None, why
    [alert] = [e for e in logs if e["event"] == "stories_unplaced"]
    assert (
        alert["log_level"] == "error"
        and alert["count"] >= 2
        and alert["oldest_s"] >= OLDEST_H * 3600 - 60
    )
    assert str(orphan) in alert["event_ids"] and str(merged) not in alert["event_ids"]
    await r.zadd(consumer.STORY_RETRY_KEY, {str(orphan): time.time() - 1}, xx=True)  # due
    assert await consumer.run_story_retries() >= 1
    async with session_scope() as s:
        assert await _story_of(s, orphan) is not None


async def test_the_unplaced_alert_counts_past_the_batch(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(consumer, "logger", structlog.get_logger())
    monkeypatch.setattr(consumer, "UNPLACED_BATCH", 1)
    await _unplaced([3, 2])

    with capture_logs() as logs:
        await consumer.queue_unplaced()

    [alert] = [e for e in logs if e["event"] == "stories_unplaced"]
    assert alert["count"] >= 2 and len(alert["event_ids"]) == 1
    assert await get_redis().zcard(consumer.STORY_RETRY_KEY) == 1


async def test_the_unplaced_alert_is_logged_when_redis_is_down(monkeypatch, jev, keys):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(consumer, "logger", structlog.get_logger())
    [orphan] = await _unplaced([OLDEST_H])
    monkeypatch.setattr(consumer, "get_redis", lambda: _RedisFailing("zadd"))

    with capture_logs() as logs, pytest.raises(ConnectionError):
        await consumer.queue_unplaced()

    [alert] = [e for e in logs if e["event"] == "stories_unplaced"]
    assert str(orphan) in alert["event_ids"]
