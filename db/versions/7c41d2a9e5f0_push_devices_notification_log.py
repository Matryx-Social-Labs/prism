"""push_devices and notification_log: where a reader is told, and what they were told (T-036)

Revision ID: 7c41d2a9e5f0
Revises: 1458ef6957b3
Create Date: 2026-12-14 00:00:00.000000

A device belongs to a reader (an account or a signed-out browser), so it goes when the
reader goes; the senders that fill and read it come with T-036-b. notification_log holds one
row per READER per thing it was, or would have been, told: the caps are a reader's, whatever
devices it has, and `dedupe` makes a decision idempotent (one alert a record, one edition a day). No
foreign key on story_id or event_id: a merge or a delete must not scan this table, and
correlation/merge.py need not know it. Rows are purged after notify.run.LOG_RETENTION_DAYS.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "7c41d2a9e5f0"
down_revision: str | None = "1458ef6957b3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE push_devices (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            reader_id uuid NOT NULL REFERENCES readers (id) ON DELETE CASCADE,
            channel text NOT NULL CHECK (channel IN ('webpush', 'expo', 'email')),
            token text NOT NULL,
            keys jsonb,
            lang text NOT NULL DEFAULT 'en',
            tz text NOT NULL DEFAULT 'Asia/Kolkata',
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (channel, token)
        )
        """
    )
    op.execute("CREATE INDEX ix_push_devices_reader ON push_devices (reader_id)")
    op.execute(
        """
        CREATE TABLE notification_log (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            reader_id uuid NOT NULL REFERENCES readers (id) ON DELETE CASCADE,
            kind text NOT NULL CHECK (kind IN ('follow', 'edition', 'digest')),
            dedupe text NOT NULL,
            local_date date NOT NULL,
            status text NOT NULL CHECK (status IN ('dry_run', 'held', 'skipped')),
            story_id uuid,
            event_id uuid,
            payload jsonb,
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (reader_id, dedupe)
        )
        """
    )
    op.execute("CREATE INDEX ix_notification_log_created ON notification_log (created_at)")


def downgrade() -> None:
    op.execute("DROP TABLE notification_log")
    op.execute("DROP TABLE push_devices")
