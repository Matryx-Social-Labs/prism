# Flags and settings

This page lists every `PRISM_*` setting the services take: 94 fields in the `Settings` class in
`common/config.py`, one row each (the field name upper-cased is the environment name). Two more names,
`PRISM_SERVICE_ROLE` and `PRISM_REQUIRE_DB`, are not `Settings` fields and are described after the tables.

Production's values live in `ops/prod.api.env.manifest` and `ops/prod.worker.env.manifest`. Those files are
not exported yet (founder step FA-11), so both value columns say "not exported yet" on every row. Nothing
here guesses a production value. A default changes only when both services' values are known and equal.

Serving gates: `PRISM_QUOTE_VERDICTS_SERVE`, `PRISM_X_SERVE` and `PRISM_PODCASTS_SERVE` decide what the API
serves. When one is unset it takes the value of its pipeline flag (`PRISM_QUOTE_VERDICTS`, `PRISM_X_ENABLED`,
`PRISM_PODCASTS_ENABLED`) in that same service. So those three pipeline flags must not have their defaults
changed until the serve settings are set explicitly on the API.

The daily email: `PRISM_NOTIFY_EMAIL` is read by a stage of the notification tick (notify/edition_email.py), so
nothing is written or sent unless `PRISM_NOTIFY` is `dry_run` and `PRISM_EDITION` is `live`, whatever it says.

Kinds: a rollout flag is an off, shadow or live style mode, meant to be deleted once live; a permanent switch
is a kill switch or a choice that stays; tuning is a number, interval, model name or threshold.

Every service validates every setting at startup, so a malformed or blank value for a number or on/off setting
stops that service even when only the other service reads it. A blank is not "unset": `NAME=` is an empty
value, not the default (except `PRISM_WORKER_STATEMENT_TIMEOUT` and `PRISM_MIGRATION_LOCK_TIMEOUT`, where empty means common/db.py's constant).
Local runs read these settings from `.env` as well as from the environment.

## Pipeline modes and switches

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_EVENT_VERIFY` | `off` | not exported yet | not exported yet | rollout flag | correlation/clustering.py |
| `PRISM_EVENT_ESCALATE` | `off` | not exported yet | not exported yet | rollout flag | correlation/clustering.py |
| `PRISM_STORIES` | `off` | not exported yet | not exported yet | rollout flag | correlation/stories.py, worker/__main__.py |
| `PRISM_STORY_MERGE` | `off` | not exported yet | not exported yet | rollout flag | worker/__main__.py |
| `PRISM_STORY_LOOP` | `off` | not exported yet | not exported yet | rollout flag | correlation/consumer.py, correlation/stories.py |
| `PRISM_STORY_NEAR` | `exact` | not exported yet | not exported yet | rollout flag | correlation/stories.py |
| `PRISM_RECORD_MERGE` | `off` | not exported yet | not exported yet | rollout flag | worker/__main__.py |
| `PRISM_MATCH` | `legacy` | not exported yet | not exported yet | rollout flag | correlation/consumer.py |
| `PRISM_EDITION` | `off` | not exported yet | not exported yet | rollout flag | api/routes/edition.py, notify/run.py, worker/__main__.py |
| `PRISM_NOTIFY` | `off` | not exported yet | not exported yet | rollout flag | notify/run.py |
| `PRISM_NOTIFY_EMAIL` | `off` | not exported yet | not exported yet | rollout flag | api/routes/weekly_digest.py, notify/edition_email.py |
| `PRISM_RUNAWAY_GUARD` | `off` | not exported yet | not exported yet | rollout flag | enrichment/consumer.py |
| `PRISM_CLOCK12_FIX` | `off` | not exported yet | not exported yet | rollout flag | ingestion/rss.py |
| `PRISM_FETCH_QUALITY` | `off` | not exported yet | not exported yet | rollout flag | enrichment/fulltext.py |
| `PRISM_ORIGIN` | `off` | not exported yet | not exported yet | rollout flag | enrichment/consumer.py |
| `PRISM_ENTITY_VARIANTS` | `off` | not exported yet | not exported yet | rollout flag | correlation/variants.py |
| `PRISM_DECISIONS_MODE` | `off` | not exported yet | not exported yet | rollout flag | classification/consumer.py |
| `PRISM_JUDGE_BACKEND` | `llm` | not exported yet | not exported yet | rollout flag | common/pair_judge.py |
| `PRISM_EXTRACT_FACTS` | `off` | not exported yet | not exported yet | rollout flag | enrichment/schemas.py |
| `PRISM_PODCASTS_ENABLED` | `false` | not exported yet | not exported yet | rollout flag | podcasts/runner.py, common/config.py (serve gate fallback) |
| `PRISM_X_ENABLED` | `false` | not exported yet | not exported yet | rollout flag | xposts/runner.py, common/config.py (serve gate fallback) |
| `PRISM_QUOTE_VERDICTS` | `false` | not exported yet | not exported yet | rollout flag | worker/__main__.py, common/config.py (serve gate fallback) |
| `PRISM_INGESTION_ENABLED` | `true` | not exported yet | not exported yet | permanent switch | ingestion/runner.py |
| `PRISM_BACKUP_ENABLED` | `true` | not exported yet | not exported yet | permanent switch | common/backup.py |
| `PRISM_ASK_GUARD_ENABLED` | `true` | not exported yet | not exported yet | permanent switch | common/moderation.py |
| `PRISM_DIGEST_ENABLED` | `false` | not exported yet | not exported yet | rollout flag | common/weekly_digest.py |
| `PRISM_LANGFUSE_ENABLED` | `false` | not exported yet | not exported yet | permanent switch | common/config.py (langfuse_enabled) |
| `PRISM_ALLOW_TEST_CHECKOUT` | `false` | not exported yet | not exported yet | permanent switch | api/routes/billing.py |

## Serving gates

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_QUOTE_VERDICTS_SERVE` | unset (follows the pipeline flag) | not exported yet | not exported yet | serving gate | api/queries/records.py |
| `PRISM_X_SERVE` | unset (follows the pipeline flag) | not exported yet | not exported yet | serving gate | api/queries/records.py, api/routes/meta.py |
| `PRISM_PODCASTS_SERVE` | unset (follows the pipeline flag) | not exported yet | not exported yet | serving gate | api/queries/records.py, api/routes/meta.py |

## Models and providers

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_MODEL_GATE` | `google/gemini-3.1-flash-lite` | not exported yet | not exported yet | tuning | classification/consumer.py |
| `PRISM_MODEL_CLASSIFY` | `google/gemini-3.1-flash-lite` | not exported yet | not exported yet | tuning | classification/consumer.py |
| `PRISM_MODEL_EXTRACT` | `google/gemini-3.1-flash-lite` | not exported yet | not exported yet | tuning | enrichment/consumer.py |
| `PRISM_MODEL_EXTRACT_LIGHT` | `google/gemini-3.1-flash-lite` | not exported yet | not exported yet | tuning | enrichment/consumer.py |
| `PRISM_EXTRACT_PROVIDERS` | `google-ai-studio/flex` | not exported yet | not exported yet | tuning | enrichment/consumer.py |
| `PRISM_MODEL_CORRELATE` | `z-ai/glm-5.3-flash` | not exported yet | not exported yet | tuning | correlation/briefs.py, correlation/consumer.py |
| `PRISM_BRIEF_PROVIDERS` | `together` | not exported yet | not exported yet | tuning | correlation/briefs.py |
| `PRISM_MODEL_AGENT` | `qwen/qwen3.7-plus` | not exported yet | not exported yet | tuning | agent/rag.py |
| `PRISM_MODEL_AGENT_FREE` | `z-ai/glm-5.3-flash` | not exported yet | not exported yet | tuning | agent/rag.py |
| `PRISM_MODEL_JUDGE` | `google/gemini-3.5-flash` | not exported yet | not exported yet | tuning | common/pair_judge.py, podcasts/judge.py |
| `PRISM_MODEL_FALLBACK` | `z-ai/glm-5.3-flash` | not exported yet | not exported yet | tuning | common/llm.py |
| `PRISM_MODEL_GUARD` | `google/gemini-3.1-flash-lite` | not exported yet | not exported yet | tuning | common/moderation.py |
| `PRISM_MODEL_DECIDE` | `typesafe/jev-1.13` | not exported yet | not exported yet | tuning | common/decisions.py, correlation/verify.py |
| `PRISM_MODEL_TRANSCRIBE` | `openai/whisper-large-v3` | not exported yet | not exported yet | tuning | podcasts/transcribe.py |
| `PRISM_EMBED_MODEL` | `intfloat/multilingual-e5-base` | not exported yet | not exported yet | tuning | common/embeddings.py, correlation/clustering.py |
| `PRISM_EMBED_DIM` | `768` | not exported yet | not exported yet | tuning | common/models.py |
| `PRISM_EMAIL_PROVIDER` | `console` | not exported yet | not exported yet | permanent switch | common/email.py |

## Thresholds and limits

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_EVENT_VERIFY_MIN` | `0.85` | not exported yet | not exported yet | tuning | correlation/clustering.py, correlation/merge.py |
| `PRISM_FOLLOW_UP_MIN` | `0.85` | not exported yet | not exported yet | tuning | correlation/clustering.py, correlation/consumer.py |
| `PRISM_PROPOSAL_VERIFY_MIN` | `0.85` | not exported yet | not exported yet | tuning | correlation/clustering.py, correlation/verify.py |
| `PRISM_EVENT_ESCALATE_FLOOR` | `0.65` | not exported yet | not exported yet | tuning | correlation/clustering.py |
| `PRISM_EVENT_ESCALATE_MIN` | `0.8` | not exported yet | not exported yet | tuning | correlation/clustering.py |
| `PRISM_STORY_MIN` | `0.7` | not exported yet | not exported yet | tuning | correlation/stories.py, correlation/story_merge.py |
| `PRISM_STORY_RUNNING_MIN` | `0.6` | not exported yet | not exported yet | tuning | correlation/stories.py, correlation/story_merge.py |
| `PRISM_ENTITY_VARIANT_MIN` | `0.7` | not exported yet | not exported yet | tuning | correlation/variants.py |
| `PRISM_DECISIONS_MIN_CONFIDENCE` | `0.0` | not exported yet | not exported yet | tuning | classification/consumer.py |
| `PRISM_CLIP_MIN_COS` | `0.84` | not exported yet | not exported yet | tuning | podcasts/match.py |
| `PRISM_X_MIN_COS` | `0.84` | not exported yet | not exported yet | tuning | xposts/match.py |
| `PRISM_INGEST_MAX_ARTICLES` | `0` | not exported yet | not exported yet | permanent switch | ingestion/runner.py |
| `PRISM_LLM_BUDGET_FLOOR_USD` | `5.0` | not exported yet | not exported yet | permanent switch | common/budget.py, ingestion/runner.py |
| `PRISM_DIGEST_MAX_PER_RUN` | `90` | not exported yet | not exported yet | tuning | common/weekly_digest.py |

## Worker runtime

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_STAGES` | `all` | not exported yet | not exported yet | permanent switch | worker/__main__.py |
| `PRISM_CONSUMER_NAME` | `worker-1` | not exported yet | not exported yet | permanent switch | worker/__main__.py |
| `PRISM_INGEST_INTERVAL_MINUTES` | `5` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_REQUEUE_INTERVAL_MINUTES` | `10` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_BUDGET_INTERVAL_S` | `900` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_ENRICH_CONCURRENCY` | `12` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_TRENDING_INTERVAL_S` | `600` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_STORY_MERGE_INTERVAL_S` | `3600` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_RECORD_MERGE_INTERVAL_S` | `3600` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_CORRELATE_CONCURRENCY` | `1` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_QUOTES_INTERVAL_S` | `900` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_LENS_SWEEP_INTERVAL_S` | `300` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_X_POLL_MINUTES` | `10` | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_WORKER_STATEMENT_TIMEOUT` | (empty: `WORKER_STATEMENT_TIMEOUT` in common/db.py, `"120s"`) | not exported yet | not exported yet | tuning | worker/__main__.py |
| `PRISM_MIGRATION_LOCK_TIMEOUT` | (empty: `MIGRATION_LOCK_TIMEOUT` in common/db.py, `"5s"`) | not exported yet | not exported yet | tuning | common/db.py |
| `PRISM_EMBED_THREADS` | `4` | not exported yet | not exported yet | tuning | common/embeddings.py |
| `PRISM_STREAM_MAXLEN` | `100000` | not exported yet | not exported yet | tuning | common/stream.py |

## API, auth, email and billing

| Flag | Default | API value | Worker value | Kind | Read by |
|---|---|---|---|---|---|
| `PRISM_ADMIN_TOKEN` | `change-me` (placeholder) | not exported yet | not exported yet | secret | api/deps.py, common/weekly_digest.py |
| `PRISM_ADMIN_EMAILS` | (empty) | not exported yet | not exported yet | permanent switch | api/deps.py, common/alerts.py |
| `PRISM_TRUSTED_PROXY_HOPS` | `1` | not exported yet | not exported yet | permanent switch | api/deps.py |
| `PRISM_WEB_URL` | `http://localhost:3000` | not exported yet | not exported yet | permanent switch | api/routes/auth.py, common/weekly_digest.py |
| `PRISM_API_URL` | `http://localhost:8000` | not exported yet | not exported yet | permanent switch | common/weekly_digest.py |
| `PRISM_EMAIL_FROM` | `Prism <onboarding@resend.dev>` | not exported yet | not exported yet | permanent switch | common/email.py |
| `RESEND_WEBHOOK_SECRET` | empty (the webhook answers 503) | not exported yet | not exported yet | secret | common/email.py, api/routes/weekly_digest.py |
| `PRISM_MAGIC_TOKEN_TTL_MIN` | `15` | not exported yet | not exported yet | tuning | common/auth.py, api/routes/auth.py |
| `PRISM_SESSION_TTL_DAYS` | `30` | not exported yet | not exported yet | tuning | common/auth.py, api/deps.py |
| `PRISM_SESSION_COOKIE` | `prism_session` | not exported yet | not exported yet | permanent switch | api/deps.py |
| `PRISM_COOKIE_DOMAIN` | (empty) | not exported yet | not exported yet | permanent switch | api/deps.py |
| `PRISM_COOKIE_SECURE` | `true` | not exported yet | not exported yet | permanent switch | api/deps.py |
| `PRISM_MAGIC_REQUEST_COOLDOWN_S` | `30` | not exported yet | not exported yet | tuning | common/auth.py |
| `PRISM_PAID_LAUNCH_DATE` | (empty) | not exported yet | not exported yet | permanent switch | api/routes/billing.py |
| `PRISM_MIN_APP_VERSION` | (empty) | not exported yet | not exported yet | permanent switch | api/routes/meta.py |
| `PRISM_KILL_SWITCH_MESSAGE` | (empty) | not exported yet | not exported yet | permanent switch | api/routes/meta.py |

## Names that are not Settings fields

- `PRISM_SERVICE_ROLE` is read by the shell in the last line of the `Dockerfile` (`worker` runs the worker,
  anything else runs the API) and by `db/predeploy.sh` (only `api` migrates in the pre-deploy step; unset
  fails it). No `.py` file reads it. It is live, not dead.
- `PRISM_REQUIRE_DB` is read by `tests/conftest.py` and set by the `Makefile` and CI (`1` turns a skipped
  database test into a failure). It is a test-harness switch and never reaches the services.

## Candidates for deletion — for the founder to decide

Nothing was deleted in T-003. What was checked: for every field, a search of the `.py` files (excluding tests
and scratch directories) for its name. Every one of the 94 fields has at least one reader, so no setting is
unread. No setting has only a deleted or dead reader that I could find; readers that are only under `tools/`
or `evals/` were not found either, apart from the secondary readers listed in the table.

What is left is the rollout flags. Each ladder has a terminal value, and the flag could be deleted once
production runs it. I do not know production's values until FA-11, so these are candidates, not
recommendations:

- `PRISM_EVENT_VERIFY` (ladder off, shadow, live, confirm; the config comment records `confirm` as the
  2026-09-29 mode) and `PRISM_EVENT_ESCALATE` (off, shadow, live).
- `PRISM_STORIES`, `PRISM_STORY_MERGE`, `PRISM_RECORD_MERGE`, `PRISM_EDITION`, `PRISM_ENTITY_VARIANTS` (each off,
  shadow, live).
- `PRISM_STORY_LOOP`, `PRISM_RUNAWAY_GUARD`, `PRISM_CLOCK12_FIX`, `PRISM_FETCH_QUALITY` (each off, shadow, on),
  `PRISM_ORIGIN` (off or shadow), `PRISM_STORY_NEAR` (exact or ann), `PRISM_MATCH` (legacy or optimistic), `PRISM_NOTIFY` (off or dry_run) and `PRISM_NOTIFY_EMAIL` (off, dry_run, live).
- `PRISM_DECISIONS_MODE` (off, shadow, live) and `PRISM_JUDGE_BACKEND` (llm or decide).
- `PRISM_PODCASTS_ENABLED`, `PRISM_X_ENABLED`, `PRISM_QUOTE_VERDICTS`, with their three `*_SERVE` gates, which
  would go together with them once the shadow pattern is no longer used.
- `PRISM_EXTRACT_FACTS` (off or on) and `PRISM_DIGEST_ENABLED`.

Three near-duplicates are worth a look but are not deletion candidates: `PRISM_EVENT_VERIFY_MIN`,
`PRISM_FOLLOW_UP_MIN` and `PRISM_PROPOSAL_VERIFY_MIN` all default to 0.85, and the config comment for the
third says "the default equals the gist floor". `PRISM_CLIP_MIN_COS` and `PRISM_X_MIN_COS` both default to
0.84. Several model settings share one default model. Each pair is read by different code, so merging them
would be a behaviour decision, not a clean-up.

## Keeping this page true

A setting added to `Settings` gets a row here and a line in `.env.example`; `tests/test_env_example.py`
enforces the `.env.example` line and `tests/test_flags.py` the row (a missing or a left-over row fails); the
count above is updated by hand.
