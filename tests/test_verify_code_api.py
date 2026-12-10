"""Signing in with the emailed 6-digit code over HTTP (T-034 phase 2).

POST /api/v1/auth/verify-code starts the same session the link does: a native
caller (device, no Origin, no Sec-Fetch-Site) gets the token and no cookie, a
browser gets the cookie and no token. Every failure is one identical 401, so a
reply never says whether an address has an account or a code; a connection gets
30 tries an hour before any of them reaches the database.
"""

import re
import uuid
from types import SimpleNamespace

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

import api.routes.auth as auth_routes
from common import auth
from common.config import get_settings
from common.db import session_scope
from tests.test_projection_summary import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

CODE = "123456"
WRONG = "000000"
IOS = {"id": "ios-install.1_A", "platform": "ios", "app_version": "1.4.0+12"}
OURS = "http://localhost:3000"


class _Sender:
    def __init__(self):
        self.sent = []

    async def send(self, *, to, subject, body, html=None, reply_to=None, headers=None):
        self.sent.append(SimpleNamespace(to=to, subject=subject, body=body, html=html))


def _client():
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t")


def _address() -> str:
    # A fresh connection per call: the per-IP count lives in Redis for the hour.
    n = uuid.uuid4().int
    return f"10.{n % 256}.{(n >> 8) % 256}.{(n >> 16) % 256}"


def _email() -> str:
    return f"vc-{uuid.uuid4().hex[:8]}@example.com"


async def _issue(email: str, code: str = CODE) -> None:
    async with session_scope() as s:
        await auth.request_magic_link(s, email, code=code)


async def _post(c: AsyncClient, email: str, code: str, *, device: dict | None = None,
                headers: dict | None = None, address: str | None = None):
    body = {"email": email, "code": code} | ({"device": device} if device else {})
    return await c.post("/api/v1/auth/verify-code", json=body,
                        headers={"x-forwarded-for": address or _address()} | (headers or {}))


async def _cleanup(*emails: str):
    async with session_scope() as s:
        for email in emails:
            for t in ("usage_quota", "sessions"):
                await s.execute(text(f"DELETE FROM {t} WHERE user_id IN (SELECT id FROM users WHERE email=:e)"), {"e": email})
            await s.execute(text("DELETE FROM users WHERE email=:e"), {"e": email})
            await s.execute(text("DELETE FROM auth_tokens WHERE email=:e"), {"e": email})


@pytest_asyncio.fixture(loop_scope="session")
async def db(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(get_settings(), "prism_magic_request_cooldown_s", 0)


async def test_a_native_caller_gets_the_token_and_no_cookie(db):
    email = _email()
    try:
        await _issue(email)
        async with _client() as c:
            r = await _post(c, email, CODE, device=IOS)
            assert r.status_code == 200, r.text
            assert "set-cookie" not in r.headers
            assert r.headers["cache-control"] == "private, no-store"
            token = r.json()["token"]
            assert r.json()["email"] == email and r.json()["needs_profile"] is True
            me = await c.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me.status_code == 200
    finally:
        await _cleanup(email)


async def test_a_browser_gets_the_cookie_and_no_token(db):
    email = _email()
    try:
        await _issue(email)
        async with _client() as c:
            r = await _post(c, email, CODE, device=IOS, headers={"Origin": OURS})
        assert r.status_code == 200, r.text
        assert "set-cookie" in r.headers and "HttpOnly" in r.headers["set-cookie"]
        assert "token" not in r.json()
        assert r.headers["cache-control"] == "private, no-store"
    finally:
        await _cleanup(email)


async def test_every_failure_is_the_same_401(db):
    wrong, unknown, exhausted, used = (_email() for _ in range(4))
    try:
        for e in (wrong, exhausted, used):
            await _issue(e)
        async with _client() as c:
            for _ in range(auth.CODE_ATTEMPTS_PER_CODE):
                await _post(c, exhausted, WRONG)
            assert (await _post(c, used, CODE)).status_code == 200
            replies = [
                await _post(c, wrong, WRONG),
                await _post(c, unknown, CODE),
                await _post(c, exhausted, CODE),
                await _post(c, used, CODE),
            ]
        shapes = {(r.status_code, r.content, tuple(sorted(r.headers.items()))) for r in replies}
        assert len(shapes) == 1, shapes
        assert replies[0].status_code == 401
        assert replies[0].json()["detail"] == "invalid or expired code"
    finally:
        await _cleanup(wrong, unknown, exhausted, used)


async def test_a_wrong_guess_is_still_counted_after_its_401(db):
    email = _email()
    try:
        await _issue(email)
        async with _client() as c:
            for _ in range(auth.CODE_ATTEMPTS_PER_CODE):
                assert (await _post(c, email, WRONG)).status_code == 401
            assert (await _post(c, email, CODE)).status_code == 401, "the five guesses were rolled back"
    finally:
        await _cleanup(email)


async def test_a_connection_gets_thirty_tries_an_hour_and_the_31st_never_reaches_the_database(db, monkeypatch):
    calls = []

    async def _counted(_db, email, code):
        calls.append(email)
        return None

    monkeypatch.setattr(auth, "verify_code", _counted)
    address = _address()
    async with _client() as c:
        codes = [(await _post(c, _email(), CODE, address=address)).status_code for _ in range(31)]
        other = await _post(c, _email(), CODE)
    assert codes == [401] * 30 + [429]
    assert len(calls) == 31, "30 from the one address, then one from another"
    assert other.status_code == 401, "the limit is per address"


async def test_with_redis_down_the_code_still_signs_in(db, monkeypatch):
    def _down():
        raise ConnectionError("redis away")

    monkeypatch.setattr(auth_routes, "get_redis", _down)
    email = _email()
    try:
        await _issue(email)
        async with _client() as c:
            r = await _post(c, email, CODE, device=IOS)
        assert r.status_code == 200, r.text
    finally:
        await _cleanup(email)


async def test_the_requested_email_carries_the_code_that_signs_in(db, monkeypatch):
    sender = _Sender()
    monkeypatch.setattr(auth_routes, "get_email_sender", lambda: sender)
    email = _email()
    try:
        async with _client() as c:
            assert (await c.post("/api/v1/auth/request", json={"email": email})).status_code == 200
            [mail] = sender.sent
            code = re.search(r"Code: (\d{6})\n", mail.body).group(1)
            assert code in mail.html
            assert code not in mail.subject
            r = await _post(c, email, code, device=IOS)
        assert r.status_code == 200, r.text
    finally:
        await _cleanup(email)


async def test_an_over_cap_request_answers_ok_and_sends_nothing(db, monkeypatch):
    sender = _Sender()
    monkeypatch.setattr(auth_routes, "get_email_sender", lambda: sender)
    monkeypatch.setattr(get_settings(), "prism_magic_request_cooldown_s", 30)
    email = _email()
    try:
        for _ in range(auth.CODE_SENDS_PER_HOUR):
            await _issue(email)
            async with session_scope() as s:  # past the cooldown, inside the hour
                await s.execute(text("UPDATE auth_tokens SET created_at = created_at - interval '1 minute' "
                                     "WHERE email = :e"), {"e": email})
        async with _client() as c:
            r = await c.post("/api/v1/auth/request", json={"email": email})
        assert (r.status_code, r.json()) == (200, {"ok": True})
        assert sender.sent == []
    finally:
        await _cleanup(email)


async def test_a_malformed_code_is_refused_by_validation(db):
    async with _client() as c:
        for bad in ("12345", "1234567", "12a456", "١٢٣٤٥٦"):
            assert (await _post(c, _email(), bad)).status_code == 422, bad
