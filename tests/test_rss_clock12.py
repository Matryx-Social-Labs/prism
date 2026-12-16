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


def test_noon_seen_after_midnight_is_never_moved_to_midnight():
    printed, observed = _ist(14, 12, 7), _ist(15, 0, 30)

    assert rss._fix_clock12(printed, observed) == printed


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


def test_a_stated_lag_of_exactly_a_day_is_left_alone():
    printed, observed = _ist(13, 1, 0), _ist(14, 1, 0)

    assert rss._fix_clock12(printed, observed) == printed


def test_a_true_lag_of_exactly_the_skew_is_moved():
    printed, observed = _ist(14, 2, 5), _ist(14, 14, 0)  # true time 14:05, 5 min ahead

    assert rss._fix_clock12(printed, observed) == _ist(14, 14, 5)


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
PUBDATE = "Mon, 14 Dec 2026 01:23:02 +0530"
PRINTED = _ist(14, 1, 23).replace(second=2)


class _Frozen(datetime):
    now_at = NOW

    @classmethod
    def now(cls, tz=None):
        return cls.now_at.astimezone(tz)


def _feed(pubdate: str | None) -> str:
    when = "" if pubdate is None else f"<pubDate>{pubdate}</pubDate>"
    return f"""<?xml version='1.0'?><rss version='2.0'><channel><title>T</title>
  <item><guid>one</guid><link>https://example.test/a</link><title>Headline</title>
  {when}</item></channel></rss>"""


async def _collect(
    monkeypatch, slug: str, mode: str, pubdate: str | None = PUBDATE, now=NOW
) -> list:
    persisted: list = []

    async def get(_slug):
        return {}

    async def save(_slug, _value):
        return None

    async def persist(envelopes):
        persisted.extend(envelopes)
        return len(envelopes)

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=_feed(pubdate), request=request)

    monkeypatch.setattr(rss, "get_watermark", get)
    monkeypatch.setattr(rss, "set_watermark", save)
    monkeypatch.setattr(rss, "persist_envelopes", persist)
    monkeypatch.setattr(_Frozen, "now_at", now)
    monkeypatch.setattr(rss, "datetime", _Frozen)
    monkeypatch.setattr(rss, "logger", structlog.get_logger("test_rss_clock12"))
    monkeypatch.setattr(get_settings(), "prism_clock12_fix", mode)
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        await rss._collect_one(
            client, rss.FeedSpec(slug, "https://example.test/feed"), asyncio.Semaphore(1), []
        )
    return persisted


def _clock12_lines(logs) -> list:
    return [x for x in logs if x["event"] == "pubdate_clock12"]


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
async def test_a_future_dated_midnight_entry_is_moved_earlier_with_the_fix_on(monkeypatch):
    persisted = await _collect(
        monkeypatch, "amarujala", "on", "Mon, 14 Dec 2026 12:07:00 +0530", _ist(14, 0, 20)
    )

    assert persisted[0].published_at == _ist(14, 0, 7)


@pytest.mark.asyncio
@pytest.mark.parametrize("pubdate", [None, "not a date"])
async def test_an_entry_without_a_readable_pubdate_is_stored_as_before(monkeypatch, pubdate):
    persisted = await _collect(monkeypatch, "amarujala", "on", pubdate)

    assert persisted[0].published_at is None


@pytest.mark.asyncio
async def test_shadow_logs_one_line_a_poll_with_the_counts(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "shadow")

    lines = _clock12_lines(logs)
    assert len(lines) == 1
    got = {k: lines[0][k] for k in ("slug", "mode", "items", "plus12", "minus12", "hours_24")}
    assert got == {
        "slug": "amarujala",
        "mode": "shadow",
        "items": 1,
        "plus12": 1,
        "minus12": 0,
        "hours_24": 0,
    }


@pytest.mark.asyncio
async def test_a_24_hour_hour_is_logged_as_the_sign_the_feed_was_fixed(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "shadow", "Mon, 14 Dec 2026 13:23:02 +0530")

    lines = _clock12_lines(logs)
    assert [(x["hours_24"], x["plus12"], x["minus12"]) for x in lines] == [(1, 0, 0)]


@pytest.mark.asyncio
async def test_a_poll_with_nothing_to_shift_logs_nothing(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "on", "Mon, 14 Dec 2026 09:10:00 +0530")

    assert not _clock12_lines(logs)


@pytest.mark.asyncio
async def test_off_logs_nothing(monkeypatch):
    with capture_logs() as logs:
        await _collect(monkeypatch, "amarujala", "off")

    assert not _clock12_lines(logs)
