"""articles.origin_id: the root article whose text this one copies (T-014)

Revision ID: 3b8e6d1f0a27
Revises: 7c1e5a90b4d2
Create Date: 2026-12-16 00:00:00.000000

A star, never a chain: a copy points at a root, and a root's origin_id is NULL.
Written once, at insert. A deleted root frees its copies (SET NULL), and the
partial index lets that SET NULL find them without scanning articles.
CONCURRENTLY so enrichment keeps writing during the build.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "3b8e6d1f0a27"
down_revision: str | None = "7c1e5a90b4d2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("origin_id", sa.UUID(), nullable=True))
    op.create_foreign_key(
        "fk_articles_origin_id",
        "articles",
        "articles",
        ["origin_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_check_constraint("ck_articles_origin_not_self", "articles", "origin_id <> id")
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        # A failed build leaves an INVALID index that IF NOT EXISTS would keep.
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_articles_origin_id")
        op.execute(
            "CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_articles_origin_id "
            "ON articles (origin_id) WHERE origin_id IS NOT NULL"
        )
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_articles_origin_id")
    op.drop_column("articles", "origin_id")
