"""partial index on stories.pinned_until so the /trending list's pin clause is indexed

Revision ID: a3c9e1f47b20
Revises: c5a89f55cbb7
Create Date: 2026-12-17 00:00:00.000000

The listed rule (common/stories.listed_sql) is `status = 'active' OR <pinned while the pin
holds>`. With only ix_stories_status_velocity, an OR whose second arm no index serves is a seq
scan of every story: on production 152,391 rows walked per /trending request to list 3 active
ones (T-091-c, 2026-12-17). This index serves the pin arm, so the OR becomes a BitmapOr. Only
pinned rows are in it (a handful). Built CONCURRENTLY as e5c1a7d3b9f2 builds its stories index:
correlation holds transactions open on stories, and a plain CREATE INDEX behind them fails the
migration connection's 5 s lock_timeout.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a3c9e1f47b20"
down_revision: str | None = "c5a89f55cbb7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


INDEX = "ix_stories_pinned_until"


def upgrade() -> None:
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        op.execute(
            "SET statement_timeout = 0"
        )  # nor may a role's statement timeout cancel the wait
        # A failed build leaves an INVALID index that IF NOT EXISTS would keep; a valid one is never rebuilt.
        if _invalid(INDEX):
            op.execute(f"DROP INDEX CONCURRENTLY {INDEX}")
        op.execute(
            f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {INDEX} ON stories (pinned_until) "
            "WHERE pinned_until IS NOT NULL"
        )
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")


def _invalid(index: str) -> bool:
    return bool(
        op.get_bind()
        .execute(
            sa.text(
                "SELECT NOT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
                "WHERE c.relname = :name AND c.relnamespace = 'public'::regnamespace"
            ),
            {"name": index},
        )
        .scalar()
    )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")
        op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {INDEX}")
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")
