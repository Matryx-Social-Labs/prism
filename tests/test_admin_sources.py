"""/admin/sources (T-015 phase 2): every source with 7 days of counters, and
the founder-only add and pause/resume.

Pinned: only a founder reads or writes; the counters are exact k of n over the
window and null where there is nothing to count; a slow counters query or a
hung Redis still answers every row, so pause and resume stay usable; an add refuses anything the worker must not fetch and a lost
race is a 409; pausing needs a reason and a replaced reason stays in the audit;
an unpriced call attributes no cost; and a pause or an add is not hidden by
common/outlets' per-process caches.
"""

import asyncio
import json
import uuid
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from api.routes import admin as admin_routes
from common import auth, outlets, spend
from common.config import get_settings
from common.db import session_scope
from common.stream import get_redis
from ingestion import rss
from tests.test_pipeline_recovery import fresh_redis  # noqa: F401 — a client on this test's loop

pytestmark = pytest.mark.asyncio(loop_scope="session")

LIST = ADD = "/api/v1/admin/sources"


def _enabled(slug: str) -> str:
    return f"/api/v1/admin/sources/{slug}/enabled"


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _redis_up() -> bool:
    try:
        await get_redis().ping()
        return True
    except Exception:  # noqa: BLE001
        return False


async def _item(s, source_id, n, relevance, created, tier=None, words=0, match=None, event=None):
    rid = uuid.uuid4()
    await s.execute(
        text(
            "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance, created_at) "
            "VALUES (:i, :s, :x, 't', '{}'::jsonb, :r, :c)"
        ),
        {"i": rid, "s": source_id, "x": f"x{n}", "r": relevance, "c": created},
    )
    if tier is None:
        return
    aid = uuid.uuid4()
    await s.execute(
        text(
            "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) VALUES (:i, :r, 'body', :t, :w)"
        ),
        {"i": aid, "r": rid, "t": tier, "w": words},
    )
    if match:
        await s.execute(
            text(
                "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                "VALUES (:i, :e, :a, :m, false)"
            ),
            {"i": uuid.uuid4(), "e": event, "a": aid, "m": match},
        )


@pytest_asyncio.fixture(loop_scope="session")
async def world(monkeypatch, fresh_redis):  # noqa: F811
    """Three made-up sources and two accounts: t_a with items in and out of the
    window, t_b with none, t_d with no feed address and one pending item."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    w = SimpleNamespace(
        a=f"t_a_{tag}",
        b=f"t_b_{tag}",
        c=f"t_c_{tag}",
        d=f"t_d_{tag}",
        tag=tag,
        now=datetime.now(UTC),
        founder=uuid.uuid4(),
        reader=uuid.uuid4(),
        event=uuid.uuid4(),
        ids=[uuid.uuid4() for _ in range(3)],
        email=f"founder-{tag}@example.test",
    )
    w.a_url = f"https://93.184.215.14/a-{tag}.xml"
    w.wm = {
        "rss_last_checked_at": w.now.isoformat(),
        "rss_last_success_at": (w.now - timedelta(hours=1)).isoformat(),
        "rss_fail_count": 2,
    }
    monkeypatch.setattr(get_settings(), "prism_admin_emails", w.email)
    a_id, b_id, d_id = w.ids
    async with session_scope() as s:
        for uid, who in ((w.founder, "founder"), (w.reader, "reader")):
            await s.execute(
                text(
                    "INSERT INTO users (id, email, profession, languages) VALUES (:i, :e, 'journalist', ARRAY['en'])"
                ),
                {"i": uid, "e": f"{who}-{tag}@example.test"},
            )
        for sid, slug, url in (
            (a_id, w.a, w.a_url),
            (b_id, w.b, f"https://93.184.215.14/b-{tag}.xml"),
        ):
            await s.execute(
                text(
                    "INSERT INTO sources (id, slug, name, source_type, country, language, url, enabled, watermark) "
                    "VALUES (:i, :s, :s, 'rss', 'IN', 'en', :u, true, CAST(:w AS jsonb))"
                ),
                {"i": sid, "s": slug, "u": url, "w": json.dumps(w.wm if slug == w.a else {})},
            )
        # A row with no feed address (the CVE rows): off, and it cannot be resumed.
        await s.execute(
            text(
                "INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'cve_feed')"
            ),
            {"i": d_id, "s": w.d},
        )
        await s.execute(
            text("INSERT INTO events (id, title) VALUES (:i, 'Sources test')"), {"i": w.event}
        )
        now = w.now
        await _item(s, a_id, 1, "relevant", now, "direct", 100, "embedding", w.event)  # attached
        await _item(
            s, a_id, 2, "relevant", now, "body", 40, "new_event", w.event
        )  # snippet, a new event
        await _item(s, a_id, 3, "rejected", now)
        # Another feed's copy: not an article of its own, so outside snippet, median AND attach.
        await _item(s, a_id, 4, "duplicate", now, "duplicate_url", 500, "embedding", w.event)
        await _item(s, a_id, 5, "pending", now - timedelta(days=1))
        await _item(
            s, a_id, 6, "relevant", now - timedelta(days=10), "direct", 9000, "embedding", w.event
        )  # outside
        await _item(s, d_id, 1, "pending", now)  # fetched, not yet gated or extracted
        w.h = {"Authorization": f"Bearer {await auth.create_session(s, w.founder)}"}
        w.rh = {"Authorization": f"Bearer {await auth.create_session(s, w.reader)}"}
    w.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://t")
    try:
        yield w
    finally:
        await w.client.aclose()
        async with session_scope() as s:
            await s.execute(
                text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": w.event}
            )
            await s.execute(
                text(
                    "DELETE FROM articles WHERE raw_item_id IN (SELECT id FROM raw_items WHERE source_id = ANY(:s))"
                ),
                {"s": w.ids},
            )
            await s.execute(text("DELETE FROM raw_items WHERE source_id = ANY(:s)"), {"s": w.ids})
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": w.event})
            await s.execute(
                text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [w.a, w.b, w.c, w.d]}
            )
            await s.execute(text("DELETE FROM admin_audit WHERE actor = :a"), {"a": w.email})
            await s.execute(
                text("DELETE FROM sessions WHERE user_id = ANY(:u)"), {"u": [w.founder, w.reader]}
            )
            await s.execute(
                text("DELETE FROM users WHERE id = ANY(:u)"), {"u": [w.founder, w.reader]}
            )
        outlets.reset_cache()
        outlets.reset_monitored_cache()


async def _rows(w) -> dict:
    r = await w.client.get(f"{LIST}?days=7", headers=w.h)
    assert r.status_code == 200, r.text
    return {x["slug"]: x for x in r.json()["sources"]}


async def _watermark(slug: str) -> dict:
    async with session_scope() as s:
        return (
            await s.execute(text("SELECT watermark FROM sources WHERE slug = :s"), {"s": slug})
        ).scalar() or {}


async def _audit(w) -> list:
    async with session_scope() as s:
        return (
            await s.execute(
                text("SELECT action, target, detail FROM admin_audit WHERE actor = :a ORDER BY id"),
                {"a": w.email},
            )
        ).all()


async def test_only_a_founder_reads_or_changes_sources(world):
    w = world
    for method, path, body in (
        ("GET", LIST, None),
        ("POST", ADD, {}),
        ("POST", _enabled(w.a), {"enabled": False, "reason": "x"}),
    ):
        assert (await w.client.request(method, path, json=body)).status_code == 401
        assert (await w.client.request(method, path, json=body, headers=w.rh)).status_code == 403
    r = await w.client.get(LIST, headers=w.h)
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"


async def test_the_counters_are_exact_k_of_n_and_null_where_nothing_was_counted(world):
    w = world
    rows = await _rows(w)
    a, b, d = rows[w.a], rows[w.b], rows[w.d]
    assert a["fetched"] == 5
    assert a["rejected"] == {"k": 1, "n": 3}
    assert a["duplicate"] == {"k": 1, "n": 5}
    assert a["snippet"] == {"k": 1, "n": 2}
    assert a["median_words"] == {"value": 70, "n": 2}
    assert a["attached"] == {"k": 1, "n": 2}
    assert (a["checked_at"], a["fail_count"]) == (w.wm["rss_last_checked_at"], 2)
    today = w.now.date()
    assert [x["day"] for x in a["fetched_by_day"]] == [
        (today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)
    ]
    assert [x["fetched"] for x in a["fetched_by_day"]][-2:] == [1, 4]
    # Nothing in the window: nothing to divide, so nothing is printed.
    assert b["fetched"] == 0
    assert all(
        b[k] is None for k in ("rejected", "duplicate", "snippet", "median_words", "attached")
    )
    # Items, but none gated, extracted or placed yet: those shares have no n.
    assert (d["fetched"], d["duplicate"]) == (1, {"k": 0, "n": 1})
    assert all(d[k] is None for k in ("rejected", "snippet", "median_words", "attached"))


async def test_a_slow_counters_query_still_lists_every_source_with_no_counters(world, monkeypatch):
    w = world
    monkeypatch.setattr(admin_routes, "COUNTERS_TIMEOUT", "50ms")
    monkeypatch.setattr(
        admin_routes,
        "_COUNTERS",
        text("SELECT pg_sleep(1) WHERE CAST(:since AS timestamptz) IS NOT NULL"),
    )
    r = await w.client.get(LIST, headers=w.h)
    # 200, not a 500: the cancel was confined to its savepoint, so the rows still read.
    assert r.status_code == 200, r.text
    assert r.json()["counters_unavailable"] is True
    a = {x["slug"]: x for x in r.json()["sources"]}[w.a]
    assert (a["enabled"], a["checked_at"], a["fail_count"]) == (
        True,
        w.wm["rss_last_checked_at"],
        2,
    )
    counters = (
        "fetched",
        "fetched_by_day",
        "rejected",
        "duplicate",
        "snippet",
        "median_words",
        "attached",
    )
    assert all(a[k] is None for k in counters)
    # The controls still work while the counters are away.
    assert (
        await w.client.post(_enabled(w.a), json={"enabled": False, "reason": "x"}, headers=w.h)
    ).status_code == 200


async def test_a_hung_redis_gives_no_cost_not_a_hung_page(world, monkeypatch):
    async def hang(*_a, **_k):
        await asyncio.sleep(3)
        return 1, {world.a: 9.0}  # what a page that waited would have printed

    monkeypatch.setattr(admin_routes, "COST_TIMEOUT_S", 0.05)
    monkeypatch.setattr(spend, "by_source", hang)
    rows = await _rows(world)
    assert (rows[world.a]["fetched"], rows[world.a]["cost_usd"]) == (5, None)


async def test_attributed_cost_is_absent_until_recorded_and_unknown_when_redis_is_away(
    world, monkeypatch
):
    w = world
    if not await _redis_up():
        pytest.skip("no redis")
    await spend.record("gate-classify", "jev", cost=0.003, source=w.a)
    try:
        r = await w.client.get(LIST, headers=w.h)
        rows = {x["slug"]: x for x in r.json()["sources"]}
        assert rows[w.a]["cost_usd"] == pytest.approx(0.003)
        assert rows[w.b]["cost_usd"] is None, "b had no attributed call: absent, never $0"
        assert r.json()["cost_recorded_days"] >= 1

        async def redis_down(*_a, **_k):
            raise ConnectionError("redis is away")

        monkeypatch.setattr(spend, "by_source", redis_down)
        down = await _rows(w)
        assert (down[w.a]["fetched"], down[w.a]["cost_usd"]) == (5, None)
    finally:
        await get_redis().hdel(spend._source_key(w.now.date()), w.a)


def _good(w) -> dict:
    return {
        "slug": w.c,
        "name": "Test Times",
        "url": f"https://93.184.215.14/c-{w.tag}.xml",
        "country": "IN",
        "language": "en",
        "state": "IN-KA",
    }


async def test_an_add_refuses_what_the_worker_must_not_fetch(world):
    w, good = world, _good(world)
    for bad in (
        "ftp://93.184.215.14/feed",
        "http://127.0.0.1/feed",
        "http://10.1.2.3/feed",
        "http://localhost/feed",
        "http://169.254.169.254/latest/meta-data",
        "http://93.184.215.14:99999/feed",
    ):
        assert (
            await w.client.post(ADD, json={**good, "url": bad}, headers=w.h)
        ).status_code == 422, bad
    for field, value in (
        ("slug", "Bad-Slug"),
        ("language", "xx"),
        ("country", "India"),
        ("state", "KA"),
    ):
        assert (
            await w.client.post(ADD, json={**good, field: value}, headers=w.h)
        ).status_code == 422, field
    r = await w.client.post(ADD, json={**good, "slug": w.a}, headers=w.h)
    assert (r.status_code, r.json()["detail"]) == (409, f"already a source: {w.a}")
    assert (await w.client.post(ADD, json={**good, "url": w.a_url}, headers=w.h)).status_code == 409
    assert await _audit(w) == [], "a refused add writes nothing"


async def test_an_add_that_loses_the_race_is_a_409_not_a_500(world, monkeypatch):
    w = world

    async def nobody(*_a, **_k):  # another founder added it between the check and the insert
        return None

    monkeypatch.setattr(admin_routes, "_taken", nobody)
    r = await w.client.post(ADD, json={**_good(w), "slug": w.a}, headers=w.h)
    assert (r.status_code, r.json()["detail"]) == (409, f"already a source: {w.a}")


async def test_a_good_add_is_audited_and_reaches_the_registry(world):
    w, good = world, _good(world)
    outlets.reset_cache()
    async with session_scope() as s:
        assert w.c not in await outlets.registry(s)
    r = await w.client.post(ADD, json=good, headers=w.h)
    assert r.status_code == 200, r.text
    async with session_scope() as s:
        assert w.c in await outlets.registry(s), "the outlet registry cache hid the added source"
        added = (
            await s.execute(
                text(
                    "SELECT enabled, source_type, url, state, sector FROM sources WHERE slug = :s"
                ),
                {"s": w.c},
            )
        ).one()
    assert tuple(added) == (True, "rss", good["url"], "IN-KA", None)
    assert [(x, t) for x, t, _ in await _audit(w)] == [("source.add", w.c)]


async def test_pausing_needs_a_reason_and_a_replaced_reason_stays_in_the_audit(world):
    w = world

    async def monitored() -> set[str]:
        async with session_scope() as s:
            return {f.slug for f in (await outlets.monitored(s)).feeds}

    outlets.reset_monitored_cache()
    assert w.a in await monitored()
    for reason in (None, "  "):
        assert (
            await w.client.post(
                _enabled(w.a), json={"enabled": False, "reason": reason}, headers=w.h
            )
        ).status_code == 422
    assert (
        await w.client.post(_enabled(f"t_none_{w.tag}"), json={"enabled": True}, headers=w.h)
    ).status_code == 404
    assert (
        await w.client.post(_enabled(w.d), json={"enabled": True}, headers=w.h)
    ).status_code == 422, "no url to collect"

    first, second = "publisher asked us to stop", "legal hold, ticket 12"
    assert (
        await w.client.post(_enabled(w.a), json={"enabled": False, "reason": first}, headers=w.h)
    ).status_code == 200
    assert w.a not in await monitored(), "the monitored cache still counts a paused source"
    assert (
        await w.client.post(_enabled(w.a), json={"enabled": False, "reason": second}, headers=w.h)
    ).status_code == 200
    # Paused after repeated refusals: the collector would let it rest for an hour more.
    async with session_scope() as s:
        await s.execute(
            text("UPDATE sources SET watermark = CAST(:w AS jsonb) WHERE slug = :s"),
            {
                "w": json.dumps(
                    {
                        **w.wm,
                        "rss_fail_count": 99,
                        "rss_last_checked_at": datetime.now(UTC).isoformat(),
                    }
                ),
                "s": w.a,
            },
        )
    assert rss._resting(await _watermark(w.a))
    assert (
        await w.client.post(_enabled(w.a), json={"enabled": True}, headers=w.h)
    ).status_code == 200
    async with session_scope() as s:
        row = (
            await s.execute(
                text("SELECT enabled, paused_reason FROM sources WHERE slug = :s"), {"s": w.a}
            )
        ).one()
    assert tuple(row) == (True, None)
    assert not rss._resting(await _watermark(w.a)), "a resumed source waits out its old refusals"
    log = await _audit(w)
    assert [(x, t) for x, t, _ in log] == [
        ("source.pause", w.a),
        ("source.pause", w.a),
        ("source.resume", w.a),
    ]
    assert (log[0][2]["reason"], log[0][2]["was"]) == (first, None)
    assert (log[1][2]["reason"], log[1][2]["was"]) == (second, first), (
        "a replaced reason must leave a trace"
    )
    assert log[2][2]["was"] == second
