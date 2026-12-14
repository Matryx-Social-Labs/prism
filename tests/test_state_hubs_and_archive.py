"""State hubs and the day archive (marketing audit 02, P1-1 and P1-2).

Both are counted from the record and ask to be indexed only above a floor of
records from two or more outlets. A day Prism did not read says so and counts
nothing; a day after which Prism stopped reading is not settled.
"""

import datetime as dt
import functools
import json
import uuid
from types import SimpleNamespace

import pytest
from fastapi import Response
from fastapi.encoders import jsonable_encoder
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.queries.entities import INDEXABLE_MIN_RECORDS
from api.routes.hubs import (
    DAY_FLOOR,
    HUB_FLOOR,
    IST,
    day_bounds,
    day_indexable,
    ist_today,
    parse_day,
    reading,
)
from common import outlets
from common.db import get_db, session_scope
from common.regions import HUB_SLUGS, HUB_STATES, state_slug

# ── Pure rules ──────────────────────────────────────────────────────────────


def test_every_hub_slug_round_trips_to_its_code():
    assert len(HUB_STATES) == 33
    assert {HUB_SLUGS[state_slug(n)] for c, n in HUB_STATES} == {c for c, _ in HUB_STATES}
    assert HUB_SLUGS["jammu-and-kashmir"] == "IN-JK"
    assert HUB_SLUGS["uttarakhand"] == "IN-UK"
    assert "andaman-and-nicobar" not in HUB_SLUGS, (
        "no hub, so its entity page is not deferred to one"
    )


@pytest.mark.parametrize(
    "raw", ["2026-9-27", "2026-02-30", "27-09-2026", "2026-09-27T00:00", "20260927", "today", ""]
)
def test_a_malformed_day_is_not_a_day(raw):
    assert parse_day(raw) is None


def test_the_day_is_the_ist_calendar_day():
    assert parse_day("2026-09-27") == dt.date(2026, 9, 27)
    assert ist_today(dt.datetime(2026, 9, 28, 20, 0, tzinfo=dt.UTC)) == dt.date(2026, 9, 29)
    start, end = day_bounds(dt.date(2026, 9, 28))
    assert start == dt.datetime(2026, 9, 27, 18, 30, tzinfo=dt.UTC)
    assert end - start == dt.timedelta(days=1)


def _at(day: dt.date, hh: int, mm: int) -> dt.datetime:
    return dt.datetime.combine(day, dt.time(hh, mm), IST)


D = dt.date(2026, 9, 28)


def test_reading_says_what_was_read():
    assert reading(D, None, None, True)["read"] is False
    whole = reading(D, _at(D, 0, 1), _at(D, 23, 56), True)
    assert whole["read"] and whole["whole_day"] and whole["settled"]
    # 28 Sep 2026: read from midnight to 07:41 IST, then nothing since.
    stopped = reading(D, _at(D, 0, 0), _at(D, 7, 41), False)
    assert stopped["read"] and not stopped["whole_day"] and not stopped["settled"]
    assert (
        dt.datetime.fromisoformat(stopped["read_to"]).astimezone(IST).strftime("%H:%M") == "07:41"
    )


def test_a_day_asks_to_be_indexed_only_read_settled_and_at_the_floor():
    read = reading(D, _at(D, 0, 1), _at(D, 23, 56), True)
    assert day_indexable(read, DAY_FLOOR) is True
    assert day_indexable(read, DAY_FLOOR - 1) is False
    assert day_indexable(reading(D, _at(D, 0, 0), _at(D, 7, 41), False), 500) is False, (
        "stopped mid-day: not settled"
    )
    assert day_indexable(reading(D, None, None, True), None) is False, (
        "not read: never, whatever it holds"
    )


# ── Against the database ────────────────────────────────────────────────────


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _get(path: str):
    # Each request here must read the database it just seeded, not the
    # handlers' in-process cache (hubs.ttl_cached, covered by its own test).
    import api.routes.hubs as hubs

    hubs._memo.clear()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        return await c.get(path)


class Seed:
    """Rows a test inserts, removed afterwards: the local database is shared."""

    def __init__(self) -> None:
        self.tag = uuid.uuid4().hex[:8]
        self.events: list[str] = []
        self.entities: list[str] = []
        self.links: list[str] = []

    async def source(self, s) -> uuid.UUID:
        sid = uuid.uuid4()
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'rss')"),
            {"i": str(sid), "s": f"zz_{self.tag}_src"},
        )
        return sid

    async def article(self, s, sid: uuid.UUID, at: dt.datetime) -> None:
        rid = uuid.uuid4()
        await s.execute(
            text(
                "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance, observed_at) "
                "VALUES (:i, :s, :e, 'h', '{}'::jsonb, 'relevant', :w)"
            ),
            {"i": str(rid), "s": str(sid), "e": f"ext-{rid}", "w": at},
        )
        await s.execute(
            text(
                "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, created_at, fetched_at) "
                "VALUES (:i, :r, 'body', 'rss', 1, :w, :w)"
            ),
            {"i": str(uuid.uuid4()), "r": str(rid), "w": at},
        )

    async def record(
        self,
        s,
        outlets_: int,
        seen: dt.datetime,
        regions: list[str],
        subject: str = "politics.elections",
    ) -> str:
        eid = str(uuid.uuid4())
        slugs = [
            f"zz_{self.tag}_{i}" for i in range(outlets_)
        ]  # unregistered: each counts as its own outlet
        await s.execute(
            text(
                "INSERT INTO events (id, title, summary, sector, subject_path, regions, projection, first_seen_at, last_updated_at) "
                "VALUES (:i, :t, 's', 'politics', :sp, :r, CAST(:p AS jsonb), :w, :w)"
            ),
            {
                "i": eid,
                "t": f"Record {eid[:6]}",
                "sp": subject,
                "r": regions,
                "p": json.dumps({"source_slugs": slugs, "languages": ["en", "kn"]}),
                "w": seen,
            },
        )
        self.events.append(eid)
        return eid

    async def teardown(self) -> None:
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM event_entities WHERE id = ANY(CAST(:l AS uuid[]))"),
                {"l": self.links},
            )
            await s.execute(
                text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": self.events}
            )
            await s.execute(
                text("DELETE FROM entities WHERE id = ANY(CAST(:e AS uuid[]))"),
                {"e": self.entities},
            )
            await s.execute(
                text(
                    "DELETE FROM articles WHERE raw_item_id IN (SELECT ri.id FROM raw_items ri "
                    "JOIN sources src ON src.id = ri.source_id WHERE src.slug LIKE :p)"
                ),
                {"p": f"zz_{self.tag}_%"},
            )
            await s.execute(
                text(
                    "DELETE FROM raw_items WHERE source_id IN (SELECT id FROM sources WHERE slug LIKE :p)"
                ),
                {"p": f"zz_{self.tag}_%"},
            )
            await s.execute(
                text("DELETE FROM sources WHERE slug LIKE :p"), {"p": f"zz_{self.tag}_%"}
            )
        outlets.reset_cache()


# A day well before anything else in any database: Prism "first read" on it for
# the length of the test, so it and its neighbours are in and out of range.
FIRST = dt.date(2020, 1, 15)


@pytest.mark.asyncio(loop_scope="session")
async def test_the_day_archive_lists_what_was_first_seen_and_says_when_prism_was_not_reading():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    async with session_scope() as s:
        sid = await seed.source(s)
        await seed.article(s, sid, _at(FIRST, 11, 10))
        await seed.article(s, sid, _at(FIRST, 16, 1))
        await seed.article(
            s, sid, _at(FIRST + dt.timedelta(days=3), 9, 0)
        )  # Prism read again later: FIRST is settled
        multi = await seed.record(s, 2, _at(FIRST, 12, 0), ["IN"])
        single = await seed.record(s, 1, _at(FIRST, 13, 0), ["IN"])
    outlets.reset_cache()
    try:
        day = await _get(f"/api/v1/archive/{FIRST.isoformat()}")
        gap = await _get(f"/api/v1/archive/{(FIRST + dt.timedelta(days=1)).isoformat()}")
        before = await _get(f"/api/v1/archive/{(FIRST - dt.timedelta(days=1)).isoformat()}")
        today = await _get(f"/api/v1/archive/{ist_today().isoformat()}")
        malformed = await _get("/api/v1/archive/2020-1-15")
        index = await _get("/api/v1/archive")
    finally:
        await seed.teardown()

    assert day.status_code == 200
    body = day.json()
    assert body["read"] is True and body["whole_day"] is False and body["settled"] is True
    assert [i["id"] for i in body["items"]] == [multi], (
        "two outlets are listed; one is counted, not listed"
    )
    assert single not in {i["id"] for i in body["items"]}
    assert (body["records"], body["multi_outlet"], body["single_source"]) == (2, 1, 1)
    assert body["indexable"] is False, "under the floor"
    assert body["prev"] is None

    assert gap.status_code == 200
    not_read = gap.json()
    assert not_read["read"] is False
    assert not_read["records"] is None and not_read["multi_outlet"] is None, (
        "not read: not counted, never 0"
    )
    assert not_read["items"] == [] and not_read["indexable"] is False
    assert not_read["prev"] == FIRST.isoformat()

    assert before.status_code == 404, "before the first day Prism read"
    assert today.status_code == 404, "today's record is /feed"
    assert malformed.status_code == 404

    days = {d["date"]: d for d in index.json()["days"]}
    assert index.json()["first_day"] == FIRST.isoformat()
    assert days[FIRST.isoformat()]["multi_outlet"] == 1
    assert days[(FIRST + dt.timedelta(days=1)).isoformat()]["records"] is None
    assert (FIRST - dt.timedelta(days=1)).isoformat() not in days
    assert ist_today().isoformat() not in days


@pytest.mark.asyncio(loop_scope="session")
async def test_the_archive_index_counts_skip_merged_cve_only_and_sourceless_records():
    """first_seen_days reads event_listing (T-096-b): it must still drop a merged record,
    a CVE-feed-only one, one of no source and one whose projection names no sources at all."""
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries.records import CVE_ONLY_SOURCES

    day = dt.date(2020, 2, 10)
    seed = Seed()
    async with session_scope() as s:
        await seed.article(s, await seed.source(s), _at(day, 11, 0))
        served = await seed.record(s, 2, _at(day, 12, 0), ["IN"])
        merged, cve, empty, keyless = [await seed.record(s, 2, _at(day, 12, 0), ["IN"]) for _ in range(4)]
        await s.execute(text("UPDATE events SET merged_into = :t WHERE id = :i"), {"t": served, "i": merged})
        for eid, projection in (
            (cve, {"source_slugs": sorted(CVE_ONLY_SOURCES)[:1]}),
            (empty, {"source_slugs": []}),
            (keyless, {}),
        ):
            await s.execute(
                text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :i"),
                {"p": json.dumps(projection), "i": eid},
            )
    outlets.reset_cache()
    try:
        days = {d["date"]: d for d in (await _get("/api/v1/archive")).json()["days"]}
    finally:
        await seed.teardown()
    assert (days[day.isoformat()]["records"], days[day.isoformat()]["multi_outlet"]) == (1, 1)


@pytest.mark.asyncio(loop_scope="session")
async def test_a_state_hub_counts_its_records_and_asks_to_be_indexed_from_the_floor():
    if not await _db_reachable():
        pytest.skip("no database")
    code = "IN-PY"  # Puducherry: the fewest records anywhere, so the floor is ours to cross
    start = (await _get(f"/api/v1/regions/{code}")).json()
    if start["multi_outlet"] >= HUB_FLOOR:
        pytest.skip("the local database already clears the floor here")
    seed = Seed()
    now = dt.datetime.now(dt.UTC)
    try:
        async with session_scope() as s:
            ids = [
                await seed.record(
                    s, 2, now - dt.timedelta(hours=i + 1), ["IN", code], "civic.crime"
                )
                for i in range(HUB_FLOOR - 1 - start["multi_outlet"])
            ]
            await seed.record(
                s, 1, now, ["IN", code]
            )  # one source: counted in all, never towards the floor
            await seed.record(
                s, 2, now - dt.timedelta(days=40), ["IN", code]
            )  # outside the 30 days
        outlets.reset_cache()
        under = (await _get(f"/api/v1/regions/{code}")).json()
        async with session_scope() as s:
            ids.append(await seed.record(s, 2, now, ["IN", code], "civic.crime"))
        at = (await _get(f"/api/v1/regions/{code}")).json()
        hubs = {h["code"]: h for h in (await _get("/api/v1/regions/hubs")).json()["states"]}
        missing = await _get("/api/v1/regions/IN-XX")
    finally:
        await seed.teardown()

    assert under["multi_outlet"] == HUB_FLOOR - 1 and under["indexable"] is False
    assert under["records"] == start["records"] + HUB_FLOOR - start["multi_outlet"]
    assert at["multi_outlet"] == HUB_FLOOR and at["indexable"] is True
    assert set(ids) <= {i["id"] for i in at["items"]}
    assert any(
        s["root"] == "civic" and s["count"] >= HUB_FLOOR - start["multi_outlet"]
        for s in at["subjects"]
    )
    assert "kn" in at["languages"]
    assert at["slug"] == "puducherry"
    assert hubs[code]["multi_outlet"] == HUB_FLOOR and hubs[code]["indexable"] is True
    assert len(hubs) == 33
    assert missing.status_code == 404


@pytest.mark.asyncio(loop_scope="session")
async def test_a_states_own_name_is_left_out_of_the_entities_sitemap():
    """/entity/<state> 308s to the hub; offering it in a sitemap would send
    crawlers through a redirect to a page the sitemap already lists."""
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    actor = f"zz-{seed.tag}-actor"
    try:
        async with session_scope() as s:
            state_id = (
                await s.execute(text("SELECT id FROM entities WHERE slug = 'goa'"))
            ).scalar_one_or_none()
            if state_id is None:
                state_id = uuid.uuid4()
                seed.entities.append(str(state_id))
                await s.execute(
                    text(
                        "INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, 'goa', 'Goa', 'place')"
                    ),
                    {"i": str(state_id)},
                )
            actor_id = uuid.uuid4()
            seed.entities.append(str(actor_id))
            await s.execute(
                text(
                    "INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, 'An Actor', 'person')"
                ),
                {"i": str(actor_id), "s": actor},
            )
            for _ in range(INDEXABLE_MIN_RECORDS):  # two outlets: only indexed records count
                eid = await seed.record(s, 2, dt.datetime.now(dt.UTC), ["IN", "IN-GA"])
                for ent in (state_id, actor_id):
                    link = str(uuid.uuid4())
                    seed.links.append(link)
                    await s.execute(
                        text(
                            "INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:l, :e, :n, 'subject')"
                        ),
                        {"l": link, "e": eid, "n": str(ent)},
                    )
        listed = {e["slug"] for e in (await _get("/api/v1/sitemap/entities")).json()["entities"]}
    finally:
        await seed.teardown()
    assert actor in listed, "an ordinary actor over the floor is listed"
    assert "goa" not in listed
    assert not listed & set(HUB_SLUGS)


async def test_a_result_is_served_from_memory_and_errors_are_not_stored():
    # Review 2026-09-29: the scans ran on every direct call to the API.
    from fastapi import HTTPException, Response

    import api.routes.hubs as hubs

    hubs._memo.clear()
    calls = []

    @hubs.ttl_cached
    async def handler(key: str, response: Response, db=None):
        calls.append(key)
        if key == "missing":
            raise HTTPException(status_code=404)
        response.headers["Cache-Control"] = "public, s-maxage=600"
        return {"key": key}

    first, second = Response(), Response()
    assert await handler(key="a", response=first) == {"key": "a"}
    assert await handler(key="a", response=second) == {"key": "a"}
    assert calls == ["a"] and second.headers["Cache-Control"] == "public, s-maxage=600"
    for _ in range(2):
        with pytest.raises(HTTPException):
            await handler(key="missing", response=Response())
    assert calls == ["a", "missing", "missing"], "a 404 is computed again, never cached"
    hubs._memo.clear()


async def test_an_absurd_date_is_a_404_not_a_500():
    for day in ("9999-12-31", "0001-01-01"):
        r = await _get(f"/api/v1/archive/{day}")
        assert r.status_code == 404, (day, r.status_code)


# ── The typed replies serve the handler's dict unchanged (T-030 phase 2) ────
# A response model silently drops a key it does not know, and would add a null
# for one the handler leaves out: the raw dict (`__wrapped__` skips the ttl
# cache) must equal the HTTP JSON, with every optional branch filled and empty.


async def _served_as_returned(path: str, handler, **args) -> dict:
    import api.routes.hubs as hubs

    hubs._memo.clear()
    async with session_scope() as s:
        raw = await handler.__wrapped__(response=Response(), db=s, **args)
    served = await _get(path)
    assert served.status_code == 200, served.text
    assert served.json() == jsonable_encoder(raw), path
    return raw


async def _quoted_record(s, seed: Seed, sid: uuid.UUID, speaker: tuple[str, str], code: str) -> None:
    """A record placed in the state from two outlets, whose report quotes the
    speaker word for word, and which names the speaker."""
    eid = await seed.record(s, 2, dt.datetime.now(dt.UTC), ["IN", code])
    rid, art = uuid.uuid4(), uuid.uuid4()
    quote = "We will open the new bridge before the monsoon."
    body = f"The minister spoke on Monday. “{quote}”"
    await s.execute(
        text(
            "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance, observed_at, url) "
            "VALUES (:i, :s, :e, 'h', '{}'::jsonb, 'relevant', now(), :u)"
        ),
        {"i": str(rid), "s": str(sid), "e": f"ext-{rid}", "u": f"https://zz.example/{rid}"},
    )
    await s.execute(
        text(
            "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, created_at, fetched_at) "
            "VALUES (:i, :r, :t, 'rss', 9, now(), now())"
        ),
        {"i": str(art), "r": str(rid), "t": body},
    )
    claim = {"speaker": speaker[1], "quote_text": quote, "quote_start": body.index(quote)}
    await s.execute(
        text(
            "INSERT INTO enrichments (id, article_id, summary, shared_fields) VALUES (:i, :a, 's', CAST(:c AS jsonb))"
        ),
        {"i": str(uuid.uuid4()), "a": str(art), "c": json.dumps({"claims": [claim]})},
    )
    await s.execute(
        text(
            "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
            "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"
        ),
        {"e": eid, "a": str(art)},
    )
    link = str(uuid.uuid4())
    seed.links.append(link)
    await s.execute(
        text(
            "INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:l, :e, :n, 'subject')"
        ),
        {"l": link, "e": eid, "n": speaker[0]},
    )


async def _insert_absent(s, sql: str, params: dict) -> str | None:
    """Insert unless a row with this slug exists; the id when inserted (to remove)."""
    row = (await s.execute(text(sql + " ON CONFLICT (slug) DO NOTHING RETURNING id"), params)).scalar_one_or_none()
    return str(row) if row else None


@pytest.mark.asyncio(loop_scope="session")
async def test_the_typed_hub_replies_are_the_handlers_dicts(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    import api.routes.hubs as hubs

    seed = Seed()
    code, empty = "IN-KA", "IN-SK"  # Karnataka has desks in ingestion/rss.py; Sikkim none
    added_sources: list[str] = []
    own_desks: set[tuple[str, str | None]] = set()  # (name, language) of the desks this test inserted
    try:
        async with session_scope() as s:
            # The state's desks, one with a language and one without.
            for slug, lang in (("prajavani", None), ("tv9kannada", "kn")):
                sid_ = await _insert_absent(
                    s,
                    "INSERT INTO sources (id, slug, name, source_type, language) VALUES (gen_random_uuid(), :s, :s, 'rss', :l)",
                    {"s": slug, "l": lang},
                )
                if sid_:
                    added_sources.append(sid_)
                    own_desks.add((slug, lang))
            state = await _insert_absent(
                s,
                "INSERT INTO entities (id, slug, name, entity_type, qid) VALUES (gen_random_uuid(), 'karnataka', 'Karnataka', 'place', 'Q1185')",
                {},
            )
            if state:
                seed.entities.append(state)
            speaker = (str(uuid.uuid4()), f"Zz Speaker {seed.tag}")
            seed.entities.append(speaker[0])
            await s.execute(
                text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :n, 'person')"),
                {"i": speaker[0], "s": f"zz-{seed.tag}-speaker", "n": speaker[1]},
            )
            sid = await seed.source(s)
            for _ in range(hubs.MIN_QUOTED):
                await _quoted_record(s, seed, sid, speaker, code)
        outlets.reset_cache()
        monkeypatch.setattr(outlets, "_monitored_cache", None)

        index = await _served_as_returned("/api/v1/regions/hubs", hubs.state_hubs)
        full = await _served_as_returned(f"/api/v1/regions/{code}", hubs.state_hub, code=code)
        bare = await _served_as_returned(f"/api/v1/regions/{empty}", hubs.state_hub, code=empty)
    finally:
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"),
                {"e": seed.events},
            )
            await s.execute(
                text(
                    "DELETE FROM enrichments WHERE article_id IN (SELECT a.id FROM articles a JOIN raw_items ri "
                    "ON ri.id = a.raw_item_id JOIN sources src ON src.id = ri.source_id WHERE src.slug LIKE :p)"
                ),
                {"p": f"zz_{seed.tag}_%"},
            )
            await s.execute(
                text("DELETE FROM sources WHERE id = ANY(CAST(:i AS uuid[]))"), {"i": added_sources}
            )
        await seed.teardown()
        monkeypatch.setattr(outlets, "_monitored_cache", None)

    assert {h["code"]: h["multi_outlet"] for h in index["states"]}[code] == hubs.MIN_QUOTED
    # Every optional branch filled ...
    assert full["qid"] and full["subjects"] and full["languages"] and full["items"]
    # The desks are real feeds (ingestion/rss.py), so a row already there is not
    # the test's: only the rows it inserted are held to what it wrote.
    assert full["desks"]
    assert {(d["name"], d["language"]) for d in full["desks"]} >= own_desks
    assert [sp["name"] for sp in full["speakers"]] == [speaker[1]]
    # ... and empty.
    assert bare["qid"] is None and bare["records"] == 0
    assert bare["subjects"] == bare["languages"] == bare["desks"] == bare["speakers"] == bare["items"] == []


@pytest.mark.asyncio(loop_scope="session")
async def test_the_typed_archive_replies_are_the_handlers_dicts():
    if not await _db_reachable():
        pytest.skip("no database")
    import api.routes.hubs as hubs

    seed = Seed()
    gap, listed, after = (FIRST + dt.timedelta(days=n) for n in (1, 2, 3))
    async with session_scope() as s:
        sid = await seed.source(s)
        for day in (FIRST, listed, after):  # read on these; not on `gap`
            await seed.article(s, sid, _at(day, 0, 5))
            await seed.article(s, sid, _at(day, 16, 0))
        await seed.record(s, 2, _at(listed, 12, 0), ["IN"])
        await seed.record(s, 1, _at(listed, 13, 0), ["IN"])
    outlets.reset_cache()
    try:
        index = await _served_as_returned("/api/v1/archive", hubs.archive_index)
        day = await _served_as_returned(f"/api/v1/archive/{listed}", hubs.archive_day, day=listed.isoformat())
        unread = await _served_as_returned(f"/api/v1/archive/{gap}", hubs.archive_day, day=gap.isoformat())
    finally:
        await seed.teardown()

    days = {d["date"]: d for d in index["days"]}
    assert days[listed.isoformat()]["read_from"] and days[gap.isoformat()]["records"] is None
    assert day["prev"] == FIRST.isoformat() and day["next"] == after.isoformat()
    assert day["read_from"] and day["records"] == 2 and day["single_source"] == 1
    assert day["languages"] and day["items"]
    assert unread["read_from"] is None and unread["records"] is None and unread["items"] == []


class _NothingRead:
    """A database Prism has never read into: the archive's first-day branch."""

    async def execute(self, *_a, **_k):
        return SimpleNamespace(all=lambda: [])


async def test_the_typed_archive_index_of_a_database_never_read_is_the_handlers_dict():
    import api.routes.hubs as hubs

    async def nothing_read():
        yield _NothingRead()

    hubs._memo.clear()
    raw = await hubs.archive_index.__wrapped__(response=Response(), db=_NothingRead())
    app.dependency_overrides[get_db] = nothing_read
    try:
        served = await _get("/api/v1/archive")
    finally:
        app.dependency_overrides.pop(get_db)
    assert raw["first_day"] is None and raw["days"] == []
    assert served.json() == jsonable_encoder(raw)


# ── event_listing: what a list reads instead of the projection (T-096-b) ──


async def _listing(s, eid: str):
    return (
        await s.execute(
            text(
                "SELECT first_seen_at, regions, source_slugs, sector, subject_path, last_updated_at "
                "FROM event_listing WHERE event_id = :i"
            ),
            {"i": eid},
        )
    ).one_or_none()


@pytest.mark.asyncio(loop_scope="session")
async def test_the_listing_follows_the_record_through_reports_merges_and_deletion():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    seen = dt.datetime(2020, 3, 1, 12, 0, tzinfo=dt.UTC)
    try:
        async with session_scope() as s:
            eid = await seed.record(s, 1, seen, ["IN", "IN-KA"])
            other = await seed.record(s, 1, seen, ["IN"])
            bare = str(uuid.uuid4())
            await s.execute(
                text(
                    "INSERT INTO events (id, title, summary, sector, regions, first_seen_at, last_updated_at) "
                    "VALUES (:i, 't', 's', 'politics', '{}', :w, :w)"
                ),
                {"i": bare, "w": seen},
            )
            seed.events.append(bare)
        async with session_scope() as s:
            row = await _listing(s, eid)
            assert (row.first_seen_at, row.regions, row.source_slugs) == (
                seen, ["IN", "IN-KA"], [f"zz_{seed.tag}_0"],
            )
            assert (row.sector, row.subject_path, row.last_updated_at) == ("politics", "politics.elections", seen)
            assert (await _listing(s, bare)).source_slugs is None, "no projection: NULL, word for word"
            two = [f"zz_{seed.tag}_0", f"zz_{seed.tag}_1"]
            await s.execute(
                text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :i"),
                {"p": json.dumps({"source_slugs": two, "languages": ["en"]}), "i": eid},
            )
            assert (await _listing(s, eid)).source_slugs == two, "a new report"
            version = "SELECT ctid::text FROM event_listing WHERE event_id = :i"
            before = (await s.execute(text(version), {"i": eid})).scalar()
            await s.execute(
                text(
                    "UPDATE events SET projection = projection || '{\"languages\": [\"hi\"]}', "
                    "sector = sector, subject_path = subject_path, last_updated_at = last_updated_at, "
                    "title = 'retitled' WHERE id = :i"
                ),
                {"i": eid},
            )
            assert (await s.execute(text(version), {"i": eid})).scalar() == before, (
                "other keys and unlisted columns only: the row is not written again"
            )
            await s.execute(text("UPDATE events SET regions = '{IN,IN-TN}' WHERE id = :i"), {"i": eid})
            assert (await _listing(s, eid)).regions == ["IN", "IN-TN"]
            await s.execute(text("UPDATE events SET merged_into = :o WHERE id = :i"), {"o": other, "i": eid})
            assert await _listing(s, eid) is None, "merged away: no row"
            await s.execute(text("UPDATE events SET merged_into = NULL WHERE id = :i"), {"i": eid})
            assert (await _listing(s, eid)).source_slugs == two, "un-merged: back"
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": eid})
            assert await _listing(s, eid) is None, "deleted with the record"
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
async def test_the_listing_follows_a_changed_sector_subject_path_and_last_update():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    seen = dt.datetime(2020, 3, 3, 12, 0, tzinfo=dt.UTC)
    later = seen + dt.timedelta(hours=5)
    try:
        async with session_scope() as s:
            eid = await seed.record(s, 1, seen, ["IN"])
        async with session_scope() as s:
            await s.execute(text("UPDATE events SET last_updated_at = :t WHERE id = :i"), {"t": later, "i": eid})
            assert (await _listing(s, eid)).last_updated_at == later, "a new last update"
            await s.execute(text("UPDATE events SET sector = 'sports' WHERE id = :i"), {"i": eid})
            assert (await _listing(s, eid)).sector == "sports", "a new sector"
            await s.execute(text("UPDATE events SET subject_path = 'sports.cricket' WHERE id = :i"), {"i": eid})
            assert (await _listing(s, eid)).subject_path == "sports.cricket", "a new subject"
    finally:
        await seed.teardown()


async def _explain(s, stmt, params: dict) -> str:
    return "\n".join(r[0] for r in await s.execute(text(f"EXPLAIN (VERBOSE) {stmt.text}"), params))


class _LastStatement:
    """A session that runs every statement and keeps the last: the query function's own."""

    def __init__(self, s) -> None:
        self.s, self.last = s, None

    async def execute(self, stmt, params=None):
        self.last = (stmt, params or {})
        return await self.s.execute(stmt, params or {})


@functools.cache
def _phase2_cases():
    from api.queries import entities as ent
    from api.queries import records as rec
    from api.queries import search as srch

    eid = uuid.uuid4()
    before = (dt.datetime(2026, 1, 1, tzinfo=dt.UTC), uuid.uuid4())
    return {
        "feed": lambda db: rec.feed_window(db, None, None, None),
        "feed_sectors": lambda db: rec.feed_window(db, ["politics", "sports"], None, None),
        "feed_state": lambda db: rec.feed_window(db, None, "IN-KA", "region"),
        "feed_national": lambda db: rec.feed_window(db, None, None, "national"),
        "feed_world": lambda db: rec.feed_window(db, None, None, "world"),
        "subject_record_count": lambda db: rec.subject_record_count(db, "politics"),
        "subject_counts": lambda db: rec.subject_counts(db),
        "subject_records": lambda db: rec.subject_records(db, "politics", 30),
        "entity_record_counts": lambda db: ent.entity_record_counts(db, eid),
        "entity_records": lambda db: ent.entity_records(db, eid, 30, 0),
        "entity_records_before": lambda db: ent.entity_records(db, eid, 30, 0, before),
        "quoted_records": lambda db: ent._quoted_records(db, eid, {"modi"}),
        "sitemap_entity_rows": lambda db: ent.sitemap_entity_rows(db),
        "search_rows": lambda db: srch.search_rows(db, "modi", ["modi"], 20),
    }


# Statements that count or list from the listing alone; the record page is never opened.
_NO_EVENTS = {"subject_record_count", "subject_counts", "entity_record_counts", "sitemap_entity_rows"}
# Statements that open events only for the rows they return, by key.
# Not search_rows: it still scans events (T-096-e).
_EVENTS_BY_KEY = {"feed", "feed_sectors", "feed_state", "feed_national", "feed_world",
                  "entity_records", "entity_records_before", "subject_records", "quoted_records"}
_PREDICATES = ("Filter:", "Join Filter:", "Sort Key:", "Group Key:", "Hash Cond:", "Index Cond:")


def _by_key(lines: list[str], i: int) -> bool:
    """events read at lines[i] by its key: on events_pkey, or a bitmap of events_pkey."""
    if "using events_pkey" in lines[i]:
        return True
    if not lines[i].startswith("Bitmap Heap Scan"):
        return False
    child = next(ln for ln in lines[i + 1:] if ln.startswith(("Bitmap Index Scan", "BitmapAnd", "BitmapOr")))
    return child.startswith("Bitmap Index Scan on events_pkey")


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize("name", sorted(_phase2_cases()))
async def test_the_serving_queries_pick_their_rows_on_the_listing(name):
    """T-096-b phase 2: a cold read of events.projection (336 MB out of line) or a walk of
    the events heap per candidate timed these out on production; the listing holds what
    they filter, sort and group on."""
    if not await _db_reachable():
        pytest.skip("no database")
    async with session_scope() as s:
        db = _LastStatement(s)
        await _phase2_cases()[name](db)
        if name in _EVENTS_BY_KEY:
            # A test database's few rows make a scan of events the cheapest plan whatever the
            # statement; with scans and hashed joins priced out, events is read the one way
            # the statement allows: by key, if that is all it allows.
            for knob in ("enable_seqscan", "enable_hashjoin", "enable_mergejoin"):
                await s.execute(text(f"SET LOCAL {knob} = off"))
        plan = await _explain(s, *db.last)
    lines = [ln.strip().removeprefix("->").strip() for ln in plan.splitlines()]
    assert "public.event_listing" in plan
    assert not [ln for ln in lines if ln.startswith(_PREDICATES) and "projection" in ln]
    if name in _NO_EVENTS:
        assert "public.events " not in plan
    if name in _EVENTS_BY_KEY:
        reads = [i for i, ln in enumerate(lines) if " on public.events " in ln]
        assert reads and all(_by_key(lines, i) for i in reads), [lines[i] for i in reads]


@pytest.mark.asyncio(loop_scope="session")
async def test_the_list_queries_read_the_listing_and_never_the_projection():
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries import hubs as q
    from api.queries.records import CVE_ONLY_JSON

    now = dt.datetime.now(dt.UTC)
    cve = {"cve_only": CVE_ONLY_JSON}
    statements = {
        "_RECENT_HUB_RECORDS": (q._RECENT_HUB_RECORDS, {"codes": ["IN-KA"], "days": 30, **cve}),
        "_FIRST_SEEN_DAYS": (q._FIRST_SEEN_DAYS, cve),
        "_DAY_RECORDS": (q._DAY_RECORDS, {"start": now - dt.timedelta(days=1), "end": now, **cve}),
    }
    async with session_scope() as s:
        for name, (stmt, params) in statements.items():
            plan = await _explain(s, stmt, params)
            assert "public.event_listing" in plan, name
            assert "public.events " not in plan and "projection" not in plan, name


@pytest.mark.asyncio(loop_scope="session")
async def test_a_record_with_no_outlet_slugs_is_still_in_the_feed_window():
    """The feed drops a record wholly from raw-record feeds, never one with no slugs at all
    (not SERVED: an empty list is not 'only raw-record feeds')."""
    if not await _db_reachable():
        pytest.skip("no database")
    from api.queries import records as rec

    seed = Seed()
    try:
        async with session_scope() as s:
            eid = await seed.record(s, 0, dt.datetime.now(dt.UTC), ["IN"])
        async with session_scope() as s:
            assert eid in {str(r["id"]) for r in await rec.feed_window(s, ["politics"], None, None)}
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
async def test_the_backfill_lists_every_record_that_is_not_merged_away_batch_by_batch():
    """The records that existed before the trigger (the migration's backfill), read a
    block a statement so the paging is crossed; rows of records merged away or gone are swept."""
    if not await _db_reachable():
        pytest.skip("no database")
    import importlib.util
    from pathlib import Path

    from common.db import get_engine

    path = Path(__file__).parent.parent / "db/versions/c6d9e7b01c93_event_listing.py"
    spec = importlib.util.spec_from_file_location("event_listing_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    seed = Seed()
    seen = dt.datetime(2020, 3, 2, 12, 0, tzinfo=dt.UTC)
    try:
        async with session_scope() as s:
            kept = [await seed.record(s, 2, seen, ["IN"]) for _ in range(5)]
            merged = await seed.record(s, 2, seen, ["IN"])
            await s.execute(text("UPDATE events SET merged_into = :t WHERE id = :i"), {"t": kept[0], "i": merged})
            # As before the migration: no rows; and two the trigger never dropped.
            await s.execute(text("DELETE FROM event_listing WHERE event_id = ANY(CAST(:i AS uuid[]))"), {"i": kept})
            gone = str(uuid.uuid4())
            await s.execute(
                text(
                    "INSERT INTO event_listing (event_id, first_seen_at, last_updated_at) "
                    "VALUES (:m, :w, :w), (:g, :w, :w)"
                ),
                {"m": merged, "g": gone, "w": seen},
            )
        async with get_engine().connect() as conn:
            conn = await conn.execution_options(isolation_level="AUTOCOMMIT")
            # The whole table is read, other tests' rows and dead blocks included: three
            # batches whatever its size (a block a batch was a statement per block of it).
            blocks = max(1, -(-((await conn.execute(migration._BLOCK_COUNT)).scalar() + 1) // 3))
            await conn.run_sync(migration.backfill, blocks)
            await conn.run_sync(migration.backfill, blocks)  # a re-run changes nothing
            listed = await conn.execute(
                text("SELECT count(*) FROM event_listing WHERE event_id = ANY(CAST(:i AS uuid[]))"), {"i": kept}
            )
            assert listed.scalar() == len(kept), "the backfill lists this test's records"
            # The reconcile alone, as for a record the batches never saw.
            await conn.execute(text("DELETE FROM event_listing WHERE event_id = :i"), {"i": kept[1]})
            await conn.execute(migration._MISSING)
        async with session_scope() as s:
            rows = [await _listing(s, eid) for eid in kept]
            assert all(r is not None and len(r.source_slugs) == 2 for r in rows)
            assert all(
                (r.sector, r.subject_path, r.last_updated_at) == ("politics", "politics.elections", seen)
                for r in rows
            ), "the backfill and the reconcile carry sector, subject and last update"
            assert await _listing(s, merged) is None, "merged away: swept"
            assert await _listing(s, gone) is None, "no such record: swept"
            plan = await s.execute(text(f"EXPLAIN {migration._BATCH.text}"), {"lo": 0, "hi": 1})
            assert "Tid Range Scan on events" in "\n".join(r[0] for r in plan), "a batch reads its blocks only"
    finally:
        await seed.teardown()
