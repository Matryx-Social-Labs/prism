"""Every PRISM_ setting is a Settings field, and the API's serving gates are
their own settings (T-003).

Shadow mode is one pipeline flag with different values per service: on in the
worker, off in the API, which read the same flag to decide what to serve. The
serve settings split the two; unset, a serve setting is the pipeline flag's
value in that process, so no service changes until someone sets one.
"""

import re
import subprocess
import uuid
from pathlib import Path
from types import SimpleNamespace

import pytest

from api.queries import records
from common.config import Settings

ROOT = Path(__file__).resolve().parent.parent
RAW_READ = re.compile(r"""os\.(environ\.get|getenv)\(\s*["']PRISM_|os\.environ\[\s*["']PRISM_""")
GATES = [
    ("PRISM_QUOTE_VERDICTS", "PRISM_QUOTE_VERDICTS_SERVE", "prism_quote_verdicts_serve"),
    ("PRISM_X_ENABLED", "PRISM_X_SERVE", "prism_x_serve"),
    ("PRISM_PODCASTS_ENABLED", "PRISM_PODCASTS_SERVE", "prism_podcasts_serve"),
]


def test_no_raw_prism_environment_read_outside_settings():
    tracked = subprocess.run(
        ["git", "ls-files", "*.py"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout.split()
    hits = [
        f"{path}:{n}"
        for path in tracked
        if path != "common/config.py" and not path.startswith(("tools/", "tests/"))
        for n, line in enumerate((ROOT / path).read_text().splitlines(), 1)
        if RAW_READ.search(line)
    ]
    assert not hits, f"PRISM_ read outside Settings (add a field to common/config.py): {hits}"


def _settings(monkeypatch, env: dict[str, str]) -> Settings:
    for pipeline, serve, _ in GATES:
        monkeypatch.delenv(pipeline, raising=False)
        monkeypatch.delenv(serve, raising=False)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    return Settings(_env_file=None)


@pytest.mark.parametrize(("pipeline", "serve", "field"), GATES)
@pytest.mark.parametrize("value", [True, False])
def test_an_unset_serve_gate_follows_the_pipeline_flag(monkeypatch, pipeline, serve, field, value):
    settings = _settings(monkeypatch, {pipeline: str(value).lower()})
    assert getattr(settings, field) is value


@pytest.mark.parametrize(("pipeline", "serve", "field"), GATES)
@pytest.mark.parametrize("value", [True, False])
def test_a_set_serve_gate_wins_over_the_pipeline_flag(monkeypatch, pipeline, serve, field, value):
    settings = _settings(monkeypatch, {pipeline: str(not value).lower(), serve: str(value).lower()})
    assert getattr(settings, field) is value


class _Touched(Exception):
    """The route went to the database: the gate let it through."""


class _DB:
    async def execute(self, *_a, **_k):
        raise _Touched


def _serve(monkeypatch, module, **fields) -> None:
    """The pipeline flag is the opposite of the serve setting, so only a route
    that reads the serve setting gets the right answer."""
    settings = Settings(_env_file=None, **fields)
    monkeypatch.setattr(module, "get_settings", lambda: settings)


ROUTES = [
    (records, "event_claim_verdicts", "prism_quote_verdicts", "prism_quote_verdicts_serve", {}),
    (records, "event_x_posts", "prism_x_enabled", "prism_x_serve", []),
    (records, "event_clips", "prism_podcasts_enabled", "prism_podcasts_serve", []),
]


@pytest.mark.parametrize(("module", "fn", "pipeline", "serve", "empty"), ROUTES)
async def test_the_route_obeys_serve_off_with_the_pipeline_on(monkeypatch, module, fn, pipeline, serve, empty):
    _serve(monkeypatch, module, **{pipeline: True, serve: False})
    assert await getattr(module, fn)(_DB(), uuid.uuid4()) == empty


@pytest.mark.parametrize(("module", "fn", "pipeline", "serve", "empty"), ROUTES)
async def test_the_route_obeys_serve_on_with_the_pipeline_off(monkeypatch, module, fn, pipeline, serve, empty):
    _serve(monkeypatch, module, **{pipeline: False, serve: True})
    with pytest.raises(_Touched):
        await getattr(module, fn)(_DB(), uuid.uuid4())


async def test_the_feed_obeys_the_podcast_serve_gate(monkeypatch):
    _serve(monkeypatch, records, prism_podcasts_enabled=True, prism_podcasts_serve=False)
    assert await records.attach_clip_shows(_DB(), [SimpleNamespace(id=uuid.uuid4())]) is None
    _serve(monkeypatch, records, prism_podcasts_enabled=False, prism_podcasts_serve=True)
    with pytest.raises(_Touched):
        await records.attach_clip_shows(_DB(), [SimpleNamespace(id=uuid.uuid4())])


def test_the_flags_page_has_one_row_per_prism_setting():
    rows = re.findall(r"^\| `(PRISM_[A-Z0-9_]+)`", (ROOT / "docs/FLAGS.md").read_text(), re.M)
    fields = sorted(f.upper() for f in Settings.model_fields if f.startswith("prism_"))
    assert sorted(rows) == fields
