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

ponytail: every reader is read in IST and English. A reader's own zone and language arrive with
its devices (T-036-b); notify/policy already works on any aware local time.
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
from common.weekly_digest import _plural
from correlation.edition import _counted, headline, read_edition
from notify.policy import DEFAULT_EDITION_TIME, IST, digest_due, edition_due, follow_statuses

logger = get_logger(__name__)

LOOKBACK = dt.timedelta(hours=24)  # dry run reads `age_minutes` to set the live bound (T-036-b)
LOG_RETENTION_DAYS = 30
LANG = "en"
HELD_HORIZON = dt.timedelta(hours=48)  # a hold older than this with no digest belongs to a reader who has gone

# Every reader, and the edition time its account chose.
_READERS = text("SELECT r.id::text, u.edition_time FROM readers r LEFT JOIN users u ON u.id = r.user_id")
_FOLLOWED = "a.id IN (SELECT story_id FROM f)"  # a literal: story_members_sql interpolates it
# MATERIALIZED: the uuid test runs before the cast, whatever the planner would inline.
_CANDIDATES = text(
    f"""
    WITH f AS MATERIALIZED (
        SELECT reader_id, CAST(value AS uuid) AS story_id, created_at FROM follows
        WHERE kind = 'story' AND alerts
          AND value ~ '^[0-9a-f]{{8}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{12}}$'
    )
    SELECT f.reader_id::text AS reader_id, m.story_id::text AS story_id, l.event_id::text AS id,
           l.source_slugs, l.subject_path, l.first_seen_at
    FROM f
    JOIN {story_members_sql(_FOLLOWED)} m ON m.story_id = f.story_id
    JOIN event_listing l ON l.event_id = m.event_id
    WHERE {SERVED}
      AND jsonb_array_length(l.source_slugs) >= {outlets.RECORD_MIN_OUTLETS}
      AND l.first_seen_at > f.created_at AND l.first_seen_at > :since AND l.first_seen_at <= :now
      AND NOT EXISTS (SELECT 1 FROM notification_log n
                      WHERE n.reader_id = f.reader_id AND n.dedupe = 'follow:' || l.event_id::text)
      -- a record merged into this one was already told (merge.py keeps chains one hop deep)
      AND NOT EXISTS (SELECT 1 FROM events g JOIN notification_log n
                        ON n.reader_id = f.reader_id AND n.dedupe = 'follow:' || g.id::text
                      WHERE g.merged_into = l.event_id AND n.status IN ('dry_run', 'sent', 'held'))
    ORDER BY f.reader_id, l.first_seen_at, l.event_id
    """
)
_RECORDS = text(
    """
    SELECT id::text AS id, title, headline_by, projection -> 'headlines' AS headlines
    FROM events WHERE id = ANY(CAST(:ids AS uuid[])) AND merged_into IS NULL
    """
)
_TOLD_TODAY = text(
    "SELECT reader_id::text, count(*) FROM notification_log WHERE reader_id = ANY(CAST(:r AS uuid[])) "
    "AND kind = 'follow' AND status IN ('dry_run', 'sent') AND local_date = :d GROUP BY reader_id"
)
_HELD = text(
    """
    SELECT n.reader_id::text, min(n.created_at) AS earliest, count(*) AS held
    FROM notification_log n
    LEFT JOIN LATERAL (SELECT max(d.created_at) AS at FROM notification_log d
                       WHERE d.reader_id = n.reader_id AND d.kind = 'digest') last ON true
    WHERE n.status = 'held' AND n.created_at > :horizon AND n.created_at > COALESCE(last.at, '-infinity')
    GROUP BY n.reader_id
    """
)
_DONE = text("SELECT reader_id::text FROM notification_log WHERE kind = :k AND dedupe = :d AND created_at > :since")
_LOG = text(
    """
    INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, story_id, event_id, payload, created_at)
    VALUES (CAST(:r AS uuid), :k, :dd, :ld, :s, CAST(:story AS uuid), CAST(:event AS uuid), CAST(:p AS jsonb), :at)
    ON CONFLICT (reader_id, dedupe) DO NOTHING
    """
)
_PURGE = text("DELETE FROM notification_log WHERE created_at < now() - make_interval(days => :d)")


def _row(reader: str, now: dt.datetime, kind: str, dedupe: str, status: str, payload: dict,
         story: str | None = None, event: str | None = None) -> dict:
    return {"r": reader, "k": kind, "dd": dedupe, "ld": now.astimezone(IST).date(), "s": status,
            "story": story, "event": event, "p": json.dumps(payload), "at": now}


async def _write(db: AsyncSession, rows: list[dict]) -> int:
    """Rows written; one a reader already has (its dedupe) is kept as it was."""
    written = 0
    for row in rows:
        written += (await db.execute(_LOG, row)).rowcount
    return written


async def _candidates(db: AsyncSession, now: dt.datetime) -> dict[str, list[dict]]:
    """Per reader, in order first seen, the records it has not been told of, counted as the page counts them."""
    rows = (await db.execute(_CANDIDATES, {"since": now - LOOKBACK, "now": now, "cve_only": CVE_ONLY_JSON})).mappings()
    reg = await outlets.registry(db)
    per_reader: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        c = _counted(r, reg)
        if c["outlets"] >= outlets.RECORD_MIN_OUTLETS and all(x["id"] != c["id"] for x in per_reader[r["reader_id"]]):
            per_reader[r["reader_id"]].append(c)  # one record in two followed stories is told once
    return per_reader


def _alert(c: dict, line: dict | None, now: dt.datetime) -> dict:
    payload = {"outlets": c["outlets"], "languages": c["languages"],
               "age_minutes": int((now - c["first_seen_at"]).total_seconds() // 60)}
    if line is None:
        return {**payload, "reason": "no_outlet_headline"}
    return {**payload, "title": line["text"], "outlet": line["outlet"], "lang": line["lang"],
            "body": f"Reported by {_plural(c['outlets'], 'outlet', 'outlets')} in "
                    f"{_plural(c['languages'], 'language', 'languages')}",
            "url": f"/story/{c['id']}"}


async def follow_alerts(db: AsyncSession, readers: dict, now: dt.datetime) -> dict[str, int]:
    per_reader = {r: cs for r, cs in (await _candidates(db, now)).items() if r in readers}
    ids = sorted({c["id"] for cs in per_reader.values() for c in cs})
    if not ids:
        return {}
    records = {r["id"]: r for r in (await db.execute(_RECORDS, {"ids": ids})).mappings()}
    leads, reg = await _lead_outlets(db, ids), await outlets.registry(db)
    local = now.astimezone(IST)
    told = dict((await db.execute(_TOLD_TODAY, {"r": list(per_reader), "d": local.date()})).all())
    rows, counts = [], defaultdict(int)
    for rid, cands in per_reader.items():
        alerts = []
        for c in cands:
            rec = records.get(c["id"])
            payload = _alert(c, headline(LANG, rec, leads.get(c["id"]), reg) if rec else None, now)
            if "title" in payload:
                alerts.append((c, payload))
            else:
                rows.append(_row(rid, now, "follow", f"follow:{c['id']}", "skipped", payload, c["story_id"], c["id"]))
                counts["skipped"] += 1
        for (c, payload), status in zip(alerts, follow_statuses(local, told.get(rid, 0), len(alerts)), strict=True):
            rows.append(_row(rid, now, "follow", f"follow:{c['id']}", status, payload, c["story_id"], c["id"]))
            counts[status] += 1
    await _write(db, rows)
    return dict(counts)


async def digests(db: AsyncSession, readers: dict, now: dt.datetime) -> int:
    local = now.astimezone(IST)
    rows = [_row(rid, now, "digest", f"digest:{local.date().isoformat()}", "dry_run",
                 {"held": held, "title": f"{_plural(held, 'update', 'updates')} on stories you follow", "url": "/you"})
            for rid, earliest, held in (await db.execute(_HELD, {"horizon": now - HELD_HORIZON})).all()
            if rid in readers and digest_due(local, earliest)]
    return await _write(db, rows)


async def edition_triggers(db: AsyncSession, readers: dict, now: dt.datetime) -> int:
    """Only while the edition is served: under shadow the link would 404."""
    if get_settings().prism_edition != "live":
        return 0
    local = now.astimezone(IST)
    due = [rid for rid, chosen in readers.items() if edition_due(local, chosen or DEFAULT_EDITION_TIME)]
    doc = await read_edition(db, local.date(), LANG) if due else None
    if not doc or not doc.get("items"):
        return 0
    dedupe = f"edition:{local.date().isoformat()}"
    done = set((await db.execute(_DONE, {"k": "edition", "d": dedupe, "since": now - dt.timedelta(days=2)})).scalars())
    n, lead = len(doc["items"]), doc["items"][0]
    payload = {"date": local.date().isoformat(), "lang": doc["lang"], "stories": n, "url": "/",
               "title": f"Today: {_plural(n, 'story', 'stories')} · lead reported by "
                        f"{_plural(lead['outlets'], 'outlet', 'outlets')} in "
                        f"{_plural(lead['languages'], 'language', 'languages')}"}
    return await _write(db, [_row(rid, now, "edition", dedupe, "dry_run", payload) for rid in due if rid not in done])


STAGES = (("follow", follow_alerts), ("digest", digests), ("edition", edition_triggers))


async def tick(now: dt.datetime | None = None) -> dict:
    """One pass; a no-op unless PRISM_NOTIFY=dry_run. Each stage commits on its own, so one that fails
    (logged) leaves the others' work; follow alerts first, so what this pass holds is counted into a
    digest due now rather than left behind it."""
    if get_settings().prism_notify != "dry_run":
        return {"skipped": "off"}
    now = now or dt.datetime.now(dt.UTC)
    async with session_scope() as db:
        readers = dict((await db.execute(_READERS)).all())
    result: dict = {}
    for name, stage in STAGES:
        try:
            async with session_scope() as db:
                result[name] = await stage(db, readers, now)
        except Exception:
            logger.exception("notify_stage_failed", stage=name)
            result[name] = "failed"
    if any(result.values()):
        logger.info("notify_tick", mode="dry_run", **result)
    return result


async def purge(db: AsyncSession) -> int:
    """The log is a record of what a reader was told: kept LOG_RETENTION_DAYS, then deleted."""
    return (await db.execute(_PURGE, {"d": LOG_RETENTION_DAYS})).rowcount


REPORT_ROWS = 200
_WINDOW = "created_at > now() - make_interval(days => :d)"
_MOST = text(f"SELECT COALESCE(max(n), 0) FROM (SELECT count(DISTINCT event_id) AS n FROM notification_log "
             f"WHERE {_WINDOW} AND kind = 'follow' AND status IN ('dry_run', 'sent') "
             f"GROUP BY reader_id, local_date) x")
_UNDER = text(f"SELECT count(*) FROM notification_log WHERE {_WINDOW} AND kind = 'follow' "
              f"AND status IN ('dry_run', 'sent') AND (payload->>'outlets')::int < {outlets.RECORD_MIN_OUTLETS}")
_ROWS = text(f"SELECT created_at, reader_id::text AS reader_id, kind, status, local_date, event_id::text AS event_id, "
             f"payload FROM notification_log WHERE {_WINDOW} ORDER BY created_at DESC, id LIMIT :n")


async def report(db: AsyncSession, days: int) -> dict:
    """The founder's read of the dry run, and the two figures T-036's "To verify" reads: the most
    follow alerts any reader had in one day (FOLLOW_CAP at most) and alerts under two outlets (0)."""
    p = {"d": days}
    rows = (await db.execute(_ROWS, {**p, "n": REPORT_ROWS})).mappings().all()
    return {"days": days, "max_follow_alerts_per_reader_day": (await db.execute(_MOST, p)).scalar_one(),
            "alerts_under_two_outlets": (await db.execute(_UNDER, p)).scalar_one(),
            "rows": [{"created_at": r["created_at"].isoformat(), "reader_id": r["reader_id"], "kind": r["kind"],
                      "status": r["status"], "local_date": r["local_date"].isoformat(), "event_id": r["event_id"],
                      **{k: (r["payload"] or {}).get(k) for k in ("title", "body", "outlets", "age_minutes")}}
                     for r in rows]}
