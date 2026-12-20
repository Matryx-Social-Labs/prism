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
