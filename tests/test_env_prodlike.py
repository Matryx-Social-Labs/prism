"""`make env-prodlike`: production's non-secret PRISM_* lines over the local .env,
never a SECRET, never a non-PRISM name, and a refusal when the manifest is missing."""

import subprocess
from pathlib import Path

import pytest

MAKEFILE = Path(__file__).resolve().parent.parent / "Makefile"


def _make(cwd: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["make", "-s", "-f", str(MAKEFILE), "env-prodlike"], cwd=cwd, capture_output=True, text=True, timeout=30
    )


def test_manifest_lines_replace_or_join_the_env(tmp_path):
    (tmp_path / "ops").mkdir()
    (tmp_path / "ops" / "prod.worker.env.manifest").write_bytes(
        b"# exported by the founder\r\n"
        b"PRISM_A=prod a=b c \r\n"
        b'PRISM_QUOTED="x y"\n'
        b"PRISM_KEY=SECRET\n"
        b"DATABASE_URL=postgres://prod\n"
        b"PRISM_NEW=1"
    )
    old = "DATABASE_URL=postgres://local\nPRISM_A=local\n# PRISM_NEW=0\nPRISM_A=again\nPRISM_KEY=mine\nPRISM_QUOTED=old\n"
    (tmp_path / ".env").write_text(old)

    result = _make(tmp_path)

    assert result.returncode == 0, result.stderr
    assert (tmp_path / ".env").read_text() == (
        "DATABASE_URL=postgres://local\n"
        "PRISM_A=prod a=b c\n"
        "# PRISM_NEW=0\n"
        "PRISM_KEY=mine\n"
        'PRISM_QUOTED="x y"\n'
        "PRISM_NEW=1\n"
    )
    assert (tmp_path / ".env.bak").read_text() == old
    assert "3 PRISM_ settings set" in result.stderr and "1 secrets skipped" in result.stderr


@pytest.mark.parametrize("manifest", [b"", b"# nothing yet\nDATABASE_URL=postgres://prod\nPRISM_KEY=SECRET\n"])
def test_a_manifest_with_nothing_to_set_is_refused_and_the_env_left_alone(tmp_path, manifest):
    # An empty file once made awk read .env as the manifest and drop every non-PRISM line.
    (tmp_path / "ops").mkdir()
    (tmp_path / "ops" / "prod.worker.env.manifest").write_bytes(manifest)
    old = b"DATABASE_URL=postgres://local\nOPENROUTER_API_KEY=k\nPRISM_A=local\n"
    (tmp_path / ".env").write_bytes(old)

    result = _make(tmp_path)

    assert result.returncode != 0
    assert "refusing" in result.stderr
    assert (tmp_path / ".env").read_bytes() == old


def test_a_failed_backup_stops_before_the_env_is_written(tmp_path):
    (tmp_path / "ops").mkdir()
    (tmp_path / "ops" / "prod.worker.env.manifest").write_text("PRISM_A=prod\n")
    (tmp_path / ".env").write_text("PRISM_A=local\n")
    (tmp_path / ".env.bak").symlink_to(tmp_path / "no-such-dir" / "bak")  # dangling: the copy cannot land

    result = _make(tmp_path)

    assert result.returncode != 0
    assert (tmp_path / ".env").read_text() == "PRISM_A=local\n"
    assert not (tmp_path / ".env.tmp").exists()


def test_a_second_run_keeps_the_first_backup(tmp_path):
    (tmp_path / "ops").mkdir()
    (tmp_path / "ops" / "prod.worker.env.manifest").write_text("PRISM_A=prod\n")
    (tmp_path / ".env").write_text("PRISM_A=local\n")

    assert _make(tmp_path).returncode == 0
    assert _make(tmp_path).returncode == 0

    assert (tmp_path / ".env").read_text() == "PRISM_A=prod\n"
    assert (tmp_path / ".env.bak").read_text() == "PRISM_A=local\n"


def test_a_missing_manifest_is_refused_and_the_env_left_alone(tmp_path):
    (tmp_path / ".env").write_text("PRISM_A=local\n")

    result = _make(tmp_path)

    assert result.returncode != 0
    assert "ops/prod.worker.env.manifest is missing" in result.stdout
    assert (tmp_path / ".env").read_text() == "PRISM_A=local\n"
    assert not (tmp_path / ".env.bak").exists()
