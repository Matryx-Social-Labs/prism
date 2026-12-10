"""tools/gold_attaches: the human check on the verifier is scored honestly."""

import csv
import json

from tools import gold_attaches


def _sheet(path, answers):
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=gold_attaches.COLUMNS)
        w.writeheader()
        for i, (pair, a) in enumerate(answers.items(), 1):
            w.writerow({"n": i, "pair": pair, "answer": a})


def test_scoring_counts_only_agreed_answers_and_reads_every_floor(tmp_path, capsys):
    key = {"population": {"entity_overlap|same": 10, "entity_overlap|different": 10},
           "pairs": {"p1": {"tier": "entity_overlap", "same": 0.95, "follows": 0.1},
                     "p2": {"tier": "entity_overlap", "same": 0.9, "follows": 0.2},
                     "p3": {"tier": "entity_overlap", "same": 0.1, "follows": 0.9},
                     "p4": {"tier": "entity_overlap", "same": 0.05, "follows": 0.1}}}
    (tmp_path / "k.json").write_text(json.dumps(key))
    _sheet(tmp_path / "a.csv", {"p1": "Same", "p2": "s", "p3": "follow-up", "p4": "different"})
    _sheet(tmp_path / "b.csv", {"p1": "same", "p2": "d", "p3": "f", "p4": "unsure"})
    gold_attaches.score([tmp_path / "a.csv", tmp_path / "b.csv"], tmp_path / "k.json")
    out = capsys.readouterr().out
    assert "3 pairs with one agreed answer" in out, "p2 is disputed; p4's unsure leaves the one definite answer"
    assert "verifier at 0.85: attaches 1, precision 1.0, recall 1.0" in out
    assert "follow-up links at 0.85: 1 written, 1 labelled follow-up" in out


FLOORS = (("prism_event_verify_min", 0.85), ("prism_proposal_verify_min", 0.65), ("prism_follow_up_min", 0.85))


def _floors(monkeypatch):
    from common.config import get_settings

    for name, value in FLOORS:
        monkeypatch.setattr(get_settings(), name, value)


def _pair(tier, same, lang, top5, truth="same", follows=0.1, key_same=None):
    """key_same: the verdict the sample was stratified on, when the stored one has moved since."""
    return {"tier": tier, "band": gold_attaches.band(same if key_same is None else key_same), "same": same,
            "follows": follows, "lang": lang, "top5": top5, "truth": truth}


def test_tier_recall_reweights_to_the_window_and_drops_only_the_removed_tiers(monkeypatch):
    _floors(monkeypatch)
    population = {("embedding", "same"): 90, ("embedding", "likely same"): 20,
                  ("title_time", "same"): 10, ("entity_overlap", "different"): 50}
    rows = [_pair("embedding", 0.9, "kn", False),          # only the tier reached it
            _pair("embedding", 0.9, "kn", True),           # the gist top 5 reached it too
            _pair("embedding", 0.9, "en", True, "different"),  # labelled, not same: weighs its cell, not the recall
            _pair("title_time", 0.9, "ta", False),         # the title tier stays
            _pair("embedding", 0.7, "kn", True),           # passes as a proposal, not as gist-only
            _pair("entity_overlap", 0.1, "en", True)]      # the verdict refuses it either way
    got = {r["row"]: r for r in gold_attaches.tier_recall(rows, population)}
    # weights: (embedding, same) 90/3 = 30 each, likely same 20, title 10, entity 50
    assert got["overall"]["n"] == 5
    assert got["overall"]["with"] == (90 / 140, 4)
    assert got["overall"]["without"] == (60 / 140, 3)
    assert got["overall"]["strict"] == (40 / 140, 2)
    assert got["kn"]["n"] == 3 and got["kn"]["with"] == (1.0, 3) and got["kn"]["without"] == (50 / 80, 2)
    assert got["ta"]["without"] == (1.0, 1)


def test_a_proposal_jev_calls_a_later_development_does_not_count_as_reached(monkeypatch):
    _floors(monkeypatch)
    rows = [_pair("embedding", 0.7, "kn", True, follows=0.9),  # over the proposal floor, but a follow-up
            _pair("embedding", 0.9, "kn", True)]
    got = gold_attaches.tier_recall(rows, {("embedding", "likely same"): 10, ("embedding", "same"): 10})[0]
    assert got["with"] == (0.5, 1)


def test_a_pair_weighs_by_the_band_it_was_sampled_in_not_its_re_judged_one(monkeypatch):
    _floors(monkeypatch)
    rows = [_pair("embedding", 0.9, "kn", False, key_same=0.2),  # sampled as likely different, re-judged 0.9
            _pair("embedding", 0.9, "kn", True)]
    got = gold_attaches.tier_recall(rows, {("embedding", "likely different"): 90, ("embedding", "same"): 10})[0]
    assert got["without"] == (0.1, 1), "the first pair stands for 90 of the window, the second for 10"


def test_kappa_is_one_on_perfect_agreement_and_undefined_on_a_constant():
    assert gold_attaches.kappa(["a", "b", "a"], ["a", "b", "a"]) == 1.0
    assert gold_attaches.kappa(["a", "a"], ["a", "a"]) is None


def test_a_pushed_task_shows_the_sheets_text_and_hides_the_machines_answer():
    row = {"pair": "p1", "record_headline": "R", "record_summary": "RS", "record_first_reported": "2026-09-21 10:00",
           "article_outlet": "sakshi", "article_published": "2026-09-27 08:00", "article_language": "te",
           "article_title_as_printed": "T", "article_headline_english": "H", "article_summary_english": "S"}
    key = {"pairs": {"p1": {"tier": "entity_overlap", "same": 0.1, "follows": 0.93}}}
    payload = gold_attaches._task_payload(row, key)
    assert payload["kind"] == "attach_identity"
    assert payload["record"]["headline"] == "R" and payload["article"]["title"] == "T"
    assert {k for k in payload if k.startswith("_")} == {"_pair", "_tier", "_same", "_follows"}
