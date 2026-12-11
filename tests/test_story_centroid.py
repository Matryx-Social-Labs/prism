"""The stored story centroid: stories.gist_sum, the SUM of the member gists.

`_big_story_centroids` used to average every big story's member gists for every
record placed (1,193 ms on production, inside the assignment lock). pgvector
0.8.5 has no vector x scalar, so the story keeps the sum: cosine distance does
not change with scale, so `sum <=> v` equals `avg <=> v`, and a join is one
atomic `gist_sum + v`. NULL means unknown: it stays NULL on a join, readers fall
back to the average, and refresh_stories heals it.

The old average query is kept here as the oracle.
"""

import asyncio
import uuid

import pytest
from sqlalchemy import text

import correlation.stories as stories
from common.db import session_scope
from tests.test_stories import _story_of_records
from tests.test_verified_tier import _at, _db_reachable, _direction, _event_with_member

pytestmark = pytest.mark.asyncio(loop_scope="session")

TOL = 1e-4  # float4 sums of unit vectors, added in another order

_AVG_ORACLE = f"""
WITH big AS (
    SELECT se.story_id FROM story_events se
    JOIN stories s ON s.id = se.story_id AND s.merged_into IS NULL
    WHERE s.last_updated_at >= CAST(:at AS timestamptz) - interval '{stories.WINDOW_DAYS} days'
    GROUP BY se.story_id, s.scope
    HAVING count(*) >= :big OR s.scope IS NOT NULL
)
SELECT se.story_id, avg(a.gist_embedding) <=> CAST(:vec AS vector) AS d
FROM big
JOIN story_events se ON se.story_id = big.story_id
JOIN events e ON e.id = se.event_id AND e.merged_into IS NULL
JOIN event_memberships m ON m.event_id = e.id AND m.match_type = 'new_event'
JOIN articles a ON a.id = m.article_id AND a.gist_embedding IS NOT NULL
GROUP BY se.story_id
ORDER BY d, se.story_id
LIMIT :k
"""

_MEMBERS = """
FROM story_events se
JOIN events e ON e.id = se.event_id AND e.merged_into IS NULL
JOIN event_memberships m ON m.event_id = e.id AND m.match_type = 'new_event'
JOIN articles a ON a.id = m.article_id AND a.gist_embedding IS NOT NULL
WHERE se.story_id = :s
"""
_MEMBER_SUM = f"SELECT sum(a.gist_embedding)::text {_MEMBERS}"


def _floats(v: str | None) -> list[float] | None:
    return None if v is None else [float(x) for x in v.strip("[]").split(",")]


def _close(a: list[float] | None, b: list[float] | None) -> bool:
    return a is not None and b is not None and all(abs(x - y) < TOL for x, y in zip(a, b, strict=True))


async def _stored(s, sid) -> list[float] | None:
    return _floats((await s.execute(text("SELECT gist_sum::text FROM stories WHERE id = :s"),
                                    {"s": str(sid)})).scalar_one())


async def _member_sum(s, sid) -> list[float] | None:
    return _floats((await s.execute(text(_MEMBER_SUM), {"s": str(sid)})).scalar_one())


async def _story(s, g: list[float], n: int, tag: str) -> tuple[uuid.UUID, list[uuid.UUID]]:
    """A story founded on a record at `g` that n-1 nearby records joined."""
    eids = [await _event_with_member(s, f"Record {k} {tag}", g if k == 0 else _at(g, 0.1)) for k in range(n)]
    sid = await stories._found(s, await stories._record(s, eids[0]), "shadow")
    for e in eids[1:]:
        await stories._join(s, await stories._record(s, e), sid, 0.9, "event")
    return sid, eids


async def _oracle(s, rec) -> list:
    return (await s.execute(text(_AVG_ORACLE), {"vec": rec.gist, "at": rec.at, "big": stories.BIG_STORY,
                                                 "k": stories.CENTROID_CANDIDATES})).all()


def _same_proposals(got, want) -> bool:
    return [r.story_id for r in got] == [r.story_id for r in want] and all(
        abs(float(a.d) - float(b.d)) < 1e-5 for a, b in zip(got, want, strict=True))


async def test_found_and_joins_keep_the_sum_of_the_member_gists():
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        sid, _ = await _story(s, _direction(), 5, uuid.uuid4().hex[:6])
        assert _close(await _stored(s, sid), await _member_sum(s, sid))
        # A record with no gist adds nothing, and leaves a known sum known.
        gistless = await _event_with_member(s, "No gist", _direction())
        await s.execute(text("UPDATE articles SET gist_embedding = NULL WHERE id IN (SELECT article_id FROM "
                             "event_memberships WHERE event_id = :e)"), {"e": str(gistless)})
        await stories._join(s, await stories._record(s, gistless), sid, 0.9, "event")
        assert _close(await _stored(s, sid), await _member_sum(s, sid))
        probe = _vec_text(_direction())
        d_sum = (await s.execute(text("SELECT gist_sum <=> CAST(:p AS vector) FROM stories WHERE id = :s"),
                                 {"s": str(sid), "p": probe})).scalar_one()
        d_avg = (await s.execute(text(f"SELECT avg(a.gist_embedding) <=> CAST(:p AS vector) {_MEMBERS}"),
                                 {"s": str(sid), "p": probe})).scalar_one()
        assert abs(d_sum - d_avg) < 1e-6, "cosine distance is scale-free: the sum ranks as the average"
        await s.rollback()


def _vec_text(v: list[float]) -> str:
    return "[" + ",".join(f"{x:.7f}" for x in v) + "]"


async def test_big_story_centroids_from_the_stored_sum_match_the_average():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    async with session_scope() as s:
        g1, g2 = _direction(), _direction()
        await _story(s, g1, stories.BIG_STORY, f"one {tag}")
        await _story(s, g2, stories.BIG_STORY, f"two {tag}")
        rec = await stories._record(s, await _event_with_member(s, f"Probe {tag}", _at(g1, 0.05)))
        got, want = await stories._big_story_centroids(s, rec), await _oracle(s, rec)
        assert len(want) == 2 and _same_proposals(got, want)
        await s.rollback()


async def test_an_unknown_sum_stays_unknown_falls_back_and_is_healed_by_refresh():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    async with session_scope() as s:
        g = _direction()
        sid, _ = await _story(s, g, stories.BIG_STORY, tag)
        await s.execute(text("UPDATE stories SET gist_sum = NULL WHERE id = :s"), {"s": str(sid)})  # pre-migration
        late = await _event_with_member(s, f"Late record {tag}", _at(g, 0.1))
        await stories._join(s, await stories._record(s, late), sid, 0.9, "event")
        assert await _stored(s, sid) is None, "a join never turns an unknown sum into a partial one"
        rec = await stories._record(s, await _event_with_member(s, f"Probe {tag}", _at(g, 0.05)))
        got, want = await stories._big_story_centroids(s, rec), await _oracle(s, rec)
        assert sid in [r.story_id for r in want] and _same_proposals(got, want)
        await stories.refresh_stories(s)
        assert _close(await _stored(s, sid), await _member_sum(s, sid))
        await s.rollback()


async def test_absorb_adds_the_absorbed_storys_sum():
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    async with session_scope() as s:
        into, _ = await _story(s, _direction(), 3, f"into {tag}")
        small, _ = await _story(s, _direction(), 2, f"small {tag}")
        await stories.absorb(s, into, small)
        assert _close(await _stored(s, into), await _member_sum(s, into))
        unknown, _ = await _story(s, _direction(), 2, f"unknown {tag}")
        await s.execute(text("UPDATE stories SET gist_sum = NULL WHERE id = :s"), {"s": str(unknown)})
        await stories.absorb(s, into, unknown)
        assert await _stored(s, into) is None, "an unknown addend makes the sum unknown, never partial"
        await s.rollback()


async def test_two_joins_at_once_both_land_in_the_sum():
    """`gist_sum = gist_sum + v` re-reads the row a concurrent join committed."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    g = _direction()
    async with session_scope() as s:
        founder, a, b = [await _event_with_member(s, f"Race {k} {tag}", _at(g, 0.1)) for k in range(3)]
        sid = await stories._found(s, await stories._record(s, founder), "shadow")
    first_wrote = asyncio.Event()

    async def join(eid, *, hold: bool) -> None:
        async with session_scope() as s:
            await stories._join(s, await stories._record(s, eid), sid, 0.9, "event")
            if hold:
                first_wrote.set()
                await asyncio.sleep(0.3)  # the second join waits on this row lock

    async def second() -> None:
        await first_wrote.wait()
        await join(b, hold=False)

    try:
        await asyncio.gather(join(a, hold=True), second())
        async with session_scope() as s:
            assert _close(await _stored(s, sid), await _member_sum(s, sid))
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM story_events WHERE story_id = :s"), {"s": str(sid)})
            await s.execute(text("DELETE FROM stories WHERE id = :s"), {"s": str(sid)})


async def _extra_member(s, eid: uuid.UUID) -> None:
    """One more outlet's article on the record: the hero is the most-covered record."""
    src, raw, art = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await s.execute(text("INSERT INTO sources (id,slug,name,source_type) VALUES (:i,:s,:s,'rss')"),
                    {"i": str(src), "s": f"fixture-{src.hex[:8]}"})
    await s.execute(text("INSERT INTO raw_items (id,source_id,external_id,title,raw,relevance) "
                         "VALUES (:i,:s,:e,'fixture','{}'::jsonb,'relevant')"),
                    {"i": str(raw), "s": str(src), "e": f"ext-{raw.hex[:8]}"})
    await s.execute(text("INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count) "
                         "VALUES (:i,:r,'body','direct',1)"), {"i": str(art), "r": str(raw)})
    await s.execute(text("INSERT INTO event_memberships (id,event_id,article_id,match_type,is_survivor) "
                         "VALUES (:i,:e,:a,'embedding',false)"),
                    {"i": str(uuid.uuid4()), "e": str(eid), "a": str(art)})


async def _cast_member(s, name: str, eids: list[uuid.UUID]) -> None:
    ent = uuid.uuid4()
    await s.execute(text("INSERT INTO entities (id,slug,name,entity_type) VALUES (:i,:s,:n,'person')"),
                    {"i": str(ent), "s": f"t-{ent}", "n": name})
    for e in eids:
        await s.execute(text("INSERT INTO event_entities (id,event_id,entity_id,role) VALUES (:i,:e,:x,'subject')"),
                        {"i": str(uuid.uuid4()), "e": str(e), "x": str(ent)})


async def test_one_refresh_relabels_every_touched_story_in_a_fixed_number_of_statements():
    """Labels as the per-story loop gave them (hero's readable title, else its
    English headline, a running story keeps its title), from one read of every
    touched story and one write, never per story."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:6]
    async with session_scope() as s:
        a = [await _event_with_member(s, f"Alpha hero {tag}", _direction()),
             await _event_with_member(s, f"Alpha other {tag}", _direction())]
        b = [await _event_with_member(s, f"दिल्ली में बारिश {tag}", _direction()),
             await _event_with_member(s, f"Bravo other {tag}", _direction())]
        c = [await _event_with_member(s, f"Charlie {k} {tag}", _direction()) for k in range(2)]
        for hero in (a[0], b[0], c[1]):
            await _extra_member(s, hero)
        await s.execute(text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :e"),
                        {"e": str(b[0]), "p": f'{{"headlines": [{{"lang": "en", "title": "Rain in Delhi {tag}"}}]}}'})
        await s.execute(text("UPDATE events SET regions = ARRAY['IN-TN','IN-KA'] WHERE id = :e"), {"e": str(a[1])})
        await _cast_member(s, f"Person {tag}", a)
        sa, sb = await _story_of_records(s, a), await _story_of_records(s, b)
        sc = await _story_of_records(s, c, scope=f"A running story {tag}")
        statements = 0
        execute = s.execute

        async def counted(*args, **kwargs):
            nonlocal statements
            statements += 1
            return await execute(*args, **kwargs)

        s.execute = counted
        await stories.refresh_stories(s)
        s.execute = execute
        rows = {r.id: r for r in (await s.execute(text(
            'SELECT id, label, "cast", hero_event_id, regions FROM stories WHERE id = ANY(CAST(:i AS uuid[]))'),
            {"i": [str(sa), str(sb), str(sc)]})).all()}
        assert (rows[sa].label, rows[sa].hero_event_id) == (f"Alpha hero {tag}", a[0])
        assert rows[sa].cast == [f"Person {tag}"] and rows[sa].regions == ["IN-KA", "IN-TN"]
        assert (rows[sb].label, rows[sb].hero_event_id) == (f"Rain in Delhi {tag}", b[0])
        assert (rows[sc].label, rows[sc].hero_event_id) == ("x", c[1]), "a running story keeps its title"
        assert statements <= 5, f"{statements} statements: relabelled per story"
        await s.rollback()
