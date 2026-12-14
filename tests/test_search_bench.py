"""The search bench's arithmetic and the judged set's shape (T-037). No database."""

import collections
import json
from pathlib import Path

from api.routes.search import search_words
from tools.search_bench import GOLD, by_group, kept_rows, reciprocal_rank

JUDGED = {"a": True, "b": False, "c": True}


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
