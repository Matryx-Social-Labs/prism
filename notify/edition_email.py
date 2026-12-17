"""The daily email (T-036-b phase 2b): the stored edition of the reader's own local day, mailed once that
day from its edition time to an account that turned it on (consent: common/weekly_digest, kind daily_email).

A stage of the notification tick, after the edition trigger and under its conditions (PRISM_EDITION live).
PRISM_NOTIFY_EMAIL: off does nothing; dry_run writes what would go (`email:dry_run:<date>`, so it never
blocks the live send) and sends nothing; live claims the day (`email:<date>`, only while consent holds)
before it sends, and a failed send is retried by later ticks at most MAX_ATTEMPTS times that day.
Never the day before's edition: it would mail a stale one, and its claim would block the real one.
"""

from __future__ import annotations

import asyncio
import datetime as dt
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import assert_admin_token_configured
from common.config import Settings, get_settings
from common.db import session_scope
from common.email import EmailSender, get_email_sender
from common.email_templates import render
from common.logging import get_logger
from common.weekly_digest import (
    SEND_INTERVAL_S,
    _is_local,
    consent_sql,
    monitored_text,
    unsubscribe_url,
)
from notify.policy import DEFAULT_EDITION_TIME, edition_due

if TYPE_CHECKING:
    from notify.run import Reader

logger = get_logger(__name__)

KIND = "edition_email"
MAX_ATTEMPTS = 3  # a dead address tried all day would hurt the sender's reputation
_ON = consent_sql("daily_email", "u")
_AUDIENCE = text(f"SELECT r.id::text, u.id::text, u.email FROM readers r JOIN users u ON u.id = r.user_id WHERE {_ON}")
# Of these (reader, dedupe) pairs, the ones this day is done for: written, sent, or failed MAX_ATTEMPTS times.
_SETTLED = text(
    "SELECT reader_id::text FROM notification_log "
    "JOIN unnest(CAST(:r AS uuid[]), CAST(:d AS text[])) AS t (reader_id, dedupe) USING (reader_id, dedupe) "
    f"WHERE status <> 'failed' OR COALESCE((payload->>'attempts')::int, 0) >= {MAX_ATTEMPTS}"
)
# Claimed iff a row comes back: a new day while consent holds, or a failed one with attempts left.
_CLAIM = text(
    f"""
    INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, payload, created_at)
    SELECT r.id, :k, :dd, :ld, :s, CAST(:p AS jsonb), :at
    FROM readers r JOIN users u ON u.id = r.user_id WHERE r.id = CAST(:r AS uuid) AND {_ON}
    ON CONFLICT (reader_id, dedupe) DO UPDATE
      SET status = EXCLUDED.status,
          payload = EXCLUDED.payload || jsonb_build_object('attempts', notification_log.payload->'attempts')
      WHERE notification_log.status = 'failed'
        AND COALESCE((notification_log.payload->>'attempts')::int, 0) < {MAX_ATTEMPTS}
    RETURNING reader_id
    """
)
_FAILED = text(
    "UPDATE notification_log SET status = 'failed', "
    "payload = jsonb_set(payload, '{attempts}', to_jsonb(COALESCE((payload->>'attempts')::int, 0) + 1)) "
    "WHERE reader_id = CAST(:r AS uuid) AND dedupe = :dd"
)


class Mail(NamedTuple):
    row: dict  # notify.run._row: the log row; its payload is {subject, items, dropped[, attempts]}
    user: str
    to: str
    subject: str
    records: list[tuple[str, str, str]]  # (outlet's headline, counted outlets, story link)


def _assert_sendable(settings: Settings) -> None:
    assert_admin_token_configured(settings)  # the unsubscribe link is signed with it
    if _is_local(settings.prism_api_url) or _is_local(settings.prism_web_url):
        raise RuntimeError("PRISM_API_URL or PRISM_WEB_URL is localhost: the daily email's links would not open")


async def edition_emails(db: AsyncSession, readers: dict[str, Reader], now: dt.datetime) -> dict[str, int]:
    settings = get_settings()
    mode = settings.prism_notify_email
    if mode == "off" or settings.prism_edition != "live":
        return {}
    if mode == "live":
        _assert_sendable(settings)
    mails = await _due(db, readers, now, live=mode == "live")
    if mode == "dry_run":
        from notify.run import _write  # run lists this stage in its STAGES

        return {"dry_run": await _write(db, [m.row for m in mails])} if mails else {}
    sender, counts = get_email_sender(), defaultdict(int)
    for m in mails:
        counts[await _deliver(m, sender)] += 1
    return dict(counts)


async def _due(db: AsyncSession, readers: dict[str, Reader], now: dt.datetime, *, live: bool) -> list[Mail]:
    """Each consenting account's mail for its local day, from its edition time, not yet settled."""
    from notify.run import _row, edition_reader, edition_title  # run lists this stage in its STAGES

    audience = {rid: (uid, email) for rid, uid, email in (await db.execute(_AUDIENCE)).all() if rid in readers}
    local = {rid: now.astimezone(readers[rid].zone) for rid in audience}
    prefix = "email:" if live else "email:dry_run:"
    due = {rid: f"{prefix}{local[rid].date().isoformat()}" for rid in audience
           if edition_due(local[rid], readers[rid].edition_time or DEFAULT_EDITION_TIME)}
    settled = set((await db.execute(_SETTLED, {"r": list(due), "d": list(due.values())})).scalars()) if due else set()
    read, web, mails = edition_reader(db), get_settings().prism_web_url.rstrip("/"), []
    for rid, dedupe in due.items():
        doc = None if rid in settled else await read(readers[rid].lang, (local[rid].date(),))
        if not doc or not doc.get("items"):
            continue
        records = [(i["headline"]["text"], monitored_text(i["outlets"], doc.get("outlets_read")), f"{web}/story/{i['id']}")
                   for i in doc["items"] if (i.get("headline") or {}).get("text")]
        if not records:
            continue
        subject = edition_title(doc)
        payload = {"subject": subject, "items": len(records), "dropped": len(doc["items"]) - len(records),
                   **({"attempts": 0} if live else {})}
        row = _row(rid, local[rid], KIND, dedupe, "sent" if live else "dry_run", payload)
        mails.append(Mail(row, *audience[rid], subject, records))
    return mails


def _email(m: Mail, unsubscribe: str) -> tuple[str, str]:
    return render(subject=m.subject, title=m.subject, meta=f"{m.row['ld']:%-d %B %Y}", paragraphs=[],
                  records=m.records, cta=None, unsubscribe=unsubscribe,
                  because=f"you turned on the daily email for {m.to}. Stop it with the link below.")


async def _claim(row: dict) -> bool:
    async with session_scope() as s:
        return (await s.execute(_CLAIM, row)).first() is not None


async def _deliver(m: Mail, sender: EmailSender) -> str:
    """'sent', 'failed' or 'unclaimed' (consent withdrawn since the read, or the day is done). Never raises:
    one reader's failure is logged and the next is mailed."""
    try:
        url = unsubscribe_url(m.user, "daily_email")
        body, html = _email(m, url)
        if not await _claim(m.row):
            return "unclaimed"
        try:
            await sender.send(to=m.to, subject=m.subject, body=body, html=html, headers={
                "List-Unsubscribe": f"<{url}>",
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            })
            return "sent"
        except Exception:  # the sender's contract: it raises on any failure
            logger.warning("edition_email_send_failed", reader=m.row["r"], exc_info=True)
            async with session_scope() as s:
                await s.execute(_FAILED, m.row)
            return "failed"
        finally:
            await asyncio.sleep(SEND_INTERVAL_S)
    except Exception:  # the claim or the failure's record: the row stays as it is, never sent twice
        logger.exception("edition_email_failed", reader=m.row["r"])
        return "failed"
