"""stories.gist_sum: the stored story centroid; indexes on anchor_event_id and merged_into

Revision ID: 71405fdc1fd5
Revises: b25acba8cf37
Create Date: 2026-12-11 00:00:00.000000

Placing a record proposed the big stories nearest it by averaging every member
gist of every big story, per record, inside the assignment lock (1,193 ms on
production, 2026-12-11). pgvector 0.8.5 has no vector x scalar, so the story
keeps the SUM of its member gists: cosine distance does not change with scale,
and a join is one atomic `gist_sum + v` (correlation/stories.py). NULL is
unknown (every row here starts NULL): refresh_stories heals the big ones, and
the reader falls back to the average until it does. No backfill.

stories has 142,713 rows on production and merge.py's `WHERE anchor_event_id`
seq-scans it per record merge (50 ms); story_merge.py follows merged_into.
"""

from collections.abc import Sequence

from alembic import op

from common.config import get_settings

revision: str = "71405fdc1fd5"
down_revision: str | None = "b25acba8cf37"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

INDEXES = {"ix_stories_anchor_event": "anchor_event_id", "ix_stories_merged_into": "merged_into"}


def upgrade() -> None:
    # ADD COLUMN waits for ACCESS EXCLUSIVE behind open transactions on stories:
    # fail fast rather than queue every reader behind it.
    op.execute("SET LOCAL lock_timeout = '5s'")
    # Nullable, no default: catalog-only, no table rewrite. IF NOT EXISTS: a re-run
    # after a failed index build below (which commits nothing back) finds it made.
    op.execute(f"ALTER TABLE stories ADD COLUMN IF NOT EXISTS gist_sum vector({get_settings().prism_embed_dim})")
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction, and correlation holds
        # one across a model call: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the builds, then back.
        op.execute("SET lock_timeout = 0")
        for name, column in INDEXES.items():
            # A failed build leaves an INVALID index that IF NOT EXISTS would keep.
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
            op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {name} ON stories ({column})")
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name in INDEXES:
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
    op.drop_column("stories", "gist_sum")
