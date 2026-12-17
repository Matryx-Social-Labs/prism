"""stories.member_event_ids defaults to an empty list (T-028 phase 1)

Revision ID: 72a5d08d9acb
Revises: 1656f0a5ab44
Create Date: 2026-12-17 00:00:00.000000

A judge-built story's members live in story_events; the JSON list is read only for
anchorless stories, and a later phase stops writing it. The column is NOT NULL, so a
writer that omits it needs this default first. The worker deploys apart from the API's
pre-deploy step (db/README.md), so the default must be running in the database before
any code omits the column: it ships here, a release ahead. A catalog-only change; the
lock is brief and under the migration lock_timeout.

Downgrade only after every writer that omits the column is rolled back: without the
default their INSERT fails the NOT NULL.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "72a5d08d9acb"
down_revision: str | None = "1656f0a5ab44"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE stories ALTER COLUMN member_event_ids SET DEFAULT '[]'::jsonb")


def downgrade() -> None:
    op.execute("ALTER TABLE stories ALTER COLUMN member_event_ids DROP DEFAULT")
