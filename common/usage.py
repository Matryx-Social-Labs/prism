"""Counting how Prism is used, without knowing who (admin dashboard, phase 3).

FOUNDER DECISIONS D2/D3 (2026-09-23): first-party, cookieless counts in our own
Postgres, so visits, sign-ups and subscriptions can be read side by side; and
the days a signed-in account was active, so retention can be measured.

What is kept: per IST day, a count per (event, dimension) in usage_daily, and
(day, account) pairs in user_days. The dimension is a word from a fixed set or
a short slug — a kind of page, never which story; where a visit came from,
never the full referrer; how Ask was opened, never the question.

How a visitor is counted once a day without an identifier: sha256(daily salt,
IP, browser) keys that browser's Redis hash for the day (`reader`). The salt is
random, made the first time it is needed each day, and deleted with the hashes
within two days, so a hash cannot be tied to a person or to another day, and
none reaches Postgres — the table holds only the count. The same salt keys the
per-visitor cap that stops one script inflating the numbers.

Readers, not traffic (T-005): which views count as a reader's and which as
`automated` is the beacon's contract, written out in api/routes/beacon.py.
"""

from __future__ import annotations

import hashlib
import re
import secrets
import uuid
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common.lenses import LENSES
from common.logging import get_logger

logger = get_logger(__name__)

IST = ZoneInfo("Asia/Kolkata")
TWO_DAYS_S = 2 * 24 * 60 * 60
# Beacons one visitor may send in a day before the rest are dropped. A reader
# who opens forty stories sends ~100; a script sends thousands.
EVENTS_PER_VISITOR_PER_DAY = 400
# The same, per ADDRESS, whatever browser it claims to be. The visitor hash
# includes the User-Agent, which the caller writes: rotating it minted a new
# visitor (and a fresh cap) per request from one machine (review, 2026-09-23).
# These are the ceilings a script cannot rotate its way past. Generous,
# because Indian mobile carriers put many readers behind one address (CGNAT).
# ponytail: a fixed per-address ceiling undercounts a busy carrier NAT; raise
# it or key on a /24 if the dashboard ever shows addresses pinned at it.
EVENTS_PER_IP_PER_DAY = 5000
NEW_VISITORS_PER_IP_PER_DAY = 50
# Arrivals with no referrer (source `direct`: fresh tabs) one visitor may open
# in a day before its views are counted as a flood. The October fleet averaged
# ~70 per visitor per day, every page a fresh tab with no referrer; a reader's
# many tabs come from our own pages (`tab`) or from search and social, so only
# `direct` counts. When it trips, what the browser was counted for that day as
# a reader's moves to automated/flood.
# ponytail: an office behind one address with Chrome's identical reduced user
# agent shares one visitor hash — raise it if the dashboard shows "flood" on
# days without a fleet.
ARRIVALS_PER_VISITOR_PER_DAY = 20

# Kinds of page (web/src/lib/analytics.pageKind is the other half of this list).
PAGES = frozenset({
    "landing", "about", "feed", "story", "quote", "trending", "subject", "sector", "entity", "pulse",
    "search", "plus", "account", "signin", "label", "legal", "other",
})
SHARE_SURFACES = frozenset({"story", "quote", "trending", "other"})
SIGNIN_METHODS = frozenset({"link", "google", "apple"})
# Every word below is a closed list, never a pattern: a pattern let a script
# write a new row per request ("lens:<random>:open") into a table investors
# read (review, 2026-09-23). The web's own vocabularies, mirrored.
ASK_VIA = frozenset({"bar", "foot", "thumb", "selection", "quote", "entity", "chip"})  # AskContext.AskVia
LENS_STATES = frozenset({f"{slug}:{state}" for slug in LENSES for state in ("open", "locked")})
SUBSCRIBE_STAGES = frozenset({"prompt", "page", "welcome", "cancel-sheet", "paused", "cancelled",
                              "switched-yearly", "checkout", "paid",
                              "dismissed", "declined", "unverified"})  # how a checkout that did not pay ended
SUBSCRIBE_DETAIL = frozenset({
    # the door (UpgradeReason, ?from=)
    "ask-limit", "ask-rest", "generic", "lens-limit", "lens-signin", "account", "header", "landing", "footer", "direct",
    "not-using", "too-expensive", "missing-something", "other", "none",  # billing.CancelReason
    "plus_monthly", "plus_yearly", "founding",  # common/billing plan ids
})
# The funnel before paying (monetisation audit 2026-09-29, §2.5): a link asked
# for (sign-in completes as "link"/"google"/"apple"), the onboarding step reached,
# finished or skipped (web/src/app/onboarding), a landing button, the For you
# tab, and the 2nd and 5th story read in a tab (web/src/components/UsageBeacon).
SIGNIN = SIGNIN_METHODS | {"sent:link"}
ONBOARDING = frozenset({*(f"{kind}:{n}" for kind in ("step", "skip") for n in (1, 2, 3)), "done:account", "done:local"})
CTAS = frozenset({"landing:hero", "landing:how", "landing:final-read", "landing:final-setup", "landing:plans", "landing:digest"})
TABS = frozenset({"foryou"})
# "2:share": the 2nd story of a visit that arrived by a shared link (the share loop, 06 §2.2b).
DEPTHS = frozenset({"2", "5", "2:share"})
# Launch attribution (06 §2.3): the ?ref= / utm_source word a link carried, once
# per visit (web/src/lib/attribution.CAMPAIGNS is the other half; it sends
# "other" for a word not on the list), the answer to "Where did you hear about
# Prism?", and the post-read question "Could you check this story for
# yourself?" (06 §2.1). Picked from a list, never typed. The campaign word is
# the platform a link was made for; common/share_links makes founder links for
# every one of them but "digest" (the weekly email's own) and "other".
CAMPAIGNS = frozenset({"producthunt", "hn", "peerlist", "launchpadindia", "reddit", "x", "linkedin", "whatsapp",
                       "telegram", "newsletter", "digest", "devto", "press", "instagram", "facebook", "youtube",
                       "threads", "email", "other"})
HEARD = frozenset({"friend", "search", "ai", "x", "linkedin", "reddit", "newsletter", "launch", "other"})
SURVEY = frozenset({"check:yes", "check:partly", "check:no"})
# The events whose word is one of a closed list, and the list.
WORDS: dict[str, frozenset[str]] = {
    "view": PAGES, "share": SHARE_SURFACES, "signin": SIGNIN, "lens": LENS_STATES, "ask": ASK_VIA,
    "onboarding": ONBOARDING, "cta": CTAS, "tab": TABS, "depth": DEPTHS,
    "campaign": CAMPAIGNS, "heard": HEARD, "survey": SURVEY,
}
HOST = re.compile(r"^[a-z0-9.-]{1,253}$")

# Where an arrival came from, by referrer host. Suffix match on the host.
SOURCES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("search", ("google.com", "google.co.in", "bing.com", "duckduckgo.com", "yahoo.com", "yandex.ru",
                "ecosia.org", "baidu.com", "search.brave.com")),
    ("ai", ("chatgpt.com", "chat.openai.com", "perplexity.ai", "claude.ai", "gemini.google.com",
            "copilot.microsoft.com")),
    ("social:whatsapp", ("whatsapp.com", "wa.me")),
    ("social:x", ("t.co", "x.com", "twitter.com")),
    ("social:facebook", ("facebook.com", "fb.com", "m.facebook.com", "l.facebook.com")),
    ("social:instagram", ("instagram.com", "l.instagram.com")),
    ("social:linkedin", ("linkedin.com", "lnkd.in")),
    ("social:reddit", ("reddit.com",)),
    ("social:telegram", ("t.me", "telegram.org")),
)

# Fetchers that are not readers. Most never run the beacon (no JavaScript); the
# ones that do announce themselves here.
BOT = re.compile(r"bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python-|httpx|axios|"
                 r"node-fetch|go-http|java/|okhttp|phantomjs|puppeteer|playwright", re.IGNORECASE)


# The last Chrome some systems can run: 109 for Windows 7/8/8.1, 116 for macOS
# 10.13–10.14, 128 for macOS 10.15, 138 for macOS 11 (and Android 8–9, exempt
# anyway). Chrome's reduced user agent says `Windows NT 10.0` for every Windows
# and `10_15_7` for every macOS, so the system cannot be read; the majors are
# exempt themselves. A fleet wearing one of these still has to pair and stay
# under the fresh-tab cap.
END_OF_LINE_CHROME = frozenset({109, 116, 128, 138})

# Chrome stable release dates by major (Chromium schedule,
# chromiumdash.appspot.com/fetch_milestone_schedule, read 2026-11-25; 159 onward
# are SCHEDULED dates, not releases yet).
# ponytail: the table is exact until a year past its last entry (2028-02); after
# that the threshold freezes and flags fewer browsers, never more. Refresh it
# from the schedule.
CHROME_STABLE: tuple[tuple[int, date], ...] = (
    (142, date(2025, 10, 28)), (143, date(2025, 12, 2)), (144, date(2026, 1, 13)), (145, date(2026, 2, 10)),
    (146, date(2026, 3, 10)), (147, date(2026, 4, 7)), (148, date(2026, 5, 5)), (149, date(2026, 6, 2)),
    (150, date(2026, 6, 30)), (151, date(2026, 7, 28)), (152, date(2026, 8, 25)), (153, date(2026, 9, 8)),
    (154, date(2026, 9, 22)), (155, date(2026, 10, 6)), (156, date(2026, 10, 20)), (157, date(2026, 11, 3)),
    (158, date(2026, 11, 17)), (159, date(2026, 12, 8)), (160, date(2027, 1, 5)), (161, date(2027, 1, 19)),
    (162, date(2027, 2, 2)),
)
CHROME = re.compile(r"Chrome/(\d+)\.")


def today() -> date:
    return datetime.now(IST).date()


def is_bot(user_agent: str) -> bool:
    return not user_agent or bool(BOT.search(user_agent))


def stale_browser(user_agent: str, day: date) -> bool:
    """Chrome on Windows or macOS older than the stable release of a year
    before `day`. There Chrome updates itself, so a build years old is a script
    wearing an old browser string (the October fleet: Chrome 103–133 on
    Windows). Only those two systems: an old Android, a Chromebook past its
    last update, a television's browser or Samsung Internet's older Chromium
    cannot update and is a reader; iOS Chrome says `CriOS/`, so it never
    matches. The last build an old Windows or macOS can run is exempt
    (END_OF_LINE_CHROME). A day from before the table flags nothing."""
    m = CHROME.search(user_agent)
    if m is None or not ("Windows NT" in user_agent or "Macintosh" in user_agent):
        return False
    major = int(m.group(1))
    year_ago = day - timedelta(days=365)
    floor = max((major for major, released in CHROME_STABLE if released <= year_ago), default=0)
    return major < floor and major not in END_OF_LINE_CHROME


def source(ref_host: str, shared: str) -> str:
    """Where an arrival came from. A link carrying `?s=<surface>` came from a
    Share button, whatever app it travelled through — chat apps often strip the
    referrer, so the marker is the reliable half. `s=tab` is an arrival that is
    not a new visit: a tab opened from our own pages, or one left open from an
    earlier day (it sends its arrival again on a new IST day)."""
    if shared == "tab":
        return "tab"
    if shared in SHARE_SURFACES:
        return f"share:{shared}"
    host = ref_host.lower().strip(".")
    if not host:
        return "direct"
    if not HOST.match(host):
        return "other"
    for name, domains in SOURCES:
        if any(host == d or host.endswith("." + d) for d in domains):
            return name
    return "other"


def dimension(event: str, d: str, ref: str = "", s: str = "") -> str | None:
    """The one word stored for an event, or None to drop it. Everything the
    client sends is checked against a fixed set or a short slug pattern."""
    d = d.lower()
    if event == "arrival":
        return source(ref, s)
    if event == "subscribe":
        # The step counts even when what led there is unknown: /plus?from= is
        # an address anyone can type, and a stray one must not lose the view.
        stage, _, detail = d.partition(":")
        if stage not in SUBSCRIBE_STAGES:
            return None
        return d if detail in SUBSCRIBE_DETAIL else stage
    words = WORDS.get(event)
    return d if words is not None and d in words else None


def visitor(salt: str, ip: str, user_agent: str) -> str:
    return hashlib.sha256(f"{salt}|{ip}|{user_agent}".encode()).hexdigest()[:24]


async def day_salt(r, day: str) -> str:
    """Today's salt: made the first time it is asked for, gone within two days."""
    key = f"prism:usage:salt:{day}"
    await r.set(key, secrets.token_hex(16), nx=True, ex=TWO_DAYS_S)
    return await r.get(key)


# ponytail: pairing is by address, so a reader whose address changes inside one
# tab (wifi to mobile data, a carrier that re-maps mid-session) has the views
# after the change counted automated/unpaired until a new tab or a new day. The
# hand count against one day's request logs (T-005, To verify) sizes it; if it
# is large, pair on a /24 or a /64 instead of the whole address.
# One browser's day (salt + address + browser), as a Redis hash. Atomic because
# the arrival and the view of one page load arrive concurrently. ARGV: kind
# (arrival | view), dim, the fresh-tab cap, the TTL. Fields: `arrivals` (with no
# referrer: `direct` only), `flood`, `paired`, `p|<kind>|<dim>` = beacons held
# until the other kind comes, and `c|<kind>|<dim>` = what was counted as a
# reader's today, kept so a flood can take it back.
# Returns {verdict}; once both kinds are held, {'paired', p-field, n, ...}; the
# first time the cap trips, {'flood', c-field, n, ...} (`c|visitors|` among them when
# counted_visitor noted one).
_PAIR = """
local k, kind = KEYS[1], ARGV[1]
if kind == 'arrival' and ARGV[2] == 'direct' then
  local n = redis.call('HINCRBY', k, 'arrivals', 1)
  redis.call('EXPIRE', k, ARGV[4])
  -- HSETNX: only the trip hands the reader's counts back, or a later one takes them back twice.
  if n > tonumber(ARGV[3]) and redis.call('HSETNX', k, 'flood', 1) == 1 then
    local all, out = redis.call('HGETALL', k), {'flood'}
    for i = 1, #all, 2 do
      if string.sub(all[i], 1, 2) == 'c|' then
        table.insert(out, all[i]); table.insert(out, all[i + 1]); redis.call('HDEL', k, all[i])
      end
    end
    return out
  end
end
if redis.call('HEXISTS', k, 'flood') == 1 then return {'flood'} end
if redis.call('HEXISTS', k, 'paired') == 1 then
  redis.call('HINCRBY', k, 'c|' .. kind .. '|' .. ARGV[2], 1)
  return {'reader'}
end
redis.call('HINCRBY', k, 'p|' .. kind .. '|' .. ARGV[2], 1)
redis.call('EXPIRE', k, ARGV[4])
local all, out, kinds = redis.call('HGETALL', k), {'paired'}, {}
for i = 1, #all, 2 do
  local held = string.match(all[i], '^p|(%a+)|')
  if held then kinds[held] = true; table.insert(out, all[i]); table.insert(out, all[i + 1]) end
end
if not (kinds['arrival'] and kinds['view']) then return {'held'} end
-- The held beacons are counted now, so they become counted (c|) ones.
for i = 2, #out, 2 do
  redis.call('HINCRBY', k, 'c|' .. string.sub(out[i], 3), out[i + 1])
  redis.call('HDEL', k, out[i])
end
redis.call('HSET', k, 'paired', 1)
return out
"""


def _pair_key(day: str, visitor_hash: str) -> str:
    return f"prism:usage:pair:{day}:{visitor_hash}"


async def counted_visitor(r, day: str, visitor_hash: str) -> None:
    """Note that this browser was counted as a visitor today, so a flood takes
    back only a visitor that was counted (the per-address ceiling may have
    refused it)."""
    await r.hset(_pair_key(day, visitor_hash), "c|visitors|", 1)


async def reader(r, day: str, visitor_hash: str, kind: str, dim: str) -> tuple[str, list[tuple[str, str, int]]]:
    """Is this arrival or view a reader's? `reader` (already paired today),
    `held` (waiting for the other kind), `flood` (past the fresh-tab cap; the
    first time, with every (kind, dim, n) counted as a reader's today, the
    visitor as ("visitors", "", 1), to take back), or `paired` with every held
    (kind, dim, n), this one included, to count now. Dims come from closed
    lists, so the hash stays small."""
    reply = await r.eval(_PAIR, 1, _pair_key(day, visitor_hash), kind, dim,
                         ARRIVALS_PER_VISITOR_PER_DAY, TWO_DAYS_S)
    held = [(*field.split("|", 2)[1:], int(n)) for field, n in zip(reply[1::2], reply[2::2], strict=True)]
    return reply[0], held


async def bump(db: AsyncSession, event: str, dim: str = "", day: date | None = None, n: int = 1) -> None:
    # ponytail: one upsert per event contends on hot rows (view:story) at high
    # traffic; batch in Redis and flush on a timer if that ever shows up.
    await db.execute(
        text("INSERT INTO usage_daily (day, event, dim, count) VALUES (:d, :e, :m, :n) "
             "ON CONFLICT (day, event, dim) DO UPDATE SET count = usage_daily.count + EXCLUDED.count"),
        {"d": day or today(), "e": event, "m": dim, "n": n},
    )


async def bump_detached(event: str, dim: str = "") -> None:
    """Count an event from a request that is about to fail (a refused Ask
    rolls its own transaction back), in a transaction of its own. Never raises:
    a count must not change what the reader gets."""
    from common.db import session_scope

    try:
        async with session_scope() as s:
            await bump(s, event, dim)
    except Exception as exc:  # noqa: BLE001 — counting is best-effort by design
        logger.warning("usage_bump_failed", usage_event=event, error_type=type(exc).__name__)


async def active(db: AsyncSession, user_id: uuid.UUID, day: date | None = None) -> None:
    await db.execute(
        text("INSERT INTO user_days (user_id, day) VALUES (:u, :d) ON CONFLICT DO NOTHING"),
        {"u": user_id, "d": day or today()},
    )


def demo() -> None:
    assert source("", "quote") == "share:quote"
    assert source("www.google.co.in", "") == "search"
    assert source("l.facebook.com", "") == "social:facebook"
    assert source("evilgoogle.com", "") == "other", "suffix match must be on a dot boundary"
    assert source("", "") == "direct"
    assert dimension("view", "story") == "story" and dimension("view", "story/abc") is None
    assert dimension("ask", "What is RBI doing?") is None, "a question must never become a dimension"
    assert dimension("lens", "markets:locked") == "markets:locked" and dimension("lens", "markets") is None
    assert dimension("lens", "made-up-lens:open") is None, "a lens must be a real one"
    assert dimension("ask", "bar") == "bar" and dimension("ask", "barx") is None
    assert dimension("subscribe", "prompt:ask-limit") == "prompt:ask-limit"
    assert dimension("subscribe", "page:anything-typed") == "page", "an unknown door keeps the step"
    assert dimension("subscribe", "made-up") is None
    assert dimension("admin", "x") is None
    assert dimension("subscribe", "page:lens-limit") == "page:lens-limit", "the lens door keeps its word"
    assert dimension("subscribe", "declined:plus_monthly") == "declined:plus_monthly"
    assert dimension("signin", "sent:link") == "sent:link" and dimension("signin", "sent:google") is None
    assert dimension("onboarding", "skip:3") == "skip:3" and dimension("onboarding", "done:local") == "done:local"
    assert dimension("onboarding", "step:9") is None
    assert dimension("cta", "landing:hero") == "landing:hero" and dimension("cta", "landing:x") is None
    assert dimension("tab", "foryou") == "foryou" and dimension("depth", "5") == "5" and dimension("depth", "3") is None
    assert dimension("depth", "2:share") == "2:share" and dimension("depth", "5:share") is None
    assert dimension("campaign", "producthunt") == "producthunt" and dimension("campaign", "my-blog") is None
    assert dimension("heard", "friend") == "friend" and dimension("heard", "my uncle told me") is None
    assert dimension("survey", "check:partly") == "check:partly" and dimension("survey", "check:maybe") is None
    assert is_bot("Mozilla/5.0 (compatible; Googlebot/2.1)") and is_bot("") and not is_bot("Mozilla/5.0 (iPhone)")
    assert visitor("s1", "1.2.3.4", "ua") != visitor("s2", "1.2.3.4", "ua"), "a new salt must give a new hash"
    assert source("www.google.co.in", "tab") == "tab" and "tab" not in SHARE_SURFACES
    day = date(2026, 11, 25)

    def chrome(major: int, os: str = "Windows NT 10.0; Win64; x64") -> str:
        return f"Mozilla/5.0 ({os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36"

    assert stale_browser(chrome(133), day), "a year before 2026-11-25 the stable major was 142"
    assert not stale_browser(chrome(142), day) and not stale_browser(chrome(158), day)
    assert not stale_browser(chrome(120, "Linux; Android 9; SM-J600G"), day), "an old Android is a reader"
    assert not stale_browser("Mozilla/5.0 (iPhone) CriOS/120.0.0.0 Mobile Safari/604.1", day)
    assert not stale_browser("Mozilla/5.0 (Windows NT 10.0; rv:120.0) Gecko/20100101 Firefox/120.0", day)
    assert not stale_browser(chrome(109), day) and stale_browser(chrome(110), day), "109 is Windows 7's last"
    assert not any(stale_browser(chrome(n, "Macintosh; Intel Mac OS X 10_15_7"), day) for n in (116, 128, 138))
    assert stale_browser(chrome(120, "Macintosh; Intel Mac OS X 10_15_7"), day)
    assert not stale_browser(chrome(120, "X11; CrOS x86_64 14541.0.0"), day), "a Chromebook past its last update"
    assert not stale_browser(chrome(87, "Web0S; Linux/SmartTV"), day) and not stale_browser(chrome(120, "X11; Linux x86_64"), day)
    assert not stale_browser(chrome(100), date(2026, 10, 1)), "a day from before the table flags nothing"
    assert stale_browser(chrome(161), date(2030, 1, 1)) and not stale_browser(chrome(162), date(2030, 1, 1)), \
        "past the table the floor freezes at its last major"


if __name__ == "__main__":
    demo()
    print("ok")
