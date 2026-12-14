"""The edition, scheduled and served (T-038 phase 2).

The worker writes it on its 10-minute tick once the IST hour has passed EDITION_HOUR
(PRISM_EDITION shadow or live); GET /api/v1/edition/{date}?lang= serves the stored
document only when live, and a 404 tells the client the hour it is written.
"""

import datetime as dt
import json
from contextlib import asynccontextmanager

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from structlog.testing import capture_logs

from api.main import app
from common import db
from common.config import get_settings
from common.db import session_scope
from correlation import edition
from correlation.edition import EDITION_HOUR

pytestmark = pytest.mark.asyncio(loop_scope="session")

# ── The worker's tick ───────────────────────────────────────────────────────

AFTER = dt.datetime(2026, 12, 14, EDITION_HOUR, 0, tzinfo=edition.IST)  # the hour itself, IST
BEFORE = AFTER - dt.timedelta(minutes=1)


def _recorder(monkeypatch, *, fails: bool = False) -> list:
    """write_editions and the session it runs in, recorded: (timeout, day, now) per write."""
    calls: list = []

    @asynccontextmanager
    async def scope(statement_timeout=None):
        calls.append(statement_timeout)
        yield None

    async def write(session, day, now):
        calls[-1] = (calls[-1], day, now)
        if fails:
            raise RuntimeError("boom")
        return 3

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(edition, "write_editions", write)
    return calls


@pytest.mark.parametrize("mode", ["shadow", "live"])
async def test_shadow_and_live_write_todays_ist_edition_once_the_hour_has_passed(monkeypatch, mode):
    # Arrange
    from worker import __main__ as worker_main

    calls = _recorder(monkeypatch)
    monkeypatch.setattr(get_settings(), "prism_edition", mode)
    now = AFTER.astimezone(dt.UTC)  # 00:30 UTC: the UTC date is the same, the hour is not

    # Act
    await worker_main._write_edition(now)

    # Assert
    assert calls == [("30s", dt.date(2026, 12, 14), now)]


async def test_late_evening_utc_is_already_the_next_ist_day(monkeypatch):
    # Arrange: 20:00 UTC on the 13th is 01:30 IST on the 14th, before the hour
    from worker import __main__ as worker_main

    calls = _recorder(monkeypatch)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")

    # Act
    await worker_main._write_edition(dt.datetime(2026, 12, 13, 20, 0, tzinfo=dt.UTC))
    await worker_main._write_edition(dt.datetime(2026, 12, 14, 18, 40, tzinfo=dt.UTC))  # 00:10 IST on the 15th

    # Assert
    assert calls == []


async def test_off_writes_nothing(monkeypatch):
    # Arrange
    from worker import __main__ as worker_main

    calls = _recorder(monkeypatch)
    monkeypatch.setattr(get_settings(), "prism_edition", "off")

    # Act
    await worker_main._write_edition(AFTER)

    # Assert
    assert calls == []


async def test_before_the_hour_nothing_is_written(monkeypatch):
    # Arrange
    from worker import __main__ as worker_main

    calls = _recorder(monkeypatch)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")

    # Act
    await worker_main._write_edition(BEFORE)

    # Assert
    assert calls == []


async def test_a_failed_write_is_logged_and_the_tick_carries_on(monkeypatch):
    # Arrange
    from worker import __main__ as worker_main

    _recorder(monkeypatch, fails=True)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")

    # Act: raising here would end the tick (and the test)
    with capture_logs() as logs:
        await worker_main._write_edition(AFTER)

    # Assert
    assert [x["event"] for x in logs] == ["edition_write_error"]
    assert logs[0]["day"] == "2026-12-14"


async def test_a_write_that_hangs_is_given_up_and_the_tick_carries_on(monkeypatch):
    # Arrange: the day's lock held elsewhere; the write never returns
    import asyncio

    from worker import __main__ as worker_main

    exited: list[bool] = []

    @asynccontextmanager
    async def scope(statement_timeout=None):
        try:
            yield None
        finally:
            exited.append(True)

    async def hang(session, day, now):
        await asyncio.Event().wait()

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(edition, "write_editions", hang)
    monkeypatch.setattr(worker_main, "EDITION_WRITE_TIMEOUT_S", 0.01)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")

    # Act: bounded here too, so a write that is never given up fails rather than hangs
    with capture_logs() as logs:
        await asyncio.wait_for(worker_main._write_edition(AFTER), 5)

    # Assert: the transaction's scope was left, and the timeout logged as an edition error
    assert exited == [True]
    assert [x["event"] for x in logs] == ["edition_write_error"]


async def test_a_tick_that_changed_nothing_logs_nothing(monkeypatch):
    # Arrange
    from worker import __main__ as worker_main

    @asynccontextmanager
    async def scope(statement_timeout=None):
        yield None

    async def unchanged(session, day, now):
        return 0

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(edition, "write_editions", unchanged)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")

    # Act
    with capture_logs() as logs:
        await worker_main._write_edition(AFTER)

    # Assert
    assert logs == []


async def test_the_trending_tick_writes_the_edition_after_its_other_work(monkeypatch):
    # Arrange: every other step of the tick stubbed and recorded; the edition's call ends the loop
    import asyncio

    from api.queries import stories as story_queries
    from correlation import stories
    from worker import __main__ as worker_main

    order: list[str] = []

    @asynccontextmanager
    async def scope(statement_timeout=None):
        yield None

    def step(name, result=None):
        async def run(session, **kwargs):
            order.append(name)
            return result
        return run

    async def sweep(session, *, apply):  # a second tick ends the loop, should the first not write the edition
        if "follows" in order:
            raise asyncio.CancelledError
        order.append("follows")
        return {}

    async def write(now):
        order.append("edition")
        raise asyncio.CancelledError

    monkeypatch.setattr(db, "session_scope", scope)
    monkeypatch.setattr(stories, "refresh_stories", step("stories"))
    monkeypatch.setattr(story_queries, "refresh_summaries", step("summaries"))
    monkeypatch.setattr(story_queries, "membership_drift", step("drift", (0, 0)))
    monkeypatch.setattr(stories, "sweep_follows", sweep)
    monkeypatch.setattr(worker_main, "_write_edition", write)
    monkeypatch.setattr(get_settings(), "prism_stories", "live")
    monkeypatch.setattr(worker_main, "TRENDING_INTERVAL_S", 0)

    # Act
    with pytest.raises(asyncio.CancelledError):
        await worker_main._trending_reconciler()

    # Assert
    assert order == ["stories", "summaries", "drift", "follows", "edition"]


# ── The public read ─────────────────────────────────────────────────────────

DAY = dt.date(2017, 6, 1)  # before any other test's rows
EMPTY_DAY = DAY + dt.timedelta(days=1)
PHASE_1_DAY = DAY + dt.timedelta(days=2)  # written before items carried a photo
DOC = {
    "date": DAY.isoformat(), "lang": "en", "version": 3, "updated_at": "2017-06-01T02:00:00+00:00",
    "outlets_read": 41,
    "items": [
        {"id": "00000000-0000-0000-0000-000000000001", "subject": "politics", "outlets": 4, "languages": 2,
         "latest_published_at": "2017-05-31T20:00:00+00:00",
         "headline": {"text": "Bridge opens", "lang": "en", "outlet": "Outlet a"},
         "quote": {"text": "We will open it", "lang": "en", "speaker": "Asha Rao", "role": None,
                   "outlet": "Outlet a", "published_at": "2017-05-31T19:00:00+00:00"},
         "story": {"slug": "bridge", "name": "The bridge", "developments": 5},
         "photo": {"url": "https://example.org/a.jpg", "credit": "Outlet a"}},
        {"id": "00000000-0000-0000-0000-000000000002", "subject": None, "outlets": 2, "languages": 1,
         "latest_published_at": None, "headline": None, "quote": None, "story": None, "photo": None},
    ],
}


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _store(day: dt.date, body: dict) -> None:
    async with session_scope() as s:
        await s.execute(text("INSERT INTO editions (date, lang, version, body) VALUES (:d, :l, :v, CAST(:b AS jsonb)) "
                             "ON CONFLICT (date, lang) DO UPDATE SET version = EXCLUDED.version, body = EXCLUDED.body"),
                        {"d": day, "l": body["lang"], "v": body["version"], "b": json.dumps(body)})


@pytest_asyncio.fixture(loop_scope="session")
async def stored():
    if not await _db_reachable():
        pytest.skip("no database")
    await _store(DAY, DOC)
    await _store(DAY, {**DOC, "lang": "hi"})
    await _store(EMPTY_DAY, {**DOC, "date": EMPTY_DAY.isoformat(), "items": []})
    await _store(PHASE_1_DAY, {**DOC, "date": PHASE_1_DAY.isoformat(),
                               "items": [{k: v for k, v in i.items() if k != "photo"} for i in DOC["items"]]})
    yield
    async with session_scope() as s:
        await s.execute(text("DELETE FROM editions WHERE date = ANY(CAST(:d AS date[]))"),
                        {"d": [DAY, EMPTY_DAY, PHASE_1_DAY]})


async def _get(path: str, **headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        return await c.get(path, headers=headers)


@pytest.fixture
def live(monkeypatch):
    monkeypatch.setattr(get_settings(), "prism_edition", "live")


async def test_live_serves_the_stored_document_exactly(stored, live):
    # Act
    r = await _get(f"/api/v1/edition/{DAY}?lang=en")

    # Assert
    assert r.status_code == 200
    assert r.json() == DOC
    assert r.headers["cache-control"] == "public, max-age=60, stale-while-revalidate=120"


async def test_the_language_defaults_to_english(stored, live):
    assert (await _get(f"/api/v1/edition/{DAY}")).json() == DOC


async def test_another_language_is_served_its_own_document(stored, live):
    # Act
    r = await _get(f"/api/v1/edition/{DAY}?lang=hi")

    # Assert
    assert r.status_code == 200
    assert r.json() == {**DOC, "lang": "hi"}


async def test_a_document_written_before_items_carried_a_photo_is_still_served(stored, live):
    # Act
    r = await _get(f"/api/v1/edition/{PHASE_1_DAY}")

    # Assert
    assert r.status_code == 200
    assert [i["photo"] for i in r.json()["items"]] == [None, None]


async def test_a_day_written_with_no_items_is_200(stored, live):
    # Act
    r = await _get(f"/api/v1/edition/{EMPTY_DAY}")

    # Assert
    assert r.status_code == 200
    assert r.json()["items"] == []


async def test_an_unwritten_edition_is_404_naming_the_hour_it_is_written(stored, live):
    # Act: a written day in a language not written, and a day never written
    other_lang = await _get(f"/api/v1/edition/{DAY}?lang=kn")
    unwritten = await _get(f"/api/v1/edition/{DAY - dt.timedelta(days=1)}")

    # Assert
    for r in (other_lang, unwritten):
        assert r.status_code == 404
        assert r.json()["error"]["details"]["edition_hour"] == EDITION_HOUR
        assert r.json()["error"]["details"]["timezone"] == "Asia/Kolkata"
        assert "cache-control" not in r.headers


@pytest.mark.parametrize("mode", ["off", "shadow"])
async def test_not_live_is_404_even_when_written(stored, monkeypatch, mode):
    # Arrange
    monkeypatch.setattr(get_settings(), "prism_edition", mode)

    # Act
    r = await _get(f"/api/v1/edition/{DAY}")

    # Assert
    assert r.status_code == 404
    assert r.json()["error"]["details"]["edition_hour"] == EDITION_HOUR


@pytest.mark.parametrize("path", [
    "/api/v1/edition/2017-02-30", "/api/v1/edition/today", "/api/v1/edition/20170601",
    "/api/v1/edition/2017-06-01T00:00:00", "/api/v1/edition/2017-06-01T00:00:00Z", "/api/v1/edition/1496275200",
    "/api/v1/edition/2017-6-1",
    f"/api/v1/edition/{DAY}?lang=xx", f"/api/v1/edition/{DAY}?lang=", f"/api/v1/edition/{DAY}?lang=EN",
])
async def test_a_date_that_is_not_one_or_an_unknown_language_is_422(live, path):
    assert (await _get(path)).status_code == 422


async def test_the_etag_holds_until_the_version_changes(stored, live):
    # Arrange
    path = f"/api/v1/edition/{DAY}"
    first, again = await _get(path), await _get(path)

    # Act
    held = await _get(path, **{"If-None-Match": first.headers["etag"]})
    await _store(DAY, {**DOC, "version": 4, "updated_at": "2017-06-01T02:10:00+00:00"})
    changed = await _get(path, **{"If-None-Match": first.headers["etag"]})

    # Assert
    assert first.headers["etag"] == again.headers["etag"]
    assert held.status_code == 304
    assert changed.status_code == 200 and changed.headers["etag"] != first.headers["etag"]
