"""The search bench's arithmetic and the judged set's shape (T-037). No database."""

import collections
import json
from pathlib import Path

import pytest

from api.routes.search import search_words
from tools.search_bench import (
    GOLD,
    _engine,
    apply_judgements,
    by_group,
    capped,
    cross_fit_caps,
    id_parity,
    kept_rows,
    noise_pass,
    reciprocal_rank,
    rrf,
    tail,
    unjudged_pairs,
)

JUDGED = {"a": True, "b": False, "c": True}

SEED = "11111111-1111-1111-1111-111111111111"
OTHER = "22222222-2222-2222-2222-222222222222"
THIRD = "33333333-3333-3333-3333-333333333333"
JUDGE = "model-judged (a-judge-model) 2026-12-17"
GOLD_ROWS = [
    {"id": "en-01", "query": "q", "kind": "known-item", "targets": [SEED], "judged": {SEED: True}},
    {"id": "en-02", "query": "r", "kind": "entity", "targets": [OTHER], "judged": {OTHER: True}},
]


def test_a_judgement_adds_a_relevant_result():
    out = apply_judgements(GOLD_ROWS, [{"id": "en-01", "event_id": OTHER, "relevant": True}], JUDGE)
    assert out[0]["judged"] == {SEED: True, OTHER: True}
    assert out[1] == GOLD_ROWS[1]
    assert GOLD_ROWS[0]["judged"] == {SEED: True}  # the input is not mutated


def test_a_judgement_adds_an_irrelevant_result():
    out = apply_judgements(GOLD_ROWS, [{"id": "en-02", "event_id": THIRD, "relevant": False}], JUDGE)
    assert out[1]["judged"] == {OTHER: True, THIRD: False}
    assert out[1]["query"] == "r" and [r["id"] for r in out] == ["en-01", "en-02"]


def test_each_judgement_records_who_judged_it_and_a_seed_target_never_does():
    first = apply_judgements(GOLD_ROWS, [{"id": "en-01", "event_id": OTHER, "relevant": True},
                                         {"id": "en-01", "event_id": SEED, "relevant": True}], JUDGE)
    out = apply_judgements(first, [{"id": "en-01", "event_id": THIRD, "relevant": False}], "another judge")
    assert out[0]["judged_by"] == {OTHER: JUDGE, THIRD: "another judge"}
    assert "judged_by" not in out[1]


def test_an_unknown_query_id_is_refused():
    with pytest.raises(ValueError, match="en-99"):
        apply_judgements(GOLD_ROWS, [{"id": "en-99", "event_id": OTHER, "relevant": True}], JUDGE)


def test_a_malformed_event_id_is_refused():
    with pytest.raises(ValueError, match="not-an-id"):
        apply_judgements(GOLD_ROWS, [{"id": "en-01", "event_id": "not-an-id", "relevant": True}], JUDGE)


def test_a_non_bool_judgement_is_refused():
    for bad in (None, "true", 1):
        with pytest.raises(ValueError, match="relevant"):
            apply_judgements(GOLD_ROWS, [{"id": "en-01", "event_id": OTHER, "relevant": bad}], JUDGE)


def test_a_seed_target_is_never_flipped_to_false():
    out = apply_judgements(GOLD_ROWS, [{"id": "en-01", "event_id": SEED, "relevant": False}], JUDGE)
    assert out[0]["judged"] == {SEED: True}


def test_relevant_at_rank_one_scores_one():
    assert reciprocal_rank(["a", "b"], JUDGED) == 1.0


def test_relevant_at_rank_three_scores_a_third():
    assert reciprocal_rank(["b", "x", "c"], JUDGED) == 1 / 3


def test_nothing_relevant_scores_zero():
    assert reciprocal_rank(["b", "x"], JUDGED) == 0.0
    assert reciprocal_rank([], JUDGED) == 0.0


def test_relevant_only_at_rank_eleven_scores_zero():
    assert reciprocal_rank([f"n{i}" for i in range(10)] + ["a"], JUDGED) == 0.0


def test_unjudged_result_is_a_miss():
    # "x" has no judgement: it is not counted relevant, so the first hit is "c" at rank 2.
    assert reciprocal_rank(["x", "c"], JUDGED) == 0.5


def test_groups_carry_their_n():
    scored = [({"lang": "en"}, 1.0), ({"lang": "en"}, 0.0), ({"lang": "hi"}, 0.5)]
    assert by_group(scored, "lang") == {"en": (0.5, 2), "hi": (0.5, 1)}


def test_a_failed_run_does_not_replace_a_successful_one():
    # Run 1 timed out (None), run 2 found "a", run 3 failed again: score from run 2.
    rows = kept_rows([None, ["a", "b"], None])
    assert rows == ["a", "b"]
    assert reciprocal_rank(rows, JUDGED) == 1.0


def test_the_last_successful_run_is_kept():
    assert kept_rows([["b"], ["c"], None]) == ["c"]


def test_a_query_failed_in_every_run_is_reported_and_scores_zero():
    rows = kept_rows([None, None, None])
    assert rows is None
    assert reciprocal_rank(rows or [], JUDGED) == 0.0


def test_search_words_matches_the_route_rule():
    assert search_words("a  Modi a Modi Class 9") == ["Modi", "Class", "9"]
    assert search_words("a") == ["a"]
    assert search_words("   ") == []
    assert len(search_words("one two three four five six seven")) == 6


def test_gold_file_shape():
    rows = [json.loads(line) for line in Path(GOLD).read_text().splitlines() if line.strip()]
    assert len(rows) == 100
    langs = collections.Counter(r["lang"] for r in rows)
    assert langs.pop("en") == 50
    assert len(langs) == 5 and set(langs.values()) == {10}
    assert len({r["id"] for r in rows}) == 100
    for r in rows:
        assert r["targets"], r["id"]
        assert r["kind"] in {"known-item", "entity", "cross-language"}, r["id"]
        assert all(r["judged"].get(t) is True for t in r["targets"]), r["id"]
        assert r["query"].strip() and r["provenance"], r["id"]


def test_engine_accepts_a_libpq_sslmode_url():
    # The read-only URL carries sslmode=require; asyncpg only knows ssl=.
    engine = _engine("postgresql://u:p@h:5432/d?sslmode=require")

    assert engine.url.drivername == "postgresql+asyncpg"
    # tools/_tls.engine_tls hands the mode to asyncpg in connect_args (tests/test_prod_url_tls.py).
    assert dict(engine.url.query) == {}


@pytest.mark.parametrize("argv", [["--judge", "someone"], ["--apply-judgements", "x.jsonl", "--judge", "j", "--partial"]])
def test_bench_refuses_a_judge_without_judgements_and_partial_with_them(argv, monkeypatch, capsys):
    from tools import search_bench

    monkeypatch.setattr("sys.argv", ["search_bench", *argv])
    with pytest.raises(SystemExit) as stop:
        search_bench.main()
    assert stop.value.code == 2, "an argument error, before the gold file or a database is read"
    assert "--apply-judgements" in capsys.readouterr().err


def test_id_parity_reads_the_gold_number():
    assert [id_parity(q) for q in ("en-01", "en-02", "hi-10", "ta-07")] == [1, 0, 0, 1]


def test_each_half_is_capped_by_the_other_halfs_90th_percentile():
    # odd ids hold 0.10..0.19 (p90 nearest rank = 0.18), even ids 0.30..0.39 (p90 = 0.38)
    dists = {f"en-{2 * i + 1:02d}": 0.10 + i / 100 for i in range(10)}
    dists |= {f"en-{2 * i + 2:02d}": 0.30 + i / 100 for i in range(10)}
    caps = cross_fit_caps(dists)
    assert caps[1] == pytest.approx(0.38)  # odd queries capped by the EVEN half
    assert caps[0] == pytest.approx(0.18)


def test_a_half_with_no_seed_distances_leaves_the_other_uncapped_by_none():
    assert cross_fit_caps({"en-01": 0.2}) == {0: 0.2, 1: None}


def test_capped_keeps_order_and_drops_rows_past_the_cap():
    assert capped([("a", 0.1), ("b", 0.25), ("c", 0.2), ("d", 0.3)], 0.25) == ["a", "b", "c"]
    assert capped([("a", 0.1)], None) == []


def test_tail_fills_the_text_list_with_unlisted_knn_records_to_ten():
    base = [f"t{i}" for i in range(7)]
    assert tail(base, ["t3", "k1", "k1", "k2", "k3", "k4"]) == [*base, "k1", "k2", "k3"]


def test_tail_never_reorders_or_cuts_a_full_text_list():
    base = [f"t{i}" for i in range(11)]
    assert tail(base, ["k1"]) == base[:10]


def test_rrf_sums_both_lists_and_breaks_ties_by_first_appearance():
    # a: 1/61 + 1/62; b: 1/62; k: 1/61 (text first, so a tie with b's rank goes to the text row)
    assert rrf(["a", "b"], ["k", "a"]) == ["a", "k", "b"]
    assert rrf(["x"], ["y"]) == ["x", "y"] and rrf(["x"], ["x"]) == ["x"]


def test_rrf_lifts_a_text_row_from_below_ten():
    text_list = [f"t{i}" for i in range(11)]
    knn = ["t10"]
    assert rrf(text_list, knn)[0] == "t10"
    assert len(rrf(text_list, knn)) == 10


def test_the_blind_dump_order_does_not_depend_on_which_arm_showed_a_row():
    judged = {"en-01": {"j": True}, "en-02": {}}
    arms = {"A": {"en-01": ["z", "j", "m"], "en-02": ["b"]}, "B": {"en-01": ["a", "m"], "en-02": ["c", "b"]}}
    flipped = dict(reversed(arms.items()))
    want = [("en-01", "a"), ("en-01", "m"), ("en-01", "z"), ("en-02", "b"), ("en-02", "c")]
    assert unjudged_pairs(arms, judged) == unjudged_pairs(flipped, judged) == want


def test_the_noise_clause_needs_twice_as_many_wins_as_losses():
    assert noise_pass(4, 2) and noise_pass(3, 0) and noise_pass(0, 0)
    assert not noise_pass(3, 2) and not noise_pass(0, 1)
