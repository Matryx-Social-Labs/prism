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

import asyncpg.exceptions as pg
import httpx
import openai
import pytest

from common import stream

pytestmark = pytest.mark.asyncio


class FakeRedis:
    """Just enough Redis for `consume`: hand out messages once, record acks."""

    broken = False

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

    async def zcard(self, k):
        return 0  # no topic here is in an outage

    async def zrem(self, k, m):
        return None

    def pipeline(self, transaction=False):
        return _Pipe(self)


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


# A message misread as a passing fault (T-025-b): a TimeoutError raised by the
# handler itself was retried for ever at warning level, never dead-lettered, never
# reported. An outage must still never drain the queue. The verdict lives in Redis,
# per topic: few distinct messages failing is poison, many is an outage.


class _Log:
    def __init__(self):
        self.errors: list[str] = []
        self.fields: list[dict] = []

    def error(self, name, **kw):
        self.errors.append(name)
        self.fields.append(kw)

    exception = error

    def warning(self, *a, **kw):
        pass

    info = warning


class _Pipe:
    def __init__(self, r):
        self.r, self.calls = r, []

    def __getattr__(self, name):
        return lambda *a, **kw: self.calls.append((name, a, kw))

    async def execute(self):
        if self.r.broken:
            raise ConnectionError("redis down")
        return [await getattr(self.r, n)(*a, **kw) for n, a, kw in self.calls]


class _Redis(FakeRedis):
    """Counters, sorted sets, SET NX EX and key expiry against the test's clock."""

    def __init__(self, clock, broken=False):
        super().__init__([])
        self.clock, self.broken = clock, broken
        self.kv, self.z, self.until, self.dead = {}, {}, {}, []

    def _live(self, k):
        if self.until.get(k, float("inf")) <= self.clock[0]:
            self.kv.pop(k, None)
            self.z.pop(k, None)
            self.until.pop(k, None)

    async def incr(self, k):
        self._live(k)
        self.kv[k] = self.kv.get(k, 0) + 1
        return self.kv[k]

    async def expire(self, k, s):
        self._live(k)
        if k in self.kv or k in self.z:
            self.until[k] = self.clock[0] + s
        return True

    async def delete(self, k):
        self.until.pop(k, None)
        self.z.pop(k, None)
        return self.kv.pop(k, None)

    async def zadd(self, k, members, xx=False):
        self._live(k)
        z = self.z.setdefault(k, {})
        z.update({m: t for m, t in members.items() if not xx or m in z})

    async def zrem(self, k, m):
        self._live(k)
        return self.z.get(k, {}).pop(m, None)

    async def zremrangebyscore(self, k, lo, hi):
        self._live(k)
        self.z[k] = {m: t for m, t in self.z.get(k, {}).items() if t > hi}

    async def zcard(self, k):
        self._live(k)
        return len(self.z.get(k, {}))

    async def set(self, k, v, nx=False, ex=None, keepttl=False):
        self._live(k)
        if nx and k in self.kv:
            return None
        self.kv[k] = v
        if ex:
            self.until[k] = self.clock[0] + ex
        elif not keepttl:
            self.until.pop(k, None)
        return True

    async def get(self, k):
        self._live(k)
        return self.kv.get(k)

    async def mget(self, keys):
        return [await self.get(k) for k in keys]

    async def xpending_range(self, *a, **kw):
        return [{"times_delivered": 1}]

    async def xadd(self, topic, fields, **kw):
        self.dead.append((topic, fields))


async def _nothing(*a, **kw):
    return None


def _patch(monkeypatch, clock, log):
    """A clock the test moves, no 5 s sleeps, a recording logger, no alert or timing I/O."""
    from common import timings

    monkeypatch.setattr(stream.asyncio, "sleep", _nothing)
    monkeypatch.setattr(stream, "time", lambda: clock[0])
    monkeypatch.setattr(stream, "logger", log)
    monkeypatch.setattr(stream, "_alert_dead_letter", _nothing)
    monkeypatch.setattr(timings, "count", _nothing)


@pytest.fixture
def harness(monkeypatch):
    clock, log = [1_000_000.0], _Log()
    _patch(monkeypatch, clock, log)
    return clock, log, _Redis(clock)


def _m(entry_id, **data):
    import json
    return (entry_id, {"data": json.dumps(data)})


async def _fail(payload):
    raise ConnectionError("database unavailable")


async def _deliver(fake, handler, ids, topic="topic"):
    for entry_id in [i for i in ids if i not in fake.acked]:  # an acked entry is never redelivered
        await stream._handle_one(fake, topic, "g", handler, _m(entry_id, id=entry_id))


def _failing_until(exc, times):
    """Raises `exc` on the first `times` calls, then succeeds."""
    left = [times]

    async def handler(payload):
        if left[0]:
            left[0] -= 1
            raise exc
    return handler


@pytest.mark.parametrize("exc, failures, dead", [
    (TimeoutError("wait_for inside the handler"), 6, True),
    ("held", 3, False),  # ExtractionClaimHeld: one 300 s lease refuses an entry about once
])
async def test_a_message_that_keeps_failing_while_others_succeed(harness, exc, failures, dead):
    from enrichment.consumer import ExtractionClaimHeld

    clock, log, fake = harness
    exc = ExtractionClaimHeld("held") if exc == "held" else exc
    poison = _failing_until(exc, failures)
    for delivery in range(1, failures + 2):
        await _deliver(fake, poison, ["p-0"])
        await _deliver(fake, _record_nothing, [f"ok-{delivery}"])
        if "p-0" in fake.acked:
            break
        clock[0] += 330  # redelivered only after STALE_CLAIM_IDLE_MS idle
    if dead:
        assert delivery == 6 and [t for t, _ in fake.dead] == ["topic.dead"]
        assert "TimeoutError" in fake.dead[0][1]["error"]
        assert len(log.errors) == 1, log.errors
        assert "transient:topic:p-0" not in fake.kv, "its counter outlived the dead letter"
        assert "p-0" not in fake.z["transient_ids:topic"], "it still counts as failing"
    else:
        assert fake.dead == [] and log.errors == []
    assert fake.acked.count("p-0") == 1


async def _record_nothing(payload):
    return None


async def test_a_lone_poisoned_message_on_a_quiet_topic_is_dead_lettered(harness):
    clock, log, fake = harness
    for delivery in range(1, 7):
        assert fake.dead == [], f"dead-lettered after {delivery - 1}"
        await _deliver(fake, _fail, ["p-0"])
        clock[0] += 330
    assert len(fake.dead) == 1 and fake.acked == ["p-0"]


_MANY = [f"{i}-0" for i in range(12)]


_REDELIVERY_S = stream.STALE_CLAIM_IDLE_MS / 1000


async def test_an_outage_loses_nothing_and_is_reported_once_per_window(harness):
    """Reported from ~10 min into the outage (its third redelivery), then once per 600 s."""
    clock, log, fake = harness
    for delivery in range(1, 5):
        await _deliver(fake, _fail, _MANY)
        assert log.errors == ([] if delivery < 3 else ["handler_transient_outage"]), delivery
        clock[0] += _REDELIVERY_S
    assert fake.dead == [] and fake.acked == []
    await _deliver(fake, _fail, _MANY)  # 1200 s in: the 600 s throttle has run out
    assert log.errors == ["handler_transient_outage"] * 2


async def test_a_message_leaves_an_outage_short_of_the_limit(harness):
    """Five failures, four of them as the canary in an outage, must not make its next
    ordinary blip a dead letter: its count is held three short of the limit."""
    clock, _, fake = harness
    four = _MANY[:4]
    # Four failing is an outage; each is canary once per 4 x 300 s, so 0-0 fails in
    # rounds 1, 2, 6, 10 and 14.
    await _rounds(clock, fake, _fail, 14, ids=four)
    assert fake.kv[f"transient:topic:{four[0]}"] == stream.TRANSIENT_OUTAGE_ALERT_AFTER
    clock[0] += stream.TRANSIENT_WINDOW_S  # the outage is over; the window is quiet
    for lone in range(1, 4):
        assert fake.dead == [], f"dead-lettered after {lone - 1} lone failures"
        await _deliver(fake, _fail, four[:1])
        clock[0] += 330
    assert len(fake.dead) == 1 and fake.acked == [four[0]]


async def test_a_flapping_outage_dead_letters_nothing(harness):
    clock, _, fake = harness
    for delivery in range(10):
        for i, entry_id in enumerate(_MANY):
            await _deliver(fake, _fail, [entry_id])
            await _deliver(fake, _record_nothing, [f"ok-{delivery}-{i}"])
        clock[0] += 330
    assert fake.dead == [] and not set(_MANY) & set(fake.acked)


async def test_an_outage_across_restarts_loses_nothing(harness, monkeypatch):
    """A restarted worker remembers nothing; Redis does."""
    import importlib

    clock, log, fake = harness
    for _ in range(4):
        importlib.reload(stream)
        _patch(monkeypatch, clock, log)
        await _deliver(fake, _fail, _MANY)
        clock[0] += _REDELIVERY_S
    assert fake.dead == [] and fake.acked == []
    assert log.errors == ["handler_transient_outage"]


async def test_another_topics_outage_does_not_shield_this_topics_poison(harness):
    clock, _, fake = harness
    for delivery in range(6):
        await _deliver(fake, _fail, _MANY, topic="other")
        await _deliver(fake, _record_nothing, [f"ok-{delivery}"], topic="other")
        await _deliver(fake, _fail, ["p-0"])
        clock[0] += 330
    assert [t for t, _ in fake.dead] == ["topic.dead"]


async def test_a_transient_failure_redis_cannot_judge_is_left_pending(harness):
    clock, _, fake = harness
    fake.broken = True
    for _ in range(12):
        await _deliver(fake, _fail, ["p-0"])
        clock[0] += 330
    assert fake.dead == [] and fake.acked == []


# A full disk or /dev/shm (T-025-c): Postgres raised DiskFullError for every message
# on 2026-10-16 and 2026-10-20, and each was dead-lettered on its first failure.
# A server that cannot serve anyone is an outage, never the message's fault.


def _as_sqlalchemy_raises(exc):
    """The chain a handler sees: SQLAlchemy's DBAPIError from the asyncpg dialect's
    translated error (the dialect's own table) from the driver's exception."""
    from sqlalchemy.dialects.postgresql.asyncpg import PGDialect_asyncpg
    from sqlalchemy.exc import DBAPIError

    # Deliberately mirrors the dialect's raise-from shape, checked against a real engine:
    # DBAPIError -> the dialect's Error (.orig) -> the asyncpg exception, by __cause__.
    table = PGDialect_asyncpg.import_dbapi()._asyncpg_error_translate
    adapted = next(table[c] for c in type(exc).__mro__ if c in table)(f"{type(exc)}: {exc}")
    adapted.sqlstate = exc.sqlstate
    adapted.__cause__ = exc
    wrapped = DBAPIError.instance("SELECT 1", {}, adapted, Exception)
    wrapped.__cause__ = adapted
    return wrapped


_FORMS = pytest.mark.parametrize("form", [lambda e: e, _as_sqlalchemy_raises], ids=["raw", "wrapped"])


@_FORMS
async def test_a_full_disk_across_a_topic_dead_letters_nothing(harness, form):
    async def disk_full(payload):
        raise form(pg.DiskFullError("could not resize shared memory segment: No space left on device"))

    clock, log, fake = harness
    for _ in range(4):
        await _deliver(fake, disk_full, _MANY)
        clock[0] += _REDELIVERY_S
    assert fake.dead == [] and fake.acked == []
    assert log.errors == ["handler_transient_outage"]
    assert log.fields[0]["cause"] == "DiskFullError"


@_FORMS
@pytest.mark.parametrize("cls", [
    pg.DiskFullError, pg.OutOfMemoryError, pg.TooManyConnectionsError, pg.ConfigurationLimitExceededError,
    pg.InsufficientResourcesError, pg.CannotConnectNowError, pg.AdminShutdownError, pg.CrashShutdownError,
], ids=lambda c: c.__name__)
async def test_a_server_that_cannot_serve_is_transient(cls, form):
    assert stream._is_transient(form(cls("server unavailable")))


def _provider_error(status: int) -> openai.APIStatusError:
    response = httpx.Response(status, request=httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions"))
    return openai.OpenAI(api_key="x")._make_status_error("Provider returned error", body=None, response=response)


# T-096-h: OpenRouter's 502s on 2026-12-15 dead-lettered 559 classified.items in an hour.
@pytest.mark.parametrize("status", [500, 502, 503])
async def test_a_provider_5xx_is_transient(status):
    exc = _provider_error(status)
    assert stream._is_transient(exc) is exc
    try:
        raise RuntimeError("extraction failed") from exc
    except RuntimeError as chained:
        assert stream._is_transient(chained) is exc


_MODEL_REQUEST = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")


@pytest.mark.parametrize("error, cause", [
    (lambda: _provider_error(502), "InternalServerError"),
    (lambda: openai.APITimeoutError(request=_MODEL_REQUEST), "APITimeoutError"),
], ids=["5xx", "timeout"])
async def test_a_provider_outage_across_a_topic_dead_letters_nothing(harness, error, cause):
    async def provider_down(payload):
        raise error()

    clock, log, fake = harness
    for _ in range(4):
        await _deliver(fake, provider_down, _MANY)
        clock[0] += _REDELIVERY_S
    assert fake.dead == [] and fake.acked == []
    assert log.errors == ["handler_transient_outage"]
    assert log.fields[0]["cause"] == cause


# T-096-j: "APITimeoutError" has no "connect" in its name, so the class-name test missed it.
async def test_a_model_call_that_times_out_is_transient():
    exc = openai.APITimeoutError(request=_MODEL_REQUEST)
    assert stream._is_transient(exc) is exc


async def test_a_model_timeout_raised_from_an_httpx_read_timeout_is_transient():
    try:
        raise openai.APITimeoutError(request=_MODEL_REQUEST) from httpx.ReadTimeout(
            "timed out", request=_MODEL_REQUEST
        )
    except openai.APITimeoutError as exc:
        assert stream._is_transient(exc) is exc


async def test_a_handler_error_wrapping_a_model_timeout_is_transient():
    timeout = openai.APITimeoutError(request=_MODEL_REQUEST)
    try:
        raise RuntimeError("extraction failed") from timeout
    except RuntimeError as chained:
        assert stream._is_transient(chained) is timeout


@pytest.mark.parametrize("status", [400, 404, 422])
async def test_a_provider_4xx_is_not_transient(status):
    assert not stream._is_transient(_provider_error(status))


@_FORMS
@pytest.mark.parametrize("cls", [pg.QueryCanceledError, pg.UniqueViolationError], ids=lambda c: c.__name__)
async def test_a_statement_timeout_or_a_bad_row_is_not_transient(cls, form):
    assert not stream._is_transient(form(cls("the query's own fault")))


# Held messages re-ran their paid work (T-025-d): during an outage every pending message was
# redelivered every 300 s and re-ran its handler, paying again for an extraction before the
# failing write. Now one message per redelivery window, the canary, runs; the rest are held.
# And an outage ends: past OUTAGE_MAX_S a message that still fails is poison, not an outage.


def _counting(fails):
    """A handler that records each call and raises while `fails(payload)` says so."""
    calls: list[dict] = []

    async def handler(payload):
        calls.append(payload)
        if fails(payload):
            raise pg.DiskFullError("could not resize shared memory segment: No space left on device")

    return handler, calls


async def _rounds(clock, fake, handler, n, ids=_MANY, step=_REDELIVERY_S):
    for _ in range(n):
        await _deliver(fake, handler, ids)
        clock[0] += step


async def test_an_hour_long_outage_runs_one_canary_per_window(harness):
    clock, _, fake = harness
    handler, calls = _counting(lambda p: True)
    await _rounds(clock, fake, handler, 12)  # one hour, every message redelivered every 300 s
    # The bound is 12 + 11 (once each, plus a canary per window); 144 before. Here: 4 failures
    # open the outage, then one canary in each of the 12 windows.
    assert len(calls) == 16, f"{len(calls)} paid calls"
    assert fake.dead == [] and fake.acked == []


async def test_held_messages_keep_the_outage_alive_past_its_window(harness):
    """With redeliveries a little over 300 s apart only three canary failures fit in the
    900 s window: without the holds the outage would lapse and every message re-run."""
    clock, _, fake = harness
    handler, calls = _counting(lambda p: True)
    await _rounds(clock, fake, handler, 5, step=330)  # 1,650 s
    before = len(calls)
    await _rounds(clock, fake, handler, 1)
    assert len(calls) - before == 1, "the outage lapsed while its messages were held"
    assert fake.dead == [] and fake.acked == []


async def test_a_canary_that_succeeds_lets_the_rest_drain(harness):
    clock, _, fake = harness
    down = [True]
    handler, calls = _counting(lambda p: down[0])
    await _rounds(clock, fake, handler, 2)
    down[0], before = False, len(calls)
    # The first comes before any canary has succeeded and is held; the rest drain behind the
    # canary, and the held one at its next redelivery: two rounds, not one window per message.
    await _rounds(clock, fake, handler, 2)
    assert sorted(fake.acked) == sorted(_MANY) and len(calls) - before == 12
    assert fake.dead == []


async def test_a_poisoned_message_cannot_keep_the_canary_after_an_outage(harness):
    """The oldest pending message is first in every reclaim. A poisoned one must not win
    the canary every window and hold the healthy messages behind it for six hours."""
    clock, _, fake = harness
    down = [True]
    handler, _ = _counting(lambda p: down[0] or p["id"] == "0-0")
    ids = [f"{i}-0" for i in range(12)]
    await _rounds(clock, fake, handler, 1, ids=ids)
    down[0] = False  # the database is back; message 0 is poisoned
    for _ in range(2):
        await _deliver(fake, handler, ids)
        clock[0] += _REDELIVERY_S
    assert sorted(fake.acked) == sorted(ids[1:])


@_FORMS
@pytest.mark.parametrize("cls", [pg.ConfigurationLimitExceededError, pg.OutOfMemoryError], ids=["53400", "53200"])
async def test_per_query_resource_errors_are_dead_lettered_when_the_outage_runs_out(harness, form, cls):
    """53400 (temp_file_limit) and 53200 (lock memory) can be one query's own fault."""

    async def resource(payload):
        raise form(cls("temporary file size exceeds temp_file_limit"))

    clock, log, fake = harness
    start = clock[0]
    while clock[0] - start < stream.OUTAGE_MAX_S:
        await _deliver(fake, resource, _MANY)
        assert fake.dead == [], f"dead-lettered {clock[0] - start:.0f} s in"
        clock[0] += _REDELIVERY_S
    for _ in range(2):  # by six hours plus one redelivery
        await _deliver(fake, resource, _MANY)
        clock[0] += _REDELIVERY_S
    assert sorted(f["entry_id"] for _, f in fake.dead) == sorted(_MANY)
    assert sorted(fake.acked) == sorted(_MANY)
    assert log.errors.count("handler_failed") == 12


async def test_a_second_outage_after_a_recovery_gets_its_own_six_hours(harness):
    clock, _, fake = harness
    down = [True]
    handler, _ = _counting(lambda p: down[0])
    await _rounds(clock, fake, handler, 60)  # five hours down
    down[0] = False
    await _rounds(clock, fake, handler, 2)
    assert sorted(fake.acked) == sorted(_MANY)
    clock[0] += stream.TRANSIENT_WINDOW_S  # quiet: the outage's clock lapses
    down[0], fresh = True, [f"b{i}-0" for i in range(12)]
    await _rounds(clock, fake, handler, 24, ids=fresh)  # two more hours down
    assert fake.dead == [], "the second outage inherited the first one's clock"


async def test_a_dead_letter_leaves_the_outage_set(harness):
    """Messages acked for their own fault must not linger in the outage set: four of them
    held a recovered topic in an outage, and holds kept its clock for a later outage."""
    clock, _, fake = harness
    down, bad = [True], {"0-0", "1-0", "2-0", "3-0"}
    handler, _ = _counting(lambda p: down[0])

    async def mixed(payload):
        if payload["id"] in bad:
            raise ValueError("bad payload")
        await handler(payload)

    await _rounds(clock, fake, handler, 1)  # the outage opens; 4-0 is its canary
    down[0] = False
    # 4-0 (already a canary) is held, 5-0 succeeds as canary, the rest drain; 0-0..3-0 dead.
    await _rounds(clock, fake, mixed, 1, ids=_MANY[4:] + _MANY[:4])
    assert sorted(f["entry_id"] for _, f in fake.dead) == sorted(bad)
    await _rounds(clock, fake, mixed, 1, ids=_MANY[4:5])
    assert "4-0" in fake.acked, "dead letters kept the recovered topic in an outage"
    # A separate outage 40 min later runs its own six hours.
    clock[0] += 40 * 60
    down[0], fresh = True, [f"b{i}-0" for i in range(12)]
    await _rounds(clock, fake, handler, int((stream.OUTAGE_MAX_S - 1800) // _REDELIVERY_S), ids=fresh)
    assert len(fake.dead) == 4, "the later outage inherited the old clock"
