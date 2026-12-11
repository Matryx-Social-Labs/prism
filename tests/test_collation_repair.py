"""tools/collation_repair: the rules it stops on, and the repair against a real database.

The DB tests run on the workspace's _test database, and every connection they
open refuses any other (`_connect`). The duplicate is planted the way a stale
collation plants one: the row is in the table, and the unique index does not
know it (the index is switched out of inserts for one INSERT, which needs a
superuser), so a lookup through the index sees one row where the heap holds two.
"""

import json
import re
from datetime import UTC, datetime, timedelta, timezone
from urllib.parse import urlparse

import asyncpg
import pytest

from common.config import get_settings
from tools import collation_repair as cr

NOON = datetime(2026, 12, 11, 12, 0, tzinfo=UTC)
T = "collation_repair_t095"


# ── pure rules ──────────────────────────────────────────────────────────────

@pytest.mark.parametrize(("hh", "mm", "inside"), [
    (19, 59, False), (20, 0, True), (23, 44, True), (23, 45, False), (0, 0, False), (12, 0, False),
])
def test_backup_window_is_20_00_to_23_45_utc(hh, mm, inside):
    assert cr.in_backup_window(datetime(2026, 12, 11, hh, mm, tzinfo=UTC)) is inside


def test_backup_window_reads_any_timezone_as_utc():
    ist = timezone(timedelta(hours=5, minutes=30))
    assert cr.in_backup_window(datetime(2026, 12, 12, 1, 45, tzinfo=ist))  # 20:15 UTC
    assert not cr.in_backup_window(datetime(2026, 12, 11, 20, 15, tzinfo=ist))  # 14:45 UTC


def test_rebuild_order_is_smallest_first_largest_last():
    ixs = [{"schema": "public", "index": n, "bytes": b} for n, b in (("big", 9), ("small", 1), ("mid", 5))]
    assert [ix["index"] for ix in cr.rebuild_order(ixs)] == ["small", "mid", "big"]


def test_apply_refuses_on_any_duplicate_and_on_an_unchecked_index():
    clean = {"status": "ok", "duplicates": 0}
    assert cr.apply_refusal([clean, clean], NOON) is None
    assert "duplicate" in cr.apply_refusal([clean, {"status": "ok", "duplicates": 2}], NOON)
    assert "could not be checked" in cr.apply_refusal(
        [clean, {"status": "not readable by this role", "duplicates": None}], NOON)
    assert "backup window" in cr.apply_refusal([clean], NOON.replace(hour=21))


def test_identifiers_are_quoted():
    assert cr.quote_ident('we"ird') == '"we""ird"'
    assert cr.qualified("public", "Users; DROP TABLE x") == '"public"."Users; DROP TABLE x"'


def test_the_url_comes_only_from_its_own_variable(monkeypatch):
    monkeypatch.delenv(cr.ENV, raising=False)
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@elsewhere/railway")
    with pytest.raises(SystemExit, match=cr.ENV):
        cr._url()


async def test_yes_without_apply_is_a_usage_error():
    with pytest.raises(SystemExit) as exc:
        await cr.main(["--yes"])
    assert exc.value.code == 2


def test_template0_and_the_empty_databases_are_refreshed_from_here():
    dbs = [{"datname": n, "differs": d} for n, d in (
        ("railway", True), ("postgres", True), ("template0", True), ("template1", True),
        ("other", True), ("fine", False))]
    here, elsewhere = cr.refresh_plan(dbs, "railway")
    assert here == ["railway", "postgres", "template0", "template1"]
    assert elsewhere == ["other"]


def test_row_comparisons_in_a_predicate_count():
    assert cr.tree_collations("{OPEXPR :opno 664 :inputcollid 100 :args}") == {100}
    assert cr.tree_collations("{ROWCOMPAREEXPR :rctype 4 :inputcollids (o 100 950) :largs}") == {100, 950}
    assert cr.tree_collations("{OPEXPR :opno 410 :inputcollid 0}") == {0}


# ── against the test database ───────────────────────────────────────────────

def _dsn() -> str:
    return re.sub(r"^postgresql\+asyncpg://", "postgresql://", get_settings().database_url)


async def _connect():
    """The one way these tests reach a database: a _test one, or not at all."""
    assert urlparse(_dsn()).path.endswith("_test"), "refusing: not a _test database"
    try:
        c = await asyncpg.connect(_dsn(), timeout=10)
    except (OSError, asyncpg.PostgresError, ValueError):
        pytest.skip("no database")
    db = await c.fetchval("SELECT current_database()")
    if not db.endswith("_test"):
        await c.close()
        pytest.fail(f"refusing to run against {db!r}: not a _test database")
    return c


async def _require_superuser(c) -> None:
    if not await c.fetchval("SELECT rolsuper FROM pg_roles WHERE rolname = current_user"):
        await c.close()
        pytest.skip("the local role is not a superuser (planting needs a catalog update)")


async def _plant(c) -> None:
    """A unique text index, a NULL pair (never a duplicate), and one key twice in the heap."""
    await c.execute(f"DROP TABLE IF EXISTS {T}; CREATE TABLE {T} (k text);"
                    f"CREATE UNIQUE INDEX {T}_k ON {T} (k);"
                    f"INSERT INTO {T} VALUES ('a'), ('b'), (NULL), (NULL)")
    await c.execute(f"UPDATE pg_index SET indisready = false WHERE indexrelid = '{T}_k'::regclass")
    await c.execute(f"INSERT INTO {T} VALUES ('a')")
    await c.execute(f"UPDATE pg_index SET indisready = true WHERE indexrelid = '{T}_k'::regclass")


async def _scratch_index(c, name: str = f"{T}_k") -> dict:
    ixs = await cr.dependent_indexes(c, await cr.versioned_collations(c))
    return next(ix for ix in ixs if ix["index"] == name)


@pytest.fixture
async def run_env(monkeypatch, tmp_path):
    (await _connect()).terminate()  # skip without a database; refuse a non-_test one
    monkeypatch.setenv(cr.ENV, _dsn())
    monkeypatch.setattr(cr, "OUT", tmp_path)
    monkeypatch.setattr(cr, "utc_now", lambda: NOON)
    monkeypatch.setattr(cr, "EMPTY_DATABASES", ())  # never touch another database of the shared cluster
    return tmp_path


def _journal(path) -> list[dict]:
    return [json.loads(line) for f in path.glob("*.jsonl") for line in f.read_text().splitlines()]


async def test_the_dry_run_session_cannot_write(run_env):
    c = await cr.connect(read_only=True)
    try:
        with pytest.raises(asyncpg.ReadOnlySQLTransactionError):
            await c.execute("CREATE TABLE collation_repair_never (x int)")
    finally:
        await c.close()


async def test_listing_finds_a_known_text_unique_index():
    c = await _connect()
    try:
        ixs = await cr.dependent_indexes(c, await cr.versioned_collations(c))
        slug = next(ix for ix in ixs if ix["index"] == "entities_slug_key")
        assert (slug["schema"], slug["table"], slug["am"], slug["is_unique"], slug["why"]) == (
            "public", "entities", "btree", True, "key")
        assert not any(ix["index"] == "entities_pkey" for ix in ixs)  # a uuid key sorts by no collation
    finally:
        await c.close()


async def test_listing_finds_keys_that_compare_text_without_a_collation_entry():
    c = await _connect()
    try:
        await c.execute(f"""DROP TABLE IF EXISTS {T}; DROP TYPE IF EXISTS {T}_row;
            CREATE TYPE {T}_row AS (a text);
            CREATE TABLE {T} (id bigint, a text, b text, j jsonb, r {T}_row);
            CREATE INDEX {T}_j ON {T} (j); CREATE INDEX {T}_jgin ON {T} USING gin (j);
            CREATE INDEX {T}_r ON {T} (r); CREATE INDEX {T}_rc ON {T} (id) WHERE (a, b) > ('x', 'y')""")
        found = {ix["index"]: ix["why"] for ix in await cr.dependent_indexes(c, await cr.versioned_collations(c))
                 if ix["table"] == T}
        # jsonb_ops GIN keys are compared bytewise, so that one is rightly absent.
        assert found == {f"{T}_j": "key type", f"{T}_r": "key type", f"{T}_rc": "expression/predicate"}
    finally:
        await c.execute(f"DROP TABLE IF EXISTS {T}; DROP TYPE IF EXISTS {T}_row")
        await c.close()


async def test_duplicate_check_finds_a_key_the_index_cannot_see():
    c = await _connect()
    await _require_superuser(c)
    try:
        await _plant(c)
        ix = await _scratch_index(c)
        # Make the planner prefer the index, as it does for a big table: the check
        # must read the heap anyway. (Pricing, not enable_seqscan = off: with every
        # scan disabled the planner weighs them alike and takes the index again.)
        await c.execute("SET seq_page_cost = 1000; SET cpu_tuple_cost = 10; SET random_page_cost = 0.001")
        assert await c.fetchval(f"SELECT count(*) FROM {T} WHERE k = 'a'") == 1  # the index sees one
        assert await cr.count_duplicates(c, ix, 30) == {"status": "ok", "duplicates": 1}
        await c.execute(f"DELETE FROM {T} WHERE ctid = (SELECT max(ctid) FROM {T} WHERE k = 'a')")
        assert await cr.count_duplicates(c, ix, 30) == {"status": "ok", "duplicates": 0}
    finally:
        await c.execute(f"DROP TABLE IF EXISTS {T}")
        await c.close()


async def test_apply_stops_on_a_duplicate_and_rebuilds_nothing(run_env):
    c = await _connect()
    await _require_superuser(c)
    try:
        await _plant(c)
        assert await cr.main(["--apply", "--yes"]) == 1
        log = _journal(run_env)
        assert "duplicate" in next(e for e in log if e["step"] == "refused")["reason"]
        assert not any(e["step"] == "reindex-start" for e in log)
    finally:
        await c.execute(f"DROP TABLE IF EXISTS {T}")
        await c.close()


async def test_apply_refuses_inside_the_backup_window(run_env, monkeypatch):
    monkeypatch.setattr(cr, "utc_now", lambda: NOON.replace(hour=21))
    assert await cr.main(["--apply", "--yes"]) == 1
    assert [e["step"] for e in _journal(run_env)] == ["refused"]  # not even the duplicate scans ran


async def test_a_lock_timeout_drops_the_leftover_and_retries(monkeypatch, tmp_path):
    """An older open transaction outlasts lock_timeout: REINDEX leaves an invalid
    _ccnew and fails with 55P03. The tool drops it, pauses, and rebuilds."""
    c = await _connect()
    holder = await asyncpg.connect(_dsn(), timeout=10)
    snapshot = holder.transaction(isolation="repeatable_read")
    try:
        await c.execute(f"DROP TABLE IF EXISTS {T}; CREATE TABLE {T} (k text); CREATE INDEX {T}_k ON {T} (k)")
        ix = await _scratch_index(c)
        await snapshot.start()
        await holder.fetchval("SELECT 1")  # holds a snapshot older than the rebuild

        async def release() -> None:
            await snapshot.rollback()

        monkeypatch.setattr(cr, "LOCK_TIMEOUT", "300ms")
        monkeypatch.setattr(cr, "_pause", release)
        monkeypatch.setattr(cr, "utc_now", lambda: NOON)  # not the wall clock: 20:00-23:45 UTC is the backup window
        log = cr.Journal(tmp_path / "j.jsonl")
        assert await cr.rebuild(c, [ix], log) is True
        steps = [e["step"] for e in _journal(tmp_path)]
        assert steps == ["reindex-start", "reindex-lock-timeout", "dropped-leftover", "reindex-start", "reindex-done"]
        assert await cr.leftovers(c) == []
        assert await c.fetchval(f"SELECT bool_and(indisvalid) FROM pg_index WHERE indrelid = '{T}'::regclass")
    finally:
        await holder.close()  # rolls the snapshot back if the test stopped before releasing it
        await c.execute(f"DROP TABLE IF EXISTS {T}")
        await c.close()


async def test_a_retry_does_not_start_inside_the_backup_window(monkeypatch, tmp_path):
    c = await _connect()
    holder = await asyncpg.connect(_dsn(), timeout=10)
    snapshot = holder.transaction(isolation="repeatable_read")
    now = [NOON]
    try:
        await c.execute(f"DROP TABLE IF EXISTS {T}; CREATE TABLE {T} (k text); CREATE INDEX {T}_k ON {T} (k)")
        ix = await _scratch_index(c)
        await snapshot.start()
        await holder.fetchval("SELECT 1")

        async def window_opens() -> None:
            now[0] = NOON.replace(hour=20, minute=5)

        monkeypatch.setattr(cr, "LOCK_TIMEOUT", "300ms")
        monkeypatch.setattr(cr, "_pause", window_opens)
        monkeypatch.setattr(cr, "utc_now", lambda: now[0])
        assert await cr.rebuild(c, [ix], cr.Journal(tmp_path / "j.jsonl")) is False
        steps = [e["step"] for e in _journal(tmp_path)]
        assert steps == ["reindex-start", "reindex-lock-timeout", "dropped-leftover", "stopped"]
    finally:
        await holder.close()
        await c.execute(f"DROP TABLE IF EXISTS {T}")
        await c.close()


class _NoAmcheck:
    async def execute(self, sql):
        raise asyncpg.exceptions.UndefinedFileError("could not open extension control file")


async def test_amcheck_that_cannot_be_installed_is_journalled_not_raised(tmp_path):
    assert await cr.verify_with_amcheck(_NoAmcheck(), 30, cr.Journal(tmp_path / "j.jsonl")) == 1
    assert [e["step"] for e in _journal(tmp_path)] == ["amcheck-unavailable"]


class _Quiet:
    async def execute(self, sql):
        return None


async def test_amcheck_after_the_rebuild_lists_what_it_could_not_check(monkeypatch, capsys):
    async def versioned(c):
        return set()

    async def listed(c, v):
        return []

    async def checked(c, ixs, t, log):
        return 0, ["public.users_email_key: timed out after 30s"]

    monkeypatch.setattr(cr, "versioned_collations", versioned)
    monkeypatch.setattr(cr, "dependent_indexes", listed)
    monkeypatch.setattr(cr, "run_amcheck", checked)
    assert await cr.verify_with_amcheck(_Quiet(), 30, cr.Journal(None)) == 0
    assert "NOT CHECKED (1): public.users_email_key: timed out" in capsys.readouterr().out


async def test_apply_rebuilds_every_index_then_refreshes_the_version(run_env):
    """A faked mismatch on the test database only, repaired end to end and restored."""
    c = await _connect()
    await _require_superuser(c)
    db = await c.fetchval("SELECT current_database()")
    before = await c.fetchval("SELECT datcollversion FROM pg_database WHERE datname = $1", db)
    collations = await c.fetch("SELECT oid, collversion FROM pg_collation")
    try:
        await c.execute("UPDATE pg_database SET datcollversion = '0.0-t095' WHERE datname = $1", db)
        targets = [ix for ix in await cr.dependent_indexes(c, await cr.versioned_collations(c))
                   if ix["relkind"] == "i"]
        assert await cr.main(["--apply", "--yes"]) == 0
        log = _journal(run_env)
        assert sum(e["step"] == "reindex-done" for e in log) == len(targets) > 0
        assert any(e["step"] == "refreshed-database" and e["database"] == db for e in log)
        row = await c.fetchrow("SELECT datcollversion, pg_database_collation_actual_version(oid) AS actual "
                               "FROM pg_database WHERE datname = $1", db)
        assert row["datcollversion"] == row["actual"]
        assert await c.fetchval(
            "SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
            "WHERE c.relnamespace = 'public'::regnamespace AND NOT i.indisvalid") == 0
        assert await cr.leftovers(c) == []
    finally:
        await c.execute("UPDATE pg_database SET datcollversion = $1 WHERE datname = $2", before, db)
        await c.executemany("UPDATE pg_collation SET collversion = $2 WHERE oid = $1 "
                            "AND collversion IS DISTINCT FROM $2", [(r["oid"], r["collversion"]) for r in collations])
        await c.close()


async def test_amcheck_fails_the_index_missing_a_row():
    c = await _connect()
    await _require_superuser(c)
    if not await c.fetchval("SELECT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'amcheck')"):
        await c.close()
        pytest.skip("amcheck is not available on this server")
    created = False
    try:
        if not await c.fetchval("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'amcheck')"):
            await c.execute("CREATE EXTENSION amcheck")
            created = True
        await _plant(c)
        ix = await _scratch_index(c)
        assert await cr.run_amcheck(c, [ix], 30, cr.Journal(None)) == (1, [])
        await c.execute(f"DELETE FROM {T} WHERE ctid = (SELECT max(ctid) FROM {T} WHERE k = 'a')")
        await c.execute(f"REINDEX INDEX {T}_k")
        assert await cr.run_amcheck(c, [ix], 30, cr.Journal(None)) == (0, [])
    finally:
        await c.execute(f"DROP TABLE IF EXISTS {T}")
        if created:
            await c.execute("DROP EXTENSION amcheck")
        await c.close()
