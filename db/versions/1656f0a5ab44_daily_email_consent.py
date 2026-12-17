"""daily email: its consent record, and notification_log learns 'edition_email' and 'failed' (T-036-b)

Revision ID: 1656f0a5ab44
Revises: c3f7b5364927
Create Date: 2026-12-17 00:00:00.000000

The daily email is opt-in like the weekly digest (common/weekly_digest.KINDS): when it
was turned on and, once withdrawn, when. Its sends are logged as kind 'edition_email',
and a send that failed keeps its row as status 'failed' so it is retried a bounded number
of times. Each CHECK is replaced inside this one transaction: the new one is added NOT
VALID and validated before the old is dropped, so the table is never unconstrained.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "1656f0a5ab44"
down_revision: str | None = "c3f7b5364927"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KIND = ("follow", "edition", "digest")
STATUS = ("dry_run", "sent", "held", "skipped")


def _replace_check(column: str, values: Sequence[str]) -> None:
    name = f"notification_log_{column}_check"
    allowed = ", ".join(f"'{v}'" for v in values)
    op.execute(f"ALTER TABLE notification_log ADD CONSTRAINT {name}_new CHECK ({column} IN ({allowed})) NOT VALID")
    op.execute(f"ALTER TABLE notification_log VALIDATE CONSTRAINT {name}_new")
    op.execute(f"ALTER TABLE notification_log DROP CONSTRAINT {name}")
    op.execute(f"ALTER TABLE notification_log RENAME CONSTRAINT {name}_new TO {name}")


def upgrade() -> None:
    op.execute("ALTER TABLE users ADD COLUMN daily_email_opted_in_at timestamptz, "
               "ADD COLUMN daily_email_unsubscribed_at timestamptz")
    _replace_check("kind", (*KIND, "edition_email"))
    _replace_check("status", (*STATUS, "failed"))


def downgrade() -> None:
    # The old checks cannot hold these rows; they are a log of the daily email, which goes with this revision.
    op.execute("DELETE FROM notification_log WHERE kind = 'edition_email' OR status = 'failed'")
    _replace_check("status", STATUS)
    _replace_check("kind", KIND)
    op.execute("ALTER TABLE users DROP COLUMN daily_email_unsubscribed_at, DROP COLUMN daily_email_opted_in_at")
