"""Restore drill: load the newest backup into a LOCAL scratch database and compare row counts.

A backup nobody has restored from is a hope, not a backup (T-026). This takes the newest
`<stem>.counts.json` (a .dump without one is not a backup), creates `prism_drill_<UTC
time>` on the target server, streams `rclone cat <dump> | pg_restore` into it, counts the
same tables and prints `table | dump | restored | ok`. Exit 0 when every count matches
and pg_restore exited 0; 1 on any difference, missing or extra table, an empty counts
file or a pg_restore error; 2 when the target is not local or the counts file names a
dump other than its own (the file is untrusted).

Run it only against a disposable Docker server: pg_restore executes whatever the dump
holds. `--allow-restore-errors` is for one case: the target lacks an extension the
source has (pg_cron, pgaudit). The errors are then printed and the counts decide.

The target must be a local Postgres 18 (a dump is not promised to load into an older
major); the guard refuses anything else BEFORE connecting, so this can never touch
production. It keeps the scratch database and prints the line that drops it.

    docker run -d --name prism-drill -p 55432:5432 -e POSTGRES_PASSWORD=drill pgvector/pgvector:pg18
    python scripts/restore_drill.py --source /tmp/prism-backups \\
        --target postgresql://postgres:drill@localhost:55432/postgres
    # --source omitted: R2 from BACKUP_S3_* (use a read-only token)
    # --scratch prism_drill_X: compare an already-restored database again, no restore
"""

import argparse
import asyncio
import json
import re
from datetime import UTC, datetime

import asyncpg
from sqlalchemy.engine import make_url

from common.backup import (
    count_rows,
    newest_counts,
    pg_env,
    pipe,
    plain_dsn,
    r2_destination,
    rclone,
    tail,
)
from common.config import get_settings

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "host.docker.internal"}
DUMP_NAME = re.compile(r"^prism-\d{8}T\d{6}Z\.dump$")


def is_local(url: str) -> bool:
    """Local host named, and no query (a `?host=` would override it)."""
    u = make_url(url)
    return u.host in LOCAL_HOSTS and not u.query


def compare_counts(expected: dict[str, int], actual: dict[str, int]) -> list[tuple[str, int | None, int | None, bool]]:
    return [(t, expected.get(t), actual.get(t), t in expected and t in actual and expected[t] == actual[t])
            for t in sorted(expected.keys() | actual.keys())]


async def _restore(remote: str, env: dict[str, str], dump: str, target: str, allow_errors: bool) -> str | None:
    """Create the scratch database and restore into it; its name, or None when the restore failed."""
    name = f"prism_drill_{datetime.now(UTC):%Y%m%d%H%M%S}"
    conn = await asyncpg.connect(plain_dsn(target))
    try:
        await conn.execute(f'CREATE DATABASE "{name}"')  # fails on an existing name: never restores over one
    finally:
        await conn.close()
    print(f"restoring {dump} into {name}")
    scratch_env = pg_env(make_url(target).set(database=name).render_as_string(hide_password=False))
    (src_rc, src_err), (rc, err) = await pipe(
        ["rclone", "cat", f"{remote}/{dump}"], env, ["pg_restore", "--no-owner", "--no-acl", "-d", name], scratch_env,
        None,  # no timeout: a production-size restore builds HNSW indexes; waiting beats a traceback
    )
    if src_rc:
        print(f"rclone cat exited {src_rc}: {tail(src_err, env)}")
        return None
    if rc and not allow_errors:
        print(f"pg_restore exited {rc}: the drill fails (--allow-restore-errors if the target only lacks an "
              f"extension). Scratch database: {name}\n{tail(err, scratch_env)}")
        return None
    if rc:
        print(f"!!! pg_restore exited {rc}; ERRORS ALLOWED, the counts decide !!!\n{tail(err, scratch_env)}")
    return name


async def drill(args) -> int:
    remote, env = (args.source, {}) if args.source else (r2_destination(get_settings()) or (None, None))
    if remote is None:
        print("BACKUP_S3_* are not all set; pass --source PATH")
        return 1
    newest = await newest_counts(remote, env)
    if newest is None:
        print(f"no counts file in {remote}: no complete backup")
        return 1
    try:
        expected = json.loads(await rclone(env, "cat", f"{remote}/{newest}"))
    except ValueError:
        expected = None
    if not isinstance(expected, dict):
        print(f"refusing: {newest} is not a JSON object")
        return 2
    own = newest.removesuffix(".counts.json") + ".dump"
    if expected.get("dump") != own or not DUMP_NAME.match(own):
        print(f"refusing: {newest} names {expected.get('dump')!r}, not {own}")
        return 2
    if not expected.get("tables") or not isinstance(expected["tables"], dict):
        print(f"{newest} lists no tables: not a backup")
        return 1
    name = args.scratch or await _restore(remote, env, own, args.target, args.allow_restore_errors)
    if name is None:
        return 1
    conn = await asyncpg.connect(plain_dsn(make_url(args.target).set(database=name).render_as_string(hide_password=False)))
    try:
        actual = await count_rows(conn)
    finally:
        await conn.close()
    rows = compare_counts(expected["tables"], actual)
    print(f"{own} ({expected.get('bytes')} bytes, taken {expected.get('taken_at')}) vs {name}")
    print("table | dump | restored | ok")
    for table, want, got, ok in rows:
        print(f"{table} | {want} | {got} | {'ok' if ok else 'MISMATCH'}")
    bad = sum(not ok for *_, ok in rows)
    print(f"{len(rows) - bad} of {len(rows)} tables ok. When done: DROP DATABASE \"{name}\";")
    return 1 if bad else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python scripts/restore_drill.py")
    parser.add_argument("--source", help="a local backup folder (default: R2 from BACKUP_S3_*)")
    parser.add_argument("--target", required=True, help="a LOCAL Postgres 18 URL; the scratch database is made there")
    parser.add_argument("--scratch", help="compare this already-restored database again (no restore)")
    parser.add_argument("--allow-restore-errors", action="store_true",
                        help="only when the target lacks an extension the source has; the counts then decide")
    args = parser.parse_args(argv)
    if not is_local(args.target):
        print("refusing: the target must be a local database (localhost, 127.0.0.1, ::1, host.docker.internal)")
        return 2
    return asyncio.run(drill(args))


if __name__ == "__main__":
    raise SystemExit(main())
