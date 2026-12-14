"""The bench's metric functions (tools/bench_embeddings.py): numpy only, no model, no database."""

import subprocess
import sys

import numpy as np

from tools.bench_embeddings import (
    auc,
    boot_ci,
    gate,
    pool_ranks,
    r_precision,
    ranks_of,
    stratum_of,
    untestable,
)


def test_auc_counts_a_tie_as_half():
    assert auc([0.5, 0.5], [1, 0]) == 0.5
    assert auc([0.9, 0.5, 0.5], [1, 1, 0]) == 0.75


def test_auc_is_nan_with_one_class():
    assert np.isnan(auc([0.1, 0.9], [1, 1]))
    assert np.isnan(auc([0.1, 0.9], [0, 0]))


def test_clustered_bootstrap_of_a_scorer_against_itself_is_zero():
    rng = np.random.default_rng(0)
    s, y = rng.random(40), np.array([1, 0] * 20)
    clusters = [f"e{i // 4}" for i in range(40)]
    lo, hi = boot_ci(lambda v, idx: auc(v[idx], y[idx]), s, s, clusters)
    assert (lo, hi) == (0.0, 0.0)


def test_clustered_bootstrap_resamples_whole_clusters():
    # A model better on one cluster only: per-pair resampling would see 40
    # independent wins; by cluster there are 2 units, so the CI must reach 0.
    a = np.array([1.0] * 20 + [0.0] * 20)
    b = np.zeros(40)
    lo, hi = boot_ci(lambda v, idx: float(v[idx].mean()), a, b, ["x"] * 20 + ["y"] * 20)
    assert lo == 0.0 and hi == 1.0


def _one_hot(labels):
    keys = sorted(set(labels))
    return np.eye(len(keys))[[keys.index(k) for k in labels]].astype("float32")


def test_r_precision_with_a_one_hot_embedder():
    story = ["s1", "s1", "s1", "s2", "s2", None]
    assert r_precision(_one_hot(["s1", "s1", "s1", "s2", "s2", "z"]), story, [0, 3]) == [1.0, 1.0]
    # Member 2 embedded with s2, the unstoried record 5 with s1: query 0's top 2 = {1, 5}, one sibling of two.
    emb = _one_hot(["s1", "s1", "s2", "s2", "s2", "s1"])
    assert r_precision(emb, story, [0])[0] == 0.5


def test_ranks_give_recall_at_k_with_a_one_hot_embedder():
    seeds = _one_hot(["a", "b", "c"])[:2]
    pool = _one_hot(["a", "b", "c"])
    sim = seeds @ pool.T
    assert ranks_of(sim, [(0, 0), (1, 1), (0, 2)]) == [1, 1, 2]  # (seed, pool index); ties rank optimistic


def test_pooled_ranks_leave_the_seed_itself_out():
    # pool = [seed itself, its positive, a distractor]; the seed would outrank its own positive.
    pool = np.array([[1.0, 0.0], [0.8, 0.6], [0.6, 0.8]])
    sim = pool[[0]] @ pool.T
    assert ranks_of(sim, [(0, 1)]) == [2]
    assert pool_ranks(sim, [0], [(0, 1)]) == [1]
    assert pool_ranks(sim, [0], [(0, 2)]) == [2]  # recall@1 misses it, recall@5 finds it


def test_stratum_is_the_non_latin_side():
    assert stratum_of("latin", "latin") == "en"
    assert stratum_of("latin", "kannada") == "kn"
    assert stratum_of("tamil", "latin") == "ta"
    assert stratum_of("devanagari", "latin") == "hi"
    assert stratum_of("telugu", "latin") == "telugu"


def test_gate_passes_only_when_every_stratum_clears_zero_and_speed_holds():
    ok = {"all": 0.01, "kn": 0.02, "ta": 0.03}
    assert gate(ok, ms=30, base_ms=10) is True
    assert gate(ok, ms=31, base_ms=10) is False
    assert gate({**ok, "kn": 0.0}, ms=10, base_ms=10) is False
    assert gate({**ok, "ta": None}, ms=10, base_ms=10) is False  # untestable is not a pass
    assert gate({"all": 0.01, "kn": 0.02}, ms=10, base_ms=10) is False


def test_a_stratum_with_few_clusters_or_one_thin_class_is_untestable():
    meta = [{"cluster": f"e{i}", "y": int(i < 11)} for i in range(12)]  # band kn: 11 same, 1 different
    assert untestable("auc", range(12), meta) is True
    assert untestable("recall", range(12), meta) is False
    assert untestable("recall", range(4), meta) is True
    balanced = [{"cluster": f"e{i}", "y": i % 2} for i in range(10)]
    assert untestable("auc", range(10), balanced) is False


def test_module_imports_without_torch_or_asyncpg():
    code = ("import sys, tools.bench_embeddings; "
            "bad = {'torch', 'asyncpg', 'sentence_transformers'} & set(sys.modules); assert not bad, bad")
    subprocess.run([sys.executable, "-c", code], check=True)
