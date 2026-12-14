import asyncio
import time
from datetime import UTC, datetime, timedelta

import httpx
import pytest
import structlog
from structlog.testing import capture_logs

import ingestion.rss as rss
from common import alerts


def test_conditional_headers_use_last_successful_validators():
    assert rss._conditional_headers({
        "rss_etag": '"abc"', "rss_last_modified": "Wed, 16 Sep 2026 10:00:00 GMT",
        "unrelated_cursor": 7,
    }) == {
        "If-None-Match": '"abc"',
        "If-Modified-Since": "Wed, 16 Sep 2026 10:00:00 GMT",
    }


def test_response_watermark_preserves_other_collector_state():
    response = httpx.Response(
        200,
        headers={"ETag": '"new"', "Last-Modified": "Thu, 17 Sep 2026 10:00:00 GMT"},
        request=httpx.Request("GET", "https://example.test/feed"),
    )
    got = rss._response_watermark({"other": "keep", "rss_last_error": "old"}, response)
    assert got["other"] == "keep"
    assert got["rss_etag"] == '"new"'
    assert got["rss_last_modified"].startswith("Thu")
    assert got["rss_last_status"] == 200
    assert "rss_last_error" not in got
    datetime.fromisoformat(got["rss_last_success_at"]).astimezone(UTC)


def test_feed_timestamp_is_interpreted_as_utc_not_machine_local_time():
    parsed = time.struct_time((2026, 9, 17, 12, 30, 0, 3, 260, 0))
    assert rss._entry_datetime({"published_parsed": parsed}) == datetime(
        2026, 9, 17, 12, 30, tzinfo=UTC
    )


@pytest.mark.asyncio
async def test_not_modified_fetch_does_not_parse_or_persist(monkeypatch):
    saved = []

    async def watermark(_slug):
        return {"rss_etag": '"same"'}

    async def save(_slug, value):
        saved.append(value)

    async def forbidden(_envelopes):
        raise AssertionError("304 response reached persistence")

    async def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["if-none-match"] == '"same"'
        return httpx.Response(304, request=request)

    monkeypatch.setattr(rss, "get_watermark", watermark)
    monkeypatch.setattr(rss, "set_watermark", save)
    monkeypatch.setattr(rss, "persist_envelopes", forbidden)
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        count = await rss._collect_one(
            client, rss.FeedSpec("test", "https://example.test/feed"),
            asyncio.Semaphore(1),
        )
    assert count == 0
    assert saved[-1]["rss_last_status"] == 304


@pytest.mark.asyncio
async def test_successful_fetch_persists_and_updates_validators(monkeypatch):
    persisted = []
    saved = []

    async def watermark(_slug):
        return {}

    async def save(_slug, value):
        saved.append(value)

    async def persist(envelopes):
        persisted.extend(envelopes)
        return len(envelopes)

    body = """<?xml version='1.0'?><rss version='2.0'><channel><title>T</title>
      <item><guid>one</guid><link>https://example.test/story?utm_source=rss</link>
      <title>Breaking headline</title><description>Useful summary</description></item>
      </channel></rss>"""

    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=body, headers={"ETag": '"v2"'}, request=request)

    monkeypatch.setattr(rss, "get_watermark", watermark)
    monkeypatch.setattr(rss, "set_watermark", save)
    monkeypatch.setattr(rss, "persist_envelopes", persist)
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        count = await rss._collect_one(
            client, rss.FeedSpec("test", "https://example.test/feed"),
            asyncio.Semaphore(1),
        )
    assert count == 1 and persisted[0].external_id == "one"
    assert saved[-1]["rss_etag"] == '"v2"'


# ── A feed refused on every poll (T-096-c): 233 identical error lines and no one told.

FEED_XML = """<?xml version='1.0'?><rss version='2.0'><channel><title>T</title>
  <item><guid>one</guid><link>https://example.test/a</link><title>Headline</title></item>
  </channel></rss>"""
LAST_DELIVERY = "2026-12-08T02:33:00+00:00"


class _Feed:
    """One source's watermark row, a feed that answers `answer` (a status, or an
    exception to raise), and the founder alerts sent."""

    def __init__(self, monkeypatch, watermark: dict | None = None, answer=403, body: str | None = None):
        self.wm = dict(watermark or {"rss_last_success_at": LAST_DELIVERY})
        self.answer = answer
        self.body = FEED_XML if body is None else body
        self.fetches = 0
        self.alerts: list[tuple] = []

        async def get(_slug):
            return dict(self.wm)

        async def save(_slug, value):
            self.wm = dict(value)

        async def persist(envelopes):
            return len(envelopes)

        async def notify(key, subject, body, *, every_hours):
            self.alerts.append((key, subject, body, every_hours))
            return True

        monkeypatch.setattr(rss, "get_watermark", get)
        monkeypatch.setattr(rss, "set_watermark", save)
        monkeypatch.setattr(rss, "persist_envelopes", persist)
        monkeypatch.setattr(alerts, "notify", notify)
        # A fresh logger: the module's own would be pinned by the first test to use
        # it and break capture_logs in every later test.
        monkeypatch.setattr(rss, "logger", structlog.get_logger("test_rss"))

    async def poll(self) -> int:
        async def handler(request: httpx.Request) -> httpx.Response:
            self.fetches += 1
            if isinstance(self.answer, Exception):
                raise self.answer
            return httpx.Response(self.answer, text=self.body if self.answer == 200 else "", request=request)

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await rss._collect_one(client, rss.FeedSpec("test", "https://example.test/feed"),
                                          asyncio.Semaphore(1))

    def rewind(self, minutes: int):
        checked = datetime.fromisoformat(self.wm["rss_last_checked_at"]) - timedelta(minutes=minutes)
        self.wm = {**self.wm, "rss_last_checked_at": checked.isoformat()}


def _loud_failures(logs) -> list:
    return [x for x in logs if x["event"] == "rss_fetch_failed" and x["log_level"] in ("warning", "error")]


@pytest.mark.asyncio
@pytest.mark.parametrize("answer, status", [(403, 403), (httpx.ReadTimeout("slow"), None)], ids=["403", "timeout"])
async def test_a_feed_is_refused_once_after_twelve_failed_polls(monkeypatch, answer, status):
    feed = _Feed(monkeypatch, answer=answer)
    with capture_logs() as logs:
        for _ in range(rss.FEED_REFUSED_AFTER - 1):
            await feed.poll()
        assert feed.alerts == [] and not [x for x in logs if x["event"] == "feed_refused"]
        await feed.poll()
    refused = [x for x in logs if x["event"] == "feed_refused"]
    assert len(refused) == 1 and refused[0]["log_level"] == "error"
    assert refused[0]["status"] == status and refused[0]["fail_count"] == rss.FEED_REFUSED_AFTER
    assert refused[0]["last_success_at"] == LAST_DELIVERY
    assert refused[0]["error"] == feed.wm["rss_last_error"] and refused[0]["error"]
    [(key, _subject, body, every)] = feed.alerts
    assert key == "feed_refused:test" and every == 24
    assert "test" in body and str(rss.FEED_REFUSED_AFTER) in body and LAST_DELIVERY in body
    assert feed.wm["rss_fail_count"] == rss.FEED_REFUSED_AFTER and feed.fetches == rss.FEED_REFUSED_AFTER


@pytest.mark.asyncio
async def test_a_refused_feed_is_asked_again_only_every_thirty_minutes(monkeypatch):
    feed = _Feed(monkeypatch)
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    feed.alerts.clear()
    with capture_logs() as logs:
        await feed.poll()
        assert feed.fetches == rss.FEED_REFUSED_AFTER and feed.alerts == []
        feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
        await feed.poll()
    assert feed.fetches == rss.FEED_REFUSED_AFTER + 1
    assert [a[0] for a in feed.alerts] == ["feed_refused:test"]
    assert not [x for x in logs if x["event"] == "feed_refused"]
    assert _loud_failures(logs) == []
    assert feed.wm["rss_fail_count"] == rss.FEED_REFUSED_AFTER + 1


@pytest.mark.asyncio
@pytest.mark.parametrize("fails", [5, 12])
@pytest.mark.parametrize("answer", [200, 304])
async def test_an_answer_resets_the_count_and_a_refused_feed_recovers(monkeypatch, answer, fails):
    feed = _Feed(monkeypatch, {"rss_fail_count": fails, "rss_last_success_at": LAST_DELIVERY,
                               "rss_last_checked_at": "2026-12-08T03:00:00+00:00"}, answer=answer)
    with capture_logs() as logs:
        await feed.poll()
    assert feed.fetches == 1 and feed.wm["rss_fail_count"] == 0
    recovered = [x for x in logs if x["event"] == "feed_recovered"]
    if fails >= rss.FEED_REFUSED_AFTER:
        assert [(x["log_level"], x["fail_count"], x["last_success_at"]) for x in recovered] == [
            ("info", fails, LAST_DELIVERY)]
    else:
        assert recovered == []


@pytest.mark.asyncio
async def test_a_failure_to_persist_is_ours_and_not_counted_against_the_feed(monkeypatch):
    feed = _Feed(monkeypatch, {"rss_fail_count": 3}, answer=200)

    async def broken(_envelopes):
        raise RuntimeError("database down")

    monkeypatch.setattr(rss, "persist_envelopes", broken)
    await feed.poll()
    # The feed answered: the count is cleared, so a refused feed does not keep resting.
    assert feed.wm["rss_fail_count"] == 0 and feed.alerts == []


@pytest.mark.asyncio
@pytest.mark.parametrize("answer, body, counted", [
    (200, "<html><head><title>Checking your browser</title></head><body></body></html>", True),
    (202, "", True),  # the challenge Madhyamam serves: 202, empty body
    (200, "<?xml version='1.0'?><rss version='2.0'><channel><title>T</title></channel></rss>", False),
], ids=["html-200", "empty-202", "valid-empty-feed"])
async def test_an_answer_that_is_not_a_feed_counts_as_a_failure(monkeypatch, answer, body, counted):
    feed = _Feed(monkeypatch, {"rss_fail_count": 3, "rss_last_success_at": LAST_DELIVERY}, answer=answer, body=body)
    await feed.poll()
    assert feed.wm["rss_fail_count"] == (4 if counted else 0)


@pytest.mark.asyncio
async def test_our_own_watermark_write_failing_on_a_304_is_not_the_feeds_failure(monkeypatch):
    feed = _Feed(monkeypatch, {"rss_fail_count": 3, "rss_etag": '"same"'}, answer=304)
    writes = []

    async def flaky(_slug, value):
        writes.append(value)
        if len(writes) == 1:
            raise RuntimeError("database down")
        feed.wm = dict(value)

    monkeypatch.setattr(rss, "set_watermark", flaky)
    await feed.poll()
    assert len(writes) == 1 and feed.wm["rss_fail_count"] == 3


@pytest.mark.asyncio
async def test_an_unreadable_watermark_skips_the_poll_without_wiping_the_row(monkeypatch):
    feed = _Feed(monkeypatch, {"rss_fail_count": 3, "rss_etag": '"same"'})

    async def down(_slug):
        raise RuntimeError("database down")

    writes = []

    async def save(_slug, value):  # an assertion raised here would be caught by the collector
        writes.append(value)

    monkeypatch.setattr(rss, "get_watermark", down)
    monkeypatch.setattr(rss, "set_watermark", save)
    assert await feed.poll() == 0
    assert feed.fetches == 0 and writes == [], "a watermark was written without reading the old one"


@pytest.mark.asyncio
async def test_a_broken_alert_path_does_not_break_the_poll(monkeypatch):
    feed = _Feed(monkeypatch, {"rss_fail_count": rss.FEED_REFUSED_AFTER - 1, "rss_last_success_at": LAST_DELIVERY})

    async def broken(*_a, **_k):
        raise RuntimeError("smtp down")

    monkeypatch.setattr(alerts, "notify", broken)
    with capture_logs() as logs:
        assert await feed.poll() == 0
    assert [x["log_level"] for x in logs if x["event"] == "feed_alert_failed"] == ["error"]
    assert feed.wm["rss_fail_count"] == rss.FEED_REFUSED_AFTER
