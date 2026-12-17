"""/healthz freshness reads indexes, not whole tables (T-091-b)

Revision ID: c5a89f55cbb7
Revises: 72a5d08d9acb
Create Date: 2026-12-17 00:00:00.000000

common/freshness.py ran about once a minute per process and walked raw_items three
times (plus once for max(observed_at)), articles and event_memberships whole. These
serve its window, its oldest-pending ages and its two all-time anti-joins as index or
index-only scans (the anti-joins' partial/covering indexes are a few MB each).

CONCURRENTLY so ingestion keeps writing during the build, with lock_timeout off around it
(db/README.md): a timeout part-way leaves an INVALID index, dropped and rebuilt on a re-run.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c5a89f55cbb7"
down_revision: str | None = "72a5d08d9acb"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


INDEXES = {
    # The window (observed_at >= now() - window) and max(observed_at), a backward scan.
    "ix_raw_items_observed_at": "raw_items (observed_at)",
    # Oldest classification pending: the first entry, or none.
    "ix_raw_items_pending_observed_at": "raw_items (observed_at) WHERE relevance = 'pending'",
    # Oldest enrichment pending: relevant items anti-joined to uq_articles_raw_item, index-only.
    # Clock first, so the scan meets the heap (visibility map) in order: led by the uuid, it
    # re-read a visibility-map page for most entries (bench: 124k buffer hits, not 830).
    "ix_raw_items_relevant_classified_at": (
        "raw_items (classified_at, id) WHERE relevance = 'relevant' AND classified_at IS NOT NULL"
    ),
    # Oldest correlation pending: articles anti-joined to uq_event_memberships_article, index-only.
    "ix_articles_fetched_at_covering": "articles (fetched_at) INCLUDE (id, raw_item_id)",
}


def upgrade() -> None:
    with op.get_context().autocommit_block():
        # CONCURRENTLY waits out every older transaction: the connection's lock_timeout
        # (migration_connect_args) would fail it. Off for the build, then back.
        op.execute("SET lock_timeout = 0")
        op.execute(
            "SET statement_timeout = 0"
        )  # nor may a role's statement timeout cancel the build
        for name, on in INDEXES.items():
            # A failed build leaves an INVALID index that IF NOT EXISTS would keep; a valid one is never rebuilt.
            if _invalid(name):
                op.execute(f"DROP INDEX CONCURRENTLY {name}")
            op.execute(f"CREATE INDEX CONCURRENTLY IF NOT EXISTS {name} ON {on}")
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")


def _invalid(index: str) -> bool:
    return bool(
        op.get_bind()
        .execute(
            sa.text(
                "SELECT NOT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
                "WHERE c.relname = :name AND c.relnamespace = 'public'::regnamespace"
            ),
            {"name": index},
        )
        .scalar()
    )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name in INDEXES:
            op.execute(f"DROP INDEX CONCURRENTLY IF EXISTS {name}")
