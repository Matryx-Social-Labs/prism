"""stories.summary

Revision ID: b3f1c9d27a40
Revises: 7edc6d834515
Create Date: 2026-12-10 00:00:00.000000

The inputs of a listed story's counts and its picked photos, written by
api/routes/trending.refresh_summaries on the worker's trending tick, so the
Stories list joins no member (T-007-b). Nullable, no backfill: a NULL row is
counted live until the first tick fills it.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "b3f1c9d27a40"
down_revision: str | None = "7edc6d834515"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("stories", sa.Column("summary", postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("stories", "summary")
