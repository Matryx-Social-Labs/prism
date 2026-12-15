"""drop the watchlist table — follows holds every reader's tickers and sectors

Revision ID: 3a7538dd9a80
Revises: 5244cd8126b5
Create Date: 2026-12-14 00:00:00.000000

aca68aec92c6 (T-035) copied every ticker and sector row into follows and rewired
/api/v1/watchlist onto follows; the table has been a frozen snapshot since, read and
written by nothing. Its user_id has no ON DELETE CASCADE, so a leftover row blocked
deleting that account (T-057). Dropped only after the nightly backup was confirmed
(T-035-b). The upgrade refuses, and changes nothing, while any row's account has no
reader: such a watch never reached follows. The downgrade recreates the table empty:
the rows live in follows.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = '3a7538dd9a80'
down_revision: str | None = '5244cd8126b5'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


UNCOPIED = sa.text(
    "SELECT count(*) FROM watchlist w"
    " WHERE NOT EXISTS (SELECT 1 FROM readers r WHERE r.user_id = w.user_id)"
)


def upgrade() -> None:
    uncopied = op.get_bind().execute(UNCOPIED).scalar_one()
    if uncopied:
        raise RuntimeError(f"{uncopied} watchlist rows belong to an account with no reader; not dropped")
    op.drop_table("watchlist")


def downgrade() -> None:
    op.create_table(
        "watchlist",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("user_id", "kind", "value", name="uq_watchlist_user_kind_value"),
    )
    op.create_index("ix_watchlist_user_id", "watchlist", ["user_id"])
