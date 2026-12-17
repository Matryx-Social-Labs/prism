"""Where one search request's time goes: one `request_trace` log line per request (T-037-c phase 1).

Drives the real app against a live Postgres (skips without one)."""

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, SQLAlchemyError
from structlog.testing import capture_logs

from api import request_trace
from api.main import app
from api.routes import search as search_route
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest.fixture(autouse=True)
def _searches_uncounted():
    app.dependency_overrides[search_route._search_limit] = lambda: None  # no Redis, no shared allowance
    yield
    app.dependency_overrides.pop(search_route._search_limit, None)


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


def _client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://t")


def _traces(logs: list[dict]) -> list[dict]:
    return [line for line in logs if line["event"] == "request_trace"]


def _labels(trace: dict) -> list[str]:
    return [step.split(" @")[0] for step in trace["steps"]]


async def test_a_search_logs_one_line_of_every_checkout_statement_and_commit_in_order():
    if not await _db_reachable():
        pytest.skip("no database")
    with capture_logs() as logs:
        async with _client() as c:
            r = await c.get("/api/v1/search", params={"q": "zqxvq wplkw mrtnm", "partial": "true"})
    assert r.status_code == 200
    [trace] = _traces(logs)
    assert trace["method"] == "GET" and trace["path"] == "/api/v1/search" and trace["status"] == 200
    labels = _labels(trace)
    sql = [i for i, label in enumerate(labels) if label.startswith("sql ")]
    # the session is checked out (after its pre-ping), then get_db's limit is the first statement
    assert labels.index("checkout") < sql[0]
    assert labels[sql[0]].startswith("sql SET LOCAL statement_timeout")
    # the partial lookup's savepoint and its rollback, sent outside SQLAlchemy, are both there
    assert "sql SAVEPOINT under_limit" in labels
    assert "sql ROLLBACK TO SAVEPOINT under_limit; RELEASE SAVEPOINT under_limit" in labels
    # the dependency's commit and the checkin come inside the traced request, after every statement
    assert sql[-1] < labels.index("commit") < labels.index("checkin")
    assert {"searched", "items", "groups", "people", "response"} <= set(labels)
    assert trace["sql"] == len(sql) and 0 < trace["sql_ms"] <= trace["total_ms"]
    assert trace["checkouts"] == labels.count("checkout")


async def test_a_statement_the_limit_cancels_is_traced_as_failed():
    if not await _db_reachable():
        pytest.skip("no database")
    steps: list = []
    token = request_trace._steps.set(steps)
    try:
        async with session_scope() as s:
            await s.execute(text("SET LOCAL statement_timeout = '10ms'"))
            with pytest.raises(DBAPIError):
                await s.execute(text("SELECT pg_sleep(0.2)"))
    except DBAPIError:
        pass  # session_scope re-raises after its rollback
    finally:
        request_trace._steps.reset(token)
    failed = [label for label, began, _ in steps if label.startswith("sql! SELECT pg_sleep")]
    assert failed and all(began is not None for label, began, _ in steps if label.startswith("sql"))


async def test_a_search_that_fails_still_logs_its_line_with_the_500(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")

    async def broken(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(search_route, "search_rows", broken)
    with capture_logs() as logs:
        async with _client() as c:
            r = await c.get("/api/v1/search", params={"q": "zqxvq wplkw"})
    assert r.status_code == 500
    [trace] = _traces(logs)
    assert trace["status"] == 500 and "checkout" in _labels(trace)


async def test_other_routes_and_work_outside_a_request_are_not_traced():
    if not await _db_reachable():
        pytest.skip("no database")
    with capture_logs() as logs:
        async with _client() as c:
            assert (await c.get("/api/v1/lenses")).status_code == 200
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    assert _traces(logs) == []


async def test_the_trace_ends_with_its_request_in_the_same_task():
    # The test client runs the app in a task of its own; called directly, a trace left set would follow the caller.
    async def app_(scope, receive, send):
        request_trace.mark("inside")

    with capture_logs() as logs:
        await request_trace.RequestTrace(app_)({"type": "http", "method": "GET", "path": "/api/v1/search"}, None, None)
    assert request_trace._steps.get() is None
    [trace] = _traces(logs)
    assert _labels(trace) == ["inside"] and trace["status"] is None and trace["sql"] == 0
