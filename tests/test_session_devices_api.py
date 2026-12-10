"""The native app's sessions over HTTP (T-034): sign in for a token, list and revoke.

A native request carries `device` and none of the headers a browser always sends
on a fetch POST (Origin, Sec-Fetch-Site): it gets the token in the body and no
cookie. Anything else is the web, exactly as before: the HttpOnly cookie, no
token key, and a session that does not slide. Pinned here: that split, that a
reader lists and revokes only their own sessions, and the device field bounds.
"""

import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from common import auth
from common.config import get_settings
from common.db import session_scope
from tests.test_projection_summary import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

OURS = "http://localhost:3000"  # in cors_origin_list by default
THEIRS = "https://evil.example"
IOS = {"id": "ios-install.1_A", "platform": "ios", "app_version": "1.4.0+12"}
ANDROID = {"id": "android-install-2", "platform": "android"}
GOOGLE_APP = "prism-ios.apps.googleusercontent.com"


def _client():
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t")


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _email() -> str:
    return f"d-{uuid.uuid4().hex[:8]}@example.com"


async def _verify(
    c: AsyncClient, email: str, device: dict | None = None, headers: dict | None = None
):
    async with session_scope() as s:
        raw = await auth.request_magic_link(s, email)
    body = {"token": raw} | ({"device": device} if device else {})
    return await c.post("/api/v1/auth/verify", json=body, headers=headers or {})


async def _native_token(email: str, device: dict) -> str:
    async with _client() as c:
        r = await _verify(c, email, device)
    assert r.status_code == 200, r.text
    return r.json()["token"]


async def _sessions(token: str) -> list[dict]:
    async with _client() as c:
        r = await c.get("/api/v1/me/sessions", headers=_bearer(token))
    assert r.status_code == 200, r.text
    return r.json()["sessions"]


async def _me_status(token: str) -> int:
    async with _client() as c:
        return (await c.get("/api/v1/auth/me", headers=_bearer(token))).status_code


async def _cleanup(*emails: str):
    async with session_scope() as s:
        for email in emails:
            for t in ("usage_quota", "sessions"):
                await s.execute(
                    text(f"DELETE FROM {t} WHERE user_id IN (SELECT id FROM users WHERE email=:e)"),
                    {"e": email},
                )
            await s.execute(text("DELETE FROM users WHERE email=:e"), {"e": email})
            await s.execute(text("DELETE FROM auth_tokens WHERE email=:e"), {"e": email})


@pytest_asyncio.fixture(loop_scope="session")
async def db(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    # One reader signs in on several devices here, faster than the per-email link cooldown allows.
    monkeypatch.setattr(get_settings(), "prism_magic_request_cooldown_s", 0)


# ── Sign-in: native gets a token, the web gets the cookie ──────────────────


async def test_a_native_sign_in_returns_the_token_sets_no_cookie_and_the_token_works_as_a_bearer(
    db,
):
    email = _email()
    try:
        # Act
        async with _client() as c:
            r = await _verify(c, email, IOS)
        # Assert
        assert r.status_code == 200, r.text
        assert "set-cookie" not in r.headers
        token = r.json()["token"]
        assert token and await _me_status(token) == 200
        [mine] = await _sessions(token)
        assert (mine["platform"], mine["app_version"], mine["current"]) == ("ios", "1.4.0+12", True)
    finally:
        await _cleanup(email)


async def test_a_web_sign_in_that_sends_a_device_still_gets_the_cookie_and_no_token_key(db):
    email = _email()
    try:
        # Act
        async with _client() as c:
            r = await _verify(c, email, IOS, headers={"Origin": OURS})
            cookie = c.cookies.get("prism_session")
        # Assert
        assert r.status_code == 200, r.text
        assert "token" not in r.json()
        assert "httponly" in r.headers["set-cookie"].lower()
        [mine] = await _sessions(cookie)
        assert mine["platform"] is None, (
            "a web session is made without the device, so it does not slide"
        )
    finally:
        await _cleanup(email)


async def test_a_device_request_with_sec_fetch_site_and_no_origin_is_treated_as_the_web(db):
    email = _email()
    try:
        # Act
        async with _client() as c:
            r = await _verify(c, email, IOS, headers={"Sec-Fetch-Site": "same-site"})
        # Assert
        assert r.status_code == 200, r.text
        assert "token" not in r.json()
        assert "httponly" in r.headers["set-cookie"].lower()
    finally:
        await _cleanup(email)


async def test_a_device_request_with_origin_null_is_treated_as_the_web(db):
    email = _email()
    try:
        async with _client() as c:
            r = await _verify(c, email, IOS, headers={"Origin": "null"})
        assert r.status_code == 200, r.text
        assert "token" not in r.json()
        assert "httponly" in r.headers["set-cookie"].lower()
    finally:
        await _cleanup(email)


async def test_the_google_route_takes_a_device_the_same_way(db, monkeypatch):
    # Arrange: tokeninfo answers as test_auth_google.py stubs it.
    from tests.test_auth_google import _tokeninfo

    email = _email()
    _tokeninfo(
        monkeypatch, aud=GOOGLE_APP, iss="accounts.google.com", email=email, email_verified="true"
    )
    monkeypatch.setattr(
        get_settings(), "google_client_id", f"prism-web.apps.googleusercontent.com,{GOOGLE_APP}"
    )
    body = {"credential": "x", "device": ANDROID}
    try:
        # Act
        async with _client() as c:
            native = await c.post("/api/v1/auth/google", json=body)
        async with _client() as c:
            web = await c.post("/api/v1/auth/google", json=body, headers={"Origin": OURS})
        # Assert
        assert native.status_code == 200, native.text
        assert (
            "set-cookie" not in native.headers and await _me_status(native.json()["token"]) == 200
        )
        assert web.status_code == 200, web.text
        assert "token" not in web.json() and "httponly" in web.headers["set-cookie"].lower()
    finally:
        await _cleanup(email)


# ── Listing and revoking ───────────────────────────────────────────────────


async def test_the_list_shows_only_my_sessions_and_marks_the_current_one(db):
    mine, theirs = _email(), _email()
    try:
        # Arrange
        phone = await _native_token(mine, IOS)
        tablet = await _native_token(mine, ANDROID)
        other = await _native_token(theirs, IOS)
        # Act
        from_phone, from_tablet, from_other = (
            await _sessions(phone),
            await _sessions(tablet),
            await _sessions(other),
        )
        # Assert
        assert len(from_phone) == 2 and {s["id"] for s in from_phone} == {
            s["id"] for s in from_tablet
        }
        assert not {s["id"] for s in from_phone} & {s["id"] for s in from_other}
        current_phone = [s["platform"] for s in from_phone if s["current"]]
        current_tablet = [s["platform"] for s in from_tablet if s["current"]]
        assert (current_phone, current_tablet) == (["ios"], ["android"])
    finally:
        await _cleanup(mine, theirs)


async def test_revoking_another_users_session_is_404_and_their_session_still_works(db):
    mine, theirs = _email(), _email()
    try:
        # Arrange
        token = await _native_token(mine, IOS)
        other = await _native_token(theirs, IOS)
        [their_session] = await _sessions(other)
        # Act
        async with _client() as c:
            taken = await c.delete(
                f"/api/v1/me/sessions/{their_session['id']}", headers=_bearer(token)
            )
            unknown = await c.delete(f"/api/v1/me/sessions/{uuid.uuid4()}", headers=_bearer(token))
        # Assert
        assert taken.status_code == 404
        assert taken.json() == unknown.json(), "another user's session reads exactly as no session"
        assert await _me_status(other) == 200
    finally:
        await _cleanup(mine, theirs)


async def test_revoking_my_other_session_is_204_and_its_token_is_refused_at_once(db):
    email = _email()
    try:
        # Arrange
        phone = await _native_token(email, IOS)
        tablet = await _native_token(email, ANDROID)
        [tablet_session] = [s for s in await _sessions(phone) if not s["current"]]
        # Act
        async with _client() as c:
            r = await c.delete(
                f"/api/v1/me/sessions/{tablet_session['id']}", headers=_bearer(phone)
            )
        # Assert
        assert r.status_code == 204 and r.headers["cache-control"] == "private, no-store"
        assert await _me_status(tablet) == 401
        assert await _me_status(phone) == 200
    finally:
        await _cleanup(email)


async def test_revoke_all_keeps_the_current_session_and_reports_the_count(db):
    email = _email()
    try:
        # Arrange
        phone = await _native_token(email, IOS)
        tablet = await _native_token(email, ANDROID)
        async with _client() as c:
            await _verify(c, email)  # and a web session
        # Act
        async with _client() as c:
            r = await c.delete("/api/v1/me/sessions", headers=_bearer(phone))
        # Assert
        assert r.status_code == 200, r.text
        assert r.json() == {"revoked": 2} and r.headers["cache-control"] == "private, no-store"
        assert await _me_status(tablet) == 401
        assert [s["current"] for s in await _sessions(phone)] == [True]
    finally:
        await _cleanup(email)


async def test_the_session_list_is_never_stored_by_a_shared_cache(db):
    email = _email()
    try:
        token = await _native_token(email, IOS)
        async with _client() as c:
            r = await c.get("/api/v1/me/sessions", headers=_bearer(token))
        assert r.status_code == 200 and r.headers["cache-control"] == "private, no-store"
    finally:
        await _cleanup(email)


async def test_a_native_sign_in_reply_carrying_the_token_is_never_stored(db):
    email = _email()
    try:
        async with _client() as c:
            r = await _verify(c, email, IOS)
        assert r.status_code == 200 and r.json()["token"]
        assert r.headers["cache-control"] == "private, no-store"
    finally:
        await _cleanup(email)


SESSION_ROUTES = [
    ("GET", "/api/v1/me/sessions"),
    ("DELETE", f"/api/v1/me/sessions/{uuid.uuid4()}"),
    ("DELETE", "/api/v1/me/sessions"),
]


@pytest.mark.parametrize("method, path", SESSION_ROUTES)
async def test_the_session_routes_are_401_signed_out(db, method, path):
    async with _client() as c:
        r = await c.request(method, path)
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


@pytest.mark.parametrize("method, path", SESSION_ROUTES)
async def test_the_session_routes_are_401_to_a_signed_out_bearer(db, method, path):
    email = _email()
    try:
        token = await _native_token(email, IOS)
        async with _client() as c:
            assert (await c.delete("/api/v1/auth/session", headers=_bearer(token))).status_code == 204
            r = await c.request(method, path, headers=_bearer(token))
        assert r.status_code == 401
    finally:
        await _cleanup(email)


async def test_the_web_lists_and_revokes_with_its_cookie_and_another_sites_page_cannot(db):
    email = _email()
    try:
        # Arrange: a phone session, and the web signed in as it is, holding only the cookie.
        phone = await _native_token(email, IOS)
        [phone_session] = await _sessions(phone)
        async with _client() as c:
            assert (await _verify(c, email, headers={"Origin": OURS})).status_code == 200
            # Act
            listed = await c.get("/api/v1/me/sessions", headers={"Origin": OURS})
            forged = await c.delete(f"/api/v1/me/sessions/{phone_session['id']}", headers={"Origin": THEIRS})
            phone_after_forged = await _me_status(phone)
            revoked = await c.delete("/api/v1/me/sessions", headers={"Origin": OURS})
            me_after = await c.get("/api/v1/auth/me")
        # Assert
        assert listed.status_code == 200, listed.text
        assert [s["platform"] for s in listed.json()["sessions"] if s["current"]] == [None]
        assert forged.status_code == 401 and phone_after_forged == 200
        assert revoked.json() == {"revoked": 1}
        assert await _me_status(phone) == 401 and me_after.status_code == 200
    finally:
        await _cleanup(email)


# ── The device field is bounded at the boundary ────────────────────────────


@pytest.mark.parametrize(
    "device",
    [
        {"id": "install-1", "platform": "web"},
        {"id": "x" * 101, "platform": "ios"},
        {"id": "", "platform": "ios"},
        {"id": "has space", "platform": "ios"},
        {"id": "has/slash", "platform": "ios"},
        {"id": "install-1", "platform": "ios", "app_version": "1" * 33},
        {"id": "install-1", "platform": "ios", "app_version": "1.0 beta"},
    ],
)
async def test_a_malformed_device_is_422_before_the_link_is_spent(device):
    async with _client() as c:
        r = await c.post("/api/v1/auth/verify", json={"token": "unused", "device": device})
    assert r.status_code == 422, r.text
