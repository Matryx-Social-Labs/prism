"""The notification tick (T-036) against the database, in dry run.

What each reader would be told is written to notification_log; nothing is sent. Pinned: a follow
alert needs two outlets, an alerting follow, a record first seen after the follow and within the
lookback, and a headline an outlet printed; the cap and quiet hours hold and their overflow is one
morning digest; a merge does not re-alert; the edition trigger waits for a served edition; the log
is purged after its retention; and the founder's read of it.
"""

import datetime as dt
import json
import secrets
import uuid
from zoneinfo import ZoneInfo

import pytest
import pytest_asyncio
from sqlalchemy import text

from common.config import get_settings
from common.db import session_scope
from notify import run
from notify.policy import FOLLOW_CAP
from tests.test_edition import World, _db_reachable
from tests.test_share_links import _cleanup, _client, _founder

pytestmark = pytest.mark.asyncio(loop_scope="session")

IST = ZoneInfo("Asia/Kolkata")
NOON = dt.datetime(2027, 3, 10, 12, 0, tzinfo=IST)  # after every other test's records
FOLLOWED_AT = NOON - dt.timedelta(hours=6)


class Readers(World):
    """World, plus readers that follow stories (their follows and log rows cascade)."""

    def __init__(self) -> None:
        super().__init__()
        self.readers: list[str] = []

    async def pair(self, s) -> list[str]:
        return [await self.source(s, "a", "en"), await self.source(s, "b", "hi")]

    async def dev(self, s, seen: dt.datetime, slugs: list[str], title: str = "Bridge reopens") -> str:
        return await self.record(s, seen, slugs, title=title,
                                 headlines=[{"title": title, "source_slug": slugs[0], "lang": "en"}])

    async def reader(self, s, stories: list[str], *, alerts: bool = True, at: dt.datetime = FOLLOWED_AT,
                     tz: str | None = None, user: str | None = None) -> str:
        rid = str(uuid.uuid4())
        self.readers.append(rid)
        if user:
            await s.execute(text("INSERT INTO readers (id, user_id) VALUES (:i, :u)"), {"i": rid, "u": user})
        else:
            await s.execute(text("INSERT INTO readers (id, token_hash) VALUES (:i, :h)"),
                            {"i": rid, "h": secrets.token_hex(16)})
        for sid in stories:
            await s.execute(text("INSERT INTO follows (reader_id, kind, value, alerts, created_at) "
                                 "VALUES (:r, 'story', :v, :a, :c)"), {"r": rid, "v": sid, "a": alerts, "c": at})
        if tz:
            await s.execute(text("INSERT INTO push_devices (reader_id, channel, token, tz) "
                                 "VALUES (:r, 'webpush', :t, :z)"), {"r": rid, "t": f"https://push.test/{rid}", "z": tz})
        return rid

    async def story_of(self, s, members: list[str]) -> str:
        await self.story(s, members, status="active", anchored=False)
        return self.stories[-1]

    async def cleanup(self) -> None:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM readers WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": self.readers})
        await super().cleanup()


@pytest_asyncio.fixture(loop_scope="session")
async def w(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(get_settings(), "prism_notify", "dry_run")
    monkeypatch.setattr(get_settings(), "prism_edition", "off")
    world = Readers()
    yield world
    await world.cleanup()


async def _log(reader: str) -> list[dict]:
    async with session_scope() as s:
        return list((await s.execute(text(
            "SELECT kind, status, dedupe, event_id::text AS event_id, story_id::text AS story_id, local_date, payload "
            "FROM notification_log WHERE reader_id = :r ORDER BY created_at, kind, payload->>'title'"),
            {"r": reader})).mappings().all())


async def test_a_development_two_outlets_reported_is_one_alert_in_an_outlets_own_words(w):
    # Arrange
    async with session_scope() as s:
        two = await w.pair(s)
        dev = await w.dev(s, NOON - dt.timedelta(minutes=10), two, title="Bridge reopens after repair")
        sid = await w.story_of(s, [dev])
        reader = await w.reader(s, [sid])

    # Act
    await run.tick(NOON)
    await run.tick(NOON + dt.timedelta(minutes=5))  # a second pass tells nothing new

    # Assert
    [row] = await _log(reader)
    assert (row["kind"], row["status"], row["event_id"], row["story_id"]) == ("follow", "dry_run", dev, sid)
    p = row["payload"]
    assert p["title"] == "Bridge reopens after repair"
    assert p["outlet"] == "Outlet a"
    assert p["body"] == "Reported by 2 outlets in 2 languages"
    assert (p["url"], p["outlets"], p["age_minutes"]) == (f"/story/{dev}", 2, 10)


async def test_single_outlet_developments_are_never_alerts(w):
    # Arrange: one outlet; and two feeds of one publisher
    async with session_scope() as s:
        a_en, a_kn = await w.source(s, "a", "en"), await w.source(s, "a", "kn")
        single = await w.dev(s, NOON - dt.timedelta(minutes=10), [a_en])
        one_publisher = await w.dev(s, NOON - dt.timedelta(minutes=9), [a_en, a_kn])
        reader = await w.reader(s, [await w.story_of(s, [single, one_publisher])])

    # Act
    await run.tick(NOON)

    # Assert
    assert await _log(reader) == []


async def test_muted_follows_and_old_records_are_not_alerts(w):
    # Arrange
    async with session_scope() as s:
        two = await w.pair(s)
        fresh = await w.dev(s, NOON - dt.timedelta(minutes=10), two)
        before_follow = await w.dev(s, FOLLOWED_AT - dt.timedelta(minutes=1), two)
        past_lookback = await w.dev(s, NOON - run.LOOKBACK - dt.timedelta(minutes=1), two)
        muted = await w.reader(s, [await w.story_of(s, [fresh])], alerts=False)
        early = await w.reader(s, [await w.story_of(s, [before_follow])])
        late = await w.reader(s, [await w.story_of(s, [past_lookback])], at=NOON - dt.timedelta(days=3))

    # Act
    await run.tick(NOON)

    # Assert
    assert (await _log(muted), await _log(early), await _log(late)) == ([], [], [])


async def test_one_record_in_two_followed_stories_is_told_once(w):
    async with session_scope() as s:
        dev = await w.dev(s, NOON - dt.timedelta(minutes=10), await w.pair(s))
        reader = await w.reader(s, [await w.story_of(s, [dev]), await w.story_of(s, [dev])])

    await run.tick(NOON)

    assert [r["event_id"] for r in await _log(reader)] == [dev]


async def test_a_record_with_no_outlets_headline_is_skipped_not_retitled(w):
    # Arrange: Prism wrote the title and no outlet line is stored
    async with session_scope() as s:
        dev = await w.record(s, NOON - dt.timedelta(minutes=10), await w.pair(s), title="Prism's words")
        await s.execute(text("UPDATE events SET headline_by = 'prism' WHERE id = :e"), {"e": dev})
        reader = await w.reader(s, [await w.story_of(s, [dev])])

    # Act
    await run.tick(NOON)

    # Assert
    [row] = await _log(reader)
    assert (row["status"], row["payload"]["reason"]) == ("skipped", "no_outlet_headline")
    assert "title" not in row["payload"]


async def test_past_the_daily_cap_alerts_are_held_and_digested_the_next_morning(w):
    # Arrange: five developments at noon
    async with session_scope() as s:
        two = await w.pair(s)
        devs = [await w.dev(s, NOON - dt.timedelta(minutes=30 - n), two, title=f"D{n}") for n in range(5)]
        reader = await w.reader(s, [await w.story_of(s, devs)])

    # Act
    await run.tick(NOON)
    await run.tick(NOON + dt.timedelta(hours=3))  # the same day: no digest yet
    morning = NOON.replace(day=11, hour=7, minute=2)
    await run.tick(morning)
    await run.tick(morning + dt.timedelta(minutes=5))  # one digest a morning

    # Assert
    rows = await _log(reader)
    follow = [r["status"] for r in rows if r["kind"] == "follow"]
    assert follow == ["dry_run"] * FOLLOW_CAP + ["held"] * 2
    [digest] = [r for r in rows if r["kind"] == "digest"]
    assert digest["payload"]["title"] == "2 updates on stories you follow"
    assert digest["local_date"] == dt.date(2027, 3, 11)


async def test_the_cap_counts_the_readers_local_day(w):
    # Arrange: three alerts yesterday do not hold today's
    async with session_scope() as s:
        two = await w.pair(s)
        old = [await w.dev(s, NOON - dt.timedelta(days=1, minutes=n), two, title=f"Y{n}") for n in range(3)]
        new = await w.dev(s, NOON - dt.timedelta(minutes=5), two, title="Today")
        reader = await w.reader(s, [await w.story_of(s, [*old, new])], at=NOON - dt.timedelta(days=2))

    # Act
    await run.tick(NOON - dt.timedelta(days=1) + dt.timedelta(minutes=5))
    await run.tick(NOON)

    # Assert
    assert [r["status"] for r in await _log(reader)] == ["dry_run"] * 4


async def test_quiet_hours_are_the_readers_own(w):
    # Arrange: 23:00 in India is 17:30 in London
    night = NOON.replace(hour=23)
    async with session_scope() as s:
        two = await w.pair(s)
        dev = await w.dev(s, night - dt.timedelta(minutes=5), two)
        sid = await w.story_of(s, [dev])
        india = await w.reader(s, [sid])
        london = await w.reader(s, [sid], tz="Europe/London")

    # Act
    await run.tick(night)

    # Assert
    assert [r["status"] for r in await _log(india)] == ["held"]
    assert [r["status"] for r in await _log(london)] == ["dry_run"]


async def test_the_survivor_of_a_merge_is_not_a_second_alert(w):
    # Arrange: told of `a`, which then merged into the new record `b`
    async with session_scope() as s:
        two = await w.pair(s)
        a = await w.dev(s, NOON - dt.timedelta(minutes=20), two)
        sid = await w.story_of(s, [a])
        reader = await w.reader(s, [sid])
    await run.tick(NOON)
    async with session_scope() as s:
        b = await w.dev(s, NOON - dt.timedelta(minutes=10), two)
        await s.execute(text("UPDATE events SET merged_into = :b WHERE id = :a"), {"a": a, "b": b})
        await s.execute(text("UPDATE stories SET member_event_ids = CAST(:m AS jsonb) WHERE id = :s"),
                        {"m": json.dumps([b]), "s": sid})

    # Act
    await run.tick(NOON + dt.timedelta(minutes=5))

    # Assert
    assert [r["event_id"] for r in await _log(reader)] == [a]


async def _stored_edition(w: Readers, day: dt.date, items: list[dict]) -> None:
    w.days.append(day)
    async with session_scope() as s:
        await s.execute(text("INSERT INTO editions (date, lang, version, written_at, body) "
                             "VALUES (:d, 'en', 1, now(), CAST(:b AS jsonb))"),
                        {"d": day, "b": json.dumps({"date": day.isoformat(), "lang": "en", "items": items})})


async def test_the_edition_is_announced_once_from_the_readers_time_when_it_is_served(w, monkeypatch):
    # Arrange
    day = NOON.date()
    await _stored_edition(w, day, [{"id": "x", "outlets": 5, "languages": 3}, {"id": "y", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [])

    # Act: not served, then served before the hour, then at it twice
    await run.tick(NOON.replace(hour=8))
    not_served = await _log(reader)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    await run.tick(NOON.replace(hour=7, minute=25))
    too_early = await _log(reader)
    await run.tick(NOON.replace(hour=7, minute=30))
    await run.tick(NOON.replace(hour=9))

    # Assert
    assert (not_served, too_early) == ([], [])
    [row] = await _log(reader)
    assert (row["kind"], row["status"], row["dedupe"]) == ("edition", "dry_run", f"edition:{day}")
    assert row["payload"]["title"] == "Today: 2 stories · lead reported by 5 outlets in 3 languages"


async def test_an_empty_or_missing_edition_is_not_announced(w, monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    await _stored_edition(w, NOON.date() + dt.timedelta(days=1), [])
    async with session_scope() as s:
        reader = await w.reader(s, [])

    await run.tick(NOON + dt.timedelta(days=1))
    await run.tick(NOON + dt.timedelta(days=2))  # none stored

    assert await _log(reader) == []


async def test_off_writes_nothing(w, monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_notify", "off")
    async with session_scope() as s:
        dev = await w.dev(s, NOON - dt.timedelta(minutes=10), await w.pair(s))
        reader = await w.reader(s, [await w.story_of(s, [dev])])

    assert await run.tick(NOON) == {"skipped": "off"}
    assert await _log(reader) == []


async def test_the_log_is_purged_after_its_retention(w):
    async with session_scope() as s:
        reader = await w.reader(s, [])
        for days, key in ((run.LOG_RETENTION_DAYS + 1, "old"), (run.LOG_RETENTION_DAYS - 1, "kept")):
            await s.execute(text("INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, created_at) "
                                 "VALUES (:r, 'digest', :k, current_date, 'dry_run', now() - make_interval(days => :d))"),
                            {"r": reader, "k": key, "d": days})
        await run.purge(s)

    assert [r["dedupe"] for r in await _log(reader)] == ["kept"]


async def test_the_founder_reads_the_dry_run(w, monkeypatch):
    # Arrange
    tag = uuid.uuid4().hex[:8]
    h, as_reader, users = await _founder(tag, monkeypatch)
    async with session_scope() as s:
        two = await w.pair(s)
        devs = [await w.dev(s, NOON - dt.timedelta(minutes=30 - n), two, title=f"F{n}") for n in range(4)]
        await w.reader(s, [await w.story_of(s, devs)])
    await run.tick(NOON)

    # Act
    try:
        async with _client() as c:
            refused = (await c.get("/api/v1/admin/notifications", headers=as_reader)).status_code
            got = await c.get("/api/v1/admin/notifications", params={"days": 30}, headers=h)
    finally:
        await _cleanup(tag, users)

    # Assert
    assert refused == 403
    assert got.status_code == 200
    body = got.json()
    assert body["max_follow_alerts_per_reader_day"] == FOLLOW_CAP
    assert body["alerts_under_two_outlets"] == 0
    assert {r["title"] for r in body["rows"] if r["kind"] == "follow"} >= {"F0", "F1", "F2", "F3"}
