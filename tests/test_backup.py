"""Nightly backup (common/backup.py) and the restore drill (scripts/restore_drill.py).

No pg_dump, rclone, network or database here: the subprocesses, the connection and
Redis are fakes, except the pipe test, which joins two real POSIX commands.
"""

import asyncio
import json
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import quote

import pytest

from common import backup

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import restore_drill  # noqa: E402

PASSWORD = "hunter2-pw"
SECRET = "r2-secret-key"
URL = f"postgresql+asyncpg://prism:{PASSWORD}@db.internal:5433/prism"


def _settings(**over):
    base = dict(
        prism_backup_enabled=True, database_url=URL, backup_s3_endpoint="https://acct.r2.cloudflarestorage.com",
        backup_s3_bucket="prism-db-backups", backup_s3_access_key_id="r2-key-id", backup_s3_secret_access_key=SECRET,
    )
    return SimpleNamespace(**(base | over))


# ── 1. pg_env ──

def test_pg_env_maps_the_url_and_keeps_the_password_out_of_everything_but_pgpassword():
    env = backup.pg_env(URL)
    assert env == {"PGHOST": "db.internal", "PGPORT": "5433", "PGUSER": "prism",
                   "PGPASSWORD": PASSWORD, "PGDATABASE": "prism"}
    assert all(PASSWORD not in v for k, v in env.items() if k != "PGPASSWORD")


def test_pg_env_carries_sslmode_and_ignores_other_query_keys():
    env = backup.pg_env(URL + "?sslmode=require&application_name=x")
    assert env["PGSSLMODE"] == "require" and "application_name" not in str(env)


def test_pg_env_drops_inherited_libpq_variables(monkeypatch):
    # An inherited PGSERVICE or PGHOSTADDR would point pg_dump/pg_restore somewhere else.
    monkeypatch.setenv("PGHOSTADDR", "10.9.9.9")
    env = backup.subprocess_env(backup.pg_env(URL))
    assert "PGHOSTADDR" not in env
    assert env["PGHOST"] == "db.internal"


# ── 2. the R2 destination ──

def test_r2_destination_configures_cloudflare_from_the_four_variables():
    remote, env = backup.r2_destination(_settings())
    assert remote == "r2:prism-db-backups"
    assert env["RCLONE_CONFIG_R2_PROVIDER"] == "Cloudflare"
    assert env["RCLONE_CONFIG_R2_REGION"] == "auto"
    assert env["RCLONE_CONFIG_R2_NO_CHECK_BUCKET"] == "true"
    assert env["RCLONE_CONFIG_R2_SECRET_ACCESS_KEY"] == SECRET


@pytest.mark.parametrize("missing", ["backup_s3_endpoint", "backup_s3_bucket",
                                     "backup_s3_access_key_id", "backup_s3_secret_access_key"])
def test_r2_destination_is_none_when_any_variable_is_unset(missing):
    assert backup.r2_destination(_settings(**{missing: ""})) is None


def test_the_two_keys_never_print_with_the_settings():
    from common.config import Settings

    s = Settings(backup_s3_access_key_id="r2-key-id", backup_s3_secret_access_key=SECRET)
    assert SECRET not in repr(s) and "r2-key-id" not in repr(s)


# ── nightly_backup: fakes ──

class FakeRedis:
    def __init__(self):
        self.keys: dict[str, int] = {}
        self.values: dict[str, str] = {}

    async def set(self, key, value, nx=False, ex=None):
        if nx and key in self.keys:
            return None
        self.keys[key] = ex
        self.values[key] = value
        return True

    async def get(self, key):
        return self.values.get(key)

    async def delete(self, key):
        if self.fail_delete:
            raise ConnectionError("redis down")
        self.keys.pop(key, None)

    fail_delete = False


@pytest.fixture
def night(monkeypatch):
    """nightly_backup with everything outside it faked; returns what it did."""
    state = SimpleNamespace(settings=_settings(), runs=[], notes=[], redis=FakeRedis(), logs=[], listed=0,
                            now=datetime(2026, 12, 11, 20, 0, tzinfo=UTC), newest="")

    async def run_backup(remote, env):
        state.runs.append(remote)
        return {"stem": "prism-x", "bytes": 1, "seconds": 1.0, "tables": 1}

    async def notify(key, subject, body, **kw):
        state.notes.append(key)
        return True

    async def rclone(env, *args, **kw):
        state.listed += 1
        state.list_args = args
        if isinstance(state.newest, Exception):
            raise state.newest
        return state.newest

    def log(level):
        return lambda event, **kw: state.logs.append((level, event))

    monkeypatch.setattr(backup, "get_settings", lambda: state.settings)
    monkeypatch.setattr(backup, "get_redis", lambda: state.redis)
    monkeypatch.setattr(backup, "run_backup", run_backup)
    monkeypatch.setattr(backup, "notify", notify)
    monkeypatch.setattr(backup, "rclone", rclone)
    monkeypatch.setattr(backup, "_now", lambda: state.now)
    monkeypatch.setattr(backup, "logger", SimpleNamespace(info=log("info"), warning=log("warning"),
                                                         exception=log("exception")))
    monkeypatch.setattr(backup, "_warned_unconfigured", False)
    monkeypatch.setattr(backup, "_warned_disabled", False)
    state.newest = f"{(state.now - timedelta(hours=24)):prism-%Y%m%dT%H%M%SZ}.counts.json\n"
    return state


# ── 3. guards ──

async def test_nothing_runs_while_the_variables_are_unset(night):
    night.settings = _settings(backup_s3_bucket="")
    await backup.nightly_backup()
    await backup.overdue_check()
    assert night.runs == [] and night.redis.keys == {} and night.listed == 0


async def test_nothing_runs_with_the_kill_switch_off(night):
    night.settings = _settings(prism_backup_enabled=False)
    await backup.nightly_backup()
    await backup.nightly_backup()
    assert night.runs == [] and night.redis.keys == {}
    assert night.logs.count(("info", "backup_disabled")) == 1  # once a process, not every tick


async def test_switched_off_but_configured_still_emails_when_30_hours_pass(night):
    night.settings = _settings(prism_backup_enabled=False)
    night.newest = f"{(night.now - timedelta(hours=31)):prism-%Y%m%dT%H%M%SZ}.counts.json\n"
    await backup.overdue_check()
    assert night.notes == ["backup_overdue"] and night.runs == []


# ── 4. once a night ──

async def test_one_dump_a_night_however_many_ticks(night):
    await backup.nightly_backup()
    await backup.nightly_backup()
    assert night.runs == ["r2:prism-db-backups"]
    assert night.redis.keys == {"backup:2026-12-11": backup.DONE_S}

    night.now += timedelta(days=1)
    await backup.nightly_backup()
    assert len(night.runs) == 2


# ── 5. a failure emails and the worker lives ──

async def test_a_failed_backup_emails_the_founders_and_does_not_raise(night, monkeypatch):
    async def boom(remote, env):
        raise RuntimeError("pg_dump exited 1: boom")

    monkeypatch.setattr(backup, "run_backup", boom)
    await backup.nightly_backup()
    assert night.notes == ["backup_failed"]
    assert night.redis.keys == {}  # claim freed: the next tick retries
    await backup.nightly_backup()
    assert night.notes == ["backup_failed", "backup_failed"]  # notify's own 12 h throttle keeps it to one email


async def test_a_deploy_kill_frees_the_claim_and_is_not_swallowed(night, monkeypatch):
    async def killed(remote, env):
        raise asyncio.CancelledError

    monkeypatch.setattr(backup, "run_backup", killed)
    with pytest.raises(asyncio.CancelledError):
        await backup.nightly_backup()
    assert night.redis.keys == {} and night.notes == []


async def test_a_redis_failure_freeing_the_claim_is_logged_not_raised(night, monkeypatch):
    async def boom(remote, env):
        raise RuntimeError("boom")

    monkeypatch.setattr(backup, "run_backup", boom)
    night.redis.fail_delete = True
    await backup.nightly_backup()
    assert ("exception", "backup_claim_release_failed") in night.logs
    assert night.notes == ["backup_failed"]


async def test_a_failure_to_mark_the_night_done_still_reports_the_backup_done(night):
    real_set = night.redis.set

    async def set_(key, value, nx=False, ex=None):
        if ex == backup.DONE_S:
            raise ConnectionError("redis down")
        return await real_set(key, value, nx=nx, ex=ex)

    night.redis.set = set_
    await backup.nightly_backup()
    assert ("info", "backup_done") in night.logs and night.notes == []


def test_the_claim_outlives_the_dump_timeout():
    assert backup.CLAIM_S > backup.DUMP_TIMEOUT_S


# ── the 30-hour check ──

async def test_no_counts_file_in_30_hours_emails(night):
    night.newest = f"{(night.now - timedelta(hours=31)):prism-%Y%m%dT%H%M%SZ}.counts.json\n"
    await backup.overdue_check()
    assert night.notes == ["backup_overdue"]
    assert night.list_args[-2:] == ("--include", "*.counts.json")


async def test_a_counts_file_inside_30_hours_sends_nothing(night):
    await backup.overdue_check()
    assert night.notes == [] and night.listed == 1


async def test_a_failure_to_list_the_bucket_emails_and_raises_nothing(night):
    night.newest = RuntimeError("rclone lsf exited 1")
    await backup.overdue_check()
    assert night.notes == ["backup_overdue_check_failed"]


async def test_the_nightly_dump_does_not_wait_on_the_bucket_listing(night):
    night.newest = RuntimeError("rclone lsf exited 1")
    await backup.nightly_backup()
    assert night.runs and night.listed == 0 and night.notes == []


EMPTY = "prism-20261210T200000Z.dump\n"  # a dump without its counts is not a backup


async def test_an_empty_bucket_first_seen_now_sends_nothing(night):
    night.newest = EMPTY
    await backup.overdue_check()
    assert night.notes == []


async def test_an_empty_bucket_is_overdue_30_hours_after_it_was_first_seen(night):
    night.newest = EMPTY
    await backup.overdue_check()
    night.now += timedelta(hours=31)
    await backup.overdue_check()
    assert night.notes == ["backup_overdue"]


async def test_an_empty_bucket_with_redis_down_still_alerts(night):
    async def down(*_a, **_k):
        raise ConnectionError("redis down")

    night.newest = EMPTY
    night.redis.set = down
    await backup.overdue_check()
    assert night.notes == ["backup_overdue"]


async def test_a_malformed_first_empty_time_alerts_and_is_repaired(night):
    night.newest = EMPTY
    night.redis.keys[backup.FIRST_EMPTY_KEY], night.redis.values[backup.FIRST_EMPTY_KEY] = None, "garbage"
    await backup.overdue_check()
    assert night.notes == ["backup_overdue"]
    assert backup.FIRST_EMPTY_KEY not in night.redis.keys  # the next check stores a good time


async def test_replay_2026_12_14_the_switch_on_day_sends_no_backup_email(night):
    """2026-12-14 16:05 UTC: "No database backup in 30 hours" on the day the backup was switched on."""
    night.newest, night.now = "", datetime(2026, 12, 14, 16, 5, tzinfo=UTC)
    for _ in range(5):  # hourly checks before the first night's dump
        await backup.overdue_check()
        night.now += timedelta(hours=1)
    assert night.notes == []


async def test_the_schedule_dumps_20_to_23_45_utc_and_checks_hourly():
    sched = backup.start_scheduler()
    try:
        nightly, check = sched.get_job("nightly_backup"), sched.get_job("backup_overdue_check")
        assert str(nightly.trigger) == "cron[hour='20-23', minute='*/15']" and str(nightly.trigger.timezone) == "UTC"
        assert nightly.func is backup.nightly_backup and nightly.max_instances == 1 and nightly.coalesce
        assert str(check.trigger) == "cron[minute='5']" and check.func is backup.overdue_check
        assert check.max_instances == 1 and check.coalesce
    finally:
        sched.shutdown(wait=False)


# ── run_backup: fakes for asyncpg and the subprocesses ──

class FakeProc:
    def __init__(self, argv, rc, out=b""):
        self.argv, self.returncode, self._out = argv, rc, out

    async def communicate(self, input=None):
        return self._out, b"some stderr"

    def kill(self):
        pass

    async def wait(self):
        return self.returncode


@pytest.fixture
def dump(monkeypatch):
    state = SimpleNamespace(events=[], procs=[], rc={"pg_dump": 0}, uploaded={}, stdin={},
                            lsjson=b'[{"Size": 4096}]')

    class Tx:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, *exc):
            state.events.append("rollback" if exc_type else "commit")

    class Conn:
        async def execute(self, sql):
            state.events.append(sql)

        async def fetchval(self, sql):
            if "pg_export_snapshot" in sql:
                return "00000003-1"
            if "server_version" in sql:
                return "18.1"
            state.events.append("count")
            return 7

        async def fetch(self, sql):
            return [{"name": "public.events", "ident": "public.events"}]

        def transaction(self, **kw):
            state.events.append(f"begin {kw}")
            return Tx()

        async def close(self):
            pass

    async def connect(dsn):
        return Conn()

    async def spawn(*argv, stdin=None, stdout=None, stderr=None, env=None):
        state.events.append(f"spawn {argv[0]} {argv[1] if len(argv) > 1 else ''}")
        state.procs.append((argv, env))
        state.stdin[argv[0] + " " + argv[1]] = stdin
        out = state.lsjson if "lsjson" in argv else b""
        proc = FakeProc(argv, state.rc.get(argv[0], 0), out)
        if "rcat" in argv and argv[-1].endswith(".counts.json"):
            orig = proc.communicate

            async def capture(input=None):
                state.uploaded = json.loads(input)
                return await orig(input)

            proc.communicate = capture
        return proc

    monkeypatch.setattr(backup.asyncpg, "connect", connect)
    monkeypatch.setattr(backup.asyncio, "create_subprocess_exec", spawn)
    monkeypatch.setattr(backup, "get_settings", lambda: _settings())
    return state


async def test_counts_are_taken_in_the_snapshot_before_the_dump_and_stored_beside_it(dump):
    result = await backup.run_backup("/tmp/b", {})

    ev = dump.events
    assert ev.index("count") < ev.index("spawn pg_dump -Fc") < ev.index("commit")
    for sql in ("SET statement_timeout = 0", "SET idle_in_transaction_session_timeout = 0",
                "SET max_parallel_workers_per_gather = 0"):
        assert sql in ev
    assert "begin {'isolation': 'repeatable_read', 'readonly': True}" in ev
    assert dump.uploaded["tables"] == {"public.events": 7}
    assert dump.uploaded["dump"] == f"{result['stem']}.dump" and dump.uploaded["bytes"] == 4096
    pg_argv, pg_env = next(p for p in dump.procs if p[0][0] == "pg_dump")
    assert "--snapshot=00000003-1" in pg_argv
    assert all(PASSWORD not in a for argv, _ in dump.procs for a in argv)
    assert pg_env["PGPASSWORD"] == PASSWORD
    assert pg_env["PGOPTIONS"] == "-c max_parallel_workers_per_gather=0"  # pg_dump's own session too
    assert dump.stdin["pg_dump -Fc"] == asyncio.subprocess.DEVNULL
    assert dump.stdin["rclone lsjson"] == asyncio.subprocess.DEVNULL


@pytest.mark.parametrize("listing", [b"[]", b'[{"Size": 0}]'])
async def test_a_missing_or_empty_upload_is_not_a_backup(dump, listing):
    dump.lsjson = listing
    with pytest.raises(RuntimeError, match="missing or empty"):
        await backup.run_backup("/tmp/b", {})
    assert not any(argv[-1].endswith(".counts.json") for argv, _ in dump.procs)


# ── 6. a failed pg_dump is not a backup ──

async def test_a_failed_pg_dump_raises_and_writes_no_counts_file(dump):
    dump.rc["pg_dump"] = 1
    with pytest.raises(RuntimeError, match="pg_dump exited 1"):
        await backup.run_backup("/tmp/b", {})
    assert not any(argv[-1].endswith(".counts.json") for argv, _ in dump.procs)


async def test_a_failed_upload_raises_and_writes_no_counts_file(dump):
    dump.rc["rclone"] = 1
    with pytest.raises(RuntimeError, match="rclone rcat exited 1"):
        await backup.run_backup("/tmp/b", {})
    assert not any(argv[-1].endswith(".counts.json") for argv, _ in dump.procs)


def test_error_text_is_scrubbed_of_credentials():
    env = {"PGPASSWORD": PASSWORD, "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY": SECRET}
    tail = backup.tail(f"auth {PASSWORD} failed; key {SECRET}".encode(), env)
    assert PASSWORD not in tail and SECRET not in tail


def test_a_secret_is_masked_url_quoted_and_across_the_truncation_point():
    odd = "p@ss/w:rd-secret"
    env = {"PGPASSWORD": odd}
    quoted = backup.tail(f"postgresql://u:{quote(odd, safe='')}@h/db".encode(), env)
    assert quote(odd, safe="") not in quoted
    # the secret straddles the cut: truncating first would leave its last characters
    cut = backup.tail(("x" * 1000 + odd + "y" * (backup.TAIL_CHARS - 6)).encode(), env)
    assert odd[-6:] not in cut


# ── a timed-out child is killed and reaped ──

async def test_rclone_kills_and_reaps_on_timeout(monkeypatch):
    class Hung:
        returncode = None
        killed = waited = False

        async def communicate(self, input=None):
            await asyncio.sleep(60)

        def kill(self):
            self.killed = True

        async def wait(self):
            self.waited = True

    proc = Hung()

    async def spawn(*a, **kw):
        return proc

    monkeypatch.setattr(backup.asyncio, "create_subprocess_exec", spawn)
    monkeypatch.setattr(backup, "RCLONE_TIMEOUT_S", 0.05)
    with pytest.raises(TimeoutError):
        await backup.rclone({}, "lsf", "/b")
    assert proc.killed and proc.waited


async def test_pipe_kills_and_reaps_both_on_timeout(monkeypatch):
    real, procs = asyncio.create_subprocess_exec, []

    async def spawn(*a, **kw):
        procs.append(await real(*a, **kw))
        return procs[-1]

    monkeypatch.setattr(backup.asyncio, "create_subprocess_exec", spawn)
    with pytest.raises(TimeoutError):
        await backup.pipe(["sleep", "30"], {}, ["cat"], {}, timeout=0.2)
    assert len(procs) == 2 and all(p.returncode is not None for p in procs)


# ── the pipe closes: rclone must see EOF when pg_dump ends ──

async def test_the_pipe_ends_when_the_writer_exits(tmp_path):
    out = tmp_path / "out"
    results = await backup.pipe(["printf", "hello"], {}, ["sh", "-c", f"cat > {out}"], {}, timeout=10)
    assert [rc for rc, _ in results] == [0, 0]
    assert out.read_text() == "hello"


# ── 7. the drill picks the newest dump that has its counts ──

def test_the_newest_counts_file_wins_and_an_orphan_dump_is_ignored():
    listing = "prism-20261209T200000Z.dump\nprism-20261209T200000Z.counts.json\n" \
              "prism-20261210T200000Z.counts.json\nprism-20261210T200000Z.dump\nprism-20261211T200000Z.dump\n"
    assert backup.newest_counts_name(listing) == "prism-20261210T200000Z.counts.json"
    assert backup.newest_counts_name(listing + "zzz.counts.json\nprism-later.counts.json\n") == \
        "prism-20261210T200000Z.counts.json"  # a name that does not parse is ignored


# ── 8. the drill's target guard ──

@pytest.mark.parametrize("url", [
    "postgresql://postgres:x@postgres.railway.internal:5432/railway",
    "postgresql://postgres:x@x.proxy.rlwy.net:41234/railway",
    "postgresql://postgres:x@localhost:5432/postgres?host=x.proxy.rlwy.net",
    "postgresql:///postgres",
])
def test_the_drill_refuses_a_non_local_target_before_connecting(url, monkeypatch):
    async def connect(*a, **kw):
        raise AssertionError("connected")

    monkeypatch.setattr(restore_drill.asyncpg, "connect", connect)
    assert restore_drill.main(["--source", "/nowhere", "--target", url]) == 2


@pytest.mark.parametrize("url", ["postgresql://postgres:drill@localhost:55432/postgres",
                                 "postgresql://postgres:drill@127.0.0.1:55432/postgres",
                                 "postgresql://postgres:drill@host.docker.internal:55432/postgres"])
def test_a_local_target_is_allowed(url):
    assert restore_drill.is_local(url)


# ── 9. compare ──

def test_compare_counts_flags_every_kind_of_difference():
    rows = restore_drill.compare_counts({"a": 1, "b": 2, "c": 3}, {"a": 1, "b": 5, "d": 0})
    assert rows == [("a", 1, 1, True), ("b", 2, 5, False), ("c", 3, None, False), ("d", None, 0, False)]
    assert all(ok for *_, ok in restore_drill.compare_counts({"a": 1}, {"a": 1}))


# ── the drill's verdict ──

@pytest.fixture
def drill(monkeypatch):
    state = SimpleNamespace(restore_rc=0, restored=[], actual={"public.a": 1}, counts={
        "dump": "prism-20261210T200000Z.dump", "bytes": 9, "taken_at": "t", "tables": {"public.a": 1}})

    async def newest(remote, env):
        return "prism-20261210T200000Z.counts.json"

    async def rclone(env, *args, **kw):
        return json.dumps(state.counts)

    class Conn:
        async def execute(self, sql):
            pass

        async def close(self):
            pass

    async def connect(dsn):
        return Conn()

    async def pipe(*a, **kw):
        state.restored.append(a)
        return [(0, b""), (state.restore_rc, b"ERROR: extension x is not available")]

    async def count_rows(conn):
        return state.actual

    for name, fake in {"newest_counts": newest, "rclone": rclone, "pipe": pipe, "count_rows": count_rows}.items():
        monkeypatch.setattr(restore_drill, name, fake)
    monkeypatch.setattr(restore_drill.asyncpg, "connect", connect)
    return state


def _args(**kw):
    return SimpleNamespace(**({"source": "/b", "target": "postgresql://postgres:d@localhost:55432/postgres",
                               "scratch": None, "allow_restore_errors": False} | kw))


async def test_a_matching_drill_passes_and_the_restore_has_no_timeout(drill):
    assert await restore_drill.drill(_args()) == 0
    assert drill.restored[0][-1] is None  # a production restore builds HNSW indexes: wait, never time out


async def test_a_manifest_without_bytes_or_taken_at_still_compares(drill):
    del drill.counts["bytes"], drill.counts["taken_at"]
    assert await restore_drill.drill(_args()) == 0


@pytest.mark.parametrize(("manifest", "code"), [("not json", 2), ("[1]", 2), ({"tables": ["public.a"]}, 1)])
async def test_a_malformed_manifest_fails_before_the_restore(drill, monkeypatch, manifest, code):
    if isinstance(manifest, dict):
        drill.counts.update(manifest)
    else:
        async def raw(env, *args, **kw):
            return manifest

        monkeypatch.setattr(restore_drill, "rclone", raw)
    assert await restore_drill.drill(_args()) == code
    assert drill.restored == []


async def test_a_pg_restore_error_fails_the_drill_even_when_the_counts_match(drill):
    drill.restore_rc = 1
    assert await restore_drill.drill(_args()) == 1
    assert await restore_drill.drill(_args(allow_restore_errors=True)) == 0


async def test_a_counts_file_with_no_tables_fails(drill):
    drill.counts["tables"], drill.actual = {}, {}
    assert await restore_drill.drill(_args()) == 1


@pytest.mark.parametrize("dump", ["../../etc/x.dump", "prism-20261209T200000Z.dump", "prism-20261210T200000Z.dump; x"])
async def test_a_dump_name_that_is_not_the_counts_file_s_own_is_refused(drill, dump):
    drill.counts["dump"] = dump
    assert await restore_drill.drill(_args()) == 2
    assert drill.restored == []


# ── 10. the image ──

def test_the_image_has_a_pg18_client_and_a_pinned_rclone():
    src = "\n".join(ln for ln in (ROOT / "Dockerfile").read_text().splitlines() if not ln.lstrip().startswith("#"))
    assert "postgresql-client-18" in src
    assert "0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76  /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc\" | sha256sum -c -" in src
    assert "rclone/rclone:" in src and "@sha256:" in src.split("rclone/rclone:")[1].split()[0]


# ── the job is registered whatever the ingestion switch says ──

async def test_the_backup_job_is_scheduled_with_ingestion_off_and_no_ingestion_stage(monkeypatch):
    from common.config import get_settings
    from worker import __main__ as worker_main

    monkeypatch.setattr(get_settings(), "prism_ingestion_enabled", False)
    started = []
    real = backup.start_scheduler

    def spy():
        started.append(real())
        return started[-1]

    async def idle(*a, **kw):
        return None

    monkeypatch.setattr(backup, "start_scheduler", spy)
    monkeypatch.setattr(worker_main, "_health_server", idle)
    monkeypatch.setattr(worker_main, "wait_for_schema_head", idle)  # it waits for ever on no database
    monkeypatch.setattr(worker_main, "_schema_wait", None)  # main sets it; restored after, or /healthz tests read 503
    monkeypatch.setattr(worker_main, "set_default_statement_timeout", lambda v: None)
    # A real log call would cache the worker's logger and blind later tests' capture_logs.
    monkeypatch.setattr(worker_main, "logger", SimpleNamespace(info=lambda *a, **kw: None))
    monkeypatch.setattr(worker_main.stream, "consume", idle)
    try:
        await worker_main.main(["classification"])
        job = started[0].get_job("nightly_backup")
        assert job is not None and job.func is backup.nightly_backup
    finally:
        for s in started:
            s.shutdown(wait=False)
    await asyncio.sleep(0)
