"""The usage beacon (admin dashboard, phase 3; founder decisions D2/D3).

Pinned: a page view is counted once as a view and once as a visitor per day;
a second view from the same visitor is not a second visitor; bots, unknown
words and a visitor past the day's cap are not counted; nothing is counted
while Redis is away (an uncapped counter would let a script write the numbers
investors are shown); and a signed-in beacon records the day, and only the day.

Readers vs automated traffic (T-005): a view or an arrival counts as a reader's
only once the same browser on the same address has sent both that day, in
either order and concurrently; a lone view is counted as automated/unpaired
until its arrival comes; a declared crawler (whose other beacons are dropped
before any work) and a Chrome on Windows or macOS more than a year old, but not the last
build an old system can run, are automated; past ARRIVALS_PER_VISITOR_PER_DAY
arrivals with no referrer a browser's views are automated/flood, and what it
was counted for that day as a reader's moves there with them; a completed
pair writes its rows in one order; a signed-in account on an old browser is
still active that day.
"""

import asyncio
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.routes import beacon as beacon_route
from common import auth, share_links, stream, usage
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest.fixture(autouse=True)
def _fresh_redis(monkeypatch):
    """The Redis client is a module global bound to the event loop that first
    used it; another test module on another loop leaves one behind, and the
    beacon — which fails closed — would then count nothing."""
    monkeypatch.setattr(stream, "_redis", None)


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _count(event: str, dim: str = "") -> int:
    async with session_scope() as s:
        return (await s.execute(text("SELECT coalesce(sum(count), 0) FROM usage_daily WHERE day = :d AND event = :e AND dim = :m"),
                                {"d": usage.today(), "e": event, "m": dim})).scalar()


def _client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://t")


def _address() -> str:
    """An address nobody has used today. Railway's one proxy appends the
    client's address last, which is what api/deps.client_ip reads."""
    n = uuid.uuid4().int
    return f"10.{n % 256}.{(n >> 8) % 256}.{(n >> 16) % 256}"


def _reader(address: str | None = None) -> dict[str, str]:
    """A browser nobody has seen today: the visitor hash is salt + IP + UA, and
    the per-address ceilings count per address, so each reader gets its own."""
    return {"user-agent": f"Mozilla/5.0 (iPhone) test-{uuid.uuid4().hex}", "x-forwarded-for": address or _address()}


def _desktop_chrome(major: int, os: str = "Windows NT 10.0; Win64; x64") -> dict[str, str]:
    return {"user-agent": f"Mozilla/5.0 ({os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36",
            "x-forwarded-for": _address()}


async def _arrive(c: AsyncClient, h: dict[str, str], page: str = "story", ref: str = "", s: str = "") -> None:
    """One page load as a reader's browser sends it: the arrival, then the view."""
    assert (await c.post("/api/v1/beacon", json={"e": "arrival", "ref": ref, "s": s}, headers=h)).status_code == 204
    assert (await c.post("/api/v1/beacon", json={"e": "view", "d": page}, headers=h)).status_code == 204


async def _totals(page: str, source: str) -> dict[str, int]:
    return {"view": await _count("view", page), "arrival": await _count("arrival", source),
            "visitors": await _count("visitors"), **{w: await _count("automated", w)
                                                     for w in ("declared", "stale", "unpaired", "flood")}}


def _moved(before: dict[str, int], after: dict[str, int]) -> dict[str, int]:
    return {k: after[k] - before[k] for k in before if after[k] != before[k]}


async def test_the_rules_hold_without_a_database():
    usage.demo()


async def test_a_view_counts_once_as_a_visitor_per_day():
    if not await _db_reachable():
        pytest.skip("no database")
    views, visitors = await _count("view", "story"), await _count("visitors")
    h = _reader()
    async with _client() as c:
        await _arrive(c, h)
        assert (await c.post("/api/v1/beacon", json={"e": "view", "d": "story"}, headers=h)).status_code == 204
    assert await _count("view", "story") == views + 2
    assert await _count("visitors") == visitors + 1


async def _leaked() -> int:
    async with session_scope() as s:
        return (await s.execute(text("SELECT count(*) FROM usage_daily WHERE dim LIKE '%rbi%' OR dim LIKE '%/%' "
                                     "OR (event = 'lens' AND dim LIKE 'x%')"))).scalar()


async def test_bots_unknown_words_and_questions_are_not_counted():
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _count("view", "story")
    asks = await _count("ask", "bar")
    leaked = await _leaked()
    async with _client() as c:
        await c.post("/api/v1/beacon", json={"e": "view", "d": "story"},
                     headers={**_reader(), "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)"})
        await c.post("/api/v1/beacon", json={"e": "view", "d": "story"}, headers={**_reader(), "user-agent": ""})
        r = await c.post("/api/v1/beacon", json={"e": "view", "d": "story/9f3c"}, headers=_reader())
        assert r.status_code == 204
        # The one place a reader's own words could leak is Ask; its word must be one of the entry points.
        await c.post("/api/v1/beacon", json={"e": "ask", "d": "why did the rbi cut rates"}, headers=_reader())
        # A made-up lens is a new row per request if the word is a pattern, not a list.
        await c.post("/api/v1/beacon", json={"e": "lens", "d": f"x{uuid.uuid4().hex[:12]}:open"}, headers=_reader())
        assert (await c.post("/api/v1/beacon", json={"e": "admin", "d": "x"}, headers=_reader())).status_code == 422
    assert await _count("view", "story") == before
    assert await _count("ask", "bar") == asks
    assert await _leaked() == leaked


async def test_the_funnel_before_paying_is_counted_in_closed_words():
    """Audit 2026-09-29 §2.5: a landing button, a link asked for, an onboarding
    step, the For you tab and reading depth — each one of a fixed list."""
    if not await _db_reachable():
        pytest.skip("no database")
    words = [("cta", "landing:hero"), ("signin", "sent:link"), ("onboarding", "skip:2"), ("tab", "foryou"), ("depth", "5")]
    before = [await _count(e, d) for e, d in words]
    stray = await _count("onboarding", "step:9")
    async with _client() as c:
        for e, d in words:
            assert (await c.post("/api/v1/beacon", json={"e": e, "d": d}, headers=_reader())).status_code == 204
        await c.post("/api/v1/beacon", json={"e": "onboarding", "d": "step:9"}, headers=_reader())
    assert [await _count(e, d) for e, d in words] == [n + 1 for n in before]
    assert await _count("onboarding", "step:9") == stray


async def test_arrivals_are_counted_by_where_they_came_from():
    if not await _db_reachable():
        pytest.skip("no database")
    shared, search = await _count("arrival", "share:quote"), await _count("arrival", "search")
    async with _client() as c:
        # The share marker wins over a stripped or misleading referrer.
        await _arrive(c, _reader(), s="quote")
        await _arrive(c, _reader(), ref="www.google.co.in")
    assert await _count("arrival", "share:quote") == shared + 1
    assert await _count("arrival", "search") == search + 1


async def test_a_tab_left_open_from_an_earlier_day_arrives_as_a_tab():
    """A tab open across midnight sends its arrival again on the new IST day,
    marked s=tab, so its views pair and it is not mistaken for a share."""
    if not await _db_reachable():
        pytest.skip("no database")
    tabs = await _count("arrival", "tab")
    async with _client() as c:
        await _arrive(c, _reader(), ref="www.google.co.in", s="tab")
    assert await _count("arrival", "tab") == tabs + 1


async def test_a_visitor_past_the_days_cap_is_not_counted(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(usage, "EVENTS_PER_VISITOR_PER_DAY", 3)
    before = await _count("view", "feed")
    h = _reader()
    async with _client() as c:
        await _arrive(c, h, page="feed")  # beacons 1 and 2
        for _ in range(5):  # the 3rd counts; the rest are past the cap
            await c.post("/api/v1/beacon", json={"e": "view", "d": "feed"}, headers=h)
    assert await _count("view", "feed") == before + 2


async def test_rotating_the_browser_string_does_not_mint_visitors(monkeypatch):
    """One machine, one address, a new User-Agent per request: each used to be a
    new visitor with a fresh cap (review, 2026-09-23)."""
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(usage, "NEW_VISITORS_PER_IP_PER_DAY", 2)
    monkeypatch.setattr(usage, "EVENTS_PER_IP_PER_DAY", 8)  # four page loads of two beacons each
    visitors, views = await _count("visitors"), await _count("view", "search")
    address = _address()
    async with _client() as c:
        for _ in range(6):
            await _arrive(c, _reader(address), page="search")
    assert await _count("visitors") == visitors + 2
    assert await _count("view", "search") == views + 4


async def test_nothing_is_counted_while_redis_is_away(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")

    def down():
        raise ConnectionError("redis is away")

    monkeypatch.setattr("api.routes.beacon.get_redis", down)
    before = await _totals("trending", "direct")
    async with _client() as c:
        await _arrive(c, _reader(), page="trending")
    assert _moved(before, await _totals("trending", "direct")) == {}


@asynccontextmanager
async def _signed_in() -> AsyncIterator[tuple[uuid.UUID, str]]:
    """An account and its bearer token, removed after."""
    uid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"r-{uid.hex[:8]}@example.test"})
        bearer = await auth.create_session(s, uid)
    try:
        yield uid, bearer
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM user_days WHERE user_id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM sessions WHERE user_id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": uid})


async def _days_active(uid: uuid.UUID) -> list:
    async with session_scope() as s:
        return (await s.execute(text("SELECT day FROM user_days WHERE user_id = :u"), {"u": uid})).scalars().all()


async def test_a_signed_in_beacon_records_the_day_and_nothing_else():
    if not await _db_reachable():
        pytest.skip("no database")
    async with _signed_in() as (uid, bearer), _client() as c:
        for page in ("feed", "story"):
            await c.post("/api/v1/beacon", json={"e": "view", "d": page},
                         headers={**_reader(), "Authorization": f"Bearer {bearer}"})
        assert await _days_active(uid) == [usage.today()]


async def test_a_signed_in_reader_on_an_old_browser_is_active_but_not_a_reader():
    """A signed-in account is a person, whatever browser it uses; its views
    still count as automated."""
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("account", "direct")
    async with _signed_in() as (uid, bearer), _client() as c:
        await c.post("/api/v1/beacon", json={"e": "view", "d": "account"},
                     headers={**_desktop_chrome(120), "Authorization": f"Bearer {bearer}"})
        assert await _days_active(uid) == [usage.today()]
    assert _moved(before, await _totals("account", "direct")) == {"stale": 1}



async def test_launch_attribution_is_counted_in_closed_words_only():
    """06 §2.1–2.3: the campaign word a link carried, where a reader says they
    heard of Prism, the post-read question and a share arrival reading on —
    each a word from a fixed list. A word off the list is dropped, so a script
    (or a reader's own words) can never write a new row."""
    if not await _db_reachable():
        pytest.skip("no database")
    words = [("campaign", "producthunt"), ("campaign", "other"), ("heard", "friend"),
             ("survey", "check:partly"), ("depth", "2:share")]
    strays = [("campaign", "my-newsletter-42"), ("heard", "my uncle on whatsapp"), ("survey", "check:maybe"),
              ("depth", "5:share")]
    before = [await _count(e, d) for e, d in words]
    stray_before = [await _count(e, d) for e, d in strays]
    async with _client() as c:
        for e, d in words + strays:
            assert (await c.post("/api/v1/beacon", json={"e": e, "d": d}, headers=_reader())).status_code == 204
    assert [await _count(e, d) for e, d in words] == [n + 1 for n in before]
    assert [await _count(e, d) for e, d in strays] == stray_before


async def test_an_arrival_then_its_view_is_one_reader():
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("story", "search")
    async with _client() as c:
        await _arrive(c, _reader(), ref="www.google.co.in")
    assert _moved(before, await _totals("story", "search")) == {"view": 1, "arrival": 1, "visitors": 1}


async def test_a_view_before_its_arrival_is_taken_back_from_automated():
    """The two beacons of one page load race; the view may land first. It is
    counted unpaired while it waits, and moved to the reader's once the
    arrival comes."""
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("quote", "search")
    h = _reader()
    async with _client() as c:
        for _ in range(2):
            await c.post("/api/v1/beacon", json={"e": "view", "d": "quote"}, headers=h)
        assert _moved(before, await _totals("quote", "search")) == {"unpaired": 2}
        await c.post("/api/v1/beacon", json={"e": "arrival", "ref": "www.google.co.in"}, headers=h)
    assert _moved(before, await _totals("quote", "search")) == {"view": 2, "arrival": 1, "visitors": 1}


async def test_a_completed_pair_writes_its_rows_in_one_order():
    """Two requests completing pairs take the same usage_daily row locks; taken
    in opposite orders (a view-first browser and an arrival-first one), Postgres
    aborts one and that browser's held counts are lost."""
    held = [("view", "story", 2), ("arrival", "search", 1)]
    rows = beacon_route._rows("arrival", "search", "paired", held, new_visitor=True)
    assert rows == beacon_route._rows("arrival", "search", "paired", held[::-1], new_visitor=True)
    assert rows == [("arrival", "search", 1), ("automated", "unpaired", -2), ("view", "story", 2), ("visitors", "", 1)]
    assert beacon_route._rows("view", "story", "reader", [], new_visitor=False) == [("view", "story", 1)]


async def test_a_view_or_an_arrival_alone_is_not_a_reader():
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("pulse", "social:reddit")
    async with _client() as c:
        await c.post("/api/v1/beacon", json={"e": "view", "d": "pulse"}, headers=_reader())
        await c.post("/api/v1/beacon", json={"e": "arrival", "ref": "reddit.com"}, headers=_reader())
    assert _moved(before, await _totals("pulse", "social:reddit")) == {"unpaired": 1}


async def test_a_proxy_rotating_the_address_per_request_never_pairs():
    """The October fleet: the arrival and the view of one page load came from
    two addresses, so neither is a reader's."""
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("sector", "social:telegram")
    ua = _reader()["user-agent"]
    async with _client() as c:
        await c.post("/api/v1/beacon", json={"e": "arrival", "ref": "t.me"},
                     headers={"user-agent": ua, "x-forwarded-for": _address()})
        await c.post("/api/v1/beacon", json={"e": "view", "d": "sector"},
                     headers={"user-agent": ua, "x-forwarded-for": _address()})
    assert _moved(before, await _totals("sector", "social:telegram")) == {"unpaired": 1}


async def test_desktop_chrome_over_a_year_old_is_automated_and_android_is_not():
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("entity", "social:linkedin")
    async with _client() as c:
        await _arrive(c, _desktop_chrome(120), page="entity", ref="linkedin.com")
    assert _moved(before, await _totals("entity", "social:linkedin")) == {"stale": 1}
    before = await _totals("entity", "social:linkedin")
    async with _client() as c:
        await _arrive(c, _desktop_chrome(120, os="Linux; Android 9; SM-J600G"), page="entity", ref="linkedin.com")
        await _arrive(c, _desktop_chrome(usage.CHROME_STABLE[-1][0]), page="entity", ref="linkedin.com")
    assert _moved(before, await _totals("entity", "social:linkedin")) == {"view": 2, "arrival": 2, "visitors": 2}


async def test_the_last_chrome_an_old_system_can_run_is_a_reader():
    """Chrome 109 is the last build for Windows 7/8; 110 is a build any Windows
    10 would have updated past."""
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("search", "ai")
    async with _client() as c:
        await _arrive(c, _desktop_chrome(109), page="search", ref="perplexity.ai")
    assert _moved(before, await _totals("search", "ai")) == {"view": 1, "arrival": 1, "visitors": 1}
    before = await _totals("search", "ai")
    async with _client() as c:
        await _arrive(c, _desktop_chrome(110), page="search", ref="perplexity.ai")
    assert _moved(before, await _totals("search", "ai")) == {"stale": 1}


async def test_a_declared_crawler_counts_one_automated_view_and_nothing_else():
    if not await _db_reachable():
        pytest.skip("no database")
    before = await _totals("subject", "social:x")
    shares = await _count("share", "story")
    bot = {**_reader(), "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)"}
    async with _client() as c:
        await _arrive(c, bot, page="subject", ref="t.co")
        await c.post("/api/v1/beacon", json={"e": "share", "d": "story"}, headers=bot)
    assert _moved(before, await _totals("subject", "social:x")) == {"declared": 1}
    assert await _count("share", "story") == shares


async def test_a_declared_crawler_is_dropped_before_any_work_unless_it_is_a_view(monkeypatch):
    """Its views are counted apart; anything else it sends counts nothing, so
    it costs neither a founder-link lookup nor a Redis round trip."""
    calls: list[str] = []

    async def lookup(db, event, d):
        calls.append("share_links")
        return d

    def redis():
        calls.append("redis")
        raise ConnectionError("must not be reached")

    monkeypatch.setattr(share_links, "dimension", lookup)
    monkeypatch.setattr("api.routes.beacon.get_redis", redis)
    bot = {**_reader(), "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)"}
    async with _client() as c:
        for e in ("link", "goal", "arrival", "share"):
            assert (await c.post("/api/v1/beacon", json={"e": e, "d": "story"}, headers=bot)).status_code == 204
    assert calls == []


async def test_past_the_fresh_tab_ceiling_the_days_reader_counts_move_to_flood(monkeypatch):
    """The other fleet: one arrival per view, every page a fresh tab. What it
    was counted for as a reader's before the cap tripped is taken back too —
    ~100 such browsers a day leaked ~2,000 views otherwise."""
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(usage, "ARRIVALS_PER_VISITOR_PER_DAY", 3)
    before = await _totals("label", "direct")
    h = _reader()
    async with _client() as c:
        for _ in range(3):
            await _arrive(c, h, page="label", ref="")  # no referrer: a fresh tab
        assert _moved(before, await _totals("label", "direct")) == {"view": 3, "arrival": 3, "visitors": 1}
        await c.post("/api/v1/beacon", json={"e": "arrival"}, headers=h)  # the 4th trips the cap
        assert _moved(before, await _totals("label", "direct")) == {"flood": 3}
        await _arrive(c, h, page="label")  # taken back once only
        assert _moved(before, await _totals("label", "direct")) == {"flood": 4}
        await _arrive(c, _reader(), page="label")  # another browser is untouched
    assert _moved(before, await _totals("label", "direct")) == {"view": 1, "arrival": 1, "visitors": 1, "flood": 4}


async def test_a_flood_takes_back_only_a_visitor_that_was_counted(monkeypatch):
    """One address wearing many browsers is past the new-visitor ceiling after
    the first few; a flood from one that was never counted must not subtract it."""
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(usage, "ARRIVALS_PER_VISITOR_PER_DAY", 1)
    monkeypatch.setattr(usage, "NEW_VISITORS_PER_IP_PER_DAY", 1)
    address = _address()
    before = await _totals("label", "direct")
    async with _client() as c:
        await _arrive(c, _reader(address), page="label")  # the address's one counted visitor
        uncounted = _reader(address)
        await _arrive(c, uncounted, page="label")  # pairs, but past the ceiling: no visitor
        assert _moved(before, await _totals("label", "direct")) == {"view": 2, "arrival": 2, "visitors": 1}
        await c.post("/api/v1/beacon", json={"e": "arrival"}, headers=uncounted)  # trips its cap
    assert _moved(before, await _totals("label", "direct")) == {"view": 1, "arrival": 1, "visitors": 1, "flood": 1}


async def test_a_flood_takes_back_what_was_counted_as_a_readers():
    held = [("arrival", "direct", 20), ("view", "story", 19), ("view", "feed", 1), ("visitors", "", 1)]
    assert beacon_route._rows("arrival", "direct", "flood", held, new_visitor=False) == [
        ("arrival", "direct", -20), ("automated", "flood", 20), ("view", "feed", -1), ("view", "story", -19),
        ("visitors", "", -1)]
    assert beacon_route._rows("view", "story", "flood", [], new_visitor=False) == [("automated", "flood", 1)]
    assert beacon_route._rows("arrival", "direct", "flood", [], new_visitor=False) == []


async def test_a_reader_under_the_fresh_tab_cap_with_mixed_sources_is_counted(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(usage, "ARRIVALS_PER_VISITOR_PER_DAY", 3)
    before = {**await _totals("plus", "direct"), "tab": await _count("arrival", "tab")}
    h = _reader()
    async with _client() as c:
        for i in range(5):
            await _arrive(c, h, page="plus", **({"s": "tab"} if i >= 2 else {}))
    after = {**await _totals("plus", "direct"), "tab": await _count("arrival", "tab")}
    assert _moved(before, after) == {"view": 5, "arrival": 2, "tab": 3, "visitors": 1}


async def test_tabs_opened_from_our_own_pages_or_from_search_are_not_a_flood():
    """A reader opening stories in new tabs from the feed sends one arrival per
    tab; only arrivals with no referrer count toward the fresh-tab cap."""
    if not await _db_reachable():
        pytest.skip("no database")
    n = usage.ARRIVALS_PER_VISITOR_PER_DAY + 5
    before = {**await _totals("other", "tab"), "search": await _count("arrival", "search")}
    h = _reader()
    async with _client() as c:
        for i in range(n):
            await _arrive(c, h, page="other", **({"s": "tab"} if i % 2 else {"ref": "www.google.co.in"}))
    after = {**await _totals("other", "tab"), "search": await _count("arrival", "search")}
    assert _moved(before, after) == {"view": n, "arrival": n // 2, "search": n - n // 2, "visitors": 1}


async def test_an_arrival_and_its_view_at_the_same_moment_pair_exactly_once():
    if not await _db_reachable():
        pytest.skip("no database")
    rounds = 6
    before = await _totals("legal", "social:whatsapp")
    async with _client() as c:
        for i in range(rounds):
            h = _reader()
            arrival = c.post("/api/v1/beacon", json={"e": "arrival", "ref": "wa.me"}, headers=h)
            view = c.post("/api/v1/beacon", json={"e": "view", "d": "legal"}, headers=h)
            await asyncio.gather(*((view, arrival) if i % 2 else (arrival, view)))
    assert _moved(before, await _totals("legal", "social:whatsapp")) == {
        "view": rounds, "arrival": rounds, "visitors": rounds}
