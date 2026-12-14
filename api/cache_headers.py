"""Browser cache headers for the API's public reads.

Audit, 2026-09-27: 15 of 17 public GETs sent no Cache-Control, so a reader's
browser asked the API in Singapore again for the same feed, digest or taxonomy
on every visit (Railway's edge caches nothing). A read listed here is the same
for every reader — the URL is the whole key — and tests/test_api_cache_headers.py
fails if a listed route ever reads the session or the raw request.

Only a successful GET is marked, and a route that sets its own policy
(subject.py) keeps it. Everything unlisted is left as it was: uncached.

A response this middleware marks (that sets no cookie and says its body is at most
MAX_TAGGED_BYTES) also gets an ETag, a hash of its body, and a request that already holds that tag gets a 304 (T-033).
The body, not last_updated_at: the record is assembled from rows that change
without touching that column, and a wrong 304 serves a stale page indefinitely.
"""

from __future__ import annotations

import hashlib
import re

from fastapi.routing import APIRoute
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from api.errors import envelope

# Seconds a browser may reuse a response; it may serve one twice that old while
# it re-asks. Short where the answer moves (the feed), long for the vocabularies.
# A row may give its whole policy instead.
_PUBLIC: list[tuple[re.Pattern[str], str]] = [
    (re.compile(p), s if isinstance(s, str) else f"public, max-age={s}, stale-while-revalidate={s * 2}")
    for p, s in (
        (r"^/api/v1/feed$", 30),
        # The record (T-033): the edge serves it stale for 10 minutes while it re-asks,
        # and the ETag makes that re-ask a 304.
        (r"^/api/v1/events/[^/]+$", "public, max-age=30, stale-while-revalidate=600"),
        (r"^/api/v1/search$", 60),
        (r"^/api/v1/trending$", 60),
        (r"^/api/v1/trending/[^/]+(/developments)?$", 60),  # a story, and its older pages
        # The edition (T-038): rewritten at most every 10 minutes; the ETag changes with its version.
        (r"^/api/v1/edition/[^/]+$", 60),
        (r"^/api/v1/entity/[^/]+$", 300),
        (r"^/api/v1/events/[^/]+/versions$", 300),
        (r"^/api/v1/corrections$", 300),
        (r"^/api/v1/digest/markets$", 300),
        (r"^/api/v1/sources$", 300),
        (r"^/api/v1/billing/plans$", 300),
        # No stale-while-revalidate: a kill switch is at most these five minutes late.
        (r"^/api/v1/config$", "public, max-age=300"),
        (r"^/api/v1/(lenses|regions|taxonomy|professions|languages)$", 3600),
    )
]


# The largest body held in memory to be hashed. A listed read is bounded JSON; a larger
# one, or a stream with no content-length, goes out untagged as it is sent.
MAX_TAGGED_BYTES = 2 * 1024 * 1024


def _small(headers: MutableHeaders) -> bool:
    size = headers.get("content-length", "")
    return size.isdigit() and int(size) <= MAX_TAGGED_BYTES


def cache_control_for(path: str) -> str | None:
    return next((policy for pattern, policy in _PUBLIC if pattern.match(path)), None)


def _matches(if_none_match: str, etag: str) -> bool:
    """RFC 9110 weak comparison: an edge that compresses weakens the tag to W/"…".
    No `*`: a 304 is only for a tag equal to this body's hash."""
    return etag in {t.strip().removeprefix("W/") for t in if_none_match.split(",")}


def _tagged(start: Message, body: bytes, if_none_match: str | None) -> tuple[Message, Message]:
    """The response's start and its one body message, with an ETag; a 304 with no
    body when the request already holds that tag."""
    etag = f'"{hashlib.blake2b(body, digest_size=16).hexdigest()}"'
    headers = [(k, v) for k, v in start["headers"] if k.lower() != b"content-length"] + [(b"etag", etag.encode())]
    if if_none_match and _matches(if_none_match, etag):
        kept = [(k, v) for k, v in headers if k.lower() != b"content-type"]
        return {**start, "status": 304, "headers": kept}, {"type": "http.response.body", "body": b""}
    headers.append((b"content-length", str(len(body)).encode()))
    return {**start, "headers": headers}, {"type": "http.response.body", "body": body}


class PublicCacheHeaders:
    """Pure ASGI, so the Ask stream passes through untouched."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        value = cache_control_for(scope["path"]) if scope["type"] == "http" and scope["method"] == "GET" else None
        if value is None:
            await self.app(scope, receive, send)
            return

        start: Message | None = None  # held while the body is buffered for its tag
        parts: list[bytes] = []

        async def send_marked(message: Message) -> None:
            nonlocal start
            if message["type"] == "http.response.start" and message["status"] == 200:
                headers = MutableHeaders(scope=message)
                if "cache-control" not in headers:
                    headers["Cache-Control"] = value
                    if "set-cookie" not in headers and _small(headers):
                        start = message
                        return
            if start is None or message["type"] != "http.response.body":
                await send(message)
                return
            parts.append(message.get("body", b""))
            if message.get("more_body", False):
                return
            for m in _tagged(start, b"".join(parts), Headers(scope=scope).get("if-none-match")):
                await send(m)

        await self.app(scope, receive, send_marked)


class PrivateRoute(APIRoute):
    """A route that answers for one reader (the metered router: the paid brief, the
    questions, Ask). Every response it sends, a 401, 402 or 404 included, says
    `private, no-store` unless it set its own (Ask's stream), so no browser or edge
    keeps it. On the route, not the path: the error handlers run inside it (T-033)."""

    async def handle(self, scope: Scope, receive: Receive, send: Send) -> None:
        async def no_store(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message).setdefault("Cache-Control", "private, no-store")
            await send(message)

        await super().handle(scope, receive, no_store)


class NoIndex:
    """Every API response says `X-Robots-Tag: noindex`: the API is data for the web
    app, and Search Console had https://api.readprism.news/ under "Not found (404)"
    (2026-11-02). Pure ASGI, like PublicCacheHeaders, so streams pass untouched."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_marked(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["X-Robots-Tag"] = "noindex"
            await send(message)

        await self.app(scope, receive, send_marked)


class ErrorInsideCors:
    """An unhandled error is answered with a JSON 500 here, inside CORSMiddleware, then
    re-raised. Starlette's own 500 is sent outside CORS, without the allow-origin header,
    so the browser saw "Failed to fetch" instead of an error it could read. Re-raised so
    uvicorn's log and Sentry still see it. Pure ASGI, like the two above."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def send_seen(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send(message)

        try:
            await self.app(scope, receive, send_seen)
        except Exception:
            if not started:
                try:
                    await JSONResponse(envelope(500, "Internal Server Error"), status_code=500)(scope, receive, send)
                except Exception:  # noqa: BLE001, S110 — the reader has gone; the error below is the one to report
                    pass
            raise
