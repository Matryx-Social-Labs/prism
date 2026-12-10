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

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common.config import get_settings


class RateLimited(Exception):
    """A magic link was requested for this email inside the cooldown window."""


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def request_magic_link(session: AsyncSession, email: str) -> str:
    """Create a single-use magic token for `email`; return the RAW token (the
    caller emails it). Email-only: the sign-up profile (name/profession/languages)
    is collected AFTER the link is verified (see set_profile), so this transactional
    link needs nothing but an email and creates no account. Raises RateLimited if
    one was requested too recently."""
    settings = get_settings()
    email = email.strip().lower()
    recent = (
        await session.execute(
            text(
                "SELECT 1 FROM auth_tokens WHERE email = :e "
                "AND created_at > now() - make_interval(secs => :cd) LIMIT 1"
            ),
            {"e": email, "cd": settings.prism_magic_request_cooldown_s},
        )
    ).scalar_one_or_none()
    if recent is not None:
        raise RateLimited(email)
    raw = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(minutes=settings.prism_magic_token_ttl_min)
    await session.execute(
        text(
            "INSERT INTO auth_tokens (id, email, token_hash, expires_at) "
            "VALUES (gen_random_uuid(), :e, :h, :exp)"
        ),
        {"e": email, "h": _hash(raw), "exp": expires},
    )
    return raw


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
