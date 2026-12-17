"""The daily email (T-036-b phase 2b): the stored edition of the reader's own local day, mailed once that
day from its edition time to an account that turned it on (consent: common/weekly_digest, kind daily_email).

A stage of the notification tick, after the edition trigger and under its conditions (PRISM_EDITION live).
PRISM_NOTIFY_EMAIL: off does nothing; dry_run writes what would go (`email:dry_run:<date>`, so it never
blocks the live send) and sends nothing; live claims the day as 'sending' (`email:<date>`, only while
consent holds), and only the provider's answer makes it 'sent' or 'failed'. A failed send is retried by
later ticks at most MAX_ATTEMPTS times that day; one left 'sending' (the mail may have gone) never is.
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
    consent_sql,
    is_local_url,
    monitored_text,
    unsubscribe_url,
)
from notify.policy import DEFAULT_EDITION_TIME, edition_due

if TYPE_CHECKING:
    from notify.run import Reader

logger = get_logger(__name__)

KIND = "edition_email"
MAX_ATTEMPTS = 3  # a dead address tried every tick would hurt the sender's reputation
RETRY_AFTER = dt.timedelta(minutes=30)  # apart, so a provider's outage of minutes does not spend all three
SEND_INTERVAL_S = 1.0  # half Resend's 2 requests a second: the API's sign-in emails share that limit
MAX_SENDS_PER_TICK = 150  # x SEND_INTERVAL_S = 150 s: half the 5-minute tick, so a tick ends before the next
MAX_FAILURES_IN_A_ROW = 3  # a provider that is down: the rest wait, unclaimed, for the next tick
_ON = consent_sql("daily_email", "u")
_AUDIENCE = text(f"SELECT r.id::text, u.id::text, u.email FROM readers r JOIN users u ON u.id = r.user_id WHERE {_ON} "
                 "ORDER BY r.id")
# A failed row's last failure within RETRY_AFTER of the tick's :at (not the database clock: tests drive it).
_BACKING_OFF = ("COALESCE(({t}payload->>'failed_at')::timestamptz, '-infinity') "
                "> CAST(:at AS timestamptz) - CAST(:retry AS interval)")
# Of these (reader, dedupe) pairs, the ones not to compose this tick: written, claimed ('sending': the mail
# may have gone), sent, failed MAX_ATTEMPTS times, or failed and backing off.
_SETTLED = text(
    "SELECT reader_id::text FROM notification_log "
    "JOIN unnest(CAST(:r AS uuid[]), CAST(:d AS text[])) AS t (reader_id, dedupe) USING (reader_id, dedupe) "
    f"WHERE status <> 'failed' OR COALESCE((payload->>'attempts')::int, 0) >= {MAX_ATTEMPTS} "
    f"OR {_BACKING_OFF.format(t='')}"
)
# Claimed iff a row comes back: a new day while consent holds, or a failed one with attempts left, backed off.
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
        AND NOT {_BACKING_OFF.format(t="notification_log.")}
    RETURNING reader_id
    """
)
_CLAIMED = "WHERE reader_id = CAST(:r AS uuid) AND dedupe = :dd AND status = 'sending'"
_SENT = text(f"UPDATE notification_log SET status = 'sent' {_CLAIMED}")
_FAILED = text(
    "UPDATE notification_log SET status = 'failed', "
    "payload = payload || jsonb_build_object('attempts', COALESCE((payload->>'attempts')::int, 0) + 1, "
    "'failed_at', CAST(:at AS timestamptz)) "
    f"{_CLAIMED} RETURNING (payload->>'attempts')::int"
)


class Mail(NamedTuple):
    row: dict  # notify.run._row: the log row; its payload is {subject, items, dropped[, attempts]}
    user: str
    to: str
    subject: str
    records: list[tuple[str, str, str]]  # (outlet's headline, counted outlets, story link)


def _assert_sendable(settings: Settings) -> None:
    assert_admin_token_configured(settings)  # the unsubscribe link is signed with it
    if is_local_url(settings.prism_api_url) or is_local_url(settings.prism_web_url):
        raise RuntimeError("PRISM_API_URL or PRISM_WEB_URL is localhost: the daily email's links would not open")
    if settings.prism_email_provider != "resend":
        raise RuntimeError("PRISM_EMAIL_PROVIDER is not resend: the console sender only logs the address and body")


async def edition_emails(db: AsyncSession, readers: dict[str, Reader], now: dt.datetime) -> dict[str, int | str]:
    settings = get_settings()
    mode = settings.prism_notify_email
    if mode == "off" or settings.prism_edition != "live":
        return {}
    if mode == "live":
        _assert_sendable(settings)
    mails, deferred = await _due(db, readers, now, live=mode == "live")
    if mode == "dry_run":
        from notify.run import _write  # run lists this stage in its STAGES

        return {"mode": mode, "dry_run": await _write(db, [m.row for m in mails])} if mails else {}
    await db.commit()  # the reads are done: no transaction waits through the paced sends
    sender, counts, in_a_row = get_email_sender(), defaultdict(int), 0
    for i, m in enumerate(mails):
        if in_a_row == MAX_FAILURES_IN_A_ROW:
            counts["stopped"] = len(mails) - i
            break
        outcome = await _deliver(m, sender)
        counts[outcome] += 1
        in_a_row = in_a_row + 1 if outcome == "failed" else 0
        if outcome != "unclaimed":
            await asyncio.sleep(SEND_INTERVAL_S)
    if deferred:  # left unclaimed: still due at the next tick (policy.edition_due)
        counts["deferred"] = deferred
    return {"mode": mode, **counts} if counts else {}


async def _due(db: AsyncSession, readers: dict[str, Reader], now: dt.datetime, *,
               live: bool) -> tuple[list[Mail], int]:
    """Each consenting account's mail for its local day, from its edition time, not yet settled, in reader
    order; live, composing stops at MAX_SENDS_PER_TICK mails and the readers after are counted (deferred)."""
    from notify.run import _row, edition_reader  # run lists this stage in its STAGES

    audience = {rid: (uid, email) for rid, uid, email in (await db.execute(_AUDIENCE)).all() if rid in readers}
    local = {rid: now.astimezone(readers[rid].zone) for rid in audience}
    prefix = "email:" if live else "email:dry_run:"
    due = {rid: f"{prefix}{local[rid].date().isoformat()}" for rid in audience
           if edition_due(local[rid], readers[rid].edition_time or DEFAULT_EDITION_TIME)}
    settled = set((await db.execute(_SETTLED, {"r": list(due), "d": list(due.values()), "at": now,
                                               "retry": RETRY_AFTER})).scalars()) if due else set()
    pending = [rid for rid in due if rid not in settled]
    read, web, mails = edition_reader(db), get_settings().prism_web_url.rstrip("/"), []
    for i, rid in enumerate(pending):
        if live and len(mails) == MAX_SENDS_PER_TICK:
            return mails, len(pending) - i
        dedupe = due[rid]
        doc = await read(readers[rid].lang, (local[rid].date(),))  # a database error fails the stage, once
        try:
            composed = _compose(doc, web)
        except Exception as e:  # one reader's malformed edition never costs the others theirs
            logger.warning("edition_email_build_failed", reader=rid, error=type(e).__name__)
            continue
        if composed is None:
            continue
        subject, records, dropped = composed
        payload = {"subject": subject, "items": len(records), "dropped": dropped, **({"attempts": 0} if live else {})}
        mails.append(Mail(_row(rid, local[rid], KIND, dedupe, "sending" if live else "dry_run", payload),
                          *audience[rid], subject, records))
    return mails, 0


def _compose(doc: dict | None, web: str) -> tuple[str, list[tuple[str, str, str]], int] | None:
    """(subject, records, dropped) from the items with an outlet's headline; None when none has one.
    The subject is titled from the items listed, so a dropped lead is not in it."""
    from notify.run import edition_title  # run lists this stage in its STAGES

    items = (doc or {}).get("items") or []
    kept = [i for i in items if (i.get("headline") or {}).get("text")]
    if not kept:
        return None
    records = [(i["headline"]["text"], monitored_text(i["outlets"], doc.get("outlets_read")), f"{web}/story/{i['id']}")
               for i in kept]
    return edition_title({**doc, "items": kept}), records, len(items) - len(kept)


def _email(m: Mail, unsubscribe: str) -> tuple[str, str]:
    return render(subject=m.subject, title=m.subject, meta=f"{m.row['ld']:%-d %B %Y}", paragraphs=[],
                  records=m.records, cta=None, unsubscribe=unsubscribe,
                  because=f"you turned on the daily email for {m.to}. Stop it with the link below.")


async def _claim(row: dict) -> bool:
    async with session_scope() as s:
        return (await s.execute(_CLAIM, {**row, "retry": RETRY_AFTER})).first() is not None


async def _failed(m: Mail, e: Exception) -> None:
    """Logged without the provider's message: it can carry the address."""
    logger.warning("edition_email_send_failed", reader=m.row["r"], error=type(e).__name__)
    async with session_scope() as s:
        attempts = (await s.execute(_FAILED, m.row)).scalar_one_or_none()
    if attempts == MAX_ATTEMPTS:
        logger.warning("edition_email_gave_up", reader=m.row["r"], attempts=attempts)


async def _deliver(m: Mail, sender: EmailSender) -> str:
    """'sent', 'failed', 'unclaimed' (consent withdrawn since the read, or the day is done) or 'error' (the
    claim or the outcome not written; a row left 'sending' is never retried). Never raises."""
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
        except Exception as e:  # the sender's contract: it raises on any failure
            # shortcut: a provider that accepted the mail but answered with an error (a timeout, a 5xx) is
            # retried, so the reader can get a second copy (at most MAX_ATTEMPTS a day). Resend's
            # Idempotency-Key (24 h) would stop that, but its docs do not say a key survives a genuinely
            # failed first attempt; add it once they do (resend.com/docs/dashboard/emails/idempotency-keys).
            await _failed(m, e)
            return "failed"
        async with session_scope() as s:
            await s.execute(_SENT, m.row)
        return "sent"
    except Exception as e:
        logger.warning("edition_email_error", reader=m.row["r"], error=type(e).__name__)
        return "error"
