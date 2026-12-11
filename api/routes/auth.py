"""Auth routes: request a magic link, verify it for a bearer session, whoami.

The email delivery backend is pluggable (common/email.py) and defaults to a
console sender, so the flow works end-to-end in dev with no provider configured.
"""

import hashlib
import re
import secrets
from datetime import UTC, datetime
from typing import Literal
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import (
    clear_session_cookie,
    client_ip,
    get_current_user,
    session_token,
    set_session_cookie,
)
from api.schemas import Absent
from common import auth, share_links, usage
from common.billing import plan_for
from common.config import get_settings
from common.db import get_db
from common.email import get_email_sender
from common.email_templates import magic_link_email, welcome_email
from common.languages import DEFAULT_LANGUAGES, is_valid_language, offered
from common.logging import get_logger
from common.professions import grouped, is_valid_profession
from common.stream import get_redis

router = APIRouter()
logger = get_logger(__name__)
PRIVATE = "private, no-store"
# Code guesses one connection may make an hour, across every address: the database
# caps guesses per email, this stops one script spraying one guess at many emails.
CODE_TRIES_PER_IP_PER_HOUR = 30
ONE_HOUR_S = 3600


async def _welcome(email: str) -> None:
    """The new account's one welcome, after the response: a dropped email is
    logged, never a failed sign-in."""
    text_body, html = welcome_email(to=email)
    try:
        await get_email_sender().send(to=email, subject="Your Prism account", body=text_body, html=html)
    except Exception:
        logger.exception("welcome_email_failed")


class MagicLinkRequest(BaseModel):
    email: str  # email-only — the profile is collected after verify (see set_profile)
    # Where the reader was going when a gate sent them to sign in (a same-site
    # path); the link carries it so the tab the email opens can finish the trip.
    next: str | None = None
    # The founder link this visit came by (common/share_links), carried in the
    # email link so the tab it opens can say so when the account is made.
    link: str | None = None


def safe_next(value: str | None) -> str | None:
    """A same-site path or nothing: never an open redirect off readprism.news."""
    # "/\\host" is protocol-relative to a browser, as "//host" is; and a URL
    # parser strips tab, CR and LF anywhere, so "/\t/host" becomes "//host".
    if not value or len(value) > 500 or not re.fullmatch(r"/(?![/\\])[^\x00-\x1f\x7f]*", value):
        return None
    return value


class DeviceIn(BaseModel):
    """The native app install signing in (common/auth.Device)."""

    id: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9._-]+$")
    platform: Literal["ios", "android"]
    app_version: str | None = Field(default=None, max_length=32, pattern=r"^[A-Za-z0-9.+-]+$")


class VerifyRequest(BaseModel):
    token: str
    link: str | None = None
    device: DeviceIn | None = None


class VerifyCodeRequest(BaseModel):
    email: str = Field(max_length=320)
    code: str = Field(pattern=r"^[0-9]{6}$")  # ASCII digits only: \d would take ١٢٣٤٥٦
    link: str | None = None  # as VerifyRequest
    device: DeviceIn | None = None  # as VerifyRequest


class ProfileRequest(BaseModel):
    name: str
    profession: str  # slug from common.professions
    state: str | None = None  # ISO 3166-2, e.g. IN-KA
    languages: list[str] = []  # ordered by preference; languages[0] is primary
    consent: bool = False  # explicit terms/account consent (DPDP)


class SessionResponse(BaseModel):
    # No token for the web: its session is the HttpOnly cookie set on this
    # response, and a credential handed to page script is exactly what audit C5
    # retired. Only a native sign-in (_native_device) gets the key.
    user_id: str
    email: str
    needs_profile: bool  # true → route the reader to onboarding
    token: str | Absent = None


def _native_device(request: Request, device: DeviceIn | None) -> auth.Device | None:
    """The device to bind the session to, only for the native app. A browser
    always sends Origin or Sec-Fetch-Site on a fetch POST, so a web page that
    sends `device` still gets the cookie and is never handed a token to store.
    So a native client must send neither Origin nor Sec-Fetch-Site, or it is
    treated as a browser: it gets the cookie and no token."""
    if device is None or "origin" in request.headers or "sec-fetch-site" in request.headers:
        return None
    return auth.Device(id=device.id, platform=device.platform, app_version=device.app_version)


async def _start_session(db: AsyncSession, request: Request, response: Response, user_id: UUID,
                         device: DeviceIn | None) -> str | None:
    """Issue the session: a native device's token for the body, else the web cookie (None)."""
    response.headers["Cache-Control"] = PRIVATE  # a credential: never a shared cache's to keep
    native = _native_device(request, device)
    token = await auth.create_session(db, user_id, native)
    if native is not None:
        return token
    set_session_cookie(response, token)
    return None


class MeResponse(BaseModel):
    user_id: str
    email: str
    plan: str = "free"  # free | plus (common/billing.plan_for)


class ProfessionOption(BaseModel):
    slug: str
    label: str


class ProfessionGroup(BaseModel):
    group: str
    options: list[ProfessionOption]


class ProfessionsResponse(BaseModel):
    groups: list[ProfessionGroup]


class LanguageOption(BaseModel):
    code: str
    name: str
    native: str


class LanguagesResponse(BaseModel):
    languages: list[LanguageOption]
    default: list[str]


class OkResponse(BaseModel):
    ok: bool


@router.get("/api/v1/professions", response_model=ProfessionsResponse)
async def professions():
    """Sign-up dropdown vocabulary (grouped by domain)."""
    return {"groups": grouped()}


@router.get("/api/v1/languages", response_model=LanguagesResponse)
async def languages():
    """Onboarding language picker vocabulary (native-script labels)."""
    return {"languages": offered(), "default": DEFAULT_LANGUAGES}


@router.post("/api/v1/auth/request", response_model=OkResponse)
async def request_link(body: MagicLinkRequest, db: AsyncSession = Depends(get_db)):
    if "@" not in body.email or len(body.email) > 320:
        raise HTTPException(status_code=422, detail="invalid email")
    settings = get_settings()
    code = f"{secrets.randbelow(10**6):06d}"
    try:
        raw = await auth.request_magic_link(db, body.email, code=code)
    except auth.RateLimited:
        # Same response as success — don't reveal that a request was just made
        # for this email (avoids an enumeration / timing side channel).
        return {"ok": True}
    link = f"{settings.prism_web_url}/auth/verify?token={raw}"
    nxt = safe_next(body.next)
    if nxt:
        link += f"&next={quote(nxt, safe='')}"
    if body.link and share_links.CODE.fullmatch(body.link):
        link += f"&l={body.link}"
    text, html = magic_link_email(link=link, code=code, ttl_min=settings.prism_magic_token_ttl_min, to=body.email)
    await get_email_sender().send(
        to=body.email, subject="Your Prism sign-in link", body=text, html=html
    )
    return {"ok": True}


@router.post("/api/v1/auth/verify", response_model=SessionResponse, response_model_exclude_none=True)
async def verify(body: VerifyRequest, request: Request, response: Response, background: BackgroundTasks,
                 db: AsyncSession = Depends(get_db)):
    verified = await auth.consume_magic_token(db, body.token)
    if verified is None:
        raise HTTPException(status_code=401, detail="invalid or expired token")
    account = await auth.account_for_verified_email(db, verified)
    return await _signed_in(db, request, response, background, account, body.link, body.device)


async def _signed_in(db: AsyncSession, request: Request, response: Response, background: BackgroundTasks,
                     account: tuple[UUID, bool], link: str | None, device: DeviceIn | None) -> SessionResponse:
    """A resolved account (user id, created by this sign-in) → a session."""
    user_id, created = account
    email = (
        await db.execute(text("SELECT email FROM users WHERE id = :i"), {"i": str(user_id)})
    ).scalar_one()
    if created:  # first sign-in only: a later one finds the account and sends nothing
        background.add_task(_welcome, email)
        await share_links.count_account(db, link)
    token = await _start_session(db, request, response, user_id, device)
    needs_profile = not await auth.profile_complete(db, user_id)
    return SessionResponse(user_id=str(user_id), email=email, needs_profile=needs_profile, token=token)


async def _tries_over_limit(ip: str | None, kind: str = "auth-code") -> bool:
    """Count one try of `kind` (a code guess, an Apple sign-in) against this address
    this hour, each kind its own budget (grievances._over_limit's shape). Redis away →
    allowed: for codes the per-code and per-email caps in the database hold."""
    if not ip:
        return False
    try:
        r = get_redis()
        hour = datetime.now(UTC).strftime("%Y-%m-%dT%H")
        day = usage.today().isoformat()
        key = f"prism:{kind}:ip:{hour}:{usage.visitor(await usage.day_salt(r, day), ip, '')}"
        n = await r.incr(key)
        if n == 1:
            await r.expire(key, ONE_HOUR_S)
        return n > CODE_TRIES_PER_IP_PER_HOUR
    except Exception as exc:  # noqa: BLE001 — see the docstring
        logger.warning("auth_code_limit_unavailable", error_type=type(exc).__name__)
        return False


@router.post("/api/v1/auth/verify-code", response_model=SessionResponse, response_model_exclude_none=True,
             responses={401: {"description": "invalid or expired code"}, 429: {"description": "too many tries"}})
async def verify_code(body: VerifyCodeRequest, request: Request, response: Response, background: BackgroundTasks,
                      db: AsyncSession = Depends(get_db)):
    """The emailed 6-digit code → the session the link gives (native: the token, no
    cookie; a browser: the cookie, no token). One 401 for every failure, so a reply
    never tells whether an address has an account or a live code."""
    if await _tries_over_limit(client_ip(request)):
        raise HTTPException(status_code=429, detail="too many codes tried from this connection; try again in an hour")
    # Nothing is written before this: a failed guess commits its own attempt.
    verified = await auth.verify_code(db, body.email, body.code)
    if verified is None:
        raise HTTPException(status_code=401, detail="invalid or expired code")
    account = await auth.account_for_verified_email(db, verified)
    return await _signed_in(db, request, response, background, account, body.link, body.device)


class GoogleSignIn(BaseModel):
    # One of the two: an ID token from Google's own button / One Tap, or an
    # access token from our button's OAuth token flow (common/auth.py).
    credential: str | None = None
    access_token: str | None = None
    link: str | None = None  # as MagicLinkRequest.link
    device: DeviceIn | None = None  # as VerifyRequest.device


@router.post("/api/v1/auth/google", response_model=SessionResponse, response_model_exclude_none=True)
async def google_sign_in(body: GoogleSignIn, request: Request, response: Response, background: BackgroundTasks,
                         db: AsyncSession = Depends(get_db)):
    """A Google ID token from the button or One Tap → the same session a
    consumed magic link gets. The verified email is the identity, so an address
    that signed in by link before lands in its existing account."""
    try:
        if body.access_token:
            email = await auth.verify_google_access_token(body.access_token)
        elif body.credential:
            email = await auth.verify_google_id_token(body.credential)
        else:
            raise HTTPException(status_code=422, detail="credential or access_token required")
    except auth.GoogleTokenInvalid as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    account = await auth.account_for_verified_email(db, email)
    return await _signed_in(db, request, response, background, account, body.link, body.device)


async def _apple_token_spent(claims: dict) -> bool:
    """Mark a verified Apple token used; True when it already was (a replay). Keyed on
    the verified claims, not the raw string, which has more than one spelling. Kept
    for the longest a token can pass verify (its iat may sit a leeway ahead, and is
    accepted up to max age + leeway behind). Redis away → not spent: the token is
    still fully verified (signature, audience, nonce, age)."""
    used = f"{claims['sub']}|{claims['iat']}|{claims['nonce']}"
    key = f"prism:auth-apple-used:{hashlib.sha256(used.encode()).hexdigest()}"
    try:
        return not await get_redis().set(key, 1, nx=True, ex=auth.APPLE_TOKEN_MAX_AGE_S + 2 * auth.APPLE_LEEWAY_S)
    except Exception as exc:  # noqa: BLE001 — see the docstring
        logger.warning("apple_token_spent_unavailable", error_type=type(exc).__name__)
        return False


class AppleSignIn(BaseModel):
    id_token: str = Field(max_length=4096)  # Apple's are ~1 KB
    # The raw nonce; the app gave Apple its sha256 hex (common/auth.verify_apple_id_token).
    nonce: str = Field(min_length=16, max_length=128)
    link: str | None = None  # as MagicLinkRequest.link
    device: DeviceIn | None = None  # as VerifyRequest.device


APPLE_REFUSED = "We could not sign you in with Apple. Sign in with your email address instead."


@router.post("/api/v1/auth/apple", response_model=SessionResponse, response_model_exclude_none=True,
             responses={401: {"description": "invalid Apple sign-in"}, 403: {"description": APPLE_REFUSED},
                        429: {"description": "too many tries"}, 503: {"description": "Apple unreachable"}})
async def apple_sign_in(body: AppleSignIn, request: Request, response: Response, background: BackgroundTasks,
                        db: AsyncSession = Depends(get_db)):
    """An Apple ID token from the app → the session a magic link gets (native: the
    token, no cookie; a browser: the cookie, no token). Shipped dark: with
    APPLE_CLIENT_IDS unset every token is refused (401)."""
    no_store = {"Cache-Control": PRIVATE}
    if await _tries_over_limit(client_ip(request), "auth-apple"):
        raise HTTPException(status_code=429, detail="too many sign-ins tried from this connection; try again in an hour",
                            headers=no_store)
    try:
        claims = await auth.verify_apple_id_token(body.id_token, body.nonce)
        account = await auth.account_for_apple(db, claims)
        # Spent only once it has an account: a refusal or a database error leaves it usable.
        if await _apple_token_spent(claims):
            raise auth.AppleTokenInvalid("token already used")
    except auth.AppleTokenInvalid as exc:
        raise HTTPException(status_code=401, detail="invalid Apple sign-in", headers=no_store) from exc
    except auth.AppleUnavailable as exc:
        raise HTTPException(status_code=503, detail="Apple sign-in is unavailable; try again in a minute",
                            headers=no_store) from exc
    except auth.AppleRefused as exc:
        raise HTTPException(status_code=403, detail=APPLE_REFUSED, headers=no_store) from exc
    return await _signed_in(db, request, response, background, account, body.link, body.device)


@router.post("/api/v1/auth/profile", response_model=MeResponse)
async def set_profile(
    body: ProfileRequest,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Complete onboarding for the signed-in reader: name, profession, location,
    languages, consent. Requires a valid session (the magic link was verified)."""
    name = (body.name or "").strip()
    if not name or len(name) > 120:
        raise HTTPException(status_code=422, detail="name required")
    if not is_valid_profession(body.profession):
        raise HTTPException(status_code=422, detail="valid profession required")
    langs = [c for c in body.languages if is_valid_language(c)]
    if not langs:
        raise HTTPException(status_code=422, detail="pick at least one language")
    if not body.consent:
        raise HTTPException(status_code=422, detail="consent required (DPDP)")
    await auth.set_profile(
        db, user_id, name=name, profession=body.profession, state=body.state, languages=langs
    )
    email = (
        await db.execute(text("SELECT email FROM users WHERE id = :i"), {"i": str(user_id)})
    ).scalar_one()
    return MeResponse(user_id=str(user_id), email=email)


@router.delete("/api/v1/auth/session", status_code=204)
async def sign_out(request: Request, authorization: str = Header(default=""), db: AsyncSession = Depends(get_db)) -> Response:
    """Revoke the session presented (header or cookie) and clear the cookie. 204
    either way: whether it was live is not something a caller gets to learn."""
    token = session_token(request, authorization)
    if token:
        await auth.revoke_session(db, token)
    out = Response(status_code=204)
    clear_session_cookie(out)
    return out


@router.post("/api/v1/auth/cookie", status_code=204)
async def adopt_cookie(request: Request, authorization: str = Header(default=""),
                       db: AsyncSession = Depends(get_db)) -> Response:
    """Move a page signed in before the cookie onto it: the Bearer token it kept
    in localStorage becomes the HttpOnly cookie (same session, no new row), and
    the page deletes its copy. 401 when the token is dead, so the page signs out."""
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token or await auth.resolve_session(db, token) is None:
        raise HTTPException(status_code=401, detail="missing or invalid session")
    out = Response(status_code=204)
    set_session_cookie(out, token)
    return out


@router.get("/api/v1/auth/me", response_model=MeResponse)
async def me(user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    email = (
        await db.execute(text("SELECT email FROM users WHERE id = :i"), {"i": str(user_id)})
    ).scalar_one()
    return MeResponse(plan=await plan_for(db, user_id), user_id=str(user_id), email=email)


class SessionOut(BaseModel):
    id: UUID
    platform: str | None  # ios | android; null for a web session
    app_version: str | None
    last_seen_at: datetime | None
    created_at: datetime
    current: bool  # the session making this request


class SessionsResponse(BaseModel):
    sessions: list[SessionOut]


class RevokedResponse(BaseModel):
    revoked: int


def _presented(request: Request, authorization: str = Header(default=""),
               user_id: UUID = Depends(get_current_user)) -> tuple[UUID, str]:
    """The signed-in reader and the session token they presented (401 without one)."""
    return user_id, session_token(request, authorization) or ""


@router.get("/api/v1/me/sessions", response_model=SessionsResponse)
async def list_sessions(response: Response, me: tuple[UUID, str] = Depends(_presented),
                        db: AsyncSession = Depends(get_db)):
    """The reader's signed-in devices and browsers, newest first."""
    response.headers["Cache-Control"] = PRIVATE
    return {"sessions": await auth.list_sessions(db, *me)}


@router.delete("/api/v1/me/sessions/{session_id}", status_code=204)
async def revoke_session(session_id: UUID, me: tuple[UUID, str] = Depends(_presented),
                         db: AsyncSession = Depends(get_db)) -> Response:
    """Sign one of the reader's sessions out. 404 alike for another reader's
    session and for none, so an id never reveals whether it exists."""
    if not await auth.revoke_session_id(db, me[0], session_id):
        raise HTTPException(status_code=404, detail="no such session")
    return Response(status_code=204, headers={"Cache-Control": PRIVATE})


@router.delete("/api/v1/me/sessions", response_model=RevokedResponse)
async def revoke_other_sessions(response: Response, me: tuple[UUID, str] = Depends(_presented),
                                db: AsyncSession = Depends(get_db)):
    """Sign out everywhere but here: every other session of the reader's is revoked."""
    response.headers["Cache-Control"] = PRIVATE
    return {"revoked": await auth.revoke_other_sessions(db, *me)}
