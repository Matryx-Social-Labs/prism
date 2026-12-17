"""The worker starts only on a schema at its code's head (T-026 phase 5): the API migrates in
its pre-deploy step and the worker may start first. Until then /healthz answers 503, so the
new deployment does not go live and the old worker keeps working; it never exits."""

import asyncio
import json

import pytest
import structlog
from structlog.testing import capture_logs

from api import deps
from common import stream
from common.config import get_settings
from worker import __main__ as worker_main

HEAD = deps.SCRIPTS.get_current_head()
BEHIND = deps.SCRIPTS.get_revision(HEAD).down_revision
POLL = 0.01


@pytest.fixture(autouse=True)
def _isolated(monkeypatch):
    monkeypatch.setattr(worker_main, "logger", structlog.get_logger())  # a pinned module logger escapes capture_logs
    monkeypatch.setattr(worker_main, "_schema_wait", None)
    monkeypatch.setattr(stream, "_beats", {})


def _database(monkeypatch, *answers):
    """The database answers each read with the next of `answers` (an exception is raised), then the last."""
    seq = list(answers)

    async def read(_settings):
        answer = seq.pop(0) if len(seq) > 1 else seq[0]
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(deps, "_database_revision", read)


def _health() -> tuple[int, dict]:
    head, _, body = worker_main._health_reply().partition(b"\r\n\r\n")
    return int(head.split(b" ")[1]), json.loads(body)


def _events(logs) -> list[str]:
    return [e["event"] for e in logs if e["event"].startswith("worker_schema")]


async def _waiting(monkeypatch, **kw) -> asyncio.Task:
    task = asyncio.create_task(worker_main.wait_for_schema_head(get_settings(), poll_s=POLL, **kw))
    await asyncio.sleep(POLL * 10)
    return task


async def test_behind_waits_with_503_naming_both_revisions_and_starts_once_at_head(monkeypatch):
    _database(monkeypatch, BEHIND)
    with capture_logs() as logs:
        task = await _waiting(monkeypatch)
        assert not task.done(), "started on a schema below head"
        status, body = _health()
        assert (status, body["status"]) == (503, "error") and "rss_bytes" in body
        assert BEHIND in body["schema"] and HEAD in body["schema"]

        _database(monkeypatch, HEAD)
        await asyncio.wait_for(task, 1)

    assert _health()[0] == 200
    assert _events(logs) == ["worker_schema_behind", "worker_schema_at_head"]
    behind = logs[[e["event"] for e in logs].index("worker_schema_behind")]
    assert (behind["log_level"], behind["database_revision"], behind["code_head"]) == ("warning", BEHIND, HEAD)
    assert "uv run alembic upgrade head" in behind["remedy"]


async def test_many_polls_behind_never_exit_and_log_one_line(monkeypatch):
    _database(monkeypatch, BEHIND)
    with capture_logs() as logs:
        task = await _waiting(monkeypatch)
        await asyncio.sleep(POLL * 20)
        assert not task.done()  # a SystemExit would have ended it
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    assert _events(logs) == ["worker_schema_behind"]


async def test_ahead_starts_with_one_warning(monkeypatch):
    """An older container restarting during a newer release: the API starts too."""
    _database(monkeypatch, "f0f0f0f0f0f0")
    with capture_logs() as logs:
        await asyncio.wait_for(worker_main.wait_for_schema_head(get_settings(), poll_s=POLL), 1)
    assert _health()[0] == 200
    [line] = [e for e in logs if e["log_level"] in ("warning", "error")]
    assert (line["event"], line["database_revision"]) == ("worker_schema_ahead", "f0f0f0f0f0f0")


async def test_a_failing_read_waits_with_503_unchecked_and_starts_once_it_reads(monkeypatch):
    _database(monkeypatch, OSError("relation \"alembic_version\" does not exist"))
    with capture_logs() as logs:
        task = await _waiting(monkeypatch)
        assert not task.done()
        status, body = _health()
        assert status == 503 and body["schema"].startswith("schema unchecked")
        assert "unreachable" not in body["schema"]  # a missing alembic_version lands here too

        _database(monkeypatch, HEAD)
        await asyncio.wait_for(task, 1)

    assert _health()[0] == 200
    assert _events(logs) == ["worker_schema_check_failed", "worker_schema_at_head"]
    [failed] = [e for e in logs if e["event"] == "worker_schema_check_failed"]
    assert "alembic_version" in failed["error"] and "uv run alembic upgrade head" in failed["remedy"]


async def test_a_long_wait_logs_one_error(monkeypatch):
    """A migration past Railway's 300 s health window fails the worker deployment with nothing else said."""
    _database(monkeypatch, BEHIND)
    with capture_logs() as logs:
        task = await _waiting(monkeypatch, long_s=POLL * 3)
        await asyncio.sleep(POLL * 10)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    long_ = [e for e in logs if e["event"] == "worker_schema_wait_long"]
    assert len(long_) == 1 and long_[0]["log_level"] == "error"
    assert worker_main.SCHEMA_WAIT_LONG_S < 300  # said before the health window closes


def test_the_column_wait_is_gone():
    for old in ("SCHEMA_COLUMN", "SCHEMA_WAIT_S", "wait_for_schema"):
        assert not hasattr(worker_main, old), old
