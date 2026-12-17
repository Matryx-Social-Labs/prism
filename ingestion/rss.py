"""RSS collectors — professional beachheads, world news, and regional/topic feeds.

The feeds are rows of `sources` (T-015): url, enabled and paused_reason live
there, with the outlet's country, language and publisher. A row with a `sector`
is single-topic: classification/consumer.py files its items deterministically
(no gate LLM, no classifier LLM).
"""

import asyncio
import calendar
from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import feedparser
import httpx
from sqlalchemy import text

from common import alerts
from common.config import get_settings
from common.db import session_scope
from common.imagehash import public_transport, refuse_non_public
from common.logging import get_logger
from common.schemas import RawItemEnvelope
from ingestion.base import (
    clean_text,
    get_watermark,
    persist_envelopes,
    set_watermark,
)

logger = get_logger(__name__)


@dataclass(frozen=True)
class FeedSpec:
    slug: str
    url: str


# Identify honestly and be reachable: the old "prism-prototype/0.1" named no
# product, offered no contact, and told every publisher we were a toy. The
# address goes WITHOUT a scheme: a firewall shared by Indian publishers 403s a
# User-Agent carrying a URL (`://`, `www.`), an `@` or "bot". Checked from the
# worker 2026-09-29: Business Standard, NDTV Profit and PIB answer 403 to
# `(+https://www.readprism.news)` and 200 to this; the article pages of every
# feed (2 each, 118) answer the same as they did to the old fetch string.
USER_AGENT = "Prism/1.0 (+readprism.news)"

RSS_CONCURRENCY = 8
IST = ZoneInfo("Asia/Kolkata")
# A feed that fails this many polls in a row (an hour at the 5-minute cadence) is
# refused: logged once, emailed to the founders, then asked only every
# FEED_REFUSED_RETRY_MINUTES (2026-12-10: three feeds 403'd 233 polls each, and
# nobody was told).
FEED_REFUSED_AFTER = 12
FEED_REFUSED_RETRY_MINUTES = 30
# One refused and one recovered email per host a day, and a feed's own telling at most once a day
# (T-025-g: a flapping feed emailed every cycle).
FEED_TOLD_EVERY_HOURS = 24
# A relapse still down this long is a second outage, not a flap: told inside the day (T-025-h).
FEED_RELAPSE_TOLD_AFTER_HOURS = 6
ERROR_LINE_CHARS = 200  # a feed's last error in the refusal email
# Feeds that print a 12-hour clock with no AM/PM (T-021-b). Measured on production
# 2026-12-14: amarujala's printed hours (IST) are only 01-12 (0 of 10,681 items at
# 0 or 13-23); over 14 days 592 of 1,690 items sat 11-13 h before we saw them, and
# +12 h put all 592 at a lag of 0 to +1 h; midnight ("12:xx") lands 12 h in the
# future (185 items). The only source of 59 with the fault.
CLOCK12_SLUGS = frozenset({"amarujala"})
CLOCK12_SKEW = timedelta(minutes=5)
HALF_DAY = timedelta(hours=12)


def _conditional_headers(watermark: dict) -> dict[str, str]:
    """HTTP validators from the last successful response, never article cursors."""
    headers: dict[str, str] = {}
    if watermark.get("rss_etag"):
        headers["If-None-Match"] = str(watermark["rss_etag"])
    if watermark.get("rss_last_modified"):
        headers["If-Modified-Since"] = str(watermark["rss_last_modified"])
    return headers


def _response_watermark(current: dict, response: httpx.Response) -> dict:
    """Preserve other collector state while recording feed freshness."""
    out = dict(current)
    out.update({
        "rss_last_checked_at": datetime.now(UTC).isoformat(),
        "rss_last_status": response.status_code,
        "rss_fail_count": 0,  # only ever called with a 200 or a 304
    })
    for header, key in (("etag", "rss_etag"), ("last-modified", "rss_last_modified")):
        if response.headers.get(header):
            out[key] = response.headers[header]
        elif response.status_code == 200:
            out.pop(key, None)
    out.pop("rss_first_failed_at", None)
    if response.status_code == 200:
        out["rss_last_success_at"] = out["rss_last_checked_at"]
        out.pop("rss_last_error", None)
    return out


def _resting(watermark: dict) -> bool:
    """A refused feed waits FEED_REFUSED_RETRY_MINUTES between attempts."""
    if int(watermark.get("rss_fail_count") or 0) < FEED_REFUSED_AFTER or not watermark.get("rss_last_checked_at"):
        return False
    since = datetime.now(UTC) - datetime.fromisoformat(watermark["rss_last_checked_at"])
    return since < timedelta(minutes=FEED_REFUSED_RETRY_MINUTES)


def _host(spec: FeedSpec) -> str:
    return urlparse(spec.url).hostname or spec.slug


def _refused(spec: FeedSpec, watermark: dict, exc: Exception) -> str:
    """Log the refusal once per outage; the feed's line for this pass's email (asked for
    on every failed poll: notify's throttle sends one a day per host)."""
    fails = watermark["rss_fail_count"]
    status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
    last = watermark.get("rss_last_success_at")
    if fails == FEED_REFUSED_AFTER:
        logger.error("feed_refused", feed=spec.slug, status=status, last_success_at=last, fail_count=fails,
                     error=watermark.get("rss_last_error"))
    else:
        logger.debug("rss_fetch_failed", feed=spec.slug, status=status, fail_count=fails)
    return (f"{spec.slug}: {fails} polls failed in a row (last status: {status or 'no response'}), "
            f"last delivered at {last or 'an unknown time'}, "
            f"last error: {' '.join(str(watermark.get('rss_last_error')).split())[:ERROR_LINE_CHARS]}")


def _recovery(spec: FeedSpec, watermark: dict) -> str | None:
    """The feed's line for this pass's recovered email, when it had been refused: down
    since its first failed poll (a 304 does not move rss_last_success_at)."""
    fails = int(watermark.get("rss_fail_count") or 0)
    if fails < FEED_REFUSED_AFTER:
        return None
    logger.info("feed_recovered", feed=spec.slug, fail_count=fails,
                last_success_at=watermark.get("rss_last_success_at"))
    try:
        down = datetime.now(UTC) - datetime.fromisoformat(watermark.get("rss_first_failed_at"))
    except (TypeError, ValueError):  # missing (failing before it was recorded), malformed or naive
        return f"{spec.slug}: down unknown, {fails} polls failed"
    minutes = int(down.total_seconds() // 60)
    return f"{spec.slug}: down {minutes // 60} h {minutes % 60} min, {fails} polls failed"


def _slugs(lines: list[str]) -> list[str]:
    return sorted(line.split(":")[0] for line in lines)  # a line starts "slug:"; a resting one is the slug


def _aware(value: object) -> datetime | None:
    """An ISO time with its zone; None when missing, malformed or naive."""
    try:
        at = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    return at if at.tzinfo else None


def _newly_refused(watermark: dict) -> bool:
    """Not told of this outage, and either not told inside the day or down FEED_RELAPSE_TOLD_AFTER_HOURS:
    an email missed in the pass the feed was refused is retried at its next retry, a flapping feed is
    told once a day (T-025-g), and a relapse that stays down is told within hours (T-025-h)."""
    told = _aware(watermark.get("rss_refused_told_at"))
    if told is None:
        return True
    first = _aware(watermark.get("rss_first_failed_at"))
    if first is None or told >= first:  # told of this outage
        return False
    now = datetime.now(UTC)
    return (now - told >= timedelta(hours=FEED_TOLD_EVERY_HOURS)
            or now - first >= timedelta(hours=FEED_RELAPSE_TOLD_AFTER_HOURS))


async def _tell_recovered(host: str, recovered: list[str], down: list[str], told: list[str]) -> None:
    # The host's refusal window is not cleared: a relapse inside the day stays under it (T-025-g).
    still = f"\n\nStill refused on {host}: {", ".join(_slugs(down))}" if down else ""
    # Keyed on who recovered, so a sibling that comes back later in the day is told too, and on the newest
    # telling they answer, so one recovered email per telling: a flap keeps its telling and stays muted, a
    # relapse told anew is told when it answers (T-025-h). A 24 h window, because a count that cannot be
    # reset recovers on every pass with the same telling (T-025-g).
    telling = f":{max(told, key=datetime.fromisoformat)}" if told else ""
    await alerts.notify(f"feed_recovered:{host}:{','.join(_slugs(recovered))}{telling}",
                        f"Feeds on {host} answer again",
                        "These refused feeds fetched again:\n\n" + "\n".join(recovered) + still,
                        every_hours=FEED_TOLD_EVERY_HOURS)


async def _tell_refused(host: str, refused: list[str], resting: list[str], newly: bool) -> None:
    if newly:
        # A feed became refused in this pass: the host's daily window starts again, so a sibling
        # refused hours after the first is named now and not when the window runs out (T-025-f).
        await alerts.clear(f"feed_refused:{host}")
    waiting = f"\n\nAlso refused, waiting for their next retry: {", ".join(_slugs(resting))}" if resting else ""
    if not await alerts.notify(
        f"feed_refused:{host}", f"Feeds refused by {host}",
        f"These feeds have failed at least {FEED_REFUSED_AFTER} polls in a row. Each is now asked "
        f"every {FEED_REFUSED_RETRY_MINUTES} minutes, and a recovery is emailed.\n\n" + "\n".join(refused) + waiting,
        every_hours=FEED_TOLD_EVERY_HOURS,
    ):
        return
    # Only once the email went out: a feed not marked is newly refused at its next retry (T-025-g).
    told = datetime.now(UTC).isoformat()
    for slug in _slugs(refused + resting):
        try:
            await set_watermark(slug, {**await get_watermark(slug), "rss_refused_told_at": told})
        except Exception:
            logger.exception("rss_watermark_failed", feed=slug)


async def _tell(incidents: list[tuple[str, str, str]]) -> None:
    """One email per host and kind for a pass's (kind, host, line) incidents: 2026-12-14
    sent one per feed for three feeds of one host, and nothing when they came back."""
    for host in sorted({host for _, host, _ in incidents}):
        newly, refused, resting, recovered, told = (
            [line for k, h, line in incidents if (k, h) == (kind, host)]
            for kind in ("newly_refused", "refused", "resting", "recovered", "told"))
        refused = newly + refused
        emails = []
        if recovered:
            emails.append(_tell_recovered(host, recovered, refused + resting, told))
        if refused:
            emails.append(_tell_refused(host, refused, resting, bool(newly)))
        for email in emails:
            try:
                await email
            except Exception:
                logger.exception("feed_alert_failed", host=host)


async def _record_failure(spec: FeedSpec, watermark: dict, exc: Exception) -> tuple[str, str] | None:
    """A failed fetch: count it, keep the last good validators, and say so once. The
    refusal's (kind, line) when the feed is refused."""
    # A feed failure is isolated from the other 26 concurrent requests.
    # Keep the last good validators and expose when/why this source failed.
    watermark = dict(watermark)
    watermark.update({
        "rss_last_checked_at": datetime.now(UTC).isoformat(),
        "rss_last_error": f"{type(exc).__name__}: {exc}"[:500],
        "rss_fail_count": int(watermark.get("rss_fail_count") or 0) + 1,
    })
    if watermark["rss_fail_count"] == 1:  # the outage starts here; a recovery measures from it
        watermark["rss_first_failed_at"] = watermark["rss_last_checked_at"]
    saved = True
    try:
        await set_watermark(spec.slug, watermark)
    except Exception:
        saved = False
        logger.exception("rss_watermark_failed", feed=spec.slug)
    if watermark["rss_fail_count"] >= FEED_REFUSED_AFTER:
        # Newly refused only once the count is stored: a write that keeps failing would
        # count to the same number every pass, and each pass would email.
        newly = saved and _newly_refused(watermark)
        return "newly_refused" if newly else "refused", _refused(spec, watermark, exc)
    if isinstance(exc, httpx.HTTPStatusError):
        # The publisher's answer (three feeds 403 every poll), not our fault: no traceback.
        logger.warning("rss_fetch_failed", feed=spec.slug, status=exc.response.status_code,
                       host=exc.request.url.host)
    else:
        logger.exception("rss_fetch_failed", feed=spec.slug)
    return None


async def _collect_one(
    client: httpx.AsyncClient, spec: FeedSpec, semaphore: asyncio.Semaphore,
    incidents: list[tuple[str, str, str]],
) -> int:
    """Poll one feed; a refusal or recovery is added to the pass's `incidents`."""
    async with semaphore:
        try:
            watermark = await get_watermark(spec.slug)
        except Exception:
            # Our database, not the feed: writing a fresh row now would wipe its
            # validators, last success and fail count. Skip it this poll.
            logger.exception("rss_watermark_read_failed", feed=spec.slug)
            return 0
        if _resting(watermark):
            incidents.append(("resting", _host(spec), spec.slug))
            return 0
        # Only the fetch and the parse count against the feed.
        try:
            response = await client.get(spec.url, headers=_conditional_headers(watermark))
            if response.status_code != 304:
                response.raise_for_status()
                parsed = await asyncio.to_thread(feedparser.parse, response.text)
                # A challenge page answers 200 (or Madhyamam's empty 202) and parses
                # to nothing; a real feed with no items still has a version.
                if not parsed.entries and (parsed.bozo or not parsed.get("version")):
                    raise ValueError(f"not a feed (HTTP {response.status_code})")
        except Exception as exc:
            if refusal := await _record_failure(spec, watermark, exc):
                incidents.append((refusal[0], _host(spec), refusal[1]))
            return 0
        if line := _recovery(spec, watermark):
            incidents.append(("recovered", _host(spec), line))
            if _aware(told := watermark.get("rss_refused_told_at")):  # the telling it answers (T-025-h)
                incidents.append(("told", _host(spec), told))
        if response.status_code == 304:
            try:
                await set_watermark(spec.slug, _response_watermark(watermark, response))
            except Exception:
                logger.exception("rss_watermark_failed", feed=spec.slug)
            logger.info("collector_not_modified", collector=f"rss:{spec.slug}")
            return 0

        envelopes: list[RawItemEnvelope] = []
        clock12 = get_settings().prism_clock12_fix if spec.slug in CLOCK12_SLUGS else "off"
        observed = datetime.now(UTC)
        seen: Counter = Counter()
        for entry in parsed.entries:
            external_id = entry.get("id") or entry.get("link")
            if not external_id:
                continue
            summary = entry.get("summary", "")
            published_at, kind = (
                _clock12_published(entry, observed, clock12) if clock12 != "off" else (_entry_datetime(entry), None)
            )
            if kind:
                seen[kind] += 1
            envelopes.append(
                RawItemEnvelope(
                    source_slug=spec.slug,
                    source_type="rss",
                    external_id=external_id,
                    url=entry.get("link"),
                    title=entry.get("title", "(untitled)"),
                    body=_strip_html(summary) or None,
                    # None, not "en" — the source is the authority (see
                    # ingestion/base.py::persist_envelopes).
                    language=None,
                    published_at=published_at,
                    image_url=_entry_image(entry),
                    raw={k: str(v)[:2000] for k, v in dict(entry).items()},
                )
            )
        _log_clock12(spec.slug, clock12, seen)
        try:
            inserted = await persist_envelopes(envelopes)
        except Exception as exc:
            failed = dict(watermark)
            failed.update({
                "rss_last_checked_at": datetime.now(UTC).isoformat(),
                "rss_last_error": f"persist {type(exc).__name__}: {exc}"[:500],
                "rss_fail_count": 0,  # the feed answered; the failure is ours
            })
            try:
                await set_watermark(spec.slug, failed)
            except Exception:
                logger.exception("rss_watermark_failed", feed=spec.slug)
            logger.exception("rss_persist_failed", feed=spec.slug)
            return 0
        try:
            await set_watermark(spec.slug, _response_watermark(watermark, response))
        except Exception:
            # The articles are already durable and published; a telemetry write
            # must not report the collection itself as failed.
            logger.exception("rss_watermark_failed", feed=spec.slug)
        logger.info(
            "collector_run", collector=f"rss:{spec.slug}",
            new=inserted, candidates=len(envelopes),
        )
        return inserted


async def _enabled_feeds() -> list[FeedSpec]:
    """The registry is the table, read every cycle: a row added or paused takes
    effect on the next poll. No list in code to fall back to: a failed read
    raises to runner.run_all, because a fallback would resume a paused source."""
    async with session_scope() as session:
        rows = await session.execute(
            text("SELECT slug, url FROM sources WHERE enabled AND source_type = 'rss' ORDER BY slug")
        )
        return [FeedSpec(slug, url) for slug, url in rows.all()]


def _client() -> httpx.AsyncClient:
    # The hook runs on every redirect hop too: a feed url (or its redirect) may
    # never reach a private address from inside the deployment.
    return httpx.AsyncClient(
        timeout=60, follow_redirects=True, headers={"User-Agent": USER_AGENT},
        event_hooks={"request": [refuse_non_public]}, transport=public_transport(),
    )


async def collect() -> int:
    feeds = await _enabled_feeds()
    if not feeds:
        logger.error("sources_none_enabled")
        await alerts.notify(
            "sources_none_enabled",
            "No source is enabled",
            "The sources table has no enabled rss source, so nothing is being collected.",
            every_hours=24,
        )
        return 0
    incidents: list[tuple[str, str, str]] = []  # (newly_refused | refused | resting | recovered | told, host, line)
    async with _client() as client:
        semaphore = asyncio.Semaphore(RSS_CONCURRENCY)
        inserted = await asyncio.gather(
            *(_collect_one(client, spec, semaphore, incidents) for spec in feeds), return_exceptions=True)
    await _tell(incidents)  # every feed has finished: one feed's crash does not lose the others' emails
    if crashed := next((n for n in inserted if isinstance(n, BaseException)), None):
        raise crashed
    return sum(inserted)


def _entry_image(entry) -> str | None:
    """Thumbnail from RSS media extensions, before raw stringify mangles them."""
    for media in (entry.get("media_thumbnail") or []) + (entry.get("media_content") or []):
        url = media.get("url")
        if url:
            return url
    for enc in entry.get("enclosures") or []:
        if str(enc.get("type", "")).startswith("image/") and enc.get("href"):
            return enc["href"]
    return None


def _printed_datetime(entry) -> datetime | None:
    """The pubDate in its own printed zone (feedparser's struct_time drops it)."""
    # A bare RFC 822 date (RBI: "Mon, 21 Sep 2026 14:30:00") comes from an Indian
    # feed printing its wall clock, so it is read as IST.
    # ponytail: one zone for all bare dates; a sources.tz column if a non-IN feed ever drops its zone
    raw = entry.get("published") or entry.get("updated")
    try:
        naive = parsedate_to_datetime(raw) if raw else None
    except (TypeError, ValueError):
        return None
    if naive is None:
        return None
    return naive if naive.tzinfo else naive.replace(tzinfo=IST)


def _clock12_shift(published: datetime, observed: datetime) -> timedelta | None:
    """A 12-hour clock with no AM/PM, the hour read in `published`'s own zone:
    1-11 is t (AM) or t+12h (PM), 12 is t (noon) or t-12h (midnight); take the
    latest not after observed + skew. t+12h only under a 24 h stated lag.
    None for an hour of 0 or 13-23: a 24-hour clock, the feed has been fixed."""
    if published.hour == 0 or published.hour > 12:
        return None
    limit = observed + CLOCK12_SKEW
    if published.hour == 12:
        return -HALF_DAY if published - HALF_DAY <= limit < published else timedelta(0)
    if published + HALF_DAY <= limit and observed - published < 2 * HALF_DAY:
        return HALF_DAY
    return timedelta(0)


def _fix_clock12(published: datetime, observed: datetime) -> datetime:
    return published + (_clock12_shift(published, observed) or timedelta(0))


def _clock12_published(entry, observed: datetime, mode: str) -> tuple[datetime | None, str | None]:
    """_entry_datetime for a CLOCK12 feed, and what the rule saw: None (no pubDate),
    hours_24, plus12, minus12 or same. Only mode "on" stores the shifted time."""
    stored = _entry_datetime(entry)
    printed = _printed_datetime(entry)
    if printed is None:
        return stored, None
    shift = _clock12_shift(printed, observed)
    if shift is None:
        return stored, "hours_24"
    kind = {HALF_DAY: "plus12", -HALF_DAY: "minus12"}.get(shift, "same")
    return ((printed + shift).astimezone(UTC) if mode == "on" and shift else stored), kind


def _log_clock12(slug: str, mode: str, seen: Counter) -> None:
    """One line a poll, only when the rule would shift something or saw a 24-hour hour."""
    if seen["plus12"] or seen["minus12"] or seen["hours_24"]:
        logger.info("pubdate_clock12", slug=slug, mode=mode, items=sum(seen.values()),
                    plus12=seen["plus12"], minus12=seen["minus12"], hours_24=seen["hours_24"])


def _entry_datetime(entry) -> datetime | None:
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    if not parsed:
        # feedparser refuses an RFC 822 date with no zone.
        printed = _printed_datetime(entry)
        return printed.astimezone(UTC) if printed else None
    # feedparser's struct_time is UTC. `time.mktime` interprets it in the machine's
    # local timezone, so a worker region change silently shifts every publication
    # time; timegm is the UTC inverse the feed value requires.
    return datetime.fromtimestamp(calendar.timegm(parsed), tz=UTC)


def _strip_html(text: str) -> str:
    # One definition, shared with every other collector — this one stripped tags
    # but left `&#039;` intact, which is exactly the drift that put raw entities
    # in front of readers.
    return clean_text(text)
