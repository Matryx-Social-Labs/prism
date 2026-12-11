"""Magic-link auth logic (N3-compliant), independent of FastAPI so it can be
unit-tested directly.

Discipline (eng-review N3):
- Tokens are random (`secrets.token_urlsafe`) and stored only as SHA-256 hashes —
  the raw value lives only in the emailed link and the client's Authorization header.
- Magic tokens are single-use (`consumed_at`) and time-limited.
- Requests are rate-limited per email.
- Sessions are random tokens presented as a Bearer header or an HttpOnly SameSite=Lax
  cookie (cookie writes are origin-checked in api/deps.py), revocable by row delete.
"""

import asyncio
import hashlib
import hmac
import secrets
import time
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from common.config import get_settings


class RateLimited(Exception):
    """A magic link was requested for this email inside the cooldown window."""


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# Requests (link + code) per email per hour, beside the 30 s cooldown: the cooldown
# alone lets anyone send 120 emails an hour at a victim. Loose on purpose — a cap is
# also a way to lock the owner out for the rest of the hour.
CODE_SENDS_PER_HOUR = 10
# Guesses at one code, and at all of one email's codes in the last hour and day (a
# new request resets neither: its rows stay counted).
CODE_ATTEMPTS_PER_CODE = 5
CODE_ATTEMPTS_PER_HOUR = 10
CODE_ATTEMPTS_PER_DAY = 20


def _code_hash(email: str, code: str) -> str:
    """HMAC keyed with the server secret, so a leaked table cannot be brute-forced
    offline (10**6 codes); rotating the secret kills codes that live minutes."""
    key = get_settings().prism_admin_token.encode()
    return hmac.new(key, f"signin-code:{email}:{code}".encode(), hashlib.sha256).hexdigest()


async def request_magic_link(session: AsyncSession, email: str, code: str | None = None) -> str:
    """Create a single-use magic token for `email`; return the RAW token (the
    caller emails it, with `code` when given: link and code share the row, so
    spending either spends both). Email-only: the sign-up profile (name/profession/languages)
    is collected AFTER the link is verified (see set_profile), so this transactional
    link needs nothing but an email and creates no account. Raises RateLimited if
    one was requested too recently, or CODE_SENDS_PER_HOUR times in the last hour."""
    settings = get_settings()
    email = email.strip().lower()
    # verify_code's per-email lock: concurrent requests would otherwise all count the
    # same rows and all insert. Held until the caller's transaction ends (across the
    # send); a request that finds it held is turned away, not queued on a connection.
    if not (
        await session.execute(text("SELECT pg_try_advisory_xact_lock(hashtextextended(:e, 0))"), {"e": email})
    ).scalar_one():
        raise RateLimited(email)
    limited = (
        await session.execute(
            text(
                "SELECT count(*) FILTER (WHERE created_at > now() - make_interval(secs => :cd)) > 0 "
                "OR count(*) >= :cap FROM auth_tokens "
                "WHERE email = :e AND created_at > now() - interval '1 hour'"
            ),
            {"e": email, "cd": settings.prism_magic_request_cooldown_s, "cap": CODE_SENDS_PER_HOUR},
        )
    ).scalar_one()
    if limited:
        raise RateLimited(email)
    raw = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(minutes=settings.prism_magic_token_ttl_min)
    await session.execute(
        text(
            "INSERT INTO auth_tokens (id, email, token_hash, expires_at, code_hash) "
            "VALUES (gen_random_uuid(), :e, :h, :exp, :c)"
        ),
        {"e": email, "h": _hash(raw), "exp": expires, "c": None if code is None else _code_hash(email, code)},
    )
    return raw


async def verify_code(session: AsyncSession, email: str, code: str) -> str | None:
    """Spend the emailed code once; the email it was issued to (as consume_magic_token
    returns), or None for every failure alike: unknown email, wrong, used, expired,
    superseded or exhausted code.

    Only the email's NEWEST row is ever checked, so a new request kills earlier codes
    with no write. Each guess spends an attempt on that row before the compare, under
    a per-email advisory lock, so concurrent guesses cannot overrun the caps. The link
    path never reads `attempts`: an exhausted code leaves the link usable.

    Every None COMMITS the caller's transaction before returning, because
    the route answers it with a 401 and get_db rolls back on any exception, which would
    refund the attempt. The transaction-local statement_timeout (get_db's SET LOCAL)
    is put back afterwards; callers must not rely on anything else surviving a None."""
    email = email.strip().lower()
    prev_timeout = (
        await session.execute(
            text("SELECT current_setting('statement_timeout') FROM pg_advisory_xact_lock(hashtextextended(:e, 0))"),
            {"e": email},
        )
    ).scalar_one()
    row = (
        await session.execute(
            text(
                "UPDATE auth_tokens SET attempts = attempts + 1 "
                "WHERE id = (SELECT id FROM auth_tokens WHERE email = :e ORDER BY created_at DESC LIMIT 1) "
                "AND code_hash IS NOT NULL AND consumed_at IS NULL AND expires_at > now() "
                "AND attempts < :per_code "
                "AND (SELECT coalesce(sum(attempts), 0) FROM auth_tokens "
                "     WHERE email = :e AND created_at > now() - interval '1 hour') < :per_hour "
                "AND (SELECT coalesce(sum(attempts), 0) FROM auth_tokens "
                "     WHERE email = :e AND created_at > now() - interval '1 day') < :per_day "
                "RETURNING id, code_hash"
            ),
            {
                "e": email,
                "per_code": CODE_ATTEMPTS_PER_CODE,
                "per_hour": CODE_ATTEMPTS_PER_HOUR,
                "per_day": CODE_ATTEMPTS_PER_DAY,
            },
        )
    ).one_or_none()
    signed_in = None
    if row is not None and hmac.compare_digest(row.code_hash, _code_hash(email, code)):
        signed_in = (
            await session.execute(
                text(
                    "UPDATE auth_tokens SET consumed_at = now() WHERE id = :i AND consumed_at IS NULL "
                    "RETURNING email"
                ),
                {"i": row.id},
            )
        ).scalar_one_or_none()
    if signed_in is not None:
        return signed_in
    await session.commit()
    await session.execute(text("SELECT set_config('statement_timeout', :v, true)"), {"v": prev_timeout})
    return None


async def verify_and_consume(session: AsyncSession, raw_token: str) -> UUID | None:
    """Consume a magic token (single-use) and return the authenticated user id,
    creating the user on first sign-in. Returns
    None if the token is unknown, expired, or already consumed.

    The UPDATE ... WHERE consumed_at IS NULL ... RETURNING makes consumption
    atomic — a token replayed concurrently is spent exactly once.
    """
    email = await consume_magic_token(session, raw_token)
    if email is None:
        return None
    return await user_for_verified_email(session, email)


async def consume_magic_token(session: AsyncSession, raw_token: str) -> str | None:
    """Spend a magic token once; the email it was issued to, or None."""
    return (
        await session.execute(
            text(
                "UPDATE auth_tokens SET consumed_at = now() "
                "WHERE token_hash = :h AND consumed_at IS NULL AND expires_at > now() "
                "RETURNING email"
            ),
            {"h": _hash(raw_token)},
        )
    ).scalar_one_or_none()


async def user_for_verified_email(session: AsyncSession, email: str) -> UUID:
    return (await account_for_verified_email(session, email))[0]


async def account_for_verified_email(session: AsyncSession, email: str) -> tuple[UUID, bool]:
    """The account for an email some identity provider has VERIFIED — a consumed
    magic link, or a Google ID token with email_verified — and whether this call
    created it. Creates it on first sign-in (no unverified/junk rows);
    a Google sign-in on an address that already has a magic-link account lands
    in the same account, since the verified email is the identity."""
    email = email.strip().lower()
    user_id = (
        await session.execute(
            text(
                "INSERT INTO users (id, email) VALUES (gen_random_uuid(), :e) "
                "ON CONFLICT (email) DO NOTHING RETURNING id"
            ),
            {"e": email},
        )
    ).scalar_one_or_none()
    if user_id is not None:
        return user_id, True
    existing = (await session.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email})).scalar_one()
    return existing, False


GOOGLE_TOKENINFO = "https://oauth2.googleapis.com/tokeninfo"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleTokenInvalid(ValueError):
    pass


async def verify_google_id_token(credential: str) -> str:
    """Google Identity Services hands the browser a signed ID token; the browser
    hands it to us. Google's tokeninfo endpoint checks the signature and expiry
    (no JWKS/crypto dependency here — sign-ins are rare); we check it was minted
    for OUR client id, by Google, for a verified email. Returns the email."""
    import httpx

    audiences = get_settings().google_audiences
    if not audiences:
        raise GoogleTokenInvalid("google sign-in is not configured")
    async with httpx.AsyncClient(timeout=8.0) as http:
        r = await http.get(GOOGLE_TOKENINFO, params={"id_token": credential})
    if r.status_code != 200:
        raise GoogleTokenInvalid("token rejected by google")
    claims = r.json()
    if claims.get("aud") not in audiences:
        raise GoogleTokenInvalid("token was not issued for this app")
    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleTokenInvalid("unexpected issuer")
    if str(claims.get("email_verified")).lower() != "true" or not claims.get("email"):
        raise GoogleTokenInvalid("email not verified")
    return str(claims["email"])


async def verify_google_access_token(access_token: str) -> str:
    """The OAuth token flow: our OWN button (Google's rendered button refuses
    clicks when it is not visibly its own, so it cannot wear our style) asks
    Google for an access token with the openid+email scopes; we ask tokeninfo
    whose it is. `aud` must be our client id — an access token minted for some
    other app must never sign a reader in here (token substitution). Returns
    the email."""
    import httpx

    audiences = get_settings().google_audiences
    if not audiences:
        raise GoogleTokenInvalid("google sign-in is not configured")
    async with httpx.AsyncClient(timeout=8.0) as http:
        r = await http.get(GOOGLE_TOKENINFO, params={"access_token": access_token})
    if r.status_code != 200:
        raise GoogleTokenInvalid("token rejected by google")
    info = r.json()
    if info.get("aud") not in audiences and info.get("azp") not in audiences:
        raise GoogleTokenInvalid("token was not issued for this app")
    if str(info.get("email_verified")).lower() != "true" or not info.get("email"):
        raise GoogleTokenInvalid("email not verified")
    if int(info.get("expires_in") or 0) <= 0:
        raise GoogleTokenInvalid("token expired")
    return str(info["email"])


APPLE_ISS = "https://appleid.apple.com"
APPLE_JWKS = "https://appleid.apple.com/auth/keys"
APPLE_TOKEN_MAX_AGE_S = 600
APPLE_LEEWAY_S = 60
# Apple's keys, cached per kid; an unknown kid refetches the set. The route's
# per-connection limit (api/routes/auth.py) caps how often one caller can force that.
_apple_jwks = jwt.PyJWKClient(APPLE_JWKS, cache_keys=True, timeout=5)


class AppleTokenInvalid(ValueError):
    pass


class AppleUnavailable(Exception):
    """Apple's key set could not be fetched: a retry may work, the token may be fine."""


async def verify_apple_id_token(id_token: str, nonce: str) -> dict:
    """Sign in with Apple hands the app a signed ID token; the app hands it to us
    with the raw nonce it hashed into the request. We check the RS256 signature
    against Apple's published key, OUR audience, Apple's issuer, expiry, a fresh
    iat, and that the token carries sha256(nonce) (replay). Returns the claims."""
    audiences = get_settings().apple_audiences
    if not audiences:
        raise AppleTokenInvalid("apple sign-in is not configured")
    try:
        key = await asyncio.to_thread(_apple_jwks.get_signing_key_from_jwt, id_token)
        claims = jwt.decode(
            id_token,
            key.key,
            algorithms=["RS256"],
            audience=list(audiences),
            issuer=APPLE_ISS,
            leeway=APPLE_LEEWAY_S,
            options={"require": ["exp", "iat", "sub", "nonce"]},
        )
    except jwt.PyJWKClientConnectionError as e:
        raise AppleUnavailable("apple keys unreachable") from e
    except jwt.PyJWTError as e:
        raise AppleTokenInvalid("token rejected") from e
    if time.time() - int(claims["iat"]) > APPLE_TOKEN_MAX_AGE_S + APPLE_LEEWAY_S:
        raise AppleTokenInvalid("token too old")
    if not isinstance(claims.get("aud"), str):  # PyJWT passes a list holding ours beside another app's
        raise AppleTokenInvalid("audience is not one string")
    if not isinstance(claims["sub"], str) or not claims["sub"]:
        raise AppleTokenInvalid("no subject")
    expected = hashlib.sha256(nonce.encode()).hexdigest()
    if not hmac.compare_digest(str(claims["nonce"]).encode(), expected.encode()):
        raise AppleTokenInvalid("nonce mismatch")
    return claims


APPLE_RELAY_DOMAIN = "@privaterelay.appleid.com"


class AppleRefused(Exception):
    """No account this Apple id may sign in to: no verified address in the token, or
    the address belongs to an account it must not join (relay, or another Apple id)."""


def _apple_true(value: object) -> bool:
    # Apple sends these claims as a boolean or as the string "true"/"false".
    return value is True or value == "true"


def _apple_relay(value: object) -> bool:
    # Fails closed: anything but absent, False or "false" counts as a relay address.
    return not (value is None or value is False or str(value).lower() == "false")


async def _user_by_apple_sub(session: AsyncSession, sub: str) -> UUID | None:
    return (await session.execute(text("SELECT id FROM users WHERE apple_sub = :s"), {"s": sub})).scalar_one_or_none()


async def account_for_apple(session: AsyncSession, claims: dict) -> tuple[UUID, bool]:
    """The account for verified Apple claims, and whether this call created it.
    Apple's `sub` first (a later sign-in may carry no email); then a first sign-in
    joins the account holding its VERIFIED, non-relay address if that account has no
    Apple id yet; else it makes its own account. Never re-points an Apple id, never
    merges a relay address, never reads the name. Raises AppleRefused."""
    sub = claims["sub"]
    if (user_id := await _user_by_apple_sub(session, sub)) is not None:
        return user_id, False
    email = str(claims.get("email") or "").strip().lower()
    if not email or not _apple_true(claims.get("email_verified")):
        raise AppleRefused
    relay = _apple_relay(claims.get("is_private_email")) or email.endswith(APPLE_RELAY_DOMAIN)
    if not relay:
        try:
            async with session.begin_nested():  # another account took this sub meanwhile: no 500
                user_id = (await session.execute(
                    text("UPDATE users SET apple_sub = :s WHERE email = :e AND apple_sub IS NULL RETURNING id"),
                    {"s": sub, "e": email},
                )).scalar_one_or_none()
        except IntegrityError:
            user_id = None
        if user_id is not None:
            return user_id, False
    user_id = (await session.execute(
        text("INSERT INTO users (id, email, apple_sub) VALUES (gen_random_uuid(), :e, :s) "
             "ON CONFLICT DO NOTHING RETURNING id"),
        {"e": email, "s": sub},
    )).scalar_one_or_none()
    if user_id is not None:
        return user_id, True
    if (user_id := await _user_by_apple_sub(session, sub)) is not None:  # two first sign-ins at once
        return user_id, False
    raise AppleRefused


async def profile_complete(session: AsyncSession, user_id: UUID) -> bool:
    """A profile is complete once the reader has picked a profession (the gate the
    onboarding step fills). Drives the `needs_profile` flag returned on verify."""
    profession = (
        await session.execute(
            text("SELECT profession FROM users WHERE id = :i"), {"i": str(user_id)}
        )
    ).scalar_one_or_none()
    return profession is not None


async def set_profile(
    session: AsyncSession,
    user_id: UUID,
    *,
    name: str,
    profession: str,
    state: str | None,
    languages: list[str],
) -> None:
    """Persist the onboarding profile + stamp consent. Consent is recorded here
    (not at the email step) because that's where the reader agrees to the terms."""
    await session.execute(
        text(
            "UPDATE users SET name = :n, profession = :p, state = :s, "
            "languages = CAST(:langs AS text[]), consented_at = now() WHERE id = :i"
        ),
        {"n": name, "p": profession, "s": state, "langs": languages, "i": str(user_id)},
    )


# A session is touched (last_seen_at, and a device session's sliding expiry) at
# most once an hour, so an ordinary request reads and does not write.
SESSION_TOUCH_S = 3600


@dataclass(frozen=True)
class Device:
    """The native app install a session is issued to. `id` is a label the client
    chose: it only ever matches within one user's own sessions."""

    id: str
    platform: str | None
    app_version: str | None


async def create_session(session: AsyncSession, user_id: UUID, device: Device | None = None) -> str:
    """Issue a session token; store only its hash. Returns the raw token. With a
    device, the user's earlier session on that device is replaced (one per install)."""
    raw = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(days=get_settings().prism_session_ttl_days)
    if device is not None:
        await session.execute(
            text("DELETE FROM sessions WHERE user_id = :uid AND device_id = :d"),
            {"uid": str(user_id), "d": device.id},
        )
    await session.execute(
        text(
            "INSERT INTO sessions (id, user_id, token_hash, expires_at, device_id, platform, app_version, "
            "last_seen_at) VALUES (gen_random_uuid(), :uid, :h, :exp, :d, :p, :v, now())"
        ),
        {
            "uid": str(user_id), "h": _hash(raw), "exp": expires,
            "d": device and device.id, "p": device and device.platform, "v": device and device.app_version,
        },
    )
    return raw


async def revoke_session(session: AsyncSession, bearer: str) -> bool:
    """Sign out: the row for this bearer is gone, so the token is dead at once
    rather than at its 30-day expiry. True if there was a session to revoke."""
    result = await session.execute(text("DELETE FROM sessions WHERE token_hash = :h"), {"h": _hash(bearer)})
    return result.rowcount > 0


async def resolve_session(session: AsyncSession, bearer: str) -> UUID | None:
    """Return the user id for a valid, unexpired session token, else None.

    Within SESSION_TOUCH_S of the last touch this is a plain read: no row lock, no
    write. Once the interval has passed, the same statement locks and touches the
    row: last_seen_at for every session, and a device session's expiry slides to
    now + ttl (a web cookie session keeps its fixed expiry). Only a still-live row
    is locked, so an expired or concurrently deleted session is never revived, and
    a row another request is touching is skipped rather than waited on. That lock
    and write are held until the caller's transaction commits (get_db commits on
    success), so a request takes them at most once an hour per session. A revoke
    from another device can therefore wait behind one slow request (a streaming
    answer, say) at most once an hour per session; the touch is not committed early
    because get_db sets per-transaction settings."""
    return (
        await session.execute(
            text(
                "WITH touched AS ("
                " UPDATE sessions SET last_seen_at = now(),"
                " expires_at = CASE WHEN device_id IS NOT NULL"
                " THEN now() + make_interval(days => :ttl) ELSE expires_at END"
                " WHERE id IN (SELECT id FROM sessions WHERE token_hash = :h AND expires_at > now()"
                " AND (last_seen_at IS NULL OR last_seen_at < now() - make_interval(secs => :touch))"
                " FOR UPDATE SKIP LOCKED)"
                ") SELECT user_id FROM sessions WHERE token_hash = :h AND expires_at > now()"
            ),
            {"h": _hash(bearer), "ttl": get_settings().prism_session_ttl_days, "touch": SESSION_TOUCH_S},
        )
    ).scalar_one_or_none()


async def list_sessions(session: AsyncSession, user_id: UUID, bearer: str) -> list[dict]:
    """The user's live sessions, newest first; `current` marks the one presenting `bearer`."""
    result = await session.execute(
        text(
            "SELECT id, platform, app_version, last_seen_at, created_at, token_hash = :h AS current "
            "FROM sessions WHERE user_id = :u AND expires_at > now() ORDER BY created_at DESC"
        ),
        {"u": str(user_id), "h": _hash(bearer)},
    )
    return [dict(row) for row in result.mappings()]


async def revoke_session_id(session: AsyncSession, user_id: UUID, session_id: UUID) -> bool:
    """Sign one of the user's own sessions out. False when no such session is theirs."""
    result = await session.execute(
        text("DELETE FROM sessions WHERE id = :sid AND user_id = :u"), {"sid": str(session_id), "u": str(user_id)}
    )
    return result.rowcount > 0


async def revoke_other_sessions(session: AsyncSession, user_id: UUID, bearer: str) -> int:
    """Sign out everywhere but here: delete the user's sessions other than `bearer`'s."""
    result = await session.execute(
        text("DELETE FROM sessions WHERE user_id = :u AND token_hash <> :h"), {"u": str(user_id), "h": _hash(bearer)}
    )
    return result.rowcount
