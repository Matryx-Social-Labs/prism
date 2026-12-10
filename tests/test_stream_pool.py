"""One slow message must not idle every other worker.

The consumer used to read a batch, gather() all of it, and only read the next
batch once EVERY message had finished. With enrichment's batch_size == concurrency
== 12 the semaphore bounded nothing and throughput became
`batch_size / slowest-of-the-batch` instead of `concurrency / mean`.

That is worth a test rather than a comment because it is INVISIBLE in production:
nothing errors, no message is lost, the queue just drains slower than the maths
says it should. It went unnoticed long enough for 1,023 relevant articles to be
collected, paid for, and never enriched.
"""

import asyncio

import pytest

from common import stream

pytestmark = pytest.mark.asyncio


class FakeRedis:
    """Just enough Redis for `consume`: hand out messages once, record acks."""

    def __init__(self, messages: list[tuple[str, dict]]):
        self._to_deliver = list(messages)
        self.acked: list[str] = []

    async def xgroup_create(self, *a, **kw):
        return True

    async def xautoclaim(self, *a, **kw):
        return ("0-0", [])

    async def xreadgroup(self, group, consumer, streams, count=10, block=0):
        if not self._to_deliver:
            await asyncio.sleep(0.01)   # idle stream: let the loop breathe
            return []
        batch, self._to_deliver = self._to_deliver[:count], self._to_deliver[count:]
        return [("topic", batch)]

    async def xack(self, topic, group, entry_id):
        self.acked.append(entry_id)


async def _run(handler, messages, concurrency, monkeypatch, timeout=2.0):
    fake = FakeRedis(messages)
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    task = asyncio.create_task(
        stream.consume("topic", "g", handler, concurrency=concurrency,
                       batch_size=len(messages), block_ms=1)
    )
    try:
        await asyncio.wait_for(asyncio.shield(_drain(fake, len(messages))), timeout)
    finally:
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    return fake


async def _drain(fake, n):
    while len(fake.acked) < n:
        await asyncio.sleep(0.005)


def _msgs(n):
    import json
    return [(f"{i}-0", {"data": json.dumps({"n": i})}) for i in range(n)]


async def test_a_slow_message_does_not_stall_the_messages_behind_it(monkeypatch):
    """THE REGRESSION, and it only shows across BATCH BOUNDARIES.

    A first attempt at this test used a single batch, where one straggler among
    four with four slots looks identical under either design — and the mutation
    (restoring the gather-the-batch barrier) passed. The defect is that the next
    READ waited for the current batch to fully drain, so it needs a second batch
    to be observable at all.

    Eight messages, four at a time, four workers. Message 0 blocks forever. The
    rest of its batch AND the whole second batch must still get through; under
    the old shape messages 4-7 were never even read.
    """
    started = asyncio.Event()
    release = asyncio.Event()
    done: list[int] = []

    async def handler(payload):
        if payload["n"] == 0:
            started.set()
            await release.wait()
        done.append(payload["n"])

    fake = FakeRedis(_msgs(8))
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    task = asyncio.create_task(
        stream.consume("topic", "g", handler, concurrency=4, batch_size=4, block_ms=1)
    )
    try:
        await asyncio.wait_for(started.wait(), 2)
        for _ in range(400):
            if sorted(done) == [1, 2, 3, 4, 5, 6, 7]:
                break
            await asyncio.sleep(0.005)
        assert sorted(done) == [1, 2, 3, 4, 5, 6, 7], (
            f"expected everything but the blocked message to finish; got {sorted(done)} — "
            "the batch barrier is back and the second batch is never read"
        )
        assert 0 not in done
    finally:
        release.set()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task


async def test_every_message_is_acked_exactly_once(monkeypatch):
    """The pool must not drop or double-handle work."""
    seen: list[int] = []

    async def handler(payload):
        seen.append(payload["n"])

    fake = await _run(handler, _msgs(12), 4, monkeypatch)
    assert sorted(seen) == list(range(12))
    assert len(fake.acked) == 12 and len(set(fake.acked)) == 12


async def test_concurrency_one_stays_strictly_sequential(monkeypatch):
    """Correlation depends on this: two articles for the same real event must not
    race match-or-create, or the cluster splits."""
    overlap = 0
    inside = 0

    async def handler(payload):
        nonlocal overlap, inside
        inside += 1
        overlap = max(overlap, inside)
        await asyncio.sleep(0.01)
        inside -= 1

    await _run(handler, _msgs(6), 1, monkeypatch)
    assert overlap == 1, f"{overlap} handlers ran at once at concurrency=1"


async def test_a_failing_handler_does_not_kill_its_worker(monkeypatch):
    """A poison message must cost one message, not one worker. A silently dead
    worker is permanent capacity loss that looks exactly like a slow day."""
    handled: list[int] = []

    async def handler(payload):
        if payload["n"] == 0:
            raise RuntimeError("poison")
        handled.append(payload["n"])

    fake = await _run(handler, _msgs(5), 1, monkeypatch)
    assert sorted(handled) == [1, 2, 3, 4]
    assert len(fake.acked) == 5      # the poison message is acked, not retried forever


async def test_a_permanent_failure_is_dead_lettered_and_acked(monkeypatch):
    """A poison payload remains inspectable while the stream moves on."""
    class Fake(FakeRedis):
        def __init__(self, messages):
            super().__init__(messages)
            self.dead = []
        async def xpending_range(self, topic, group, min, max, count):
            return [{"times_delivered": 1}]
        async def xadd(self, topic, fields, **kw):
            self.dead.append((topic, fields))
    handled = []
    async def handler(p):
        handled.append(p)
        raise ValueError("bad payload")
    fake = Fake(_msgs(1))
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    task = asyncio.create_task(stream.consume("topic", "g", handler, concurrency=1, batch_size=1, block_ms=1))
    try:
        await asyncio.wait_for(asyncio.shield(_drain(fake, 1)), 2.0)
    finally:
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    assert handled == [{"n": 0}]
    assert fake.dead and fake.dead[0][0] == "topic.dead"
    assert "ValueError" in fake.dead[0][1]["error"]
    assert fake.acked == ["0-0"]


async def test_a_transient_failure_is_never_dead_lettered_by_delivery_count(monkeypatch):
    """An outage is not a poison article, even after many re-deliveries."""
    class Fake(FakeRedis):
        def __init__(self):
            super().__init__([])
            self.dead = []

        async def xpending_range(self, *args, **kwargs):
            return [{"times_delivered": 99}]

        async def xadd(self, topic, fields, **kwargs):
            self.dead.append((topic, fields))

    async def handler(payload):
        raise ConnectionError("provider unavailable")

    async def no_wait(_seconds):
        return None

    monkeypatch.setattr(stream.asyncio, "sleep", no_wait)
    fake = Fake()
    await stream._handle_one(fake, "topic", "g", handler, _msgs(1)[0])
    assert fake.acked == []
    assert fake.dead == []


async def test_a_high_delivery_message_can_recover_and_ack():
    """A message previously hit by an outage must still execute after recovery."""
    class Fake(FakeRedis):
        async def xpending_range(self, *args, **kwargs):
            return [{"times_delivered": 99}]

    handled = []
    fake = Fake([])
    await stream._handle_one(
        fake,
        "topic",
        "g",
        lambda payload: _record(handled, payload),
        _msgs(1)[0],
    )
    assert handled == [{"n": 0}]
    assert fake.acked == ["0-0"]


async def _record(target, value):
    target.append(value)


# A message misread as a passing fault (T-025-b): a TimeoutError raised by the
# handler itself was retried for ever at warning level, never dead-lettered, never
# reported. An outage must still never drain the queue.


@pytest.fixture(autouse=True)
def _fresh_transient_run(monkeypatch):
    """The run of transient failures is process state: never carry it between tests."""
    monkeypatch.setattr(stream, "_transient_since", None)
    monkeypatch.setattr(stream, "_transient_alerted", False)


class _Log:
    def __init__(self):
        self.errors: list[str] = []

    def error(self, name, **kw):
        self.errors.append(name)

    exception = error

    def warning(self, *a, **kw):
        pass

    info = warning


class _Pipe:
    def __init__(self, r):
        self.r, self.keys = r, []

    def incr(self, key):
        self.keys.append(key)

    def expire(self, key, ttl):
        pass

    async def execute(self):
        if self.r.count_fails:
            raise ConnectionError("redis down")
        out = []
        for key in self.keys:
            self.r.counts[key] = self.r.counts.get(key, 0) + 1
            out += [self.r.counts[key], True]
        return out


class _CountingRedis(FakeRedis):
    def __init__(self, count_fails=False):
        super().__init__([])
        self.dead, self.counts, self.count_fails = [], {}, count_fails

    def pipeline(self, transaction=False):
        return _Pipe(self)

    async def xpending_range(self, *a, **kw):
        return [{"times_delivered": 1}]

    async def xadd(self, topic, fields, **kw):
        self.dead.append((topic, fields))


@pytest.fixture
def harness(monkeypatch):
    """A clock the test moves, no 5 s sleeps, a recording logger, no alert or timing I/O."""
    clock = [1000.0]
    log = _Log()

    async def nothing(*a, **kw):
        return None

    monkeypatch.setattr(stream.asyncio, "sleep", nothing)
    monkeypatch.setattr(stream, "monotonic", lambda: clock[0])
    monkeypatch.setattr(stream, "logger", log)
    monkeypatch.setattr(stream, "_alert_dead_letter", nothing)
    from common import timings
    monkeypatch.setattr(timings, "count", nothing)
    return clock, log


def _poison():
    import json
    return ("p-0", {"data": json.dumps({"poison": True})})


async def _ok(payload):
    return None


async def test_a_handler_that_always_times_out_is_dead_lettered_after_the_limit(harness):
    """Other messages succeed between its deliveries, so it is the message, not the infrastructure."""
    clock, log = harness
    fake = _CountingRedis()

    async def handler(payload):
        if payload.get("poison"):
            raise TimeoutError("wait_for inside the handler")

    for delivery in range(1, stream.TRANSIENT_FAILURES_BEFORE_DEAD + 1):
        assert fake.dead == [], f"dead-lettered after {delivery - 1} deliveries"
        await stream._handle_one(fake, "topic", "g", handler, _poison())
        await stream._handle_one(fake, "topic", "g", handler, _msgs(1)[0])
        clock[0] += 330  # redelivered only after STALE_CLAIM_IDLE_MS idle
    assert [t for t, _ in fake.dead] == ["topic.dead"]
    assert "TimeoutError" in fake.dead[0][1]["error"]
    assert fake.acked.count("p-0") == 1
    assert len(log.errors) == 1, log.errors


async def test_an_outage_loses_nothing_and_is_reported_once_per_run(harness):
    """Every delivery of every message fails, nothing succeeds: an outage, not poison."""
    clock, log = harness
    fake = _CountingRedis()

    async def down(payload):
        raise ConnectionError("database unavailable")

    async def outage():
        for _ in range(50):
            for message in (_poison(), _msgs(1)[0]):
                await stream._handle_one(fake, "topic", "g", down, message)
            clock[0] += 30

    await outage()  # 100 deliveries over 1500 s
    assert fake.dead == [] and fake.acked == []
    assert log.errors == ["handler_transient_outage"]

    await stream._handle_one(fake, "topic", "g", _ok, _msgs(1)[0])  # recovery closes the run
    await outage()
    assert fake.dead == [] and fake.acked == ["0-0"]
    assert log.errors == ["handler_transient_outage"] * 2


async def test_an_uncountable_transient_failure_is_left_pending(harness):
    """Redis cannot count it: not knowing is not a reason to drop it."""
    clock, _ = harness
    fake = _CountingRedis(count_fails=True)

    async def handler(payload):
        if payload.get("poison"):
            raise TimeoutError("slow")

    for _ in range(stream.TRANSIENT_FAILURES_BEFORE_DEAD * 2):
        await stream._handle_one(fake, "topic", "g", handler, _poison())
        await stream._handle_one(fake, "topic", "g", handler, _msgs(1)[0])
        clock[0] += 330
    assert fake.dead == []
    assert "p-0" not in fake.acked


async def test_a_held_extraction_claim_is_not_dead_lettered(harness):
    """The lease is never renewed and lasts STALE_CLAIM_IDLE_MS, the same as the
    redelivery idle, so one lease refuses this entry about once. Worst case: three
    refusals in a row (a holder and twins taking successive leases), others
    succeeding between them; then the lease is free and the item is extracted."""
    from enrichment.consumer import ExtractionClaimHeld

    clock, _ = harness
    fake = _CountingRedis()
    refusals = [3]

    async def handler(payload):
        if payload.get("poison") and refusals[0]:
            refusals[0] -= 1
            raise ExtractionClaimHeld("held")

    for _ in range(4):
        await stream._handle_one(fake, "topic", "g", handler, _poison())
        await stream._handle_one(fake, "topic", "g", handler, _msgs(1)[0])
        clock[0] += 330
    assert fake.dead == []
    assert fake.acked.count("p-0") == 1


async def test_a_long_handler_renews_its_claim(monkeypatch):
    """While a handler runs past the idle threshold its message must not look
    abandoned: the heartbeat XCLAIMs it (JUSTID) on an interval."""
    class Fake(FakeRedis):
        def __init__(self, messages):
            super().__init__(messages)
            self.claims = []
        async def xpending_range(self, *a, **kw):
            return [{"times_delivered": 1}]
        async def xclaim(self, topic, group, consumer, min_idle_time, message_ids, justid):
            self.claims.append((message_ids, justid))
    monkeypatch.setattr(stream, "HEARTBEAT_S", 0.02)
    async def slow(p):
        await asyncio.sleep(0.1)
    fake = Fake(_msgs(1))
    monkeypatch.setattr(stream, "get_redis", lambda: fake)
    task = asyncio.create_task(stream.consume("topic", "g", slow, consumer_name="w1", concurrency=1, batch_size=1, block_ms=1))
    try:
        await asyncio.wait_for(asyncio.shield(_drain(fake, 1)), 2.0)
    finally:
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    assert len(fake.claims) >= 2 and all(j is True for _, j in fake.claims)
