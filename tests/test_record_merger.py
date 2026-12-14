"""The record merge on a schedule (correlation/merge.run_scheduled, PRISM_RECORD_MERGE).

plan_events, record_pairs and apply are stubbed: what is under test is the
schedule's contract — off does nothing, shadow keeps the verdicts and logs each
would-be merge without folding, live folds each, and one failing fold neither
stops the rest nor goes unlogged.
"""

import uuid

import pytest
from structlog.testing import capture_logs

from common.logging import get_logger
from correlation import merge


def _merge(noul: float = 0.9) -> merge.Merge:
    return merge.Merge(absorbed=uuid.uuid4(), survivor=uuid.uuid4(), noul=noul, via=None, whole=True)


@pytest.fixture
def stubs(monkeypatch):
    """Two planned merges; records what was kept and what was applied."""
    planned = [_merge(0.95), _merge(0.9)]
    judged = [(uuid.uuid4(), [], "typesafe/jev-test")]
    calls: dict[str, list] = {"plan": [], "kept": [], "applied": []}
    failing: set[uuid.UUID] = set()

    async def plan_events(*, days: int = 7, **_):
        calls["plan"].append(days)
        return merge.PairPlan(merges=list(planned), judged=judged)

    async def record_pairs(j):
        calls["kept"].append(j)

    async def apply(m):
        if m.absorbed in failing:
            raise RuntimeError("deadlock detected")
        calls["applied"].append(m)
        return True

    monkeypatch.setattr(merge, "plan_events", plan_events)
    monkeypatch.setattr(merge, "record_pairs", record_pairs)
    monkeypatch.setattr(merge, "apply", apply)
    return planned, judged, calls, failing


async def test_off_plans_nothing_and_applies_nothing(stubs):
    _, _, calls, _ = stubs

    n = await merge.run_scheduled("off")

    assert n == 0
    assert calls == {"plan": [], "kept": [], "applied": []}


async def test_shadow_keeps_the_verdicts_logs_each_would_be_merge_and_applies_none(stubs):
    planned, judged, calls, _ = stubs

    with capture_logs() as logs:
        n = await merge.run_scheduled("shadow")

    assert n == 2
    assert calls["applied"] == []
    assert calls["kept"] == [judged]  # kept, so the next hourly run pays for none of them again
    said = [(x["absorbed"], x["survivor"], x["noul"]) for x in logs if x["event"] == "record_merge_shadow"]
    assert said == [(str(m.absorbed), str(m.survivor), m.noul) for m in planned]


async def test_live_applies_each_planned_merge_and_logs_it(stubs):
    planned, judged, calls, _ = stubs

    with capture_logs() as logs:
        n = await merge.run_scheduled("live")

    assert n == 2
    assert calls["applied"] == planned
    assert calls["kept"] == [judged]
    assert [x["absorbed"] for x in logs if x["event"] == "record_merge_applied"] == [str(m.absorbed) for m in planned]


async def test_a_merge_that_fails_is_logged_and_the_others_still_apply(stubs):
    planned, _, calls, failing = stubs
    failing.add(planned[0].absorbed)

    with capture_logs() as logs:
        n = await merge.run_scheduled("live")

    assert n == 1
    assert calls["applied"] == [planned[1]]
    failed = [x for x in logs if x["event"] == "record_merge_failed"]
    assert [(x["absorbed"], x["log_level"]) for x in failed] == [(str(planned[0].absorbed), "error")]


async def test_the_schedule_looks_back_two_days(stubs):
    _, _, calls, _ = stubs

    await merge.run_scheduled("shadow")

    assert calls["plan"] == [2]


async def test_a_fold_that_was_already_done_is_neither_counted_nor_logged_as_applied(stubs, monkeypatch):
    planned, _, _, _ = stubs

    async def already_done(m):
        return m is not planned[0]  # apply() says False: the copy was merged already

    monkeypatch.setattr(merge, "apply", already_done)
    with capture_logs() as logs:
        n = await merge.run_scheduled("live")

    assert n == 1
    assert [x["absorbed"] for x in logs if x["event"] == "record_merge_applied"] == [str(planned[1].absorbed)]
    done = [x for x in logs if x["event"] == "record_merge_done"]
    assert [(x["applied"], x["failed"], x["mode"]) for x in done] == [(1, 0, "live")]


async def test_the_summary_counts_a_failed_fold(stubs):
    planned, _, _, failing = stubs
    failing.add(planned[0].absorbed)

    with capture_logs() as logs:
        await merge.run_scheduled("live")

    assert [(x["applied"], x["failed"]) for x in logs if x["event"] == "record_merge_done"] == [(1, 1)]


async def test_the_shadow_line_carries_both_headlines(stubs, monkeypatch):
    planned, _, _, _ = stubs
    m = planned[0]
    blocks = {m.absorbed: "First reported 2026-12-10 09:00.\nHeadline: Copy says the bridge fell\nSummary: x",
              m.survivor: "First reported 2026-12-10 08:00.\nHeadline: " + "S" * 200 + "\nSummary: y"}

    async def plan_events(**_):
        return merge.PairPlan(merges=[m], blocks=blocks)

    monkeypatch.setattr(merge, "plan_events", plan_events)
    with capture_logs() as logs:
        await merge.run_scheduled("shadow")

    [line] = [x for x in logs if x["event"] == "record_merge_shadow"]
    assert line["absorbed_headline"] == "Copy says the bridge fell"
    assert line["survivor_headline"] == "S" * 120


async def test_a_pair_whose_judge_call_failed_twice_is_not_asked_a_third_time(monkeypatch):
    """plan_events runs for real here, its reads stubbed: one candidate pair, and
    every Jev call raises (a timeout, a refusal), so no verdict is ever kept."""
    from contextlib import asynccontextmanager
    from datetime import UTC, datetime

    import numpy as np

    a, b = (merge.Record(uuid.uuid4(), uuid.uuid4(), n, datetime.now(UTC)) for n in (2, 1))
    asked: list = []

    class _Session:
        async def execute(self, *_a, **_k):
            return None

    @asynccontextmanager
    async def session_scope():
        yield _Session()

    async def served(_s, _days, _end=None):
        return {a.id: a, b.id: b}, np.zeros((2, 1), dtype="float32")

    async def known(_s, _records):
        return {}

    async def blocks(_s, ids):
        return {i: "Headline: h" for i in ids}

    async def judge(**kw):
        asked.append(kw["article_id"])
        raise TimeoutError("jev timed out")

    async def record_pairs(_j):
        return None

    monkeypatch.setattr(merge, "session_scope", session_scope)
    monkeypatch.setattr(merge, "_served", served)
    monkeypatch.setattr(merge, "_known", known)
    monkeypatch.setattr(merge, "event_blocks", blocks)
    monkeypatch.setattr(merge, "_near", lambda _r, _v: {frozenset((a.id, b.id)): 0.1})
    monkeypatch.setattr(merge, "judge", judge)
    monkeypatch.setattr(merge, "record_pairs", record_pairs)
    monkeypatch.setattr(merge, "_JUDGE_FAILURES", merge.Counter())

    for _ in range(3):
        await merge.run_scheduled("shadow")

    assert asked == [b.founder, b.founder]


async def test_the_worker_loop_survives_a_failing_pass(monkeypatch):
    import asyncio

    from worker import __main__ as worker_main

    sleeps: list[float] = []
    runs: list[str] = []

    async def sleep(s):
        sleeps.append(s)
        if len(sleeps) == 2:
            raise asyncio.CancelledError

    async def run_scheduled(mode):
        runs.append(mode)
        raise RuntimeError("database went away")

    monkeypatch.setattr(worker_main.asyncio, "sleep", sleep)
    monkeypatch.setattr(merge, "run_scheduled", run_scheduled)
    # A throwaway logger: the module's own caches its processor list on first
    # use, and a later setup_logging() would leave it outside capture_logs.
    monkeypatch.setattr(worker_main, "logger", get_logger("worker"))
    with capture_logs() as logs, pytest.raises(asyncio.CancelledError):
        await worker_main._record_merger()

    assert len(runs) == 1 and len(sleeps) == 2  # the pass failed and the loop slept again
    assert [(x["mode"], x["log_level"]) for x in logs if x["event"] == "record_merge_error"] == [(runs[0], "error")]
