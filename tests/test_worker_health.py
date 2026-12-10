"""The worker's /healthz goes red when a consumer stops heartbeating (T-026).

It answered 200 whatever the consumers were doing, so Railway's deploy check
passed a worker whose stages had died. Each consumer now stamps a beat; one
older than 2 x HEARTBEAT_S turns the endpoint 503 and names it.
"""

import asyncio
import json

import pytest

from common import stream
from tests.test_stream_pool import FakeRedis, _msgs
from worker.__main__ import _health_reply

pytestmark = pytest.mark.asyncio

HB = 0.05  # HEARTBEAT_S for these tests: stale after 0.1 s


@pytest.fixture(autouse=True)
def _fast_clock(monkeypatch):
    monkeypatch.setattr(stream, "_beats", {})
    monkeypatch.setattr(stream, "HEARTBEAT_S", HB)


def _status_and_body(reply: bytes) -> tuple[int, str]:
    head, _, body = reply.partition(b"\r\n\r\n")
    return int(head.split(b" ")[1]), body.decode()


async def _consume(monkeypatch, handler, messages, concurrency=1) -> asyncio.Task:
    fake = FakeRedis(messages)
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    return asyncio.create_task(
        stream.consume("topic", "g", handler, consumer_name="clf-w", concurrency=concurrency, block_ms=1)
    )


async def _kill(task: asyncio.Task) -> None:
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task


async def test_nothing_registered_yet_is_healthy():
    assert _status_and_body(_health_reply()) == (200, "ok")


async def test_an_idle_consumer_stays_fresh_and_a_killed_one_turns_it_red(monkeypatch):
    async def handler(payload):
        pass

    task = await _consume(monkeypatch, handler, [])
    await asyncio.sleep(HB * 4)  # idle for twice the stale age
    assert _status_and_body(_health_reply()) == (200, "ok")

    await _kill(task)
    await asyncio.sleep(HB * 3)
    status, body = _status_and_body(_health_reply())
    assert status == 503
    stale = json.loads(body)["stale"]
    assert list(stale) == ["topic/g/clf-w"] and stale["topic/g/clf-w"] > 2 * HB


async def test_a_handler_slower_than_the_stale_age_is_not_mistaken_for_dead(monkeypatch):
    """Three slow messages at concurrency 1: the reader is parked on the full
    queue, so only the handler's own heartbeat can keep the consumer fresh."""
    release = asyncio.Event()

    async def handler(payload):
        await release.wait()

    task = await _consume(monkeypatch, handler, _msgs(3))
    try:
        await asyncio.sleep(HB * 6)
        assert _status_and_body(_health_reply()) == (200, "ok")
    finally:
        release.set()
        await _kill(task)


async def test_reads_that_time_out_are_idle_until_redis_stops_answering_the_reclaim(monkeypatch):
    """The demo, in miniature. redis-py ends every idle XREADGROUP in a TimeoutError at
    BLOCK, and under CLIENT PAUSE too, so only the reclaim (every HEARTBEAT_S) tells
    idle from paused: paused, it times out as well and the consumer goes stale."""
    import redis.asyncio as aioredis

    class TimesOut(FakeRedis):
        paused = False

        async def xreadgroup(self, *a, **kw):
            await asyncio.sleep(0.01)
            raise aioredis.TimeoutError("Timeout reading from localhost")

        async def xautoclaim(self, *a, **kw):
            if self.paused:
                await asyncio.sleep(0.01)
                raise aioredis.TimeoutError("Timeout reading from localhost")
            return ("0-0", [])

    fake = TimesOut([])
    monkeypatch.setattr(stream, "get_redis", lambda: fake)

    async def handler(payload):
        pass

    task = asyncio.create_task(stream.consume("topic", "g", handler, consumer_name="clf-w", block_ms=1))
    try:
        await asyncio.sleep(HB * 4)
        assert _status_and_body(_health_reply()) == (200, "ok")  # idle
        fake.paused = True
        await asyncio.sleep(HB * 4)
        status, body = _status_and_body(_health_reply())
        assert status == 503 and list(json.loads(body)["stale"]) == ["topic/g/clf-w"]
        fake.paused = False
        await asyncio.sleep(HB * 3)
        assert _status_and_body(_health_reply()) == (200, "ok")  # answered again
    finally:
        await _kill(task)
