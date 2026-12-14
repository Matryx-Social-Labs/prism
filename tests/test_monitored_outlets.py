"""The monitored set: the denominator every story's outlet count is out of.

"2 outlets" has to read as "2 of the N outlets Prism reads", never as everyone who
covered the story (strategy report, 2026-09-24). Pinned: the set is the ENABLED
feeds only, counted by publisher; a feed is reachable only when it answered
recently; the public list carries nothing operational; and the extraction's tone
label never reaches a reader (founder D-a).
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import ASGITransport, AsyncClient

from common import outlets

NOW = datetime.now(UTC)


def _wm(status=200, ago=timedelta(minutes=4), error=None, ok=True):
    checked = (NOW - ago).isoformat()
    wm = {"rss_last_checked_at": checked, "rss_last_status": status, "rss_etag": "secret-etag"}
    if ok:
        wm["rss_last_success_at"] = checked
    if error:
        wm["rss_last_error"] = error
    return wm


ROWS = [
    {"slug": "thehindu", "name": "The Hindu", "source_type": "rss", "publisher": None, "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/feeder/default.rss", "state": None, "sector": None, "funding": None, "watermark": _wm()},
    {"slug": "thehindu_kerala", "name": "The Hindu — Kerala", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/kerala/feeder/default.rss", "state": "IN-KL", "sector": None, "funding": None, "watermark": _wm(ago=timedelta(minutes=9))},
    {"slug": "bbc_hindi", "name": "BBC News Hindi", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "hi", "url": "https://feeds.bbci.co.uk/hindi/rss.xml", "state": None, "sector": None, "funding": None, "watermark": _wm(status=304, ok=False)},
    {"slug": "bbc_tamil", "name": "BBC Tamil", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "ta", "url": "https://feeds.bbci.co.uk/tamil/rss.xml", "state": None, "sector": None, "funding": "public", "watermark": _wm(error="ConnectTimeout: boom")},
    {"slug": "rbi", "name": "Reserve Bank of India", "source_type": "rss", "publisher": None, "country": "IN", "language": "en", "url": "https://www.rbi.org.in/pressreleases_rss.xml", "state": None, "sector": "finance", "funding": "state", "watermark": _wm(ago=timedelta(hours=3))},
    {"slug": "prajavani", "name": "Prajavani", "source_type": "rss", "publisher": None, "country": "IN", "language": "kn", "url": "https://www.prajavani.net/feed", "state": "IN-KA", "sector": None, "funding": None, "watermark": None},
]


class _R:
    def __init__(self, rows): self.rows = rows
    def mappings(self): return self
    def all(self): return self.rows


class _S:
    def __init__(self): self.seen: list[tuple[str, dict]] = []
    async def execute(self, stmt, params=None, *a, **kw):
        self.seen.append((str(stmt), params or {}))
        return _R(ROWS if "FROM sources" in str(stmt) else [])


@pytest.fixture(autouse=True)
def _fresh_cache():
    outlets.reset_monitored_cache()
    yield
    outlets.reset_monitored_cache()


@pytest.mark.asyncio(loop_scope="session")
async def test_the_set_is_enabled_feeds_counted_by_publisher():
    db = _S()
    m = await outlets.monitored(db)
    # Disabled feeds are not monitored, whatever else the sources table holds.
    assert "WHERE enabled AND source_type = 'rss'" in db.seen[0][0]
    # The Hindu's two feeds are one masthead; BBC's two services are one.
    assert m.outlets == 4  # thehindu, bbc, rbi, prajavani
    assert len(m.feeds) == 6
    assert m.checked_at == ROWS[0]["watermark"]["rss_last_checked_at"]  # the most recent poll
    by = {f.slug: f for f in m.feeds}
    assert by["thehindu_kerala"].state == "IN-KL"
    assert by["rbi"].sector == "finance" and by["thehindu"].sector is None
    assert by["prajavani"].domain == "prajavani.net"  # from the row's url
    assert by["rbi"].official and not by["thehindu"].official


@pytest.mark.asyncio(loop_scope="session")
async def test_a_feed_is_reachable_only_when_it_answered_within_the_hour():
    by = {f.slug: f for f in (await outlets.monitored(_S())).feeds}
    assert by["thehindu"].reachable
    assert by["bbc_hindi"].reachable, "304 is 'nothing new', still an answer"
    assert by["bbc_hindi"].ok_at is None
    assert not by["bbc_tamil"].reachable, "the last poll failed"
    assert not by["rbi"].reachable, "three hours without a poll"
    assert not by["prajavani"].reachable, "never polled"


@pytest.mark.asyncio(loop_scope="session")
async def test_the_public_list_carries_nothing_operational():
    import api.routes.meta as meta
    from api.main import app

    async def fake_db():
        yield _S()

    app.dependency_overrides[meta.get_db] = fake_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            r = await c.get("/api/v1/sources")
    finally:
        app.dependency_overrides.pop(meta.get_db, None)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["outlets"] == 4
    text = r.text
    assert "boom" not in text and "secret-etag" not in text and "feeder" not in text
    assert set(body["feeds"][0]) == {"slug", "name", "publisher", "code", "origin", "language", "state", "sector", "domain", "official", "checked_at", "ok_at", "reachable"}


def test_no_tone_label_in_the_reader_payload():
    from api.schemas import PerspectiveOut, SourceRef

    assert "stance" not in SourceRef.model_fields
    assert "stance" not in PerspectiveOut.model_fields


class _ER:
    def __init__(self, sql, eid, rows): self.sql, self.eid, self.rows = sql, eid, rows
    def mappings(self): return self
    def scalars(self): return self
    def first(self):
        if "FROM events WHERE id" in self.sql:
            return {"id": self.eid, "title": "t", "headline_by": None, "summary": "s", "sector": None, "subsector": None,
                    "image_url": None, "regions": [], "occurred_at": None, "last_updated_at": NOW, "projection": {}}
        return None
    def all(self): return self.rows if "FROM sources WHERE enabled" in self.sql else []


async def _get_event(eid, rows, seen=None, headers=None):
    """GET /events/{eid} against a fake session whose sources table holds `rows`."""
    import api.routes.events as events
    from api.main import app

    class _ES:
        async def execute(self, stmt, params=None, *a, **kw):
            if seen is not None:
                seen.append(str(stmt))
            return _ER(str(stmt), eid, rows)

    async def fake_db():
        yield _ES()

    app.dependency_overrides[events.get_db] = fake_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            return await c.get(f"/api/v1/events/{eid}", headers=headers or {})
    finally:
        app.dependency_overrides.pop(events.get_db, None)


@pytest.mark.asyncio(loop_scope="session")
async def test_the_event_carries_the_denominator_and_no_stance():
    seen: list[str] = []
    r = await _get_event(uuid.uuid4(), ROWS, seen)
    assert r.status_code == 200, r.text
    assert r.json()["monitored_outlets"] == 4
    assert not any("'stance'" in sql for sql in seen), "the tone label is not even read"


@pytest.mark.asyncio(loop_scope="session")
async def test_the_record_etag_holds_when_the_collector_polls_again():
    """T-033-b: the collector's poll time rode in every record, so its ETag changed
    every five minutes and differed between API processes. The poll time lives on
    /sources; an unchanged record keeps its tag across a later poll."""
    eid = uuid.uuid4()
    first = await _get_event(eid, ROWS)
    outlets.reset_monitored_cache()
    later = [{**r, "watermark": _wm(ago=timedelta(0))} if r["watermark"] else r for r in ROWS]
    second = await _get_event(eid, later)
    assert first.status_code == second.status_code == 200, second.text
    assert first.headers["etag"] == second.headers["etag"]
    again = await _get_event(eid, later, headers={"If-None-Match": first.headers["etag"]})
    assert again.status_code == 304


async def test_against_the_table_a_paused_feed_is_not_monitored():
    from sqlalchemy import text
    from sqlalchemy.exc import SQLAlchemyError

    from common.db import session_scope

    on, off = f"t_mon_on_{uuid.uuid4().hex[:8]}", f"t_mon_off_{uuid.uuid4().hex[:8]}"
    try:
        async with session_scope() as s:
            for slug, enabled in ((on, True), (off, False)):
                await s.execute(
                    text("INSERT INTO sources (id, slug, name, source_type, url, enabled)"
                         " VALUES (gen_random_uuid(), :slug, :slug, 'rss', :url, :enabled)"),
                    {"slug": slug, "url": f"https://feed.example/{slug}.xml", "enabled": enabled},
                )
    except (SQLAlchemyError, OSError):
        pytest.skip("no database")
    try:
        async with session_scope() as s:
            slugs = {f.slug for f in (await outlets.monitored(s)).feeds}
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": [on, off]})
    assert on in slugs and off not in slugs
