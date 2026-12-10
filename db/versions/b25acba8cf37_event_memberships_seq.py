"""event_memberships.seq: the order memberships were written under the match lock

Revision ID: b25acba8cf37
Revises: b3f1c9d27a40
Create Date: 2026-12-10 00:00:00.000000

The optimistic attach path (PRISM_MATCH=optimistic, T-010) judges an article
outside the match-or-create lock after reading s0 = max(seq), then, under the
lock, treats every membership with seq > s0 as a rival it has not judged.
Every found and every attach writes one membership under the lock, so one
column covers both. The ORM leaves the column unmapped: the DEFAULT fires on
insert, and a worker that boots before the API has migrated never names it.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "b25acba8cf37"
down_revision: str | None = "b3f1c9d27a40"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Each ALTER waits for ACCESS EXCLUSIVE behind open transactions on
    # event_memberships: fail fast rather than queue every reader behind it.
    op.execute("SET LOCAL lock_timeout = '5s'")
    # CACHE 1 is load-bearing: per-backend caching hands numbers out of time order.
    op.execute("CREATE SEQUENCE IF NOT EXISTS event_memberships_seq_seq AS bigint CACHE 1")
    # No default on ADD (and not bigserial): catalog-only, no table rewrite.
    # IF NOT EXISTS here and above: a re-run after a failed index build below
    # (which commits nothing back) finds them already made.
    op.execute("ALTER TABLE event_memberships ADD COLUMN IF NOT EXISTS seq bigint")
    # SET DEFAULT applies to new rows only, no rewrite.
    op.execute(
        "ALTER TABLE event_memberships ALTER COLUMN seq SET DEFAULT nextval('event_memberships_seq_seq')"
    )
    op.execute("ALTER SEQUENCE event_memberships_seq_seq OWNED BY event_memberships.seq")
    # No backfill: numbering old rows from the live sequence would put them above
    # in-flight s0 values and make them false rivals. NULLs are skipped by max().
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction, and correlation holds
        # one across a model call: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        # A failed build leaves an INVALID index that IF NOT EXISTS would keep.
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_event_memberships_seq")
        op.execute(
            "CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_event_memberships_seq ON event_memberships (seq)"
        )
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_event_memberships_seq")
    # The sequence is OWNED BY the column, so it goes with it.
    op.drop_column("event_memberships", "seq")
