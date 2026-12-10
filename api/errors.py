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


class ErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Scalar] = {}


class ErrorResponse(BaseModel):
    error: ErrorBody


def envelope(status: int, detail: Any, details: dict[str, Scalar] | None = None) -> dict:
    """The body for an error with this status and today's `detail`."""
    phrase = HTTPStatus(status).phrase
    if isinstance(detail, str):
        message = detail
    elif isinstance(detail, dict):
        message = detail["error"] if isinstance(detail.get("error"), str) else phrase
        details = {k: v for k, v in detail.items() if v is None or isinstance(v, (str, int, float, bool))}
    else:
        message = phrase
    error = {"code": HTTPStatus(status).name.lower(), "message": message, "details": details or {}}
    return {"detail": detail, "error": error}


async def http_error(request: Request, exc: HTTPException) -> Response:
    headers = getattr(exc, "headers", None)
    if not is_body_allowed_for_status_code(exc.status_code):
        return Response(status_code=exc.status_code, headers=headers)
    return JSONResponse(envelope(exc.status_code, exc.detail), status_code=exc.status_code, headers=headers)


async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = jsonable_encoder(exc.errors())
    details = {".".join(map(str, e["loc"])): e["msg"] for e in errors}
    return JSONResponse(envelope(422, errors, details), status_code=422)


def install(app) -> None:
    # Starlette's HTTPException, so the router's own 404 and 405 get the envelope too.
    # The unhandled 500 is answered inside CORS by api/cache_headers.ErrorInsideCors.
    app.add_exception_handler(HTTPException, http_error)
    app.add_exception_handler(RequestValidationError, validation_error)
