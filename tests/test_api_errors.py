"""One error envelope beside `detail` (api/errors.py, T-030).

Every error body is `{"detail": <exactly what it was>, "error": {code, message, details}}`:
`detail` stays for the web until the generated client reads `error` (T-032), and
the headers an error carried (a merge's Location, CORS) survive.
"""

import json
import uuid

import pytest
from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient

from api import errors
from api.main import app
from api.routes import events, meta
from common.config import get_settings

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _get(path: str, *, method: str = "GET", headers: dict | None = None, raise_app_exceptions: bool = True):
    transport = ASGITransport(app=app, raise_app_exceptions=raise_app_exceptions)
    async with AsyncClient(transport=transport, base_url="http://t") as c:
        return await c.request(method, path, headers=headers or {})


def _lenses_raise(monkeypatch, exc: Exception) -> None:
    """/api/v1/lenses touches no database; make it raise what a real route raises."""

    def boom():
        raise exc

    monkeypatch.setattr(meta, "active_lenses", boom)


async def test_a_missing_record_keeps_its_string_detail_and_gains_the_envelope():
    r = await _get(f"/api/v1/events/{uuid.uuid4()}")
    assert r.status_code == 404
    body = r.json()
    assert body["detail"] == "event not found"
    assert body["error"] == {"code": "not_found", "message": "event not found", "details": {}}


async def test_the_lens_402_keeps_its_dict_detail_and_lifts_its_fields(monkeypatch):
    _lenses_raise(monkeypatch, events._lens_limit("markets", 3, 3, anonymous=True))
    r = await _get("/api/v1/lenses")
    assert r.status_code == 402
    body = r.json()
    # The wire as the web reads it today: a change to the 402 has to change this literal.
    assert body["detail"] == {
        "error": "lens limit reached", "lens": "markets", "used": 3, "limit": 3, "remaining": 0,
        "signin_helps": True, "plus_helps": True,
    }
    assert body["error"]["code"] == "payment_required"
    assert body["error"]["message"] == "lens limit reached"
    assert body["error"]["details"]["used"] == 3
    assert body["error"]["details"]["signin_helps"] is True


async def test_a_422_keeps_its_list_detail_and_keys_details_by_location():
    r = await _get("/api/v1/feed?limit=many")
    assert r.status_code == 422
    body = r.json()
    assert isinstance(body["detail"], list)
    assert body["detail"][0]["loc"] == ["query", "limit"]
    assert body["detail"][0]["input"] == "many"
    assert body["error"]["code"] == "unprocessable_content"
    assert body["error"]["details"] == {"query.limit": body["detail"][0]["msg"]}


async def test_two_errors_at_one_location_are_joined_not_overwritten():
    exc = RequestValidationError([
        {"type": "a", "loc": ("body", "email"), "msg": "too long", "input": "x"},
        {"type": "b", "loc": ("body", "email"), "msg": "not an email", "input": "x"},
        {"type": "c", "loc": ("query", "limit"), "msg": "not an integer", "input": "x"},
    ])
    body = json.loads((await errors.validation_error(None, exc)).body)
    assert body["error"]["details"] == {"body.email": "too long; not an email", "query.limit": "not an integer"}


@pytest.mark.parametrize(
    ("status", "headers"),
    [(401, {"WWW-Authenticate": 'Bearer realm="prism"'}), (429, {"Retry-After": "60"})],
)
async def test_an_error_keeps_the_headers_it_was_raised_with(monkeypatch, status, headers):
    _lenses_raise(monkeypatch, HTTPException(status, detail="no", headers=headers))
    r = await _get("/api/v1/lenses")
    assert r.status_code == status
    for name, value in headers.items():
        assert r.headers[name] == value
    assert r.json()["detail"] == "no"


async def test_a_merge_redirect_keeps_its_location(monkeypatch):
    _lenses_raise(monkeypatch, HTTPException(308, detail="merged", headers={"Location": "/api/v1/events/y"}))
    r = await _get("/api/v1/lenses")
    assert r.status_code == 308
    assert r.headers["location"] == "/api/v1/events/y"
    assert r.json()["detail"] == "merged"
    assert r.json()["error"]["code"] == "permanent_redirect"


@pytest.mark.parametrize("status", [204, 304])
async def test_a_status_that_allows_no_body_sends_none_and_keeps_its_headers(monkeypatch, status):
    _lenses_raise(monkeypatch, HTTPException(status, detail="unused", headers={"ETag": '"v1"'}))
    r = await _get("/api/v1/lenses")
    assert r.status_code == status
    assert r.headers["etag"] == '"v1"'
    assert r.content == b""


async def test_an_error_carries_the_allow_origin_header():
    origin = get_settings().cors_origin_list[0]
    r = await _get(f"/api/v1/events/{uuid.uuid4()}", headers={"Origin": origin})
    assert r.status_code == 404
    assert r.headers["access-control-allow-origin"] == origin
    assert r.json()["error"]["code"] == "not_found"


async def test_an_unknown_path_and_a_wrong_method_get_the_envelope():
    r = await _get("/api/v1/no-such-thing")
    assert r.status_code == 404
    assert r.json() == {"detail": "Not Found", "error": {"code": "not_found", "message": "Not Found", "details": {}}}

    r = await _get("/api/v1/lenses", method="DELETE")
    assert r.status_code == 405
    assert r.json()["detail"] == "Method Not Allowed"
    assert r.json()["error"]["code"] == "method_not_allowed"
    assert "GET" in r.headers["allow"]


async def test_an_unhandled_error_is_a_500_envelope_that_leaks_nothing(monkeypatch):
    _lenses_raise(monkeypatch, RuntimeError("password=hunter2 at db.internal"))
    origin = get_settings().cors_origin_list[0]
    r = await _get("/api/v1/lenses", headers={"Origin": origin}, raise_app_exceptions=False)
    assert r.status_code == 500
    assert r.json() == {
        "detail": "Internal Server Error",
        "error": {"code": "internal_server_error", "message": "Internal Server Error", "details": {}},
    }
    assert r.headers["access-control-allow-origin"] == origin


class _Py312Status:
    """http.HTTPStatus as Python 3.12 (production's Dockerfile) names the four statuses 3.13 renamed."""

    NAMES = {
        413: ("REQUEST_ENTITY_TOO_LARGE", "Request Entity Too Large"),
        414: ("REQUEST_URI_TOO_LONG", "Request-URI Too Long"),
        416: ("REQUESTED_RANGE_NOT_SATISFIABLE", "Requested Range Not Satisfiable"),
        422: ("UNPROCESSABLE_ENTITY", "Unprocessable Entity"),
    }

    def __init__(self, status: int):
        self.name, self.phrase = self.NAMES[status]


@pytest.mark.parametrize(
    ("status", "code", "message"),
    [
        (413, "content_too_large", "Content Too Large"),
        (414, "uri_too_long", "URI Too Long"),
        (416, "range_not_satisfiable", "Range Not Satisfiable"),
        (422, "unprocessable_content", "Unprocessable Content"),
    ],
)
async def test_a_renamed_status_reads_the_same_on_every_python(monkeypatch, status, code, message):
    monkeypatch.setattr(errors, "HTTPStatus", _Py312Status)
    assert errors.envelope(status, [])["error"] == {"code": code, "message": message, "details": {}}
