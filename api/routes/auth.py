"""Auth routes: request a magic link, verify it for a bearer session, whoami.

The email delivery backend is pluggable (common/email.py) and defaults to a
console sender, so the flow works end-to-end in dev with no provider configured.
"""

import re
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import clear_session_cookie, get_current_user, session_token, set_session_cookie
from common import auth, share_links
from common.billing import plan_for
from common.config import get_settings
from common.db import get_db
from common.email import get_email_sender
from common.email_templates import magic_link_email, welcome_email
from common.languages import DEFAULT_LANGUAGES, is_valid_language, offered
from common.logging import get_logger
from common.professions import grouped, is_valid_profession

router = APIRouter()
logger = get_logger(__name__)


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


class VerifyRequest(BaseModel):
    token: str
    link: str | None = None


class ProfileRequest(BaseModel):
    name: str
    profession: str  # slug from common.professions
    state: str | None = None  # ISO 3166-2, e.g. IN-KA
    languages: list[str] = []  # ordered by preference; languages[0] is primary
    consent: bool = False  # explicit terms/account consent (DPDP)


class SessionResponse(BaseModel):
    # No token: the session is the HttpOnly cookie set on this response, and a
    # credential handed to page script is exactly what audit C5 retired.
    user_id: str
    email: str
    needs_profile: bool  # true → route the reader to onboarding


class MeResponse(BaseModel):
    user_id: str
    email: str
    plan: str = "free"  # free | plus (common/billing.plan_for)


class _Reply(BaseModel):
    model_config = ConfigDict(strict=True)  # the handler's values pass as they are, never coerced


class ProfessionOption(_Reply):
    slug: str
    label: str


class ProfessionGroup(_Reply):
    group: str
    options: list[ProfessionOption]


class ProfessionsResponse(_Reply):
    groups: list[ProfessionGroup]


class LanguageOption(_Reply):
    code: str
    name: str
    native: str


class LanguagesResponse(_Reply):
    languages: list[LanguageOption]
    default: list[str]


class OkResponse(_Reply):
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
    try:
        raw = await auth.request_magic_link(db, body.email)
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
    text, html = magic_link_email(link=link, ttl_min=settings.prism_magic_token_ttl_min, to=body.email)
    await get_email_sender().send(
        to=body.email, subject="Your Prism sign-in link", body=text, html=html
    )
    return {"ok": True}


@router.post("/api/v1/auth/verify", response_model=SessionResponse)
async def verify(body: VerifyRequest, response: Response, background: BackgroundTasks,
                 db: AsyncSession = Depends(get_db)):
    verified = await auth.consume_magic_token(db, body.token)
    if verified is None:
        raise HTTPException(status_code=401, detail="invalid or expired token")
    user_id, created = await auth.account_for_verified_email(db, verified)
    if created:  # first verify only: a later sign-in finds the account and sends nothing
        background.add_task(_welcome, verified)
        await share_links.count_account(db, body.link)
    token = await auth.create_session(db, user_id)
    email = (
        await db.execute(text("SELECT email FROM users WHERE id = :i"), {"i": str(user_id)})
    ).scalar_one()
    needs_profile = not await auth.profile_complete(db, user_id)
    set_session_cookie(response, token)
    return SessionResponse(user_id=str(user_id), email=email, needs_profile=needs_profile)


class GoogleSignIn(BaseModel):
    # One of the two: an ID token from Google's own button / One Tap, or an
    # access token from our button's OAuth token flow (common/auth.py).
    credential: str | None = None
    access_token: str | None = None
    link: str | None = None  # as MagicLinkRequest.link


@router.post("/api/v1/auth/google", response_model=SessionResponse)
async def google_sign_in(body: GoogleSignIn, response: Response, background: BackgroundTasks,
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
    user_id, created = await auth.account_for_verified_email(db, email)
    if created:
        background.add_task(_welcome, email.strip().lower())
        await share_links.count_account(db, body.link)
    token = await auth.create_session(db, user_id)
    needs_profile = not await auth.profile_complete(db, user_id)
    set_session_cookie(response, token)
    return SessionResponse(user_id=str(user_id), email=email, needs_profile=needs_profile)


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
