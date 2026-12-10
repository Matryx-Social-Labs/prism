"""Nothing live reads the retired Leiden objects (T-004; the tables go in T-028).

One session renames them away inside a transaction that is rolled back at the
end, seeds a story, and runs whole-story Ask retrieval and the /healthz
freshness query on it. A reader left on an old name fails here.
"""

import uuid
from contextlib import asynccontextmanager

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

import agent.rag as rag
from common.config import get_settings
from common.db import get_session_factory
from common.freshness import pipeline_freshness

pytestmark = pytest.mark.asyncio(loop_scope="session")

RETIRED = ("partition_runs", "event_story", "story_veto", "events.story_visible_at")  # dropped in T-028


async def _event(s, src: str, vec: str) -> tuple[uuid.UUID, uuid.UUID]:
    ev, raw, art = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await s.execute(text("INSERT INTO events (id, title, summary, last_updated_at) VALUES (:e, :t, 's', now())"),
                    {"e": str(ev), "t": f"retired {ev}"})
    await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, observed_at, "
                         "classified_at, language, raw, relevance) VALUES (:r, :s, :x, :u, 't', now(), now(), now(), "
                         "'en', '{}', 'relevant')"),
                    {"r": str(raw), "s": src, "x": f"rt-{ev}", "u": f"https://example.org/rt/{ev}"})
    await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                         "VALUES (:a, :r, 'x', 'feed', 1)"), {"a": str(art), "r": str(raw)})
    await s.execute(text("INSERT INTO article_chunks (id, article_id, chunk_index, text, embedding) "
                         "VALUES (gen_random_uuid(), :a, 0, 't', CAST(:v AS vector))"), {"a": str(art), "v": vec})
    await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                         "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": str(ev), "a": str(art)})
    return ev, art


@pytest_asyncio.fixture(loop_scope="session")
async def renamed():
    """A session on which the retired objects do not exist, and two events with
    articles. Everything, renames included, is rolled back."""
    session = get_session_factory()()
    try:
        try:
            # One snapshot: rows other tests commit meanwhile cannot move the counts.
            await session.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"))
        except (OperationalError, OSError):  # unreachable only; PRISM_REQUIRE_DB fails "no database"
            await session.close()
            pytest.skip("no database")
        await session.execute(text("SET LOCAL lock_timeout = '10s'"))
        for name in RETIRED:
            table, _, column = name.partition(".")
            sql = (f"ALTER TABLE {table} RENAME COLUMN {column} TO t004_gone_{column}" if column
                   else f"ALTER TABLE {table} RENAME TO t004_gone_{table}")
            await session.execute(text(sql))
        src = uuid.uuid4()
        await session.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                                   "VALUES (:i, :s, 'Retired', 'rss', 'rt', 'IN', 'en')"),
                              {"i": str(src), "s": f"retired-{src.hex[:8]}"})
        vec = "[" + ",".join(["0.01"] * get_settings().prism_embed_dim) + "]"
        events = [await _event(session, str(src), vec) for _ in range(2)]
        yield session, events
    finally:
        await session.rollback()
        await session.close()


async def _story(s, *events: uuid.UUID, status: str = "active") -> None:
    sid = uuid.uuid4()
    await s.execute(text("INSERT INTO stories (id, slug, label, \"cast\", member_event_ids, anchor_event_id, status) "
                         "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb, :a, :st)"),
                    {"i": str(sid), "sl": f"rt-{sid.hex[:12]}", "a": str(events[0]), "st": status})
    for ev in events:
        await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                        {"e": str(ev), "s": str(sid)})


async def test_whole_story_ask_reads_story_events_only(renamed, monkeypatch):
    session, [(ev_a, art_a), (ev_b, art_b)] = renamed
    await _story(session, ev_a, ev_b)

    @asynccontextmanager
    async def _same_session():
        yield session

    async def _q(_text):
        return [0.01] * get_settings().prism_embed_dim

    monkeypatch.setattr(rag, "session_scope", _same_session)
    monkeypatch.setattr(rag, "embed_query", _q)

    chunks, _, _ = await rag.retrieve_grounding(ev_a, "q", story_wide=True)

    assert {c.article_id for c in chunks} == {art_a, art_b}


async def test_freshness_counts_a_story_events_row_as_story_visible(renamed):
    session, [(ev_a, _), (ev_b, _)] = renamed
    before = await pipeline_freshness(session)
    assert "error" not in before

    await _story(session, ev_a)
    await _story(session, ev_b, status="shadow")  # not served, so not visible
    after = await pipeline_freshness(session)

    assert "error" not in after
    assert after["story_visibility"]["completed"] == before["story_visibility"]["completed"] + 1
    assert after["story_visibility"]["pending"] == before["story_visibility"]["pending"] - 1
