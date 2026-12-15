"""label_answers: the work answers of /label, without who gave them

Revision ID: 7c1e5a90b4d2
Revises: 9e4b2c7a1f05
Create Date: 2026-12-15 00:00:00.000000

The read-only role (prism_ro) reads pipeline tables only; labelling is people's
data and stays out of it. The quality loop (T-019) still has to join labels to
the verdicts they check, so this view is what it may read: work batches only
(never a qualification test or practice round, which grade a person), each
answer with its task's payload and an opaque labeller reference (the invite id)
so two labellers can be told apart for agreement, `machine` for the model
labeller's answers, and no name, email or `ms_spent` (`answered_at` stays, so the
latest answer wins; it shows the pace of an opaque reference, not of a person). Hidden check tasks (an expected answer set) are left out:
they grade a person and are not independent labels; so are the answers of a
revoked invite. A batch is named by md5 of its key, never the key: for a
self-join batch the key is the link that lets anyone answer. The view runs with its
owner's rights on purpose, so the role needs no grant on the tables under it;
security_barrier keeps a caller's WHERE from running before the view's own.
The grant is a line in the ops role script (READABLE), not this migration:
prism_ro does not exist in CI.
"""
from collections.abc import Sequence

from alembic import op

revision: str = '7c1e5a90b4d2'
down_revision: str | None = '9e4b2c7a1f05'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The model labeller's account is the one address on this domain (2026-10-01).
MACHINE_DOMAIN = "@labeller.invalid"


def upgrade() -> None:
    op.execute(
        f"""
        CREATE VIEW label_answers WITH (security_barrier) AS
        SELECT md5(b.key) AS batch_ref, b.kind AS batch_kind, t.id AS task_id, t.position,
               t.seed_event_id, t.payload, r.invite_id AS labeller_ref,
               COALESCE(lower(u.email) LIKE '%{MACHINE_DOMAIN}', false) AS machine,
               r.selected, r.unsure, r.skipped, r.created_at AS answered_at
        FROM label_responses r
        JOIN label_tasks t ON t.id = r.task_id
        JOIN label_batches b ON b.id = t.batch_id
        LEFT JOIN label_invites i ON i.id = r.invite_id
        LEFT JOIN users u ON u.id = i.user_id
        WHERE b.purpose = 'work' AND t.expected IS NULL AND NOT COALESCE(i.revoked, false)
        """
    )


def downgrade() -> None:
    op.execute("DROP VIEW label_answers")
