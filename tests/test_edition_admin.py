"""A founder's preview, pin and remove of a day's edition (T-038 phase 3, api/routes/edition.admin).

The preview is what the next write would store, whatever PRISM_EDITION says; a pin or a
remove is audited, and rewrites that day's stored edition at once when there is one."""

import datetime as dt
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

from common.config import get_settings
from common.db import session_scope
from common.languages import LANGUAGES
from correlation import edition
from correlation.edition import EDITION_HOUR, EDITION_MAX
from tests.test_edition import World, _db_reachable
from tests.test_share_links import _cleanup, _client, _founder

pytestmark = pytest.mark.asyncio(loop_scope="session")

DAY = dt.date(2018, 5, 2)  # before any other test's records
START, _ = edition.window(DAY)
BASE = f"/api/v1/admin/edition/{DAY}"


@pytest_asyncio.fixture(loop_scope="session")
async def founder(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    h, reader, users = await _founder(tag, monkeypatch)
    w = World()
    w.days.append(DAY)
    yield h, reader, f"founder-{tag}@example.test", w
    await w.cleanup()
    await _cleanup(tag, users)


async def _day(w: World) -> tuple[list[str], str]:
    """Nine records of two outlets, no subject, ranked newest first; and one of a single outlet."""
    async with session_scope() as s:
        two = [await w.source(s, "a", "en"), await w.source(s, "b", "hi")]
        rows = [await w.record(s, START + dt.timedelta(hours=h), two, title=f"R{h}", subject=None) for h in range(9)]
        single = await w.record(s, START + dt.timedelta(hours=20), two[:1], subject=None)
    return rows[::-1], single


async def _versions() -> dict[str, int]:
    async with session_scope() as s:
        return dict((await s.execute(text("SELECT lang, version FROM editions WHERE date = :d"), {"d": DAY})).all())


async def test_only_a_founder_previews_pins_or_removes(founder):
    h, reader, _, _ = founder
    path = f"{BASE}/overrides/{uuid.uuid4()}"
    async with _client() as c:
        for method, url, js in (("GET", BASE, None), ("PUT", path, {"action": "pin"}), ("DELETE", path, None)):
            assert (await c.request(method, url, json=js)).status_code == 401
            assert (await c.request(method, url, json=js, headers=reader)).status_code == 403


@pytest.mark.parametrize(("method", "url", "js"), [
    ("GET", "/api/v1/admin/edition/2018-02-30", None),
    ("GET", "/api/v1/admin/edition/today", None),
    ("GET", f"{BASE}?lang=xx", None),
    ("PUT", "/api/v1/admin/edition/2018-5-2/overrides/00000000-0000-0000-0000-000000000001", {"action": "pin"}),
    ("PUT", f"{BASE}/overrides/not-a-uuid", {"action": "pin"}),
    ("PUT", f"{BASE}/overrides/00000000-0000-0000-0000-000000000001", {"action": "promote"}),
    ("PUT", f"{BASE}/overrides/00000000-0000-0000-0000-000000000001", {}),
    ("DELETE", f"{BASE}/overrides/not-a-uuid", None),
])
async def test_a_bad_date_record_language_or_action_is_422(founder, method, url, js):
    async with _client() as c:
        assert (await c.request(method, url, json=js, headers=founder[0])).status_code == 422


async def test_the_preview_is_the_next_write_whatever_the_switch_says(founder, monkeypatch):
    # Arrange
    h, _, _, w = founder
    ranked, _ = await _day(w)
    monkeypatch.setattr(get_settings(), "prism_edition", "off")

    # Act
    async with _client() as c:
        r = await c.get(f"{BASE}?lang=hi", headers=h)

    # Assert
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
    doc = r.json()
    assert (doc["date"], doc["lang"], doc["switch"], doc["edition_hour"]) == (DAY.isoformat(), "hi", "off", EDITION_HOUR)
    assert [i["id"] for i in doc["items"]] == ranked[:EDITION_MAX]
    assert not any(i["pinned"] for i in doc["items"])
    assert [(x["id"], x["title"], x["outlets"], x["languages"]) for x in doc["runners_up"]] == [
        (ranked[7], "R1", 2, 2), (ranked[8], "R0", 2, 2)]
    assert (doc["stored"], doc["overrides"]) == (None, [])


async def test_a_pin_leads_a_remove_drops_and_a_clear_restores_audited_and_rewritten(founder):
    # Arrange
    h, _, actor, w = founder
    ranked, single = await _day(w)
    lowest, best = ranked[-1], ranked[0]

    async with _client() as c:
        async def put(eid, action):
            return await c.put(f"{BASE}/overrides/{eid}", json={"action": action}, headers=h)

        async def preview():
            return (await c.get(BASE, headers=h)).json()

        # Not a record this day's edition can hold
        assert (await put(single, "pin")).status_code == 404
        assert (await put(uuid.uuid4(), "pin")).status_code == 404
        assert (await c.delete(f"{BASE}/overrides/{best}", headers=h)).status_code == 404

        # A pin leads; nothing is stored, so nothing is written
        r = await put(lowest, "pin")
        assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
        assert r.json() == {"date": DAY.isoformat(), "event_id": lowest, "action": "pin", "rewritten": 0}
        doc = await preview()
        assert [i["id"] for i in doc["items"]] == [lowest, *ranked[: EDITION_MAX - 1]]
        assert [i["pinned"] for i in doc["items"]] == [True] + [False] * (EDITION_MAX - 1)
        assert await _versions() == {}
        assert (await put(best, "pin")).json()["rewritten"] == 0  # then removed below: the record keeps one row

        # With the day stored, a remove rewrites it in the same request
        async with session_scope() as s:
            await edition.write_editions(s, DAY, dt.datetime.now(dt.UTC))
        assert set((await _versions()).values()) == {1}
        assert (await put(best, "remove")).json()["rewritten"] == len(LANGUAGES)
        assert set((await _versions()).values()) == {2}
        doc = await preview()
        assert best not in [i["id"] for i in doc["items"] + doc["runners_up"]]
        assert [(o["event_id"], o["action"], o["actor"], o["title"]) for o in doc["overrides"]] == [
            (lowest, "pin", actor, "R0"), (best, "remove", actor, "R8")]
        assert doc["stored"]["version"] == 2
        async with session_scope() as s:
            assert best not in [i["id"] for i in (await edition.read_edition(s, DAY, "en"))["items"]]

        # A clear restores it, and rewrites again
        r = await c.delete(f"{BASE}/overrides/{best}", headers=h)
        assert r.json() == {"date": DAY.isoformat(), "event_id": best, "action": None, "rewritten": len(LANGUAGES)}
        assert best in [i["id"] for i in (await preview())["items"]]
        assert set((await _versions()).values()) == {3}

    async with session_scope() as s:
        audited = (await s.execute(text("SELECT action, target, detail FROM admin_audit WHERE actor = :a ORDER BY id"),
                                   {"a": actor})).all()
    assert [tuple(a) for a in audited] == [
        ("edition.pin", f"{DAY}/{lowest}", {}), ("edition.pin", f"{DAY}/{best}", {}),
        ("edition.remove", f"{DAY}/{best}", {}), ("edition.clear", f"{DAY}/{best}", {"was": "remove"})]
