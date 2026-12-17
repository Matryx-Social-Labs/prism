"""An analysed record carries `projection.analysed_members`, so a member that
joins between regen tiers does not buy the analysis again (T-004-b).

The "already analysed" test used to be "has perspectives rows". T-004-b stops
asking the model for perspectives, so the marker has to stand on its own; since
T-028 phase 4 rows written before it no longer count (the table is dropped later).
"""

import json
import re
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

import correlation.consumer as consumer
from common.config import get_settings
from common.db import session_scope
from common.observability import fetch_prompt
from correlation.briefs import persist_briefs
from correlation.schemas import (
    CorrelatedImpact,
    EventAnalysis,
    LensBriefs,
    LensRead,
)
from tests.test_projection_summary import _add_member, _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

BETWEEN_TIERS = 4  # not in consumer.REGEN_TIERS
assert BETWEEN_TIERS not in consumer.REGEN_TIERS
READ = EventAnalysis(briefs=LensBriefs(reader=LensRead(text="The reader read.")))


async def _no_call(**_):
    raise AssertionError("the analysis was bought again")


def _answer(result, calls):
    async def chat(**kw):
        calls.append(kw)
        return result

    return chat


@pytest_asyncio.fixture(loop_scope="session")
async def record():
    """Makes a record with `members` reports; everything it made is dropped after."""
    if not await _db_reachable():
        pytest.skip("no database")
    made = []

    async def make(projection: dict, members: int = BETWEEN_TIERS, slug: str | None = None) -> uuid.UUID:
        src, eid, created = uuid.uuid4(), uuid.uuid4(), []
        made.append((eid, src, created))
        async with session_scope() as s:
            await s.execute(
                text("INSERT INTO sources (id, slug, name, source_type, country) "
                     "VALUES (:i, :s, 'Marker Test', 'rss', 'IN')"),
                {"i": str(src), "s": slug or f"marker-{src.hex[:8]}"},
            )
            await s.execute(
                text("INSERT INTO events (id, title, summary, sector, projection, last_updated_at) "
                     "VALUES (:i, 'Marker record', 's', 'politics', CAST(:p AS jsonb), now())"),
                {"i": str(eid), "p": json.dumps(projection)},
            )
            for n in range(members):
                created.append(await _add_member(s, eid, title="Vote", summary="It passed.", source_id=src, minutes_ago=n))
        return eid

    yield make
    async with session_scope() as s:
        for eid, src, created in made:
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


async def _perspectives(eid) -> int:
    async with session_scope() as s:
        return (await s.execute(text("SELECT count(*) FROM perspectives WHERE event_id = :e"), {"e": str(eid)})).scalar()


async def test_an_analysed_record_between_tiers_is_not_analysed_again(monkeypatch, record):
    monkeypatch.setattr(consumer, "structured_chat", _no_call)
    eid = await record({"analysed_members": 3})
    assert await consumer._analyze_event(eid) == (True, False)


async def test_an_analysed_record_reaching_a_tier_is_analysed_again(monkeypatch, record):
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, calls))
    eid = await record({"analysed_members": 3}, members=5)
    assert await consumer._analyze_event(eid) == (True, True)
    assert len(calls) == 1
    assert (await _projection(eid))["analysed_members"] == 5


async def test_a_legacy_record_with_only_perspectives_rows_is_analysed_once_more(monkeypatch, record):
    # T-028 phase 4: perspectives rows no longer count as "analysed" (the table is dropped
    # later). Accepted by the ruling: an old record without the marker is analysed once more
    # when it is next touched, and is marked then.
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, calls))
    eid = await record({})
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO perspectives (id, event_id, label) VALUES (:i, :e, 'Legacy framing')"),
            {"i": str(uuid.uuid4()), "e": str(eid)},
        )
    assert await consumer._analyze_event(eid) == (True, True)
    assert len(calls) == 1
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS


async def test_a_record_never_analysed_is_analysed_once_and_marked(monkeypatch, record):
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, calls))
    eid = await record({})
    assert await consumer._analyze_event(eid) == (True, True)
    assert len(calls) == 1
    proj = await _projection(eid)
    assert proj["analysed_members"] == BETWEEN_TIERS
    assert proj["lens_briefs"]["reader"] == "The reader read.", "the marker is written with the briefs stored"
    await consumer._rebuild_projection(eid)
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS, "the rebuild kept the marker"
    monkeypatch.setattr(consumer, "structured_chat", _no_call)
    assert await consumer._analyze_event(eid) == (True, False)


@pytest.mark.parametrize("result", [
    EventAnalysis(impacts=[CorrelatedImpact(entity="No such entity", effect="delay")]),
    READ,
], ids=["impacts-only", "briefs-only"])
async def test_anything_the_analysis_stored_marks_it(monkeypatch, record, result):
    monkeypatch.setattr(consumer, "structured_chat", _answer(result, []))
    eid = await record({})
    await consumer._analyze_event(eid)
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS


@pytest.mark.parametrize("result", [
    EventAnalysis(),
    EventAnalysis.model_validate({"perspectives": [{"label": "One framing", "stance": "supportive"}]}),
], ids=["empty", "perspectives-only"])
async def test_an_empty_analysis_leaves_no_marker_so_the_next_member_retries(monkeypatch, record, result):
    # Reachable on news: its briefs come only from the model (template briefs are the CVE path's).
    # Perspectives are not stored any more, so a reply of only those stored nothing.
    monkeypatch.setattr(consumer, "structured_chat", _answer(result, []))
    eid = await record({})
    assert await consumer._analyze_event(eid) == (True, True)
    assert "analysed_members" not in await _projection(eid)
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, calls))
    await consumer._analyze_event(eid)
    assert len(calls) == 1
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS


async def test_briefs_that_failed_to_store_leave_no_marker(monkeypatch, record):
    async def broken(*_):
        raise RuntimeError("briefs write failed")

    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, []))
    monkeypatch.setattr(consumer, "persist_briefs", broken)
    eid = await record({})
    assert await consumer._analyze_event(eid) == (True, True)
    assert "analysed_members" not in await _projection(eid)
    monkeypatch.setattr(consumer, "persist_briefs", persist_briefs)
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(READ, calls))
    await consumer._analyze_event(eid)
    assert len(calls) == 1, "the next member retries"
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS


async def test_the_marker_survives_persist_briefs(record):
    eid = await record({"analysed_members": 3, "lens_briefs": {"markets": "Kept."}}, members=1)
    await persist_briefs(eid, {"reader": {"text": "A new read.", "points": []}})
    proj = await _projection(eid)
    assert proj["lens_briefs"] == {"markets": "Kept.", "reader": "A new read."}
    assert proj["analysed_members"] == 3


async def test_a_reply_that_still_carries_perspectives_is_read_and_they_are_dropped(monkeypatch, record):
    """Production's Langfuse event-analysis prompt asks for them until the founder syncs it after the promote."""
    reply = EventAnalysis.model_validate({
        "perspectives": [{"label": "Government", "stance": "supportive", "article_ids": [], "summary": "s"}],
        "briefs": {"reader": {"text": "The reader read."}},
    })
    calls = []
    monkeypatch.setattr(consumer, "structured_chat", _answer(reply, calls))
    eid = await record({})
    assert await consumer._analyze_event(eid) == (True, True)
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS
    assert await _perspectives(eid) == 0, "no perspectives row is written"
    assert "stance" not in json.dumps(calls[0]["messages"]), "the article lines carry no stance"


async def test_a_cve_record_with_nothing_to_store_is_marked_and_not_run_again(monkeypatch, record):
    # No model call, so nothing a retry could improve: the deterministic path is always marked.
    slug = f"marker-cve-{uuid.uuid4().hex[:8]}"
    monkeypatch.setattr(consumer, "RAW_RECORD_FEEDS", frozenset({slug}))
    monkeypatch.setattr(consumer, "template_briefs", lambda *_: {})
    monkeypatch.setattr(consumer, "structured_chat", _no_call)
    eid = await record({}, slug=slug)
    assert await consumer._analyze_event(eid) == (False, True)
    assert (await _projection(eid))["analysed_members"] == BETWEEN_TIERS
    assert await _perspectives(eid) == 0, "no Advisory record perspective"
    assert await consumer._analyze_event(eid) == (False, False)


async def test_the_analysis_asks_for_no_perspectives_or_stance(monkeypatch):
    monkeypatch.delenv("PRISM_LANGFUSE_ENABLED", raising=False)
    get_settings.cache_clear()
    try:
        messages = fetch_prompt("event-analysis").compile(
            event_summary="x", sector="x", regions="x", lenses="reader", articles="x", lens_fields="{}"
        )
    finally:
        get_settings.cache_clear()
    asked = re.compile(r"perspective|\bstances?\b", re.IGNORECASE)
    assert not asked.search(json.dumps(EventAnalysis.model_json_schema()))
    assert not asked.search(json.dumps(messages))
    assert "{{" not in json.dumps(messages)
