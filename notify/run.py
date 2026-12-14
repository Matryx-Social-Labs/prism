"""The notification tick (T-036): what each reader would be told now, written to notification_log.

Dry run only (PRISM_NOTIFY=dry_run): nothing is sent; /api/v1/admin/notifications reads the log,
and a week of it is read before T-036-b brings the senders and `live`. Decisions are a READER's,
not a device's: the caps hold however many devices a reader has, and with no client yet the
audience is every reader (T-036-b narrows it to readers with a device).

- Follow alert: a record joins a story the reader follows with alerts on, is served, two or more
  outlets reported it, and we first saw it after the follow and within LOOKBACK. Its text is the
  record's headline as an outlet printed it (correlation/edition.headline) and its counts; a record
  with no such line is `skipped`, never given a Prism-written title.
- Edition trigger: once a day from the reader's chosen time, when that day's edition is served.
- Digest: what quiet hours or the cap held, once, the next morning (notify/policy).
"""

import datetime as dt
import json
from collections import defaultdict

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.listing import CVE_ONLY_JSON, SERVED
from api.queries.stories import _lead_outlets, story_members_sql
from common import outlets
from common.config import get_settings
from common.db import session_scope
from common.logging import get_logger
from correlation.edition import headline, read_edition
from notify.policy import (
    DEFAULT_EDITION_TIME,
    IST,
    digest_due,
    edition_due,
    follow_statuses,
    local_zone,
)

logger = get_logger(__name__)

LOOKBACK = dt.timedelta(hours=24)  # dry run reads `age_minutes` to set the live bound (T-036-b)
LOG_RETENTION_DAYS = 30

# Each reader, its account's chosen edition time, and the zone and language of its newest device.
_READERS = text(
    """
    SELECT r.id::text AS reader_id, u.edition_time, d.tz, d.lang
    FROM readers r
    LEFT JOIN users u ON u.id = r.user_id
    LEFT JOIN LATERAL (SELECT tz, lang FROM push_devices p WHERE p.reader_id = r.id
                       ORDER BY p.created_at DESC LIMIT 1) d ON true
    """
)
_FOLLOWED = "a.id IN (SELECT story_id FROM f)"  # a literal: story_members_sql interpolates it
_CANDIDATES = text(
    f"""
    WITH f AS (
        SELECT reader_id, CAST(value AS uuid) AS story_id, created_at FROM follows
        WHERE kind = 'story' AND alerts
          AND value ~ '^[0-9a-f]{{8}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{12}}$'
    )
    SELECT f.reader_id::text AS reader_id, m.story_id::text AS story_id, l.event_id::text AS event_id,
           l.source_slugs, l.first_seen_at
    FROM f
    JOIN {story_members_sql(_FOLLOWED)} m ON m.story_id = f.story_id
    JOIN event_listing l ON l.event_id = m.event_id
    WHERE {SERVED}
      AND jsonb_array_length(l.source_slugs) >= 2
      AND l.first_seen_at > f.created_at AND l.first_seen_at > :since AND l.first_seen_at <= :now
      AND NOT EXISTS (SELECT 1 FROM notification_log n
                      WHERE n.reader_id = f.reader_id AND n.dedupe = 'follow:' || l.event_id::text)
      -- a record merged into this one was already told: the survivor is not news to this reader
      AND NOT EXISTS (SELECT 1 FROM notification_log n JOIN events g ON g.id = n.event_id
                      WHERE n.reader_id = f.reader_id AND n.kind = 'follow' AND g.merged_into = l.event_id)
    ORDER BY f.reader_id, l.first_seen_at, l.event_id
    """
)
_RECORDS = text(
    """
    SELECT id::text AS id, title, headline_by, projection -> 'headlines' AS headlines
    FROM events WHERE id = ANY(CAST(:ids AS uuid[])) AND merged_into IS NULL
    """
)
_SENT_TODAY = text(
    "SELECT count(*) FROM notification_log "
    "WHERE reader_id = CAST(:r AS uuid) AND kind = 'follow' AND status = 'dry_run' AND local_date = :d"
)
_HELD = text(
    """
    SELECT n.reader_id::text, min(n.created_at) AS earliest, count(*) AS held
    FROM notification_log n
    WHERE n.status = 'held'
      AND n.created_at > COALESCE((SELECT max(d.created_at) FROM notification_log d
                                   WHERE d.reader_id = n.reader_id AND d.kind = 'digest'), '-infinity')
    GROUP BY n.reader_id
    """
)
_LOG = text(
    """
    INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, story_id, event_id, payload, created_at)
    VALUES (CAST(:r AS uuid), :k, :dd, :ld, :s, CAST(:story AS uuid), CAST(:event AS uuid), CAST(:p AS jsonb), :at)
    ON CONFLICT (reader_id, dedupe) DO NOTHING
    """
)


def _plural(n: int, one: str, many: str) -> str:
    return f"{n} {one if n == 1 else many}"


class _Reader:
    __slots__ = ("id", "zone", "lang", "edition_time")

    def __init__(self, row) -> None:
        self.id = row.reader_id
        self.zone = local_zone(row.tz)
        self.lang = row.lang or "en"
        self.edition_time = row.edition_time or DEFAULT_EDITION_TIME


async def _log(db: AsyncSession, reader: _Reader, now: dt.datetime, kind: str, dedupe: str, status: str,
               payload: dict, *, story: str | None = None, event: str | None = None) -> None:
    await db.execute(_LOG, {"r": reader.id, "k": kind, "dd": dedupe, "ld": now.astimezone(reader.zone).date(),
                            "s": status, "story": story, "event": event, "p": json.dumps(payload), "at": now})


async def follow_alerts(db: AsyncSession, readers: dict[str, _Reader], now: dt.datetime) -> dict[str, int]:
    rows = (await db.execute(_CANDIDATES, {"since": now - LOOKBACK, "now": now, "cve_only": CVE_ONLY_JSON})).mappings().all()
    reg = await outlets.registry(db)
    per_reader: dict[str, list] = defaultdict(list)
    seen: set[tuple[str, str]] = set()
    for r in rows:
        k = len(outlets.publishers_of(r["source_slugs"] or [], reg))
        if k < outlets.RECORD_MIN_OUTLETS or (r["reader_id"], r["event_id"]) in seen:
            continue  # one record in two followed stories is told once
        seen.add((r["reader_id"], r["event_id"]))
        langs = {reg[s].language or "en" for s in r["source_slugs"] if s in reg and s not in outlets.RAW_RECORD_FEEDS}
        per_reader[r["reader_id"]].append({**r, "outlets": k, "languages": len(langs)})
    ids = sorted({c["event_id"] for cs in per_reader.values() for c in cs})
    records = {r["id"]: r for r in (await db.execute(_RECORDS, {"ids": ids})).mappings()} if ids else {}
    leads = await _lead_outlets(db, ids) if ids else {}
    counts: dict[str, int] = defaultdict(int)
    for rid, cands in per_reader.items():
        reader = readers.get(rid)
        if reader is None:
            continue
        local = now.astimezone(reader.zone)
        told = []
        for c in cands:
            rec = records.get(c["event_id"])
            line = headline(reader.lang, rec, leads.get(c["event_id"]), reg) if rec else None
            payload = {"outlets": c["outlets"], "languages": c["languages"],
                       "age_minutes": int((now - c["first_seen_at"]).total_seconds() // 60)}
            if line is None:
                await _log(db, reader, now, "follow", f"follow:{c['event_id']}", "skipped",
                           {**payload, "reason": "no_outlet_headline"}, story=c["story_id"], event=c["event_id"])
                counts["skipped"] += 1
                continue
            told.append((c, {**payload, "title": line["text"], "outlet": line["outlet"], "lang": line["lang"],
                             "body": f"Reported by {_plural(c['outlets'], 'outlet', 'outlets')} in "
                                     f"{_plural(c['languages'], 'language', 'languages')}",
                             "url": f"/story/{c['event_id']}"}))
        sent = (await db.execute(_SENT_TODAY, {"r": rid, "d": local.date()})).scalar_one()
        for (c, payload), status in zip(told, follow_statuses(local, sent, len(told)), strict=True):
            await _log(db, reader, now, "follow", f"follow:{c['event_id']}", status, payload,
                       story=c["story_id"], event=c["event_id"])
            counts[status] += 1
    return dict(counts)


async def digests(db: AsyncSession, readers: dict[str, _Reader], now: dt.datetime) -> int:
    told = 0
    for rid, earliest, held in (await db.execute(_HELD)).all():
        reader = readers.get(rid)
        if reader is None or not digest_due(now.astimezone(reader.zone), earliest):
            continue
        local = now.astimezone(reader.zone).date()
        await _log(db, reader, now, "digest", f"digest:{local.isoformat()}", "dry_run",
                   {"held": held, "title": f"{_plural(held, 'update', 'updates')} on stories you follow",
                    "url": "/you"})
        told += 1
    return told


async def edition_triggers(db: AsyncSession, readers: dict[str, _Reader], now: dt.datetime) -> int:
    """Only while the edition is served: under shadow the link would 404."""
    if get_settings().prism_edition != "live":
        return 0
    day = now.astimezone(IST).date()
    dedupe = f"edition:{day.isoformat()}"
    done = set((await db.execute(text("SELECT reader_id::text FROM notification_log WHERE dedupe = :d"),
                                 {"d": dedupe})).scalars())
    docs: dict[str, dict | None] = {}
    told = 0
    for reader in readers.values():
        if reader.id in done or not edition_due(now.astimezone(reader.zone), reader.edition_time):
            continue
        if reader.lang not in docs:
            docs[reader.lang] = await read_edition(db, day, reader.lang) or await read_edition(db, day, "en")
        doc = docs[reader.lang]
        if not doc or not doc["items"]:
            continue
        lead = doc["items"][0]
        await _log(db, reader, now, "edition", dedupe, "dry_run", {
            "date": day.isoformat(), "lang": doc["lang"], "stories": len(doc["items"]),
            "title": f"Today: {_plural(len(doc['items']), 'story', 'stories')} · lead reported by "
                     f"{_plural(lead['outlets'], 'outlet', 'outlets')} in "
                     f"{_plural(lead['languages'], 'language', 'languages')}",
            "url": "/"})
        told += 1
    return told


async def tick(now: dt.datetime | None = None) -> dict:
    """One pass; a no-op unless PRISM_NOTIFY=dry_run. Follow alerts first, so what this pass holds
    is counted into a digest due now rather than left behind it."""
    if get_settings().prism_notify != "dry_run":
        return {"skipped": "off"}
    now = now or dt.datetime.now(dt.UTC)
    async with session_scope() as db:
        readers = {r.reader_id: _Reader(r) for r in (await db.execute(_READERS)).all()}
        follow = await follow_alerts(db, readers, now)
        digest = await digests(db, readers, now)
        edition = await edition_triggers(db, readers, now)
    result = {"follow": follow, "digest": digest, "edition": edition}
    if follow or digest or edition:
        logger.info("notify_tick", mode="dry_run", **result)
    return result


async def purge(db: AsyncSession) -> int:
    """The log is a record of what a reader was told: kept LOG_RETENTION_DAYS, then deleted."""
    gone = await db.execute(text("DELETE FROM notification_log WHERE created_at < now() - make_interval(days => :d)"),
                            {"d": LOG_RETENTION_DAYS})
    return gone.rowcount


REPORT_ROWS = 200


async def report(db: AsyncSession, days: int) -> dict:
    """The founder's read of the dry run: the newest rows, the most follow alerts any reader would
    have had in one local day (FOLLOW_CAP at most), and follow alerts under two outlets (always 0)."""
    p = {"d": days}
    window = "created_at > now() - make_interval(days => :d)"
    most = (await db.execute(text(
        f"SELECT COALESCE(max(n), 0) FROM (SELECT count(DISTINCT event_id) AS n FROM notification_log "
        f"WHERE {window} AND kind = 'follow' AND status = 'dry_run' GROUP BY reader_id, local_date) x"), p)).scalar_one()
    under = (await db.execute(text(
        f"SELECT count(*) FROM notification_log WHERE {window} AND kind = 'follow' "
        f"AND status = 'dry_run' AND (payload->>'outlets')::int < 2"), p)).scalar_one()
    rows = (await db.execute(text(
        f"SELECT created_at, reader_id::text AS reader_id, kind, status, local_date, event_id::text AS event_id, "
        f"payload FROM notification_log WHERE {window} ORDER BY created_at DESC, id LIMIT :n"),
        {**p, "n": REPORT_ROWS})).mappings().all()
    return {"days": days, "max_follow_alerts_per_reader_day": most, "alerts_under_two_outlets": under,
            "rows": [{"created_at": r["created_at"].isoformat(), "reader_id": r["reader_id"], "kind": r["kind"],
                      "status": r["status"], "local_date": r["local_date"].isoformat(), "event_id": r["event_id"],
                      **{k: (r["payload"] or {}).get(k) for k in ("title", "body", "outlets", "age_minutes")}}
                     for r in rows]}
