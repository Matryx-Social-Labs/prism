"""Streaming spine — Redis Streams for the prototype.

Every stage is a consumer of one topic and a producer to the next
(ARCHITECTURE.md "stream, not batch"). This module is the only place that
talks to the broker, so swapping Redis Streams for Kafka/Redpanda/NATS
later means reimplementing publish/consume, not touching stage logic.
"""

import asyncio
import json
from collections.abc import Awaitable, Callable
from time import monotonic, time

import redis.asyncio as aioredis
from asyncpg.exceptions import (
    AdminShutdownError,
    CannotConnectNowError,
    CrashShutdownError,
    InsufficientResourcesError,
)
from openai import APIConnectionError, APIStatusError

from common.config import get_settings
from common.db import QUERY_CANCELED, sqlstate_in_chain
from common.logging import get_logger

logger = get_logger(__name__)

# Topics per docs/DB-SCHEMA.md (feed.updates deferred with real personalization)
RAW_ITEMS = "raw.items"
CLASSIFIED_ITEMS = "classified.items"
ENRICHED_ITEMS = "enriched.items"

# Every stream and the group that consumes it. `backlog()` reports on these and
# tools/redrive_dead re-drives their dead letters; one list so a new stage
# cannot be reported on and forgotten by the other.
TOPIC_GROUPS: tuple[tuple[str, str], ...] = (
    (RAW_ITEMS, "classification"),
    (CLASSIFIED_ITEMS, "enrichment"),
    (ENRICHED_ITEMS, "correlation"),
)
ADMIN_TRIGGERS = "admin.triggers"  # api -> worker: run ingestion now

_redis: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        # No health_check_interval: its PING desyncs blocking XREADGROUP
        # reads (every read then times out). Keepalive + connect timeout only.
        _redis = aioredis.from_url(
            get_settings().redis_url,
            decode_responses=True,
            socket_connect_timeout=10,
            socket_keepalive=True,
        )
    return _redis


# Redis streams do NOT drop entries on XACK — an acknowledged message stays in
# the stream forever unless something trims it. Nothing did, so every topic grew
# without bound: measured in production at 306,509 entries across five streams
# (raw.items alone at 141,185). That ends with Redis hitting its memory limit and
# the pipeline stopping, with no prior symptom.
#
# `approximate=True` lets Redis trim on radix-node boundaries, which is far
# cheaper than exact trimming and overshoots by at most a node. The cap is huge
# relative to throughput (~1k items per 30-minute ingest run), so a consumer that
# is behind — or reclaiming after a crash, which XAUTOCLAIM allows up to 5 min —
# has orders of magnitude of headroom before anything it still needs is trimmed.
STREAM_MAXLEN = get_settings().prism_stream_maxlen


async def backlog() -> dict[str, dict[str, int]]:
    """Undelivered, in-flight, stalled, and dead-letter counts per topic.

    `pending` is the consumer group's PEL — messages handed out and not yet
    acked. `waiting` is what has not been handed out at all: the number that
    grows without limit when a stage cannot keep up, and the one nobody could
    see while 1,023 articles were dropped.

    Best-effort by construction. This is called from /healthz, so a Redis hiccup
    must degrade the report, never fail the health check.
    """
    r = get_redis()
    out: dict[str, dict[str, int]] = {}
    for topic, group in TOPIC_GROUPS:
        report = {
            "waiting": -1,
            "pending": -1,
            "oldest_pending_ms": -1,
            "dead_lettered": -1,
        }
        try:
            groups = await r.xinfo_groups(topic)
            info = next((g for g in groups if str(g.get("name")) == group), {})
            report["waiting"] = int(info.get("lag") or 0)
            report["pending"] = int(info.get("pending") or 0)
            if report["pending"] == 0:
                report["oldest_pending_ms"] = 0
            else:
                try:
                    rows = await r.xpending_range(topic, group, min="-", max="+", count=1)
                    row = rows[0] if rows else {}
                    report["oldest_pending_ms"] = int(
                        row.get("time_since_delivered", row.get("idle", -1))
                    )
                except Exception:
                    # Queue depth is still useful if only XPENDING detail fails.
                    pass
        except Exception:
            pass  # -1 means unknown, not zero
        try:
            report["dead_lettered"] = int(await r.xlen(f"{topic}.dead"))
        except Exception:
            pass
        out[topic] = report
    return out


_PAGE = 1000  # entries per Redis call in unacked_raw_item_ids


def _raw_item_id(fields: dict) -> str | None:
    try:
        raw_item_id = json.loads(fields["data"])["raw_item_id"]
    except (KeyError, TypeError, ValueError):
        return None
    return str(raw_item_id) if raw_item_id else None


async def _ids_after(r, topic: str, start: str) -> set[str]:
    """raw_item_ids of every entry after `start` (exclusive), page by page."""
    out: set[str] = set()
    while True:
        page = await r.xrange(topic, min=f"({start}", max="+", count=_PAGE)
        out |= {i for _, fields in page if (i := _raw_item_id(fields))}
        if len(page) < _PAGE:
            return out
        start = page[-1][0]


async def _ids_pending(r, topic: str, group: str) -> set[str]:
    """raw_item_ids of the entries `group` was handed and has not acked."""
    out: set[str] = set()
    start = "-"
    while True:
        rows = await r.xpending_range(topic, group, min=start, max="+", count=_PAGE)
        pipe = r.pipeline(transaction=False)
        for row in rows:
            pipe.xrange(topic, min=row["message_id"], max=row["message_id"], count=1)
        for found in await pipe.execute() if rows else []:
            out |= {i for _, fields in found if (i := _raw_item_id(fields))}
        if len(rows) < _PAGE:
            return out
        start = f"({rows[-1]['message_id']}"


async def unacked_raw_item_ids(topic: str, group: str) -> set[str]:
    """The raw_item_id of every entry of `topic` that `group` has not acked:
    handed out and pending, or never handed out at all. Raises when Redis cannot
    answer; the caller decides what not knowing means."""
    r = get_redis()
    if not await r.exists(topic):
        return set()
    groups = await r.xinfo_groups(topic)
    info = next((g for g in groups if str(g.get("name")) == group), None)
    if info is None:  # nothing has consumed this topic yet
        return await _ids_after(r, topic, "0-0")
    return await _ids_pending(r, topic, group) | await _ids_after(r, topic, str(info["last-delivered-id"]))


async def publish(topic: str, message: dict) -> str:
    """Publish a JSON message to a topic. Returns the stream entry id."""
    r = get_redis()
    entry_id = await r.xadd(
        topic, {"data": json.dumps(message, default=str)},
        maxlen=STREAM_MAXLEN, approximate=True,
    )
    return entry_id


STALE_CLAIM_IDLE_MS = 300_000  # reclaim messages a dead consumer held > 5 min
# A live handler renews its claim this often, so a message being processed for
# longer than the idle threshold (an LLM cooldown of 120s, retries, a slow
# model) is never mistaken for a dead consumer's and worked twice. Measured
# 2026-09-17: six raw items got two articles each this way under the 402s.
HEARTBEAT_S = 60
# A handler hung past this stops renewing: its idle clock runs, XAUTOCLAIM hands
# the entry to another slot, and requeue_stalled's "still queued" stops protecting it.
HEARTBEAT_MAX_S = 1800
# A statement that timed out is retried while the database may only have been
# busy; one that keeps timing out is the query, not the load, and each enrichment
# redelivery re-pays for the extraction. The entry's timeouts are counted (not its
# deliveries: a reclaim after a deploy is not a timeout); this one dead-letters.
STATEMENT_TIMEOUTS_BEFORE_DEAD = 3
STATEMENT_TIMEOUTS_TTL_S = 86400
COUNT_TIMEOUT_S = 1.0  # the client has no read timeout; a stalled count leaves the entry pending
# Transient failures are judged per topic, in Redis (so replicas and restarts agree):
# few distinct messages failing is poison, many is an outage. A pending entry is
# redelivered only after STALE_CLAIM_IDLE_MS (300 s) idle, so 6 failures >= 30 min.
TRANSIENT_FAILURES_BEFORE_DEAD = 6
# Three redelivery cycles: a message that is still failing is always in the window.
TRANSIENT_WINDOW_S = 900
# More distinct messages failing in the window than this is an outage: never dead-lettered.
# Accepted: on a topic with at most 3 in flight, an outage over ~30 min dead-letters those
# (at most 3, with the email), and each dead letter counts against its raw item, so an
# outage of roughly 1.5-2 h can mark those items failed for good (requeue_stalled).
TRANSIENT_POISON_MAX_MESSAGES = 3
# An outage is reported from its third redelivery (~10 min in): a restart blip never is.
# A message's count is held here during an outage, so it leaves three failures short of the limit.
TRANSIENT_OUTAGE_ALERT_AFTER = 3
# One outage line per topic per 10 min, across messages, replicas and restarts.
TRANSIENT_OUTAGE_ALERT_S = 600
TRANSIENT_BACKOFF_S = 5  # a worker's pause after a transient failure or a hold: a walk, not a spin
# During an outage one message per redelivery window runs (the canary); the rest are held,
# so a held enrichment is not re-paid every 5 min (T-025-d). A database probe could not
# stand in: SELECT 1 passes while /dev/shm is full, and that is when the paid re-runs happen.
REDELIVERY_S = STALE_CLAIM_IDLE_MS // 1000
# An outage ends six hours after its first failure: 3.6x the longest measured (1 h 40 min,
# 2026-10-16), at most 72 canaries per topic (~$0.04 at $0.00053). Past it a message that
# still fails is poison (53400 temp_file_limit, 53200 lock memory) and is dead-lettered.
# Ceiling: an outage that really lasts longer dead-letters its messages, as before T-025-c.
OUTAGE_MAX_S = 6 * 3600
_RECOVERED = "recovered"  # the canary slot's value for one window after a canary succeeds

# The worker's /healthz reads these: when each consumer last showed it is alive (monotonic s),
# keyed "topic/group/consumer". In-process only; a consumer never started is never stale.
_beats: dict[str, float] = {}


def beat(topic: str, group: str, consumer_name: str) -> None:
    _beats[f"{topic}/{group}/{consumer_name}"] = monotonic()


def stale_consumers() -> dict[str, float]:
    """Consumers silent for over 2 x HEARTBEAT_S, with their age in seconds. A live one beats
    on every reclaim (every HEARTBEAT_S), every message and every claim renewal of a long handler."""
    now, limit = monotonic(), 2 * HEARTBEAT_S  # at call time: tests shrink HEARTBEAT_S
    return {k: round(now - t, 1) for k, t in _beats.items() if now - t > limit}


async def consume(
    topic: str,
    group: str,
    handler: Callable[[dict], Awaitable[None]],
    consumer_name: str = "worker-1",
    block_ms: int = 5000,
    batch_size: int = 10,
    concurrency: int = 1,
) -> None:
    """Consume a topic forever with a consumer group.

    Permanent failures are logged, copied to ``<topic>.dead``, and acked — the
    DB keeps the authoritative state, so a stage can be re-driven from persisted
    rows; poison messages must not wedge the stream. Transient infrastructure
    failures remain pending and recover through XAUTOCLAIM, unless only a few
    entries keep failing (_transient_poisoned). Messages
    stranded in a dead consumer's pending list (e.g. after a restart under
    a different consumer name) are reclaimed via XAUTOCLAIM.

    `concurrency` is the number of PERSISTENT workers, safe above 1 only for
    handlers whose items are independent (classification, enrichment);
    correlation must stay at 1 or concurrent articles for the same real event
    would race the match-or-create and split the cluster.
    """
    r = get_redis()
    try:
        await r.xgroup_create(topic, group, id="0", mkstream=True)
    except aioredis.ResponseError as e:
        if "BUSYGROUP" not in str(e):
            raise

    logger.info("consumer_started", topic=topic, group=group, consumer=consumer_name)
    beat(topic, group, consumer_name)  # registered: one that never proves life goes stale

    # A POOL OF PERSISTENT WORKERS, not a batch drained under gather().
    #
    # The previous shape read a batch, gather()ed all of it, and only read the
    # next batch once EVERY message had finished. With batch_size == concurrency
    # == 12 for enrichment the semaphore bounded nothing, and throughput was
    # batch_size / slowest-of-the-batch rather than concurrency / mean: one slow
    # article idled eleven workers until it returned.
    #
    # That is the ceiling nobody could find, and it is why the note in
    # worker/__main__.py concluding "the ceiling is per-article latency, not slot
    # count" was wrong. Components measured 2026-09-04 — fulltext 0.42s median,
    # embed 0.107s, extract 2.61s — total ~3.14s, which across 12 slots is
    # ~13,700 articles/hour. The best hour ever observed was ~546 and the
    # 2026-09-03 run managed ~172 against a gate approving ~6,000. 1,023 relevant
    # articles were collected, paid for, and never enriched.
    #
    # Here a slow message occupies ONE worker and the reader keeps feeding the
    # rest. At concurrency=1 this is exactly the old sequential behaviour.
    queue: asyncio.Queue = asyncio.Queue(maxsize=max(concurrency, 1))

    async def _worker() -> None:
        while True:
            message = await queue.get()
            try:
                await _handle_one(r, topic, group, handler, message, consumer_name)
                beat(topic, group, consumer_name)
            except asyncio.CancelledError:
                raise
            except Exception:
                # _handle_one already swallows handler errors, so anything here is
                # a bug in the plumbing. Log and keep the worker alive: a silently
                # dead worker is permanent capacity loss that looks like a slow day.
                logger.exception("stream_worker_error", topic=topic)
            finally:
                queue.task_done()

    workers = [asyncio.create_task(_worker()) for _ in range(max(concurrency, 1))]
    # Immediately on startup, then time-based (busy batches would starve an
    # iteration-count cadence).
    next_reclaim_at = 0.0

    try:
        while True:
            if asyncio.get_event_loop().time() >= next_reclaim_at:
                # HEARTBEAT_S (60 s): the reclaim is also the idle consumer's beat (below).
                next_reclaim_at = asyncio.get_event_loop().time() + HEARTBEAT_S
                try:
                    start_id = "0-0"
                    while True:
                        # Always require the idle threshold: claiming younger
                        # messages would steal work from live replicas.
                        claimed = await r.xautoclaim(
                            topic, group, consumer_name,
                            min_idle_time=STALE_CLAIM_IDLE_MS,
                            start_id=start_id, count=batch_size,
                        )
                        # redis-py returns (next_start, messages[, deleted])
                        next_id = claimed[0]
                        messages = claimed[1] if len(claimed) > 1 else []
                        if messages:
                            logger.info(
                                "stale_messages_reclaimed", topic=topic, count=len(messages)
                            )
                            for message in messages:
                                await queue.put(message)
                        if not messages or str(next_id) in ("0-0", "b'0-0'"):
                            break
                        start_id = next_id
                    # Redis answered. The idle consumer's only proof of life: its empty reads
                    # end in a client-side TimeoutError, exactly as they do under CLIENT PAUSE.
                    beat(topic, group, consumer_name)
                except asyncio.CancelledError:
                    raise
                except Exception:
                    logger.exception("xautoclaim_failed", topic=topic)

            try:
                entries = await r.xreadgroup(
                    group, consumer_name, {topic: ">"}, count=batch_size, block=block_ms
                )
            except asyncio.CancelledError:
                raise
            except aioredis.TimeoutError:
                # Benign: redis-py's client-side read timeout races the server's
                # BLOCK expiry on idle streams. No data either way — just re-poll.
                continue
            except Exception:
                logger.exception("stream_read_failed", topic=topic, retry_in_s=5)
                await asyncio.sleep(5)
                continue

            if not entries:
                continue
            beat(topic, group, consumer_name)  # Redis handed us work: alive (an idle read times out)

            for _stream, messages in entries:
                for message in messages:
                    # Blocks while every worker is busy, which IS the backpressure:
                    # at most ~2x concurrency messages sit in Redis's pending list,
                    # so a crash strands a small bounded set for XAUTOCLAIM rather
                    # than a whole batch.
                    await queue.put(message)
    finally:
        for w in workers:
            w.cancel()


async def _deliveries(r, topic: str, group: str, entry_id) -> int:
    """How many times this entry has been delivered; 1 when Redis cannot say."""
    try:
        rows = await r.xpending_range(topic, group, min=entry_id, max=entry_id, count=1)
        return int(rows[0]["times_delivered"]) if rows else 1
    except Exception:  # noqa: BLE001 — not knowing is not a reason to drop it
        return 1


async def _heartbeat(r, topic: str, group: str, consumer_name: str, entry_id) -> None:
    """Renew our claim on a long-running message. JUSTID resets the idle clock
    without counting as a delivery. Bounded by HEARTBEAT_MAX_S."""
    for _ in range(int(HEARTBEAT_MAX_S // HEARTBEAT_S)):  # int: tests shrink HEARTBEAT_S
        await asyncio.sleep(HEARTBEAT_S)
        try:
            await r.xclaim(topic, group, consumer_name, min_idle_time=0, message_ids=[entry_id], justid=True)
            beat(topic, group, consumer_name)  # Redis took the renewal: busy, not dead
        except Exception:  # noqa: BLE001 — a missed heartbeat is the old behaviour, not a failure
            pass


# Dead letters per raw item, for ingestion/runner.requeue_stalled: a payload
# that keeps failing permanently is given up rather than re-sent (and paid for)
# every ten minutes. An outage across many messages never dead-letters (see
# _transient_poisoned), so it never counts against an item; one on a topic with at
# most TRANSIENT_POISON_MAX_MESSAGES in flight can (see there).
FAILURES_TTL_S = 14 * 86400


def _failure_key(raw_item_id: str) -> str:
    return f"failures:{raw_item_id}"


async def _count_failure(r, fields: dict) -> None:
    try:
        raw_item_id = json.loads((fields or {}).get("data") or "{}").get("raw_item_id")
    except (ValueError, AttributeError):
        return
    if not raw_item_id:
        return
    try:
        pipe = r.pipeline(transaction=False)
        pipe.incr(_failure_key(raw_item_id))
        pipe.expire(_failure_key(raw_item_id), FAILURES_TTL_S)
        await pipe.execute()
    except Exception:  # noqa: BLE001 — a lost count only means one more retry
        logger.warning("failure_count_failed", raw_item_id=raw_item_id)


async def permanent_failures(raw_item_ids: list[str]) -> dict[str, int]:
    """How many times each of these raw items dead-lettered, for those that did."""
    if not raw_item_ids:
        return {}
    counts = await get_redis().mget([_failure_key(i) for i in raw_item_ids])
    return {i: int(n) for i, n in zip(raw_item_ids, counts, strict=True) if n}


async def _dead_letter(r, topic: str, group: str, entry_id, fields: dict, exc: Exception) -> None:
    """Preserve a permanently failed payload for inspection and replay."""
    await _count_failure(r, fields)
    deliveries = await _deliveries(r, topic, group, entry_id)
    try:
        await r.xadd(
            f"{topic}.dead",
            {
                "data": (fields or {}).get("data", ""),
                "entry_id": str(entry_id),
                "deliveries": str(deliveries),
                "error": f"{type(exc).__name__}: {exc}"[:500],
            },
            maxlen=1000,
            approximate=True,
        )
    except Exception:  # noqa: BLE001
        logger.exception("dead_letter_failed", topic=topic, entry_id=entry_id)
    from common import timings  # here, not at the top: timings imports get_redis from this module

    # A lost insert race on articles.raw_item_id: enrichment paid for an
    # extraction that a twin already stored — a re-bill.
    if "uq_articles_raw_item" in str(exc):
        cause = "rebill"
    elif sqlstate_in_chain(exc, {QUERY_CANCELED}):
        cause = "statement_timeout"
    else:
        cause = type(exc).__name__
    await timings.count(f"dead.{topic}.{cause}")
    # In the background: an email provider that hangs must not hold this message's ack.
    task = asyncio.create_task(_alert_dead_letter(r, topic, type(exc).__name__))
    _alert_tasks.add(task)
    task.add_done_callback(_alert_tasks.discard)


_alert_tasks: set[asyncio.Task] = set()  # the loop holds tasks weakly; this keeps them alive


async def _alert_dead_letter(r, topic: str, error: str) -> None:
    """Email the founders (throttled per topic). Never the payload: it is reader text.
    Never raises: the alert must not become the worker's problem."""
    from common import alerts  # here, not at the top: alerts imports get_redis from this module

    try:
        try:
            waiting = f"Waiting in {topic}.dead: {await r.xlen(f'{topic}.dead')}."
        except Exception:  # noqa: BLE001
            waiting = f"The length of {topic}.dead could not be read."
        await alerts.notify(
            f"dead-letter:{topic}:{error}",  # per error type: a new kind of failure is a new email
            f"A message on {topic} was dead-lettered",
            f"A message on {topic} failed permanently ({error}) and was moved aside.\n"
            f"{waiting}\n\nTo see them: uv run python -m tools.redrive_dead --list",
        )
    except Exception as exc:  # noqa: BLE001
        logger.error("dead_letter_alert_failed", topic=topic, error=str(exc)[:160])


async def _handle_one(r, topic: str, group: str, handler, message, consumer_name: str = "") -> None:
    entry_id, fields = message
    renewal = asyncio.create_task(_heartbeat(r, topic, group, consumer_name, entry_id)) if consumer_name else None
    try:
        turn = await _outage_turn(r, topic, entry_id)
        if turn == "hold":
            await asyncio.sleep(TRANSIENT_BACKOFF_S)
            return
        payload = json.loads(fields["data"])
        await handler(payload)
        if turn == "canary":
            await _canary_succeeded(r, topic, entry_id)
    except asyncio.CancelledError:
        raise
    except Exception as exc:
        cause = _is_transient(exc)
        if (
            cause or await _timed_out_early(r, topic, entry_id, exc)
        ) and not await _transient_poisoned(r, topic, entry_id, type(cause or exc).__name__):
            # Infrastructure is down, not the message: leave it pending so
            # XAUTOCLAIM redelivers it, and slow down instead of burning the
            # queue (a DB outage once acked-and-dropped 885 messages here).
            logger.warning(
                "handler_transient_error", topic=topic, entry_id=entry_id, error=str(exc)[:200]
            )
            await asyncio.sleep(TRANSIENT_BACKOFF_S)
            return
        logger.exception(
            "handler_failed",
            topic=topic,
            entry_id=entry_id,
            payload=(fields or {}).get("data", "")[:500],
        )
        await _dead_letter(r, topic, group, entry_id, fields, exc)
    finally:
        if renewal:
            renewal.cancel()
    # Acked, so out of the outage set: a dead letter or a success must not hold a topic in an outage.
    pipe = r.pipeline(transaction=False)
    pipe.zrem(f"transient_ids:{topic}", str(entry_id))
    pipe.xack(topic, group, entry_id)
    await pipe.execute()


async def _timed_out_early(r, topic: str, entry_id, exc: BaseException) -> bool:
    """A statement timeout before the entry's STATEMENT_TIMEOUTS_BEFORE_DEAD-th,
    or one Redis could not count (left pending, as any transient failure)."""
    if not sqlstate_in_chain(exc, {QUERY_CANCELED}):
        return False
    key = f"stmt_timeouts:{topic}:{entry_id}"
    try:
        pipe = r.pipeline(transaction=False)
        pipe.incr(key)
        pipe.expire(key, STATEMENT_TIMEOUTS_TTL_S)
        timeouts, _ = await asyncio.wait_for(pipe.execute(), COUNT_TIMEOUT_S)
    except Exception as exc_count:  # noqa: BLE001 — not knowing is not a reason to drop it
        logger.warning("statement_timeout_count_failed", topic=topic, entry_id=entry_id, error=str(exc_count)[:160])
        return True
    return int(timeouts) < STATEMENT_TIMEOUTS_BEFORE_DEAD


async def _transient_poisoned(r, topic: str, entry_id, cause: str) -> bool:
    """True when this transient failure is the message's own: its TRANSIENT_FAILURES_BEFORE_DEAD-th,
    with at most TRANSIENT_POISON_MAX_MESSAGES of the topic's messages failing. More failing is
    an outage: reported once per TRANSIENT_OUTAGE_ALERT_S, never dead-lettered. A Redis
    error is not knowing, which leaves the message pending."""
    key, ids, member, now = f"transient:{topic}:{entry_id}", f"transient_ids:{topic}", str(entry_id), time()
    try:
        pipe = r.pipeline(transaction=False)
        pipe.incr(key)
        pipe.expire(key, STATEMENT_TIMEOUTS_TTL_S)
        pipe.zadd(ids, {member: now})
        pipe.zremrangebyscore(ids, 0, now - TRANSIENT_WINDOW_S)
        pipe.zcard(ids)
        pipe.expire(ids, TRANSIENT_WINDOW_S)
        failures, _, _, _, failing, _ = await asyncio.wait_for(pipe.execute(), COUNT_TIMEOUT_S)
        # The outage's first failure; it lapses with the window, so a later outage starts afresh.
        since_key = f"transient_since:{topic}"
        pipe = r.pipeline(transaction=False)
        if failing > TRANSIENT_POISON_MAX_MESSAGES:
            pipe.set(since_key, now, nx=True)
            pipe.expire(since_key, TRANSIENT_WINDOW_S)
        pipe.get(since_key)
        *_, since = await asyncio.wait_for(pipe.execute(), COUNT_TIMEOUT_S)
        age = now - float(since) if since else 0.0
        # Past OUTAGE_MAX_S every message still failing is dead-lettered, however few are left.
        if age < OUTAGE_MAX_S:
            if failing > TRANSIENT_POISON_MAX_MESSAGES:
                if age >= (TRANSIENT_OUTAGE_ALERT_AFTER - 1) * REDELIVERY_S and await asyncio.wait_for(
                    r.set(f"transient_alert:{topic}", 1, nx=True, ex=TRANSIENT_OUTAGE_ALERT_S), COUNT_TIMEOUT_S
                ):
                    logger.error("handler_transient_outage", topic=topic, failing=failing, cause=cause)
                if failures > TRANSIENT_OUTAGE_ALERT_AFTER:
                    await asyncio.wait_for(r.set(key, TRANSIENT_OUTAGE_ALERT_AFTER, keepttl=True), COUNT_TIMEOUT_S)
                return False
            if failures < TRANSIENT_FAILURES_BEFORE_DEAD:
                return False
        await asyncio.wait_for(r.delete(key), COUNT_TIMEOUT_S)  # the ack takes it out of the outage set
    except Exception as exc_count:  # noqa: BLE001 — not knowing is not a reason to drop it
        logger.warning("transient_count_failed", topic=topic, entry_id=entry_id, error=str(exc_count)[:160])
        return False
    return True


async def _outage_turn(r, topic: str, entry_id) -> str:
    """"run" when the topic is not in an outage (one ZCARD), past OUTAGE_MAX_S, in the window
    after a canary succeeded, or when Redis cannot say; "canary" for the one message per
    REDELIVERY_S that runs during an outage; "hold" for the rest: left pending, unhandled.

    A message is canary at most once per turn of the outage set (its size x REDELIVERY_S),
    so a poisoned message first in every reclaim cannot keep the slot from healthy ones."""
    ids, member, slot = f"transient_ids:{topic}", str(entry_id), f"outage_canary:{topic}"
    since_key, tried = f"transient_since:{topic}", f"outage_tried:{topic}:{entry_id}"
    try:
        failing = await asyncio.wait_for(r.zcard(ids), COUNT_TIMEOUT_S)
        if failing <= TRANSIENT_POISON_MAX_MESSAGES:
            return "run"
        since, held_by, was_tried = await asyncio.wait_for(r.mget([since_key, slot, tried]), COUNT_TIMEOUT_S)
        if (since and time() - float(since) >= OUTAGE_MAX_S) or held_by == _RECOVERED:
            return "run"
        if not was_tried and await asyncio.wait_for(r.set(slot, member, nx=True, ex=REDELIVERY_S), COUNT_TIMEOUT_S):
            await asyncio.wait_for(r.set(tried, 1, ex=failing * REDELIVERY_S), COUNT_TIMEOUT_S)
            return "canary"
        # Held: keep the outage alive, or it lapses after one window with only the canary failing.
        pipe = r.pipeline(transaction=False)
        pipe.zadd(ids, {member: time()}, xx=True)
        pipe.expire(ids, TRANSIENT_WINDOW_S)
        await asyncio.wait_for(pipe.execute(), COUNT_TIMEOUT_S)
    except Exception as exc:  # noqa: BLE001 — not knowing is the old behaviour: run it
        logger.warning("outage_turn_failed", topic=topic, entry_id=entry_id, error=str(exc)[:160])
        return "run"
    return "hold"


async def _canary_succeeded(r, topic: str, entry_id) -> None:
    """Open the topic for a window so its held messages drain, not one per window; each
    success's ack takes it out of the outage set, so a recovered topic's outage ends."""
    try:
        await asyncio.wait_for(r.set(f"outage_canary:{topic}", _RECOVERED, ex=REDELIVERY_S), COUNT_TIMEOUT_S)
    except Exception as exc:  # noqa: BLE001 — the next canary opens it instead
        logger.warning("outage_canary_release_failed", topic=topic, error=str(exc)[:160])


# The server cannot serve anyone right now: 53xxx (disk or /dev/shm full, out of memory,
# too many connections) and 57P01-57P03 (shut down, crash recovery, starting up). Not the
# rest of 57xxx: a statement timeout (57014) is the query's own, counted in _timed_out_early.
_SERVER_UNAVAILABLE = (InsufficientResourcesError, AdminShutdownError, CrashShutdownError, CannotConnectNowError)


def _is_transient(exc: BaseException | None) -> BaseException | None:
    """The connection-level failure, the server that cannot serve, or a model provider's 5xx, in the exception
    chain (SQLAlchemy's DBAPIError reaches the asyncpg error by __cause__); None if none."""
    seen: set[int] = set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        if isinstance(exc, (ConnectionError, OSError, TimeoutError, *_SERVER_UNAVAILABLE)):
            return exc
        if isinstance(exc, APIStatusError) and exc.status_code >= 500:  # the model provider is down (T-096-h)
            return exc
        if isinstance(exc, APIConnectionError):  # a timed-out or unconnected model call (T-096-j)
            return exc
        if getattr(exc, "connection_invalidated", False):  # sqlalchemy DBAPIError
            return exc
        if "connect" in type(exc).__name__.lower():  # asyncpg/redis *Connection* errors
            return exc
        exc = exc.__cause__ or exc.__context__
    return None
