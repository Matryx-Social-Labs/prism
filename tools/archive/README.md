# tools/archive

Scripts whose job is finished: one-off backfills that have run, bake-offs that picked a model, and
measurement tools for layers that were replaced. Moved here unchanged on 2026-12-04 (v0.0.137.8), apart
from their own import paths. They are kept because code comments cite them as the source of a threshold
or a price, and because the next backfill is usually a copy of the last one.

**Not maintained.** Nothing imports these and no test runs them, so they can break as the code changes.
Run one as `uv run python -m tools.archive.<name>`; read it first.

| Kind | Tools |
|---|---|
| Backfills that have run | `backfill_briefs`, `backfill_canonical_urls`, `backfill_gist`, `backfill_speaker_roles`, `backfill_subjects`, `unstamp_foreign_events` |
| Bake-offs that are decided | `bakeoff_brief`, `bakeoff_decide`, `bakeoff_subject` |
| Measurements of replaced layers | `score_label_batch` (the Leiden story layer), `tune_entity_rule`, `tune_embed_threshold`, `score_embeddings`, `score_crosslingual`, `score_crosslingual_news`, `wikidata_coverage` |

## What is not here, and why

A tool moves here only when nothing that stays imports it, no test imports it and no `make` target
runs it. These were also judged finished or Leiden-era (programme audit, 2026-11) but are still in
`tools/` because something depends on them. Each moves when its last dependant goes; programme task
T-004 removes most of them.

| Tool | Still needed by |
|---|---|
| `snapshot_l2` | its `_prod_url` helper is imported by sixteen live tools |
| `scratch` | `score_cascade`, `title_cosine`, and three test files |
| `title_cosine` | the headline tier in `correlation/clustering.py` (off; deleted by T-004), three tools and a test |
| `l2` | `gold_candidates` and its test |
| `score_stories` | `l2`, `sweep_partition`, `tests/test_gold_stories.py` |
| `sweep_partition`, `score_clustering` | `make sweep`, `make score` (removed by T-004) |
| `backfill_classification`, `backfill_first_published`, `backfill_headlines`, `backfill_reported_claims`, `backfill_source_count` | a test imports each |

Staying on purpose: `stories_live` (the go-live step for any environment that turns `PRISM_STORIES`
to `live`), `bakeoff_extract` (programme task T-013 extends it), and every `gold_*` file (label data).
