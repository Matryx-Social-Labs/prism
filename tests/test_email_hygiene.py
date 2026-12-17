"""Email delivery hygiene before the daily email goes live (T-036-c).

Pinned: the Resend sender's log and its errors carry no address; a 429 is waited out once when the
provider asks for a few seconds, and raised at once when it asks for longer (a quota); the provider's
webhook is Svix-signed, refused unsigned, stale or forged, and a complaint or a permanent bounce
withdraws every bulk consent of the accounts at that address (any case), so the daily email's
audience drops them; a temporary bounce or another event changes nothing.
"""

import base64
import hashlib
import hmac
import json
import time
import uuid
from types import SimpleNamespace

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from structlog.testing import capture_logs

import common.email as email_mod
import common.weekly_digest as wd
from common.config import get_settings
from common.db import session_scope
from tests.test_projection_summary import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

ADDRESS = "reader-hygiene@example.com"
SECRET = "whsec_" + base64.b64encode(b"t" * 24).decode()
HOOK = "/api/v1/email/resend/webhook"


# ── The sender ───────────────────────────────────────────────────────────────


def _resend(monkeypatch, answers: list[SimpleNamespace]) -> tuple[list[dict], list[float]]:
    """Resend answering `answers` in turn; returns (posted bodies, waits)."""
    posted, waits = [], []

    class _Client:
        def __init__(self, **_):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, url, headers, json):
            posted.append(json)
            return answers.pop(0)

    async def _sleep(s):
        waits.append(s)

    monkeypatch.setattr(get_settings(), "resend_api_key", "re_test")
    monkeypatch.setattr(email_mod.httpx, "AsyncClient", _Client)
    monkeypatch.setattr(email_mod.asyncio, "sleep", _sleep)
    return posted, waits


def _answer(status: int, body: dict | None = None, **headers: str) -> SimpleNamespace:
    return SimpleNamespace(status_code=status, text=json.dumps(body or {}), headers=headers)


async def _send():
    await email_mod.ResendEmailSender().send(to=ADDRESS, subject="s", body="b")


async def test_the_send_log_carries_the_message_id_never_the_address(monkeypatch):
    _resend(monkeypatch, [_answer(200, {"id": "msg_1"})])
    with capture_logs() as logs:
        await _send()
    sent = [line for line in logs if line["event"] == "email_sent"]
    assert sent and sent[0]["id"] == "msg_1"
    assert ADDRESS not in repr(logs)


async def test_a_refusal_raises_with_the_status_and_error_name_but_not_the_providers_words(monkeypatch):
    _resend(monkeypatch, [_answer(422, {"name": "validation_error", "message": f"Invalid `to`: {ADDRESS}"})])
    with pytest.raises(RuntimeError) as e:
        await _send()
    assert "422" in str(e.value) and "validation_error" in str(e.value) and "Invalid `to`" in str(e.value)
    assert ADDRESS not in str(e.value)


async def test_a_short_429_is_waited_out_once_then_sent(monkeypatch):
    posted, waits = _resend(monkeypatch, [_answer(429, **{"retry-after": "2"}), _answer(200, {"id": "m"})])
    await _send()
    assert len(posted) == 2 and waits == [2.0]


async def test_a_429_with_no_or_a_bad_retry_after_waits_one_second(monkeypatch):
    for header in ({}, {"retry-after": "soon"}, {"retry-after": "-4"}):
        posted, waits = _resend(monkeypatch, [_answer(429, **header), _answer(200, {"id": "m"})])
        await _send()
        assert waits == [1.0], header


async def test_a_second_429_raises(monkeypatch):
    posted, _ = _resend(monkeypatch, [_answer(429, **{"retry-after": "1"}), _answer(429, **{"retry-after": "1"})])
    with pytest.raises(RuntimeError, match="429"):
        await _send()
    assert len(posted) == 2


async def test_a_long_429_is_a_quota_and_raises_without_waiting(monkeypatch):
    posted, waits = _resend(monkeypatch, [_answer(429, {"name": "daily_quota_exceeded"}, **{"retry-after": "3600"})])
    with pytest.raises(RuntimeError, match="daily_quota_exceeded"):
        await _send()
    assert len(posted) == 1 and waits == []


# ── The webhook ──────────────────────────────────────────────────────────────


def _client():
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t")


def _signed(body: bytes, *, at: int | None = None, secret: str = SECRET, msg: str = "msg_x") -> dict:
    ts = str(int(time.time()) if at is None else at)
    key = base64.b64decode(secret.removeprefix("whsec_"))
    sig = base64.b64encode(hmac.new(key, f"{msg}.{ts}.".encode() + body, hashlib.sha256).digest()).decode()
    return {"svix-id": msg, "svix-timestamp": ts, "svix-signature": f"v1,{sig}", "Content-Type": "application/json"}


def _event(kind: str, to, bounce: str | None = None) -> bytes:
    data = {"email_id": "e1", "to": to, **({"bounce": {"type": bounce}} if bounce else {})}
    return json.dumps({"type": kind, "created_at": "2026-12-17T00:00:00Z", "data": data}).encode()


@pytest.fixture
def secret(monkeypatch):
    monkeypatch.setattr(get_settings(), "resend_webhook_secret", SECRET)


async def test_no_secret_answers_503(monkeypatch):
    monkeypatch.setattr(get_settings(), "resend_webhook_secret", "")
    body = _event("email.complained", [ADDRESS])
    async with _client() as c:
        assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 503


async def test_unsigned_forged_stale_or_garbled_signatures_answer_401(secret):
    body = _event("email.complained", [ADDRESS])
    other = "whsec_" + base64.b64encode(b"x" * 24).decode()
    cases = [
        {"Content-Type": "application/json"},
        _signed(body, secret=other),
        _signed(body, at=int(time.time()) - 600),
        _signed(body, at=int(time.time()) + 600),
        {**_signed(body), "svix-timestamp": "yesterday"},
        {**_signed(body), "svix-timestamp": "9" * 400},  # overflowed float: a 500
        {**_signed(body), "svix-timestamp": "١٧٦٦٠٠٠٠٠٠".encode()},  # non-ASCII digits that int() accepts
        {**_signed(body), "svix-signature": "v1,ünïcode".encode()},  # raw bytes on the wire
        {**_signed(body), "svix-signature": "garbage"},
        _signed(body + b" "),  # signed a different body than the one sent
    ]
    async with _client() as c:
        for i, headers in enumerate(cases):
            r = await c.post(HOOK, content=body, headers=headers)
            assert r.status_code == 401, (i, r.status_code)


async def test_a_malformed_secret_answers_503_and_says_so(monkeypatch):
    monkeypatch.setattr(get_settings(), "resend_webhook_secret", "whsec_not base64!")
    body = _event("email.complained", [ADDRESS])
    async with _client() as c:
        with capture_logs() as logs:
            assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 503
    assert any(entry["event"] == "resend_webhook_secret_invalid" for entry in logs)


async def test_a_body_past_the_cap_is_refused_before_the_signature(secret):
    body = b"x" * (64 * 1024 + 1)
    async with _client() as c:
        assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 413


async def test_one_valid_signature_among_several_is_enough(secret):
    body = _event("email.delivered", [ADDRESS])
    headers = _signed(body)
    headers["svix-signature"] = f"v1,bm90IGl0 {headers['svix-signature']} v2,b3RoZXI="
    async with _client() as c:
        assert (await c.post(HOOK, content=body, headers=headers)).status_code == 200


async def test_a_signed_but_malformed_event_is_ignored_with_200(secret):
    bodies = [b"not json", b"[]", _event("email.complained", ADDRESS), _event("email.complained", [1, None]),
              json.dumps({"type": "email.complained"}).encode()]
    async with _client() as c:
        for body in bodies:
            assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 200, body


async def _account(email: str) -> str:
    async with session_scope() as s:
        uid = (await s.execute(text("INSERT INTO users (id, email) VALUES (gen_random_uuid(), :e) RETURNING id"),
                               {"e": email})).scalar_one()
        for kind in wd.KINDS:
            await wd.set_digest(s, uid, True, kind)
    return str(uid)


async def _on(uid: str) -> dict[str, bool]:
    async with session_scope() as s:
        return {kind: await wd.digest_on(s, uid, kind) for kind in wd.KINDS}


async def _drop(uids: list[str]) -> None:
    async with session_scope() as s:
        await s.execute(text("DELETE FROM readers WHERE user_id = ANY(CAST(:u AS uuid[]))"), {"u": uids})
        await s.execute(text("DELETE FROM users WHERE id = ANY(CAST(:u AS uuid[]))"), {"u": uids})


async def test_a_complaint_or_a_permanent_bounce_withdraws_every_bulk_consent_at_that_address(secret):
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    upper, lower, other = (f"Hyg-{tag}@Example.com", f"hyg-{tag}@example.com", f"hyg-other-{tag}@example.com")
    bounced = f"hyg-b-{tag}@example.com"
    uids = [await _account(e) for e in (upper, lower, other, bounced)]
    try:
        async with _client() as c:
            body = _event("email.complained", [f"  HYG-{tag}@EXAMPLE.COM "])
            with capture_logs() as logs:
                assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 200
            body = _event("email.bounced", [bounced], bounce="Permanent")
            assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 200
        all_off = dict.fromkeys(wd.KINDS, False)
        assert await _on(uids[0]) == all_off and await _on(uids[1]) == all_off, "both accounts at that address"
        assert await _on(uids[3]) == all_off
        assert await _on(uids[2]) == dict.fromkeys(wd.KINDS, True), "another address is untouched"
        line = next(entry for entry in logs if entry["event"] == "email_suppressed")
        assert sorted(line["users"]) == sorted(uids[:2])
        assert tag not in repr(logs), "no address in the log"

        # The next day's daily email: the withdrawn account is not in its audience.
        from api.routes.me import account_reader
        from notify.edition_email import _AUDIENCE

        async with session_scope() as s:
            for uid in uids:
                await account_reader(s, uuid.UUID(uid))
            audience = {u for _, u, _ in (await s.execute(_AUDIENCE)).all()}
        assert uids[2] in audience and not audience & {uids[0], uids[1], uids[3]}
    finally:
        await _drop(uids)


async def test_a_temporary_bounce_or_another_event_changes_nothing(secret):
    if not await _db_reachable():
        pytest.skip("no database")
    email = f"hyg-t-{uuid.uuid4().hex[:8]}@example.com"
    uid = await _account(email)
    try:
        async with _client() as c:
            for body in (_event("email.bounced", [email], bounce="Temporary"), _event("email.bounced", [email]),
                         _event("email.delivered", [email]), _event("email.delivery_delayed", [email])):
                assert (await c.post(HOOK, content=body, headers=_signed(body))).status_code == 200
        assert await _on(uid) == dict.fromkeys(wd.KINDS, True)
    finally:
        await _drop([uid])
