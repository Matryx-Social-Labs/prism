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


def upgrade() -> None:
    # Re-runnable: a failed concurrent build below leaves the column and constraints committed.
    op.execute("ALTER TABLE articles ADD COLUMN IF NOT EXISTS origin_id uuid")
    op.execute(
        """
        DO $$ BEGIN
          IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname = 'fk_articles_origin_id') THEN
            ALTER TABLE articles ADD CONSTRAINT fk_articles_origin_id
              FOREIGN KEY (origin_id) REFERENCES articles (id) ON DELETE SET NULL;
          END IF;
          IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname = 'ck_articles_origin_not_self') THEN
            ALTER TABLE articles ADD CONSTRAINT ck_articles_origin_not_self CHECK (origin_id <> id);
          END IF;
        END $$
        """
    )
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        for name, on in INDEXES.items():
            # A failed build leaves an INVALID index that IF NOT EXISTS would keep.
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
            op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {name} ON {on}")
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name in INDEXES:
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
    op.drop_column("articles", "origin_id")
