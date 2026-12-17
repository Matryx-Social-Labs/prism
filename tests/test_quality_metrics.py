"""The daily quality figures (common/metrics.py, T-019 phase 5) and the counter
they read on the escalation re-read (correlation/verify.judge_ledes)."""

import uuid

import pytest

from common import metrics, timings
from common.config import get_settings
from correlation import verify

# ── watched-story fragmentation ──


def test_an_iran_title_about_kabaddi_is_not_the_war():
    rows = [("Iran beat India in kabaddi final", 1), ("Iran fires missiles at Tel Aviv", 2)]
    assert metrics.watched(rows)["iran_war"] == (1, 1, 1)


def test_five_matches_over_two_stories_count_the_largest():
    rows = [(f"Kyiv under attack, report {i}", "a") for i in range(3)]
    rows += [(f"Zelensky meets envoys, report {i}", "b") for i in range(2)]
    rows += [("Monsoon floods Kerala", "c")]
    assert metrics.watched(rows)["ukraine_war"] == (5, 2, 3)


def test_a_watched_story_with_no_match_is_absent():
    got = metrics.watched([("Kyiv under attack", "a"), ("Monsoon floods Kerala", "c")])
    assert "flydubai" not in got and "ukraine_war" in got


# ── the order-split counter on the escalation re-read ──


@pytest.fixture
def counted(monkeypatch):
    seen: list[str] = []

    async def count(name, n=1):
        if name.startswith("escalate."):  # not the timed() block's own .error
            seen.append(name)

    async def observe(_name, _ms):
        pass

    monkeypatch.setattr(timings, "count", count)
    monkeypatch.setattr(timings, "observe", observe)
    monkeypatch.setattr(get_settings(), "prism_event_escalate_min", 0.8)
    return seen


def _readings(monkeypatch, first, second):
    """`_relation` answers `first` in the report-first order, `second` in the other;
    an exception instance is raised instead of answered."""
    async def relation(a, b, _article_id):
        s = first if a == "report" else second
        if isinstance(s, Exception):
            raise s
        return s, 0.0, "jev", 0.0

    monkeypatch.setattr(verify, "_relation", relation)


def _judge():
    return verify.judge_ledes(article_id=uuid.uuid4(), report="report", record="record")


async def test_orders_either_side_of_the_attach_line_count_a_split(monkeypatch, counted):
    _readings(monkeypatch, 0.9, 0.7)
    await _judge()
    assert counted == ["escalate.read", "escalate.order_split"]


async def test_orders_on_one_side_count_a_read_only(monkeypatch, counted):
    _readings(monkeypatch, 0.9, 0.85)
    await _judge()
    assert counted == ["escalate.read"]


async def test_a_failed_reading_counts_nothing(monkeypatch, counted):
    _readings(monkeypatch, 0.9, ValueError("no answer"))
    with pytest.raises(ValueError):
        await _judge()
    assert counted == []
