"""The daily email (T-036-b phase 2b): the morning edition, mailed inside the notification tick.

Pinned against the database with a spy for the sender (nothing is ever delivered): it goes only to an
account that turned it on, from that account's edition time in its own zone, with the stored edition
of its own local day; dry run writes and never sends; a live day is claimed once, a failed send is
retried at most MAX_ATTEMPTS times; links that would not open refuse the stage.
"""

import datetime as dt
import json
import uuid
from zoneinfo import ZoneInfo

import pytest
import pytest_asyncio
from sqlalchemy import text
from structlog.testing import capture_logs

from common.config import get_settings
from common.db import session_scope
from common.weekly_digest import set_digest, unsubscribe_url
from notify import edition_email, run
from tests.test_edition import _db_reachable
from tests.test_notify_run import IST, Readers

pytestmark = pytest.mark.asyncio(loop_scope="session")

DAY = dt.date(2027, 5, 4)  # no other test stores an edition this month
AT = dt.datetime.combine(DAY, dt.time(8, 0), IST)  # past the default 07:30
LONDON = ZoneInfo("Europe/London")


class Spy:
    """The sender: records every message, and raises for the addresses told to fail."""

    def __init__(self) -> None:
        self.sent: list[dict] = []
        self.failing: set[str] = set()
        self.during = None  # an async callable run inside the send, as the provider is called

    async def send(self, **message) -> None:
        self.sent.append(message)
        if self.during:
            await self.during(message)
        if message["to"] in self.failing:
            raise RuntimeError("provider down")


class Mail(Readers):
    def __init__(self) -> None:
        super().__init__()
        self.spy = Spy()

    async def subscriber(self, s, *, on: bool = True, edition_time: dt.time | None = None) -> tuple[str, str]:
        """An account with its reader; `on` turns the daily email on. (reader, user)"""
        uid = await self.user(s, edition_time)
        if on:
            await set_digest(s, uid, True, "daily_email")
        return await self.reader(s, [], user=uid), uid

    async def edition(self, day: dt.date, items: list[dict], lang: str = "en") -> None:
        self.days.append(day)
        async with session_scope() as s:
            await s.execute(text("INSERT INTO editions (date, lang, version, written_at, body) "
                                 "VALUES (:d, :l, 1, now(), CAST(:b AS jsonb))"),
                            {"d": day, "l": lang, "b": json.dumps(
                                {"date": day.isoformat(), "lang": lang, "outlets_read": 40, "items": items})})


def _item(headline: str | None = "Bridge reopens after repair", outlets: int = 3) -> dict:
    return {"id": str(uuid.uuid4()), "outlets": outlets, "languages": 2,
            "headline": {"text": headline, "lang": "en", "outlet": "Outlet a"} if headline else None}


@pytest_asyncio.fixture(loop_scope="session")
async def w(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    settings = get_settings()
    for name, value in {"prism_notify": "dry_run", "prism_edition": "live", "prism_notify_email": "live",
                        "prism_api_url": "https://api.example.com", "prism_web_url": "https://example.com",
                        "prism_admin_token": "test-only-token-not-a-secret", "prism_email_provider": "resend"}.items():
        monkeypatch.setattr(settings, name, value)
    world = Mail()
    monkeypatch.setattr(edition_email, "get_email_sender", lambda: world.spy)
    monkeypatch.setattr(edition_email, "SEND_INTERVAL_S", 0)
    yield world
    await world.cleanup()


async def _mails(reader: str) -> list[dict]:
    async with session_scope() as s:
        return list((await s.execute(text(
            "SELECT status, dedupe, local_date, payload FROM notification_log "
            "WHERE reader_id = :r AND kind = 'edition_email' ORDER BY created_at, dedupe"), {"r": reader})).mappings())


async def test_nothing_while_the_flag_is_off_or_the_edition_is_not_served(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    monkeypatch.setattr(get_settings(), "prism_notify_email", "off")
    await run.tick(AT)
    monkeypatch.setattr(get_settings(), "prism_notify_email", "live")
    monkeypatch.setattr(get_settings(), "prism_edition", "shadow")
    await run.tick(AT)

    assert await _mails(reader) == []
    assert w.spy.sent == []


@pytest.mark.parametrize("mode", ["dry_run", "live"])
async def test_nothing_without_consent_or_after_it_is_withdrawn(w, monkeypatch, mode):
    monkeypatch.setattr(get_settings(), "prism_notify_email", mode)
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        never, _ = await w.subscriber(s, on=False)
        withdrawn, uid = await w.subscriber(s)
        await set_digest(s, uid, False, "daily_email")

    await run.tick(AT)

    assert (await _mails(never), await _mails(withdrawn)) == ([], [])
    assert w.spy.sent == []


@pytest.mark.parametrize("mode", ["dry_run", "live"])
async def test_a_device_only_reader_is_never_mailed(w, monkeypatch, mode):
    monkeypatch.setattr(get_settings(), "prism_notify_email", mode)
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        device = await w.reader(s, [])
        await w.device(s, device, "Asia/Kolkata", "en")

    await run.tick(AT)

    assert await _mails(device) == []
    assert w.spy.sent == []


async def test_dry_run_writes_one_row_and_never_sends(w, monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_notify_email", "dry_run")
    await w.edition(DAY, [_item(outlets=5), _item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    with capture_logs() as logs:
        first = await run.tick(AT)
    await run.tick(AT + dt.timedelta(minutes=5))

    assert first["edition_email"] == {"mode": "dry_run", "dry_run": 1}
    assert [e["edition_email"]["mode"] for e in logs if e["event"] == "notify_tick"] == ["dry_run"]
    [row] = await _mails(reader)
    assert (row["status"], row["dedupe"], row["local_date"]) == ("dry_run", f"email:dry_run:{DAY}", DAY)
    assert row["payload"] == {"subject": "Today: 2 stories · lead reported by 5 outlets in 2 languages",
                              "items": 2, "dropped": 0}
    assert w.spy.sent == []


async def test_a_dry_run_does_not_block_the_live_send_and_a_day_is_sent_once(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    monkeypatch.setattr(get_settings(), "prism_notify_email", "dry_run")
    await run.tick(AT)
    monkeypatch.setattr(get_settings(), "prism_notify_email", "live")
    await run.tick(AT + dt.timedelta(minutes=5))
    await run.tick(AT + dt.timedelta(minutes=10))

    assert len(w.spy.sent) == 1
    dry, live = await _mails(reader)
    assert (dry["status"], live["status"], live["dedupe"]) == ("dry_run", "sent", f"email:{DAY}")
    assert live["payload"]["attempts"] == 0


async def test_the_sent_email_carries_the_edition_its_counts_links_and_one_click_unsubscribe(w):
    good = _item("Bridge reopens after repair", outlets=3)
    await w.edition(DAY, [good])
    async with session_scope() as s:
        _, uid = await w.subscriber(s)

    await run.tick(AT)

    [mail] = w.spy.sent
    url = unsubscribe_url(uid, "daily_email")
    assert mail["subject"] == "Today: 1 story · lead reported by 3 outlets in 2 languages"
    assert mail["headers"] == {"List-Unsubscribe": f"<{url}>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"}
    for body in (mail["body"], mail["html"]):
        assert url in body
        assert "Bridge reopens after repair" in body
        assert "3 of the 40 outlets Prism reads" in body
        assert f"https://example.com/story/{good['id']}" in body
        assert "Prism Media Intelligence LLP" in body
    assert "/api/v1/daily-email/unsubscribe?t=" in url


async def test_an_item_without_an_outlets_headline_is_dropped_counted_and_not_in_the_subject(w):
    await w.edition(DAY, [_item(None, outlets=5), _item("Bridge reopens", outlets=3), _item(None)])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    await run.tick(AT)

    [row] = await _mails(reader)
    assert (row["payload"]["items"], row["payload"]["dropped"]) == (1, 2)
    [mail] = w.spy.sent
    assert mail["body"].count("https://example.com/story/") == 1
    assert mail["subject"] == row["payload"]["subject"] == "Today: 1 story · lead reported by 3 outlets in 2 languages"


async def test_an_edition_of_only_headline_less_items_is_not_mailed(w):
    await w.edition(DAY, [_item(None), _item(None)])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    await run.tick(AT)

    assert await _mails(reader) == []
    assert w.spy.sent == []


async def test_only_the_readers_own_days_edition_is_mailed_never_the_day_befores(w):
    await w.edition(DAY - dt.timedelta(days=1), [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    await run.tick(AT)

    assert await _mails(reader) == []
    assert w.spy.sent == []
    await w.edition(DAY, [_item()])  # written later that morning: the next tick sends it
    await run.tick(AT + dt.timedelta(minutes=5))
    assert [r["dedupe"] for r in await _mails(reader)] == [f"email:{DAY}"]


async def test_a_london_reader_is_mailed_at_its_own_edition_time(w):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        london, _ = await w.subscriber(s)
        await w.device(s, london, "Europe/London", "en")
        india, _ = await w.subscriber(s)
        at_nine, _ = await w.subscriber(s, edition_time=dt.time(9, 0))

    await run.tick(AT)  # 08:00 in India, 03:30 in London
    early = await _mails(london)
    not_yet = await _mails(at_nine)
    await run.tick(dt.datetime.combine(DAY, dt.time(7, 30), LONDON))

    assert (early, not_yet) == ([], [])
    assert [r["dedupe"] for r in await _mails(india)] == [f"email:{DAY}"]
    assert [r["dedupe"] for r in await _mails(london)] == [f"email:{DAY}"]
    assert len(w.spy.sent) == 3  # the 09:00 account too, at 12:00 in India


def _count_composes(monkeypatch) -> list:
    calls, real = [], edition_email._compose

    def compose(*args, **kwargs):
        calls.append(1)
        return real(*args, **kwargs)

    monkeypatch.setattr(edition_email, "_compose", compose)
    return calls


async def test_a_failed_send_is_retried_30_minutes_apart_and_stops_after_max_attempts_without_stopping_others(
        w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        failing, uid = await w.subscriber(s)
        fine, _ = await w.subscriber(s)
    address = f"n-{uid[:10]}@example.com"
    w.spy.failing.add(address)
    composed = _count_composes(monkeypatch)

    with capture_logs() as logs:
        await run.tick(AT)
        [first] = await _mails(failing)
        before = len(composed)
        await run.tick(AT + dt.timedelta(minutes=5))  # backing off: not sent, not even composed
        [backing_off] = await _mails(failing)
        sends_backing_off, composed_backing_off = len(w.spy.sent), len(composed) - before
        for minutes in (30, 35, 60, 90, 120):
            await run.tick(AT + dt.timedelta(minutes=minutes))

    assert (backing_off["status"], backing_off["payload"]["attempts"]) == ("failed", 1)
    assert (sends_backing_off, composed_backing_off) == (2, 0)

    failed = [e for e in logs if e["event"] == "edition_email_send_failed"]
    assert [(e["reader"], e["error"]) for e in failed] == [(failing, "RuntimeError")] * 3
    assert not any("exc_info" in e or address in str(e) for e in failed), "the provider's error can carry the address"
    assert [(e["reader"], e["attempts"]) for e in logs if e["event"] == "edition_email_gave_up"] == [(failing, 3)]

    assert (first["status"], first["payload"]["attempts"]) == ("failed", 1)
    [last] = await _mails(failing)
    assert (last["status"], last["payload"]["attempts"]) == ("failed", 3)
    assert len([m for m in w.spy.sent if m["to"] in w.spy.failing]) == 3
    assert [r["status"] for r in await _mails(fine)] == ["sent"]
    assert len(w.spy.sent) == 4


@pytest.mark.parametrize("local", ["prism_api_url", "prism_web_url"])
async def test_links_on_localhost_refuse_the_send_and_leave_nothing_that_blocks_a_later_one(w, monkeypatch, local):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)

    monkeypatch.setattr(get_settings(), local, "http://localhost:8000")
    refused = await run.tick(AT)
    nothing = await _mails(reader)
    monkeypatch.setattr(get_settings(), local, "https://example.com")
    await run.tick(AT + dt.timedelta(minutes=5))

    assert refused["edition_email"] == "failed"
    assert nothing == []
    assert [r["status"] for r in await _mails(reader)] == ["sent"]
    assert len(w.spy.sent) == 1


def _claim_row(reader: str) -> dict:
    return run._row(reader, AT, "edition_email", f"email:{DAY}", "sending",
                    {"subject": "s", "items": 1, "dropped": 0, "attempts": 0})


async def test_consent_withdrawn_after_the_audience_was_read_is_not_claimed(w):
    async with session_scope() as s:
        reader, uid = await w.subscriber(s)
        await set_digest(s, uid, False, "daily_email")

    claimed = await edition_email._claim(_claim_row(reader))

    assert claimed is False
    assert await _mails(reader) == []


async def test_a_day_is_claimed_once_and_a_failed_one_again_while_attempts_remain(w):
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)
    row = _claim_row(reader)

    async def fail(attempts: int, ago: dt.timedelta = dt.timedelta(hours=1)) -> None:
        async with session_scope() as s:
            await s.execute(text("UPDATE notification_log SET status = 'failed', payload = payload || "
                                 "jsonb_build_object('attempts', CAST(:a AS int), 'failed_at', CAST(:f AS timestamptz)) "
                                 "WHERE reader_id = :r"), {"a": attempts, "f": AT - ago, "r": reader})

    first, again = await edition_email._claim(row), await edition_email._claim(row)
    await fail(1, ago=dt.timedelta(minutes=29))
    backing_off = await edition_email._claim(row)
    await fail(2)
    retried = await edition_email._claim(row)
    await fail(3)
    spent = await edition_email._claim(row)

    assert (first, again, backing_off, retried, spent) == (True, False, False, True, False)
    [r] = await _mails(reader)
    assert (r["status"], r["payload"]["attempts"]) == ("failed", 3)


async def test_the_row_says_sending_while_the_provider_is_called_and_no_transaction_waits_on_it(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)
    seen, stage, real_due = [], [], edition_email._due

    async def due(db, *args, **kwargs):
        stage.append(await db.scalar(text("SELECT pg_backend_pid()")))  # the stage's own connection, no other
        return await real_due(db, *args, **kwargs)

    async def during(_message) -> None:
        async with session_scope() as s:
            state = (await s.execute(text("SELECT state FROM pg_stat_activity WHERE pid = :p"),
                                     {"p": stage[0]})).scalar_one_or_none()
        # Released, the connection may be this very session's ('active'); held, it would wait 'idle in transaction'.
        seen.append(([r["status"] for r in await _mails(reader)], (state or "").startswith("idle in transaction")))

    monkeypatch.setattr(edition_email, "_due", due)
    w.spy.during = during
    await run.tick(AT)

    assert seen == [(["sending"], False)]
    assert [r["status"] for r in await _mails(reader)] == ["sent"]


async def test_a_row_left_sending_is_not_retried_that_day(w):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)
    row = _claim_row(reader)

    claimed = await edition_email._claim(row)  # a send that died before its outcome was written
    again = await edition_email._claim(row)
    await run.tick(AT)

    assert (claimed, again) == (True, False)
    assert [r["status"] for r in await _mails(reader)] == ["sending"]
    assert w.spy.sent == []


async def test_one_readers_malformed_edition_is_skipped_and_logged_and_the_others_are_mailed(w):
    await w.edition(DAY, [_item()])
    await w.edition(DAY, [{"id": str(uuid.uuid4()), "headline": {"text": "No counts"}}], lang="hi")
    async with session_scope() as s:
        hindi, _ = await w.subscriber(s)
        await w.device(s, hindi, "Asia/Kolkata", "hi")
        english, _ = await w.subscriber(s)

    with capture_logs() as logs:
        result = await run.tick(AT)

    assert result["edition_email"] == {"mode": "live", "sent": 1}
    assert (await _mails(hindi), [r["status"] for r in await _mails(english)]) == ([], ["sent"])
    assert [(e["reader"], e["error"], e["log_level"]) for e in logs if e["event"] == "edition_email_build_failed"] == [
        (hindi, "KeyError", "warning")]


async def test_live_refuses_the_console_sender(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, _ = await w.subscriber(s)
    monkeypatch.setattr(get_settings(), "prism_email_provider", "console")

    refused = await run.tick(AT)

    assert refused["edition_email"] == "failed"
    assert await _mails(reader) == []
    assert w.spy.sent == []


async def test_consent_withdrawn_after_the_audience_read_is_not_sent_through_the_tick(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        reader, uid = await w.subscriber(s)
    real_due = edition_email._due

    async def due(*args, **kwargs):
        mails = await real_due(*args, **kwargs)
        async with session_scope() as s:
            await set_digest(s, uid, False, "daily_email")
        return mails

    monkeypatch.setattr(edition_email, "_due", due)
    result = await run.tick(AT)

    assert result["edition_email"] == {"mode": "live", "unclaimed": 1}
    assert await _mails(reader) == []
    assert w.spy.sent == []


async def test_a_database_error_reading_the_edition_fails_the_stage_once(w, monkeypatch):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        await w.subscriber(s)
        await w.subscriber(s)

    def broken(db):
        async def read(lang, days):
            return await db.scalar(text("SELECT 1/0"))
        return read

    monkeypatch.setattr(run, "edition_reader", broken)
    with capture_logs() as logs:
        result = await run.tick(AT)

    assert result["edition_email"] == "failed"
    assert [e["stage"] for e in logs if e["event"] == "notify_stage_failed"].count("edition_email") == 1
    assert [e for e in logs if e["event"] == "edition_email_build_failed"] == []
    assert w.spy.sent == []


async def test_sends_past_the_ticks_bound_wait_for_the_next_tick(w, monkeypatch):
    monkeypatch.setattr(edition_email, "MAX_SENDS_PER_TICK", 1)
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        a, _ = await w.subscriber(s)
        b, _ = await w.subscriber(s)

    composed = _count_composes(monkeypatch)
    first = await run.tick(AT)
    sent_first, composed_first = len(w.spy.sent), len(composed)
    second = await run.tick(AT + dt.timedelta(minutes=5))
    await run.tick(AT + dt.timedelta(minutes=10))

    assert first["edition_email"] == {"mode": "live", "sent": 1, "deferred": 1}
    assert second["edition_email"] == {"mode": "live", "sent": 1}
    assert sent_first == composed_first == 1, "only what this tick sends is composed"
    assert len({m["to"] for m in w.spy.sent}) == len(w.spy.sent) == 2
    assert ([r["status"] for r in await _mails(a)], [r["status"] for r in await _mails(b)]) == (["sent"], ["sent"])


async def test_the_bound_counts_mails_not_readers_so_one_with_nothing_to_send_takes_no_place(w, monkeypatch):
    monkeypatch.setattr(edition_email, "MAX_SENDS_PER_TICK", 1)
    await w.edition(DAY, [_item()])
    await w.edition(DAY, [_item(None)], lang="hi")  # nothing listable in Hindi
    async with session_scope() as s:
        first, second = sorted([(await w.subscriber(s))[0], (await w.subscriber(s))[0]])  # the audience's order
        await w.device(s, first, "Asia/Kolkata", "hi")

    result = await run.tick(AT)

    assert result["edition_email"] == {"mode": "live", "sent": 1}
    assert (await _mails(first), [r["status"] for r in await _mails(second)]) == ([], ["sent"])


async def test_a_provider_outage_stops_the_tick_after_three_failures_in_a_row_and_spends_no_other_attempt(w):
    await w.edition(DAY, [_item()])
    async with session_scope() as s:
        readers = [(await w.subscriber(s))[0] for _ in range(4)]
    async with session_scope() as s:
        w.spy.failing |= set((await s.execute(text(
            "SELECT u.email FROM readers r JOIN users u ON u.id = r.user_id WHERE r.id = ANY(CAST(:r AS uuid[]))"),
            {"r": readers})).scalars())

    result = await run.tick(AT)

    assert result["edition_email"] == {"mode": "live", "failed": 3, "stopped": 1}
    assert len(w.spy.sent) == 3
    rows = [await _mails(r) for r in readers]
    assert sorted(len(r) for r in rows) == [0, 1, 1, 1], "the reader after the stop is left unclaimed"


async def test_the_pacing_leaves_room_for_sign_in_mail_and_ends_inside_half_a_tick():
    assert edition_email.SEND_INTERVAL_S >= 1, "Resend allows 2 requests a second, shared with sign-in emails"
    assert edition_email.MAX_SENDS_PER_TICK * edition_email.SEND_INTERVAL_S <= 150
