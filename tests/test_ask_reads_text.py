"""T-091 phase 3: enrichment stores chunk 0 only, and Ask chunks and embeds the
members' text per question instead of reading article_chunks.

Enrichment writes one chunk an article (correlation's fresh path reads it); Ask
picks the members nearest the question by gist (then the newest), takes their
passages round-robin up to a cap, ranks them by cosine, and writes nothing.
"""

import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from sqlalchemy import text

import agent.rag as rag
import enrichment.consumer as ec
from common.db import session_scope
from common.models import EMBED_DIM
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


def _v(*head: float) -> list[float]:
    return [*head, *([0.0] * (EMBED_DIM - len(head)))]


def _lit(vec: list[float]) -> str:
    return "[" + ",".join(str(x) for x in vec) + "]"


@asynccontextmanager
async def _record(members: list[tuple[str, list[float] | None]]):
    """One event whose members are (clean_text, gist) in age order, the first the OLDEST;
    no article_chunks rows. Yields the event id and the article ids in the same order."""
    ev, tag, now = uuid.uuid4(), uuid.uuid4().hex[:8], datetime.now(UTC)
    arts = [uuid.uuid4() for _ in members]
    async with session_scope() as s:
        sid = await _source(s, tag)
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, last_updated_at) VALUES (:e, 'ask text', 's', now())"
            ),
            {"e": str(ev)},
        )
        for i, ((body, gist), art) in enumerate(zip(members, arts, strict=True)):
            rid = await _raw(s, sid, f"https://example.test/{tag}/{i}", f"m{i}")
            await s.execute(
                text("UPDATE raw_items SET published_at = :p WHERE id = :r"),
                {"p": now - timedelta(hours=len(members) - i), "r": str(rid)},
            )
            await s.execute(
                text(
                    "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, gist_embedding) "
                    "VALUES (:a, :r, :c, 'direct', :w, CAST(:g AS vector))"
                ),
                # word_count as both writers compute it (enrichment/consumer.py, tools/repair.py).
                {"a": str(art), "r": str(rid), "c": body, "w": len(body.split()), "g": _lit(gist) if gist else None},
            )
            await s.execute(
                text(
                    "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                    "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"
                ),
                {"e": str(ev), "a": str(art)},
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
QUERY = _v(1.0)
VECTORS = {
    "zero report": _v(),
    "alpha report": _v(1.0, 0.1),
    "gamma report": _v(0.6, 0.8),
    "beta report": _v(0.0, 0.2, 1.0),
}
THREE = [("alpha report", None), ("beta report", None), ("gamma report", None)]  # gamma newest


@pytest_asyncio.fixture(loop_scope="session")
async def db():
    if not await _db_reachable():
        pytest.skip("no database")


@pytest.fixture
def embedded(monkeypatch):
    seen: dict[str, list] = {"texts": [], "queries": [], "calls": []}

    async def _query(q):
        seen["queries"].append(q)
        return QUERY

    async def _texts(texts):
        seen["texts"].extend(texts)
        seen["calls"].append(len(texts))
        return [VECTORS.get(t, _v(0.5, 0.0, 0.0, 0.5)) for t in texts]

    monkeypatch.setattr(rag, "embed_query", _query)
    monkeypatch.setattr(rag, "embed_texts", _texts)
    return seen


async def test_ask_grounds_on_member_text_without_stored_chunks_and_writes_none(db, embedded):
    async with _record(THREE) as (ev, arts):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
        async with session_scope() as s:
            stored = (
                await s.execute(
                    text(
                        "SELECT count(*) FROM article_chunks WHERE article_id = ANY(CAST(:a AS uuid[]))"
                    ),
                    {"a": [str(a) for a in arts]},
                )
            ).scalar_one()
    assert {c.text for c in chunks} == {"alpha report", "beta report", "gamma report"}
    assert {c.article_id for c in chunks} == set(arts)
    assert stored == 0


async def test_ask_ranks_passages_by_cosine(db, embedded):
    async with _record(THREE) as (ev, _):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert [(c.number, c.text) for c in chunks] == [
        (1, "alpha report"),
        (2, "gamma report"),
        (3, "beta report"),
    ]


async def test_ask_keeps_top_k_for_the_event_and_top_k_story_for_the_story(
    db, embedded, monkeypatch
):
    monkeypatch.setattr(rag, "TOP_K", 1)
    monkeypatch.setattr(rag, "TOP_K_STORY", 2)
    async with _record([("alpha report", None), (LONG_BODY, None)]) as (
        ev,
        _,
    ):  # several passages each mode
        event, _, _ = await rag.retrieve_grounding(ev, "q")
        story, _, _ = await rag.retrieve_grounding(ev, "q", story_wide=True)
    assert (len(event), len(story)) == (1, 2)


async def test_without_gists_ask_reads_the_newest_articles(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "TOP_K", 2)
    async with _record(THREE) as (ev, _):
        await rag.retrieve_grounding(ev, "q")
    assert sorted(embedded["texts"]) == ["beta report", "gamma report"]  # alpha is the oldest


async def test_ask_reads_the_member_nearest_the_question_over_a_newer_one(
    db, embedded, monkeypatch
):
    monkeypatch.setattr(rag, "TOP_K", 1)
    members = [
        ("alpha report", _v(1.0)),
        ("beta report", _v(0.0, 1.0)),
        ("gamma report", _v(0.0, 0.0, 1.0)),
    ]
    async with _record(members) as (ev, _):
        await rag.retrieve_grounding(ev, "q")
    assert embedded["texts"] == ["alpha report"]


async def test_a_member_without_a_gist_is_read_after_those_with_one(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "TOP_K", 2)
    members = [("alpha report", None), ("beta report", _v(0.0, 1.0)), ("gamma report", None)]
    async with _record(members) as (ev, _):
        await rag.retrieve_grounding(ev, "q")
    assert embedded["texts"] == ["beta report", "gamma report"]  # gamma: the newest gistless


async def test_passages_are_taken_round_robin_up_to_the_cap(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "MAX_ASK_PASSAGES", 3)
    long = chunk_text(LONG_BODY)
    assert len(long) > 2
    async with _record([("beta report", None), (LONG_BODY, None)]) as (
        ev,
        _,
    ):  # the long one is newest
        await rag.retrieve_grounding(ev, "q")
    assert embedded["texts"] == [long[0], "beta report", long[1]]


async def test_ask_embeds_at_most_the_passage_cap(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "MAX_ASK_PASSAGES", 1)
    async with _record(THREE) as (ev, _):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert embedded["texts"] == ["gamma report"] and len(chunks) == 1


async def test_a_member_without_text_is_skipped(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "TOP_K", 1)  # the empty member is newer: it must not take the slot
    async with _record([("beta report", None), ("   ", None)]) as (ev, _):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert [c.text for c in chunks] == ["beta report"]


async def test_a_member_of_tabs_and_newlines_only_does_not_take_a_slot(db, embedded, monkeypatch):
    # btrim strips spaces only: "\n\t" passed it and took the newest slot with no passage.
    monkeypatch.setattr(rag, "TOP_K", 1)
    async with _record([("beta report", None), ("\n\t\n", None)]) as (ev, _):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert [c.text for c in chunks] == ["beta report"]


async def test_members_without_text_make_no_passage_embed_call(db, embedded):
    async with _record([("", None), ("  \n ", None)]) as (ev, _):
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert chunks == [] and embedded["texts"] == []


async def test_a_record_with_no_members_makes_no_passage_embed_call(db, embedded):
    chunks, _, _ = await rag.retrieve_grounding(uuid.uuid4(), "q")
    assert chunks == [] and embedded["texts"] == []


async def test_story_wide_reads_as_many_members_as_top_k_story(db, embedded, monkeypatch):
    monkeypatch.setattr(rag, "TOP_K", 1)
    monkeypatch.setattr(rag, "TOP_K_STORY", 2)
    async with _record(THREE) as (ev, _):
        await rag.retrieve_grounding(ev, "q", story_wide=True)
    assert sorted(embedded["texts"]) == ["beta report", "gamma report"]  # the two newest


async def test_passages_are_embedded_a_few_at_a_time_so_a_search_query_can_interleave(db, embedded):
    members = [("alpha report", None), ("beta report", None), (LONG_BODY, None)]
    async with _record(members) as (ev, _):
        await rag.retrieve_grounding(ev, "q", story_wide=True)
    assert sum(embedded["calls"]) > rag.EMBED_SLICE
    assert max(embedded["calls"]) <= rag.EMBED_SLICE


async def test_a_zero_vector_scores_zero_not_nan(db, embedded):
    async with _record([("alpha report", None), ("zero report", None)]) as (
        ev,
        _,
    ):  # zero is newest
        chunks, _, _ = await rag.retrieve_grounding(ev, "q")
    assert [c.text for c in chunks] == ["alpha report", "zero report"]
