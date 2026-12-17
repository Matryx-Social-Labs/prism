"""The numbers behind /admin (admin dashboard, phase C): visits, sign-ups,
engagement, money, demand and supply, for a period and the one before it.

RULES THE DASHBOARD PRINTS UNDER EVERY FIGURE:
- Every number is counted from a table, and says which (`source`). Nothing is
  estimated, extrapolated or invented (CLAUDE.md: no invented numbers).
- Days are IST days, the product's one clock.
- A series that began at deploy says so: `counting_since` is the first day its
  table holds, and days before it are None — not zero. A visit that was never
  recorded is not a day nobody came.
- Small n is shown as counts; the web decides when a share may be a percentage.

What cannot be computed is left out rather than approximated: monthly unique
visitors (the visitor hash changes daily, by design — common/usage.py), and
revenue history (subscriptions keep no status history, so MRR is "now" only).
"""

from __future__ import annotations

import asyncio
import re
from collections import Counter
from collections.abc import Awaitable, Callable, Iterable
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common import billing, budget, spend, timings, usage
from common.config import get_settings
from common.db import session_scope
from common.logging import get_logger

logger = get_logger(__name__)

DAY_IST = "(({col}) AT TIME ZONE 'Asia/Kolkata')::date"
# An outlet's median is printed only over this many shared events: a median of
# one event is an anecdote.
LAG_MIN_EVENTS = 5
LAG_MAX = "interval '7 days'"  # a "report" a week after the first is a new story
# raw_items.relevance: pending | relevant | rejected | duplicate (common/models.py)
RELEVANT = "relevance = 'relevant'"


def window(days: int, today: date | None = None) -> dict[str, date]:
    end = today or usage.today()
    start = end - timedelta(days=days - 1)
    return {"start": start, "end": end, "prev_start": start - timedelta(days=days), "prev_end": start - timedelta(days=1)}


def _days(w: dict[str, date]) -> list[date]:
    return [w["start"] + timedelta(days=i) for i in range((w["end"] - w["start"]).days + 1)]


def _prev_days(w: dict[str, date]) -> list[date]:
    return [w["prev_start"] + timedelta(days=i) for i in range((w["prev_end"] - w["prev_start"]).days + 1)]


def _row(key: str, label: str, current: Any, previous: Any, source: str, *, series: list | None = None,
         prev_series: list | None = None, unit: str = "count", note: str | None = None) -> dict[str, Any]:
    """One measure. `series` is the period day by day; `prev_series` the period
    before, day by day, so a chart can lay one over the other."""
    return {"key": key, "label": label, "current": current, "previous": previous, "series": series,
            "prev_series": prev_series, "unit": unit, "source": source, "note": note}


async def _usage(db: AsyncSession, w: dict[str, date], event: str, since: date | None) -> dict[str, Any]:
    """One usage_daily event: totals now and before, the daily series, and the
    split by its word. A row is never read below zero: a take-back whose
    count rolled back (api/routes/beacon.py) must not show a negative day."""
    rows = (await db.execute(text(
        "SELECT day, dim, greatest(count, 0) AS count FROM usage_daily WHERE event = :e AND day BETWEEN :a AND :b"),
        {"e": event, "a": w["prev_start"], "b": w["end"]})).mappings().all()
    by_day: dict[date, int] = {}
    by_day_before: dict[date, int] = {}
    by_dim_day: dict[str, dict[date, int]] = {}
    now: dict[str, int] = {}
    before: dict[str, int] = {}
    for r in rows:
        if r["day"] >= w["start"]:
            by_day[r["day"]] = by_day.get(r["day"], 0) + r["count"]
            now[r["dim"]] = now.get(r["dim"], 0) + r["count"]
            days = by_dim_day.setdefault(r["dim"] or "—", {})
            days[r["day"]] = days.get(r["day"], 0) + r["count"]
        else:
            by_day_before[r["day"]] = by_day_before.get(r["day"], 0) + r["count"]
            before[r["dim"]] = before.get(r["dim"], 0) + r["count"]

    def counted(d: date, values: dict[date, int]) -> int | None:
        return None if since is None or d < since else values.get(d, 0)

    series = [counted(d, by_day) for d in _days(w)]
    prev = sum(before.values()) if since is not None and since <= w["prev_end"] else None
    return {"current": sum(now.values()) if since is not None else None, "previous": prev, "series": series,
            "prev_series": [counted(d, by_day_before) for d in _prev_days(w)],
            # Each word's own day-by-day, for a stacked chart.
            "split_series": {dim: [counted(d, days) for d in _days(w)] for dim, days in by_dim_day.items()},
            "split": sorted(({"label": k or "—", "current": v, "previous": before.get(k, 0) if prev is not None else None}
                             for k, v in now.items()), key=lambda x: -x["current"]),
            # Every word's count in the period before, including words with none now
            # (the split above lists only words counted in this period); None when uncounted.
            "before": before if prev is not None else None}


def _since_label(since: date | None) -> str:
    return f"counting since {since:%-d %b}" if since else "nothing counted yet"


# Why a view is not a reader's (api/routes/beacon.py), in words.
AUTOMATED_WHY = {
    "declared": "declared crawler",
    "stale": "Chrome on Windows or macOS over a year old",
    "unpaired": "no arrival from the same address and browser",
    "flood": f"more than {usage.ARRIVALS_PER_VISITOR_PER_DAY} arrivals with no referrer from one address and browser",
}


async def visits(db: AsyncSession, w: dict[str, date], since: date | None,
                 automated_since: date | None = None) -> dict[str, Any]:
    """`automated_since` is the first day automated views were counted apart
    (dashboard reads it); before it they were inside page views, so its days
    before are None."""
    src = f"usage_daily · {_since_label(since)}"
    auto = await _usage(db, w, "automated", automated_since)
    readers = (f" Readers only from {automated_since:%-d %b}; before that, automated traffic was inside."
               if automated_since else " Automated traffic is not yet counted apart, so it is inside.")
    vis = await _usage(db, w, "visitors", since)
    views = await _usage(db, w, "view", since)
    arr = await _usage(db, w, "arrival", since)
    shares = await _usage(db, w, "share", since)
    # Launch attribution (06 §2.1–2.3): the word a link carried, what readers
    # say brought them, the post-read question, and visits that read on.
    campaigns = await _usage(db, w, "campaign", since)
    heard = await _usage(db, w, "heard", since)
    check = await _usage(db, w, "survey", since)
    depth = await _usage(db, w, "depth", since)
    return {
        "key": "visits", "title": "Visits",
        "rows": [
            _row("visitor_days", "Visitor-days", vis["current"], vis["previous"], src, series=vis["series"],
                 prev_series=vis["prev_series"],
                 note="Distinct visitors each day, added up: one person on three days counts three. "
                      "Unique visitors over a month cannot be counted without tracking people, which we do not."
                      + readers),
            _row("views", "Page views (readers)", views["current"], views["previous"], src, series=views["series"],
                 prev_series=views["prev_series"], note=readers.strip()),
            _row("automated_views", "Page views (automated)", auto["current"], auto["previous"],
                 f"usage_daily · {_since_label(automated_since)}", series=auto["series"],
                 prev_series=auto["prev_series"],
                 note="Views a browser sent that are not counted as a reader's: a declared crawler, a Chrome "
                      "build on Windows or macOS more than a year old, a view with no arrival that day from the "
                      f"same address and browser, or more than {usage.ARRIVALS_PER_VISITOR_PER_DAY} arrivals with no referrer from one. "
                      + (f"Counted apart since {automated_since:%-d %b}; before that they were inside page views."
                         if automated_since else "Not counted apart yet; they are inside page views.")),
            _row("arrivals", "Arrivals", arr["current"], arr["previous"], src, series=arr["series"],
                 note="The first page of each tab, each day. Under \"tab\" in where visits came from: a tab opened "
                      "from Prism's own pages, or one left open from an earlier day." + readers),
            _row("shares", "Shares", shares["current"], shares["previous"], src, series=shares["series"]),
        ],
        "breakdowns": [
            {"key": "sources", "title": "Where visits came from", "rows": arr["split"], "source": src,
             "series": arr["split_series"]},
            {"key": "pages", "title": "Views by kind of page", "rows": views["split"], "source": src},
            {"key": "automated", "title": "Automated page views, by why",
             "rows": [{**r, "label": AUTOMATED_WHY.get(r["label"], r["label"])} for r in auto["split"]],
             "source": f"usage_daily · {_since_label(automated_since)}"},
            {"key": "shared", "title": "What was shared", "rows": shares["split"], "source": src},
            {"key": "campaigns", "title": "Visits by the platform their link was made for (?ref= or utm_source)",
             "rows": campaigns["split"], "source": src, "series": campaigns["split_series"]},
            {"key": "heard", "title": "Where readers say they heard of Prism", "rows": heard["split"], "source": src},
            {"key": "check", "title": "Could you check this story for yourself?", "rows": check["split"], "source": src},
            {"key": "depth", "title": "Visits that read a 2nd or 5th story (2:share arrived by a shared link)",
             "rows": depth["split"], "source": src},
        ],
    }


def _rollup(counted: dict[str, Any], label: dict[str, str]) -> list[dict[str, Any]]:
    """One usage event's counts keyed by link code (`_usage`), added up under
    each code's label (its platform or campaign), most first. The period before
    counts every code it held, including one with nothing now; None when uncounted."""
    def by_label(counts: dict[str, int]) -> dict[str, int]:
        out: dict[str, int] = {}
        for code, n in counts.items():
            k = label.get(code, "—") or "no campaign"
            out[k] = out.get(k, 0) + n
        return out

    now = by_label({r["label"]: r["current"] for r in counted["split"]})
    before = by_label(counted["before"]) if counted["before"] is not None else None
    return sorted(({"label": k, "current": v, "previous": None if before is None else before.get(k, 0)} for k, v in now.items()),
                  key=lambda x: -x["current"])


async def links(db: AsyncSession, w: dict[str, date], since: date | None) -> dict[str, Any]:
    """Founder links (/admin/marketing, common/share_links): visits that came by
    one, and what those visits went on to do in the same tab. The code is the
    word counted; platform and campaign are looked up from the link."""
    src = f"usage_daily · founder links · {_since_label(since)}"
    visits = await _usage(db, w, "link", since)
    goals = await _usage(db, w, "goal", since)
    made = (await db.execute(text("SELECT code, platform, campaign FROM share_links"))).mappings().all()

    def goal(name: str) -> tuple[int | None, int | None]:
        now = sum(r["current"] for r in goals["split"] if r["label"].endswith(f":{name}")) if goals["current"] is not None else None
        before = goals["before"]
        return now, (None if before is None else sum(n for d, n in before.items() if d.endswith(f":{name}")))

    rows = [_row("link_visits", "Visits from founder links", visits["current"], visits["previous"], src,
                 series=visits["series"], prev_series=visits["prev_series"],
                 note="The first page of a visit whose link carried a founder link's code (utm_content).")]
    for key, label, note in (
        ("read2", "…that read a second story", None),
        ("signin", "…that asked to sign in", "A sign-in link asked for, or Google, in that tab."),
        ("account", "…that made an account", "Counted when the account is made; the code is not stored on it."),
        ("plus", "…that opened the Plus page", None),
        ("digest", "…that turned on the weekly email", None),
    ):
        now, before = goal(key)
        rows.append(_row(f"link_{key}", label, now, before, src, note=note))
    return {
        "key": "links", "title": "Founder links",
        "rows": rows,
        "breakdowns": [
            {"key": "link_platforms", "title": "Visits from founder links, by platform", "source": src,
             "rows": _rollup(visits, {m["code"]: m["platform"] for m in made})},
            {"key": "link_campaigns", "title": "Visits from founder links, by campaign", "source": src,
             "rows": _rollup(visits, {m["code"]: m["campaign"] for m in made})},
        ],
    }


async def _daily_count(db: AsyncSession, w: dict[str, date], table: str, col: str, where: str = "TRUE",
                       *, before: bool = False) -> list[int]:
    """Rows per IST day across the period — or, with before=True, across the
    period before it."""
    day = DAY_IST.format(col=col)
    a, b = (w["prev_start"], w["prev_end"]) if before else (w["start"], w["end"])
    rows = dict((await db.execute(text(
        f"SELECT {day} AS d, count(*) FROM {table} WHERE {where} AND {day} BETWEEN :a AND :b GROUP BY 1"),
        {"a": a, "b": b})).all())
    return [rows.get(d, 0) for d in (_prev_days(w) if before else _days(w))]


async def _count(db: AsyncSession, table: str, col: str, a: date, b: date, where: str = "TRUE") -> int:
    return (await db.execute(text(
        f"SELECT count(*) FROM {table} WHERE {where} AND {DAY_IST.format(col=col)} BETWEEN :a AND :b"),
        {"a": a, "b": b})).scalar() or 0


async def _split(db: AsyncSession, sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    return [{"label": r[0] or "not given", "current": r[1], "previous": None}
            for r in (await db.execute(text(sql), params or {})).all()]


async def signups(db: AsyncSession, w: dict[str, date]) -> dict[str, Any]:
    src = "users · every account since launch"
    total = (await db.execute(text("SELECT count(*) FROM users"))).scalar() or 0
    before_end = (await db.execute(text(f"SELECT count(*) FROM users WHERE {DAY_IST.format(col='created_at')} <= :b"),
                                   {"b": w["prev_end"]})).scalar() or 0
    new = await _daily_count(db, w, "users", "created_at")
    cumulative, running = [], before_end
    for n in new:
        running += n
        cumulative.append(running)
    return {
        "key": "signups", "title": "Sign-ups",
        "rows": [
            _row("new_accounts", "New accounts", await _count(db, "users", "created_at", w["start"], w["end"]),
                 await _count(db, "users", "created_at", w["prev_start"], w["prev_end"]), src,
                 series=new, prev_series=await _daily_count(db, w, "users", "created_at", before=True)),
            _row("accounts", "All accounts", total, before_end, src, note="At the end of each period.",
                 series=cumulative),
        ],
        "breakdowns": [
            {"key": "professions", "title": "Accounts by profession", "source": src,
             "rows": await _split(db, "SELECT profession, count(*) FROM users GROUP BY 1 ORDER BY 2 DESC")},
            {"key": "states", "title": "Accounts by state", "source": src,
             "rows": await _split(db, "SELECT state, count(*) FROM users GROUP BY 1 ORDER BY 2 DESC")},
        ],
    }


async def engagement(db: AsyncSession, w: dict[str, date], since_active: date | None, since: date | None) -> dict[str, Any]:
    active_src = f"user_days · signed-in accounts · {_since_label(since_active)}"
    active = dict((await db.execute(text(
        "SELECT day, count(*) FROM user_days WHERE day BETWEEN :a AND :b GROUP BY day"),
        {"a": w["start"], "b": w["end"]})).all())

    async def distinct_active(a: date, b: date) -> int:
        return (await db.execute(text("SELECT count(DISTINCT user_id) FROM user_days WHERE day BETWEEN :a AND :b"),
                                 {"a": a, "b": b})).scalar() or 0

    q_where = "role = 'user'"
    asked_src = "agent_messages · every question since launch"
    signed = ("role = 'user' AND session_id IN (SELECT id FROM agent_sessions WHERE user_ref IS NOT NULL)")
    lens = await _usage(db, w, "lens", since)
    ask = await _usage(db, w, "ask", since)
    return {
        "key": "engagement", "title": "Engagement",
        "rows": [
            _row("active_accounts", "Active accounts", await distinct_active(w["start"], w["end"]) if since_active else None,
                 await distinct_active(w["prev_start"], w["prev_end"]) if since_active and since_active <= w["prev_end"] else None,
                 active_src,
                 series=[None if since_active is None or d < since_active else active.get(d, 0) for d in _days(w)],
                 note="Accounts that used Prism signed in on at least one day of the period."),
            _row("questions", "Questions asked", await _count(db, "agent_messages", "created_at", w["start"], w["end"], q_where),
                 await _count(db, "agent_messages", "created_at", w["prev_start"], w["prev_end"], q_where), asked_src,
                 series=await _daily_count(db, w, "agent_messages", "created_at", q_where),
                 prev_series=await _daily_count(db, w, "agent_messages", "created_at", q_where, before=True)),
            _row("questions_signed_in", "Questions asked signed in",
                 await _count(db, "agent_messages", "created_at", w["start"], w["end"], signed),
                 await _count(db, "agent_messages", "created_at", w["prev_start"], w["prev_end"], signed), asked_src),
            _row("lens_opens", "Lens opens", lens["current"], lens["previous"], f"usage_daily · {_since_label(since)}",
                 series=lens["series"]),
        ],
        "breakdowns": [
            {"key": "ask_via", "title": "How Ask was opened", "rows": ask["split"], "source": f"usage_daily · {_since_label(since)}"},
            {"key": "lenses", "title": "Lens opens, by lens", "rows": lens["split"], "source": f"usage_daily · {_since_label(since)}",
             "series": lens["split_series"]},
        ],
        "retention": await retention(db, w["end"], since_active),
    }


async def retention(db: AsyncSession, end: date, since: date | None, weeks: int = 8) -> dict[str, Any]:
    """Accounts that signed up in a week, and how many used Prism signed in in
    each week after — the cohort grid. Weeks start on Monday, IST. A week with
    no full record is None, never a zero: one not over yet, and one that began
    before sign-ins were counted (`since`) — a part-counted week would print an
    undercount as a fact. Counts only; a cohort of 3 is not a percentage."""
    this_monday = end - timedelta(days=end.weekday())
    first = this_monday - timedelta(weeks=weeks)
    cohort_day = DAY_IST.format(col="u.created_at")
    sizes = dict((await db.execute(text(
        f"SELECT date_trunc('week', {cohort_day})::date, count(*) FROM users u "
        f"WHERE {cohort_day} BETWEEN :a AND :b GROUP BY 1"),
        {"a": first, "b": this_monday - timedelta(days=1)})).all())
    back: dict[tuple[date, int], int] = {
        (r[0], int(r[1])): r[2] for r in (await db.execute(text(
            f"""
            SELECT date_trunc('week', {cohort_day})::date AS cohort,
                   (date_trunc('week', d.day)::date - date_trunc('week', {cohort_day})::date) / 7 AS k,
                   count(DISTINCT u.id)
            FROM users u JOIN user_days d ON d.user_id = u.id
            WHERE {cohort_day} BETWEEN :a AND :b AND d.day > {cohort_day}
            GROUP BY 1, 2
            """), {"a": first, "b": this_monday - timedelta(days=1)})).all()}
    def cell(cohort: date, k: int) -> int | None:
        week = cohort + timedelta(weeks=k)
        if since is None or week < since or week + timedelta(days=6) > end:
            return None
        return back.get((cohort, k), 0)

    rows = []
    for i in range(weeks, 0, -1):
        start = this_monday - timedelta(weeks=i)
        rows.append({"week": start.isoformat(), "accounts": sizes.get(start, 0),
                     "by_week": [cell(start, k) for k in range(1, weeks + 1)]})
    return {"title": "Came back in the weeks after signing up", "rows": rows,
            "source": f"users + user_days · {_since_label(since)}"}


# A subscription that was ever paid has had a paid cycle start
# (common/razorpay sets current_period_start from Razorpay's current_start and
# never clears it). A checkout row is written the moment Razorpay opens, before
# any payment; one abandoned there never gets a cycle (review, 2026-09-23).
EVER_PAID = "provider <> 'manual' AND current_period_start IS NOT NULL"
ENDED = f"{EVER_PAID} AND status IN ('cancelled', 'halted', 'expired', 'completed') AND current_period_end IS NOT NULL"


async def money(db: AsyncSession, w: dict[str, date], since: date | None) -> dict[str, Any]:
    src = "subscriptions · now"
    rows = (await db.execute(text(
        "SELECT plan, price_paise, provider, status, current_period_end FROM subscriptions "
        "WHERE status IN ('active', 'past_due')"))).all()
    # "Paying" is the product's own test, billing.entitled — the status alone
    # would keep a lapsed row until the hourly reconcile catches it.
    live = [r for r in rows if billing.entitled(r.status, r.current_period_end)]
    paid = [r for r in live if r.provider != "manual"]
    # A plan's period is billing's own (month | year), not guessed from its name.
    period = {p.plan: p.period for p in (*billing.REGULAR.values(), *billing.OFFER.values())}
    per_plan: dict[str, int] = {}
    mrr_paise = 0.0
    for r in paid:
        per_plan[r.plan] = per_plan.get(r.plan, 0) + 1
        mrr_paise += (r.price_paise or 0) / (12 if period.get(r.plan) == "year" else 1)
    plans = sorted(per_plan.items(), key=lambda x: -x[1])
    funnel = await _usage(db, w, "subscribe", since)
    steps = {"prompt": "Saw the upgrade prompt", "page": "Opened the Plus page", "checkout": "Started checkout", "paid": "Paid"}
    by_step: dict[str, int] = {}
    for r in funnel["split"]:
        stage = r["label"].split(":")[0]
        by_step[stage] = by_step.get(stage, 0) + r["current"]
    history = "subscriptions · since launch"
    return {
        "key": "money", "title": "Money",
        "rows": [
            _row("paying", "Paying subscriptions", len(paid), None, src,
                 note="Paid through Razorpay and entitled to Plus today: active, or retrying a charge within the grace days."),
            _row("mrr", "Monthly recurring revenue", round(mrr_paise / 100), None, src, unit="inr",
                 note="Today's paying subscriptions, a yearly price counted as a twelfth a month. "
                      "No history: subscriptions keep no record of past states."),
            _row("complimentary", "Complimentary", len(live) - len(paid), None, src, note="Given by hand; not revenue."),
            _row("started", "Subscriptions started", await _count(db, "subscriptions", "current_period_start", w["start"], w["end"], EVER_PAID),
                 await _count(db, "subscriptions", "current_period_start", w["prev_start"], w["prev_end"], EVER_PAID), history,
                 note="By the day the first paid period began. A checkout left unpaid is not a subscription."),
            _row("ended", "Subscriptions ended", await _count(db, "subscriptions", "current_period_end", w["start"], w["end"], ENDED),
                 await _count(db, "subscriptions", "current_period_end", w["prev_start"], w["prev_end"], ENDED), history,
                 note="Paid subscriptions cancelled, halted, refunded or run out, by the day Plus stopped."),
        ],
        "breakdowns": [
            {"key": "funnel", "title": "The way to paying", "source": f"usage_daily · {_since_label(since)}",
             "rows": [{"label": label, "current": by_step.get(k, 0) if since else None, "previous": None}
                      for k, label in steps.items()]},
            {"key": "plans", "title": "Paying, by plan", "source": src,
             "rows": [{"label": p[0], "current": p[1], "previous": None} for p in plans]},
        ],
    }


async def demand(db: AsyncSession, w: dict[str, date], since: date | None) -> dict[str, Any]:
    src = f"usage_daily · {_since_label(since)}"
    limit = await _usage(db, w, "ask_limit", since)
    lens_limit = await _usage(db, w, "lens_limit", since)
    lens = await _usage(db, w, "lens", since)
    sub = await _usage(db, w, "subscribe", since)
    locked = [r for r in lens["split"] if r["label"].endswith(":locked")]
    prompts = [r for r in sub["split"] if r["label"].startswith("prompt")]
    applied_src = "labellers · since the workspace opened"
    return {
        "key": "demand", "title": "Demand",
        "rows": [
            _row("ask_limit", "Hit the free question limit", limit["current"], limit["previous"], src, series=limit["series"],
                 prev_series=limit["prev_series"],
                 note="Asked for another answer and could not have one."),
            _row("lens_limit", "Hit the free lens limit", lens_limit["current"], lens_limit["previous"], src,
                 series=lens_limit["series"], prev_series=lens_limit["prev_series"],
                 note="Asked for another lens reading and could not have one."),
            _row("locked_lens", "Opened a locked lens", sum(r["current"] for r in locked) if since else None, None, src),
            _row("prompts", "Saw the upgrade prompt", sum(r["current"] for r in prompts) if since else None, None, src),
            _row("applications", "Applied to label", await _count(db, "labellers", "created_at", w["start"], w["end"]),
                 await _count(db, "labellers", "created_at", w["prev_start"], w["prev_end"]), applied_src),
        ],
        "breakdowns": [
            {"key": "limit_by", "title": "Who hit the limit", "rows": limit["split"], "source": src},
            {"key": "lens_limit_by", "title": "Who hit the lens limit", "rows": lens_limit["split"], "source": src},
            {"key": "locked_lenses", "title": "Locked lenses opened", "rows": locked, "source": src},
            {"key": "languages", "title": "Languages accounts read", "source": "users · every account since launch",
             "rows": await _split(db, "SELECT l, count(*) FROM users, unnest(coalesce(languages, ARRAY[]::text[])) AS l "
                                      "GROUP BY 1 ORDER BY 2 DESC")},
        ],
    }


async def supply(db: AsyncSession, w: dict[str, date]) -> dict[str, Any]:
    src = "raw_items · events · since launch"
    corroborated = """
        id IN (SELECT m.event_id FROM event_memberships m JOIN articles a ON a.id = m.article_id
               JOIN raw_items ri ON ri.id = a.raw_item_id GROUP BY m.event_id HAVING count(DISTINCT ri.source_id) >= 2)"""
    bal = await budget.current()
    bal_src = f"OpenRouter · as the worker last read it at {bal['at']}" if bal else "OpenRouter · not read yet"
    last = (await db.execute(text("SELECT max(observed_at) FROM raw_items"))).scalar()
    fetched_day = DAY_IST.format(col="observed_at")
    by_status: dict[str, dict[date, int]] = {}
    for d, relevance, n in (await db.execute(text(
            f"SELECT {fetched_day}, relevance, count(*) FROM raw_items WHERE {fetched_day} BETWEEN :a AND :b GROUP BY 1, 2"),
            {"a": w["start"], "b": w["end"]})).all():
        by_status.setdefault(relevance, {})[d] = n
    # Kept first, then what was filtered out, in a fixed order a chart can colour by.
    status = {k: [by_status.get(k, {}).get(d, 0) for d in _days(w)]
              for k in ("relevant", "duplicate", "rejected", "pending", "failed") if k in by_status}
    return {
        "key": "supply", "title": "Supply",
        "rows": [
            _row("reports", "Reports fetched", await _count(db, "raw_items", "observed_at", w["start"], w["end"]),
                 await _count(db, "raw_items", "observed_at", w["prev_start"], w["prev_end"]), src,
                 series=await _daily_count(db, w, "raw_items", "observed_at"),
                 prev_series=await _daily_count(db, w, "raw_items", "observed_at", before=True),
                 note="Everything the collectors fetched, before relevance and duplicates are filtered."),
            _row("relevant", "Reports kept as relevant", await _count(db, "raw_items", "observed_at", w["start"], w["end"], RELEVANT),
                 await _count(db, "raw_items", "observed_at", w["prev_start"], w["prev_end"], RELEVANT), src),
            _row("events", "Stories formed", await _count(db, "events", "created_at", w["start"], w["end"]),
                 await _count(db, "events", "created_at", w["prev_start"], w["prev_end"]), src,
                 series=await _daily_count(db, w, "events", "created_at"),
                 prev_series=await _daily_count(db, w, "events", "created_at", before=True)),
            _row("corroborated", "Stories two or more outlets reported",
                 await _count(db, "events", "created_at", w["start"], w["end"], corroborated),
                 await _count(db, "events", "created_at", w["prev_start"], w["prev_end"], corroborated), src,
                 series=await _daily_count(db, w, "events", "created_at", corroborated)),
            _row("outlets", "Outlets with a relevant report",
                 (await db.execute(text(f"SELECT count(DISTINCT source_id) FROM raw_items WHERE {RELEVANT} AND "
                                        f"{DAY_IST.format(col='observed_at')} BETWEEN :a AND :b"),
                                   {"a": w["start"], "b": w["end"]})).scalar() or 0, None, src),
            _row("llm_balance", "LLM balance", round(bal["balance"], 2) if bal else None, None, bal_src, unit="usd"),
            _row("last_report", "Last report taken in", last.isoformat() if last else None, None, "raw_items", unit="time"),
        ],
        "breakdowns": [
            {"key": "report_status", "title": "What happened to the reports fetched", "source": src,
             "rows": [{"label": k, "current": sum(v), "previous": None} for k, v in status.items()],
             "series": status},
            {"key": "report_languages", "title": "Relevant reports, by language", "source": src,
             "rows": await _split(db, f"SELECT language, count(*) FROM raw_items WHERE {RELEVANT} AND "
                                      f"{DAY_IST.format(col='observed_at')} BETWEEN :a AND :b GROUP BY 1 ORDER BY 2 DESC",
                                  {"a": w["start"], "b": w["end"]})},
        ],
        "lag": await reporting_lag(db, w),
    }


async def reporting_lag(db: AsyncSession, w: dict[str, date]) -> dict[str, Any]:
    """Who reports first. For every story of the period that two or more outlets
    reported, each outlet's first report against the first report of anyone,
    by the publication time the outlet itself printed. An outlet is listed once
    it shares LAG_MIN_EVENTS stories; reports more than a week after the first
    are left out — that is a new story, not a late report."""
    rows = (await db.execute(text(
        f"""
        WITH a AS (
            SELECT m.event_id, ri.source_id, min(ri.published_at) AS t
            FROM event_memberships m JOIN articles ar ON ar.id = m.article_id
            JOIN raw_items ri ON ri.id = ar.raw_item_id JOIN events e ON e.id = m.event_id
            WHERE ri.published_at IS NOT NULL AND {DAY_IST.format(col='e.created_at')} BETWEEN :a AND :b
            GROUP BY m.event_id, ri.source_id),
        f AS (SELECT event_id, min(t) AS first FROM a GROUP BY event_id),
        -- The window FIRST, then "two outlets": a story whose only other report
        -- came three weeks later is not shared, and its lone early outlet must
        -- not be credited as first on it (review, 2026-09-23 — reproduced).
        k AS (SELECT a.event_id, a.source_id, a.t, f.first FROM a JOIN f USING (event_id)
              WHERE a.t - f.first <= {LAG_MAX}),
        shared AS (SELECT event_id FROM k GROUP BY event_id HAVING count(*) >= 2)
        SELECT s.name AS outlet, count(*) AS stories, count(*) FILTER (WHERE k.t = k.first) AS first,
               percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM k.t - k.first) / 3600.0) AS median_hours
        FROM k JOIN shared USING (event_id) JOIN sources s ON s.id = k.source_id
        GROUP BY s.name HAVING count(*) >= :n
        ORDER BY median_hours, stories DESC LIMIT 25
        """), {"a": w["start"], "b": w["end"], "n": LAG_MIN_EVENTS})).mappings().all()
    return {"title": "Who reports first", "source": "raw_items.published_at · as each outlet printed it",
            "min_stories": LAG_MIN_EVENTS,
            "rows": [{"outlet": r["outlet"], "stories": r["stories"], "first": r["first"],
                      "median_hours": round(float(r["median_hours"]), 1)} for r in rows]}


async def dashboard(db: AsyncSession, days: int, today: date | None = None) -> dict[str, Any]:
    w = window(days, today)
    since = (await db.execute(text("SELECT min(day) FROM usage_daily"))).scalar()
    since_active = (await db.execute(text("SELECT min(day) FROM user_days"))).scalar()
    since_automated = (await db.execute(text("SELECT min(day) FROM usage_daily WHERE event = 'automated'"))).scalar()
    return {
        "range": {"days": days, **{k: v.isoformat() for k, v in w.items()}, "tz": "Asia/Kolkata"},
        "counting_since": {"usage": since.isoformat() if since else None,
                           "active": since_active.isoformat() if since_active else None},
        "sections": [
            await visits(db, w, since, since_automated),
            await links(db, w, since),
            await signups(db, w),
            await engagement(db, w, since_active, since),
            await money(db, w, since),
            await demand(db, w, since),
            await supply(db, w),
        ],
    }


# page_views, visitor_days and arrivals are readers' (T-005); automated_views are the rest.
WEEKLY_COLUMNS = ("week_start", "visitor_days", "page_views", "automated_views", "arrivals", "shares", "new_accounts",
                  "active_accounts", "questions", "hit_question_limit", "subscriptions_started")


async def weekly(db: AsyncSession, weeks: int, today: date | None = None) -> list[dict[str, Any]]:
    """The CSV for investors: one row per IST week (Monday start), counts only.
    usage columns are empty (not 0) for weeks before counting began.

    One grouped query per source, not one per week: a two-year export was ~800
    round trips of sequential scans (review, 2026-09-23)."""
    end = today or usage.today()
    first = end - timedelta(days=end.weekday()) - timedelta(weeks=weeks - 1)
    last = first + timedelta(weeks=weeks) - timedelta(days=1)
    week = "date_trunc('week', {d})::date"
    rng = {"a": first, "b": last}

    since = (await db.execute(text("SELECT min(day) FROM usage_daily"))).scalar()
    since_active = (await db.execute(text("SELECT min(day) FROM user_days"))).scalar()
    since_automated = (await db.execute(text("SELECT min(day) FROM usage_daily WHERE event = 'automated'"))).scalar()
    used: dict[tuple[date, str], int] = {
        (r[0], r[1]): int(r[2]) for r in (await db.execute(text(
            f"SELECT {week.format(d='day')}, event, sum(greatest(count, 0)) FROM usage_daily WHERE day BETWEEN :a AND :b GROUP BY 1, 2"),
            rng)).all()}
    active = dict((await db.execute(text(
        f"SELECT {week.format(d='day')}, count(DISTINCT user_id) FROM user_days WHERE day BETWEEN :a AND :b GROUP BY 1"),
        rng)).all())

    async def per_week(table: str, col: str, where: str = "TRUE") -> dict[date, int]:
        day = DAY_IST.format(col=col)
        return dict((await db.execute(text(
            f"SELECT {week.format(d=day)}, count(*) FROM {table} WHERE {where} AND {day} BETWEEN :a AND :b GROUP BY 1"),
            rng)).all())

    accounts = await per_week("users", "created_at")
    questions = await per_week("agent_messages", "created_at", "role = 'user'")
    started = await per_week("subscriptions", "current_period_start", EVER_PAID)
    out = []
    for i in range(weeks):
        a = first + timedelta(weeks=i)

        def u(event: str, a: date = a, start: date | None = since) -> int | None:
            return used.get((a, event), 0) if start is not None and a + timedelta(days=6) >= start else None

        out.append({
            "week_start": a.isoformat(), "visitor_days": u("visitors"), "page_views": u("view"),
            "automated_views": u("automated", start=since_automated), "arrivals": u("arrival"), "shares": u("share"), "new_accounts": accounts.get(a, 0),
            "active_accounts": active.get(a, 0) if since_active is not None and a + timedelta(days=6) >= since_active else None,
            "questions": questions.get(a, 0), "hit_question_limit": u("ask_limit"),
            "subscriptions_started": started.get(a, 0),
        })
    return out


# Watched stories: a name and a title regex over English record titles (October's
# list; tools/audit_stories reads it too). A coarse net: read the misses.
WATCH = {
    "flydubai": r"flydubai|fly dubai|fz ?1073|machch?h?ar|machar|matchar",
    "iran_war": r"\biran|hormuz|tehran|khamenei|araghchi|pezeshkian|irgc",
    "asian_games": r"asian games|asiad",
    "ukraine_war": r"ukrain|zelensk|kyiv|kremlin",
}
NOT_IRAN_WAR = r"kabaddi|irani cup|bus crash|lashes|malware|kiran|asian games|flydubai"


def watched(rows: Iterable[tuple[str | None, Any]], watch: dict[str, str] = WATCH) -> dict[str, tuple[int, int, int]]:
    """{name: (records matched, stories they sit in, records in the largest)} over
    rows of (title, story_id); a story_id of None is a record in no story, matched
    but never a story. A name nothing matched is absent."""
    rows = [(t or "", story) for t, story in rows]
    out = {}
    for name, rx in watch.items():
        hits = [story for t, story in rows if re.search(rx, t, re.I)
                and not (name == "iran_war" and re.search(NOT_IRAN_WAR, t, re.I))]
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
             "both were asked, at or above the floor), over all records first seen that day; it counts only pairs "
             "the judges were asked about, so it is not the duplicate rate: copies the candidate search never "
             "reached, most cross-language ones among them, are not counted; the last two days are still being "
             "judged, and since a merge (a repair tool's included) has no 72-hour limit, any earlier day can "
             "still move."},
    {"key": "order_split", "label": "Re-reads whose two orders disagree", "unit": "ratio",
     "source": "timings counters escalate.read and escalate.order_split (Redis, per UTC day)",
     "note": "Of the escalation re-reads that day, which read a report and a record in both orders, those whose "
             "two readings fell on opposite sides of the attach line; it does not measure the first reading, the "
             "story judge, or a disagreement that stays on one side of the line."},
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
    # The split field is written only when one happens: re-reads counted and no split field is 0 split.
    return {"days": [_point(d, c.get("escalate.order_split", 0), c["escalate.read"])
                     if "escalate.read" in (c := counted[d.isoformat()]) else _point(d, None, None) for d in ds]}


async def _fragmentation(ds: list[date]) -> dict[str, Any]:
    async with session_scope(QUALITY_TIMEOUT) as s:
        rows = (await s.execute(text(FRAGMENTS_SQL), _bounds(ds))).all()
    # The regexes run here: the watch list's \b is a backspace in a Postgres regex.
    titles: dict[date, list] = {}
    for r in rows:
        titles.setdefault(r.d, []).append((r.title, r.story_id))
    by_day = {d: watched(titles.get(d, ())) for d in ds}

    def point(d: date, got: tuple[int, int, int] | None) -> dict[str, Any]:
        n, stories, largest = got or (0, 0, None)
        return {**_point(d, largest, n), "stories": stories}

    return {"watched": [{"name": name, "days": [point(d, by_day[d].get(name)) for d in ds]} for name in WATCH]}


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
