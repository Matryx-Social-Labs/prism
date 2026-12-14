"""The day's edition (T-038): the stored document, the same for every reader in a language."""

import datetime as dt
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BeforeValidator
from sqlalchemy.ext.asyncio import AsyncSession

from api.routes.hubs import parse_day
from api.schemas import EditionOut
from common.config import get_settings
from common.db import get_db
from common.languages import LANGUAGES
from correlation.edition import EDITION_HOUR, read_edition

router = APIRouter()


def _day(value: str) -> dt.date:
    """YYYY-MM-DD only: a datetime or a timestamp for the same day is another cache key."""
    if (day := parse_day(value)) is None:
        raise ValueError("a date as YYYY-MM-DD")
    return day


@router.get("/api/v1/edition/{date}", response_model=EditionOut)
async def get_edition(
    date: Annotated[dt.date, BeforeValidator(_day)],
    lang: Annotated[str, Query(pattern=f"^({'|'.join(LANGUAGES)})$")] = "en",
    db: AsyncSession = Depends(get_db),
):
    """404 until that day's edition is written in `lang`, and while PRISM_EDITION is not live; the
    detail names the hour it is written (EDITION_HOUR, IST). A day written with no items is a 200."""
    doc = await read_edition(db, date, lang) if get_settings().prism_edition == "live" else None
    if doc is None:
        raise HTTPException(status_code=404, detail={"error": "edition not written", "date": date.isoformat(),
                                                     "lang": lang, "edition_hour": EDITION_HOUR,
                                                     "timezone": "Asia/Kolkata"})
    return doc
