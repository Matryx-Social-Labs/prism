"""Founders hear about the LLM balance before readers do.

2026-09-28 02:11 UTC: the balance fell under the $5 floor, collection stopped,
and for 37 hours the only trace was a log line every five minutes. /healthz
stayed green. Readers found out first, from day-old news on every row.
"""

import httpx
import pytest

from common import alerts, budget


class _Redis:
    def __init__(self):
        self.keys = {}

    async def set(self, key, value, nx=False, ex=None):
        if nx and key in self.keys:
            return None
        self.keys[key] = value
        return True

    async def delete(self, key):
        self.keys.pop(key, None)


class _Sender:
    def __init__(self, fail=False):
        self.sent, self.fail = [], fail

    async def send(self, *, to, subject, body, **kw):
        if self.fail:
            raise RuntimeError("resend down")
        self.sent.append((to, subject))


@pytest.fixture
def mail(monkeypatch):
    from common.config import get_settings

    r, sender = _Redis(), _Sender()
    monkeypatch.setattr(alerts, "get_redis", lambda: r)
    monkeypatch.setattr(alerts, "get_email_sender", lambda: sender)
    monkeypatch.setattr(get_settings(), "prism_admin_emails", "a@x.test, b@x.test")
    monkeypatch.setattr(get_settings(), "prism_llm_budget_floor_usd", 5.0)
    monkeypatch.setattr(budget.time, "time", lambda: NOON_UTC)
    return sender


NOON_UTC = 1_790_000_000 - 1_790_000_000 % 86400 + 12 * 3600


@pytest.mark.asyncio
async def test_an_alert_goes_to_every_founder_once_per_window(mail):
    assert await alerts.notify("k", "Subject", "Body") is True
    assert await alerts.notify("k", "Subject", "Body") is False
    assert mail.sent == [("a@x.test", "[Prism] Subject"), ("b@x.test", "[Prism] Subject")]


@pytest.mark.asyncio
async def test_an_undelivered_alert_is_tried_again_next_pass(monkeypatch, mail):
    """Review 2026-09-29: the window was taken before sending, so a Resend
    outage silenced the alert for 12 hours."""
    monkeypatch.setattr(alerts, "get_email_sender", lambda: _Sender(fail=True))
    assert await alerts.notify("k2", "Subject", "Body") is False
    monkeypatch.setattr(alerts, "get_email_sender", lambda: mail)
    assert await alerts.notify("k2", "Subject", "Body") is True


@pytest.mark.asyncio
async def test_an_unknown_mail_provider_never_raises(monkeypatch, mail):
    def unwired():
        raise NotImplementedError("email provider 'x' not wired")

    monkeypatch.setattr(alerts, "get_email_sender", unwired)
    assert await alerts.notify("k4", "Subject", "Body") is False


@pytest.mark.asyncio
async def test_no_recipients_sends_nothing(monkeypatch, mail):
    from common.config import get_settings

    monkeypatch.setattr(get_settings(), "prism_admin_emails", "")
    assert await alerts.notify("k3", "Subject", "Body") is False
    assert mail.sent == []


@pytest.mark.asyncio
async def test_clear_ends_the_window_so_the_next_alert_goes_out(mail):
    assert await alerts.notify("k5", "Subject", "Body") is True
    await alerts.clear("k5")
    assert await alerts.notify("k5", "Subject", "Body") is True
    assert len(mail.sent) == 4


@pytest.mark.asyncio
async def test_clear_swallows_a_redis_failure(monkeypatch):
    class _Down:
        async def delete(self, key):
            raise ConnectionError("redis down")

    monkeypatch.setattr(alerts, "get_redis", lambda: _Down())
    assert await alerts.clear("k6") is None


def _ledger(*costs):
    """spend.days(): newest first, today (partial) at index 0."""
    async def days(n):
        return [{"day": f"d{i}", "recorded": c is not None, "cost": c or 0.0} for i, c in enumerate(costs)]
    return days


@pytest.mark.asyncio
async def test_stopped_collection_is_reported(monkeypatch, mail):
    monkeypatch.setattr(budget.spend, "days", _ledger(1.0, 8.0, 8.0))
    await budget.warn_if_low({"balance": 4.30, "at": 0})
    assert mail.sent and "collection has stopped" in mail.sent[0][1]


@pytest.mark.asyncio
async def test_under_two_days_of_credit_is_reported(monkeypatch, mail):
    monkeypatch.setattr(budget.spend, "days", _ledger(1.0, 8.0, 8.0))
    await budget.warn_if_low({"balance": 5.0 + 12.0, "at": 0})  # 12 over the floor at $8/day
    assert mail.sent and "days of LLM credit" in mail.sent[0][1]


@pytest.mark.asyncio
async def test_a_healthy_balance_is_quiet(monkeypatch, mail):
    monkeypatch.setattr(budget.spend, "days", _ledger(1.0, 8.0, 8.0))
    await budget.warn_if_low({"balance": 5.0 + 40.0, "at": 0})
    assert mail.sent == []


@pytest.mark.asyncio
async def test_the_runway_counts_todays_pace_after_a_pause(monkeypatch, mail):
    """Collection paused for two days reads ~$0 a day; today's spend is the rate."""
    monkeypatch.setattr(budget.spend, "days", _ledger(6.0, None, None))  # $6 by noon = $12/day
    await budget.warn_if_low({"balance": 5.0 + 15.0, "at": 0})
    assert mail.sent and "days of LLM credit" in mail.sent[0][1]


@pytest.mark.asyncio
async def test_a_balance_that_cannot_be_read_becomes_an_error(monkeypatch):
    """A bad key or a changed API turned the floor off with only warnings."""
    from common.config import get_settings

    class _Log:
        def __init__(self):
            self.errors = []

        def error(self, name, **kw):
            self.errors.append((name, kw.get("failures")))

        def warning(self, *a, **kw):
            pass

        info = warning

    class _Http:
        ok = False

        def __init__(self, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, *a, **kw):
            if not _Http.ok:
                raise RuntimeError("401")
            return httpx.Response(200, json={"data": {"total_credits": 10, "total_usage": 1}},
                                  request=httpx.Request("GET", budget.CREDITS_URL))

    log = _Log()
    monkeypatch.setattr(budget, "_refresh_failures", 0)
    monkeypatch.setattr(budget, "logger", log)
    monkeypatch.setattr(budget.httpx, "AsyncClient", _Http)
    monkeypatch.setattr(budget, "get_redis", lambda: _Redis())
    monkeypatch.setattr(get_settings(), "llm_provider", "openrouter")
    monkeypatch.setattr(get_settings(), "openrouter_api_key", "k")

    for _ in range(budget.REFRESH_FAILURES_BEFORE_ERROR - 1):
        assert await budget.refresh() is None
    _Http.ok = True
    assert await budget.refresh()  # a read resets the count
    _Http.ok = False
    for _ in range(budget.REFRESH_FAILURES_BEFORE_ERROR - 1):
        await budget.refresh()
    assert log.errors == []
    await budget.refresh()
    assert log.errors == [("budget_refresh_failing", 4)]


@pytest.mark.asyncio
async def test_no_ledger_is_no_runway_alarm(monkeypatch, mail):
    """Days the ledger did not record are unknown, not free."""
    monkeypatch.setattr(budget.spend, "days", _ledger(None, None, None))
    await budget.warn_if_low({"balance": 6.0, "at": 0})
    await budget.warn_if_low(None)
    assert mail.sent == []
