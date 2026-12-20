"""tools/fetch_probe (T-098): one page fetch measured exactly as production makes it.

The real fetch_client() runs in every test; only its transport is swapped for
httpx.MockTransport, and the guard's DNS lookup for one that passes *.test hosts.
"""

import csv
import io
from datetime import datetime
from urllib.parse import urlsplit

import httpx
import pytest

from common import db, imagehash
from common.config import get_settings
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
    return await fetch_probe.probe(rows, clock=clock, sleep=clock.sleep)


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

    assert (row["error"], row["status"], row["robots_allowed"]) == ("ConnectError", "", "unknown")
    assert len(_pages(seen)) == 1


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


async def test_fetch_client_settings_and_vetted_transport():
    async with fulltext.fetch_client() as client:
        assert client.headers["user-agent"] == "Prism/1.0 (+readprism.news)"
        assert client.timeout == httpx.Timeout(30)
        assert client.follow_redirects is True
        assert client.event_hooks["request"] == [imagehash.refuse_non_public]
        assert isinstance(client._transport._pool._network_backend, imagehash._VettedAddressBackend)


async def test_the_real_guard_refuses_loopback():
    clock = FakeClock()

    [row] = await fetch_probe.probe(
        [{"source": "s", "url": "http://127.0.0.1:1/"}], clock=clock, sleep=clock.sleep
    )

    assert (row["error"], row["status"], row["robots_allowed"]) == ("RequestError", "", "unknown")


@pytest.mark.parametrize("mode", ["off", "on"])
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
    assert stored.split()[:3] == (ld_prose if mode == "on" else PROSE).split()[:3]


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

    assert fetch_probe.main([str(src)]) == 0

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
    assert "Mozilla" not in open(fetch_probe.__file__).read()
