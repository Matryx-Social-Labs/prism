"""article_chunks: drop the HNSW index on embedding that nothing reads

Revision ID: 5244cd8126b5
Revises: 71405fdc1fd5
Create Date: 2026-12-11 00:00:00.000000

ix_article_chunks_embedding_hnsw was 3,749 MB with idx_scan 0 on production
(2026-12-11, stats never reset). Ask (agent/rag.py), the only distance-ordered
read of chunks, filters to one event's or story's articles and reaches chunks by
uq_article_chunks_article_idx; EXPLAIN on production never names this index. It
was only written: every chunk insert walked the graph and pushed pages readers
need out of a 6 GB container's file cache. An index is not stored data: the
downgrade rebuilds it from article_chunks.embedding.

Upgrade lock_timeout 30 s: DROP CONCURRENTLY waits for every transaction holding
a lock on article_chunks (a nightly pg_dump, a stuck worker transaction). Unbounded,
the API container would not start for as long as that lasts. Bounded, a failed wait
fails the deploy fast, the old release keeps serving, and the next deploy finishes
the drop: IF EXISTS drops an INVALID leftover too. The downgrade is a CREATE, so it
keeps lock_timeout 0 (db/README.md). statement_timeout 0 in both: the migration role
has none today, and the serial rebuild of ~955k vectors outlasts any limit.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "5244cd8126b5"
down_revision: str | None = "71405fdc1fd5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("SET lock_timeout = '30s'")
        op.execute("SET statement_timeout = 0")
        # IF EXISTS also drops an INVALID leftover of an interrupted run.
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_article_chunks_embedding_hnsw")
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")


def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("SET lock_timeout = 0")
        op.execute("SET statement_timeout = 0")
        # Serial: a parallel HNSW build needs shared memory (f7d3b9c2e481).
        op.execute("SET max_parallel_maintenance_workers = 0")
        # Drop first: an interrupted build leaves an INVALID index that IF NOT EXISTS would skip for good.
        op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_article_chunks_embedding_hnsw")
        # Production's definition (pg_indexes, 2026-12-11): pgvector defaults m 16, ef_construction 64.
        op.execute(
            "CREATE INDEX CONCURRENTLY ix_article_chunks_embedding_hnsw "
            "ON article_chunks USING hnsw (embedding vector_cosine_ops)"
        )
        op.execute("RESET max_parallel_maintenance_workers")
        op.execute("RESET statement_timeout")
        op.execute("RESET lock_timeout")
