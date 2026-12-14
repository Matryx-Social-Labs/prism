"""`make eval`: one table of the live decisions on the label sets in the repo,
and the gate that holds a change moving a gated row's (k, n). Pure: no database,
no network, no model call."""

import json

import pytest

from common.config import Settings, get_settings
from evals import quality
from tools import gold_clips

THRESHOLDS = ("prism_clip_min_cos", "prism_event_escalate_floor", "prism_event_escalate_min", "prism_event_verify_min")
META = {"kind": "meta", "taken": "2026-12-14"}
# (k, n) of every stored row on the checked-in snapshot: edit with a re-snapshot, in the same PR.
PINNED = {
    "stored records P": (34, 53),
    "stored records R": (34, 56),
    "stored records R xlang": (0, 43),
    "stored records P silver": (27, 27),
    "stored records R silver": (27, 63),
    "stored clusters P": (338, 469),
    "stored clusters R": (338, 608),
    "merge judge silver": (29, 29),
    "clip judge": (9, 9),
}


@pytest.fixture
def defaults(monkeypatch):
    # The checked-in numbers are at the config DEFAULTS; a stale .env or a PRISM_* override must not redden them.
    s = get_settings()
    for name in THRESHOLDS:
        monkeypatch.setattr(s, name, Settings.model_fields[name].default)
    return s


def _write(path, rows: list[dict]) -> None:
    path.write_text("".join(json.dumps(r) + "\n" for r in rows))


@pytest.fixture(autouse=True)
def snapshot(tmp_path, monkeypatch):
    # The gate and the table must not depend on the production snapshot's contents.
    path = tmp_path / "prod_snapshot.jsonl"
    _write(path, [META, _pair("gold_pairs", True, True), _clip("event", "y")])
    monkeypatch.setattr(quality, "PROD_SNAPSHOT", path)
    return path


def _pair(set_: str, label: bool, together: bool | None, noul: float | None = None) -> dict:
    return {
        "kind": "pair",
        "set": set_,
        "a": "a",
        "b": "b",
        "label": label,
        "together": together,
        "merge_noul": noul,
    }


def _clip(verdict: str | None, label: str) -> dict:
    return {"kind": "clip", "event": "e", "window": "w", "label": label, "verdict": verdict}


def _row(name: str) -> dict:
    return next(r for r in quality.rows() if r["decision"] == name)


def _stored(name: str) -> dict:
    return next(r for r in quality.stored_rows() if r["decision"] == name)


def test_stored_pair_rows_count_together_by_label(snapshot):
    pairs = [
        (True, True),
        (True, True),
        (False, True),
        (True, False),
        (True, False),
        (False, False),
    ]
    _write(snapshot, [META, *(_pair("gold_pairs", lab, tog) for lab, tog in pairs)])
    p, r = _stored("stored records P"), _stored("stored records R")
    assert (p["k"], p["n"]) == (2, 3)
    assert (r["k"], r["n"]) == (2, 4)
    assert p["labels"] == "gold_pairs human"
    assert "production on 2026-12-14" in "\n".join(quality.stored_notes())


def test_a_lost_article_is_excluded_not_counted_apart(snapshot):
    pairs = [(True, True), (True, False), (True, None), (False, None)]
    _write(snapshot, [META, *(_pair("batch3", lab, tog) for lab, tog in pairs)])
    r = _stored("stored records R xlang")
    assert (r["k"], r["n"]) == (1, 2)
    assert "batch3 2" in "\n".join(quality.stored_notes())


def test_precision_is_printed_only_once_some_pair_is_together(snapshot):
    # The cross-language set had 0 together: P has n = 0 and is not a row; the first together pair adds it.
    _write(snapshot, [META, _pair("batch3", True, False), _pair("batch3", False, False)])
    names = [r["decision"] for r in quality.stored_rows()]
    assert "stored records R xlang" in names and "stored records P xlang" not in names
    _write(snapshot, [META, _pair("batch3", True, False), _pair("batch3", False, True)])
    assert (_stored("stored records P xlang")["k"], _stored("stored records P xlang")["n"]) == (
        0,
        1,
    )


def test_stored_rows_are_printed_never_gated(snapshot, capsys):
    pairs = [_pair(s, True, True, 0.9) for s in ("gold_pairs", "batch3", "silver")]
    cluster = {"kind": "cluster", "article": "x", "label": "L", "event": "E"}
    _write(snapshot, [META, *pairs, cluster, _clip("event", "y")])
    stored = quality.stored_rows()
    assert quality.main([]) == 0
    out = capsys.readouterr().out
    assert (
        len(stored) == 10
    )  # P and R on three pair sets (each has a together pair), 2 cluster, 2 judge
    for r in stored:
        assert r["gated"] is False, r["decision"]
        assert quality._line(r) in out
        assert quality._line(r).endswith("not gated")
    silver = [r for r in stored if "SILVER" in r["labels"]]
    assert {r["decision"] for r in silver} == {
        "stored records P silver",
        "stored records R silver",
        "merge judge silver",
    }
    assert all("model agreement" in r["labels"] for r in silver)
    assert all(len(r["labels"]) <= quality.LABELS_W for r in stored)


def test_no_bound_on_pairs_that_share_articles_or_on_silver(snapshot):
    # Every pair set's pairs share articles (BATCH_3: 268 pairs from 356); silver is two models agreeing.
    pairs = [
        _pair(s, True, True, 0.9) for s in ("gold_pairs", "batch3", "silver") for _ in range(40)
    ]
    _write(snapshot, [META, *pairs])
    bounds = {r["decision"]: quality._line(r).split()[-3] for r in quality.stored_rows()}
    assert bounds == {
        "stored records P": "-",
        "stored records R": "-",
        "stored records P xlang": "-",
        "stored records R xlang": "-",
        "stored records P silver": "-",
        "stored records R silver": "-",
        "stored clusters P": "-",
        "stored clusters R": "-",
        "merge judge silver": "-",
        "clip judge": "-",
    }


def test_zero_k_prints_counts_not_a_rate(snapshot):
    _write(snapshot, [META, *(_pair("batch3", True, False) for _ in range(43))])
    line = quality._line(_stored("stored records R xlang"))
    assert "0 of 43" in line and "0.000" not in line


def test_merge_replay_reads_the_verify_floor(snapshot, defaults, monkeypatch):
    nouls = [(True, 0.80), (False, 0.86), (True, 0.90), (True, None)]
    _write(snapshot, [META, *(_pair("silver", lab, True, noul) for lab, noul in nouls)])
    r = _stored("merge judge silver")
    assert (r["k"], r["n"], r["threshold"]) == (1, 2, "0.85")
    assert "merge-pass pairs" in r["labels"] and "replay" not in r["labels"]
    monkeypatch.setattr(defaults, "prism_event_verify_min", 0.75)
    r = _stored("merge judge silver")
    assert (r["k"], r["n"], r["threshold"]) == (2, 3, "0.75")


def test_clip_judge_counts_event_verdicts_against_y(snapshot):
    clips = [_clip("event", "y"), _clip("event", "t"), _clip("topic", "y"), _clip(None, "y")]
    _write(snapshot, [META, *clips])
    r = _stored("clip judge")
    assert (r["k"], r["n"]) == (1, 2)
    assert r["labels"] == "gold_clips human, near-floor sample, 1 y refused"  # (topic, y)
    notes = quality.stored_notes()
    assert "* 1 of 4 clips have no stored verdict" in notes
    assert not [n for n in notes if "lost from production" in n and "clip" in n]


def test_small_n_prints_counts_not_a_rate(snapshot):
    _write(snapshot, [META, *(_clip("event", "y") for _ in range(9))])
    line = quality._line(_stored("clip judge"))
    assert "9 of 9" in line
    assert "1.000" not in line and "0.701" not in line  # no rate, no Wilson bound below 30


def test_stored_clusters_count_article_pairs_without_a_bound(snapshot):
    # Ten articles of label L in event E, one L2 article also in E, one L2 in F, one lost.
    rows = [{"kind": "cluster", "article": f"a{i}", "label": "L", "event": "E"} for i in range(10)]
    rows += [
        {"kind": "cluster", "article": "x", "label": "L2", "event": "E"},
        {"kind": "cluster", "article": "y", "label": "L2", "event": "F"},
        {"kind": "cluster", "article": "z", "label": "L2", "event": None},
    ]
    _write(snapshot, [META, *rows])
    p, r = _stored("stored clusters P"), _stored("stored clusters R")
    assert (p["k"], p["n"], r["k"], r["n"]) == (45, 55, 45, 46)
    notes = "\n".join(quality.stored_notes())
    assert "2 stored vs 2 labelled clusters" in notes and "gold_labels 1 articles" in notes
    assert "pairs share articles" in notes
    assert p["labels"] == "gold_labels human, 6 largest July events"
    assert "recall on them is close to meaningless" in notes
    assert quality._line(p).split()[-3:] == ["-", "not", "gated"]


def test_a_missing_snapshot_fails_loudly(tmp_path, monkeypatch):
    monkeypatch.setattr(quality, "PROD_SNAPSHOT", tmp_path / "absent.jsonl")
    with pytest.raises(SystemExit, match="python -m evals.snapshot"):
        quality.main([])
    (tmp_path / "absent.jsonl").write_text("\n")
    with pytest.raises(SystemExit, match="python -m evals.snapshot"):
        quality.stored_rows()
    _write(tmp_path / "absent.jsonl", [META])  # a meta row and nothing to score
    with pytest.raises(SystemExit, match="python -m evals.snapshot"):
        quality.stored_rows()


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
        assert len(r["labels"]) <= quality.LABELS_W


def test_checked_in_baseline_matches_checked_in_data(defaults, capsys):
    # The CI gate: a code, threshold or label change that moves a gated row fails here.
    assert quality.main(["--baseline", str(quality.HERE / "baseline.json")]) == 0, capsys.readouterr().out


def test_checked_in_snapshot_scores_exactly(defaults, monkeypatch):
    """The stored rows on the real evals/datasets/prod_snapshot.jsonl. Not gated (the rows
    measure production, not the PR's code): these numbers are edited in the same pull
    request as a re-snapshot, and a scorer change that moves them fails here."""
    monkeypatch.setattr(quality, "PROD_SNAPSHOT", quality.HERE / "datasets" / "prod_snapshot.jsonl")
    got = {r["decision"]: (r["k"], r["n"]) for r in quality.stored_rows()}
    assert got == PINNED
    assert all(len(r["labels"]) <= quality.LABELS_W for r in quality.stored_rows())
