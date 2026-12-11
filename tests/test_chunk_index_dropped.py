"""article_chunks.embedding has no vector index (T-096-a).

Nothing orders chunks by distance across the table: Ask filters to one event's
or story's articles first and reaches chunks by article_id. The HNSW index was
3.7 GB, never scanned, and walked on every chunk insert. Skips without a database.
"""

import pytest
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from common.db import session_scope


@pytest.mark.asyncio(loop_scope="session")
async def test_migrations_leave_no_vector_index_on_article_chunks():
    try:
        async with session_scope() as s:
            table = (await s.execute(text("SELECT to_regclass('article_chunks')"))).scalar()
            rows = (
                (
                    await s.execute(
                        text(
                            "SELECT indexname FROM pg_indexes WHERE tablename = 'article_chunks' AND indexdef ILIKE '%hnsw%'"
                        )
                    )
                )
                .scalars()
                .all()
            )
    except (OperationalError, OSError):
        pytest.skip("no database")
    assert table is not None, "article_chunks is missing: the database is not migrated"
    assert rows == []
