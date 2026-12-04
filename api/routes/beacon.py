"""POST /api/v1/beacon — count one page view or action (admin dashboard, phase 3).

The web's `track()` and page-view hook post here. Anonymous by design: it takes
an event name and one word, and keeps only a daily count (common/usage.py says
exactly what is and is not kept, and the privacy policy says the same).

Always 204, whatever happened, so a script learns nothing from the answer.

Dropped, nothing counted: anything a declared crawler sends but a view
(before any other work); anything whose word is not on the list; a visitor or
an address past the day's cap (checked first, so a crawler's views cannot write
unbounded rows either); and everything while Redis is away — the caps and the
pairing both live there, and an uncapped counter would let one script write the
numbers investors are shown. An outage undercounts; it never overcounts.

Counted apart as `automated` (views only; that browser's other events count
nothing): a declared crawler, a Chrome on Windows or macOS more than a year old
that is not the last build an old system can run (usage.stale_browser).

Held: an arrival or a view from a browser that has not yet sent the other kind
today from this address. The view is counted as automated/unpaired meanwhile;
when the other kind comes, every held beacon is counted as the reader's and the
unpaired views are taken back (usage.reader). Past the day's cap on arrivals
with no referrer (fresh tabs), a browser's views are automated/flood, its
arrivals count nothing, and everything it was counted for that day as a
reader's (views, arrivals, the visitor) is moved to automated/flood when it trips.

Counted as a reader's: every other event, and a paired view or arrival. The
pairing is once per browser per day, so it is also the day's new visitor, under
a per-address ceiling. A signed-in account is active that day whatever its
browser, unless it declares itself a crawler.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import client_ip, get_current_user_optional
from common import share_links, usage
from common.db import get_db
from common.logging import get_logger
from common.stream import get_redis

router = APIRouter()
logger = get_logger(__name__)


class Beacon(BaseModel):
    e: Literal["view", "arrival", "share", "ask", "lens", "subscribe", "signin", "onboarding", "cta", "tab", "depth",
               "campaign", "heard", "survey", "link", "goal"]
    d: Annotated[str, Field(max_length=48)] = ""
    # An arrival's referrer HOST (never the path) and its ?s= share marker.
    ref: Annotated[str, Field(max_length=253)] = ""
    s: Annotated[str, Field(max_length=16)] = ""


PAIRED = ("arrival", "view")  # the two beacons of one page load


async def _over(r, key: str, cap: int) -> bool:
    """Count one against a daily ceiling; True once it is past it."""
    n = await r.incr(key)
    if n == 1:
        await r.expire(key, usage.TWO_DAYS_S)
    return n > cap


async def _verdict(r, event: str, dim: str, ua: str, day: date, v: str) -> tuple[str, list[tuple[str, str, int]]]:
    """Why a browser is automated (declared | stale), or what usage.reader says
    of a view or an arrival; every other event from a reader's browser is `reader`."""
    if usage.is_bot(ua):
        return "declared", []
    if usage.stale_browser(ua, day):
        return "stale", []
    if event not in PAIRED:
        return "reader", []
    return await usage.reader(r, day.isoformat(), v, event, dim)


def _rows(event: str, dim: str, verdict: str, held: list[tuple[str, str, int]],
          new_visitor: bool) -> list[tuple[str, str, int]]:
    """The (event, dim, n) the verdict writes to usage_daily (the module
    docstring), sorted: every request takes its row locks in one order, or two
    requests completing pairs (one view-first, one arrival-first) deadlock."""
    rows: list[tuple[str, str, int]] = []
    if verdict == "paired":
        # The held views were counted unpaired while they waited; this one was not.
        back = sum(n for kind, _, n in held if kind == "view") - (1 if event == "view" else 0)
        rows = [*held, *([("automated", "unpaired", -back)] if back > 0 else [])]
    elif verdict == "reader":
        rows = [(event, dim, 1)]
    elif verdict == "flood" and held:
        # The cap just tripped: what this browser was counted for today as a
        # reader's is taken back, its views moved to flood. Known edge: the
        # visitor is taken back whenever it paired, even if its address was past
        # NEW_VISITORS_PER_IP_PER_DAY and it was never counted, so visitor-days
        # can read one low (the dashboard clamps at zero).
        views = sum(n for kind, _, n in held if kind == "view") + (1 if event == "view" else 0)
        rows = [*((kind, d, -n) for kind, d, n in held), ("automated", "flood", views)]
    elif event == "view":
        rows = [("automated", "unpaired" if verdict == "held" else verdict, 1)]
    return sorted(rows + ([("visitors", "", 1)] if new_visitor else []))


@router.post("/api/v1/beacon", status_code=204)
async def beacon(
    body: Beacon,
    request: Request,
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> Response:
    ua = request.headers.get("user-agent", "")
    # A declared crawler's views are counted apart; nothing else it sends is
    # counted, so it costs no lookup and no Redis.
    if usage.is_bot(ua) and body.e != "view":
        return Response(status_code=204)
    # A founder link's code counts only when it is a link (common/share_links).
    if body.e in ("link", "goal"):
        dim = await share_links.dimension(db, body.e, body.d)
    else:
        dim = usage.dimension(body.e, body.d, body.ref, body.s)
    if dim is None:
        return Response(status_code=204)
    day = usage.today()
    try:
        r = get_redis()
        salt = await usage.day_salt(r, day.isoformat())
        ip = client_ip(request) or ""
        v, addr = usage.visitor(salt, ip, ua), usage.visitor(salt, ip, "")
        # Two ceilings: per visitor (salt + address + browser), and per address
        # alone — the one a script cannot rotate past by changing its
        # User-Agent (review, 2026-09-23).
        if (await _over(r, f"prism:usage:n:{day.isoformat()}:{v}", usage.EVENTS_PER_VISITOR_PER_DAY)
                or await _over(r, f"prism:usage:ip:{day.isoformat()}:{addr}", usage.EVENTS_PER_IP_PER_DAY)):
            return Response(status_code=204)
        verdict, held = await _verdict(r, body.e, dim, ua, day, v)
        # The pairing hash is per browser per day, so `paired` comes once per visitor.
        new_visitor = verdict == "paired" and not await _over(
            r, f"prism:usage:vip:{day.isoformat()}:{addr}", usage.NEW_VISITORS_PER_IP_PER_DAY)
    except Exception as exc:  # noqa: BLE001 — fail closed: see the module docstring
        logger.warning("beacon_redis_unavailable", error_type=type(exc).__name__)
        return Response(status_code=204)
    for event, d, n in _rows(body.e, dim, verdict, held, new_visitor):
        await usage.bump(db, event, d, day, n)
    # A signed-in account is a person, whatever browser it reads in.
    if user_id is not None and verdict != "declared":
        await usage.active(db, user_id, day)
    return Response(status_code=204)
