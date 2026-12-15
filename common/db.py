import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import HTTPException, Request
from sqlalchemy import text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from common.config import get_settings
from common.logging import get_logger

logger = get_logger(__name__)

# Longest any one statement may run inside an API request.
API_STATEMENT_TIMEOUT = "30s"
# The worker's default (PRISM_WORKER_STATEMENT_TIMEOUT overrides; 0 = off). No
# worker statement has a measured duration near it; it exists so that none can
# run unbounded, as the API's could until 2026-10-16.
WORKER_STATEMENT_TIMEOUT = "120s"
# Periodic whole-window passes (trending, story merge) run every 10-60
# minutes off the ingest path; still bounded, which is the point.
RECONCILER_STATEMENT_TIMEOUT = "600s"
# A migration that cannot get its lock in this long fails the deploy instead of
# queueing every reader behind its DDL (PRISM_MIGRATION_LOCK_TIMEOUT overrides).
MIGRATION_LOCK_TIMEOUT = "5s"
# Startup settings are checked here so a typo fails at boot with a clear message.
# A unit is required: a bare number is milliseconds to Postgres, so `120` would
# cancel every statement after 120 ms. Only `0` (off) stands alone.
_DURATION = re.compile(r"\d+(ms|s|min|h)|0")
QUERY_CANCELED = "57014"  # SQLSTATE: statement_timeout (or a cancel) fired
# What a reader or a crawler is told to wait after a read ran out of time.
TIMEOUT_RETRY_AFTER_S = 30
# The database itself cannot serve: class 08 (connection) and 53100 disk full (/dev/shm, the
# 2026-10 outages). Not the rest of 53. 53300 (too many connections) is raised while connecting,
# so /healthz is 503 on it anyway, through the session/ping path, not this set.
DB_DOWN_SQLSTATES = {"08000", "08001", "08003", "08004", "08006", "08007", "08P01", "53100"}

_engine = None
_session_factory: async_sessionmaker[AsyncSession] | None = None
# None until the worker sets it at startup; the API and tools/ never do.
_default_statement_timeout: str | None = None


def sqlstate_in_chain(exc: BaseException | None, codes: set[str]) -> bool:
    """Whether a Postgres error with one of these SQLSTATEs is anywhere in the
    chain. asyncpg errors and SQLAlchemy's asyncpg adapter both carry `.sqlstate`;
    SQLAlchemy raises its DBAPIError from the adapter, so `__cause__` reaches it."""
    seen: set[int] = set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        if getattr(exc, "sqlstate", None) in codes:
            return True
        exc = exc.__cause__ or exc.__context__
    return False


def _duration(value: str) -> str:
    if not isinstance(value, str) or not _DURATION.fullmatch(value):
        raise ValueError(f"not a Postgres duration: {value!r}")
    return value


def set_default_statement_timeout(value: str | None) -> None:
    """The statement_timeout every connection of this process starts with."""
    global _default_statement_timeout
    if _engine is not None:
        raise RuntimeError("set the default statement timeout before the engine exists")
    _default_statement_timeout = None if value is None else _duration(value)


def server_settings() -> dict[str, str]:
    """asyncpg startup settings carrying the process default, for any connection
    this process opens (the pool, and correlation/variants' own)."""
    if _default_statement_timeout is None:
        return {}
    return {"statement_timeout": _default_statement_timeout}


def migration_connect_args() -> dict:
    """connect_args for alembic's engine (db/env.py)."""
    timeout = get_settings().prism_migration_lock_timeout or MIGRATION_LOCK_TIMEOUT
    return {"server_settings": {"lock_timeout": _duration(timeout)}}


def engine_url(raw: str) -> URL:
    """asyncpg's form of a libpq URL, so DATABASE_URL may be production's read-only
    role as handed out (postgresql://…?sslmode=require): asyncpg takes `ssl`, and
    SQLAlchemy passes every query key to it as a keyword."""
    url = make_url(raw)
    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+asyncpg")
    if "sslmode" in url.query and "ssl" in url.query:
        # sslmode would silently replace ssl: ?ssl=verify-full&sslmode=require connects unverified.
        raise ValueError("the database URL carries both ssl= and sslmode=: keep one")
    if "sslmode" in url.query:
        url = url.difference_update_query(["sslmode"]).update_query_dict({"ssl": url.query["sslmode"]})
    return url


def get_engine():
    global _engine
    if _engine is None:
        # Pool sized for the worker's concurrent consumers (enrichment runs many
        # I/O-bound LLM extracts in parallel) plus the API's request handlers.
        _engine = create_async_engine(
            engine_url(get_settings().database_url),
            pool_pre_ping=True,
            pool_size=20,
            max_overflow=20,
            # A startup setting, so every pooled connection carries it with no
            # per-transaction round trip; SET LOCAL still overrides it.
            connect_args={"server_settings": server_settings()},
        )
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(get_engine(), expire_on_commit=False)
    return _session_factory


@asynccontextmanager
async def session_scope(statement_timeout: str | None = None) -> AsyncIterator[AsyncSession]:
    """Transactional scope: commits on success, rolls back on error.

    `statement_timeout` overrides the process default for this transaction only
    (a caller that commits mid-scope loses it with the transaction)."""
    async with get_session_factory()() as session:
        try:
            # Off means off: PRISM_WORKER_STATEMENT_TIMEOUT=0 is not capped by an override.
            if statement_timeout is not None and _default_statement_timeout != "0":
                # Bound, and Postgres validates it: a bad value fails here.
                await session.execute(
                    text("SELECT set_config('statement_timeout', :v, true)"), {"v": statement_timeout}
                )
            yield session
            await session.commit()
        except Exception as exc:
            await session.rollback()
            if sqlstate_in_chain(exc, {QUERY_CANCELED}):
                from common import timings  # here: timings -> stream -> db at import

                logger.warning("statement_timeout_hit", error=str(exc)[:200])
                await timings.count("db.statement_timeout")
            raise


async def wait_for_xact_lock(session: AsyncSession, key: str | int) -> None:
    """Take a transaction-level advisory lock however long another holder keeps it.

    Waiting for a lock is not a runaway query: a repair tool can hold it for
    minutes, and the worker's statement_timeout would cancel the wait and
    eventually dead-letter the message. So the timeout is off for the lock
    statement only, transaction-locally, and the previous value (the process
    default or a session_scope override; never RESET, which drops the override)
    is put back after it. A str key is hashtext(key), an int is the key itself:
    either must be byte-for-byte the key the tools/ scripts take."""
    prev = (await session.execute(text(
        "SELECT current_setting('statement_timeout') AS prev, set_config('statement_timeout', '0', true)"
    ))).scalar()
    lock = "hashtext(:key)" if isinstance(key, str) else ":key"  # a fixed fragment; the key itself is bound
    await session.execute(text(f"SELECT pg_advisory_xact_lock({lock})"), {"key": key})
    await session.execute(text("SELECT set_config('statement_timeout', :prev, true)"), {"prev": prev})


def _read_timed_out(request: Request | None, exc: BaseException) -> bool:
    """A GET or HEAD whose statement the timeout cancelled. Not a write: some routes
    commit part-way, and "try again" would invite the write twice. Not a cancel by
    hand (pg_cancel_backend is 57014 too): that one is somebody's decision."""
    return (
        request is not None
        and request.method in ("GET", "HEAD")
        and sqlstate_in_chain(exc, {QUERY_CANCELED})
        and "statement timeout" in str(exc)
    )


async def get_db(request: Request = None) -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: commit on success so write endpoints (auth, later the
    paywall gate + watchlist) actually persist. Reads commit an empty tx (no-op).
    Without this, INSERT/UPDATE in a route silently roll back when the request ends.

    Every request gets a statement timeout. Without one, a slow query outlives the
    client that asked for it, and each new visit adds another copy: on 2026-10-16
    fifteen copies of one ran for up to 1h40m and their parallel workers filled
    /dev/shm, so every other query failed. The worker does not use this dependency.

    A read that the timeout cancels is the database being slow, not a bug: 503 with
    Retry-After and one log line. It used to reach the log as `Exception in ASGI
    application` with a traceback, 63 times in a day (T-096-i). Here, not in an
    exception handler for DBAPIError: Starlette re-labels every error of a handled
    type that arrives after the response started, whatever its SQLSTATE.
    `request` is None only when this is called by hand; it is annotated plain
    `Request` because that is the annotation FastAPI injects.
    """
    async with get_session_factory()() as session:
        try:
            await session.execute(text(f"SET LOCAL statement_timeout = '{API_STATEMENT_TIMEOUT}'"))
            yield session
            await session.commit()
        except Exception as exc:
            await session.rollback()
            if _read_timed_out(request, exc):
                from common import timings  # here: timings -> stream -> db at import

                logger.warning("api_statement_timeout", method=request.method, path=request.url.path)
                await timings.count("db.statement_timeout")
                raise HTTPException(
                    503,
                    "The database took too long to answer. Try again shortly.",
                    headers={"Retry-After": str(TIMEOUT_RETRY_AFTER_S)},
                ) from exc
            raise
