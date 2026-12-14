"""Find and repair the indexes a collation version change left out of order.

A text B-tree is ordered by its collation, and a libc collation is glibc's: when
a Postgres image moves glibc (Debian 12 -> 13 moved it 2.36 -> 2.41 on
2026-12-10) the database still records the old version and warns on every new
connection, and an index built under the old order can miss a row on lookup or
let a unique key in twice. The repair is to rebuild every index that depends on
a versioned collation, then record the new version.

DRY RUN IS THE DEFAULT, on a read-only session. The URL comes from
REPAIR_DATABASE_URL and nowhere else (never DATABASE_URL); it is never printed.

  REPAIR_DATABASE_URL="$PROD_RO_DATABASE_URL" uv run python -m tools.collation_repair
  REPAIR_DATABASE_URL="$PROD_RO_DATABASE_URL" uv run python -m tools.collation_repair --check-duplicates
  read -s REPAIR_DATABASE_URL && export REPAIR_DATABASE_URL   # the admin URL, never on the command line
  uv run python -m tools.collation_repair --amcheck
  uv run python -m tools.collation_repair --apply --yes
  unset REPAIR_DATABASE_URL

--check-duplicates and --amcheck read whole tables, one at a time: RUN THEM IN A
QUIET HOUR (production is capped at 6 GB and a burst of full scans times out
readers). A dry run exits 1 on a duplicate or an amcheck FAIL; checks that could
not run (not readable, not permitted, timed out) are listed on a final
"NOT CHECKED" line and leave the exit code 0.

--apply --yes always runs the duplicate check first and stops on any duplicate
or unchecked unique index (it never deletes a row: which row survives is a data
decision); refuses during the nightly backup, 20:00-23:45 UTC; then rebuilds one
index at a time, smallest first, with REINDEX INDEX CONCURRENTLY (reads and
writes carry on), journalling each to .context/collation_repair-<time>.jsonl
(the only mode that writes a journal). Only when every rebuild succeeded does it
refresh the recorded versions. A re-run rebuilds everything again: it keeps no
state, and the rebuild is minutes. With --amcheck, apply checks AFTER the
rebuild (a FAIL before it is the expected symptom, which the rebuild repairs),
creates the extension if missing and leaves it installed; a FAIL then exits 1.

Index selection: a key whose collation is versioned (indcollation); a key whose
TYPE compares text under one without an indcollation entry (jsonb; a range type
over text; a composite type with a text field; a domain or array over one of
those, one level deep); an expression or predicate whose stored tree compares
text under one (:inputcollid, and RowCompareExpr's :inputcollids). Not caught:
deeper nesting (a composite of a composite, an array of a domain) and functions
that sort text internally without exposing a collation in the tree.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import time as clock
from datetime import UTC, datetime, time
from pathlib import Path

import asyncpg

from tools._tls import require_tls

ENV = "REPAIR_DATABASE_URL"
OUT = Path(".context")
BACKUP_WINDOW = (time(20, 0), time(23, 45))  # UTC, the nightly backup (T-026)
# REINDEX CONCURRENTLY's lock is SHARE UPDATE EXCLUSIVE: writers never wait on it.
# lock_timeout bounds each of its waits instead: for the table's lock, and for
# every older transaction in the database to finish (verified locally: an idle
# repeatable-read transaction is enough to hit it, leaving an invalid _ccnew).
# So a timeout is a busy moment, not a fault: drop the leftover, pause, retry.
LOCK_TIMEOUT = "10s"
REINDEX_ATTEMPTS = 4
RETRY_PAUSE_S = 30
CHECK_TIMEOUT_S = 600
# The databases whose recorded version is refreshed from this connection: they
# hold no user indexes, and template0 cannot be connected to at all. ALTER
# DATABASE works without connecting (verified locally for template0). Any other
# mismatched database is listed for a run connected to it.
EMPTY_DATABASES = ("postgres", "template0", "template1")
LEFTOVER = re.compile(r"_cc(new|old)\d*$")


def utc_now() -> datetime:
    return datetime.now(UTC)


def in_backup_window(now: datetime) -> bool:
    start, end = BACKUP_WINDOW
    return start <= now.astimezone(UTC).time() < end


def quote_ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def qualified(schema: str, name: str) -> str:
    return f"{quote_ident(schema)}.{quote_ident(name)}"


def rebuild_order(indexes: list[dict]) -> list[dict]:
    """Smallest first, largest last: a failure is found on the cheap ones."""
    return sorted(indexes, key=lambda ix: (ix["bytes"], ix["schema"], ix["index"]))


def apply_refusal(checks: list[dict], now: datetime) -> str | None:
    """Why --apply must not start, or None. A unique index whose check did not
    finish counts as unchecked, and unchecked is not clean."""
    if in_backup_window(now):
        return "inside the nightly backup window (20:00-23:45 UTC)"
    dups = [c for c in checks if c["status"] == "ok" and c["duplicates"]]
    if dups:
        return f"{len(dups)} unique index(es) hold duplicate keys: a data decision, not this tool's"
    unchecked = [c for c in checks if c["status"] != "ok"]
    if unchecked:
        return f"{len(unchecked)} unique index(es) could not be checked for duplicates"
    return None


def refresh_plan(databases: list[dict], current: str) -> tuple[list[str], list[str]]:
    """Mismatched databases to refresh from this connection, and the rest."""
    mismatched = [db["datname"] for db in databases if db["differs"]]
    here = [d for d in mismatched if d == current or d in EMPTY_DATABASES]
    return here, [d for d in mismatched if d not in here]


def tree_collations(tree: str) -> set[int]:
    """Collation oids an expression or predicate compares under, from its stored node tree."""
    ids = re.findall(r":inputcollid (\d+)", tree)
    for group in re.findall(r":inputcollids \(o ([\d ]*)\)", tree):  # RowCompareExpr
        ids += group.split()
    return {int(x) for x in ids}


async def _pause() -> None:
    await asyncio.sleep(RETRY_PAUSE_S)


def _url() -> str:
    raw = os.environ.get(ENV)
    if not raw:
        raise SystemExit(f"set {ENV}; this tool reads no other URL (dry run: the read-only role's)")
    return require_tls(re.sub(r"^postgres(ql)?(\+asyncpg)?://", "postgresql://", raw))


async def connect(*, read_only: bool) -> asyncpg.Connection:
    """The one place this tool opens a connection. Errors name no host or URL."""
    try:
        c = await asyncpg.connect(_url(), timeout=30)
    except Exception as exc:  # the message can carry the host; the type is enough
        raise SystemExit(f"could not connect ({type(exc).__name__})") from None
    if read_only:
        await c.execute("SET default_transaction_read_only = on")
    return c


class Journal:
    """Prints each step; in apply mode also appends it as one JSON line."""

    def __init__(self, path: Path | None):
        self.path = path

    def __call__(self, step: str, **fields) -> None:
        print(f"  [{step}] " + "  ".join(f"{k}={v}" for k, v in fields.items()), flush=True)
        if self.path:
            with self.path.open("a") as fh:
                fh.write(json.dumps({"at": utc_now().isoformat(), "step": step, **fields}) + "\n")


# ── reading ─────────────────────────────────────────────────────────────────

async def database_versions(c) -> list[dict]:
    rows = await c.fetch(
        """SELECT datname, datcollversion AS recorded,
                  pg_database_collation_actual_version(oid) AS actual
           FROM pg_database ORDER BY datname""")
    return [{**dict(r), "differs": r["recorded"] is not None and r["recorded"] != r["actual"]} for r in rows]


async def versioned_collations(c) -> set[int]:
    """Collations whose order comes from a library that can move under us.

    The default (oid 100) when the database's own provider reports a version;
    every libc or ICU collation that reports one. C and POSIX report none
    (stable across versions), and the builtin provider is Postgres's own,
    stable within a major version, so neither can be moved by an image change.
    """
    default = await c.fetchval(
        "SELECT pg_database_collation_actual_version(oid) FROM pg_database WHERE datname = current_database()")
    rows = await c.fetch(
        """SELECT oid FROM pg_collation
           WHERE collprovider IN ('c', 'i') AND pg_collation_actual_version(oid) IS NOT NULL""")
    return {r["oid"] for r in rows} | ({100} if default else set())


async def mismatched_collations(c) -> list[dict]:
    rows = await c.fetch(
        """SELECT n.nspname AS schema, c.collname AS name, c.collversion AS recorded,
                  pg_collation_actual_version(c.oid) AS actual
           FROM pg_collation c JOIN pg_namespace n ON n.oid = c.collnamespace
           WHERE c.collversion IS NOT NULL AND c.collversion IS DISTINCT FROM pg_collation_actual_version(c.oid)
           ORDER BY 1, 2""")
    return [dict(r) for r in rows]


async def collation_sensitive_types(c, versioned: set[int]) -> set[int]:
    """Key types that compare text under a versioned collation with no indcollation entry."""
    rows = await c.fetch(
        """SELECT 'jsonb'::regtype::oid AS typ, 100::oid AS coll
           UNION ALL SELECT rngtypid, rngcollation FROM pg_range
           UNION ALL SELECT t.oid, a.attcollation FROM pg_type t
                     JOIN pg_attribute a ON a.attrelid = t.typrelid
                     WHERE t.typtype = 'c' AND a.attnum > 0 AND NOT a.attisdropped""")
    base = {r["typ"] for r in rows if r["coll"] in versioned}
    wrapped = await c.fetch(
        """SELECT oid, CASE WHEN typtype = 'd' THEN typbasetype ELSE typelem END AS inner_type
           FROM pg_type WHERE typtype = 'd' OR typcategory = 'A'""")
    return base | {r["oid"] for r in wrapped if r["inner_type"] in base}


_USER_SCHEMA = """n.nspname NOT IN ('pg_catalog', 'information_schema')
                  AND n.nspname NOT LIKE 'pg\\_toast%' AND n.nspname NOT LIKE 'pg\\_temp%'"""


async def dependent_indexes(c, versioned: set[int]) -> list[dict]:
    """Every index in a user schema that orders or compares by a versioned collation.

    Three ways in: a key column's collation (indcollation, which also covers an
    expression key that yields text); a key type that compares text without
    a collation of its own (collation_sensitive_types: jsonb, text ranges,
    composites); and an expression or partial-index predicate that compares
    text inside it (tree_collations, which indcollation does not show:
    `WHERE name > 'm'` on a bigint key). See the module docstring for the limits.
    pg_depend cannot be used: it records no dependency on the default collation.
    Every access method is included (a pg_trgm GIN index takes its character
    classes from the same locale); only B-trees can be checked with amcheck.
    """
    rows = await c.fetch(
        f"""SELECT i.indexrelid AS oid, n.nspname AS schema, c.relname AS index, t.relname AS "table",
                   am.amname AS am, c.relkind::text AS relkind, i.indisunique AS is_unique,
                   i.indisvalid AS is_valid, i.indcollation::oid[] AS colls,
                   coalesce(i.indexprs::text, '') || coalesce(i.indpred::text, '') AS trees,
                   pg_relation_size(c.oid) AS bytes, i.indrelid AS table_oid,
                   array(SELECT a.atttypid FROM pg_attribute a WHERE a.attrelid = i.indexrelid
                         AND a.attnum BETWEEN 1 AND i.indnkeyatts) AS key_types,
                   EXISTS (SELECT 1 FROM pg_constraint x WHERE x.conindid = i.indexrelid AND x.contype = 'x')
                       AS is_exclusion
            FROM pg_index i
            JOIN pg_class c ON c.oid = i.indexrelid
            JOIN pg_class t ON t.oid = i.indrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            JOIN pg_am am ON am.oid = c.relam
            WHERE {_USER_SCHEMA}
            ORDER BY n.nspname, c.relname""")
    sensitive = await collation_sensitive_types(c, versioned)
    out = []
    for r in rows:
        why = []
        if versioned & set(r["colls"]):
            why.append("key")
        if sensitive & set(r["key_types"]):
            why.append("key type")
        if versioned & tree_collations(r["trees"]):
            why.append("expression/predicate")
        if why:
            out.append({**{k: r[k] for k in r.keys() if k not in ("colls", "trees", "key_types")},
                        "why": "+".join(why)})
    return out


async def ordered_elsewhere(c, versioned: set[int]) -> list[str]:
    """Things a REINDEX does not fix: range/list partition bounds on a text key."""
    rows = await c.fetch(
        "SELECT partrelid::regclass::text AS rel, partstrat, partcollation::oid[] AS colls "
        "FROM pg_partitioned_table WHERE partstrat IN ('r', 'l')")
    return [f"{r['rel']} ({'range' if r['partstrat'] == 'r' else 'list'} partitioned on a versioned collation)"
            for r in rows if versioned & set(r["colls"])]


# ── checks ──────────────────────────────────────────────────────────────────

async def count_duplicates(c, ix: dict, timeout_s: int) -> dict:
    """Duplicate keys of one unique index, read from the table with index scans off.

    Honours a partial index's predicate, and NULLS DISTINCT (a key with a NULL
    is never a duplicate unless the index says NULLS NOT DISTINCT). Counts only:
    no key value is ever printed, since some of these tables hold people.
    Key expressions and the predicate are Postgres's own deparse, which quotes
    identifiers itself.
    """
    meta = await c.fetchrow(
        """SELECT array(SELECT pg_get_indexdef(i.indexrelid, k, true)
                        FROM generate_series(1, i.indnkeyatts) k ORDER BY k) AS keys,
                  pg_get_expr(i.indpred, i.indrelid, true) AS pred, i.indnullsnotdistinct AS nnd
           FROM pg_index i WHERE i.indexrelid = $1""", ix["oid"])
    keys = [f"({k})" for k in meta["keys"]]
    where = ([f"({meta['pred']})"] if meta["pred"] else []) + ([] if meta["nnd"] else [f"{k} IS NOT NULL" for k in keys])
    sql = (f"SELECT count(*) FROM (SELECT 1 FROM {qualified(ix['schema'], ix['table'])}"
           f"{' WHERE ' + ' AND '.join(where) if where else ''} GROUP BY {', '.join(keys)} HAVING count(*) > 1) d")
    try:
        async with c.transaction(readonly=True):
            # seqscan ON as well: with every scan type disabled the planner weighs them
            # all the same and picks the index scan again (seen locally with a session
            # that had enable_seqscan off).
            for name, value in (("enable_seqscan", "on"),
                                ("enable_indexscan", "off"), ("enable_indexonlyscan", "off"),
                                ("enable_bitmapscan", "off"), ("max_parallel_workers_per_gather", "0"),
                                ("statement_timeout", f"{int(timeout_s)}s")):
                await c.execute("SELECT set_config($1, $2, true)", name, value)
            return {"status": "ok", "duplicates": await c.fetchval(sql)}
    except asyncpg.InsufficientPrivilegeError:
        return {"status": "not readable by this role", "duplicates": None}
    except asyncpg.QueryCanceledError:
        return {"status": f"timed out after {timeout_s}s", "duplicates": None}
    except asyncpg.PostgresError as exc:
        return {"status": f"error {exc.sqlstate} {type(exc).__name__}", "duplicates": None}


async def check_duplicates(c, indexes: list[dict], timeout_s: int, log: Journal) -> list[dict]:
    uniques = [ix for ix in rebuild_order(indexes) if ix["is_unique"] and ix["relkind"] == "i"]
    print(f"\nDUPLICATE KEYS, index scans off, one table at a time ({len(uniques)} unique indexes)")
    out = []
    for ix in uniques:
        t0 = clock.monotonic()
        res = await count_duplicates(c, ix, timeout_s)
        log("duplicates", index=f"{ix['schema']}.{ix['index']}", status=res["status"],
            duplicate_keys=res["duplicates"], seconds=round(clock.monotonic() - t0, 1))
        out.append({**res, "index": f"{ix['schema']}.{ix['index']}"})
    return out


async def run_amcheck(c, indexes: list[dict], timeout_s: int, log: Journal) -> tuple[int, list[str]]:
    """(FAILs, indexes that could not be checked)."""
    schema = await c.fetchval(
        "SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace "
        "WHERE e.extname = 'amcheck'")
    if schema is None:
        print("\nAMCHECK: the extension is not installed (a dry run never creates it; --apply --amcheck does)")
        return 0, ["amcheck: extension not installed"]
    fn = f"{quote_ident(schema)}.bt_index_check"
    print("\nAMCHECK bt_index_check(heapallindexed => true), B-trees only")
    failed, unchecked = 0, []
    for ix in rebuild_order(indexes):
        name = f"{ix['schema']}.{ix['index']}"
        if ix["am"] != "btree" or ix["relkind"] != "i" or not ix["is_valid"]:
            log("amcheck", index=name, status=f"skipped ({ix['am']}, {'valid' if ix['is_valid'] else 'invalid'})")
            continue
        t0 = clock.monotonic()
        try:
            async with c.transaction(readonly=True):
                await c.execute("SELECT set_config('statement_timeout', $1, true)", f"{int(timeout_s)}s")
                await c.execute(f"SELECT {fn}($1::oid::regclass, heapallindexed => true)", ix["oid"])
            status = "pass"
        except asyncpg.InsufficientPrivilegeError:
            status = "not permitted for this role"
        except asyncpg.QueryCanceledError:
            status = f"timed out after {timeout_s}s"
        except asyncpg.PostgresError as exc:
            status, failed = f"FAIL {exc.sqlstate}", failed + 1
        if status != "pass" and not status.startswith("FAIL"):
            unchecked.append(f"{name}: {status}")
        log("amcheck", index=name, status=status, seconds=round(clock.monotonic() - t0, 1))
    return failed, unchecked


# ── apply ───────────────────────────────────────────────────────────────────

async def leftovers(c, table_oid: int | None = None) -> list[str]:
    rows = await c.fetch(
        f"""SELECT n.nspname AS schema, c.relname AS index FROM pg_index i
            JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE NOT i.indisvalid AND {_USER_SCHEMA} AND ($1::oid IS NULL OR i.indrelid = $1)""", table_oid)
    return [qualified(r["schema"], r["index"]) for r in rows if LEFTOVER.search(r["index"])]


def print_leftovers(names: list[str]) -> None:
    print("  INVALID leftovers of an interrupted REINDEX CONCURRENTLY. Drop each (the original index is"
          " intact; a _ccold one means its rebuild had already succeeded), then re-run:")
    for n in names:
        print(f"    DROP INDEX CONCURRENTLY IF EXISTS {n};")


async def drop_leftovers(c, table_oid: int, log: Journal) -> bool:
    """Drop the invalid _ccnew/_ccold a timed-out REINDEX left on this table.
    The pre-flight refused any earlier leftover, so these are this run's."""
    for name in await leftovers(c, table_oid):
        try:
            await c.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
        except asyncpg.PostgresError as exc:
            log("drop-leftover-failed", index=name, sqlstate=exc.sqlstate, error=type(exc).__name__)
            return False
        log("dropped-leftover", index=name)
    return True


async def reindex_one(c, ix: dict, n: str, log: Journal) -> bool:
    name = qualified(ix["schema"], ix["index"])
    for attempt in range(1, REINDEX_ATTEMPTS + 1):
        if attempt > 1 and in_backup_window(utc_now()):  # rebuild() checks before each index's first
            log("stopped", reason="the nightly backup window began", index=name, attempt=attempt)
            return False
        log("reindex-start", index=name, bytes=ix["bytes"], n=n, attempt=attempt)
        t0 = clock.monotonic()
        try:
            await c.execute(f"REINDEX INDEX CONCURRENTLY {name}")  # autocommit: no transaction is open
        except asyncpg.LockNotAvailableError:  # 55P03: a lock or an older transaction outlasted lock_timeout
            log("reindex-lock-timeout", index=name, attempt=attempt, seconds=round(clock.monotonic() - t0, 1))
            if not await drop_leftovers(c, ix["table_oid"], log) or attempt == REINDEX_ATTEMPTS:
                return False
            await _pause()
            continue
        except asyncpg.PostgresError as exc:
            log("reindex-failed", index=name, sqlstate=exc.sqlstate, error=type(exc).__name__,
                message=str(exc).splitlines()[0], seconds=round(clock.monotonic() - t0, 1))
            return False
        log("reindex-done", index=name, seconds=round(clock.monotonic() - t0, 1))
        return True
    return False


async def rebuild(c, targets: list[dict], log: Journal) -> bool:
    await c.execute("SET statement_timeout = 0")
    await c.execute(f"SET lock_timeout = '{LOCK_TIMEOUT}'")
    order = rebuild_order(targets)
    for n, ix in enumerate(order, 1):
        if in_backup_window(utc_now()):
            log("stopped", reason="the nightly backup window began", done=n - 1, left=len(order) - n + 1)
            return False
        try:
            if await reindex_one(c, ix, f"{n}/{len(order)}", log):
                continue
            if names := await leftovers(c):
                print_leftovers(names)
        except (OSError, asyncpg.InterfaceError) as exc:  # the connection is gone
            log("stopped", reason=f"connection lost ({type(exc).__name__})", index=ix["index"], done=n - 1)
            print("  Run the dry run: it lists any invalid leftover index, with the DROP to run.")
        return False
    return True


async def refresh_versions(c, log: Journal) -> bool:
    """The current database, then the empty ones, then this database's collations.

    ALTER DATABASE ... REFRESH acts on the named database's pg_database row (a
    shared catalog), so it works from any database's connection: verified on
    Postgres 16 locally. ALTER COLLATION acts on this database's pg_collation only.
    """
    databases = await database_versions(c)
    here, elsewhere = refresh_plan(databases, await c.fetchval("SELECT current_database()"))
    versions = {db["datname"]: db for db in databases}
    ok = True
    for name in here:
        try:
            await c.execute(f"ALTER DATABASE {quote_ident(name)} REFRESH COLLATION VERSION")
        except asyncpg.PostgresError as exc:
            log("refresh-database-failed", database=name, sqlstate=exc.sqlstate, error=type(exc).__name__,
                message=str(exc).splitlines()[0])
            ok = False
            continue
        log("refreshed-database", database=name, was=versions[name]["recorded"], now=versions[name]["actual"])
    for name in elsewhere:
        log("not-refreshed", database=name, reason="holds its own indexes: run this tool connected to it")
    for coll in await mismatched_collations(c):
        name = f"{coll['schema']}.{coll['name']}"
        try:  # must own the collation: pg_catalog's belong to the bootstrap superuser
            await c.execute(f"ALTER COLLATION {qualified(coll['schema'], coll['name'])} REFRESH VERSION")
        except asyncpg.PostgresError as exc:
            log("refresh-collation-failed", collation=name, sqlstate=exc.sqlstate, error=type(exc).__name__)
            ok = False
            continue
        log("refreshed-collation", collation=name, was=coll["recorded"], now=coll["actual"])
    return ok


# ── report ──────────────────────────────────────────────────────────────────

def _mb(n: int) -> str:
    return f"{n / 1_048_576:,.1f} MB" if n >= 1_048_576 else f"{n / 1024:,.0f} kB"


async def report(c) -> list[dict]:
    print(await c.fetchval("SELECT version()"))
    print(f"connected to database {await c.fetchval('SELECT current_database()')}")
    print("\nDATABASES  recorded collation version vs the library's")
    for db in await database_versions(c):
        print(f"  {db['datname']:32} {db['recorded'] or '-':>10} {db['actual'] or '-':>10}"
              f"  {'MISMATCH' if db['differs'] else ''}")
    colls = await mismatched_collations(c)
    print(f"\nCOLLATIONS in this database whose recorded version differs: {len(colls)}"
          " (each warns only when used; --apply refreshes them after the rebuild)")
    for coll in colls[:30]:
        print(f"  {coll['schema']}.{coll['name']:28} {coll['recorded']:>10} {coll['actual'] or '-':>10}")
    if len(colls) > 30:
        print(f"  ... and {len(colls) - 30} more")
    versioned = await versioned_collations(c)
    indexes = await dependent_indexes(c, versioned)
    print(f"\nINDEXES that depend on a versioned collation: {len(indexes)}")
    print(f"  {'index':52} {'table':28} {'am':6} {'uniq':4} {'valid':5} {'size':>10}  why")
    for ix in rebuild_order(indexes):
        note = ""
        if ix["relkind"] == "I":
            note = "  (partitioned parent: no storage; its partitions are listed and rebuilt one by one)"
        elif ix["is_exclusion"]:
            note = "  (EXCLUSION constraint: cannot be rebuilt CONCURRENTLY; --apply refuses)"
        print(f"  {ix['schema'] + '.' + ix['index']:52} {ix['table']:28} {ix['am']:6} "
              f"{'yes' if ix['is_unique'] else '':4} {'yes' if ix['is_valid'] else 'NO':5} "
              f"{_mb(ix['bytes']):>10}  {ix['why']}{note}")
    print(f"  total {len(indexes)} indexes, {sum(1 for ix in indexes if ix['is_unique'])} unique, "
          f"{_mb(sum(ix['bytes'] for ix in indexes))}")
    other = await ordered_elsewhere(c, versioned)
    print(f"\nORDERED BY A VERSIONED COLLATION, NOT FIXED BY REINDEX: {len(other) or 'none'}")
    for o in other:
        print(f"  {o}")
    if names := await leftovers(c):
        print_leftovers(names)
    return indexes


async def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check-duplicates", action="store_true",
                    help="count duplicate keys of every unique index with index scans off (full scans: QUIET HOUR)")
    ap.add_argument("--amcheck", action="store_true",
                    help="bt_index_check(heapallindexed) on every B-tree (full scans: QUIET HOUR); "
                         "with --apply it runs after the rebuild and a FAIL exits 1")
    ap.add_argument("--timeout", type=int, default=CHECK_TIMEOUT_S,
                    help=f"seconds per check statement (default {CHECK_TIMEOUT_S}); an unchecked unique "
                         "index makes --apply refuse")
    ap.add_argument("--apply", action="store_true", help="rebuild and refresh (always checks duplicates first)")
    ap.add_argument("--yes", action="store_true", help="with --apply: actually write; without it, print the plan")
    a = ap.parse_args(argv)
    if a.yes and not a.apply:
        ap.error("--yes only means something with --apply")
    write = a.apply and a.yes

    c = await connect(read_only=not write)
    try:
        print("!! APPLY MODE — this writes." if write else "DRY RUN — read-only session.")
        indexes = await report(c)
        if a.apply and not a.yes:
            print(f"\n--apply without --yes: would rebuild {len(indexes)} indexes smallest first, then refresh.")
            return 0
        if write:
            OUT.mkdir(exist_ok=True)
            log = Journal(OUT / f"collation_repair-{utc_now():%Y%m%dT%H%M%SZ}.jsonl")
            print(f"journal: {log.path}")
            if in_backup_window(utc_now()):  # before the scans, not only before the rebuild
                log("refused", reason="inside the nightly backup window (20:00-23:45 UTC)")
                return 1
            checks = await check_duplicates(c, indexes, a.timeout, log)
            return await _apply(c, indexes, checks, log, amcheck=a.amcheck, timeout_s=a.timeout)
        return await _dry_checks(c, indexes, a)
    finally:
        await c.close()


async def _dry_checks(c, indexes: list[dict], a: argparse.Namespace) -> int:
    log, rc, unchecked = Journal(None), 0, []
    if a.check_duplicates:
        checks = await check_duplicates(c, indexes, a.timeout, log)
        rc = 1 if any(ch["duplicates"] for ch in checks) else 0
        unchecked += [f"{ch['index']}: {ch['status']}" for ch in checks if ch["status"] != "ok"]
    if a.amcheck:
        failed, not_run = await run_amcheck(c, indexes, a.timeout, log)
        rc = 1 if failed else rc
        unchecked += not_run
    if unchecked:
        print(f"\nNOT CHECKED ({len(unchecked)}; exit code unaffected): " + "; ".join(unchecked))
    print("\nNothing was written.")
    return rc


async def _apply(c, indexes: list[dict], checks: list[dict], log: Journal, *, amcheck: bool, timeout_s: int) -> int:
    refusal = apply_refusal(checks, utc_now())
    if not refusal and (names := await leftovers(c)):
        print_leftovers(names)
        refusal = "invalid leftovers of an earlier REINDEX CONCURRENTLY"
    if not refusal and (excl := [ix["index"] for ix in indexes if ix["is_exclusion"]]):
        refusal = f"exclusion-constraint indexes cannot be rebuilt concurrently: {', '.join(excl)}"
    if refusal:
        log("refused", reason=refusal)
        return 1
    targets = [ix for ix in indexes if ix["relkind"] == "i"]
    if not await rebuild(c, targets, log):
        log("stopped", reason="a rebuild did not complete; the collation version was NOT refreshed")
        return 1
    rc = 0 if await refresh_versions(c, log) else 1
    print("\nAFTER")
    for db in await database_versions(c):
        print(f"  {db['datname']:32} {db['recorded'] or '-':>10} {db['actual'] or '-':>10}"
              f"  {'MISMATCH' if db['differs'] else 'ok'}")
    print(f"  collations in this database still mismatched: {len(await mismatched_collations(c))}")
    if amcheck and await verify_with_amcheck(c, timeout_s, log):
        rc = 1
    return rc


async def verify_with_amcheck(c, timeout_s: int, log: Journal) -> int:
    """After the rebuild: the verification, not the symptom. 1 when it failed or could not run."""
    try:
        await c.execute("CREATE EXTENSION IF NOT EXISTS amcheck")
    except asyncpg.PostgresError as exc:
        log("amcheck-unavailable", sqlstate=exc.sqlstate, error=type(exc).__name__,
            message="could not create the amcheck extension; the rebuild and refresh stand, unverified")
        return 1
    rebuilt = await dependent_indexes(c, await versioned_collations(c))  # REINDEX gave them new oids
    failed, unchecked = await run_amcheck(c, rebuilt, timeout_s, log)
    if unchecked:
        print(f"\nNOT CHECKED ({len(unchecked)}): " + "; ".join(unchecked))
    if failed:
        log("amcheck-failed-after-rebuild", indexes=failed)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
