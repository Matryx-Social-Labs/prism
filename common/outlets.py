"""Outlet identity for the reader: a short code, and where the outlet stands.

The coverage bar on every story splits its reporting by ORIGIN — English-language
national outlets, Indian-language outlets, international outlets, wire agencies —
and the monogram stack names the mastheads. Both are derived from the `sources`
table (country, language, publisher), never asserted per article, so a new feed
gets its place on the bar the moment it is registered.

Origin is the axis Prism measures coverage on instead of a left/right spectrum:
no rating body covers Indian outlets, Indian alignment is not one axis, and a
label is an opinion — country and language are facts of the source.
"""

from __future__ import annotations

import re
import time
import unicodedata
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import urlparse

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

# Short codes the reader sees inside a 26px circle. Keyed by PUBLISHER so The
# Hindu's six state feeds share one monogram. Anything unlisted gets initials.
CODES: dict[str, str] = {
    "thehindu": "TH",
    "timesofindia": "TOI",
    "ndtv": "NDTV",
    "hindustantimes": "HT",
    "livemint": "MINT",
    "hindu_businessline": "BL",
    "espncricinfo": "ESPN",
    "aajtak": "AT",
    "amarujala": "AU",
    "prajavani": "PV",
    "tv9kannada": "TV9",
    "indianexpress": "IE",
    "scroll": "SCR",
    "deccanherald": "DH",
    "deccanchronicle": "DC",
    "telanganatoday": "TT",
    "businessstandard": "BS",
    "economictimes": "ET",
    "dainikbhaskar": "DB",
    "navbharattimes": "NBT",
    "maharashtratimes": "MT",
    "sakshi": "SAK",
    "dinamani": "DIN",
    "mathrubhumi": "MB",
    "madhyamam": "MAD",
    "manoramaonline": "MM",
    "dharitri": "DHA",
    "sambad": "SAM",
    "asomiyapratidin": "AP",
    "qaumiawaz": "QA",
    "thehackernews": "THN",
    "bleepingcomputer": "BC",
    "medianama": "MN",
    "inc42": "I42",
    "entrackr": "ENT",
    "therecord": "REC",
    "securityweek": "SW",
    "krebsonsecurity": "KOS",
    "cyberscoop": "CS",
    "theregister": "REG",
    "bbc": "BBC",
    "aljazeera": "AJ",
    "anadolu": "AA",
    "cgtn": "CGTN",
    "dawn": "DAWN",
    "dw": "DW",
    "france24": "F24",
    "guardian_world": "GDN",
    "presstv": "PTV",
    "scmp": "SCMP",
    "tass": "TASS",
    "gdelt": "GD",
}

ORIGINS = ("national", "intl", "regional", "wire")  # the bar's fixed slot order


# The outlet's own site, for its favicon — an identifier of the source, the way
# a byline names a paper. Keyed by publisher; unlisted publishers fall back to
# the host of their feed URL.
DOMAINS: dict[str, str] = {
    "thehindu": "thehindu.com",
    "timesofindia": "timesofindia.indiatimes.com",
    "ndtv": "ndtv.com",
    "hindustantimes": "hindustantimes.com",
    "livemint": "livemint.com",
    "hindu_businessline": "thehindubusinessline.com",
    "espncricinfo": "espncricinfo.com",
    "aajtak": "aajtak.in",
    "amarujala": "amarujala.com",
    "prajavani": "prajavani.net",
    "tv9kannada": "tv9kannada.com",
    "indianexpress": "indianexpress.com",
    # feed is served off feeds.feedburner.com; the outlet's own domain is scroll.in,
    # so this MUST be explicit — the feed-host fallback would show feedburner's icon.
    "scroll": "scroll.in",
    "deccanherald": "deccanherald.com",
    "deccanchronicle": "deccanchronicle.com",
    "telanganatoday": "telanganatoday.com",
    "businessstandard": "business-standard.com",
    "economictimes": "economictimes.indiatimes.com",
    "dainikbhaskar": "bhaskar.com",
    "navbharattimes": "navbharattimes.indiatimes.com",
    "maharashtratimes": "maharashtratimes.com",
    "sakshi": "sakshi.com",
    "dinamani": "dinamani.com",
    "mathrubhumi": "mathrubhumi.com",
    "madhyamam": "madhyamam.com",
    "manoramaonline": "manoramaonline.com",
    "dharitri": "dharitri.com",
    "sambad": "sambad.in",
    "asomiyapratidin": "asomiyapratidin.in",
    "qaumiawaz": "qaumiawaz.com",
    "thehackernews": "thehackernews.com",
    "bleepingcomputer": "bleepingcomputer.com",
    "medianama": "medianama.com",
    "inc42": "inc42.com",
    "entrackr": "entrackr.com",
    "therecord": "therecord.media",
    "securityweek": "securityweek.com",
    "krebsonsecurity": "krebsonsecurity.com",
    "cyberscoop": "cyberscoop.com",
    "theregister": "theregister.com",
    "bbc": "bbc.com",
    "aljazeera": "aljazeera.com",
    "anadolu": "aa.com.tr",
    "cgtn": "cgtn.com",
    "dawn": "dawn.com",
    "dw": "dw.com",
    "france24": "france24.com",
    "guardian_world": "theguardian.com",
    "presstv": "presstv.ir",
    "scmp": "scmp.com",
    "tass": "tass.com",
}


@dataclass(frozen=True)
class Outlet:
    slug: str
    publisher: str
    name: str
    code: str
    origin: str  # one of ORIGINS
    language: str | None
    country: str | None
    domain: str | None = None


def classify(country: str | None, language: str | None) -> str:
    """Where an outlet sits on the coverage bar. Facts of the source, not a rating."""
    if country == "IN":
        return "national" if (language or "en") == "en" else "regional"
    return "intl"


# packages/core/src/graphemes.ts's rule, for the API's codes: the viramas that
# tie the next letter into a conjunct (not Tamil's pulli), and what else joins
# the character before it (marks, ZWNJ, ZWJ, a skin tone).
_VIRAMAS = frozenset("\u094d\u09cd\u0a4d\u0acd\u0b4d\u0c4d\u0ccd\u0d4d")


def _joins(prev: str, ch: str) -> bool:
    if unicodedata.category(ch).startswith("M"):
        return True
    if unicodedata.category(prev[0]).startswith("M"):
        return False  # a run of marks with no base takes only marks, as in core
    if ch in "\u200c\u200d" or "\U0001f3fb" <= ch <= "\U0001f3ff":
        return True
    tied = prev[-1:] in _VIRAMAS or prev[-2:-1] in _VIRAMAS and prev[-1] == "\u200d"
    return tied and unicodedata.category(ch).startswith("L")


def _clusters(text: str) -> list[str]:
    """The text as whole characters, the way a reader counts them."""
    out: list[str] = []
    for ch in text:
        if out and _joins(out[-1], ch):
            out[-1] += ch
        else:
            out.append(ch)
    return out


def _initials(name: str) -> str:
    stop = {"the", "of", "news", "&", "—", "-", "and"}
    words = [w for w in name.replace("—", " ").split() if w.lower() not in stop] or name.split()
    if len(words) == 1:
        return "".join(_clusters(words[0])[:3]).upper()
    return "".join(_clusters(w)[0] for w in words[:3]).upper()


def code_for(publisher: str, name: str) -> str:
    return CODES.get(publisher) or _initials(name)


def domain_for(publisher: str, url: str | None) -> str | None:
    """The publisher's site for its icon: the list above, else the feed url's host."""
    if publisher in DOMAINS:
        return DOMAINS[publisher]
    try:
        host = urlparse(url).hostname if url else None
    except ValueError:  # a malformed url on one row must not break every page; an icon is a courtesy
        return None
    return host.removeprefix("www.").removeprefix("feeds.") if host else None


# A record asks to be indexed from its second outlet (publisher) on. Search
# Console, 2026-09-21: 13 of the 19 records Google crawled and would not index
# were one-outlet rewrites of a single article, which Google keeps instead. The
# same story across outlets is what Prism adds; 86% of 90 days' records had one
# source. Readable and linked either way; the record page's robots, the feed row,
# the records sitemap and IndexNow all read this, so they cannot disagree.
RECORD_MIN_OUTLETS = 2

# Feeds that published database rows, not journalism. Their collectors are gone
# (founder, 2026-09-27: no vulnerability-record feeds), but a few of their events
# stay because the labelled gold set points at them (tools/repair.py --drop-cve
# keeps those). An event sourced WHOLLY from these is a raw record, kept out of
# the news window (api/routes/feed) and IndexNow, and neither is an outlet when
# counting who reported a story. Declared once; the feed's SQL, IndexNow and the
# rule below read this.
RAW_RECORD_FEEDS = frozenset({"nvd", "cisa_kev"})


def publishers_of(source_slugs: list[str], registry: dict[str, Outlet] | None) -> set[str]:
    """Outlets are counted the way the page prints them: by publisher among the
    registered sources, or by slug when none is registered (lib/coverage.publishers).
    Raw-record feeds are not outlets: a CVE both NVD and CISA carry is one record."""
    news = [s for s in source_slugs if s not in RAW_RECORD_FEEDS]
    known = {registry[s].publisher for s in news if registry and s in registry}
    return known or set(news)


def record_indexable(source_slugs: list[str], registry: dict[str, Outlet] | None) -> bool:
    return len(publishers_of(source_slugs, registry)) >= RECORD_MIN_OUTLETS


def record_indexable_sql(alias: str, *, listing: bool = False) -> str:
    """SQL: record_indexable for the events row `alias`, for queries that count
    records (an actor page counts only the indexed ones). Same reading as
    publishers_of: registered sources by publisher, else slugs, raw feeds never.
    tests/test_record_indexable_sql.py holds the two to the same answers.

    `listing`: `alias` is an event_listing row, whose `source_slugs` is the
    projection's, so a query over every record never opens a projection.

    `alias` is a table alias pasted into the SQL — never a value."""
    if not re.fullmatch(r"[a-z_]+", alias):
        raise ValueError(f"not a table alias: {alias!r}")
    slugs = f"{alias}.source_slugs" if listing else f"{alias}.projection->'source_slugs'"
    raw = ", ".join(f"'{s}'" for s in sorted(RAW_RECORD_FEEDS))
    return f"""((SELECT CASE WHEN count(s_r.slug) > 0
                      THEN count(DISTINCT COALESCE(NULLIF(s_r.publisher, ''), s_r.slug))
                      ELSE count(DISTINCT x_r.slug) END
        FROM jsonb_array_elements_text(COALESCE({slugs}, '[]'::jsonb)) x_r(slug)
        LEFT JOIN sources s_r ON s_r.slug = x_r.slug
        WHERE x_r.slug <> ALL(ARRAY[{raw}])) >= {RECORD_MIN_OUTLETS})"""


_cache: tuple[float, dict[str, Outlet]] | None = None
TTL_S = 600


async def registry(db: AsyncSession) -> dict[str, Outlet]:
    """slug → Outlet for every registered source. One query every ten minutes;
    the table has forty rows and changes when a feed is added."""
    global _cache
    now = time.monotonic()
    if _cache and now - _cache[0] < TTL_S:
        return _cache[1]
    rows = (
        await db.execute(text("SELECT slug, name, source_type, publisher, country, language, url FROM sources"))
    ).mappings().all()
    reg = {}
    for r in rows:
        publisher = r["publisher"] or r["slug"]
        reg[r["slug"]] = Outlet(
            slug=r["slug"],
            publisher=publisher,
            name=r["name"],
            code=code_for(publisher, r["name"]),
            origin=classify(r["country"], r["language"]),
            language=r["language"],
            country=r["country"],
            domain=domain_for(publisher, r["url"]),
        )
    _cache = (now, reg)
    return reg


def reset_cache() -> None:
    global _cache
    _cache = None


# ── The monitored set: the denominator every story's count is out of ─────────
# A story with 2 outlets means "2 of the outlets Prism reads", never "2 on the
# internet". The set is every ENABLED rss row of sources, counted by
# publisher (The Hindu's state feeds are one masthead), and its freshness is the
# feed watermark the collector writes on every poll.
MONITORED_TTL_S = 300  # the collector polls every 5 minutes; this is its cadence
REACHABLE_WITHIN = timedelta(hours=1)  # twelve polls without an answer is a failure
_OK_STATUSES = (200, 304)  # 304 is "nothing new", which is still an answer


@dataclass(frozen=True)
class Feed:
    slug: str
    name: str
    publisher: str
    code: str
    origin: str
    language: str | None
    state: str | None  # ISO 3166-2 when the feed is one state's desk
    sector: str | None  # set when the feed is single-topic
    domain: str | None
    official: bool  # the institution's own releases (RBI), not an outlet's reporting
    checked_at: str | None  # the collector's last poll
    ok_at: str | None  # the last poll that returned new items
    reachable: bool


@dataclass(frozen=True)
class Monitored:
    feeds: tuple[Feed, ...]
    outlets: int  # distinct publishers
    checked_at: str | None  # the most recent poll of any feed


def _reachable(watermark: dict, now: datetime) -> bool:
    try:
        checked = datetime.fromisoformat(watermark["rss_last_checked_at"])
    except (KeyError, TypeError, ValueError):
        return False
    return watermark.get("rss_last_status") in _OK_STATUSES and not watermark.get("rss_last_error") and now - checked <= REACHABLE_WITHIN


_monitored_cache: tuple[float, Monitored] | None = None


async def monitored(db: AsyncSession) -> Monitored:
    """Every enabled news feed with its last poll, cached for one poll cycle."""
    global _monitored_cache
    t = time.monotonic()
    if _monitored_cache and t - _monitored_cache[0] < MONITORED_TTL_S:
        return _monitored_cache[1]
    rows = (
        await db.execute(
            text(
                """
                SELECT slug, name, source_type, publisher, country, language, url, state, sector,
                       reliability ->> 'funding' AS funding, watermark
                FROM sources WHERE enabled AND source_type = 'rss' ORDER BY slug
                """
            )
        )
    ).mappings().all()
    now = datetime.now(UTC)
    feeds = []
    for r in rows:
        wm = r["watermark"] or {}
        publisher = r["publisher"] or r["slug"]
        feeds.append(
            Feed(
                slug=r["slug"],
                name=r["name"],
                publisher=publisher,
                code=code_for(publisher, r["name"]),
                origin=classify(r["country"], r["language"]),
                language=r["language"],
                state=r["state"],
                sector=r["sector"],
                domain=domain_for(publisher, r["url"]),
                official=r["funding"] == "state",
                checked_at=wm.get("rss_last_checked_at"),
                ok_at=wm.get("rss_last_success_at"),
                reachable=_reachable(wm, now),
            )
        )
    checked = [f.checked_at for f in feeds if f.checked_at]
    result = Monitored(feeds=tuple(feeds), outlets=len({f.publisher for f in feeds}), checked_at=max(checked) if checked else None)
    _monitored_cache = (t, result)
    return result


def reset_monitored_cache() -> None:
    global _monitored_cache
    _monitored_cache = None
