"""editions: the day's few happenings, one stored document per language

Revision ID: 4a8095046378
Revises: b2e71930734c
Create Date: 2026-12-12 00:00:00.000000

T-038 phase 1. correlation/edition.py selects a day's 5-7 most corroborated records
and writes one finished document per language: the same for every reader of that
language, so it is stored, not assembled per request. `version` bumps only when the
body changes, so it can serve as the ETag. Seeds nothing.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "4a8095046378"
down_revision: str | None = "b2e71930734c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE editions (
            date date NOT NULL,
            lang text NOT NULL,
            version int NOT NULL,
            written_at timestamptz NOT NULL DEFAULT now(),
            body jsonb NOT NULL,
            PRIMARY KEY (date, lang)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE editions")
