"""The reader's profile and read marks, on the server (T-035 phase 2a). Account-only.

A read mark is personal data: it is stored only while the account has consented
(`users.reads_consented_at`, given with the reader's own 18+ affirmation, no age
stored), kept READS_RETENTION_DAYS, and deleted the moment consent is withdrawn.
"New since your last visit" is served here, never inside the story payload, which
stays identical for every reader so it can be cached.
"""

import re
import uuid
from datetime import datetime, time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.cache_headers import PrivateRoute
from api.deps import get_current_user
from api.routes.me import _SERVED_STORY, MAX_MERGE_HOPS
from common import quota, regions, subjects
from common.billing import plan_for
from common.db import get_db
from common.languages import is_valid_language
from common.lenses import active_lenses
from common.professions import is_valid_profession
from common.readers import READS_RETENTION_DAYS
from common.taxonomy import TAXONOMY

router = APIRouter(route_class=PrivateRoute)

Scope = Literal["all", "region", "national", "world"]  # web/src/lib/scope.ts
NOT_CLEARABLE = "null is refused: this field cannot be cleared"
INTEREST = re.compile(r"([a-z0-9_]+)(?::([a-z0-9_]+))?")


class ProfileResponse(BaseModel):
    name: str | None
    profession: str | None
    state: str | None
    languages: list[str]
    lens: str | None
    interests: list[str]
    scope: Scope | None
    edition_time: str | None  # "HH:MM", wall clock
    muted_subjects: list[str]
    reads_consent: bool
    reads_consented_at: datetime | None
    reads_retention_days: int


class ProfileUpdate(BaseModel):
    """Every field optional; only the fields sent change. state, lens, scope and edition_time
    are cleared by null; the others refuse it. `adult` matters only beside `reads_consent: true`."""
    model_config = ConfigDict(extra="forbid")

    state: str | None = None
    languages: list[str] | None = Field(default=None, max_length=50, description=NOT_CLEARABLE)
    profession: str | None = Field(default=None, description=NOT_CLEARABLE)
    lens: str | None = None
    interests: list[str] | None = Field(default=None, max_length=200, description=NOT_CLEARABLE + "; send []")
    scope: Scope | None = None
    # ponytail: no zone column; the edition is India-only today, add one with the first reader abroad
    edition_time: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$", description='"HH:MM", wall clock')
    muted_subjects: list[str] | None = Field(default=None, max_length=100, description=NOT_CLEARABLE + "; send []")
    reads_consent: bool | None = None
    adult: bool | None = None  # the reader affirms being 18 or over, with reads_consent: true


class ReadMark(BaseModel):
    story: str = Field(min_length=1, max_length=36)


class NewSince(BaseModel):
    count: int
    first_id: str | None


class ReadState(BaseModel):
    story: str
    last_seen_at: datetime | None
    new_since: NewSince | None  # null when there is no mark: never read is not "0 new"


def _refuse(message: str) -> HTTPException:
    return HTTPException(status_code=422, detail=message)


def _dedupe(items: list[str]) -> list[str]:
    return list(dict.fromkeys(items))


def _interest_ok(token: str) -> bool:
    """A sector of common.taxonomy, or `sector:sub` with the sub in its list: the vocabulary
    the web's picker renders (SECTOR_GROUPS' sectors, beats from /api/v1/taxonomy)."""
    m = INTEREST.fullmatch(token)
    return bool(m) and m[1] in TAXONOMY and (m[2] is None or m[2] in TAXONOMY[m[1]])


def _columns(body: ProfileUpdate) -> dict[str, object]:
    """The validated values of the columns this PUT sets, keyed by column name. 422 on anything wrong."""
    sent = body.model_fields_set
    out: dict[str, object] = {}
    if "state" in sent:
        if body.state is not None and not regions.is_valid_state(body.state):
            raise _refuse("not a known state")
        out["state"] = body.state
    if "languages" in sent:
        if not body.languages or not all(is_valid_language(c) for c in body.languages):
            raise _refuse("pick at least one language, each a known one")
        out["languages"] = _dedupe(body.languages)
    if "profession" in sent:
        if body.profession is None or not is_valid_profession(body.profession):
            raise _refuse("valid profession required")
        out["profession"] = body.profession
    if "lens" in sent:
        if body.lens is not None and body.lens not in {lens.slug for lens in active_lenses()}:
            raise _refuse("not a known lens")
        out["lens"] = body.lens
    if "interests" in sent:
        if body.interests is None or not all(_interest_ok(t) for t in body.interests):
            raise _refuse("interests are sectors or sector:sub from the taxonomy")
        out["interests"] = _dedupe(body.interests)
    if "scope" in sent:
        out["scope"] = body.scope
    if "edition_time" in sent:
        out["edition_time"] = time.fromisoformat(body.edition_time) if body.edition_time else None
    if "muted_subjects" in sent:
        if body.muted_subjects is None or not all(subjects.is_valid(p) for p in body.muted_subjects):
            raise _refuse("not a known subject")
        out["muted_subjects"] = _dedupe(body.muted_subjects)
    return out


async def _profile(db: AsyncSession, user_id: uuid.UUID) -> ProfileResponse:
    row = (await db.execute(text(
        "SELECT name, profession, state, languages, lens, interests, scope, edition_time, muted_subjects, "
        "reads_consented_at FROM users WHERE id = :u"), {"u": str(user_id)})).mappings().one()
    edition = row["edition_time"]
    return ProfileResponse(
        **{k: row[k] for k in ("name", "profession", "state", "lens", "scope", "reads_consented_at")},
        languages=row["languages"] or [], interests=row["interests"] or [], muted_subjects=row["muted_subjects"] or [],
        edition_time=edition.strftime("%H:%M") if edition else None,
        reads_consent=row["reads_consented_at"] is not None, reads_retention_days=READS_RETENTION_DAYS)


@router.get("/api/v1/me/profile", response_model=ProfileResponse)
async def get_profile(user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """The account's profile, and how long its read marks are kept."""
    return await _profile(db, user_id)


@router.put("/api/v1/me/profile", response_model=ProfileResponse)
async def put_profile(
    body: ProfileUpdate, user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """Change the fields sent, nothing else. The name and the terms consent are POST /auth/profile's.
    `reads_consent: false` withdraws consent and deletes every read mark, in this transaction."""
    columns = _columns(body)
    if body.reads_consent and not body.adult:
        raise _refuse("read marks need the reader to confirm being 18 or over")
    # Column names come from _columns' fixed keys, never from the request; values are bound.
    sets = [f"{c} = :{c}" for c in columns]
    if "reads_consent" in body.model_fields_set and body.reads_consent is not None:
        sets.append("reads_consented_at = " + ("coalesce(reads_consented_at, now())" if body.reads_consent else "NULL"))
    params = {**columns, "u": str(user_id)}
    if sets:
        # The UPDATE runs before the DELETE: it locks the users row, so a mark holding
        # FOR SHARE on it (record_read) finishes first or sees the withdrawal.
        await db.execute(text(f"UPDATE users SET {', '.join(sets)}, updated_at = now() WHERE id = :u"), params)
    if body.reads_consent is False:
        await db.execute(text("DELETE FROM reads WHERE user_id = :u"), params)
    return await _profile(db, user_id)


async def _served_story(db: AsyncSession, raw: str) -> uuid.UUID:
    """The served story `raw` resolves to along merged_into, or 422."""
    try:
        found = await db.scalar(_SERVED_STORY, {"i": uuid.UUID(raw), "max_hops": MAX_MERGE_HOPS})
    except ValueError:
        found = None
    if not found:
        raise _refuse("not a known story")
    return found


@router.post("/api/v1/me/reads", status_code=204)
async def record_read(
    body: ReadMark, user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db),
) -> Response:
    """Mark the story read now, at its newest live record. 403 unless the account has
    consented to read marks (PUT /me/profile `reads_consent`)."""
    story = await _served_story(db, body.story)
    # FOR SHARE: a concurrent withdrawal UPDATEs this row, so it waits for this mark to
    # commit (and then deletes it) or this waits and sees the consent gone.
    consented = await db.scalar(
        text("SELECT reads_consented_at FROM users WHERE id = :u FOR SHARE"), {"u": str(user_id)})
    if consented is None:
        raise HTTPException(status_code=403, detail="read marks need the reader's consent")
    await db.execute(text(
        "INSERT INTO reads (user_id, story_id, last_seen_at, last_seen_development_id) "
        "VALUES (:u, :s, now(), ("
        "  SELECT e.id FROM story_events se JOIN events e ON e.id = se.event_id"
        "  WHERE se.story_id = :s AND e.merged_into IS NULL"
        "  ORDER BY coalesce(e.first_published_at, e.first_seen_at) DESC, e.id DESC LIMIT 1)) "
        "ON CONFLICT (user_id, story_id) DO UPDATE "
        "SET last_seen_at = EXCLUDED.last_seen_at, last_seen_development_id = EXCLUDED.last_seen_development_id"),
        {"u": str(user_id), "s": str(story)})
    return Response(status_code=204)


@router.get("/api/v1/me/reads", response_model=ReadState)
async def read_state(
    story: str, user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """When this reader last read the story, and the live records that joined it since.
    `story` in the answer is the story the id resolves to, which differs for a merged story."""
    sid = await _served_story(db, story)
    # ponytail: the page a reader saw may be up to 60 s stale (T-033 cache), so a record that joined inside that window counts as seen; send the last development id from the client if that ever shows.
    row = (await db.execute(text(
        "SELECT r.last_seen_at, n.count, n.first_id FROM reads r CROSS JOIN LATERAL ("
        "  SELECT count(*) AS count,"
        "         (array_agg(e.id ORDER BY coalesce(e.first_published_at, e.first_seen_at), e.id))[1] AS first_id"
        "  FROM story_events se JOIN events e ON e.id = se.event_id"
        "  WHERE se.story_id = r.story_id AND e.merged_into IS NULL AND se.created_at > r.last_seen_at) n "
        "WHERE r.user_id = :u AND r.story_id = :s"), {"u": str(user_id), "s": str(sid)})).mappings().first()
    if row is None:
        return ReadState(story=str(sid), last_seen_at=None, new_since=None)
    first = str(row["first_id"]) if row["first_id"] else None
    return ReadState(story=str(sid), last_seen_at=row["last_seen_at"],
                     new_since=NewSince(count=row["count"], first_id=first))


class Meter(BaseModel):
    """One allowance over the rolling window. All null = not metered on this plan."""
    used: int | None
    limit: int | None
    remaining: int | None


class EntitlementsResponse(BaseModel):
    plan: Literal["free", "plus"]
    window_hours: int  # the meters count a rolling window, not a calendar day
    lens_reads: Meter
    ask: Meter


@router.get("/api/v1/me/entitlements", response_model=EntitlementsResponse)
async def get_entitlements(user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """The account's plan and what is left of its lens reads and questions: the one place
    the web and the app read them. The gates (402, 429) still decide; this only reports."""
    return await quota.entitlements(db, user_id, await plan_for(db, user_id))
