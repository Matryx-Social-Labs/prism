"""event_search (T-037 phase 3a): one search document per record, kept by triggers on events
and event_entities. Nothing reads it yet; these hold the triggers to the document's rule:
title, summary, cast names (distinct, sorted), then the member headlines, a newline apart,
`core` the length before the headlines."""

import asyncio
import datetime as dt
import importlib.util
import json
import uuid
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from common.db import get_engine, session_scope
from tests.test_state_hubs_and_archive import Seed, _db_reachable

SEEN = dt.datetime(2020, 4, 1, 12, 0, tzinfo=dt.UTC)


def _expected(title: str, summary: str, cast: list[str], heads: list[str]) -> tuple[str, str, int]:
    core = f"{title}\n{summary}\n" + "\n".join(sorted(set(cast)))
    return title, core + "".join(f"\n{h}" for h in heads), len(core)


async def _doc(s, eid: str):
    row = (
        await s.execute(
            text("SELECT title, doc, core FROM event_search WHERE event_id = :i"), {"i": eid}
        )
    ).one_or_none()
    return tuple(row) if row else None


async def _version(s, eid: str) -> str:
    return (
        await s.execute(text("SELECT ctid::text FROM event_search WHERE event_id = :i"), {"i": eid})
    ).scalar()


async def _record(
    s, seed: Seed, title: str, summary: str | None = "s", projection: object = None
) -> str:
    eid = str(uuid.uuid4())
    await s.execute(
        text(
            "INSERT INTO events (id, title, summary, sector, regions, projection, first_seen_at, last_updated_at) "
            "VALUES (:i, :t, :s, 'politics', '{}', CAST(:p AS jsonb), :w, :w)"
        ),
        {
            "i": eid,
            "t": title,
            "s": summary,
            "p": None if projection is None else json.dumps(projection),
            "w": SEEN,
        },
    )
    seed.events.append(eid)
    return eid


async def _entity(s, seed: Seed, name: str) -> str:
    nid = str(uuid.uuid4())
    await s.execute(
        text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :n, 'person')"),
        {"i": nid, "s": f"zz-{seed.tag}-{nid[:8]}", "n": name},
    )
    seed.entities.append(nid)
    return nid


async def _link(s, seed: Seed, eid: str, nid: str) -> str:
    lid = str(uuid.uuid4())
    await s.execute(
        text(
            "INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:l, :e, :n, 'subject')"
        ),
        {"l": lid, "e": eid, "n": nid},
    )
    seed.links.append(lid)
    return lid


def _heads(*titles: str) -> dict:
    return {
        "headlines": [{"lang": "en", "title": t, "source_slug": "x"} for t in titles],
        "languages": ["en"],
    }


CAST_NAMES = ("Rao", "apple", "Banana", "Rao")  # two people named Rao; "C" order puts Banana first


@pytest.mark.asyncio(loop_scope="session")
async def test_the_document_follows_the_record_through_attach_retitle_headlines_merge_and_deletion():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            eid = await _record(s, seed, "Dam opens", projection=_heads("Dam opens today"))
            other = await _record(s, seed, "Other")
            assert await _doc(s, eid) == _expected("Dam opens", "s", [], ["Dam opens today"]), (
                "a new record"
            )
            for name in CAST_NAMES:
                await _link(s, seed, eid, await _entity(s, seed, name))
            assert await _doc(s, eid) == _expected("Dam opens", "s", [], ["Dam opens today"]), (
                "a new link refreshes at commit, not at its insert"
            )
        async with session_scope() as s:
            assert (await _doc(s, eid))[1] == "Dam opens\ns\nBanana\nRao\napple\nDam opens today", (
                "the cast, once each, in C order whatever the database's collation"
            )
            await s.execute(
                text("UPDATE events SET title = 'Dam shut', summary = NULL WHERE id = :i"),
                {"i": eid},
            )
            assert await _doc(s, eid) == _expected(
                "Dam shut", "", CAST_NAMES, ["Dam opens today"]
            ), "retitled, the summary gone"
            before = await _version(s, eid)
            await s.execute(text("UPDATE events SET summary = '' WHERE id = :i"), {"i": eid})
            assert await _version(s, eid) == before, (
                "a summary that reads the same: refreshed, but the row is not written again"
            )
            heads = ["Dam opens today", "ಅಣೆಕಟ್ಟು ತೆರೆಯಿತು"]
            await s.execute(
                text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :i"),
                {"p": json.dumps(_heads(*heads)), "i": eid},
            )
            assert await _doc(s, eid) == _expected("Dam shut", "", CAST_NAMES, heads), (
                "a new headline, in projection order"
            )
            survivor = await _doc(s, other)
            await s.execute(
                text("UPDATE events SET merged_into = :o WHERE id = :i"), {"o": other, "i": eid}
            )
            assert await _doc(s, eid) is None, "merged away: no row"
            assert await _doc(s, other) == survivor, "the survivor's own row is its own"
            await s.execute(text("UPDATE events SET merged_into = NULL WHERE id = :i"), {"i": eid})
            assert await _doc(s, eid) == _expected("Dam shut", "", CAST_NAMES, heads), (
                "un-merged: back"
            )
            await s.execute(text("DELETE FROM event_entities WHERE event_id = :i"), {"i": eid})
            assert await _doc(s, eid) == _expected("Dam shut", "", [], heads), "the cast unlinked"
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": eid})
            assert await _doc(s, eid) is None, "deleted with the record"
    finally:
        await seed.teardown()


async def _locked(eid: str) -> bool:
    """Whether another transaction holds the record's row: refresh_event_search locks it."""
    async with get_engine().connect() as probe:
        free = await probe.execute(
            text("SELECT 1 FROM event_search WHERE event_id = :i FOR UPDATE SKIP LOCKED"),
            {"i": eid},
        )
        return free.scalar() is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_report_that_leaves_the_headlines_and_cast_alone_refreshes_nothing():
    """Most writes to a record rewrite its projection or re-upsert its links: they must
    not reach refresh_event_search at all (the pipeline's hot path)."""
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            eid = await _record(s, seed, "Quiet", projection=_heads("Quiet day"))
            await _link(s, seed, eid, await _entity(s, seed, "Someone"))
        async with session_scope() as s:
            await s.execute(
                text(
                    "UPDATE events SET projection = projection || "
                    '\'{"languages": ["hi"], "source_count": 2}\' WHERE id = :i'
                ),
                {"i": eid},
            )
            assert not await _locked(eid), "a projection rewrite with the same headlines"
            await s.execute(
                text("UPDATE event_entities SET role = 'affected' WHERE event_id = :i"), {"i": eid}
            )
            assert not await _locked(eid), "a link's role changed, nothing moved"
            await s.execute(text("UPDATE events SET summary = 'other' WHERE id = :i"), {"i": eid})
            assert await _locked(eid), "the probe sees a refresh when one runs"
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize("mode", ["wrote", "no-row-yet", "holds-the-lock"])
async def test_two_writers_on_one_record_both_reach_the_document(mode: str):
    """The second writer must wait for the first and build from its committed links:
    after the first wrote the row, before the record had a row (the backfill has not
    reached it), and while the first holds the row between its lock and its write."""
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            eid = await _record(s, seed, "Race")
            first, second = await _entity(s, seed, "First"), await _entity(s, seed, "Second")
            if mode == "no-row-yet":
                await s.execute(text("DELETE FROM event_search WHERE event_id = :i"), {"i": eid})
        links = [str(uuid.uuid4()), str(uuid.uuid4())]
        seed.links.extend(links)
        insert = text(
            "INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:l, :e, :n, 'subject')"
        )
        async with get_engine().connect() as a, get_engine().connect() as b:
            await a.execute(insert, {"l": links[0], "e": eid, "n": first})
            if mode == "holds-the-lock":  # where refresh_event_search stands before its upsert
                await a.execute(
                    text("SELECT 1 FROM event_search WHERE event_id = :i FOR UPDATE"), {"i": eid}
                )
            else:
                await a.execute(text("SET CONSTRAINTS event_entities_search_insert IMMEDIATE"))

            async def writer_b() -> None:
                await b.execute(insert, {"l": links[1], "e": eid, "n": second})
                await b.commit()

            b_done = asyncio.create_task(writer_b())
            await asyncio.sleep(0.5)
            assert not b_done.done(), "the second writer waits for the first's row"
            await a.commit()
            await asyncio.wait_for(b_done, 10)
        async with session_scope() as s:
            assert await _doc(s, eid) == _expected("Race", "s", ["First", "Second"], []), (
                "neither writer's link is lost"
            )
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
async def test_a_renamed_entity_renames_every_record_that_names_it():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            records = [await _record(s, seed, f"N{i}") for i in range(2)]
            nid = await _entity(s, seed, "Old Spelling")
            for eid in records:
                await _link(s, seed, eid, nid)
        async with session_scope() as s:
            await s.execute(
                text("UPDATE entities SET name = 'New Spelling' WHERE id = :i"), {"i": nid}
            )
            for i, eid in enumerate(records):
                assert await _doc(s, eid) == _expected(f"N{i}", "s", ["New Spelling"], [])
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
async def test_a_bulk_fold_and_a_merge_move_the_cast_of_every_record_they_touch():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            records = [await _record(s, seed, f"R{i}") for i in range(3)]
            old, new = await _entity(s, seed, "Old Name"), await _entity(s, seed, "New Name")
            for eid in records:
                await _link(s, seed, eid, old)
            # One statement over three records, as tools/link_entities folds an entity.
            await s.execute(
                text("UPDATE event_entities SET entity_id = :n WHERE entity_id = :o"),
                {"n": new, "o": old},
            )
            for i, eid in enumerate(records):
                assert await _doc(s, eid) == _expected(f"R{i}", "s", ["New Name"], []), "folded"
            twin = await _entity(s, seed, "Zed")
            await _link(s, seed, records[0], twin)
        async with session_scope() as s:
            assert await _doc(s, records[0]) == _expected("R0", "s", ["New Name", "Zed"], [])
            # A record merge moves a link to the survivor (event_id changes).
            await s.execute(
                text(
                    "UPDATE event_entities SET event_id = :t WHERE event_id = :f AND entity_id = :n"
                ),
                {"t": records[1], "f": records[0], "n": twin},
            )
            assert await _doc(s, records[0]) == _expected("R0", "s", ["New Name"], []), (
                "the link left"
            )
            assert await _doc(s, records[1]) == _expected("R1", "s", ["New Name", "Zed"], []), (
                "the link arrived"
            )
    finally:
        await seed.teardown()


@pytest.mark.asyncio(loop_scope="session")
async def test_a_projection_of_any_shape_never_fails_the_write():
    if not await _db_reachable():
        pytest.skip("no database")
    seed = Seed()
    try:
        async with session_scope() as s:
            shapes = [
                None,
                {"headlines": "a string"},
                {"headlines": {"title": "an object"}},
                {
                    "headlines": [
                        {"title": None},
                        {"title": 7},
                        {"lang": "en"},
                        "loose",
                        {"title": "kept"},
                    ]
                },
                [1, 2],
                "scalar",
            ]
            rows = [await _record(s, seed, f"P{i}", projection=p) for i, p in enumerate(shapes)]
            got = [(await _doc(s, eid))[1] for eid in rows]
        assert got[0] == "P0\ns\n", "no projection: no headlines"
        assert got[1] == "P1\ns\n", "headlines not a list"
        assert got[2] == "P2\ns\n\nan object", "lax: a lone object is read as a list of one"
        assert got[3] == "P3\ns\n\n7\nkept", "only titles, nulls skipped"
        assert (got[4], got[5]) == ("P4\ns\n", "P5\ns\n")
    finally:
        await seed.teardown()


def _migration():
    path = next((Path(__file__).parent.parent / "db/versions").glob("*_event_search.py"))
    spec = importlib.util.spec_from_file_location("event_search_migration", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.asyncio(loop_scope="session")
async def test_the_backfill_writes_every_record_batch_by_batch_and_sweeps_the_rest():
    if not await _db_reachable():
        pytest.skip("no database")
    migration = _migration()
    seed = Seed()
    gone = str(uuid.uuid4())
    try:
        async with session_scope() as s:
            kept = [await _record(s, seed, f"K{i}", projection=_heads(f"h{i}")) for i in range(4)]
            nid = await _entity(s, seed, "Cast")
            await _link(s, seed, kept[0], nid)
            merged = await _record(s, seed, "M")
            await s.execute(
                text("UPDATE events SET merged_into = :t WHERE id = :i"),
                {"t": kept[0], "i": merged},
            )
            # As before the migration: no rows, and two the triggers never dropped.
            await s.execute(
                text("DELETE FROM event_search WHERE event_id = ANY(CAST(:i AS uuid[]))"),
                {"i": kept},
            )
            await s.execute(
                text(
                    "INSERT INTO event_search (event_id, title, doc, core) VALUES (:m, 'x', 'x', 1), (:g, 'x', 'x', 1)"
                ),
                {"m": merged, "g": gone},
            )
        async with get_engine().connect() as conn:
            conn = await conn.execution_options(isolation_level="AUTOCOMMIT")
            # One batch alone, over the block that holds kept[2]: it writes that row.
            block = (
                await conn.execute(
                    text("SELECT (ctid::text::point)[0]::bigint FROM events WHERE id = :i"),
                    {"i": kept[2]},
                )
            ).scalar()
            await conn.execute(migration._BATCH, {"lo": block, "hi": block + 1})
            assert (
                await conn.execute(
                    text("SELECT count(*) FROM event_search WHERE event_id = :i"), {"i": kept[2]}
                )
            ).scalar() == 1, "a batch fills the records in its blocks"
            blocks = max(1, -(-((await conn.execute(migration._BLOCK_COUNT)).scalar() + 1) // 3))
            await conn.run_sync(migration.backfill, blocks)
            versions = text(
                "SELECT array_agg(ctid::text ORDER BY event_id) FROM event_search "
                "WHERE event_id = ANY(CAST(:i AS uuid[]))"
            )
            first = (await conn.execute(versions, {"i": kept})).scalar()
            await conn.run_sync(migration.backfill, blocks)
            assert (await conn.execute(versions, {"i": kept})).scalar() == first, (
                "a re-run writes nothing"
            )
            await conn.execute(text("DELETE FROM event_search WHERE event_id = :i"), {"i": kept[1]})
            await conn.execute(migration._MISSING)
            index = text(
                "SELECT indexrelid::int, indisvalid FROM pg_index "
                "WHERE indexrelid = to_regclass('ix_event_search_doc_trgm')"
            )
            built = (await conn.execute(index)).one()
            await conn.run_sync(migration.build_index)
            assert (await conn.execute(index)).one() == built, "a valid index is kept"
            # A build cut off part-way leaves the index INVALID: it is dropped and built again.
            await conn.execute(
                text("UPDATE pg_index SET indisvalid = false WHERE indexrelid = :o"),
                {"o": built[0]},
            )
            await conn.run_sync(migration.build_index)
            rebuilt = (await conn.execute(index)).one()
            assert rebuilt[1] is True and rebuilt[0] != built[0], "an invalid index is rebuilt"
        async with session_scope() as s:
            assert await _doc(s, kept[0]) == _expected("K0", "s", ["Cast"], ["h0"])
            for i in (1, 2, 3):
                assert await _doc(s, kept[i]) == _expected(f"K{i}", "s", [], [f"h{i}"]), "filled"
            assert await _doc(s, merged) is None, "merged away: swept"
            assert await _doc(s, gone) is None, "no such record: swept"
            plan = await s.execute(text(f"EXPLAIN {migration._BATCH.text}"), {"lo": 0, "hi": 1})
            plan = "\n".join(r[0] for r in plan)
            ids_from = plan.split("CTE batch", 1)[-1].lstrip().split("\n", 1)[0]
            assert "Tid Range Scan on events" in ids_from, (
                f"a batch's ids come from its blocks:\n{plan}"
            )
            drift = await s.execute(
                text(
                    "SELECT count(*) FROM events e LEFT JOIN event_search s ON s.event_id = e.id "
                    "LEFT JOIN LATERAL event_search_doc(e.id) d ON true WHERE e.id = ANY(CAST(:k AS uuid[])) "
                    "AND (s.title, s.doc, s.core) IS DISTINCT FROM (d.title, d.doc, d.core)"
                ),
                {"k": kept},
            )
            assert drift.scalar() == 0, "the drift check reads 0 on what the backfill wrote"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM event_search WHERE event_id = :g"), {"g": gone})
        await seed.teardown()


class _Flaky(Exception):
    def __init__(self, sqlstate: str) -> None:
        self.sqlstate = sqlstate


class _Bind:
    """Fails its first `fails` statements with `sqlstate`, as the driver does."""

    def __init__(self, sqlstate: str, fails: int) -> None:
        self.sqlstate, self.fails, self.calls = sqlstate, fails, 0

    def execute(self, *_a: object) -> None:
        self.calls += 1
        if self.calls <= self.fails:
            raise DBAPIError("stmt", {}, _Flaky(self.sqlstate)) from _Flaky(self.sqlstate)


class _Building:
    """An index build left running by a killed start, done after `polls` looks."""

    def __init__(self, polls: int) -> None:
        self.polls, self.statements = polls, []

    def execute(self, statement, *_a: object) -> SimpleNamespace:
        sql = str(statement)
        self.statements.append(sql)
        if "pg_stat_progress_create_index" in sql:
            self.polls -= 1
            return SimpleNamespace(
                first=lambda: (42, "building index") if self.polls >= 0 else None
            )
        return SimpleNamespace(scalar=lambda: True)  # the index, valid once its build ended


def test_an_index_build_still_running_is_waited_for_not_dropped(monkeypatch):
    migration = _migration()
    monkeypatch.setattr(migration, "BUILD_POLL_S", 0)
    bind = _Building(polls=2)
    migration.build_index(bind)
    assert sum("pg_stat_progress_create_index" in q for q in bind.statements) == 3
    assert not any("DROP INDEX" in q for q in bind.statements), "a valid index is not dropped"


def test_a_batch_is_run_again_only_when_it_lost_a_deadlock(monkeypatch):
    migration = _migration()
    monkeypatch.setattr(migration, "RETRY_PAUSE_S", 0)
    deadlocked = _Bind("40P01", fails=2)
    migration._run(deadlocked, migration._MISSING)
    assert deadlocked.calls == 3, "a deadlock victim is run again"
    broken = _Bind("42P01", fails=1)
    with pytest.raises(DBAPIError):
        migration._run(broken, migration._MISSING)
    assert broken.calls == 1, "any other error raises at once"
    stuck = _Bind("40P01", fails=99)
    with pytest.raises(DBAPIError):
        migration._run(stuck, migration._MISSING)
    assert stuck.calls == migration.RETRIES + 1, "and gives up"
