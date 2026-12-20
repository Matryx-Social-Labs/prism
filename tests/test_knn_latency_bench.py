"""tools/knn_latency_bench's pure parts (T-037 phase 3e-2a): no database, no docker."""

import pytest

from tools import knn_latency_bench as bench


def test_next_chunk_doubles_when_fast_halves_when_slow_and_stays_in_bounds():
    assert bench.next_chunk(500, 0.4) == 1000
    assert bench.next_chunk(4000, 0.1) == bench.CHUNK_MAX
    assert bench.next_chunk(1000, 2.0) == 1000
    assert bench.next_chunk(1000, 3.5) == 500
    assert bench.next_chunk(bench.CHUNK_MIN, 4.9) == bench.CHUNK_MIN


def test_cpu_factor_is_the_largest_median_ratio_and_never_below_one():
    prod = {"vector": [0.30, 0.20, 0.25], "halfvec": [0.60, 0.50, 0.40], "sort": [0.1, 0.1, 0.1]}
    local = {"vector": [0.10, 0.10, 0.10], "halfvec": [0.25, 0.25, 0.25], "sort": [0.2, 0.2, 0.2]}
    assert bench.cpu_factor(prod, local) == pytest.approx(2.5)
    assert bench.cpu_factor({"vector": [0.1]}, {"vector": [0.3]}) == 1.0


def test_share_cap_adds_the_share_to_the_measured_baseline():
    assert bench.share_cap_bytes(300 * bench.MIB, 2.0) == 300 * bench.MIB + 2 * bench.GIB


def test_verdict_needs_time_disk_and_recall_together():
    ok = {"embed_p50_ms": 12.0, "knn_p50_ms": 20.0, "factor": 2.0, "disk_read_bytes": 0,
          "recall": 0.80, "full_recall": 0.81, "recall_exempt": False}
    assert bench.verdict(**ok) == (True, [])
    # 12 + 20 x 2.5 = 62 ms: over the bar
    assert bench.verdict(**{**ok, "factor": 2.5})[0] is False
    assert bench.verdict(**{**ok, "disk_read_bytes": bench.DISK_READ_PASS_MAX + 1})[0] is False
    assert bench.verdict(**{**ok, "recall": 0.78})[0] is False
    assert bench.verdict(**{**ok, "recall": 0.10, "recall_exempt": True}) == (True, [])


def test_recall_at_10_cuts_at_ten_and_skips_an_empty_reference():
    lists = {"a": ["x", "y", *[f"n{i}" for i in range(8)], "z"], "b": ["p"], "c": ["q"]}
    ref = {"a": ["x", "z"], "b": ["p", "r"], "c": []}
    # a: z is 11th, so 1 of 2; b: 1 of 2; c skipped
    assert bench.recall_at_10(lists, ref) == 0.5


def test_full_reference_is_share_2_ef_100_never_a_post_hoc_row():
    row = lambda scenario, ef, recall, option="FULL": {  # noqa: E731
        "option": option, "scenario": scenario, "passes": [{"ef": ef, "recall": recall}]}
    results = [row("SHARE-2.0+T", 100, 0.1), row("SHARE-2.0", 40, 0.2), row("SHARE-2.0", 100, 0.9, "HALF"),
               row("SHARE-2.0", 100, 0.88)]
    assert bench.full_reference(results) == 0.88
    with pytest.raises(SystemExit):
        bench.full_reference(results[:3])


def test_mark_gives_the_rule_on_share_2_and_labels_post_hoc():
    assert bench.mark("SHARE-2.0", True, []) == "PASS"
    assert bench.mark("SHARE-2.0", False, ["time"]) == "fail: time"
    assert bench.mark("SHARE-2.0+T", True, []) == "PASS (post hoc, information only)"
    assert bench.mark("SHARE-1.0+T", True, []) == bench.mark("WARM", True, []) == bench.mark("COLD", False, ["x"]) == ""


def test_runs_one_fresh_run_per_ef_and_post_hoc_only_with_tables():
    plain = bench.runs(False)
    assert plain[0] == ("COLD", None, 100)
    assert len(plain) == 1 + len(bench.EFS) * (1 + len(bench.SHARES))
    assert {ef for _, _, ef in plain[1:]} == set(bench.EFS)
    assert bench.runs(True) == [("SHARE-2.0+T", 2.0, 100), ("SHARE-1.0+T", 1.0, 100),
                                ("SHARE-2.0+T", 2.0, 40), ("SHARE-1.0+T", 1.0, 40)]
