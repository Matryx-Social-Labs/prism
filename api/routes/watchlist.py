"""Watchlist routes: follows of tickers/sectors + their matching events.

All routes are auth-gated. Since T-035 a watch is the account reader's `follows` row
of kind ticker or sector (api/routes/me.py), so /watchlist and /me/follows are one
list; the old `watchlist` table is a frozen snapshot nothing reads or writes.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.cache_headers import PrivateRoute
from api.deps import get_current_user
from api.routes.me import account_reader, check_room
from common.db import get_db

router = APIRouter(route_class=PrivateRoute)  # one reader's list: never cached

VALID_KINDS = {"ticker", "sector"}


class WatchItem(BaseModel):
    id: str
    kind: str
    value: str


class WatchlistResponse(BaseModel):
    items: list[WatchItem]


class FollowRequest(BaseModel):
    kind: str
    value: str


class WatchEvent(BaseModel):
    id: str
    title: str
    summary: str | None
    sector: str | None
    tickers: list[str]
    catalyst: str | None
    last_updated_at: str


class WatchEventsResponse(BaseModel):
    items: list[WatchEvent]


def _normalize(kind: str, value: str) -> str:
    v = value.strip()
    return v.upper() if kind == "ticker" else v.lower()


# The account reader's watches; no reader row (never written) reads as none.
_WATCHES = text(
    "SELECT f.id, f.kind, f.value FROM follows f JOIN readers r ON r.id = f.reader_id "
    "WHERE r.user_id = :u AND f.kind = ANY(:kinds) ORDER BY f.created_at DESC, f.id"
)


async def _watches(db: AsyncSession, user_id: uuid.UUID):
    return (await db.execute(_WATCHES, {"u": str(user_id), "kinds": sorted(VALID_KINDS)})).mappings().all()


async def _list(db: AsyncSession, user_id: uuid.UUID) -> WatchlistResponse:
    rows = await _watches(db, user_id)
    return WatchlistResponse(
        items=[WatchItem(id=str(r["id"]), kind=r["kind"], value=r["value"]) for r in rows]
    )


@router.get("/api/v1/watchlist", response_model=WatchlistResponse)
async def get_watchlist(
    user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    return await _list(db, user_id)


@router.post("/api/v1/watchlist", response_model=WatchlistResponse)
async def follow(
    body: FollowRequest,
    user_id: uuid.UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if body.kind not in VALID_KINDS:
        raise HTTPException(status_code=422, detail="kind must be 'ticker' or 'sector'")
    value = _normalize(body.kind, body.value)
    if not value or len(value) > 40:
        raise HTTPException(status_code=422, detail="value must be 1-40 chars")
    reader = await account_reader(db, user_id)
    await check_room(db, reader, body.kind, value)
    await db.execute(
        text(
            "INSERT INTO follows (reader_id, kind, value) VALUES (:r, :k, :v) "
            "ON CONFLICT (reader_id, kind, value) DO NOTHING"
        ),
        {"r": str(reader), "k": body.kind, "v": value},
    )
    return await _list(db, user_id)


@router.delete("/api/v1/watchlist", response_model=WatchlistResponse)
async def unfollow(
    kind: str,
    value: str,
    user_id: uuid.UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if kind in VALID_KINDS:  # never another kind of follow through this route
        await db.execute(
            text(
                "DELETE FROM follows f USING readers r WHERE r.id = f.reader_id "
                "AND r.user_id = :u AND f.kind = :k AND f.value = :v"
            ),
            {"u": str(user_id), "k": kind, "v": _normalize(kind, value)},
        )
    return await _list(db, user_id)


@router.get("/api/v1/watchlist/events", response_model=WatchEventsResponse)
async def watchlist_events(
    user_id: uuid.UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    follows = await _watches(db, user_id)
    sectors = [f["value"] for f in follows if f["kind"] == "sector"]
    tickers = [f["value"] for f in follows if f["kind"] == "ticker"]
    if not sectors and not tickers:
        return WatchEventsResponse(items=[])
    # jsonb_exists_any(projection->finance->tickers, :tickers) is the function
    # form of the ?| operator — avoids the `?` clashing with bind-param parsing.
    rows = (
        await db.execute(
            text(
                """
                SELECT id, title, summary, sector, projection, last_updated_at
                FROM events
                WHERE (sector = ANY(:sectors)
                   OR jsonb_exists_any(projection -> 'finance' -> 'tickers', :tickers))
                  AND merged_into IS NULL
                ORDER BY last_updated_at DESC
                LIMIT 40
                """
            ),
            {"sectors": sectors, "tickers": tickers},
        )
    ).mappings().all()
    items = []
    for r in rows:
        finance = (r["projection"] or {}).get("finance") or {}
        items.append(
            WatchEvent(
                id=str(r["id"]),
                title=r["title"],
                summary=r["summary"],
                sector=r["sector"],
                tickers=(finance.get("tickers") or [])[:4],
                catalyst=finance.get("catalyst"),
                last_updated_at=r["last_updated_at"].isoformat(),
            )
        )
    return WatchEventsResponse(items=items)
