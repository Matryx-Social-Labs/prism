"""Freshness telemetry must show real stage clocks without risking liveness."""

import json
from datetime import UTC, datetime
from unittest.mock import ANY

import pytest

from common.freshness import _NEWEST_OBSERVED_SQL, WINDOW_HOURS, pipeline_freshness

pytestmark = pytest.mark.asyncio


class FakeMappings:
    def __init__(self, row):
        self.row = row

    def one(self):
        return self.row


class FakeResult:
    def __init__(self, row):
        self.row = row

    def mappings(self):
        return FakeMappings(self.row)


class FakeSession:
    def __init__(self, row):
        self.row = row
        self.params = None

    async def execute(self, statement, params=None):
        if params is not None:
            self.params = params
        if isinstance(self.row, Exception):
            raise self.row
        return FakeResult(self.row)


async def test_reports_each_pipeline_clock_and_backlog_age():
    now = datetime(2026, 9, 17, 12, 0, tzinfo=UTC)
    row = {
        "observed_count": 100,
        "latest_observed_at": now,
        "publish_observe_samples": 90,
        "publish_observe_p50_s": 45.1236,
        "publish_observe_p95_s": 300,
        "classified_count": 80,
        "classification_pending": 20,
        "classify_samples": 75,
        "classify_p50_s": 5,
        "classify_p95_s": 30,
        "oldest_classification_pending_s": 600,
        "enrichment_eligible": 60,
        "enriched_count": 50,
        "enrichment_pending": 10,
        "enrich_samples": 45,
        "enrich_p50_s": 25,
        "enrich_p95_s": 120,
        "oldest_enrichment_pending_s": 240,
        "correlated_count": 48,
        "correlation_pending": 2,
        "latest_event_at": now,
        "correlate_samples": 48,
        "correlate_p50_s": 2,
        "correlate_p95_s": 9,
        "oldest_correlation_pending_s": 18,
        "observed_event_samples": 48,
        "observed_event_p50_s": 35,
        "observed_event_p95_s": 150,
        "story_visible_count": 47,
        "story_pending": 1,
        "story_samples": 47,
        "latest_story_at": now,
        "story_p50_s": 30,
        "story_p95_s": 800,
        "oldest_story_pending_s": 900,
        "observed_story_samples": 47,
        "observed_story_p50_s": 65,
        "observed_story_p95_s": 920,
        "published_event_p50_s": 90,
        "published_event_p95_s": 450,
        "published_event_samples": 44,
        "published_story_samples": 43,
        "published_story_p50_s": 130,
        "published_story_p95_s": 1100,
    }
    session = FakeSession(row)

    out = await pipeline_freshness(session)

    assert session.params == {"window_hours": WINDOW_HOURS}
    assert out["ok"] is True
    assert out["stalled"] is False
    assert out["newest_observed_at"] == "2026-09-17T12:00:00+00:00"
    assert out["observation"]["latest_at"] == "2026-09-17T12:00:00+00:00"
    assert out["observation"]["publish_to_observe"] == {
        "samples": 90,
        "p50_s": 45.124,
        "p95_s": 300.0,
    }
    assert out["classification"]["pending"] == 20
    assert out["classification"]["oldest_pending_s"] == 600.0
    assert out["classification"]["latency"]["samples"] == 75
    assert out["enrichment"]["completed"] == 50
    assert out["correlation"]["pending"] == 2
    assert out["story_visibility"]["pending"] == 1
    assert out["story_visibility"]["latency"]["p95_s"] == 800.0
    assert out["end_to_end"]["observe_to_event"]["p95_s"] == 150.0
    assert out["end_to_end"]["publish_to_event"]["samples"] == 44
    assert out["end_to_end"]["publish_to_story"]["samples"] == 43


async def test_accepts_a_bounded_clean_cohort_window():
    session = FakeSession({})

    out = await pipeline_freshness(session, window_hours=6)

    assert session.params == {"window_hours": 6}
    assert out["window_hours"] == 6


async def test_clamps_internal_window_callers_to_one_week():
    session = FakeSession({})

    low = await pipeline_freshness(session, window_hours=0)
    assert session.params == {"window_hours": 1}
    assert low["window_hours"] == 1

    high = await pipeline_freshness(session, window_hours=10_000)
    assert session.params == {"window_hours": 168}
    assert high["window_hours"] == 168


async def test_database_failure_is_unknown_not_a_health_failure():
    out = await pipeline_freshness(FakeSession(RuntimeError("old schema")))
    assert out == {"ok": None, "window_hours": WINDOW_HOURS, "error": "unavailable"}


async def test_a_window_that_observed_nothing_is_not_ok_and_says_since_when():
    """2026-09-29: `ok: true` beside `observation.count: 0` for a day while
    ingestion was paused. Nothing observed is a stall, not a fast pipeline."""
    newest = datetime(2026, 9, 28, 2, 10, tzinfo=UTC)
    out = await pipeline_freshness(FakeSession({"observed_count": 0, "newest_observed_at": newest}))
    assert out["ok"] is False
    assert out["stalled"] is True
    assert out["newest_observed_at"] == "2026-09-28T02:10:00+00:00"
    assert out["observation"] == {
        "count": 0,
        "latest_at": None,
        "publish_to_observe": {"samples": 0, "p50_s": None, "p95_s": None},
    }


async def test_a_stall_whose_newest_observation_cannot_be_read_is_still_a_stall():
    class NewestFails(FakeSession):
        async def execute(self, statement, params=None):
            if statement is _NEWEST_OBSERVED_SQL:
                raise RuntimeError("timeout")
            return await super().execute(statement, params)

    out = await pipeline_freshness(NewestFails({"observed_count": 0}))
    assert (out["ok"], out["stalled"], out["newest_observed_at"]) == (False, True, None)


async def test_healthz_stays_ok_on_a_stalled_pipeline(monkeypatch):
    """Liveness is the API's, not the collector's: a paused pipeline must not
    take the API out of Railway's rotation (api/routes/meta.healthz)."""
    from api.routes import meta

    async def nothing(*_args, **_kwargs):
        return {}

    monkeypatch.setattr(meta, "backlog", nothing)
    monkeypatch.setattr(meta, "check_corpus_model", nothing)
    out = await meta.healthz(db=FakeSession({"observed_count": 0}), freshness_window_hours=WINDOW_HOURS)
    assert out["status"] == "ok"
    assert (out["freshness"]["ok"], out["freshness"]["stalled"]) == (False, True)



class _PgError(Exception):
    def __init__(self, sqlstate):
        super().__init__(sqlstate)
        self.sqlstate = sqlstate


class _FreshnessFails(FakeSession):
    """SELECT 1 answers; the freshness query (the one with params) raises."""

    async def execute(self, statement, params=None):
        if params is not None:
            raise self.row
        return FakeResult({})


async def _healthz(db, monkeypatch):
    from api.routes import meta

    async def nothing(*_args, **_kwargs):
        return {}

    monkeypatch.setattr(meta, "backlog", nothing)
    monkeypatch.setattr(meta, "check_corpus_model", nothing)
    return await meta.healthz(db=db, freshness_window_hours=WINDOW_HOURS)


async def test_healthz_is_503_when_the_database_does_not_answer(monkeypatch):
    out = await _healthz(FakeSession(ConnectionRefusedError("no route")), monkeypatch)
    assert out.status_code == 503
    assert json.loads(out.body) == {"status": "error", "database": "unreachable"}


async def test_healthz_is_503_when_no_session_can_be_had(monkeypatch):
    """A pool timeout or a refused connection fails in the session dependency, before
    the route's own code: that too is the documented 503, never a bare 500."""
    from httpx import ASGITransport, AsyncClient

    from api.main import app
    from api.routes import meta

    async def refused():
        raise OSError("connection refused")
        yield  # an async generator, as get_db is

    monkeypatch.setattr(meta, "get_db", refused)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get("/healthz")
    assert (r.status_code, r.json()) == (503, {"status": "error", "database": "unreachable"})


@pytest.mark.parametrize(
    ("sqlstate", "fatal"),
    [
        ("53100", True),  # disk (/dev/shm) full: the 2026-10 outages, where SELECT 1 still passed
        ("08006", True),  # connection failure
        ("57014", False),  # statement timeout: slow, not down
        ("53300", False),  # too many connections: transient, likeliest mid-deploy
    ],
)
async def test_healthz_is_503_only_when_freshness_fails_because_the_database_is_down(sqlstate, fatal, monkeypatch):
    out = await _healthz(_FreshnessFails(_PgError(sqlstate)), monkeypatch)
    if fatal:
        assert out.status_code == 503
        out = json.loads(out.body)
    assert out["status"] == ("error" if fatal else "ok")
    # The flag is the route's to read, not the public body's.
    assert out["freshness"] == {"ok": None, "window_hours": WINDOW_HOURS, "error": "unavailable", "as_of": ANY}


async def test_a_database_down_freshness_answer_is_cached_only_briefly(monkeypatch):
    """Probes must not hammer a down database, nor read a recovered one as down for a minute."""
    import asyncio

    from common import freshness

    monkeypatch.setattr(freshness, "DB_DOWN_CACHE_S", 0.05)
    db = FakeSession(_PgError("53100"))
    assert (await freshness.cached(db))["database_failed"] is True
    db.row = {"observed_count": 0}
    assert (await freshness.cached(db))["database_failed"] is True  # cached: not re-run at once
    await asyncio.sleep(0.06)
    assert "database_failed" not in await freshness.cached(db)  # re-read after the short TTL
