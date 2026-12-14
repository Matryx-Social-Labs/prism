"""A feed that prints a 12-hour clock with no AM/PM (T-021-b; amarujala, measured
2026-12-14): "01:23 +0530" fetched at 14:24 IST is really 13:23, and the midnight
hour, printed "12:xx", lands 12 h in the future. The printed time is read against
the time we saw it: the latest of {t-12h, t, t+12h} not after now + 5 minutes.
Behind PRISM_CLOCK12_FIX (off | shadow | on), and only for CLOCK12_SLUGS.
"""

import asyncio
from datetime import datetime, timedelta, timezone

import httpx
import pytest
import structlog
from structlog.testing import capture_logs

import ingestion.rss as rss
from common.config import get_settings

IST = timezone(timedelta(hours=5, minutes=30))


def _ist(day: int, hour: int, minute: int) -> datetime:
    return datetime(2026, 12, day, hour, minute, tzinfo=IST)


def test_a_pm_item_printed_as_am_is_moved_twelve_hours_later():
    printed, observed = _ist(14, 1, 23), _ist(14, 14, 24)

    fixed = rss._fix_clock12(printed, observed)

    assert fixed == _ist(14, 13, 23)


def test_a_fresh_am_item_is_left_alone():
    printed, observed = _ist(14, 9, 10), _ist(14, 9, 20)

    assert rss._fix_clock12(printed, observed) == printed


def test_a_pm_item_seen_late_is_still_moved_later():
    printed, observed = _ist(14, 1, 0), _ist(14, 16, 0)  # stated lag 15 h

    assert rss._fix_clock12(printed, observed) == _ist(14, 13, 0)


def test_the_midnight_hour_printed_as_twelve_is_moved_twelve_hours_earlier():
    printed, observed = _ist(14, 12, 7), _ist(14, 0, 20)  # 12 h in the future

    assert rss._fix_clock12(printed, observed) == _ist(14, 0, 7)


def test_noon_is_left_alone():
    printed, observed = _ist(14, 12, 7), _ist(14, 12, 30)

    assert rss._fix_clock12(printed, observed) == printed


@pytest.mark.parametrize("hour", [0, 13, 18, 23])
def test_a_24_hour_clock_hour_switches_the_rule_off(hour):
    printed = _ist(13, hour, 0)
    observed = printed + timedelta(hours=12, minutes=10)

    assert rss._fix_clock12(printed, observed) == printed


def test_an_item_more_than_a_day_old_is_left_alone():
    printed, observed = _ist(12, 1, 0), _ist(13, 16, 0)  # stated lag 39 h

    assert rss._fix_clock12(printed, observed) == printed


def test_a_true_lag_inside_the_skew_is_still_moved():
    observed = _ist(14, 14, 0)
    printed = observed - timedelta(hours=11, minutes=57)  # true lag -3 min

    assert rss._fix_clock12(printed, observed) == printed + timedelta(hours=12)


def test_a_true_lag_beyond_the_skew_is_left_alone():
    observed = _ist(14, 14, 0)
    printed = observed - timedelta(hours=11, minutes=50)  # true lag -10 min

    assert rss._fix_clock12(printed, observed) == printed


# ── Through the collector ──

NOW = _ist(14, 14, 24)
FEED = """<?xml version='1.0'?><rss version='2.0'><channel><title>T</title>
  <item><guid>one</guid><link>https://example.test/a</link><title>Headline</title>
  <pubDate>Mon, 14 Dec 2026 01:23:02 +0530</pubDate></item></channel></rss>"""
PRINTED = _ist(14, 1, 23).replace(second=2)


class _Frozen(datetime):
    @classmethod
    def now(cls, tz=None):
        return NOW.astimezone(tz)


async def _collect(monkeypatch, slug: str, mode: str) -> list:
    persisted: list = []

    async def get(_slug):
        return {}

    async def save(_slug, _value):
        return None

    async def persist(envelopes):
        persisted.extend(envelopes)
        return len(envelopes)

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=FEED, request=request)

    monkeypatch.setattr(rss, "get_watermark", get)
    monkeypatch.setattr(rss, "set_watermark", save)
    monkeypatch.setattr(rss, "persist_envelopes", persist)
    monkeypatch.setattr(rss, "datetime", _Frozen)
    monkeypatch.setattr(rss, "logger", structlog.get_logger("test_rss_clock12"))
    monkeypatch.setattr(get_settings(), "prism_clock12_fix", mode)
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        await rss._collect_one(
            client, rss.FeedSpec(slug, "https://example.test/feed"), asyncio.Semaphore(1)
        )
    return persisted


@pytest.mark.asyncio
async def test_another_feed_keeps_its_printed_time_with_the_fix_on(monkeypatch):
    persisted = await _collect(monkeypatch, "othersource", "on")

    assert persisted[0].published_at == PRINTED


@pytest.mark.asyncio
@pytest.mark.parametrize("mode", ["off", "shadow"])
async def test_amarujala_keeps_its_printed_time_until_the_fix_is_on(monkeypatch, mode):
    persisted = await _collect(monkeypatch, "amarujala", mode)

    assert persisted[0].published_at == PRINTED


@pytest.mark.asyncio
async def test_amarujala_is_corrected_with_the_fix_on(monkeypatch):
    persisted = await _collect(monkeypatch, "amarujala", "on")

    assert persisted[0].published_at == PRINTED + timedelta(hours=12)


@pytest.mark.asyncio
async def test_shadow_logs_the_shift_it_would_make(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "shadow")

    lines = [x for x in logs if x["event"] == "pubdate_clock12"]
    assert len(lines) == 1
    assert (
        lines[0]["slug"],
        lines[0]["shift_hours"],
        lines[0]["lag_hours_before"],
        lines[0]["mode"],
    ) == ("amarujala", 12, 13.0, "shadow")


@pytest.mark.asyncio
async def test_off_logs_nothing(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "off")

    assert not [x for x in logs if x["event"] == "pubdate_clock12"]
