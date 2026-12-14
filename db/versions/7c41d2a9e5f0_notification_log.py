"""notification_log: what each reader was, or would have been, told (T-036)

Revision ID: 7c41d2a9e5f0
Revises: 1458ef6957b3
Create Date: 2026-12-14 00:00:00.000000

One row per READER per thing it was told: the caps are a reader's, whatever devices it
has (the devices and their senders come with T-036-b). `dedupe` makes a decision
idempotent: one alert a record, one edition a day, one digest a morning. No foreign key
on story_id or event_id: a merge or a delete must not scan this table, and
correlation/merge.py need not know it. A signed-in browser's rows move to the account
(api/routes/me._absorb_device). Rows are purged after notify.run.LOG_RETENTION_DAYS.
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
        CREATE TABLE notification_log (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            reader_id uuid NOT NULL REFERENCES readers (id) ON DELETE CASCADE,
            kind text NOT NULL CHECK (kind IN ('follow', 'edition', 'digest')),
            dedupe text NOT NULL,
            local_date date NOT NULL,
            -- 'sent' is T-036-b's; named now, while the table is empty, so adding it takes no lock
            status text NOT NULL CHECK (status IN ('dry_run', 'sent', 'held', 'skipped')),
            story_id uuid,
            event_id uuid,
            payload jsonb,
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (reader_id, dedupe)
        )
        """
    )
    op.execute("CREATE INDEX ix_notification_log_created ON notification_log (created_at)")
    # The tick's digest pass reads only held rows and each reader's last digest.
    op.execute("CREATE INDEX ix_notification_log_held ON notification_log (reader_id, created_at) "
               "WHERE status = 'held'")
    op.execute("CREATE INDEX ix_notification_log_digest ON notification_log (reader_id, created_at) "
               "WHERE kind = 'digest'")


def downgrade() -> None:
    op.execute("DROP TABLE notification_log")
