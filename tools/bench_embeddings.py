"""Local-CPU embedding bench (T-020): does any CPU embedder beat the current path —
multilingual-e5-base on the English gist — on our gold sets? USD 0, no API, no downloads.

  build   (this repo's env; production read through the READ-ONLY role only)
          set -a; . ~/prism-program/secrets/prod-ro.env; set +a
          uv run python -m tools.bench_embeddings build
  run M   (the bench venv, one process a model)
          B=<quito>/.context/arch-2026-11/embed-bench
          HF_HOME=$B/hf_cache HF_HUB_OFFLINE=1 $B/.venv/bin/python -I tools/bench_embeddings.py run e5-base
  table   uv run python -m tools.bench_embeddings table
  truncation  (the bench venv as run, tokenizers only) share of texts over MAX_TOKENS per model, view, script

<quito> is $EMBED_BENCH_QUITO (default: the founder's quito workspace); build reads the old bench's sets there.

`build` writes the frozen manifest evals/datasets/embed_bench.json (ids, labels, scripts,
clusters and how each set was sampled, never text) and the texts to the gitignored
.cache/embed_bench_texts.json.gz. Every model is scored on exactly the manifest's items.
Prompts and encoders are the old bench's (quito .context/arch-2026-11/embed-bench/scripts/bench.py),
fixed before any run. torch / sentence-transformers load only inside make_encoder, asyncpg only in build.
"""

from __future__ import annotations

import gzip
import json
import os
import resource
import statistics
import sys
import time
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "evals/datasets/embed_bench.json"
TEXTS = ROOT / ".cache/embed_bench_texts.json.gz"
SCORES = ROOT / ".cache/embed_bench"
QUITO = Path(os.environ.get("EMBED_BENCH_QUITO", "/Users/sagarkishore/conductor/workspaces/prism/quito"))
OLD_SETS = QUITO / ".context/arch-2026-11/embed-bench/out/sets.json"

BASE = "e5-base"
N_BOOT, SEED = 2000, 20261214
THREADS, MAX_TOKENS, BATCH = 4, 256, 16
LEDE_CHARS = 600  # as correlation/verify.py LEDE_CHARS
ID_CHUNK = 500  # ids per production query: the read-only role has a 30 s statement limit
STORY_CAP = 10  # R-precision@<=10, as the old bench
RECALL_KS = (1, 5, 10)  # recall@k of the labelled positives, each seed ranked against the whole batch-3 pool
# "Low", fixed before any run: e5-base gist–gist ranks the true candidate below this in the
# pool, i.e. the current path misses it at k = 10 (the table counts them).
E5_LOW_RANK = 10
MIN_N = 5  # fewer clusters in a stratum (or, for an AUC, of either class) = untestable, never a pass
MS_RATIO = 3  # a candidate may cost at most this many times e5-base's batched ms/text
SCRIPT_CODE = {"latin": "en", "devanagari": "hi", "kannada": "kn", "tamil": "ta"}
STRATA = ("all", "en", "hi", "kn", "ta", "other")  # other = every script without a column
DELTA_STRATA = ("all", "hi", "kn", "ta")
GATE_STRATA = ("all", "kn", "ta")

SAME_EVENT = "Given a news report, retrieve other news reports about the same real-world event"
# key -> (hf id, loader, prefix applied to BOTH sides: comparing two articles is symmetric)
MODELS = {
    "e5-base": ("intfloat/multilingual-e5-base", "st", "query: "),
    "harrier-270m": ("microsoft/harrier-oss-v1-270m", "st", f"Instruct: {SAME_EVENT}\nQuery: "),
    "qwen3-0.6b": ("Qwen/Qwen3-Embedding-0.6B", "st", f"Instruct: {SAME_EVENT}\nQuery:"),
    "nandibert-450m": ("FrontiersMind/NandiBERT-450M", "mlm-mean", ""),
    "harrier-0.6b": ("microsoft/harrier-oss-v1-0.6b", "st", f"Instruct: {SAME_EVENT}\nQuery: "),
    "e5-large-instr": ("intfloat/multilingual-e5-large-instruct", "st", f"Instruct: {SAME_EVENT}\nQuery: "),
    "bge-m3": ("BAAI/bge-m3", "st", ""),
    "labse": ("sentence-transformers/LaBSE", "st", ""),
}

# set -> views scored as pair AUC; view = (left side's text kind, right side's)
PAIR_SETS = {
    "batch3": ("gist_gist", "lede_lede", "title_title", "title_gist", "lede_gist"),
    "band": ("gist_gist", "lede_lede", "lede_gist"),
    "story_pairs": ("gist_gist",),
    "attach": ("gist_gist", "title_gist"),
}
SILVER = {"attach", "xling", "story"}  # never gated
STRATUM_NAME = {"all": "overall", "kn": "Kannada", "ta": "Tamil"}


# ── metrics (numpy only) ─────────────────────────────────────────────


def auc(scores, y) -> float:
    """P(score of a positive > score of a negative), a tie counting half; nan with one class."""
    s, y = np.asarray(scores, dtype=float), np.asarray(y)
    pos, neg = s[y == 1], s[y == 0]
    if not len(pos) or not len(neg):
        return float("nan")
    wins = (pos[:, None] > neg[None, :]).sum() + 0.5 * (pos[:, None] == neg[None, :]).sum()
    return float(wins / (len(pos) * len(neg)))


def boot_ci(fn, a, b, clusters, n_boot: int = N_BOOT, seed: int = SEED) -> tuple[float, float, int]:
    """95% CI of fn(a) - fn(b) on the same items, resampling whole clusters (events), not items,
    and how many resamples were dropped (fn is nan there: an AUC resample with one class).
    fn(values, idx) -> float."""
    a, b = np.asarray(a), np.asarray(b)
    groups: dict = {}
    for i, c in enumerate(clusters):
        groups.setdefault(c, []).append(i)
    members = [np.array(v) for v in groups.values()]
    rng = np.random.default_rng(seed)
    diffs = []
    for _ in range(n_boot):
        idx = np.concatenate([members[j] for j in rng.integers(0, len(members), len(members))])
        diffs.append(fn(a, idx) - fn(b, idx))
    lo, hi = np.nanpercentile(diffs, [2.5, 97.5])
    return float(lo), float(hi), int(np.isnan(diffs).sum())


def r_precision(emb, story, queries, cap: int = STORY_CAP) -> list[float]:
    """Per query: share of its k nearest (k = min(cap, siblings)) that are in its story;
    nan (skipped, counted on stdout) for a query with no sibling."""
    out = []
    for q in queries:
        k = min(cap, sum(1 for s in story if s == story[q]) - 1)
        if k < 1:
            out.append(float("nan"))
            continue
        sims = emb @ emb[q]
        sims[q] = -9
        top = np.argpartition(-sims, k)[:k]
        out.append(sum(story[i] == story[q] for i in top) / k)
    skipped = sum(np.isnan(out))
    if skipped:
        print(f"r_precision: skipped {skipped} of {len(out)} queries with no sibling")
    return out


def ranks_of(sim, pairs) -> list[int]:
    """Rank of pool item j in seed i's row, for each (i, j); ties rank optimistic."""
    return [int((sim[i] > sim[i, j]).sum()) + 1 for i, j in pairs]


def pool_ranks(sim, self_cols, pairs) -> list[int]:
    """ranks_of with each seed's own column (the seed in the pool) and, for each positive, the
    seed's OTHER positives left out: finding one true candidate is not a miss of another."""
    sim = np.array(sim, dtype=float)
    sim[np.arange(len(self_cols)), self_cols] = -np.inf
    positives: dict = {}
    for i, j in pairs:
        positives.setdefault(i, []).append(j)
    out = []
    for i, j in pairs:
        row = sim[i].copy()
        row[[c for c in positives[i] if c != j]] = -np.inf
        out.append(int((row > row[j]).sum()) + 1)
    return out


def script_of(text: str) -> str:
    c = Counter(unicodedata.name(ch, "").split(" ")[0] for ch in text if ch.isalpha())
    return c.most_common(1)[0][0].lower() if c else "none"


def stratum_of(a_script: str, b_script: str) -> str:
    """A pair's stratum is its non-Latin side's script (en when both are Latin)."""
    other = next((s for s in (a_script, b_script) if s != "latin"), "latin")
    return SCRIPT_CODE.get(other, other)


def column(stratum: str) -> str:
    """The table column a stratum prints in."""
    return stratum if stratum in STRATA else "other"


def gate(lower: dict, ms: float, base_ms: float) -> bool:
    """True only when the Δ lower bound is > 0 overall AND in kn AND in ta (None = untestable
    = not passed) AND the model costs at most MS_RATIO x e5-base's batched ms/text."""
    return all((lower.get(s) or 0) > 0 for s in GATE_STRATA) and ms <= MS_RATIO * base_ms


def verdict(lower: dict, why: dict, ms: float, base_ms: float) -> str:
    """The gate cell: yes, or the first reason it fails (why = untestable reason per stratum)."""
    if gate(lower, ms, base_ms):
        return "yes"
    for s in GATE_STRATA:
        if lower.get(s) is None or np.isnan(lower[s]):
            return f"no: {STRATUM_NAME[s]} untestable ({why.get(s) or 'CI undefined: every resample one-class'})"
    for s in GATE_STRATA:
        if not lower[s] > 0:
            return f"no: {STRATUM_NAME[s]} Δ lower bound {lower[s]:+.3f}"
    return f"no: {ms / base_ms:.1f}x e5-base ms"


# ── build (repo env, read-only production) ───────────────────────────


def _gist(shared: dict | None, raw_title: str) -> str | None:
    """correlation/verify.py gist_text, copied: the text production embeds."""
    shared = shared or {}
    headline = (shared.get("headline") or "").strip()
    summary = (shared.get("headline_summary") or "").strip()
    return f"{headline or raw_title}. {summary}" if summary else None


ARTICLES_SQL = """
SELECT a.id::text AS id, r.title, coalesce(r.language, s.language) AS lang,
       left(a.clean_text, $2) AS lede, e.shared_fields
FROM articles a JOIN raw_items r ON r.id = a.raw_item_id JOIN sources s ON s.id = r.source_id
LEFT JOIN LATERAL (SELECT shared_fields FROM enrichments WHERE article_id = a.id
                   ORDER BY created_at DESC LIMIT 1) e ON true
WHERE a.id = ANY($1::uuid[])
"""
# The founding article; when repairs moved it away (129 of the 1,067 story-pair events on
# 2026-12-14 keep members but no 'new_event' row), the earliest member stands in.
FOUNDERS_SQL = """
SELECT DISTINCT ON (event_id) event_id::text AS event, article_id::text AS article
FROM event_memberships WHERE event_id = ANY($1::uuid[])
ORDER BY event_id, match_type <> 'new_event', created_at
"""


async def _fetch(conn, sql: str, ids: list[str], *args) -> list:
    rows = []
    for i in range(0, len(ids), ID_CHUNK):
        rows += await conn.fetch(sql, ids[i:i + ID_CHUNK], *args)
    return rows


async def _articles(conn, ids: list[str]) -> dict:
    out = {}
    for r in await _fetch(conn, ARTICLES_SQL, ids, LEDE_CHARS):
        shared = json.loads(r["shared_fields"]) if isinstance(r["shared_fields"], str) else r["shared_fields"]
        out[r["id"]] = {"title": " ".join((r["title"] or "").split()), "lang": r["lang"] or "?",
                        "lede": " ".join((r["lede"] or "").split()), "gist": _gist(shared, r["title"] or "")}
    return out


def _resolve(name: str, pairs: list[dict], arts: dict) -> list[dict]:
    """Keep pairs whose both articles resolve with a title, a lede and a gist; print the rest."""
    kept, dropped = [], Counter()
    for p in pairs:
        sides = [arts.get(p["a"]), arts.get(p["b"])]
        if all(s and s["title"] and s["lede"] and s["gist"] for s in sides):
            kept.append({**p, "stratum": stratum_of(script_of(sides[0]["title"]), script_of(sides[1]["title"]))})
            continue
        why = "missing" if None in sides else "no gist/lede"
        lang = "/".join(s["lang"] if s else "?" for s in sides)
        dropped[("same" if p["y"] else "different", lang, why)] += 1
    print(f"{name}: {len(kept)} of {len(pairs)} resolve")
    for (label, lang, why), n in sorted(dropped.items()):
        print(f"  dropped {n}: label {label}, language {lang}, {why}")
    return kept


def _side_texts(art: dict) -> dict:
    return {k: art[k] for k in ("title", "lede", "gist")}


def _prod_ro_url() -> str:
    from tools._tls import require_tls

    raw = os.environ.get("PROD_RO_DATABASE_URL")
    if not raw:
        raise SystemExit("set PROD_RO_DATABASE_URL (production's read-only role); build reads no other URL")
    return require_tls(
        raw.replace("postgresql+asyncpg://", "postgresql://").replace("postgres+asyncpg://", "postgresql://")
    )


async def _prod_sets() -> tuple[dict, dict]:
    import asyncpg

    from tools.gold_same_happening import BATCH_3_CROSSLINGUAL
    from tools.gold_story_pairs import PAIRS

    conn = await asyncpg.connect(_prod_ro_url(), timeout=60, command_timeout=60)
    try:
        await conn.execute("SET default_transaction_read_only = on")
        b3 = [{"a": a, "b": b, "y": int(y), "cluster": a} for (a, b), y in BATCH_3_CROSSLINGUAL.items()]
        founders = {r["event"]: r["article"] for r in await _fetch(conn, FOUNDERS_SQL, sorted({e for k in PAIRS for e in k}))}
        sp = [{"a": founders.get(a, "-"), "b": founders.get(b, "-"), "y": int(y), "cluster": a, "events": [a, b]}
              for (a, b), (y, _) in PAIRS.items()]
        ids = sorted({p[s] for p in b3 + sp for s in "ab"} - {"-"})
        arts = await _articles(conn, ids)
    finally:
        await conn.close()
    unfounded = Counter("same" if p["y"] else "different" for p in sp if "-" in (p["a"], p["b"]))
    print(f"story_pairs: events with no founding article, by label: {dict(unfounded)}")
    sets, texts = {}, {}
    for name, pairs in (("batch3", b3), ("story_pairs", sp)):
        sets[name] = _resolve(name, pairs, arts)
        texts[name] = [{"a": _side_texts(arts[p["a"]]), "b": _side_texts(arts[p["b"]])} for p in sets[name]]
    return sets, texts


def _old_sets() -> tuple[dict, dict]:
    """band, attach, xling and the story corpus exactly as the old bench built them (out/sets.json)."""
    if not QUITO.is_dir():
        raise SystemExit(f"{QUITO} is missing: set EMBED_BENCH_QUITO to the workspace holding the old bench's sets")
    old = json.loads(OLD_SETS.read_text())
    ids = {r["k"]: r for r in json.loads((QUITO / ".context/audit2/band_labelled.json").read_text())}
    sets: dict = {"band": [{"k": p["k"], "a": ids[p["k"]]["article_id"], "b": ids[p["k"]]["event_id"], "y": p["y"],
                            "cluster": ids[p["k"]]["event_id"], "stratum": stratum_of(p["a_script"], p["b_script"])}
                           for p in old["band"]]}
    texts: dict = {"band": [{s: {"gist": p[f"{s}_gist"], "lede": p[f"{s}_lede"]} for s in "ab"} for p in old["band"]]}
    rec_of: dict = {}
    sets["attach"] = [{"pair": p["pair"], "y": p["y"], "lang": p["lang"], "tier": p["tier"],
                       "cluster": f"rec{rec_of.setdefault(p['rec_gist'], len(rec_of))}",
                       "stratum": stratum_of(script_of(p["art_orig"]), "latin")} for p in old["attach"]]
    texts["attach"] = [{"a": {"gist": p["art_gist"], "title": p["art_orig"]}, "b": {"gist": p["rec_gist"]}}
                       for p in old["attach"]]
    sets["xling"] = [{"event": p["event"], "script": p["script"], "cluster": p["event"],
                      "stratum": SCRIPT_CODE.get(p["script"], p["script"])} for p in old["xling"]]
    texts["xling"] = [{"a": {"title": p["foreign"]}, "b": {"title": p["english"]}} for p in old["xling"]]
    recs = json.loads((QUITO / ".context/audit2/rec_meta.json").read_text())
    id_of, seen = {r["gist"]: r["id"] for r in recs}, Counter(r["gist"] for r in recs)
    st = old["story"]
    assert all(seen[t] == 1 for t in st["texts"]), "a story-corpus gist names two records: ids would be a guess"
    sets["story"] = {"records": [id_of[t] for t in st["texts"]], "story": st["story"], "queries": st["queries"]}
    texts["story"] = st["texts"]
    return sets, texts


SAMPLING = {
    "batch3": "tools/gold_same_happening BATCH_3_CROSSLINGUAL: labeller batch MGDmtLPZOdjy (2 humans, disputes "
              "excluded); seeds non-English founders, candidates English events at headline cosine >= 0.30. "
              "Texts read from production (read-only) on build day; cluster = seed.",
    "band": "147 human-adjudicated band pairs (quito .context/audit2, labels S/D, U dropped): article vs record from "
            "the pipeline's candidate band, i.e. pairs e5-base already put close; texts from the band sheet "
            "(old bench out/sets.json); cluster = record.",
    "story_pairs": "tools/gold_story_pairs: 1,147 adjudicated seed/candidate event pairs, 123 seeds drawn uniformly; "
                   "each event read as its founding article's gist (earliest member when repairs moved the founder), "
                   "from production; cluster = seed event.",
    "attach": "SILVER: 300 attach candidates (quito .context/labels label_attaches_20260929T191327Z), label = "
              "production judge p(same) >= 0.8 / <= 0.3, middle dropped; the judge reads gists. Never gated.",
    "xling": "SILVER: old bench cross-lingual titles: one non-Latin original title vs its English sibling, same "
             "production event; retrieval among that script's English titles. Never gated.",
    "story": "SILVER: old bench story corpus, 4,396 record gists (judge-made shadow stories >= 5 members, <= 40 "
             "each, + 2,500 others, seed 7), 1,000 queries; cluster = story. Never gated.",
}


def build(force: bool = False) -> None:
    import asyncio

    if MANIFEST.exists() and not force:
        raise SystemExit(f"{MANIFEST.relative_to(ROOT)} exists: it is the frozen item set every score was taken on. "
                         "Rebuilding re-reads production and can change it; pass --force to do that on purpose.")
    sets, texts = asyncio.run(_prod_sets())
    old_sets, old_texts = _old_sets()
    sets |= old_sets
    texts |= old_texts
    manifest = {"note": "T-020 embedding bench: ids, labels, strata, clusters. No article text (see TEXTS).",
                "sets": {k: {"sampling": SAMPLING[k], "items": v} for k, v in sets.items()}}
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n")
    TEXTS.parent.mkdir(exist_ok=True)
    with gzip.open(TEXTS, "wt") as f:
        json.dump(texts, f, ensure_ascii=False)
    for name in ("batch3", "band", "story_pairs"):
        items = sets[name]
        for s in STRATA:
            sel = [p for p in items if s in ("all", column(p["stratum"]))]
            print(f"{name} {s}: {len(sel)} pairs, {sum(p['y'] for p in sel)} positives, "
                  f"{len({p['cluster'] for p in sel})} clusters")
    print(f"wrote {MANIFEST.relative_to(ROOT)} and {TEXTS.relative_to(ROOT)}")


# ── run (bench venv, one model a process) ────────────────────────────


def make_encoder(hf_id: str, loader: str, prefix: str):
    import torch

    torch.set_num_threads(THREADS)
    if loader == "st":
        from sentence_transformers import SentenceTransformer

        # fp32: bf16 on CPU is several times slower (old bench's first-run logs)
        m = SentenceTransformer(hf_id, device="cpu", model_kwargs={"dtype": torch.float32})
        m.max_seq_length = MAX_TOKENS
        return lambda texts: m.encode([prefix + t for t in texts], batch_size=BATCH, normalize_embeddings=True,
                                      convert_to_numpy=True, show_progress_bar=False).astype("float32")
    # A raw masked-LM encoder: mean-pool the last hidden state (no contrastive training).
    from transformers import AutoModel, AutoTokenizer

    # Remote code runs only from the reviewed local cache (offline bench), never a fresh download.
    tok = AutoTokenizer.from_pretrained(hf_id, trust_remote_code=True, local_files_only=True)
    m = AutoModel.from_pretrained(hf_id, trust_remote_code=True, local_files_only=True, dtype=torch.float32).eval()

    @torch.inference_mode()
    def enc(texts):
        out = []
        for i in range(0, len(texts), BATCH):
            b = tok([prefix + t for t in texts[i:i + BATCH]], padding=True, truncation=True,
                    max_length=MAX_TOKENS, return_tensors="pt")
            h = m(**b).last_hidden_state
            mask = b["attention_mask"].unsqueeze(-1).to(h.dtype)
            v = (h * mask).sum(1) / mask.sum(1).clamp(min=1)
            out.append(torch.nn.functional.normalize(v, dim=-1).numpy())
        return np.concatenate(out).astype("float32")
    return enc


class Cached:
    """Encode each distinct text once; total encode time / texts = batched ms per text."""

    def __init__(self, enc):
        self.enc, self.vec, self.seconds = enc, {}, 0.0

    def __call__(self, texts: list[str]) -> np.ndarray:
        new = list(dict.fromkeys(t for t in texts if t not in self.vec))
        if new:
            t0 = time.perf_counter()
            self.vec.update(zip(new, self.enc(new), strict=True))
            self.seconds += time.perf_counter() - t0
        return np.stack([self.vec[t] for t in texts])


def _pair_scores(enc: Cached, texts: list[dict], view: str) -> list[float]:
    left, right = view.split("_")
    a, b = enc([t["a"][left] for t in texts]), enc([t["b"][right] for t in texts])
    return (a * b).sum(1).tolist()


def _batch3_ranks(enc: Cached, items: list[dict], texts: list[dict], view: str) -> list[int]:
    """Each positive's rank for its seed among the WHOLE batch-3 article pool (seeds and candidates,
    minus the seed itself); unlabelled articles are distractors. Micro recall, cluster = seed."""
    left, right = view.split("_")
    art = {}
    for p, t in zip(items, texts, strict=True):
        art.setdefault(p["a"], t["a"])
        art.setdefault(p["b"], t["b"])
    pool = list(art)
    seeds = list(dict.fromkeys(p["a"] for p in items))
    sim = enc([art[s][left] for s in seeds]) @ enc([art[c][right] for c in pool]).T
    pairs = [(seeds.index(p["a"]), pool.index(p["b"])) for p in items if p["y"]]
    return pool_ranks(sim, [pool.index(s) for s in seeds], pairs)


def _xling_ranks(enc: Cached, items: list[dict], texts: list[dict]) -> list[int]:
    """Original title -> its English sibling among the English titles of the same script (old bench)."""
    ranks = [0] * len(items)
    for script in {p["script"] for p in items}:
        idx = [i for i, p in enumerate(items) if p["script"] == script]
        sim = enc([texts[i]["a"]["title"] for i in idx]) @ enc([texts[i]["b"]["title"] for i in idx]).T
        for row, r in zip(idx, ranks_of(sim, [(k, k) for k in range(len(idx))]), strict=True):
            ranks[row] = r
    return ranks


def _latency(enc, text: str) -> float:
    enc([text])
    ts = []
    for _ in range(10):
        t0 = time.perf_counter()
        enc([text])
        ts.append((time.perf_counter() - t0) * 1000)
    return round(statistics.median(ts), 1)


def run(key: str) -> None:
    hf_id, loader, prefix = MODELS[key]
    sets = json.loads(MANIFEST.read_text())["sets"]
    with gzip.open(TEXTS, "rt") as f:
        texts = json.load(f)
    t0 = time.time()
    raw = make_encoder(hf_id, loader, prefix)
    load_s = time.time() - t0
    enc = Cached(raw)
    fields = {}
    for name, views in PAIR_SETS.items():
        for view in views:
            fields[f"{name}.{view}"] = _pair_scores(enc, texts[name], view)
    for view in PAIR_SETS["batch3"]:
        fields[f"batch3.rank.{view}"] = _batch3_ranks(enc, sets["batch3"]["items"], texts["batch3"], view)
    fields["xling.rank.title_title"] = _xling_ranks(enc, sets["xling"]["items"], texts["xling"])
    st = sets["story"]["items"]
    fields["story.rprec"] = r_precision(enc(texts["story"]), st["story"], st["queries"])
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (1e6 if sys.platform == "darwin" else 1e3)
    timing = {"load_s": round(load_s, 1), "texts": len(enc.vec), "embed_s": round(enc.seconds, 1),
              "batched_ms": round(1000 * enc.seconds / len(enc.vec), 2), "threads": THREADS,
              "single_gist_ms": _latency(raw, texts["band"][0]["a"]["gist"]), "peak_rss_mb": round(rss)}
    SCORES.mkdir(parents=True, exist_ok=True)
    out = SCORES / f"scores_{key}.json"
    # A rerun keeps the earlier timings: the table averages them (e5-base runs first and last in a sweep).
    timings = (json.loads(out.read_text()).get("timings", []) if out.exists() else []) + [timing]
    out.write_text(json.dumps({"model": key, "hf_id": hf_id, "prefix": prefix, "fields": fields, "timings": timings}))
    print(key, timing, f"-> {out.relative_to(ROOT)}", flush=True)


# ── table ────────────────────────────────────────────────────────────

# What "gist" is on story_pairs: production's gist_text (correlation/verify.py:127, called at
# enrichment/consumer.py:232) falls back to the raw title when the extractor wrote no English
# headline. Every story_pairs article (created 2026-07-22..08-04) predates the English headline
# field (enrichment/schemas.py, 2026-09-16) and has no stored gist vector, so its "gist" is the raw
# title + the English summary, native-script where the outlet is.
GIST_LABEL = {"story_pairs": "gist_gist (raw title + English summary)"}


def _timing(r: dict) -> dict:
    runs = r["timings"]
    return {k: round(statistics.mean(t[k] for t in runs), 2) for k in runs[0] if k != "at"}  # "at": older runs


def _mean(v, idx) -> float:
    return float(np.nanmean(np.asarray(v, dtype=float)[idx])) if len(idx) else float("nan")


def _native(text: str) -> bool:
    return any(ch.isalpha() and not unicodedata.name(ch, "").startswith("LATIN") for ch in text)


def _story_pair_forms() -> list[str]:
    with gzip.open(TEXTS, "rt") as f:
        pairs = json.load(f)["story_pairs"]
    return ["native" if _native(t["a"]["gist"]) or _native(t["b"]["gist"]) else "latin" for t in pairs]


def _rows(sets: dict) -> list[tuple]:
    """(label, set, field, metric, base field, item meta, mask: None | item indices)."""
    rows = []
    for name, views in PAIR_SETS.items():
        meta = sets[name]["items"]
        for view in views:
            label = f"{name} AUC {GIST_LABEL.get(name, 'gist_gist') if view == 'gist_gist' else view}"
            rows.append((label, name, f"{name}.{view}", "auc", f"{name}.gist_gist", meta, None))
    forms = _story_pair_forms()
    for form, what in (("latin", "both titles Latin"), ("native", "a native-script title")):
        rows.append((f"story_pairs AUC {GIST_LABEL['story_pairs']}, {what}", "story_pairs", "story_pairs.gist_gist",
                     "auc", "story_pairs.gist_gist", sets["story_pairs"]["items"],
                     [i for i, f in enumerate(forms) if f == form]))
    pos = [p for p in sets["batch3"]["items"] if p["y"]]
    for view in PAIR_SETS["batch3"]:
        f = f"batch3.rank.{view}"
        for k in RECALL_KS:
            rows.append((f"batch3 pool recall@{k} {view}", "batch3", f, f"recall{k}", "batch3.rank.gist_gist", pos, None))
    xl, xf = sets["xling"]["items"], "xling.rank.title_title"
    rows.append(("xling title P@1", "xling", xf, "p1", xf, xl, None))
    rows += [(f"xling title recall@{k}", "xling", xf, f"recall{k}", xf, xl, None) for k in RECALL_KS[1:]]
    rows.append(("xling title MRR", "xling", xf, "mrr", xf, xl, None))
    st = sets["story"]["items"]
    qmeta = [{"cluster": st["story"][q], "stratum": "en"} for q in st["queries"]]
    rows.append((f"story R-precision@<={STORY_CAP}", "story", "story.rprec", "mean", "story.rprec", qmeta, None))
    return rows


def _metric(kind: str, meta: list[dict]):
    y = np.array([p.get("y", 0) for p in meta])
    if kind == "auc":
        return lambda v, idx: auc(np.asarray(v)[idx], y[idx])
    if kind.startswith("recall"):
        return lambda v, idx: _mean(np.asarray(v) <= int(kind[6:]), idx)
    if kind == "p1":
        return lambda v, idx: _mean(np.asarray(v) == 1, idx)
    if kind == "mrr":
        return lambda v, idx: _mean(1.0 / np.asarray(v), idx)
    return _mean


def _cell(kind: str, v, idx, meta, fn) -> str:
    n = len(idx)
    if not n:
        return "—"
    if kind == "auc":
        return f"{fn(v, idx):.3f} ({n}; {sum(meta[i]['y'] for i in idx)} pos)"
    if (kind == "p1" or kind.startswith("recall")) and n < 30:
        return f"{round(fn(v, idx) * n)} of {n}"
    return f"{fn(v, idx):.3f} ({n})"


def untestable(kind: str, idx, meta: list[dict]) -> str | None:
    """Why a stratum cannot be tested, or None: fewer than MIN_N clusters, or for an AUC fewer
    than MIN_N clusters holding a positive (or a negative)."""
    idx = list(idx)
    clusters = {meta[i]["cluster"] for i in idx}
    if len(clusters) < MIN_N:
        return f"{len(clusters)} clusters"
    if kind != "auc":
        return None
    for label, cls in (("positives", 1), ("negatives", 0)):
        members = [i for i in idx if meta[i]["y"] == cls]
        if len({meta[i]["cluster"] for i in members}) < MIN_N:
            return f"{len(members)} {label} of {len(idx)}"
    return None


def _delta(kind, fn, v, bv, idx, meta) -> tuple[str, float | None, str | None]:
    why = untestable(kind, idx, meta)
    if why is None and (np.isnan(fn(v, idx)) or np.isnan(fn(bv, idx))):
        why = "metric undefined"
    if why:
        return "untestable", None, why
    lo, hi, dropped = boot_ci(lambda x, j: fn(x, idx[j]), v, bv, [meta[i]["cluster"] for i in idx])
    text = f"{fn(v, idx) - fn(bv, idx):+.3f} [{lo:+.3f}, {hi:+.3f}]"
    return text + (f" ({dropped} one-class resamples dropped)" if dropped else ""), lo, None


def _row_lines(row: tuple, scores: dict) -> list[str]:
    label, name, field, kind, base_field, meta, mask = row
    base = scores[BASE]
    keep = range(len(meta)) if mask is None else mask
    idx_of = {s: np.array([i for i in keep if s in ("all", column(meta[i]["stratum"]))], dtype=int) for s in STRATA}
    fn = _metric(kind, meta)
    bt = _timing(base)
    lines = []
    for model, r in scores.items():
        v, bv = r["fields"][field], base["fields"][base_field]
        cells, lower, why = [], {}, {}
        for s in STRATA:
            cells.append(_cell(kind, v, idx_of[s], meta, fn))
        for s in DELTA_STRATA:
            if model == BASE and field == base_field:
                cells.append("base")
                continue
            text, lower[s], why[s] = _delta(kind, fn, v, bv, idx_of[s], meta)
            cells.append(text)
        t = _timing(r)
        gate_cell = ("silver" if name in SILVER else "base" if model == BASE
                     else verdict(lower, why, t["batched_ms"], bt["batched_ms"]))
        ratio = f"{t['batched_ms'] / bt['batched_ms']:.1f}x / {t['single_gist_ms'] / bt['single_gist_ms']:.1f}x"
        lines.append(f"| {label} | {model} | " + " | ".join(cells) + f" | {ratio} | {gate_cell} |")
    return lines


def _tamil_line(sets: dict) -> str:
    """Says so when no human set has a testable Tamil stratum: then no model can pass."""
    parts = []
    for name in ("batch3", "band", "story_pairs"):
        meta = sets[name]["items"]
        ta = [i for i, p in enumerate(meta) if p["stratum"] == "ta"]
        if untestable("auc", ta, meta) is None:
            return ""
        parts.append(f"{sum(meta[i]['y'] for i in ta)} positives of {len(ta)} in {name}")
    return (f"**No model can pass this round: Tamil has {', '.join(parts)}; the gate needs a testable Tamil "
            f"stratum.**\n")


def _note(sets: dict, scores: dict) -> str:
    e5_ranks = scores[BASE]["fields"]["batch3.rank.gist_gist"]
    low = sum(r > E5_LOW_RANK for r in e5_ranks)
    pool = len({p[s] for p in sets["batch3"]["items"] for s in "ab"})
    low_note = (f"{low} of {len(e5_ranks)} positives rank below {E5_LOW_RANK} for the current path in a pool of "
                f"{pool}" + ("" if low else " — the set cannot show misses"))
    return (f"\nΔ: paired bootstrap against e5-base on the same items ({N_BOOT} resamples of whole clusters, seed "
            f"{SEED}); the base is e5-base's gist–gist on that set where the set has one. Gist = production's "
            f"gist_text (correlation/verify.py:127): the extractor's English headline + English summary; on "
            f"story_pairs (articles of 2026-07-22..08-04, before the English headline field) it is the raw title + "
            f"English summary, native-script where the outlet is, and production never embedded it. Gate: Δ lower "
            f"bound > 0 in all, kn and ta (untestable = fewer than {MIN_N} clusters, or for an AUC fewer than "
            f"{MIN_N} clusters holding a positive or a negative = not passed) and batched ms <= {MS_RATIO}x "
            f"e5-base. ms vs e5: batched / single gist, the mean of every run of a model (e5-base ran first and last "
            f"in the sweep). Pool recall@k: each batch-3 seed ranked against all {pool} batch-3 articles but itself "
            f"and its other positives; micro over the {len(e5_ranks)} labelled positives, cluster = seed. An "
            f"unlabelled pool article may truly be the same happening, so recall is a lower bound and precision is "
            f"not reported. xling recall@k: among all English titles of the same script. Strata: the pair's non-Latin "
            f"script (hi = Devanagari; other = every script without a column, so the strata add up to all). Counts "
            f"are 'k of n' under 30.\n\n{low_note}\n")


def table() -> None:
    sets = json.loads(MANIFEST.read_text())["sets"]
    scores = {p.stem[7:]: json.loads(p.read_text()) for p in sorted(SCORES.glob("scores_*.json"))}
    if BASE not in scores:
        raise SystemExit(f"run {BASE} first: every Δ is taken against it")
    scores = {BASE: scores.pop(BASE), **scores}
    head = ["set · metric · view", "model", *STRATA, *(f"Δ {s} vs e5 gist [95% CI]" for s in DELTA_STRATA),
            "ms vs e5 (batched / single)", "gate"]
    print("| " + " | ".join(head) + " |\n|" + "---|" * len(head))
    for row in _rows(sets):
        print("\n".join(_row_lines(row, scores)))
    print(_note(sets, scores))
    print(_tamil_line(sets))
    for name, s in sets.items():
        print(f"- **{name}**: {s['sampling']}")
    bt = _timing(scores[BASE])
    print("\n| model | runs | load s | texts | batched ms/text | × e5 | single gist ms | × e5 | threads | peak RSS MB |"
          "\n|---|---|---|---|---|---|---|---|---|---|")
    for model, r in scores.items():
        t = _timing(r)
        print(f"| {model} | {len(r['timings'])} | {t['load_s']} | {t['texts']:.0f} | {t['batched_ms']} | "
              f"{t['batched_ms'] / bt['batched_ms']:.2f} | {t['single_gist_ms']} | "
              f"{t['single_gist_ms'] / bt['single_gist_ms']:.2f} | {t['threads']:.0f} | {t['peak_rss_mb']:.0f} |")


def truncation() -> None:
    """Share of distinct texts longer than MAX_TOKENS (prefix and special tokens counted), so cut, per model,
    view and the text's own script: tokenizers only, no forward pass (bench venv, offline)."""
    from transformers import AutoTokenizer

    with gzip.open(TEXTS, "rt") as f:
        texts = json.load(f)
    views: dict = {"gist": set(texts.pop("story"))}
    for rows in texts.values():
        for side in (s for row in rows for s in row.values()):
            for view, t in side.items():
                views.setdefault(view, set()).add(t)
    cols = STRATA[1:]
    print(f"| model | view | {' | '.join(cols)} |\n|" + "---|" * (2 + len(cols)))
    for key, (hf_id, loader, prefix) in MODELS.items():
        tok = AutoTokenizer.from_pretrained(hf_id, trust_remote_code=loader != "st", local_files_only=True)
        for view, ts in sorted(views.items()):
            ts = sorted(ts)
            cut = [len(ids) > MAX_TOKENS for ids in tok([prefix + t for t in ts])["input_ids"]]
            col = [column(SCRIPT_CODE.get(script_of(t), "other")) for t in ts]
            cells = []
            for c in cols:
                n, k = col.count(c), sum(x for x, cc in zip(cut, col, strict=True) if cc == c)
                cells.append("—" if not n else f"{k} of {n}" if n < 30 else f"{k / n:.1%} ({n})")
            print(f"| {key} | {view} | " + " | ".join(cells) + " |")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "build" and sys.argv[2:] in ([], ["--force"]):
        build(force=sys.argv[2:] == ["--force"])
    elif cmd == "run" and len(sys.argv) == 3 and sys.argv[2] in MODELS:
        run(sys.argv[2])
    elif cmd in ("table", "truncation") and len(sys.argv) == 2:
        {"table": table, "truncation": truncation}[cmd]()
    else:
        raise SystemExit(f"usage: bench_embeddings.py build [--force] | run {{{','.join(MODELS)}}} | table | truncation")
