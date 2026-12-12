"""The crawler's hygiene: its name, and the dates it reads. What is on, what is
off and why lives in the sources table now (tests/test_sources_registry.py)."""

import pytest

from ingestion.rss import USER_AGENT


def test_a_bare_rfc822_date_is_read_as_ist():
    """RBI prints its wall clock with no zone; feedparser leaves published_parsed
    empty and every RBI release would have carried no date at all."""
    from datetime import UTC, datetime

    from ingestion.rss import _entry_datetime

    when = _entry_datetime({"published": "Mon, 21 Sep 2026 14:30:00"})
    assert when == datetime(2026, 9, 21, 9, 0, tzinfo=UTC)
    # A zoned date still goes through feedparser's struct_time, untouched.
    import time

    zoned = _entry_datetime({"published_parsed": time.gmtime(1_790_000_000)})
    assert zoned == datetime.fromtimestamp(1_790_000_000, tz=UTC)
    assert _entry_datetime({"published": "not a date"}) is None
    assert _entry_datetime({}) is None


def test_the_crawler_identifies_itself_and_is_reachable():
    assert "prototype" not in USER_AGENT.lower()
    assert "readprism.news" in USER_AGENT


@pytest.mark.parametrize("trips_the_firewall", ["://", "www.", "@", "bot"])
def test_the_crawler_name_passes_the_publishers_firewall(trips_the_firewall):
    """REGRESSION 2026-09-29: Business Standard, NDTV Profit and PIB 403'd
    `Prism/1.0 (+https://www.readprism.news)` from the worker for weeks — a
    shared WAF rule refuses a URL in the User-Agent — and the pages fetched
    for enrichment use the same name."""
    from enrichment import fulltext

    assert trips_the_firewall not in USER_AGENT.lower()
    assert fulltext.USER_AGENT == USER_AGENT
