"""event_listing: what a list needs to know about a record without opening it

Revision ID: c6d9e7b01c93
Revises: 71405fdc1fd5
Create Date: 2026-12-11 00:00:00.000000

The state hubs and the day archive unpacked every record's projection (about
1.5 KB, stored out of line) to read `source_slugs`, a list of one or two slugs:
228k records, projection 336 MB, cold reads past the 30 s timeout on production
2026-12-11. This table holds first_seen_at, regions and `projection->'source_slugs'`
word for word (NULL kept), one row per record not merged away; about 25 MB.

A side table, not a column on events: filling a column rewrites all 228k rows
and adds an entry to every index on events, the vector index among them.
A trigger, not the writers: projection is written in eight places, and events
already has one on the same column (events_revision). It upserts, writing only
when something differs, and holds nothing that can raise: an error in it would
fail the pipeline's write.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.exc import IntegrityError

revision: str = "c6d9e7b01c93"
down_revision: str | None = "71405fdc1fd5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BATCH = 1000
RETRIES = 3

# No row locks: locking 228k records to read them would dirty the whole 330 MB
# heap. ON CONFLICT DO NOTHING keeps what the trigger wrote meanwhile (a new
# report) and makes a re-run harmless; the two things it cannot see are below.
_BATCH = sa.text(
    """
    WITH b AS (
        SELECT id, first_seen_at, regions, merged_into, projection->'source_slugs' AS slugs
        FROM events WHERE (CAST(:last AS uuid) IS NULL OR id > CAST(:last AS uuid))
        ORDER BY id LIMIT :batch
    ), ins AS (
        INSERT INTO event_listing SELECT id, first_seen_at, regions, slugs FROM b
        WHERE merged_into IS NULL ON CONFLICT DO NOTHING
    )
    SELECT id FROM b ORDER BY id DESC LIMIT 1
    """
)
# A record merged between a batch's read and its insert: the trigger found no
# row to drop. Run after the last batch, when every row is there to be dropped.
_MERGED = sa.text(
    "DELETE FROM event_listing l USING events e WHERE e.id = l.event_id AND e.merged_into IS NOT NULL"
)


def backfill(bind, batch: int = BATCH) -> None:
    """One statement a batch, each its own transaction (the caller is in autocommit)."""
    last, failures = None, 0
    while True:
        try:
            nxt = bind.execute(_BATCH, {"last": last, "batch": batch}).scalar()
        except IntegrityError:
            # A record deleted between the read and the insert fails the foreign
            # key: the same batch read again no longer holds it.
            failures += 1
            if failures > RETRIES:
                raise
            continue
        if nxt is None:
            break
        last = nxt
    bind.execute(_MERGED)


def upgrade() -> None:
    # CREATE TRIGGER takes a lock on events that blocks writers: fail fast
    # rather than queue every writer behind an open transaction.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS event_listing (
            event_id uuid PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
            first_seen_at timestamptz NOT NULL,
            regions text[],
            source_slugs jsonb
        )
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_event_listing_first_seen ON event_listing (first_seen_at)")
    op.execute(
        """
        CREATE OR REPLACE FUNCTION sync_event_listing() RETURNS trigger AS $$
        BEGIN
          IF NEW.merged_into IS NOT NULL THEN
            DELETE FROM event_listing WHERE event_id = NEW.id;
            RETURN NULL;
          END IF;
          INSERT INTO event_listing (event_id, first_seen_at, regions, source_slugs)
          VALUES (NEW.id, NEW.first_seen_at, NEW.regions, NEW.projection -> 'source_slugs')
          ON CONFLICT (event_id) DO UPDATE
            SET first_seen_at = EXCLUDED.first_seen_at, regions = EXCLUDED.regions,
                source_slugs = EXCLUDED.source_slugs
            WHERE (event_listing.first_seen_at, event_listing.regions, event_listing.source_slugs)
                  IS DISTINCT FROM (EXCLUDED.first_seen_at, EXCLUDED.regions, EXCLUDED.source_slugs);
          RETURN NULL;
        END
        $$ LANGUAGE plpgsql
        """
    )
    op.execute(
        "CREATE OR REPLACE TRIGGER events_listing AFTER INSERT OR UPDATE OF projection, regions, first_seen_at, merged_into "
        "ON events FOR EACH ROW EXECUTE FUNCTION sync_event_listing()"
    )
    # Commits the table and the trigger first, so writers wait only for the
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
    op.execute("DROP TRIGGER IF EXISTS events_listing ON events")
    op.execute("DROP FUNCTION IF EXISTS sync_event_listing()")
    op.execute("DROP TABLE IF EXISTS event_listing")
