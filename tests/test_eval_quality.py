"""`make eval`: one table of the live decisions on the label sets in the repo,
and the gate that holds a change moving a gated row's (k, n). Pure: no database,
no network, no model call."""

import json

import pytest

from common.config import Settings, get_settings
from evals import quality
from tools import gold_clips

THRESHOLDS = ("prism_clip_min_cos", "prism_event_escalate_floor", "prism_event_escalate_min")


@pytest.fixture
def defaults(monkeypatch):
    # The checked-in numbers are at the config DEFAULTS; a stale .env or a PRISM_* override must not redden them.
    s = get_settings()
    for name in THRESHOLDS:
        monkeypatch.setattr(s, name, Settings.model_fields[name].default)
    return s


def _row(name: str) -> dict:
    return next(r for r in quality.rows() if r["decision"] == name)


def test_wilson_lower_matches_known_values():
    assert round(quality.wilson_lower(58, 59), 3) == 0.910
    assert round(quality.wilson_lower(59, 59), 3) == 0.939
    assert quality.wilson_lower(0, 0) is None


def test_threshold_comes_from_settings(monkeypatch, defaults):
    s = get_settings()
    clips, band = _row(quality.CLIPS)["n"], _row(quality.BAND)["n"]
    monkeypatch.setattr(s, "prism_clip_min_cos", 0.88)
    monkeypatch.setattr(s, "prism_event_escalate_min", 0.95)
    assert _row(quality.CLIPS)["n"] < clips
    assert _row(quality.BAND)["n"] < band


def test_band_replay_reproduces_the_documented_precision(defaults):
    # 2026-10-01: both orders p(same) >= 0.80 over a first reading >= 0.65 -> P .97, R .62
    r = _row(quality.BAND)
    assert (r["k"], r["n"]) == (65, 67)
    assert r["gated"] is False


def test_baseline_mismatch_returns_1_and_prints_old_to_new(tmp_path, capsys):
    gated = [r for r in quality.rows() if r["gated"]]
    good = {r["decision"]: {"k": r["k"], "n": r["n"], "threshold": r["threshold"]} for r in gated}
    path = tmp_path / "baseline.json"
    path.write_text(json.dumps(good))
    assert quality.main(["--baseline", str(path)]) == 0
    r = _row(quality.CLIPS)
    bad = {**good, quality.CLIPS: {"k": 1, "n": 999, "threshold": r["threshold"]}}
    path.write_text(json.dumps(bad))
    assert quality.main(["--baseline", str(path)]) == 1
    assert f"1/999 at {r['threshold']} -> {r['k']}/{r['n']} at {r['threshold']}" in capsys.readouterr().out


def test_a_lowered_clip_floor_fails_the_checked_in_baseline(defaults, monkeypatch, capsys):
    # The lowest labelled clip sits at the floor, so lowering it keeps (k, n): only the threshold shows it.
    monkeypatch.setattr(defaults, "prism_clip_min_cos", defaults.prism_clip_min_cos - 0.04)
    assert quality.main(["--baseline", str(quality.HERE / "baseline.json")]) == 1
    assert "MOVED clip candidate floor" in capsys.readouterr().out


def test_a_missing_label_set_fails_loudly(tmp_path, monkeypatch):
    monkeypatch.setattr(gold_clips, "GOLD", tmp_path / "gold_clips.jsonl")
    with pytest.raises(SystemExit, match="gold_clips.jsonl"):
        quality.rows()
    monkeypatch.setattr(quality, "BAND_PAIRS", tmp_path / "band_pairs.jsonl")
    with pytest.raises(SystemExit, match="band_pairs.jsonl"):
        quality._band()


def test_write_baseline_and_baseline_are_exclusive(tmp_path):
    with pytest.raises(SystemExit):
        quality.main(["--baseline", str(tmp_path / "b.json"), "--write-baseline", str(tmp_path / "b.json")])


def test_table_has_one_line_per_decision_with_n_and_labels(capsys):
    assert quality.main([]) == 0
    lines = capsys.readouterr().out.splitlines()
    for r in quality.rows():
        mine = [line for line in lines if line.startswith(r["decision"])]
        assert len(mine) == 1, r["decision"]
        cells = mine[0].split()
        assert r["labels"].split()[0] in mine[0]
        assert str(r["n"]) in cells
        assert ("not gated" in mine[0]) is not r["gated"]


def test_checked_in_baseline_matches_checked_in_data(defaults, capsys):
    # The CI gate: a code, threshold or label change that moves a gated row fails here.
    assert quality.main(["--baseline", str(quality.HERE / "baseline.json")]) == 0, capsys.readouterr().out
