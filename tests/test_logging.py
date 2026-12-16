"""Log levels Railway can trust (T-094): every line on stdout is JSON with a true `level`,
one exception is one line, and a publisher's refusal is a warning, not our error.

The entry points run in a subprocess, the way Railway starts them, so uvicorn's own log
config and alembic's are applied for real and nothing leaks into this process's logging.
"""

import asyncio
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import httpx
import pytest
import structlog
from structlog.testing import capture_logs

import enrichment.fulltext as fulltext
import ingestion.rss as rss

ROOT = Path(__file__).resolve().parent.parent


def _run(*argv: str) -> list[dict]:
    """Run a process as production does (stdout and stderr are pipes); its stdout lines, parsed."""
    env = {k: v for k, v in os.environ.items() if k not in ("LOG_FORMAT", "SENTRY_DSN")}
    env["PYTHONWARNINGS"] = "ignore"  # a library's DeprecationWarning is not what this guards
    done = subprocess.run(argv, cwd=ROOT, env=env, capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr
    # onnxruntime's C++ logger writes to stderr itself, outside Python logging, e.g. a GPU-probe
    # warning on a Linux machine with no GPU (CI, Railway). Not ours and not routable; anything else is.
    python_stderr = [x for x in done.stderr.splitlines() if not re.search(r"\[[WE]:onnxruntime:", x)]
    assert python_stderr == [], f"stderr (Railway paints it red):\n{done.stderr}"
    return [json.loads(line) for line in done.stdout.splitlines()]  # every line is JSON


def _one(lines: list[dict], event: str) -> dict:
    (line,) = [x for x in lines if x["event"] == event]
    return line


API = """
import logging, uvicorn
from common.logging import get_logger
config = uvicorn.Config("api.main:app")  # applies uvicorn's LOGGING_CONFIG, as the CLI does
config.load()                            # then imports the app, which calls setup_logging()
logging.getLogger("uvicorn.error").info("Uvicorn running")
logging.getLogger("uvicorn.access").info('%s - "%s %s HTTP/%s" %d', "1.2.3.4:5", "GET", "/healthz", "1.1", 200)
try:
    1 / 0
except ZeroDivisionError:
    logging.getLogger("uvicorn.error").exception("Exception in ASGI application")
    get_logger("api").exception("handler_failed")
"""

WORKER = """
import logging
import worker.__main__ as w
try:
    1 / 0
except ZeroDivisionError:
    w.logger.exception("loop_failed")
    logging.getLogger("trafilatura.core").exception("trafilatura_crashed")
logging.getLogger("trafilatura.core").error("empty HTML tree")
logging.getLogger("htmldate.core").error("date noise")
logging.getLogger("httpx").warning("httpx_warning")  # langfuse's stderr handler on httpx must be gone
logging.getLogger("ours").error("our_failure")
"""


def _assert_one_line_traceback(line: dict) -> None:
    assert line["level"] == "error"
    assert line["exception"].startswith("Traceback") and "ZeroDivisionError" in line["exception"]


def test_api_uvicorn_lines_and_exceptions_are_one_json_line_each_on_stdout():
    lines = _run(sys.executable, "-c", API)

    assert _one(lines, "Uvicorn running")["level"] == "info"
    assert _one(lines, '1.2.3.4:5 - "GET /healthz HTTP/1.1" 200')["level"] == "info"
    _assert_one_line_traceback(_one(lines, "Exception in ASGI application"))
    _assert_one_line_traceback(_one(lines, "handler_failed"))


def test_worker_exception_is_one_json_line_and_third_party_noise_is_capped():
    lines = _run(sys.executable, "-c", WORKER)

    _assert_one_line_traceback(_one(lines, "loop_failed"))
    _assert_one_line_traceback(_one(lines, "trafilatura_crashed"))  # an exception is never capped
    assert _one(lines, "empty HTML tree")["level"] == "warning"
    assert _one(lines, "date noise")["level"] == "warning"
    assert _one(lines, "httpx_warning")["level"] == "warning"
    assert _one(lines, "our_failure")["level"] == "error"  # only the listed libraries are capped


@pytest.mark.parametrize("log_level", ["INFO", "WARNING"])  # alembic's own lines print whatever LOG_LEVEL is
def test_alembic_lines_are_json_on_stdout(monkeypatch, log_level):
    monkeypatch.setenv("LOG_LEVEL", log_level)
    # The start command's own step, on the suite's database (conftest points DATABASE_URL at it),
    # which CI and `make fresh-test-db` have already migrated: nothing to apply.
    lines = _run(sys.executable, "-m", "alembic", "upgrade", "head")

    migration = [x for x in lines if x.get("logger") == "alembic.runtime.migration"]
    assert migration and all(x["level"] == "info" for x in migration)


async def _collect(monkeypatch, handler) -> list[dict]:
    async def watermark(_slug):
        return {}

    async def save(_slug, _value):
        pass

    monkeypatch.setattr(rss, "get_watermark", watermark)
    monkeypatch.setattr(rss, "set_watermark", save)
    monkeypatch.setattr(rss, "logger", structlog.get_logger())  # a pinned module logger escapes capture_logs
    with capture_logs() as logs:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            await rss._collect_one(client, rss.FeedSpec("f", "https://feeds.example.test/rss"), asyncio.Semaphore(1), [])
    return logs


@pytest.mark.asyncio
async def test_a_feed_that_refuses_is_a_warning_with_its_status_and_no_traceback(monkeypatch):
    async def handler(request):
        return httpx.Response(403, request=request)

    (line,) = [x for x in await _collect(monkeypatch, handler) if x["event"] == "rss_fetch_failed"]

    assert line["log_level"] == "warning"
    assert line["status"] == 403 and line["host"] == "feeds.example.test" and line["feed"] == "f"
    assert "exc_info" not in line


@pytest.mark.asyncio
async def test_a_feed_parse_crash_is_still_our_error_with_its_traceback(monkeypatch):
    async def handler(request):
        return httpx.Response(200, text="<rss/>", request=request)

    def crash(_text):
        raise RuntimeError("parser bug")

    monkeypatch.setattr(rss.feedparser, "parse", crash)
    (line,) = [x for x in await _collect(monkeypatch, handler) if x["event"] == "rss_fetch_failed"]

    assert line["log_level"] == "error" and line["exc_info"] is True


async def _fetch(monkeypatch, handler) -> list[dict]:
    real = httpx.AsyncClient

    async def allow(_request):
        pass

    monkeypatch.setattr(fulltext, "refuse_non_public", allow)
    monkeypatch.setattr(fulltext.httpx, "AsyncClient", lambda **kw: real(**{**kw, "transport": httpx.MockTransport(handler)}))
    monkeypatch.setattr(fulltext, "logger", structlog.get_logger())
    with capture_logs() as logs:
        await fulltext.retrieve_fulltext("https://news.example.test/a", "summary")
    return [x for x in logs if x["event"] == "fulltext_fetch_failed"]


@pytest.mark.asyncio
async def test_a_page_that_refuses_is_a_warning_with_its_status_and_no_traceback(monkeypatch):
    async def handler(request):
        return httpx.Response(403, request=request)

    (line,) = await _fetch(monkeypatch, handler)

    assert line["log_level"] == "warning"
    assert line["status"] == 403 and line["host"] == "news.example.test"
    assert line["url"] == "https://news.example.test/a" and "exc_info" not in line


@pytest.mark.asyncio
async def test_a_page_extraction_crash_keeps_its_traceback(monkeypatch):
    async def handler(request):
        return httpx.Response(200, text="<html></html>", request=request)

    def crash(*_a, **_k):
        raise RuntimeError("extractor bug")

    monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", crash)
    (line,) = await _fetch(monkeypatch, handler)

    assert line["exc_info"] is True
