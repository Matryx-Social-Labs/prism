"""Pipeline worker: stage consumers + scheduled collectors.

Default (`python -m worker`) runs everything in one process — right for the
prototype and small deployments. For a microservice split, run one stage per
service with `--stages`:

    python -m worker --stages ingestion            # collectors + requeue only
    python -m worker --stages classification
    python -m worker --stages enrichment
    python -m worker --stages correlation
    python -m worker --stages classification,enrichment   # any combination

Each stage is an independent, idempotent consumer group over the Redis
Streams spine, so instances can also be scaled horizontally (Railway
replicas): give each replica a unique PRISM_CONSUMER_NAME.
"""

import argparse
import asyncio
import json
import os
import time
from datetime import UTC, datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from classification.consumer import handle_raw_item
from common import stream
from common.config import get_settings
from common.db import WORKER_STATEMENT_TIMEOUT, set_default_statement_timeout
from common.logging import get_logger, setup_logging
from common.sentry import init as init_sentry
from correlation.consumer import (
    handle_enriched_item,
    queue_unplaced,
    run_due_analyses,
    run_due_stories,
    run_story_retries,
)
from enrichment.consumer import handle_classified_item
from ingestion.runner import requeue_stalled, run_all

setup_logging()
init_sentry("worker")
logger = get_logger("worker")

INGEST_INTERVAL_MINUTES = get_settings().prism_ingest_interval_minutes
REQUEUE_INTERVAL_MINUTES = get_settings().prism_requeue_interval_minutes
CONSUMER_NAME = get_settings().prism_consumer_name

ALL_STAGES = ["ingestion", "classification", "enrichment", "correlation"]


def parse_stages() -> list[str]:
    parser = argparse.ArgumentParser(prog="python -m worker")
    parser.add_argument(
        "--stages",
        default=get_settings().prism_stages,
        help="Comma-separated subset of: ingestion,classification,enrichment,correlation (default: all)",
    )
    args = parser.parse_args()
    if args.stages.strip() in ("all", ""):
        return list(ALL_STAGES)
    stages = [s.strip() for s in args.stages.split(",") if s.strip()]
    unknown = set(stages) - set(ALL_STAGES)
    if unknown:
        parser.error(f"unknown stages: {', '.join(sorted(unknown))}")
    return stages


SWEEP_INTERVAL_S = 5

# The API migrates in its pre-deploy step (db/predeploy.sh) while the worker deploys from the same
# commit, so the worker may start first. It waits for the schema to reach its code's head, /healthz
# answering 503, so a new deployment goes live only on its own schema while the old worker keeps
# working. No deadline: an exit would spend the platform's five restarts.
SCHEMA_POLL_S = 5
# Said before Railway's 300 s health window fails the deployment silently, and again every 240 s: Railway
# never probes a restarted container, so this line is the only sign of one waiting.
SCHEMA_WAIT_LONG_S = 240
SCHEMA_REMEDY = "the api's pre-deploy step migrates; locally, run `uv run alembic upgrade head`"
_schema_wait: str | None = None  # why /healthz is 503 while the schema is not at head


async def wait_for_schema_head(settings, *, poll_s: float = SCHEMA_POLL_S,
                               long_s: float = SCHEMA_WAIT_LONG_S) -> None:
    """Return once the database is at this code's head, or ahead of it (an older container restarting
    during a newer release, which the API starts on too). One log line a change of state, not a poll.
    When it raises, _schema_wait stays set on purpose: the process is exiting and 503 is the safe answer."""
    global _schema_wait
    from alembic.util import CommandError
    from sqlalchemy.exc import DBAPIError

    from api.deps import schema_verdict

    started = time.monotonic()
    next_long = started + long_s
    while True:
        try:
            verdict, current, head = await schema_verdict(settings)
        except CommandError:  # several heads: a code error, refused at start
            raise
        except Exception as exc:  # noqa: BLE001 - unreachable, or no alembic_version table: wait
            wait = f"schema unchecked: alembic_version could not be read ({type(exc).__name__})"
            if _schema_wait != wait:
                # Only types whose message is the database's or the network's: a URL's parser may quote the URL.
                detail = {"detail": str(exc)[:200]} if isinstance(exc, OSError | DBAPIError) else {}
                logger.warning("worker_schema_check_failed", error=type(exc).__name__, remedy=SCHEMA_REMEDY,
                               **detail)
        else:
            if verdict != "behind":
                _schema_wait = None
                if verdict == "ahead":
                    logger.warning("worker_schema_ahead", database_revision=current, code_head=head)
                else:
                    logger.info("worker_schema_at_head", revision=head)
                return
            wait = f"below head: database {current}, code {head}"
            if _schema_wait != wait:
                logger.warning("worker_schema_behind", database_revision=current, code_head=head,
                               remedy=SCHEMA_REMEDY)
        _schema_wait = wait
        if (now := time.monotonic()) >= next_long:
            logger.error("worker_schema_wait_long", waited_s=round(now - started), schema=wait)
            next_long = now + long_s
        await asyncio.sleep(poll_s)


BUDGET_INTERVAL_S = get_settings().prism_budget_interval_s
# LLM calls in flight for enrichment. OpenRouter reserves each call's ceiling
# against the balance, so this is also how hard the pipeline leans on it;
# lower it (a redeploy) when the balance is thin.
ENRICH_CONCURRENCY = get_settings().prism_enrich_concurrency


async def _budget_watch() -> None:
    """Record the LLM balance every fifteen minutes (common/budget.py)."""
    from common import budget

    while True:
        try:
            await budget.warn_if_low(await budget.refresh())
        except Exception:
            logger.exception("budget_watch_error")
        await asyncio.sleep(BUDGET_INTERVAL_S)


async def _analysis_sweeper() -> None:
    """Poll for due (debounced) story analyses and run them off the ingest path."""
    while True:
        try:
            await run_due_analyses()
        except Exception:
            logger.exception("analysis_sweeper_error")
        await asyncio.sleep(SWEEP_INTERVAL_S)


async def _story_sweeper() -> None:
    """Place new records in their stories as they are founded (PRISM_STORY_LOOP),
    and retry the placements that raised (every mode)."""
    while True:
        try:
            await run_due_stories()
            await run_story_retries()
        except Exception:
            logger.exception("story_sweeper_error")
        await asyncio.sleep(SWEEP_INTERVAL_S)


UNPLACED_INTERVAL_S = 3600  # also the alert's rate: one stories_unplaced error an hour per process


async def _unplaced_watch() -> None:
    """Queue records left without a story for a retry, and alert on them (T-096-d)."""
    while True:
        try:
            await queue_unplaced()
        except Exception:
            logger.exception("unplaced_watch_error")
        await asyncio.sleep(UNPLACED_INTERVAL_S)


TRENDING_INTERVAL_S = get_settings().prism_trending_interval_s
# refresh_summaries' slowest statement measured on production is 0.8 s: not the tick's 600 s.
SUMMARIES_STATEMENT_TIMEOUT = "30s"
EDITION_STATEMENT_TIMEOUT = "30s"  # a write that hangs gives up and is retried on the next tick
# The whole write, the day's lock wait included (it runs with no statement timeout): a CLI
# --write holding the lock must not stall the next tick's stories, summaries and follows.
EDITION_WRITE_TIMEOUT_S = 120


async def _trending_reconciler() -> None:
    """Refresh the live stories /trending lists (correlation/stories.py) on an
    interval, off the ingest path, then the list's stored summaries
    (api/queries/stories.refresh_summaries). Off or shadow, there is nothing to refresh."""
    from api.queries.stories import membership_drift, refresh_summaries
    from common.config import get_settings
    from common.db import RECONCILER_STATEMENT_TIMEOUT, session_scope
    from correlation.stories import refresh_stories, sweep_follows

    if (mode := get_settings().prism_stories) != "live":  # once, not per tick: /trending stays frozen
        logger.warning("trending_not_live", mode=mode)
    while True:
        await asyncio.sleep(TRENDING_INTERVAL_S)
        try:
            if get_settings().prism_stories == "live":
                async with session_scope(RECONCILER_STATEMENT_TIMEOUT) as session:
                    await refresh_stories(session)
        except Exception:
            logger.exception("trending_reconciler_error")
        # Its own transaction, after refresh_stories committed: seconds of reads must not
        # hold the row locks refresh_stories took (assign_story's _join waits on them).
        try:
            if get_settings().prism_stories == "live":
                async with session_scope(SUMMARIES_STATEMENT_TIMEOUT) as session:
                    await refresh_summaries(session)
        except Exception:
            logger.exception("story_summaries_error")
        # How far story_events is from member_event_ids, before serving reads it (T-031 phase 4).
        try:
            if get_settings().prism_stories == "live":
                async with session_scope(SUMMARIES_STATEMENT_TIMEOUT) as session:
                    drifted, compared = await membership_drift(session)
                logger.info("story_membership_drift", drifted=drifted, compared=compared)
        except Exception:
            logger.exception("story_membership_drift_error")
        # Follows left on a folded entity or an absorbed story: the follow-against-fold race (T-035-d).
        try:
            async with session_scope(RECONCILER_STATEMENT_TIMEOUT) as session:
                moved = await sweep_follows(session, apply=True)
            logger.info("follows_swept", **moved)
        except Exception:
            logger.exception("follows_sweep_error")
        await _write_edition(datetime.now(UTC))


async def _write_edition(now: datetime) -> None:
    """The day's edition (T-038), once the IST hour has passed EDITION_HOUR: every tick after
    it rewrites today's, and a language's version bumps only when its body changed. Written
    when PRISM_EDITION is shadow or live (the route serves it only when live). An error is
    logged, never raised: the tick's other work goes on."""
    from common.config import get_settings
    from common.db import session_scope
    from correlation.edition import EDITION_HOUR, IST, write_editions

    local = now.astimezone(IST)
    if get_settings().prism_edition == "off" or local.hour < EDITION_HOUR:
        return
    async def write() -> int:
        async with session_scope(EDITION_STATEMENT_TIMEOUT) as session:
            return await write_editions(session, local.date(), now)

    try:  # TimeoutError is an Exception; the loop's own CancelledError is not, and propagates
        if written := await asyncio.wait_for(write(), EDITION_WRITE_TIMEOUT_S):
            logger.info("edition_written", day=local.date().isoformat(), written=written)
    except Exception:
        logger.exception("edition_write_error", day=local.date().isoformat())


STORY_MERGE_INTERVAL_S = get_settings().prism_story_merge_interval_s


async def _story_merger() -> None:
    """Fold split stories into the story they are part of (correlation/story_merge.py),
    over the pairs the judge raised in the last two intervals. PRISM_STORY_MERGE."""
    from common.config import get_settings
    from common.db import RECONCILER_STATEMENT_TIMEOUT, session_scope
    from correlation.story_merge import apply_merges, plan_merges

    hours = max(2, 2 * STORY_MERGE_INTERVAL_S // 3600)
    while True:
        await asyncio.sleep(STORY_MERGE_INTERVAL_S)
        mode = get_settings().prism_story_merge
        if mode not in ("shadow", "live"):
            continue
        try:
            # Judged without the assignment lock (judge calls take seconds); applied under it, briefly.
            async with session_scope(RECONCILER_STATEMENT_TIMEOUT) as session:
                merges = await plan_merges(session, hours=hours)
            if mode == "live" and merges:
                async with session_scope(RECONCILER_STATEMENT_TIMEOUT) as session:
                    await apply_merges(session, merges)
            for m in merges if mode == "shadow" else []:
                logger.info("story_merge_shadow", story=str(m["story"]), into=str(m["into"]), records=m["records"],
                            parts=m["parts"])
        except Exception:
            logger.exception("story_merge_error")


async def _record_merger() -> None:
    """Fold duplicate records into one (correlation/merge.run_scheduled), the
    safety net under the live attach. PRISM_RECORD_MERGE; off does nothing."""
    from common.config import get_settings
    from correlation.merge import run_scheduled

    while True:
        await asyncio.sleep(get_settings().prism_record_merge_interval_s)
        mode = get_settings().prism_record_merge
        try:
            await run_scheduled(mode)
        except Exception:
            logger.exception("record_merge_error", mode=mode)


QUOTES_INTERVAL_S = get_settings().prism_quotes_interval_s


async def _quote_reconciler() -> None:
    """Judge the speaker cards a new report changed: which quotes are one
    statement printed in two languages, which an outlet's translation
    (enrichment/renderings.py). Off the ingest path, and only when
    PRISM_QUOTE_VERDICTS is on for this service — on the worker alone it is a
    shadow run that writes claim_verdicts and serves nothing."""
    from common.config import get_settings
    from enrichment.renderings import sweep

    while True:
        await asyncio.sleep(QUOTES_INTERVAL_S)
        if not get_settings().prism_quote_verdicts:
            continue
        try:
            await sweep()  # commits per event; see its docstring
        except Exception:
            logger.exception("quote_reconciler_error")


LENS_SWEEP_INTERVAL_S = get_settings().prism_lens_sweep_interval_s


async def _lens_brief_sweeper() -> None:
    """Write the lenses recent stories offer and still lack, so a tap reads a
    written brief instead of waiting on the model (correlation/briefs.py)."""
    from correlation.briefs import sweep_lens_briefs

    while True:
        await asyncio.sleep(LENS_SWEEP_INTERVAL_S)
        try:
            await sweep_lens_briefs()
        except Exception:
            logger.exception("lens_brief_sweeper_error")


def resident_bytes() -> int | None:
    """This process's resident memory (T-090), from /proc on Linux; None elsewhere."""
    try:
        with open("/proc/self/statm") as f:
            return int(f.read().split()[1]) * os.sysconf("SC_PAGE_SIZE")
    except (OSError, ValueError, IndexError):
        return None


def _health_reply() -> bytes:
    """200 {"status": "ok", "rss_bytes"}; 503 {"status": "error", "schema", "rss_bytes"} while the
    schema is not at head; or 503 {"status": "error", "stale", "rss_bytes"} naming each consumer
    silent past 2 x HEARTBEAT_S with its age. No network I/O: a paused Redis must not hang the answer."""
    if _schema_wait:
        head, answer = b"503 Service Unavailable", {"status": "error", "schema": _schema_wait}
    elif stale := stream.stale_consumers():
        logger.warning("worker_consumers_stale", stale=stale)
        head, answer = b"503 Service Unavailable", {"status": "error", "stale": stale}
    else:
        head, answer = b"200 OK", {"status": "ok"}
    body = json.dumps({**answer, "rss_bytes": resident_bytes()}).encode()
    return (b"HTTP/1.1 %s\r\nContent-Type: application/json\r\nContent-Length: %d\r\n"
            b"Connection: close\r\n\r\n%s" % (head, len(body), body))


async def _health_server() -> None:
    """Minimal HTTP responder on $PORT: 200 while every consumer heartbeats.

    Railway applies railway.json's healthcheckPath to every service built
    from it; without this the worker (no HTTP surface) is killed as FAILED
    even while processing fine. Serves any path, so /healthz passes. Railway
    calls it only while a new deployment starts: a 503 fails that deploy.
    """
    port = int(os.environ.get("PORT", "0"))
    if not port:
        return

    async def handle(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        try:
            await reader.read(2048)
            writer.write(_health_reply())
            await writer.drain()
        finally:
            writer.close()

    server = await asyncio.start_server(handle, "0.0.0.0", port)
    logger.info("health_endpoint_listening", port=port)
    async with server:
        await server.serve_forever()


async def main(stages: list[str]) -> None:
    global _schema_wait
    from api.deps import assert_email_provider_configured
    from common.config import get_settings

    assert_email_provider_configured(get_settings())  # the founder alerts and the digest send from here
    statement_timeout = get_settings().prism_worker_statement_timeout or WORKER_STATEMENT_TIMEOUT
    set_default_statement_timeout(statement_timeout)
    logger.info("worker_starting", stages=stages, consumer=CONSUMER_NAME, statement_timeout=statement_timeout)

    _schema_wait = "checking schema"  # before the server: Railway's first probe must not read 200 mid-read
    tasks = [asyncio.create_task(_health_server())]
    await wait_for_schema_head(get_settings())

    # The nightly database backup has its own scheduler, outside every stage block: the
    # ingestion one below goes with `--stages`, and backups must not stop when collecting
    # does (PRISM_INGESTION_ENABLED has been off for weeks). Every worker process ticks;
    # a Redis claim lets one dump a night (common/backup.py).
    from common import backup

    backup.start_scheduler()

    if "ingestion" in stages:
        scheduler = AsyncIOScheduler()
        scheduler.add_job(
            run_all,
            IntervalTrigger(minutes=INGEST_INTERVAL_MINUTES),
            id="ingestion",
            max_instances=1,
            coalesce=True,
        )
        # Recovery is its own job, NOT part of run_all: it used to ride inside
        # the collector pass, so turning ingestion off (the cost brake, or a
        # budget floor) also turned off the only thing that re-drives items
        # stranded mid-pipeline — exactly when there are most of them (audit H9).
        scheduler.add_job(
            requeue_stalled,
            IntervalTrigger(minutes=REQUEUE_INTERVAL_MINUTES),
            id="requeue",
            max_instances=1,
            coalesce=True,
        )
        # Podcast clips ride the same scheduler, hourly: poll five feeds,
        # transcribe what is new, rematch. A no-op unless PRISM_PODCASTS_ENABLED.
        from podcasts.runner import run_podcasts

        # First run at startup: a deploy restarts the worker and the interval
        # with it, and on a day of hourly promotes an hour-from-now job never
        # arrives (2026-09-20: flag on for three hours, zero runs).
        scheduler.add_job(
            run_podcasts, IntervalTrigger(minutes=60), id="podcasts", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(seconds=90),
        )
        # X posts from the official accounts, every PRISM_X_POLL_MINUTES: poll
        # by since_id, rematch the 72 h hold, re-check what is shown. A no-op
        # unless PRISM_X_ENABLED and X_BEARER_TOKEN.
        from xposts.runner import run_xposts

        scheduler.add_job(
            run_xposts, IntervalTrigger(minutes=get_settings().prism_x_poll_minutes),
            id="xposts", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(seconds=120),
        )
        # Subscriptions: ask Razorpay about rows the webhook may have missed
        # (checkouts still 'created', entitled rows untouched for a day). A
        # missed webhook must never leave a paying reader on the free plan.
        from common.db import session_scope as _scope
        from common.razorpay import reconcile_pending, resume_due

        async def _reconcile_billing() -> None:
            async with _scope() as s:
                n = await reconcile_pending(s)
                resumed = await resume_due(s)
            if n or resumed:
                logger.info("billing_reconciled", changed=n, resumed=resumed)

        # IndexNow: the records and stories that moved in the last hour go to
        # Bing/Yandex/Naver at once (common/indexnow); Google reads the sitemaps.
        async def _indexnow() -> None:
            from common.indexnow import ping_changed

            async with _scope() as s:
                await ping_changed(s)

        # Reader state is kept only so long (common/readers, T-035): expired read marks and
        # idle signed-out readers, daily.
        async def _purge_reader_state() -> None:
            from common.readers import purge
            from notify.run import purge as purge_notifications

            async with _scope() as s:
                reads, devices = await purge(s)
            async with _scope() as s:  # its own transaction: a failure here keeps the purge above
                told = await purge_notifications(s)
            if reads or devices or told:
                logger.info("reader_state_purged", reads=reads, devices=devices, notifications=told)

        scheduler.add_job(
            _purge_reader_state, IntervalTrigger(hours=24), id="reader_state_purge", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(minutes=10),
        )
        # Notifications (notify/, T-036): what each reader would be told, every 5 minutes.
        # A no-op unless PRISM_NOTIFY=dry_run; only the daily email is ever sent, and only while PRISM_NOTIFY_EMAIL=live.
        from notify.run import tick as notify_tick

        scheduler.add_job(
            notify_tick, IntervalTrigger(minutes=5), id="notify", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(seconds=180),
        )
        scheduler.add_job(
            _reconcile_billing, IntervalTrigger(minutes=60), id="billing_reconcile", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(seconds=120),
        )
        scheduler.add_job(
            _indexnow, IntervalTrigger(minutes=60), id="indexnow", max_instances=1, coalesce=True,
            next_run_time=datetime.now(UTC) + timedelta(seconds=300),
        )
        # The week's record by email, Sunday 08:00 IST, to accounts that turned it
        # on. A no-op unless PRISM_DIGEST_ENABLED (common/weekly_digest).
        from apscheduler.triggers.cron import CronTrigger

        from common.weekly_digest import run_digest

        scheduler.add_job(
            run_digest, CronTrigger(day_of_week="sun", hour=2, minute=30, timezone="UTC"), id="weekly_digest",
            max_instances=1, coalesce=True, misfire_grace_time=3600,
        )
        scheduler.start()
        # Kick off one ingestion run at startup so a fresh deploy has data.
        tasks.append(asyncio.create_task(_initial_ingest()))
        # Admin-triggered runs arrive over the stream (the API never ingests
        # in-process); overlapping triggers coalesce behind one lock.
        tasks.append(
            asyncio.create_task(
                stream.consume(
                    stream.ADMIN_TRIGGERS, "ingestion", _handle_admin_trigger,
                    consumer_name=f"ing-{CONSUMER_NAME}",
                )
            )
        )

    # Before any stage that WRITES vectors. Enrichment embeds every article, so
    # starting it against a corpus embedded by another model silently mixes two
    # incomparable distance scales — measured at 25x the false merges, with
    # nothing logged. A refusal is visible; a corrupted feed is not.
    if {"enrichment", "correlation"} & set(stages):
        from common.db import session_scope
        from common.embeddings import assert_corpus_model

        async with session_scope() as _s:
            await assert_corpus_model(_s)

    if "classification" in stages:
        tasks.append(
            asyncio.create_task(
                stream.consume(
                    stream.RAW_ITEMS, "classification", handle_raw_item,
                    consumer_name=f"clf-{CONSUMER_NAME}", concurrency=4,
                )
            )
        )
    if "enrichment" in stages:
        tasks.append(
            asyncio.create_task(
                stream.consume(
                    stream.CLASSIFIED_ITEMS, "enrichment", handle_classified_item,
                    # Enrichment's cost is the LLM extract (I/O-bound) — parallelize
                    # it so a slow-but-reliable model keeps up with ingest.
                    #
                    # IT DOES NOT KEEP UP, measured 2026-09-03 on a cold start after
                    # a month with ingestion off. Over six minutes: 5,690 raw items
                    # collected, 637 passed the relevance gate, and 19 became
                    # articles. The gate approves ~6,000/hour; enrichment consumes
                    # ~180/hour. A 33x mismatch, so the queue grows ~5,800/hour and
                    # most of the spend buys triage for work that will never happen
                    # — $0.40 for 19 usable articles, against a recorded steady-state
                    # cost of $1.55 per 1,000.
                    #
                    # THAT DIAGNOSIS WAS WRONG, and the correction is worth keeping.
                    # "The ceiling is per-article latency, not slot count" does not
                    # survive arithmetic: components measured 2026-09-04 are fulltext
                    # 0.42s median, embed 0.107s, extract 2.61s — ~3.14s, which across
                    # 12 slots is ~13,700 articles/hour, not 180.
                    #
                    # The ceiling was the BATCH BARRIER in common/stream.consume: it
                    # read a batch, gather()ed all of it, and only read the next batch
                    # once every message finished. With batch_size == concurrency == 12
                    # the semaphore bounded nothing and throughput was
                    # batch_size / slowest-of-the-batch. One slow article idled eleven
                    # workers. Fixed by a pool of persistent workers; see the comment
                    # there and tests/test_stream_pool.py.
                    #
                    # Two contributing faults are also gone: the LLM client had no
                    # timeout (600s default, so a hung call held a slot for ten
                    # minutes), and the extract model was returning a bare number for
                    # every call, so roughly half of each attempt was paid for and
                    # discarded. Re-measure before tuning this number again.
                    consumer_name=f"enr-{CONSUMER_NAME}", concurrency=ENRICH_CONCURRENCY, batch_size=ENRICH_CONCURRENCY,
                )
            )
        )
    if "correlation" in stages:
        # PRISM_CORRELATE_CONCURRENCY, default 1: match-or-create takes an
        # advisory lock on the database (correlation/consumer._attach) and an
        # article can belong to one event by constraint, so a second replica or
        # a higher concurrency is safe, just serialised at the lock unless
        # PRISM_MATCH=optimistic moves the judging outside it.
        from common.config import get_settings

        tasks.append(
            asyncio.create_task(
                stream.consume(
                    stream.ENRICHED_ITEMS, "correlation", handle_enriched_item,
                    consumer_name=f"cor-{CONSUMER_NAME}",
                    concurrency=get_settings().prism_correlate_concurrency,
                )
            )
        )
        # Debounced analysis sweeper: attach is real-time (above); the expensive
        # per-story LLM analysis runs here, coalesced, off the ingest hot path.
        tasks.append(asyncio.create_task(_analysis_sweeper()))
        tasks.append(asyncio.create_task(_story_sweeper()))
        tasks.append(asyncio.create_task(_unplaced_watch()))
        tasks.append(asyncio.create_task(_budget_watch()))
        tasks.append(asyncio.create_task(_trending_reconciler()))
        tasks.append(asyncio.create_task(_story_merger()))
        tasks.append(asyncio.create_task(_record_merger()))
        tasks.append(asyncio.create_task(_quote_reconciler()))
        tasks.append(asyncio.create_task(_lens_brief_sweeper()))

    if len(tasks) <= 1:  # only the health server — no stage selected
        raise SystemExit("no stages selected")
    await asyncio.gather(*tasks)


_ingest_lock = asyncio.Lock()


async def _handle_admin_trigger(payload: dict) -> None:
    if _ingest_lock.locked():
        logger.info("admin_trigger_coalesced", reason="ingestion already running")
        return
    async with _ingest_lock:
        logger.info("admin_trigger_received", requested_by=payload.get("requested_by", "api"))
        await run_all()


async def _initial_ingest() -> None:
    try:
        async with _ingest_lock:
            await run_all()
    except Exception:
        logger.exception("initial_ingest_failed")


if __name__ == "__main__":
    asyncio.run(main(parse_stages()))
