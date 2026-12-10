"""One error envelope (T-030, docs/API-CONVENTIONS.md).

Every error body is `{"detail": <unchanged>, "error": {code, message, details}}`.
`detail` is deprecated and stays byte-for-byte what clients read today until the
generated client reads `error` (T-032). `code` is the HTTP status name; named codes
wait until a client needs to branch on one.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import Any

from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.utils import is_body_allowed_for_status_code
from pydantic import BaseModel
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

Scalar = str | int | float | bool | None

# Python 3.13 renamed these four to RFC 9110's names; production runs 3.12 (Dockerfile).
# Pinned, so the contract does not change with the interpreter.
RFC9110_PHRASES = {413: "Content Too Large", 414: "URI Too Long", 416: "Range Not Satisfiable", 422: "Unprocessable Content"}


def _phrase(status: int) -> str:
    return RFC9110_PHRASES.get(status) or HTTPStatus(status).phrase


def _code(status: int) -> str:
    renamed = RFC9110_PHRASES.get(status)
    return renamed.lower().replace(" ", "_") if renamed else HTTPStatus(status).name.lower()


class ErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Scalar] = {}


class ErrorResponse(BaseModel):
    error: ErrorBody


def envelope(status: int, detail: Any, details: dict[str, Scalar] | None = None) -> dict:
    """The body for an error with this status and today's `detail`."""
    phrase = _phrase(status)
    if isinstance(detail, str):
        message = detail
    elif isinstance(detail, dict):
        message = detail["error"] if isinstance(detail.get("error"), str) else phrase
        details = {k: v for k, v in detail.items() if v is None or isinstance(v, (str, int, float, bool))}
    else:
        message = phrase
    error = {"code": _code(status), "message": message, "details": details or {}}
    return {"detail": detail, "error": error}


async def http_error(request: Request, exc: HTTPException) -> Response:
    headers = getattr(exc, "headers", None)
    if not is_body_allowed_for_status_code(exc.status_code):
        return Response(status_code=exc.status_code, headers=headers)
    return JSONResponse(envelope(exc.status_code, exc.detail), status_code=exc.status_code, headers=headers)


async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = jsonable_encoder(exc.errors())
    details: dict[str, Scalar] = {}
    for e in errors:  # two errors at one location are joined, not overwritten
        loc = ".".join(map(str, e["loc"]))
        details[loc] = f"{details[loc]}; {e['msg']}" if loc in details else e["msg"]
    return JSONResponse(envelope(422, errors, details), status_code=422)


def install(app) -> None:
    # Starlette's HTTPException, so the router's own 404 and 405 get the envelope too.
    # The unhandled 500 is answered inside CORS by api/cache_headers.ErrorInsideCors.
    app.add_exception_handler(HTTPException, http_error)
    app.add_exception_handler(RequestValidationError, validation_error)
