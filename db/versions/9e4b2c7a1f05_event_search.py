"""event_search: one search document per record under one trigram index

Revision ID: 9e4b2c7a1f05
Revises: b41d7e2c9f63
Create Date: 2026-12-15 00:00:00.000000

Search matched each word three ways (title, summary, a cast name), the cast arm a
hash join over a seq scan of event_entities (1.9M rows) whenever a name was common,
and a two-letter word a scan of all three. One document per record (title, summary,
cast names, then the member headlines, a newline apart so a phrase cannot span two
parts) under one GIN trigram index makes every word a probe of one index; on a copy
of production's rows the top 10 stayed identical for 100 of 100 judged queries and
p95 went from 505 ms to 14 ms (T-037). `core` is the length before the headlines,
so the next phase can match `left(doc, core)` and return exactly today's results.

Nothing reads the table in this revision.

A side table, not a column on events or event_listing: their rows are rewritten on
every report, and each rewrite would re-enter the document's GIN entries.
Triggers, not the writers: the cast is written by clustering, the entity fold, the
record merge and five tools. Each trigger calls refresh_event_search(ids), which puts
a row in place for each live record and locks the rows in id order, then, in a new
statement (a fresh snapshot, so a writer that waited sees the change it waited for),
deletes the rows of records merged or gone and upserts the rest only where something
differs. A new link refreshes at commit (a deferred trigger); a moved or removed link,
a record's change and an entity's rename refresh at once. The backfill and the
drift check call the same event_search_doc(). No foreign key, as event_listing.
"""

import logging
import time
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.exc import DBAPIError

from common.db import sqlstate_in_chain

revision: str = "9e4b2c7a1f05"
down_revision: str | None = "b41d7e2c9f63"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BLOCKS = 500
RETRIES = 3
RETRY_PAUSE_S = 1.0
TRANSIENT = {"40P01", "40001"}  # deadlock detected, serialization failure
log = logging.getLogger("alembic.runtime.migration")  # the deploy log already carries this one
INDEX = "ix_event_search_doc_trgm"

_BLOCK_COUNT = sa.text("SELECT pg_relation_size('events') / current_setting('block_size')::int")
# ON CONFLICT DO NOTHING keeps what a trigger wrote meanwhile: it is as fresh or fresher.
# The IS NULL probe: a start cut off by the health check is re-run from block 0 and
# builds documents only for the records it has not reached. A scalar subquery, not
# NOT EXISTS: that becomes an anti-join reading all of event_search every batch. The ids
# are MATERIALIZED first: inlined, event_search_doc names events again, and the planner
# may drive the batch from a full scan of that second events instead of the block range.
_BATCH = sa.text(
    """
    WITH batch AS MATERIALIZED (
      SELECT e.id FROM events e
      WHERE e.ctid >= CAST(format('(%s,0)', CAST(:lo AS bigint)) AS tid)
        AND e.ctid < CAST(format('(%s,0)', CAST(:hi AS bigint)) AS tid)
        AND e.merged_into IS NULL
        AND (SELECT s.event_id FROM event_search s WHERE s.event_id = e.id) IS NULL
    )
    INSERT INTO event_search (event_id, title, doc, core)
    SELECT b.id, d.title, d.doc, d.core
    FROM batch b CROSS JOIN LATERAL event_search_doc(b.id) d
    ON CONFLICT DO NOTHING
    """
)
# What the batches cannot see, put right once they are all committed: a record that
# moved to a block already read or arrived past the last one, and one merged or
# deleted between a batch's read and its insert.
_MISSING = sa.text(
    """
    INSERT INTO event_search (event_id, title, doc, core)
    SELECT e.id, d.title, d.doc, d.core
    FROM events e CROSS JOIN LATERAL event_search_doc(e.id) d
    WHERE e.merged_into IS NULL AND NOT EXISTS (SELECT 1 FROM event_search s WHERE s.event_id = e.id)
    ON CONFLICT DO NOTHING
    """
)
_EXTRA = sa.text(
    """
    DELETE FROM event_search s
    WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.id = s.event_id AND e.merged_into IS NULL)
    """
)
_BUILDING = sa.text(
    "SELECT pid, phase FROM pg_stat_progress_create_index WHERE relid = to_regclass('event_search') LIMIT 1"
)
BUILD_POLL_S = 5.0
_INDEX_VALID = sa.text(
    "SELECT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
    "WHERE c.relname = :n AND c.relnamespace = 'public'::regnamespace"
)


def _run(bind: sa.Connection, statement: sa.TextClause, params: dict | None = None) -> None:
    """A statement of the backfill is its own transaction (the caller is in autocommit),
    so one cancelled as the victim of a deadlock with a writer is run again; any other
    error raises at once."""
    for attempt in range(RETRIES + 1):
        try:
            bind.execute(statement, params or {})
            return
        except DBAPIError as exc:
            if attempt == RETRIES or not sqlstate_in_chain(exc, TRANSIENT):
                raise
            log.warning(
                "event_search: %s on attempt %d, %s; again",
                type(exc.orig).__name__,
                attempt + 1,
                params,
            )
            time.sleep(RETRY_PAUSE_S)


def backfill(bind: sa.Connection, blocks: int = BLOCKS) -> None:
    """Re-run from the first block after a failure: filled rows are kept (DO NOTHING)."""
    for lo in range(0, bind.execute(_BLOCK_COUNT).scalar() + 1, blocks):
        _run(bind, _BATCH, {"lo": lo, "hi": lo + blocks})
    _run(bind, _MISSING)
    _run(bind, _EXTRA)


def build_index(bind: sa.Connection) -> None:
    """Built after the fill, CONCURRENTLY, so writers are never blocked. A start that was
    killed leaves its build running on the server (INVALID until it ends): wait for it.
    A build that failed leaves an INVALID index that IF NOT EXISTS would keep: drop it."""
    while building := bind.execute(_BUILDING).first():
        log.info(
            "event_search: an earlier index build (pid %s) is still running, %s; waiting", *building
        )
        time.sleep(BUILD_POLL_S)
    if bind.execute(_INDEX_VALID, {"n": INDEX}).scalar() is False:
        bind.execute(sa.text(f"DROP INDEX CONCURRENTLY IF EXISTS {INDEX}"))
    bind.execute(
        sa.text(
            f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {INDEX} ON event_search "
            "USING gin (doc gin_trgm_ops) WITH (fastupdate = off)"
        )
    )
    if bind.execute(_INDEX_VALID, {"n": INDEX}).scalar() is not True:
        raise RuntimeError(f"{INDEX} is not valid after its build")


def upgrade() -> None:
    # CREATE TRIGGER blocks writers to events and event_entities: fail fast rather
    # than queue every writer behind an open transaction.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS event_search (
            event_id uuid PRIMARY KEY,
            title text NOT NULL,
            doc text NOT NULL,
            core int NOT NULL
        )
        """
    )
    # Cast names sorted in "C" order, so the same cast is the same text whatever the
    # collation's version; headlines in projection order. jsonb_path_query in lax mode
    # cannot raise on any shape of projection.
    op.execute(
        r"""
        CREATE OR REPLACE FUNCTION event_search_doc(eid uuid)
        RETURNS TABLE (title text, doc text, core int) LANGUAGE sql STABLE AS $$
          SELECT e.title, c.part || COALESCE(E'\n' || h.heads, ''), length(c.part)
          FROM events e
          CROSS JOIN LATERAL (
            SELECT e.title || E'\n' || COALESCE(e.summary, '') || E'\n' || COALESCE(
              (SELECT string_agg(DISTINCT en.name COLLATE "C", E'\n' ORDER BY en.name COLLATE "C")
               FROM event_entities ee JOIN entities en ON en.id = ee.entity_id
               WHERE ee.event_id = e.id), '') AS part OFFSET 0) c  -- OFFSET 0: built once, not once a use
          CROSS JOIN LATERAL (
            SELECT string_agg(t #>> '{}', E'\n' ORDER BY n) AS heads
            FROM jsonb_path_query(e.projection, 'lax $.headlines[*].title') WITH ORDINALITY AS x(t, n)) h
          WHERE e.id = eid AND e.merged_into IS NULL
        $$
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION refresh_event_search(ids uuid[]) RETURNS void LANGUAGE plpgsql AS $$
        BEGIN
          IF COALESCE(cardinality(ids), 0) = 0 THEN
            RETURN;
          END IF;
          -- A row for every live record first, in id order: a writer that meets another's
          -- uncommitted row waits here, so the lock below always finds a row to take.
          INSERT INTO event_search (event_id, title, doc, core)
          SELECT e.id, '', '', 0 FROM events e
          WHERE e.id = ANY(ids) AND e.merged_into IS NULL ORDER BY e.id
          ON CONFLICT DO NOTHING;
          -- Lock before reading: a second writer on the same record waits here, then
          -- computes in the statements below with the first writer's change in view.
          PERFORM 1 FROM event_search WHERE event_id = ANY(ids) ORDER BY event_id FOR UPDATE;
          DELETE FROM event_search s
          WHERE s.event_id = ANY(ids)
            AND NOT EXISTS (SELECT 1 FROM events e WHERE e.id = s.event_id AND e.merged_into IS NULL);
          INSERT INTO event_search (event_id, title, doc, core)
          SELECT i.id, d.title, d.doc, d.core
          FROM (SELECT DISTINCT unnest(ids) AS id ORDER BY 1) i CROSS JOIN LATERAL event_search_doc(i.id) d
          ON CONFLICT (event_id) DO UPDATE
            SET title = EXCLUDED.title, doc = EXCLUDED.doc, core = EXCLUDED.core
            WHERE (event_search.title, event_search.doc, event_search.core)
                  IS DISTINCT FROM (EXCLUDED.title, EXCLUDED.doc, EXCLUDED.core);
        END
        $$
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION sync_event_search() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF TG_OP = 'TRUNCATE' THEN
            TRUNCATE event_search;
          ELSIF TG_TABLE_NAME = 'events' THEN
            PERFORM refresh_event_search(ARRAY[COALESCE(NEW.id, OLD.id)]);
          ELSIF TG_TABLE_NAME = 'entities' THEN
            PERFORM refresh_event_search(ARRAY(SELECT event_id FROM event_entities WHERE entity_id = NEW.id));
          ELSIF TG_OP = 'INSERT' THEN
            PERFORM refresh_event_search(ARRAY[NEW.event_id]);
          ELSIF TG_OP = 'DELETE' THEN
            PERFORM refresh_event_search(ARRAY(SELECT event_id FROM old_links));
          ELSE
            -- A link moved to another record or entity: both records. A role or
            -- provenance change (an upsert) moves nothing and refreshes nothing.
            PERFORM refresh_event_search(ARRAY(
              SELECT x.event_id
              FROM old_links o JOIN new_links n USING (id)
              CROSS JOIN LATERAL (VALUES (o.event_id), (n.event_id)) x(event_id)
              WHERE (o.event_id, o.entity_id) IS DISTINCT FROM (n.event_id, n.entity_id)));
          END IF;
          RETURN NULL;
        END
        $$
        """
    )
    # A new link refreshes at commit, not at its insert: the pipeline inserts a cast a
    # link a statement in its own transaction, without the record's lock, so a lock
    # taken between two inserts would deadlock two attaches with overlapping casts.
    # At commit every link is in: the first refresh writes, the rest find nothing new.
    # (OR REPLACE is not allowed on a constraint trigger.)
    op.execute("DROP TRIGGER IF EXISTS event_entities_search_insert ON event_entities")
    op.execute(
        "CREATE CONSTRAINT TRIGGER event_entities_search_insert AFTER INSERT ON event_entities "
        "DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION sync_event_search()"
    )
    # Statement triggers for a move or an unlink: a bulk fold over thousands of links
    # refreshes each record once. Postgres allows one event per trigger with transition tables.
    op.execute(
        "CREATE OR REPLACE TRIGGER event_entities_search_update AFTER UPDATE ON event_entities "
        "REFERENCING OLD TABLE AS old_links NEW TABLE AS new_links "
        "FOR EACH STATEMENT EXECUTE FUNCTION sync_event_search()"
    )
    op.execute(
        "CREATE OR REPLACE TRIGGER event_entities_search_delete AFTER DELETE ON event_entities "
        "REFERENCING OLD TABLE AS old_links FOR EACH STATEMENT EXECUTE FUNCTION sync_event_search()"
    )
    # Nothing renames an entity today; if something does, every record naming it follows.
    op.execute(
        "CREATE OR REPLACE TRIGGER entities_search AFTER UPDATE OF name ON entities FOR EACH ROW "
        "WHEN (OLD.name IS DISTINCT FROM NEW.name) EXECUTE FUNCTION sync_event_search()"
    )
    # The triggers on events last: each CREATE TRIGGER holds its table until commit,
    # and events is the busiest.
    op.execute(
        "CREATE OR REPLACE TRIGGER events_search AFTER INSERT OR DELETE ON events "
        "FOR EACH ROW EXECUTE FUNCTION sync_event_search()"
    )
    # A projection rewrite that leaves the headlines alone (most reports) costs one
    # jsonb comparison here and nothing more.
    op.execute(
        """
        CREATE OR REPLACE TRIGGER events_search_update
        AFTER UPDATE OF title, summary, projection, merged_into ON events FOR EACH ROW
        WHEN (OLD.title IS DISTINCT FROM NEW.title OR OLD.summary IS DISTINCT FROM NEW.summary
              OR OLD.merged_into IS DISTINCT FROM NEW.merged_into
              OR OLD.projection -> 'headlines' IS DISTINCT FROM NEW.projection -> 'headlines')
        EXECUTE FUNCTION sync_event_search()
        """
    )
    # TRUNCATE events CASCADE (the test suite's clean start) fires no row trigger.
    op.execute(
        "CREATE OR REPLACE TRIGGER events_search_truncate AFTER TRUNCATE ON events "
        "FOR EACH STATEMENT EXECUTE FUNCTION sync_event_search()"
    )
    # Commits the table and the triggers first, so writers wait only for the instant
    # of CREATE TRIGGER; then the backfill, a batch a statement, and the index.
    with op.get_context().autocommit_block():
        bind = op.get_bind()
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")
        try:
            for step, run in (("backfill", backfill), ("index", build_index)):
                started = time.monotonic()
                run(bind)
                log.info("event_search %s took %.1f s", step, time.monotonic() - started)
            op.execute("ANALYZE event_search")
        finally:
            op.execute("RESET statement_timeout")
            op.execute("RESET lock_timeout")


def downgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")  # DROP TRIGGER blocks writers, as CREATE did
    for trigger, table in (
        ("entities_search", "entities"),
        ("event_entities_search_delete", "event_entities"),
        ("event_entities_search_update", "event_entities"),
        ("event_entities_search_insert", "event_entities"),
        ("events_search_truncate", "events"),
        ("events_search_update", "events"),
        ("events_search", "events"),
    ):
        op.execute(f"DROP TRIGGER IF EXISTS {trigger} ON {table}")
    op.execute("DROP FUNCTION IF EXISTS sync_event_search()")
    op.execute("DROP FUNCTION IF EXISTS refresh_event_search(uuid[])")
    op.execute("DROP FUNCTION IF EXISTS event_search_doc(uuid)")
    op.execute("DROP TABLE IF EXISTS event_search")
