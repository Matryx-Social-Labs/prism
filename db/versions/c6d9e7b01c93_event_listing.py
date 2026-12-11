"""event_listing: what a list needs to know about a record without opening it

Revision ID: c6d9e7b01c93
Revises: 71405fdc1fd5
Create Date: 2026-12-11 00:00:00.000000

The state hubs and the day archive unpacked every record's projection (about
1.5 KB, stored out of line) to read `source_slugs`, a list of one or two slugs:
228k records, projection 336 MB, cold reads past the 30 s timeout on production
2026-12-11. This table holds first_seen_at, regions and `projection->'source_slugs'`
word for word (NULL kept), and sector, subject_path and last_updated_at (the
feed's window and the subject pages, phase 2), one row per record not merged
away; about 25 MB.

A side table, not a column on events: filling a column rewrites all 228k rows
and adds an entry to every index on events, the vector index among them.
A trigger, not the writers: projection is written in eight places, and events
already has one on the same column (events_revision). It upserts, writing only
when something differs, and holds nothing that can raise: an error in it would
fail the pipeline's write.
No foreign key to events: checking one locks the record it points at, so the
backfill would have locked (and so rewritten) every record, and could deadlock
with a merge. The trigger drops the row with the record instead.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.exc import DBAPIError

revision: str = "c6d9e7b01c93"
down_revision: str | None = "71405fdc1fd5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Heap blocks a statement: about 2,700 records on production, read in the order
# they lie on disk (by id they are scattered, and the cache is cold).
BLOCKS = 500
RETRIES = 3

_BLOCK_COUNT = sa.text("SELECT pg_relation_size('events') / current_setting('block_size')::int")
# ON CONFLICT DO NOTHING keeps what the trigger wrote meanwhile (a new report).
_BATCH = sa.text(
    """
    INSERT INTO event_listing
    SELECT id, first_seen_at, regions, projection->'source_slugs', sector, subject_path, last_updated_at
    FROM events
    WHERE ctid >= CAST(format('(%s,0)', CAST(:lo AS bigint)) AS tid)
      AND ctid < CAST(format('(%s,0)', CAST(:hi AS bigint)) AS tid)
      AND merged_into IS NULL
    ON CONFLICT DO NOTHING
    """
)
# What the batches cannot see, put right once they are all committed: a record
# that moved to a block already read or arrived past the last one (an update of
# its title alone does not fire the trigger), and a record merged or deleted
# between a batch's read and its insert (the trigger found no row to drop).
_MISSING = sa.text(
    """
    INSERT INTO event_listing
    SELECT e.id, e.first_seen_at, e.regions, e.projection->'source_slugs', e.sector, e.subject_path,
           e.last_updated_at
    FROM events e
    WHERE e.merged_into IS NULL AND NOT EXISTS (SELECT 1 FROM event_listing l WHERE l.event_id = e.id)
    ON CONFLICT DO NOTHING
    """
)
_EXTRA = sa.text(
    """
    DELETE FROM event_listing l
    WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.id = l.event_id AND e.merged_into IS NULL)
    """
)


def _run(bind, statement, params=None) -> None:
    """A statement of the backfill is its own transaction (the caller is in autocommit),
    so one cancelled as the victim of a deadlock with a writer is simply run again."""
    for attempt in range(RETRIES + 1):
        try:
            bind.execute(statement, params or {})
            return
        except DBAPIError:
            if attempt == RETRIES:
                raise


def backfill(bind, blocks: int = BLOCKS) -> None:
    for lo in range(0, bind.execute(_BLOCK_COUNT).scalar() + 1, blocks):
        _run(bind, _BATCH, {"lo": lo, "hi": lo + blocks})
    _run(bind, _MISSING)
    _run(bind, _EXTRA)


def upgrade() -> None:
    # CREATE TRIGGER takes a lock on events that blocks writers: fail fast
    # rather than queue every writer behind an open transaction.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS event_listing (
            event_id uuid PRIMARY KEY,
            first_seen_at timestamptz NOT NULL,
            regions text[],
            source_slugs jsonb,
            sector text,
            subject_path text,
            last_updated_at timestamptz NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_event_listing_first_seen ON event_listing (first_seen_at)")
    # The state feed's window (T-096-b phase 2); built on the empty table, never CONCURRENTLY.
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_event_listing_sector_updated "
        "ON event_listing (sector, last_updated_at DESC)"
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION sync_event_listing() RETURNS trigger AS $$
        BEGIN
          IF TG_OP = 'TRUNCATE' THEN
            TRUNCATE event_listing;
            RETURN NULL;
          END IF;
          IF TG_OP = 'DELETE' OR NEW.merged_into IS NOT NULL THEN
            DELETE FROM event_listing WHERE event_id = COALESCE(NEW.id, OLD.id);
            RETURN NULL;
          END IF;
          INSERT INTO event_listing (event_id, first_seen_at, regions, source_slugs, sector, subject_path,
                                     last_updated_at)
          VALUES (NEW.id, NEW.first_seen_at, NEW.regions, NEW.projection -> 'source_slugs', NEW.sector,
                  NEW.subject_path, NEW.last_updated_at)
          ON CONFLICT (event_id) DO UPDATE
            SET first_seen_at = EXCLUDED.first_seen_at, regions = EXCLUDED.regions,
                source_slugs = EXCLUDED.source_slugs, sector = EXCLUDED.sector,
                subject_path = EXCLUDED.subject_path, last_updated_at = EXCLUDED.last_updated_at
            WHERE (event_listing.first_seen_at, event_listing.regions, event_listing.source_slugs,
                   event_listing.sector, event_listing.subject_path, event_listing.last_updated_at)
                  IS DISTINCT FROM (EXCLUDED.first_seen_at, EXCLUDED.regions, EXCLUDED.source_slugs,
                                    EXCLUDED.sector, EXCLUDED.subject_path, EXCLUDED.last_updated_at);
          RETURN NULL;
        END
        $$ LANGUAGE plpgsql
        """
    )
    op.execute(
        "CREATE OR REPLACE TRIGGER events_listing AFTER INSERT OR DELETE "
        "OR UPDATE OF projection, regions, first_seen_at, merged_into, sector, subject_path, last_updated_at "
        "ON events FOR EACH ROW EXECUTE FUNCTION sync_event_listing()"
    )
    # TRUNCATE events CASCADE (the test suite's clean start) fires no row trigger.
    op.execute(
        "CREATE OR REPLACE TRIGGER events_listing_truncate AFTER TRUNCATE ON events "
        "FOR EACH STATEMENT EXECUTE FUNCTION sync_event_listing()"
    )
    # Commits the table and the triggers first, so writers wait only for the
    # instant of CREATE TRIGGER; then the backfill, a batch a statement.
    with op.get_context().autocommit_block():
        # An insert waits for a writer that has the same record's row in an open
        # transaction; the connection's lock_timeout would fail the batch instead.
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")
        try:
            backfill(op.get_bind())
            op.execute("ANALYZE event_listing")  # no statistics until autovacuum otherwise
        finally:
            op.execute("RESET statement_timeout")
            op.execute("RESET lock_timeout")


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS events_listing_truncate ON events")
    op.execute("DROP TRIGGER IF EXISTS events_listing ON events")
    op.execute("DROP FUNCTION IF EXISTS sync_event_listing()")
    op.execute("DROP TABLE IF EXISTS event_listing")
