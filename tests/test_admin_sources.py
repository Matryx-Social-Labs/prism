"""/admin/sources (T-015 phase 2): every source with 7 days of counters, and
the founder-only add and pause/resume.

Pinned: only a founder reads or writes; the counters are exact k of n over the
window and null where there is nothing to count; an add refuses anything the
worker must not fetch (non-http, loopback, private, link-local, metadata);
pausing needs a reason; every write is audited; and a pause or an add is not
hidden by common/outlets' per-process caches.
"""

import json
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from common import auth, outlets, spend
from common.config import get_settings
from common.db import session_scope
from common.stream import get_redis
from tests.test_pipeline_recovery import fresh_redis  # noqa: F401 — a client on this test's loop

pytestmark = pytest.mark.asyncio(loop_scope="session")

LIST, ADD = "/api/v1/admin/sources", "/api/v1/admin/sources"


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
            "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
            "VALUES (:i, :r, 'body', :t, :w)"
        ),
        {"i": aid, "r": rid, "t": tier, "w": words},
    )
    if match:
        await s.execute(
            text(
                "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) VALUES (:i, :e, :a, :m, false)"
            ),
            {"i": uuid.uuid4(), "e": event, "a": aid, "m": match},
        )


async def test_sources_are_a_founders_alone_counted_exactly_and_audited(monkeypatch, fresh_redis):  # noqa: F811
    if not await _db_reachable():
        pytest.skip("no database")
    if not await _redis_up():
        pytest.skip("no redis")
    tag = uuid.uuid4().hex[:8]
    a, b, c, d = f"t_a_{tag}", f"t_b_{tag}", f"t_c_{tag}", f"t_d_{tag}"
    founder, reader, event = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    founder_email = f"founder-{tag}@example.test"
    monkeypatch.setattr(get_settings(), "prism_admin_emails", founder_email)
    now = datetime.now(UTC)
    a_id, b_id, d_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    a_url = f"https://93.184.215.14/a-{tag}.xml"
    wm = {
        "rss_last_checked_at": now.isoformat(),
        "rss_last_success_at": (now - timedelta(hours=1)).isoformat(),
        "rss_fail_count": 2,
    }
    async with session_scope() as s:
        for uid, who in ((founder, "founder"), (reader, "reader")):
            await s.execute(
                text(
                    "INSERT INTO users (id, email, profession, languages) VALUES (:i, :e, 'journalist', ARRAY['en'])"
                ),
                {"i": uid, "e": f"{who}-{tag}@example.test"},
            )
        for sid, slug, url in ((a_id, a, a_url), (b_id, b, f"https://93.184.215.14/b-{tag}.xml")):
            await s.execute(
                text(
                    "INSERT INTO sources (id, slug, name, source_type, country, language, url, enabled, watermark) "
                    "VALUES (:i, :s, :s, 'rss', 'IN', 'en', :u, true, CAST(:w AS jsonb))"
                ),
                {"i": sid, "s": slug, "u": url, "w": json.dumps(wm if slug == a else {})},
            )
        # A row with no feed address (the CVE rows): off, and it cannot be resumed.
        await s.execute(
            text(
                "INSERT INTO sources (id, slug, name, source_type) VALUES (:i, :s, :s, 'cve_feed')"
            ),
            {"i": d_id, "s": d},
        )
        await _item(s, d_id, 1, "pending", now)  # fetched, not yet gated or extracted
        await s.execute(
            text("INSERT INTO events (id, title) VALUES (:i, 'Sources test')"), {"i": event}
        )
        await _item(s, a_id, 1, "relevant", now, "direct", 100, "embedding", event)  # attached
        await _item(
            s, a_id, 2, "relevant", now, "body", 40, "new_event", event
        )  # snippet, a new event
        await _item(s, a_id, 3, "rejected", now)
        await _item(s, a_id, 4, "duplicate", now, "duplicate_url", 500)  # not an article of its own
        await _item(s, a_id, 5, "pending", now - timedelta(days=1))
        await _item(
            s, a_id, 6, "relevant", now - timedelta(days=10), "direct", 9000, "embedding", event
        )  # outside
        fb = await auth.create_session(s, founder)
        rb = await auth.create_session(s, reader)
    await spend.record("gate-classify", "jev", cost=0.003, source=a)
    h = {"Authorization": f"Bearer {fb}"}
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as cl:
            for method, path, body in (
                ("GET", LIST, None),
                ("POST", ADD, {}),
                ("POST", _enabled(a), {"enabled": False, "reason": "x"}),
            ):
                assert (await cl.request(method, path, json=body)).status_code == 401
                assert (
                    await cl.request(
                        method, path, json=body, headers={"Authorization": f"Bearer {rb}"}
                    )
                ).status_code == 403

            r = await cl.get(f"{LIST}?days=7", headers=h)
            assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
            body = r.json()
            rows = {x["slug"]: x for x in body["sources"]}
            ra, rb_ = rows[a], rows[b]
            assert ra["fetched"] == 5
            assert ra["rejected"] == {"k": 1, "n": 3}
            assert ra["duplicate"] == {"k": 1, "n": 5}
            assert ra["snippet"] == {"k": 1, "n": 2}
            assert ra["median_words"] == {"value": 70, "n": 2}
            assert ra["attached"] == {"k": 1, "n": 2}
            assert ra["cost_usd"] == pytest.approx(0.003)
            assert (ra["checked_at"], ra["fail_count"]) == (wm["rss_last_checked_at"], 2)
            today = now.date()
            assert [d["day"] for d in ra["fetched_by_day"]] == [
                (today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)
            ]
            assert [d["fetched"] for d in ra["fetched_by_day"]][-2:] == [1, 4]
            # A source with nothing in the window: nothing to divide, so nothing is printed.
            assert rb_["fetched"] == 0
            assert all(
                rb_[k] is None
                for k in ("rejected", "duplicate", "snippet", "median_words", "attached")
            )
            assert rb_["cost_usd"] == 0, (
                "today's attribution is recorded, and b had no attributed call"
            )
            assert body["cost_recorded_days"] >= 1
            # Items, but none gated, extracted or placed yet: those shares have no n, so no value.
            rd = rows[d]
            assert (rd["fetched"], rd["duplicate"]) == (1, {"k": 0, "n": 1})
            assert all(rd[k] is None for k in ("rejected", "snippet", "median_words", "attached"))

            # Redis away: the counters still print, the cost reads as unknown, never $0.
            async def redis_down(*_a, **_k):
                raise ConnectionError("redis is away")

            with monkeypatch.context() as m:
                m.setattr(spend, "by_source", redis_down)
                r = await cl.get(LIST, headers=h)
            assert r.status_code == 200
            down = {x["slug"]: x for x in r.json()["sources"]}[a]
            assert (down["fetched"], down["cost_usd"]) == (5, None)

            # The add: anything the worker must not fetch is refused before a row exists.
            good = {
                "slug": c,
                "name": "Test Times",
                "url": f"https://93.184.215.14/c-{tag}.xml",
                "country": "IN",
                "language": "en",
                "state": "IN-KA",
            }
            for bad in (
                "ftp://93.184.215.14/feed",
                "http://127.0.0.1/feed",
                "http://10.1.2.3/feed",
                "http://localhost/feed",
                "http://169.254.169.254/latest/meta-data",
            ):
                assert (
                    await cl.post(ADD, json={**good, "url": bad}, headers=h)
                ).status_code == 422, bad
            for field, value in (
                ("slug", "Bad-Slug"),
                ("language", "xx"),
                ("country", "India"),
                ("state", "KA"),
            ):
                assert (
                    await cl.post(ADD, json={**good, field: value}, headers=h)
                ).status_code == 422, field
            assert (await cl.post(ADD, json={**good, "slug": a}, headers=h)).status_code == 409
            assert (await cl.post(ADD, json={**good, "url": a_url}, headers=h)).status_code == 409

            outlets.reset_cache()
            assert c not in await _registry()
            r = await cl.post(ADD, json=good, headers=h)
            assert r.status_code == 200, r.text
            assert c in await _registry(), "the outlet registry cache hid the added source"

            # Pausing needs a reason; it is shown again when someone resumes.
            outlets.reset_monitored_cache()
            assert a in await _monitored()
            for reason in (None, "  "):
                assert (
                    await cl.post(_enabled(a), json={"enabled": False, "reason": reason}, headers=h)
                ).status_code == 422
            assert (
                await cl.post(_enabled(f"t_none_{tag}"), json={"enabled": True}, headers=h)
            ).status_code == 404
            assert (
                await cl.post(_enabled(d), json={"enabled": True}, headers=h)
            ).status_code == 422, "no url to collect"
            r = await cl.post(
                _enabled(a),
                json={"enabled": False, "reason": "publisher asked us to stop"},
                headers=h,
            )
            assert r.status_code == 200
            assert a not in await _monitored(), "the monitored cache still counts a paused source"
            r = await cl.post(_enabled(a), json={"enabled": True}, headers=h)
            assert r.status_code == 200
        async with session_scope() as s:
            added = (
                await s.execute(
                    text(
                        "SELECT enabled, source_type, url, state, sector FROM sources WHERE slug = :s"
                    ),
                    {"s": c},
                )
            ).one()
            assert tuple(added) == (True, "rss", good["url"], "IN-KA", None)
            paused = (
                await s.execute(
                    text("SELECT enabled, paused_reason FROM sources WHERE slug = :s"), {"s": a}
                )
            ).one()
            assert tuple(paused) == (True, None)
            log = (
                await s.execute(
                    text(
                        "SELECT action, target, detail FROM admin_audit WHERE actor = :a ORDER BY id"
                    ),
                    {"a": founder_email},
                )
            ).all()
            assert [(x, t) for x, t, _ in log] == [
                ("source.add", c),
                ("source.pause", a),
                ("source.resume", a),
            ]
            assert log[1][2]["reason"] == "publisher asked us to stop"
            assert log[2][2]["was"] == "publisher asked us to stop"
    finally:
        await get_redis().hdel(spend._source_key(now.date()), a)
        async with session_scope() as s:
            ids = [a_id, b_id, d_id]
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = :e"), {"e": event})
            await s.execute(
                text(
                    "DELETE FROM articles WHERE raw_item_id IN (SELECT id FROM raw_items WHERE source_id = ANY(:s))"
                ),
                {"s": ids},
            )
            await s.execute(text("DELETE FROM raw_items WHERE source_id = ANY(:s)"), {"s": ids})
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": event})
            await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [a, b, c, d]})
            await s.execute(text("DELETE FROM admin_audit WHERE actor = :a"), {"a": founder_email})
            await s.execute(
                text("DELETE FROM sessions WHERE user_id = ANY(:u)"), {"u": [founder, reader]}
            )
            await s.execute(text("DELETE FROM users WHERE id = ANY(:u)"), {"u": [founder, reader]})
        outlets.reset_cache()
        outlets.reset_monitored_cache()


async def _registry() -> set[str]:
    async with session_scope() as s:
        return set(await outlets.registry(s))


async def _monitored() -> set[str]:
    async with session_scope() as s:
        return {f.slug for f in (await outlets.monitored(s)).feeds}
