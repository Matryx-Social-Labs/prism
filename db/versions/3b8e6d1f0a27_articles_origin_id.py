"""articles.origin_id: the root article whose text this one copies (T-014)

Revision ID: 3b8e6d1f0a27
Revises: 7c1e5a90b4d2
Create Date: 2026-12-16 00:00:00.000000

A star, never a chain: a copy points at a root, and a root's origin_id is NULL.
Written once, at insert. A deleted root frees its copies (SET NULL), and the
partial index lets that SET NULL find them without scanning articles. The
fetched_at index serves origin detection's 48 h candidate window.
CONCURRENTLY so enrichment keeps writing during the build.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "3b8e6d1f0a27"
down_revision: str | None = "7c1e5a90b4d2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


INDEXES = {
    "ix_articles_origin_id": "articles (origin_id) WHERE origin_id IS NOT NULL",
    # find_candidates' 48 h window (enrichment/origin.py): without it, a scan of every article.
    "ix_articles_fetched_at": "articles (fetched_at)",
}
CONSTRAINTS = {
    "fk_articles_origin_id": "FOREIGN KEY (origin_id) REFERENCES articles (id) ON DELETE SET NULL",
    "ck_articles_origin_not_self": "CHECK (origin_id <> id)",
}


def upgrade() -> None:
    # Re-runnable: a failed concurrent build below leaves the column and constraints committed.
    op.execute("ALTER TABLE articles ADD COLUMN IF NOT EXISTS origin_id uuid")
    for name, definition in CONSTRAINTS.items():
        # NOT VALID: the lock is held only for the catalogue change, not for a scan of articles.
        op.execute(
            f"""
            DO $$ BEGIN
              IF NOT EXISTS (SELECT FROM pg_constraint
                             WHERE conname = '{name}' AND conrelid = 'articles'::regclass) THEN
                ALTER TABLE articles ADD CONSTRAINT {name} {definition} NOT VALID;
              END IF;
            END $$
            """
        )
    with op.get_context().autocommit_block():
        # Committed first, so the scan runs under SHARE UPDATE EXCLUSIVE: writers go on. A no-op once valid.
        for name in CONSTRAINTS:
            op.execute(f"ALTER TABLE articles VALIDATE CONSTRAINT {name}")
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        for name, on in INDEXES.items():
            # A failed build leaves an INVALID index that IF NOT EXISTS would keep; a valid one is never rebuilt.
            if _invalid(name):
                op.execute(f"DROP INDEX CONCURRENTLY {name}")
            op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {name} ON {on}")
        op.execute("RESET lock_timeout")


def _invalid(index: str) -> bool:
    return bool(
        op.get_bind()
        .execute(
            sa.text(
                "SELECT NOT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
                "WHERE c.relname = :name AND i.indrelid = 'articles'::regclass"
            ),
            {"name": index},
        )
        .scalar()
    )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name in INDEXES:
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
    op.drop_column("articles", "origin_id")
