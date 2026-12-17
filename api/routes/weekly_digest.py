"""The emails an account opts into: the weekly digest and the daily email.

Each has an account toggle (the consent, common/weekly_digest.set_digest) and a
one-click unsubscribe: the same withdrawal from the email itself, with no
sign-in: an HMAC-signed link (GET, from the footer) or RFC 8058's one-click
POST (List-Unsubscribe-Post, from the mail client). Both answer the same way
for every valid token. A kind's token stops only that kind.
"""

import html
import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, StrictBool
from sqlalchemy.ext.asyncio import AsyncSession

from api.cache_headers import PrivateRoute
from api.deps import get_current_user
from api.routes.me import account_reader
from common import weekly_digest
from common.config import get_settings
from common.db import get_db
from common.email import webhook_signed
from common.logging import get_logger

logger = get_logger(__name__)

MAX_WEBHOOK_BYTES = 64 * 1024  # a Resend event is a few KB; read no more than this before the signature

router = APIRouter(route_class=PrivateRoute)  # one account's consent; the pages set their own no-store


class DigestState(BaseModel):
    # Strict: consent is an explicit true, never "1" or "yes" coerced into one.
    on: StrictBool


@router.get("/api/v1/me/digest", response_model=DigestState)
async def get_digest(user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return DigestState(on=await weekly_digest.digest_on(db, user_id))


@router.put("/api/v1/me/digest", response_model=DigestState)
async def put_digest(body: DigestState, user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return DigestState(on=await weekly_digest.set_digest(db, user_id, body.on))


@router.put("/api/v1/me/daily-email", response_model=DigestState,
            responses={409: {"description": "turning it on is refused while PRISM_NOTIFY_EMAIL is off"}})
async def put_daily_email(body: DigestState, user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if body.on:
        # No consent is collected before the email it consents to can be sent.
        if get_settings().prism_notify_email == "off":
            raise HTTPException(status_code=409, detail="the daily email is not available yet")
        await account_reader(db, user_id)  # the sending stage reads readers; an account has none until its first write
    return DigestState(on=await weekly_digest.set_digest(db, user_id, body.on, "daily_email"))


# What each kind's pages say: (a link that is not valid, the question, the line under it, after it stops).
# The daily email has no account toggle yet, so its pages never send a reader to one.
WORDS = {
    "digest": (
        "Nothing was changed. You can turn the week's stories off in your account.",
        "Stop the week's stories?",
        "One press and they stop. You can turn them back on in your account.",
        "The week's stories will not be sent to you again unless you turn them back on in your account.",
    ),
    "daily_email": (
        "Nothing was changed. The unsubscribe link in any copy of the daily email stops it.",
        "Stop the daily email?",
        "One press and it stops. The week's stories, if you get them, are not affected.",
        "The daily email will not be sent to you again. The week's stories, if you get them, are not affected.",
    ),
}


def _page(title: str, line: str, status: int, kind: str, confirm: str | None = None) -> HTMLResponse:
    """A plain page in the record's words: no script; the only thing from the
    request ever printed is a VERIFIED token, escaped, in the confirm form."""
    web = get_settings().prism_web_url.rstrip("/")
    # The daily email has no account control yet: its pages link to none.
    account = f'<p><a href="{web}/account#digest" style="color:#0B57D0">Your account</a></p>' if kind == "digest" else ""
    button = (
        f'<form method="post" action="{weekly_digest.KINDS[kind][1]}?t={html.escape(confirm, quote=True)}">'
        '<button type="submit" style="font:bold 16px/1 Arial,Helvetica,sans-serif;padding:14px 18px;border-radius:8px;'
        f'border:0;background:#0B57D0;color:#fff;cursor:pointer">{WORDS[kind][1].rstrip("?")}</button></form>'
        if confirm else ""
    )
    return HTMLResponse(
        f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>{title} · Prism</title></head>
<body style="margin:0;background:#F7F6F2;color:#111317;font:16px/1.55 Arial,Helvetica,sans-serif">
<main style="max-width:520px;margin:48px auto;padding:0 20px"><p style="font:12px/18px Menlo,Consolas,monospace;color:#5B6069">READPRISM.NEWS</p>
<h1 style="font:bold 28px/34px Georgia,serif;margin:8px 0 12px">{title}</h1><p>{line}</p>{button}
{account}</main></body></html>""",
        status_code=status,
        headers={"Cache-Control": "no-store"},
    )


def _invalid(kind: str) -> HTMLResponse:
    return _page("This link is not valid", WORDS[kind][0], 400, kind)


def _ask(t: str, kind: str) -> HTMLResponse:
    if weekly_digest.verify_unsubscribe_token(t, kind) is None:
        return _invalid(kind)
    _, question, line, _ = WORDS[kind]
    return _page(question, line, 200, kind, confirm=t)


async def _unsubscribe(t: str, db: AsyncSession, kind: str) -> HTMLResponse:
    user_id = weekly_digest.verify_unsubscribe_token(t, kind)
    if user_id is None:
        return _invalid(kind)
    await weekly_digest.unsubscribe(db, user_id, kind)
    return _page("You are unsubscribed", WORDS[kind][3], 200, kind)


# These answer an invalid link with a page, not the JSON error envelope (api/main.ROUTERS).
HTML_ERROR = {"4XX": {"description": "An HTML page", "content": {"text/html": {"schema": {"type": "string"}}}}}


# The link in the email only ASKS: mail scanners (Outlook Safe Links and the like)
# open every link in a message, so a GET that withdrew consent would unsubscribe
# readers who never clicked. The button POSTs; so does a mail client's one-click
# (RFC 8058, List-Unsubscribe-Post), which never sees this page.
@router.get("/api/v1/digest/unsubscribe", response_class=HTMLResponse, responses=HTML_ERROR)
async def unsubscribe_link(t: str = ""):
    return _ask(t, "digest")


@router.post("/api/v1/digest/unsubscribe", response_class=HTMLResponse, responses=HTML_ERROR)
async def unsubscribe_one_click(t: str = "", db: AsyncSession = Depends(get_db)):
    return await _unsubscribe(t, db, "digest")


# Whatever PRISM_NOTIFY_EMAIL says: a withdrawal is never refused.
@router.get("/api/v1/daily-email/unsubscribe", response_class=HTMLResponse, responses=HTML_ERROR)
async def daily_email_unsubscribe_link(t: str = ""):
    return _ask(t, "daily_email")


@router.post("/api/v1/daily-email/unsubscribe", response_class=HTMLResponse, responses=HTML_ERROR)
async def daily_email_unsubscribe_one_click(t: str = "", db: AsyncSession = Depends(get_db)):
    return await _unsubscribe(t, db, "daily_email")


# ── The provider's word on an address ────────────────────────────────────────


def _withdrawing(event: object) -> tuple[str, list[str]] | None:
    """(type, addresses) when the event says to stop mailing them: a complaint (marked as spam) or a
    permanent bounce. None for any other event or shape: a 5xx would make Resend retry, then disable us."""
    if not isinstance(event, dict) or not isinstance(data := event.get("data"), dict):
        return None
    kind, to = event.get("type"), data.get("to")
    if not (isinstance(to, list) and to and all(isinstance(a, str) for a in to)):
        return None
    bounce = data.get("bounce")
    if kind == "email.complained" or (
            kind == "email.bounced" and isinstance(bounce, dict) and bounce.get("type") == "Permanent"):
        return kind, to
    return None


@router.post("/api/v1/email/resend/webhook", include_in_schema=False)
async def resend_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    """Bounces and complaints from Resend: the address's bulk email (every consent kind) stops. Sign-in and
    billing mail are not consent-based and still go. Never logs an address."""
    secret = get_settings().resend_webhook_secret
    if not secret:
        raise HTTPException(status_code=503, detail="email provider webhook not configured")
    body, h = b"", request.headers
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_WEBHOOK_BYTES:
            raise HTTPException(status_code=413, detail="too large")
    try:
        signed = webhook_signed(secret, h.get("svix-id", ""), h.get("svix-timestamp", ""),
                                h.get("svix-signature", ""), body)
    except ValueError:  # every delivery would be refused: say so, and answer as unconfigured
        logger.error("resend_webhook_secret_invalid")
        raise HTTPException(status_code=503, detail="email provider webhook not configured") from None
    if not signed:
        raise HTTPException(status_code=401, detail="bad signature")
    try:
        event = json.loads(body)
    except ValueError:
        event = None
    withdrawing = _withdrawing(event)
    if withdrawing is None:
        return {"ok": True, "ignored": True}
    kind, to = withdrawing
    users = await weekly_digest.withdraw_address(db, to)
    logger.info("email_suppressed", type=kind, users=users)  # `event` is structlog's own name
    return {"ok": True}
