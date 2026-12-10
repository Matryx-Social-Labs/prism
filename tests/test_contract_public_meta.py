"""The public meta replies are typed and unchanged (T-031 phase 1).

Regions, the sitemaps, the entity sitemap and the grievance form and report
returned bare dicts (openapi-typescript printed `unknown`). Their models must not
change a byte: each golden body below was captured from the untyped handlers
(2026-12-10) and is compared as served text, so key order, nulls, key presence
and number formats (`3.0`, not `3`) are all pinned. The database is a fake that
hands each query its rows, so a NULL the SQL could return is served on purpose.
/healthz is an ops probe: it answers as before and is left out of the schema.
"""

import datetime as dt
import json
import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from api import contract
from api.main import app
from api.routes import grievances as gr
from api.routes import meta
from common.db import get_db

WHEN = dt.datetime(2026, 12, 1, 10, 0, tzinfo=dt.UTC)
LATER = dt.datetime(2026, 12, 2, 4, 30, 15, 123456, tzinfo=dt.UTC)
ID_A, ID_B, ID_C = (uuid.UUID(int=n) for n in (1, 2, 3))


class _Rows:
    def __init__(self, rows):
        self.rows = rows

    def all(self):
        return self.rows

    def first(self):
        return self.rows[0] if self.rows else None

    def mappings(self):
        return self


class _Db:
    """Answers each `execute` with the next canned rows, in order; one query more than
    was canned is an error, not an empty answer."""

    def __init__(self, results):
        self.results = list(results)

    async def execute(self, *_args, **_kwargs):
        assert self.results, "the handler ran a query no canned result was given for"
        return _Rows(self.results.pop(0))

    async def commit(self):
        pass


@pytest.fixture
def rows():
    fakes: list[_Db] = []

    def serve(*results):
        fake = _Db(results)
        fakes.append(fake)
        app.dependency_overrides[get_db] = lambda: fake

    yield serve
    app.dependency_overrides.pop(get_db, None)
    assert [f.results for f in fakes] == [[] for _ in fakes], "every canned result is read by the handler"


async def _get(path: str, method: str = "GET", **kwargs):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        return await c.request(method, path, **kwargs)


def _served_exactly(response, golden) -> None:
    assert response.json() == golden
    assert response.text == json.dumps(golden, ensure_ascii=False, separators=(",", ":"))


async def test_regions(rows):
    r = await _get("/api/v1/regions")
    assert r.text.startswith(
        '{"country":"IN","states":[{"code":"IN-AP","name":"Andhra Pradesh","covered":true},'
        '{"code":"IN-AR","name":"Arunachal Pradesh","covered":false},'
    ), r.text[:200]
    assert len(r.json()["states"]) == 36


async def test_sitemap_record_months(rows):
    rows([("2026-12", 412, WHEN), ("2026-11", 7, None)])
    r = await _get("/api/v1/sitemap/records/months")
    _served_exactly(r, {"months": [
        {"month": "2026-12", "records": 412, "lastmod": "2026-12-01T10:00:00+00:00"},
        {"month": "2026-11", "records": 7, "lastmod": None},
    ]})


async def test_sitemap_records(rows):
    rows([(ID_A, LATER), (ID_B, None)])
    r = await _get("/api/v1/sitemap/records?month=2026-12")
    _served_exactly(r, {"records": [
        {"id": "00000000-0000-0000-0000-000000000001", "lastmod": "2026-12-02T04:30:15.123456+00:00"},
        {"id": "00000000-0000-0000-0000-000000000002", "lastmod": None},
    ]})


async def test_sitemap_stories(rows, monkeypatch):
    async def every(_db, candidates):
        return candidates

    monkeypatch.setattr(meta, "indexable_stories", every)
    rows([{"slug": "monsoon-session", "last_updated_at": WHEN}, {"slug": "rbi-rates", "last_updated_at": None}])
    r = await _get("/api/v1/sitemap/stories")
    _served_exactly(r, {"stories": [
        {"slug": "monsoon-session", "lastmod": "2026-12-01T10:00:00+00:00"},
        {"slug": "rbi-rates", "lastmod": None},
    ]})


def _two_outlets(monkeypatch):
    async def registry(_db):
        return {}

    monkeypatch.setattr(meta.outlets, "registry", registry)
    monkeypatch.setattr(meta, "record_indexable", lambda slugs, _reg: len(slugs) >= 2)


async def test_sitemap_news(rows, monkeypatch):
    _two_outlets(monkeypatch)
    rows([
        (ID_A, "ಬೆಂಗಳೂರು ಮೆಟ್ರೋ", LATER, ["a", "b"]),
        (ID_B, "One outlet only", WHEN, ["a"]),
        (ID_C, "Rates held", WHEN, ["a", "b", "c"]),
    ])
    r = await _get("/api/v1/sitemap/news")
    _served_exactly(r, {"records": [
        {"id": "00000000-0000-0000-0000-000000000001", "title": "ಬೆಂಗಳೂರು ಮೆಟ್ರೋ", "published_at": "2026-12-02T04:30:15.123456+00:00"},
        {"id": "00000000-0000-0000-0000-000000000003", "title": "Rates held", "published_at": "2026-12-01T10:00:00+00:00"},
    ]})


async def test_sitemap_atom(rows, monkeypatch):
    _two_outlets(monkeypatch)
    rows([
        {"id": ID_A, "title": "Rates held", "summary": "The bank held.", "slugs": ["a", "b"], "updated": LATER},
        {"id": ID_B, "title": "No summary", "summary": None, "slugs": ["a", "b"], "updated": WHEN},
        {"id": ID_C, "title": "Empty summary", "summary": "", "slugs": ["a", "b"], "updated": WHEN},
    ])
    r = await _get("/api/v1/sitemap/atom")
    _served_exactly(r, {"records": [
        {"id": "00000000-0000-0000-0000-000000000001", "title": "Rates held", "summary": "The bank held.",
         "updated": "2026-12-02T04:30:15.123456+00:00"},
        {"id": "00000000-0000-0000-0000-000000000002", "title": "No summary", "summary": None, "updated": "2026-12-01T10:00:00+00:00"},
        {"id": "00000000-0000-0000-0000-000000000003", "title": "Empty summary", "summary": None, "updated": "2026-12-01T10:00:00+00:00"},
    ]})


async def test_sitemap_entities(rows):
    rows([("narendra-modi", WHEN, 812), ("rbi", None, 4)])
    r = await _get("/api/v1/sitemap/entities")
    _served_exactly(r, {"entities": [
        {"slug": "narendra-modi", "last_updated_at": "2026-12-01T10:00:00+00:00", "record_count": 812},
        {"slug": "rbi", "last_updated_at": None, "record_count": 4},
    ]})


async def test_a_grievance_filed(rows, monkeypatch):
    async def no(*_a):
        return False

    async def yes(*_a):
        return True

    monkeypatch.setattr(gr, "_over_limit", no)
    monkeypatch.setattr(gr, "_may_email", yes)
    monkeypatch.setattr(gr, "_send", yes)
    # asyncpg hands back timestamptz in UTC, whatever the session's zone.
    filed = {"ref": "PG-20261201-7K3Q", "created_at": dt.datetime(2026, 12, 1, 10, 0, tzinfo=dt.UTC), "name": None,
             "email": "a@example.test", "category": "Something else", "subject_url": None,
             "body": "Something is wrong.", "status": "open", "acknowledged_at": None, "resolved_at": None, "outcome": None}
    rows([filed], [])
    r = await _get("/api/v1/grievances", "POST",
                   json={"email": "a@example.test", "category": "Something else", "body": "Something is wrong."})
    assert r.status_code == 201
    _served_exactly(r, {"ref": "PG-20261201-7K3Q", "acknowledged": True, "decide_by": "2026-12-16T10:00:00+00:00"})


async def test_the_grievance_report_with_and_without_a_median(rows, monkeypatch):
    monkeypatch.setattr(gr.usage, "today", lambda: dt.date(2026, 12, 10))
    counted = {"received": 3, "resolved": 1, "rejected": 1, "open": 1}
    rows([
        {"month": "2026-11", **counted, "median_days": 1.4567},
        {"month": "2026-10", **counted, "median_days": None},
        {"month": "2026-09", **counted, "median_days": 3.0},
    ])
    r = await _get("/api/v1/grievances/report")
    zero = {"received": 0, "resolved": 0, "rejected": 0, "open": 0, "median_days": None}
    _served_exactly(r, {"since": "2026-09-01", "decide_within_days": 15, "months": [
        {"month": "2026-12", **zero},
        {"month": "2026-11", **counted, "median_days": 1.5},
        {"month": "2026-10", **counted, "median_days": None},
        {"month": "2026-09", **counted, "median_days": 3.0},
    ]})


TYPED = (
    "meta_get_regions",
    "meta_sitemap_record_months",
    "meta_sitemap_records",
    "meta_sitemap_stories",
    "meta_sitemap_news",
    "meta_sitemap_atom",
    "entity_sitemap_entities",
    "grievances_file_grievance",
    "grievances_report",
)


@pytest.mark.parametrize("operation_id", TYPED)
def test_the_reply_is_typed_all_the_way_down(operation_id):
    schema = app.openapi()
    components = schema.get("components", {}).get("schemas", {})
    op = next(op for ops in schema["paths"].values() for op in ops.values() if op.get("operationId") == operation_id)
    replies = [(status, body["schema"]) for status, reply in op["responses"].items() if status.startswith("2")
               for media, body in reply.get("content", {}).items() if "json" in media]
    assert replies, "a JSON reply is declared"
    assert [(status, contract.loose(s, components)) for status, s in replies] == [(status, None) for status, _ in replies]


async def test_healthz_answers_as_before_and_is_not_published(rows, monkeypatch):
    async def backlog():
        return {"gate": 0}

    async def cached(_db, window_hours):
        return {"ok": True, "window_hours": window_hours}

    async def corpus(_db):
        return {"ok": True}

    monkeypatch.setattr(meta, "backlog", backlog)
    monkeypatch.setattr(meta.freshness, "cached", cached)
    monkeypatch.setattr(meta, "check_corpus_model", corpus)
    rows([])
    r = await _get("/healthz?freshness_window_hours=6")
    _served_exactly(r, {"status": "ok", "streams": {"gate": 0}, "freshness": {"ok": True, "window_hours": 6},
                        "embeddings": {"ok": True}})
    assert "/healthz" not in app.openapi()["paths"]
