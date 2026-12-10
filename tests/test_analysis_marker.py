"""An analysed record carries `projection.analysed_members`, so a member that
joins between regen tiers does not buy the analysis again (T-004-b).

The "already analysed" test used to be "has perspectives rows". T-004-b stops
asking the model for perspectives, so the marker has to stand on its own; rows
written before it still count until the table goes (T-028).
"""

import json
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

import correlation.consumer as consumer
from common.db import session_scope
from correlation.briefs import persist_briefs
from correlation.schemas import EventAnalysis, LensBriefs, LensRead
from tests.test_projection_summary import _add_member, _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

BETWEEN_TIERS = 4  # not in consumer.REGEN_TIERS
assert BETWEEN_TIERS not in consumer.REGEN_TIERS


async def _no_call(**_):
    raise AssertionError("the analysis was bought again")


async def _record(projection: dict, members: int = BETWEEN_TIERS):
    src, eid, created = uuid.uuid4(), uuid.uuid4(), []
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, country) VALUES (:i, :s, 'Marker Test', 'rss', 'IN')"),
            {"i": str(src), "s": f"marker-{src.hex[:8]}"},
        )
        await s.execute(
            text("INSERT INTO events (id, title, summary, sector, projection, last_updated_at) "
                 "VALUES (:i, 'Marker record', 's', 'politics', CAST(:p AS jsonb), now())"),
            {"i": str(eid), "p": json.dumps(projection)},
        )
        for n in range(members):
            created.append(await _add_member(s, eid, title="Vote", summary="It passed.", source_id=src, minutes_ago=n))
    return eid, src, created


async def _drop(eid, src, created):
    async with session_scope() as s:
        await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": str(eid)})
        for raw_id, art_id in created:
            await s.execute(text("DELETE FROM enrichments WHERE article_id = :a"), {"a": str(art_id)})
            await s.execute(text("DELETE FROM articles WHERE id = :a"), {"a": str(art_id)})
            await s.execute(text("DELETE FROM raw_items WHERE id = :r"), {"r": str(raw_id)})
        await s.execute(text("DELETE FROM perspectives WHERE event_id = :e"), {"e": str(eid)})
        await s.execute(text("DELETE FROM impacts WHERE event_id = :e"), {"e": str(eid)})
        await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(eid)})
        await s.execute(text("DELETE FROM sources WHERE id = :s"), {"s": str(src)})


async def _projection(eid) -> dict:
    async with session_scope() as s:
        return (await s.execute(text("SELECT projection FROM events WHERE id = :i"), {"i": str(eid)})).scalar_one()


@pytest_asyncio.fixture(loop_scope="session")
async def db():
    if not await _db_reachable():
        pytest.skip("no database")


async def test_an_analysed_record_between_tiers_is_not_analysed_again(monkeypatch, db):
    monkeypatch.setattr(consumer, "structured_chat", _no_call)
    rec = await _record({"analysed_members": 3})
    try:
        assert await consumer._analyze_event(rec[0]) == (True, False)
    finally:
        await _drop(*rec)


async def test_a_legacy_record_with_perspectives_rows_is_not_analysed_again(monkeypatch, db):
    monkeypatch.setattr(consumer, "structured_chat", _no_call)
    rec = await _record({})
    try:
        async with session_scope() as s:
            await s.execute(
                text("INSERT INTO perspectives (id, event_id, label) VALUES (:i, :e, 'Legacy framing')"),
                {"i": str(uuid.uuid4()), "e": str(rec[0])},
            )
        assert await consumer._analyze_event(rec[0]) == (True, False)
    finally:
        await _drop(*rec)


async def test_a_record_never_analysed_is_analysed_once_and_marked(monkeypatch, db):
    calls = []

    async def analysis(**kw):
        calls.append(kw)
        return EventAnalysis(briefs=LensBriefs(reader=LensRead(text="The reader read.")))

    monkeypatch.setattr(consumer, "structured_chat", analysis)
    rec = await _record({})
    try:
        assert await consumer._analyze_event(rec[0]) == (True, True)
        assert len(calls) == 1
        assert (await _projection(rec[0]))["analysed_members"] == BETWEEN_TIERS
        monkeypatch.setattr(consumer, "structured_chat", _no_call)
        assert await consumer._analyze_event(rec[0]) == (True, False)
    finally:
        await _drop(*rec)


async def test_an_empty_analysis_leaves_no_marker_so_the_next_member_retries(monkeypatch, db):
    async def empty(**_):
        return EventAnalysis()

    monkeypatch.setattr(consumer, "structured_chat", empty)
    rec = await _record({})
    try:
        await consumer._analyze_event(rec[0])
        assert "analysed_members" not in await _projection(rec[0])
    finally:
        await _drop(*rec)


async def test_the_marker_survives_persist_briefs(db):
    rec = await _record({"analysed_members": 3, "lens_briefs": {"markets": "Kept."}}, members=1)
    try:
        await persist_briefs(rec[0], {"reader": {"text": "A new read.", "points": []}})
        proj = await _projection(rec[0])
        assert proj["lens_briefs"] == {"markets": "Kept.", "reader": "A new read."}
        assert proj["analysed_members"] == 3
    finally:
        await _drop(*rec)
