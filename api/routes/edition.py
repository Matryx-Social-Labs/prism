"""The day's edition (T-038): the stored document, the same for every reader in a language;
and the founders' preview, pin and remove of it (`admin`, internal in api/main.ROUTERS).

GET    /api/v1/admin/edition/{date}                     — what the next write would store, whatever the switch
PUT    /api/v1/admin/edition/{date}/overrides/{event_id} — pin or remove a record that day (audited)
DELETE /api/v1/admin/edition/{date}/overrides/{event_id} — clear it (audited)
A pin or a remove rewrites that day's stored edition in the same transaction, when there is one.
"""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, BeforeValidator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import require_admin_user
from api.routes.hubs import parse_day
from api.schemas import EditionOut
from common import outlets
from common.admin_audit import audit
from common.config import get_settings
from common.db import get_db
from common.languages import LANGUAGES
from correlation.edition import (
    EDITION_HOUR,
    build,
    candidates,
    overrides,
    ranked,
    read_edition,
    select,
    write_editions,
)

router = APIRouter()
admin = APIRouter()
PRIVATE = {"Cache-Control": "no-store"}
RUNNERS_UP = 10


def _day(value: str) -> dt.date:
    """YYYY-MM-DD only: a datetime or a timestamp for the same day is another cache key."""
    if (day := parse_day(value)) is None:
        raise ValueError("a date as YYYY-MM-DD")
    return day


Day = Annotated[dt.date, BeforeValidator(_day)]
Lang = Annotated[str, Query(pattern=f"^({'|'.join(LANGUAGES)})$")]


@router.get("/api/v1/edition/{date}", response_model=EditionOut)
async def get_edition(date: Day, lang: Lang = "en", db: AsyncSession = Depends(get_db)):
    """404 until that day's edition is written in `lang`, and while PRISM_EDITION is not live; the
    detail names the hour it is written (EDITION_HOUR, IST). A day written with no items is a 200."""
    doc = await read_edition(db, date, lang) if get_settings().prism_edition == "live" else None
    if doc is None:
        raise HTTPException(status_code=404, detail={"error": "edition not written", "date": date.isoformat(),
                                                     "lang": lang, "edition_hour": EDITION_HOUR,
                                                     "timezone": "Asia/Kolkata"})
    return doc


class Override(BaseModel):
    action: Literal["pin", "remove"]


@admin.get("/api/v1/admin/edition/{date}")
async def preview(response: Response, date: Day, lang: Lang = "en", _: str = Depends(require_admin_user),
                  db: AsyncSession = Depends(get_db)):
    """The document the next write would store, each item marked `pinned`; what is stored; the next
    RUNNERS_UP eligible records not chosen; and the day's overrides."""
    response.headers.update(PRIVATE)
    reg, rows, ovs = await outlets.registry(db), await candidates(db, date), await overrides(db, date)
    actions = {o["event_id"]: o["action"] for o in ovs}
    chosen = select(rows, reg, actions)
    doc = (await build(db, date, chosen, reg))[lang]
    taken = {r["id"] for r in chosen}
    runners = [r for r in ranked(rows, reg) if r["id"] not in taken and actions.get(r["id"]) != "remove"][:RUNNERS_UP]
    titles = dict((await db.execute(text("SELECT id::text, title FROM events WHERE id = ANY(CAST(:i AS uuid[]))"),
                                    {"i": [r["id"] for r in runners]})).all())
    stored = await read_edition(db, date, lang)
    return {**doc, "items": [{**i, "pinned": actions.get(i["id"]) == "pin"} for i in doc["items"]],
            "switch": get_settings().prism_edition, "edition_hour": EDITION_HOUR,
            "stored": {"version": stored["version"], "updated_at": stored["updated_at"]} if stored else None,
            "runners_up": [{"id": r["id"], "title": titles.get(r["id"]), "subject": r["subject"],
                            "outlets": r["outlets"], "languages": r["languages"]} for r in runners],
            "overrides": [{**o, "created_at": o["created_at"].isoformat()} for o in ovs]}


async def _rewrite(db: AsyncSession, date: dt.date) -> int:
    """That day's stored edition rewritten now, so a remove does not wait for the next tick; none stored, none written.
    The rewrite re-ranks the day's window as it stands now, so a past day's edition may change by more than the
    one record; write_editions takes the day's lock first, so it cannot cross a worker's write."""
    stored = (await db.execute(text("SELECT 1 FROM editions WHERE date = :d LIMIT 1"), {"d": date})).first()
    return await write_editions(db, date, dt.datetime.now(dt.UTC)) if stored else 0


@admin.put("/api/v1/admin/edition/{date}/overrides/{event_id}")
async def set_override(response: Response, date: Day, event_id: UUID, body: Override,
                       actor: str = Depends(require_admin_user), db: AsyncSession = Depends(get_db)):
    """Only a record that day's edition can hold (an eligible candidate of its window), else 404."""
    response.headers.update(PRIVATE)
    eid = str(event_id)
    if eid not in {r["id"] for r in ranked(await candidates(db, date), await outlets.registry(db))}:
        raise HTTPException(status_code=404, detail="Not a record this day's edition can hold")
    await db.execute(text("INSERT INTO edition_overrides (date, event_id, action, actor) VALUES (:d, :e, :a, :w) "
                          "ON CONFLICT (date, event_id) DO UPDATE "
                          "SET action = EXCLUDED.action, actor = EXCLUDED.actor, created_at = now()"),
                     {"d": date, "e": eid, "a": body.action, "w": actor})
    await audit(db, actor, f"edition.{body.action}", f"{date}/{eid}")
    rewritten = await _rewrite(db, date)
    await db.commit()
    return {"date": date.isoformat(), "event_id": eid, "action": body.action, "rewritten": rewritten}


@admin.delete("/api/v1/admin/edition/{date}/overrides/{event_id}")
async def clear_override(response: Response, date: Day, event_id: UUID, actor: str = Depends(require_admin_user),
                         db: AsyncSession = Depends(get_db)):
    response.headers.update(PRIVATE)
    eid = str(event_id)
    was = (await db.execute(text("DELETE FROM edition_overrides WHERE date = :d AND event_id = :e RETURNING action"),
                            {"d": date, "e": eid})).scalar()
    if was is None:
        raise HTTPException(status_code=404, detail="No pin or remove on that record that day")
    await audit(db, actor, "edition.clear", f"{date}/{eid}", {"was": was})
    rewritten = await _rewrite(db, date)
    await db.commit()
    return {"date": date.isoformat(), "event_id": eid, "action": None, "rewritten": rewritten}
