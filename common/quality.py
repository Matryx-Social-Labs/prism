"""The pipeline's daily quality figures, what /admin/quality reads (T-019 phase 5):
cost per article, copies the judges found, re-reads whose two orders disagree,
and watched-story fragmentation. Every day is a UTC day; a part not counted is
None, never 0 (the rules common/metrics prints apply here too).
"""

from __future__ import annotations

import asyncio
import re
from collections import Counter
from collections.abc import Awaitable, Callable, Iterable
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

from sqlalchemy import text

from common import spend, timings
from common.config import get_settings
from common.db import session_scope
from common.logging import get_logger

logger = get_logger(__name__)

# Watched stories: a name and a title regex over English record titles (October's
# list; tools/audit_stories reads it too). A coarse net: read the misses.
WATCH = {
    "flydubai": r"flydubai|fly dubai|fz ?1073|machch?h?ar|machar|matchar",
    "iran_war": r"\biran|hormuz|tehran|khamenei|araghchi|pezeshkian|irgc",
    "asian_games": r"asian games|asiad",
    "ukraine_war": r"ukrain|zelensk|kyiv|kremlin",
}
NOT_IRAN_WAR = r"\b(?:kabaddi|irani cup|bus crash|lashes|malware|kiran|asian games|flydubai)\b"


def matches(name: str, title: str | None, watch: dict[str, str] = WATCH) -> bool:
    t = title or ""
    return bool(re.search(watch[name], t, re.I)) and not (name == "iran_war" and re.search(NOT_IRAN_WAR, t, re.I))


def watched(rows: Iterable[tuple[str | None, Any]], watch: dict[str, str] = WATCH) -> dict[str, tuple[int, int, int]]:
    """{name: (records matched, stories they sit in, records in the largest)} over
    rows of (title, story_id); a story_id of None is a record in no story, matched
    but never a story. A name nothing matched is absent."""
    rows = list(rows)
    out = {}
    for name in watch:
        hits = [story for t, story in rows if matches(name, t, watch)]
        if hits:
            placed = Counter(story for story in hits if story is not None)
            out[name] = (len(hits), len(placed), max(placed.values(), default=0))
    return out


# ── Daily quality figures (/admin/quality, T-019 phase 5) ──
# UTC days: the spend ledger and the timings counters are keyed by UTC day and
# cannot be cut back to IST. A part not counted is None, never 0.

COPY_WINDOW = timedelta(hours=72)  # correlation/merge.PAIR_WINDOW; common never imports correlation, a test pins it
QUALITY_TIMEOUT = "5s"  # per figure: one slow statement costs its own figure, not the page
UTC_DAY = "(({col}) AT TIME ZONE 'UTC')::date"
QUALITY_FIGURES = (
    {"key": "cost_per_article", "label": "Model cost per article", "unit": "usd",
     "source": "spend ledger (Redis, per UTC day) · articles.fetched_at",
     "note": "All model spend the ledger recorded that day, every stage and refused calls included, over the "
             "articles fetched that day; a call with no price is recorded at $0, so this is a lower bound, a day's "
             "spend includes work on articles fetched earlier (late stages, backfills, work that is not per "
             "article), and it does not say which stage the money went to."},
    {"key": "copies_found", "label": "copies the judges found", "unit": "ratio",
     "source": "events · event_memberships · event_match_verdicts",
     "note": "Records first seen that day that were merged into another, or whose founding report the judge read "
             "as the same happening as a record first seen up to 72 hours before (the lower of both orders when "
             "both were asked, at or above the floor), over every record first seen that day, judged or not (a "
             "day the judge ran for only some hours reads low); it counts only pairs "
             "the judges were asked about, so it is not the duplicate rate: copies the candidate search never "
             "reached, most cross-language ones among them, are not counted; the last two days are still being "
             "judged, and since a merge (a repair tool's included) has no 72-hour limit, any earlier day can "
             "still move."},
    {"key": "order_split", "label": "Re-reads whose two orders disagree", "unit": "ratio",
     "source": "timings counters escalate.read and escalate.order_split (Redis, per UTC day)",
     "note": "Of the escalation re-reads that day, which read a report and a record in both orders, those whose "
             "two readings fell on opposite sides of the attach line; it does not measure the first reading, the "
             "story judge, or a disagreement that stays on one side of the line; it includes any re-read a repair "
             "tool made against the same Redis, and the two counters are written apart, so a lost write skews it "
             "(a lost split lowers it, a lost read raises it; a day with more splits than reads is left out)."},
    {"key": "fragmentation", "label": "Share of a watched story's records in its largest story", "unit": "ratio",
     "source": "events.title · story_events · stories (served only)",
     "note": "For each watched story (a title pattern from the October 2026 watch list), the share of the records "
             "first seen that day whose title matches that sit in the one story holding most of them (1 means not "
             "split; a record in no story, or only in a story readers are not served, counts in n and in no "
             "story); it is read as of now, not as a reader saw it that day, and it does not see splits across "
             "days or records the pattern misses or wrongly catches."},
)
COPIES_SQL = f"""
WITH r AS (
    SELECT e.id, e.merged_into, e.first_seen_at, f.article_id AS founder
    FROM events e
    -- a merged record has no founder left: its members moved to the survivor
    LEFT JOIN LATERAL (SELECT m.article_id FROM event_memberships m
                       WHERE m.event_id = e.id AND m.match_type = 'new_event' LIMIT 1) f ON true
    WHERE e.last_updated_at >= :a AND e.first_seen_at >= :a AND e.first_seen_at < :b)
SELECT {UTC_DAY.format(col="r.first_seen_at")} AS d, count(*) AS n,
       count(*) FILTER (WHERE r.merged_into IS NOT NULL OR EXISTS (
           SELECT 1 FROM event_match_verdicts v JOIN events y ON y.id = v.event_id
           -- not a record folded into r itself: counted once, through its own merged_into (chains are
           -- flattened to the survivor, correlation/merge.apply)
           WHERE v.article_id = r.founder AND v.noul >= :floor AND y.merged_into IS DISTINCT FROM r.id
             AND y.first_seen_at >= r.first_seen_at - CAST(:window AS interval) AND y.first_seen_at < r.first_seen_at
             -- asked both ways, the lower counts (correlation/merge._known)
             AND coalesce((SELECT min(w.noul) FROM event_match_verdicts w
                           JOIN event_memberships my ON my.article_id = w.article_id AND my.match_type = 'new_event'
                           WHERE my.event_id = y.id AND w.event_id = r.id), v.noul) >= :floor)) AS num,
       bool_or(EXISTS (SELECT 1 FROM event_match_verdicts p WHERE p.article_id = r.founder AND p.mode = 'pair')) AS ran
FROM r GROUP BY 1"""
FRAGMENTS_SQL = f"""
SELECT {UTC_DAY.format(col="e.first_seen_at")} AS d, e.title, st.id AS story_id
FROM events e
LEFT JOIN story_events se ON se.event_id = e.id
-- served stories only (the reader's queries skip shadow ones); a record in none is in no story
LEFT JOIN stories st ON st.id = se.story_id AND st.merged_into IS NULL AND st.status <> 'shadow'
WHERE e.merged_into IS NULL AND e.last_updated_at >= :a AND e.first_seen_at >= :a AND e.first_seen_at < :b"""


def _point(d: date, num: float | None, n: int | None, digits: int = 3) -> dict[str, Any]:
    return {"day": d.isoformat(), "num": num, "n": n,
            "value": round(num / n, digits) if n and num is not None else None}


def _bounds(ds: list[date]) -> dict[str, datetime]:
    return {"a": datetime.combine(ds[0], time(), UTC), "b": datetime.combine(ds[-1] + timedelta(days=1), time(), UTC)}


async def _cost(ds: list[date]) -> dict[str, Any]:
    # spend.days has no read timeout of its own: a stalled Redis must fail this figure, not hang the page.
    ledger = {x["day"]: x for x in await asyncio.wait_for(spend.days(len(ds), ds[-1]), timings.READ_TIMEOUT_S)}
    async with session_scope(QUALITY_TIMEOUT) as s:
        fetched = dict((await s.execute(text(
            f"SELECT {UTC_DAY.format(col='fetched_at')}, count(*) FROM articles "
            "WHERE fetched_at >= :a AND fetched_at < :b GROUP BY 1"), _bounds(ds))).all())
    # 6 digits: a cost per article is a fraction of a cent, which 3 would print as 0.
    return {"days": [_point(d, x["cost"], fetched.get(d, 0), 6) if (x := ledger[d.isoformat()])["recorded"]
                     else _point(d, None, None) for d in ds]}


async def _copies(ds: list[date]) -> dict[str, Any]:
    floor = get_settings().prism_event_verify_min
    async with session_scope(QUALITY_TIMEOUT) as s:
        rows = {r.d: r for r in (await s.execute(text(COPIES_SQL),
                                                 {**_bounds(ds), "floor": floor, "window": COPY_WINDOW})).all()}
    late = ds[-1] - timedelta(days=1)  # the merge pass looks back two days: these may still change
    return {"floor": floor, "days": [
        # Null only when the pass asked nothing that day and nothing was merged: a merge is never hidden.
        {**(_point(d, r.num, r.n) if (r := rows.get(d)) and (r.ran or r.num) else _point(d, None, None)),
         **({"provisional": True} if d >= late else {})} for d in ds]}


async def _order_split(ds: list[date]) -> dict[str, Any]:
    counted = {x["day"]: {c["name"]: c["n"] for c in x["counters"]} for x in await timings.days(len(ds), ds[-1])}
    return {"days": [_split_point(d, counted[d.isoformat()]) for d in ds]}


def _split_point(d: date, c: dict[str, int]) -> dict[str, Any]:
    # The split field is written only when one happens: re-reads counted and no split field is 0 split.
    read, split = c.get("escalate.read"), c.get("escalate.order_split", 0)
    # No read field: not counted. More splits than reads: a lost write, not a figure.
    return _point(d, split, read) if read is not None and split <= read else _point(d, None, None)


async def _fragmentation(ds: list[date]) -> dict[str, Any]:
    async with session_scope(QUALITY_TIMEOUT) as s:
        rows = (await s.execute(text(FRAGMENTS_SQL), _bounds(ds))).all()
    # The regexes run here (the watch list's \b is a backspace in a Postgres regex), off the event loop.
    by_day = await asyncio.to_thread(_watched_by_day, rows, ds)

    def point(d: date, got: tuple[int, int, int] | None) -> dict[str, Any]:
        n, stories, largest = got or (0, 0, None)
        # None placed in a served story yet: no share, which 0.0 would print as fully split.
        return {**_point(d, largest, n), "stories": stories, **({} if largest else {"value": None})}

    return {"watched": [{"name": name, "days": [point(d, by_day[d].get(name)) for d in ds]} for name in WATCH]}


def _watched_by_day(rows: list[Any], ds: list[date]) -> dict[date, dict[str, tuple[int, int, int]]]:
    titles: dict[date, list[tuple[str | None, Any]]] = {}
    for r in rows:
        titles.setdefault(r.d, []).append((r.title, r.story_id))
    return {d: watched(titles.get(d, ())) for d in ds}


async def _figure(meta: dict[str, str], read: Callable[[list[date]], Awaitable[dict]], ds: list[date]) -> dict:
    try:
        return {**meta, **await read(ds)}
    except Exception:  # noqa: BLE001 — one figure that cannot be read must not blank the other three
        logger.exception("quality_figure_unavailable", figure=meta["key"])
        return {**meta, "absent": "unavailable"}


async def quality(days: int, today: date | None = None) -> dict[str, Any]:
    """The last `days` UTC days of the pipeline's quality figures, oldest first:
    each day {day, num, n, value}, value None when n is 0 or nothing was counted.
    Each figure is read in its own transaction; one that fails comes back
    `absent: "unavailable"` and is logged."""
    end = today or datetime.now(UTC).date()
    ds = [end - timedelta(days=i) for i in range(days - 1, -1, -1)]
    readers = {"cost_per_article": _cost, "copies_found": _copies, "order_split": _order_split,
               "fragmentation": _fragmentation}
    return {"range": {"days": days, "start": ds[0].isoformat(), "end": end.isoformat(), "tz": "UTC"},
            "figures": [await _figure(meta, readers[meta["key"]], ds) for meta in QUALITY_FIGURES]}
