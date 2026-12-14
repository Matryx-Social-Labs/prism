# ruff: noqa: F811
"""The brief eval's --regenerate mode (T-004-b phase 2): the same records every
run, and nothing written anywhere while a brief is written again."""

import datetime as dt
import json

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

import common.db as db
import correlation.briefs as briefs
import correlation.consumer as consumer
import evals.brief_groundedness as bg
from common import spend
from common.db import session_scope
from correlation.schemas import EventAnalysis, LensBriefs, LensRead
from tests.test_analysis_marker import record  # noqa: F401 — the fixture; its arguments are F811

pytestmark = pytest.mark.asyncio(loop_scope="session")

TOMORROW = dt.datetime.now(dt.UTC).date() + dt.timedelta(days=1)
ANSWER = EventAnalysis(
    briefs=LensBriefs(
        reader=LensRead(text="The vote passed."), markets=LensRead(text="Bonds held.")
    ),
)


@pytest.fixture
def isolated(monkeypatch):
    """Everything regenerate() swaps is put back; the model and the judge are stubs."""
    monkeypatch.delenv("PROD_RO_DATABASE_URL", raising=False)
    for attr in ("_engine", "_session_factory"):
        monkeypatch.setattr(db, attr, getattr(db, attr))
    monkeypatch.setattr(spend, "record", spend.record)

    async def chat(**kw):
        return ANSWER if kw["trace_name"] == "event-analysis" else ANSWER.briefs

    async def judge(item):
        return bg.BriefGroundednessVerdict(grounded=1.0, unsupported_claims=[])

    monkeypatch.setattr(consumer, "structured_chat", chat)
    monkeypatch.setattr(briefs, "structured_chat", chat)
    monkeypatch.setattr(bg, "_judge", judge)
    monkeypatch.setattr(bg, "_USAGE", {})


async def _state(eid) -> tuple:
    async with session_scope() as s:
        return (
            (
                await s.execute(
                    text("SELECT projection FROM events WHERE id = :e"), {"e": str(eid)}
                )
            ).scalar_one(),
            (
                await s.execute(
                    text("SELECT count(*) FROM perspectives WHERE event_id = :e"), {"e": str(eid)}
                )
            ).scalar(),
            (
                await s.execute(
                    text("SELECT count(*) FROM impacts WHERE event_id = :e"), {"e": str(eid)}
                )
            ).scalar(),
        )


async def test_the_sample_is_the_same_records_in_md5_order(record):
    plain = await record({}, members=2)
    markets = await record({"finance": {"tickers": ["X"]}}, members=2)
    single = await record({}, members=1)
    first = await bg._sample_ids(10_000, None, TOMORROW)
    assert first == await bg._sample_ids(10_000, None, TOMORROW)
    assert {str(plain), str(markets)} <= set(first) and str(single) not in first, (
        "two reports or more"
    )
    async with session_scope() as s:
        md5 = dict((await s.execute(text("SELECT id::text, md5(id::text) FROM events"))).all())
    assert first == sorted(first, key=md5.get)
    lens = await bg._sample_ids(10_000, "markets", TOMORROW)
    assert str(markets) in lens and str(plain) not in lens


@pytest.mark.parametrize("mode", ["analysis", "lens"])
async def test_regenerate_writes_nothing_and_ids_in_replays_the_sample(
    tmp_path, record, isolated, mode
):
    eid = await record({"finance": {"tickers": ["X"]}}, members=2)
    before = await _state(eid)
    ids, first, again = tmp_path / "ids.json", tmp_path / "a.json", tmp_path / "b.json"
    engine, factory = db._engine, db._session_factory  # the test database's, back after the runs

    await bg.regenerate(10_000, mode, "markets", TOMORROW, None, str(ids), str(first))
    sampled = json.loads(ids.read_text())
    ids.write_text(
        json.dumps({**sampled, "ids": [str(eid)]})
    )  # a replay reads the file, never resamples
    await bg.regenerate(10_000, mode, "markets", TOMORROW, str(ids), None, str(again))
    db._engine, db._session_factory = engine, factory

    assert await _state(eid) == before, "no brief, marker, perspective or impact was stored"
    a, b = json.loads(first.read_text())["results"], json.loads(again.read_text())["results"]
    assert [r["id"] for r in a] == sampled["ids"] and str(eid) in sampled["ids"]
    assert [r["id"] for r in b] == [str(eid)]
    mine = next(r for r in a if r["id"] == str(eid))
    assert mine["status"] == "judged"
    assert mine["brief"] == ("The vote passed." if mode == "analysis" else "Bonds held.")
    assert ("It passed." if mode == "analysis" else "Requested lenses: markets") in mine[
        "record"
    ], "judged against what the generator was sent"


async def test_the_regenerate_engine_refuses_writes(record, isolated):
    eid = await record({}, members=2)
    engine, factory = db._engine, db._session_factory
    bg._read_only_source()
    try:
        with pytest.raises(DBAPIError, match="read-only"):
            async with session_scope() as s:
                await s.execute(
                    text("UPDATE events SET title = 'x' WHERE id = :e"), {"e": str(eid)}
                )
    finally:
        await db._engine.dispose()
        db._engine, db._session_factory = engine, factory


async def test_the_read_only_url_hands_sslmode_to_asyncpg_as_ssl(isolated, monkeypatch):
    """asyncpg takes no `sslmode` keyword; a URL carrying one never connected."""
    monkeypatch.setenv("PROD_RO_DATABASE_URL", "postgresql://ro:pw@db.invalid:5432/x?sslmode=require")
    seen = {}
    monkeypatch.setattr(bg, "create_async_engine", lambda url, **kw: seen.update(url=url, **kw))
    bg._read_only_source()
    assert "sslmode" not in seen["url"].query
    assert seen["connect_args"]["ssl"] == "require"
    assert seen["connect_args"]["server_settings"] == {"default_transaction_read_only": "on"}


async def test_a_record_updated_8_days_before_as_of_is_not_sampled(record):
    eid = await record({}, members=2)
    assert str(eid) in await bg._sample_ids(10_000, None, TOMORROW)
    assert str(eid) not in await bg._sample_ids(10_000, None, TOMORROW + dt.timedelta(days=7))


async def test_the_judge_thinks_at_the_lowest_effort(monkeypatch):
    sent = []

    async def chat(**kw):
        sent.append(kw)
        return bg.BriefGroundednessVerdict(grounded=1.0, unsupported_claims=[])

    monkeypatch.setattr(bg, "structured_chat", chat)
    await bg._judge({"record": "Title: x", "brief": "x"})
    assert sent[0]["reasoning"] == bg.REASONING_OFF  # gemini gets {"effort": "minimal"} (llm.reasoning_payload)
    assert sent[0]["max_tokens"] == bg.JUDGE_MAX_TOKENS == 800, "a runaway judge stops at the cap"


async def test_a_verdict_without_its_claims_list_is_a_judge_failure(monkeypatch):
    async def chat(**kw):
        return kw["output_model"].model_validate({"score": 1.0})  # what structured_chat would parse

    monkeypatch.setattr(bg, "structured_chat", chat)
    r = await bg._judged({"id": "x", "record": "Title: x", "brief": "x"})
    assert r["status"] == "judge_failed" and "grounded" not in r


@pytest.mark.parametrize("raw, why", [
    (None, "model_returned_none"),
    ("", "model_returned_empty"),
    ("The provided text contains no news content.", "model_commentary"),
    ("The coverage is neutral in tone.", "tone_cut"),
    ("The vote passed.", None),
])
async def test_an_empty_brief_says_why(raw, why):
    brief, reason = bg._reader_brief({"text": raw, "points": []} if raw is not None else None)
    assert reason == why
    assert bool(brief) == (why is None)


async def test_rejudge_scores_saved_briefs_again_and_keeps_empty_ones(tmp_path, monkeypatch):
    async def judge(item):
        return bg.BriefGroundednessVerdict(grounded=0.5, unsupported_claims=[])

    monkeypatch.setattr(bg, "_judge", judge)
    monkeypatch.setattr(bg, "_USAGE", {})
    old = [
        {"id": "a", "brief": "B.", "record": "R", "status": "judged", "grounded": 1.0},
        {"id": "b", "brief": "", "record": "R", "status": "empty_brief"},
        {"id": "c", "status": "generation_failed", "error": "x"},
    ]
    src, out = tmp_path / "in.json", tmp_path / "out.json"
    src.write_text(json.dumps({"mode": "analysis", "lens": "reader", "results": old}))
    await bg.rejudge(str(src), str(out))
    new = {r["id"]: r for r in json.loads(out.read_text())["results"]}
    assert new["a"]["grounded"] == 0.5 and new["a"]["status"] == "judged"
    assert new["b"]["status"] == "empty_brief" and new["c"]["status"] == "generation_failed"


async def test_compare_pairs_the_records_judged_in_both():
    a = [
        {"id": "1", "status": "judged", "grounded": 0.9, "record": "- id=x source=S stance=neutral summary=s"},
        {"id": "2", "status": "judged", "grounded": 0.8, "record": "r2"},
        {"id": "3", "status": "judged", "grounded": 0.5, "record": "r3"},
        {"id": "4", "status": "empty_brief", "record": "r4"},
        {"id": "only-a", "status": "judged", "grounded": 0.0, "record": "r"},
    ]
    b = [
        {"id": "1", "status": "judged", "grounded": 0.7, "record": "- id=x source=S summary=s"},
        {"id": "2", "status": "judged", "grounded": 0.8, "record": "r2 drifted"},
        {"id": "3", "status": "judged", "grounded": 0.9, "record": "r3"},
        {"id": "4", "status": "judge_failed", "record": "r4"},
    ]
    c = bg.compare(a, b)
    assert c["ids_in_both"] == 4 and c["pairs"] == 3
    assert c["mean_diff"] == pytest.approx((-0.2 + 0.0 + 0.4) / 3)
    assert c["sd"] == pytest.approx(0.30550504633)
    assert c["lower_95"] == pytest.approx(c["mean_diff"] - 2.920 * c["sd"] / 3 ** 0.5)
    assert (c["lower"], c["equal"], c["higher"]) == (1, 1, 1)
    assert c["A"] == {"empty_brief": 1, "generation_failed": 0, "judge_failed": 0}
    assert c["B"] == {"empty_brief": 0, "generation_failed": 0, "judge_failed": 1}
    assert c["same_record"] == 3, "record 1 differs only by stance=, record 2 drifted"
