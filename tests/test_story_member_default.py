"""A story written without `member_event_ids` stores an empty list (T-028 phase 1): the
default lands before any writer stops naming the column."""

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from common.db import get_session_factory

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_a_story_inserted_without_its_member_list_reads_back_an_empty_list():
    session = get_session_factory()()
    try:
        try:
            await session.execute(text("SELECT 1"))
        except (OperationalError, OSError):  # unreachable only; PRISM_REQUIRE_DB fails "no database"
            pytest.skip("no database")
        sid = uuid.uuid4()
        await session.execute(text("INSERT INTO stories (id, slug, label, \"cast\") VALUES (:i, :s, 'x', '[]'::jsonb)"),
                              {"i": str(sid), "s": f"default-{sid.hex[:12]}"})

        members = (await session.execute(text("SELECT member_event_ids FROM stories WHERE id = :i"),
                                         {"i": str(sid)})).scalar_one()

        assert members == []
    finally:
        await session.rollback()
        await session.close()
