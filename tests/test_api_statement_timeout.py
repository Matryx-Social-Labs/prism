"""A read the database cancels for running out of time is answered 503 with
Retry-After and one warning line, never the unhandled 500 (T-096-i). A timed-out
write, a cancel by hand and any other database error are still a 500."""

from typing import Annotated

import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession
from structlog.testing import capture_logs

from api import errors
from common import db
from tests.test_sitemap_lastmod import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")

_TIMEOUT = "canceling statement due to statement timeout"


class _PgError(Exception):
    def __init__(self, sqlstate: str, message: str) -> None:
        super().__init__(message)
        self.sqlstate = sqlstate


def _app() -> FastAPI:
    app = FastAPI()
    errors.install(app)

    @app.api_route("/boom/{sqlstate}", methods=["GET", "HEAD", "POST"])
    async def boom(sqlstate: str, session: Annotated[AsyncSession, Depends(db.get_db)], message: str = _TIMEOUT):
        cause = _PgError(sqlstate, message)
        raise DBAPIError("SELECT 1", {}, cause) from cause

    @app.get("/slow")
    async def slow(session: Annotated[AsyncSession, Depends(db.get_db)]):
        await session.execute(text("SET LOCAL statement_timeout = '50ms'"))
        await session.execute(text("SELECT pg_sleep(2)"))

    return app


async def _call(path: str, method: str = "GET"):
    if not await _db_reachable():
        pytest.skip("no database")
    transport = ASGITransport(app=_app(), raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://t") as client:
        return await client.request(method, path)


async def test_a_read_that_times_out_is_a_503_with_retry_after_and_one_warning_line():
    with capture_logs() as logs:
        r = await _call(f"/boom/{db.QUERY_CANCELED}")

    assert r.status_code == 503
    assert r.headers["retry-after"] == str(db.TIMEOUT_RETRY_AFTER_S)
    assert r.json()["error"]["code"] == "service_unavailable"
    ours = [line for line in logs if line["event"] == "api_statement_timeout"]
    assert [(line["log_level"], line["method"], line["path"]) for line in ours] == [
        ("warning", "GET", f"/boom/{db.QUERY_CANCELED}")
    ]
    assert not any("exc_info" in line or "exception" in line for line in logs), "no traceback"


async def test_a_head_that_times_out_is_a_503_too():
    r = await _call(f"/boom/{db.QUERY_CANCELED}", method="HEAD")

    assert r.status_code == 503
    assert r.headers["retry-after"] == str(db.TIMEOUT_RETRY_AFTER_S)


async def test_any_other_database_error_is_still_the_unhandled_500():
    r = await _call("/boom/23505")

    assert r.status_code == 500


async def test_a_timed_out_write_is_not_offered_a_retry():
    r = await _call(f"/boom/{db.QUERY_CANCELED}", method="POST")

    assert r.status_code == 500
    assert "retry-after" not in r.headers


async def test_a_statement_cancelled_by_hand_is_not_called_a_timeout():
    r = await _call(f"/boom/{db.QUERY_CANCELED}?message=canceling statement due to user request")

    assert r.status_code == 500


async def test_a_statement_postgres_really_cancels_is_read_as_a_timeout():
    """The real error, not a stand-in: its SQLSTATE and its words are what the rule reads."""
    r = await _call("/slow")

    assert r.status_code == 503
    assert r.headers["retry-after"] == str(db.TIMEOUT_RETRY_AFTER_S)
