"""edition_overrides: a founder's pin or remove of a record in a day's edition

Revision ID: 1458ef6957b3
Revises: 4a8095046378
Create Date: 2026-12-14 00:00:00.000000

T-038 phase 3. One row per day and record, for every language (D-02: the same records
in each). correlation/edition.select applies them: a removed record is dropped, a pinned
one leads. Who set it is also in admin_audit. Seeds nothing.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "1458ef6957b3"
down_revision: str | None = "4a8095046378"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE edition_overrides (
            date date NOT NULL,
            event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
            action text NOT NULL CHECK (action IN ('pin', 'remove')),
            actor text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (date, event_id)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE edition_overrides")
