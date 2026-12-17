"""The daily quality figures (common/quality.py, T-019 phase 5) and the counter
they read on the escalation re-read (correlation/verify.judge_ledes)."""

import uuid
from datetime import UTC, date, datetime

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from structlog.testing import capture_logs

from api.main import app
from common import auth, quality, spend, timings
from common.config import get_settings
from common.db import session_scope
from common.stream import get_redis
from correlation import merge, verify
from tests.test_pipeline_recovery import fresh_redis  # noqa: F401 — a client on this test's loop

ON_ONE_LOOP = pytest.mark.asyncio(loop_scope="session")  # the database and Redis tests

# ── watched-story fragmentation ──


def test_an_iran_title_about_kabaddi_is_not_the_war():
    rows = [("Iran beat India in kabaddi final", 1), ("Iran fires missiles at Tel Aviv", 2)]
    assert quality.watched(rows)["iran_war"] == (1, 1, 1)


def test_five_matches_over_two_stories_count_the_largest():
    rows = [(f"Kyiv under attack, report {i}", "a") for i in range(3)]
    rows += [(f"Zelensky meets envoys, report {i}", "b") for i in range(2)]
    rows += [("Monsoon floods Kerala", "c")]
    assert quality.watched(rows)["ukraine_war"] == (5, 2, 3)


def test_a_record_in_no_story_counts_as_matched_but_is_no_story():
    rows = [("Kyiv under attack", "a"), ("Kyiv sirens", None), ("Kyiv again", None)]
    assert quality.watched(rows)["ukraine_war"] == (3, 1, 1)


def test_a_war_title_about_clashes_is_the_war():
    assert quality.watched([("Iran and Israel clashes widen", "a")])["iran_war"] == (1, 1, 1)


def test_a_missing_or_empty_title_matches_nothing():
    assert quality.watched([(None, "a"), ("", "b")]) == {}


def test_a_watched_story_with_no_match_is_absent():
    got = quality.watched([("Kyiv under attack", "a"), ("Monsoon floods Kerala", "c")])
    assert "flydubai" not in got and "ukraine_war" in got


# ── the order-split counter on the escalation re-read ──


@pytest.fixture
def counted(monkeypatch):
    seen: list[str] = []

    async def count(name, n=1):
        if name.startswith("escalate."):  # not the timed() block's own .error
            seen.append(name)

    async def observe(_name, _ms):
        pass

    monkeypatch.setattr(timings, "count", count)
    monkeypatch.setattr(timings, "observe", observe)
    monkeypatch.setattr(get_settings(), "prism_event_escalate_min", 0.8)
    return seen


def _readings(monkeypatch, first, second):
    """`_relation` answers `first` in the report-first order, `second` in the other;
    an exception instance is raised instead of answered."""
    async def relation(a, b, _article_id):
        s = first if a == "report" else second
        if isinstance(s, Exception):
            raise s
        return s, 0.0, "jev", 0.0

    monkeypatch.setattr(verify, "_relation", relation)


def _judge():
    return verify.judge_ledes(article_id=uuid.uuid4(), report="report", record="record")


async def test_orders_either_side_of_the_attach_line_count_a_split(monkeypatch, counted):
    _readings(monkeypatch, 0.9, 0.7)
    await _judge()
    assert counted == ["escalate.read", "escalate.order_split"]


async def test_a_reading_exactly_at_the_line_is_above_it(monkeypatch, counted):
    _readings(monkeypatch, 0.8, 0.7)
    await _judge()
    assert counted == ["escalate.read", "escalate.order_split"]


async def test_a_reading_at_the_line_beside_one_above_is_no_split(monkeypatch, counted):
    _readings(monkeypatch, 0.8, 0.85)
    await _judge()
    assert counted == ["escalate.read"]


async def test_orders_on_one_side_count_a_read_only(monkeypatch, counted):
    _readings(monkeypatch, 0.9, 0.85)
    await _judge()
    assert counted == ["escalate.read"]


async def test_a_failed_reading_counts_nothing(monkeypatch, counted):
    _readings(monkeypatch, 0.9, ValueError("no answer"))
    with pytest.raises(ValueError):
        await _judge()
    assert counted == []


# ── the daily figures, read from the database and Redis (quality.quality) ──
# Seeded in May 2031, where nothing else lives, and read with `today` fixed there.

TODAY = date(2031, 5, 10)  # the window of 5 UTC days is 6-10 May
D6, D7, D8, D9 = (date(2031, 5, d) for d in (6, 7, 8, 9))


def _at(d: date, hour: int = 12) -> datetime:
    return datetime(d.year, d.month, d.day, hour, tzinfo=UTC)


async def _up() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        await get_redis().ping()
        return True
    except Exception:  # noqa: BLE001
        return False


class _Seed:
    def __init__(self, s, tag: str):
        self.s, self.tag = s, tag
        self.events: list[uuid.UUID] = []
        self.articles: list[uuid.UUID] = []
        self.source = uuid.uuid4()

    async def article(self, fetched_at: datetime | None = None) -> uuid.UUID:
        raw, art = uuid.uuid4(), uuid.uuid4()
        await self.s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, raw, relevance) "
                                  "VALUES (:i, :s, :x, :u, 't', '{}'::jsonb, 'relevant')"),
                             {"i": raw, "s": self.source, "x": raw.hex, "u": f"https://q.example/{raw}"})
        await self.s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, fetched_at) "
                                  "VALUES (:i, :r, 'x', 'rss', 1, coalesce(CAST(:f AS timestamptz), now()))"),
                             {"i": art, "r": raw, "f": fetched_at})
        self.articles.append(art)
        return art

    async def record(self, at: datetime, title: str = "a record", merged_into: uuid.UUID | None = None,
                     founder: bool = True) -> tuple[uuid.UUID, uuid.UUID | None]:
        """A record first seen (and last updated: the figures bound on it) at `at`."""
        eid = uuid.uuid4()
        await self.s.execute(text("INSERT INTO events (id, title, summary, first_seen_at, last_updated_at, merged_into) "
                                  "VALUES (:i, :t, 's', :at, :at, :m)"), {"i": eid, "t": title, "at": at, "m": merged_into})
        self.events.append(eid)
        if not founder:
            return eid, None
        art = await self.article()
        await self.s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                                  "VALUES (:i, :e, :a, 'new_event', true)"), {"i": uuid.uuid4(), "e": eid, "a": art})
        return eid, art

    async def verdict(self, article: uuid.UUID, event: uuid.UUID, noul: float, mode: str = "pair") -> None:
        await self.s.execute(text("INSERT INTO event_match_verdicts (article_id, event_id, noul, gist_distance, model, mode) "
                                  "VALUES (:a, :e, :n, 0.05, 'test', :m)"), {"a": article, "e": event, "n": noul, "m": mode})

    async def story(self, *events: uuid.UUID, status: str = "active") -> uuid.UUID:
        sid = uuid.uuid4()
        await self.s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, anchor_event_id, status) '
                                  "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb, :a, :st)"),
                             {"i": sid, "sl": f"q-{sid.hex[:12]}", "a": events[0], "st": status})
        for e in events:
            await self.s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                                 {"e": e, "s": sid})
        return sid


async def _cleanup(seed: _Seed, redis_keys: list[str]) -> None:
    async with session_scope() as s:
        ev, arts = seed.events, seed.articles
        await s.execute(text("DELETE FROM event_match_verdicts WHERE article_id = ANY(:a)"), {"a": arts})
        stories = (await s.execute(text("SELECT DISTINCT story_id FROM story_events WHERE event_id = ANY(:e)"), {"e": ev})).scalars().all()
        await s.execute(text("DELETE FROM story_events WHERE event_id = ANY(:e)"), {"e": ev})
        await s.execute(text("DELETE FROM stories WHERE id = ANY(:s)"), {"s": list(stories)})
        await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(:e)"), {"e": ev})
        await s.execute(text("DELETE FROM events WHERE id = ANY(:e)"), {"e": ev})
        await s.execute(text("DELETE FROM articles WHERE id = ANY(:a)"), {"a": arts})
        await s.execute(text("DELETE FROM raw_items WHERE source_id = :s"), {"s": seed.source})
        await s.execute(text("DELETE FROM sources WHERE id = :s"), {"s": seed.source})
    if redis_keys:
        await get_redis().delete(*redis_keys)


@pytest_asyncio.fixture(loop_scope="session")
async def seeded(fresh_redis):  # noqa: F811
    if not await _up():
        pytest.skip("no database or no redis")
    floor = get_settings().prism_event_verify_min
    keys = [k for d in (D6, D7, D8, D9, TODAY) for k in (f"spend:{d}", f"spend_source:{d}", timings._key(d))]
    await get_redis().delete(*keys)
    async with session_scope() as s:
        seed = _Seed(s, uuid.uuid4().hex[:8])
        await s.execute(text("INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'rss')"),
                        {"i": seed.source, "s": f"q-{seed.tag}"})
        # copies_found. 6 May: one record, no pair verdict asked by it - the pass never ran.
        y1, fy1 = await seed.record(_at(D6, 20))
        y_old, _ = await seed.record(_at(date(2031, 5, 4), 0))  # 84 h before 7 May noon
        # 7 May: four records.
        r1, f1 = await seed.record(_at(D7, 10))
        await seed.verdict(f1, y1, floor + 0.05)  # a copy, never asked the other way: counted
        r2, f2 = await seed.record(_at(D7, 11))
        await seed.verdict(f2, y1, floor + 0.05)
        await seed.verdict(fy1, r2, floor - 0.2, mode="shadow")  # the other order is under the floor: not counted
        await seed.record(_at(D7, 12), merged_into=y1, founder=False)  # merged: counted
        _, f4 = await seed.record(_at(D7, 12))
        await seed.verdict(f4, y_old, floor + 0.1)  # its twin is outside the window: not counted
        _, f5 = await seed.record(_at(D7, 13))
        await seed.verdict(f5, y1, floor)  # exactly at the floor: counted
        _, f6 = await seed.record(_at(D7, 14))
        later, _ = await seed.record(_at(D7, 20))
        await seed.verdict(f6, later, floor + 0.05)  # against a LATER record: not a copy of an earlier one
        # 8 May: the earlier record folded into the later one (more publishers). One copy, not two.
        s8, fs8 = await seed.record(_at(D8, 5))
        await seed.record(_at(D8, 1), merged_into=s8, founder=False)
        await seed.verdict(fs8, seed.events[-1], floor + 0.05)
        # fragmentation, 9 May: five Ukraine records, two in one served story, one in another,
        # one in no story, one only in a story readers are not served.
        k = [(await seed.record(_at(D9, h), title=t))[0]
             for h, t in ((8, "Kyiv under attack"), (9, "Kyiv sirens again"), (10, "Zelensky meets envoys"),
                          (11, "Kyiv counts the damage"), (12, "Kremlin answers"))]
        await seed.story(k[0], k[1])
        await seed.story(k[2])
        await seed.story(k[4], status="shadow")
        # A sixth whose story was itself merged away (unplaced), a merged Ukraine record (not counted),
        # and an Asian Games record placed nowhere (none placed: no share, not 0).
        k5, _ = await seed.record(_at(D9, 13), title="Kyiv rebuilds a bridge")
        gone = await seed.story(k5)
        await s.execute(text("UPDATE stories SET merged_into = (SELECT story_id FROM story_events WHERE event_id = :e) "
                              "WHERE id = :g"), {"e": k[0], "g": gone})
        await seed.record(_at(D9, 14), title="Kyiv talks resume", merged_into=k[0], founder=False)
        await seed.record(_at(D9, 15), title="Asian Games open in Hangzhou")
        # The day boundary: a merge at the last second of 9 May (no pair verdict asked that day,
        # but a merge is never hidden), and a copy at the first second of 10 May.
        await seed.record(datetime(2031, 5, 9, 23, 59, 59, tzinfo=UTC), merged_into=y1, founder=False)
        _, fz = await seed.record(_at(TODAY, 0))
        await seed.verdict(fz, k[0], floor + 0.05)
        # cost_per_article: 6 May has articles and no ledger; 7 May both; 8 May a ledger and no article.
        for f in (_at(D6), datetime(2031, 5, 6, 23, 59, 59, tzinfo=UTC), *(_at(D7, h) for h in (0, 1, 2, 3))):
            await seed.article(f)
    await spend.record("extract", "m", cost=0.5, when=_at(D7))
    await spend.record("extract", "m", cost=0.2, when=_at(D8))
    # order_split: 9 May four re-reads, one split; 10 May three, none split; 8 May nothing counted.
    await get_redis().hset(timings._key(D9), mapping={"#escalate.read": 4, "#escalate.order_split": 1})
    await get_redis().hset(timings._key(TODAY), mapping={"#escalate.read": 3})
    await get_redis().hset(timings._key(D7), mapping={"#escalate.read": 1, "#escalate.order_split": 2})  # a lost write
    try:
        yield seed
    finally:
        await _cleanup(seed, keys)


def _figure(body: dict, key: str) -> dict:
    return next(f for f in body["figures"] if f["key"] == key)


def _day(figure: dict, d: date) -> dict:
    return next(x for x in figure["days"] if x["day"] == d.isoformat())


def _nums(point: dict) -> tuple:
    return point["num"], point["n"], point["value"]


@ON_ONE_LOOP
async def test_copies_found_counts_copies_and_merges_and_nothing_on_a_day_the_pass_did_not_run(seeded):
    got = _figure(await quality.quality(5, TODAY), "copies_found")
    assert got["floor"] == get_settings().prism_event_verify_min
    # r1, the merged record and r5 (at the floor); not r2 (other order low), not r4 (84 h), not r6 (a later twin)
    assert _nums(_day(got, D7)) == (3, 7, 0.429)
    assert _nums(_day(got, D6)) == (None, None, None)  # no pair verdict asked, and nothing merged


@ON_ONE_LOOP
async def test_a_record_folded_into_a_later_one_is_one_copy_not_two(seeded):
    got = _figure(await quality.quality(5, TODAY), "copies_found")
    assert _nums(_day(got, D8)) == (1, 2, 0.5)


@ON_ONE_LOOP
async def test_a_merge_is_counted_on_a_day_no_pair_was_asked_and_days_split_at_utc_midnight(seeded):
    got = _figure(await quality.quality(5, TODAY), "copies_found")
    # seven 9 May records (six Ukraine, one Asian Games), the merged Ukraine one and the 23:59:59 merge
    assert _nums(_day(got, D9)) == (2, 9, 0.222)
    assert _nums(_day(got, TODAY)) == (1, 1, 1.0)  # the 00:00:00 copy
    assert "any earlier day" in got["note"] and "judged or not" in got["note"]


@ON_ONE_LOOP
async def test_the_last_two_days_of_copies_are_provisional(seeded):
    got = _figure(await quality.quality(5, TODAY), "copies_found")
    assert [x["day"] for x in got["days"] if x.get("provisional")] == [D9.isoformat(), TODAY.isoformat()]


def test_the_copy_window_is_the_merge_pass_own():
    assert quality.COPY_WINDOW == merge.PAIR_WINDOW


def test_the_copies_query_filters_on_the_merge_pass_own_verdict_mode():
    assert f"'{merge.PAIR_MODE}'" in quality.COPIES_SQL


@ON_ONE_LOOP
async def test_cost_per_article_is_null_where_the_ledger_is_absent_never_zero(seeded):
    got = _figure(await quality.quality(5, TODAY), "cost_per_article")
    assert _nums(_day(got, D7)) == (0.5, 4, 0.125)  # 00:00:00 to 03:00; not the 23:59:59 one before
    assert _nums(_day(got, D6)) == (None, None, None)  # articles, but no ledger
    assert "fetched earlier" in got["note"]
    assert _nums(_day(got, D8)) == (0.2, 0, None)  # a ledger, no article


@ON_ONE_LOOP
async def test_order_split_reads_the_counters_and_a_day_without_them_is_null(seeded):
    got = _figure(await quality.quality(5, TODAY), "order_split")
    assert _nums(_day(got, D9)) == (1, 4, 0.25)
    assert _nums(_day(got, TODAY)) == (0, 3, 0.0)
    assert _nums(_day(got, D8)) == (None, None, None)
    assert _nums(_day(got, D7)) == (None, None, None)  # more splits than reads is not a figure
    assert "repair tool" in got["note"]


@ON_ONE_LOOP
async def test_one_day_is_today_alone_and_provisional(seeded):
    body = await quality.quality(1, TODAY)
    assert body["range"]["start"] == body["range"]["end"] == TODAY.isoformat()
    (only,) = _figure(body, "copies_found")["days"]
    assert only["provisional"] and _nums(only) == (1, 1, 1.0)  # the 00:00:00 copy; not the 23:59:59 merge before


@ON_ONE_LOOP
async def test_fragmentation_counts_a_watched_story_split_over_two(seeded):
    figure = _figure(await quality.quality(5, TODAY), "fragmentation")
    assert "largest story" in figure["label"]
    got = {w["name"]: w for w in figure["watched"]}
    ukraine = _day(got["ukraine_war"], D9)
    # six matched (not the merged one); unplaced, only in an unserved story, or in a merged story: no story
    assert (*_nums(ukraine), ukraine["stories"]) == (2, 6, 0.333, 2)
    asian = _day(got["asian_games"], D9)
    assert (*_nums(asian), asian["stories"]) == (0, 1, None, 0)
    assert _nums(_day(got["flydubai"], D9)) == (None, 0, None)


@ON_ONE_LOOP
async def test_a_figure_that_fails_is_absent_and_the_others_stand(seeded, monkeypatch):
    async def broken(_days):
        raise RuntimeError("statement cancelled")

    monkeypatch.setattr(quality, "_copies", broken)
    with capture_logs() as logs:
        body = await quality.quality(5, TODAY)
    failed = _figure(body, "copies_found")
    assert failed["absent"] == "unavailable" and "days" not in failed
    assert "statement cancelled" not in str(body)
    assert all("days" in _figure(body, k) for k in ("cost_per_article", "order_split"))
    assert "watched" in _figure(body, "fragmentation")
    assert any(r["log_level"] == "error" and r.get("figure") == "copies_found" for r in logs)


@ON_ONE_LOOP
async def test_only_a_founder_reads_the_quality_figures(seeded, monkeypatch):
    tag = uuid.uuid4().hex[:8]
    founder, reader = uuid.uuid4(), uuid.uuid4()
    async with session_scope() as s:
        for uid, who in ((founder, "founder"), (reader, "reader")):
            await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"{who}-{tag}@example.test"})
        fb = await auth.create_session(s, founder)
        rb = await auth.create_session(s, reader)
    monkeypatch.setattr(get_settings(), "prism_admin_emails", f"founder-{tag}@example.test")
    path = "/api/v1/admin/quality"
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            assert (await c.get(path)).status_code == 401
            assert (await c.get(path, headers={"Authorization": f"Bearer {rb}"})).status_code == 403
            for bad in (0, 31):
                assert (await c.get(f"{path}?days={bad}", headers={"Authorization": f"Bearer {fb}"})).status_code == 422
            r = await c.get(f"{path}?days=3", headers={"Authorization": f"Bearer {fb}"})
        assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
        body = r.json()
        assert body["range"]["days"] == 3 and body["range"]["tz"] == "UTC"
        assert [f["key"] for f in body["figures"]] == ["cost_per_article", "copies_found", "order_split", "fragmentation"]
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM sessions WHERE user_id = ANY(:u)"), {"u": [founder, reader]})
            await s.execute(text("DELETE FROM users WHERE id = ANY(:u)"), {"u": [founder, reader]})
