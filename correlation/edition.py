"""The edition (T-038): the day's few most corroborated records, one stored document per language.

A reader avoids news because there is too much and it never ends; the edition is finite.
The same records in the same order for every language (D-02); only the words differ:
the headline an outlet printed in that language, and a quote in it where there is one.

Dry run (prints, writes nothing):  python -m correlation.edition --date 2026-12-12 [--lang en]
Store it:                          python -m correlation.edition --date 2026-12-12 --write
"""

import argparse
import asyncio
import json
import sys
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.hubs import record_sources
from api.queries.listing import CVE_ONLY_JSON, SERVED
from api.queries.records import event_claim_verdicts, event_story_slug, group_claims
from api.queries.stories import _lead_outlets, _resolve_story, story_counts, story_members
from api.routes.hubs import IST
from api.schemas import SpeakerClaims
from common import outlets
from common.db import session_scope, wait_for_xact_lock
from common.images import hi_res, placeholders, report_photo_join
from common.languages import LANGUAGES
from common.outlets import RAW_RECORD_FEEDS, RECORD_MIN_OUTLETS, Outlet, publishers_of
from enrichment.claims import dedupe_sources

EDITION_HOUR = 6  # IST: the edition covers the 24 hours before it, whenever it is written
EDITION_MAX = 7
SUBJECT_CAP = 2  # records from one subject root; a record with no subject is not capped
UNVERSIONED = ("version", "updated_at")  # what write_editions adds; a change elsewhere bumps the version

_CANDIDATES = text(
    f"""
    SELECT l.event_id::text AS id, l.source_slugs, l.subject_path, l.first_seen_at
    FROM event_listing l
    WHERE l.first_seen_at >= :start AND l.first_seen_at < :end AND {SERVED}
    """
)
_RECORDS = text(
    """
    SELECT id::text AS id, title, headline_by, projection -> 'headlines' AS headlines,
           projection ->> 'latest_published_at' AS latest_published_at
    FROM events WHERE id = ANY(CAST(:ids AS uuid[])) AND merged_into IS NULL
    """
)
_OVERRIDES = text(
    """
    SELECT o.event_id::text AS event_id, o.action, o.actor, o.created_at, e.title
    FROM edition_overrides o JOIN events e ON e.id = o.event_id
    WHERE o.date = :d AND e.merged_into IS NULL ORDER BY o.created_at, o.event_id
    """
)
_PHOTO = text(f"SELECT img.image_url, img.slug FROM events e {report_photo_join('e')} WHERE e.id = CAST(:id AS uuid)")
_UPSERT = text(
    """
    INSERT INTO editions (date, lang, version, written_at, body) VALUES (:d, :l, :v, :w, CAST(:b AS jsonb))
    ON CONFLICT (date, lang) DO UPDATE
      SET version = EXCLUDED.version, written_at = EXCLUDED.written_at, body = EXCLUDED.body
    """
)


def window(day: date) -> tuple[datetime, datetime]:
    """The 24 hours to EDITION_HOUR IST on `day`: anchored to the hour, not the clock,
    so a later write re-ranks the same records as their outlets accrue."""
    end = datetime.combine(day, time(EDITION_HOUR), IST)
    return end - timedelta(days=1), end


async def candidates(db: AsyncSession, day: date) -> list:
    """The served records first seen in the day's window, from the listing (never the projection)."""
    start, end = window(day)
    return (await db.execute(_CANDIDATES, {"start": start, "end": end, "cve_only": CVE_ONLY_JSON})).mappings().all()


def _counted(row, reg: dict[str, Outlet]) -> dict:
    slugs = row["source_slugs"] or []
    # T-014: count origins here once built; until then wire copy carried by two outlets counts as two outlets
    languages = {reg[s].language or "en" for s in slugs if s in reg and s not in RAW_RECORD_FEEDS}
    return {**row, "outlets": len(publishers_of(slugs, reg)), "languages": len(languages),
            "subject": row["subject_path"].split(".")[0] if row["subject_path"] else None}


def ranked(rows, reg: dict[str, Outlet]) -> list[dict]:
    """The records an edition may hold (two outlets up), most outlets first, then most languages, then
    the latest first seen, then id. first_seen_at, not last_updated_at: Prism rewrites that on every
    rebuild, which reshuffled ties."""
    counted = [r for r in (_counted(r, reg) for r in rows) if r["outlets"] >= RECORD_MIN_OUTLETS]
    return sorted(counted, key=lambda r: (-r["outlets"], -r["languages"], -r["first_seen_at"].timestamp(), r["id"]))


def select(rows, reg: dict[str, Outlet], overrides: dict[str, str] | None = None) -> list[dict]:
    """The ranking, at most SUBJECT_CAP a subject, at most EDITION_MAX. A quiet day prints fewer.
    A founder's `overrides` (id -> pin | remove): a removed record is dropped; pinned ones lead, in the
    rule's order, never held by the subject cap but counted toward it. A pin never makes a record eligible."""
    overrides = overrides or {}
    order = [r for r in ranked(rows, reg) if overrides.get(r["id"]) != "remove"]
    chosen = [r for r in order if overrides.get(r["id"]) == "pin"][:EDITION_MAX]
    per_subject: Counter[str | None] = Counter(r["subject"] for r in chosen)
    for r in order:
        if len(chosen) == EDITION_MAX:
            break
        if overrides.get(r["id"]) != "pin" and (r["subject"] is None or per_subject[r["subject"]] < SUBJECT_CAP):
            per_subject[r["subject"]] += 1
            chosen.append(r)
    return chosen


def _printed(h: dict, reg: dict[str, Outlet]) -> dict:
    return {"text": h["title"], "lang": h.get("lang"), "outlet": reg[h["source_slug"]].name}


def headline(lang: str, rec, lead: tuple[str, str | None] | None, reg: dict[str, Outlet]) -> dict | None:
    """The lead outlet's own title in `lang`, else an outlet's headline in `lang`, else the
    lead's as printed. A Prism-written title is never printed: an outlet's line instead,
    English first, else the first language code, else none. A line from a source no longer
    registered has no outlet to credit and is skipped."""
    own = None if rec["headline_by"] == "prism" or lead is None else {"text": rec["title"], "lang": lead[1] or "en",
                                                                       "outlet": lead[0]}
    if own and own["lang"] == lang:
        return own
    lines = [h for h in rec["headlines"] or [] if isinstance(h, dict) and h.get("title") and h.get("source_slug") in reg]
    in_lang = next((h for h in lines if h.get("lang") == lang), None)
    if in_lang:
        return _printed(in_lang, reg)
    if own:
        return own
    other = min(lines, key=lambda h: (h.get("lang") != "en", h.get("lang") or ""), default=None)
    return _printed(other, reg) if other else None


def quote(groups: list[SpeakerClaims], lang: str) -> dict | None:
    """One quote in the speaker's words as printed: direct speech, never an outlet's translation
    (spec 01 rule 6), and among those in `lang` when there is one."""
    direct = [(g, c) for g in groups for c in g.claims if c.speech == "direct" and not c.translated]
    pick = next(((g, c) for g, c in direct if c.lang == lang), direct[0] if direct else None)
    if pick is None:
        return None
    g, c = pick
    return {"text": c.quote_text, "lang": c.lang, "speaker": g.speaker, "role": g.role,
            "outlet": c.source_name, "published_at": c.published_at}


async def lead_photo(db: AsyncSession, eid: str, reg: dict[str, Outlet]) -> dict | None:
    """The lead's photograph as the chart's row picks it (a report's own photo of the
    record, never a placeholder), credited to its outlet; none without an outlet to credit."""
    row = (await db.execute(_PHOTO, {"id": eid, "placeholders": list(await placeholders(db))})).first()
    url = hi_res(row.image_url) if row else None
    outlet = reg.get(row.slug) if row and row.slug else None
    return {"url": url, "credit": outlet.name} if url and outlet and outlet.name else None


async def _stories(db: AsyncSession, ids: list[str]) -> dict[str, dict]:
    """Per record, the story it belongs to; none for a shadow story or one that no longer resolves."""
    found = {}
    for eid in ids:
        slug = (await event_story_slug(db, eid))["slug"]
        if slug is None:
            continue
        try:
            story = await _resolve_story(db, slug)
        except HTTPException:  # gone, retired (no anchor), or a broken merge chain: no story rather than no edition
            continue
        if story["status"] != "shadow":
            found[eid] = story
    counts = await story_counts(db, [story_members(s) for s in found.values()])
    return {eid: {"slug": s["slug"], "name": s["label"], "developments": c["developments"]}
            for (eid, s), c in zip(found.items(), counts, strict=True)}


async def build(db: AsyncSession, day: date, chosen: list[dict], reg: dict[str, Outlet]) -> dict[str, dict]:
    """The document for every language; each chosen record's own rows read once. A record merged
    or deleted since it was chosen is left out."""
    ids = [r["id"] for r in chosen]
    records = {r["id"]: r for r in (await db.execute(_RECORDS, {"ids": ids})).mappings()}
    leads = await _lead_outlets(db, ids)
    sources: dict[str, list] = {}
    for r in await record_sources(db, ids):
        sources.setdefault(str(r["event_id"]), []).append(r)
    # As the record page calls it, so a quote judged an outlet's translation is marked as one.
    said = {eid: group_claims(dedupe_sources(sources.get(eid, [])), await event_claim_verdicts(db, eid)) for eid in ids}
    stories = await _stories(db, ids)
    outlets_read = (await outlets.monitored(db)).outlets
    present = [r for r in chosen if r["id"] in records]
    photo = await lead_photo(db, present[0]["id"], reg) if present else None  # the lead only (spec 01 Decided #2)
    return {
        lang: {"date": day.isoformat(), "lang": lang, "outlets_read": outlets_read, "items": [
            {"id": r["id"], "subject": r["subject"] or None, "outlets": r["outlets"], "languages": r["languages"],
             "latest_published_at": records[r["id"]]["latest_published_at"],
             "headline": headline(lang, records[r["id"]], leads.get(r["id"]), reg),
             "quote": quote(said[r["id"]], lang), "story": stories.get(r["id"]), "photo": None if k else photo}
            for k, r in enumerate(present)
        ]}
        for lang in LANGUAGES
    }


async def overrides(db: AsyncSession, day: date) -> list:
    """The day's pins and removes, oldest first, with the record's title."""
    return (await db.execute(_OVERRIDES, {"d": day})).mappings().all()


async def edition(db: AsyncSession, day: date) -> dict[str, dict]:
    reg = await outlets.registry(db)
    pins = {o["event_id"]: o["action"] for o in await overrides(db, day)}
    return await build(db, day, select(await candidates(db, day), reg, pins), reg)


async def write_editions(db: AsyncSession, day: date, now: datetime) -> int:
    """Store every language's document; a language's version bumps only when its body changed.
    Returns how many were written. The day's lock first: a worker and a CLI run never write one version twice."""
    await wait_for_xact_lock(db, f"edition:{day.isoformat()}")
    stored = {r.lang: r for r in await db.execute(text("SELECT lang, version, body FROM editions WHERE date = :d"),
                                                  {"d": day})}
    written = 0
    for lang, body in (await edition(db, day)).items():
        old = stored.get(lang)
        if old and {k: v for k, v in old.body.items() if k not in UNVERSIONED} == body:
            continue
        version = old.version + 1 if old else 1
        doc = {**body, "version": version, "updated_at": now.isoformat()}
        await db.execute(_UPSERT, {"d": day, "l": lang, "v": version, "w": now, "b": json.dumps(doc)})
        written += 1
    return written


async def read_edition(db: AsyncSession, day: date, lang: str) -> dict | None:
    """The stored document, or None when that day's has not been written."""
    return (await db.execute(text("SELECT body FROM editions WHERE date = :d AND lang = :l"),
                             {"d": day, "l": lang})).scalar()


async def _main(day: date, lang: str | None, write: bool) -> None:
    async with session_scope() as db:
        if write:
            print(f"{await write_editions(db, day, datetime.now(UTC))} written", file=sys.stderr)
            docs = {code: await read_edition(db, day, code) for code in LANGUAGES}
        else:
            docs = await edition(db, day)
    print(json.dumps(docs[lang] if lang else docs, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Select and print (or --write) a day's edition.")
    parser.add_argument("--date", type=date.fromisoformat, required=True)
    parser.add_argument("--lang", choices=sorted(LANGUAGES))
    parser.add_argument("--write", action="store_true", help="store it; without, a dry run")
    args = parser.parse_args()
    asyncio.run(_main(args.date, args.lang, args.write))
