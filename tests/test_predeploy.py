"""db/predeploy.sh is Railway's pre-deploy step: only the api service may migrate (T-026).

db/env.py takes no lock, so the api and the worker running alembic at once could race on
the same DDL. railway.json is read by both services, so the script itself checks the role.
The script runs here for real, with a stub `alembic` first on PATH; no database.
"""

import json
import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "db" / "predeploy.sh"
COMMAND = "sh /app/db/predeploy.sh"
ABSENT = object()


def _run(
    tmp_path: Path, role: object, stub_rc: int = 0
) -> tuple[subprocess.CompletedProcess[str], list[str]]:
    bindir = tmp_path / "bin"
    bindir.mkdir(exist_ok=True)
    stub = bindir / "alembic"
    stub.write_text('#!/bin/sh\necho "$* | $(pwd)" >> "$STUB_LOG"\nexit "${STUB_RC:-0}"\n')
    stub.chmod(0o755)
    log = tmp_path / "calls.log"
    env = {
        "PATH": f"{bindir}{os.pathsep}/usr/bin{os.pathsep}/bin",
        "STUB_LOG": str(log),
        "STUB_RC": str(stub_rc),
    }
    if role is not ABSENT:
        env["PRISM_SERVICE_ROLE"] = role
    result = subprocess.run(
        ["sh", str(SCRIPT)], cwd=tmp_path, env=env, capture_output=True, text=True, timeout=30
    )
    calls = log.read_text().splitlines() if log.exists() else []
    return result, calls


def test_api_runs_upgrade_head_once_from_the_repo_root(tmp_path: Path):
    """alembic.ini's paths are relative to the repo root, and Railway does not document the
    working directory of a pre-deploy command, so the script must cd there itself."""
    result, calls = _run(tmp_path, "api")

    assert result.returncode == 0, result.stderr
    assert calls == [f"upgrade head | {ROOT}"]


def test_a_failed_migration_fails_the_deploy(tmp_path: Path):
    """Railway aborts the deploy only on a non-zero exit; a swallowed failure would ship code
    against an unmigrated schema."""
    result, _ = _run(tmp_path, "api", stub_rc=3)

    assert result.returncode == 3


def test_the_worker_skips_the_migration(tmp_path: Path):
    result, calls = _run(tmp_path, "worker")

    assert result.returncode == 0, result.stderr
    assert calls == []
    assert "no migration run" in result.stdout


@pytest.mark.parametrize("role", [ABSENT, ""], ids=["absent", "empty"])
def test_an_unset_role_fails_the_deploy_without_migrating(tmp_path: Path, role: object):
    """Nothing migrates at boot any more, so a deleted variable must stop the deployment
    rather than let migrations silently stop (T-026 phase 4)."""
    result, calls = _run(tmp_path, role)

    assert result.returncode == 1
    assert calls == []
    assert "PRISM_SERVICE_ROLE is not set" in result.stderr
    assert "no migration was run" in result.stderr


def test_the_image_does_not_migrate_at_boot():
    """Migrations run once, in the pre-deploy step; a boot-time migrate in CMD would run
    again on every restart and crash-loop the API on a failed migration."""
    lines = [ln for ln in (ROOT / "Dockerfile").read_text().splitlines() if not ln.lstrip().startswith("#")]
    instructions = "\n".join(lines).replace("\\\n", " ").splitlines()  # one line per instruction
    runs = [ln for ln in instructions if ln.split(" ", 1)[0].upper() in {"CMD", "ENTRYPOINT", "RUN"}]
    [cmd] = [ln for ln in runs if ln.upper().startswith("CMD")]

    assert [ln for ln in runs if "alembic" in ln] == []
    assert "python -m worker" in cmd and "uvicorn" in cmd  # both roles still start


@pytest.mark.parametrize("role", ["API", "api ", "web"])
def test_a_misspelt_role_fails_the_deploy_without_migrating(tmp_path: Path, role: str):
    """A typo must not print a skip and go green: nothing migrates at boot, so that would
    start new code on an unmigrated schema with nothing red anywhere."""
    result, calls = _run(tmp_path, role)

    assert result.returncode != 0
    assert calls == []
    assert "neither 'api' nor 'worker'" in result.stderr


def test_railway_json_runs_the_script_where_the_image_puts_it():
    """Railway's schema allows one element (maxItems 1) holding the whole command line; the
    /app path holds only while the Dockerfile's WORKDIR is /app."""
    deploy = json.loads((ROOT / "railway.json").read_text())["deploy"]

    assert deploy["preDeployCommand"] == [COMMAND]
    workdirs = [
        ln for ln in (ROOT / "Dockerfile").read_text().splitlines() if ln.startswith("WORKDIR ")
    ]
    assert workdirs[-1] == "WORKDIR /app"
    assert SCRIPT.is_file()
