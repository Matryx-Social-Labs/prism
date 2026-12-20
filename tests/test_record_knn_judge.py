"""tools/record_knn_judge's pure parts (T-037 phase 3e-2b): no database, no model."""

import pytest

from tools import record_knn_judge as rk

# One headline in each script the picker tests, so the fixtures carry no literal non-ASCII text.
SCRIPT_TEXT = {"hi": "\u092d\u093e\u0930\u0924 \u0916\u092c\u0930", "kn": "\u0cb8\u0cc1\u0ca6\u0ccd\u0ca6\u0cbf \u0cb8\u0cc1\u0ca6\u0ccd\u0ca6\u0cbf",
               "ml": "\u0d35\u0d3e\u0d7c\u0d24\u0d4d\u0d24 \u0d35\u0d3e\u0d7c\u0d24\u0d4d\u0d24", "ta": "\u0b9a\u0bc6\u0baf\u0bcd\u0ba4\u0bbf \u0b9a\u0bc6\u0baf\u0bcd\u0ba4\u0bbf",
               "or": "\u0b16\u0b2c\u0b30 \u0b16\u0b2c\u0b30"}


def test_serve_appends_at_most_rows_knn_records_that_the_whole_text_list_lacks():
    base = [f"t{i}" for i in range(12)]  # a full text list: 12 rows
    knn = ["t11", "k1", "t0", "k2", "k3", "k4"]
    top, added = rk.serve(base, knn, rows=3)
    # t11 sits at text rank 12 and t0 at rank 1: both already on the page, never re-added
    assert added == ["k1", "k2", "k3"]
    assert top == base[:10]  # the tail lands after the text list: nothing enters the top 10


def test_serve_fills_the_places_a_short_text_list_leaves():
    top, added = rk.serve(["t0", "t1"], ["k1", "t1", "k2", "k3", "k4"], rows=3)
    assert added == ["k1", "k2", "k3"]
    assert top == ["t0", "t1", "k1", "k2", "k3"]
    assert rk.serve([], [], rows=3) == ([], [])
    # FILL (information only) is the same rule with rows = K
    assert rk.serve(["t0"], [f"k{i}" for i in range(20)], rows=rk.K)[0] == ["t0", *[f"k{i}" for i in range(9)]]


def _scores(**over):
    ok = {"added": {"all": (40, 120), "non-entity": (30, 90)}, "mrr": {"SERVE": 0.70, "BASE_P": 0.60}, "wins": 30,
          "losses": 10, "groups": {"indian": {"SERVE": 0.5, "BASE_P": 0.4}, "cross-language": {"SERVE": 0.4, "BASE_P": 0.3}},
          "per_language": {"hi": {"SERVE": 0.5, "BASE_P": 0.5}}, "request_ms": 60.0, "disk_bytes": rk.DISK_MAX}
    return {**ok, **over}


def test_bar_passes_only_on_every_clause_at_its_edge():
    assert rk.bar(**_scores()) == (True, [])


@pytest.mark.parametrize("over, clause", [
    ({"added": {"all": (39, 120), "non-entity": (30, 90)}}, "(a)"),     # 39/120 < 1 in 3
    ({"added": {"all": (39, 118), "non-entity": (30, 90)}}, "(a)"),     # 117 < 118: one row short of 1 in 3
    ({"added": {"all": (40, 120), "non-entity": (29, 90)}}, "(a)"),     # the non-entity reading fails alone
    ({"added": {"all": (0, 0), "non-entity": (0, 0)}}, "(a)"),          # nothing added is not a pass
    ({"mrr": {"SERVE": 0.6999, "BASE_P": 0.60}}, "(b)"),
    ({"wins": 29}, "(b)"),                                             # 29 < 3 x 10
    ({"groups": {"indian": {"SERVE": 0.39, "BASE_P": 0.4}, "cross-language": {"SERVE": 0.4, "BASE_P": 0.3}}}, "(c)"),
    ({"groups": {"indian": {"SERVE": 0.5, "BASE_P": 0.4}, "cross-language": {"SERVE": 0.29, "BASE_P": 0.3}}}, "(c)"),
    ({"per_language": {"hi": {"SERVE": 0.49, "BASE_P": 0.5}}}, "(c)"),
    ({"request_ms": 60.01}, "(d)"),
    ({"request_ms": None}, "(d)"),                                     # not measured is not a pass
    ({"disk_bytes": rk.DISK_MAX + 1}, "(e)"),
    ({"disk_bytes": None}, "(e)"),
])
def test_bar_fails_and_names_the_clause(over, clause):
    ok, failed = rk.bar(**_scores(**over))
    assert ok is False
    assert {f[:3] for f in failed} == {clause}


def test_bar_wins_clause_with_no_losses_needs_a_win():
    assert rk.bar(**_scores(wins=0, losses=0))[0] is False
    assert rk.bar(**_scores(wins=1, losses=0))[0] is True


def _cand(eid, title="An English title", heads=(), slugs=("outlet",)):
    return {"id": eid, "title": title, "summary": "s", "headlines": [{"lang": lg, "title": t} for lg, t in heads],
            "slugs": list(slugs)}


def test_pick_takes_each_language_in_sample_order_once_and_skips_excluded_and_feed_only():
    comp = {"en": {"known-item": 2}, "hi": {"cross-language": 1}, "kn": {"entity": 1}}
    cands = [
        _cand("g", title="12 34", heads=[("kn", "Latin text with a kn tag")]),  # tag without the script: not kn
        _cand("a", heads=[("hi", SCRIPT_TEXT["hi"])]),
        _cand("b", heads=[("hi", SCRIPT_TEXT["hi"]), ("kn", SCRIPT_TEXT["kn"])]),
        _cand("x", heads=[("kn", SCRIPT_TEXT["kn"])]),
        _cand("c", slugs=("nvd", "cisa_kev")),          # feed-only: never a seed
        _cand("d"), _cand("e"), _cand("f"),
    ]
    picks = rk.pick(cands, excluded={"x"}, composition=comp)
    assert [(p["id"], p["qlang"]) for p in picks] == [("a", "hi"), ("b", "kn"), ("d", "en"), ("e", "en")]


def test_pick_raises_when_the_sample_is_too_small():
    with pytest.raises(SystemExit, match="hi"):
        rk.pick([_cand("a")], excluded=set(), composition={"hi": {"entity": 1}})


def test_fresh_rows_numbers_per_language_and_holds_the_composition():
    comp = {"en": {"known-item": 1, "entity": 1}, "hi": {"cross-language": 1}}
    picks = [{"id": "11111111-1111-1111-1111-111111111111", "qlang": "en"},
             {"id": "22222222-2222-2222-2222-222222222222", "qlang": "en"},
             {"id": "33333333-3333-3333-3333-333333333333", "qlang": "hi"}]
    queries = {"11111111-1111-1111-1111-111111111111": {"query": "a b", "kind": "entity"},
               "22222222-2222-2222-2222-222222222222": {"query": "c d", "kind": "known-item"},
               "33333333-3333-3333-3333-333333333333": {"query": "e f", "kind": "cross-language"}}
    rows = rk.fresh_rows(picks, queries, composition=comp, as_of="2026-12-20")
    assert [r["id"] for r in rows] == ["f-en-01", "f-en-02", "f-hi-01"]
    assert rows[0]["targets"] == ["11111111-1111-1111-1111-111111111111"]
    assert rows[0]["judged"] == {"11111111-1111-1111-1111-111111111111": True}
    with pytest.raises(SystemExit, match="composition"):
        rk.fresh_rows(picks, {**queries, picks[1]["id"]: {"query": "c d", "kind": "entity"}}, composition=comp,
                      as_of="2026-12-20")
    with pytest.raises(SystemExit, match="empty"):
        rk.fresh_rows(picks, {**queries, picks[0]["id"]: {"query": " ", "kind": "entity"}}, composition=comp,
                      as_of="2026-12-20")


def test_batch_passes_at_nine_in_ten_controls():
    assert rk.batch_passes(9, 10) is True
    assert rk.batch_passes(8, 10) is False
    assert rk.batch_passes(0, 0) is False


def test_combine_counts_a_tail_row_only_when_both_judges_say_relevant():
    first = {("q", "a"): True, ("q", "b"): True, ("q", "c"): True, ("q", "t"): False}
    second = {("q", "a"): True, ("q", "b"): False}
    tail = {("q", "a"), ("q", "b"), ("q", "c")}
    got = {(j["id"], j["event_id"]): j["relevant"] for j in rk.combine(first, second, tail)}
    # a: both yes; b: one no -> not relevant; c: no second verdict -> left unjudged; t: not a tail row, one judge
    assert got == {("q", "a"): True, ("q", "b"): False, ("q", "t"): False}
