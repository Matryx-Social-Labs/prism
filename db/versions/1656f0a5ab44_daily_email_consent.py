"""daily email: its consent record, and notification_log learns 'edition_email', 'sending' and 'failed' (T-036-b)

Revision ID: 1656f0a5ab44
Revises: c3f7b5364927
Create Date: 2026-12-17 00:00:00.000000

The daily email is opt-in like the weekly digest (common/weekly_digest.KINDS): when it
was turned on and, once withdrawn, when. Its sends are logged as kind 'edition_email',
claimed as 'sending' until the provider answers; a send that failed keeps its row as status
'failed' so it is retried a bounded number of times. Each CHECK is swapped in the migration's
transaction (the new one added NOT VALID, so it holds for every new row, then the old dropped)
and validated after it commits, so the scan does not hold the table's lock.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "1656f0a5ab44"
down_revision: str | None = "c3f7b5364927"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KIND = ("follow", "edition", "digest")
STATUS = ("dry_run", "sent", "held", "skipped")


def _swap_check(column: str, values: Sequence[str]) -> None:
    name = f"notification_log_{column}_check"
    allowed = ", ".join(f"'{v}'" for v in values)
    op.execute(f"ALTER TABLE notification_log ADD CONSTRAINT {name}_new CHECK ({column} IN ({allowed})) NOT VALID")
    op.execute(f"ALTER TABLE notification_log DROP CONSTRAINT {name}")
    op.execute(f"ALTER TABLE notification_log RENAME CONSTRAINT {name}_new TO {name}")


def _validate() -> None:
    with op.get_context().autocommit_block():
        # Committed first, so the scan runs under SHARE UPDATE EXCLUSIVE: writers go on. A no-op once valid.
        for column in ("kind", "status"):
            op.execute(f"ALTER TABLE notification_log VALIDATE CONSTRAINT notification_log_{column}_check")


def upgrade() -> None:
    # Re-runnable: a VALIDATE that failed after the commit leaves the columns and the swapped checks; the
    # swap below then adds the definition again as _new, drops the one in place and renames.
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_email_opted_in_at timestamptz, "
               "ADD COLUMN IF NOT EXISTS daily_email_unsubscribed_at timestamptz")
    _swap_check("kind", (*KIND, "edition_email"))
    _swap_check("status", (*STATUS, "sending", "failed"))
    _validate()


def downgrade() -> None:
    # No row of these may be written between the delete and the old checks.
    op.execute("LOCK TABLE notification_log IN ACCESS EXCLUSIVE MODE")
    # The old checks cannot hold these rows; they are a log of the daily email, which goes with this revision.
    op.execute("DELETE FROM notification_log WHERE kind = 'edition_email' OR status IN ('sending', 'failed')")
    _swap_check("status", STATUS)
    _swap_check("kind", KIND)
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS daily_email_unsubscribed_at, "
               "DROP COLUMN IF EXISTS daily_email_opted_in_at")
    _validate()
