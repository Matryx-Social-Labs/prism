"""event_listing.latest_published_at: the sitemaps' lastmod without opening a projection

Revision ID: b4e1f7a92c05
Revises: 3a7538dd9a80
Create Date: 2026-12-15 00:00:00.000000

The records sitemap's month count read `projection->>'latest_published_at'` of
every record (projection is stored out of line) and was cancelled at the 30 s
timeout 19 times in a day; its per-month file 9 times (T-096-i). The listing now
holds that value word for word, as text: the trigger may hold nothing that can
raise, and a cast can. Readers cast it, as they did on the projection.

Same shape as c6d9e7b01c93: the column and the trigger function commit first,
then the backfill, a batch a statement, by block range of events. The API container
runs this before it starts serving, so the new readers never see a half-filled column.
"""

import time
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.exc import DBAPIError

revision: str = "b4e1f7a92c05"
down_revision: str | None = "3a7538dd9a80"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BLOCKS = 50
RETRIES = 3
LOCK_NOT_AVAILABLE = "55P03"  # SQLSTATE: lock_timeout ran out

# The pipeline writes events while this runs, and its trigger takes the listing row
# of each record it writes. So a batch is small, takes only rows nobody holds (SKIP
# LOCKED: it never waits, so it can be in no deadlock) and fills only an empty value:
# a row a writer holds, or has just written, is the trigger's and is already right.
_FILL = """
    WITH todo AS (
        SELECT l.event_id, e.projection->>'latest_published_at' AS published
        FROM event_listing l JOIN events e ON e.id = l.event_id
        WHERE l.latest_published_at IS NULL AND e.projection->>'latest_published_at' IS NOT NULL AND {where}
        FOR UPDATE OF l SKIP LOCKED
    )
    UPDATE event_listing l SET latest_published_at = t.published
    FROM todo t WHERE l.event_id = t.event_id
"""
_BLOCK_COUNT = sa.text("SELECT pg_relation_size('events') / current_setting('block_size')::int")
_BATCH = sa.text(
    _FILL.format(
        where="e.ctid >= CAST(format('(%s,0)', CAST(:lo AS bigint)) AS tid) "
        "AND e.ctid < CAST(format('(%s,0)', CAST(:hi AS bigint)) AS tid)"
    )
)
# A record rewritten during the backfill can move to a block already passed, and a
# write to a column the trigger does not watch (the embedding) leaves it unfilled.
# Only the records the sitemaps read, so this opens one projection in six at most.
_MISSED = sa.text(_FILL.format(where="jsonb_array_length(l.source_slugs) >= 2"))
_COLUMNS = ["first_seen_at", "regions", "source_slugs", "sector", "subject_path", "last_updated_at"]
_VALUES = {"source_slugs": "NEW.projection -> 'source_slugs'", "latest_published_at": "NEW.projection ->> 'latest_published_at'"}


def _function(columns: list[str]) -> str:
    """sync_event_listing for these columns (c6d9e7b01c93's, word for word, when they are its six)."""
    cols = ", ".join(columns)
    values = ", ".join(_VALUES.get(c, f"NEW.{c}") for c in columns)
    sets = ", ".join(f"{c} = EXCLUDED.{c}" for c in columns)
    old = ", ".join(f"event_listing.{c}" for c in columns)
    new = ", ".join(f"EXCLUDED.{c}" for c in columns)
    return f"""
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
          INSERT INTO event_listing (event_id, {cols})
          VALUES (NEW.id, {values})
          ON CONFLICT (event_id) DO UPDATE
            SET {sets}
            WHERE ({old}) IS DISTINCT FROM ({new});
          RETURN NULL;
        END
        $$ LANGUAGE plpgsql
        """


def backfill(bind, blocks: int = BLOCKS) -> None:
    """A statement a transaction (the caller is in autocommit). None of them waits for a
    lock, so none can be a deadlock's victim and none is retried."""
    for lo in range(0, bind.execute(_BLOCK_COUNT).scalar() + 1, blocks):
        bind.execute(_BATCH, {"lo": lo, "hi": lo + blocks})
    bind.execute(_MISSED)


def _add_column(bind) -> None:
    """ADD COLUMN needs the table to itself for an instant, and every pipeline transaction
    that has written a record holds it through the trigger until it commits. A wait past the
    lock timeout is tried again (a savepoint each, so the migration's transaction survives)
    instead of failing the deploy; readers queue behind each try for that long at most."""
    for attempt in range(RETRIES + 1):
        try:
            with bind.begin_nested():
                bind.execute(sa.text("ALTER TABLE event_listing ADD COLUMN IF NOT EXISTS latest_published_at text"))
            return
        except DBAPIError as exc:
            if attempt == RETRIES or getattr(exc.orig, "sqlstate", None) != LOCK_NOT_AVAILABLE:
                raise
            time.sleep(1)


def upgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")
    _add_column(op.get_bind())
    op.execute(_function([*_COLUMNS, "latest_published_at"]))
    with op.get_context().autocommit_block():
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")
        try:
            backfill(op.get_bind())
            # Most rows were rewritten on a full page: give the old versions back now.
            op.execute("VACUUM (ANALYZE) event_listing")
        finally:
            op.execute("RESET statement_timeout")
            op.execute("RESET lock_timeout")


def downgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(_function(_COLUMNS))
    op.execute("ALTER TABLE event_listing DROP COLUMN IF EXISTS latest_published_at")
