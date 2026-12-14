"""push_devices: where a reader is told (T-036-b)

Revision ID: b3e8f1c27a64
Revises: d5f3de745023
Create Date: 2026-12-14 00:00:00.000000

One row a push subscription. `token` is the Web Push endpoint (an Expo token for the app,
T-073), unique per channel: a browser is one row however often it registers, and it belongs
to the reader that registered it last (api/routes/me.register_device), so a shared browser
that signs out stops being told the account's alerts. `tz` and `lang` are NULL when the
browser did not say: the tick falls back to the account, then IST/English. A device reader's
rows move to the account at sign-in (me._absorb_device); the account's delete cascades.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "b3e8f1c27a64"
down_revision: str | None = "d5f3de745023"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE push_devices (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            reader_id uuid NOT NULL REFERENCES readers (id) ON DELETE CASCADE,
            channel text NOT NULL CHECK (channel IN ('webpush', 'expo')),
            token text NOT NULL,
            keys jsonb,
            lang text,
            tz text,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (channel, token)
        )
        """
    )
    # The cap's trim and the tick's "newest device" both read a reader's devices newest first.
    op.execute("CREATE INDEX ix_push_devices_reader ON push_devices (reader_id, updated_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE push_devices")
