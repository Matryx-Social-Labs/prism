"""tools/bench_extract_facts.py against a stubbed model: no network, no Redis, nothing spent.

The arms must show the model what they claim to, every attempt's usage must be kept, the
budget must stop the run before it overspends, resume must never pay twice, and the items
the report counts must be exactly the ones verify_facts keeps.
"""

import asyncio
import hashlib
import json
import math
import os
from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from common.config import get_settings
from common.llm import REASONING_OFF, reasoning_payload
from enrichment.consumer import (
    EXTRACT_MAX_RETRIES_GUARDED,
    EXTRACT_MAX_TOKENS_GUARDED,
    extract_call_limits,
)
from enrichment.facts import verify_facts
from enrichment.schemas import FACT_FIELDS, SharedExtraction
from tools import bench_extract_facts as bench
from tools import bench_extract_facts_report as rep

MODEL = "google/gemini-3.1-flash-lite"
PIN = ["google-ai-studio/flex"]
VALID = '{"shared": {"headline_summary": "Something happened."}}'
# The Result table in T-012: instructions + json.dumps(schema), characters.
PREFIX_CHARS = {"base": 16_093, "off": 15_245, "on": 19_736}


def _resp(content: str = VALID, *, cached: int = 0, cost: float | None = 0.001, provider: str = "Google AI Studio",
          model: str = MODEL, finish: str = "stop") -> SimpleNamespace:
    usage = SimpleNamespace(prompt_tokens=100, completion_tokens=50,
                            prompt_tokens_details=SimpleNamespace(cached_tokens=cached), model_extra={"cost": cost})
    choice = SimpleNamespace(message=SimpleNamespace(content=content), finish_reason=finish, model_extra={})
    return SimpleNamespace(choices=[choice], usage=usage, model=model, model_extra={"provider": provider})


class FakeLLM:
    """`reply(n, kwargs)` answers call n (0-based) — a response, or raises."""

    def __init__(self, reply):
        self.reply, self.seen = reply, []
        self.chat = SimpleNamespace(completions=self)

    async def create(self, **kwargs):
        self.seen.append(kwargs)
        await asyncio.sleep(0)  # let the other article tasks interleave, as a real call does
        return self.reply(len(self.seen) - 1, kwargs)


@pytest.fixture(autouse=True)
def _guard_on(monkeypatch):
    """`run` refuses without PRISM_RUNAWAY_GUARD=on, so every call here is made as the bench makes it."""
    monkeypatch.setenv("PRISM_RUNAWAY_GUARD", "on")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def fake(monkeypatch):
    def install(reply) -> FakeLLM:
        llm = FakeLLM(reply)
        monkeypatch.setattr("common.llm.get_llm", lambda: llm)
        return llm

    return install


def _article(i: int, stratum: str = "feeds", language: str = "en", group: str | None = None) -> dict:
    return {"id": f"a{i}", "url": f"https://x.test/{i}", "source": "thehindu", "language": language,
            "title": f"Title {i}", "published_at": None, "tier": "body", "words": 3, "text": f"text-a{i} body",
            "text_sha256": "", "stratum": stratum, "group": group}


def _runner(tmp_path, budget: float = 1.0) -> bench.Runner:
    return bench.Runner(tmp_path / "calls.jsonl", MODEL, PIN, budget)


def _rows(tmp_path) -> list[dict]:
    return bench._read(tmp_path / "calls.jsonl")


def _text(kwargs) -> str:
    return kwargs["messages"][-1]["content"]


async def _no_feeds() -> list:
    return []


async def _one_feed() -> list[tuple[str, str, str]]:
    return [("thehindu", "https://feed.test", "en")]


# --- arms ----------------------------------------------------------------------


@pytest.mark.asyncio
@pytest.mark.parametrize("arm", ["base", "off", "on"])
async def test_each_arm_shows_the_model_its_own_schema_and_prefix(arm, tmp_path, fake):
    llm = fake(lambda n, kw: _resp())

    with bench.captured_usage():
        await _runner(tmp_path).call(arm, _article(0))

    kw = llm.seen[0]
    system = kw["messages"][0]["content"]
    text = system[0]["text"] if isinstance(system, list) else system
    schema = kw["response_format"]["json_schema"]["schema"]
    instructions = text.split("\n\nRespond with a single JSON object")[0]
    assert text.endswith(json.dumps(schema))
    assert len(instructions) + len(json.dumps(schema)) == PREFIX_CHARS[arm]
    shared = set(schema["$defs"]["SharedExtraction"]["properties"])
    assert ("stance" in shared) is (arm == "base")
    assert shared & FACT_FIELDS == (FACT_FIELDS if arm == "on" else set())
    assert ("ExtractedImpact" in schema["$defs"]) is (arm == "base"), "production at 2d8e2e1 still sent the orphan"
    assert kw["response_format"]["json_schema"]["name"] == "ArticleExtraction"
    assert kw["max_tokens"] == EXTRACT_MAX_TOKENS_GUARDED and kw["name"] == bench.TRACE
    assert kw["model"] == MODEL
    assert kw["extra_body"]["reasoning"] == reasoning_payload(MODEL, REASONING_OFF)
    assert kw["extra_body"]["provider"]["order"] == PIN


@pytest.mark.asyncio
@pytest.mark.parametrize("arm", ["base", "off", "on", "base2"])
async def test_every_arm_runs_through_extractions_guarded_call_limits(arm, tmp_path, fake):
    # T-012-b: the cost gate is read through the call path production uses once the guard is on.
    llm = fake(lambda n, kw: _resp("not json", finish="length"))

    with bench.captured_usage():
        row = await _runner(tmp_path).call(arm, _article(0))

    assert extract_call_limits() == {"max_tokens": EXTRACT_MAX_TOKENS_GUARDED,
                                     "max_retries": EXTRACT_MAX_RETRIES_GUARDED, "runaway_guard": "on"}
    assert {kw["max_tokens"] for kw in llm.seen} == {EXTRACT_MAX_TOKENS_GUARDED}
    assert len(row["attempts"]) == len(llm.seen) == EXTRACT_MAX_RETRIES_GUARDED
    assert llm.seen[1]["messages"] == llm.seen[0]["messages"], "the first length cut is retried clean"
    assert llm.seen[2]["messages"] != llm.seen[1]["messages"], "a second cut is fed back"
    assert row["runaway_guard"] == "on" and not row["ok"]


@pytest.mark.asyncio
@pytest.mark.parametrize("arm", ["base", "off", "on", "base2"])
async def test_each_row_carries_when_which_commit_and_the_prefix_it_sent(arm, tmp_path, fake):
    llm = fake(lambda n, kw: _resp())
    runner = _runner(tmp_path)

    with bench.captured_usage():
        row = await runner.call(arm, _article(0))

    kw = llm.seen[0]
    system = kw["messages"][0]["content"]
    text = system[0]["text"] if isinstance(system, list) else system
    instructions = text.split("\n\nRespond with a single JSON object")[0]
    schema = json.dumps(kw["response_format"]["json_schema"]["schema"])
    assert row["prefix_sha"] == hashlib.sha1((instructions + schema).encode()).hexdigest()
    assert row["rev"] == runner.rev == bench.git_rev() != "unknown"
    assert abs((datetime.now(UTC) - datetime.fromisoformat(row["at"])).total_seconds()) < 60


@pytest.mark.asyncio
async def test_base2_is_the_base_call_under_another_name(tmp_path, fake):
    llm = fake(lambda n, kw: _resp())

    with bench.captured_usage():
        base = await _runner(tmp_path).call("base", _article(0))
        again = await _runner(tmp_path).call("base2", _article(0))

    assert llm.seen[0] == llm.seen[1]
    assert (base["arm"], again["arm"]) == ("base", "base2") and base["prefix_sha"] == again["prefix_sha"]
    assert bench.prefix_sha("base") != bench.prefix_sha("on") != bench.prefix_sha("off")


def test_the_rev_is_unknown_when_git_fails(monkeypatch):
    def boom(*a, **kw):
        raise FileNotFoundError("git")

    monkeypatch.setattr(bench.subprocess, "run", boom)

    assert bench.git_rev() == "unknown"


def _settings(**kw) -> SimpleNamespace:
    return SimpleNamespace(**{"llm_provider": "openrouter", "openrouter_api_key": "k", "prism_model_extract": "m/full",
                              "prism_model_extract_light": "m/full", "prism_extract_providers": "p/one, p/two",
                              "prism_runaway_guard": "on", **kw})


def _run_args(tmp_path) -> SimpleNamespace:
    return SimpleNamespace(dir=tmp_path, per_language=None, languages=None, stratum=None, arms=["on"], budget=0.1,
                           ceiling=0.01, concurrency=1)


@pytest.mark.parametrize("light", ["m/full", "m/light"])
def test_run_builds_the_runner_from_the_production_settings(light, monkeypatch, tmp_path, capsys):
    built = []

    async def execute(runner, articles, arms, concurrency):
        built.append(runner)

    monkeypatch.setattr(bench, "get_settings", lambda: _settings(prism_model_extract_light=light))
    monkeypatch.setattr(bench, "execute", execute)

    assert asyncio.run(bench.run(_run_args(tmp_path))) == 0

    assert (built[0].model, built[0].providers) == ("m/full", ["p/one", "p/two"])
    said = "this bench uses prism_model_extract (m/full) only" in capsys.readouterr().out
    assert said is (light != "m/full")


@pytest.mark.parametrize("guard", ["off", "shadow"])
def test_run_refuses_unless_the_runaway_guard_is_on(guard, monkeypatch, tmp_path, capsys):
    built = []

    async def execute(runner, articles, arms, concurrency):
        built.append(runner)

    monkeypatch.setattr(bench, "get_settings", lambda: _settings(prism_runaway_guard=guard))
    monkeypatch.setattr(bench, "execute", execute)

    assert asyncio.run(bench.run(_run_args(tmp_path))) == 2
    assert built == [] and "PRISM_RUNAWAY_GUARD is not `on`" in capsys.readouterr().out


# --- usage -----------------------------------------------------------------------


@pytest.mark.asyncio
async def test_a_retry_keeps_both_attempts_and_the_ledger_is_untouched(tmp_path, fake, monkeypatch):
    fake(lambda n, kw: _resp("not json", cost=0.002, finish="length") if n == 0 else _resp(cached=900, cost=0.001))
    real = bench.spend.record_response

    with bench.captured_usage():
        row = await _runner(tmp_path).call("on", _article(0))

    assert bench.spend.record_response is real, "the real recorder must be restored"
    assert row["ok"] and row["output"]["shared"]["headline_summary"] == "Something happened."
    assert [a["cost"] for a in row["attempts"]] == [0.002, 0.001]
    assert [a["finish_reason"] for a in row["attempts"]] == ["length", "stop"]
    assert row["attempts"][1] == {"prompt_tokens": 100, "cached_tokens": 900, "output_tokens": 50, "cost": 0.001,
                                  "provider": "Google AI Studio", "served_model": MODEL, "finish_reason": "stop",
                                  "native_finish_reason": None, "refusal": False}


# --- budget, warm-up, resume ------------------------------------------------------


def _warm_then_raise(n, kw):
    if n == 0:
        return _resp(cached=500)
    raise RuntimeError("provider down")


@pytest.mark.asyncio
async def test_a_raised_call_counts_at_the_ceiling_and_the_budget_stops_the_run(tmp_path, fake):
    fake(_warm_then_raise)
    # a call starts only when its own reserve (CEILING_USD x 3 attempts) still fits: after 3 failures it does not
    runner = _runner(tmp_path, budget=0.055)

    await bench.execute(runner, [_article(i) for i in range(5)], ["on"], concurrency=1)

    rows = _rows(tmp_path)
    assert [r["warmup"] for r in rows] == [True, False, False, False]
    assert all(r["error"].startswith("RuntimeError: provider down") for r in rows[1:])
    assert runner.spent == pytest.approx(0.001 + 3 * bench.CEILING_USD)
    assert runner.skipped == {"on": 2}


@pytest.mark.asyncio
async def test_the_budget_counts_what_earlier_runs_spent(tmp_path, fake):
    fake(lambda n, kw: _resp(cached=500))
    await bench.execute(_runner(tmp_path, budget=1.0), [_article(0)], ["on"], concurrency=1)
    spent = sum(bench.charged(r, bench.CEILING_USD) for r in _rows(tmp_path))

    again = _runner(tmp_path, budget=spent)
    await bench.execute(again, [_article(1)], ["on"], concurrency=1)

    assert again.spent == pytest.approx(spent)
    assert "a1" not in {r["article"] for r in _rows(tmp_path)}  # nothing new was bought


@pytest.mark.asyncio
async def test_calls_in_flight_count_against_the_budget(tmp_path, fake):
    reserve = bench.CEILING_USD * EXTRACT_MAX_RETRIES_GUARDED
    # the warm-up's 0.001, then each call reserves a ceiling per attempt it may make: room for one at a time,
    # and the second arriving while the first is in flight stops the run
    runner = _runner(tmp_path, budget=0.001 + 1.5 * reserve)
    exposure = []  # spent + reserved, seen from inside every paid call

    def reply(n, kw):
        exposure.append(runner.spent + runner.in_flight * reserve)
        return _warm_then_raise(n, kw)

    fake(reply)

    await bench.execute(runner, [_article(i) for i in range(5)], ["on"], concurrency=3)

    assert sum(not r["warmup"] for r in _rows(tmp_path)) == 1
    assert max(exposure) <= runner.budget


@pytest.mark.asyncio
async def test_a_call_is_not_started_unless_its_own_reserve_fits_the_budget(tmp_path, fake):
    # Review (PR #309): the check counted only the calls already in flight, never the one starting.
    llm = fake(lambda n, kw: _resp())
    runner = _runner(tmp_path, budget=0.05)
    runner.spent = 0.049

    with bench.captured_usage():
        row = await runner.call("on", _article(0))

    assert row is None and llm.seen == [] and runner.skipped == {"on": 1}


@pytest.mark.asyncio
async def test_an_unpriced_attempt_counts_at_the_ceiling(tmp_path, fake):
    fake(lambda n, kw: _resp(cached=500, cost=None))
    runner = _runner(tmp_path, budget=0.055)

    await bench.execute(runner, [_article(i) for i in range(5)], ["on"], concurrency=1)

    assert [r["warmup"] for r in _rows(tmp_path)] == [True, False, False]
    assert runner.spent == pytest.approx(3 * bench.CEILING_USD)
    assert runner.skipped == {"on": 3}


@pytest.mark.asyncio
async def test_a_failed_call_is_charged_what_its_attempts_cost_when_that_passes_the_ceiling(tmp_path, fake):
    fake(lambda n, kw: _resp("not json", cost=0.008))
    runner = _runner(tmp_path)

    with bench.captured_usage():
        row = await runner.call("on", _article(0))

    assert not row["ok"] and [a["cost"] for a in row["attempts"]] == [0.008] * EXTRACT_MAX_RETRIES_GUARDED
    assert runner.spent == pytest.approx(0.008 * EXTRACT_MAX_RETRIES_GUARDED)


@pytest.mark.asyncio
async def test_each_call_keeps_only_its_own_attempts(tmp_path, fake):
    fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(0), _article(1)], ["base", "on"], concurrency=2)

    rows = _rows(tmp_path)
    assert len(rows) == 6  # a warm-up per arm, then 2 articles x 2 arms
    assert all(len(r["attempts"]) == 1 for r in rows)


@pytest.mark.asyncio
async def test_an_interrupted_call_is_written_and_counted_before_the_interruption_goes_on(tmp_path, fake):
    def reply(n, kw):
        if n == 0:
            return _resp("not json", cost=0.002)
        raise asyncio.CancelledError

    fake(reply)
    runner = _runner(tmp_path)

    with bench.captured_usage(), pytest.raises(asyncio.CancelledError):
        await runner.call("on", _article(0))

    [row] = _rows(tmp_path)
    assert (row["ok"], row["error"]) == (False, "interrupted: CancelledError")
    assert [a["cost"] for a in row["attempts"]] == [0.002]
    assert runner.spent == pytest.approx(bench.CEILING_USD) and runner.in_flight == 0
    assert _runner(tmp_path).spent == pytest.approx(bench.CEILING_USD), "a resumed run still counts it"


@pytest.mark.asyncio
async def test_a_record_that_fails_never_masks_the_interruption(tmp_path, fake, monkeypatch, capsys):
    # Review (PR #309): an OSError writing the row used to replace the CancelledError.
    def reply(n, kw):
        raise asyncio.CancelledError

    def disk_full(path, rows):
        raise OSError("disk full")

    fake(reply)
    runner = _runner(tmp_path)
    monkeypatch.setattr(bench, "_append", disk_full)

    with bench.captured_usage(), pytest.raises(asyncio.CancelledError):
        await runner.call("on", _article(0))

    assert "a paid call could not be recorded" in capsys.readouterr().err
    assert runner.in_flight == 0


@pytest.mark.asyncio
async def test_a_call_in_flight_reserves_the_ceiling_for_every_attempt_it_may_make(tmp_path, fake):
    # Review (PR #309): one ceiling per call in flight let a retrying call overshoot the budget.
    fake(lambda n, kw: _resp())
    runner = _runner(tmp_path, budget=bench.CEILING_USD * (2 * EXTRACT_MAX_RETRIES_GUARDED - 0.5))

    with bench.captured_usage():
        rows = await asyncio.gather(runner.call("on", _article(0)), runner.call("on", _article(1)))

    assert rows[0] is not None and rows[1] is None and runner.skipped == {"on": 1}


def test_an_ok_call_with_no_attempt_is_charged_the_ceiling():
    # Review (PR #309): an ok row with an empty attempts list counted as a free success.
    assert bench.charged({"ok": True, "attempts": []}, 0.01) == 0.01
    assert rep._unpriced({"ok": True, "error": None, "attempts": []})


@pytest.mark.asyncio
async def test_warm_up_warms_only_the_arms_still_to_run(tmp_path, fake):
    bench._append(tmp_path / "calls.jsonl", [
        {"article": f"a{i}", "arm": "base", "ok": True, "warmup": False, "attempts": []} for i in range(2)])
    fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(0), _article(1)], ["base", "on"], concurrency=1)

    assert {r["arm"] for r in _rows(tmp_path) if r["warmup"]} == {"on"}


def test_a_cut_off_line_stops_the_read_naming_file_and_line(tmp_path):
    path = tmp_path / "calls.jsonl"
    path.write_text('{"article": "a0"}\n\n{"article": "a1", "ar')

    with pytest.raises(SystemExit, match=r"calls\.jsonl:3: not valid JSON .*\(it may be a paid call\)"):
        bench._read(path)


@pytest.mark.asyncio
async def test_warm_up_repeats_until_cached_at_most_three_times(tmp_path, fake):
    llm = fake(lambda n, kw: _resp(cached=0))

    await bench.execute(_runner(tmp_path), [_article(0)], ["base"], concurrency=1)

    assert [r["warmup"] for r in _rows(tmp_path)] == [True, True, True, False]
    assert len(llm.seen) == 4


@pytest.mark.asyncio
async def test_a_failing_first_on_call_aborts_the_run(tmp_path, fake):
    fake(lambda n, kw: _resp("not json"))

    with pytest.raises(SystemExit, match="first `on` call failed"):
        await bench.execute(_runner(tmp_path), [_article(0)], ["on", "base"], concurrency=1)


@pytest.mark.asyncio
async def test_resume_skips_ok_and_failed_rows_but_not_warm_ups_or_interrupted_ones(tmp_path, fake):
    # Y2 (round 3): an interrupted row used to count as done; now it is run again.
    bench._append(tmp_path / "calls.jsonl", [
        {"article": "a0", "arm": "on", "ok": True, "warmup": False, "attempts": []},
        {"article": "a1", "arm": "on", "ok": False, "warmup": False, "attempts": [], "error": "ValueError: x"},
        {"article": "a2", "arm": "on", "ok": True, "warmup": True, "attempts": []},
        {"article": "a3", "arm": "on", "ok": False, "warmup": False, "attempts": [], "error": "interrupted: KeyboardInterrupt"},
    ])
    llm = fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(i) for i in range(4)], ["on"], concurrency=2)

    assert sorted(_text(kw).split("\n")[-1] for kw in llm.seen[1:]) == ["text-a2 body", "text-a3 body"]


@pytest.mark.asyncio
async def test_warm_up_runs_on_its_own_article_never_on_a_measured_one(tmp_path, fake):
    llm = fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(0)], ["base", "on"], concurrency=1)

    rows = _rows(tmp_path)
    assert [(r["article"], r["warmup"]) for r in rows[:2]] == [("warmup", True), ("warmup", True)]
    assert {r["article"] for r in rows if not r["warmup"]} == {"a0"}
    assert all(bench.__doc__.strip() in _text(kw) for kw in llm.seen[:2])
    assert not any("text-a0 body" in _text(kw) for kw in llm.seen[:2])


@pytest.mark.asyncio
async def test_base2_runs_in_its_own_pass_after_every_other_arm(tmp_path, fake):
    fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(i) for i in range(4)], ["base", "on", "base2"], concurrency=8)

    rows = _rows(tmp_path)
    measured = [r["arm"] for r in rows if not r["warmup"]]
    assert measured == sorted(measured, key=lambda a: a == "base2") and measured.count("base2") == 4
    assert {r["arm"] for r in rows if r["warmup"]} == {"base", "on"}, "warming base warms base2"


@pytest.mark.asyncio
async def test_base2_is_warmed_when_base_is_not_run(tmp_path, fake):
    bench._append(tmp_path / "calls.jsonl", [{"article": "a0", "arm": "base", "ok": True, "warmup": False,
                                             "attempts": []}])
    fake(lambda n, kw: _resp(cached=500))

    await bench.execute(_runner(tmp_path), [_article(0)], ["base", "base2"], concurrency=1)

    assert [(r["arm"], r["warmup"]) for r in _rows(tmp_path)[1:]] == [("base2", True), ("base2", False)]


def test_refuses_without_a_key(monkeypatch, tmp_path, fake):
    llm = fake(lambda n, kw: _resp())
    monkeypatch.setattr(bench, "get_settings", lambda: SimpleNamespace(llm_provider="openrouter", openrouter_api_key=""))

    assert asyncio.run(bench.run(SimpleNamespace(dir=tmp_path))) == 2
    assert llm.seen == []


def test_arm_order_rotates_by_article_and_urls_run_on_only():
    articles = [_article(0), _article(1), _article(2, stratum="urls"), _article(3)]

    work = bench.plan(articles, ["base", "on"], done={("a3", "base")})

    assert [(a["id"], arms) for a, arms in work] == [
        ("a0", ["base", "on"]), ("a1", ["on", "base"]), ("a2", ["on"]), ("a3", ["on"]),
    ]
    assert bench.plan([_article(0, stratum="urls")], ["base", "off"], set()) == []


# --- sample ------------------------------------------------------------------------


def test_pick_round_robins_newest_first_and_never_twice():
    def e(slug, i):
        return {"url": f"https://{slug}.test/{i}"}

    entries = {"hindu": [e("hindu", i) for i in range(5)], "toi": [e("toi", i) for i in range(5)],
               "prajavani": [e("pv", i) for i in range(5)], "dup": [e("hindu", 0), e("dup", 1)]}
    language_of = {"hindu": "en", "toi": "en", "dup": "en", "prajavani": "kn"}

    picked = bench.pick(entries, language_of, 4, bench.Counter({"kn": 3}), {bench.article_id("https://toi.test/0")})

    assert [(slug, x["url"]) for slug, lang, x in picked if lang == "en"] == [
        ("hindu", "https://hindu.test/0"), ("toi", "https://toi.test/1"), ("dup", "https://dup.test/1"),
        ("hindu", "https://hindu.test/1"),
    ]
    assert [x["url"] for _, lang, x in picked if lang == "kn"] == ["https://pv.test/0"]


@pytest.mark.asyncio
async def test_article_row_is_the_slice_the_model_sees_with_the_title_fallback(monkeypatch):
    async def fulltext(url, body, title):
        return ("", "none", None, None) if "empty" in url else ("x " * 7000, "direct", None, {"published": "2026-12-01"})

    monkeypatch.setattr(bench, "retrieve_fulltext", fulltext)

    full = await bench.article_row("https://a.test/1", "a.test", "en", None, None, None, "urls", "g1")
    empty = await bench.article_row("https://a.test/empty", "thehindu", "en", "Only a title", None, None, "feeds")

    assert len(full["text"]) == bench.MAX_EXTRACT_CHARS and full["words"] == 7000
    assert full["published_at"] == "2026-12-01" and full["group"] == "g1" and full["tier"] == "direct"
    assert (empty["text"], empty["tier"]) == ("Only a title", "title")
    assert empty["id"] == bench.article_id("https://a.test/empty")


@pytest.mark.asyncio
async def test_sample_keeps_the_rest_when_a_fetch_raises_or_brings_no_text(monkeypatch, tmp_path, capsys):
    async def row(url, source, language, title, body, published_at, stratum, group=None):
        if url.endswith("/boom"):
            raise RuntimeError("tls reset")
        return {**_article(0, stratum="urls"), "id": bench.article_id(url), "words": 0 if url.endswith("/empty") else 9}

    monkeypatch.setattr(bench, "_feeds", _no_feeds)
    monkeypatch.setattr(bench, "article_row", row)
    urls = tmp_path / "urls.tsv"
    urls.write_text("https://a.test/boom\ten\nhttps://a.test/empty\ten\n# a comment\nhttps://a.test/ok\ten\tg1\n")

    await bench.sample(5, None, urls, tmp_path)

    assert [r["id"] for r in bench._read(tmp_path / "articles.jsonl")] == [bench.article_id("https://a.test/ok")]
    out = capsys.readouterr().out
    assert "1 articles raised and are left out; first: RuntimeError: tls reset" in out
    assert "1 articles with no text (the fetch failed) are left out" in out


@pytest.mark.asyncio
async def test_sample_queues_a_link_once_even_when_repeated_or_given_by_a_feed(monkeypatch, tmp_path):
    async def entries(client, url):
        return [{"url": "https://a.test/1", "title": "t", "body": None, "published_at": None}]

    async def row(url, source, language, title, body, published_at, stratum, group=None):
        return {**_article(0, stratum=stratum), "id": bench.article_id(url), "words": 9}

    monkeypatch.setattr(bench, "_feeds", _one_feed)
    monkeypatch.setattr(bench, "_feed_entries", entries)
    monkeypatch.setattr(bench, "article_row", row)
    urls = tmp_path / "urls.tsv"
    urls.write_text("https://a.test/1\ten\nhttps://a.test/2\ten\nhttps://a.test/2\ten\n")

    await bench.sample(5, None, urls, tmp_path)

    assert [r["id"] for r in bench._read(tmp_path / "articles.jsonl")] == [
        bench.article_id("https://a.test/1"), bench.article_id("https://a.test/2")]


@pytest.mark.asyncio
async def test_sample_tops_each_language_up_to_a_total_and_says_so(monkeypatch, tmp_path, capsys):
    # F2 (final review): --per-language is the TOTAL in the folder, so a second sitting at 10 adds nothing.
    async def entries(client, url):
        return [{"url": f"https://a.test/{n}", "title": "t", "body": None, "published_at": None} for n in range(5)]

    async def row(url, source, language, title, body, published_at, stratum, group=None):
        return {**_article(0, stratum=stratum), "id": bench.article_id(url), "words": 9}

    monkeypatch.setattr(bench, "_feeds", _one_feed)
    monkeypatch.setattr(bench, "_feed_entries", entries)
    monkeypatch.setattr(bench, "article_row", row)

    await bench.sample(2, None, None, tmp_path)
    await bench.sample(2, None, None, tmp_path)
    await bench.sample(3, None, None, tmp_path)

    out = capsys.readouterr().out
    assert [x.strip() for x in out.splitlines() if x.strip().startswith("en:")] == [
        "en: had 0, added 2, total 2", "en: had 2, added 0, total 2", "en: had 2, added 1, total 3"]
    monkeypatch.setattr("sys.argv", ["bench", "sample", "--help"])
    with pytest.raises(SystemExit):
        bench.main()
    assert "the TOTAL per language" in " ".join(capsys.readouterr().out.split())


@pytest.mark.parametrize("flag", ["--ceiling", "--budget"])
@pytest.mark.parametrize("value", ["0", "-0.01", "-1", "nan", "inf", "-inf"])
def test_run_refuses_a_budget_or_ceiling_that_is_not_a_positive_number(flag, value, monkeypatch, capsys):
    # F9 (final review): a ceiling of 0 would reserve nothing per call in flight. Review (PR #309):
    # --budget nan, inf or -1 removed the cap (nan compares false, so nothing ever stopped the run).
    async def no_run(args):
        return 0

    monkeypatch.setattr(bench, "run", no_run)
    argv = {"--budget": "1", "--ceiling": "0.01", flag: value}
    monkeypatch.setattr("sys.argv", ["bench", "run", "--arms", "on", *(x for kv in argv.items() for x in kv)])

    with pytest.raises(SystemExit) as e:
        bench.main()
    assert e.value.code == 2 and flag in capsys.readouterr().err


@pytest.mark.parametrize("value", ["0", "-1", "1.5"])
def test_run_refuses_a_concurrency_that_is_not_a_positive_whole_number(value, monkeypatch, capsys):
    # Review (PR #309): --concurrency 0 deadlocked on the semaphore after the paid warm-up calls.
    async def no_run(args):
        return 0

    monkeypatch.setattr(bench, "run", no_run)
    monkeypatch.setattr("sys.argv", ["bench", "run", "--arms", "on", "--budget", "1", "--concurrency", value])

    with pytest.raises(SystemExit) as e:
        bench.main()
    assert e.value.code == 2 and "--concurrency" in capsys.readouterr().err


def test_a_urls_line_without_a_language_names_the_line(tmp_path):
    urls = tmp_path / "urls.tsv"
    urls.write_text("https://a.test/1\ten\nhttps://a.test/2\n")

    with pytest.raises(SystemExit, match=r"urls\.tsv:2: expected url<TAB>language"):
        bench._url_lines(urls)


# --- report ------------------------------------------------------------------------


def _call(article: str, arm: str, cost: float | None, *, cached: int = 0, model: str = MODEL,
          provider: str = "Google AI Studio", ok: bool = True, warmup: bool = False, language: str = "en",
          prompt: int = 100, **shared) -> dict:
    attempt = {"prompt_tokens": prompt, "cached_tokens": cached, "output_tokens": 50, "cost": cost,
               "provider": provider, "served_model": model, "finish_reason": "stop"}
    return {"article": article, "language": language, "stratum": "feeds", "arm": arm, "model": MODEL,
            "providers": PIN, "warmup": warmup, "ok": ok, "error": None if ok else "ValueError: structured_chat failed after 3 attempts: x", "secs": 1.0,
            "attempts": [attempt],
            "output": {"shared": {"headline_summary": "x", "entities": [{"name": "Kochi"}], **shared}}}


def test_percentiles_are_nearest_rank():
    values = list(range(1, 101))
    assert [rep.pctl(values, q) for q in (0.5, 0.95, 0.99)] == [50, 95, 99]
    assert rep.pctl([7], 0.99) == 7 and rep.pctl([], 0.5) is None


def test_cache_counts_full_partial_zero_against_the_modal_hit():
    rows = [_call(f"a{i}", "on", 0.001, cached=c) for i, c in enumerate([0, 800, 800, 400, 800])]

    modal = rep.modal_cached(rows)

    assert modal == 800
    assert rep.cache_counts(rows, modal) == {"full": 3, "partial": 1, "zero": 1}


def test_paired_ratio_leaves_out_articles_served_elsewhere():
    calls = [
        _call("a", "on", 0.003), _call("a", "base", 0.001),
        _call("b", "on", 0.001), _call("b", "base", 0.001),
        _call("c", "on", 0.050, model="z-ai/glm-5.3-flash"), _call("c", "base", 0.001),  # the fallback model
        _call("d", "on", 0.050), _call("d", "base", 0.001, provider="Google Vertex"),  # off the pin
        _call("e", "on", 0.050, ok=False), _call("e", "base", 0.001),  # failed in one arm
        _call("f", "on", None), _call("f", "base", 0.001),  # no reported cost
        _call("g", "on", 0.001),  # base not run yet: neither left out nor failed
    ]

    p = rep.paired(calls, "on")

    assert (p["ratio"], p["n"], p["out"]) == (2.0, 2, {"left_out": 3, "failed_either": 1})
    assert p["lo"] < p["ratio"] < p["hi"]
    assert (p["lo"], p["hi"]) == (1.0, 3.0)  # seeded: two articles, so the draws are 1, 2 and 3


def test_every_paired_article_keeps_failures_and_leaves_out_only_the_unpriced():
    calls = [
        _call("a", "on", 0.003), _call("a", "base", 0.001),
        _call("b", "on", 0.005, ok=False), _call("b", "base", 0.001),  # failed: kept, its attempts paid for
        _call("c", "on", 0.050, model="z-ai/glm-5.3-flash"), _call("c", "base", 0.001),  # another model: kept
        _call("d", "on", None), _call("d", "base", 0.001),  # unpriced: left out, counted
        _call("e", "on", 0.001),  # base not run
        # F3 (final review): a failure with an attempt that never answered (the deadline, or raised before a
        # response) has no usage for that attempt: unpriced, never 0.
        {**_call("f", "on", 0.0, ok=False), "attempts": [], "error": "TimeoutError: "}, _call("f", "base", 0.001),
        {**_call("g", "on", 0.001, ok=False), "error": "APIConnectionError: reset"}, _call("g", "base", 0.001),
        {**_call("h", "on", 0.002, ok=False), "error": "LlmEmptyResponse: empty"}, _call("h", "base", 0.001),
    ]

    e = rep.paired(calls, "on", keep=rep._every)

    assert (e["ratio"], e["n"], e["out"]) == (pytest.approx(0.060 / 0.004), 4, {"unpriced": 3})
    assert rep.paired(calls, "on")["n"] == 1


def test_the_cost_table_prints_every_pair_per_call_cost_and_the_cached_share(tmp_path, capsys):
    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "on", 0.004, cached=50), _call("a0", "off", 0.002), _call("a0", "base", 0.002, cached=25),
        _call("a0", "base2", 0.001),
        _call("a1", "on", 0.006, ok=False, prompt=300), _call("a1", "off", 0.002), _call("a1", "base", 0.002),
        _call("a1", "base2", 0.001),
    ])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert "all  on   mean 0.00400 (n=1)  per call 0.00500 (n=2)  cached/prompt 0.125 (n=2)" in out
    assert "all  base modal 25  min prompt 100" in out and "all  on   modal 50  min prompt 100" in out
    assert "all  on/base 2.000 [2.000, 2.000] (n=1 articles;" in out
    assert "all  on/base every paired article 2.500 [2.000, 3.000] (n=2 articles, ok or failed; " \
           "left out for an unpriced or unanswered attempt 0)" in out
    assert "all  on/off 2.000" in out and "all  on/off every paired article 2.500" in out
    assert "all  off/base 1.000" in out
    # F4 (final review): the overall ratio is the sample's language mix, not production's.
    label = "unweighted (sample mix, not production's language share)"
    ratio_lines = [x for x in out.splitlines() if "on/base" in x and "entities" not in x and "WARNING" not in x]
    assert [label in x for x in ratio_lines] == [True] * 3 + [False] * 3, "the all lines, not the en lines"
    # C1 (round 3): base2 runs in its own pass, so no cost ratio is printed for it; the served fields keep it.
    assert "base2/base 0." not in out and "base2/base every" not in out and "all  base2/base entities/article" in out
    get_settings.cache_clear()


def test_the_report_counts_runaways_the_largest_finished_reply_and_the_guard(tmp_path, capsys):
    # T-012-b: a runaway is a FIRST attempt cut at the cap; "largest" is read on finished replies only.
    cut = {**_call("x", "on", 0.002)["attempts"][0], "output_tokens": 4000, "finish_reason": "length"}

    def done(tokens: int) -> dict:
        return {**cut, "output_tokens": tokens, "finish_reason": "stop"}

    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "base", 0.001),  # written before the bench stored its guard
        {**_call("a1", "base", 0.001), "runaway_guard": "on", "attempts": [done(900), cut]},  # a later cut
        {**_call("a0", "on", 0.001), "runaway_guard": "on", "attempts": [cut, done(3100)]},
        {**_call("a1", "on", 0.001), "runaway_guard": "on", "attempts": [done(2500)]},
    ])

    rep.report(tmp_path)

    lines = capsys.readouterr().out.splitlines()
    assert "  base: runaway guard {'unknown (before the field; ran unguarded)': 1, 'on': 1}" in lines
    assert "  on: runaway guard {'on': 2}" in lines
    cost = {x.split()[1]: x for x in lines if x.startswith("  all ") and " mean " in x}
    assert "length-cut 0 of 2" in cost["base"] and "length-cut 1 of 2" in cost["on"]
    tokens = {x.split()[1]: x for x in lines if x.startswith("  all ") and " n=" in x and "prompt " in x}
    assert "largest 900 (n=2 finished)" in tokens["base"] and "largest 3100 (n=2 finished)" in tokens["on"]
    get_settings.cache_clear()


def test_the_served_fields_compare_each_pair_on_the_articles_both_ran(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(rep, "verify_claims", lambda claims, text, lang: (claims[:1], {}))  # keeps one
    quote = [{"speaker": "A", "quote_text": "we will rebuild the bridge"}]
    ents = [{"name": "Kochi"}, {"name": "Goa"}]
    bench._append(tmp_path / "articles.jsonl", [_article(i) for i in range(3)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "base", 0.001, entities=ents, claims=quote * 2, occurred_at="2026-12-01"),
        _call("a0", "on", 0.001, entities=ents[:1], claims=quote, occurred_at="2026-12-01"),
        _call("a1", "base", 0.001, entities=ents, claims=quote * 2, occurred_at="2026-12-02"),
        _call("a1", "on", 0.001, entities=ents, claims=quote * 2),
        _call("a2", "base", 0.001), _call("a2", "on", 0.001, ok=False),  # failed in on: not compared
        _call("a0", "base2", 0.001, entities=ents, claims=quote, occurred_at="2026-12-01"),
    ])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert ("all  on/base entities/article 0.750 [0.500, 1.000]  kept quotes/article 1.000 [1.000, 1.000]  "
            "jaccard 0.75 (n=2)  occurred_at agree 1 of 1, one null 1  (n=2 articles both ok)") in out
    assert ("all  base2/base entities/article 1.000 [1.000, 1.000]  kept quotes/article 1.000 [1.000, 1.000]  "
            "jaccard 1.00 (n=1)  occurred_at agree 1 of 1, one null 0  (n=1 articles both ok)") in out
    assert "off/base entities" not in out
    get_settings.cache_clear()


def test_the_report_says_when_from_which_commit_and_warns_on_two_prefixes(tmp_path, capsys):
    bench._append(tmp_path / "articles.jsonl", [_article(i) for i in range(3)])
    old = [_call("a0", "on", 0.001), _call("a0", "base", 0.001)]  # rows from before `at`, `rev`, `prefix_sha`
    new = [{**_call(f"a{i}", "on", 0.001), "at": f"2026-12-0{i}T10:00:00+00:00", "rev": "abc1234",
            "prefix_sha": f"{i}" * 40} for i in (1, 2)]
    bench._append(tmp_path / "calls.jsonl", [*old, *new, {**_call("a1", "base", 0.001), "warmup": True,
                                                         "prefix_sha": "f" * 40}])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert ("ran 2026-12-01T10:00:00+00:00 .. 2026-12-02T10:00:00+00:00 (2 undated)  calls per arm "
            "{'on': 3, 'base': 1}  revs ['abc1234', 'unknown']") in out
    assert "WARNING on: 3 instruction+schema prefixes ['11111111', '22222222', 'unknown']" in out
    assert "WARNING base" not in out, "a warm-up's prefix is not counted"
    get_settings.cache_clear()


def test_report_runs_on_a_hand_made_run_and_leaves_out_warm_ups(tmp_path, capsys):
    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "on", 9.0, warmup=True), _call("warmup", "base", 9.0, warmup=True),
        _call("a0", "on", 0.002, cached=800), _call("a0", "base", 0.001, cached=600),
        _call("a1", "on", 0.002, cached=400), _call("a1", "base", 0.001),
    ])

    assert rep.report(tmp_path) == 0

    out = capsys.readouterr().out
    assert "4 calls (2 warm-up calls left out)" in out
    assert "not in articles.jsonl" not in out, "the warm-up article is not an orphan"
    assert "all  on   modal 800  min prompt 100  full 1 of 2  partial 1 of 2  zero 0 of 2" in out
    assert "all  on/base 2.000" in out
    assert "articles by tier {'body': 2}" in out
    get_settings.cache_clear()


def test_report_counts_unpriced_rows_and_calls_without_an_article(tmp_path, capsys):
    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "on", 0.002), _call("a1", "on", None), _call("a9", "on", None),
    ])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert "all  on   mean 0.00200 (n=1)  per call 0.00200 (n=1)  cached/prompt 0.000 (n=3)  length-cut 0 of 3  unpriced left out: 2" in out
    assert "cost 0.002 / 0.002 / 0.002  largest 50 (n=3 finished)  unpriced left out: 2" in out  # counted as 0 the p50 would be 0.0
    assert "1 calls whose article is not in articles.jsonl" in out
    assert "all  identifier proposed 0 in 2 articles" in out
    get_settings.cache_clear()


def test_report_leaves_interrupted_calls_out_of_every_table_and_says_how_many(tmp_path, capsys):
    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    cut = {**_call("a1", "on", 0.5, ok=False), "error": "interrupted: CancelledError"}
    bench._append(tmp_path / "calls.jsonl", [_call("a0", "on", 0.002), cut, _call("a1", "on", 0.004)])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert "2 calls (0 warm-up calls left out)" in out
    assert "1 interrupted calls left out of every table" in out
    assert "all  on   calls 2  failed 0 of 2 {}" in out and "per call 0.00300 (n=2)" in out


def test_report_leaves_the_facts_flag_as_it_found_it(tmp_path, monkeypatch):
    monkeypatch.delenv("PRISM_EXTRACT_FACTS", raising=False)
    bench._append(tmp_path / "articles.jsonl", [_article(0)])
    bench._append(tmp_path / "calls.jsonl", [_call("a0", "on", 0.002)])

    rep.report(tmp_path)

    assert "PRISM_EXTRACT_FACTS" not in os.environ


def test_ratio_ci_drops_zero_denominator_resamples_and_counts_them():
    ratio, lo, hi, dropped = rep.ratio_ci([(1.0, 1.0), (3.0, 1.0), (5.0, 0.0)])

    assert ratio == 4.5 and 0 < dropped < rep.RESAMPLES / 2
    assert not (math.isnan(lo) or math.isnan(hi)) and lo <= ratio <= hi
    assert rep.ratio_ci([(1.0, 0.0)])[1:] == (None, None, rep.RESAMPLES), "fewer than half left: no interval"
    assert rep.ratio_ci([]) == (None, None, None, 0)
    assert "(1 resamples with a zero denominator dropped)" in rep._ci(
        {"ratio": 1.0, "lo": 0.5, "hi": 2.0, "dropped": 1})


def _cut(row: dict) -> dict:
    return {**row, "attempts": [{**row["attempts"][0], "finish_reason": "length"}]}


def test_the_cost_ratio_says_how_many_failed_in_each_arm_and_warns_when_uneven(tmp_path, capsys):
    # Review (PR #309): pairs with a failure were dropped from the ratio with no word on which arm failed.
    bench._append(tmp_path / "articles.jsonl", [_article(i) for i in range(4)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "on", 0.002), _call("a0", "base", 0.001),
        _call("a1", "on", 0.009, ok=False), _call("a1", "base", 0.001),
        _call("a2", "on", 0.009, ok=False), _call("a2", "base", 0.001),
        _call("a3", "on", 0.002), _call("a3", "base", 0.009, ok=False),
    ])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert "failed: on 2, base 1" in out
    assert "  WARNING all  on/base: failures dropped unevenly (on 2, base 1)" in out


def test_the_cost_ratio_on_pairs_with_no_reply_cut_at_the_cap(tmp_path, capsys):
    # Review (PR #309): the recorded result reads the cut-free ratio; the report now computes it.
    bench._append(tmp_path / "articles.jsonl", [_article(i) for i in range(3)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0", "on", 0.002), _call("a0", "off", 0.001),
        _call("a1", "on", 0.002), _cut(_call("a1", "off", 0.008)),  # a runaway in off
        _call("a2", "on", 0.002), _call("a2", "off", 0.002),
    ])

    rep.report(tmp_path)

    out = capsys.readouterr().out
    assert "all  on/off every paired article 0.545" in out
    assert "all  on/off no reply cut at the cap 1.333 [1.000, 2.000] (n=2 articles; cut: on 0, off 1)" in out


# --- items ---------------------------------------------------------------------


@pytest.fixture
def facts_on(monkeypatch):
    monkeypatch.setenv("PRISM_EXTRACT_FACTS", "on")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


TITLE = "Flight FZ1073 diverted to Kochi"
TEXT = ("Flight FZ1073 landed in Kochi, Ernakulam district, after 174 passengers were held. "
        "Aadhaar 1234 5678 9012 was leaked. Train 12951 and 12952 were late. "
        + " ".join(f"T{n}0001 ran." for n in range(12)) + " Rs 2,500 crore was spent. "
        + " ".join(f"{n}11 people were hurt." for n in range(1, 11)))


def _items_and_verified(shared: dict) -> tuple[list[dict], SharedExtraction]:
    s = SharedExtraction.model_validate({"headline_summary": "x", **shared})
    verified, _ = verify_facts(s, TITLE, TEXT)
    its = rep.items({"output": {"shared": s.model_dump(mode="json")}}, {"title": TITLE, "text": TEXT})
    return its, verified


CASES = {
    "duplicate_sensitive_not_verbatim": {
        "identifiers": [{"kind": "flight", "value": "FZ1073"}, {"kind": "flight", "value": "fz1073"},
                        {"value": "1234 5678 9012"}, {"kind": "bug", "value": "CVE-2026-1234"}, {"value": "73"},
                        {"kind": "rail", "value": "12951"}],  # off-list kind: stored as "other"
        "place": {"name": "Kochi", "district": "Ernakulam", "state": "Kerala"},
    },
    "over_cap": {
        "identifiers": [{"value": f"T{n}0001"} for n in range(12)],
        "figures": [{"quantity": float(f"{n}11"), "counts": "injured", "span": f"{n}11 people were hurt"}
                    for n in range(1, 11)],
    },
    "figures": {
        "figures": [{"quantity": 174, "counts": "passengers", "span": "174 passengers were held", "bound": "roughly"},
                    {"quantity": 17, "counts": "passengers", "span": "174 passengers were held"},  # mismatch
                    {"quantity": 9, "counts": "dead", "span": "nine people died"},  # not verbatim
                    {"quantity": 25000000000, "unit": "INR", "counts": "amount", "span": "Rs 2,500 crore",
                     "bound": "about"}],
        "place": {"name": "Goa"},
    },
}


def test_items_does_not_read_the_facts_flag(monkeypatch):
    its = {}
    for flag in ("off", "on"):
        monkeypatch.setenv("PRISM_EXTRACT_FACTS", flag)
        get_settings.cache_clear()
        its[flag], _ = _items_and_verified(CASES["figures"])
    get_settings.cache_clear()

    assert its["off"] == its["on"] and any(i["kept"] for i in its["off"])


@pytest.mark.parametrize("case", list(CASES))
def test_items_keeps_exactly_what_verify_facts_keeps(case, facts_on):
    its, verified = _items_and_verified(CASES[case])

    def kept(kind):
        return [i for i in its if i["kind"] == kind and i["kept"]]

    assert [i["value"] for i in kept("identifier")] == [x.value for x in verified.identifiers]
    assert [(i["quantity"], i["span"]) for i in kept("figure")] == [(f.quantity, f.span) for f in verified.figures]
    assert [i["name"] for i in kept("place")] == ([verified.place.name] if verified.place else [])


def test_items_show_the_models_own_value_kept_or_dropped(facts_on):
    # F7 (final review): a normalised value on kept rows only would tell the labeller which rows were kept.
    its, _ = _items_and_verified(CASES["duplicate_sensitive_not_verbatim"])
    figs, _ = _items_and_verified(CASES["figures"])

    assert next(i for i in its if i.get("value") == "12951")["identifier_kind"] == "rail"
    assert next(i for i in figs if i.get("quantity") == 174)["bound"] == "roughly"
    assert next(i for i in its if i["kind"] == "place")["state"] == "Kerala"


def test_items_names_each_reason_and_refuses_a_sensitive_value(facts_on):
    its, _ = _items_and_verified(CASES["duplicate_sensitive_not_verbatim"])
    over, _ = _items_and_verified(CASES["over_cap"])
    figs, _ = _items_and_verified(CASES["figures"])

    assert [(i["value"], i["reason"]) for i in its if i["kind"] == "identifier"] == [
        ("FZ1073", None), ("fz1073", "duplicate"), ("[refused]", "identifier_sensitive"),
        ("CVE-2026-1234", "identifier_not_verbatim"), ("73", "identifier_not_a_code"), ("12951", None),
    ]
    assert "1234 5678 9012" not in json.dumps(its)
    assert next(i for i in its if i["value"] == "CVE-2026-1234")["identifier_kind"] == "bug", "a drop keeps the model's kind"
    assert [i["reason"] for i in over if i["kind"] == "identifier"][-2:] == ["over_cap", "over_cap"]
    assert [i["reason"] for i in over if i["kind"] == "figure"][-2:] == ["over_cap", "over_cap"]
    assert [i["reason"] for i in figs if i["kind"] == "figure"] == [
        None, "figure_quantity_mismatch", "figure_not_verbatim", None,
    ]
    assert [i["reason"] for i in figs if i["kind"] == "place"] == ["place_not_verbatim"]


@pytest.mark.asyncio
async def test_feeds_are_the_enabled_rss_rows_of_the_sources_table_with_their_language():
    # T-015 moved the registry into the table; a paused source is never sampled.
    import uuid

    from sqlalchemy import text
    from sqlalchemy.exc import SQLAlchemyError

    from common.db import session_scope

    on, off = f"t_bench_on_{uuid.uuid4().hex[:8]}", f"t_bench_off_{uuid.uuid4().hex[:8]}"
    try:
        async with session_scope() as s:
            for slug, enabled in ((on, True), (off, False)):
                await s.execute(
                    text("INSERT INTO sources (id, slug, name, source_type, url, language, enabled)"
                         " VALUES (gen_random_uuid(), :slug, :slug, 'rss', :url, 'kn', :enabled)"),
                    {"slug": slug, "url": f"https://feed.example/{slug}.xml", "enabled": enabled})
    except (SQLAlchemyError, OSError):
        pytest.skip("no database")
    try:
        mine = [f for f in await bench._feeds() if f[0] in (on, off)]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [on, off]})
    assert mine == [(on, f"https://feed.example/{on}.xml", "kn")]
