"""reads and profile: what an account has read, and its reading preferences, live on the server

Revision ID: b2e71930734c
Revises: aca68aec92c6
Create Date: 2026-12-12 00:00:00.000000

T-035 phase 2a. A read mark is one row per (account, story): when the reader last
opened the story and the newest development they saw, so the story can say what is
new since. Reading history is personal data: it is kept only with consent
(`users.reads_consented_at`) and only for common.readers.READS_RETENTION_DAYS after
the last open; the worker purges older marks daily. A story absorbed into another
moves its marks (correlation/stories.py).

The profile fields the web kept in the browser (muted subjects, interests, lens,
scope, edition time) become nullable columns on users. A partial index lets the
daily purge find signed-out device readers nobody wrote to for a year. Seeds nothing.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "b2e71930734c"
down_revision: str | None = "aca68aec92c6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PROFILE = (
    ("reads_consented_at", sa.DateTime(timezone=True)),
    ("muted_subjects", postgresql.ARRAY(sa.Text())),
    ("interests", postgresql.ARRAY(sa.Text())),
    ("lens", sa.Text()),
    ("scope", sa.Text()),
    ("edition_time", sa.Time()),
)


def upgrade() -> None:
    op.create_table(
        "reads",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"),
                  primary_key=True),
        sa.Column("story_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stories.id", ondelete="CASCADE"),
                  primary_key=True),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        # Informational, deliberately without a foreign key: ON DELETE SET NULL would
        # scan reads on every record delete.
        sa.Column("last_seen_development_id", postgresql.UUID(as_uuid=True)),
    )
    op.create_index("ix_reads_story", "reads", ["story_id"])  # the story-merge move and the cascade
    op.create_index("ix_reads_last_seen", "reads", ["last_seen_at"])  # the retention purge
    for name, type_ in PROFILE:
        op.add_column("users", sa.Column(name, type_))
    op.create_index("ix_readers_idle_device", "readers", ["last_seen_at"],
                    postgresql_where=sa.text("user_id IS NULL"))


def downgrade() -> None:
    """Drops the read marks and the profile columns, and every value in them."""
    op.drop_index("ix_readers_idle_device", table_name="readers")
    for name, _ in reversed(PROFILE):
        op.drop_column("users", name)
    op.drop_table("reads")
