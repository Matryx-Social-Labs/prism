"""repair_journal — what a repair tool's --apply changed, kept where a revert can find it

Revision ID: b41d7e2c9f63
Revises: b4e1f7a92c05
Create Date: 2026-12-15 00:00:00.000000

tools/repair_attaches journalled each move to a file beside the tool. On the
worker that file is in a container every deploy throws away, so a revert
depended on copying it out in time (T-063). A row here is written in the move's
own transaction: the journal holds exactly the moves that committed, and lasts
as long as the database does. Additive: one new, empty table.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = 'b41d7e2c9f63'
down_revision: str | None = 'b4e1f7a92c05'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "repair_journal",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("tool", sa.Text(), nullable=False),
        sa.Column("run", sa.Text(), nullable=False),
        sa.Column("entry", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_repair_journal_tool_run", "repair_journal", ["tool", "run", "id"])


def downgrade() -> None:
    if op.get_bind().execute(sa.text("SELECT count(*) FROM repair_journal")).scalar_one():
        raise RuntimeError("repair_journal holds the only record a revert can run from; not dropped")
    op.drop_table("repair_journal")
