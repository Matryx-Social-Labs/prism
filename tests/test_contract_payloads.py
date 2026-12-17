"""The typed record serves the stored projection unchanged (T-030 phase 2).

`EventDetail.projection` and `BriefResponse.facts` were `dict` (openapi-typescript
prints `unknown`). Typing them must not change a byte of meaning: a key the
writer left out stays out (not null), and every filled branch comes back as stored.
Since T-033 the record holds back the paid lenses for everyone (Plus included); the
brief serves their facts, also as stored.
"""

import ast
import datetime as dt
import json
import re
import uuid
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from api.main import app
from common import auth
from common.db import session_scope
from common.lenses import PAID_LENS_FIELDS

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
# Production shape (correlation/consumer.py and correlation/briefs.py): all 15
# keys, every optional branch filled.
PROJECTION = {
    "coverage": {"origins": {"IN": 3, "GB": 1}, "unknown": 1, "single_origin": False},
    "source_count": 4,
    "independent_count": 3,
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
    "analysed_members": 4,
    "lens_cites": {
        "reader": [{"text": "The reader read.", "cites": [str(uuid.UUID(int=1))], "method": "single", "supported": True}],
        "cyber": [{"text": "The cyber read.", "cites": [str(uuid.UUID(int=2))], "method": "single", "supported": False}],
    },
}
# Stored, never served: the account count waits for its held-out read (T-014 phase 3).
NOT_SERVED = {"independent_count"}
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
    try:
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
    finally:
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


def _public(stored: dict) -> dict:
    """The stored projection as the record serves it: paid facts null, lens prose the Reader's only."""
    out = {k: v for k, v in stored.items() if k not in NOT_SERVED}
    out |= {k: None for k in PAID_LENS_FIELDS.values() if k in stored}
    for k in ("lens_briefs", "lens_points", "lens_cites"):
        if k in stored:
            out[k] = {"reader": stored[k]["reader"]} if "reader" in stored[k] else {}
    return out


async def test_the_record_serves_the_stored_projection_with_paid_lenses_held_back(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['full']}", token)
    assert body["projection"] == _public(PROJECTION)
    assert NOT_SERVED <= set(PROJECTION) and not NOT_SERVED & set(body["projection"]), "served before phase 3"


async def test_a_key_the_writer_left_out_stays_out(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['sparse']}", token)
    assert body["projection"] == _public(SPARSE)  # not null-filled at the top; inside cyber: the brief test below


@pytest.mark.parametrize(("lens", "facts"), [("cyber", CYBER), ("markets", FINANCE)])
async def test_the_brief_serves_its_lens_facts_as_stored(world, lens, facts):
    events, token = world
    body = await _get(f"/api/v1/events/{events['full']}/brief?lens={lens}&generate=false", token)
    assert body["facts"] == facts


async def test_the_brief_serves_a_sparse_lens_fact_without_nulls(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['sparse']}/brief?lens=cyber&generate=false", token)
    assert body["facts"] == SPARSE["cyber"]


def _writer_keys() -> set[str]:
    """The keys the projection writers store, read off their source (no database):
    the `computed` dict of the projection rebuild and the analysis marker's
    jsonb_build_object in correlation/consumer.py, and persist_briefs's jsonb_set
    paths in correlation/briefs.py (lens_briefs, lens_points, lens_cites)."""
    root = Path(__file__).parents[1] / "correlation"
    consumer, briefs = (root / "consumer.py").read_text(), (root / "briefs.py").read_text()
    computed = next(
        n.value for n in ast.walk(ast.parse(consumer))
        if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "computed" for t in n.targets)
    )
    sql = consumer + briefs
    return {k.value for k in computed.keys} | set(re.findall(r"jsonb_build_object\('(\w+)'", sql)) | set(
        re.findall(r"'\{(\w+)\}',", sql)
    )


async def test_the_projection_names_every_key_its_writers_store():
    """A key a writer adds that EventProjection does not name is dropped from the
    reply without a sound (`extra="allow"` would put additionalProperties in the
    contract). A writer elsewhere than the two files `_writer_keys` reads is not
    seen: add its key to PROJECTION and EventProjection by hand."""
    from api.schemas import EventProjection

    assert set(EventProjection.model_fields) | NOT_SERVED == _writer_keys() == set(PROJECTION)
    assert not NOT_SERVED & set(EventProjection.model_fields)


async def test_a_lens_that_is_not_served_is_still_a_422(world):
    events, token = world
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(f"/api/v1/events/{events['full']}/brief?lens=astrology&generate=false",
                        headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 422
    assert "not served" in r.text


async def test_a_lens_whose_facts_were_never_written_has_none(world):
    events, token = world
    body = await _get(f"/api/v1/events/{events['sparse']}/brief?lens=markets&generate=false", token)
    assert body["facts"] is None  # SPARSE stores finance as null


async def test_a_clip_word_that_cannot_be_typed_is_skipped_not_a_500():
    """ClipOut.words is (str, float, float); the stored words are JSON a
    transcriber wrote, so the producer drops what does not fit."""
    from api.queries.records import clip_words
    from api.schemas import ClipOut, ClipShow

    stored = [
        ["w", 0, 1],  # kept, as ["w", 0.0, 1.0]
        [2024, 1.0, 1.5],  # a number for the word
        ["a", 1.0, None],  # no end
        ["b", "x", 2.0],  # no start
        ["c", 1.0],  # short
        "d",  # not a list
        ["e", 9.0, 9.5],  # outside the clip
        ["f", "2", "2.5"],  # numeric strings are numbers
    ]
    clip = ClipOut(
        show=ClipShow(slug="s", name="n", publisher="p", art_url=None, site_url=None), episode_title="t", episode_url=None, audio_url="u",
        audio_duration_s=None, published_at="2026-12-01", start_s=0.0, end_s=5.0, text="t",
        words=clip_words(stored, 0.0, 5.0), score=1.0,
    )
    assert json.loads(clip.model_dump_json())["words"] == [["w", 0.0, 1.0], ["f", 2.0, 2.5]]
