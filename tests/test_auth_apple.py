"""Sign in with Apple: the ID token is checked against Apple's signing key (RS256
only), OUR audience, Apple's issuer, a fresh iat and the nonce the client hashed.
The JWKS fetch is stubbed: a local RSA key stands in for Apple's."""
import base64
import hashlib
import hmac
import json
import time

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

import common.auth as auth
from common.config import get_settings

pytestmark = pytest.mark.asyncio(loop_scope="session")

AUD = "news.readprism.app"
NONCE = "raw-nonce-from-the-client"
KID = "test-kid"
_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_JWK = jwt.PyJWK(jwt.algorithms.RSAAlgorithm.to_jwk(_KEY.public_key(), as_dict=True) | {"kid": KID, "alg": "RS256"})


def _claims(**over):
    now = int(time.time())
    base = {
        "iss": auth.APPLE_ISS,
        "aud": AUD,
        "sub": "001234.abcdef.0001",
        "iat": now,
        "exp": now + 600,
        "nonce": hashlib.sha256(NONCE.encode()).hexdigest(),
        "email": "reader@privaterelay.appleid.com",
    }
    return {k: v for k, v in (base | over).items() if v is not None}


def _token(key=_KEY, **over):
    return jwt.encode(_claims(**over), key, algorithm="RS256", headers={"kid": KID})


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


@pytest.fixture(autouse=True)
def _apple(monkeypatch):
    monkeypatch.setattr(get_settings(), "apple_client_ids", AUD)
    monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", lambda _t: _JWK)


async def test_a_good_token_returns_its_claims():
    claims = await auth.verify_apple_id_token(_token(), NONCE)
    assert claims["sub"] == "001234.abcdef.0001" and claims["aud"] == AUD


async def test_a_token_for_another_app_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(aud="com.someone.else"), NONCE)


async def test_a_token_from_another_issuer_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(iss="https://evil.example"), NONCE)


async def test_an_expired_token_is_refused():
    now = int(time.time())
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(iat=now - 400, exp=now - 120), NONCE)


async def test_an_old_token_with_a_live_exp_is_refused():
    now = int(time.time())
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(iat=now - auth.APPLE_TOKEN_MAX_AGE_S - 120, exp=now + 300), NONCE)


async def test_a_token_hmac_signed_with_the_public_key_is_refused():
    pem = _KEY.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    signing_input = f"{_b64(json.dumps({'alg': 'HS256', 'typ': 'JWT', 'kid': KID}).encode())}.{_b64(json.dumps(_claims()).encode())}"
    forged = f"{signing_input}.{_b64(hmac.new(pem, signing_input.encode(), hashlib.sha256).digest())}"
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(forged, NONCE)


async def test_an_unsigned_token_is_refused():
    unsigned = jwt.encode(_claims(), None, algorithm="none", headers={"kid": KID})
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(unsigned, NONCE)


async def test_a_token_signed_by_another_key_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(key=_OTHER_KEY), NONCE)


async def test_an_iat_in_the_future_beyond_the_leeway_is_refused():
    now = int(time.time())
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(iat=now + auth.APPLE_LEEWAY_S + 120, exp=now + 900), NONCE)


@pytest.mark.parametrize("aud", [[AUD], [AUD, "com.someone.else"]])
async def test_an_aud_list_is_refused_even_holding_our_id(aud):
    # PyJWT accepts a list that intersects ours, another app's id included; Apple sends one string.
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(aud=aud), NONCE)


async def test_a_nonce_mismatch_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(), "another-nonce")


async def test_a_token_without_a_nonce_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(nonce=None), NONCE)


async def test_a_non_ascii_nonce_claim_is_refused_not_crashed():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(nonce="é"), NONCE)


async def test_an_empty_subject_is_refused():
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(sub=""), NONCE)


async def test_no_configured_audience_refuses_a_good_token_without_asking_apple(monkeypatch):
    fetched = []
    monkeypatch.setattr(get_settings(), "apple_client_ids", " , ")
    monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", lambda t: fetched.append(t) or _JWK)
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(), NONCE)
    assert fetched == []


async def test_any_of_two_configured_ids_is_accepted(monkeypatch):
    monkeypatch.setattr(get_settings(), "apple_client_ids", f"{AUD}, news.readprism.web")
    assert (await auth.verify_apple_id_token(_token(), NONCE))["aud"] == AUD
    assert (await auth.verify_apple_id_token(_token(aud="news.readprism.web"), NONCE))["aud"] == "news.readprism.web"


async def test_apple_unreachable_is_unavailable_not_invalid(monkeypatch):
    def down(_t):
        raise jwt.PyJWKClientConnectionError("connection refused")

    monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", down)
    with pytest.raises(auth.AppleUnavailable):
        await auth.verify_apple_id_token(_token(), NONCE)


async def test_an_unknown_kid_is_invalid(monkeypatch):
    def unknown(_t):
        raise jwt.PyJWKClientError("Unable to find a signing key that matches")

    monkeypatch.setattr(auth._apple_jwks, "get_signing_key_from_jwt", unknown)
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token(_token(), NONCE)


async def test_a_malformed_token_is_invalid(monkeypatch):
    monkeypatch.undo()  # the real client: a token that is not a JWT fails before any fetch
    monkeypatch.setattr(get_settings(), "apple_client_ids", AUD)
    with pytest.raises(auth.AppleTokenInvalid):
        await auth.verify_apple_id_token("not-a-jwt", NONCE)
