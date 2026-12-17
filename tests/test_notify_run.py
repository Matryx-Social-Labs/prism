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
from structlog.testing import capture_logs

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
        self.users: list[str] = []

    async def pair(self, s) -> list[str]:
        return [await self.source(s, "a", "en"), await self.source(s, "b", "hi")]

    async def dev(self, s, seen: dt.datetime, slugs: list[str], title: str = "Bridge reopens") -> str:
        return await self.record(s, seen, slugs, title=title,
                                 headlines=[{"title": title, "source_slug": slugs[0], "lang": "en"}])

    async def reader(self, s, stories: list[str], *, alerts: bool = True, at: dt.datetime = FOLLOWED_AT,
                     user: str | None = None) -> str:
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
        return rid

    async def story_of(self, s, members: list[str]) -> str:
        await self.story(s, members, status="active", anchored=True)
        return self.stories[-1]

    async def user(self, s, edition_time: dt.time | None = None, languages: list[str] | None = None) -> str:
        uid = str(uuid.uuid4())
        self.users.append(uid)
        await s.execute(text("INSERT INTO users (id, email, edition_time, languages) VALUES (:i, :e, :t, :l)"),
                        {"i": uid, "e": f"n-{uid[:10]}@example.com", "t": edition_time, "l": languages})
        return uid

    async def device(self, s, reader: str, tz: str | None, lang: str | None, updated_at: dt.datetime = NOON,
                     device_id: str | None = None) -> None:
        """A push subscription with the browser's zone and language (it cascades with the reader)."""
        await s.execute(text("INSERT INTO push_devices (id, reader_id, channel, token, tz, lang, updated_at) "
                             "VALUES (:i, :r, 'webpush', :t, :tz, :l, :u)"),
                        {"i": device_id or str(uuid.uuid4()), "r": reader,
                         "t": f"https://fcm.googleapis.com/fcm/send/{uuid.uuid4()}", "tz": tz, "l": lang,
                         "u": updated_at})

    async def cleanup(self) -> None:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM readers WHERE id = ANY(CAST(:r AS uuid[]))"), {"r": self.readers})
            await s.execute(text("DELETE FROM users WHERE id = ANY(CAST(:u AS uuid[]))"), {"u": self.users})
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
        # story_events holds a record once: the second story is the anchorless kind that can share it
        await w.story(s, [dev], status="active", anchored=False)
        anchorless = w.stories[-1]
        reader = await w.reader(s, [await w.story_of(s, [dev]), anchorless])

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


async def test_alerts_in_quiet_hours_are_held(w):
    night = NOON.replace(hour=23)
    async with session_scope() as s:
        dev = await w.dev(s, night - dt.timedelta(minutes=5), await w.pair(s))
        reader = await w.reader(s, [await w.story_of(s, [dev])])

    await run.tick(night)

    assert [r["status"] for r in await _log(reader)] == ["held"]


async def test_the_cap_holds_across_ticks(w):
    # Arrange: three told at noon; two more arrive ten minutes later
    async with session_scope() as s:
        two = await w.pair(s)
        first = [await w.dev(s, NOON - dt.timedelta(minutes=30 - n), two, title=f"A{n}") for n in range(3)]
        sid = await w.story_of(s, first)
        reader = await w.reader(s, [sid])
    await run.tick(NOON)
    async with session_scope() as s:
        later = [await w.dev(s, NOON + dt.timedelta(minutes=n + 1), two, title=f"B{n}") for n in range(2)]
        await s.execute(text("UPDATE stories SET member_event_ids = CAST(:m AS jsonb) WHERE id = :s"),
                        {"m": json.dumps([*first, *later]), "s": sid})
        await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"),
                        [{"e": e, "s": sid} for e in later])

    # Act
    await run.tick(NOON + dt.timedelta(minutes=10))

    # Assert
    assert [r["status"] for r in await _log(reader)] == ["dry_run"] * FOLLOW_CAP + ["held"] * 2


async def test_held_and_skipped_rows_do_not_use_up_the_cap(w):
    # Arrange: one held overnight, one skipped, then two in the day
    async with session_scope() as s:
        two = await w.pair(s)
        night = await w.dev(s, NOON.replace(hour=6, minute=2), two, title="N")  # after the 06:00 follow
        prism = await w.record(s, NOON.replace(hour=6, minute=3), two, title="Prism's words")
        await s.execute(text("UPDATE events SET headline_by = 'prism' WHERE id = :e"), {"e": prism})
        day = [await w.dev(s, NOON - dt.timedelta(minutes=5 - n), two, title=f"D{n}") for n in range(2)]
        reader = await w.reader(s, [await w.story_of(s, [night, prism, *day])])

    # Act
    await run.tick(NOON.replace(hour=6, minute=5))
    await run.tick(NOON)

    # Assert
    statuses = {r["payload"].get("title", "skipped"): r["status"] for r in await _log(reader) if r["kind"] == "follow"}
    assert statuses == {"N": "held", "skipped": "skipped", "D0": "dry_run", "D1": "dry_run"}


async def test_a_digest_counts_only_what_was_held_since_the_last_one(w):
    # Arrange: two held on the 10th, one on the 11th
    async with session_scope() as s:
        two = await w.pair(s)
        devs = [await w.dev(s, NOON.replace(hour=23) - dt.timedelta(minutes=n + 1), two, title=f"H{n}") for n in range(2)]
        sid = await w.story_of(s, devs)
        reader = await w.reader(s, [sid])
    await run.tick(NOON.replace(hour=23))
    await run.tick(NOON.replace(day=11, hour=7, minute=5))
    async with session_scope() as s:
        late = await w.dev(s, NOON.replace(day=11, hour=23) - dt.timedelta(minutes=1), two, title="H2")
        await s.execute(text("UPDATE stories SET member_event_ids = CAST(:m AS jsonb) WHERE id = :s"),
                        {"m": json.dumps([*devs, late]), "s": sid})
        await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"), {"e": late, "s": sid})

    # Act
    await run.tick(NOON.replace(day=11, hour=23))
    await run.tick(NOON.replace(day=12, hour=7, minute=5))

    # Assert
    held = [r["payload"]["held"] for r in await _log(reader) if r["kind"] == "digest"]
    assert held == [2, 1]


async def test_signing_in_keeps_what_the_browser_was_told(w):
    # Arrange: a browser told of a record, then signed in
    from api.routes.me import _absorb_device, account_reader

    async with session_scope() as s:
        dev = await w.dev(s, NOON - dt.timedelta(minutes=10), await w.pair(s))
        sid = await w.story_of(s, [dev])
        device = await w.reader(s, [sid])
        uid = await w.user(s)
    await run.tick(NOON)
    async with session_scope() as s:
        account = str(await account_reader(s, uuid.UUID(uid)))
        w.readers.append(account)
        await _absorb_device(s, uuid.UUID(device), uuid.UUID(account))

    # Act
    await run.tick(NOON + dt.timedelta(minutes=5))

    # Assert: the account holds the browser's row, and is not told again
    [row] = await _log(account)
    assert (row["event_id"], row["status"]) == (dev, "dry_run")
    assert row["payload"]["age_minutes"] == 10  # the browser's row at noon, not told again at 12:05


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
        await s.execute(text("UPDATE story_events SET event_id = :b WHERE event_id = :a"), {"a": a, "b": b})  # as merge.py
        await s.execute(text("UPDATE stories SET anchor_event_id = :b WHERE anchor_event_id = :a"), {"a": a, "b": b})

    # Act
    await run.tick(NOON + dt.timedelta(minutes=5))

    # Assert
    assert [r["event_id"] for r in await _log(reader)] == [a]


async def test_a_merge_survivor_is_told_when_the_merged_record_was_only_skipped(w):
    async with session_scope() as s:
        two = await w.pair(s)
        a = await w.record(s, NOON - dt.timedelta(minutes=20), two, title="Prism's words")
        await s.execute(text("UPDATE events SET headline_by = 'prism' WHERE id = :e"), {"e": a})
        sid = await w.story_of(s, [a])
        reader = await w.reader(s, [sid])
    await run.tick(NOON)
    async with session_scope() as s:
        b = await w.dev(s, NOON - dt.timedelta(minutes=10), two)
        await s.execute(text("UPDATE events SET merged_into = :b WHERE id = :a"), {"a": a, "b": b})
        await s.execute(text("UPDATE stories SET member_event_ids = CAST(:m AS jsonb) WHERE id = :s"),
                        {"m": json.dumps([b]), "s": sid})
        await s.execute(text("UPDATE story_events SET event_id = :b WHERE event_id = :a"), {"a": a, "b": b})  # as merge.py
        await s.execute(text("UPDATE stories SET anchor_event_id = :b WHERE anchor_event_id = :a"), {"a": a, "b": b})

    await run.tick(NOON + dt.timedelta(minutes=5))

    assert [(r["event_id"], r["status"]) for r in await _log(reader)] == [(a, "skipped"), (b, "dry_run")]


async def _stored_edition(w: Readers, day: dt.date, items: list[dict], lang: str = "en") -> None:
    w.days.append(day)
    async with session_scope() as s:
        await s.execute(text("INSERT INTO editions (date, lang, version, written_at, body) "
                             "VALUES (:d, :l, 1, now(), CAST(:b AS jsonb))"),
                        {"d": day, "l": lang, "b": json.dumps({"date": day.isoformat(), "lang": lang, "items": items})})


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


async def test_the_edition_waits_for_the_accounts_chosen_time(w, monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=3)
    await _stored_edition(w, day, [{"id": "x", "outlets": 1, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [], user=await w.user(s, dt.time(9, 0)))
    at = dt.datetime.combine(day, dt.time(8, 0), IST)

    await run.tick(at)
    early = await _log(reader)
    await run.tick(at + dt.timedelta(hours=1))

    assert early == []
    [row] = await _log(reader)
    assert row["payload"]["title"] == "Today: 1 story · lead reported by 1 outlet in 1 language"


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
            anonymous = (await c.get("/api/v1/admin/notifications")).status_code
            refused = (await c.get("/api/v1/admin/notifications", headers=as_reader)).status_code
            got = await c.get("/api/v1/admin/notifications", params={"days": 30}, headers=h)
    finally:
        await _cleanup(tag, users)

    # Assert
    assert anonymous == 401
    assert refused == 403
    assert got.status_code == 200
    body = got.json()
    assert body["max_follow_alerts_per_reader_day"] == FOLLOW_CAP
    assert body["alerts_under_two_outlets"] == 0
    async with session_scope() as s:  # the figure is a real count: a single-outlet row shows
        await s.execute(text("INSERT INTO notification_log (reader_id, kind, dedupe, local_date, status, payload) "
                             "VALUES (:r, 'follow', 'follow:x', current_date, 'dry_run', '{\"outlets\": 1}')"),
                        {"r": w.readers[-1]})
        assert (await run.report(s, 1))["alerts_under_two_outlets"] == 1
    assert {r["title"] for r in body["rows"] if r["kind"] == "follow"} >= {"F0", "F1", "F2", "F3"}


LONDON = ZoneInfo("Europe/London")  # GMT in March: IST is 5h30 ahead


async def test_a_london_readers_edition_comes_at_half_past_seven_london_time_in_its_language(w, monkeypatch):
    # Arrange: a London browser reading Tamil, which has no edition that day; another reading Hindi
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=5)
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}])
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}], lang="hi")
    async with session_scope() as s:
        tamil, hindi, hindi_too = await w.reader(s, []), await w.reader(s, []), await w.reader(s, [])
        await w.device(s, tamil, "Europe/London", "ta")
        await w.device(s, hindi, "Europe/London", "hi")
        await w.device(s, hindi_too, "Europe/London", "hi")

    # Act: 07:30 in India is 02:00 in London
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), IST))
    early = await _log(tamil) + await _log(hindi)
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), LONDON))

    # Assert: each language's edition read once a tick, and each reader given its own
    assert early == []
    [ta], [hi], [hi_too] = await _log(tamil), await _log(hindi), await _log(hindi_too)
    assert (ta["kind"], ta["payload"]["lang"], ta["local_date"]) == ("edition", "en", day)
    assert (hi["payload"]["lang"], hi_too["payload"]["lang"]) == ("hi", "hi")


async def test_a_london_readers_quiet_hours_and_digest_follow_london_nights(w):
    # Arrange: 23:00 in India is 17:30 in London; 23:00 in London is 04:30 in India
    india_night, london_night = NOON.replace(hour=23), dt.datetime.combine(NOON.date(), dt.time(23), LONDON)
    async with session_scope() as s:
        two = await w.pair(s)
        evening = await w.dev(s, india_night - dt.timedelta(minutes=5), two, title="Evening")
        night = await w.dev(s, london_night - dt.timedelta(minutes=5), two, title="Night")
        reader = await w.reader(s, [await w.story_of(s, [evening, night])])
        await w.device(s, reader, "Europe/London", None)

    # Act: then 07:05 in India (01:35 in London) and 07:05 in London
    await run.tick(india_night)
    await run.tick(london_night)
    india_morning = dt.datetime.combine(NOON.date() + dt.timedelta(days=1), dt.time(7, 5), IST)
    await run.tick(india_morning)
    london_still_night = [r["kind"] for r in await _log(reader)]
    await run.tick(india_morning.replace(tzinfo=LONDON))

    # Assert: the night's hold is told the London morning, not the Indian one
    assert london_still_night == ["follow", "follow"]
    rows = await _log(reader)
    assert [(r["kind"], r["payload"]["title"], r["status"]) for r in rows] == [
        ("follow", "Evening", "dry_run"), ("follow", "Night", "held"),
        ("digest", "1 update on stories you follow", "dry_run")]
    assert rows[-1]["local_date"] == india_morning.date()


async def test_the_newest_device_gives_the_zone_and_language(w, monkeypatch):
    # Arrange: the newer London/Hindi browser written first, the older Indian/English one after
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=6)
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}])
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}], lang="hi")
    async with session_scope() as s:
        reader = await w.reader(s, [])
        await w.device(s, reader, "Europe/London", "hi", updated_at=NOON)
        await w.device(s, reader, "Asia/Kolkata", "en", updated_at=NOON - dt.timedelta(days=1))

    # Act
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), IST))
    early = await _log(reader)
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), LONDON))

    # Assert
    assert early == []
    [row] = await _log(reader)
    assert row["payload"]["lang"] == "hi"


async def test_the_language_is_the_devices_else_the_accounts_else_english(w):
    # Arrange: one record an outlet printed in English, Hindi and Kannada
    async with session_scope() as s:
        en, hi, kn = await w.source(s, "a", "en"), await w.source(s, "b", "hi"), await w.source(s, "c", "kn")
        lines = [{"title": f"{lang} line", "source_slug": slug, "lang": lang}
                 for slug, lang in ((en, "en"), (hi, "hi"), (kn, "kn"))]
        dev = await w.record(s, NOON - dt.timedelta(minutes=10), [en, hi, kn], title="en line", headlines=lines)
        sid = await w.story_of(s, [dev])
        device_says = await w.reader(s, [sid], user=await w.user(s, languages=["kn"]))
        await w.device(s, device_says, None, "hi")
        account_says = await w.reader(s, [sid], user=await w.user(s, languages=["kn", "hi"]))
        await w.device(s, account_says, None, None)
        nobody_says = await w.reader(s, [sid])

    # Act
    await run.tick(NOON)

    # Assert
    titles = [[r["payload"]["title"] for r in await _log(r)] for r in (device_says, account_says, nobody_says)]
    assert titles == [["hi line"], ["kn line"], ["en line"]]


async def test_the_cap_counts_a_london_readers_day_across_indian_midnight(w):
    # Arrange: 23:50 and 00:10 in India are 18:20 and 18:40 of one London day
    before, after = NOON.replace(hour=23, minute=50), NOON.replace(hour=23, minute=50) + dt.timedelta(minutes=20)
    async with session_scope() as s:
        two = await w.pair(s)
        evening = [await w.dev(s, before - dt.timedelta(minutes=5 - n), two, title=f"E{n}") for n in range(3)]
        late = await w.dev(s, before + dt.timedelta(minutes=10), two, title="Late")
        reader = await w.reader(s, [await w.story_of(s, [*evening, late])])
        await w.device(s, reader, "Europe/London", None)

    # Act
    await run.tick(before)
    await run.tick(after)

    # Assert
    rows = await _log(reader)
    assert [r["status"] for r in rows] == ["dry_run"] * FOLLOW_CAP + ["held"]
    assert {r["local_date"] for r in rows} == {NOON.date()}


@pytest.mark.parametrize("tz", ["Mars/Olympus_Mons", "Europe", "../etc/passwd"])
async def test_a_device_with_an_unknown_zone_is_read_in_india_and_the_tick_goes_on(w, tz):
    async with session_scope() as s:
        dev = await w.dev(s, NOON - dt.timedelta(minutes=10), await w.pair(s))
        reader = await w.reader(s, [await w.story_of(s, [dev])])
        await w.device(s, reader, tz, None)

    with capture_logs() as logs:
        result = await run.tick(NOON.replace(hour=23))

    assert "failed" not in result.values()
    assert [(r["status"], r["local_date"]) for r in await _log(reader)] == [("held", NOON.date())]
    assert {"event": "notify_unknown_zone", "reader": reader, "tz": tz, "log_level": "warning"} in logs


async def test_devices_updated_together_are_told_apart_by_id(w, monkeypatch):
    # Arrange: a merge moves devices with one updated_at; the lower id written first
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=7)
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [])
        await w.device(s, reader, "Asia/Kolkata", None, device_id="00000000-0000-4000-8000-000000000000")
        await w.device(s, reader, "Europe/London", None, device_id=f"ffffffff-ffff-4fff-8fff-{reader[-12:]}")

    # Act
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), IST))
    early = await _log(reader)
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), LONDON))

    # Assert
    assert early == []
    assert len(await _log(reader)) == 1


async def test_a_newer_device_that_did_not_say_does_not_unset_the_zone_or_language(w):
    # Arrange: London/Hindi a day ago; a newer browser that gave neither
    night = NOON.replace(hour=23)  # 17:30 in London
    async with session_scope() as s:
        en, hi = await w.source(s, "a", "en"), await w.source(s, "b", "hi")
        lines = [{"title": f"{lang} line", "source_slug": slug, "lang": lang} for slug, lang in ((en, "en"), (hi, "hi"))]
        dev = await w.record(s, night - dt.timedelta(minutes=5), [en, hi], title="en line", headlines=lines)
        reader = await w.reader(s, [await w.story_of(s, [dev])])
        await w.device(s, reader, "Europe/London", "hi", updated_at=NOON - dt.timedelta(days=1))
        await w.device(s, reader, None, None, updated_at=NOON)

    # Act
    await run.tick(night)

    # Assert: not held as an Indian night, and in Hindi
    assert [(r["status"], r["payload"]["title"]) for r in await _log(reader)] == [("dry_run", "hi line")]


NEW_YORK, AUCKLAND, PAGO_PAGO = ZoneInfo("America/New_York"), ZoneInfo("Pacific/Auckland"), ZoneInfo("Pacific/Pago_Pago")


async def test_a_new_york_reader_is_told_one_edition_a_new_york_day(w, monkeypatch):
    # Arrange: editions for two days (New York is on EDT: 07:30 there is 17:00 in India)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=8)
    for d in (day, day + dt.timedelta(days=1)):
        await _stored_edition(w, d, [{"id": "x", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [])
        await w.device(s, reader, "America/New_York", None)

    # Act: the morning, the afternoon (India has passed midnight), the next morning
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), NEW_YORK))
    await run.tick(dt.datetime.combine(day, dt.time(15, 0), NEW_YORK))
    await run.tick(dt.datetime.combine(day + dt.timedelta(days=1), dt.time(7, 30), NEW_YORK))

    # Assert
    rows = await _log(reader)
    assert [(r["dedupe"], r["local_date"], r["payload"]["date"]) for r in rows] == [
        (f"edition:{day}", day, day.isoformat()),
        (f"edition:{day + dt.timedelta(days=1)}", day + dt.timedelta(days=1), (day + dt.timedelta(days=1)).isoformat())]


async def test_an_edition_is_never_from_a_day_after_the_readers_own(w, monkeypatch):
    # Arrange: editions for the day before and the day after, none yet for the day itself
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=15)  # NZDT, UTC+13; Pago Pago is UTC-11
    before, after = day - dt.timedelta(days=1), day + dt.timedelta(days=1)
    for d in (before, after):
        await _stored_edition(w, d, [{"id": "x", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        auckland, pago = await w.reader(s, []), await w.reader(s, [])
        await w.device(s, auckland, "Pacific/Auckland", None)
        await w.device(s, pago, "Pacific/Pago_Pago", None)

    # Act: 07:30 in Auckland is midnight in India (and 07:30 the day before in Pago Pago); 15:00 in Pago
    # Pago is 07:30 the next day in India
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), AUCKLAND))
    await run.tick(dt.datetime.combine(day, dt.time(15, 0), PAGO_PAGO))

    # Assert
    told = {who: [(r["dedupe"], r["payload"]["date"]) for r in await _log(who)] for who in (auckland, pago)}
    assert told[auckland] == [(f"edition:{day}", before.isoformat()), (f"edition:{after}", after.isoformat())]
    assert told[pago] == [(f"edition:{before}", before.isoformat()), (f"edition:{day}", before.isoformat())]


async def test_a_reader_told_today_is_not_written_again(w, monkeypatch):
    # Arrange: every row the stages hand to the log is recorded
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=20)
    await _stored_edition(w, day, [{"id": "x", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [])
    handed: list[dict] = []
    write = run._write

    async def spy(db, rows):
        handed.extend(rows)
        return await write(db, rows)

    monkeypatch.setattr(run, "_write", spy)
    await run.tick(dt.datetime.combine(day, dt.time(7, 30), IST))
    first = [r["r"] for r in handed]
    handed.clear()

    # Act
    await run.tick(dt.datetime.combine(day, dt.time(9, 0), IST))

    # Assert: told once, and the next tick does not try again
    assert first.count(reader) == 1
    assert [r for r in handed if r["r"] == reader] == []
    assert len(await _log(reader)) == 1


async def test_no_edition_is_told_from_the_next_day(w, monkeypatch):
    # Arrange: neither today's nor yesterday's edition, only tomorrow's
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    day = NOON.date() + dt.timedelta(days=22)
    await _stored_edition(w, day + dt.timedelta(days=1), [{"id": "x", "outlets": 2, "languages": 1}])
    async with session_scope() as s:
        reader = await w.reader(s, [])

    # Act
    await run.tick(dt.datetime.combine(day, dt.time(9, 0), IST))

    # Assert
    assert await _log(reader) == []
