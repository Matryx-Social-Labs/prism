# correlation/

Consumes `enriched.items` and turns reports into the record: events, their analysis,
and the stories they belong to.

- `clustering.py` — the **event match cascade**: CVE id → canonical URL → title trigram →
  English headline (off) → embedding → shared actors → **verified** (gist candidates
  judged by Jev). Every distance lives in one per-model table, `_SCALE`.
- `verify.py` — the verified tier's judge and verdict log (`event_match_verdicts`)
- `consumer.py` — attach or found an event under one advisory lock; canonical title
  (Prism's English headline); entity upsert and fold; projection rebuild; the debounced
  analysis sweeper (perspectives, impacts, lens briefs)
- `threads.py` — causal and follow-up links between events (`event_links`)
- `stories.py`, `story_merge.py` — the story layer: every record joins one persistent story on
  the judge's word or founds one; an hourly pass merges stories that are the same
  ([docs/STORIES.md](../docs/STORIES.md))
- `partition.py`, and `reconcile_stories` in `trending.py` — the retired Leiden story layer
  (not served since 2026-10-02; its loops skip while `PRISM_STORIES=live`; deleted by programme
  task T-004). `trending.py` also holds helpers the live layer still uses
- `briefs.py`, `cites.py`, `digest.py` — lens briefs, brief citation checks, Market Pulse

How events are decided and measured: [docs/CANONICALIZATION.md](../docs/CANONICALIZATION.md).
Stage by stage: [docs/PIPELINE.md §6–7](../docs/PIPELINE.md#6-correlation--the-event-match-cascade).
