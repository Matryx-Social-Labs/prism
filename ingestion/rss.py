"""RSS collectors — professional beachheads, world news, and regional/topic feeds.

Outlet countries and state-affiliation labels are set in ingestion/seed.py;
distinct origins feed the Both-Sides perspective grouping and the
coverage-origin balance on international stories.

Feeds with a `sector` set are single-topic: their items are classified
deterministically (no gate LLM, no classifier LLM) — the quota firewall
that makes all-sector ingestion affordable.
"""

import asyncio
import calendar
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from zoneinfo import ZoneInfo

import feedparser
import httpx

from common import alerts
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
    sector: str | None = None  # set => deterministic classification, no LLM
    subsector: str | None = None
    state: str | None = None  # ISO 3166-2 (e.g. IN-KA): the feed's desk, shown on /sources — never stamped on an event
    # Kept in the list rather than deleted when a feed goes dark, so the reason
    # survives and re-enabling is a one-word change.
    enabled: bool = True


# India-first scope: national + state general news, plus the cyber lens beachhead.
# International general news is intentionally out for now (start focused on India,
# scale geography vertically later). State feeds carry an ISO 3166-2 code for
# /sources ("Karnataka desk"); which state a story is local to is the
# classifier's call, never the feed's.
FEEDS: list[FeedSpec] = [
    # ── India national (general — LLM gate + classifier) ──
    FeedSpec("thehindu", "https://www.thehindu.com/news/national/feeder/default.rss"),
    FeedSpec("timesofindia", "https://timesofindia.indiatimes.com/rssfeedstopstories.cms"),
    FeedSpec("ndtv", "https://feeds.feedburner.com/NDTV-LatestNews"),
    FeedSpec("hindustantimes", "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml"),
    # ── India national — English breadth (audience expansion 2026-09-24; verified
    # 200 + fresh <48h + non-paywalled via a direct-fetch spot check) ──
    FeedSpec("indianexpress", "https://indianexpress.com/section/india/feed/"),
    FeedSpec("scroll", "https://feeds.feedburner.com/ScrollinArticles.rss"),
    FeedSpec("deccanherald", "https://www.deccanherald.com/feed"),
    FeedSpec("deccanchronicle", "https://www.deccanchronicle.com/rss_feed/"),
    # Telangana Today is a single-state masthead, not a section of a bigger one —
    # same treatment as prajavani/tv9kannada below.
    FeedSpec("telanganatoday", "https://telanganatoday.com/feed", state="IN-TG"),
    # Business papers, but these are their GENERAL feeds (top stories, latest
    # news): declared business, they skipped the gate and the classifier and
    # filed a Punjab campus protest, Afghan fighters and a nor'easter under
    # Business & Markets — about half of what they started (audit, 2026-09-27).
    FeedSpec("livemint", "https://www.livemint.com/rss/news"),
    FeedSpec("hindu_businessline", "https://www.thehindubusinessline.com/news/feeder/default.rss"),
    # 403'd every cycle from 2026-09-24: the URL in our User-Agent, not Railway
    # (fixed 2026-09-29, see USER_AGENT; the worker now gets 200). Stays off
    # until the first source wave (.claude/plans/data-accuracy-and-sources.plan.md).
    FeedSpec("businessstandard", "https://www.business-standard.com/rss/latest.rss", enabled=False),
    FeedSpec("economictimes", "https://economictimes.indiatimes.com/rssfeedstopstories.cms"),
    # ── India national (single-topic — deterministic, zero LLM) ──
    FeedSpec("espncricinfo", "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", sector="sports", subsector="cricket"),
    # ── Origin feeds: the institution's own release, not an outlet's report of it.
    # Measured 2026-09-21 with this User-Agent: RBI answers 200, entries are dated
    # and carry the full release in the summary. Deterministic finance sector.
    FeedSpec("rbi", "https://www.rbi.org.in/pressreleases_rss.xml", sector="finance"),
    # PIB: the edge 403s any User-Agent that carries a URL (ours no longer does,
    # 2026-09-29), the Lang=1 URL redirects to Hindi unless `reg=3` is added, and
    # entries carry no date and no body. Off until the first source wave gives it
    # a page-fetch path for the date and text.
    FeedSpec("pib", "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3", enabled=False),
    # SEBI: the feed answers 200 but the release pages 403 this User-Agent, the
    # summaries are 50–200 chars, and the feed is mostly enforcement orders and
    # recovery certificates rather than press releases. Off until a press-release
    # -only feed is found.
    FeedSpec("sebi", "https://www.sebi.gov.in/sebirss.xml", sector="finance", enabled=False),
    # ── India national — other languages (multilingual embedding clusters these
    # with the English coverage of the same story) ──
    FeedSpec("aajtak", "https://www.aajtak.in/rssfeeds/?id=home"),
    FeedSpec("amarujala", "https://www.amarujala.com/rss/breaking-news.xml"),
    FeedSpec("dainikbhaskar", "https://www.bhaskar.com/rss-v1--category-1061.xml"),
    # Same Times Internet CMS as timesofindia/toi_*; the shared endpoint template
    # is `langapi/sitemap/gstandrssfeed.xml`, discovered from the site's own
    # <link rel="alternate"> tag rather than guessed.
    FeedSpec("navbharattimes", "https://navbharattimes.indiatimes.com/langapi/sitemap/gstandrssfeed.xml"),
    FeedSpec("bbc_tamil", "https://feeds.bbci.co.uk/tamil/rss.xml"),
    FeedSpec("dinamani", "https://www.dinamani.com/stories.rss"),
    # The rest of BBC's Indian-language services. Language is NOT set here — the
    # SOURCE declares it (see ingestion/base.py::persist_envelopes); a collector
    # asserting a language it cannot know is how 1,385 non-Latin articles ended
    # up labelled English.
    FeedSpec("bbc_hindi", "https://feeds.bbci.co.uk/hindi/rss.xml"),
    FeedSpec("bbc_telugu", "https://feeds.bbci.co.uk/telugu/rss.xml"),
    FeedSpec("bbc_marathi", "https://feeds.bbci.co.uk/marathi/rss.xml"),
    FeedSpec("bbc_gujarati", "https://feeds.bbci.co.uk/gujarati/rss.xml"),
    FeedSpec("bbc_punjabi", "https://feeds.bbci.co.uk/punjabi/rss.xml"),
    FeedSpec("bbc_bengali", "https://feeds.bbci.co.uk/bengali/rss.xml"),
    FeedSpec("bbc_urdu", "https://feeds.bbci.co.uk/urdu/rss.xml"),
    # Kannada (Bangalore launch). Validated: 5/5 Kannada titles, fresh dailies.
    FeedSpec("prajavani", "https://www.prajavani.net/feed", state="IN-KA"),
    FeedSpec("tv9kannada", "https://tv9kannada.com/feed", state="IN-KA"),
    # Telugu spans two states (Andhra Pradesh + Telangana post-bifurcation), same
    # ambiguity as bbc_telugu above — no single state code fits, so none is set.
    FeedSpec("sakshi", "https://www.sakshi.com/rss.xml"),
    FeedSpec("maharashtratimes", "https://maharashtratimes.com/langapi/sitemap/gstandrssfeed.xml", state="IN-MH"),
    # Malayalam had zero sources before this pass. Three added together (not one)
    # so a story clears the >=2-source corroboration bar within the language
    # instead of landing as a single-source record every time.
    FeedSpec("mathrubhumi", "https://www.mathrubhumi.com/sitemaps/mathrubhumi/rss", state="IN-KL"),
    # Since 2026-12-08 the publisher serves a browser challenge to every
    # automated client (the feed and robots.txt alike, from any address). It is
    # not being passed; the legal question is open (PRISM-104). Re-enable only
    # on its answer.
    FeedSpec("madhyamam", "https://www.madhyamam.com/feeds.xml", state="IN-KL", enabled=False),
    FeedSpec("manoramaonline", "https://www.manoramaonline.com/news/latest-news.feeds.rss.xml", state="IN-KL"),
    # Odia and Assamese: new to this registry (see common/languages.py for the
    # display-name entries added alongside — LAUNCH_LANGUAGES is untouched).
    FeedSpec("dharitri", "https://dharitri.com/feed", state="IN-OD"),
    FeedSpec("sambad", "https://sambad.in/rss", state="IN-OD"),
    FeedSpec("asomiyapratidin", "https://www.asomiyapratidin.in/rss", state="IN-AS"),
    # Second Urdu source alongside bbc_urdu; no state set for the same
    # multi-state reason as bbc_urdu (Urdu readership isn't one state).
    FeedSpec("qaumiawaz", "https://qaumiawaz.com/feed"),
    # ── India state editions (The Hindu state feeds + TOI metros) ──
    FeedSpec("thehindu_tamilnadu", "https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss", state="IN-TN"),
    FeedSpec("thehindu_kerala", "https://www.thehindu.com/news/national/kerala/feeder/default.rss", state="IN-KL"),
    FeedSpec("thehindu_karnataka", "https://www.thehindu.com/news/national/karnataka/feeder/default.rss", state="IN-KA"),
    FeedSpec("thehindu_andhra", "https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss", state="IN-AP"),
    FeedSpec("thehindu_telangana", "https://www.thehindu.com/news/national/telangana/feeder/default.rss", state="IN-TG"),
    FeedSpec("toi_delhi", "https://timesofindia.indiatimes.com/rssfeeds/-2128839596.cms", state="IN-DL"),
    FeedSpec("toi_mumbai", "https://timesofindia.indiatimes.com/rssfeeds/-2128838597.cms", state="IN-MH"),
    # ── Technology and cybersecurity NEWS (founder, 2026-09-27: stories, never
    # vulnerability-record feeds like NVD or CISA KEV). No declared sector — the
    # gate and the classifier decide, so a funding round lands in Business and a
    # breach in Tech & Cyber. Each verified 2026-09-27 with this User-Agent from
    # the worker's own Railway egress: 200, recent items, the article page
    # fetchable (docs/DATA-SOURCES.md § Cyber and tech news).
    # India first:
    FeedSpec("ettech", "https://economictimes.indiatimes.com/tech/technology/rssfeeds/78570561.cms"),
    FeedSpec("etciso", "https://ciso.economictimes.indiatimes.com/rss/recentstories"),
    FeedSpec("medianama", "https://www.medianama.com/feed/"),
    FeedSpec("inc42", "https://inc42.com/feed/"),
    # Article pages 403 this User-Agent from every egress we tried; the feed
    # carries the whole article (~2,100 chars median), which is what enrichment
    # falls back to.
    FeedSpec("entrackr", "https://entrackr.com/rss"),
    FeedSpec("thehindu_technology", "https://www.thehindu.com/sci-tech/technology/feeder/default.rss"),
    FeedSpec("livemint_technology", "https://www.livemint.com/rss/technology"),
    # Global cyber:
    FeedSpec("thehackernews", "https://feeds.feedburner.com/TheHackersNews"),
    # Off from 2026-07-29 (403 from Railway's egress, 200 from a residential
    # address, on every cycle). Measured again 2026-09-27 from the worker itself:
    # 200 on the feed and on an article page. Back on; if the 403s return, it
    # goes off again rather than spoofing a browser around a deliberate block.
    FeedSpec("bleepingcomputer", "https://www.bleepingcomputer.com/feed/"),
    FeedSpec("therecord", "https://therecord.media/feed/"),
    FeedSpec("securityweek", "https://www.securityweek.com/feed/"),
    FeedSpec("krebsonsecurity", "https://krebsonsecurity.com/feed/"),
    FeedSpec("cyberscoop", "https://cyberscoop.com/feed/"),
    FeedSpec("theregister_security", "https://www.theregister.com/security/headlines.atom"),
]

# Identify honestly and be reachable: the old "prism-prototype/0.1" named no
# product, offered no contact, and told every publisher we were a toy. The
# address goes WITHOUT a scheme: a firewall shared by Indian publishers 403s a
# User-Agent carrying a URL (`://`, `www.`), an `@` or "bot". Checked from the
# worker 2026-09-29: Business Standard, NDTV Profit and PIB answer 403 to
# `(+https://www.readprism.news)` and 200 to this; the article pages of every
# feed (2 each, 118) answer the same as they did to the old fetch string.
USER_AGENT = "Prism/1.0 (+readprism.news)"

SPEC_BY_SLUG: dict[str, FeedSpec] = {spec.slug: spec for spec in FEEDS}
RSS_CONCURRENCY = 8
IST = ZoneInfo("Asia/Kolkata")
# A feed that fails this many polls in a row (an hour at the 5-minute cadence) is
# refused: logged once, emailed to the founders, then asked only every
# FEED_REFUSED_RETRY_MINUTES (2026-12-10: three feeds 403'd 233 polls each, and
# nobody was told).
FEED_REFUSED_AFTER = 12
FEED_REFUSED_RETRY_MINUTES = 30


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


async def _refused(spec: FeedSpec, watermark: dict, exc: Exception) -> None:
    """Log the refusal once per outage; ask for the alert on every failed poll
    (notify's throttle sends one a day, and one call is lost while Redis is down)."""
    fails = watermark["rss_fail_count"]
    status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
    last = watermark.get("rss_last_success_at")
    if fails == FEED_REFUSED_AFTER:
        logger.error("feed_refused", feed=spec.slug, status=status, last_success_at=last, fail_count=fails,
                     error=watermark.get("rss_last_error"))
    else:
        logger.debug("rss_fetch_failed", feed=spec.slug, status=status, fail_count=fails)
    await alerts.notify(
        f"feed_refused:{spec.slug}",
        f"Feed {spec.slug} has failed {fails} polls in a row",
        f"The {spec.slug} feed has failed {fails} consecutive polls (last status: {status or 'no response'}). "
        f"It last delivered at {last or 'an unknown time'}. It is now asked every {FEED_REFUSED_RETRY_MINUTES} "
        "minutes, and a recovery is logged as feed_recovered.",
        every_hours=24,
    )


def _log_recovery(spec: FeedSpec, watermark: dict) -> None:
    fails = int(watermark.get("rss_fail_count") or 0)
    if fails >= FEED_REFUSED_AFTER:
        logger.info("feed_recovered", feed=spec.slug, fail_count=fails,
                    last_success_at=watermark.get("rss_last_success_at"))


async def _record_failure(spec: FeedSpec, watermark: dict, exc: Exception) -> None:
    """A failed fetch: count it, keep the last good validators, and say so once."""
    # A feed failure is isolated from the other 26 concurrent requests.
    # Keep the last good validators and expose when/why this source failed.
    watermark = dict(watermark)
    watermark.update({
        "rss_last_checked_at": datetime.now(UTC).isoformat(),
        "rss_last_error": f"{type(exc).__name__}: {exc}"[:500],
        "rss_fail_count": int(watermark.get("rss_fail_count") or 0) + 1,
    })
    try:
        await set_watermark(spec.slug, watermark)
    except Exception:
        logger.exception("rss_watermark_failed", feed=spec.slug)
    if watermark["rss_fail_count"] >= FEED_REFUSED_AFTER:
        try:
            await _refused(spec, watermark, exc)
        except Exception:
            logger.exception("feed_alert_failed", feed=spec.slug)
        return
    if isinstance(exc, httpx.HTTPStatusError):
        # The publisher's answer (three feeds 403 every poll), not our fault: no traceback.
        logger.warning("rss_fetch_failed", feed=spec.slug, status=exc.response.status_code,
                       host=exc.request.url.host)
    else:
        logger.exception("rss_fetch_failed", feed=spec.slug)


async def _collect_one(
    client: httpx.AsyncClient, spec: FeedSpec, semaphore: asyncio.Semaphore,
) -> int:
    async with semaphore:
        try:
            watermark = await get_watermark(spec.slug)
        except Exception:
            # Our database, not the feed: writing a fresh row now would wipe its
            # validators, last success and fail count. Skip it this poll.
            logger.exception("rss_watermark_read_failed", feed=spec.slug)
            return 0
        if _resting(watermark):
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
            await _record_failure(spec, watermark, exc)
            return 0
        _log_recovery(spec, watermark)
        if response.status_code == 304:
            try:
                await set_watermark(spec.slug, _response_watermark(watermark, response))
            except Exception:
                logger.exception("rss_watermark_failed", feed=spec.slug)
            logger.info("collector_not_modified", collector=f"rss:{spec.slug}")
            return 0

        envelopes: list[RawItemEnvelope] = []
        for entry in parsed.entries:
            external_id = entry.get("id") or entry.get("link")
            if not external_id:
                continue
            summary = entry.get("summary", "")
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
                    published_at=_entry_datetime(entry),
                    image_url=_entry_image(entry),
                    raw={k: str(v)[:2000] for k, v in dict(entry).items()},
                )
            )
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


async def collect() -> int:
    async with httpx.AsyncClient(timeout=60, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as client:
        semaphore = asyncio.Semaphore(RSS_CONCURRENCY)
        inserted = await asyncio.gather(*(
            _collect_one(client, spec, semaphore) for spec in FEEDS if spec.enabled
        ))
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


def _entry_datetime(entry) -> datetime | None:
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    if not parsed:
        # feedparser refuses an RFC 822 date with no zone (RBI: "Mon, 21 Sep
        # 2026 14:30:00"). Every such feed in this registry is Indian and prints
        # its wall clock, so a bare date is read as IST.
        # ponytail: one zone for all bare dates; a FeedSpec.tz if a non-IN feed ever drops its zone
        raw = entry.get("published") or entry.get("updated")
        try:
            naive = parsedate_to_datetime(raw) if raw else None
        except (TypeError, ValueError):
            naive = None
        if naive is None:
            return None
        return (naive if naive.tzinfo else naive.replace(tzinfo=IST)).astimezone(UTC)
    # feedparser's struct_time is UTC. `time.mktime` interprets it in the machine's
    # local timezone, so a worker region change silently shifts every publication
    # time; timegm is the UTC inverse the feed value requires.
    return datetime.fromtimestamp(calendar.timegm(parsed), tz=UTC)


def _strip_html(text: str) -> str:
    # One definition, shared with every other collector — this one stripped tags
    # but left `&#039;` intact, which is exactly the drift that put raw entities
    # in front of readers.
    return clean_text(text)
