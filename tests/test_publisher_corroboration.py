"""Corroboration counts mastheads, not feeds.

The Hindu ships six RSS feeds — national plus Tamil Nadu, Kerala, Karnataka,
Andhra Pradesh and Telangana — and republishes the same article across them.
Measured on production 2026-07-28, 666 articles in that family share a
byte-identical body. Counting DISTINCT source slug meant one newsroom filing one
story could report up to SIX independent sources.

That number is the product's central claim — the ledger rail prints it, and the
single-origin flag exists to warn when sourcing is narrow. Inflating it by
syndication is the precise failure that flag is meant to catch.
"""

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common.db import session_scope
from correlation.stories import _facts_by_story, refresh_stories

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _article_from(s, event_id, slug, publisher, tag):
    """One source -> raw_item -> article -> membership in `event_id`."""
    sid, rid, aid = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await s.execute(
        text("INSERT INTO sources (id,slug,name,source_type,publisher) "
             "VALUES (:i,:s,:n,'rss',:p)"),
        {"i": str(sid), "s": f"{slug}-{tag}", "n": slug, "p": f"{publisher}-{tag}"},
    )
    await s.execute(
        text("INSERT INTO raw_items (id,source_id,external_id,title,raw,relevance) "
             "VALUES (:i,:s,:e,'a headline','{}'::jsonb,'relevant')"),
        {"i": str(rid), "s": str(sid), "e": f"ext-{aid}"},
    )
    await s.execute(
        text("INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count) "
             "VALUES (:i,:r,'the same syndicated body','rss',4)"),
        {"i": str(aid), "r": str(rid)},
    )
    await s.execute(
        text("INSERT INTO event_memberships (id,event_id,article_id,match_type,is_survivor) "
             "VALUES (:i,:e,:a,'embedding',false)"),
        {"i": str(uuid.uuid4()), "e": str(event_id), "a": str(aid)},
    )
    return sid, rid, aid


async def _facts(event_id):
    """The listing's outlet count (refresh_stories' source_count) for a story of this one record."""
    sid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO stories (id, slug, label, \"cast\", member_event_ids, anchor_event_id, "
                             "source_count, velocity, status, first_seen_at, last_updated_at) VALUES (:i, :sl, 'x', "
                             "'[]'::jsonb, CAST(:m AS jsonb), :e, 0, 0, 'dormant', now(), now())"),
                        {"i": str(sid), "sl": f"fx-{sid.hex[:12]}", "m": f'["{event_id}"]', "e": str(event_id)})
        await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :i, 'event')"),
                        {"e": str(event_id), "i": str(sid)})
        await refresh_stories(s, everything=True)
        n = (await s.execute(text("SELECT source_count FROM stories WHERE id = :i"), {"i": str(sid)})).scalar_one()
        await s.rollback()
    return {"total_sources": n}


async def test_one_masthead_across_six_feeds_counts_once():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    eid = uuid.uuid4()
    made = []
    try:
        async with session_scope() as s:
            await s.execute(
                text("INSERT INTO events (id,title,sector,last_updated_at) "
                     "VALUES (:i,'a syndicated story','politics',now())"),
                {"i": str(eid)},
            )
            for edition in ("thehindu", "thehindu_kerala", "thehindu_karnataka",
                            "thehindu_andhra", "thehindu_telangana", "thehindu_tamilnadu"):
                made.append(await _article_from(s, eid, edition, "thehindu", tag))

        facts = await _facts(eid)
        assert facts["total_sources"] == 1, (
            f"six editions of one masthead reported as {facts['total_sources']} sources"
        )
    finally:
        await _teardown(eid, made)


async def test_genuinely_independent_outlets_still_each_count():
    """The guard must not flatten real corroboration into 1."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    eid = uuid.uuid4()
    made = []
    try:
        async with session_scope() as s:
            await s.execute(
                text("INSERT INTO events (id,title,sector,last_updated_at) "
                     "VALUES (:i,'a real story','politics',now())"),
                {"i": str(eid)},
            )
            for outlet in ("thehindu", "ndtv", "timesofindia"):
                made.append(await _article_from(s, eid, outlet, outlet, tag))

        facts = await _facts(eid)
        assert facts["total_sources"] == 3
    finally:
        await _teardown(eid, made)


async def test_a_storys_cast_hero_and_regions():
    """Cast: person/organization entities on two or more members (a place or a
    one-member name is not cast). Hero: most memberships, then newest. Regions:
    the members' union, sorted."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    newer, covered = uuid.uuid4(), uuid.uuid4()
    person, place, org = f"Shared Person {tag}", f"Shared Place {tag}", f"Lone Org {tag}"
    ents = {person: (uuid.uuid4(), "person"), place: (uuid.uuid4(), "place"), org: (uuid.uuid4(), "organization")}
    links = [(newer, person), (covered, person), (newer, place), (covered, place), (newer, org)]
    made = {newer: [], covered: []}
    try:
        async with session_scope() as s:
            for eid, regions, age in ((newer, ["IN-KA"], 0), (covered, ["IN-TN", "IN-KA"], 5)):
                await s.execute(
                    text("INSERT INTO events (id,title,sector,regions,last_updated_at) "
                         "VALUES (:i,'a story',NULL,:r,now() - make_interval(hours => :a))"),
                    {"i": str(eid), "r": regions, "a": age},
                )
            for name, (xid, kind) in ents.items():
                await s.execute(text("INSERT INTO entities (id,slug,name,entity_type) VALUES (:i,:s,:n,:k)"),
                                {"i": str(xid), "s": f"t-{xid}", "n": name, "k": kind})
            for eid, name in links:
                await s.execute(text("INSERT INTO event_entities (id,event_id,entity_id,role) "
                                     "VALUES (:i,:e,:x,'subject')"),
                                {"i": str(uuid.uuid4()), "e": str(eid), "x": str(ents[name][0])})
            made[newer].append(await _article_from(s, newer, "ndtv", "ndtv", tag))
            for outlet in ("thehindu", "timesofindia"):
                made[covered].append(await _article_from(s, covered, outlet, outlet, tag))

        async with session_scope() as s:
            facts = (await _facts_by_story(s, {"k": [str(newer), str(covered)]}))["k"]
        assert facts["cast"] == [person]
        assert facts["hero_event_id"] == str(covered), "two memberships outrank the newer one"
        assert facts["regions"] == ["IN-KA", "IN-TN"]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM event_entities WHERE event_id = ANY(CAST(:e AS uuid[]))"),
                            {"e": [str(newer), str(covered)]})
            await s.execute(text("DELETE FROM entities WHERE id = ANY(CAST(:i AS uuid[]))"),
                            {"i": [str(xid) for xid, _ in ents.values()]})
        for eid, rows in made.items():
            await _teardown(eid, rows)


async def _teardown(eid, made):
    async with session_scope() as s:
        await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": str(eid)})
        await s.execute(text("DELETE FROM articles WHERE id = ANY(CAST(:i AS uuid[]))"),
                        {"i": [str(a) for _, _, a in made]})
        await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:i AS uuid[]))"),
                        {"i": [str(r) for _, r, _ in made]})
        await s.execute(text("DELETE FROM sources WHERE id = ANY(CAST(:i AS uuid[]))"),
                        {"i": [str(x) for x, _, _ in made]})
        await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(eid)})
