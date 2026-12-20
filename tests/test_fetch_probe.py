"""tools/fetch_probe (T-098): one page fetch measured exactly as production makes it.

The real fetch_client() runs in every test; only its transport is swapped for
httpx.MockTransport, and the guard's DNS lookup for one that passes *.test hosts.
"""

import csv
import io
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlsplit

import httpx
import pytest
import structlog

from common import db, imagehash
from common.config import get_settings
from common.logging import get_logger
from enrichment import fulltext
from tools import fetch_probe

PROBE_COLUMNS = [
    "host",
    "status",
    "final_host",
    "bytes",
    "words",
    "content_type",
    "page_title",
    "elapsed_s",
    "edge",
    "robots_allowed",
    "robots_status",
    "fetched_at",
    "error",
]
PROSE = (
    "The council met on Tuesday and agreed the budget after a long debate about the roads. " * 12
)
PAGE = f"<html><head><title>  Council agrees   budget  </title></head><body><article><p>{PROSE}</p></article></body></html>"


class FakeClock:
    def __init__(self):
        self.now, self.sleeps = 1000.0, []

    def __call__(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


@pytest.fixture
def web(monkeypatch):
    """Serve `handler` to the real fetch_client; returns the list of (time, request) seen."""
    clock, seen = FakeClock(), []

    def _serve(handler):
        def _record(request):
            seen.append((clock.now, request))
            return handler(request)

        monkeypatch.setattr(fulltext, "public_transport", lambda: httpx.MockTransport(_record))
        monkeypatch.setattr(
            imagehash, "public_http_url", lambda u: (urlsplit(u).hostname or "").endswith(".test")
        )
        return clock, seen

    return _serve


def _ok(request):
    if request.url.path == "/robots.txt":
        return httpx.Response(200, text="User-agent: *\nDisallow: /private/\n")
    return httpx.Response(200, text=PAGE, headers={"content-type": "text/html; charset=utf-8"})


async def _probe(clock, *urls, extra=None):
    rows = [{"source": "s", "url": u, **(extra or {})} for u in urls]
    return [row async for row in fetch_probe.probe(rows, clock=clock, sleep=clock.sleep)]


def _pages(seen):
    return [r for _, r in seen if r.url.path != "/robots.txt"]


async def test_a_page_row_carries_what_production_would_store(web):
    clock, _ = web(_ok)

    [row] = await _probe(clock, "https://news.example.test/a")

    assert row["host"] == "news.example.test" and row["final_host"] == "news.example.test"
    assert (row["status"], row["error"]) == (200, "")
    assert row["bytes"] == len(PAGE.encode())
    assert (
        row["words"]
        == len((await fulltext.extract_page(PAGE, "https://news.example.test/a")).split())
        > 100
    )
    assert row["content_type"] == "text/html; charset=utf-8"
    assert row["page_title"] == "Council agrees budget"
    assert datetime.fromisoformat(row["fetched_at"]).utcoffset().total_seconds() == 0


async def test_a_long_title_is_cut(web):
    clock, _ = web(lambda r: httpx.Response(200, text=f"<title>{'x' * 300}</title>"))

    [row] = await _probe(clock, "https://news.example.test/a")

    assert row["page_title"] == "x" * fetch_probe.TITLE_CHARS


async def test_a_redirect_reports_the_final_answer_and_host(web):
    def handler(request):
        if request.url.host == "old.example.test" and request.url.path == "/a":
            return httpx.Response(301, headers={"location": "https://new.example.test/b"})
        return _ok(request)

    clock, _ = web(handler)

    [row] = await _probe(clock, "https://old.example.test/a")

    assert (row["host"], row["status"], row["final_host"]) == (
        "old.example.test",
        200,
        "new.example.test",
    )


async def test_edge_headers_land_in_one_column(web):
    headers = {
        "server": "edgebox",
        "via": "1.1 cache",
        "x-cache": "MISS",
        "cf-ray": "abc",
        "x-akamai-request": "r1",
        "x-other": "nope",
    }
    clock, _ = web(lambda r: httpx.Response(403, text="denied", headers=headers))

    [row] = await _probe(clock, "https://news.example.test/a")

    assert (
        row["edge"]
        == "server=edgebox; via=1.1 cache; x-cache=MISS; cf-ray=abc; x-akamai-request=r1"
    )


async def test_a_connect_error_is_named_and_the_page_asked_once(web):
    def handler(request):
        raise httpx.ConnectError("no route", request=request)

    clock, seen = web(handler)

    [row] = await _probe(clock, "https://news.example.test/a")

    assert (row["error"], row["status"]) == ("ConnectError", "")
    assert (row["robots_allowed"], row["robots_status"]) == ("unknown", "ConnectError")
    assert len(_pages(seen)) == 1


async def test_a_read_timeout_is_named_and_the_page_asked_once(web):
    def handler(request):
        if request.url.path == "/robots.txt":
            return _ok(request)
        raise httpx.ReadTimeout("slow", request=request)

    clock, seen = web(handler)

    [row] = await _probe(clock, "https://news.example.test/a")

    assert (row["error"], row["status"]) == ("ReadTimeout", "")
    assert len(_pages(seen)) == 1


async def test_robots_403_is_disallowed_and_the_page_still_fetched_once(web):
    def handler(request):
        return httpx.Response(403) if request.url.path == "/robots.txt" else _ok(request)

    clock, seen = web(handler)

    [row] = await _probe(clock, "https://news.example.test/a")

    assert (row["robots_allowed"], row["robots_status"], row["status"]) == ("no", 403, 200)
    assert [r.url.path for _, r in seen] == ["/robots.txt", "/a"]


async def test_our_own_bug_after_the_fetch_is_marked_and_the_run_goes_on(web, monkeypatch):
    async def broken(page, url):
        raise ValueError("our bug")

    clock, _ = web(_ok)
    monkeypatch.setattr(fetch_probe, "extract_page", broken)

    rows = await _probe(clock, "https://a.example.test/1", "https://b.example.test/1")

    assert [(r["status"], r["error"], r["words"]) for r in rows] == [
        (200, "extract:ValueError", "")
    ] * 2


async def test_a_403_is_recorded_and_not_retried(web):
    clock, seen = web(lambda r: httpx.Response(403, text="<title>Just a moment</title>"))

    [row] = await _probe(clock, "https://news.example.test/a")

    assert (row["status"], row["error"], row["page_title"], row["words"]) == (
        403,
        "",
        "Just a moment",
        "",
    )
    assert (row["robots_allowed"], row["robots_status"]) == ("no", 403)
    assert len(_pages(seen)) == 1


async def test_one_host_is_spaced_and_another_does_not_wait(web):
    clock, seen = web(_ok)

    await _probe(
        clock, "https://a.example.test/1", "https://a.example.test/2", "https://b.example.test/1"
    )

    a_times = [t for t, r in seen if r.url.host == "a.example.test"]
    assert len(a_times) == 3  # robots, two pages
    assert (
        clock.sleeps == [fetch_probe.HOST_GAP_S] * 3
    )  # a's two pages, then b's page after its robots
    assert max(sum(t <= u < t + 1 for u in a_times) for t in a_times) <= 2
    assert all(
        later - earlier >= fetch_probe.HOST_GAP_S
        for earlier, later in zip(a_times, a_times[1:], strict=False)
    )
    b_first = next(t for t, r in seen if r.url.host == "b.example.test")
    assert b_first == a_times[-1]  # b's robots request went out without a sleep


async def test_robots_is_fetched_once_a_host_and_a_disallowed_page_is_still_fetched(web):
    clock, seen = web(_ok)

    rows = await _probe(clock, "https://a.example.test/private/1", "https://a.example.test/open")

    assert [r.url.path for _, r in seen] == ["/robots.txt", "/private/1", "/open"]
    assert [(r["robots_allowed"], r["robots_status"], r["status"]) for r in rows] == [
        ("no", 200, 200),
        ("yes", 200, 200),
    ]


@pytest.mark.parametrize(("status", "want"), [(401, "no"), (404, "yes"), (503, "no")])
async def test_robots_status_decides_as_rfc_9309(web, status, want):
    clock, _ = web(lambda r: httpx.Response(status) if r.url.path == "/robots.txt" else _ok(r))

    [row] = await _probe(clock, "https://a.example.test/1")

    assert (row["robots_allowed"], row["robots_status"]) == (want, status)


async def test_fetch_client_is_productions_client(web):
    clock, seen = web(_ok)

    await _probe(clock, "https://a.example.test/1")

    assert {r.headers["user-agent"] for _, r in seen} == {"Prism/1.0 (+readprism.news)"}


async def test_fetch_client_settings_and_vetted_transport(monkeypatch):
    vetted = httpx.MockTransport(_ok)
    monkeypatch.setattr(fulltext, "public_transport", lambda: vetted)
    async with fulltext.fetch_client() as client:
        assert client.headers["user-agent"] == "Prism/1.0 (+readprism.news)"
        assert client.timeout == httpx.Timeout(30)
        assert client.follow_redirects is True
        assert client.event_hooks["request"] == [imagehash.refuse_non_public]
        assert client._transport is vetted


async def test_the_real_guard_refuses_loopback_before_any_connection(monkeypatch):
    def never(request):
        pytest.fail(f"a connection was attempted to {request.url}")

    monkeypatch.setattr(fulltext, "public_transport", lambda: httpx.MockTransport(never))
    clock = FakeClock()

    [row] = [
        r
        async for r in fetch_probe.probe(
            [{"source": "s", "url": "http://127.0.0.1:1/"}], clock=clock, sleep=clock.sleep
        )
    ]

    assert (row["error"], row["status"]) == ("RequestError", "")
    assert (row["robots_allowed"], row["robots_status"]) == ("unknown", "RequestError")
    async with fulltext.fetch_client() as client:
        with pytest.raises(httpx.RequestError, match="^refused non-public target 127.0.0.1$"):
            await client.get("http://127.0.0.1:1/")


@pytest.mark.parametrize("mode", ["off", "shadow", "on"])
async def test_extract_page_is_what_retrieve_fulltext_stores_without_a_feed_body(
    web, monkeypatch, mode
):
    ld_prose = (
        "The ministry said the new rail line would open in spring after safety checks were done. "
        * 12
    )
    ld = '{"@type": "NewsArticle", "articleBody": "' + ld_prose + '"}'
    page = f'<html><head><script type="application/ld+json">{ld}</script></head><body><article><p>{PROSE}</p></article></body></html>'
    web(lambda r: httpx.Response(200, text=page))
    monkeypatch.setattr(get_settings(), "prism_fetch_quality", mode)
    # An invented host on the JSON-LD-first list, so the two paths store different text.
    monkeypatch.setattr(fulltext, "_LD_PREFERRED", frozenset({"a.example.test"}))
    monkeypatch.setattr(fulltext, "_RULE_SITES", fulltext._RULE_SITES | {"a.example.test"})
    url = "https://a.example.test/1"

    stored, _tier, _, _ = await fulltext.retrieve_fulltext(url, None)

    assert await fulltext.extract_page(page, url) == stored
    assert stored == (ld_prose if mode == "on" else PROSE).strip()


def test_main_writes_the_exact_columns_one_row_a_url(web, monkeypatch, capsys, tmp_path):
    web(_ok)
    monkeypatch.setattr(
        db, "create_async_engine", lambda *a, **kw: pytest.fail("the probe made a DB engine")
    )
    src = tmp_path / "in.csv"
    src.write_text(
        "source,url,stored_tier,stored_words,body\nx,https://a.example.test/1,body,40,TEXT\n"
        "y,https://b.example.test/2,direct,600,TEXT\n"
    )

    config = structlog.get_config()
    assert fetch_probe.main([str(src)]) == 0
    assert structlog.get_config() == config  # main() in-process leaves logging alone

    out = list(csv.reader(io.StringIO(capsys.readouterr().out)))
    assert out[0] == ["source", "url", "stored_tier", "stored_words", *PROBE_COLUMNS]
    assert [r[:4] for r in out[1:]] == [
        ["x", "https://a.example.test/1", "body", "40"],
        ["y", "https://b.example.test/2", "direct", "600"],
    ]


def test_main_reads_stdin_and_refuses_a_file_without_url(web, monkeypatch, capsys):
    web(_ok)
    monkeypatch.setattr("sys.stdin", io.StringIO("source,url\nx,https://a.example.test/1\n"))
    assert fetch_probe.main(["-"]) == 0
    assert len(capsys.readouterr().out.strip().splitlines()) == 2

    monkeypatch.setattr("sys.stdin", io.StringIO("source\nx\n"))
    assert fetch_probe.main(["-"]) == 2


def test_no_browser_like_user_agent_anywhere():
    for module in (fetch_probe, fulltext):
        assert "Mozilla" not in Path(module.__file__).read_text()


@pytest.fixture(autouse=True)
def restore_structlog():
    """main() points structlog at stderr as it starts in a fresh process, from
    structlog's defaults; no later test inherits it."""
    config = structlog.get_config()
    structlog.reset_defaults()
    yield
    structlog.configure(**config)


def test_log_lines_never_reach_the_csv(web, monkeypatch, capsys):
    web(_ok)
    markup = SimpleNamespace(text="<p>one</p><p>two</p> " + PROSE, image=None)
    monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", lambda *a, **kw: markup)
    # A fresh logger: the module's own may be cached by an earlier test's configuration.
    monkeypatch.setattr(fulltext, "logger", get_logger("enrichment.fulltext"))
    monkeypatch.setattr("sys.stdin", io.StringIO("source,url\nx,https://a.example.test/1\n"))
    monkeypatch.setattr("sys.argv", ["fetch_probe", "-"])

    assert fetch_probe._cli() == 0

    captured = capsys.readouterr()
    assert "fulltext_markup_leaked" in captured.err
    rows = list(csv.DictReader(io.StringIO(captured.out)))
    assert [r["url"] for r in rows] == ["https://a.example.test/1"]


class Crash(BaseException):
    pass


def test_rows_stream_so_a_crash_keeps_the_rows_done(web, monkeypatch, capsys):
    def handler(request):
        if request.url.host == "b.example.test":
            raise Crash
        return _ok(request)

    web(handler)
    monkeypatch.setattr(
        "sys.stdin",
        io.StringIO("source,url\nx,https://a.example.test/1\ny,https://b.example.test/1\n"),
    )

    with pytest.raises(Crash):
        fetch_probe.main(["-"])

    rows = list(csv.DictReader(io.StringIO(capsys.readouterr().out)))
    assert [(r["url"], r["status"]) for r in rows] == [("https://a.example.test/1", "200")]


async def test_a_row_without_a_url_is_an_error_row(web):
    clock, seen = web(_ok)

    rows = [
        r
        async for r in fetch_probe.probe(
            [{"source": "x", "url": " "}, {"source": "y"}], clock=clock, sleep=clock.sleep
        )
    ]

    assert [(r["source"], r["error"]) for r in rows] == [("x", "no_url"), ("y", "no_url")]
    assert seen == []


async def test_robots_is_read_per_scheme_and_host(web):
    clock, seen = web(_ok)

    await _probe(clock, "https://a.example.test/1", "http://a.example.test/2")

    assert [(r.url.scheme, r.url.path) for _, r in seen] == [
        ("https", "/robots.txt"),
        ("https", "/1"),
        ("http", "/robots.txt"),
        ("http", "/2"),
    ]


@pytest.mark.parametrize(
    ("page", "want"),
    [
        ('<title lang="en">Kept</title>', "Kept"),
        ("<titlebar>Not a title</titlebar>", ""),
        (" " * 70_000 + "<title>Too far down</title>", ""),
    ],
)
async def test_the_title_is_a_real_title_tag_near_the_top(web, page, want):
    clock, _ = web(lambda r: httpx.Response(200, text=page))

    [row] = await _probe(clock, "https://a.example.test/1")

    assert row["page_title"] == want
