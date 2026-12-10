"""auth_tokens: the emailed sign-in code and its guess count

Revision ID: d5f3de745023
Revises: a5467f2955ed
Create Date: 2026-12-11 00:00:00.000000

A magic-link request now also carries a 6-digit code (a phone app cannot open
the link), stored on the same row as an HMAC, so spending either spends both.
`attempts` counts guesses against it. code_hash is nullable with no default and
attempts' default is a constant, so both ADDs are catalog-only.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "d5f3de745023"
down_revision: str | None = "a5467f2955ed"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Every sign-in touches auth_tokens: fail fast rather than queue them behind the ALTER.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("ALTER TABLE auth_tokens ADD COLUMN code_hash text, ADD COLUMN attempts integer NOT NULL DEFAULT 0")


def downgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("ALTER TABLE auth_tokens DROP COLUMN code_hash, DROP COLUMN attempts")
