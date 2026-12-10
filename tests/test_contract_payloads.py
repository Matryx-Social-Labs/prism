"""The typed record serves the stored projection unchanged (T-030 phase 2).

`EventDetail.projection` and `BriefResponse.facts` were `dict` (openapi-typescript
prints `unknown`). Typing them must not change a byte of meaning: a key the
writer left out stays out (not null), and every filled branch comes back as stored.
"""

import datetime as dt
import json
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from api.main import app
from common import auth
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")

LONG_AGO = dt.datetime.now(dt.UTC) - dt.timedelta(days=60)  # out of the feed's way (test_geo)

CYBER = {
    "cve_ids": ["CVE-2099-0001", "CVE-2099-0002"],
    "cvss": {"score": 9.8, "vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", "severity": "critical"},
    "affected": [{"vendor": "Acme", "product": "Gateway", "versions": "< 4.2"}, {"vendor": None, "product": "Agent", "versions": None}],
    "exploitation": {"known_exploited": True, "kev_listed": False, "poc_public": None},
    "weakness": ["CWE-787"],
    "remediation": {"fix_available": True, "action": "Upgrade to 4.2", "workaround": None},
    "control_mapping": [{"framework": "NIST_800-53", "control": "SI-2", "relevance": "patching"}],
}
FINANCE = {
    "tickers": ["RELIANCE", "TCS"],
    "sector": "banking",
    "catalyst": "rate_decision",
    "price_impact": {"direction": "down", "magnitude": "moderate", "confidence": 0.7},
}
# Production shape (correlation/consumer.py and correlation/briefs.py): all 13
# keys, every optional branch filled.
PROJECTION = {
    "coverage": {"origins": {"IN": 3, "GB": 1}, "unknown": 1, "single_origin": False},
    "source_count": 4,
    "role_interests": ["cyber", "markets"],
    "event_type": "data_breach",
    "cyber": CYBER,
    "source_slugs": ["zz_cp_a", "zz_cp_b"],
    "finance": FINANCE,
    "lens_briefs": {"reader": "The reader read.", "markets": "The markets read.", "cyber": "The cyber read."},
    "lens_points": {"reader": ["a point"], "markets": ["a markets point"], "cyber": ["a cyber point"]},
    "headlines": [
        {"lang": "en", "title": "Gateway breached", "source_slug": "zz_cp_a", "published_at": "2026-12-01T10:00:00+00:00"},
        {"lang": "hi", "title": "गेटवे में सेंध", "source_slug": "zz_cp_b", "published_at": None},
    ],
    "languages": ["en", "hi"],
    "latest_published_at": "2026-12-01T10:00:00+00:00",
    "lens_cites": {"reader": [{"text": "The reader read.", "cites": [str(uuid.UUID(int=1))], "method": "single", "supported": True}]},
}
# A projection the writers left half-built: most keys absent, and absent inside
# the lens facts too.
SPARSE = {"source_slugs": ["zz_cp_a"], "cyber": {"cve_ids": ["CVE-2099-0003"]}, "finance": None}


@pytest_asyncio.fixture(loop_scope="session")
async def world():
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no database")
    events = {"full": uuid.uuid4(), "sparse": uuid.uuid4()}
    uid = uuid.uuid4()
    async with session_scope() as s:
        for name, projection in (("full", PROJECTION), ("sparse", SPARSE)):
            await s.execute(
                text("INSERT INTO events (id, title, summary, sector, projection, last_updated_at) "
                     "VALUES (:i, 'Contract record', 's', 'technology', CAST(:p AS jsonb), :w)"),
                {"i": str(events[name]), "p": json.dumps(projection), "w": LONG_AGO},
            )
        await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"cp-{uid.hex[:8]}@t.test"})
        await s.execute(
            text("INSERT INTO subscriptions (id, user_id, provider, plan, status, price_paise, current_period_end) "
                 "VALUES (:i, :u, 'razorpay', 'plus_yearly', 'active', 149900, :e)"),
            {"i": uuid.uuid4(), "u": uid, "e": dt.datetime.now(dt.UTC) + dt.timedelta(days=300)},
        )
        token = await auth.create_session(s, uid)
    yield events, token
    async with session_scope() as s:
        for table in ("lens_unlocks", "usage_quota", "subscriptions", "sessions"):
            await s.execute(text(f"DELETE FROM {table} WHERE user_id = :u"), {"u": uid})
        await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": uid})
        await s.execute(text("DELETE FROM events WHERE id = ANY(:e)"), {"e": list(events.values())})


async def _get(path: str, token: str) -> dict:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(path, headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    return r.json()


async def test_a_plus_reader_gets_the_stored_projection_unchanged(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['full']}", token)
    assert body["projection"] == PROJECTION


async def test_a_key_the_writer_left_out_stays_out(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['sparse']}", token)
    assert body["projection"] == SPARSE  # not null-filled, at the top or inside cyber


@pytest.mark.parametrize(("lens", "facts"), [("cyber", CYBER), ("markets", FINANCE)])
async def test_the_brief_serves_its_lens_facts_as_stored(world, lens, facts):
    events, token = world
    body = await _get(f"/api/v1/events/{events['full']}/brief?lens={lens}&generate=false", token)
    assert body["facts"] == facts


async def test_the_brief_serves_a_sparse_lens_fact_without_nulls(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['sparse']}/brief?lens=cyber&generate=false", token)
    assert body["facts"] == SPARSE["cyber"]
