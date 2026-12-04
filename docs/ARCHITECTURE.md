# Prism — System Architecture

Checked against `dev` at version 0.0.138.0 (2026-12-04). Task ids (T-nnn) are tasks in the
re-architecture programme (`~/prism-program/`, board via `prog board`); the target and its decisions
come from the programme's `PLAN.md` §3 and the audit in `evidence/01-backend-audit.md`.

**Reading rule.** Section 2 is what runs today. Section 4 is the target. Nothing in section 4
exists unless section 2 says so. Section 3 lists code that is still in the repo but no longer
serves readers. Section 5 lists the known structural problems of the system as it runs.

## 2. The system today

Prism is a multilingual Indian news-intelligence product. Postgres (with pgvector) and Redis are the
only state. Everything else is stateless compute or a third-party service.

### 2.1 Diagram

```mermaid
flowchart LR
    Reader["Reader (browser)"] -->|HTTPS| Web["web: Next.js on Vercel"]
    Web -->|"REST + SSE\nNEXT_PUBLIC_API_URL"| API["api: FastAPI on Railway"]
    API --> DB[("Postgres + pgvector + pg_trgm")]
    API --> Redis[("Redis: Streams, locks, counters")]
    Worker["worker: stage consumers\n+ scheduled jobs"] --> DB
    Worker --> Redis
    API -.->|admin trigger| Redis
    Worker -->|chat + Jev decisions| OpenRouter["OpenRouter"]
    Worker -->|in-process| FastEmbed["fastembed\nmultilingual-e5-base, 768-dim"]
    API -->|traces, flag-gated| Langfuse["Langfuse (self-hosted,\nseparate Railway project)"]
    Worker -->|traces, flag-gated| Langfuse
    API -->|checkout, webhook| Razorpay["Razorpay"]
    API -->|magic link| Email["Email: console or Resend"]
    API -->|sign-in| Google["Google Identity Services"]
    Worker -->|push-index| IndexNow["IndexNow"]
    Worker -->|news| RSS["RSS feeds"]
    Worker -->|allowlisted accounts| X["X API"]
    Worker -->|show feeds| Podcasts["Podcast RSS + audio"]
```

### 2.2 Processes, stores and where they run

| Part | What it is | Where it runs | Entry point |
|---|---|---|---|
| web | Next.js 15, React 19: reader UI, `/admin`, `/label` | Vercel, root directory `web/` (`vercel.json`) | `web/src/app/**`, `web/src/middleware.ts` |
| api | FastAPI REST + SSE; one uvicorn process | Railway, default role of the shared Docker image | `api/main.py` |
| worker | Stage consumers and scheduled jobs in one process | Railway, same image, `PRISM_SERVICE_ROLE=worker` | `worker/__main__.py` |
| Postgres | The only system of record; extensions `vector` and `pg_trgm` (created in the baseline migration) | Railway in production; `pgvector/pgvector:pg16` locally (`docker-compose.yml`) | `common/db.py`, `common/models.py`, `db/versions/` |
| Redis | Streams transport, locks, rate-limit and spend counters, timing buckets | Railway in production; `redis:7-alpine` locally | `common/stream.py` |
| Langfuse | Tracing, managed prompts, offline evals; scales to zero | Self-hosted, separate Railway project | `common/observability.py` |
| OpenRouter | Chat models for every LLM stage, and the typed "Jev" decisions model | External | `common/llm.py`, `common/decisions.py` |
| fastembed | Embeddings computed in the process, no network call; the model is fetched at image build | Baked into the Docker image | `common/embeddings.py` |
| Razorpay, Resend, Google sign-in, IndexNow, X API | Billing, email, sign-in, search push, X posts | External | `common/razorpay.py`, `common/email.py`, `common/auth.py`, `common/indexnow.py`, `xposts/` |

Both Railway services build from one Docker image (`railway.json`, builder `DOCKERFILE`). The last
line of the `Dockerfile` chooses the role: with `PRISM_SERVICE_ROLE=worker` it runs
`python -m worker`; otherwise it runs `alembic upgrade head` and then uvicorn. Migrations therefore run
on every API boot, before the API serves, and a stuck migration shows as a failed `/healthz`.
`railway.json` limits rebuilds to backend directories, so a web-only change does not rebuild Railway.
Production runs one worker process with every stage in it. The worker can be split by stage
(`--stages` or `PRISM_STAGES`, `worker/__main__.py`); nothing splits it today (audit, 2026-11).

`vercel.json` defines one Vercel service, `web`, rooted at `web/`. The web app calls the API directly
and cross-origin, through `NEXT_PUBLIC_API_URL`. Local infrastructure is `docker-compose.yml`
(`postgres`, `redis`, and an optional `ollama` behind `--profile local-llm`). A new workspace gets its
own databases (`prism_<workspace>`, `prism_<workspace>_test`) and Redis container from
`scripts/workspace_setup.sh`.

Inside the worker (`worker/__main__.py`):

| Task | What runs | Concurrency |
|---|---|---|
| Ingestion | `ingestion.runner.run_all` on an interval (`PRISM_INGEST_INTERVAL_MINUTES`), at startup, and on an admin trigger | one run at a time |
| Stalled requeue | `ingestion.runner.requeue_stalled` | scheduled job |
| Classification consumer | `classification.consumer.handle_raw_item` | 4 |
| Enrichment consumer | `enrichment.consumer.handle_classified_item` | `PRISM_ENRICH_CONCURRENCY` |
| Correlation consumer | `correlation.consumer.handle_enriched_item` | 1, under a global advisory lock |
| Analysis sweeper | `correlation.consumer.run_due_analyses` | one loop, serial |
| Story refresh and breaking marker | `correlation.stories.refresh_stories`, `correlation.heat.mark_breaking` | scheduled loop |
| Story merge | `correlation.story_merge` | scheduled loop |
| Partition and veto loops | `correlation.partition` (Leiden); skip every cycle while `prism_stories == "live"` | see section 3 |
| Quote reconciler, lens-brief sweeper, budget watch | `_quote_reconciler` (only when `PRISM_QUOTE_VERDICTS` is on for the service), `_lens_brief_sweeper`, `_budget_watch` (records the LLM balance every fifteen minutes) | one loop each |
| Podcasts, X posts, billing reconcile, IndexNow, weekly digest | scheduled jobs | one instance each |
| Health server | answers 200 on any path, whatever the consumers are doing | n/a |

On start the worker sets a default statement timeout for its sessions (`WORKER_STATEMENT_TIMEOUT`,
120s, override `PRISM_WORKER_STATEMENT_TIMEOUT`; `0` turns it off). Cadences and flag values for each
loop are in `worker/__main__.py` and [PIPELINE](./PIPELINE.md).

### 2.3 Module map

| Package | Purpose | Key files |
|---|---|---|
| `api` | FastAPI app: `/api/v1` REST and SSE | `main.py` (wiring, CORS), `deps.py` (auth dependencies), `schemas.py`, `cache_headers.py`, `routes/` |
| `agent` | Per-story "Ask": retrieval and cited answers | `rag.py`, `questions.py`, `structure.py` |
| `classification` | Relevance gate and sector classifier (LLM pair or one typed Jev call); subject placement | `consumer.py`, `decide.py`, `subject.py` |
| `enrichment` | Full-text fetch, one structured extraction call, embeddings, quote checks | `consumer.py`, `fulltext.py`, `claims.py`, `renderings.py` |
| `correlation` | Records (events), stories, briefs, threads, digest | `consumer.py`, `clustering.py`, `verify.py`, `stories.py`, `story_merge.py`, `heat.py`, `variants.py`, `briefs.py`, `merge.py` |
| `ingestion` | Collectors to `raw.items` | `runner.py`, `base.py`, `rss.py` (feed list is in code) |
| `personalization` | Per-lens feed ranking | `ranking.py` |
| `podcasts`, `xposts` | Poll, transcribe or fetch, match to records | `runner.py`, `match.py`, `judge.py` in each |
| `common` | Shared infrastructure plus several business domains (billing, labelling, growth, markets) | `stream.py`, `config.py`, `db.py`, `llm.py`, `decisions.py`, `models.py`, `timings.py`, `spend.py`, `budget.py`, `quota.py`, `usage.py`, `observability.py` |
| `db` | Alembic environment; one migration head (CI fails on two) | `versions/` |
| `worker` | The worker entry point | `__main__.py` |
| `evals`, `design` | Offline eval harness; design-token CSS generation checked in CI | `evals/run_all.py`, `design/gen_css.py` |
| `tools` | Offline and operations scripts, gold label sets; twelve finished scripts are in `tools/archive/` | `tools/` |
| `web` | Next.js app | `src/app/**`, `src/components/**`, `src/lib/api.ts`, `src/middleware.ts` |

`common/models.py` is not the whole schema: some tables are reached only through raw SQL (for example
`story_events`). See [DB-SCHEMA](./DB-SCHEMA.md).

### 2.4 One article, from feed to screen

| # | Stage | Code | What decides |
|---|---|---|---|
| 1 | Ingest | `ingestion/rss.py`, `ingestion/base.py` | Conditional GET; dedupe on `(source_id, external_id)` and canonical URL; insert `raw_items`; publish `raw.items`. Budget floor (`PRISM_LLM_BUDGET_FLOOR_USD`), `PRISM_INGESTION_ENABLED` and `PRISM_INGEST_MAX_ARTICLES` gate collection |
| 2 | Gate and classify | `classification/consumer.py` | Single-topic feeds are decided by rule. Otherwise `PRISM_DECISIONS_MODE` chooses the typed Jev call or the LLM pair. Publishes `classified.items` |
| 3 | Fetch, extract, embed | `enrichment/consumer.py` | trafilatura full text, one structured extraction call, verbatim quote check, fastembed of chunks and the English gist; inserts article, enrichment, `field_provenance`. Publishes `enriched.items` |
| 4 | Record match | `correlation/consumer.py` `_attach`, `correlation/clustering.py` | Under the global lock `correlation.match_or_create`: CVE id, URL, fuzzy tiers, then the verified tier (`correlation/verify.py`, a Jev judge over gist-embedding candidates). `PRISM_EVENT_VERIFY` and `PRISM_EVENT_ESCALATE` set the mode. Attach to a record or found one |
| 5 | Projection and spelling fold | `correlation/consumer.py`, `correlation/variants.py` | The record's projection is rebuilt from all members; `PRISM_ENTITY_VARIANTS` gates the entity spelling fold |
| 6 | Story assignment | `correlation/stories.py` `assign_story` | Called from the analysis sweeper after a 90-second debounce. Candidate stories, one Jev call (part of, and facet). Held under the advisory lock `stories.assign`. `PRISM_STORIES` gates it |
| 7 | Record analysis | `correlation/consumer.py` `_analyze_event` | At member counts in a fixed set, one LLM call writes perspectives, impacts and lens briefs |
| 8 | Thread links | `correlation/threads.py` `link_event_threads` | One LLM call writes `event_links` |
| 9 | Story refresh, breaking, merge | `correlation/stories.py`, `heat.py`, `story_merge.py` | Scheduled; `PRISM_STORIES`, `PRISM_BREAKING`, `PRISM_STORY_MERGE` |
| 10 | Serve | `api/routes/*`, `web/src/app/**` | Section 2.5 |

The stream transport (`common/stream.py`) is Redis Streams consumer groups: topics `raw.items`,
`classified.items`, `enriched.items`, plus `admin.triggers` for the API to ask the worker to collect.
It keeps a heartbeat on handlers in flight, reclaims stalled messages with XAUTOCLAIM, dead-letters
non-transient errors, and trims with approximate MAXLEN (`PRISM_STREAM_MAXLEN`, default 100000). The
ingest path is never run inside the API. The match cascade is in
[CANONICALIZATION](./CANONICALIZATION.md); stage detail and cost is in [PIPELINE](./PIPELINE.md).
How stories are formed and served is in [STORIES](./STORIES.md).

### 2.5 Serving

API routes at a glance (`api/routes/`, full list in [API](./API.md)):

| Area | Modules |
|---|---|
| Public reads | `meta` (`/healthz`, lenses, sources, sitemaps, CSP reports), `feed`, `search`, `events`, `trending`, `entity`, `subject`, `hubs`, `corrections`, `digest`, `weekly_digest` |
| Reader | `auth`, `watchlist`, `billing` |
| Beacon | `beacon` (page-view counting; see section 2.9) |
| Labelling | `labeller` (user session), `label` (per-batch invite token) |
| Admin | `admin` (static token), `admin_controls`, `admin_metrics`, `admin_stories`, `admin_labellers`, `admin_marketing`, `grievances` (admin-user session) |

The web app is Next.js App Router: server components fetch from the API with `web/src/lib/api.ts`.
Anonymous requests may use `next: { revalidate }`; requests carrying a token use `no-store` so paid
fields cannot be served from a shared cache. The API strips paid-lens fields the caller has not
unlocked. `/` is prerendered; the returning-reader redirect to `/feed` is in `web/src/middleware.ts`
(matcher `/` only). `web/scripts/check-cache-windows.mjs` fails the build if `/entity/[slug]` becomes
cached. The API sets `Cache-Control` headers per route (for example `api/routes/entity.py`,
`api/routes/hubs.py`); Railway's edge caches nothing, so those headers matter only to a CDN that is not
yet in front of the API (T-033). Event and story payloads are not yet typed through a generated
client (T-030, T-031, T-032).

### 2.6 Auth and security model

- **Sessions.** Magic-link tokens and sessions are stored as hashes only. A client presents either an
  `Authorization: Bearer` header or the HttpOnly cookie (`prism_session`, `SameSite=Lax`). A cookie on
  an unsafe method also needs an `Origin` allowlist check (`_origin_ok` in `api/deps.py`); there is no
  separate CSRF token. The `Session` docstring in `common/models.py` still says "Bearer (not cookie)"
  and is stale.
- **Google sign-in** verifies the token against Google's `tokeninfo` endpoint; the email resolves to the
  same account a magic link creates.
- **Admin.** `PRISM_ADMIN_EMAILS` (empty means nobody) gates admin-user routes. A separate static token
  (`PRISM_ADMIN_TOKEN`, header `X-Admin-Token`) guards the older admin and pipeline-trigger routes; the
  API refuses to boot outside localhost if it is still `change-me`. Admin mutations are audited in the
  same transaction (`common/admin_audit.py`).
- **CSP** is report-only (`web/next.config.ts`, `Content-Security-Policy-Report-Only`). Reports post to
  `POST /api/v1/csp-report`, limited to 60 a minute per process. The same file sets
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, and `no-referrer` on `/label`.
- **CORS** (`api/main.py`) allows `CORS_ORIGINS` plus a project-scoped Vercel preview regex, never a bare
  `*.vercel.app`; credentials are allowed because the cookie is cross-subdomain.
- **Image fetches** (`common/imagehash.py`) reject any non-global resolved IP, follow redirects by hand
  with the check repeated on each hop, and cap the body at 3 MB. The image is hashed and discarded.
- **Rate and spend limits.** `common/quota.py` (sample quota, Ask burst and per-IP limits, and a daily
  Ask spend ceiling `ASK_DAILY_CEILING_USD`, 5.0), `common/usage.py` (beacon caps),
  `common/budget.py` (stops ingestion when the OpenRouter balance is under the floor).
- **Test guard.** `tests/conftest.py` exits with code 2 unless the database name ends in `_test`.

### 2.7 Configuration and flags

`common/config.py` holds `Settings` (pydantic-settings, `.env`, variable name is the field name
uppercased). `.env.example` lists the defaults. Some `PRISM_*` values are read outside `Settings`
directly from the environment (for example `PRISM_ENRICH_CONCURRENCY`, `PRISM_STREAM_MAXLEN`,
`PRISM_STAGES`, loop intervals).

Pipeline stages use one pattern: `off`, `shadow`, `live`. Shadow runs the stage and records its output
without serving it; in several cases shadow is achieved by giving the worker and the API different
values of one flag. Flags and modes in `common/config.py`:

| Setting | Code default | Gates |
|---|---|---|
| `prism_decisions_mode` | `off` | Jev typed decisions in place of the gate and classify LLM calls |
| `prism_judge_backend` | `llm` | `llm` or `decide` for clip, X-post and veto judges |
| `prism_event_verify`, `prism_event_escalate` | `off` | Verified record-match tier and its escalation |
| `prism_entity_variants` | `off` | Entity spelling fold |
| `prism_stories`, `prism_story_merge` | `off` | Persistent stories; story merge pass |
| `prism_breaking` | `off` | Breaking marker (not served) |
| `prism_quote_verdicts` | `False` | Quote-rendering judge |
| `prism_veto_enabled` | `True` | Leiden veto (section 3) |
| `prism_ingestion_enabled` | `True` | Master switch for collection |
| `prism_podcasts_enabled`, `prism_x_enabled`, `prism_digest_enabled` | `False` | Podcast clips, X posts, weekly digest |
| `prism_langfuse_enabled` | `False` | Tracing; also needs both Langfuse keys |

Every pipeline mode flag defaults to `off` except `prism_veto_enabled`, so a fresh environment runs a
different pipeline from production. **Production's values live in the Railway dashboard, per service.**
There is no checked-in manifest yet (T-003). What this document can say about production comes from the programme's audit (2026-11-24) and the
changelog, and was not re-read from Railway: stories and the story merge pass are live (stories since
2026-10-02), and the verifier confirms every record match (`PRISM_EVENT_VERIFY=confirm`, switched on
2026-10-01). Model names are settings too (`prism_model_gate`,
`_extract`, `_correlate`, `_agent`, `_decide`, `_fallback`, and the others); embeddings use
`prism_embed_model` (`intfloat/multilingual-e5-base`) and `prism_embed_dim` (768), and a dimension
change needs a `vector(...)` migration.

### 2.8 Delivery

- **Branches.** `dev` is the default branch and the only one to commit to; `main` is production, and
  Railway and Vercel deploy from it. `make promote` fast-forwards `dev` into `main`; it refuses on
  uncommitted changes, refuses unless `main` is an ancestor of `dev`, and refuses unless CI is green for
  that exact `dev` commit. Never promote by merging a PR into `main`. A GitHub ruleset on `main` (no
  force-push, linear history, required checks on the pushed commit) enforces the same; it is
  repository settings, not a file. Pull requests go to `dev`.
- **CI** (`.github/workflows/ci.yml`). Job `backend · lint + import + migrate + tests`: ruff, design-token
  check, import check, single migration head, `alembic upgrade head` and downgrade, then
  `PRISM_REQUIRE_DB=1` pytest. Job `web · test + typecheck + build`: vitest, eslint, `tsc --noEmit`,
  `next build`, `check:guides`, `check:charts`, `check:cache`, `check:edge`. Both skip on `main`. On a push to `main` a `vouched` job
  re-reads those two check results for the same SHA and does not re-run tests; `deploy-web` then deploys
  to Vercel. `preview.yml` is manual only.
- **Migrations** run at API boot (section 2.2). Moving them to a release step is T-026.

### 2.9 Observability and operations

- **Health.** `GET /healthz` (`api/routes/meta.py`) runs `SELECT 1`, then reports stream backlog per
  topic, 24-hour stage freshness, and an embedding-model consistency check. It does not fail on backlog
  or freshness. The worker's health server always answers 200 (T-026 addresses both).
- **Pipeline timings.** `common/timings.py` records durations of the slow parts into per-UTC-day Redis
  buckets; `GET /api/v1/admin/pipeline?days=` and the `/admin/pipeline` page read them. A day with no
  record reads `recorded: false`, not zero.
- **Spend ledger.** `common/spend.py` and `/admin/spend` (per-day LLM spend).
- **Statement timeouts.** API sessions use the timeout set in `common/db.py`; the worker sets
  `WORKER_STATEMENT_TIMEOUT` at start (section 2.2); the story reconciler uses
  `RECONCILER_STATEMENT_TIMEOUT`.
- **Reader counts.** `usage_daily` counts a reader only when one browser sent an arrival and a view the
  same IST day from one address; other views are recorded as `automated` (`common/usage.py`, v0.0.137.7).
- **Error tracking.** Sentry, off until `SENTRY_DSN` is set (`common/sentry.py` for the API and the
  worker; `web/src/instrumentation.ts` and `web/src/lib/reportError.ts` for the web). Errors only, and an
  event carries no log fields, request data or frame variables (`docs/DEPLOYMENT.md` Part 5). A
  dead-lettered message also emails the founders (`common/stream.py`).
- **Langfuse.** `observe()` is a no-op, and the SDK is not touched, unless `prism_langfuse_enabled` and
  both keys are set, because the self-hosted instance scales to zero and tracing wakes it.
- **Logging.** structlog, JSON on Railway (`common/logging.py`). Do not pass `event=` as a keyword to a
  log call: it collides with structlog's own argument and raises `TypeError`.
- **Admin dashboard.** `/admin`: balance and status, audit log, visitor and revenue metrics, outlet
  coverage, labelling operations, stories, pipeline, spend, marketing links, and a read-only flag view.

### 2.10 Tests

- **Backend:** `uv run pytest -q` (or `make test`, which first rebuilds the workspace test database).
  `PRISM_REQUIRE_DB=1` turns a skipped database test into a failure; CI sets it. `make check` is the
  full local gate.
- **Web:** `cd web && npm test` (vitest, jsdom, Testing Library); tests sit beside code as
  `web/src/**/*.test.ts(x)`. `make web` adds lint, typecheck, build and three of CI's four custom checks (`check:guides`, `check:charts`, `check:edge`); CI also runs `check:cache`.

## 3. Retired but still in the code

| What | Where it lives | What replaced it | Removed by |
|---|---|---|---|
| Leiden global partition and branch tree | `correlation/partition.py`; `partition_runs` and `event_story` tables. Still read by story-wide Ask (`agent/rag.py`) for a record with no judge-built story; the readers in `correlation/threads.py` (`story_timeline`, `branch_tree_for_members`) are not reached by a served route today | Persistent stories: `correlation/stories.py`, `story_merge.py`; tables `stories`, `story_events` | Code: T-004. Tables: T-028, after a backup (T-026) |
| `reconcile_stories` and the community detection it uses | `correlation/trending.py`; `correlation/stories.py` still imports its private helpers `_community_facts` and `_label` | `stories.refresh_stories` | T-004 |
| Hourly LLM veto over the partition | `correlation.partition.persist_veto_overlay`, `story_veto` table, `prism_veto_enabled` (default `True`) | none needed | T-004; tables T-028 |
| Partition and veto worker loops | `worker/__main__.py` (`_partition_reconciler`, `_veto_reconciler`); skip each cycle while `prism_stories == "live"` | none | T-004 |
| Leiden scoring target | `make sweep` (the partition sweep). `make score` is not Leiden: it scores the stored record clustering against the hand labels | the programme's quality loop (`make eval`) | T-004 removes `make sweep`; T-019 adds `make eval` |
| Thread-linker model call | `correlation/threads.py` `link_event_threads`, still called from `correlation/consumer.py` | the verified follow-up link | T-004, under programme decision D-07 |
| Perspectives and stance | `perspectives` table and writer in `correlation/consumer.py`; stance in extraction | impacts and briefs are rendered; perspectives are served by the API but not drawn by the web | T-004 stops the writes, under programme decision D-07; tables T-028 |
| `field_provenance` | table `FieldProvenance`; written in `enrichment/consumer.py` | none; nothing reads it | T-004; table T-028 |
| Orphaned 3D assets | `web/public/prism3d/` (nothing references it) | none | T-004. The 3D libraries in `web/package.json` stay: the admin coverage graph (`web/src/components/admin/coverage/CoverageGraph.tsx`) uses them |
| Early design with Kafka and OpenSearch | nothing in the code uses either (the only mention is a sentence in the `common/stream.py` docstring) | Redis Streams and Postgres | n/a; the old documents are in `docs/archive/` |

`stories.member_event_ids` (JSON) is dual-written beside `story_events`; serving reads the JSON.
Consolidation to `story_events` is T-031 for serving and T-028 for the column.

## 4. Target architecture

This section is a plan. It reproduces the programme's `PLAN.md` §3 and does not describe running
code.

```
 Readers: web (Next.js, Vercel sin1)          Android / iOS app (Expo)            Crawlers
        │  SSR for search; data from the API        │  generated client, offline docs    │ firewall rules
        └──────────────┬─────────────────────────────┘                                    │
                       ▼                                                                   ▼
              CDN in front of api.readprism.news  (public reads cached by URL, ETag / 304)
                       ▼
 API (FastAPI, REST + OpenAPI 3.1 — the contract; client generated into packages/api-client)
   public    record · story (developments paged) · edition · feed · search · entity · hubs     cacheable
   reader    /me: profile · follows · reads · entitlements · devices · delete                  private
   metered   Ask · lens briefs                                                                 quota
   internal  admin · label                                             tagged out of the public schema
                       ▼
 Postgres 18 + pgvector  (the only system of record)
   truth        raw_items · articles · enrichments · events(records) · story_events · stories · entities · claims
   reader       users · sessions(devices) · follows · reads · push_devices · notification_log
   read models  editions(day, language) — written by the worker, versioned
                       ▲
 Worker (same image; Redis Streams transport, kept)
   ingest    sources from a table · per-source telemetry
   origin    after the text is fetched: title match ∪ wire byline → exact text overlap → ORIGIN (star, never chained)
   classify  Jev gate (kept)
   extract   ONE call: English gist · entities · quotes · identifiers · figures+spans · place · date · form
   resolve   places → LGD / Wikidata code (gazetteer) · spelling folds (kept)
   record    block (exact keys ∪ gist kNN ∪ place/date bucket) → hard-field rejects → judge OUTSIDE the lock
             → recheck by sequence + write under a milliseconds lock · star attach · scheduled record merge
   story     own loop: candidates → judge (part-of + facet) → attach · merge pass (kept)
   facts     figures grouped per record: agree / differ, cited
   edition   pick the day's 5–7 · per language · write the read model · fire the daily trigger
   notify    follow alerts (≥ 2 origins, quiet hours, caps) · web push · app push · email
   quality   label sets · calibration tables · daily panel · `make eval` on the live layers
```

### 4.1 What is not built yet

Task ids are from the programme board on 2026-12-04.

| Target part | Task |
|---|---|
| Record match with judges outside the lock, sequence recheck, short commit | T-010 |
| Story loop of its own, stored centroids, cheaper projection | T-011 |
| One extraction call with identifiers, figures, place, date and form | T-012 |
| Extraction model bake-off per language | T-013 |
| Origin: wire copy counted once, extraction not paid twice | T-014 |
| Sources in a table, per-source telemetry | T-015 |
| Places and hard-field rejects | T-016 |
| Fact ledger (figures agree or differ, cited) | T-017 |
| Synthesis gate (write only what two origins support) | T-018 |
| Quality loop: `make eval`, calibration tables, daily panel | T-019 |
| Embedding and encoder trial before any vector change | T-020 |
| Breaking: ship the strip or delete the loop | T-021 |
| Roundups and live blogs as cited passages | T-022 |
| Source waves | T-023 |
| Split `common/` | T-024 |
| Honest health checks, migrations as a release step, nightly backups with a restore drill | T-026 |
| Drop retired tables and columns | T-028 |
| Fetch quality: structured bodies, boilerplate stripping | T-029 |
| API contract I and II (typed responses, one error shape, cursors) | T-030, T-031 |
| Generated API client; npm workspaces at the repo root | T-032, T-006 |
| Cacheable public reads, honest ETags, CDN | T-033 |
| Auth v2: device sessions, emailed code, Apple, native Google | T-034 |
| Reader state on the server: follows, reads, profile, entitlements | T-035 |
| Notifications and web push | T-036, T-053 |
| Search: indexed, cross-language | T-037 |
| The edition read model, and Today as a finishable edition | T-038, T-051 |
| Shared core package | T-064 |
| Design system v3 and every screen on it | T-082, T-040, T-041, T-083, T-048 |
| Follow a story; story page v2 | T-050, T-052 |
| Languages and the first Indian-language edition | T-054, T-066 |
| Android and iOS app | T-070 to T-075 |

### 4.2 Decisions A1 to A18

Each line is the decision, then when to revisit it.

- **A1** Replace in place, do not rewrite. Revisit: never.
- **A2** Judges and blocking run outside the match lock; a short lock rechecks by a sequence column, not a clock, and writes; the record merge is scheduled first as the safety net. Revisit: never needed below about 50k articles a day (plan's figure).
- **A3** Keep Redis Streams and the scheduler; no DBOS or Temporal now. Revisit: a crash measurably re-bills extraction, or a third hand-written repair tool is needed for stuck items.
- **A4** pgvector only, gist HNSW only; drop the raw `events.embedding` tiers after one recall measurement. Revisit: a rolling-window index past about 1M rows.
- **A5** Embedding model changes only by measured gates (PLAN §5, T-020). Revisit: per those gates.
- **A6** Bake-off per language before any extraction model switch; one call stays one call (T-013). Revisit: after the bake-off.
- **A7** One story-membership store, `story_events`; serving moves first (T-031), the JSON column is dropped a release later after a backup (T-028). Revisit: none.
- **A8** REST and OpenAPI 3.1 with a generated TypeScript client shared by web and app. Revisit: none.
- **A9** CDN for anonymous reads; public payload split from entitlements; developments paged; ETag is a hash of the body; materialise one document now, the edition. Revisit: a surface still needs over 200 ms at the origin after indexes, or app offline sync starts (then add `change_seq`).
- **A10** Reader state in server tables (`follows`, `reads`, profile); the browser keeps local state only when signed out. Revisit: none.
- **A11** Keep opaque database sessions, issue them to native clients as bearer tokens with a device row and sliding expiry; no refresh rotation; add emailed code, Apple, native Google, in-app delete. Revisit: none.
- **A12** Web push (VAPID), Expo Push for the app, daily email; no third-party push vendor. Revisit: over 1M pushes a day.
- **A13** npm workspaces at the root, `web/` stays, add `packages/tokens`, `api-client`, `core`, `icons`; no Turborepo. Revisit: CI time hurts.
- **A14** No universal web and native UI; share types, client, rules, tokens, icons only. Revisit: none.
- **A15** Search is a trigram index plus kNN over English gists plus entity aliases, in Postgres. Revisit: judged MRR@10 under 0.6 on 100 real queries.
- **A16** Translation is per language, never per reader; generated once, cached, labelled. Revisit: none.
- **A17** Keep Railway (Singapore) and Vercel (`sin1`); nightly database dumps with a restore drill (T-026). Revisit: continuous archiving when a day of lost data matters; a region move on a measured p95 from India.
- **A18** A checked-in manifest of what each service runs; serving switches separate from pipeline switches; a default changes only where API and worker agree (T-003). Revisit: none.

## 5. Known structural problems today

From the programme's backend audit (2026-11, items marked verified there against code). Each line says
which task addresses it where the board shows one.

- **S1** LLM calls run inside the global match lock and the consumer runs at concurrency 1, so a slow judge throttles ingestion. T-010.
- **S2** The analysis sweeper is one serial loop mixing story placement, record analysis and thread links; failed analyses requeue without a cap. T-011.
- **S3** The Leiden layer is not deleted, so two story systems share one table and the new layer imports the old module's private helpers. T-004, then T-028.
- **S4** The same decision is made by duplicate mechanisms: follow-up links written twice, story membership stored twice, record merge not scheduled. T-004, T-010, T-031.
- **S5** Raw-chunk embedding proposer tiers still run on every article, and nobody has measured what recall they add over the gist. T-020, A4.
- **S6** Worker operability: the worker health answer ignores consumer state, and all stages share one event loop. T-026. (The worker statement timeout and the pipeline timing page now exist; section 2.9.)
- **S7** Flags and config sprawl: defaults differ from production, the feed list is hardcoded, some settings bypass `Settings`. T-003, T-015.
- **S8** Layering: `common` imports upward, the API runs pipeline code in-process, and `common` mixes billing, labelling, growth and markets with shared infrastructure. T-024.
- **S9** Schema: write-only `field_provenance`, a projection rebuilt per attach, perspectives and impacts re-inserted so ids change, no change feed for a mobile client, some tables outside the ORM, missing indexes, centroids recomputed per record. T-004, T-011, T-028, T-030. Whether each missing index is still absent was not re-checked for this document.
- **S10** Paid output nobody reads: perspectives are generated on each analysis pass but the web does not draw them. T-004.

## 6. Where to read more

- [PIPELINE](./PIPELINE.md): stage detail, flags, cost.
- [STORIES](./STORIES.md): how stories are formed, merged and served.
- [API](./API.md): endpoint reference.
- [FRONTEND](./FRONTEND.md): the web app.
- [DB-SCHEMA](./DB-SCHEMA.md): tables and indexes.
- [ML-EVALUATION](./ML-EVALUATION.md): gold sets and scoring.
- [DEPLOYMENT](./DEPLOYMENT.md): hosting and splitting the worker.
- [CANONICALIZATION](./CANONICALIZATION.md): the record match cascade.
- `docs/archive/`: retired design documents and finished plans; `tools/archive/`: finished measurement tools.
