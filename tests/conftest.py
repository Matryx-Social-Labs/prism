"""Run the DB-backed tests only on a database whose name ends in _test.

Several tests here are destructive by nature: they INSERT and DELETE events,
stories and their links, so a live database would lose real records.

Each workspace has its own test database, `prism_<workspace>_test`, created by
`scripts/workspace_setup.sh` and named in `.env` as `TEST_DATABASE_URL`. This
module points `DATABASE_URL` at it before anything reads settings, so the suite
never touches the workspace's dev database. CI names its database `prism_test`.

The guard then refuses any database whose name does not end in `_test`. A local
host used to be enough, and that is how the shared dev database filled with
fixture rows. `_db_reachable()` in the test modules only asks whether *a*
database answers, so a production URL passes that check more easily than a
stopped local one, and this repo does reach production over the Railway public
proxy for admin queries.

Fail loudly rather than skip: a skip would look like a pass in CI.
"""

import os
from urllib.parse import parse_qs, urlparse

import pytest
from dotenv import dotenv_values

_test_database_url = os.environ.get("TEST_DATABASE_URL") or dotenv_values(".env").get("TEST_DATABASE_URL")
if _test_database_url:
    os.environ["DATABASE_URL"] = _test_database_url


def database_refusal(url: str) -> str | None:
    """Why the suite must not run against `url`, or None when it may."""
    parsed = urlparse(url)
    name = parsed.path.lstrip("/")
    # `?database=` overrides the path in SQLAlchemy's asyncpg dialect.
    if name.endswith("_test") and "database" not in parse_qs(parsed.query):
        return None
    return (
        f"Refusing to run tests against database {name!r} on {parsed.hostname!r}: "
        "its name does not end in _test.\n"
        "These tests insert and delete events and stories — they would corrupt it.\n"
        "Run `bash scripts/workspace_setup.sh` to create this workspace's test database, "
        "or set TEST_DATABASE_URL to a database whose name ends in _test."
    )


@pytest.fixture(scope="session", autouse=True)
def refuse_non_test_database() -> None:
    from common.config import get_settings

    refusal = database_refusal(get_settings().database_url)
    if refusal:
        pytest.exit(refusal, returncode=2)


# What a database migrated to head holds before any test: every other table is empty.
_SEEDED_TABLES = frozenset({"alembic_version", "corpus_meta", "sources"})
# Emptied by the truncate trigger on `events`; naming it in the same TRUNCATE is refused as "in use".
_EMPTIED_BY_TRIGGER = frozenset({"event_listing", "event_search"})


@pytest.fixture(scope="session", autouse=True)
def _start_from_no_records(refuse_non_test_database: None):
    """Empty every table no migration seeds, before the first test and after the last.

    CI runs on a new database; a workspace reuses one, and many DB tests leave
    their records behind (about 160 a run, dated now). The feed keeps the newest
    120 records a sector, so after a few runs the leftovers crowded out the rows
    a test had just seeded: test_geo's feed test, then test_atom_feed's, failed on
    a reused database and passed in CI (T-032-d). Starting every run where CI
    starts makes run N the same as run 1, whichever test leaks next.
    `raw_items` (and its articles and enrichments) for the same reason: emptying
    `events` orphans every leftover article, and requeue_stalled pages through
    them oldest first (500 a pass), so a test's own stalled row fell off the page.

    `users` and the sources no migration seeded, for the same reason (T-034-d): a
    run left 151 sources and 2 users behind, and the collector reads `sources`.
    Every seeded source has a url and no leaked one does; no migration seeds
    `users` or a table that hangs off it. Emptied again after the last test, so a
    run leaves both tables as a new database has them.

    Then every other table (T-034-f): `event_revisions` (written by a trigger on
    `events`, with no foreign key to it) had reached 64,758 rows on one workspace,
    `label_batches` 2,048, `entities` 808. Rather than name the next leak each time,
    the run empties every table but the three a migration fills (`_SEEDED_TABLES`).
    A migration that seeds a new table must add it there, or a reused database
    loses the seed and CI, on a new one, keeps it: in CI the run stops (exit 2)
    when a table outside the list holds a row before the first test.

    Only ever a `_test` database: this depends on the guard above. Any pytest
    start empties it, so two runs at once on one test database (a single file
    included) lose each other's rows.
    """
    import asyncio

    from sqlalchemy import text
    from sqlalchemy.exc import InterfaceError, OperationalError

    from common.db import get_engine, session_scope

    async def clear(first: bool = False) -> str | None:
        try:
            async with session_scope() as s:
                await s.execute(text("SELECT 1"))
        except (OperationalError, InterfaceError, OSError):
            # No database answers: the DB tests skip themselves, or fail under PRISM_REQUIRE_DB.
            return None
        try:
            async with session_scope() as s:
                # ponytail: no lock between suites. Another suite's open transaction makes
                # this fail after 10 s rather than hang; an advisory lock if overlap is real.
                await s.execute(text("SET LOCAL lock_timeout = '10s'"))
                leaked = await s.scalars(
                    text("SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> ALL(:kept)"),
                    {"kept": list(_SEEDED_TABLES | _EMPTIED_BY_TRIGGER)},
                )
                leaked = list(leaked)
                if first and os.environ.get("CI"):
                    # CI's database is new: a row here was put there by a migration.
                    unlisted = [t for t in leaked if await s.scalar(text(f'SELECT EXISTS (SELECT 1 FROM "{t}")'))]
                    if unlisted:
                        return f"A migration seeds {unlisted}: add to _SEEDED_TABLES in tests/conftest.py."
                await s.execute(text("TRUNCATE " + ", ".join(f'"{t}"' for t in leaked) + " CASCADE"))
                await s.execute(text("DELETE FROM sources WHERE url IS NULL"))
        finally:
            await get_engine().dispose()  # the pool belongs to this loop, not a test's
        return None

    unseeded = asyncio.run(clear(first=True))
    if unseeded:
        pytest.exit(unseeded, returncode=2)
    yield
    asyncio.run(clear())


@pytest.fixture(autouse=True)
async def _dispose_engine_between_tests():
    """Drop pooled connections after every test.

    pyproject sets `asyncio_mode = "auto"`, so pytest-asyncio gives each test a
    FRESH event loop, while common/db.py holds a module-level engine with
    pool_size=20. A connection opened on one test's loop and handed to the next
    raises `RuntimeError: got Future attached to a different loop` from deep
    inside asyncpg, and `pool_pre_ping` cannot save it because the ping itself
    runs on the wrong loop.

    Whether that fires depends purely on which test happened to open a connection
    first, so the suite passed by luck of ordering and adding a new DB-backed test
    file was enough to break it. Worse, the test modules guard with
    `_db_reachable()`, so the crash surfaced as "no database" and the test SKIPPED
    — green, and testing nothing. That is the failure mode conftest's own
    docstring warns about two paragraphs up.

    Disposing between tests costs a reconnect per test and removes the ordering
    dependency entirely.
    """
    yield
    from common.db import get_engine

    engine = get_engine()
    if engine is not None:
        await engine.dispose()


@pytest.fixture(autouse=True)
def _fresh_freshness_cache():
    """/healthz caches freshness for a minute per process; every test starts
    without one (and with a lock not bound to an earlier test's loop)."""
    from common import freshness

    freshness.reset_cache()
    yield


@pytest.fixture(autouse=True)
def _fresh_big_story_ids():
    """correlation/stories caches the big-story ids per process; a test's
    rolled-back stories must not be another test's cache. Not monkeypatch: an
    autouse fixture that takes it moves every test's undo after module fixtures."""
    from correlation import stories

    stories._big_ids = None
    yield
    stories._big_ids = None


# --- PRISM_REQUIRE_DB: make skip-as-pass impossible in CI ---------------------


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    """Turn a "no database" or "no redis" SKIP into a FAILURE when PRISM_REQUIRE_DB=1.

    20 test modules guard themselves with `_db_reachable()` and skip when
    Postgres is absent. That is right for a laptop with no docker running, and
    wrong everywhere it matters: on a machine without Postgres, ~88 assertions
    across those modules vanish and the suite still reports green. A green suite
    that ran a third of its tests is worse than a red one, because nobody looks.

    This repo has already been bitten by exactly that: an event-loop bug made
    real failures surface through `_db_reachable()` as "no database", so broken
    tests reported as skips (see `_dispose_engine_between_tests` above). The
    guard against a class of bug should not be able to hide that same class of
    bug.

    Opt-in rather than always-on, because a skip is the correct behaviour when a
    contributor genuinely has no database. CI and `make check` set the flag.
    """
    import os

    outcome = yield
    if not os.environ.get("PRISM_REQUIRE_DB"):
        return
    report = outcome.get_result()
    if not report.skipped:
        return
    # Redis too: CI and `make check` have it, and a client bound to an earlier
    # test's closed loop surfaces as exactly this skip (tests/test_pipeline_recovery.fresh_redis).
    missing = next((m for m in ("no database", "no redis") if m in str(report.longrepr)), None)
    if missing:
        report.outcome = "failed"
        report.longrepr = (
            f"{item.nodeid}: skipped for '{missing}' while PRISM_REQUIRE_DB=1.\n"
            "A test that needs a service it cannot reach is a FAILURE here, "
            "not a skip — otherwise the suite reports green having silently not run.\n"
            "Start them with:  docker compose up -d postgres redis"
        )
