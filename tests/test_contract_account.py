"""The reader's account replies are typed without changing a byte (T-031 phase 1).

Each golden body below is what the auth and billing handlers returned before
they had response models: same keys, same values, nulls kept as null, and the
free reader's one-key plan row kept to one key. The webhook gets no model; it
leaves the published schema instead.
"""

import datetime as dt
import hashlib
import hmac
import json
import re
import time

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from api import contract
from api.main import app
from api.routes import auth as auth_routes
from api.routes import billing as billing_routes
from common import razorpay
from common.billing import FOUNDING_CAP
from common.config import get_settings
from common.db import session_scope
from common.languages import DEFAULT_LANGUAGES, offered
from common.professions import grouped
from tests.test_razorpay import SUB_STATE, _account, _cleanup, _db, _mock

pytestmark = pytest.mark.asyncio(loop_scope="session")

TYPED = (
    "auth_languages", "auth_professions", "auth_request_link",
    "billing_cancel", "billing_checkout", "billing_history", "billing_me", "billing_pause",
    "billing_plans", "billing_refund", "billing_resume", "billing_verify",
)
END = 4102444800  # 2100-01-01T00:00:00Z: the paid period's end, fixed so the bodies are
START = END - 30 * 86400


class IsoUtc:
    """Equal to an ISO-8601 string in `+00:00` form: a reply stamped `now`."""

    def __eq__(self, other):
        return isinstance(other, str) and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?\+00:00", other) is not None


def _client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://t")


@pytest.fixture
def razorpay_mock(monkeypatch):
    """Test keys that may check out, Razorpay answered by tests.test_razorpay's mock,
    the offer closed (regular prices, no founding plan) and no email sent."""
    monkeypatch.setattr(get_settings(), "razorpay_key_id", "rzp_test_x")
    monkeypatch.setattr(get_settings(), "razorpay_key_secret", "s3cret")
    monkeypatch.setattr(get_settings(), "prism_allow_test_checkout", True)
    monkeypatch.setattr(get_settings(), "prism_paid_launch_date", "2020-01-01")
    calls: list = []
    monkeypatch.setattr(razorpay, "_client", lambda: _mock([], calls))
    razorpay._plan_cache.clear()

    async def _quiet(*a, **kw):
        return None

    monkeypatch.setattr(razorpay, "on_transition", _quiet)
    for name in ("notify_cancel_scheduled", "notify_paused", "notify_refund"):
        monkeypatch.setattr(billing_routes, name, _quiet)
    SUB_STATE.clear()
    yield calls
    razorpay._plan_cache.clear()


@pytest_asyncio.fixture(loop_scope="session")
async def reader():
    if not await _db():
        pytest.skip("no local database")
    uid, token, email = await _account()
    yield uid, {"Authorization": f"Bearer {token}"}
    await _cleanup(email)


async def test_every_account_reply_is_typed_all_the_way_down():
    replies = {op: spot for op, status, spot in contract._replies(app.openapi()) if status.startswith("2")}
    assert {op: replies.get(op, "absent") for op in TYPED} == dict.fromkeys(TYPED)


async def test_the_webhook_is_not_published():
    assert "/api/v1/billing/razorpay/webhook" not in app.openapi()["paths"]


async def test_the_vocabularies_are_the_lists_they_were():
    async with _client() as c:
        assert (await c.get("/api/v1/professions")).json() == {"groups": grouped()}
        assert (await c.get("/api/v1/languages")).json() == {"languages": offered(), "default": DEFAULT_LANGUAGES}


async def test_request_link_answers_ok_whether_sent_or_rate_limited(monkeypatch):
    if not await _db():
        pytest.skip("no local database")
    sent: list = []

    class _Sender:
        async def send(self, **kw):
            sent.append(kw["to"])

    monkeypatch.setattr(auth_routes, "get_email_sender", _Sender)
    email = f"contract-{time.time_ns()}@t.test"
    try:
        async with _client() as c:
            first = await c.post("/api/v1/auth/request", json={"email": email})
            again = await c.post("/api/v1/auth/request", json={"email": email})
        assert (first.status_code, first.json()) == (200, {"ok": True})
        assert (again.status_code, again.json()) == (200, {"ok": True})
        assert sent == [email], "the second was rate-limited, not sent"
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM auth_tokens WHERE email = :e"), {"e": email})


@pytest.mark.parametrize(("key_id", "ready"), [("", False), ("rzp_live_x", True)])
async def test_plans(monkeypatch, key_id, ready):
    if not await _db():
        pytest.skip("no local database")
    monkeypatch.setattr(get_settings(), "razorpay_key_id", key_id)
    monkeypatch.setattr(get_settings(), "razorpay_key_secret", "s3cret" if key_id else "")
    monkeypatch.setattr(get_settings(), "prism_paid_launch_date", "2020-01-01")
    async with session_scope() as s:
        taken = (await s.execute(text("SELECT count(*) FROM subscriptions WHERE plan = 'founding' AND status IN ('active','past_due')"))).scalar()
    async with _client() as c:
        body = (await c.get("/api/v1/billing/plans")).json()
    assert body == {
        "offer": False,
        "offer_ends": "2020-03-31T00:00:00+00:00",
        "founding_left": max(FOUNDING_CAP - taken, 0),
        "plans": [
            {"plan": "plus_monthly", "label": "Plus · monthly", "amount_paise": 19900, "period": "month"},
            {"plan": "plus_yearly", "label": "Plus · yearly", "amount_paise": 149900, "period": "year"},
        ],
        "checkout_ready": ready,
        "key_id": key_id or None,
    }


async def test_plans_with_the_offer_open(monkeypatch):
    if not await _db():
        pytest.skip("no local database")
    launch = (dt.datetime.now(dt.UTC) - dt.timedelta(days=1)).date()
    monkeypatch.setattr(get_settings(), "razorpay_key_id", "")
    monkeypatch.setattr(get_settings(), "prism_paid_launch_date", launch.isoformat())
    async with session_scope() as s:
        taken = (await s.execute(text("SELECT count(*) FROM subscriptions WHERE plan = 'founding' AND status IN ('active','past_due')"))).scalar()
    async with _client() as c:
        body = (await c.get("/api/v1/billing/plans")).json()
    assert body == {
        "offer": True,
        "offer_ends": f"{launch + dt.timedelta(days=90)}T00:00:00+00:00",
        "founding_left": FOUNDING_CAP - taken,
        "plans": [
            {"plan": "plus_monthly", "label": "Plus · monthly", "amount_paise": 14900, "period": "month"},
            {"plan": "plus_yearly", "label": "Plus · yearly", "amount_paise": 119900, "period": "year"},
            {"plan": "founding", "label": "Founding member · yearly", "amount_paise": 99900, "period": "year"},
        ],
        "checkout_ready": False,
        "key_id": None,
    }


async def test_a_free_reader_has_a_one_key_plan_row(reader):
    _, auth = reader
    async with _client() as c:
        r = await c.get("/api/v1/billing/me", headers=auth)
    assert (r.status_code, r.json()) == (200, {"plan": "free"})


async def test_the_subscription_life(razorpay_mock, reader):
    uid, auth = reader
    SUB_STATE.update({"status": "created", "paid_count": 0, "current_end": None, "user_id": str(uid)})
    async with _client() as c:
        r = await c.post("/api/v1/billing/checkout", json={"plan": "plus_monthly"}, headers=auth)
        assert r.json() == {
            "subscription_id": "sub_1", "key_id": "rzp_test_x", "plan": "plus_monthly", "label": "Plus · monthly",
            "amount_paise": 19900, "period": "month", "starts_at": None,
        }
        SUB_STATE.update({"status": "active", "paid_count": 1, "current_start": START, "current_end": END, "remaining_count": 11})
        sig = hmac.new(b"s3cret", b"pay_1|sub_1", hashlib.sha256).hexdigest()
        r = await c.post("/api/v1/billing/verify", json={"razorpay_payment_id": "pay_1", "razorpay_subscription_id": "sub_1", "razorpay_signature": sig}, headers=auth)
        assert r.json() == {"ok": True, "plan": "plus_monthly", "status": "active", "entitled": True}
        assert (await c.get("/api/v1/billing/me", headers=auth)).json() == {
            "plan": "plus_monthly", "status": "active", "current_period_end": "2100-01-01T00:00:00+00:00", "cancel_at": None,
            "price_paise": 14900, "refundable_until": None, "refund_id": None, "paused_until": None, "next": None,
        }
        r = await c.post("/api/v1/billing/pause", json={"months": 2}, headers=auth)
        assert r.json() == {"ok": True, "paused_until": "2100-03-02T00:00:00+00:00", "paid_until": "2100-01-01T00:00:00+00:00"}
        assert (await c.get("/api/v1/billing/me", headers=auth)).json() == {
            "plan": "plus_monthly", "status": "paused", "current_period_end": "2100-01-01T00:00:00+00:00", "cancel_at": None,
            "price_paise": 14900, "refundable_until": None, "refund_id": None, "paused_until": "2100-03-02T00:00:00+00:00", "next": None,
        }
        assert (await c.post("/api/v1/billing/resume", headers=auth)).json() == {"ok": True, "status": "active"}
        SUB_STATE["current_end"] = END
        r = await c.post("/api/v1/billing/cancel", json={"reason": "other"}, headers=auth)
        assert r.json() == {"ok": True, "access_until": "2100-01-01T00:00:00+00:00"}
        assert (await c.get("/api/v1/billing/me", headers=auth)).json() == {
            "plan": "plus_monthly", "status": "active", "current_period_end": "2100-01-01T00:00:00+00:00",
            "cancel_at": "2100-01-01T00:00:00+00:00", "price_paise": 14900, "refundable_until": None, "refund_id": None,
            "paused_until": None, "next": None,
        }


async def test_a_yearly_checkout_that_starts_when_the_month_ends(razorpay_mock, reader):
    uid, auth = reader
    SUB_STATE.update({"status": "created", "paid_count": 0, "current_end": None, "user_id": str(uid)})
    async with _client() as c:
        assert (await c.post("/api/v1/billing/checkout", json={"plan": "plus_monthly"}, headers=auth)).status_code == 200
        SUB_STATE.update({"status": "active", "paid_count": 1, "current_start": START, "current_end": END, "remaining_count": 11})
        sig = hmac.new(b"s3cret", b"pay_1|sub_1", hashlib.sha256).hexdigest()
        await c.post("/api/v1/billing/verify", json={"razorpay_payment_id": "pay_1", "razorpay_subscription_id": "sub_1", "razorpay_signature": sig}, headers=auth)
        SUB_STATE["next_id"] = "sub_2"
        r = await c.post("/api/v1/billing/checkout", json={"plan": "plus_yearly", "start_after_current": True}, headers=auth)
    assert r.json() == {
        "subscription_id": "sub_2", "key_id": "rzp_test_x", "plan": "plus_yearly", "label": "Plus · yearly",
        "amount_paise": 149900, "period": "year", "starts_at": "2100-01-01T00:00:00+00:00",
    }


@pytest.mark.parametrize("next_price", [None, 149900])
async def test_a_paid_reader_with_a_plan_to_come_gets_every_key(reader, next_price):
    uid, auth = reader
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO subscriptions (id, user_id, provider, provider_sub_id, plan, status, current_period_start, current_period_end, price_paise) VALUES "
                "(gen_random_uuid(), :u, 'razorpay', :a, 'plus_yearly', 'active', '2099-12-25T00:00:00Z', '2100-12-25T00:00:00Z', 149900), "
                "(gen_random_uuid(), :u, 'razorpay', :b, 'plus_monthly', 'active', NULL, NULL, :p)"
            ),
            {"u": str(uid), "a": f"sub_a_{uid}", "b": f"sub_b_{uid}", "p": next_price},
        )
        await s.execute(text("UPDATE subscriptions SET starts_at = '2101-01-01T00:00:00Z' WHERE provider_sub_id = :b"), {"b": f"sub_b_{uid}"})
    async with _client() as c:
        body = (await c.get("/api/v1/billing/me", headers=auth)).json()
    assert body == {
        "plan": "plus_yearly", "status": "active", "current_period_end": "2100-12-25T00:00:00+00:00", "cancel_at": None,
        "price_paise": 149900, "refundable_until": "2100-01-01T00:00:00+00:00", "refund_id": None, "paused_until": None,
        "next": {"plan": "plus_monthly", "starts_at": "2101-01-01T00:00:00+00:00", "price_paise": next_price},
    }


async def _sub_status(uid) -> str | None:
    async with session_scope() as s:
        return (await s.execute(text("SELECT status FROM subscriptions WHERE user_id = :u AND provider_sub_id = 'sub_1'"), {"u": str(uid)})).scalar()


async def test_a_reply_the_model_rejects_keeps_the_checkout_and_the_verify_rows(razorpay_mock, reader, monkeypatch):
    """The reply is validated after the handler returns and get_db commits only after
    that, so a handler that does not commit itself would lose the row of a payment
    Razorpay already took. A non-str status (verify) and label (checkout) are refused
    by the strict models; the rows must be written all the same."""
    uid, auth = reader
    SUB_STATE.update({"status": "created", "paid_count": 0, "current_end": None, "user_id": str(uid)})
    monkeypatch.setitem(billing_routes.REGULAR, "plus_monthly", billing_routes.REGULAR["plus_monthly"].__class__("plus_monthly", 7, 19900, "month"))
    real_apply = razorpay.apply_subscription

    async def _bad_status(db, sub, *, note):
        user_id, before, _ = await real_apply(db, sub, note=note)
        return user_id, before, 1

    monkeypatch.setattr(razorpay, "apply_subscription", _bad_status)
    async with AsyncClient(transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://t") as c:
        assert (await c.post("/api/v1/billing/checkout", json={"plan": "plus_monthly"}, headers=auth)).status_code == 500
        assert await _sub_status(uid) == "created", "the checkout row survives a rejected reply"
        SUB_STATE.update({"status": "active", "paid_count": 1, "current_start": START, "current_end": END, "remaining_count": 11})
        sig = hmac.new(b"s3cret", b"pay_1|sub_1", hashlib.sha256).hexdigest()
        r = await c.post("/api/v1/billing/verify", json={"razorpay_payment_id": "pay_1", "razorpay_subscription_id": "sub_1", "razorpay_signature": sig}, headers=auth)
    assert r.status_code == 500
    assert await _sub_status(uid) == "active", "the verified row survives a rejected reply"


async def test_refund(razorpay_mock, reader):
    uid, auth = reader
    now = int(time.time())
    SUB_STATE.update({
        "status": "created", "paid_count": 0, "current_end": None, "user_id": str(uid), "plan": "plus_yearly", "price_paise": "149900",
        "invoices": [{"id": "inv_1", "status": "paid", "payment_id": "pay_9", "amount": 149900, "amount_paid": 149900, "paid_at": now - 86400}],
    })
    async with _client() as c:
        assert (await c.post("/api/v1/billing/checkout", json={"plan": "plus_yearly"}, headers=auth)).status_code == 200
        SUB_STATE.update({"status": "active", "paid_count": 1, "current_start": now - 86400, "current_end": now + 364 * 86400, "remaining_count": 9})
        sig = hmac.new(b"s3cret", b"pay_9|sub_1", hashlib.sha256).hexdigest()
        await c.post("/api/v1/billing/verify", json={"razorpay_payment_id": "pay_9", "razorpay_subscription_id": "sub_1", "razorpay_signature": sig}, headers=auth)
        r = await c.post("/api/v1/billing/refund", headers=auth)
    assert r.json() == {"ok": True, "refund_id": "rfnd_1", "amount_paise": 149900, "ended_at": IsoUtc()}


async def test_history(razorpay_mock, reader):
    uid, auth = reader
    SUB_STATE["invoices"] = [
        {"id": "inv_old", "status": "paid", "payment_id": "pay_a", "amount": 14900, "amount_paid": 14900, "paid_at": 1_700_000_000, "short_url": "https://rzp.io/i/old"},
        {"id": "inv_new", "status": "paid", "payment_id": "pay_b", "amount": 149900, "amount_paid": 149900, "paid_at": 1_760_000_000},
        {"id": "inv_bare", "status": "paid", "amount": 0},
        {"id": "inv_draft", "status": "issued", "payment_id": None, "amount": 149900, "issued_at": 1_770_000_000},
    ]
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO subscriptions (id, user_id, provider, provider_sub_id, plan, status, price_paise, refund_id) VALUES (gen_random_uuid(), :u, 'razorpay', :sid, 'plus_yearly', 'cancelled', 149900, 'rfnd_9')"),
            {"u": str(uid), "sid": f"sub_h_{uid}"},
        )
    async with _client() as c:
        body = (await c.get("/api/v1/billing/history", headers=auth)).json()
    assert body == {"payments": [
        {"paid_at": "2025-10-09T08:53:20+00:00", "plan": "plus_yearly", "amount_paise": 149900, "status": "refunded", "invoice_url": None, "invoice_id": "inv_new", "payment_id": "pay_b"},
        {"paid_at": "2023-11-14T22:13:20+00:00", "plan": "plus_yearly", "amount_paise": 14900, "status": "paid", "invoice_url": "https://rzp.io/i/old", "invoice_id": "inv_old", "payment_id": "pay_a"},
        {"paid_at": None, "plan": "plus_yearly", "amount_paise": 0, "status": "paid", "invoice_url": None, "invoice_id": "inv_bare", "payment_id": None},
    ]}


async def _webhook(payload: dict):
    raw = json.dumps(payload).encode()
    sig = hmac.new(b"whsec", raw, hashlib.sha256).hexdigest()
    async with _client() as c:
        return await c.post("/api/v1/billing/razorpay/webhook", content=raw, headers={"x-razorpay-signature": sig, "content-type": "application/json"})


async def test_the_webhook_still_answers_as_it_did(monkeypatch):
    monkeypatch.setattr(get_settings(), "razorpay_webhook_secret", "whsec")

    async def _apply(db, sub, *, note):
        return None, "created", "active"

    async def _unreachable(sid):
        raise RuntimeError("down")

    monkeypatch.setattr(razorpay, "apply_subscription", _apply)
    monkeypatch.setattr(razorpay, "fetch_subscription", _unreachable)
    sub = {"subscription": {"entity": {"id": "sub_9", "notes": {"user_id": "user-1"}}}}
    assert (await _webhook({"event": "payment.authorized", "payload": {}})).json() == {"ok": True, "ignored": "payment.authorized"}
    assert (await _webhook({"event": "payment.captured", "payload": {"payment": {"entity": {"subscription_id": "sub_9"}}}})).json() == {"ok": True, "ignored": "fetch failed"}
    assert (await _webhook({"event": "subscription.charged", "payload": {"subscription": {"entity": {"id": "sub_9"}}}})).json() == {"ok": True, "ignored": "no user_id in notes"}
    assert (await _webhook({"event": "subscription.charged", "payload": sub})).json() == {"ok": True, "status": "active"}
