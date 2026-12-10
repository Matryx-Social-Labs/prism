"""users.apple_sub: the Sign in with Apple subject

Revision ID: e56d10a8ab6c
Revises: d5f3de745023
Create Date: 2026-12-11 00:00:00.000000

Apple's stable per-app user id (the id token's `sub`), so a returning Apple
sign-in finds its account even when Apple relays a private email. Nullable,
unique. The column arrives all NULL and users is small, so the inline unique
index builds in moments; CONCURRENTLY (kept for articles-sized tables) is not
needed, and a constraint is what the model can mirror.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "e56d10a8ab6c"
down_revision: str | None = "d5f3de745023"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Every signed-in request reads users: fail fast rather than queue them behind the ALTER.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("ALTER TABLE users ADD COLUMN apple_sub text CONSTRAINT uq_users_apple_sub UNIQUE")


def downgrade() -> None:
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("ALTER TABLE users DROP COLUMN apple_sub")
