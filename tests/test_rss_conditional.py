import asyncio
import time
from datetime import UTC, datetime, timedelta

import httpx
import pytest
import structlog
from structlog.testing import capture_logs

import ingestion.rss as rss
from common import alerts
from tests.test_rss_clock12 import _Frozen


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
            asyncio.Semaphore(1), [],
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
            asyncio.Semaphore(1), [],
        )
    assert count == 1 and persisted[0].external_id == "one"
    assert saved[-1]["rss_etag"] == '"v2"'


# ── A feed refused on every poll (T-096-c): 233 identical error lines and no one told.

FEED_XML = """<?xml version='1.0'?><rss version='2.0'><channel><title>T</title>
  <item><guid>one</guid><link>https://example.test/a</link><title>Headline</title></item>
  </channel></rss>"""
LAST_DELIVERY = "2026-12-08T02:33:00+00:00"


class _Feed:
    """Sources' watermark rows, feeds that answer `answer` (a status, an exception to
    raise, or a dict of either by url), polled by a whole collection pass, and the
    founder alerts sent and cleared."""

    def __init__(self, monkeypatch, watermark: dict | None = None, answer=403, body: str | None = None,
                 urls: tuple[str, ...] = ("https://example.test/feed",)):
        self.specs = [rss.FeedSpec("test" if i == 0 else f"test{i}", url) for i, url in enumerate(urls)]
        self.wms = {s.slug: dict(watermark or {"rss_last_success_at": LAST_DELIVERY}) for s in self.specs}
        self.answer = answer
        self.body = FEED_XML if body is None else body
        self.fetches = 0
        self.alerts: list[tuple] = []
        self.cleared: list[str] = []

        async def get(slug):
            return dict(self.wms[slug])

        async def save(slug, value):
            self.wms[slug] = dict(value)

        async def persist(envelopes):
            return len(envelopes)

        async def notify(key, subject, body, *, every_hours):
            self.alerts.append((key, subject, body, every_hours))
            return True

        async def clear(key):
            self.cleared.append(key)

        async def feeds():
            return self.specs

        async def handler(request: httpx.Request) -> httpx.Response:
            self.fetches += 1
            answer = self.answer.get(str(request.url)) if isinstance(self.answer, dict) else self.answer
            if isinstance(answer, Exception):
                raise answer
            return httpx.Response(answer, text=self.body if answer == 200 else "", request=request)

        monkeypatch.setattr(rss, "get_watermark", get)
        monkeypatch.setattr(rss, "set_watermark", save)
        monkeypatch.setattr(rss, "persist_envelopes", persist)
        monkeypatch.setattr(rss, "_enabled_feeds", feeds)
        monkeypatch.setattr(rss, "_client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
        monkeypatch.setattr(alerts, "notify", notify)
        monkeypatch.setattr(alerts, "clear", clear)
        # A fresh logger: the module's own would be pinned by the first test to use
        # it and break capture_logs in every later test.
        monkeypatch.setattr(rss, "logger", structlog.get_logger("test_rss"))

    @property
    def wm(self) -> dict:
        return self.wms["test"]

    @wm.setter
    def wm(self, value: dict):
        self.wms["test"] = value

    async def poll(self) -> int:
        return await rss.collect()

    def rewind(self, minutes: int):
        for slug, wm in self.wms.items():
            checked = datetime.fromisoformat(wm["rss_last_checked_at"]) - timedelta(minutes=minutes)
            self.wms[slug] = {**wm, "rss_last_checked_at": checked.isoformat()}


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
    assert key == "feed_refused:example.test" and every == 24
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
    assert [a[0] for a in feed.alerts] == ["feed_refused:example.test"]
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


# ── One email per host, and a word when it clears (T-025-e): 2026-12-14 sent one email per
# feed for three feeds of one host, then nothing when they came back.

HOST_A = ("https://example.test/a", "https://example.test/b", "https://example.test/c")


def _refused_long_ago(fails: int = rss.FEED_REFUSED_AFTER, **extra) -> dict:
    return {"rss_fail_count": fails, "rss_last_checked_at": "2026-12-08T03:00:00+00:00", **extra}


FROZEN_NOW = datetime(2026, 12, 16, 12, 0, tzinfo=UTC)


def _freeze_clock(monkeypatch) -> None:
    """rss reads one fixed now: a down time against the real clock grew with the time since collection."""
    monkeypatch.setattr(_Frozen, "now_at", FROZEN_NOW)
    monkeypatch.setattr(rss, "datetime", _Frozen)


@pytest.mark.asyncio
async def test_three_feeds_on_one_host_refused_in_one_pass_send_one_email_naming_all_three(monkeypatch):
    feed = _Feed(monkeypatch, urls=HOST_A)
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    [(key, subject, body, every)] = feed.alerts
    assert key == "feed_refused:example.test" and every == 24 and "example.test" in subject
    assert [line.split(":")[0] for line in body.splitlines()[-3:]] == ["test", "test1", "test2"]
    assert body.count(f"{rss.FEED_REFUSED_AFTER} polls failed in a row") == 3 and "403" in body


@pytest.mark.asyncio
async def test_feeds_on_two_hosts_send_two_emails(monkeypatch):
    feed = _Feed(monkeypatch, urls=("https://example.test/a", "https://example.org/b"))
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    assert sorted(a[0] for a in feed.alerts) == ["feed_refused:example.org", "feed_refused:example.test"]


@pytest.mark.asyncio
@pytest.mark.parametrize("since, told", [
    ((FROZEN_NOW - timedelta(hours=26, minutes=5)).isoformat(), "26 h 5 min"),
    (None, "unknown"),  # already failing when the first-failure time was first recorded
    ("not a time", "unknown"),
    ("2026-12-08T02:33:00", "unknown"),  # naive: cannot be subtracted from an aware now
], ids=["known", "missing", "malformed", "naive"])
async def test_a_refused_feed_that_answers_again_sends_one_recovered_email_with_its_down_time(
        monkeypatch, since, told):
    _freeze_clock(monkeypatch)
    first = {"rss_first_failed_at": since} if since else {}
    feed = _Feed(monkeypatch, _refused_long_ago(**first), answer=200)
    await feed.poll()
    [(key, _subject, body, every)] = feed.alerts
    assert key == "feed_recovered:example.test:test" and every == 24
    assert f"test: down {told}" in body
    assert "Still refused" not in body
    assert feed.cleared == []  # T-025-g: a relapse inside the day stays under the host's window
    assert "rss_first_failed_at" not in feed.wm


@pytest.mark.asyncio
async def test_the_down_time_runs_from_the_first_failed_poll_not_the_last_delivery(monkeypatch):
    """A feed answering 304 for two days, then refused for an hour, was down an hour, not 49 h."""
    _freeze_clock(monkeypatch)
    feed = _Feed(monkeypatch, {"rss_last_success_at": (FROZEN_NOW - timedelta(days=2)).isoformat()})
    await feed.poll()
    first = datetime.fromisoformat(feed.wm["rss_first_failed_at"]) - timedelta(minutes=61)
    feed.wm = {**feed.wm, "rss_first_failed_at": first.isoformat()}
    for _ in range(rss.FEED_REFUSED_AFTER - 1):  # later failures keep the first one's time
        await feed.poll()
    feed.answer = 200
    feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
    await feed.poll()
    assert "test: down 1 h 1 min" in feed.alerts[-1][2]


@pytest.mark.asyncio
async def test_a_feed_whose_poll_crashes_does_not_lose_the_other_feeds_emails(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(), answer=200, urls=("https://example.test/a", "https://example.org/b"))
    feed.wms["test"] = {**feed.wms["test"], "rss_last_checked_at": "not a time"}  # _resting raises on it
    with pytest.raises(ValueError):
        await feed.poll()
    assert [a[0] for a in feed.alerts] == ["feed_recovered:example.org:test1"]


@pytest.mark.asyncio
async def test_a_long_last_error_is_cut_in_the_refusal_email(monkeypatch):
    feed = _Feed(monkeypatch, answer=httpx.ReadTimeout("x" * 1000))
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    [(_key, _subject, body, _every)] = feed.alerts
    assert "x" * 100 in body and "x" * (rss.ERROR_LINE_CHARS + 1) not in body


@pytest.mark.asyncio
async def test_a_feed_that_failed_fewer_than_twelve_polls_recovers_without_an_email(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(rss.FEED_REFUSED_AFTER - 1), answer=200)
    await feed.poll()
    assert feed.alerts == [] and feed.cleared == []


@pytest.mark.asyncio
@pytest.mark.parametrize("sibling", ["fails-again", "resting"])
async def test_a_recovery_keeps_the_refusal_window_while_a_sibling_on_the_host_is_still_refused(
        monkeypatch, sibling):
    # Both told of this outage (T-025-g): the sibling that fails again is not newly refused.
    told = _refused_long_ago(rss_refused_told_at="2026-12-08T03:00:00+00:00")
    feed = _Feed(monkeypatch, told, answer={HOST_A[0]: 200, HOST_A[1]: 403}, urls=HOST_A[:2])
    if sibling == "resting":
        feed.wms["test1"] = {**feed.wms["test1"], "rss_last_checked_at": datetime.now(UTC).isoformat()}
    await feed.poll()
    [body] = [a[2] for a in feed.alerts if a[0] == "feed_recovered:example.test:test:2026-12-08T03:00:00+00:00"]
    assert body.splitlines()[-1] == "Still refused on example.test: test1"  # T-025-f: not "all clear"
    assert feed.cleared == []


def _real_alerts(monkeypatch, feed_kwargs: dict) -> tuple["_Feed", object, object]:
    """A _Feed whose alerts go through the real notify and its Redis throttle."""
    from common.config import get_settings
    from tests.test_budget_alerts import _Redis, _Sender

    notify, clear = alerts.notify, alerts.clear
    feed = _Feed(monkeypatch, **feed_kwargs)
    redis, sender = _Redis(), _Sender()
    monkeypatch.setattr(alerts, "notify", notify)
    monkeypatch.setattr(alerts, "clear", clear)
    monkeypatch.setattr(alerts, "get_redis", lambda: redis)
    monkeypatch.setattr(alerts, "get_email_sender", lambda: sender)
    monkeypatch.setattr(get_settings(), "prism_admin_emails", "a@x.test")
    return feed, redis, sender


@pytest.mark.asyncio
async def test_a_sibling_that_recovers_later_in_the_hour_is_told_too(monkeypatch):
    feed, _redis, sender = _real_alerts(monkeypatch, {
        "watermark": _refused_long_ago(), "answer": {HOST_A[0]: 200, HOST_A[1]: 403}, "urls": HOST_A[:2]})
    await feed.poll()
    feed.answer = 200
    feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
    await feed.poll()
    assert [s for _to, s in sender.sent].count("[Prism] Feeds on example.test answer again") == 2


@pytest.mark.asyncio
async def test_replay_2026_12_14_three_feeds_of_one_host_send_one_refusal_and_one_recovery(monkeypatch):
    """09:59-10:54 UTC: timesofindia, toi_delhi and toi_mumbai (one host) each sent an email,
    then came back with no word. Through the real notify and its Redis throttle."""
    feed, redis, sender = _real_alerts(monkeypatch, {"urls": HOST_A})
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    for _ in range(2):  # refused, retried every 30 minutes, still refused
        feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
        await feed.poll()
    feed.answer = 200
    feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
    await feed.poll()
    assert [subject for _to, subject in sender.sent] == [
        "[Prism] Feeds refused by example.test", "[Prism] Feeds on example.test answer again"]
    assert "alert:feed_refused:example.test" in redis.keys  # T-025-g: the window paces a relapse


# ── A sibling refused later is told (T-025-f): the host's 24-hour window kept feed B silent
# for up to a day after feed A's email.

def _emails(monkeypatch, feed_kwargs: dict) -> tuple["_Feed", list]:
    """A _Feed on the real notify and its throttle, and the (key, body) of each email that went out."""
    feed, _redis, _sender = _real_alerts(monkeypatch, feed_kwargs)
    real, sent = alerts.notify, []

    async def notify(key, subject, body, **kw):
        if told := await real(key, subject, body, **kw):
            sent.append((key, body))
        return told  # rss marks the feeds told only on True (T-025-g)

    monkeypatch.setattr(alerts, "notify", notify)
    return feed, sent


def _due(feed: "_Feed", slug: str) -> None:
    """This feed's 30-minute rest is over; the others' are not."""
    checked = datetime.fromisoformat(feed.wms[slug]["rss_last_checked_at"]) - timedelta(
        minutes=rss.FEED_REFUSED_RETRY_MINUTES + 1)
    feed.wms[slug] = {**feed.wms[slug], "rss_last_checked_at": checked.isoformat()}


@pytest.mark.asyncio
@pytest.mark.parametrize("first_feed", ["resting", "polled"])
async def test_a_sibling_refused_later_is_told_once_in_an_email_naming_both(monkeypatch, first_feed):
    feed, sent = _emails(monkeypatch, {"answer": {HOST_A[0]: 403, HOST_A[1]: 200}, "urls": HOST_A[:2]})
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    assert len(sent) == 1
    feed.answer = 403  # hours later the second feed starts failing; the first rests between retries
    for _ in range(rss.FEED_REFUSED_AFTER - 1):
        await feed.poll()
    assert len(sent) == 1
    if first_feed == "polled":
        _due(feed, "test")
    await feed.poll()
    [_first, (key, body)] = sent
    assert key == "feed_refused:example.test"
    named = [line.split(":")[0] for line in body.splitlines() if "polls failed in a row" in line]
    if first_feed == "polled":
        assert sorted(named) == ["test", "test1"]
    else:  # resting: named, not asked
        assert named == ["test1"] and body.splitlines()[-1] == "Also refused, waiting for their next retry: test"
    for slug in ("test", "test1", "test"):  # later retries, one feed at a time: nothing new, no email
        _due(feed, slug)
        await feed.poll()
    assert len(sent) == 2


@pytest.mark.asyncio
async def test_the_same_refused_feeds_are_one_email_whichever_of_them_is_resting(monkeypatch):
    feed, sent = _emails(monkeypatch, {"urls": HOST_A})
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    for due in (("test",), ("test1", "test2"), ("test", "test1", "test2"), ()):
        for slug in due:
            _due(feed, slug)
        await feed.poll()
    assert [key for key, _ in sent] == ["feed_refused:example.test"]


@pytest.mark.asyncio
async def test_two_resting_siblings_are_named_in_order(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(), urls=HOST_A)
    for slug in ("test2", "test"):
        feed.wms[slug] = {**feed.wms[slug], "rss_last_checked_at": datetime.now(UTC).isoformat()}
    await feed.poll()
    [(_key, _subject, body, _every)] = feed.alerts
    assert body.splitlines()[-1] == "Also refused, waiting for their next retry: test, test2"


@pytest.mark.asyncio
async def test_a_feed_refused_again_inside_the_day_beside_a_refused_sibling_is_under_the_hosts_window(monkeypatch):
    """A and B refused, A answers, A is refused again within the hour: the refusal and the recovery
    are said, the relapse is not (T-025-g's flap cap; T-025-f emailed it), and the recovery beside a
    refused sibling sends no refusal email of its own."""
    feed, sent = _emails(monkeypatch, {"watermark": _refused_long_ago(), "urls": HOST_A[:2]})
    await feed.poll()  # both long refused: the daily email
    told = feed.wm["rss_refused_told_at"]  # the telling, before the recovery that answers it
    feed.answer = {HOST_A[0]: 200, HOST_A[1]: 403}
    feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
    await feed.poll()  # the first answers again
    feed.answer = 403
    for _ in range(rss.FEED_REFUSED_AFTER):
        feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
        await feed.poll()
    assert [key for key, _ in sent] == ["feed_refused:example.test", f"feed_recovered:example.test:test:{told}"]
    assert feed.wm["rss_refused_told_at"] == told  # the relapse is not told anew
    assert "test: " in sent[0][1] and "test1: " in sent[0][1]


@pytest.mark.asyncio
@pytest.mark.parametrize("fails", [rss.FEED_REFUSED_AFTER - 1, rss.FEED_REFUSED_AFTER])
async def test_a_count_that_cannot_be_stored_does_not_email_on_every_pass(monkeypatch, fails):
    """The disk-full shape: reads work, writes fail, so the count reaches the same number on every
    pass, and no told time is ever stored (T-025-g)."""
    feed, sent = _emails(monkeypatch, {"watermark": _refused_long_ago(fails)})

    async def full(_slug, _value):
        raise RuntimeError("disk full")

    monkeypatch.setattr(rss, "set_watermark", full)
    for _ in range(3):
        await feed.poll()
    assert len(sent) == 1


@pytest.mark.asyncio
async def test_a_recovered_email_that_cannot_go_out_does_not_lose_the_hosts_refusal_email(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(), answer={HOST_A[0]: 200, HOST_A[1]: 403}, urls=HOST_A[:2])
    told = []

    async def notify(key, _subject, _body, *, every_hours):
        if key.startswith("feed_recovered:"):
            raise RuntimeError("smtp down")
        told.append((key, every_hours))

    monkeypatch.setattr(alerts, "notify", notify)
    with capture_logs() as logs:
        await feed.poll()
    assert told == [("feed_refused:example.test", 24)]
    assert [x["event"] for x in logs if x["log_level"] == "error"] == ["feed_alert_failed"]


def test_slugs_are_sorted_so_a_key_does_not_depend_on_which_feed_answered_first():
    assert rss._slugs(["b: down 1 h", "a"]) == ["a", "b"]


# ── Told once, even when the pass that refused a feed could not send; a flapping feed told once a day
# (T-025-g): T-025-f's "newly refused" lived for one pass, and every flap emailed twice.

async def _redis_down(*_a, **_k):
    raise ConnectionError("redis down")


@pytest.mark.asyncio
@pytest.mark.parametrize("missed", ["notify-false", "restart"])
async def test_a_refusal_email_missed_in_the_pass_a_feed_reached_twelve_is_sent_at_its_next_retry(
        monkeypatch, missed):
    feed, sent = _emails(monkeypatch, {"answer": {HOST_A[0]: 403, HOST_A[1]: 200}, "urls": HOST_A[:2]})
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    assert len(sent) == 1  # the first feed is told: the host's window is live
    feed.answer = 403
    if missed == "restart":  # the count was stored at 12, then a deploy, and the emails never ran
        feed.wms["test1"] = {**feed.wms["test1"], "rss_fail_count": rss.FEED_REFUSED_AFTER,
                             "rss_first_failed_at": (datetime.now(UTC) - timedelta(hours=1)).isoformat(),
                             "rss_last_checked_at": datetime.now(UTC).isoformat()}
    else:
        for _ in range(rss.FEED_REFUSED_AFTER - 1):
            await feed.poll()
        redis = alerts.get_redis()
        redis.set = redis.delete = _redis_down  # down for the pass the count reaches 12
        await feed.poll()
        del redis.set, redis.delete
    await feed.poll()  # both resting
    assert len(sent) == 1
    _due(feed, "test1")
    await feed.poll()
    [_first, (key, body)] = sent
    assert key == "feed_refused:example.test" and "test1: " in body


@pytest.mark.asyncio
async def test_a_feed_flapping_four_times_in_a_day_sends_one_refused_and_one_recovered_email(monkeypatch):
    feed, sent = _emails(monkeypatch, {})
    tellings = []
    for _ in range(4):
        feed.answer = 403
        for _ in range(rss.FEED_REFUSED_AFTER):
            await feed.poll()
        tellings.append(feed.wm["rss_refused_told_at"])  # before the recovery that answers it
        feed.answer = 200
        feed.rewind(rss.FEED_REFUSED_RETRY_MINUTES + 1)
        await feed.poll()
    assert len(set(tellings)) == 1 and feed.wm["rss_refused_told_at"] == tellings[0]  # flaps are not told anew
    assert [key for key, _ in sent] == ["feed_refused:example.test", f"feed_recovered:example.test:test:{tellings[0]}"]
    # A relapse a day after the telling is told again, though the host's window is still in Redis.
    told = datetime.fromisoformat(feed.wm["rss_refused_told_at"]) - timedelta(hours=24)
    feed.wm = {**feed.wm, "rss_refused_told_at": told.isoformat()}
    feed.answer = 403
    for _ in range(rss.FEED_REFUSED_AFTER):
        await feed.poll()
    assert [key for key, _ in sent][2:] == ["feed_refused:example.test"]


@pytest.mark.asyncio
@pytest.mark.parametrize("first_failed, told_hours_ago, newly", [
    (timedelta(hours=30), 25, False),  # refused for days, told a day ago: the host's window paces it
    (timedelta(hours=2), 25, True),  # a new outage, a day after the telling
    (timedelta(hours=2), 23, False),  # a new outage inside the day: the flap cap
    (None, 25, False),  # told; when the outage began is unknown
    ("2026-12-16T10:00:00", 25, False),  # naive: unreadable, as unknown
    (timedelta(hours=6), 23, True),  # a relapse down 6 h is told inside the day (T-025-h)
    (timedelta(hours=5, minutes=59), 23, False),  # a flap: not yet
], ids=["same-outage", "new-outage", "inside-the-day", "start-unknown", "start-naive", "relapse-6h", "relapse-5h59"])
async def test_a_told_feed_is_newly_refused_only_in_a_new_outage_a_day_after_its_telling(
        monkeypatch, first_failed, told_hours_ago, newly):
    _freeze_clock(monkeypatch)
    wm = _refused_long_ago(rss_refused_told_at=(FROZEN_NOW - timedelta(hours=told_hours_ago)).isoformat())
    if first_failed:
        start = first_failed if isinstance(first_failed, str) else (FROZEN_NOW - first_failed).isoformat()
        wm = {**wm, "rss_first_failed_at": start}
    feed = _Feed(monkeypatch, wm)
    await feed.poll()
    assert feed.cleared == (["feed_refused:example.test"] if newly else [])


# ── A relapse that stays down is told within hours (T-025-h): T-025-g kept it silent for up to a day.

DAY = datetime(2026, 12, 16, tzinfo=UTC)


def _at(hours: int, minutes: int = 0) -> datetime:
    return DAY + timedelta(hours=hours, minutes=minutes)


async def _passes(monkeypatch, feed: "_Feed", sent: list, start: datetime, end: datetime) -> list:
    """A pass every five minutes from `start` until before `end`, rss's clock moving with them: the
    (time, key) of each email that went out."""
    out, at = [], start
    while at < end:
        monkeypatch.setattr(_Frozen, "now_at", at)
        before = len(sent)
        await feed.poll()
        out += [(at, key) for key, _ in sent[before:]]
        at += timedelta(minutes=5)
    return out


@pytest.mark.asyncio
async def test_replay_told_at_ten_back_at_eleven_down_from_one_is_told_by_seven_and_when_it_answers(monkeypatch):
    _freeze_clock(monkeypatch)
    feed, sent = _emails(monkeypatch, {})
    told = await _passes(monkeypatch, feed, sent, _at(9, 5), _at(10, 5))  # refused at its 12th poll, 10:00
    feed.answer = 200
    told += await _passes(monkeypatch, feed, sent, _at(11), _at(11, 5))
    feed.answer = 403
    told += await _passes(monkeypatch, feed, sent, _at(13), _at(22))  # refused 13:55, retried every 30 minutes
    feed.answer = 200
    told += await _passes(monkeypatch, feed, sent, _at(22), _at(22, 30))  # its next retry is 22:25
    assert told == [
        (_at(10), "feed_refused:example.test"),
        (_at(11), f"feed_recovered:example.test:test:{_at(10).isoformat()}"),
        (_at(19, 25), "feed_refused:example.test"),  # the first retry with the outage 6 h old
        (_at(22, 25), f"feed_recovered:example.test:test:{_at(19, 25).isoformat()}"),
    ]


@pytest.mark.asyncio
async def test_four_outages_of_under_six_hours_in_a_day_send_one_refused_and_one_recovered_email(monkeypatch):
    _freeze_clock(monkeypatch)
    feed, sent = _emails(monkeypatch, {})
    told = []
    for start in range(0, 24, 6):  # each down 5 h 55 min: 12 failed polls, then a retry every 30 minutes
        feed.answer = 403
        told += await _passes(monkeypatch, feed, sent, _at(start), _at(start, 330))
        feed.answer = 200
        told += await _passes(monkeypatch, feed, sent, _at(start, 330), _at(start, 360))
    assert told == [(_at(0, 55), "feed_refused:example.test"),
                    (_at(5, 55), f"feed_recovered:example.test:test:{_at(0, 55).isoformat()}")]


@pytest.mark.asyncio
async def test_feeds_recovering_together_are_keyed_on_their_newest_telling(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(rss_refused_told_at="2026-12-08T03:00:00+00:00"), answer=200,
                 urls=HOST_A[:2])
    feed.wms["test1"] = {**feed.wms["test1"], "rss_refused_told_at": "2026-12-08T04:00:00+00:00"}
    await feed.poll()
    assert [a[0] for a in feed.alerts] == ["feed_recovered:example.test:test,test1:2026-12-08T04:00:00+00:00"]


@pytest.mark.asyncio
@pytest.mark.parametrize("told", [None, "2026-12-08T04:00:00+00:00"], ids=["untold", "told"])
async def test_a_recovery_whose_count_cannot_be_reset_is_told_once_a_day_and_keeps_the_refusal_window(
        monkeypatch, told):
    """Since T-025-e: the feed answers, the write fails, the count stays, and it recovers every pass."""
    wm = _refused_long_ago(rss_first_failed_at="2026-12-08T02:00:00+00:00", rss_refused_told_at=told)
    feed = _Feed(monkeypatch, wm if told else _refused_long_ago(), answer=200)

    async def full(_slug, _value):
        raise RuntimeError("disk full")

    monkeypatch.setattr(rss, "set_watermark", full)
    for _ in range(3):
        await feed.poll()
    assert len(feed.alerts) == 3
    expected = "feed_recovered:example.test:test" + (f":{told}" if told else "")
    assert {(key, every) for key, _s, _b, every in feed.alerts} == {(expected, 24)}
    assert feed.cleared == []


@pytest.mark.asyncio
@pytest.mark.parametrize("delivered", [True, False])
async def test_the_feeds_a_refusal_email_named_are_marked_told_only_when_it_went_out(monkeypatch, delivered):
    _freeze_clock(monkeypatch)
    feed = _Feed(monkeypatch, _refused_long_ago(), urls=HOST_A)
    for slug in ("test", "test2"):  # resting: named, not asked
        feed.wms[slug] = {**feed.wms[slug], "rss_last_checked_at": FROZEN_NOW.isoformat()}

    async def notify(*_a, **_k):
        return delivered

    monkeypatch.setattr(alerts, "notify", notify)
    await feed.poll()
    assert feed.fetches == 1
    told = {slug: wm.get("rss_refused_told_at") for slug, wm in feed.wms.items()}
    assert told == {slug: FROZEN_NOW.isoformat() if delivered else None for slug in ("test", "test1", "test2")}


@pytest.mark.asyncio
async def test_a_told_write_that_fails_is_logged_and_the_other_feeds_are_still_marked(monkeypatch):
    feed = _Feed(monkeypatch, _refused_long_ago(), urls=HOST_A)
    save = rss.set_watermark

    async def flaky(slug, value):
        if slug == "test1" and "rss_refused_told_at" in value:
            raise RuntimeError("database down")
        await save(slug, value)

    monkeypatch.setattr(rss, "set_watermark", flaky)
    with capture_logs() as logs:
        await feed.poll()
    assert sorted(slug for slug, wm in feed.wms.items() if "rss_refused_told_at" in wm) == ["test", "test2"]
    assert [x["feed"] for x in logs if x["event"] == "rss_watermark_failed"] == ["test1"]
    assert not [x for x in logs if x["event"] == "feed_alert_failed"]


def test_an_answer_keeps_the_told_time():
    response = httpx.Response(200, request=httpx.Request("GET", "https://example.test/feed"))
    told = {"rss_refused_told_at": "2026-12-16T10:00:00+00:00", "rss_first_failed_at": "x"}
    assert rss._response_watermark(told, response)["rss_refused_told_at"] == told["rss_refused_told_at"]
