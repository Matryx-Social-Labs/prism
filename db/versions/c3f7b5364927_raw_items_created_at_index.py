"""raw_items.created_at index: the placeholder block-list's 14-day window (T-096-k)

Revision ID: c3f7b5364927
Revises: 3b8e6d1f0a27
Create Date: 2026-12-17 00:00:00.000000

CONCURRENTLY so ingestion keeps writing during the build.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c3f7b5364927"
down_revision: str | None = "3b8e6d1f0a27"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


INDEXES = {
    # placeholders()' 14-day window (common/images.py): without it, two scans of every raw item.
    "ix_raw_items_created_at": "raw_items (created_at)",
}


def upgrade() -> None:
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")  # nor may a role's statement timeout cancel the build
        for name, on in INDEXES.items():
            # A failed build leaves an INVALID index that IF NOT EXISTS would keep; a valid one is never rebuilt.
            if _invalid(name):
                op.execute(f"DROP INDEX CONCURRENTLY {name}")
            op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {name} ON {on}")
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")


def _invalid(index: str) -> bool:
    return bool(
        op.get_bind()
        .execute(
            sa.text(
                "SELECT NOT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
                "WHERE c.relname = :name AND i.indrelid = 'raw_items'::regclass"
            ),
            {"name": index},
        )
        .scalar()
    )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name in INDEXES:
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
