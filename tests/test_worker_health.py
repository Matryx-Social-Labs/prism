"""The worker's /healthz goes red when a consumer stops heartbeating (T-026).

It answered 200 whatever the consumers were doing, so Railway's deploy check
passed a worker whose stages had died. Each consumer now stamps a beat; one
older than 2 x HEARTBEAT_S turns the endpoint 503 and names it.
"""

import asyncio
import json

import pytest
import redis.asyncio as aioredis

from common import stream
from tests.test_stream_pool import FakeRedis, _msgs
from worker.__main__ import _health_reply

pytestmark = pytest.mark.asyncio

HB = 0.05  # HEARTBEAT_S for these tests: stale after 0.1 s
KEY = "topic/g/clf-w"


@pytest.fixture(autouse=True)
def _fast_clock(monkeypatch):
    monkeypatch.setattr(stream, "_beats", {})
    monkeypatch.setattr(stream, "HEARTBEAT_S", HB)


def _status_and_body(reply: bytes) -> tuple[int, str]:
    head, _, body = reply.partition(b"\r\n\r\n")
    return int(head.split(b" ")[1]), body.decode()


def _stale_names(reply: bytes) -> list[str] | None:
    status, body = _status_and_body(reply)
    return list(json.loads(body)["stale"]) if status == 503 else None


async def _ignore(payload):
    pass


def _start(monkeypatch, fake, handler=_ignore, batch_size=10) -> asyncio.Task:
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    return asyncio.create_task(
        stream.consume("topic", "g", handler, consumer_name="clf-w", batch_size=batch_size, block_ms=1)
    )


async def _kill(task: asyncio.Task) -> None:
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task


class TimesOut(FakeRedis):
    """Real redis-py: every idle XREADGROUP ends in a client-side TimeoutError at BLOCK,
    paused or not. `paused` makes the reclaim time out too, as CLIENT PAUSE does."""

    paused = False

    async def xreadgroup(self, *a, **kw):
        await asyncio.sleep(0.01)
        raise aioredis.TimeoutError("Timeout reading from localhost")

    async def xautoclaim(self, *a, **kw):
        if self.paused:
            await asyncio.sleep(0.01)
            raise aioredis.TimeoutError("Timeout reading from localhost")
        return ("0-0", [])


async def test_a_killed_consumer_turns_it_red_and_nothing_started_is_green(monkeypatch):
    status, body = _status_and_body(_health_reply())
    assert (status, json.loads(body)["status"]) == (200, "ok")  # nothing registered yet
    task = _start(monkeypatch, FakeRedis([]))
    await asyncio.sleep(HB)
    await _kill(task)
    await asyncio.sleep(HB * 3)
    status, body = _status_and_body(_health_reply())
    assert status == 503
    answer = json.loads(body)
    assert answer["status"] == "error" and "rss_bytes" in answer  # T-090's figure rides on red too
    stale = answer["stale"]
    assert list(stale) == [KEY] and stale[KEY] > 2 * HB


async def test_reads_that_time_out_are_idle_until_redis_stops_answering_the_reclaim(monkeypatch):
    """The demo, in miniature: only the reclaim (every HEARTBEAT_S) tells idle from paused."""
    fake = TimesOut([])
    task = _start(monkeypatch, fake)
    try:
        await asyncio.sleep(HB * 4)
        assert _stale_names(_health_reply()) is None  # idle
        fake.paused = True
        await asyncio.sleep(HB * 4)
        assert _stale_names(_health_reply()) == [KEY]
        fake.paused = False
        await asyncio.sleep(HB * 3)
        assert _stale_names(_health_reply()) is None  # answered again
    finally:
        await _kill(task)


async def test_a_consumer_that_never_proves_life_turns_it_red(monkeypatch):
    """Redis gone right after the group was created: the first reclaim already fails."""
    fake = TimesOut([])
    fake.paused = True
    task = _start(monkeypatch, fake)
    try:
        await asyncio.sleep(HB * 3)
        assert _stale_names(_health_reply()) == [KEY]
    finally:
        await _kill(task)


class ClaimRenews(FakeRedis):
    claim_fails = False

    async def xclaim(self, *a, **kw):
        if self.claim_fails:
            raise aioredis.ConnectionError("redis gone")
        return []


@pytest.mark.parametrize("claim_fails", [False, True])
async def test_a_slow_handler_is_alive_only_while_redis_takes_its_claim_renewal(claim_fails, monkeypatch):
    """Three slow messages at concurrency 1: the reader is parked on the full queue,
    so only the handler's claim renewal can keep the consumer fresh, and only when
    Redis answers it."""
    release = asyncio.Event()

    async def handler(payload):
        await release.wait()

    fake = ClaimRenews(_msgs(3))
    fake.claim_fails = claim_fails
    task = _start(monkeypatch, fake, handler)
    try:
        await asyncio.sleep(HB * 6)
        assert _stale_names(_health_reply()) == ([KEY] if claim_fails else None)
    finally:
        release.set()
        await _kill(task)


async def test_short_handlers_back_to_back_keep_it_fresh(monkeypatch):
    """One read of 40 messages parks the reader on the full queue, and each handler
    ends before its first claim renewal: only the beat after each message is left."""

    async def handler(payload):
        await asyncio.sleep(HB * 0.4)

    task = _start(monkeypatch, FakeRedis(_msgs(40)), handler, batch_size=40)
    try:
        await asyncio.sleep(HB * 6)  # still handling: 40 x 0.4 HB
        assert _stale_names(_health_reply()) is None
    finally:
        await _kill(task)


async def test_a_read_that_returns_entries_is_a_beat(monkeypatch):
    """Reclaims fail after the first; the read returns a message late in the stale window
    and its handler's first renewal comes a HEARTBEAT_S later. The read itself is the proof
    of life in between."""
    monkeypatch.setattr(stream, "HEARTBEAT_S", 0.2)  # stale after 0.4 s
    release = asyncio.Event()

    class LateMessage(ClaimRenews):
        reads = 0

        async def xautoclaim(self, *a, **kw):
            self.paused, was = True, getattr(self, "paused", False)
            if was:
                raise aioredis.TimeoutError("Timeout reading from localhost")
            return ("0-0", [])

        async def xreadgroup(self, *a, **kw):
            self.reads += 1
            await asyncio.sleep(0.3 if self.reads == 1 else 0.01)
            if self.reads == 1:
                return [("topic", _msgs(1))]
            raise aioredis.TimeoutError("Timeout reading from localhost")

    async def handler(payload):
        await release.wait()

    task = _start(monkeypatch, LateMessage([]), handler)
    try:
        await asyncio.sleep(0.46)  # 0.46 s since the start beat, 0.16 s since the read
        assert _stale_names(_health_reply()) is None
    finally:
        release.set()
        await _kill(task)
