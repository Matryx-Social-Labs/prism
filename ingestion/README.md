# ingestion/

The collector: RSS for news (`rss.py`) — news only, never vulnerability-database
records (the NVD and CISA KEV collectors were removed 2026-09-27). `runner.py` runs it on the
worker's schedule, canonicalises URLs (`common/urls.py`), drops what was already
seen, writes `raw_items` and emits `raw.items`. The feeds are the enabled rss rows of `sources`, read every cycle (docs/DATA-SOURCES.md).

Master switches, checked before any network call: `PRISM_INGESTION_ENABLED`,
`PRISM_INGEST_MAX_ARTICLES`, and the LLM balance floor (`common/budget.py`).
Details: [docs/PIPELINE.md §3](../docs/PIPELINE.md#3-ingestion); the live outlet list
is `GET /api/v1/sources`.
