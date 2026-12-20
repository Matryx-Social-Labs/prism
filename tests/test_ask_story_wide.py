"""Plus reads the whole story; free reads the event.

Two developments of one story, one report each. A free reader's question on
development A retrieves A's report only; a Plus reader's retrieves both. An
event outside any served story (none, or a shadow one) reads as itself.
"""

import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

import agent.rag as rag
from common.config import get_settings
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _db() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


@pytest_asyncio.fixture(loop_scope="session")
async def story():
    if not await _db():
        pytest.skip("no local database")
    dim = get_settings().prism_embed_dim
    vec = "[" + ",".join(["0.01"] * dim) + "]"
    ev_a, ev_b, ev_lone, ev_shadow = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    evs = (ev_a, ev_b, ev_lone, ev_shadow)
    arts = {ev: uuid.uuid4() for ev in evs}
    raws = {ev: uuid.uuid4() for ev in evs}
    stories = {uuid.uuid4(): ("active", (ev_a, ev_b)), uuid.uuid4(): ("shadow", (ev_lone, ev_shadow))}
    async with session_scope() as s:
        src = (await s.execute(text("SELECT id FROM sources ORDER BY created_at LIMIT 1"))).scalar()
        if src is None:
            src = uuid.uuid4()
            await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) VALUES (:i, 'storywide-test', 'Story Wide', 'rss', 'sw', 'IN', 'en')"), {"i": str(src)})
        for ev in evs:
            await s.execute(text("INSERT INTO events (id, title, summary, last_updated_at) VALUES (:e, :t, 's', now())"), {"e": str(ev), "t": f"storywide {ev}"})
            await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance) VALUES (:r, :s, :x, :u, 't', now(), 'en', '{}', 'relevant')"), {"r": str(raws[ev]), "s": str(src), "x": f"sw-{ev}", "u": f"https://example.org/sw/{ev}"})
            await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) VALUES (:a, :r, 'x', 'feed', 1)"), {"a": str(arts[ev]), "r": str(raws[ev])})
            await s.execute(text("INSERT INTO article_chunks (id, article_id, chunk_index, text, embedding) VALUES (gen_random_uuid(), :a, 0, :t, CAST(:v AS vector))"), {"a": str(arts[ev]), "t": f"report of {ev}", "v": vec})
            await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": str(ev), "a": str(arts[ev])})
        # A shadow story is not served: the lone event's shadow sibling never reaches Plus.
        for sid, (status, members) in stories.items():
            await s.execute(text("INSERT INTO stories (id, slug, label, \"cast\", member_event_ids, anchor_event_id, status) "
                                 "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb, :a, :st)"),
                            {"i": str(sid), "sl": f"sw-{sid.hex[:12]}", "a": str(members[0]), "st": status})
            for ev in members:
                await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                                {"e": str(ev), "s": str(sid)})
    try:
        yield ev_a, ev_b, ev_lone, arts
    finally:
        async with session_scope() as s:
            sids = [str(sid) for sid in stories]
            await s.execute(text("DELETE FROM story_events WHERE story_id = ANY(CAST(:s AS uuid[]))"), {"s": sids})
            await s.execute(text("DELETE FROM stories WHERE id = ANY(CAST(:s AS uuid[]))"), {"s": sids})
            ids = [str(a) for a in arts.values()]
            await s.execute(text("DELETE FROM event_memberships WHERE article_id = ANY(CAST(:a AS uuid[]))"), {"a": ids})
            await s.execute(text("DELETE FROM article_chunks WHERE article_id = ANY(CAST(:a AS uuid[]))"), {"a": ids})
            await s.execute(text("DELETE FROM articles WHERE id = ANY(CAST(:a AS uuid[]))"), {"a": ids})
            await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": [str(r) for r in raws.values()]})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": [str(ev) for ev in evs]})


@pytest.fixture(autouse=True)
def _flat_query(monkeypatch):
    dim = get_settings().prism_embed_dim

    async def _q(_text):
        return [0.01] * dim

    async def _texts(texts):
        return [[0.01] * dim for _ in texts]

    monkeypatch.setattr(rag, "embed_query", _q)
    monkeypatch.setattr(rag, "embed_texts", _texts)


async def test_free_reads_the_event_and_plus_reads_the_story(story):
    ev_a, ev_b, _, arts = story
    free, _, _ = await rag.retrieve_grounding(ev_a, "q")
    plus, _, _ = await rag.retrieve_grounding(ev_a, "q", story_wide=True)
    assert {c.article_id for c in free} == {arts[ev_a]}
    assert {c.article_id for c in plus} == {arts[ev_a], arts[ev_b]}


async def test_an_event_outside_any_served_story_reads_as_itself_for_plus(story):
    _, _, ev_lone, arts = story
    plus, _, _ = await rag.retrieve_grounding(ev_lone, "q", story_wide=True)
    assert {c.article_id for c in plus} == {arts[ev_lone]}


async def test_the_plan_decides_the_scope(monkeypatch):
    seen: list = []

    async def _spy(_e, _q, *, story_wide=False):
        seen.append(story_wide)
        return [], {}, ""

    async def _allow(_q):
        return type("G", (), {"allowed": True})()

    async def _noop(*_a):
        return None

    monkeypatch.setattr(rag, "retrieve_grounding", _spy)
    monkeypatch.setattr(rag, "guard_question", _allow)
    monkeypatch.setattr(rag, "_persist_turn", _noop)
    for plan in ("free", "plus"):
        _ = [e async for e in rag.answer_stream(event_id=uuid.uuid4(), session_id=uuid.uuid4(), question="q", plan=plan)]
    assert seen == [False, True]


# T-091 follow-up (2): the story-wide member query is bounded. Past the bound Ask answers
# from this development and says so first — never a silently smaller answer — and the
# timeout is not an error (no error event, no statement-timeout count).
async def _slow_members(session, *_a, **_kw):
    await session.execute(text("SELECT pg_sleep(1)"))
    return []


@pytest.fixture
def counted(monkeypatch):
    names: list[str] = []

    async def _count(name, n=1):
        names.append(name)

    from common import timings

    monkeypatch.setattr(timings, "count", _count)
    return names


async def test_a_story_wide_read_past_the_bound_is_out_of_time_and_not_counted(story, counted, monkeypatch):
    ev_a, *_ = story
    monkeypatch.setattr(rag, "STORY_MEMBERS_TIMEOUT", "50ms")
    monkeypatch.setattr(rag, "_member_rows", _slow_members)
    with pytest.raises(rag.StoryOutOfTime):
        await rag.retrieve_grounding(ev_a, "q", story_wide=True)
    assert "db.statement_timeout" not in counted


async def test_the_bound_is_the_story_wide_query_only(story, monkeypatch):
    ev_a, *_ = story
    monkeypatch.setattr(rag, "STORY_MEMBERS_TIMEOUT", "50ms")
    monkeypatch.setattr(rag, "_member_rows", _slow_members)  # 1 s, past the bound: free is not cut
    chunks, _, _ = await rag.retrieve_grounding(ev_a, "q")
    assert chunks == []


async def test_out_of_time_answers_from_this_development_and_says_so_first(monkeypatch):
    from tests.test_rag import _allow, _grounded, _Prompt, _Streaming, chunk

    scopes: list[bool] = []
    turns: list = []

    async def _retrieve(_e, _q, *, story_wide=False):
        scopes.append(story_wide)
        if story_wide:
            raise rag.StoryOutOfTime
        return await _grounded([chunk(1)])

    async def _persist(_sid, _q, answer, cited):
        turns.append((answer, cited))

    monkeypatch.setattr(rag, "guard_question", _allow())
    monkeypatch.setattr(rag, "retrieve_grounding", _retrieve)
    monkeypatch.setattr(rag, "get_llm", lambda: _Streaming("It closed [1]."))
    monkeypatch.setattr(rag, "fetch_prompt", lambda _n: _Prompt())
    monkeypatch.setattr(rag, "_persist_turn", _persist)
    events = [e async for e in rag.answer_stream(event_id=uuid.uuid4(), session_id=uuid.uuid4(), question="q", plan="plus")]
    tokens = [e["text"] for e in events if e["type"] == "token"]
    assert scopes == [True, False]
    assert tokens[0] == rag.NARROWED_NOTE and "this development" in rag.NARROWED_NOTE
    assert "".join(tokens) == rag.NARROWED_NOTE + "It closed [1]."
    assert not [e for e in events if e["type"] == "error"]
    assert [len(e["citations"]) for e in events if e["type"] == "citations"] == [1]
    assert [(answer, len(cited)) for answer, cited in turns] == [(rag.NARROWED_NOTE + "It closed [1].", 1)]


async def test_out_of_time_with_no_sources_here_either_says_both(monkeypatch):
    from tests.test_rag import _allow, _grounded

    async def _retrieve(_e, _q, *, story_wide=False):
        if story_wide:
            raise rag.StoryOutOfTime
        return await _grounded([])

    async def _persist(*_a):
        return None

    monkeypatch.setattr(rag, "guard_question", _allow())
    monkeypatch.setattr(rag, "retrieve_grounding", _retrieve)
    monkeypatch.setattr(rag, "_persist_turn", _persist)
    events = [e async for e in rag.answer_stream(event_id=uuid.uuid4(), session_id=uuid.uuid4(), question="q", plan="plus")]
    assert events[0]["type"] == "token" and events[0]["text"].startswith(rag.NARROWED_NOTE)
    assert events[0]["text"].endswith("This development has no retrievable sources yet, so I can't answer grounded questions about it.")
    assert events[-1] == {"type": "done"}


async def test_a_member_query_that_fails_otherwise_is_not_out_of_time(story, monkeypatch):
    ev_a, *_ = story

    async def _broken(session, *_a, **_kw):
        await session.execute(text("SELECT no_such_column FROM events LIMIT 1"))

    monkeypatch.setattr(rag, "_member_rows", _broken)
    with pytest.raises(Exception) as caught:
        await rag.retrieve_grounding(ev_a, "q", story_wide=True)
    assert not isinstance(caught.value, rag.StoryOutOfTime)


async def test_a_cancel_by_hand_is_not_out_of_time(story, monkeypatch):
    # pg_cancel_backend raises 57014 as the timeout does; it is someone's decision, not slowness.
    ev_a, *_ = story

    async def _cancelled(session, *_a, **_kw):
        await session.execute(text("SELECT pg_cancel_backend(pg_backend_pid()), pg_sleep(1)"))

    monkeypatch.setattr(rag, "_member_rows", _cancelled)
    with pytest.raises(Exception) as caught:
        await rag.retrieve_grounding(ev_a, "q", story_wide=True)
    assert not isinstance(caught.value, rag.StoryOutOfTime)
    assert "user request" in str(caught.value)


async def test_the_transaction_lives_on_after_the_bound_fires(story, monkeypatch):
    ev_a, *_ = story
    monkeypatch.setattr(rag, "STORY_MEMBERS_TIMEOUT", "50ms")
    monkeypatch.setattr(rag, "_member_rows", _slow_members)
    async with session_scope() as s:
        assert await rag._bounded_member_rows(s, ev_a, "[0]", limit=1) is None
        # The cancel and the 50 ms setting rolled back with the savepoint.
        assert (await s.execute(text("SELECT current_setting('statement_timeout')"))).scalar_one() != "50ms"
