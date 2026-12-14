# tools/archive

Scripts whose job is finished: one-off backfills that have run, bake-offs that picked a model, and
measurements of a layer or a plan that was replaced. Moved here on 2026-12-04 (v0.0.138.1), unchanged
apart from their own import paths and an `if __name__ == "__main__"` guard on one script that ran when
imported. They are kept because code comments cite them as the source of a threshold or a price, and
because the next backfill is usually a copy of the last one.

**Not maintained.** Nothing imports these and no test runs them, so they can break as the code changes.
Run one as `uv run python -m tools.archive.<name>`; read it first.

| Kind | Tools |
|---|---|
| Backfills that have run | `backfill_briefs`, `backfill_canonical_urls`, `backfill_gist`, `backfill_speaker_roles`, `backfill_subjects`, `unstamp_foreign_events` |
| Bake-offs that are decided | `bakeoff_brief`, `bakeoff_decide`, `bakeoff_subject` |
| Measurements of what was replaced | `score_label_batch` (the Leiden story layer), `tune_entity_rule` (the entity-overlap rule, now only a proposer for the verifier), `wikidata_coverage` (the Wikidata linking plan) |

## What is not here, and why

A tool moves here only when it is finished and nothing that stays imports it, no test imports it and
no `make` target runs it. The programme audit (2026-11) also judged the tools below finished or
Leiden-era. They are still in `tools/`:

| Tool | Still needed by |
|---|---|
| `snapshot_l2` | its `_prod_url` helper is imported by thirteen live tools |
| `scratch` | `score_cascade`, `title_cosine`, and three test files |
| `title_cosine` | the headline tier in `correlation/clustering.py` (off; deleted by T-004), three tools and a test |
| `l2` | `gold_candidates` and its test |
| `score_stories` | `l2`, `sweep_partition`, `tests/test_gold_stories.py` |
| `sweep_partition` | nothing since `make sweep` went (T-004); it moves here with `score_stories` |
| `score_clustering` | not Leiden, whatever the audit's list says: it scores the stored record clustering against the hand labels (run by hand; `make score` went with T-004) |
| `backfill_classification`, `backfill_first_published`, `backfill_headlines`, `backfill_reported_claims`, `backfill_source_count` | a test imports each |
| `tune_embed_threshold`, `score_embeddings`, `score_crosslingual`, `score_crosslingual_news` | not finished: they calibrate the distance scale the live match cascade uses, and the `embedding_model_uncalibrated` warning in `correlation/clustering.py` tells an operator to run the first. Programme task T-020 is the next user |
| `stories_live` | not finished: it is the go-live step for any environment that turns `PRISM_STORIES` to `live` |
| `bakeoff_extract` | programme task T-013 extends it |

The rows that name a dependant move here when that dependant goes; programme task T-004 removes
most of them. Every `gold_*` file is label data and stays.
