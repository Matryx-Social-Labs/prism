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
    "stored records P": (31, 50),
    "stored records R": (31, 56),
    "stored records R xlang": (0, 43),
    "stored records P silver": (27, 27),
    "stored records R silver": (27, 63),
    "stored clusters P": (321, 452),
    "stored clusters R": (321, 608),
    "merge judge silver": (29, 29),
    "clip judge": (9, 9),
}
# (k, n, rate to 3, effective n to 1, verdict) of every band row on the checked-in snapshot, by
# (decision, range): same rule as PINNED. The weights move the rate and the verdict without moving (k, n).
NE, PO = "not enough labels", "printed only"
PINNED_BANDS = {
    ("gist_floor", "0.85-0.95"): (99, 100, 0.989, 98.4, "does not hold"),
    ("gist_floor +follow_up", "0.85-0.95"): (100, 100, 1.0, 98.4, PO),
    ("merge_band", "0.85-0.95"): (37, 40, 0.912, 38.8, NE),
    ("merge_band +follow_up", "0.85-0.95"): (38, 40, 0.941, 38.8, NE),
    ("merge_band", "0.70-0.85"): (50, 57, 0.867, 54.3, NE),
    ("merge_band +follow_up", "0.70-0.85"): (56, 57, 0.978, 54.3, NE),
    ("story_band", "0.70-0.85"): (20, 31, 0.653, 30.7, NE),
    ("story_band", "0.60-0.70"): (12, 28, 0.425, 28.0, NE),
    ("story_band", "0.45-0.60"): (7, 36, 0.196, 35.9, NE),
    ("attach_band", "0.65-0.85"): (122, 131, 0.935, 129.5, PO),
    ("attach_band +follow_up", "0.65-0.85"): (127, 131, 0.972, 129.5, PO),
    ("attach_band", "0.55-0.65"): (55, 65, 0.846, 65.0, NE),
    ("attach_band +follow_up", "0.55-0.65"): (62, 65, 0.954, 65.0, NE),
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


def test_checked_in_baseline_matches_checked_in_data(defaults, capsys, monkeypatch):
    # The CI gate: a code, threshold or label change that moves a gated row fails here.
    # The gated band rows are read from the checked-in snapshot, not the made-up one.
    monkeypatch.setattr(quality, "PROD_SNAPSHOT", quality.HERE / "datasets" / "prod_snapshot.jsonl")
    assert quality.main(["--baseline", str(quality.HERE / "baseline.json")]) == 0, capsys.readouterr().out


def test_checked_in_snapshot_scores_exactly(defaults, monkeypatch):
    """The stored rows on the real evals/datasets/prod_snapshot.jsonl. Not gated (the rows
    measure production, not the PR's code): these numbers are edited in the same pull
    request as a re-snapshot, and a scorer change that moves them fails here."""
    monkeypatch.setattr(quality, "PROD_SNAPSHOT", quality.HERE / "datasets" / "prod_snapshot.jsonl")
    got = {r["decision"]: (r["k"], r["n"]) for r in quality.stored_rows()}
    assert got == PINNED
    assert all(len(r["labels"]) <= quality.LABELS_W for r in quality.stored_rows())
    got = {
        (r["decision"], r["threshold"]): (r["k"], r["n"], round(r["rate"], 3), round(r["n_eff"], 1), r["verdict"])
        for r in quality.band_rows()
    }
    assert got == PINNED_BANDS


# ── band label sets (T-019 phase 2c): made-up counts, never production's ─────────


def _cell(set_: str, lo: float, band: str, share: float, same=0, fu=0, diff=0, unsure=0, skipped=0, audited=0) -> dict:
    return {"kind": "band_cell", "set": set_, "lo": lo, "hi": round(lo + 0.05, 2), "band": band, "share": share,
            "drawn": same + fu + diff + unsure + skipped, "same": same, "follow_up": fu, "different": diff,
            "unsure": unsure, "skipped": skipped, "audited": audited}


def _bands(snapshot, cells: list[dict]) -> list[dict]:
    _write(snapshot, [META, _pair("gold_pairs", True, True), *cells])
    return quality.band_rows()


def _band(rows: list[dict], decision: str, threshold: str | None = None) -> dict:
    return next(r for r in rows if r["decision"] == decision and threshold in (None, r["threshold"]))


def test_band_rate_weights_each_band_by_its_share_over_decided(snapshot, defaults):
    # A1: 9 to 1 in population, 10 decided each; unweighted the rate would be 0.5.
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.9, same=10),
                                _cell("gist_floor", 0.90, "0.90-0.95", 0.1, diff=10)]), "gist_floor")
    assert (r["k"], r["n"], r["threshold"]) == (10, 20, "0.85-0.95") and r["gated"]
    assert r["rate"] == pytest.approx(0.9)
    # Over DECIDED, not drawn: 8 unsure answers must not shrink the first band's weight.
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.5, same=2, unsure=8),
                                _cell("gist_floor", 0.90, "0.90-0.95", 0.5, diff=10)]), "gist_floor")
    assert r["rate"] == pytest.approx(0.5)


def test_a_band_split_by_the_threshold_is_weighted_over_all_its_decided_items(snapshot, defaults):
    # A1: the 0.65-0.75 band has 20 decided, 10 of them below 0.70; each weighs share/20, not share/10,
    # so against the 0.75-0.85 band's 20 (same share) its 10 items carry a third of [0.70, 0.85).
    low = [_cell("story_band", lo, band, 0.25, same=5) for lo, band in ((0.45, "0.45-0.55"), (0.55, "0.55-0.65"))]
    split = [_cell("story_band", 0.65, "0.65-0.75", 0.25, same=10), _cell("story_band", 0.70, "0.65-0.75", 0.25, diff=10)]
    r = _band(_bands(snapshot, [*low, *split, _cell("story_band", 0.75, "0.75-0.85", 0.25, same=20)]),
              "story_band", "0.70-0.80")
    assert (r["k"], r["n"]) == (20, 30)
    assert r["rate"] == pytest.approx(2 / 3)


def test_shares_that_do_not_sum_to_one_score_the_same(snapshot, defaults):
    # The snapshot writes shares to three places: 1/3 + 1/3 + 1/3 is 0.999 there.
    def cells(share):
        return [_cell("gist_floor", 0.85, "0.85-0.90", share, same=20),
                _cell("gist_floor", 0.90, "0.90-0.95", share, same=10, diff=10)]
    exact, rounded = (_band(_bands(snapshot, cells(w)), "gist_floor") for w in (0.5, 0.333))
    assert rounded["rate"] == pytest.approx(exact["rate"]) and rounded["n_eff"] == pytest.approx(exact["n_eff"])


def test_a_band_cell_missing_a_key_says_rerun_the_snapshot(snapshot, defaults):
    cell = {k: v for k, v in _cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=5).items() if k != "share"}
    with pytest.raises(SystemExit, match="lacks share: rerun evals.snapshot"):
        _bands(snapshot, [cell])


def test_kish_effective_n_is_below_n_for_uneven_weights(snapshot, defaults):
    even = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.5, same=20),
                                   _cell("gist_floor", 0.90, "0.90-0.95", 0.5, same=20)]), "gist_floor")
    assert even["n_eff"] == pytest.approx(40)
    uneven = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.9, same=20),
                                     _cell("gist_floor", 0.90, "0.90-0.95", 0.1, same=20)]), "gist_floor")
    assert uneven["n"] == 40 and uneven["n_eff"] == pytest.approx(40 / (0.81 + 0.01) / 2)


STORY = [_cell("story_band", lo, band, 0.25, same=5) for lo, band in
         ((0.45, "0.45-0.55"), (0.50, "0.45-0.55"), (0.55, "0.55-0.65"), (0.60, "0.55-0.65"),
          (0.65, "0.65-0.75"), (0.70, "0.65-0.75"), (0.75, "0.75-0.85"), (0.80, "0.75-0.85"))]


def test_a_threshold_inside_a_band_counts_the_cells_at_or_above_it(snapshot, defaults):
    rows = _bands(snapshot, STORY)  # prism_story_min 0.70 sits inside the 0.65-0.75 band
    assert (_band(rows, "story_band", "0.70-0.85")["n"], _band(rows, "story_band", "0.60-0.70")["n"]) == (15, 10)
    assert _band(rows, "story_band", "0.45-0.60")["n"] == 15


@pytest.mark.parametrize(("setting", "value", "cells", "set_"), [
    ("prism_story_min", 0.72, STORY, "story_band"),  # off the 0.05 grid
    ("prism_event_verify_min", 0.80, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=5)], "gist_floor"),  # below
    ("prism_event_verify_min", 0.90, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=5)], "gist_floor"),  # at top
])
def test_a_threshold_the_labels_cannot_score_stops_the_run(snapshot, defaults, monkeypatch, setting, value, cells, set_):
    monkeypatch.setattr(defaults, setting, value)
    with pytest.raises(SystemExit, match=f"{setting}.*{set_}"):
        _bands(snapshot, cells)


def test_follow_up_is_wrong_for_record_sets_and_right_for_stories(snapshot, defaults):
    story = [{**c, "same": 3, "follow_up": 7, "drawn": 10} for c in STORY]
    rows = _bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=3, fu=7), *story])
    assert (_band(rows, "gist_floor")["k"], _band(rows, "gist_floor +follow_up")["k"]) == (3, 10)
    assert (_band(rows, "story_band", "0.70-0.85")["k"], _band(rows, "story_band", "0.70-0.85")["n"]) == (30, 30)
    assert not _band(rows, "gist_floor +follow_up")["gated"]
    assert not [r for r in rows if r["decision"] == "story_band +follow_up"]


def test_unsure_and_skipped_are_left_out_of_n_and_counted_on_the_row(snapshot, defaults):
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=4, diff=1, unsure=3, skipped=2)]),
              "gist_floor")
    assert (r["k"], r["n"], r["unsure"], r["skipped"]) == (4, 5, 3, 2)
    assert "3 unsure" in quality._line(r) and "2 skipped" in quality._line(r)


def test_a_band_in_the_region_with_none_decided_is_not_enough_labels(snapshot, defaults):
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.5, same=300),
                                _cell("gist_floor", 0.90, "0.90-0.95", 0.5, unsure=5)]), "gist_floor")
    assert r["verdict"] == "not enough labels"


def test_holds_only_at_a_bound_of_at_least_0_95(snapshot, defaults, monkeypatch):
    cells = [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=200)]
    rows = _bands(snapshot, cells)
    r = _band(rows, "gist_floor")
    assert r["verdict"] == "holds" and r["lower"] >= quality.HOLD
    # only a gated reading can hold; a printed one with enough labels never reads blank (as "fine")
    assert _band(rows, "gist_floor +follow_up")["verdict"] == "printed only"
    assert "printed only, not gated" in quality._line(_band(rows, "gist_floor +follow_up"))
    monkeypatch.setattr(quality, "HOLD", r["lower"])  # exactly at the bar: still holds
    assert _band(_bands(snapshot, cells), "gist_floor")["verdict"] == "holds"
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=190, diff=10)]), "gist_floor")
    assert r["verdict"] == "does not hold" and r["lower"] < 0.95


def test_neither_a_failing_nor_a_short_row_exits_1(snapshot, defaults, tmp_path, capsys):
    cells = [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=160, diff=40),
             _cell("merge_band", 0.85, "0.85-0.90", 1.0, same=3)]
    rows = _bands(snapshot, cells)
    assert {r["verdict"] for r in rows if r["gated"]} == {"does not hold", "not enough labels"}
    path = tmp_path / "baseline.json"
    assert quality.main(["--write-baseline", str(path)]) == 0
    assert set(json.loads(path.read_text())) >= {"gist_floor", "merge_band"}
    assert quality.main(["--baseline", str(path)]) == 0, capsys.readouterr().out


def test_attach_rows_are_printed_never_gated(snapshot, defaults):
    rows = _bands(snapshot, [_cell("attach_band", lo, f"{lo:.2f}-{lo + 0.05:.2f}", 1 / 6, same=5)
                             for lo in (0.55, 0.60, 0.65, 0.70, 0.75, 0.80)])
    assert {r["threshold"] for r in rows} == {"0.55-0.65", "0.65-0.85"}
    assert rows and not [r for r in rows if r["gated"]]
    assert all("not gated" in quality._line(r) for r in rows)
    assert all("first reading, not the attach" in r["labels"] for r in rows)


def test_band_labels_name_their_range_and_say_unaudited(snapshot, defaults):
    rows = _bands(snapshot, [*STORY, _cell("merge_band", 0.70, "0.70-0.75", 0.5, same=5),
                             _cell("merge_band", 0.85, "0.85-0.90", 0.5, same=5)])
    for r in rows:
        lo, hi = r["threshold"].split("-")
        assert f"[{lo},{hi})" in r["labels"] and r["labels"].endswith("model-labelled, unaudited"), r
        assert "proxy" in r["labels"]
    assert all("one order" in r["labels"] for r in rows if r["decision"].startswith("merge_band"))
    assert "accepted for running stories only; sample not split" in _band(rows, "story_band", "0.60-0.70")["labels"]


def test_a_small_effective_n_prints_k_of_n_only(snapshot, defaults):
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=9, diff=1)]), "gist_floor")
    line = quality._line(r)
    assert "9 of 10" in line and "0.900" not in line


def test_a_set_with_human_answers_prints_audited_k_of_n(snapshot, defaults):
    # A5: "audited k of n" replaces "unaudited" once a person has answered in the set, never both.
    cells = [_cell("gist_floor", 0.85, "0.85-0.90", 0.5, same=9, diff=1, audited=2),
             _cell("gist_floor", 0.90, "0.90-0.95", 0.5, same=5)]
    rows = _bands(snapshot, cells)
    r = _band(rows, "gist_floor")
    assert "model-labelled, audited 2 of 15" in r["labels"] and "unaudited" not in quality._line(r)
    rows = _bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=9, diff=1)])
    line = quality._line(_band(rows, "gist_floor"))
    assert "model-labelled, unaudited" in line and " audited" not in line


def test_a_changed_band_count_or_range_exits_1(snapshot, defaults, tmp_path, monkeypatch, capsys):
    path = tmp_path / "baseline.json"
    _bands(snapshot, STORY)
    assert quality.main(["--write-baseline", str(path)]) == 0
    assert quality.main(["--baseline", str(path)]) == 0
    one_more = [*STORY[:-1], {**STORY[-1], "same": 6, "drawn": 6}]  # one more decided item at 0.80
    _bands(snapshot, one_more)
    capsys.readouterr()
    assert quality.main(["--baseline", str(path)]) == 1
    assert "MOVED story_band (k/n at threshold): 15/15 at 0.70-0.85 -> 16/16 at 0.70-0.85" in capsys.readouterr().out
    _bands(snapshot, STORY)
    monkeypatch.setattr(defaults, "prism_story_min", 0.75)  # the floor moves; the range shows it
    assert quality.main(["--baseline", str(path)]) == 1
    assert "MOVED story_band" in capsys.readouterr().out


def test_the_bound_uses_effective_n(snapshot, defaults):
    # 0.9 and 0.1 of the population over 40 and 60 decided, 95 of 100 same in each band's ratio:
    # weights 0.9/40 and 0.1/60, n_eff = 1 / (40 (0.9/40)^2 + 60 (0.1/60)^2) = 2400/49 = 48.98,
    # rate 0.95, Wilson at (0.95 x 48.98, 48.98) = 0.8500; unweighted Wilson(95, 100) = 0.8882.
    r = _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 0.9, same=38, diff=2),
                                _cell("gist_floor", 0.90, "0.90-0.95", 0.1, same=57, diff=3)]), "gist_floor")
    assert (r["k"], r["n"]) == (95, 100)
    assert r["n_eff"] == pytest.approx(2400 / 49) and r["rate"] == pytest.approx(0.95)
    assert r["lower"] == pytest.approx(0.8500, abs=5e-5) and r["lower"] < 0.8882
    assert " 0.850 " in quality._line(r)


@pytest.mark.parametrize(("n", "verdict"), [(72, "not enough labels"), (74, "holds")])
def test_a_perfect_row_reaches_0_95_between_72_and_74(snapshot, defaults, n, verdict):
    # Wilson's bound with every label right is n / (n + 1.96^2): 72 -> 0.9493, 74 -> 0.9506.
    assert _band(_bands(snapshot, [_cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=n)]), "gist_floor")["verdict"] == verdict


def test_band_cells_alone_are_not_a_snapshot(snapshot):
    _write(snapshot, [META, _cell("gist_floor", 0.85, "0.85-0.90", 1.0, same=5)])
    with pytest.raises(SystemExit, match="no pair, cluster or clip rows"):
        quality.stored_rows()


def test_a_snapshot_without_band_cells_prints_no_band_row(defaults, capsys):
    assert quality.band_rows() == []
    assert quality.main([]) == 0
    sets = ("attach_band", "gist_floor", "merge_band", "story_band")
    assert not [line for line in capsys.readouterr().out.splitlines() if line.startswith(sets)]
