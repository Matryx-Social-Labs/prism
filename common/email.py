"""Pluggable email sender.

Auth (magic-link) needs to deliver a link, but the delivery provider is a
business decision that isn't made yet (no account set up). So the interface is
pluggable and defaults to a console sender that logs the link — auth works
end-to-end in dev without any provider. Swap `prism_email_provider` to a real
backend (a ~10-line adapter) once Resend/SES/Postmark is chosen.
"""

import asyncio
import base64
import hashlib
import hmac
import json
import re
import time
from typing import Protocol

import httpx

from common.config import get_settings
from common.logging import get_logger

logger = get_logger(__name__)

_ADDRESS = re.compile(r"\S+@\S+")
_TIMESTAMP = re.compile(r"[0-9]{1,12}")  # unix seconds; a 400-digit one overflowed float into a 500
WEBHOOK_TOLERANCE_S = 300  # a signed delivery older or newer than this is refused (replay)
MAX_RETRY_WAIT_S = 5.0  # a rate limit asks for about a second; longer is a quota, and sign-in awaits this inline


class EmailSender(Protocol):
    async def send(self, *, to: str, subject: str, body: str, html: str | None = None, reply_to: str | None = None,
                   headers: dict[str, str] | None = None) -> None: ...


class ConsoleEmailSender:
    """Dev sender: logs the message instead of delivering it. The magic link
    appears in the worker/API logs so a developer can complete the flow."""

    async def send(self, *, to: str, subject: str, body: str, html: str | None = None, reply_to: str | None = None,
                   headers: dict[str, str] | None = None) -> None:
        logger.info("email_console", to=to, subject=subject, body=body, reply_to=reply_to, headers=headers)


class ResendEmailSender:
    """Resend adapter (https://resend.com). Needs RESEND_API_KEY and a from-address
    on a verified domain (PRISM_EMAIL_FROM). Raises on failure so a dropped login
    email is loud, not silent."""

    async def send(self, *, to: str, subject: str, body: str, html: str | None = None, reply_to: str | None = None,
                   headers: dict[str, str] | None = None) -> None:
        settings = get_settings()
        if not settings.resend_api_key:
            raise RuntimeError("prism_email_provider=resend but RESEND_API_KEY is unset")
        message = {
            "from": settings.prism_email_from,
            "to": [to],
            "subject": subject,
            "text": body,  # plaintext fallback
            "html": html or f"<p>{body}</p>",
            **({"reply_to": reply_to} if reply_to else {}),
            # List-Unsubscribe and -Post (the digest); Resend passes custom headers through.
            **({"headers": headers} if headers else {}),
        }
        auth = {"Authorization": f"Bearer {settings.resend_api_key}"}
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post("https://api.resend.com/emails", headers=auth, json=message)
            wait = _retry_wait(resp)
            if wait is not None:  # a 429 was not accepted, so sending again cannot duplicate
                await asyncio.sleep(wait)
                resp = await client.post("https://api.resend.com/emails", headers=auth, json=message)
        # Never the address: not in the log line, nor in the error (callers log it), nor Resend's message.
        if resp.status_code >= 300:
            reason = _ADDRESS.sub("<address>", _field(resp, "message"))[:200]
            raise RuntimeError(f"resend send failed ({resp.status_code} {_field(resp, 'name')}): {reason}")
        logger.info("email_sent", provider="resend", id=_field(resp, "id"), subject=subject)


def _field(resp: httpx.Response, name: str) -> str:
    try:
        return str(json.loads(resp.text).get(name) or "")
    except (ValueError, AttributeError):
        return ""


def _retry_wait(resp: httpx.Response) -> float | None:
    """Seconds to wait before the one retry of a 429; None for anything else, or a wait too long to make."""
    if resp.status_code != 429:
        return None
    try:
        wait = float(resp.headers.get("retry-after", ""))
    except ValueError:
        wait = 1.0
    wait = wait if wait > 0 else 1.0
    return wait if wait <= MAX_RETRY_WAIT_S else None


def webhook_signed(secret: str, msg_id: str, timestamp: str, signatures: str, body: bytes) -> bool:
    """Resend's webhooks are Svix-signed: HMAC-SHA256 of `id.timestamp.body` under the base64 key after
    `whsec_`, sent as space-separated `v1,<base64>` entries, any one of which may match. A secret that is
    not base64 raises ValueError: our configuration, not the caller's fault."""
    key = base64.b64decode(secret.removeprefix("whsec_"), validate=True)
    if not _TIMESTAMP.fullmatch(timestamp) or abs(time.time() - int(timestamp)) > WEBHOOK_TOLERANCE_S:
        return False
    mac = hmac.new(key, f"{msg_id}.{timestamp}.".encode() + body, hashlib.sha256).digest()
    expected = base64.b64encode(mac)
    # Bytes, not str: compare_digest raises on a non-ASCII str (common/weekly_digest's 500).
    return any(version == "v1" and hmac.compare_digest(sig.encode(), expected)
               for version, _, sig in (entry.partition(",") for entry in signatures.split()))


def get_email_sender() -> EmailSender:
    provider = get_settings().prism_email_provider
    if provider == "console":
        return ConsoleEmailSender()
    if provider == "resend":
        return ResendEmailSender()
    raise NotImplementedError(
        f"email provider '{provider}' not wired — use 'console' (dev) or 'resend'"
    )
