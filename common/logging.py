"""Structured logging for every Prism process (api, worker, scripts).

Production (Railway) emits JSON lines — Railway parses them into
filterable attributes, so log analysis becomes queries like
`event=item_classified stage=classification` instead of grepping prose.
Dev TTYs get pretty console rendering. Stdlib logging is routed through
structlog so third-party libraries land in the same format.

Usage:
    from common.logging import get_logger, setup_logging
    setup_logging()                      # once, at process start
    log = get_logger(__name__)
    log.info("item_classified", stage="classification", raw_item_id=str(id))
"""

import logging
import os
import sys

import structlog

# Libraries whose ERROR is about a publisher's page, not our code: trafilatura logs
# "empty HTML tree" at error for a page with no article. Without an exception their
# lines print at most as warning; with one they keep their level. Nothing is dropped.
# (httpx is not here: it never logs above INFO, and its INFO is dropped by setLevel below.)
CAPPED_LOGGERS = ("trafilatura", "htmldate", "courlan", "justext")
# Loggers that bring their own plain-text stderr handler; setup_logging sends them through the root.
REROUTED_LOGGERS = ("uvicorn", "uvicorn.error", "uvicorn.access", "httpx", "huggingface_hub")
HANDLER_NAME = "prism_json"


def _cap_third_party(record: logging.LogRecord) -> logging.LogRecord | bool:
    if record.levelno <= logging.WARNING or record.exc_info or record.name.split(".")[0] not in CAPPED_LOGGERS:
        return True
    # A copy, because Sentry reads the original record after the handlers. A handler filter may return a
    # replacement record from Python 3.12 (requires-python >= 3.12). Sharing args with the original is
    # safe; exc_info is never shared, since a record carrying one is not capped.
    return logging.makeLogRecord({**record.__dict__, "levelno": logging.WARNING, "levelname": "WARNING"})


def setup_logging() -> None:
    level_name = os.environ.get("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    # JSON in production; pretty console when attached to a TTY (local dev).
    # Railway sets RAILWAY_ENVIRONMENT; LOG_FORMAT=json|console overrides.
    fmt = os.environ.get(
        "LOG_FORMAT",
        "console" if sys.stderr.isatty() and not os.environ.get("RAILWAY_ENVIRONMENT") else "json",
    )

    shared_processors: list = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.UnicodeDecoder(),
    ]

    structlog.configure(
        processors=[
            *shared_processors,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )

    renderer = (
        structlog.dev.ConsoleRenderer()
        if fmt == "console"
        else structlog.processors.JSONRenderer()
    )
    formatter = structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=shared_processors,
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            structlog.processors.format_exc_info,
            renderer,
        ],
    )

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)
    handler.addFilter(_cap_third_party)
    handler.set_name(HANDLER_NAME)
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level)

    # Railway reads a line's level from its JSON, and paints anything on stderr red.
    # These loggers come with their own plain-text stderr handler (uvicorn's dictConfig
    # runs before the app is imported; langfuse puts one on httpx; huggingface_hub on
    # itself), so their lines skipped this handler. They go through the root instead.
    # This runs once, so it must stay AFTER those libraries are imported: api.main and
    # worker import langfuse, huggingface_hub and fastembed before calling setup_logging().
    for name in REROUTED_LOGGERS:
        own = logging.getLogger(name)
        own.handlers = []
        own.propagate = True

    # Noise control: transient Langfuse-export retries flooded logs. uvicorn's access
    # lines stay: they printed before (plain text on stdout) and are the only request log.
    logging.getLogger("opentelemetry").setLevel(logging.ERROR)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("apscheduler").setLevel(logging.WARNING)


def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    return structlog.get_logger(name)
