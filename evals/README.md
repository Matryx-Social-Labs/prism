# Evals

Gold sets + Langfuse experiments for the pipeline stages that gate quality
(ROADMAP: "do not scale collection before these exist").

## Datasets (`datasets/*.jsonl`)

| File | Dataset name in Langfuse | Measures |
|---|---|---|
| `relevance.jsonl` (27 items) | `prism-relevance` | Relevance-gate binary accuracy |
| `classification.jsonl` (32 items) | `prism-classification` | Sector + role-interest accuracy |
| `agent_groundedness.jsonl` (10 items) | `prism-agent-groundedness` | Groundedness, citation quality, correct refusal (LLM-as-judge) |
| `event_links.jsonl` (8 items) | — | causal / follow-up links between events |
| `embed_bench.json` (ids and labels only, no text; 6 sets) | — | Embedding bench manifest (T-020): item ids, labels, strata and clusters; texts are rebuilt by `tools/bench_embeddings.py build` ([docs/ML-EVALUATION.md §2.2](../docs/ML-EVALUATION.md)) |
| `band_pairs.jsonl` (160, ids and scores only, SILVER labels) | — | Band escalation replay in `make eval` (below) |

Counts are lines in the file (2026-09-25); the larger labelled sets — event identity,
story boundaries, claims, clips, X posts — live in `tools/gold_*.py` and are scored by
`tools/score_*.py` ([docs/ML-EVALUATION.md](../docs/ML-EVALUATION.md)).

These are starter sets. Grow them from real ingested items: pull borderline
cases from Langfuse traces (Traces → filter by `stage`), label them, and
append. Extraction field-agreement evals are the next addition once a labeled
extraction sample exists.

## `make eval` (offline, in CI)

`uv run python -m evals.quality` prints one table: each live decision's precision on the label
sets in the repo, with k, n, the threshold read from `get_settings()` and the Wilson 95% lower
bound. `make eval` adds `--baseline evals/baseline.json` and exits 1 when a gated row's (k, n)
or threshold moved; `tests/test_eval_quality.py` runs the same check, so CI's pytest step is the gate. After a
deliberate change, rewrite the baseline with `--write-baseline evals/baseline.json` and say why
in the pull request (the two flags are exclusive). No database, no network, no model call. A
missing or empty label file stops the run; it never scores 0/0.

| Row | Labels | Gated |
|---|---|---|
| quote attribution | `tools/gold_claims.py` (59, human, adjudicated) | no: the extractor's attribution on the label set (does the article credit these words to this speaker), not `faithful_role`. An attribution rate, not a decision's precision, so a constant of the set. 58/59 after adjudication; 56/59 deferring to both labellers on the two adjudicated items (#2, #11) |
| clip candidate floor | `tools/gold_clips.jsonl` (53, human) at `prism_clip_min_cos` | yes, on (k, n) and the threshold. Precision among candidates ALREADY above the floor (the sample is drawn from stored `event_clips`, half from the lowest-scoring, so it weights the near-floor band); recall is not measurable. Labels: `y` about this event, `t` about the topic not this event, `n` unrelated; only `y` counts as right. The candidate stage only: the clip judge decides after it |
| band escalation | `datasets/band_pairs.jsonl` (160 refused 0.55-0.85 candidates, 2026-10-01; ids, first reading, both-order p(same), label; no text) | no: SILVER, labelled by a model session (147 decided). A replay of the rule in `correlation/clustering.py` `_escalated`; meaningful only while `prism_event_escalate_floor` stays inside the first-reading range the labels cell prints (0.55-0.84) |

## Running

```bash
# Everything (uploads datasets, runs experiments, prints scores)
uv run python evals/run_all.py

# One suite
uv run python evals/run_all.py relevance
uv run python evals/run_all.py classification
uv run python evals/run_all.py groundedness
```

Requires `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`
(also exported as env vars for the SDK) and `OLLAMA_API_KEY`.

Results land in Langfuse → **Datasets → <name> → Runs**; compare runs after
changing a prompt version or swapping a `PRISM_MODEL_*` env var.

## Baseline (2026-07-15, first recorded run)

| Metric | Score | Notes |
|---|---|---|
| relevance_accuracy | **1.000** | 27 items incl. world-news + finance ground truth |
| sector_accuracy | 0.889 | 18 items |
| role_interest_accuracy | 0.833 | misses are borderline dual-lens items |
| grounded | 0.930 | LLM-as-judge (qwen3.5:397b) |
| citation_quality | 0.920 | |
| correct_refusal | 0.667 → **1.000** (agent-qa v2) | refusal boundary sharpened: no outside knowledge even when confident; partial-answer rule. v2 also lifted grounded to 1.000, citation_quality to 0.947 |

Lens-brief groundedness: spot-checked manually (sanctions story: general +
finance reads correct and grounded; KEV template briefs deterministic). A
formal judge eval for lens briefs is deferred until a labeled sample exists.

## Prompt management

`uv run python evals/sync_prompts.py` publishes the in-repo fallback prompts
(`common/prompts/fallbacks/`) to Langfuse with the `production` label. Iterate
on prompts in the Langfuse UI; the pipeline always fetches the
`production`-labeled version and falls back to the repo copies if Langfuse is
unreachable.
