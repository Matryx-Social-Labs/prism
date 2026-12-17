"""readers and follows: what a reader follows lives on the server, for an account or a signed-out device

Revision ID: aca68aec92c6
Revises: d9fa96a99d12
Create Date: 2026-12-12 00:00:00.000000

T-035 phase 1. A reader is one account (`user_id`) or one signed-out browser
(`token_hash`, the sha256 of the HttpOnly `prism_reader` cookie the API issued);
exactly one of the two is set. A follow is one row per (reader, kind, value).

`watchlist` is copied into follows (a reader per user that has rows) and left in
place as a frozen snapshot: no table is dropped without a founder-confirmed
backup. Its routes move onto follows in the same pull request. Dropping it is
T-035-b (3a7538dd9a80). The downgrade drops only the two new tables.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "aca68aec92c6"
down_revision: str | None = "d9fa96a99d12"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KINDS = ("story", "entity", "subject", "state", "ticker", "sector")


def upgrade() -> None:
    op.create_table(
        "readers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), unique=True),
        sa.Column("token_hash", sa.Text(), unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("(user_id IS NULL) <> (token_hash IS NULL)", name="ck_readers_account_or_device"),
    )
    op.create_table(
        "follows",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("reader_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("readers.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("alerts", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("reader_id", "kind", "value", name="uq_follows_reader_kind_value"),
        sa.CheckConstraint(f"kind IN {KINDS}", name="ck_follows_kind"),
    )
    op.create_index("ix_follows_kind_value", "follows", ["kind", "value"])
    # Only the watchlist's two kinds, in the form the routes store; two rows that normalise
    # alike become one (ON CONFLICT DO NOTHING).
    op.execute("INSERT INTO readers (user_id) SELECT DISTINCT user_id FROM watchlist WHERE kind IN ('ticker', 'sector')")
    op.execute(
        "INSERT INTO follows (reader_id, kind, value, created_at) "
        "SELECT r.id, w.kind, CASE w.kind WHEN 'ticker' THEN upper(btrim(w.value)) ELSE lower(btrim(w.value)) END, "
        "w.created_at FROM watchlist w JOIN readers r ON r.user_id = w.user_id "
        "WHERE w.kind IN ('ticker', 'sector') "
        "ON CONFLICT DO NOTHING"
    )


def downgrade() -> None:
    """Drops readers and follows, so it discards every follow. The watchlist snapshot no
    longer survives: 3a7538dd9a80 dropped it and its downgrade recreates the table empty."""
    op.drop_table("follows")
    op.drop_table("readers")
