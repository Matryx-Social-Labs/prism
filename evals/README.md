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
| stored records P / R | `tools/gold_pairs.py` (human) against `datasets/prod_snapshot.jsonl` | no (every stored row): what production holds, not code in the PR, so the movement shows in the snapshot's diff. P = pairs stored in one record that are labelled the same / pairs stored together; R = the same count / pairs labelled the same. No Wilson bound: the 50 together pairs come from 24 seed articles, so they are not independent |
| stored records P / R xlang | `same_happening` BATCH_3 (human, cross-language) | no. P is printed only once some pair is stored together (a row with n = 0 is not printed); R is the cross-language merge hole. No Wilson bound: its 268 pairs come from 356 articles |
| stored records P / R silver | `same_happening` SILVER (model) | no, and no Wilson bound: model-written labels against a model judge measure agreement between two models, not precision. The labels cell says "model agreement" |
| stored clusters P / R | `tools/gold_labels.py` (human, articles: the six largest July events, picked where over-merge was worst, so recall on them is close to meaningless; a note under the table says so) | no. Pairwise over article pairs: same stored root record vs same label. The note under the table carries `correlation/cluster_metrics.score` (B3 precision and recall, N stored vs M labelled clusters). No Wilson bound: pairs inside one cluster are not independent |
| merge judge silver | `same_happening` SILVER, stored verdicts | no, and no bound: silver (model agreement). The judge at or above `prism_event_verify_min` (the floor `correlation/merge.py` uses unless `tools/merge_duplicates --min` sets one), only on pairs the merge pass has an answer for: `merge_noul` is what `merge._known` compares with that floor: the answers by one of the pair's articles, while it founds its record (`new_event`), about the other article's current record (never one since folded into it), in any mode, the LOWER of the two orders ("the doubtful answer counts"; one order alone is enough, as the pass asks only one); for a pair already together, the answer that folded the asker's record into the other's (its founder is then `merged`). Of those pairs, k = the ones labelled the same |
| clip judge | `tools/gold_clips.jsonl` (human), stored clip verdicts | no. A near-floor sample (see clip candidate floor). n = clips the judge attached (`event`), k = of those labelled `y`; the labels cell counts the `y` clips the judge refused (judged, verdict not `event`); a clip with no stored verdict is left out; a note counts them (N of M clips have no stored verdict) |
| gist_floor, merge_band, story_band, attach_band (a second table, under the first) | the band label sets of `tools/gold_bands` (one model labeller, `@labeller.invalid`), answered on /label, read through the `label_answers` view into `datasets/prod_snapshot.jsonl` as `band_cell` aggregates | gated, on raw (k, n) and the range: gist_floor at [`prism_event_verify_min`, top); merge_band at [the merge floor, top), one order; story_band at [`prism_story_min`, top). Printed only: merge_band below the floor; story_band [`prism_story_running_min`, `prism_story_min`) (accepted for running stories only; the sample is not split) and below it; attach_band [`prism_event_escalate_floor`, top) and below it (the first reading, not the attach: never gated). The judge's score frozen in the task when it was drawn is replayed. Each band is weighted by its share of the set's population over its decided items; the row prints the weighted rate, the Kish effective n, the Wilson bound on both, the unsure and skipped counts (left out of k and n) and, for a gated row, "holds" (bound >= 0.95), "does not hold" or "not enough labels" (the effective n cannot reach 0.95 even with every label right, or a band in the range has none decided); a printed row with enough labels says "printed only", so a blank never reads as "fine". A verdict never exits 1: the gate is change detection. Record sets count only `same` as right (the verifier excludes a later development); a second row prints same + follow_up. story_band counts both (a later stage belongs to a story). A threshold off the 0.05 grid, below a set's lowest label or at its top stops the run |

Each labels cell is short: the set, its labeller, and the one caveat of that row. What the stored
rows share is printed once in notes under the table: the snapshot's date, how many pairs or
articles each set lost (an article no longer in production is left out, never counted as apart),
how many clips have no stored verdict, gold_labels' B3 figures and cluster counts, and which rows carry no bound and why. Below n = 30,
and whenever k = 0, the figure cell prints "k of n" and no Wilson bound, on every row.

The stored rows are not gated (production moves without a PR), but
`tests/test_eval_quality.py::test_checked_in_snapshot_scores_exactly` pins every stored row's
(k, n), and every band row's (k, n), rate to three places, effective n to one and verdict, on the
checked-in snapshot, so a scorer change that moves one fails CI. Edit those numbers
in the same pull request as a re-snapshot. The three gated band rows are re-pinned
(`--write-baseline` and `PINNED_BANDS`) after every label round, the founder's audit or a top-up
draw, so the first red run after one is expected.

The snapshot is the ids of the label sets, their labels and what production stores for them (no
title, headline or text), and the band label sets' answers from the `label_answers` view as
aggregates only: per 0.05 cell, the band, the band's share of its set (a ratio, to three places,
so the populations cannot be worked back from it), and counts of items drawn and answered same,
follow_up, different, unsure, skipped and audited by a person. No id, no answer and no population
is written. A person's answer replaces the model's, two people who differ make an item unsure, a
skip replaces nothing; a merge pair asked in both orders is one item at the lower score. A merge
pair is keyed on its two records as drawn (the article's membership record, never followed
through `merged_into`, and the record it was asked about); a fold moves the absorbed record's
rows onto the survivor (`correlation/merge.py` `apply`), so an article whose record was folded,
or that holds no membership (counted in the meta row as `bands_unresolved`), is its own item.
An answer missing a key or a choice, a set with no answer, or a band with two populations stops
the snapshot, naming the set. Refresh it with the read-only role; it makes no model call and writes
nothing to the database:

```bash
set -a; . ~/prism-program/secrets/prod-ro.env; set +a; uv run python -m evals.snapshot
```

A missing or empty `datasets/prod_snapshot.jsonl`, or one with a meta row and nothing to score,
stops `evals.quality` with that command in the message. The snapshot connects with
`default_transaction_read_only` on, reads inside a read-only transaction, refuses any role but
`prism_ro` (or a `_test` database), prints only an error's type (never the URL), and writes the
file beside the target before renaming it over. If any set found under half the ids it asked
for (an empty or wrong database), it exits non-zero naming the set and its counts and writes nothing. If
`label_answers` returns no band answer (the role may lack the grant on the view), it exits naming
the view.

Not scored yet against human labels. The story judge and the record verifier are now scored
against MODEL labels (the band rows); nothing is scored against human labels until the founder's
audit of the band sets. The labelled story pairs (`tools/gold_story_pairs.py`) are July-August
events, and judge-built stories start on 1 October, so no labelled pair has two served stories
to compare; stored verdicts start on 26 September, and no human-labelled pair has one.

Limits of the band labels. One model labeller wrote them, and no person has audited them yet;
every band row says "model-labelled, unaudited", and once a person answers some items of a set
its rows say "model-labelled, audited k of n" instead. The times shown to the labeller were sometimes the batch's
times, not the report's. On nine items the printed title and the English rendering disagreed,
and the title was judged. No label was dropped or changed on these flags: only the audit changes
a label. Each row is precision INSIDE its range [lo, hi), not above lo. The merge rows read one
order of the pair, while the merge pass merges on the lower of both, and the merge and story
labels are proxies for the judge's question (a record is shown by its founding report, a story
by its label, scope and hero summary). At about 100 labels one disagreeing label already puts the
Wilson lower bound under 0.95, so "does not hold" at this size means "at least one label
disagreed", not a measured fault of the judge. The effective n treats items as independent,
though some share a record or a story, so every bound is optimistic. A merge pair drawn in both
orders is counted once, at the lower score (once its records are folded together, its two
orders are two items).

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
