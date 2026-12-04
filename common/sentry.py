"""Error tracking: unhandled errors and ERROR log lines go to Sentry.

Off unless SENTRY_DSN is set: `init` returns before the SDK is touched (the SDK reads
the DSN, and SENTRY_ENVIRONMENT, itself).
The rule is no reader text or personal data in an event, so:
- errors only: no tracing, no sessions, no breadcrumbs, and no client library
  (openai, httpx, asyncpg, redis) patched — their spans would carry prompts and SQL;
- data_collection is all off: no headers, cookies, bodies, query strings, frame
  variables or SQL parameters;
- `_before_send` keeps a log line's event name, never its fields (structlog hands
  the whole event dict over as the message), a request's method only (the route
  template is the transaction; a real path can carry a token), and an exception's
  first line only, emails masked (the rest is where SQLAlchemy prints the statement
  and its parameters and pydantic prints the value it rejected);
- one event per name, exception type and raise site per window, so a worker failing every 5 seconds
  through an outage does not spend the month's quota.
"""

import logging
import os
import re
import time
from pathlib import Path

import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.logging import LoggingIntegration
from sentry_sdk.integrations.starlette import StarletteIntegration

THROTTLE_S = 600
MAX_VALUE_CHARS = 200
MAX_SCANNED_CHARS = 2000  # bounds the regex's work on a huge message
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_last_sent: dict[tuple[str, str, str], float] = {}


def init(service: str) -> None:
    if not os.environ.get("SENTRY_DSN"):
        return  # the SDK would send nothing, but init still patches logging, Starlette and http.client
    sentry_sdk.init(
        server_name=service,  # not the machine's host name
        release=(Path(__file__).resolve().parent.parent / "VERSION").read_text().strip(),
        auto_enabling_integrations=False,
        auto_session_tracking=False,
        max_breadcrumbs=0,
        integrations=[
            LoggingIntegration(level=None, event_level=logging.ERROR, breadcrumb_level=None),
            StarletteIntegration(),
            FastApiIntegration(),
        ],
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_headers": {"request": {"mode": "off"}},
            "http_bodies": [],
            "url_query_params": {"mode": "off"},
            "gen_ai": {"inputs": False, "outputs": False},
            "database_query_data": False,
            "queues": False,
            "stack_frame_variables": False,
        },
        before_send=_before_send,
    )
    sentry_sdk.set_tag("service", service)


def _before_send(event: dict, hint: dict) -> dict | None:
    record = hint.get("log_record")
    if record is not None:
        name = record.msg.get("event", "") if isinstance(record.msg, dict) else str(record.msg)
        event["logentry"] = {"message": _EMAIL.sub("[email]", str(name))}
    event.pop("extra", None)
    if isinstance(event.get("request"), dict):
        event["request"] = {"method": event["request"].get("method")}
    else:
        event.pop("request", None)
    if (event.get("transaction_info") or {}).get("source") == "url":
        event["transaction"] = "unrouted"  # no route matched (a middleware raised): the name would be the real URL
    values = (event.get("exception") or {}).get("values") or []
    for v in values:
        if isinstance(v.get("value"), str):
            # Masked first, cut second: cutting first could leave half an address that no longer reads as one.
            v["value"] = _EMAIL.sub("[email]", v["value"].split("\n")[0][:MAX_SCANNED_CHARS])[:MAX_VALUE_CHARS]

    # ponytail: one event per (name, exception type, our line that raised) per process per
    # THROTTLE_S. The raise site is in the key because one name covers many jobs
    # (apscheduler's 'Job "%s" raised an exception', handler_failed on every topic); it is
    # the last frame in our own code, since a library's raise line is shared by unrelated
    # failures. Repeats from one site inside the window are dropped; Railway logs keep every line.
    last = values[-1] if values else {}
    frames = (last.get("stacktrace") or {}).get("frames") or [{}]
    site = next((f for f in reversed(frames) if f.get("in_app")), frames[-1])
    key = ((event.get("logentry") or {}).get("message") or event.get("transaction") or "",
           last.get("type", ""), f"{site.get('module')}:{site.get('lineno')}")
    now = time.monotonic()
    if now - _last_sent.get(key, -THROTTLE_S) < THROTTLE_S:
        return None
    _last_sent[key] = now
    return event
