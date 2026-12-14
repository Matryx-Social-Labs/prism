"""The bench's metric functions (tools/bench_embeddings.py): numpy only, no model, no database."""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

from correlation.verify import gist_text
from tools.bench_embeddings import (
    _batch3_ranks,
    _gist,
    auc,
    boot_ci,
    gate,
    pool_ranks,
    r_precision,
    ranks_of,
    stratum_of,
    untestable,
    verdict,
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
    assert boot_ci(lambda v, idx: auc(v[idx], y[idx]), s, s, clusters) == (0.0, 0.0, 0)


def test_clustered_bootstrap_counts_one_class_resamples_it_drops():
    y = np.array([1] + [0] * 5)  # one positive: a resample without it has one class
    s = np.arange(6.0)
    lo, hi, dropped = boot_ci(lambda v, idx: auc(v[idx], y[idx]), s, s, [f"e{i}" for i in range(6)])
    assert (lo, hi) == (0.0, 0.0) and 0 < dropped < 2000


def test_clustered_bootstrap_resamples_whole_clusters():
    # A model better on one cluster only: per-pair resampling would see 40
    # independent wins; by cluster there are 2 units, so the CI must reach 0.
    a = np.array([1.0] * 20 + [0.0] * 20)
    b = np.zeros(40)
    lo, hi, _ = boot_ci(lambda v, idx: float(v[idx].mean()), a, b, ["x"] * 20 + ["y"] * 20)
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


def test_r_precision_skips_a_query_with_no_sibling():
    out = r_precision(_one_hot(["s1", "s1", "z"]), ["s1", "s1", "lone"], [0, 2])
    assert out[0] == 1.0 and np.isnan(out[1])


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


def test_pooled_ranks_do_not_count_a_seeds_other_positive_as_a_miss():
    # pool = [seed, positive 1, positive 2, distractor]: positive 2 is outranked only by positive 1.
    sim = np.array([[1.0, 0.9, 0.8, 0.7]])
    assert pool_ranks(sim, [0], [(0, 1), (0, 2)]) == [1, 1]
    assert pool_ranks(sim, [0], [(0, 2)]) == [2]  # positive 1 unlabelled: a distractor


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
    assert untestable("auc", range(12), meta) == "1 negatives of 12"
    assert untestable("recall", range(12), meta) is None
    assert untestable("recall", range(4), meta) == "4 clusters"
    balanced = [{"cluster": f"e{i}", "y": i % 2} for i in range(10)]
    assert untestable("auc", range(10), balanced) is None
    # six positives but all in one cluster: the class rule counts clusters, not pairs
    lumped = [{"cluster": "e0" if i < 6 else f"e{i}", "y": int(i < 6)} for i in range(12)]
    assert untestable("auc", range(12), lumped) == "6 positives of 12"


def test_the_gate_cell_names_why_a_model_fails():
    ok = {"all": 0.01, "kn": 0.02, "ta": 0.03}
    assert verdict(ok, {}, ms=10, base_ms=10) == "yes"
    assert verdict({**ok, "ta": None}, {"ta": "0 positives of 6"}, ms=10, base_ms=10) == \
        "no: Tamil untestable (0 positives of 6)"
    assert verdict({**ok, "kn": -0.01}, {}, ms=10, base_ms=10) == "no: Kannada Δ lower bound -0.010"
    assert verdict(ok, {}, ms=31, base_ms=10) == "no: 3.1x e5-base ms"
    assert verdict({**ok, "kn": float("nan")}, {}, ms=10, base_ms=10) == \
        "no: Kannada untestable (CI undefined: every resample one-class)"


def test_the_copied_gist_agrees_with_production():
    for shared in ({"headline": "Dam opens", "headline_summary": "Gates raised."},
                   {"headline_summary": "Gates raised."},
                   {"headline": "Dam opens", "headline_summary": ""}):
        assert _gist(shared, "ಅಣೆಕಟ್ಟು") == gist_text(shared, "ಅಣೆಕಟ್ಟು")


def test_batch3_ranks_stay_aligned_with_their_positives():
    # Seed s1's positive c1 ranks 1; seed s2's positive c2 ranks 2 (behind the distractor d).
    vec = {"s1": [1, 0, 0], "c1": [0.9, 0.1, 0], "s2": [0, 1, 0], "d": [0, 0.9, 0.1], "c2": [0, 0.5, 0.5]}
    items = [{"a": a, "b": b, "y": y} for a, b, y in
             (("s2", "d", 0), ("s1", "c1", 1), ("s1", "d", 0), ("s2", "c2", 1))]
    texts = [{"a": {"gist": p["a"]}, "b": {"gist": p["b"]}} for p in items]
    enc = lambda ts: np.array([vec[t] for t in ts], dtype=float)  # noqa: E731
    assert _batch3_ranks(enc, items, texts, "gist_gist") == [1, 2]


def test_module_imports_without_torch_or_asyncpg():
    root = str(Path(__file__).resolve().parent.parent)
    code = (f"import sys; sys.path.insert(0, {root!r}); import tools.bench_embeddings; "
            "bad = {'torch', 'asyncpg', 'sentence_transformers'} & set(sys.modules); assert not bad, bad")
    subprocess.run([sys.executable, "-I", "-c", code], check=True)


UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def _strings(node, key=None):
    if isinstance(node, dict):
        for k, v in node.items():
            yield from _strings(v, k)
    elif isinstance(node, list):
        for v in node:
            yield from _strings(v, key)
    elif isinstance(node, str):
        yield key, node


def test_the_committed_manifest_holds_no_article_text():
    manifest = json.loads((Path(__file__).resolve().parent.parent / "evals/datasets/embed_bench.json").read_text())
    for key, s in _strings(manifest):
        if key in ("sampling", "note"):  # the set descriptions and the file's one-line note, written by build
            continue
        assert UUID.fullmatch(s) or (len(s) <= 40 and not re.search(r"\s", s)), (key, s)
