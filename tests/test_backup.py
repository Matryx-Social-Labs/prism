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

    async def set(self, key, value, nx=False, ex=None):
        if nx and key in self.keys:
            return None
        self.keys[key] = ex
        return True

    async def expire(self, key, seconds):
        self.keys[key] = seconds
        return True


@pytest.fixture
def night(monkeypatch):
    """nightly_backup with everything outside it faked; returns what it did."""
    state = SimpleNamespace(settings=_settings(), runs=[], notes=[], redis=FakeRedis(),
                            now=datetime(2026, 12, 11, 20, 0, tzinfo=UTC), newest="")

    async def run_backup(remote, env):
        state.runs.append(remote)
        return {"stem": "prism-x", "bytes": 1, "seconds": 1.0, "tables": 1}

    async def notify(key, subject, body, **kw):
        state.notes.append(key)
        return True

    async def rclone(env, *args, **kw):
        return state.newest

    monkeypatch.setattr(backup, "get_settings", lambda: state.settings)
    monkeypatch.setattr(backup, "get_redis", lambda: state.redis)
    monkeypatch.setattr(backup, "run_backup", run_backup)
    monkeypatch.setattr(backup, "notify", notify)
    monkeypatch.setattr(backup, "rclone", rclone)
    monkeypatch.setattr(backup, "_now", lambda: state.now)
    state.newest = f"{(state.now - timedelta(hours=24)):prism-%Y%m%dT%H%M%SZ}.counts.json\n"
    return state


# ── 3. guards ──

async def test_nothing_runs_while_the_variables_are_unset(night):
    night.settings = _settings(backup_s3_bucket="")
    await backup.nightly_backup()
    assert night.runs == [] and night.redis.keys == {}


async def test_nothing_runs_with_the_kill_switch_off(night):
    night.settings = _settings(prism_backup_enabled=False)
    await backup.nightly_backup()
    assert night.runs == [] and night.redis.keys == {}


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
    assert night.redis.keys == {"backup:2026-12-11": backup.CLAIM_S}  # a later tick tonight retries


# ── the 30-hour check ──

async def test_no_counts_file_in_30_hours_emails_before_the_dump(night):
    night.newest = f"{(night.now - timedelta(hours=31)):prism-%Y%m%dT%H%M%SZ}.counts.json\n"
    await backup.nightly_backup()
    assert night.notes == ["backup_overdue"]
    assert night.runs  # the dump still runs


async def test_a_counts_file_inside_30_hours_sends_nothing(night):
    await backup.nightly_backup()
    assert night.notes == []


async def test_an_empty_bucket_is_overdue(night):
    night.newest = "prism-20261210T200000Z.dump\n"  # a dump without its counts is not a backup
    await backup.nightly_backup()
    assert night.notes == ["backup_overdue"]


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
    state = SimpleNamespace(events=[], procs=[], rc={"pg_dump": 0}, uploaded={})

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
        out = b'[{"Size": 4096}]' if "lsjson" in argv else b""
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
    assert "SET idle_in_transaction_session_timeout = 0" in ev
    assert "begin {'isolation': 'repeatable_read', 'readonly': True}" in ev
    assert dump.uploaded["tables"] == {"public.events": 7}
    assert dump.uploaded["dump"] == f"{result['stem']}.dump" and dump.uploaded["bytes"] == 4096
    pg_argv, pg_env = next(p for p in dump.procs if p[0][0] == "pg_dump")
    assert "--snapshot=00000003-1" in pg_argv
    assert all(PASSWORD not in a for argv, _ in dump.procs for a in argv)
    assert pg_env["PGPASSWORD"] == PASSWORD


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


# ── 10. the image ──

def test_the_image_has_a_pg18_client_and_a_pinned_rclone():
    src = "\n".join(ln for ln in (ROOT / "Dockerfile").read_text().splitlines() if not ln.lstrip().startswith("#"))
    assert "postgresql-client-18" in src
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
