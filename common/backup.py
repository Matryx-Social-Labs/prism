"""Nightly database backup: pg_dump streamed to Cloudflare R2, with exact row counts.

There was no backup anyone had restored from, and later tasks drop tables (T-026).
Each night the worker (a) takes a REPEATABLE READ snapshot and exports it, (b) counts
every table's rows in that snapshot, (c) streams `pg_dump --snapshot` into `rclone
rcat` (an S3 multipart upload of unknown size: no temp file, no disk), and (d) writes
`<stem>.counts.json` beside `<stem>.dump`. A .dump without its .counts.json is not a
backup: rclone completes the object on EOF even when pg_dump died, so the counts are
written only after both processes succeed, and the drill only reads a dump that has them.

scripts/restore_drill.py restores the newest one into a LOCAL scratch database and
compares the counts. The job never deletes: the bucket expires objects after 14 days.

Credentials never reach argv or a log line: the database password goes to pg_dump as
PGPASSWORD and the R2 keys to rclone as RCLONE_CONFIG_R2_*, each in its own process's
environment, and any stderr quoted in an error is scrubbed of them. Never add -vv or
--dump to an rclone call: those print the request headers.

    python -m common.backup --dest /tmp/prism-backups   # one backup now, to a local folder, no R2
    python -m common.backup                              # one backup now, to R2, from BACKUP_S3_*
"""

import argparse
import asyncio
import contextlib
import json
import os
import time
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import asyncpg
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.engine import make_url

from common.alerts import notify
from common.config import Settings, get_settings
from common.logging import get_logger
from common.stream import get_redis

logger = get_logger(__name__)

STEM_FMT = "prism-%Y%m%dT%H%M%SZ"  # UTC; names sort by time
DUMP_TIMEOUT_S = 6000
RCLONE_TIMEOUT_S = 300
CLAIM_MARGIN_S = 80 * 60  # counting, listing and the counts upload, around the dump itself
CLAIM_S = DUMP_TIMEOUT_S + CLAIM_MARGIN_S  # outlives a whole run; a run that fails frees it at once
DONE_S = 24 * 3600
OVERDUE = timedelta(hours=30)
FIRST_EMPTY_KEY = "backup:first_empty_at"  # no expiry: when an empty bucket was first seen
TAIL_CHARS = 500
_SECRET_KEYS = ("PGPASSWORD", "RCLONE_CONFIG_R2_ACCESS_KEY_ID", "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY")

# Leaf tables only (relkind 'r': a partitioned parent is 'p' and would double-count), no
# catalogs, and none an extension owns (pg_dump writes no data for those).
TABLES_SQL = """
SELECT n.nspname || '.' || c.relname AS name, format('%I.%I', n.nspname, c.relname) AS ident
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r' AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
  AND NOT EXISTS (SELECT 1 FROM pg_depend d
                  WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
ORDER BY 1
"""

_warned_unconfigured = False
_warned_disabled = False


def _now() -> datetime:
    return datetime.now(UTC)


def pg_env(url: str) -> dict[str, str]:
    """libpq variables for a SQLAlchemy URL (`+asyncpg` and all): the password travels here, never in argv."""
    u = make_url(url)
    pairs = {"PGHOST": u.host, "PGPORT": u.port, "PGUSER": u.username, "PGPASSWORD": u.password,
             "PGDATABASE": u.database, "PGSSLMODE": u.query.get("sslmode")}  # other query keys: ignored
    return {k: str(v) for k, v in pairs.items() if v is not None}


def plain_dsn(url: str) -> str:
    return make_url(url).set(drivername="postgresql").render_as_string(hide_password=False)


def subprocess_env(extra: dict[str, str]) -> dict[str, str]:
    """The process environment minus any inherited PG* (a PGSERVICE or PGHOSTADDR would
    redirect libpq), plus `extra`."""
    return {k: v for k, v in os.environ.items() if not k.startswith("PG")} | extra


def r2_destination(settings: Settings) -> tuple[str, dict[str, str]] | None:
    """(rclone remote, its environment) from the four BACKUP_S3_*, or None unless all are set."""
    s = settings
    if not all((s.backup_s3_endpoint, s.backup_s3_bucket, s.backup_s3_access_key_id, s.backup_s3_secret_access_key)):
        return None
    return f"r2:{s.backup_s3_bucket}", {
        "RCLONE_CONFIG_R2_TYPE": "s3",
        "RCLONE_CONFIG_R2_PROVIDER": "Cloudflare",
        "RCLONE_CONFIG_R2_ENDPOINT": s.backup_s3_endpoint,
        "RCLONE_CONFIG_R2_ACCESS_KEY_ID": s.backup_s3_access_key_id,
        "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY": s.backup_s3_secret_access_key,
        "RCLONE_CONFIG_R2_REGION": "auto",
        "RCLONE_CONFIG_R2_NO_CHECK_BUCKET": "true",  # a bucket-scoped token cannot CreateBucket
    }


def tail(stderr: bytes | None, env: dict[str, str]) -> str:
    """The last TAIL_CHARS of a process's stderr with every credential in `env` masked, as
    itself and URL-quoted. Masked over the whole text first: cutting first could leave the
    end of a secret that no longer matches it."""
    text = (stderr or b"").decode(errors="replace")
    for secret in filter(None, (env.get(k) for k in _SECRET_KEYS)):
        for form in (secret, quote(secret, safe="")):
            text = text.replace(form, "***")
    return text[-TAIL_CHARS:].strip()


async def rclone(env: dict[str, str], *args: str, stdin: bytes | None = None) -> str:
    proc = await asyncio.create_subprocess_exec(
        "rclone", *args, stdin=asyncio.subprocess.PIPE if stdin is not None else asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE, env=subprocess_env(env),
    )
    try:
        out, err = await asyncio.wait_for(proc.communicate(stdin), RCLONE_TIMEOUT_S)
    except BaseException:  # timeout, or the job cancelled
        await _reap(proc)
        raise
    if proc.returncode:
        raise RuntimeError(f"rclone {args[0]} exited {proc.returncode}: {tail(err, env)}")
    return out.decode()


async def _reap(*procs: asyncio.subprocess.Process) -> None:
    """Kill and wait for each, so none is left running or a zombie (shielded from a second cancel)."""
    for proc in procs:
        with contextlib.suppress(ProcessLookupError):
            proc.kill()
    await asyncio.shield(asyncio.gather(*(p.wait() for p in procs)))


async def pipe(src: list[str], src_env: dict[str, str], dst: list[str], dst_env: dict[str, str],
               timeout: float | None) -> list[tuple[int, bytes]]:
    """Run `src | dst` with no shell; [(returncode, stderr)] for each. Both are killed on timeout."""
    PIPE = asyncio.subprocess.PIPE
    r, w = os.pipe()
    try:
        a = await asyncio.create_subprocess_exec(*src, stdin=asyncio.subprocess.DEVNULL, stdout=w, stderr=PIPE,
                                                 env=subprocess_env(src_env))
        try:
            b = await asyncio.create_subprocess_exec(*dst, stdin=r, stderr=PIPE, env=subprocess_env(dst_env))
        except BaseException:
            await _reap(a)
            raise
    finally:
        # The children hold their own copies. Ours open would keep the reader from ever seeing EOF.
        os.close(r)
        os.close(w)
    try:
        outs = await asyncio.wait_for(asyncio.gather(a.communicate(), b.communicate()), timeout)
    except BaseException:  # timeout, or a deploy cancelling the job
        await _reap(a, b)
        raise
    return [(a.returncode, outs[0][1]), (b.returncode, outs[1][1])]


async def count_rows(conn: asyncpg.Connection) -> dict[str, int]:
    return {r["name"]: await conn.fetchval(f"SELECT count(*) FROM {r['ident']}") for r in await conn.fetch(TABLES_SQL)}


def counts_time(name: str) -> datetime | None:
    """When a `<stem>.counts.json` was taken, or None when its name does not parse."""
    try:
        return datetime.strptime(name.removesuffix(".counts.json"), STEM_FMT).replace(tzinfo=UTC)
    except ValueError:
        return None


def newest_counts_name(listing: str) -> str | None:
    return max((n for n in listing.split() if n.endswith(".counts.json") and counts_time(n)), default=None)


async def newest_counts(remote: str, env: dict[str, str]) -> str | None:
    return newest_counts_name(await rclone(env, "lsf", remote, "--include", "*.counts.json"))


async def run_backup(remote: str, env: dict[str, str]) -> dict:
    """Dump the database to `<remote>/<stem>.dump` and its counts to `<stem>.counts.json`."""
    url = get_settings().database_url
    stem = f"{_now():{STEM_FMT}}"
    started = time.monotonic()
    conn = await asyncpg.connect(plain_dsn(url))
    try:
        # No timeout may end the snapshot's transaction while pg_dump reads it; no parallel
        # workers (a parallel count(*) takes /dev/shm segments: the 10-16 and 10-20 outages).
        await conn.execute("SET statement_timeout = 0")
        await conn.execute("SET idle_in_transaction_session_timeout = 0")
        await conn.execute("SET max_parallel_workers_per_gather = 0")
        # The exporting transaction must stay open until pg_dump has imported its snapshot;
        # it ends when the pipe does.
        async with conn.transaction(isolation="repeatable_read", readonly=True):
            snapshot = await conn.fetchval("SELECT pg_export_snapshot()")
            version = await conn.fetchval("SHOW server_version")
            counts = await count_rows(conn)  # before the dump: the session is then idle until it ends
            (dump_rc, dump_err), (up_rc, up_err) = await pipe(
                # pg_dump's own session: no parallel workers either (subprocess_env drops any inherited PGOPTIONS)
                ["pg_dump", "-Fc", "-Z", "zstd:3", f"--snapshot={snapshot}"],
                pg_env(url) | {"PGOPTIONS": "-c max_parallel_workers_per_gather=0"},
                ["rclone", "rcat", "--s3-chunk-size", "32M", f"{remote}/{stem}.dump"], env,
                DUMP_TIMEOUT_S,
            )
    finally:
        await conn.close()
    if dump_rc:
        raise RuntimeError(f"pg_dump exited {dump_rc}: {tail(dump_err, pg_env(url))}")
    if up_rc:
        raise RuntimeError(f"rclone rcat exited {up_rc}: {tail(up_err, env)}")
    listed = json.loads(await rclone(env, "lsjson", f"{remote}/{stem}.dump"))
    size = listed[0]["Size"] if listed else 0
    if not size:
        raise RuntimeError(f"{stem}.dump is missing or empty after the upload")
    manifest = {"dump": f"{stem}.dump", "bytes": size, "taken_at": f"{_now():%Y-%m-%dT%H:%M:%SZ}",
                "server_version": version, "tables": counts}
    await rclone(env, "rcat", f"{remote}/{stem}.counts.json", stdin=json.dumps(manifest, indent=1).encode())
    return {"stem": stem, "bytes": size, "seconds": round(time.monotonic() - started, 1), "tables": len(counts)}


async def _first_empty_at() -> datetime | None:
    """When the bucket was first seen with no backup, or None when Redis cannot say."""
    # shortcut: a wiped Redis restarts the 30 h once while the bucket is still empty; keep the time in the bucket if that ever matters
    try:
        await get_redis().set(FIRST_EMPTY_KEY, _now().isoformat(), nx=True)
        return datetime.fromisoformat(await get_redis().get(FIRST_EMPTY_KEY))
    except Exception:  # noqa: BLE001 — unknown is treated as long ago: alert, never stay silent
        logger.exception("backup_first_empty_unknown")
        with contextlib.suppress(Exception):  # a malformed time: the next check stores a good one
            await get_redis().delete(FIRST_EMPTY_KEY)
        return None


async def alert_if_overdue(remote: str, env: dict[str, str]) -> None:
    """Email the founders when the newest counts file is older than OVERDUE, or there is
    none 30 hours after an empty bucket was first seen (2026-12-14: the switch-on day
    alerted before any backup was due). A night killed mid-dump by a deploy sends no
    backup_failed of its own."""
    newest = await newest_counts(remote, env)
    since = counts_time(newest) if newest else await _first_empty_at()
    if since and _now() - since <= OVERDUE:
        return
    logger.warning("backup_overdue", newest=newest)
    await notify("backup_overdue", "No database backup in 30 hours",
                 f"The newest complete backup in {remote} is {newest or 'none'}. Read the worker's "
                 "backup_* log lines; docs/DEPLOYMENT.md Part 7.")


async def overdue_check() -> None:
    """Hourly, independent of the kill switch and of the nightly tick: the email comes within
    about an hour of the 30-hour mark. Never raises."""
    dest = r2_destination(get_settings())
    if dest is None:
        return  # nothing to list; nightly_backup logs backup_not_configured
    remote, env = dest
    try:
        await alert_if_overdue(remote, env)
    except Exception as exc:  # noqa: BLE001 — a failed check never stops the dump
        logger.exception("backup_overdue_check_failed")
        await notify("backup_overdue_check_failed", "Could not list the database backups",
                     f"{type(exc).__name__}: {str(exc)[:TAIL_CHARS]}\ndocs/DEPLOYMENT.md Part 7.")


async def _release(key: str) -> None:
    try:
        await get_redis().delete(key)
    except Exception:  # noqa: BLE001 — the claim then expires on its own (CLAIM_S)
        logger.exception("backup_claim_release_failed")


async def nightly_backup() -> None:
    """One backup a night across ticks and replicas. Raises nothing but a cancellation."""
    global _warned_unconfigured, _warned_disabled
    settings = get_settings()
    dest = r2_destination(settings)
    if dest is None:
        if not _warned_unconfigured:
            logger.warning("backup_not_configured", reason="BACKUP_S3_* unset")
            _warned_unconfigured = True
        return
    remote, env = dest
    if not settings.prism_backup_enabled:
        if not _warned_disabled:
            logger.info("backup_disabled")
            _warned_disabled = True
        return
    key = f"backup:{_now():%Y-%m-%d}"
    try:
        if not await get_redis().set(key, "1", nx=True, ex=CLAIM_S):
            return  # done tonight, or another replica is on it
    except Exception as exc:  # noqa: BLE001
        return await _report_failure(exc)
    try:
        result = await run_backup(remote, env)
    except BaseException as exc:  # a deploy's cancellation too: free the night for the next tick
        await _release(key)
        if not isinstance(exc, Exception):
            raise
        return await _report_failure(exc)
    try:
        await get_redis().set(key, "1", ex=DONE_S)
    except Exception:  # noqa: BLE001 — the backup exists; at worst a later tick dumps again
        logger.exception("backup_done_mark_failed")
    logger.info("backup_done", **result)


async def _report_failure(exc: Exception) -> None:
    # One key: notify's 12 h throttle keeps a failure retried every 15 minutes to one email.
    logger.exception("backup_failed")
    await notify("backup_failed", "Nightly database backup failed",
                 f"{type(exc).__name__}: {str(exc)[:TAIL_CHARS]}\nThe next 15-minute tick tonight retries; "
                 "later failures tonight are in the worker log only. docs/DEPLOYMENT.md Part 7.")


def start_scheduler() -> AsyncIOScheduler:
    """Every 15 minutes 20:00-23:45 UTC (01:30-05:15 IST); the first tick that claims the night dumps."""
    scheduler = AsyncIOScheduler()
    scheduler.add_job(
        nightly_backup, CronTrigger(hour="20-23", minute="*/15", timezone="UTC"), id="nightly_backup",
        max_instances=1, coalesce=True,
    )
    scheduler.add_job(
        overdue_check, CronTrigger(minute=5, timezone="UTC"), id="backup_overdue_check",
        max_instances=1, coalesce=True,
    )
    scheduler.start()
    return scheduler


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m common.backup", description="One backup now (no Redis, no schedule).")
    parser.add_argument("--dest", help="a local folder instead of R2")
    args = parser.parse_args(argv)
    dest = (args.dest, {}) if args.dest else r2_destination(get_settings())
    if dest is None:
        parser.error("BACKUP_S3_* are not all set; pass --dest PATH for a local folder")
    print(json.dumps(asyncio.run(run_backup(*dest))))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
