"""The API refuses to start on a schema below its code's head (T-026 phase 4): nothing migrates
at boot any more, so a skipped pre-deploy step would otherwise serve new code on an old schema."""

import pytest
from alembic.util import CommandError
from fastapi.testclient import TestClient
from structlog.testing import capture_logs

from api import deps
from api.main import app
from common.config import get_settings
from tests.test_verified_tier import _db_reachable

HEAD = deps.SCRIPTS.get_current_head()
BEHIND = deps.SCRIPTS.get_revision(HEAD).down_revision


def _database_at(monkeypatch, revision: str) -> None:
    async def read(_settings):
        return revision

    monkeypatch.setattr(deps, "_database_revision", read)


def test_a_schema_behind_the_code_stops_the_api_starting(monkeypatch):
    _database_at(monkeypatch, BEHIND)

    with capture_logs() as logs, pytest.raises(RuntimeError) as refused, TestClient(app):
        pass

    assert BEHIND in str(refused.value) and HEAD in str(refused.value)
    [line] = [e for e in logs if e["event"] == "api_schema_behind"]
    assert (line["log_level"], line["database_revision"], line["code_head"]) == ("error", BEHIND, HEAD)


def test_a_schema_at_head_starts(monkeypatch):
    _database_at(monkeypatch, HEAD)

    with capture_logs() as logs, TestClient(app) as c:
        assert c.get("/api/openapi.json").status_code == 200

    assert not [e for e in logs if e["log_level"] in ("warning", "error")]


async def test_the_real_database_reads_at_head():
    """The suite migrates its database to head, so the unstubbed read must agree."""
    if not await _db_reachable():
        pytest.skip("no database")
    assert await deps._database_revision(get_settings()) == HEAD


async def test_a_schema_ahead_of_the_code_starts_with_a_warning(monkeypatch):
    """An older container restarting during a newer release: refusing would take the API down."""
    _database_at(monkeypatch, "f0f0f0f0f0f0")

    with capture_logs() as logs:
        await deps.assert_schema_at_head(get_settings())

    [line] = [e for e in logs if e["log_level"] in ("warning", "error")]
    assert (line["event"], line["log_level"], line["database_revision"]) == ("api_schema_ahead", "warning", "f0f0f0f0f0f0")


async def test_a_check_that_cannot_run_starts_with_a_warning(monkeypatch):
    """Startup has never needed the database; an unreachable one is /healthz's to report."""
    async def unreachable(_settings):
        raise OSError("connection refused")

    monkeypatch.setattr(deps, "_database_revision", unreachable)

    with capture_logs() as logs:
        await deps.assert_schema_at_head(get_settings())

    assert [e["event"] for e in logs if e["log_level"] in ("warning", "error")] == ["api_schema_check_skipped"]


@pytest.mark.parametrize(("revision", "verdict"), [(HEAD, "head"), (BEHIND, "behind"), ("f0f0f0f0f0f0", "ahead")])
async def test_schema_verdict(monkeypatch, revision, verdict):
    _database_at(monkeypatch, revision)

    assert await deps.schema_verdict(get_settings()) == (verdict, revision, HEAD)


async def test_several_script_heads_stop_the_api_starting(monkeypatch):
    """A code error, not a check that cannot run: it must not start with a warning."""
    def several():
        raise CommandError("The script directory has multiple heads")

    monkeypatch.setattr(deps.SCRIPTS, "get_current_head", several)

    with pytest.raises(CommandError):
        await deps.assert_schema_at_head(get_settings())
