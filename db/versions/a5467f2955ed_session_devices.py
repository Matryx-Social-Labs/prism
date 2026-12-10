"""sessions: the device a session was issued to, and when it was last seen

Revision ID: a5467f2955ed
Revises: b25acba8cf37
Create Date: 2026-12-11 00:00:00.000000

A native app signs in once per device and keeps its session alive by use (a
sliding expiry), so a session row now says which device holds it and when it was
last seen; the reader lists and revokes them. All nullable, no default: web
cookie sessions leave them empty, and the ADDs are catalog-only.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "a5467f2955ed"
down_revision: str | None = "b25acba8cf37"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Every request reads sessions: fail fast rather than queue them behind the ALTER.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        "ALTER TABLE sessions ADD COLUMN device_id text, ADD COLUMN platform text, "
        "ADD COLUMN app_version text, ADD COLUMN last_seen_at timestamptz"
    )


def downgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        "ALTER TABLE sessions DROP COLUMN device_id, DROP COLUMN platform, "
        "DROP COLUMN app_version, DROP COLUMN last_seen_at"
    )
