"""Audit H29: the actor pages the cast chips point at. A page exists for every
entity on a record; only one with enough records asks to be indexed."""

import uuid
from datetime import UTC, datetime, timedelta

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


# Two outlets: a record of one outlet is not indexed (common/outlets.record_indexable),
# so it does not count toward its actors' pages either.
CORROBORATED = ["the_hindu", "ndtv"]


async def _seed(n_records: int, sources: list[str] = CORROBORATED) -> str:
    slug = f"t-{uuid.uuid4().hex[:10]}"
    async with session_scope() as s:
        ent = Entity(id=uuid.uuid4(), slug=slug, name="Test Actor", entity_type="person")
        s.add(ent)
        await s.flush()
        for i in range(n_records):
            ev = Event(
                id=uuid.uuid4(), title=f"Record {i}", sector="politics", regions=["IN"],
                last_updated_at=datetime.now(UTC), projection={"source_slugs": sources},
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
