"""GET /api/v1/links/{code} — public: where a short link goes (the web's /go/<code>).
Founders make the links at /admin/marketing (api/routes/admin_marketing.py)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common import share_links
from common.db import get_db

router = APIRouter()


class ShortLink(BaseModel):
    """The page a short link opens and the UTM tags it carries."""

    path: str
    tags: dict[str, str]


@router.get("/api/v1/links/{code}", response_model=ShortLink)
async def resolve(code: str, response: Response, db: AsyncSession = Depends(get_db)):
    """Where /go/<code> sends a reader: the page and its tags. An archived link
    still resolves; a posted link must keep working."""
    if not share_links.CODE.fullmatch(code):
        raise HTTPException(status_code=404, detail="No such link")
    row = (await db.execute(text("SELECT code, path, platform, medium, campaign FROM share_links WHERE code = :c"),
                            {"c": code})).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="No such link")
    # The tags never change; the page can (a merge), so the answer is kept briefly.
    response.headers["Cache-Control"] = "public, max-age=300"
    return {"path": await share_links.landing(db, row["path"]), "tags": share_links.tags(dict(row))}
