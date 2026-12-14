"""What a reader follows, on the server (T-035), for an account or a signed-out browser.

A reader is resolved, never named: no request carries a reader id. A session resolves
to the account's reader; otherwise the HttpOnly `prism_reader` cookie resolves, by its
sha256, to a device reader. A cookie value the server did not issue is never adopted
(it resolves to no one), and a cookie counts on a write only from one of our own pages
(`api.deps._origin_ok`, the session cookie's rule). A GET never writes: no reader is
created and none is touched. The account's reader is created on its first write; a
device reader is issued on the first signed-out follow, capped per address
(common/quota). Signing in merges a device into the account only through the explicit
POST /me/follows/merge.
"""

import hashlib
import re
import secrets
import uuid
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.cache_headers import PrivateRoute
from api.deps import _origin_ok, client_ip, get_current_user, get_current_user_optional
from common import regions, subjects
from common.config import get_settings
from common.db import get_db
from common.quota import MAX_FOLLOWS_PER_READER, reader_issue_refused

router = APIRouter(route_class=PrivateRoute)

READER_COOKIE = "prism_reader"
READER_COOKIE_MAX_AGE_S = 400 * 86400  # the longest a browser keeps a cookie
TICKER = re.compile(r"[A-Z0-9.&-]{1,20}")
MAX_MERGE_HOPS = 50  # a story merged into a merged story…; a cycle stops here and is refused

FollowKind = Literal["story", "entity", "subject", "state", "ticker"]
# `sector` is the watchlist's legacy kind: listed here, written only through /watchlist.
StoredKind = Literal["story", "entity", "subject", "state", "ticker", "sector"]


def _survivor(table: str, served: str = "true"):
    """SQL: the row `:i` resolves to along `merged_into` (a merged story, a folded
    entity), kept only where `served` holds of it. Both arguments are literals."""
    return text(f"""
    WITH RECURSIVE chain(id, merged_into, hops) AS (
        SELECT id, merged_into, 0 FROM {table} WHERE id = :i
        UNION ALL
        SELECT t.id, t.merged_into, c.hops + 1 FROM {table} t JOIN chain c ON t.id = c.merged_into
        WHERE c.hops < :max_hops
    )
    SELECT t.id FROM chain c JOIN {table} t ON t.id = c.id WHERE c.merged_into IS NULL AND {served}
""")


# A shadow story is never served (common/stories: `status <> 'shadow'`), so it cannot be followed.
_SERVED_STORY = _survivor("stories", "t.status <> 'shadow'")
_ANY_STORY = _survivor("stories")
_ENTITY = _survivor("entities")


class FollowBody(BaseModel):
    kind: FollowKind
    value: str = Field(min_length=1, max_length=200)
    alerts: bool | None = None  # omitted: on for a new follow, unchanged for an existing one


class FollowItem(BaseModel):
    kind: StoredKind
    value: str
    alerts: bool
    created_at: datetime


class FollowsResponse(BaseModel):
    items: list[FollowItem]


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _cookie_hash(request: Request) -> str | None:
    """The cookie's hash. Every write checks the origin before it reads the cookie
    (`_refuse_other_sites`, the merge's own check); a GET passes `_origin_ok` anyway."""
    raw = request.cookies.get(READER_COOKIE)
    return _hash(raw) if raw else None


def _refuse_other_sites(request: Request, user_id: uuid.UUID | None) -> None:
    """A write the cookie would carry must come from our own page. A bearer is not
    ambient, so a write it authenticates passes; anything else is refused outright,
    so another site's page is never issued a reader either."""
    if user_id is None and not _origin_ok(request):
        raise HTTPException(status_code=403, detail="a write from another site's page")


def _cap_exceeded() -> HTTPException:
    return HTTPException(status_code=422, detail={
        "error": f"a reader follows at most {MAX_FOLLOWS_PER_READER} things", "cap": MAX_FOLLOWS_PER_READER})


async def check_room(db: AsyncSession, reader: uuid.UUID, kind: str, value: str) -> None:
    """422 unless this follow exists already or the reader is under the cap.
    Call it on the locked reader (`_writing_reader`, `account_reader`)."""
    room = await db.scalar(text(
        "SELECT EXISTS (SELECT 1 FROM follows WHERE reader_id = :r AND kind = :k AND value = :v) "
        "OR (SELECT count(*) FROM follows WHERE reader_id = :r) < :cap"),
        {"r": str(reader), "k": kind, "v": value, "cap": MAX_FOLLOWS_PER_READER})
    if not room:
        raise _cap_exceeded()


async def _find_reader(db: AsyncSession, request: Request, user_id: uuid.UUID | None) -> uuid.UUID | None:
    """The caller's reader if it exists. Creates and touches nothing."""
    if user_id is not None:
        return await db.scalar(text("SELECT id FROM readers WHERE user_id = :u"), {"u": str(user_id)})
    h = _cookie_hash(request)
    return await db.scalar(text("SELECT id FROM readers WHERE token_hash = :h"), {"h": h}) if h else None


async def account_reader(db: AsyncSession, user_id: uuid.UUID) -> uuid.UUID:
    """The account's reader, created on its first write. The upsert locks the row, so
    one reader's writes run one at a time and the follow cap holds exactly."""
    return await db.scalar(text(
        "INSERT INTO readers (user_id) VALUES (:u) "
        "ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now() RETURNING id"), {"u": str(user_id)})


async def _writing_reader(
    db: AsyncSession, request: Request, response: Response, user_id: uuid.UUID | None
) -> uuid.UUID:
    """The reader a write lands on, row-locked and touched: the account's, else the
    cookie's (its cookie renewed, so a reader who keeps following keeps the cookie),
    else a new device reader issued to this browser."""
    if user_id is not None:
        return await account_reader(db, user_id)
    h = _cookie_hash(request)
    found = h and await db.scalar(
        text("UPDATE readers SET last_seen_at = now() WHERE token_hash = :h RETURNING id"), {"h": h})
    if found:
        _set_cookie(response, request.cookies[READER_COOKIE])
        return found
    return await _issue(db, request, response)


async def _issue(db: AsyncSession, request: Request, response: Response) -> uuid.UUID:
    refused = await reader_issue_refused(client_ip(request))
    if refused == "down":
        raise HTTPException(status_code=503, detail="following is unavailable for a moment; try again")
    if refused:
        raise HTTPException(status_code=429, detail="too many new readers from this address today")
    token = secrets.token_urlsafe(32)
    reader = await db.scalar(text("INSERT INTO readers (token_hash) VALUES (:h) RETURNING id"), {"h": _hash(token)})
    _set_cookie(response, token)
    return reader


def _cookie_attrs() -> dict:
    s = get_settings()
    return {"path": "/", "domain": s.prism_cookie_domain or None, "secure": s.prism_cookie_secure,
            "httponly": True, "samesite": "lax"}


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(READER_COOKIE, token, max_age=READER_COOKIE_MAX_AGE_S, **_cookie_attrs())


def _clear_cookie(response: Response) -> None:
    response.delete_cookie(READER_COOKIE, **_cookie_attrs())


async def _value(db: AsyncSession, kind: str, raw: str) -> str:
    """The stored form of a value of this kind, or 422. A story or entity resolves along
    `merged_into` to the row that survived; a story that is not served is unknown."""
    v = raw.strip()
    if kind == "ticker":
        v = v.upper()
        ok = bool(TICKER.fullmatch(v))
    elif kind == "subject":
        ok = subjects.is_valid(v)
    elif kind == "state":
        ok = regions.is_valid_state(v)
    else:
        v = await _row_id(db, kind, v) or ""
        ok = bool(v)
    if not ok:
        raise HTTPException(status_code=422, detail=f"not a known {kind}")
    return v


async def _row_id(db: AsyncSession, kind: str, raw: str) -> str | None:
    try:
        uid = uuid.UUID(raw)
    except ValueError:
        return None
    found = await db.scalar(_SERVED_STORY if kind == "story" else _ENTITY, {"i": uid, "max_hops": MAX_MERGE_HOPS})
    return str(found) if found else None


async def _list(db: AsyncSession, reader: uuid.UUID | None, kind: str | None = None) -> FollowsResponse:
    if reader is None:
        return FollowsResponse(items=[])
    rows = (await db.execute(text(
        "SELECT kind, value, alerts, created_at FROM follows "
        "WHERE reader_id = :r AND (CAST(:k AS text) IS NULL OR kind = :k) ORDER BY created_at DESC, id"),
        {"r": str(reader), "k": kind})).mappings().all()
    return FollowsResponse(items=[FollowItem(**r) for r in rows])


@router.get("/api/v1/me/follows", response_model=FollowsResponse)
async def list_follows(
    request: Request,
    kind: StoredKind | None = None,
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
):
    """Everything this reader follows (at most 500, so one page), newest first."""
    return await _list(db, await _find_reader(db, request, user_id), kind)


@router.post("/api/v1/me/follows", response_model=FollowsResponse)
async def follow(
    body: FollowBody,
    request: Request,
    response: Response,
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
):
    """Follow one thing, or change an existing follow's alerts. Signed out with no
    reader yet, this issues one (the `prism_reader` cookie)."""
    _refuse_other_sites(request, user_id)
    value = await _value(db, body.kind, body.value)
    reader = await _writing_reader(db, request, response, user_id)
    await check_room(db, reader, body.kind, value)
    params = {"r": str(reader), "k": body.kind, "v": value, "a": body.alerts}
    await db.execute(text(
        "INSERT INTO follows (reader_id, kind, value, alerts) VALUES (:r, :k, :v, coalesce(CAST(:a AS boolean), true)) "
        "ON CONFLICT (reader_id, kind, value) DO UPDATE SET alerts = coalesce(CAST(:a AS boolean), follows.alerts)"),
        params)
    return await _list(db, reader)


@router.delete("/api/v1/me/follows", response_model=FollowsResponse)
async def unfollow(
    request: Request,
    kind: FollowKind,
    value: str = Query(min_length=1, max_length=200),
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
):
    """Stop following one thing. Creates no reader; unfollowing what is not followed is a no-op.
    The value is matched as stored, never re-validated: a ticker saved through /watchlist's
    looser rule, or a follow of an entity or story whose row is gone, can always be removed."""
    _refuse_other_sites(request, user_id)
    reader = await _find_reader(db, request, user_id)
    if reader is not None:
        await db.execute(text("DELETE FROM follows WHERE reader_id = :r AND kind = :k AND value = ANY(:v)"),
                         {"r": str(reader), "k": kind, "v": await _stored_forms(db, kind, value)})
    return await _list(db, reader)


async def _stored_forms(db: AsyncSession, kind: str, raw: str) -> list[str]:
    """What a follow of this value may be stored as: a story's id and, if it resolves, its survivor."""
    v = raw.strip()
    if kind == "ticker":
        return [v.upper()]
    if kind != "story":
        return [v]
    try:
        uid = uuid.UUID(v)
    except ValueError:
        return [v]
    survivor = await db.scalar(_ANY_STORY, {"i": uid, "max_hops": MAX_MERGE_HOPS})
    return [str(uid), str(survivor)] if survivor else [str(uid)]


@router.post("/api/v1/me/follows/merge", response_model=FollowsResponse)
async def merge_device_follows(
    request: Request,
    response: Response,
    user_id: uuid.UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Move this browser's signed-out follows into the account, once, after sign-in.

    The device row is locked first, so two merges with one cookie cannot both copy;
    the second (or any replay) finds no device and changes nothing. A follow both
    sides have keeps alerts on if either had them on. Past the 500 cap the whole
    merge is refused (422) and nothing changes: the device keeps its follows and its
    cookie, so nothing is lost without the client being told."""
    if not _origin_ok(request):
        raise HTTPException(status_code=403, detail="a write from another site's page")
    h = _cookie_hash(request)
    device = h and await db.scalar(text("SELECT id FROM readers WHERE token_hash = :h FOR UPDATE"), {"h": h})
    if device:
        await _absorb_device(db, device, await account_reader(db, user_id))
    if request.cookies.get(READER_COOKIE):
        _clear_cookie(response)
    return await _list(db, await _find_reader(db, request, user_id))


async def _absorb_device(db: AsyncSession, device: uuid.UUID, account: uuid.UUID) -> None:
    ids = {"a": str(account), "d": str(device)}
    total = await db.scalar(text(
        "SELECT count(*) FROM (SELECT DISTINCT kind, value FROM follows WHERE reader_id IN (:a, :d)) t"), ids)
    if total > MAX_FOLLOWS_PER_READER:
        raise _cap_exceeded()
    await db.execute(text(
        "INSERT INTO follows (reader_id, kind, value, alerts, created_at) "
        "SELECT :a, kind, value, alerts, created_at FROM follows WHERE reader_id = :d "
        "ON CONFLICT (reader_id, kind, value) DO UPDATE SET alerts = follows.alerts OR EXCLUDED.alerts"), ids)
    # What the browser was told goes with its follows (notify/, T-036), or the account is told it again
    # and the day's cap starts over; the delete below would cascade it away.
    await db.execute(text(
        "INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, story_id, event_id, payload, "
        "created_at) SELECT :a, kind, dedupe, local_date, status, story_id, event_id, payload, created_at "
        "FROM notification_log WHERE reader_id = :d ON CONFLICT (reader_id, dedupe) DO NOTHING"), ids)
    await db.execute(text("DELETE FROM readers WHERE id = :d"), ids)
