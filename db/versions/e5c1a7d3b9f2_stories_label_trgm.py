"""trigram index on stories.label so search can match a story by its own name

Revision ID: e5c1a7d3b9f2
Revises: 7c41d2a9e5f0
Create Date: 2026-12-14 00:00:00.000000

`/api/v1/search` now also lists the stories whose label holds the phrase
(`stories.label ILIKE '%q%'`, T-037 phase 2). Same reasoning as c8a3f5d21b74 and
d4b7e2a9c1f3: a leading wildcard needs trigrams, not a btree. 149,490 rows on
production (2026-12-14) and a label is a short line, so a plain CREATE INDEX
finishes well within the deploy's healthcheck window, as those two did.
"""
from collections.abc import Sequence

from alembic import op

revision: str = 'e5c1a7d3b9f2'
down_revision: str | None = '7c41d2a9e5f0'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.execute("CREATE INDEX IF NOT EXISTS ix_stories_label_trgm ON stories USING gin (label gin_trgm_ops)")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_stories_label_trgm")
