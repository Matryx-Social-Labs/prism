"""Where one API request's time goes (T-037-c): one `request_trace` log line per request to a traced path.

The line holds the request's total, its status, and its steps in order, each `<label> @<ms from the start>`, a
span adding `+<ms>`: every pool `checkout` (taken after its pre-ping, so the gap before it is the pool, the
pre-ping's three round trips and, before the first, the rate limiter's Redis), every SQL statement by the head
of its text (`sql …`; the first one's BEGIN is inside its span; `sql! …` failed), the dependency's `commit`
(its span ends at the `checkin`), the route's own marks (`mark`) and the `response` start. A gap between
steps is Python or Redis time. Statement text only, never parameters. Nothing is kept when no traced request
is running: the SQLAlchemy listeners check one ContextVar and return.
"""

import time
from contextvars import ContextVar

import structlog
from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import Pool
from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = structlog.get_logger()

TRACED_PATHS = frozenset({"/api/v1/search"})
# A statement's head. The search's page statements (title, every word, partial) share theirs: tell them apart
# by position (title first, every word next, partial between SAVEPOINT under_limit and its undo).
SQL_HEAD_CHARS = 60
_BEGAN = "request_trace_began"

# (label, span start or None, perf_counter at the step) for the request in progress, else None.
_steps: ContextVar[list[tuple[str, float | None, float]] | None] = ContextVar("request_trace", default=None)


def mark(label: str, began: float | None = None) -> None:
    """A step of the traced request, if one is running: an instant, or with `began` a span ending now."""
    steps = _steps.get()
    if steps is not None:
        steps.append((label, began, time.perf_counter()))


def _sql(statement: str) -> str:
    return " ".join(statement.split())[:SQL_HEAD_CHARS]


@event.listens_for(Engine, "before_cursor_execute")
def _statement_began(conn, cursor, statement, parameters, context, executemany) -> None:
    if _steps.get() is not None:
        conn.info[_BEGAN] = time.perf_counter()


@event.listens_for(Engine, "after_cursor_execute")
def _statement_ended(conn, cursor, statement, parameters, context, executemany) -> None:
    if _steps.get() is not None:
        began = conn.info.pop(_BEGAN, None)
        if began is not None:
            mark(f"sql {_sql(statement)}", began)


@event.listens_for(Engine, "handle_error")
def _statement_failed(ctx) -> None:
    # Untraced: never touch the connection. Invalidated: .info would try to reconnect inside the error handler.
    conn = ctx.connection
    if _steps.get() is None or conn is None or conn.invalidated:
        return
    began = conn.info.pop(_BEGAN, None)
    if began is not None and ctx.statement is not None:
        mark(f"sql! {_sql(ctx.statement)}", began)


@event.listens_for(Engine, "commit")
def _commit(conn) -> None:
    mark("commit")


@event.listens_for(Pool, "checkout")
def _checkout(dbapi_connection, record, proxy) -> None:
    mark("checkout")


@event.listens_for(Pool, "connect")
def _connect(dbapi_connection, record) -> None:
    mark("connect")  # a new connection (6-9 ms): the gap before its checkout is not the pre-ping alone


@event.listens_for(Pool, "checkin")
def _checkin(dbapi_connection, record) -> None:
    mark("checkin")


def _step(label: str, began: float | None, at: float, start: float) -> str:
    if began is None:
        return f"{label} @{(at - start) * 1000:.1f}"
    return f"{label} @{(began - start) * 1000:.1f} +{(at - began) * 1000:.1f}"


class RequestTrace:
    """Pure ASGI, outermost, so the line covers the middlewares and the dependency's commit too."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] not in TRACED_PATHS:
            await self.app(scope, receive, send)
            return
        steps: list = []
        token = _steps.set(steps)
        start = time.perf_counter()
        status = None

        async def send_traced(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                mark("response")
            await send(message)

        try:
            await self.app(scope, receive, send_traced)
        finally:
            total = time.perf_counter() - start
            _steps.reset(token)
            sql = [(began, at) for label, began, at in steps if label.startswith("sql")]
            logger.info(
                "request_trace", method=scope["method"], path=scope["path"], status=status, total_ms=round(total * 1000, 1),
                sql=len(sql), sql_ms=round(sum(at - began for began, at in sql) * 1000, 1),
                checkouts=sum(label == "checkout" for label, _, _ in steps),
                steps=[_step(label, began, at, start) for label, began, at in steps],
            )
