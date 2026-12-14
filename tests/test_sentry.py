"""Error tracking (common/sentry.py): no reader text or personal data in an event.

Events are captured by a Transport stub, so nothing leaves the process.
"""

import json
import logging
from functools import partial
from pathlib import Path

import pytest
import sentry_sdk
import structlog
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sentry_sdk.transport import Transport

from common import sentry
from common.logging import REROUTED_LOGGERS, get_logger, setup_logging

DSN = "https://k@o0.ingest.sentry.io/1"
# Up here, not in the tests: an event carries the source lines around each frame
# (code, not data), so a literal next to the raising call would show up in it.
READER_TEXT = "reader text"
EMAIL = "a@b.co"
LONG_EMAIL = "reader.name@example.org"
SECRET = "secret"
QUERY, COOKIE, TOKEN, PATH_ID = "readerquestion", "cookievalue", "tokenvalue", "pathtoken"
sent: list[dict] = []


class _Capture(Transport):
    def capture_envelope(self, envelope):
        sent.extend(json.loads(i.get_bytes()) for i in envelope.items if i.headers.get("type") == "event")

    def flush(self, *_a, **_k):
        pass

    def kill(self):
        pass


@pytest.fixture
def events(monkeypatch):
    """`sentry.init("api")` with a DSN, through the capturing transport; the events it sent."""
    root = logging.getLogger()
    handlers, level, config = root.handlers[:], root.level, structlog.get_config()
    own = [(lg, lg.handlers[:], lg.propagate) for lg in map(logging.getLogger, REROUTED_LOGGERS)]
    setup_logging()
    sent.clear()
    sentry._last_sent.clear()
    monkeypatch.setenv("SENTRY_DSN", DSN)
    monkeypatch.setattr(sentry_sdk, "init", partial(sentry_sdk.init, transport=_Capture))
    sentry.init("api")
    yield sent
    sentry_sdk.get_client().close()
    sentry._last_sent.clear()
    # What setup_logging() changed, back as it was, so no later test inherits this module's logging.
    root.handlers = handlers
    root.setLevel(level)
    structlog.configure(**config)
    for lg, lg_handlers, propagate in own:
        lg.handlers, lg.propagate = lg_handlers, propagate


def _flushed(events) -> list[dict]:
    sentry_sdk.flush()
    return events


def test_without_a_dsn_the_sdk_is_not_started(monkeypatch):
    """Even with no DSN the SDK's own init patches logging, Starlette and http.client."""
    monkeypatch.delenv("SENTRY_DSN", raising=False)
    started = []
    monkeypatch.setattr(sentry_sdk, "init", lambda **options: started.append(options))
    sentry.init("api")
    assert started == []


def test_release_is_the_version_file(events):
    version = (Path(__file__).resolve().parent.parent / "VERSION").read_text().strip()
    assert sentry_sdk.get_client().options["release"] == version


def test_a_structlog_error_sends_its_name_and_stack_never_its_fields(events):
    # Act
    try:
        1 / 0  # noqa: B018
    except ZeroDivisionError:
        get_logger("t").exception("loop_failed", payload=f"{READER_TEXT} {EMAIL}")
    (event,) = _flushed(events)

    # Assert
    assert event["logentry"] == {"message": "loop_failed"}
    exc = event["exception"]["values"][-1]
    assert exc["type"] == "ZeroDivisionError" and exc["stacktrace"]["frames"]
    assert not any("vars" in f for f in exc["stacktrace"]["frames"])
    assert "extra" not in event
    assert event["tags"]["service"] == "api"
    raw = json.dumps(event)
    assert READER_TEXT not in raw and EMAIL not in raw


def test_a_foreign_log_line_sends_its_template_not_its_arguments(events):
    logging.getLogger("x").error("bad %s", SECRET)
    (event,) = _flushed(events)
    assert event["logentry"] == {"message": "bad %s"}
    assert SECRET not in json.dumps(event)


def test_an_exception_loses_its_sql_tail_and_its_email_addresses(events):
    try:
        raise ValueError("no row for a.b@c.org\n[SQL: SELECT * FROM u WHERE e = $1]\n[parameters: ('x@y.co',)]")
    except ValueError:
        sentry_sdk.capture_exception()
    (event,) = _flushed(events)
    assert event["exception"]["values"][-1]["value"] == "no row for [email]"


def test_an_address_that_straddles_the_cut_is_masked_not_halved(events):
    try:
        raise ValueError("x " * 96 + LONG_EMAIL)
    except ValueError:
        sentry_sdk.capture_exception()
    (event,) = _flushed(events)
    value = event["exception"]["values"][-1]["value"]
    assert len(value) <= sentry.MAX_VALUE_CHARS and "reader" not in value


def test_a_rejected_value_never_leaves_with_the_validation_error(events):
    from pydantic import BaseModel

    class Extraction(BaseModel):
        count: int

    try:
        Extraction.model_validate({"count": SECRET})
    except ValueError:
        get_logger("t").exception("handler_failed")
    (event,) = _flushed(events)
    assert event["exception"]["values"][-1]["value"] == "1 validation error for Extraction"
    assert SECRET not in json.dumps(event)


def test_a_repeat_inside_the_window_is_dropped_and_another_name_is_not(events):
    log = get_logger("t")
    for name in ("loop_failed", "loop_failed", "other_failed"):
        try:
            raise RuntimeError("down")
        except RuntimeError:
            log.exception(name)
    assert [e["logentry"]["message"] for e in _flushed(events)] == ["loop_failed", "other_failed"]


def test_one_name_and_type_from_two_raise_sites_are_two_reports(events):
    # apscheduler logs every job's failure under one template; a second job's must not be dropped.
    def ingest():
        raise KeyError("a")

    def digest():
        raise KeyError("b")

    for job in (ingest, digest):
        try:
            job()
        except KeyError:
            logging.getLogger("apscheduler").exception('Job "%s" raised an exception', job.__name__)
    assert len(_flushed(events)) == 2


def test_a_request_error_keeps_the_route_and_method_only(events):
    # Arrange
    app = FastAPI()

    @app.get("/api/v1/things/{thing_id}")
    async def thing(thing_id: str, q: str = ""):
        raise RuntimeError("kaboom")

    # Act
    TestClient(app, raise_server_exceptions=False).get(
        f"/api/v1/things/{PATH_ID}?q={QUERY}",
        headers={"Cookie": f"prism_session={COOKIE}", "Authorization": f"Bearer {TOKEN}"},
    )
    (event,) = _flushed(events)

    # Assert
    assert event["request"] == {"method": "GET"}
    assert event["transaction"] == "/api/v1/things/{thing_id}"
    raw = json.dumps(event)
    for secret in (QUERY, COOKIE, TOKEN, PATH_ID):
        assert secret not in raw


def test_an_error_before_routing_is_not_named_by_its_address(events):
    # No route matched yet, so the SDK would name the event by the real URL.
    app = FastAPI()

    class Raises:
        def __init__(self, app):
            self.app = app

        async def __call__(self, scope, receive, send):
            raise RuntimeError("before routing")

    app.add_middleware(Raises)
    TestClient(app, raise_server_exceptions=False).get(f"/label/{PATH_ID}")
    (event,) = _flushed(events)
    assert event["transaction"] == "unrouted"
    assert PATH_ID not in json.dumps(event)


def test_two_of_our_call_sites_failing_in_one_library_line_are_two_reports(events):
    # A library's raise line is shared by unrelated failures; the key is our own last frame.
    def first():
        json.loads("{")

    def second():
        json.loads("{")

    for call in (first, second):
        try:
            call()
        except ValueError:
            get_logger("t").exception("handler_failed")
    assert len(_flushed(events)) == 2


def test_a_uvicorn_error_routed_through_the_json_handler_still_reaches_sentry_whole(events):
    # setup_logging sends uvicorn's loggers through the root handler (T-094), whose formatter
    # drops exc_info from the line it prints; Sentry reads the record after it and needs it.
    try:
        1 / 0  # noqa: B018
    except ZeroDivisionError:
        logging.getLogger("uvicorn.error").exception("Exception in ASGI application")
    (event,) = _flushed(events)
    exc = event["exception"]["values"][-1]
    assert exc["type"] == "ZeroDivisionError" and exc["stacktrace"]["frames"]
