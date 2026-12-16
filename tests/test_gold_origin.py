"""tools/gold_origin (T-014): the blind sheets and the scoring of the origin labels.
No database: every pair and text here is invented for the test."""

import asyncio
import json
import random
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

import pytest

from enrichment.consumer import MAX_EXTRACT_CHARS
from tools import gold_origin as g


def _pair(n: int, cont_dup: float, templated: bool = False, asymmetric: bool = False) -> dict:
    return {
        "new_id": f"new-{n}", "candidate_id": f"cand-{n}", "cont_dup": cont_dup, "coverage_candidate": 0.5,
        "language_new": "en", "language_candidate": "en", "templated": templated, "asymmetric": asymmetric,
        "shingles_own": 300, "shingles_candidate": 900 if asymmetric else 300,
        "new": {"title": f"New title {n}", "text": "NEW DELHI, Dec 15 (PTI) " + "word " * 2000},
        "candidate": {"title": f"Earlier title {n}", "text": "Mumbai: " + "other " * 300},
    }


def _pairs() -> list[dict]:
    return (
        [_pair(i, 0.55) for i in range(50)]  # 50 in the lowest band, none templated
        + [_pair(100 + i, 0.65, templated=True) for i in range(40)]  # 40 templated in 0.6-0.7
        + [_pair(200 + i, 0.95, templated=i < 5) for i in range(10)]  # 10 in the top band, 5 templated
        + [_pair(300 + i, 0.45) for i in range(3)]  # under every band
    )


def test_bands_are_drawn_to_their_quota_and_the_templated_stratum_from_the_rest():
    drawn, populations = g.draw(_pairs(), random.Random(1))
    by = {s: [d for d in drawn if d["stratum"] == s] for s in ("band", "templated")}
    per_band = {b: sum(d["band"] == b for d in by["band"]) for b in g.BAND_NAMES}
    assert per_band == {"0.5-0.6": 15, "0.6-0.7": 15, "0.7-0.8": 0, "0.8-0.9": 0, "0.9-1.0": 10}
    assert populations == {"0.5-0.6": 50, "0.6-0.7": 40, "0.7-0.8": 0, "0.8-0.9": 0, "0.9-1.0": 10,
                           "templated": 45, "templated_left": 25, "asymmetric": 0, "asymmetric_left": 0}
    assert len(by["templated"]) == 20 and all(d["templated"] for d in by["templated"])
    assert len({(d["new_id"], d["candidate_id"]) for d in drawn}) == len(drawn) == 60
    assert all(d["cont_dup"] >= 0.5 for d in drawn)
    prob = {d["new_id"]: d["draw_probability"] for d in drawn}
    assert {prob[d["new_id"]] for d in drawn if d["band"] == "0.5-0.6"} == {15 / 50}
    # templated in 0.6-0.7: in by the band (15/40) or else by the stratum (20 of the 25 left)
    assert [prob[d["new_id"]] for d in drawn if d["band"] == "0.6-0.7"] == pytest.approx(
        [15 / 40 + (1 - 15 / 40) * 20 / 25] * 35)
    assert {prob[d["new_id"]] for d in drawn if d["band"] == "0.9-1.0"} == {1.0}


def test_quotas_lean_to_the_top_bands():
    assert g.BAND_QUOTAS == {"0.5-0.6": 15, "0.6-0.7": 15, "0.7-0.8": 30, "0.8-0.9": 45, "0.9-1.0": 45}
    drawn, _ = g.draw([_pair(i, cd) for i, cd in enumerate([0.55, 0.65, 0.75, 0.85, 0.95] * 60)], random.Random(3))
    assert {b: sum(d["band"] == b for d in drawn) for b in g.BAND_NAMES} == g.BAND_QUOTAS


def test_a_pair_is_asymmetric_when_the_new_text_is_under_a_third_of_the_candidate():
    assert g.asymmetric(99, 300) and not g.asymmetric(100, 300) and not g.asymmetric(300, 99)


def test_the_asymmetric_stratum_draws_from_what_the_bands_and_the_templated_stratum_left(monkeypatch):
    # Hand-worked. Band 0.5-0.6: 20 asymmetric pairs, quota 15, so 15/20 = 0.75 by the band.
    # Band 0.6-0.7: 30 templated AND asymmetric pairs, quota 15, so 0.5 by the band; 15 left for the
    # templated stratum (quota 3: 3/15 = 0.2). Left for the asymmetric stratum: 5 + 12 = 17 (quota 2: 2/17).
    monkeypatch.setattr(g, "STRATA", {"templated": 3, "asymmetric": 2})
    pairs = [_pair(i, 0.55, asymmetric=True) for i in range(20)] + [
        _pair(100 + i, 0.65, templated=True, asymmetric=True) for i in range(30)]
    drawn, populations = g.draw(pairs, random.Random(5))
    assert (populations["templated_left"], populations["asymmetric_left"]) == (15, 17)
    assert [sum(d["stratum"] == s for d in drawn) for s in ("band", "templated", "asymmetric")] == [30, 3, 2]
    assert len({(d["new_id"], d["candidate_id"]) for d in drawn}) == 35
    prob = defaultdict(list)
    for d in drawn:
        prob[d["band"]].append(d["draw_probability"])
    assert prob["0.5-0.6"] == pytest.approx([0.75 + 0.25 * 2 / 17] * len(prob["0.5-0.6"]))
    assert prob["0.6-0.7"] == pytest.approx([0.5 + 0.5 * (1 - (1 - 0.2) * (1 - 2 / 17))] * len(prob["0.6-0.7"]))


def test_a_band_is_half_open_and_the_top_band_holds_one():
    assert [g.band_of(x) for x in (0.49, 0.5, 0.6, 0.899, 0.9, 1.0)] == [
        None, "0.5-0.6", "0.6-0.7", "0.8-0.9", "0.9-1.0", "0.9-1.0"]


def test_templated_is_another_day_or_numbers_the_candidate_lacks():
    day = datetime(2026, 12, 15, 6, tzinfo=UTC)
    nextday = datetime(2026, 12, 16, 6, tzinfo=UTC)
    same = "The index closed at 412 points."
    assert not g.templated({"published_at": day, "text": same}, {"published_at": day, "text": same})
    assert g.templated({"published_at": nextday, "text": same}, {"published_at": day, "text": same})
    assert g.templated({"published_at": day, "text": "The index closed at 415 points."},
                       {"published_at": day, "text": same})


def test_numbers_beyond_the_scored_cut_do_not_make_a_pair_templated():
    day = datetime(2026, 12, 15, 6, tzinfo=UTC)
    same = "The index closed at 412 points."
    long = same + " x" * MAX_EXTRACT_CHARS + " Earlier it touched 398 and 405."  # past the cut scoring reads
    assert not g.templated({"published_at": day, "text": long}, {"published_at": day, "text": same})


def test_a_sheet_row_carries_no_score_band_or_publisher_and_sheet_b_swaps():
    drawn, _ = g.draw(_pairs(), random.Random(1))
    drawn = [d | {"new": d["new"] | {"publisher": "Outlet One"},
                  "candidate": d["candidate"] | {"publisher": "Outlet Two"}} for d in drawn]
    key, a, b = g.sheets(drawn, random.Random(2))
    assert len(a) == len(b) == len(key) == len(drawn)
    for row in a + b:
        assert set(row) == {"pair_id", "title_a", "text_a", "title_b", "text_b"}
        flat = json.dumps(row)
        assert "Outlet" not in flat and "0.5-0.6" not in flat and "0.55" not in flat
    b_by = {r["pair_id"]: r for r in b}
    assert [r["pair_id"] for r in a] != [r["pair_id"] for r in b], "a different shuffle"
    for row in a:
        other, k = b_by[row["pair_id"]], key[row["pair_id"]]
        assert (other["title_a"], other["text_a"]) == (row["title_b"], row["text_b"])
        assert row["title_a"].startswith("New title")
        assert row["text_a"].startswith("NEW DELHI, Dec 15 (PTI)"), "datelines and wire tags kept"
        assert k["band"] and k["draw_probability"] and k["new_id"].startswith("new-")


def test_both_texts_are_cut_where_the_detector_cuts_them():
    long = {"title": "t", "text": "x" * (MAX_EXTRACT_CHARS * 2)}
    pair = _pair(1, 0.95) | {"band": "0.9-1.0", "stratum": "band", "draw_probability": 1.0,
                             "new": long, "candidate": long}
    key, (row,), _ = g.sheets([pair], random.Random(0))
    assert len(row["text_a"]) == len(row["text_b"]) == MAX_EXTRACT_CHARS == 12000
    (k,) = key.values()
    assert (k["asymmetric"], k["shingles_own"], k["shingles_candidate"]) == (False, 300, 300)


def test_wilson_bounds_for_40_of_40_and_39_of_40():
    assert g.wilson(40, 40) == pytest.approx((0.91238, 1.0), abs=1e-4)
    assert g.wilson(39, 40) == pytest.approx((0.87118, 0.99557), abs=1e-4)


def _key(*pairs: tuple[str, float, float, str]) -> dict:
    return {p: {"cont_dup": cd, "draw_probability": prob, "language_new": lang} for p, cd, prob, lang in pairs}


def test_weighted_precision_on_a_hand_worked_example():
    # band X: population 100, 2 drawn (weight 50 each), one yes; band Y: population 10, 2 drawn (weight 5), both yes.
    # X sits exactly at t: at or above, not above.
    key = _key(("x1", 0.8, 0.02, "en"), ("x2", 0.8, 0.02, "en"), ("y1", 0.95, 0.2, "en"), ("y2", 0.95, 0.2, "en"))
    row = g.precision_at(key, {"x1": True, "x2": False, "y1": True, "y2": True}, 0.8)
    assert (row["n"], row["k"], row["raw"]) == (4, 3, 0.75)
    assert row["weighted"] == pytest.approx(60 / 110)
    assert row["false_positives"] == ["x2"]
    assert g.precision_at(key, {"x1": True, "x2": False, "y1": True, "y2": True}, 0.9)["n"] == 2


def test_the_098_claim_needs_40_pairs_and_no_false_positive_and_prints_its_wilson_lower_bound():
    assert g.claim(40, 40) == "0.98 claim: MET (Wilson 95% lower bound 0.912)"
    assert g.claim(39, 39) == "0.98 claim: NOT MET (Wilson 95% lower bound 0.910)"
    assert g.claim(100, 99) == "0.98 claim: NOT MET (Wilson 95% lower bound 0.946)"
    assert g.claim(0, 0) == "0.98 claim: NOT MET (Wilson 95% lower bound -)"


def test_unsure_counts_as_no(tmp_path):
    path = tmp_path / "labels.jsonl"
    path.write_text("\n".join(json.dumps({"pair_id": p, "label": lab})
                              for p, lab in [("a", "yes"), ("b", "no"), ("c", "unsure")]))
    assert g.read_labels(path) == {"a": True, "b": False, "c": False}
    path.write_text(json.dumps({"pair_id": "a", "label": "maybe"}))
    with pytest.raises(SystemExit):
        g.read_labels(path)


def test_kappa_on_a_hand_worked_example():
    # observed 3/4; expected (2*1 + 2*3) / 16 = 0.5; kappa (0.75 - 0.5) / 0.5
    a = {"p1": True, "p2": True, "p3": False, "p4": False}
    b = {"p1": True, "p2": False, "p3": False, "p4": False}
    raw, kappa, disagree = g.agreement(a, b)
    assert (raw, kappa, disagree) == (0.75, 0.5, ["p2"])


def test_an_out_dir_inside_the_repository_is_refused(tmp_path):
    repo = Path(g.__file__).resolve().parents[1]
    with pytest.raises(SystemExit):
        g.outside_repo(repo / ".context" / "gold")
    assert g.outside_repo(tmp_path / "gold") == (tmp_path / "gold").resolve()


def _write_key_and_labels(tmp_path, labels: list[tuple[str, str]], failed: int = 0) -> tuple[Path, Path]:
    key = tmp_path / "key.json"
    pairs = _key(("p1", 0.9, 1.0, "en"), ("p2", 0.95, 1.0, "en"))
    pairs["p1"] |= {"templated": True, "asymmetric": False}
    pairs["p2"] |= {"templated": False, "asymmetric": True}
    key.write_text(json.dumps({"failed_queries": failed, "pairs": pairs}))
    path = tmp_path / "labels.jsonl"
    path.write_text("\n".join(json.dumps({"pair_id": p, "label": lab}) for p, lab in labels))
    return key, path


def test_a_duplicated_pair_id_in_the_labels_is_refused(tmp_path):
    _, path = _write_key_and_labels(tmp_path, [("p1", "yes"), ("p2", "no"), ("p1", "no")])
    with pytest.raises(SystemExit, match="p1"):
        g.read_labels(path)


def test_scoring_refuses_a_key_pair_with_no_label(tmp_path):
    key, path = _write_key_and_labels(tmp_path, [("p1", "yes")])
    with pytest.raises(SystemExit, match="p2"):
        g.score(key, path)


def test_scoring_warns_when_candidate_queries_failed(tmp_path, capsys):
    key, path = _write_key_and_labels(tmp_path, [("p1", "yes"), ("p2", "yes")], failed=3)
    g.score(key, path)
    assert "WARNING: 3 candidate queries failed" in capsys.readouterr().out
    key, path = _write_key_and_labels(tmp_path, [("p1", "yes"), ("p2", "yes")])
    g.score(key, path)
    assert "WARNING" not in capsys.readouterr().out


def test_the_disagreements_file_may_not_land_inside_the_repository(monkeypatch, tmp_path):
    a, b = tmp_path / "a.jsonl", tmp_path / "b.jsonl"
    for path in (a, b):
        path.write_text(json.dumps({"pair_id": "p1", "label": "yes"}))
    monkeypatch.setattr(g, "REPO", tmp_path)
    with pytest.raises(SystemExit):
        g.agree(a, b)
    assert not (tmp_path / "disagreements.txt").exists()


def test_a_missing_read_only_url_is_one_clear_line(monkeypatch, tmp_path):
    monkeypatch.delenv("PROD_RO_DATABASE_URL", raising=False)
    with pytest.raises(SystemExit, match="PROD_RO_DATABASE_URL"):
        asyncio.run(g.sample(tmp_path / "gold", 7, 10, 7))


def test_scoring_splits_precision_by_stratum_flag_and_prints_the_bound(tmp_path, capsys):
    key, path = _write_key_and_labels(tmp_path, [("p1", "yes"), ("p2", "no")])
    g.score(key, path)
    out = capsys.readouterr().out
    t9 = out.split("t 0.9:")[1].split("t ")[0]
    assert "templated yes: 1 of 1 yes (1.000)" in t9 and "templated no: 0 of 1 yes (0.000)" in t9
    assert "asymmetric yes: 0 of 1 yes (0.000)" in t9 and "asymmetric no: 1 of 1 yes (1.000)" in t9
    assert "0.98 claim: NOT MET (Wilson 95% lower bound 0.095)" in t9


def _labels(path: Path, rows: list[tuple[str, str]]) -> Path:
    path.write_text("".join(json.dumps({"pair_id": p, "label": lab}) + "\n" for p, lab in rows))
    return path


def test_merge_takes_agreements_and_the_adjudicator_on_disagreements(tmp_path):
    a = _labels(tmp_path / "a.jsonl", [("p1", "yes"), ("p2", "no"), ("p3", "yes"), ("p4", "unsure")])
    b = _labels(tmp_path / "b.jsonl", [("p1", "yes"), ("p2", "yes"), ("p3", "no"), ("p4", "no")])
    adj = _labels(tmp_path / "adj.jsonl", [("p2", "yes"), ("p3", "yes"), ("p1", "no")])  # p1 agreed: ignored
    out = tmp_path / "labels.jsonl"
    g.merge(a, b, adj, out)
    assert g.read_labels(out) == {"p1": True, "p2": True, "p3": True, "p4": False}


def test_merge_refuses_a_disagreement_with_no_adjudicated_label(tmp_path):
    a = _labels(tmp_path / "a.jsonl", [("p1", "yes"), ("p2", "no")])
    b = _labels(tmp_path / "b.jsonl", [("p1", "no"), ("p2", "yes")])
    adj = _labels(tmp_path / "adj.jsonl", [("p1", "yes")])
    with pytest.raises(SystemExit, match="p2"):
        g.merge(a, b, adj, tmp_path / "labels.jsonl")
    assert not (tmp_path / "labels.jsonl").exists()


def test_merge_refuses_readers_who_labelled_different_pairs(tmp_path):
    a = _labels(tmp_path / "a.jsonl", [("p1", "yes"), ("p2", "no")])
    b = _labels(tmp_path / "b.jsonl", [("p1", "yes")])
    with pytest.raises(SystemExit, match="p2"):
        g.merge(a, b, _labels(tmp_path / "adj.jsonl", []), tmp_path / "labels.jsonl")


def test_the_reader_instructions_carry_the_fixed_rules():
    text = g.INSTRUCTIONS.lower()
    for rule in ("yes / no / unsure", "same incident and the same text", "in their own words", "template",
                 "unsure counts as no", "longer piece", "any file other than the sheet"):
        assert rule in text, rule


def test_the_sheets_and_instructions_go_to_a_folder_without_the_key(tmp_path):
    drawn, _ = g.draw(_pairs(), random.Random(1))
    key, a, b = g.sheets(drawn, random.Random(2))
    g._write(tmp_path, a, b, {"pairs": key})
    assert sorted(p.name for p in (tmp_path / "sheets").iterdir()) == ["instructions.md", "sheet_a.jsonl", "sheet_b.jsonl"]
    assert (tmp_path / "sheets" / "instructions.md").read_text() == g.INSTRUCTIONS
    assert set(json.loads((tmp_path / "key.json").read_text())["pairs"]) == set(key)
    rows = [json.loads(line) for line in (tmp_path / "sheets" / "sheet_b.jsonl").read_text().splitlines()]
    assert {r["pair_id"] for r in rows} == set(key)
