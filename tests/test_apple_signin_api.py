"""Sign in with Apple over HTTP (T-034 phase 3).

POST /api/v1/auth/apple finds the account by Apple's `sub` first. A first sign-in
joins an existing account only on a VERIFIED, non-relay address that account holds
and that has no Apple id yet; a relay address makes its own account; an account
holding another Apple id is never re-pointed; no verified address and no known
`sub` is refused (403). Tokens are real RS256 tokens signed with the local key of
tests/test_auth_apple.py; the JWKS fetch is stubbed.
"""

import asyncio
import itertools
import time
import uuid
from types import SimpleNamespace

import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

import api.routes.auth as auth_routes
from common import auth
from common.config import get_settings
from common.db import session_scope
from tests.test_auth_apple import _JWK, AUD, NONCE
from tests.test_auth_apple import _token as _signed
from tests.test_projection_summary import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

IOS = {"id": "ios-install.1_A", "platform": "ios", "app_version": "1.4.0+12"}
OURS = "http://localhost:3000"
REFUSED = "We could not sign you in with Apple. Sign in with your email address instead."


class _Sender:
    def __init__(self):
        self.sent = []

    async def send(self, *, to, subject, body, html=None, reply_to=None, headers=None):
        self.sent.append(SimpleNamespace(to=to, subject=subject))


def _client():
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t")


def _address() -> str:
    n = uuid.uuid4().int
    return f"10.{n % 256}.{(n >> 8) % 256}.{(n >> 16) % 256}"


def _email(domain: str = "example.com") -> str:
    return f"ap-{uuid.uuid4().hex[:8]}@{domain}"


_AGO = itertools.count()


def _token(**claims) -> str:
    # A token is accepted once, keyed on (sub, iat, nonce): each token gets its own
    # iat, a second or more in the past, so two minted in one second differ.
    return _signed(**{"iat": int(time.time()) - next(_AGO) % 300} | claims)


def _sub() -> str:
    return f"001234.{uuid.uuid4().hex}.0001"


async def _post(c: AsyncClient, token: str, *, device: dict | None = IOS, headers: dict | None = None,
                address: str | None = None):
    body = {"id_token": token, "nonce": NONCE} | ({"device": device} if device else {})
    return await c.post("/api/v1/auth/apple", json=body,
                        headers={"x-forwarded-for": address or _address()} | (headers or {}))


async def _account(email: str, apple_sub: str | None = None) -> uuid.UUID:
    async with session_scope() as s:
        user_id, _ = await auth.account_for_verified_email(s, email)
        await s.execute(text("UPDATE users SET apple_sub = :a WHERE id = :i"), {"a": apple_sub, "i": user_id})
    return user_id


async def _row(sub: str | None = None, email: str | None = None):
    async with session_scope() as s:
        return (await s.execute(
            text("SELECT id, email, apple_sub, (SELECT count(*) FROM sessions WHERE user_id = users.id) AS sessions "
                 "FROM users WHERE apple_sub = :a OR email = :e"),
            {"a": sub, "e": email},
        )).one_or_none()


async def _cleanup(*keys: str):
    async with session_scope() as s:
        for k in keys:
            where = "SELECT id FROM users WHERE email = :k OR apple_sub = :k"
            for t in ("usage_quota", "sessions"):
                await s.execute(text(f"DELETE FROM {t} WHERE user_id IN ({where})"), {"k": k})
            await s.execute(text("DELETE FROM users WHERE email = :k OR apple_sub = :k"), {"k": k})


@pytest_asyncio.fixture(loop_scope="session")
async def db(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(get_settings(), "apple_client_ids", AUD)
    monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", lambda _t: _JWK)
    sender = _Sender()
    monkeypatch.setattr(auth_routes, "get_email_sender", lambda: sender)
    return sender


async def test_a_verified_new_address_makes_an_account_welcomed_once(db):
    email, sub = _email(), _sub()
    try:
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True))
            assert r.status_code == 200, r.text
            assert "set-cookie" not in r.headers and r.headers["cache-control"] == "private, no-store"
            assert r.json()["email"] == email and r.json()["needs_profile"] is True
            me = await c.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
            assert me.status_code == 200
            assert (await _row(sub)).apple_sub == sub, "the first sign-in stores the Apple id"
            assert (await _post(c, _token(sub=sub, email=email, email_verified=True))).status_code == 200
        row = await _row(sub)
        assert (row.email, row.apple_sub, row.sessions) == (email, sub, 1)
        assert [(m.to, m.subject) for m in db.sent] == [(email, "Your Prism account")]
    finally:
        await _cleanup(email, sub)


async def test_a_browser_gets_the_cookie_and_no_token(db):
    email, sub = _email(), _sub()
    try:
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True), headers={"Origin": OURS})
        assert r.status_code == 200, r.text
        cookie = r.headers["set-cookie"].lower()
        assert "prism_session=" in cookie and "httponly" in cookie and "samesite=lax" in cookie
        assert "secure" in cookie and "path=/" in cookie and "token" not in r.json()
        assert r.headers["cache-control"] == "private, no-store"
    finally:
        await _cleanup(email, sub)


@pytest.mark.parametrize("private", [None, False, "false", "FALSE"])
@pytest.mark.parametrize("verified", [True, "true"])
async def test_a_verified_address_joins_its_existing_account(db, verified, private):
    email, sub = _email(), _sub()
    try:
        user_id = await _account(email)
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=f"  {email.upper()} ", email_verified=verified,
                                      is_private_email=private))
        assert r.status_code == 200, r.text
        assert r.json()["user_id"] == str(user_id)
        assert (await _row(sub)).id == user_id
        assert db.sent == [], "not a new account"
    finally:
        await _cleanup(email, sub)


@pytest.mark.parametrize("verified", [None, False, "false", "True", 1])
async def test_an_unverified_address_never_claims_an_account(db, verified):
    email, sub = _email(), _sub()
    try:
        await _account(email)
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=verified))
        assert (r.status_code, r.json()["detail"]) == (403, REFUSED)
        row = await _row(email=email)
        assert (row.apple_sub, row.sessions) == (None, 0)
        assert "set-cookie" not in r.headers
    finally:
        await _cleanup(email, sub)


@pytest.mark.parametrize(("domain", "private"), [
    ("example.com", True), ("example.com", "true"), ("example.com", "True"), ("example.com", 1),
    ("example.com", "yes"), ("privaterelay.appleid.com", None),
    ("PrivateRelay.AppleID.com", None),
])
async def test_a_relay_address_never_joins_an_account_holding_it(db, domain, private):
    email, sub = _email(domain), _sub()
    try:
        await _account(email)
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True, is_private_email=private))
        assert (r.status_code, r.json()["detail"]) == (403, REFUSED)
        assert (await _row(email=email.lower())).apple_sub is None
        assert await _row(sub) is None
    finally:
        await _cleanup(email.lower(), sub)


async def test_a_fresh_relay_address_makes_its_own_account(db):
    email, sub = _email("privaterelay.appleid.com"), _sub()
    try:
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified="true", is_private_email="true"))
        assert r.status_code == 200, r.text
        assert (await _row(sub)).email == email
    finally:
        await _cleanup(email, sub)


async def test_an_account_holding_another_apple_id_is_not_re_pointed(db):
    email, sub, theirs = _email(), _sub(), _sub()
    try:
        await _account(email, theirs)
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True))
        assert (r.status_code, r.json()["detail"]) == (403, REFUSED)
        assert (await _row(email=email)).apple_sub == theirs
        assert await _row(sub) is None
    finally:
        await _cleanup(email, sub)


async def test_a_later_sign_in_by_sub_needs_no_email(db):
    email, sub = _email(), _sub()
    try:
        user_id = await _account(email, sub)
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=None))
        assert r.status_code == 200, r.text
        assert r.json()["user_id"] == str(user_id) and r.json()["email"] == email
    finally:
        await _cleanup(email, sub)


@pytest.mark.parametrize("email", [None, "", "   "])
async def test_no_email_and_an_unknown_sub_is_refused_and_makes_nothing(db, email):
    sub = _sub()
    try:
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True))
        assert (r.status_code, r.json()["detail"]) == (403, REFUSED)
        assert await _row(sub) is None
    finally:
        await _cleanup(sub)


async def test_a_bad_token_is_401_and_apple_away_is_503(db, monkeypatch):
    async with _client() as c:
        bad = await _post(c, _token(sub=_sub(), email=_email(), email_verified=True, aud="com.someone.else"))
        assert (bad.status_code, bad.json()["detail"]) == (401, "invalid Apple sign-in")
        numeric = await _post(c, _token(sub=12345, email=_email(), email_verified=True))
        assert (numeric.status_code, numeric.json()["detail"]) == (401, "invalid Apple sign-in")

        def down(_t):
            raise jwt.PyJWKClientConnectionError("connection refused")

        monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", down)
        away = await _post(c, _token(sub=_sub(), email=_email(), email_verified=True))
    assert away.status_code == 503
    assert away.headers["cache-control"] == "private, no-store"


async def test_a_connection_gets_thirty_tries_an_hour_apart_from_the_code_budget(db, monkeypatch):
    calls = []

    async def _refuse(id_token, nonce):
        calls.append(id_token)
        raise auth.AppleTokenInvalid("token rejected")

    monkeypatch.setattr(auth, "verify_apple_id_token", _refuse)
    address = _address()
    async with _client() as c:
        codes = [(await _post(c, "x", address=address)).status_code for _ in range(31)]
        code_try = await c.post("/api/v1/auth/verify-code", json={"email": _email(), "code": "123456"},
                                headers={"x-forwarded-for": address})
    assert codes == [401] * 30 + [429]
    assert len(calls) == 30, "the 31st never reaches Apple"
    assert code_try.status_code == 401, "Apple tries do not spend the code-guess budget"


async def test_a_malformed_body_is_refused_by_validation(db):
    async with _client() as c:
        for body in ({"id_token": "x" * 4097, "nonce": NONCE}, {"id_token": "x", "nonce": "short"},
                     {"id_token": "x", "nonce": "n" * 129}, {"nonce": NONCE}):
            r = await c.post("/api/v1/auth/apple", json=body, headers={"x-forwarded-for": _address()})
            assert r.status_code == 422, body


async def test_a_token_is_accepted_once(db):
    email, sub = _email(), _sub()
    token = _token(sub=sub, email=email, email_verified=True)
    try:
        async with _client() as c:
            assert (await _post(c, token)).status_code == 200
            again = await _post(c, token)
        assert (again.status_code, again.json()["detail"]) == (401, "invalid Apple sign-in")
        assert (await _row(sub)).sessions == 1
    finally:
        await _cleanup(email, sub)


async def test_a_re_encoded_copy_of_a_used_token_is_refused(db):
    email, sub = _email(), _sub()
    token = _token(sub=sub, email=email, email_verified=True)
    try:
        async with _client() as c:
            assert (await _post(c, token)).status_code == 200
            again = await _post(c, token + "==")  # PyJWT still decodes it: same claims, other bytes
        assert (again.status_code, again.json()["detail"]) == (401, "invalid Apple sign-in")
        assert (await _row(sub)).sessions == 1
    finally:
        await _cleanup(email, sub)


async def test_a_refused_token_is_not_spent(db):
    email, sub = _email(), _sub()
    token = _token(sub=sub, email=None)
    try:
        async with _client() as c:
            assert (await _post(c, token)).status_code == 403
            await _account(email, sub)  # the reader links Apple some other way meanwhile
            r = await _post(c, token)
        assert r.status_code == 200, r.text
    finally:
        await _cleanup(email, sub)


async def test_with_redis_down_a_good_token_still_signs_in(db, monkeypatch):
    def _down():
        raise ConnectionError("redis away")

    monkeypatch.setattr(auth_routes, "get_redis", _down)
    email, sub = _email(), _sub()
    try:
        async with _client() as c:
            r = await _post(c, _token(sub=sub, email=email, email_verified=True))
        assert r.status_code == 200, r.text
    finally:
        await _cleanup(email, sub)


async def test_an_apple_id_taken_by_another_account_meanwhile_is_not_an_error(db, monkeypatch):
    # The race made deterministic: sub S joins X; a sign-in for S with Y's address
    # missed S in its first lookup (as if X's join committed just after it), so its
    # UPDATE on Y hits the unique apple_sub. It must land in X and leave Y alone.
    x, y, sub = _email(), _email(), _sub()
    try:
        x_id = await _account(x)
        await _account(y)
        async with session_scope() as s:
            assert await auth.account_for_apple(s, {"sub": sub, "email": x, "email_verified": True}) == (x_id, False)
        real, missed = auth._user_by_apple_sub, []

        async def _miss_once(session, s):
            if not missed:
                missed.append(s)
                return None
            return await real(session, s)

        monkeypatch.setattr(auth, "_user_by_apple_sub", _miss_once)
        async with session_scope() as s:
            assert await auth.account_for_apple(s, {"sub": sub, "email": y, "email_verified": True}) == (x_id, False)
        assert (await _row(email=y)).apple_sub is None
    finally:
        await _cleanup(x, y, sub)


async def test_two_first_sign_ins_at_once_smoke(db):
    # A smoke test: two real sessions usually overlap, but nothing forces the
    # conflict path; the test above does.
    email, sub = _email(), _sub()
    claims = {"sub": sub, "email": email, "email_verified": True}

    async def _one():
        async with session_scope() as s:
            return await auth.account_for_apple(s, claims)

    try:
        results = await asyncio.gather(_one(), _one())
        assert {r[0] for r in results} == {(await _row(sub)).id}
        assert sorted(r[1] for r in results) == [False, True]
    finally:
        await _cleanup(email, sub)
