"""Nothing live reads the retired story-partition objects (T-004; the tables go in T-028).

One session renames them away inside a transaction that is rolled back at the
end, seeds a story, and runs whole-story Ask retrieval and the /healthz
freshness query on it, an enrichment write, and every serving read of a story's
members (T-028 phase 3: stories.member_event_ids is still written, never read),
and the worker's readers: the stories refresh, the story of a podcast's or an X
post's record, the "already analysed" test (T-028 phase 4).
A reader or writer left on an old name fails here.
"""

import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import undefer

import agent.rag as rag
import correlation.consumer as cc
import enrichment.consumer as ec
from api.queries.records import event_story_slug
from api.queries.search import _story_groups, label_stories
from api.queries.stories import listed_stories
from api.routes.meta import sitemap_stories
from api.routes.trending import trending_story
from common import indexnow, outlets
from common.config import get_settings
from common.db import get_session_factory
from common.freshness import pipeline_freshness
from common.models import Enrichment, Event
from correlation.stories import refresh_stories
from podcasts.match import story_slugs

pytestmark = pytest.mark.asyncio(loop_scope="session")

RETIRED = ("partition_runs", "event_story", "story_veto", "events.story_visible_at", "field_provenance",
           "enrichments.sentiment", "events.breaking_at", "events.breaking_outlets", "events.breaking_languages",
           "events.breaking_sudden", "stories.member_event_ids", "perspectives")  # dropped in T-028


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


async def _story(s, *events: uuid.UUID, status: str = "active") -> str:
    """A judge-built story of `events` (the first its anchor and hero); its slug. The renamed
    member_event_ids takes its column default ('[]'), as it will in T-028 phase 5."""
    sid, slug = uuid.uuid4(), f"rt-{uuid.uuid4().hex[:12]}"
    await s.execute(text("INSERT INTO stories (id, slug, label, \"cast\", anchor_event_id, hero_event_id, status) "
                         "VALUES (:i, :sl, 'retired story', '[]'::jsonb, :a, :a, :st)"),
                    {"i": str(sid), "sl": slug, "a": str(events[0]), "st": status})
    for ev in events:
        await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                        {"e": str(ev), "s": str(sid)})
    return slug


async def test_whole_story_ask_reads_story_events_only(renamed, monkeypatch):
    session, [(ev_a, art_a), (ev_b, art_b)] = renamed
    await _story(session, ev_a, ev_b)

    @asynccontextmanager
    async def _same_session():
        yield session

    async def _q(_text):
        return [0.01] * get_settings().prism_embed_dim

    async def _texts(texts):
        return [await _q(t) for t in texts]

    monkeypatch.setattr(rag, "session_scope", _same_session)
    monkeypatch.setattr(rag, "embed_query", _q)
    monkeypatch.setattr(rag, "embed_texts", _texts)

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


async def test_an_enrichment_write_touches_no_retired_table(renamed, monkeypatch):
    session, [(_, art_a), _] = renamed
    url = f"https://example.org/rt/{art_a}/twice"
    src, first, second = (await session.execute(text("SELECT source_id FROM raw_items r JOIN articles a "
                                                     "ON a.raw_item_id = r.id WHERE a.id = :a"),
                                                {"a": str(art_a)})).scalar_one(), uuid.uuid4(), uuid.uuid4()
    await session.execute(text("UPDATE raw_items SET url_canonical = :u FROM articles a "
                               "WHERE a.raw_item_id = raw_items.id AND a.id = :a"), {"u": url, "a": str(art_a)})
    await session.execute(text("INSERT INTO enrichments (id, article_id, model, raw_model_output) VALUES "
                               "(:i, :a, 'test', CAST(:p AS jsonb))"),
                          {"i": str(first), "a": str(art_a), "p": '{"shared": {"headline_summary": "once"}}'})
    await session.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, url_canonical, title, raw, "
                               "relevance, classification) VALUES (:r, :s, :x, :u, :u, 't', '{}', 'relevant', '{}')"),
                          {"r": str(second), "s": str(src), "x": f"rt-{second}", "u": url})

    @asynccontextmanager
    async def _same_session(*_a, **_k):
        yield session
        await session.flush()  # where session_scope would commit

    async def _embed(texts):
        return [[0.01] * get_settings().prism_embed_dim for _ in texts]

    async def _publish(*_a, **_k):
        return None

    monkeypatch.setattr(ec, "session_scope", _same_session)
    monkeypatch.setattr(ec, "embed_texts", _embed)
    monkeypatch.setattr(ec.stream, "publish", _publish)

    await ec.handle_classified_item({"raw_item_id": str(second)})

    assert (await session.execute(text("SELECT count(*) FROM enrichments e JOIN articles a ON a.id = e.article_id "
                                       "WHERE a.raw_item_id = :r"), {"r": str(second)})).scalar_one() == 1
    assert (await session.execute(text("SELECT a.retrieval_tier FROM articles a WHERE a.raw_item_id = :r"),
                                  {"r": str(second)})).scalar_one() == "duplicate_url"


async def test_the_orm_reads_an_enrichment_without_a_retired_column(renamed):
    session, [(_, art_a), _] = renamed
    eid = uuid.uuid4()
    await session.execute(text("INSERT INTO enrichments (id, article_id, model, raw_model_output) VALUES "
                               "(:i, :a, 'test', CAST(:p AS jsonb))"),
                          {"i": str(eid), "a": str(art_a), "p": '{"shared": {"headline_summary": "once"}}'})

    got = (await session.execute(select(Enrichment).where(Enrichment.id == eid))).scalar_one()

    assert got.article_id == art_a


async def test_the_orm_reads_an_event_without_a_retired_column(renamed):
    session, [(ev_a, _), _] = renamed

    loaded = await session.get(Event, ev_a, options=[undefer("*")], populate_existing=True)
    plain = await session.get(Event, ev_a, populate_existing=True)

    assert loaded.id == plain.id == ev_a


async def test_serving_reads_a_story_without_member_event_ids(renamed):
    # The story page, the record page's story, search's groups and labels, the list, the
    # stories sitemap and IndexNow: every reader of a story's members, on story_events alone.
    session, [(ev_a, _), (ev_b, art_b)] = renamed
    slug = await _story(session, ev_a, ev_b)
    since = datetime.now(UTC) - timedelta(hours=1)
    other = uuid.uuid4()  # a second masthead reports ev_b: two developments, two outlets, so indexable
    await session.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                               "VALUES (:i, :s, 'Retired two', 'rss', 'rt-two', 'IN', 'en')"),
                          {"i": str(other), "s": f"retired-{other.hex[:8]}"})
    await session.execute(text("UPDATE raw_items SET source_id = :o FROM articles a "
                               "WHERE a.raw_item_id = raw_items.id AND a.id = :a"), {"o": str(other), "a": str(art_b)})
    outlets.reset_cache()  # the registry is a 10-minute cache: an earlier test's copy has no "rt-two"

    page = await trending_story(slug, limit=30, db=session)
    found = await event_story_slug(session, ev_a)
    groups = await _story_groups(session, [{"id": ev_a, "first_published_at": since},
                                           {"id": ev_b, "first_published_at": since}])
    labelled = await label_stories(session, "retired story", [])
    listed = await listed_stories(session, None, None, None, 100)
    sitemap = await sitemap_stories(db=session)
    announced = await indexnow.changed_urls(session, since)

    assert page["counts"]["developments"] == 2
    assert found["slug"] == slug
    assert [(g.slug, g.developments) for g in groups] == [(slug, 2)]
    assert (slug, 2) in [(g.slug, g.developments) for g in labelled]
    assert slug in {r["slug"] for r in listed}
    assert slug in {r["slug"] for r in sitemap["stories"]}
    assert any(u.endswith(f"/trending/{slug}") for u in announced)


async def test_the_worker_reads_a_story_without_member_event_ids_or_perspectives(renamed, monkeypatch):
    # The refresh lists a two-record story from two outlets; podcasts and X posts find a
    # record's story (a shadow story is never one); the analysis reads only its own marker.
    session, [(ev_a, _), (ev_b, art_b)] = renamed
    slug = await _story(session, ev_a, ev_b, status="dormant")  # the refresh must find it by its members
    other = uuid.uuid4()
    await session.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                               "VALUES (:i, :s, 'Retired two', 'rss', 'rt-two', 'IN', 'en')"),
                          {"i": str(other), "s": f"retired-{other.hex[:8]}"})
    await session.execute(text("UPDATE raw_items SET source_id = :o FROM articles a "
                               "WHERE a.raw_item_id = raw_items.id AND a.id = :a"), {"o": str(other), "a": str(art_b)})
    # Records whose only story is never served: a shadow, a merged one, an anchorless one.
    shadowed, merged, anchorless = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    for ev in (shadowed, merged, anchorless):
        await session.execute(text("INSERT INTO events (id, title, summary, last_updated_at) "
                                   "VALUES (:e, 't', 's', now())"), {"e": str(ev)})
    await _story(session, shadowed, status="shadow")
    gone = await _story(session, merged)
    await session.execute(text("UPDATE stories SET merged_into = (SELECT id FROM stories WHERE slug = :w) "
                               "WHERE slug = :g"), {"w": slug, "g": gone})
    retired = await _story(session, anchorless)
    await session.execute(text("UPDATE stories SET anchor_event_id = NULL WHERE slug = :r"), {"r": retired})

    @asynccontextmanager
    async def _same_session(*_a, **_k):
        yield session

    monkeypatch.setattr(cc, "session_scope", _same_session)

    await refresh_stories(session)
    status = (await session.execute(text("SELECT status FROM stories WHERE slug = :s"), {"s": slug})).scalar_one()
    found = await story_slugs(session, [ev_a, ev_b, shadowed, merged, anchorless])
    analysed = await cc._analyze_event(ev_a)

    assert status == "active"
    assert found == {str(ev_a): slug, str(ev_b): slug}
    # No enriched report, so nothing is analysed: what this proves is that the marker read,
    # which runs before that return, touches no retired table (test_analysis_marker has the rest).
    assert analysed == (False, False)
