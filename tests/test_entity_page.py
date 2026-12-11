"""Audit H29: the actor pages the cast chips point at. A page exists for every
entity on a record; only one with enough records asks to be indexed."""

import json
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.queries.entities import INDEXABLE_MIN_RECORDS, indexable_sql
from api.routes.entity import schema_type
from common.db import session_scope
from common.models import Entity, Event, EventEntity


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("person", "Person"),
        ("company", "Organization"),
        ("government", "GovernmentOrganization"),
        ("place", "Place"),
        # Production's own junk types, which must not assert something false.
        ("government|subject", "GovernmentOrganization"),
        ("org  anization", "Thing"),
        ("personist|personrole|subjectaffected", "Thing"),
        (None, "Thing"),
    ],
)
def test_the_extractors_loose_vocabulary_maps_to_schema_or_thing(raw, expected):
    assert schema_type(raw) == expected


def test_the_indexable_rule_takes_a_column_never_a_value():
    assert "ee_i.entity_id = en.id" in indexable_sql("en.id")
    with pytest.raises(ValueError):
        indexable_sql("'x' OR 1=1 --")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


# Every actor this module seeds: "Test Actor" (_seed) and "Fat <tag>" / "Thin <tag>" (_seed_actor).
_SEEDED_ACTORS = "en.slug ~ '^t-[0-9a-f]{10}$' AND en.name ~ '^(Test Actor|(Fat|Thin) [0-9a-f]{8})$'"


@pytest.fixture(autouse=True)
async def _remove_seeded_records():
    """Records dated now, left behind, crowd the feed tests out of their first 100
    items on a reused database (test_geo, T-032-d). Every record seeded here hangs
    off a seeded actor, so the actors find them — an earlier run's leftovers too."""
    yield
    if not await _db_reachable():
        return
    async with session_scope() as s:
        actors = f"SELECT en.id FROM entities en WHERE {_SEEDED_ACTORS}"
        events = (await s.execute(text(
            f"SELECT DISTINCT event_id FROM event_entities WHERE entity_id IN ({actors})"
        ))).scalars().all()
        await s.execute(text("DELETE FROM event_entities WHERE event_id = ANY(:e)"), {"e": events})
        await s.execute(text("DELETE FROM events WHERE id = ANY(:e)"), {"e": events})
        await s.execute(text(f"DELETE FROM entities en WHERE {_SEEDED_ACTORS}"))


# Two outlets: a record of one outlet is not indexed (common/outlets.record_indexable),
# so it does not count toward its actors' pages either.
# Neither is a row in sources (the migration seeds the real ones): one registered
# slug beside an unregistered one counts as one publisher (outlets.publishers_of).
CORROBORATED = ["the_hindu", "the_ndtv"]


async def _seed(n_records: int, sources: list[str] = CORROBORATED, times: list[datetime] | None = None) -> str:
    slug = f"t-{uuid.uuid4().hex[:10]}"
    async with session_scope() as s:
        ent = Entity(id=uuid.uuid4(), slug=slug, name="Test Actor", entity_type="person")
        s.add(ent)
        await s.flush()
        for i in range(n_records):
            ev = Event(
                id=uuid.uuid4(), title=f"Record {i}", sector="politics", regions=["IN"],
                last_updated_at=times[i] if times else datetime.now(UTC), projection={"source_slugs": sources},
            )
            s.add(ev)
            await s.flush()
            s.add(EventEntity(event_id=ev.id, entity_id=ent.id, role="subject"))
    return slug


async def _get(path: str):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(path)


async def test_an_actor_with_records_is_indexable_and_lists_them_newest_first():
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(INDEXABLE_MIN_RECORDS)
    r = await _get(f"/api/v1/entity/{slug}")
    assert r.status_code == 200
    body = r.json()
    assert body["entity"]["slug"] == slug
    assert body["entity"]["schema_type"] == "Person"
    assert body["record_count"] == INDEXABLE_MIN_RECORDS
    assert body["indexable"] is True
    assert len(body["records"]) == INDEXABLE_MIN_RECORDS
    times = [x["id"] for x in body["records"]]
    assert len(set(times)) == INDEXABLE_MIN_RECORDS


async def test_a_thin_actor_still_has_a_page_but_declines_indexing():
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(INDEXABLE_MIN_RECORDS - 1)
    body = (await _get(f"/api/v1/entity/{slug}")).json()
    assert body["record_count"] == INDEXABLE_MIN_RECORDS - 1
    assert body["indexable"] is False, "a stub must not ask to be indexed"
    assert body["records"], "but the chip that links here must still land on something"


async def test_an_actor_in_three_records_is_still_a_stub():
    """Crawl of 2026-09-27: 29 of 100 indexable actor pages had under 150 words
    of text, and 28 of those were actors in exactly three records. Google files
    pages like that under "crawled - currently not indexed". Four is the floor
    where they stop being thin (1 of 71); the sitemap follows the same number."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(3)
    body = (await _get(f"/api/v1/entity/{slug}")).json()
    assert body["record_count"] == 3 and body["indexable"] is False


async def test_a_record_from_a_raw_record_feed_alone_is_still_on_its_actors_page():
    """Kept out of the feed (SERVED), never off an actor's page (LISTED)."""
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.records import CVE_ONLY_SOURCES

    slug = await _seed(2, sources=sorted(CVE_ONLY_SOURCES)[:1])
    body = (await _get(f"/api/v1/entity/{slug}")).json()
    assert body["record_count"] == 2 and len(body["records"]) == 2


async def test_an_actor_whose_records_are_all_one_outlet_is_a_stub_everywhere():
    """Search Console, 2026-11-02: 7,953 pages discovered and not crawled. 11,120 of
    27,824 indexable actor pages listed fewer than two records that are indexed
    themselves, so the page was a list of one-outlet rewrites Google already has.
    The floor now counts only indexed records, on the page, the chips and the sitemap."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(INDEXABLE_MIN_RECORDS + 2, sources=["the_hindu"])
    body = (await _get(f"/api/v1/entity/{slug}")).json()
    assert body["record_count"] == INDEXABLE_MIN_RECORDS + 2, "the page still lists every record"
    assert body["indexable"] is False
    listed = {e["slug"] for e in (await _get("/api/v1/sitemap/entities")).json()["entities"]}
    assert slug not in listed
    async with session_scope() as s:
        chip = (await s.execute(text(f"SELECT {indexable_sql('en.id')} FROM entities en WHERE en.slug = :s"), {"s": slug})).scalar_one()
    assert chip is False, "a chip linking here must say nofollow too"


async def _add_one_outlet_records(slug: str, n: int) -> None:
    async with session_scope() as s:
        eid = (await s.execute(text("SELECT id FROM entities WHERE slug = :s"), {"s": slug})).scalar_one()
        for i in range(n):
            ev = Event(id=uuid.uuid4(), title=f"One outlet {i}", sector="politics", regions=["IN"],
                       last_updated_at=datetime.now(UTC), projection={"source_slugs": ["the_hindu"]})
            s.add(ev)
            await s.flush()
            s.add(EventEntity(event_id=ev.id, entity_id=eid, role="subject"))


@pytest.mark.parametrize("corroborated", [INDEXABLE_MIN_RECORDS - 1, INDEXABLE_MIN_RECORDS, INDEXABLE_MIN_RECORDS + 3])
async def test_the_count_is_every_record_and_the_floor_only_the_indexed_ones(corroborated):
    """The floor is read as "are there at least four", not counted to the end (T-031-b:
    the full count ran the outlet rule on all 15,619 of a large actor's records)."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(corroborated)
    await _add_one_outlet_records(slug, 5)
    async with session_scope() as s:  # a record with no reports is not served, so not counted
        eid = (await s.execute(text("SELECT id FROM entities WHERE slug = :s"), {"s": slug})).scalar_one()
        ev = Event(id=uuid.uuid4(), title="No reports", sector="politics", regions=["IN"],
                   last_updated_at=datetime.now(UTC), projection={"source_slugs": []})
        s.add(ev)
        await s.flush()
        s.add(EventEntity(event_id=ev.id, entity_id=eid, role="subject"))
    body = (await _get(f"/api/v1/entity/{slug}")).json()
    assert body["record_count"] == corroborated + 5
    assert body["indexable"] is (corroborated >= INDEXABLE_MIN_RECORDS)


async def test_older_records_page_past_the_newest():
    """An actor page printed "4630 stories · the latest 30" with no way to the rest
    (2026-11-02); `offset` pages the list, newest first, without repeats."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(5)
    first = [r["id"] for r in (await _get(f"/api/v1/entity/{slug}?limit=2")).json()["records"]]
    second = [r["id"] for r in (await _get(f"/api/v1/entity/{slug}?limit=2&offset=2")).json()["records"]]
    last = [r["id"] for r in (await _get(f"/api/v1/entity/{slug}?limit=2&offset=4")).json()["records"]]
    assert len(first) == 2 and len(second) == 2 and len(last) == 1
    assert not set(first) & set(second) and not set(second) & set(last)
    assert (await _get(f"/api/v1/entity/{slug}?offset=-1")).status_code == 422


# Two tie groups, so a page boundary (limit 2) falls inside each.
_TIED_HOURS = [0, 1, 1, 1, 2, 2, 3]
_PAGE_KEYS = {"entity", "record_count", "indexable", "records", "role", "quote_count", "reported_count",
              "quoted_records", "quotes_window", "quotes"}


async def _seed_tied(hours: list[int] = _TIED_HOURS) -> tuple[str, list[str]]:
    """Records with tied times, and their ids in the list's order by an independent query."""
    slug = await _seed(len(hours), times=[_LONG_AGO + timedelta(hours=h) for h in hours])
    async with session_scope() as s:
        ref = (await s.execute(text(
            "SELECT e.id::text FROM events e JOIN event_entities ee ON ee.event_id = e.id "
            "JOIN entities en ON en.id = ee.entity_id WHERE en.slug = :s ORDER BY e.last_updated_at DESC, e.id"
        ), {"s": slug})).scalars().all()
    return slug, list(ref)


async def test_the_offset_reply_is_unchanged_apart_from_the_cursor():
    if not await _db_reachable():
        pytest.skip("no database")
    slug, ref = await _seed_tied()
    for offset in (0, 2, 4, 6):
        body = (await _get(f"/api/v1/entity/{slug}?limit=2&offset={offset}")).json()
        assert set(body) == _PAGE_KEYS | {"next_before"}
        assert [r["id"] for r in body["records"]] == ref[offset:offset + 2]
        assert (body["next_before"] is None) == (offset == 6)


async def test_paging_by_before_yields_the_offset_list_exactly():
    """T-031 phase 5: `?before=` pages the list in its own order (last_updated_at DESC, id),
    so a tie split across two pages is neither repeated nor skipped."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug, ref = await _seed_tied()
    by_offset = []
    for offset in (0, 2, 4, 6):
        by_offset += [r["id"] for r in (await _get(f"/api/v1/entity/{slug}?limit=2&offset={offset}")).json()["records"]]
    by_cursor, path = [], f"/api/v1/entity/{slug}?limit=2"
    for _ in range(len(ref)):
        body = (await _get(path)).json()
        by_cursor += [r["id"] for r in body["records"]]
        if body["next_before"] is None:
            break
        path = f"/api/v1/entity/{slug}?limit=2&before={quote(body['next_before'])}"
    assert by_cursor == by_offset == ref


async def test_a_cursor_and_an_offset_together_skip_from_the_cursor():
    if not await _db_reachable():
        pytest.skip("no database")
    slug, ref = await _seed_tied()
    cursor = (await _get(f"/api/v1/entity/{slug}?limit=2")).json()["next_before"]
    body = (await _get(f"/api/v1/entity/{slug}?limit=2&before={quote(cursor)}&offset=1")).json()
    assert [r["id"] for r in body["records"]] == ref[3:5]


async def test_a_last_page_of_exactly_limit_rows_has_no_cursor():
    if not await _db_reachable():
        pytest.skip("no database")
    slug, ref = await _seed_tied([0, 1, 1, 1, 2, 2])
    by_offset = (await _get(f"/api/v1/entity/{slug}?limit=2&offset=4")).json()
    assert [r["id"] for r in by_offset["records"]] == ref[4:6] and by_offset["next_before"] is None
    body, pages = (await _get(f"/api/v1/entity/{slug}?limit=2")).json(), 1
    while body["next_before"] is not None and pages < len(ref):
        body = (await _get(f"/api/v1/entity/{slug}?limit=2&before={quote(body['next_before'])}")).json()
        pages += 1
    assert pages == 3 and [r["id"] for r in body["records"]] == ref[4:6]


async def test_entity_records_always_plan_for_their_own_cursor():
    """asyncpg prepares statements, so from the 6th run on a pooled connection Postgres may
    switch to a generic plan that ignores the `<= :t` bound (prod BJP: 10-20 ms → 1.6 s)."""
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.entities import entity_records

    slug = await _seed(1)
    async with session_scope() as s:
        eid = (await s.execute(text("SELECT id FROM entities WHERE slug = :s"), {"s": slug})).scalar_one()
        await entity_records(s, eid, 2, 0)
        mode = (await s.execute(text("SELECT current_setting('plan_cache_mode')"))).scalar_one()
    assert mode == "force_custom_plan"


@pytest.mark.parametrize("before", [
    "garbage",
    "2026-01-01T00:00:00~00000000-0000-0000-0000-000000000001",  # no zone
    "2026-01-01T00:00:00+00:00~not-a-uuid",
])
async def test_a_malformed_cursor_is_a_422_like_the_story_routes(before):
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(1)
    story = await _get(f"/api/v1/trending/no-such-story/developments?before={quote(before)}")
    for s in (slug, "no-such-actor-here"):
        r = await _get(f"/api/v1/entity/{s}?before={quote(before)}")
        assert r.status_code == 422 and story.status_code == 422
        assert r.json() == story.json()


async def test_an_unknown_actor_is_404_not_an_empty_page():
    if not await _db_reachable():
        pytest.skip("no database")
    assert (await _get("/api/v1/entity/no-such-actor-here")).status_code == 404


async def test_the_entity_sitemap_lists_only_what_clears_the_floor():
    if not await _db_reachable():
        pytest.skip("no database")
    fat, thin = await _seed(INDEXABLE_MIN_RECORDS), await _seed(1)
    listed = {e["slug"] for e in (await _get("/api/v1/sitemap/entities")).json()["entities"]}
    assert fat in listed and thin not in listed


# Out of the feed's window: the shared test database serves the feed tests too,
# and records dated now crowd theirs out (test_geo).
_LONG_AGO = datetime.now(UTC) - timedelta(days=60)


async def _seed_actor(name: str, events: list[uuid.UUID], extra: int) -> None:
    """An actor on each of `events` plus `extra` records of its own."""
    async with session_scope() as s:
        ent = Entity(id=uuid.uuid4(), slug=f"t-{uuid.uuid4().hex[:10]}", name=name, entity_type="person")
        s.add(ent)
        await s.flush()
        for _ in range(extra):
            ev = Event(id=uuid.uuid4(), title="Other", sector="politics", regions=["IN"],
                       last_updated_at=_LONG_AGO, projection={"source_slugs": CORROBORATED})
            s.add(ev)
            events = [*events, ev.id]
        await s.flush()
        for eid in events:
            s.add(EventEntity(event_id=eid, entity_id=ent.id, role="subject"))


async def test_a_record_tells_the_page_which_of_its_actors_are_stubs():
    """Crawlers found the 75k noindex stub pages through the record's chips: 85%
    of crawled entity pages were stubs (2026-09-27). The record says which, so the
    link can be nofollow; the rule is the entity page's own, never a second one."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    async with session_scope() as s:
        ev = Event(id=uuid.uuid4(), title="The record", sector="politics", regions=["IN"],
                   last_updated_at=_LONG_AGO, projection={"source_slugs": CORROBORATED})
        s.add(ev)
    await _seed_actor(f"Fat {tag}", [ev.id], extra=INDEXABLE_MIN_RECORDS - 1)
    await _seed_actor(f"Thin {tag}", [ev.id], extra=INDEXABLE_MIN_RECORDS - 2)
    body = (await _get(f"/api/v1/events/{ev.id}")).json()
    flags = {e["name"]: e["indexable"] for e in body["entities"]}
    assert flags == {f"Fat {tag}": True, f"Thin {tag}": False}


async def test_a_storys_cast_says_which_actors_are_stubs():
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.stories import _cast_refs

    tag = uuid.uuid4().hex[:8]
    await _seed_actor(f"Fat {tag}", [], extra=INDEXABLE_MIN_RECORDS)
    await _seed_actor(f"Thin {tag}", [], extra=1)
    async with session_scope() as s:
        refs = await _cast_refs(s, [f"Fat {tag}", f"Thin {tag}", f"Nobody {tag}"])
    assert [(r["name"], r["slug"] is not None, r["indexable"]) for r in refs] == [
        (f"Fat {tag}", True, True), (f"Thin {tag}", True, False), (f"Nobody {tag}", False, False),
    ]


async def _actor_and_records(slug: str) -> tuple[uuid.UUID, list[str]]:
    async with session_scope() as s:
        eid = (await s.execute(text("SELECT id FROM entities WHERE slug = :s"), {"s": slug})).scalar_one()
        ids = (await s.execute(text(
            "SELECT e.id::text FROM events e JOIN event_entities ee ON ee.event_id = e.id "
            "WHERE ee.entity_id = :e ORDER BY e.last_updated_at DESC, e.id"
        ), {"e": eid})).scalars().all()
    return eid, list(ids)


async def test_a_record_merged_away_is_not_counted_listed_or_in_the_sitemap():
    """T-096-b phase 2: the actor page reads the listing, which holds no record merged
    away, so a cast row the merge left behind no longer lifts the actor over the floor."""
    if not await _db_reachable():
        pytest.skip("no database")
    slug = await _seed(INDEXABLE_MIN_RECORDS, times=[_LONG_AGO + timedelta(hours=h) for h in range(4)])
    _, ids = await _actor_and_records(slug)
    async with session_scope() as s:
        await s.execute(text("UPDATE events SET merged_into = :s WHERE id = :a"), {"s": ids[1], "a": ids[0]})

    body = (await _get(f"/api/v1/entity/{slug}")).json()
    listed = {e["slug"] for e in (await _get("/api/v1/sitemap/entities")).json()["entities"]}

    assert body["record_count"] == INDEXABLE_MIN_RECORDS - 1 and body["indexable"] is False
    assert [r["id"] for r in body["records"]] == ids[1:]
    assert slug not in listed


async def test_the_sitemap_dates_an_actor_by_its_newest_record():
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.entities import sitemap_entity_rows

    times = [_LONG_AGO + timedelta(hours=h) for h in (3, 0, 7, 1)]
    slug = await _seed(INDEXABLE_MIN_RECORDS, times=times)

    async with session_scope() as s:
        rows = {r.slug: r for r in await sitemap_entity_rows(s)}

    assert (rows[slug].last_updated_at, rows[slug].n) == (max(times), INDEXABLE_MIN_RECORDS)


def _nodes(node: dict, depth: int = 0) -> list[str]:
    """The plan as one line a node, to read a failure by."""
    line = (f"{'  ' * depth}{node['Node Type']} {node.get('Relation Name', '')} {node.get('Index Name', '')} "
            f"rows={node['Actual Rows']} loops={node['Actual Loops']} {node.get('Index Cond', '')}")
    return [line] + [ln for child in node.get("Plans", []) for ln in _nodes(child, depth + 1)]


def _events_reads(node: dict) -> list[dict]:
    own = [node] if node.get("Relation Name") == "events" else []
    return own + [r for child in node.get("Plans", []) for r in _events_reads(child)]


async def test_an_actor_page_opens_only_its_page_rows_of_events():
    """T-096-b phase 2: the page is sorted and cut on the listing, then events is entered
    once a row it returns, not once a record of the actor (a magnet has 15k)."""
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.entities import entity_records

    slug = await _seed(10, times=[_LONG_AGO + timedelta(hours=h) for h in range(10)])
    eid, ids = await _actor_and_records(slug)

    class Last:
        def __init__(self, s):
            self.s, self.last = s, None

        async def execute(self, stmt, params=None):
            self.last = (stmt, params or {})
            return await self.s.execute(stmt, params or {})

    async with session_scope() as s:
        db = Last(s)
        rows = await entity_records(db, eid, 3, 0)
        stmt, params = db.last
        # A test database's few events make one scan of the table the cheapest plan whatever
        # the statement; priced out, events is entered per row the statement hands it (on a
        # near-empty table the planner may still read its whole index each time: so loops).
        for knob in ("enable_seqscan", "enable_hashjoin", "enable_mergejoin", "enable_material"):
            await s.execute(text(f"SET LOCAL {knob} = off"))
        plan = (await s.execute(text(f"EXPLAIN (ANALYZE, FORMAT JSON) {stmt.text}"), params)).scalar_one()

    assert [str(r["id"]) for r in rows] == ids[:3]
    plan = json.loads(plan) if isinstance(plan, str) else plan
    reads, why = _events_reads(plan[0]["Plan"]), "\n".join(_nodes(plan[0]["Plan"]))
    assert reads and all(r["Parent Relationship"] == "Inner" for r in reads), why
    assert sum(r["Actual Loops"] for r in reads) <= 3 + 1, why
