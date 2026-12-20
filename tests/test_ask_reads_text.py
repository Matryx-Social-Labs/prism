"""T-091 phase 3: enrichment stores chunk 0 only, and Ask chunks and embeds the
members' text per question instead of reading article_chunks.

Enrichment writes one chunk an article (correlation's fresh path reads it); Ask
reads clean_text newest first, caps the articles and the passages it embeds,
ranks by cosine, and writes nothing.
"""

import math
import uuid
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from sqlalchemy import text

import agent.rag as rag
import enrichment.consumer as ec
from common.db import session_scope
from common.text import chunk_text
from tests.test_enrichment_text_guard import _db_reachable, _purge, _raw, _source, _stub_pipeline

pytestmark = pytest.mark.asyncio(loop_scope="session")

LONG_BODY = (
    "Madhya Pradesh chief minister wields a pickaxe in Ujjain to pull down his own home for the "
    "Simhastha fair, officials said. "
) * 30


async def test_enrichment_writes_chunk_zero_only(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    assert len(chunk_text(LONG_BODY)) > 2, "the body must chunk into several"
    tag = uuid.uuid4().hex[:8]
    async with session_scope() as s:
        sid = await _source(s, tag)
        rid = await _raw(
            s, sid, f"https://example.test/{tag}/long", "CM demolishes own house in Ujjain"
        )
    _stub_pipeline(monkeypatch, LONG_BODY)
    try:
        await ec.handle_classified_item({"raw_item_id": str(rid)})
        async with session_scope() as s:
            rows = (
                await s.execute(
                    text(
                        "SELECT ac.chunk_index, ac.text FROM article_chunks ac JOIN articles a ON a.id = ac.article_id "
                        "WHERE a.raw_item_id = :r"
                    ),
                    {"r": str(rid)},
                )
            ).all()
        assert [(r.chunk_index, r.text) for r in rows] == [(0, chunk_text(LONG_BODY)[0])]
    finally:
        await _purge(sid)


@pytest_asyncio.fixture(loop_scope="session")
async def record():
    """One event with three member articles, no article_chunks rows; newest is 'c'."""
    if not await _db_reachable():
        pytest.skip("no database")
    ev, tag = uuid.uuid4(), uuid.uuid4().hex[:8]
    now = datetime.now(UTC)
    texts = {"a": "alpha report", "b": "beta report", "c": "gamma report"}
    arts = {}
    async with session_scope() as s:
        sid = await _source(s, tag)
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, last_updated_at) VALUES (:e, 'ask text', 's', now())"
            ),
            {"e": str(ev)},
        )
        for age, (key, body) in enumerate(sorted(texts.items(), reverse=True)):
            rid = await _raw(s, sid, f"https://example.test/{tag}/{key}", key)
            await s.execute(
                text("UPDATE raw_items SET published_at = :p WHERE id = :r"),
                {"p": now - timedelta(hours=age), "r": str(rid)},
            )
            arts[key] = uuid.uuid4()
            await s.execute(
                text(
                    "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                    "VALUES (:a, :r, :c, 'direct', 2)"
                ),
                {"a": str(arts[key]), "r": str(rid), "c": body},
            )
            await s.execute(
                text(
                    "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                    "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"
                ),
                {"e": str(ev), "a": str(arts[key])},
            )
    try:
        yield ev, arts
    finally:
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": str(ev)}
            )
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(ev)})
        await _purge(sid)


# The query points at x; alpha is nearest, gamma next, beta furthest.
VECTORS = {
    "alpha report": [1.0, 0.1, 0.0],
    "gamma report": [0.6, 0.8, 0.0],
    "beta report": [0.0, 0.2, 1.0],
}


@pytest.fixture
def embedded(monkeypatch):
    seen: dict[str, list[str]] = {"texts": [], "queries": []}

    async def _query(q):
        seen["queries"].append(q)
        return [1.0, 0.0, 0.0]

    async def _texts(texts):
        seen["texts"].extend(texts)
        return [VECTORS.get(t, [math.sqrt(0.5), 0.0, math.sqrt(0.5)]) for t in texts]

    monkeypatch.setattr(rag, "embed_query", _query)
    monkeypatch.setattr(rag, "embed_texts", _texts)
    return seen


async def test_ask_grounds_on_member_text_without_stored_chunks_and_writes_none(record, embedded):
    ev, arts = record
    chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert {c.text for c in chunks} == {"alpha report", "beta report", "gamma report"}
    assert {c.article_id for c in chunks} == set(arts.values())
    async with session_scope() as s:
        stored = (
            await s.execute(
                text(
                    "SELECT count(*) FROM article_chunks WHERE article_id = ANY(CAST(:a AS uuid[]))"
                ),
                {"a": [str(a) for a in arts.values()]},
            )
        ).scalar_one()
    assert stored == 0


async def test_ask_ranks_passages_by_cosine(record, embedded):
    ev, _ = record
    chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert [(c.number, c.text) for c in chunks] == [
        (1, "alpha report"),
        (2, "gamma report"),
        (3, "beta report"),
    ]


async def test_ask_embeds_only_the_newest_articles(record, embedded, monkeypatch):
    ev, _ = record
    monkeypatch.setattr(rag, "MAX_ASK_ARTICLES", 2)
    await rag.retrieve_grounding(ev, "q")
    assert sorted(embedded["texts"]) == ["beta report", "gamma report"]  # alpha is the oldest


async def test_ask_embeds_at_most_the_passage_cap(record, embedded, monkeypatch):
    ev, _ = record
    monkeypatch.setattr(rag, "MAX_ASK_PASSAGES", 1)
    chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert embedded["texts"] == ["gamma report"] and len(chunks) == 1


async def test_a_record_with_no_text_makes_no_embed_call(embedded):
    if not await _db_reachable():
        pytest.skip("no database")
    chunks, _, _ = await rag.retrieve_grounding(uuid.uuid4(), "q")
    assert chunks == [] and embedded == {"texts": [], "queries": []}
