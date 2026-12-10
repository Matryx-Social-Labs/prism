"""The record merge on a schedule (correlation/merge.run_scheduled, PRISM_RECORD_MERGE).

plan_events, record_pairs and apply are stubbed: what is under test is the
schedule's contract — off does nothing, shadow keeps the verdicts and logs each
would-be merge without folding, live folds each, and one failing fold neither
stops the rest nor goes unlogged.
"""

import uuid

import pytest
from structlog.testing import capture_logs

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
