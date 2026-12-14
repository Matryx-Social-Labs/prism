"""`make eval`: one table of the live decisions on the label sets in the repo,
and the gate that holds a change moving a gated row's (k, n). Pure: no database,
no network, no model call."""

import json

from common.config import get_settings
from evals import quality


def _row(name: str) -> dict:
    return next(r for r in quality.rows() if r["decision"] == name)


def test_wilson_lower_matches_known_values():
    assert round(quality.wilson_lower(58, 59), 3) == 0.910
    assert round(quality.wilson_lower(59, 59), 3) == 0.939
    assert quality.wilson_lower(0, 0) is None


def test_threshold_comes_from_settings(monkeypatch):
    s = get_settings()
    clips, band = _row(quality.CLIPS)["n"], _row(quality.BAND)["n"]
    monkeypatch.setattr(s, "prism_clip_min_cos", 0.88)
    monkeypatch.setattr(s, "prism_event_escalate_min", 0.95)
    assert _row(quality.CLIPS)["n"] < clips
    assert _row(quality.BAND)["n"] < band


def test_band_replay_reproduces_the_documented_precision():
    # 2026-10-01: both orders p(same) >= 0.80 over a first reading >= 0.65 -> P .97, R .62
    r = _row(quality.BAND)
    assert (r["k"], r["n"]) == (65, 67)
    assert r["gated"] is False


def test_baseline_mismatch_returns_1_and_prints_old_to_new(tmp_path, capsys):
    gated = [r for r in quality.rows() if r["gated"]]
    good = {r["decision"]: {"k": r["k"], "n": r["n"]} for r in gated}
    path = tmp_path / "baseline.json"
    path.write_text(json.dumps(good))
    assert quality.main(["--baseline", str(path)]) == 0
    bad = {**good, quality.CLIPS: {"k": 1, "n": 999}}
    path.write_text(json.dumps(bad))
    assert quality.main(["--baseline", str(path)]) == 1
    r = _row(quality.CLIPS)
    assert f"1/999 -> {r['k']}/{r['n']}" in capsys.readouterr().out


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


def test_checked_in_baseline_matches_checked_in_data(capsys):
    # The CI gate: a code, threshold or label change that moves a gated row fails here.
    assert quality.main(["--baseline", str(quality.HERE / "baseline.json")]) == 0, capsys.readouterr().out
