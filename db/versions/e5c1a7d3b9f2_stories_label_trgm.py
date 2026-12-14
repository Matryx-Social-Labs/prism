"""trigram index on stories.label so search can match a story by its own name

Revision ID: e5c1a7d3b9f2
Revises: 7c41d2a9e5f0
Create Date: 2026-12-14 00:00:00.000000

`/api/v1/search` now also lists the stories whose label holds the phrase
(`stories.label ILIKE '%q%'`, T-037 phase 2). Same reasoning as c8a3f5d21b74 and
d4b7e2a9c1f3: a leading wildcard needs trigrams, not a btree. 149,490 rows on
production (2026-12-14). Built CONCURRENTLY as 71405fdc1fd5 builds its stories
indexes: correlation holds transactions open on stories, and a plain CREATE INDEX
behind them fails the migration connection's 5 s lock_timeout.
"""
from collections.abc import Sequence

from alembic import op

revision: str = 'e5c1a7d3b9f2'
down_revision: str | None = '7c41d2a9e5f0'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


INDEX = "ix_stories_label_trgm"


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        # A failed build leaves an INVALID index that IF NOT EXISTS would keep.
        op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {INDEX}")
        op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {INDEX} ON stories USING gin (label gin_trgm_ops)")
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("SET lock_timeout = 0")
        op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {INDEX}")
        op.execute("RESET lock_timeout")
