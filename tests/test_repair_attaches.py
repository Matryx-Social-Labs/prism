"""tools/repair_attaches: a follow-up the entity tier swept into a record leaves it,
founds its own record at the time it first arrived, and is linked back as a later
development — and the record it left is put back as it was without it."""

import csv
import datetime as dt
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

import correlation.verify as verify
from common.config import get_settings
from common.db import session_scope
from common.decisions import Decisions, NoulAnswer, Usage
from correlation import clustering
from tests.test_verified_tier import _db_reachable
from tools import repair_attaches

pytestmark = pytest.mark.asyncio(loop_scope="session")

WHEN = dt.datetime.now(dt.UTC) - dt.timedelta(days=60)  # out of the feed's way (test_geo)
FOUNDER = "Father demands arrests in IIT-Bombay suicide case"
FOLLOW_UP = "Father demands arrests in IIT-Bombay suicide case, parents begin hunger strike"


async def _article(s, *, source, title, image, entity=None):
    rid, aid = uuid.uuid4(), uuid.uuid4()
    await s.execute(
        text("INSERT INTO raw_items (id, source_id, external_id, url, title, raw, relevance, published_at, image_url) "
             "VALUES (:i, :s, :x, :u, :t, '{}'::jsonb, 'relevant', :w, :img)"),
        {"i": str(rid), "s": str(source), "x": rid.hex, "u": f"https://repair.test/{rid}", "t": title, "w": WHEN, "img": image},
    )
    await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                         "VALUES (:i, :r, :t, 'direct', 9)"), {"i": str(aid), "r": str(rid), "t": title})
    await s.execute(text("INSERT INTO enrichments (id, article_id, summary, event_type, shared_fields) "
                         "VALUES (:i, :a, :t, 'report', '{}'::jsonb)"), {"i": str(uuid.uuid4()), "a": str(aid), "t": title})
    if entity:
        await s.execute(text("INSERT INTO article_entities (id, article_id, entity_id, role) VALUES (:i, :a, :e, 'actor')"),
                        {"i": str(uuid.uuid4()), "a": str(aid), "e": str(entity)})
    return aid


@pytest_asyncio.fixture(loop_scope="session")
async def swept():
    """A record and the follow-up the entity tier swept into it, with the image
    and an actor that came only with the follow-up."""
    if not await _db_reachable():
        pytest.skip("no database")
    src, event, actor = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'rss')"),
                        {"i": str(src), "s": f"repair-{src.hex[:8]}"})
        await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :s, 'person')"),
                        {"i": str(actor), "s": f"hunger-striker-{actor.hex[:6]}"})
        await s.execute(
            text("INSERT INTO events (id, title, summary, sector, first_seen_at, last_updated_at, image_url) "
                 "VALUES (:i, :t, :t, 'civic', :w, :w, 'https://img.test/follow-up.jpg')"),
            {"i": str(event), "t": FOUNDER, "w": WHEN},
        )
        founder = await _article(s, source=src, title=FOUNDER, image=None)
        follow = await _article(s, source=src, title=FOLLOW_UP, image="https://img.test/follow-up.jpg", entity=actor)
        membership = uuid.uuid4()
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor, created_at) "
                             "VALUES (:m, :e, :f, 'new_event', true, :w), (:i, :e, :a, 'entity_overlap', false, :w)"),
                        {"m": str(uuid.uuid4()), "i": str(membership), "e": str(event), "f": str(founder),
                         "a": str(follow), "w": WHEN})
        await s.execute(text("INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:i, :e, :n, 'actor')"),
                        {"i": str(uuid.uuid4()), "e": str(event), "n": str(actor)})
    row = {"membership": membership, "event_id": event, "article_id": follow, "attached_at": WHEN}
    yield row, src, actor
    async with session_scope() as s:
        events = [str(e) for e in (await s.execute(
            text("SELECT DISTINCT event_id FROM event_memberships WHERE article_id = ANY(CAST(:a AS uuid[]))"),
            {"a": [str(founder), str(follow)]})).scalars().all()] + [str(event)]
        await s.execute(text("DELETE FROM event_links WHERE to_event_id = ANY(CAST(:e AS uuid[])) "
                             "OR from_event_id = ANY(CAST(:e AS uuid[]))"), {"e": events})
        await s.execute(text("DELETE FROM event_match_verdicts WHERE article_id = :a"), {"a": str(follow)})
        await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": events})
        await s.execute(text("DELETE FROM event_entities WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": events})
        await s.execute(text("DELETE FROM article_entities WHERE entity_id = :n"), {"n": str(actor)})
        await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": events})
        await s.execute(text("DELETE FROM enrichments WHERE article_id = ANY(CAST(:a AS uuid[]))"), {"a": [str(founder), str(follow)]})
        await s.execute(text("DELETE FROM articles WHERE id = ANY(CAST(:a AS uuid[]))"), {"a": [str(founder), str(follow)]})
        await s.execute(text("DELETE FROM raw_items WHERE source_id = :s"), {"s": str(src)})
        await s.execute(text("DELETE FROM sources WHERE id = :s"), {"s": str(src)})
        await s.execute(text("DELETE FROM entities WHERE id = :n"), {"n": str(actor)})


async def test_a_swept_in_follow_up_founds_its_own_record_linked_back(monkeypatch, swept):
    row, _, actor = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")

    async def jev(state, questions, **_):  # the record's founder: not the same happening, a later development
        return Decisions(answers={k: NoulAnswer(noul=0.1 if k.startswith("same") else 0.92) for k in questions},
                         model="typesafe/jev-test")

    monkeypatch.setattr(verify, "decide", jev)
    async with session_scope() as s:  # analysed with the follow-up in it
        await s.execute(text("UPDATE events SET projection = '{\"analysed_members\": 2}'::jsonb WHERE id = :e"),
                        {"e": str(row["event_id"])})
    landed, founded = await repair_attaches.move(row, 0.1, 0.92)
    assert founded and landed != row["event_id"]

    async with session_scope() as s:
        new = (await s.execute(text("SELECT first_seen_at, last_updated_at FROM events WHERE id = :e"),
                               {"e": str(landed)})).one()
        assert new.first_seen_at == WHEN and new.last_updated_at == WHEN, "a repaired record is not news"
        joined = (await s.execute(text("SELECT created_at FROM event_memberships WHERE article_id = :a"),
                                  {"a": str(row["article_id"])})).scalar_one()
        assert joined == WHEN, "trending counts a membership's created_at as recent coverage"
        link = (await s.execute(text("SELECT method FROM event_links WHERE from_event_id = :f AND to_event_id = :t"),
                                {"f": str(row["event_id"]), "t": str(landed)})).scalar_one()
        assert link == "verified"
        left = (await s.execute(text("SELECT image_url FROM events WHERE id = :e"), {"e": str(row["event_id"])})).scalar_one()
        assert left is None, "the image came with the follow-up and left with it"
        actors = (await s.execute(text("SELECT count(*) FROM event_entities WHERE event_id = :e AND entity_id = :n"),
                                  {"e": str(row["event_id"]), "n": str(actor)})).scalar_one()
        assert actors == 0
        marker = (await s.execute(text("SELECT projection ? 'analysed_members' FROM events WHERE id = :e"),
                                  {"e": str(row["event_id"])})).scalar_one()
        assert not marker, "the analysis was written with the article that left; the queued re-analysis must run"
        same = (await s.execute(text("SELECT noul FROM event_match_verdicts WHERE article_id = :a AND event_id = :e"),
                                {"a": str(row["article_id"]), "e": str(row["event_id"])})).scalar_one()
        assert same < get_settings().prism_event_verify_min, "why it left is on record"

    assert await repair_attaches.move(row, 0.1, 0.92) is None, "idempotent: a moved membership is not moved twice"


async def test_bands_read_like_the_verifier():
    assert [repair_attaches.band(p) for p in (0.9, 0.85, 0.6, 0.2, 0.05)] == [
        "same", "same", "likely same", "likely different", "different"]


async def test_a_copy_of_the_article_leaves_with_it_and_neither_comes_back(monkeypatch, swept):
    """2026-10-01: one article ingested from two feeds (The Hindu's national and
    state feeds) sat twice in a wrong record. The repair moved one copy and the
    other pulled it straight back by URL — 31 of the first 250 moves."""
    row, src, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")

    async def jev(state, questions, **_):
        return Decisions(answers={k: NoulAnswer(noul=0.1 if k.startswith("same") else 0.2) for k in questions},
                         model="typesafe/jev-test")

    monkeypatch.setattr(verify, "decide", jev)
    rid, copy = uuid.uuid4(), uuid.uuid4()
    async with session_scope() as s:
        url = (await s.execute(text("SELECT ri.url FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id "
                                    "WHERE a.id = :a"), {"a": str(row["article_id"])})).scalar_one()
        await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, raw, relevance, published_at) "
                             "VALUES (:i, :s, :x, :u, :t, '{}'::jsonb, 'relevant', :w)"),
                        {"i": str(rid), "s": str(src), "x": rid.hex, "u": url, "t": FOLLOW_UP, "w": WHEN})
        await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                             "VALUES (:i, :r, :t, 'direct', 9)"), {"i": str(copy), "r": str(rid), "t": FOLLOW_UP})
        await s.execute(text("INSERT INTO enrichments (id, article_id, summary, event_type, shared_fields) "
                             "VALUES (:i, :a, :t, 'report', '{}'::jsonb)"), {"i": str(uuid.uuid4()), "a": str(copy), "t": FOLLOW_UP})
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor, created_at) "
                             "VALUES (:i, :e, :a, 'entity_overlap', false, :w)"),
                        {"i": str(uuid.uuid4()), "e": str(row["event_id"]), "a": str(copy), "w": WHEN})
    run, landed = f"test-{uuid.uuid4().hex[:8]}", None
    try:
        landed, _ = await repair_attaches.move(row, 0.1, 0.2, run=run)
        assert landed != row["event_id"]
        async with session_scope() as s:
            homes = dict((await s.execute(text("SELECT article_id, event_id FROM event_memberships "
                                               "WHERE article_id = ANY(CAST(:a AS uuid[]))"),
                                          {"a": [str(row["article_id"]), str(copy)]})).all())
        assert row["event_id"] not in homes.values(), "neither copy is left in, or pulled back into, the record"
        assert homes[copy] == homes[row["article_id"]], "the copy follows the article"
        assert await repair_attaches.main(["--revert-run", run]) == 0
        assert f"{copy}|{row['event_id']}" in await repair_attaches.reverted(), \
            "the copy is left alone too: moving it would drag the article back out"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM repair_journal WHERE run = :r"), {"r": run})
            if landed:  # emptied by the revert, so the fixture's sweep by membership would miss it
                await s.execute(text("DELETE FROM event_links WHERE :e IN (from_event_id, to_event_id)"), {"e": str(landed)})
                await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(landed)})
            await s.execute(text("DELETE FROM event_memberships WHERE article_id = :a"), {"a": str(copy)})
            await s.execute(text("DELETE FROM event_match_verdicts WHERE article_id = :a"), {"a": str(copy)})
            await s.execute(text("DELETE FROM enrichments WHERE article_id = :a"), {"a": str(copy)})
            await s.execute(text("DELETE FROM articles WHERE id = :a"), {"a": str(copy)})


async def test_a_copy_pulled_back_by_url_is_loaded_again(swept):
    row, _, _ = swept
    async with session_scope() as s:
        await s.execute(text("UPDATE event_memberships SET match_type = 'url_exact' WHERE id = :m"), {"m": str(row["membership"])})
    assert row["membership"] not in {r["membership"] for r in await repair_attaches.load(61)}, "a plain URL match is not ours"
    async with session_scope() as s:
        await s.execute(text("INSERT INTO event_match_verdicts (article_id, event_id, noul, model, mode) "
                             "VALUES (:a, :e, 0.05, 'm', 'repair')"), {"a": str(row["article_id"]), "e": str(row["event_id"])})
    assert row["membership"] in {r["membership"] for r in await repair_attaches.load(61)}


def _counting(calls: list, same: float = 0.1, follows: float = 0.2, cost: float = 0.0):
    async def jev(state, questions, **_):
        calls.append(state["ARTICLE"])
        return Decisions(answers={k: NoulAnswer(noul=same if k.startswith("same") else follows) for k in questions},
                         model="typesafe/jev-test", usage=Usage(cost=cost))
    return jev


def _row() -> dict:
    return {"membership": uuid.uuid4(), "article_id": uuid.uuid4(), "event_id": uuid.uuid4(), "source": "t_a",
            "published_at": WHEN, "headline": FOLLOW_UP, "raw_title": FOLLOW_UP, "article_summary": "",
            "event_title": FOUNDER, "event_summary": FOUNDER, "first_seen_at": WHEN}


async def _loaded(row) -> list[dict]:
    return [r for r in await repair_attaches.load(61) if r["membership"] == row["membership"]]


async def _home(row):
    async with session_scope() as s:
        return (await s.execute(text("SELECT event_id FROM event_memberships WHERE id = :m"),
                                {"m": str(row["membership"])})).scalar()


async def test_a_dry_run_keeps_its_answers_in_a_file_and_never_pays_twice(monkeypatch, tmp_path, swept):
    row, _, _ = swept
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")
    calls: list = []
    monkeypatch.setattr(verify, "decide", _counting(calls))
    rows = await _loaded(row)
    await repair_attaches.judge_all(rows, {}, budget=1.0)
    assert len(calls) == 1
    async with session_scope() as s:
        kept = (await s.execute(text("SELECT count(*) FROM event_match_verdicts WHERE article_id = :a"),
                                {"a": str(row["article_id"])})).scalar_one()
    assert kept == 0, "a dry run writes nothing: production's read-only role refuses it"
    with (tmp_path / "verdicts.jsonl").open("a") as f:
        f.write('{"article_id": "torn')  # a crash mid-line
    cache = repair_attaches.filed()
    assert cache[f"{row['article_id']}|{row['event_id']}"] == [0.1, 0.2, "repair"]
    await repair_attaches.judge_all(rows, cache, budget=1.0)
    assert len(calls) == 1, "the file's answer is reused, not paid for again"


async def test_a_verdict_on_record_in_any_mode_is_reused_and_says_which(swept):
    row, _, _ = swept
    async with session_scope() as s:
        await s.execute(text("INSERT INTO event_match_verdicts (article_id, event_id, noul, story_noul, model, mode) "
                             "VALUES (:a, :e, 0.7, 0.1, 'm', 'confirm')"),
                        {"a": str(row["article_id"]), "e": str(row["event_id"])})
    got = await repair_attaches.answered([row])
    assert got[f"{row['article_id']}|{row['event_id']}"] == [0.7, 0.1, "confirm"]


async def test_the_judge_is_not_asked_past_the_budget(monkeypatch, tmp_path):
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")
    monkeypatch.setattr(repair_attaches, "CONCURRENCY", 1)  # one call at a time: the stop lands exactly
    calls: list = []
    monkeypatch.setattr(verify, "decide", _counting(calls, cost=0.001))
    spent, unasked, failed = await repair_attaches.judge_all([_row() for _ in range(5)], {}, budget=0.0025)
    assert (len(calls), unasked, failed) == (3, 2, 0) and spent == pytest.approx(0.003)


async def test_a_judge_that_fails_makes_the_run_fail(monkeypatch, tmp_path, capsys, swept):
    monkeypatch.setattr(repair_attaches, "OUT", tmp_path)
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")

    async def dead_key(state, questions, **_):
        raise PermissionError("401: no key")

    monkeypatch.setattr(verify, "decide", dead_key)
    assert await repair_attaches.main(["--days", "61"]) == 1, "a dead key must not look like a clean run"
    assert " failed" in capsys.readouterr().out


async def test_a_torn_last_line_is_dropped_before_the_next_append(tmp_path):
    path = tmp_path / "v.jsonl"
    path.write_text('{"n": 1}\n{"n": 2, "tor')  # a crash mid-line
    assert repair_attaches._lines(path) == [{"n": 1}]
    repair_attaches.append_line(path, {"n": 3})
    assert repair_attaches._lines(path) == [{"n": 1}, {"n": 3}]
    path.write_text('{"n": 1}\n{"n": 2, "tor\n{"n": 3}\n')
    with pytest.raises(ValueError):
        repair_attaches._lines(path)  # a torn line in the middle is not a crash: stop


async def test_an_apply_with_a_failed_move_fails(monkeypatch, tmp_path, capsys, swept):
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(repair_attaches, "OUT", tmp_path)
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")
    monkeypatch.setattr(verify, "decide", _counting([]))

    async def broken(*_a, **_k):
        raise RuntimeError("journal write failed")

    monkeypatch.setattr(repair_attaches, "move", broken)
    _redis(monkeypatch)
    argv = ["--days", "61", "--apply", "--limit", "1", "--journal", str(tmp_path / "j.jsonl")]
    assert await repair_attaches.main(argv) == 1, "a move that failed must not look like a clean run"
    assert " failed" in capsys.readouterr().out


async def test_apply_refuses_when_the_journal_cannot_be_opened(monkeypatch, tmp_path, capsys):
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    (tmp_path / "a-file").write_text("")
    assert await repair_attaches.main(["--apply", "--journal", str(tmp_path / "a-file" / "j.jsonl")]) == 1
    assert "journal cannot be opened" in capsys.readouterr().out


async def test_count_only_asks_no_one_and_writes_nothing(monkeypatch, tmp_path, capsys, swept):
    monkeypatch.setattr(repair_attaches, "OUT", tmp_path)
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")
    calls: list = []
    monkeypatch.setattr(verify, "decide", _counting(calls))
    assert await repair_attaches.main(["--days", "61", "--count-only"]) == 0
    assert calls == [] and list(tmp_path.iterdir()) == []
    assert "would ask Jev" in capsys.readouterr().out


async def test_the_sample_shows_every_stratum_and_is_the_same_each_run(tmp_path):
    rows = [{"tier": t, "i": i} for t, n in (("embedding", 100), ("title_time", 5), ("entity_overlap", 1))
            for i in range(n)]
    a = repair_attaches.sample(rows, lambda r: r["tier"], tmp_path / "a.csv")
    b = repair_attaches.sample(rows, lambda r: r["tier"], tmp_path / "b.csv")
    assert a.read_text() == b.read_text(), "a fixed seed: the founder reads the same sample twice"
    with a.open() as f:
        tiers = [r["tier"] for r in csv.DictReader(f)]
    assert len(tiers) == 60 and tiers.count("title_time") == 5 and tiers.count("entity_overlap") == 1


async def test_a_move_whose_journal_line_cannot_be_written_does_not_happen(monkeypatch, swept):
    row, _, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))

    def full_disk(entry: dict) -> None:
        raise OSError("no space left on device")

    with pytest.raises(OSError):
        await repair_attaches.move(row, 0.1, 0.92, note=full_disk)
    assert await _home(row) == row["event_id"], "the line is written before the move commits"


async def test_a_journalled_move_is_reverted(monkeypatch, tmp_path, swept):
    row, _, actor = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))
    path = tmp_path / "journal.jsonl"
    assert await repair_attaches._revert(path) == 1, "no journal: nothing to revert is a failure"
    landed, founded = await repair_attaches.move(row, 0.1, 0.92, note=lambda e: repair_attaches.journal(path, e))
    assert founded and await _home(row) is None
    try:
        assert await repair_attaches._revert(path) == 0
        assert await _home(row) == row["event_id"]
        async with session_scope() as s:
            back = (await s.execute(text("SELECT image_url FROM events WHERE id = :e"), {"e": str(row["event_id"])})).scalar()
            assert back == "https://img.test/follow-up.jpg"
            assert (await s.execute(text("SELECT count(*) FROM event_entities WHERE event_id = :e AND entity_id = :n"),
                                    {"e": str(row["event_id"]), "n": str(actor)})).scalar_one() == 1
            emptied = (await s.execute(text("SELECT merged_into FROM events WHERE id = :e"), {"e": str(landed)})).scalar()
            assert emptied == row["event_id"], "the record the move founded is empty: it redirects home"
        assert await repair_attaches._revert(path) == 1, "a revert runs once; a skipped entry fails the run"
    finally:
        async with session_scope() as s:
            # Emptied by the revert; the fixture's cleanup finds it otherwise (through its members).
            await s.execute(text("DELETE FROM event_links WHERE :e IN (from_event_id, to_event_id)"), {"e": str(landed)})
            await s.execute(text("DELETE FROM events e WHERE e.id = :e AND NOT EXISTS "
                                 "(SELECT 1 FROM event_memberships m WHERE m.event_id = e.id)"), {"e": str(landed)})


class _Redis:
    def __init__(self, up: bool = True):
        self.up = up

    async def ping(self):
        if not self.up:
            raise ConnectionError("redis is not there")


def _redis(monkeypatch, up: bool = True) -> None:
    """The tool's own Redis: the suite's shared client can be bound to a closed loop."""
    monkeypatch.setattr(repair_attaches, "get_redis", lambda: _Redis(up))


async def _written_with_it(row) -> None:
    """A perspective and a lens brief on the record, written while the follow-up was in it."""
    async with session_scope() as s:
        await s.execute(text("INSERT INTO perspectives (id, event_id, label, summary) VALUES (:i, :e, 'view', 'v')"),
                        {"i": str(uuid.uuid4()), "e": str(row["event_id"])})
        await s.execute(text("UPDATE events SET projection = coalesce(projection, '{}'::jsonb) || "
                             "'{\"lens_briefs\": {\"reader\": \"a brief that names the hunger strike\"}}'::jsonb WHERE id = :e"),
                        {"e": str(row["event_id"])})


async def _written(row) -> tuple[int, str | None]:
    async with session_scope() as s:
        return tuple((await s.execute(text(
            "SELECT (SELECT count(*) FROM perspectives WHERE event_id = e.id), projection->'lens_briefs'->>'reader' "
            "FROM events e WHERE id = :e"), {"e": str(row["event_id"])})).one())


async def _seq(row) -> int:
    async with session_scope() as s:
        return (await s.execute(text("SELECT seq FROM event_memberships WHERE id = :m"), {"m": str(row["membership"])})).scalar_one()


async def _journal_rows(run: str) -> int:
    async with session_scope() as s:
        return (await s.execute(text("SELECT count(*) FROM repair_journal WHERE run = :r"), {"r": run})).scalar_one()


async def test_a_move_is_journalled_in_the_database_and_reverted_from_it(monkeypatch, capsys, swept):
    row, _, _ = swept
    run = f"test-{uuid.uuid4().hex[:8]}"
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))
    await _written_with_it(row)
    seq = await _seq(row)
    landed, founded = await repair_attaches.move(row, 0.1, 0.92, run=run)
    try:
        assert founded and await _home(row) is None
        assert await _written(row) == (0, None), "written with the article that left: gone with it"
        assert await repair_attaches.main(["--print-journal", run]) == 0
        printed = capsys.readouterr().out
        assert str(row["article_id"]) in printed and str(landed) in printed, "the journal says where the article went"
        assert await repair_attaches.main(["--revert-run", run]) == 0, "no file: the database's journal is enough"
        assert await _home(row) == row["event_id"]
        assert await _seq(row) > seq, "a new seq: the optimistic attach sees what was written after it looked"
        assert await _written(row) == (1, "a brief that names the hunger strike"), "and back with it"
        assert repair_attaches._key(row) in await repair_attaches.reverted(), "the next --apply leaves the pair alone"
        assert await repair_attaches.journalled(run, pending=True) == [], "a revert run again has only what is left"
        assert await repair_attaches.main(["--revert-run", run]) == 0, "and with nothing left, says so and is done"
        assert await repair_attaches.main(["--revert-run", "no-such-run"]) == 1
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM repair_journal WHERE run = :r"), {"r": run})
            await s.execute(text("DELETE FROM perspectives WHERE event_id = :e"), {"e": str(row["event_id"])})
            await s.execute(text("DELETE FROM event_links WHERE :e IN (from_event_id, to_event_id)"), {"e": str(landed)})
            await s.execute(text("DELETE FROM events e WHERE e.id = :e AND NOT EXISTS "
                                 "(SELECT 1 FROM event_memberships m WHERE m.event_id = e.id)"), {"e": str(landed)})


async def test_a_move_the_judge_could_not_answer_is_rolled_back(monkeypatch, swept):
    row, _, _ = swept
    run = f"test-{uuid.uuid4().hex[:8]}"
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    for name in ("judge_story", "judge_ledes"):  # put back after the test: watch_judges wraps them in place
        monkeypatch.setattr(clustering, name, getattr(clustering, name))
    repair_attaches.watch_judges()

    async def outage(state, questions, **_):
        raise ConnectionError("the judge is not answering")

    monkeypatch.setattr(verify, "decide", outage)
    with pytest.raises(repair_attaches._JudgeUnanswered):
        await repair_attaches.move(row, 0.1, 0.92, run=run)
    assert await _home(row) == row["event_id"], "unjudged, it would have founded its own record: it stays put instead"
    assert await _journal_rows(run) == 0, "a move that rolled back is not in the journal"


def _plan_of(monkeypatch, tmp_path, rows: list[dict], scores: dict | None = None, back=None) -> list:
    """main() over `rows` with no database: what move() was asked to move, in order."""
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(repair_attaches, "OUT", tmp_path)
    monkeypatch.setattr(repair_attaches, "VERDICTS", tmp_path / "verdicts.jsonl")
    monkeypatch.setattr(repair_attaches, "watch_judges", lambda: None)
    _redis(monkeypatch)
    moved: list = []

    async def load(_days):
        return rows

    async def answered(found):
        return scores if scores is not None else {repair_attaches._key(r): [0.1, 0.2, "confirm"] for r in found}

    async def stored(_rows):
        return 0

    async def reverted():
        return set(back or ())

    monkeypatch.setattr(repair_attaches, "reverted", reverted)

    monkeypatch.setattr(repair_attaches, "load", load)
    monkeypatch.setattr(repair_attaches, "answered", answered)
    monkeypatch.setattr(repair_attaches, "store_verdicts", stored)
    monkeypatch.setattr(repair_attaches, "report", lambda *a, **k: None)
    return moved


def _rows(n: int, tier: str, month: int) -> list[dict]:
    return [{**_row(), "match_type": tier, "attached_at": dt.datetime(2026, month, 1 + i, tzinfo=dt.UTC)} for i in range(n)]


async def test_a_canary_is_spread_over_tier_and_month_not_the_oldest_rows(monkeypatch, tmp_path):
    rows = _rows(20, "entity_overlap", 8) + _rows(3, "embedding", 9) + _rows(2, "title_time", 10) + _rows(1, "url_exact", 11)
    moved = _plan_of(monkeypatch, tmp_path, rows)

    async def move(r, *_a, **_k):
        moved.append(r)
        return uuid.uuid4(), True

    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply", "--limit", "4"]) == 0
    assert {r["match_type"] for r in moved} == {"entity_overlap", "embedding", "title_time", "url_exact"}, \
        "the first N by time would be four entity_overlap rows of one week"


async def test_a_plan_limits_the_apply_to_what_was_read_or_applies_nothing(monkeypatch, tmp_path, capsys):
    rows = _rows(3, "entity_overlap", 8)
    plan = tmp_path / "plan.csv"
    plan.write_text("membership,decision\n" + f"{rows[0]['membership']},move\n{rows[1]['membership']},keep\n")
    moved = _plan_of(monkeypatch, tmp_path, rows)

    async def move(r, *_a, **_k):
        moved.append(r["membership"])
        return uuid.uuid4(), True

    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply", "--plan", str(plan), "--budget-usd", "0"]) == 0
    assert moved == [rows[0]["membership"]], "a row the plan kept, or never held, does not move"

    moved.clear()
    _plan_of(monkeypatch, tmp_path, rows, scores={})  # the plan's answers did not come with it
    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply", "--plan", str(plan), "--budget-usd", "0"]) == 1
    assert moved == [] and "nothing applied" in capsys.readouterr().out, "never a fresh answer in place of the one read"


async def test_an_unanswered_judge_stops_the_apply_at_that_move(monkeypatch, tmp_path, capsys):
    moved = _plan_of(monkeypatch, tmp_path, _rows(6, "entity_overlap", 8))

    async def move(r, *_a, **_k):
        moved.append(r)
        raise repair_attaches._JudgeUnanswered("ConnectionError")

    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply"]) == 1
    assert len(moved) == 1 and "stopping" in capsys.readouterr().out, "the next call would wait out a pause inside the lock"


async def test_apply_refuses_when_redis_does_not_answer(monkeypatch, tmp_path, capsys):
    moved = _plan_of(monkeypatch, tmp_path, _rows(1, "entity_overlap", 8))
    _redis(monkeypatch, up=False)

    async def move(r, *_a, **_k):
        moved.append(r)

    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply"]) == 1
    assert moved == [] and "Redis does not answer" in capsys.readouterr().out


async def test_the_read_sample_shows_a_move_as_it_stands_now(monkeypatch, tmp_path, capsys, swept):
    row, _, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(repair_attaches, "OUT", tmp_path)
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))
    path = tmp_path / "journal.jsonl"
    assert await repair_attaches.main(["--read-sample", str(path)]) == 1, "no journal: nothing to read"
    landed, _ = await repair_attaches.move(row, 0.1, 0.92, note=lambda e: repair_attaches.journal(path, e))
    assert await repair_attaches.main(["--read-sample", str(path)]) == 0
    with next(tmp_path.glob("repair_attaches_read_*.csv")).open() as f:
        (read,) = list(csv.DictReader(f))
    assert read["outcome"] == "founded its own record" and read["now_in"] == str(landed)
    assert read["tier_before"] == "entity_overlap" and read["left_title"] == FOUNDER and read["article_headline"] == FOLLOW_UP
    assert read["linked_to_left"] == "leads_to" and read["left_right"] == "" and read["moved_since"] == ""


async def test_the_last_article_of_a_record_stays(monkeypatch, swept):
    row, _, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))
    async with session_scope() as s:  # the founder left earlier (a past repair, a fold): the follow-up is all it holds
        await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e AND match_type = 'new_event'"),
                        {"e": str(row["event_id"])})
    with pytest.raises(repair_attaches._LastMember):
        await repair_attaches.move(row, 0.1, 0.92)
    assert await _home(row) == row["event_id"], "moved, the record would stay on the site with no article under it"


async def test_an_article_the_live_path_puts_back_leaves_its_record_as_it_was(monkeypatch, swept):
    row, _, actor = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.95, 0.2))  # today's judge: the same happening after all
    await _written_with_it(row)
    try:
        landed, founded = await repair_attaches.move(row, 0.1, 0.92)
        assert landed == row["event_id"] and not founded
        assert await _written(row) == (1, "a brief that names the hunger strike"), "nothing left: nothing to rewrite"
        async with session_scope() as s:
            kept = (await s.execute(text(
                "SELECT image_url, (SELECT count(*) FROM event_entities x WHERE x.event_id = e.id AND x.entity_id = :n) "
                "FROM events e WHERE id = :e"), {"e": str(row["event_id"]), "n": str(actor)})).one()
        assert tuple(kept) == ("https://img.test/follow-up.jpg", 1), "its image and its actor came back with it"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM perspectives WHERE event_id = :e"), {"e": str(row["event_id"])})


async def test_a_pair_a_revert_put_back_is_not_moved_again(monkeypatch, tmp_path, capsys):
    rows = _rows(2, "entity_overlap", 8)
    moved = _plan_of(monkeypatch, tmp_path, rows, back={repair_attaches._key(rows[0])})

    async def move(r, *_a, **_k):
        moved.append(r["membership"])
        return uuid.uuid4(), True

    monkeypatch.setattr(repair_attaches, "move", move)
    assert await repair_attaches.main(["--apply"]) == 0
    assert moved == [rows[1]["membership"]] and "left alone" in capsys.readouterr().out


async def test_a_revert_goes_on_past_an_entry_that_fails(capsys):
    done: list = []

    async def revert(entry: dict) -> str:
        if entry["n"] == 3:
            raise RuntimeError("a statement timed out")
        done.append(entry["n"])
        return "restored: ok"

    assert await repair_attaches.revert_entries([{"n": 1}, {"n": 2}, {"n": 3}], "a test", revert, lambda e: str(e["n"])) == 1
    assert done == [2, 1] and "failed: RuntimeError" in capsys.readouterr().out, "the older entries still go back"


async def test_an_article_that_joins_another_record_is_put_back_and_that_record_stays(monkeypatch, swept):
    row, src, _ = swept
    run = f"test-{uuid.uuid4().hex[:8]}"
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    other = uuid.uuid4()
    async with session_scope() as s:  # the record the follow-up does report, founded by another outlet's copy of the news
        await s.execute(text("INSERT INTO events (id, title, summary, sector, first_seen_at, last_updated_at) "
                             "VALUES (:i, :t, :t, 'civic', :w, :w)"), {"i": str(other), "t": FOLLOW_UP, "w": WHEN})
        founder = await _article(s, source=src, title=FOLLOW_UP, image=None)
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor, created_at) "
                             "VALUES (:m, :e, :a, 'new_event', true, :w)"),
                        {"m": str(uuid.uuid4()), "e": str(other), "a": str(founder), "w": WHEN})

    async def jev(state, questions, **_):  # the same happening as the hunger-strike record, not as the father's demand
        def same(k: str) -> float:
            return 0.95 if "hunger strike" in state[f"EVENT_{k.split('_')[1]}"] else 0.1
        return Decisions(answers={k: NoulAnswer(noul=same(k) if k.startswith("same") else 0.2) for k in questions},
                         model="typesafe/jev-test")

    monkeypatch.setattr(verify, "decide", jev)
    try:
        landed, founded = await repair_attaches.move(row, 0.1, 0.2, run=run)
        assert (landed, founded) == (other, False), "it joins the record it reports"
        assert await repair_attaches.main(["--revert-run", run]) == 0
        assert await _home(row) == row["event_id"]
        async with session_scope() as s:
            members, redirect = (await s.execute(text(
                "SELECT (SELECT count(*) FROM event_memberships m WHERE m.event_id = e.id), merged_into "
                "FROM events e WHERE id = :e"), {"e": str(other)})).one()
        assert (members, redirect) == (1, None), "the record it joined keeps its own article and is not redirected"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM repair_journal WHERE run = :r"), {"r": run})
            await s.execute(text("DELETE FROM event_match_verdicts WHERE event_id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM event_entities WHERE event_id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM enrichments WHERE article_id = :a"), {"a": str(founder)})
            await s.execute(text("DELETE FROM articles WHERE id = :a"), {"a": str(founder)})


async def test_an_attach_without_the_judges_word_is_not_made(monkeypatch, swept):
    row, src, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    other = uuid.uuid4()
    async with session_scope() as s:  # a record under the very same headline: the title tier proposes it
        await s.execute(text("INSERT INTO events (id, title, summary, sector, first_seen_at, last_updated_at) "
                             "VALUES (:i, :t, :t, 'civic', :w, :w)"), {"i": str(other), "t": FOLLOW_UP, "w": WHEN})
        founder = await _article(s, source=src, title=FOLLOW_UP, image=None)
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor, created_at) "
                             "VALUES (:m, :e, :a, 'new_event', true, :w)"),
                        {"m": str(uuid.uuid4()), "e": str(other), "a": str(founder), "w": WHEN})

    async def nothing_to_read(**_):  # no block to judge: the live path falls back to the title tier, unjudged
        return [], "", 0.0

    monkeypatch.setattr(clustering, "judge_story", nothing_to_read)
    try:
        with pytest.raises(repair_attaches._Unjudged):
            await repair_attaches.move(row, 0.1, 0.2)
        assert await _home(row) == row["event_id"], "an unjudged fuzzy attach is what this repair undoes: not made again"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(other)})
            await s.execute(text("DELETE FROM enrichments WHERE article_id = :a"), {"a": str(founder)})
            await s.execute(text("DELETE FROM articles WHERE id = :a"), {"a": str(founder)})


async def test_a_revert_does_not_bring_back_an_actor_folded_since(monkeypatch, tmp_path, swept):
    row, _, actor = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(verify, "decide", _counting([], 0.1, 0.92))
    path = tmp_path / "journal.jsonl"
    landed, _ = await repair_attaches.move(row, 0.1, 0.92, note=lambda e: repair_attaches.journal(path, e))
    kept = uuid.uuid4()
    try:
        async with session_scope() as s:  # the entity pass folded the actor into another since the move
            await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :s, 'person')"),
                            {"i": str(kept), "s": f"kept-{kept.hex[:6]}"})
            await s.execute(text("UPDATE entities SET merged_into = :k WHERE id = :n"), {"k": str(kept), "n": str(actor)})
        assert await repair_attaches._revert(path) == 0
        assert await _home(row) == row["event_id"]
        async with session_scope() as s:
            assert (await s.execute(text("SELECT count(*) FROM event_entities WHERE event_id = :e AND entity_id = :n"),
                                    {"e": str(row["event_id"]), "n": str(actor)})).scalar_one() == 0, "the fold stands"
    finally:
        async with session_scope() as s:
            await s.execute(text("UPDATE entities SET merged_into = NULL WHERE id = :n"), {"n": str(actor)})
            await s.execute(text("DELETE FROM entities WHERE id = :k"), {"k": str(kept)})
            await s.execute(text("DELETE FROM event_links WHERE :e IN (from_event_id, to_event_id)"), {"e": str(landed)})
            await s.execute(text("DELETE FROM events e WHERE e.id = :e AND NOT EXISTS "
                                 "(SELECT 1 FROM event_memberships m WHERE m.event_id = e.id)"), {"e": str(landed)})


async def test_a_proposal_the_judge_passed_at_the_proposal_floor_is_a_judged_attach(monkeypatch, swept):
    row, _, _ = swept
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(get_settings(), "prism_proposal_verify_min", 0.6)  # set from labels, under the gist floor
    monkeypatch.setattr(verify, "decide", _counting([], 0.7, 0.2))
    landed, founded = await repair_attaches.move(row, 0.1, 0.2)
    assert landed == row["event_id"] and not founded, "the judge's word at the floor production attaches at"
