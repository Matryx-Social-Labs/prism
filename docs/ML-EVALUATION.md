# Prism ML/AI Evaluation Reference

Audience: an ML/AI engineer who needs to reproduce, extend, or sanity-check the
measurements behind Prism's matching, clustering, and judging pipelines. Every
number below carries a file:line (or doc) citation and a date. Numbers with no
date attached were not found dated in the source and are flagged as such.

This file is a snapshot as of **2026-09-25**. The repo is Python (FastAPI API +
worker), Postgres+pgvector. The single most important fact to internalize before
trusting any number here: **this codebase has repeatedly found that a pairwise
score (does signal X separate a hand-labelled pair?) over-predicts what the same
change does through the real cascade** (greedy first-match, an article joins an
*event* that accumulates state, not another article). Every number below is
tagged pairwise or cascade-replay; prefer the latter when they disagree, and see
[Methodology](#6-methodology-rules-this-repo-learned-the-hard-way).

---

## 1. Model inventory

All model IDs are OpenRouter IDs from `common/config.py` (env-overridable via
`PRISM_MODEL_*`). Confirm current IDs/pricing on openrouter.ai/models — the repo
warns these drift.

| Stage | Setting | Model id (default) | Provider | Why chosen (measured) | Cost/latency (measured) |
|---|---|---|---|---|---|
| Gate (binary relevance, high volume) | `prism_model_gate` | `google/gemini-3.1-flash-lite` | OpenRouter chat | Cheap-reliable for high-volume structured output; free models (`tencent/hy3:free`) returned empty content. `common/config.py:39` | — |
| Classify | `prism_model_classify` | `google/gemini-3.1-flash-lite` | OpenRouter chat | Same tier as gate. `common/config.py:40` | — |
| Extract (entities/stance/cyber/finance) | `prism_model_extract`, `prism_model_extract_light` | `google/gemini-3.1-flash-lite` | OpenRouter chat | **Reversed a prior finding.** Measured 2026-09-04 on 10 production articles, same prompt, claims enabled: `qwen/qwen3.5-flash-02-23` failed 10/10 (bare-number responses, 0 claims/0 entities) vs `google/gemini-3.1-flash-lite` 0/10 failed, 16 claims/77 entities, vs `google/gemini-3.5-flash` 0/10 failed, 15 claims/73 entities. An earlier benchmark on 25 real India articles (recall vs `qwen3.7-plus`) had found gemini-3.1-flash-lite left 40% empty (recall 0.39) and picked qwen3.5-flash (0 empty, ~0.77 recall, ~4.7x cheaper than qwen3.7-plus). `common/config.py:41-66` | qwen3.5-flash $0.07/$0.26 per M vs qwen3.7-plus $0.32/$1.28 per M |
| Correlate (briefs/analysis/thread-link/digest) | `prism_model_correlate` | `z-ai/glm-5.3-flash` | OpenRouter chat | Bake-off 2026-09-17, `tools/archive/bakeoff_brief`, 30 live multi-source events, blind judging: glm-5.3-flash grounded 0.92 vs qwen3.7-plus 0.91; complete 0.99 vs 0.98; neutral 0.98 vs 0.96; 0 failures vs 3; 19.8s vs 40.1s a brief; ¼ the price. `common/config.py:67-72` | 19.8s/brief, ~4x cheaper |
| Agent / Ask (user-facing, paid) | `prism_model_agent` | `qwen/qwen3.7-plus` | OpenRouter chat | `common/config.py:73` | — |
| Agent / Ask (free/anonymous) | `prism_model_agent_free` | `z-ai/glm-5.3-flash` | OpenRouter chat | Same prompt, ~1/6 the cost of the Plus model. `common/config.py:74` | — |
| Judge (evals, low volume) | `prism_model_judge` | `google/gemini-3.5-flash` | OpenRouter chat | Wants strong reasoning, low volume. `common/config.py:75` | — |
| Fallback (content-policy refusals) | `prism_model_fallback` | `z-ai/glm-5.3-flash` | OpenRouter chat | Gemini refused 13 of 44 gate calls in one window on 2026-09-18 (PROHIBITED_CONTENT on sexual-violence reporting); glm-5.3-flash answers the schema and doesn't refuse news. `common/config.py:76-81` | — |
| Guard (Ask moderation) | `prism_model_guard` | `google/gemini-3.1-flash-lite` | OpenRouter chat | Cheap + fast. `common/config.py:82` | — |
| **Event verification (verified matching tier)** | `prism_model_decide` (via Jev) | `typesafe/jev-1.13` | **OpenRouter alpha Decisions API** ("Jev" = TypeSafe's Decisions model) | See §3. Batched call = ~$0.00005 and ~250ms per article. `correlation/verify.py:19-20` | ~$0.00005, ~250ms/article |
| **Gate + classifier (Jev unification, staged)** | `prism_model_decide` + `prism_decisions_mode` | `typesafe/jev-1.13` | OpenRouter alpha Decisions API | Smoke-tested 2026-09-22 on en/kn/hi: 320-600ms, ~$0.00005 an item for gate+classifier in ONE call, vs ~$0.0008 for the two separate LLM calls. Pinned to a version deliberately — `jev-latest` retunes without notice. `common/config.py:186-196` | ~$0.00005/item vs ~$0.0008 (2-call baseline) |
| Clip / X-post judge | `prism_judge_backend` | `llm` (one-word judge) or `decide` (Jev) | OpenRouter chat or Decisions API | Verdicts cached with the model that gave them; a backend flip re-judges nothing already settled. `common/config.py:197-201` | — |

Embedding model is **not** an OpenRouter call — see §2.

### 1.1 The Decisions API (Jev) wire contract

`common/decisions.py` — measured 2026-09-22 (`common/decisions.py:11-16`):
`POST {openrouter}/api/alpha/decisions` with `{model, state, questions}` → back
comes `{answers, usage: {input_tokens, output_tokens, cost}, model, id, provider}`.
**$0.042 per million input tokens, output is free**; 64k tokens of state+questions
per call; **1,200 requests/minute**. Same API key, attribution headers and quota
pool as the chat client — credits are shared with the rest of OpenRouter spend.
Jev answers three question shapes: `noul` (yes/no with a probability), `choice`
(pick 1 of up to 255 named options + confidence + full distribution), `score`
(place on an ordered rubric) (`common/decisions.py:3-6`). Failure semantics reuse
`common/llm.py`'s: quota errors (402/429/401/403) pause every model call; a 5xx or
timeout retries twice (`DECISIONS_TIMEOUT_S = 15.0`, `_RETRIES = 2`,
`_RETRY_BACKOFF_S = 0.5`) then raises `ConnectionError` (message stays pending,
redelivered); any other 4xx is a `ValueError` (dead-lettered once, not redelivered)
(`common/decisions.py:18-43`).

`common/pair_judge.py` is the **shared judge machine behind both the podcast-clip
and X-post attachment questions** ("is this TEXT about THIS story? event / topic /
unrelated") — the two were literally duplicate code until unified 2026-09-22
(`common/pair_judge.py:1-9`). `prism_judge_backend` picks the model+API per call:
`llm` → `prism_model_judge` via chat, temperature 0, `max_tokens=40`; `decide` →
`prism_model_decide` (Jev) via the Decisions API with a `Choice` question
(`common/pair_judge.py:88-114`). `JUDGE_CONCURRENCY = 4`, `STORY_RECORD_CHARS =
600`, `RIGHT_TEXT_CHARS = 1600` (`common/pair_judge.py:31-33`). **This is a
different judge instance from the relevance gate/classifier in
`classification/decide.py`** and from the verified-matching-tier judge in
`correlation/verify.py` — all three share the same underlying Jev/Decisions API
and the same `prism_judge_backend`/`prism_model_decide` config, but ask different
questions over different text shapes.

---

## 2. Embeddings

**Model:** `intfloat/multilingual-e5-base` (768-dim, mean-pooled, normalized), run
in-process via `fastembed` (ONNX/CPU) — free, portable, no torch/sentence-transformers
in the image (`common/embeddings.py:1-24`). Registered as a custom fastembed model
since it isn't in fastembed's built-in registry (`common/embeddings.py:22-24,83-94`).

**Chosen over `paraphrase-multilingual-mpnet-base-v2` on a full cascade replay
against `gold_pairs`**, not on the isolated embedding score (measured 2026-09-05,
both folds — `common/config.py:84-100`):

| Model | all 398 pairs (Cdet) | batch1 fitted (Cdet) | batch2 HELD OUT (Cdet) |
|---|---|---|---|
| mpnet | 0.5930 | 0.5268 | 0.6555 |
| mE5 + `passage:` prefix | 0.5466 | 0.5179 | 0.5837 |
| mE5 + `query:` prefix | 0.5319 | 0.4598 | 0.5949 |

mE5 beats mpnet on F1 and Cdet in **both** folds (mpnet's predecessor step had
failed that test). Both models are 768-dim, so no vector-column migration was
needed. Earlier signal that motivated multilingual embeddings at all: on real CJP
coverage, same-story cosine similarity was Hindi 0.87 / Telugu 0.77 / Tamil 0.56
vs unrelated −0.01, while `bge-small-en` couldn't separate Hindi at all
(`common/config.py:84-89`).

**What gets embedded:**
- Article chunk 0 (`article_chunks`, one row an article since T-091) and the
  event embedding copied from it. Ask does not read stored chunks: it embeds the
  members' passages per question (`agent/rag.py`).
- **Article gist** (new, 2026-09-25): the extractor's English headline + one-line
  summary, `correlation/verify.gist_text` (`correlation/verify.py:69-77`) — the
  retrieval vector for the verified matching tier, stored in
  `articles.gist_embedding` (migration `e5a9c3b7d2f1`, `db/versions/e5a9c3b7d2f1_article_gist_and_match_verdicts.py:39`).

**E5 instruction prefixes** (E5 requires one; omitting it degrades silently —
embeddings still come out, just weaker):
- `DOC_PREFIX = "query"` for **stored document vectors** (`common/embeddings.py:69`).
  Comparing two articles is a **symmetric** task, and E5 wants `query:` on both
  sides for that; `passage:` is right for asymmetric search. Chosen on evidence
  the cascade itself can't see (gold_pairs is mostly monolingual English, but the
  reason to adopt mE5 at all is cross-lingual alignment) — measured over 163
  cross-lingual news pairs (`tools/score_crosslingual_news`), 2026-09-03:

  | script | `passage:`/`passage:` P@1 | `query:`/`query:` P@1 |
  |---|---|---|
  | Devanagari | 0.399 | 0.531 |
  | Kannada | 0.611 | 0.778 |

  `common/embeddings.py:26-68`. The cascade itself can't distinguish the two on
  gold_pairs — held out, `passage:` scores Cdet 0.5837 vs `query:` 0.5949, a
  difference of ONE event out of 242 pairs (tp 15/fp 2 vs tp 14/fp 1) — so
  choosing on that alone would be reading noise; `query:` also had the better
  precision on the deciding fold, 0.9333 vs 0.8824, and a false merge is worse
  than Cdet's 4x weighting implies. Enforced at runtime by `assert_corpus_model`
  (`common/embeddings.py:167-190`), which halts (rather than silently producing
  wrong vectors) if the configured model/prefix doesn't match what wrote the
  corpus.
- Search queries use `embed_query` → always `query:` prefix (`common/embeddings.py:120-130`).
- mpnet takes no prefix at all — the prefix logic is inert until an E5 model is
  configured (`common/embeddings.py:44-48`).

**Distance scale calibration** (`correlation/clustering.py:33-91`) — cosine
distances are **not comparable across embedding models**, and the failure mode is
silent. Swapping the model while keeping mpnet's numbers, measured through the
full cascade against gold_pairs:

| Config | tp | fp | P | R | Cdet |
|---|---|---|---|---|---|
| mpnet, its own thresholds | 28 | 3 | 0.9032 | 0.4590 | 0.5766 |
| mE5, MPNET's thresholds | 47 | 76 | 0.3821 | 0.7705 | 1.1316 |
| mE5, its own thresholds | 31 | 8 | 0.7949 | 0.5082 | 0.5868 |

mE5's same-event median distance is 0.063 vs different-event median 0.145; mpnet's
0.12 threshold sits **between** them, sweeping in ~a third of unrelated pairs with
no error and no log line (`correlation/clustering.py:38-59`). Per-model thresholds
are keyed by model name in `_SCALE` (`correlation/clustering.py:74-91`) so the two
can never drift apart:

| Threshold | mpnet | mE5 |
|---|---|---|
| `embedding` (near-dup) | 0.12 | 0.050 |
| `entity_near` | 0.25 | 0.079 |
| `entity_loose` | 0.45 | 0.106 |
| `embed_far` | 0.45 | 0.106 |
| `gist_candidate` (verified-tier floor) | off (`None`) | 0.10 |

Derived by matching **percentiles** of the pairwise distance distribution
(`tools/tune_embed_threshold`), not a constant ratio — the distributions differ in
shape as well as width (`correlation/clustering.py`). An unconfigured/unmeasured model falls
back to mpnet's numbers with a loud warning rather than guessing
(`correlation/clustering.py:94-108`).

**Script collapse findings** — cosine distance only carries same-story signal for
some scripts. Measured against production, 2026-07-28, on mpnet:

| Script | unrelated-pair floor | median NN distance | unrelated neighbours ≤0.12 |
|---|---|---|---|
| Latin | 0.2606 | 0.2911 | 1.50 |
| Devanagari | 0.1510 | 0.1985 | 0.54 |
| Kannada | 0.0065 | 0.0338 | 228.4 |
| Tamil | 0.0148 | 0.0284 | 21.2 (of 36 peers) |

For Kannada the ROC against distance is the diagonal (AUC ≈ 0.5): excluding 90% of
unrelated pairs costs ~91% of true duplicates — no threshold works; one event
absorbed 139 unrelated Kannada articles this way. Devanagari, by contrast, is
healthy (69% recall at zero false positives) — **this is not "non-Latin is bad,"**
it's an allow-list (`EMBEDDING_TRUSTED_SCRIPTS = {"latin", "devanagari"}`) built
from what's actually been measured, not a deny-list on "not English"
(`correlation/clustering.py:113-137`). Untrusted-script articles skip straight to
the shared-actor path.

### 2.1 The 4-model bake-off that picked mE5 (`tools/score_embeddings.py`, 2026-08-27)

Before the cascade-replay decision in the main table above, four candidate
embedding models were compared directly on two axes: same-story separation on
real news (monolingual, per script) and FLORES-200 cross-lingual retrieval P@1
(`tools/score_embeddings.py:9-47`):

**Monolingual same-story AUC:**

| Model | Latin | Devanagari | Kannada |
|---|---|---|---|
| mpnet (incumbent) | 0.9811 | 0.8518 | 0.7006 |
| **mE5-base** | 0.9827 | 0.8311 | 0.7475 |
| LaBSE | 0.9906 | 0.7949 | 0.7564 |
| Vyakyarth | 0.9896 | 0.8355 | 0.7181 |

**FLORES-200 cross-lingual P@1:**

| Model | Kannada | Tamil | Malayalam | Assamese |
|---|---|---|---|---|
| mpnet | 0.875 | 0.935 | 0.925 | 0.715 |
| **mE5-base** | 1.000 | 0.995 | 1.000 | 0.985 |
| mE5-large | 1.000 | 1.000 | 1.000 | 0.995 |
| LaBSE | 1.000 | 1.000 | 1.000 | 1.000 |
| Vyakyarth | 0.990 | 0.995 | 0.995 | 0.800 |

`intfloat/multilingual-e5-base` was chosen over LaBSE (which wins on raw
FLORES P@1) despite that — the decision was made on the news-domain AUC table
and later confirmed on the cascade-replay Cdet table in §2's main text, not on
FLORES alone (`tools/score_embeddings.py:49`). **Caveats the file states about
itself:** the Kannada monolingual AUC has label leakage, so "the true
embedding-only signal is likely nearer AUC ~0.5" (consistent with the separate
script-collapse finding above); Tamil had only 65 articles and 6 positive pairs
in this sample — too few to trust (`tools/score_embeddings.py:80-88`).

`tools/score_crosslingual_news.py` (2026-09-03, 163 real production pairs, not
FLORES) is the news-domain cross-check of the FLORES numbers and the source of
the E5-prefix table in §2's main text — devanagari P@1 mpnet 0.483/mE5 0.531
(n=143), kannada mpnet 0.444/mE5 0.778 (n=18), tamil too few (n=2)
(`tools/score_crosslingual_news.py:23`).

### 2.2 Embedding and encoder trial (T-020, 2026-12-14)

**What was asked.** Three questions came into the task; two were run. (1) Can an
embedder match on an article's *original* language text, to skip extraction for
wire copies and to add cross-language candidates the English gist misses? (3) Does a
second embedding help story neighbours? Question 2, a small encoder fine-tuned in
place of model calls, needs a GPU budget. It is a founder request (FA-20); nothing
was rented and it was not run.

**Baseline.** The current path: `multilingual-e5-base`, `query:` prefix, on the
English gist (`correlation/verify.py:127`, the extractor's English headline plus
English summary). Eight models were run on CPU at 4 threads, one process each, on
exactly the same items: e5-base, bge-m3, e5-large-instruct, harrier-0.6b,
harrier-270m, LaBSE, NandiBERT-450M (a masked-language encoder, mean-pooled; not an
embedding model) and Qwen3-Embedding-0.6B. Differences are paired bootstrap against
e5-base on the same items (2,000 resamples of whole clusters, seed 20261214). AUC
is the chance a same-happening pair scores above a different one.

**The sets** (`evals/datasets/embed_bench.json`; ids and labels only, no text):

| Set | n pairs | Positives | Labels | How it was sampled |
|---|---|---|---|---|
| batch3 | 268 | 43 | human (2 labellers, disputes excluded) | `BATCH_3_CROSSLINGUAL`: seeds are non-English founders; candidates are English events at headline cosine >= 0.30. Cluster = seed. |
| story_pairs | 1,147 | 42 | human, adjudicated | `tools/gold_story_pairs`: 123 seeds drawn uniformly, each with its candidates. Cluster = seed event. |
| band | 147 | 105 | SILVER: 160 pairs labelled by a model session, 147 decided (S/D; U dropped); the band row of `make eval` | Article against record, from the pipeline's candidate band, so pairs e5-base already put close. Cluster = record. |
| attach | 200 | 92 | SILVER: production judge p(same) >= 0.8 or <= 0.3 | 300 candidates; the judge's middle band (between 0.3 and 0.8) dropped. Judge reads gists. Reported, never gated. |
| xling | 163 | not read | SILVER: same production event | One non-Latin title against the English titles of that script. Reported, never gated. |
| story | 1,000 queries over 4,396 gists | not read | SILVER: judge-made stories | The older bench's corpus, reused so 0.763 stays comparable. Never gated. |

band, attach, xling and the story corpus texts come from files kept on this Mac (the earlier
bench, quito `.context/`; `EMBED_BENCH_QUITO` points `build` at them), so only batch3 and
story_pairs can be rebuilt from production.

Two limits of the sets, stated before any number:

- The 1,147 story pairs are July–August records (articles of 2026-07-22 to 2026-08-04).
  They predate the English headline field, so their "gist" is the raw title plus the
  English summary, in the outlet's own script where the outlet writes in one.
  Production never embeds that text, and no longer writes a native-script title into a gist.
- The candidates of batch3 were chosen by headline similarity. It cannot show
  candidates the gist misses: ranking each seed against the whole 356-article pool,
  0 of 43 positives rank below 10 for the current path. Recall at k = 10 on "positives
  the gist misses" is empty. The set can say whether original text matches as well as
  the gist; it cannot say whether it finds more.

**Result: pairs from other scripts (batch3, band).** AUC (268 pairs, 43 positive on batch3;
147 pairs, 105 positive on band). batch3 best original = the best of batch3's four
original-text views (title or lede, against the original or the English gist of the
record), the view named. band has two original-text views: lede–lede (both originals) and
lede→gist (the article's lede against the record's English gist).

| Model | batch3 gist–gist | batch3 best original (view) | band gist–gist | band lede–lede | band lede→gist |
|---|---|---|---|---|---|
| e5-base | 0.992 | 0.966 (lede→gist) | 0.739 | 0.567 | 0.610 |
| bge-m3 | 0.992 | 0.976 (title–title) | 0.743 | 0.661 | 0.677 |
| e5-large-instruct | 0.993 | 0.968 (title–title) | 0.732 | 0.514 | 0.595 |
| harrier-0.6b | 0.993 | 0.968 (title→gist) | 0.727 | 0.511 | 0.608 |
| harrier-270m | 0.992 | 0.962 (lede→gist) | 0.729 | 0.524 | 0.593 |
| LaBSE | 0.987 | 0.964 (title→gist) | 0.732 | 0.634 | 0.645 |
| NandiBERT-450M | 0.937 | 0.779 (title–title) | 0.580 | 0.437 | 0.490 |
| Qwen3-0.6B | 0.989 | 0.947 (title–title) | 0.686 | 0.536 | 0.566 |

The best original-text view of any model on batch3 is bge-m3 title–title, 0.976, against
0.992 for e5-base gist–gist: -0.016 [-0.033, -0.002] (268 pairs). On band the best is
bge-m3 in both views: lede–lede 0.661 (-0.077 [-0.184, +0.030]) and lede→gist 0.677
(-0.061 [-0.151, +0.031]) against 0.739, 147 pairs; LaBSE's intervals also cross zero
(lede–lede -0.105 [-0.227, +0.023], lede→gist -0.093 [-0.191, +0.005]). Ledes are cut at
256 tokens, and unevenly (`truncation`, tokenizers only, prompt counted): Qwen3-0.6B and
harrier-0.6b cut 95.7% of Devanagari and 99.6% of Kannada ledes, harrier-270m 58.4% of
Kannada ledes; the other five models at most 0.9% in any column. Titles and gists: 0.0% for every model.
Except NandiBERT-450M (-0.054 [-0.097, -0.021] on batch3, -0.159 [-0.252, -0.049] on band),
no model's gist AUC on either set differs from e5-base's by more than its interval.

**Result: story neighbours (story_pairs, human, 1,147 pairs; 42 positives).**
AUC and the difference from e5-base (0.964) with its 95% interval, overall and in two
strata: both titles Latin (791 pairs; 28 positives; e5-base 0.980) and a native-script
title (356 pairs; 14 positives; e5-base 0.931). Last column: silver story
R-precision@<=10 (1,000 queries; e5-base 0.763).

| Model | AUC, all (Δ [CI]) | both titles Latin (Δ [CI]) | a native-script title (Δ [CI]) | silver R-precision (Δ [CI]) |
|---|---|---|---|---|
| e5-base | 0.964 | 0.980 | 0.931 | 0.763 |
| bge-m3 | 0.979 (+0.014 [+0.002, +0.032]) | 0.986 (+0.005 [-0.005, +0.019]) | 0.961 (+0.030 [+0.008, +0.067]) | 0.769 (+0.006 [-0.005, +0.015]) |
| e5-large-instruct | 0.913 (-0.052 [-0.090, -0.021]) | 0.982 (+0.002 [-0.003, +0.007]) | 0.692 (-0.238 [-0.331, -0.150]) | 0.784 (+0.021 [+0.010, +0.031]) |
| harrier-0.6b | 0.948 (-0.016 [-0.034, -0.000]) | 0.976 (-0.005 [-0.015, +0.004]) | 0.867 (-0.064 [-0.112, -0.021]) | 0.798 (+0.035 [+0.023, +0.047]) |
| harrier-270m | 0.922 (-0.043 [-0.070, -0.020]) | 0.975 (-0.006 [-0.017, +0.004]) | 0.812 (-0.119 [-0.205, -0.052]) | 0.762 (-0.001 [-0.013, +0.011]) |
| LaBSE | 0.968 (+0.004 [-0.010, +0.020]) | 0.980 (-0.000 [-0.017, +0.018]) | 0.943 (+0.012 [-0.009, +0.040]) | 0.666 (-0.098 [-0.116, -0.080]) |
| NandiBERT-450M | 0.814 (-0.150 [-0.244, -0.076]) | 0.883 (-0.098 [-0.189, -0.027]) | 0.687 (-0.244 [-0.348, -0.110]) | 0.481 (-0.282 [-0.307, -0.258]) |
| Qwen3-0.6B | 0.976 (+0.012 [+0.001, +0.030]) | 0.984 (+0.004 [-0.002, +0.011]) | 0.955 (+0.024 [-0.002, +0.064]) | 0.791 (+0.028 [+0.017, +0.039]) |

**Cost** (CPU, 4 threads, ms per text against e5-base at 10.97 batched and 29.8 single,
mean of every run of a model; e5-base ran first and last; peak memory in MB):

| Model | Batched | Single | Peak memory |
|---|---|---|---|
| e5-base | 1.00x | 1.00x | 2,096 |
| bge-m3 | 3.35x | 3.32x | 2,928 |
| e5-large-instruct | 6.21x | 4.12x | 2,366 |
| harrier-0.6b | 7.43x | 6.74x | 2,652 |
| harrier-270m | 1.92x | 2.19x | 1,702 |
| LaBSE | 0.93x | 1.06x | 1,713 |
| NandiBERT-450M | 4.34x | 4.42x | 3,150 |
| Qwen3-0.6B | 7.60x | 6.09x | 2,867 |

The gate allows at most 3x e5-base batched. Timing moves with machine load, so read
the ratios, not the milliseconds.

**Kannada and Tamil.**

- Kannada: batch3 has 141 pairs, 17 positive. On the gist no model differs from
  e5-base there (bge-m3 -0.003 [-0.012, +0.002]; Qwen3 -0.009 [-0.023, +0.001]).
  On story_pairs, 175 pairs hold 5 positives, the minimum the rule allows: bge-m3
  0.965, +0.051 [+0.004, +0.128], and Qwen3 0.961, +0.047 [+0.001, +0.133], against
  e5-base 0.914 (all of them native-script pairs; 11 one-class resamples dropped). On band, 12 pairs hold 11 positives: untestable.
- Tamil: **untestable.** 3 positives of 8 pairs in batch3, 2 of 5 in band, 0 of 6 in
  story_pairs. A stratum needs at least 5 clusters holding a positive and a negative.
  Untestable means no switch.

**The call, per role.**

- **Record matching on original text: no evidence that original text matches or beats the
  English gist; not a replacement.** On batch3 the gap is small but clears zero (bge-m3
  title–title -0.016 [-0.033, -0.002]), on candidates picked by headline similarity. On
  band the original-text deficits have intervals that cross zero (bge-m3 lede–lede -0.077
  [-0.184, +0.030], lede→gist -0.061 [-0.151, +0.031]), so band cannot tell them apart from
  the gist. Whether original text adds candidates the gist misses is untestable here: 0 of
  43 batch3 positives rank below 10 for the current path.
- **Wire-copy skipping before the model call: not testable with embeddings here.**
  No labelled set of wire copies exists. Use shingles or MinHash.
- **Story neighbours: keep e5-base.** BGE-M3 clears zero overall (+0.014 [+0.002, +0.032])
  and its gain sits in the native-title stratum (+0.030 [+0.008, +0.067]); on both-Latin
  pairs it does not (+0.005 [-0.005, +0.019]). Qwen3-0.6B clears zero overall (+0.012
  [+0.001, +0.030]) but in neither stratum (both Latin +0.004 [-0.002, +0.011]; native
  title +0.024 [-0.002, +0.064]). The cost is 3.35x and 7.60x e5-base on CPU.
- **The silver story corpus disagrees with the human set.** Three models clear zero on its
  R-precision (Qwen3-0.6B +0.028 [+0.017, +0.039], harrier-0.6b +0.035 [+0.023, +0.047],
  e5-large-instruct +0.021 [+0.010, +0.031]; 1,000 queries) and none repeats it in the
  human set's strata: harrier-0.6b and e5-large-instruct are below e5-base there (overall
  -0.016 [-0.034, -0.000] and -0.052 [-0.090, -0.021]).
- **No model passes the gate, and none could this round:** Tamil is untestable.

D-16 stands: keep e5-base.

**What original titles can do** (silver and pooled recall; not a gate result). Cross-language
title retrieval (xling, 163 titles; one non-Latin title against the English titles of its
script; baseline e5-base on titles, not the gist: P@1 0.564, MRR 0.667):

| Model | P@1 (Δ [CI]) | MRR (Δ [CI]) |
|---|---|---|
| bge-m3 | 0.601 (+0.037 [-0.013, +0.094]) | 0.692 (+0.025 [-0.012, +0.064]) |
| e5-large-instruct | 0.613 (+0.049 [-0.012, +0.111]) | 0.703 (+0.036 [-0.011, +0.084]) |
| harrier-0.6b | 0.650 (+0.086 [+0.025, +0.146]) | 0.738 (+0.071 [+0.030, +0.115]) |
| harrier-270m | 0.620 (+0.055 [+0.000, +0.114]) | 0.709 (+0.042 [+0.001, +0.085]) |
| LaBSE | 0.528 (-0.037 [-0.102, +0.031]) | 0.621 (-0.046 [-0.093, +0.002]) |
| NandiBERT-450M | 0.258 (-0.307 [-0.388, -0.226]) | 0.381 (-0.286 [-0.352, -0.222]) |
| Qwen3-0.6B | 0.613 (+0.049 [-0.025, +0.124]) | 0.711 (+0.044 [-0.006, +0.096]) |

On batch3's pool (each seed against all 356 articles), original titles alone find every
positive in the top 10 for LaBSE and BGE-M3 (title–title recall@10: 43 of 43, as e5-base
on the gist), against 0.698 for e5-base on titles. In Kannada, title–title recall@1 is
LaBSE 13 of 17 against e5-base 2 of 17.

**What would change the call.** A Tamil and Kannada label set with at least 30
positives each, on gists in the current format (English headline plus English
summary). LaBSE (0.93x e5-base CPU) is the candidate for an original-title candidate arm
beside the gist; BGE-M3 for story neighbours, and it is already over the cost gate (3.35x
against 3x). The CPU ratios are PyTorch fp32 at 256 tokens on one laptop; production runs
fastembed ONNX at 512 tokens with HNSW search, so re-time in ONNX before any switch.
NandiBERT's embedding version, when released, goes into the same bench.

**Limits.** One run per model (e5-base twice, first and last). No OpenAI arm and no judge
replay (both spend money). The human attach labels are not used (attach is the silver
judge key). Wire copies have no labelled set.

**Reproduce** (`tools/bench_embeddings.py`; texts are never committed: `build` writes
them to the gitignored `.cache/embed_bench_texts.json.gz`):

```bash
# 1. Build: production is read through the READ-ONLY role only; --force overwrites the manifest.
set -a; . ~/prism-program/secrets/prod-ro.env; set +a
uv run python -m tools.bench_embeddings build [--force]
# 2. Run one model a process, under the bench venv (B = the old bench folder, models cached, offline).
HF_HOME=$B/hf_cache HF_HUB_OFFLINE=1 $B/.venv/bin/python -I tools/bench_embeddings.py run e5-base
# 3. Table (AUC with n, Δ with CI, recall, ms, memory, gate column).
uv run python -m tools.bench_embeddings table
# 4. Share of texts cut at 256 tokens, per model, view and script (bench venv, tokenizers only).
HF_HOME=$B/hf_cache HF_HUB_OFFLINE=1 $B/.venv/bin/python -I tools/bench_embeddings.py truncation
```

---

## 3. Event canonicalization: match cascade + the verified tier

**This section is anchored on `docs/CANONICALIZATION.md`** (dated 2026-09-25 —
note this doc did not exist in the repo when this file's research began and
appeared partway through this session; treat it as the primary source for §3,
superseding the raw code-comment figures where the two differ, which is flagged
explicitly below). Code: `correlation/clustering.py` (the cascade),
`correlation/verify.py` (the verified tier), `correlation/consumer.py` (attach).

### 3.1 What an event is, and the cascade

**The same real-world happening**: the same incident, death, match or race,
ruling, announcement, deal, statement or protest — even when one report adds
details, gives different figures, arrives later, or is in another language. NOT
the same event (founder decision, 2026-09-25, `docs/CANONICALIZATION.md:34-41`):
a follow-up/reaction (grouped at the **story** layer instead), an earlier/later
stage (forecast vs aftermath), a different person's statement on the same issue,
or another instance of a recurring kind (another co-op's results, another
district's Lok Adalat). This is word-for-word the question Jev is asked
(`correlation/verify.py:SAME_HAPPENING`).

`correlation/clustering.find_event` — strongest signal first, greedy first-match,
every step persisted on `event_memberships.match_type` (reproduced from
`docs/CANONICALIZATION.md:51-74`, matches `correlation/clustering.py:202-283`):

```mermaid
flowchart TD
    A[enriched article] --> CVE{shared CVE id?}
    CVE -- yes --> M1[attach: cve_id]
    CVE -- no --> REC{authoritative CVE record?}
    REC -- yes --> NEW[found a new event]
    REC -- no --> URL{same canonical URL already in an event?}
    URL -- yes --> M2[attach: url_exact]
    URL -- no --> TT{title trigram sim >= 0.6, 4-day window?}
    TT -- yes --> M3[attach: title_time]
    TT -- no --> EMB{trusted script AND embedding dist <= 0.050?}
    EMB -- yes --> M5[attach: embedding]
    EMB -- no --> ENT{shared IDF-weighted actors, loose band?}
    ENT -- yes --> M6[attach: entity_overlap]
    ENT -- no --> V{PRISM_EVENT_VERIFY on?}
    V -- no --> NEW
    V -- yes --> G[nearest member articles by gist, dist <= 0.10, up to 5 events]
    G -- none --> NEW
    G --> J[one Jev call: same happening? vs each event's founding headline+summary]
    J -- "max noul >= 0.85, live" --> M7[attach: verified]
    J -- "below, shadow, error or timeout" --> NEW
```

Distances are cosine distances on `intfloat/multilingual-e5-base`; they move
with the model and live in one table, `correlation/clustering._SCALE` (§2).

**What went wrong, audit 2026-09-25 (`docs/CANONICALIZATION.md:79-110`):** one
death, thirteen events — Mushtaq Khan's death on 2026-09-24 produced 13 events
from 22 articles in six languages (NDTV alone founded three; two events carried
byte-identical Prism headlines). A hockey match (India beat Sri Lanka 16–1)
became two events. Why each tier missed non-English soft news:

| Tier | Why it could not match |
|---|---|
| `title_time` | compares the **outlet's** raw title with the event's **Prism** English headline — two voices; fires on ~1% of articles |
| `headline_xlang` | was off (threshold 0, no labels to set it from); deleted in T-004, the gist verifier covers the case |
| `embedding` | founder's vector is its first 1200 raw characters, near-dup only (≤0.050 distance), and Odia/Assamese/Urdu/Marathi aren't trusted scripts |
| `entity_overlap` | needs ≥2 shared person/org actors; soft news often extracts only one |

**Corpus-wide (7 days, 11,193 events with Prism headlines):** 85% hold a single
article; **~75% of all articles found a new event** — a rate chronic since at
least late August, not a regression.

### 3.2 Cascade tier history (pairwise vs cascade-replay)

| Tier | Pairwise number | Cascade-replay number | Verdict / date |
|---|---|---|---|
| Title: trigram (production) vs IDF cosine ≥0.39, standalone | cosine: P 0.944 R 0.515 F1 0.667 Cdet 0.083 (looks great) | Full cascade, gold_pairs batch1(fitted)/batch2(HELD OUT): trigram Cdet 0.5268/0.6555; cosine Cdet 0.7143/0.4737 — folds disagree **in the wrong direction** for cosine (overfitting looks the opposite way) | **DO NOT SHIP** (2026-09-04) — "gold_pairs is too small to decide this," not a threshold problem. Re-run `tools/score_cascade --title-tier cosine` as gold_pairs grows. `correlation/clustering.py:325-368` |
| Entity path: headline-agreement gate (title-cosine confirming gate) | threshold 0.45: P 0.9706, fp 1 (looks excellent) | no gate: tp 28 fp 3 P 0.9032 R 0.4590 Cdet 0.5766; gate@0.45: tp 24 fp 0 P 1.0000 R 0.3934 Cdet 0.6066 | **LOSES** (2026-08-28, 3rd time this shape has lost) — perfect precision isn't worth it when a rejected merge *creates* a new, smaller, wronger candidate event (compounding, invisible to pairwise scoring). `correlation/clustering.py:437-469` |
| Entity path headline gate, B-cubed | — | without gate: 40 clusters (of 41 gold), B3 recall 0.8227; with gate: 80 clusters, B3 recall 0.5178 | Predicted recall cost 9%, actual 37%. `correlation/clustering.py:443-449` |
| Cross-language headline tier | — | 19% of non-English article founders had an English twin at cosine ≥0.39 (2026-09-17); above 0.55 every pair read same-happening, 0.39–0.50 about half were not | Deleted in T-004 (it was off, no labels to set a threshold from); the gist verifier covers the case. |
| Embedding model swap (mE5 vs mpnet) | — | see §2 table | mE5 shipped 2026-09-05 |

### 3.3 The verified tier — full metrics table

**Why a judge and not a threshold:** similarity finds duplicates but can't be
trusted to merge them — templated local news (two cooperative societies' annual
results, two districts' Lok Adalats, "rain in Karnataka" vs "rain in Kerala") sits
at cosine 0.93–0.97 on every signal, and no cut clears those without discarding
most true duplicates (`correlation/verify.py:1-20`).

**Same-happening AUC, every signal measured, three labelled sets**
(`docs/CANONICALIZATION.md:112-136`, corroborated by `correlation/verify.py:5-20`
and `db/versions/e5a9c3b7d2f1_..._verdicts.py:7-13`). AUC 1.0 separates
perfectly, 0.5 is chance:

| Signal | Stored in | Silver (128 pairs, 64 same) | Batch 3 (268 pairs, 43 same) | July gold (398 pairs, 59 same) |
|---|---|---|---|---|
| **Gist**: mE5 over extractor's English headline + one-line summary | `articles.gist_embedding` | **0.913** | **0.992** | **0.940** |
| Same, `bge-small-en` (English-only model) | — | 0.907 | 0.991 | 0.953 |
| English headline, IDF word cosine | `enrichments.shared_fields.headline` | 0.802 | 0.976 | — (no English headlines in July) |
| English headline + summary, IDF word cosine | shared_fields | 0.873 | 0.979 | 0.928 |
| Raw body, first chunk (what the `embedding` tier uses) | `article_chunks` | **0.456** | 0.956 | 0.832 |
| Raw body, mean of chunks | `article_chunks` | 0.437 | 0.914 | 0.758 |
| Body 5-gram shingle Jaccard | `articles.clean_text` | 0.361 | 0.509 | 0.718 |
| Shared people/organisations (Jaccard) | shared_fields.entities | 0.702 | 0.874 | 0.805 |
| Places / numbers / occurred-on agree | shared_fields | 0.63–0.68 | 0.66–0.74 | 0.62–0.75 |
| Same photo (dHash), same publisher | `raw_items.image_phash` | ~0.5 | ~0.5 | ~0.5 |
| **Jev**, "same happening?" on headline + summary | — | **0.993** | **0.985** | **0.964** |
| Jev + reader brief | — | 0.990 | 0.985 | 0.964 |
| Jev + article's opening 700 chars (original language) | — | 0.993 | 0.983 | 0.952 |

What this says (`docs/CANONICALIZATION.md:137-159`):
- **The article text is used — through the extractor, not raw.** Extraction
  already reads up to 12,000 characters and writes an English headline+summary
  for every article in every language; embedding that distilled English beats
  embedding raw text everywhere, and on hard same-language pairs the raw body is
  *worse than chance* (AUC 0.456).
- **Why the raw body fails:** site furniture — 19% of the first 200 words of a
  Prajavani article (a quarter of the corpus), 14% of Amar Ujala's, 13% of Aaj
  Tak's are 5-grams repeated across ≥10 of the same outlet's articles in a week —
  plus templated local news reading alike verbatim.
- **Adding text to the judge does not help** — the reader brief and the
  article's own opening add tokens and no accuracy.
- **Hand-built features do not transfer.** A logistic combination of gist, time,
  places, numbers and actors, trained on two sets and tested on the third, scored
  AUC 0.94–0.97 but *lower* recall at 95% precision than the gist alone on two of
  three sets; dropping Jev/text for gist+time+places+numbers alone fell to AUC
  0.86–0.95.
- **No threshold is safe alone.** Precision of the gist alone at cosine ≥0.97
  was only 0.94 on silver/batch 3 — false merges persist at the top; at 95%
  precision it recovers only 49–67% of true duplicates. A judge is what breaks
  the trade-off.
- **No signal in photos or publishers** — outlets shoot their own pictures, and
  file several different stories a day.

**Two label corrections came out of reading the disagreements**
(`docs/CANONICALIZATION.md:161-165`): `gold_pairs` had paired the **Thrissur
leopard with a Palakkad one** as "same" (corrected, 61→**59** positives — the
gist scored them 0.89, would have merged two animals; Jev correctly said 0.05),
and "BJP spends ₹287 crore in Bengal" vs "₹529 crore on five states" — first
read as a templated false pair — is actually one ADR report (69% shared text,
i.e. it *should* merge). **This supersedes the 61-positive count used elsewhere
in earlier code comments** (`correlation/clustering.py:456`, dated 2026-08-28,
predates the correction) — treat 59 as current.

**Verified-tier design decisions** (`docs/CANONICALIZATION.md:207-218`):

| Decision | Why |
|---|---|
| Last tier, only for articles every other tier refused | purely additive — can only turn a would-be new event into an attachment; measured tiers untouched |
| Candidates from **member articles**, not a per-event average | an average drifts toward whatever a wrong merge brought in and draws more of it — the loop that grew one Kannada event to 139 articles |
| Judged against the event's **founding** headline+summary | never moves, so no transitive chaining (the 46-event Trump–Xi union-find group) |
| Gist candidate floor: cosine ≥0.90 (distance ≤0.10), mE5 only | every labelled September duplicate sat at ≥0.898 (silver) / ≥0.929 (batch 3) — a *candidate* floor, not a merge threshold; off on mpnet (unmeasured) |
| Attach at Jev ≥0.85 | precision 1.00, recall 0.75 on silver; 20/20 in a production sample; 0.7 gives recall 0.94 at precision 0.97 on silver — lower only on labels |
| One call per article, all candidates in it | batched scores the same as pairwise (AUC 0.988 vs 0.987 on batch 3) |
| 6s ceiling; any failure founds a new event | runs under correlation's advisory lock; an outage must cost a missed merge, never a stalled pipeline |
| The question names the traps literally | Jev is literal: "different figures" (one person's age reported as 56/67/75/76), "another instance of a recurring kind" (co-ops, Lok Adalats) |

**Week-long production audit** (`tools/audit_event_dups.py:1-19` and
`docs/CANONICALIZATION.md:96-110`, run 2026-09-25): 7 days, **11,193 events**
(85% single-article) → **17,590 candidate pairs** (gist cosine ≥0.90 within a
4-day window, nearest 5). Copy rate at two floors, founder-anchored:

| Jev floor (τ) | Copies | Share of events | Groups | Largest group |
|---|---|---|---|---|
| 0.85 | 1,118 | **10.1%** | 756 | 9 |
| 0.70 | 1,674 | 15.2% | 1,058 | 11 |

A random sample of 20 merges at τ=0.85 was **20/20 correct**. Linking the same
pairs **transitively** (union-find) instead of founder-anchored chained a week of
Trump–Xi coverage (itinerary, airport arrival, the meeting) into **one 46-event
group** at τ=0.7 — the reason an article is judged only against an event's
founder, never transitively.

(Counted by founder, as the tier decides. The same pairs linked transitively would
claim 11.5% of events — the figure in early notes.)

**Cost and latency** (`docs/CANONICALIZATION.md:220-231`):

| | Measured |
|---|---|
| Jev per pair, event-block granularity | $0.0000225 (17,590 pairs, $0.39 total, 2026-09-25) |
| Jev per pair, article-block granularity | ~$0.000048 (1,602 calls, $0.077 total) |
| Latency | ~250ms/call |
| Candidate pairs/day | ~2,500; ~830 articles/day have a candidate |
| **Monthly, at current volume** | **≈$2–4** |
| Gist embedding | one extra ~40-token embedding per article, in the same fastembed call as chunk embedding — no extra LLM spend |

For scale: **extraction is the dominant LLM cost**, not matching or verification
(`docs/CANONICALIZATION.md:231`, cross-referencing this very file).

**Rollout sequence** (`docs/CANONICALIZATION.md:233-247`):
1. Deploy with `PRISM_EVENT_VERIFY=off` (migration `e5a9c3b7d2f1` adds the column,
   index, and `event_match_verdicts` table).
2. Backfill gists for the lookback window: `tools.archive.backfill_gist --days 14 --apply`
   (no LLM spend).
3. Replay the cascade with the tier on
   (`tools.score_cascade --verify 0.85 --sets gold,batch3,silver`) — ship only if
   it beats the current cascade.
4. Shadow ≥3 days (`PRISM_EVENT_VERIFY=shadow` on the worker): every would-be
   attachment recorded (`event_match_verdicts.mode='shadow'`,
   log line `event_verify_shadow`); a founder reads 50 sampled would-be merges.
5. Live. Watch: share of articles founding new events (baseline ~75%),
   single-article events (85%), the weekly copy rate (`tools/audit_event_dups`,
   10.1% at 0.85), `event_verify_failed` rate, correlation-lock time.
6. Then repair the backlog (below) — only after the live tier is verified.

**Current deployment status:** `prism_event_verify` defaults to `"off"`
(`common/config.py:132-137`); modes are `off | shadow | live`,
`prism_event_verify_min = 0.85`. **This shipped to `CHANGELOG.md` as `[0.0.97.0]
- 2026-09-25`** ("one happening, one event (the verified matching tier, off by
default)") during the course of this session's research — an earlier pass over
this repo found no such entry and the working tree's own commit
(`088c3c6 "wip: verified matching tier"`) predates it; the CHANGELOG entry is the
more current signal. It is still **off by default in code**, i.e. built and
documented but not live in production.

**Open work** (`docs/CANONICALIZATION.md:275-287`): repair the backlog of
already-duplicated events (needs `events.merged_into`, fixes 301 old
`/story/<id>` URLs and 15 tables that point at events, incl. paid
`lens_unlocks`) — founder-anchored only, never union-find; ratify `silver` as a
proper two-labeller `event_identity` batch; the title tier compares unlike
things (outlet title vs Prism headline) and should be tested in replay or
retired if the verified tier subsumes it; site-furniture stripping in
`clean_text` (its own ticket, helps body embeddings and Ask/RAG generally, not
this tier); Wikidata QIDs would give identity-level matching but only 1.8% of
entities carry one today.

**Retrieval vector backfill:** `tools/archive/backfill_gist.py` embeds
`gist_text(shared_fields, title)` for existing articles with no LLM spend (the
gist text is already-extracted headline+summary); measured throughput **~30
articles/sec on a laptop (11,193 articles in 5.8 minutes, 10 threads)**
(`tools/archive/backfill_gist.py:1-17`).

**Literature** (`docs/CANONICALIZATION.md:289-294` — the closest published work,
and where this design agrees/disagrees with it):
- Miranda et al., *Multilingual Clustering of Streaming News*, EMNLP 2018 —
  compares documents against a cluster's aggregate of all members, English as
  pivot language. Prism deliberately does **not** do this (judges against the
  founder only, to avoid drift/chaining).
- Nakshatri et al., *Using LLM for Improving Key Event Discovery:
  Temporal-Guided News Stream Clustering with Event Summaries*, EMNLP 2023
  Findings — assigns articles by embedding LLM-written event summaries, then an
  LLM pair-check to merge clusters; closest published analogue to the
  gist-embed-then-Jev-judge design here.
- Chen et al., *SemEval-2022 Task 8: Multilingual News Article Similarity*.
- Near-duplicate detection for wire copy (MinHash vs SimHash) — background for
  the syndicated-wire-copy note in §3.4 below.

### 3.4 Within- and cross-source duplication (`docs/CANONICALIZATION.md:167-178`)

- **Syndicated wire copy** (near-identical bodies across publishers, MinHash
  containment ≥0.6): 92 pairs in a week, 17 split across events. Small, and
  caught by the verified tier because their summaries are near-identical — no
  separate tier needed.
- **Same outlet, several articles on one happening** (NDTV's three Mushtaq Khan
  pieces): not a text-duplicate problem — different articles about the same
  death, judged by the verified tier like any other pair.
- **Same article in several edition feeds** (`thehindu`, `thehindu_kerala`):
  identical canonical URL → `url_exact` tier; extraction is paid once per URL
  (`enrichment/consumer._extraction_for_same_url`).

### 3.5 Distance-based tiers (recap of thresholds)

See §2 for the full `_SCALE` table (mpnet vs mE5). `TITLE_SIMILARITY_THRESHOLD =
0.6` (trigram), `TIME_WINDOW_DAYS = 4`, `TITLE_COSINE_THRESHOLD = 0.39`
(an alternate title tier, never shipped), `ENTITY_MATCH_MIN_SHARED = 2`,
`ENTITY_MATCH_MIN_IDF = 0.15`, `ENTITY_MATCH_MIN_TOP_IDF = 0.1`,
`ENTITY_MATCH_BROAD_SHARED = 4`, `ENTITY_MATCH_MIN_ARTICLES = 2`
(`correlation/clustering.py:30-192`) — each with a dated rationale in the source
(the 139-article Kannada over-merge, the 978-actor feedback loop, the
eight-shared-actor false rejection, etc.); read the file directly for the full
narrative behind each constant, it is unusually well-commented.

---

## 4. Story layer, claims, classification/Jev, podcasts, X-posts, briefs

### 4.1 Story layer (`correlation/stories.py`, `correlation/story_merge.py`)

**What is measured for the live story layer today** (stories are persistent and judge-built, `correlation/stories.py`, `correlation/story_merge.py`; see [STORIES](./STORIES.md)). Each figure is from a comment in `common/config.py` or `correlation/story_merge.py`, or from `CHANGELOG.md`:
- Attach floor `prism_story_min = 0.70`: prototype 2026-10-01, precision 0.92-0.97 at 0.70 (`common/config.py`); the same prototype on 12,941 records took Flydubai from 13% to 92% in one story (`CHANGELOG.md [0.0.125.0]`).
- Running-story floor `prism_story_running_min = 0.60`: of 105 running-story judgements at 0.45-0.90, 101 belonged, and none at 0.55-0.70 was wrong (2026-10-02, production; `common/config.py`, `CHANGELOG.md [0.0.131.0]`).
- Merge margin `MERGE_MARGIN = 0.15` (`correlation/story_merge.py`): prototype on production, 2026-10-02, 1,563 pairs from the judge's own verdicts; at floor + 0.10, 35 of 40 read right, and the 5 doubtful merges all scored below +0.15, where 18 of 18 read right.
- These are one-off prototypes read by hand, and `make score` scores the stored record clustering, not stories. Since T-019 phase 2c, `make eval` buckets the story judge's stored scores on the `story_band` label set against the live thresholds (the story_band rows, [evals/README.md](../evals/README.md)): it sees a threshold or label change, never a change to the judge's prompt or code, and its labels are one model labeller's, unaudited, so it is a change detector and not yet a measure of precision. Nothing on the story layer is scored against human labels until the founder's audit.

Until 2026-10-02 stories came from a global community partition of the actor and embedding graph, with a branch tree and an LLM veto ([archive/STORYLINE-DESIGN.md](./archive/STORYLINE-DESIGN.md)). Its measurements, and why it was replaced, are in [STORIES §11](./STORIES.md#11-what-was-retired), `tools/l2.py`'s docstring and the changelog; T-004 deleted its code.

### 4.2 Classification / Jev decisions layer

`classification/decide.py` — thresholds calibrated on 450 production items the
LLM pair had already labelled (`tools/archive/bakeoff_decide`, 2026-09-22):

- `EVENT_MIN = 0.3`, `NOT_NEWS_MAX = 0.4`, `FAST_LANE_MIN = 0.7`,
  `LENS_MIN = {"cyber": 0.7, "markets": 0.5}` (`classification/decide.py:50-53`).
- "the `event` noul for items the LLM kept sat at 0.52-0.86 and for items it
  rejected at 0.09-0.77, so the gate leans on `not_news` (0.07 vs 0.42 medians)"
  (`classification/decide.py:41-44`).
- `fast_lane`: "0.79+ on every LLM fast-lane item and under 0.63 on 90% of the
  rest, so 0.7 keeps all of them at a 4% false-positive rate where 0.5 gave 23%"
  (`classification/decide.py:44-47`).
- `markets` lens stays at 0.5 deliberately: "where the two disagreed Jev was
  right — the LLM had tagged a school shooting and a co-op's ₹51-lakh profit as
  market-moving; Jev's 0.88+ were a stock down 11%, a ₹4,433-crore fine and a BoJ
  rate hike" (`classification/decide.py:47-49`).
- `decided_confidence`: 0.98 median where Jev and the LLM agreed on sector, 0.71
  where they didn't (`classification/decide.py:226-228`).
- Returns `(GateResult, ClassificationResult | None)`;
  `GateResult.is_relevant = event >= EVENT_MIN and not_news < NOT_NEWS_MAX`
  (`classification/decide.py:186`).

**Modes** (`common/config.py:186-201`): `prism_decisions_mode`: `off` (LLM
gate+classifier as before) | `shadow` (Jev answers beside them, logged to
`decision_shadow`, behaviour unchanged) | `live` (Jev replaces both; an item under
`prism_decisions_min_confidence` — currently `0.0`, i.e. not yet set from data —
falls back to the LLM pair). **Smoke test, 2026-09-22**, en/kn/hi: 320–600ms,
~$0.00005/item (Jev, gate+classifier in one call) vs ~$0.0008/item (two LLM
calls). Currently `off` in the default config.

> **Cost figure discrepancy, same day:** `common/config.py:192-193`'s smoke test
> says ~$0.00005/item; the full `tools/archive/bakeoff_decide` production bake-off (below,
> `CHANGELOG.md [0.0.85.0]` and `docs/OPTIMIZATION-LEDGER.md`, both 2026-09-22)
> says ≈$0.00013/item. Both are dated identically; the smoke test likely probed a
> handful of items across three languages while the bake-off ran 450 real
> production items — treat **$0.00013/item as the more representative number**
> for planning, and the $0.00005 figure as a lower-bound smoke-test result.

**Full production bake-off, `tools/archive/bakeoff_decide`, 450 prod items (150 each
en/kn/hi), measured 2026-09-22** (`CHANGELOG.md [0.0.85.0]`,
`docs/OPTIMIZATION-LEDGER.md` rows 1-5):

| Metric | en | kn | hi | Gold-set accuracy |
|---|---|---|---|---|
| Gate agreement (Jev vs LLM) | 77% | 89% | 85% | relevance 27/27 |
| Sector agreement | 90% | 90% | 83% | sector 31/32 |
| Route agreement | 98% | 93% | 95% | sub-domain 12/13 |
| Language agreement | 100% | 99% | 99% | — |

Fast-lane/route noul crossing points, before vs after moving off 0.5
(`docs/OPTIMIZATION-LEDGER.md` row 3): route agreement 65–80% at 0.5 →
**93–98%** at calibrated crossing points; fast-lane false-positive rate 23% at
0.5 → **4%** at 0.7 (fast-lane recall 4/4 prod, 6/6 gold at that rate).

**Pair-judge (clip attachment and the since-deleted story veto) head-to-head, Jev vs LLM,
measured 2026-09-22** (`docs/OPTIMIZATION-LEDGER.md` rows 4-5,
`CHANGELOG.md [0.0.85.0]`):

| Judge | Metric | LLM (`gemini-3.5-flash`, cached) | Jev |
|---|---|---|---|
| Clip judge, 42 gold pairs | precision / recall / 3-way accuracy | 1.00 / 0.56 / 0.71 (24 cached pairs) | **1.00 / 0.75 / 0.88** (all 42) |
| Story veto (deleted), 1,147 ratified pairs | keep-recall / separation | 0.98 / 0.79 (162-pair subsample) | 0.86 / 0.87 (same 162) — **0.88 / 0.89** (all 1,147) |

On the 162-pair head-to-head subsample the LLM keeps more genuine stories intact
(0.98 vs 0.86) while Jev separates contaminated stories better (0.87 vs 0.79) —
**a real trade-off, not a strict win**, which is why `prism_judge_backend`
stayed `llm` by default for the story veto despite Jev's better numbers on
the full 1,147-pair set (a founder call, not a pure accuracy argument).
Jev's clip-judge cost: ≈$0.00002/pair.

### 4.2.1 Model-call optimization ledger (`docs/OPTIMIZATION-LEDGER.md`, all rows dated 2026-09-22)

"Every change made in the 2026-09 hardening programme, with the number before
and the number after, and how each was measured. A row without a measurement is
not an optimization, it is a hope" (`docs/OPTIMIZATION-LEDGER.md:1`).

| # | Change | Before | After | Measured how |
|---|---|---|---|---|
| 1 | Gate+classifier → one Jev call | 2 chat calls, ≈$0.0008/item, 2–6s | 1 Jev call, ≈$0.00013/item, 0.32–0.6s | `tools/archive/bakeoff_decide`, 450 prod items |
| 2 | Same, accuracy | LLM as silver standard | see agreement table above | same bake-off |
| 3 | Noul crossing points from data, not 0.5 | route 65–80% agree; fast-lane FP 23% | route 93–98%; fast-lane FP 4% | same bake-off + gold sets |
| 4 | Clip judge → Jev | P 1.00 R 0.56 acc 0.71 (24 cached) | P 1.00 R 0.75 acc 0.88 (42 gold) | `tools/gold_clips`-style scoring |
| 5 | Story veto → Jev (veto since deleted) | keep 0.98 sep 0.79 (162-subsample) | keep 0.86 sep 0.87 (162); 0.88/0.89 (1,147) | `gold_story_pairs` |
| 6 | `pair_judge.py` unification | one-at-a-time, `TypeError` crash on failure | 4-in-flight, `executemany`, mutation-verified (`tests/test_pair_judge.py`) | code review |
| 7 | Classification write → 1 UPDATE | 2 round trips, race risk | 1 round trip | `test_an_item_settled_by_another_worker_mid_call_is_not_overwritten` |
| 8 | `structured_chat` deadline | worst case ≈13.5 min hung | ≤180s then redelivery | `test_a_hung_provider_costs_one_deadline_not_nine_attempts` |
| 9 | Per-model 429 cooldown | any 429 paused all stages incl. Ask, 120–900s | only that model pauses | — |
| 10 | Thread-link writes → `executemany` | ~9k round trips/day | 1/event | — |
| 11 | Embedding shadow gate removed | 1 fastembed call/item (~2,500/day), unused since 2026-07-20 calibration failed its own bar | 0 | see calibration verdict below |

**Removed feature, measured then killed (2026-07-20, `CHANGELOG.md [0.0.22.0]`,
referenced again at `[0.0.86.0]`):** a relevance-gate embedding pre-filter was
calibrated on n=500 balanced DB-labelled `raw_items` — max-cosine AUC **0.67**,
contrastive (positive−negative anchors) AUC **0.72** — but at ≤3% relevant-news
loss it gated only ~5% of junk, and pushing to ~13% junk-gated cost ~5% of real
coverage: it failed the "don't degrade content" bar and was removed rather than
shipped half-working. A clean example of measuring honestly and not shipping a
feature that clears no useful bar.

### 4.2.2 Langfuse evals (`evals/`) — not wired to CI

Three tracked datasets, run manually via `uv run python evals/run_all.py
[target]` (targets: `relevance`, `classification`, `threads`, `groundedness`).
**Baseline run, 2026-07-15** (`evals/README.md`):

| Eval | Metric | Score | n |
|---|---|---|---|
| Relevance | accuracy | 1.000 | 27 |
| Classification (sector) | accuracy | 0.889 | 18 |
| Classification (role/lens interest) | accuracy | 0.833 | — |
| Agent groundedness | LLM-judge score | 0.930 (judge: `qwen3.5:397b`) | 10 |
| Agent citation quality | LLM-judge score | 0.920 | — |
| Agent correct-refusal | accuracy | 0.667 → **1.000** (after an "agent-qa v2" prompt fix, which also lifted groundedness to 1.000 and citation_quality to 0.947) | — |

`evals/brief_groundedness.py` — standalone (not part of `run_all.py`), samples
real DB briefs (>400 chars) and judges each against its own structured record;
`FLAG_BELOW = 0.7`; judge model = `prism_model_judge`. **Baseline, 2026-07-20
(`CHANGELOG.md [0.0.23.0]`), n=8: mean 0.66** — "briefs over-reach on
thin/single-source records." Run: `python evals/brief_groundedness.py [N]`
(default N=20). `evals/sync_prompts.py` publishes 11 fallback prompts to
Langfuse labelled `production` — also manual, not CI.

Requires `LANGFUSE_*` + `OLLAMA_API_KEY` env vars; **no CI wiring found
anywhere in `evals/`** — every eval here is a manual, on-demand check, not a
merge gate.

### 4.3 Podcasts, X-posts, claims/renderings — flags and floors (from `common/config.py`)

| Feature | Flag | Default | Threshold | Gate to enable | Cost (measured) |
|---|---|---|---|---|---|
| Podcast clips | `prism_podcasts_enabled` | `False` | `prism_clip_min_cos = 0.84` (candidate stage; judge in `podcasts/judge.py` via `common/pair_judge.py` decides) | `gold_clips` ≥ 0.9 | ~$0.06/day (OpenRouter→Groq transcription, 5 shows) |
| X-posts | `prism_x_enabled` | `False` | `prism_x_min_cos = 0.84` (candidate stage; tuned on 100–150-word podcast windows, a post is 30–60 words — re-measure with `gold_xposts`) | `gold_xposts` ≥ 0.9 | $0.005/post read (X pay-per-use, 2026-09); ~25 official accounts ≈ $2/day |
| Quote-language renderings judge | `prism_quote_verdicts` | `False` (API) | — | `gold_renderings` ≥ 0.95 | ~$0.0001/card on Jev |

Worker/API split pattern for all three: worker running + API off = **shadow**
(judged and recorded, never served); both on = live (`common/config.py:145-167`).
The clip and X-post judges are literally the same code path
(`common/pair_judge.py`, §1.1) — verdicts, event/topic/unrelated, cached with the
model that produced them so a backend flip (`llm` ↔ `decide`) doesn't re-judge
anything already settled. **`prism_clip_min_cos` and `prism_x_min_cos` default
to the identical literal `0.84`, but only the podcast value is actually
measured** — the config comment for X-posts explicitly says "re-measure with
`tools/gold_xposts` before trusting it," since the podcast floor was tuned on
100–150-word windows and a post is 30–60 words (`common/config.py:164-166`).

### 4.3.1 Claims verbatim rule (`enrichment/claims.py`)

"A claim is stored only if its quote is verbatim in the article" — enforced
against the article text, not by asking the model whether it was careful
(`enrichment/claims.py:1-7`). Offsets are **repaired, not trusted**: models copy
sentences reliably but count characters unreliably, so the quote is the claim and
the span is a lookup — recomputed if the text is present, the claim dropped if
it's absent (`enrichment/claims.py:9-13`). Only whitespace is normalized before
comparing (collapsed newlines are a markup artefact, not a change to what was
said); case and punctuation are never touched, since either would let a
near-quote pass as a quote (`enrichment/claims.py:15-18`). `MIN_QUOTE_CHARS = 25`
— a quote shorter than this ("Yes", "We will", a bare name) matches almost any
article by accident and proves nothing about attribution
(`enrichment/claims.py:38`); `MAX_ROLE_CHARS = 60` — longer than this is a
description, not a title (`enrichment/claims.py:44`).

`faithful_role()` (`enrichment/claims.py:74-119`) gates a quoted speaker's role
against the article's own words: kept in full only when every content word
appears in the article, otherwise cut back to the longest leading run the
article does support — "a null prints no role, which is better than a plausible
one." `verify_claims()` counts its own rejection reasons
(`no_speaker`/`short_quote`/`not_verbatim`) rather than silently dropping —
"dropped silently for the reader, counted here so nobody has to guess how often
it happens" (`enrichment/claims.py:122-160`). `speaker_key()` was measured on the
live window: 3% of events carry one person under two speaker strings, all of
them punctuation/case variants, no date given (`enrichment/claims.py:163-172`).

**Extraction's claim quality is measured by `tools/bakeoff_extract.py`** (T-013), which
runs the production extraction call per model on one stratified sample, runs
`enrichment.claims.verify_claims` on each answer, and reports per language claims
proposed, kept and not verbatim (on non-English articles this is effectively the
translation-vs-verbatim rate), the kept share in the article's own script, the
`tools/gold_claims` quotes found, and entity and gist agreement with the incumbent
against the incumbent's own rerun — a live bake-off tool, not a frozen number; see
§7 for the run command.

### 4.3.2 Quote-language renderings judge (`enrichment/renderings.py`, `tools/gold_renderings.py`)

Distinguishes "one statement printed twice" (a genuine bilingual quote) from "a
lone translation" (the outlet's own rendering) across language editions of a
quote card. Founder decision D-quote-4 (2026-09-23): a model may only
**downgrade** a claim Prism is making, never assert one (`enrichment/renderings.py:19`).
Crossing points are **provisional, not yet measured against labels**: `SAME_MIN
= 0.8` ("spoken in the language printed?" below this reads as a confident NO),
`SPOKEN_MAX = 0.2` (`enrichment/renderings.py:53-60`) — deliberately recorded as
raw probabilities so they can be set from `tools/gold_renderings` without
re-asking the model. Caps: `MAX_PAIRS = 40`, `MAX_CLAIMS = 24`, `MAX_CARDS = 30`,
`JUDGE_CONCURRENCY = 8`, `QUESTIONS_VERSION = "renderings-v1"`
(`enrichment/renderings.py:64-71`). One Jev call judges every question for a
speaker card in one parallel pass. Two dated incidents: the alpha Decisions API
raising on an unexpected answer key once wedged a card so every sweep
re-selected and re-crashed on it (security review, 2026-09-23,
`enrichment/renderings.py:154-160`); a whole-sweep single transaction meant a
dropped connection on event 150 rolled back verdicts already paid for on events
1–149 — fixed so a failure now costs one event (code review, 2026-09-23,
`enrichment/renderings.py:347-352`).

**`tools/gold_renderings.py` — the gate.** `GATE = 0.95`, `SAMPLE_PER_SIDE = 60`,
`EVENT_CONCURRENCY = 8` (`tools/gold_renderings.py:64-66`). Sampling is
**stratified**, not random: an equal number of pairs the model called same/not,
and an equal number of quotes it called a translation/not — "a random sample
would be almost all 'spoken in English, yes' and measure nothing"
(`tools/gold_renderings.py:25-28`). **Precision must reach 0.95 per kind to
gate; recall is printed, not gated** — a missed translation just leaves today's
default card (`tools/gold_renderings.py:30-35`). Explicit attack-surface caveat:
quote text reaches Jev as part of the state, so a hostile outlet could try to
steer a card's verdict, and "a targeted attack on one story is not something a
random-sample precision number measures" (`tools/gold_renderings.py:37-42`).
`gate()` prints "GATE PASSED" or "gate not passed" against a specific labelled
batch (`tools/gold_renderings.py:211-232`) — no frozen score ships in the file
itself; run it to get a current number (§7).

### 4.3.3 Podcast clips (`podcasts/*.py`, `tools/gold_clips.py`)

**Judge precision, measured 2026-09-20 on 23 clips: 0.83 pairwise** (one call
per event/window pair, `about: event|topic|unrelated`) **vs 0.56 for a
comparative form** (one call per window over all candidate stories, which
"picked 'the best on the menu' even for a headline list") —
`podcasts/judge.py:8-13`. Pairwise stays; `podcasts/match.py` adds the
structural rule the comparative misses pointed at (`one_event_per_story`, one
event per story per window), which fixed **3 of the 4 misses** in the
2026-09-20 sample (`podcasts/match.py:68-78`). Decision chain: embedding+cast
candidates → pairwise Jev/LLM judge → tie-break (comparative form, losers get
rewritten to `"topic"` in the cache) → `one_event_per_story` structural guard.
Verdicts cached in `clip_verdicts`, keyed per `(event, window)`.

Candidate-stage constants, all measured/dated 2026-09-20
(`podcasts/match.py:31-52`): `CLIP_MAX_S = 90.0`, `CLIPS_PER_EVENT = 4`,
`CANDIDATES = 8`, `TITLE_WORDS = 2`, `BEFORE = AFTER = 72h`, `TOP_BAND = 0.03`
("at a 0.84 floor every window's eight nearest events cleared it, so a cap on
EVENTS fired on the true matches too"), `COMMON_ENTITY_DF = 0.01` ("an entity
named in more than this share of the month's events — India, US, Modi, BJP,
Apple — says nothing about which story"), `MAGNET_STORIES = 6`.

**Transcription:** `openai/whisper-large-v3` via OpenRouter→Groq, ~$0.11/hour
(`podcasts/transcribe.py:5-6,40`). The full model, not `turbo`: turbo dropped a
whole phrase mid-sentence on a Moneycontrol clip and every word after it read
ahead of the voice (founder, 2026-09-21) — "about 2.5× the price; the
read-along is only as good as the alignment" (`podcasts/transcribe.py:35-39`).

**Why IE (Indian Express) is disabled** — the "IE something is disabled" note
from the task brief: Indian Express's `3 Things` show stitches ads in
per-request (`dai=True`, "dai" = dynamic ad insertion). Measured on one episode,
2026-09-20: two clients got files 57s apart in length, but the actual content
was shifted by only 28.6s (ads pre-roll **and** mid-roll) — no duration
arithmetic recovers the offset, so a clip would start in the wrong place for
most readers. Registered but disabled until the host serves one byte-identical
file to every client, unlike the other four shows (`podcasts/shows.py:1-13,28-35`).
Five live English dailies only — "every Hindi daily we knew of had stopped
publishing to RSS" (`podcasts/shows.py:1-6`).

**`tools/gold_clips.py` — the gate.** Ships at ≥0.9 precision on `y` among what
the threshold keeps; below that "the section does not exist" — absence of a clip
is never itself a signal (`tools/gold_clips.py:8-10`). `--report` sweeps
thresholds `[0.80, 0.82, 0.84, 0.86, 0.88, 0.90, 0.92]`, flagging the first that
clears 0.9 (`tools/gold_clips.py:86-90`). Labels: `y` (about this event) /
`t` (about the topic, not this event) / `n` (unrelated) / `s` (skip). Stored at
`tools/gold_clips.jsonl` — no frozen precision number is hardcoded in the
scoring file itself; run `--report` for a current number (§7).

### 4.3.4 X-posts (`xposts/*.py`, `tools/gold_xposts.py`)

**Pilot scope decided 2026-09-21:** official bodies only — "the institution
speaking in its own name, first-party by construction." Wires (@ANI, @PTI_News,
~700 posts/day between them) and named journalists are schema-ready tiers added
"when the pilot's attach rate earns their read bill" (`xposts/accounts.py:1-12`).
Kannada and Tamil handles wait on an embedding that carries same-story signal in
those scripts at all (`EMBEDDING_TRUSTED_SCRIPTS`, §2/§3) —
`xposts/accounts.py:12`. A dated correction: the first poll (2026-09-21) could
not resolve `SEBI_India` because it's an awareness handle X's lookup doesn't
return — the allowlist was wrong, not X (`xposts/accounts.py:51-55`).

**Pricing, verified 2026-09-21** against X's own docs: $0.005/post read,
pay-per-use (`xposts/client.py:1-6`); `READ_USD = 0.005` (`xposts/poll.py:21`).
`FIRST_LOOK = 6h`, `PAGE = 100` (`xposts/client.py:22-23`). Only trusted-script
posts get an embedding at all — `embed_text()` gates on
`detect_script(t) in EMBEDDING_TRUSTED_SCRIPTS`, storing `None` otherwise
(`xposts/poll.py:25-28,80,90`). `xposts/judge.py` reuses `podcasts/judge.py`'s
exact mechanics (cached per pair, one word back, reasoning off) with a different
prompt, and — unlike podcasts — has **no tie-break**: a post approved for two
stories simply keeps the best score (`xposts/judge.py:3,8-9`).
`xposts/match.py` imports its window/threshold constants directly from
`podcasts/match.py` (`AFTER, BEFORE, COMMON_ENTITY_DF, MAGNET_STORIES,
TITLE_WORDS, TOP_BAND`) — i.e. reuses podcast-measured numbers unmodified for a
different-length text (§4.3, the min_cos discrepancy above is the same issue).
`HOLD = 72h`, `CANDIDATES = 8`, `POSTS_PER_EVENT = 4`
(`xposts/match.py:43-45`). Budget gating: X reads are prepaid credits separate
from the LLM balance; only the match/judge step waits under the LLM budget
floor (`xposts/runner.py:25-31`).

**`tools/gold_xposts.py` — the gate.** Same ≥0.9-precision-on-`y` gate and
`y/t/n/s` labels as clips, same threshold sweep, stored at
`tools/gold_xposts.jsonl` — but reports precision **separately by method**,
`"url"` (exact match, no model) vs `"judge"` (embedding+judge)
(`tools/gold_xposts.py:8-10,84-91`).

### 4.4 A citation trap worth flagging in `tools/gold_claims.py`

`tools/gold_claims.py` — 59 extractor claims sampled uniformly (batch
`Gtkxo4O0NxZm`, `setseed 0.31`), two labellers, kappa 0.32 on the 47 they both
answered definitely, adjudicated `2026-09-14`. **Ratified result: attribution
precision 58/59 = 0.983** (Wilson 95% CI ≈[0.91, 1.00]) — **the ≥0.95 gate
passes** (`tools/gold_claims.py:24`). One labeller's yes-rate ran 80.9% vs the
other's 95.7%; 8 of 9 skipped items were Tamil/Hindi/Kannada — a language
barrier in labelling, not carelessness (`tools/gold_claims.py:7-12`). **Trap:**
the file also prints "deferring to both labellers on #2/#11 gives 56/59 = 0.949,
a coin flip against the gate" (`tools/gold_claims.py:26`) — this is a
*sensitivity check* on two disputed items, not the ratified result; quote
**0.983**, not 0.949, as the gate outcome. Stored as an in-repo, version-controlled
Python dict (`CLAIMS`), not a DB table.

### 4.5 Brief citation metrics (`correlation/cites.py`, `tools/gold_brief_cites.py`, `tools/score_brief_cites.py`)

Gates whether a lens brief's per-line citations ("evidenced" — this sentence is
the report's own words) are trustworthy. **No founder gold-standard text** —
labels are constructed by deliberately corrupting a true citation: NO = the same
sentence with one figure changed, or a claim appended that the report never
makes, or a sentence copied in from a *different* story's report
(`tools/gold_brief_cites.py:16-23`). `KIND = "brief_support"`, **`GATE = 0.995`**
(far stricter than the other Jev gates — misattributed evidence is a citation
failure, not a matching one), `PRACTICE_SIZE = 8`, `POOL_SIZE = 40`, per-stratum
sample sizes `{"single": 70, "matched": 60, "figure_missing": 35, "uncited":
35}`, `EXCERPT_CHARS = 700`, `TEXT_CHARS = 12000`
(`tools/gold_brief_cites.py:55-61`). `gate()` computes precision of `evidenced`
only over the `single`/`matched` strata (`tools/gold_brief_cites.py:281-294`).
`tools/score_brief_cites.py` separately measures, model-free, what fraction of
brief lines are cited / have every figure supported, directly against
production (no gold needed for that pass — the human-labelled precision check
is `gold_brief_cites.py`'s job).

### 4.6 Labeller workspace (`common/label_*.py`, `api/routes/{admin_labellers,label,labeller}.py`)

**Qualification.** Founder decision, 2026-09-23: **`PASS_MARK = 0.90`** on every
qualification test, `QUESTIONS_PER_TEST = 15`, `RETAKE_AFTER_HOURS = 24`
(`common/label_scoring.py:28-33`). A test draws items at random from an
eligible, *unrevealed* pool (`random.SystemRandom().sample`,
`api/routes/labeller.py:412-447`); once a labeller has seen a question's answer
(pass or fail), it's permanently excluded for them — added 2026-09-23 after a
security review found repeated failing attempts could otherwise leak the
answer key (`api/routes/labeller.py:450-473`).

**Live monitoring, not just a one-time test.** `CHECK_WINDOW = 20`,
`CHECK_MIN = 10`, `LIVE_MIN = 0.80` (`common/label_scoring.py:46-48`) — a passed
qualification is **withdrawn** if live accuracy over the last 20 (min 10) checks
drops under 0.80 (`api/routes/labeller.py:588-606`). The gap between the 0.90
pass mark and the 0.80 live floor is deliberately wide and justified with a
binomial argument in the file's own `demo()`: a genuinely-92%-accurate labeller
still falls under 90% in 20-40% of 20-item windows by chance, but under 80% in
under 2% — asserted directly (`0.2 < p_under_pass < 0.5`, `p_under_live < 0.02`,
`common/label_scoring.py:104-111`).

**Fairness / gaming check.** `constant_strategy_scores()` checks whether always
answering the majority class alone would pass, given how skewed a task kind's
true labels are — "claims are 58 yes to 1 no, story pairs 42 positive in 1,147"
(`common/label_scoring.py:16,66-85`) — so a lazy labeller can't pass by ticking
one box every time. `is_correct()` requires an exact set match, no partial
credit, and explicitly excludes unsure/skipped answers from scoring
(`common/label_scoring.py:51-54`).

**Other founder decisions, 2026-09-23** (`common/label_ops.py:10-12`,
`api/routes/labeller.py:18-21`): open application with admin approval; a
removed labeller **keeps** their historical answers ("they are the
measurement") but loses every qualification; no labeller is ever shown another
labeller's answer (identity is the auth token, not a typed display name — a
historical bug had two people both typing "Ana" silently overwrite each
other's answers, `api/routes/label.py:20-25`); a **finished work-batch answer
is final, no rewrite** — closes a hidden-check exploit path (security review,
2026-09-23, `api/routes/label.py:388-394`); 90% qualification required per task
kind before that kind's work batches are offered; every mutating admin action
writes an audit row in the same transaction (`common/label_ops.py`).

**Guides are server-only**, never shipped to the client bundle — checked by
`web/scripts/check-no-guides.mjs` — covering 7 task kinds: `story_boundary`,
`event_identity`, `topic_relation`, `claim_attribution`, `quote_rendering`,
`brief_support`, `attach_identity` (`common/label_guides.py`).

**Founders label without an approval or a test** (0.0.119.0): an account on
`PRISM_ADMIN_EMAILS` is active on applying, qualified for every kind, and never
withdrawn by live checks (`api/labelling.is_founder`). **`attach_identity`**
is the article-vs-record check behind confirm mode: the record's founding headline
and summary against one report put in it, answered same / follow-up / different /
not sure (`choice` on the answer, stored in `selected`). No test exists for it, so
only founders see its batches; `tools/gold_attaches --push` builds them from the
blind sheets and `--score-batch` scores the answers.

---

## 5. Datasets — gold and silver sets

| Dataset | File | Size | Labelled by | Ratified? | Known issues | Storage |
|---|---|---|---|---|---|---|
| `GOLD_PAIRS` (article→event, "layer 1") | `tools/gold_pairs.py` | **398 pairs, 59 positive** (batch1: 156/28 pos, setseed(0.42), n=25 seeds; batch2: 242/**31** pos — was 33/61 total, corrected 2026-09-25 after the **Thrissur/Palakkad leopard pair** and one other were found mislabelled, setseed(0.77), n=35 seeds) | uniformly random sample + over-broad candidate net (shared actor OR title trigram >0.18) | Measured on production 2026-07-31 (156-pair first pass), grown to 398 by 2026-09-25; batch1 trains, batch2 tests by convention | Pair-completeness 100% (candidate generation isn't the defect); over-merge (12) slightly outweighs under-merge (9); superseded 61→59 count confirmed independently in `docs/CANONICALIZATION.md:161-163` and `tools/score_cascade.py:162-164` | in-repo Python dict, `tools/gold_pairs.py`; batch-boundary sanity-checked at score time (`tools/score_cascade.py:151-179`) |
| `gold_labels` (6 largest events, clustering regression suite) | `tools/gold_labels.py` | 171 articles, 6 events, hand-read in publication order | one labeller, 2026-07-30 | not a corpus sample by design | "Score of 0.29 precision is NOT a score of the current matcher" — those rows predate the 0.0.79-81 fixes; replayed through today's matcher, 6 events become 71-76 clusters, 110/171 articles rejoin an existing story | in-repo |
| `gold_stories` (story-layer boundaries, CJP slice) | `tools/gold_stories.py` | 4 story groups (CJP + Kerala leak) + a second pass adding business/civic/electoral/sport clusters (2026-08-04), one topic cluster overall | one labeller, 2026-08-03/04 | regression suite, not a corpus sample; explicitly "says nothing about sport, markets or cyber" | ambiguous cross-cluster pairs excluded from scoring on purpose (`AMBIGUOUS`, 22 entries) | in-repo |
| `CORPUS_STORIES` (story-layer, uniform corpus sample — distinct from the CJP-slice `gold_stories` above, same file) | `tools/gold_stories.py` | 123 tasks, 30 corpus stories; batch `OkY3sDj_iuiQ` (2026-09-01..03) | 2 labellers | partially — 30/123 unanimous; `CORPUS_DISPUTED` = 67 pairs excluded | Per-candidate agreement **0.904** over 69 comparable tasks, Cohen's **kappa 0.593**; exact-set agreement only 52% ("112 ticks against 68 on identical tasks, one lumper and one splitter"); granularity median 3/mean 3.13/max 7 vs the published reference's median 3/mean 4.07/max 25; **61 of 246 responses were "I can't read this"** (Kannada/Devanagari/Tamil) — a labelling-capacity gap, not a model one | in-repo |
| `gold_story_pairs` (story-layer, v2, pairwise adjudicated) | `tools/gold_story_pairs.py` | **1,147 pairs confirmed live** (1,111 `"agree"` + 36 `"adj:..."`), **42 positive / 1,105 negative**; 123 seeds; batch `yy5J0lJdX00L` (2026-09-07..09) + 27-story second pass `mwWQawQFPvj6` (2026-09-10) | 2 labellers | **Yes** — 36 disputed pairs adjudicated with full context and founder-ratified, 2026-09-14 | Labellers had opposite biases: one merged by topic (misses were roundups/repeat CVEs/multiple animals), one split unfolding stories into per-day snapshots; inter-labeller kappa **0.40** before adjudication | in-repo, `PAIRS` with per-pair provenance (`agree` / `adj:tejas-said-same:<confidence>` / `adj:vijay-said-same:<confidence>`); `pairs(include_adjudicated=False)` scores only the 1,111 agreed pairs |
| `gold_brief_cites` (brief per-line citation gate) | `tools/gold_brief_cites.py` | `PRACTICE_SIZE=8`, `POOL_SIZE=40`, sample `{single:70, matched:60, figure_missing:35, uncited:35}` per round | constructed negatives (corrupted true citations), not independently authored | gate `GATE = 0.995` on `evidenced` precision over `single`+`matched` strata | far stricter gate than any other in this repo (0.995 vs 0.90-0.95 elsewhere) — misattributed evidence is treated as worse than a wrong match | DB-backed label batches (`brief_support` kind); scored via `--score KEY` |
| attach check (article vs the record it was put in) | `tools/gold_attaches.py` | 300 pairs stratified by tier × Jev band, two batches of 200 overlapping by 100 (2026-09-29 sample) | founders, in /label (kind `attach_identity`) | pending | Jev's scores decide the sample, so recall is not reweighted | prod `label_responses`; key json beside the sheets |
| `BATCH_3_CROSSLINGUAL` (cross-language same-happening) | `tools/gold_same_happening.py` | **268 pairs, 43 same** (`docs/CANONICALIZATION.md:254`; source dict's own docstring says "150 tasks... 43 same / 225 not," 40 disputed excluded) | 2 human labellers, batch `MGDmtLPZOdjy` (2026-09-17), compiled 2026-09-25 via `tools.gold_crosslingual --compile` | not fully — disagreements exist and are documented as unresolved | some "no"s are judgement calls the verifier reads the other way (e.g. "India squad announced" vs "Naman Dhir gets maiden call-up" labelled different when it's one announcement) | in-repo dict |
| `SILVER_SAME_LANGUAGE` | `tools/gold_same_happening.py` | **128 pairs, 64 same** (of 135 sampled; 7 left unlabelled as genuinely ambiguous), headline-cosine bands 0.39–1.0 | **Claude**, not a person, 2026-09-25 | **Not ratified** — explicitly "silver," quote its numbers as silver | exists specifically because the other sets carry almost no same-language templated local news (the failure case similarity misses) | in-repo dict |
| `gold_crosslingual` propose/label machinery | `tools/gold_crosslingual.py` | generates the batch above; candidate net = English events within 4 days at headline cosine ≥0.30, up to 4 per seed; a dated 2026-09-17 measurement (19% of non-English founders had an English twin at cosine ≥0.39) is the empirical basis for building this set at all | — | — | compiles to `GOLD_PAIRS`-shaped output | `.cache/gold_crosslingual.json` + label batches |
| `CLAIMS` (attribution/verbatim-quote gold) | `tools/gold_claims.py` | 59 claims, `setseed(0.31)`, batch `Gtkxo4O0NxZm` | 2 labellers, kappa 0.32 on 47 co-answered; adjudicated `2026-09-14` | **Yes, ratified** | attribution precision **58/59 = 0.983** (Wilson 95% CI ≈[0.91,1.00]) — gate (≥0.95) **passes**; a printed sensitivity check (56/59=0.949) is not the ratified figure, see §4.4 | in-repo Python dict `CLAIMS`, `tools/gold_claims.py` |
| `gold_renderings` (quote-language same/translation judge) | `tools/gold_renderings.py` | `SAMPLE_PER_SIDE = 60` per stratum (stratified, not random) | live-scored against `label_batches`/`label_responses`, not a frozen set | gate ≥0.95 precision per kind (recall printed, not gated); required before `prism_quote_verdicts` goes live on the API | no number is hardcoded in the scoring file — run `--score KEY` for a current gate result | DB-backed label batches; scored via `tools/gold_renderings.py` |
| `gold_clips` (podcast clip → event attachment) | `tools/gold_clips.py` + `tools/gold_clips.jsonl` | labels `y`/`t`/`n`/`s`, size not printed in the scorer itself | — | gate ≥0.9 precision on `y` required before `prism_podcasts_enabled`; not hardcoded — measured separately as ~0.83 pairwise judge precision on 23 clips, 2026-09-20 (`podcasts/judge.py:8-13`, a different measurement from the gate itself) | — | `tools/gold_clips.jsonl` |
| `gold_xposts` (X-post → event attachment) | `tools/gold_xposts.py` + `tools/gold_xposts.jsonl` | same `y`/`t`/`n`/`s` labels; scored **separately by method** (`url` exact vs `judge` embedding+Jev) | — | gate ≥0.9 precision on `y`, required before `prism_x_enabled` | `prism_x_min_cos = 0.84` is explicitly flagged unmeasured for this domain (tuned on podcast-length windows) | `tools/gold_xposts.jsonl` |
| Jev/LLM agreement bake-off | `tools/archive/bakeoff_decide.py` | 450 production items, 150 each en/kn/hi | — | measured 2026-09-22 | see §4.2 for the full agreement table | — |
| Langfuse eval datasets | `evals/datasets/*.jsonl` | `relevance.jsonl` (27 lines), `classification.jsonl` (32), `agent_groundedness.jsonl` (10), `event_links.jsonl` (8) | hand-authored | — | small, hand-authored, cyber/CVE and CJP-protest domain examples predominate; `evals/README.md` describes 20/16/10 items respectively for the first three, which does not match the raw line counts above — unreconciled, see [Open questions](#open-questions) | `evals/datasets/` |
| `docs/evals/ask-groundedness-2026-09-20-free.jsonl` | — | ~106KB JSONL, likely hundreds of records | — | — | flagged by research but not opened in full — worth a targeted look if Ask-agent groundedness needs more than `evals/README.md`'s baseline table | `docs/evals/` |

*Sizes for `gold_renderings`, `gold_clips`, and `gold_xposts` are gate mechanics,
not frozen counts — these three tools score live against whatever label batch or
`.jsonl` currently exists, so "current size" requires running them (§7) rather
than reading a number out of source.*

### 5.1 The evaluation loop this repo actually runs

Every gated feature in this codebase (verified matching, podcast
clips, X-posts, quote renderings, Jev gate/classifier) goes through the same
shape, whether or not it's written down as one diagram anywhere in the repo:

```mermaid
flowchart LR
    A[Propose candidates<br/>near a floor, over-broad on purpose] --> B[Label batch<br/>2 labellers, kind-specific primer]
    B --> C{Agree?}
    C -- yes --> D[Compile to gold/silver set<br/>in-repo dict or .jsonl]
    C -- no --> E[Adjudicate with full context<br/>founder-ratified]
    E --> D
    D --> F[Score / replay<br/>pairwise number AND cascade replay]
    F --> G{Clears the gate?<br/>e.g. precision >= 0.9/0.95,<br/>beats production on held-out fold}
    G -- no --> A
    G -- yes --> H[Shadow<br/>judged + recorded, never served/attached]
    H --> I{Founder samples<br/>shadow output, looks clean?}
    I -- no --> A
    I -- yes --> J[Live<br/>flag flips off -> shadow -> live]
    J --> K[Watch production metric<br/>e.g. weekly copy rate, gate agreement]
    K -.->|drift, model swap, or new failure mode found| A
```

This is the literal sequence for the verified matching tier's rollout plan
(§3.3), and the same off→shadow→live pattern recurs for `prism_decisions_mode`,
`prism_podcasts_enabled`, `prism_x_enabled`, and `prism_quote_verdicts` (§4.2-4.3).

---

## 6. Methodology rules this repo learned the hard way

1. **A pairwise number over-promises relative to a cascade replay.** Documented
   at least five separate times in `correlation/clustering.py` alone: the title-
   cosine tier (Cdet 0.083 pairwise, DO NOT SHIP at cascade replay,
   `correlation/clustering.py:325-368`), the entity-path headline gate (twice,
   `:437-469`), the embedding model swap (§2), and the doc-prefix choice (§2). The
   mechanism is **compounding**: a rejected merge doesn't just fail to merge, it
   *creates* a new, smaller, wronger candidate event for the next article — which
   no pairwise measurement can see (`correlation/clustering.py:449-469`).
2. **Replay before flipping a tier.** `tools/scratch.py` and `tools/score_cascade.py`
   exist specifically to run articles through the *real* `find_event`, in
   arrival order, in a local scratch schema copied from read-only production —
   not a second reimplementation (`tools/repair.py`'s Python reimplementation of
   the cascade drifted from the real one three times, each time proposing a split
   that would have destroyed a legitimate story — `tools/scratch.py:1-12`).
3. **Thresholds move with the embedding model, and the failure is silent in both
   directions.** §2's `_SCALE` table and the 25x-false-merge measurement exist
   because of this; four of seven cosine distances in the correlation layer
   (`threads.EMBED_NEAR/FAR` and two story-layer distances since deleted)
   were at first *not* rekeyed when mE5 shipped and stayed raw mpnet numbers
   (`correlation/clustering.py`). Those still in the code read `_scale()`, and
   `tests/test_distance_scale.py` fails any distance constant written as a bare
   literal.
4. **Calibrate a judge's threshold on labels, never on 0.5, and re-measure
   per language.** The verified tier's τ=0.85 (not 0.5) comes from
   `gold_same_happening` + the production audit, not from an assumed midpoint
   (`correlation/verify.py`); `prism_decisions_min_confidence` for the Jev
   gate/classifier is explicitly "set from the shadow run's agreement table," not
   hardcoded (`common/config.py:196`).
5. **Held-out folds, checked at score time, not assumed.** `tools/score_cascade.py`
   asserts the gold_pairs batch1/batch2 boundary against the exact counts its
   docstring records before scoring a "held-out" number, specifically so that a
   silent drift (e.g. the 2026-09-25 Thrissur/Palakkad correction, which changed
   batch2 from 33 to 31 positives) can't silently turn a training number into a
   mislabelled "held-out" one (`tools/score_cascade.py:151-179`).
6. **A biased/small slice cannot train a threshold for the general case.**
   `gold_labels` (6 largest, most over-merged events) and `gold_stories` (one
   topic cluster) are explicitly labelled "regression suites," not corpus
   samples, and their docstrings warn against quoting them as general accuracy
   (`tools/gold_labels.py`, `tools/gold_stories.py`).
7. **Mutation-verified regression tests** — stated as a project-wide rule (see
   `CLAUDE.md`): put the bug back, confirm the test fails, before trusting a
   regression test.
8. **Shadow mode before live**, uniformly applied: `prism_event_verify`,
   `prism_decisions_mode`, `prism_quote_verdicts`/worker-vs-API split, all ship
   with an `off | shadow | live` progression and an explicit numeric gate to
   cross before flipping to live (§3.3, §4.2).
9. **IDF down-weighting beats a document-frequency cutoff.** A hard df-cutoff
   deleted a trending story's own core actors (low-df but real) and shattered it
   into single-source events; weighting shared actors by `1/df` instead lets a
   national magnet (Modi, a major party) contribute almost nothing while a
   specific actor still carries a match (`correlation/clustering.py:143-153`).
   Same rule, same rationale, reused independently at the story layer
   (`correlation/threads.py:252-254`) and flagged as still incomplete there — a
   small corpus can give even a magnet a high 1/df (`correlation/threads.py:295-296`).
10. **Entity/actor overlap is a topic signal, not a story or event-boundary
    signal, and adding it can make clustering *worse*.** Nallapati et al. (Event
    Threading within News Topics, CIKM 2004) measured person-name overlap making
    news clustering worse (0.50→0.45 cluster F1); Prism's own v1 story layer
    (entity-only edges) independently hit the same wall — 96.5% of human-judged
    same-story pairs have no entity edge to merge along at all (`tools/l2.py`).
11. **A single edge-density parameter cannot fix both ends of the size
    distribution.** Fortunato & Barthelemy (PNAS 2007) proved modularity cannot
    resolve communities below a size that scales with the whole graph — about 200
    swept configurations of the v1 story layer plateau at F1 0.47 for exactly this
    reason (`tools/l2.py`). CPM (not modularity) and a broad-plateau threshold
    choice (not an argmin over ~150 cells) were the two responses that shipped,
    and neither was enough: persistent, judge-built stories replaced it (§4.1).
12. **Self-correct a wrong number in place, dated, rather than quietly fixing
    it.** The deleted story partition's code recorded a first measurement's claim
    ("this cut wrong merges 43%") as wrong, explains the exact scoring bug (a
    label dict pre-filtered to gold events made union-find run over tiny
    sub-slices), and leaves both the wrong number and the correction in the file.
    `common/config.py:61-64` does the same for a model choice ("THIS REVERSES A
    RECORDED FINDING and the reversal is the point").
13. **A silently-empty pipeline stage is the signature failure mode here, not an
    exotic one.** The old story partition published 0 rows across 9 runs
    (2026-09-03), undetected, because a frozen corpus aged out of a 30-day window —
    "the product degraded silently and the logs said success". Cross-
    reference: the ingestion cap trip and the podcast-disabled/no-error pattern
    elsewhere in this codebase follow the same shape — a stopped or empty
    pipeline should be *loud*.
14. **A time-decay signal that looks weak as a hard cutoff may be a good ranking
    feature.** Measured as a 1-day gate it looked weak (1.78x lift while
    discarding 66% of true pairs) and was nearly dismissed; the right form is
    `sim * exp(-dt/tau)`, which reranks rather than deletes (`tools/l2.py`).
15. **Measure a feature honestly, and kill it if it doesn't clear the bar it was
    for.** The relevance-gate embedding pre-filter reached AUC 0.67-0.72
    (2026-07-20) — a real, positive signal — but at an acceptable content-loss
    rate it only caught ~5% of junk, so it was removed rather than shipped
    half-working; every gated item had still been paying for an embedding call
    with nothing to show for it until the shadow scorer itself was finally
    deleted 2026-09-22 (`CHANGELOG.md [0.0.22.0]`, `[0.0.86.0]`,
    `docs/OPTIMIZATION-LEDGER.md` row 11). A positive AUC is necessary, not
    sufficient — the operating point has to clear the product's actual bar.
16. **A shared literal threshold does not mean shared validation.**
    `prism_clip_min_cos` and `prism_x_min_cos` are both `0.84` in
    `common/config.py`, but only the podcast value was tuned on data of the
    right shape (100-150-word windows); the config comment for X-posts says so
    explicitly rather than letting the shared number imply shared confidence
    (§4.3). Read a threshold's provenance, not just its value, before reusing it
    elsewhere.
17. **A stratified sample, not a random one, is what a rare-class judge needs to
    be evaluated honestly.** `tools/gold_renderings.py` deliberately samples an
    equal number of same/translation verdicts on each side, because a random
    sample would be almost all "spoken in English, yes" and measure nothing
    (§4.3.2) — the same shape as the pairwise-vs-representative-sample lesson in
    #6 above, applied to judge evaluation rather than threshold tuning.
18. **When two judges trade precision for recall, the choice of default is a
    product decision, not just an accuracy comparison.** Jev separates
    contaminated stories better than the LLM at the (since deleted) story-veto step
    (0.87 vs 0.79 on a head-to-head subsample) while the LLM kept more genuine
    stories intact (0.98 vs 0.86) — the codebase kept the LLM as default despite Jev's
    better numbers on the larger set, because which error is cheaper is a
    founder call, not something the accuracy table alone resolves (§4.2.1).
19. **State a number's precision honestly — don't report more decimal places
    than the sample supports.** `tools/gold_pairs.py` flags "3-4 of the 156 are
    genuine judgement calls... do not quote 0.613 to three decimals" in its own
    docstring — a discipline applied consistently across this repo's numbers
    (Wilson confidence intervals on `gold_claims`, "silver, unratified" labels
    on `SILVER_SAME_LANGUAGE`, explicit sample sizes on every AUC/precision
    figure in this document).
20. **A fuzzy match on identity (not on a threshold) needs to refuse, not
    guess, when evidence is ambiguous.** `tools/link_entities.py`'s Wikidata QID
    folder matches names to entities **exactly, never fuzzily** — "'cjp'
    becomes an unrelated party... that string also initialises four other
    organisations" — and explicitly refuses to fold near-certain duplicates
    Wikidata itself hasn't merged (`thawar-chand-gehlot` vs
    `thawarchand-gehlot`) rather than guess. The IDF-weighted entity-overlap
    matching tier (§3.5) depends on this identity layer being conservative,
    since a wrong fold corrupts every downstream df/IDF calculation silently.
21. **A labeller pool needs a fairness check as much as a quality one.**
    `common/label_scoring.py`'s `constant_strategy_scores()` checks whether
    always answering the skewed majority class would itself pass the
    qualification bar (relevant precisely because real label distributions are
    skewed — "claims are 58 yes to 1 no, story pairs 42 positive in 1,147") —
    otherwise a qualification gate measures nothing about a lazy labeller who
    has simply learned the base rate.

---

## 7. How to run each measurement

```bash
# Full match cascade, scored against gold_pairs (or batch3 / silver), per embedding
# model, replayed through the REAL find_event in a local scratch schema. Read-only
# against production; no LLM calls unless --verify is set.
uv run python -m tools.score_cascade
uv run python -m tools.score_cascade --title-tier cosine
uv run python -m tools.score_cascade --sets gold,batch3,silver --verify 0.85

# Repair replay: find over-merged events, optionally score
# against tools/gold_labels, optionally write + apply a repair plan.
uv run python -m tools.scratch                       # all over-merged events
uv run python -m tools.scratch --event <uuid>
uv run python -m tools.scratch --score                # score replay vs gold_labels

# How many production events are copies of an earlier one (the number the
# verified tier exists to move). Candidates are free; --judge spends on Jev
# (cached).
uv run python -m tools.audit_event_dups                     # candidates only, free
uv run python -m tools.audit_event_dups --judge              # + Jev, ~$0.40/week
uv run python -m tools.audit_event_dups --judge --days 3 --tau 0.7 0.85

# Backfill the verified tier's retrieval vector (no LLM spend — embeds text the
# extractor already wrote).
uv run python -m tools.archive.backfill_gist                  # dry run: count only
uv run python -m tools.archive.backfill_gist --apply --days 14

# Cross-language same-happening labels: propose candidates, push a label batch,
# compile answers back into GOLD_PAIRS-shaped pairs.
uv run python -m tools.gold_crosslingual --propose [--days 3]
uv run python -m tools.gold_crosslingual --push NAME
uv run python -m tools.gold_crosslingual --compile KEY

# L2 rebuild measurements against the corpus gold set (the 2026-09 story-boundary study; see its docstring).
uv run python -m tools.l2 --sweep        # embedding + time-decay agglomerative sweep
uv run python -m tools.l2 --cv           # cross-validated, both fold directions

# Jev vs LLM production bake-off (gate/classifier agreement + gold accuracy).
uv run python -m tools.archive.bakeoff_decide

# Podcast-clip and X-post attach gates: sweep candidate thresholds, report
# precision on the "y" (about this event) label; ships only at >= 0.9.
uv run python -m tools.gold_clips --report
uv run python -m tools.gold_xposts --report      # reports "url" and "judge" methods separately

# Quote-language renderings gate: stratified precision/recall per kind
# (same-language vs translation) against a specific labelled batch.
uv run python -m tools.gold_renderings --score <BATCH_KEY>

# Extraction-model claim quality (verbatim survival, per candidate model).
uv run python -m tools.bakeoff_extract sample --per-language <N> --languages <codes>   # PROD_RO_DATABASE_URL
uv run python -m tools.bakeoff_extract run --budget <USD> --models <incumbent> <ids> <incumbent>
uv run python -m tools.bakeoff_extract report

# What the extraction's hard-fact fields (identifiers, figures, place, form — PRISM_EXTRACT_FACTS)
# cost and how often they are right (T-012). Needs a model key; --budget is USD for the whole
# folder (~/prism-bench/extract-facts/, outside the worktree), earlier runs included. Arms: base
# (the schema and prompt production runs today, a committed snapshot), off, on, base2 (base again:
# the noise floor). The run protocol and the pass rule are fixed in the task file before any output
# exists.
# Final run, 2026-12-16: 3 sittings, 247 feeds + 43 urls (5 ids shared with the tuning set left out),
# gemini-3.1-flash-lite on Google AI Studio for every call; 917 calls, USD 0.72, none failed.
# Verdict: the fields are NOT fit to switch on.
#   kept quotes per article  on/base 0.802 [0.707, 0.899], on/off 0.848 [0.755, 0.943]; the rule is
#                            >= 0.95 with the lower bound >= 0.90; noise floor base2/base 1.067
#                            [0.943, 1.203] (n=128: base2 ran on 128 articles)
#   cost per article         on/off every pair (the figure the protocol named) 1.066 [0.977, 1.157] n=247,
#                            +7%, under the +10% gate only because off drew 4 runaway replies cut at the cap
#                            and on none (4 against 0 is not evidence that on runs away less); on the pairs
#                            with no reply cut at the cap in either arm 1.146 [1.086, 1.208] n=243, about +15%.
#                            Both are in `report` (its 2,000 resamples give 1.066 [0.979, 1.158] and
#                            1.146 [1.083, 1.203]; the figures above used 4,000)
#   prompt cache             full hit on the first attempt, 247 of 247 in base, off and on
# PRISM_EXTRACT_FACTS stays off. The facts were not labelled: the quote gate fails whatever their precision.
# --per-language is the TOTAL per language in the folder, not an increment: three sittings are 10, then 20, then 30.
uv run python -m tools.bench_extract_facts sample --per-language 10
uv run python -m tools.bench_extract_facts run --arms base on --budget 3
uv run python -m tools.bench_extract_facts report
uv run python -m tools.gold_extract_facts sheet                      # blind labels/sheet.csv + texts/; key.json stays in the folder, never with the labeller
uv run python -m tools.gold_extract_facts sheet --audit <sheet.csv>  # the founder's two-way check
uv run python -m tools.gold_extract_facts score <sheet.csv> --audit <audit.csv> --freeze tools/gold_extract_facts.jsonl  # verdict on the lower of labeller-only and merged

# Langfuse evals (manual, not CI) — relevance / classification / threads / groundedness.
uv run python evals/run_all.py relevance
uv run python evals/brief_groundedness.py 20
uv run python evals/sync_prompts.py

# No command scores the live story layer yet (T-019). tools.score_clustering below scores events, not stories.
uv run python -m tools.archive.score_label_batch --as-of 2026-08-04        # vs gold_story_pairs
uv run python -m tools.archive.score_label_batch --as-of 2026-08-04 --agreed-only
uv run python -m tools.score_clustering                            # vs gold_labels, production AS STORED

# Embedding model selection: per-script AUC + FLORES-200 P@1 bake-off,
# and a real-production-news cross-lingual retrieval check.
uv run python -m tools.score_embeddings --snapshot && uv run python -m tools.score_embeddings
uv run python -m tools.score_crosslingual --models <ids>            # FLORES-200
uv run python -m tools.score_crosslingual_news --snapshot && uv run python -m tools.score_crosslingual_news

# Recalibrate the embedding distance thresholds (_SCALE, §2) for a new model.
uv run python -m tools.tune_embed_threshold --snapshot
uv run python -m tools.tune_embed_threshold --models <ids>

# Compare a candidate entity-match rule against production's, on gold_labels-derived features.
uv run python -m tools.archive.tune_entity_rule

# IDF word-cosine over titles (the "one validated L1 signal"; tools.gold_candidates and tools.gold_crosslingual use it) — rebuild the IDF
# table and reproduce its threshold-sweep self-check.
uv run python -m tools.title_cosine --build
uv run python -m tools.title_cosine --reproduce

# Wikidata QID linking / entity-alias folding (affects IDF weighting upstream
# of the entity-overlap matching tier, §3.5).
uv run python -m tools.link_entities --fetch
uv run python -m tools.link_entities            # report only
uv run python -m tools.link_entities --fold --write

# Model bake-offs for the brief-writing, extraction, and subject-taxonomy stages.
uv run python -m tools.archive.bakeoff_brief --events 12 --models <ids>
uv run python -m tools.bakeoff_extract run --budget <USD> --models <incumbent> <ids> <incumbent>
uv run python -m tools.archive.bakeoff_subject --n 400 --sample 40

# Brief per-line citation gate (constructed-negative labels, GATE=0.995).
uv run python -m tools.gold_brief_cites --rounds --apply
uv run python -m tools.gold_brief_cites --push "Brief lines — round 1" --apply
uv run python -m tools.gold_brief_cites --score <BATCH_KEY>

# Renderings / clips / xposts gold-set sampling + live-precision checks
# (in addition to --report/--score above).
uv run python -m tools.gold_renderings --judge --limit 20          # dry run
uv run python -m tools.gold_renderings --judge --apply             # shadow backfill
uv run python -m tools.gold_clips --sample 60
uv run python -m tools.gold_xposts --sample 50
uv run python -m tools.gold_xposts --live                          # precision among gold pairs still attached

# Labeller-workspace administration (mirrors the /admin UI).
uv run python -m tools.label_admin --pending
uv run python -m tools.label_admin --approve EMAIL
uv run python -m tools.label_qualify --from-batch KEY --apply       # build a qualify pool from a labelled batch
uv run python -m tools.label_qualify --check KEY && uv run python -m tools.label_qualify --publish KEY
```

---

## Origin detection: the overlap bar (T-014, 2026-12-16)

`enrichment/origin.py` calls a new article a copy of an earlier one when the share of its own five-word
runs found in the earlier text (`cont_dup`) is at or above `ORIGIN_MIN_CONTAINMENT`. The bar is **0.7**,
set from one labelled draw. `PRISM_ORIGIN` is still `off` in production.

**The draw.** `python -m tools.gold_origin --sample --days 7 --seed 7`: every article of a seven-day window,
the pipeline's own candidate query as of the moment each was read, cross-publisher pairs only, 172 pairs
drawn by fixed bands of `cont_dup` (plus a templated and a short-inside-long stratum). Two model readers
labelled blind (Opus; Sonnet with A and B swapped), each given the sheets alone; a third adjudicated the
disagreements. "Yes" needs the same incident and the same text; unsure counts as no. Agreement on that
yes-or-no reading: 170 of 172, Cohen's kappa 0.74 (low for that agreement because almost every pair is a
yes); 2 adjudicated. The first reader gave a specific reason for each pair and was upheld on both
adjudicated pairs; the second reader's reasons were generic, so it is a check on the first more than an
independent audit trail.

**The rule, written before any score was read:** the lowest band edge at which every labelled pair at or
above it is a yes, with at least 40 such pairs.

| `cont_dup` at or above | yes of n | Wilson 95% lower bound | weighted (each pair by 1 / its draw probability) |
|---|---|---|---|
| 0.5 | 168 of 172 | 0.942 | 0.986 |
| 0.6 | 152 of 153 | 0.964 | 0.991 |
| **0.7** | **132 of 132** | **0.972** | 1.000 |
| 0.8 | 99 of 99 | 0.963 | 1.000 |
| 0.9 | 47 of 47 | 0.924 | 1.000 |

**What may be said:** 0 false positives in 132 pairs at or above 0.7 (Wilson 95% lower bound 0.972). That
is a point reading of 1.0 with that lower bound, not proof of the task's 0.98 target, and the bar was chosen on the labels it is read from. The move
from 0.8 to 0.7 rests on the 33 pairs between them (33 of 33, lower bound 0.90). 0.6 is refused on one
pair, at 0.605.

**Limits.**
- **English only.** 171 of the 172 pairs are English and one is Odia: the bar is claimed for English and
  for no Indian language; the Odia pair is n = 1 and no claim. Cross-publisher pairs in Indian languages
  were almost absent from the drawn pairs. Why is not measured: production builds trigrams for Kannada,
  Devanagari and Tamil titles, so the title gate is not blind to those scripts (whether it finds a reworded
  headline is not measured, nor Odia); translated wire copy has no
  shared text by design, and same-publisher pairs are left out. The detector still stores an origin in
  every language, so later phases count origins in English only until a language has its own labels.
- The four non-copies sit at 0.51 to 0.61. Three are a short item inside a much longer piece that shares
  only quotes or one briefing sentence; the fourth is a follow-up that reuses the earlier report's
  background under a new lead.
- **A short brief inside a long roundup is not measured.** Only 4 drawn pairs were short-inside-long, 3 of
  them not copies, and only one sat at or above 0.7. The 132 of 132 says little about that case.
- **Templates are not measured.** The "templated" flag is loose (published on different days, or numbers the
  earlier text lacks); no market close, scoreboard or horoscope pair was in the draw.
- **Follow-ups.** The readers' rules do not say what a follow-up with a new lead over reused background is;
  the adjudicator called the one such pair not a copy. Some "yes" pairs are an updated version of one text.
- **Recall is not measured:** nothing here says how many copies 0.7 finds that 0.8 missed.
- Pairs, not decisions: the labels judge article against candidate, not the one root the detector picks.
- The readers were models, not people.

**Held-out check, before any count uses an origin:** 50 pairs drawn at random (seeded) from all
cross-publisher shadow detections over at least three days of collection, at least 25 of them from
0.7 to 0.8 (the band this bar adds), the same blind protocol; pass is 0 false positives in 50. That is a
small check: 0 in 50 still allows an error rate near 7%. On a false positive the bar goes up one edge, or the rule is fixed, and a
fresh 50 is drawn; the failed set is never relabelled.

**Where it is counted.** A record's stored projection carries `independent_count` beside `source_count`:
how many accounts its members give (`enrichment/origin.independent_count`). An English copy is keyed by its
root article, a member that is the root of such a copy by its own article, and every other member by its
masthead; the count is capped at the outlet count. Only English copies fold, because the bar above was
labelled on English pairs; a language joins only after its own held-out read has passed, and a copy in any
other language, or with no language, counts itself. The root is the first masthead Prism read the text at,
not the wire, so the wire cannot be named from it.

The labels bound pair precision, not the count. No record-level accuracy is claimed. One over-count is known:
a masthead's own text copied elsewhere (or refiled by it), plus a second report of its own, counts 2 where
the truth is 1; telling its own text from a wire's needs the wire tag. Under-counts are not bounded by the
labels: a false-positive detection, a copy that adds reporting of its own, a follow-up over reused
background, or a brief inside a roundup each fold an account that is really there.

The key is written only when a record is rebuilt; a record without it is unknown, not zero, and the repair
tools drop it rather than leave it wrong. The API does not serve it and nothing shows it until phase 3. It
equals `source_count` while no origin is stored, as in production today; stored origins stay if the flag is
switched back off. The definition is frozen once detection runs in shadow: a later change needs a recount of
every stored key. Before phase 3 shows it: a before and after by record, and a record-level audit of at
least 50 records reporting the under-count rate with a Wilson bound.

---

## Open questions

Resolved while this document was written (2026-09-25): the copy rate is
**10.1%** counted by founder (the 11.5% figure was the same pairs linked transitively);
`gold_pairs` holds **59** positives after the leopard correction; and the distance
constants in `correlation/threads.py` all come from
`_scale()` today — the "stayed raw mpnet numbers" comment in `clustering.py` records a
bug that was fixed, and `tests/test_distance_scale.py` guards it.

Still open:

- **The verified tier is live in production since 2026-09-27** (`prism_event_verify`,
  code default `off`), and from 0.0.118.0 runs in mode `confirm`: the title, embedding
  and entity tiers only propose and Jev decides every attach (`docs/CANONICALIZATION.md`,
  "Confirm mode"). Check the deployed value before assuming which mode attached a row.
- **`prism_clip_min_cos` and `prism_x_min_cos` share the literal 0.84**; only the podcast
  value was measured.
- **`evals/README.md`'s dataset sizes are stale**: `relevance.jsonl` has 27 lines (README:
  20) and `classification.jsonl` 32 (README: 16); `agent_groundedness.jsonl` matches (10).
- **`gold_stories.py` holds two datasets** (the CJP-slice regression suite and the
  uniformly sampled `CORPUS_STORIES`, 123 tasks, κ 0.593) with similar docstrings; the old story partition's tables were measured on the former.
