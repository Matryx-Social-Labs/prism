"""Browser cache headers on the public API reads (api/cache_headers.py).

Audit, 2026-09-27: 15 of 17 public GETs sent no Cache-Control, so a reader's
browser asked Singapore again for the same feed, digest or taxonomy on every
visit. The risk in fixing that is marking public something that depends on who
is asking — a paid lens served from one reader's cache to the next. So the
list is explicit, and the guard here reads every listed route's signature.
"""

import importlib
import pkgutil

import pytest
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient

import api.routes
from api import deps
from api.cache_headers import PublicCacheHeaders, cache_control_for
from api.main import app

pytestmark = pytest.mark.asyncio(loop_scope="session")

_IDENTITY = {deps.get_current_user, deps.get_current_user_optional, deps.require_admin_user, deps.require_admin}


def _get_routes() -> list[APIRoute]:
    routes = []
    for m in pkgutil.iter_modules(api.routes.__path__):
        router = getattr(importlib.import_module(f"api.routes.{m.name}"), "router", None)
        routes += [r for r in getattr(router, "routes", []) if isinstance(r, APIRoute) and "GET" in r.methods]
    return routes


def _calls(dependant) -> set:
    out = set()
    for sub in dependant.dependencies:
        out |= {sub.call} | _calls(sub)
    return out


def _dependants(dependant) -> list:
    return [dependant, *(d for sub in dependant.dependencies for d in _dependants(sub))]


def _example(path: str) -> str:
    """A concrete URL for a route template: /api/v1/entity/{slug} → /api/v1/entity/x."""
    import re

    return re.sub(r"\{[^}]+\}", "x", path)


def test_no_route_that_knows_the_reader_is_ever_marked_public():
    listed = [r for r in _get_routes() if cache_control_for(_example(r.path))]
    assert len(listed) >= 12, "the allowlist matched fewer routes than it names — a pattern went stale"
    for r in listed:
        assert not (_calls(r.dependant) & _IDENTITY), f"{r.path} reads the session but is cached as public"
        assert r.dependant.request_param_name is None, f"{r.path} takes the raw Request (cookies) but is cached as public"
        for d in _dependants(r.dependant):
            assert not d.header_params, f"{r.path} reads a header ({d.header_params[0].name}) but is cached as public"
            assert not d.cookie_params, f"{r.path} reads a cookie ({d.cookie_params[0].name}) but is cached as public"


def test_the_record_is_public_for_30_seconds_and_served_stale_for_10_minutes():
    """T-033: the record is the same for every caller; the edge holds it 30 s and serves
    it stale while it re-asks, and the ETag makes the re-ask a 304."""
    assert cache_control_for("/api/v1/events/x") == "public, max-age=30, stale-while-revalidate=600"


@pytest.mark.parametrize("path", [
    "/api/v1/events/x/brief", "/api/v1/events/x/questions",
    "/api/v1/watchlist", "/api/v1/watchlist/events", "/api/v1/auth/me", "/api/v1/billing/me",
    "/api/v1/admin/spend", "/api/v1/label/x",
])
def test_reader_specific_reads_stay_uncached(path):
    assert cache_control_for(path) is None


async def test_public_reads_tell_the_browser_how_long_to_keep_them():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get("/api/v1/taxonomy")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "public, max-age=3600, stale-while-revalidate=7200"


def test_a_storys_older_pages_are_kept_as_long_as_the_story():
    """The story page's "Older" and its facet chips read /developments: as public as the
    story itself, and as long."""
    story = cache_control_for("/api/v1/trending/x")
    assert story == "public, max-age=60, stale-while-revalidate=120"
    assert cache_control_for("/api/v1/trending/x/developments") == story
    assert cache_control_for("/api/v1/trending/x/anything-else") is None


async def _messages(status: int, headers: list[tuple[bytes, bytes]], method: str = "GET", *,
                    path: str = "/api/v1/feed", chunks: tuple[bytes, ...] = (b"{}",), asked: list | None = None,
                    sized: bool = True):
    """`sized`: the app says how long the body is, as JSONResponse does (a stream does not)."""
    if sized and not any(k == b"content-length" for k, _ in headers):
        headers = [*headers, (b"content-length", str(len(b"".join(chunks))).encode())]

    async def inner(scope, receive, send):
        await send({"type": "http.response.start", "status": status, "headers": headers})
        for i, chunk in enumerate(chunks):
            await send({"type": "http.response.body", "body": chunk, "more_body": i < len(chunks) - 1})

    sent = []

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "method": method, "path": path, "headers": asked or []}
    await PublicCacheHeaders(inner)(scope, None, send)
    return sent


async def _serve(status: int, headers: list[tuple[bytes, bytes]], method: str = "GET", **kw):
    return dict((await _messages(status, headers, method, **kw))[0]["headers"])


async def test_only_a_successful_get_is_marked():
    assert (await _serve(200, []))[b"cache-control"] == b"public, max-age=30, stale-while-revalidate=60"
    assert b"cache-control" not in await _serve(404, []), "an error must not be cached"
    assert b"cache-control" not in await _serve(200, [], method="POST")


async def test_a_routes_own_policy_wins():
    """subject.py sets s-maxage for itself; the middleware never overwrites."""
    assert (await _serve(200, [(b"cache-control", b"no-store")]))[b"cache-control"] == b"no-store"


# ── ETag and 304 (T-033) ──

async def _tag(body: bytes) -> bytes:
    return (await _serve(200, [], chunks=(body,)))[b"etag"]


async def test_the_etag_is_a_hash_of_the_body():
    assert await _tag(b'{"a":1}') == await _tag(b'{"a":1}')
    assert await _tag(b'{"a":1}') != await _tag(b'{"a":2}'), "a changed body kept its tag: a stale 304"
    assert (await _tag(b"{}")).startswith(b'"') and len(await _tag(b"{}")) == 34


async def test_a_body_sent_in_parts_is_tagged_whole_and_sent_once():
    sent = await _messages(200, [(b"content-length", b"9")], chunks=(b'{"a":', b"1}"))
    assert [m["type"] for m in sent] == ["http.response.start", "http.response.body"]
    assert sent[1]["body"] == b'{"a":1}' and not sent[1].get("more_body")
    assert [v for k, v in sent[0]["headers"] if k == b"content-length"] == [b"7"]
    assert dict(sent[0]["headers"])[b"etag"] == await _tag(b'{"a":1}')


@pytest.mark.parametrize("form", ["{tag}", "W/{tag}", '"other", W/{tag}'])
async def test_a_matching_if_none_match_is_a_304_with_no_body(form):
    tag = (await _tag(b'{"a":1}')).decode()
    headers = [(b"content-type", b"application/json"), (b"content-length", b"7"), (b"vary", b"Origin")]
    sent = await _messages(200, headers, chunks=(b'{"a":1}',), asked=[(b"if-none-match", form.format(tag=tag).encode())])
    start = dict(sent[0]["headers"])
    assert sent[0]["status"] == 304 and sent[1]["body"] == b""
    assert start[b"cache-control"] == b"public, max-age=30, stale-while-revalidate=60"
    assert start[b"etag"] == tag.encode() and start[b"vary"] == b"Origin"
    assert b"content-length" not in start and b"content-type" not in start


async def test_a_multipart_body_with_a_matching_tag_is_one_empty_304():
    tag = await _tag(b'{"a":1}')
    sent = await _messages(200, [], chunks=(b'{"a":', b"1}"), asked=[(b"if-none-match", tag)])
    assert [(m["type"], m.get("status")) for m in sent] == [("http.response.start", 304), ("http.response.body", None)]
    assert sent[1]["body"] == b"" and not sent[1].get("more_body")


# `*` is a match for "any current representation", which only a write precondition needs:
# a 304 is for a tag that equals this body's hash.
@pytest.mark.parametrize("asked", [b'"stale", W/"older"', b"*", b"", b"   ", b"<unquoted>"])
async def test_a_tag_that_is_not_this_bodys_gets_the_full_body(asked):
    unquoted = (await _tag(b'{"a":2}')).strip(b'"')
    sent = await _messages(200, [], chunks=(b'{"a":2}',), asked=[(b"if-none-match", asked.replace(b"<unquoted>", unquoted))])
    assert sent[0]["status"] == 200 and sent[1]["body"] == b'{"a":2}'


async def test_a_response_that_sets_a_cookie_gets_no_etag():
    sent = await _messages(200, [(b"set-cookie", b"a=b")], asked=[(b"if-none-match", await _tag(b"{}"))])
    assert sent[0]["status"] == 200 and b"etag" not in dict(sent[0]["headers"])


@pytest.mark.parametrize(("status", "method", "path"), [
    (404, "GET", "/api/v1/events/x"),
    (308, "GET", "/api/v1/events/x"),
    (200, "HEAD", "/api/v1/events/x"),  # a HEAD is never held, even with a matching tag
    (200, "GET", "/api/v1/events/x/brief"),
])
async def test_only_the_middlewares_own_public_reads_are_tagged(status, method, path):
    sent = await _messages(status, [], method, path=path, asked=[(b"if-none-match", await _tag(b"{}"))])
    assert sent[0]["status"] == status and sent[1]["body"] == b"{}"
    assert b"etag" not in dict(sent[0]["headers"]) and b"cache-control" not in dict(sent[0]["headers"])


@pytest.mark.parametrize("size", [None, b"2097153"])
async def test_a_stream_or_a_large_body_passes_through_untagged(size):
    """Only a body that says it is small is held to be hashed; a stream on a listed path
    (no content-length) or a large one goes out part by part, start first."""
    headers = [(b"content-length", size)] if size else []
    sent = await _messages(200, headers, chunks=(b"a", b"b"), sized=False)
    assert [m["type"] for m in sent] == ["http.response.start", "http.response.body", "http.response.body"]
    assert sent[0]["status"] == 200 and b"etag" not in dict(sent[0]["headers"])
    assert [m["body"] for m in sent[1:]] == [b"a", b"b"]


async def test_a_route_with_its_own_policy_is_not_tagged():
    assert b"etag" not in await _serve(200, [(b"cache-control", b"no-store")])


async def test_an_unlisted_stream_is_passed_through_part_by_part():
    """The Ask SSE stream is not listed: nothing is held back."""
    sent = await _messages(200, [], path="/api/v1/events/x/ask", chunks=(b"a", b"b"))
    assert [m.get("body") for m in sent[1:]] == [b"a", b"b"]


# ── an unhandled error keeps its CORS headers ──

async def _lenses_raising(monkeypatch, *, raise_app_exceptions: bool):
    from api.routes import meta
    from common.config import get_settings

    def boom():
        raise RuntimeError("kaboom")

    monkeypatch.setattr(meta, "active_lenses", boom)
    origin = get_settings().cors_origin_list[0]
    transport = ASGITransport(app=app, raise_app_exceptions=raise_app_exceptions)
    async with AsyncClient(transport=transport, base_url="http://t") as c:
        return origin, await c.get("/api/v1/lenses", headers={"Origin": origin})


async def test_an_unhandled_error_reaches_the_browser_as_a_500_it_may_read(monkeypatch):
    """Starlette answers an unhandled error outside CORS, so the browser saw "Failed to
    fetch"; the 500 is now sent inside it, with the origin echoed."""
    origin, r = await _lenses_raising(monkeypatch, raise_app_exceptions=False)
    assert r.status_code == 500
    assert r.json()["detail"] == "Internal Server Error"
    assert r.headers["access-control-allow-origin"] == origin


async def test_an_unhandled_error_still_propagates(monkeypatch):
    """uvicorn's log and Sentry's handler see it: the 500 is sent, then re-raised."""
    with pytest.raises(RuntimeError, match="kaboom"):
        await _lenses_raising(monkeypatch, raise_app_exceptions=True)


async def test_an_error_while_a_public_read_is_held_still_reaches_the_browser(monkeypatch):
    """PublicCacheHeaders holds a listed read's start until its body is whole. When it sat
    outside ErrorInsideCors, a handler that raised after its start looked "started" to
    ErrorInsideCors, which then sent no 500, and Starlette's own went out without CORS."""
    from starlette.responses import StreamingResponse
    from starlette.routing import Route

    from common.config import get_settings

    async def fail_after_start(request):
        async def body():
            raise RuntimeError("after start")
            yield b""

        return StreamingResponse(body(), headers={"content-length": "2"})

    monkeypatch.setattr(app.router, "routes", [Route("/api/v1/sources", fail_after_start), *app.router.routes])
    origin = get_settings().cors_origin_list[0]
    async with AsyncClient(transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://t") as c:
        r = await c.get("/api/v1/sources", headers={"Origin": origin})
    assert r.status_code == 500 and r.json()["detail"] == "Internal Server Error"
    assert r.headers["access-control-allow-origin"] == origin


async def test_an_error_after_the_response_started_is_not_answered_twice():
    from api.cache_headers import ErrorInsideCors

    async def stream_then_fail(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        raise RuntimeError("mid-stream")

    sent = []

    async def send(message):
        sent.append(message["type"])

    with pytest.raises(RuntimeError):
        await ErrorInsideCors(stream_then_fail)({"type": "http"}, None, send)
    assert sent == ["http.response.start"]
