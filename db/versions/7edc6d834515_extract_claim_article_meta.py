"""raw_items.extract_claimed_at and articles.meta

Revision ID: 7edc6d834515
Revises: c4a7e2b9d136
Create Date: 2026-12-04 00:00:00.000000

extract_claimed_at is the lease an enrichment delivery takes before it pays for
an extraction, so a twin delivery of the same item cannot buy a second one
(enrichment/consumer.py). articles.meta is what the fetched page says about
itself (enrichment/fulltext.py). Both nullable without a default: metadata-only.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "7edc6d834515"
down_revision: str | None = "c4a7e2b9d136"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("raw_items", sa.Column("extract_claimed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("articles", sa.Column("meta", postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("articles", "meta")
    op.drop_column("raw_items", "extract_claimed_at")
