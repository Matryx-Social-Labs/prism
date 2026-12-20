# Deployment Guide — Railway (backend + Langfuse) & Vercel (web)

Everything scriptable lives in the repo (`Dockerfile`, `railway.json`, migrations run
automatically in the api's pre-deploy step). This guide covers the dashboard steps you click through once;
after that, every push to `main` auto-deploys backend and web.

Topology:

| Piece | Where | Purpose |
|---|---|---|
| `api` service | Railway (this repo) | FastAPI, public domain, runs migrations before each deploy (§2.3b), never at boot |
| `worker` service | Railway (this repo) | pipeline consumers + scheduled collectors |
| Postgres (pgvector) | Railway template | canonical store + vector retrieval |
| Redis | Railway | stream spine (Redis Streams) |
| Langfuse | Railway template (separate project) | tracing, prompts, evals |
| Web (Next.js `web/`) | Vercel | the product UI |

---

## Microservice architecture on Railway

**The topology above already is a microservice architecture.** Each concern is its own
Railway service with its own lifecycle, logs, metrics, restarts, and scaling: the API,
the pipeline worker, Postgres, Redis, and the whole Langfuse stack. Services talk only
through two contracts — the database and the Redis Streams topics — never in-process,
which is exactly the seam microservices need.

### Recommended: start with 2 app services, split when a signal appears

For the prototype's volume (a few thousand items/day), run **`api` + one `worker`**.
Finer splits add per-service cost (Railway bills per service), more env vars to keep in
sync, and more deploys to watch — with no benefit until one stage becomes a bottleneck.

Split when you see one of these signals:

| Signal | Split to make |
|---|---|
| Enrichment backs up (embedding CPU saturates the worker) | dedicated `enrichment` service, more CPU |
| LLM stage slowness starves the collectors | `ingestion` separated from LLM stages |
| A stage needs different scaling (e.g. many classification replicas during a backfill) | that stage as its own service with replicas |

### How to split (already supported — no code changes)

The worker takes a `--stages` flag (or `PRISM_STAGES` env var), so each pipeline stage
can be its own Railway service from the same repo/image. These start commands are for split
services only; today's `api` and `worker` set none (§2.3):

| Railway service | Start command |
|---|---|
| `ingestion` | `python -m worker --stages ingestion` |
| `classification` | `python -m worker --stages classification` |
| `enrichment` | `python -m worker --stages enrichment` |
| `correlation` | `python -m worker --stages correlation` |

Each service gets the same variable set as `worker` (use Railway **Shared Variables**
so they stay in sync). Because every stage is an idempotent Redis Streams consumer
group, you can also scale **replicas** of a single stage — set a unique
`PRISM_CONSUMER_NAME` per replica (e.g. reference Railway's `RAILWAY_REPLICA_ID`) so
the consumer-group members don't collide.

Postgres and Redis stay as single shared services — they are the stateful contracts,
not microservices to multiply. When volume outgrows Redis Streams, the swap is
Kafka/Redpanda behind `common/stream.py`, not more Railway services.

---

## Railway CLI (setup once, then validate anything)

The dashboard steps below can also be done — and later verified — with the
[Railway CLI](https://docs.railway.com/guides/cli):

```bash
npm i -g @railway/cli    # or: brew install railway
railway login            # opens browser
railway link             # run inside the repo → pick the prism project + environment
```

Useful commands once linked:

```bash
railway status                      # project / environment / linked service
railway logs --service api         # live logs (also: --service worker)
railway variables --service api    # list env vars
railway variables --service api --set "CORS_ORIGINS=https://your-app.vercel.app,http://localhost:3000"
railway up --service api           # deploy local code directly (bypasses GitHub)
railway redeploy --service worker  # restart with the latest image
railway run python -c "..."        # run a one-off command with the service's env vars
railway connect Postgres           # psql shell into the database
```

After you've created the project and linked it, validation is:
`railway status` → both services green; `railway logs --service worker` → shows
`prism worker starting` + ingestion runs; `curl https://<api-domain>/healthz` → ok.

### Log levels in Railway's view (T-094)

Railway colours a line by its JSON `level`, and a line that is not JSON by its stream: stderr is `error`.

- **api and worker:** every line is JSON on stdout with a true `level` (`common/logging.py`). uvicorn's
  and alembic's own loggers go through the same handler (alembic's `db/env.py` no longer uses
  `alembic.ini`'s logging), and an exception is one line with its traceback in `exception`. A publisher
  answering 4xx/5xx is a `warning` with `status` and `host` (`rss_fetch_failed`, `fulltext_fetch_failed`);
  a parse crash or a database fault stays `error` with its traceback. `trafilatura`, `httpx` and their kin
  print at most `warning` unless the record carries an exception. A red api or worker line is a failure.
  A refused feed is now a warning, so Sentry no longer raises an event for it; until T-096-c (feeds
  refused without anyone being told) lands, see refused feeds in the worker's `rss_fetch_failed`
  warnings in `railway_logs.py`. One red line per process start is expected: onnxruntime's own C++
  logger warns on stderr that it found no GPU (`[W:onnxruntime:… GetGpuDevices]`). It is not ours and
  does not go through Python logging.
- **Postgres:** it writes everything to stderr, so Railway shows all of it red. Nothing to change there:
  ~99.9% of it is one collation-mismatch WARNING on every new connection, which T-095's collation repair
  removes (the volume drops by more than 99%). Do not "fix" it a second time in the service's logging.

---

## Part 1 — Langfuse (self-hosted on Railway)

1. Go to <https://railway.com/deploy> and search for the official **Langfuse v3** template
   (or use the link from <https://langfuse.com/self-hosting/deployment/railway>).
2. Click **Deploy** into a **new Railway project** (name it `langfuse`). The template
   provisions Langfuse web + worker plus its own Postgres, ClickHouse, Redis, and MinIO.
   Keep these separate from Prism's databases — don't share them.
3. Set the template's required secrets when prompted (it generates
   `NEXTAUTH_SECRET`, `SALT`, `ENCRYPTION_KEY` for you — accept or supply your own).
4. When the deploy is green, open the Langfuse web service's **public domain**
   (Settings → Networking → Generate Domain if it doesn't have one).
5. In the Langfuse UI: create your account → create an **Organization** (e.g.
   `matrix-social-labs`) → create a **Project** (e.g. `prism`).
6. Project **Settings → API Keys → Create new key**. Record:
   - `LANGFUSE_PUBLIC_KEY` (pk-lf-…)
   - `LANGFUSE_SECRET_KEY` (sk-lf-…)
   - `LANGFUSE_BASE_URL` = your Langfuse Railway domain, e.g. `https://langfuse-web-production-xxxx.up.railway.app`

Local dev can point at this same instance (put the three values in `.env`).

---

## Part 2 — Prism backend on Railway

### 2.1 Project + databases

1. Create a **new Railway project** named `prism`.
2. **Add Postgres with pgvector**: in the project, `⌘K → Deploy Template` → search
   **"pgvector"** (e.g. *Deploy PgVector*, PG16+). This is Prism's canonical store.
   (The migration runs `CREATE EXTENSION IF NOT EXISTS vector` itself; the template
   image just needs the extension available, which pgvector images are.)
3. **Add Redis**: `⌘K → Database → Redis`.

### 2.1a After any Postgres restart: the collation version

A restart can pull a newer Postgres image, and a newer image can bring a newer glibc. Text indexes
are sorted by glibc's collation, so when it moves the database's recorded collation version no
longer matches the library's. Postgres then logs `WARNING: database "railway" has a collation
version mismatch` on every new connection, and an index built under the old order can miss a row
on lookup or let a unique key in twice. This happened on 2026-12-10: Debian 12 → 13, glibc 2.36 →
2.41, 44 indexes (536 MB) in `public` on the default collation (T-095).

**After every Postgres restart**, read its first log lines (`python3 ~/prism-program/ops/railway_logs.py
Postgres`, from a checkout linked to the Railway project) and run the dry run below. Both versions
equal, and no WARNING: nothing to do.

`tools/collation_repair.py` reads its URL from `REPAIR_DATABASE_URL` only (never `DATABASE_URL`) and
never prints it. The dry run (the default) opens a read-only session, so give it the read-only role.
Apply needs the admin URL. Type it at a hidden prompt, never on the command line (it would land in
the shell history), and unset it at the end. Never print a service's variables to find a URL.

**The repair (founder's run).** Before you start:
- A backup you have confirmed (T-026, bucket `prism-db-backups`): note its time.
- Outside 20:00–23:45 UTC (the nightly backup). `--apply` refuses inside that window, and stops
  between indexes if the window begins during the run.
- A quiet hour. The duplicate check and amcheck read whole tables one after another. With Postgres
  capped at 6 GB, a burst of full scans makes readers' queries hit their statement timeout (see the
  troubleshooting row on statement timeouts).
- Free disk for a second copy of the largest index plus the WAL the rebuild writes. The dry run
  prints every index's size, smallest first, so the largest is its last row.

In order:

```bash
# 1. What is mismatched, and which indexes depend on it (read-only, cheap)
REPAIR_DATABASE_URL="$PROD_RO_DATABASE_URL" uv run python -m tools.collation_repair
# 2. Duplicate keys in every unique index, with index scans off (quiet hour). The read-only role
#    reports people, session and billing tables as "not readable by this role" on the final
#    NOT CHECKED line; --apply re-checks them as admin.
REPAIR_DATABASE_URL="$PROD_RO_DATABASE_URL" uv run python -m tools.collation_repair --check-duplicates
# The admin URL, for 3 and 4: typed at a hidden prompt.
read -s REPAIR_DATABASE_URL && export REPAIR_DATABASE_URL
# 3. Optional: amcheck on every B-tree (quiet hour). Needs the extension installed; a dry run never
#    creates it. A FAIL here, before the rebuild, is the expected symptom of the mismatch.
uv run python -m tools.collation_repair --amcheck
# 4. The repair: re-checks duplicates as admin, rebuilds each index smallest first, then refreshes
#    the recorded versions. Without --yes it prints the plan and stops. Add --amcheck to verify
#    the rebuilt indexes afterwards: it creates the extension if missing and leaves it installed,
#    and a FAIL after the rebuild exits 1.
uv run python -m tools.collation_repair --apply --yes
unset REPAIR_DATABASE_URL
```

Each check statement has a `--timeout` (default 600 s). A unique index whose check times out counts
as not checked, and `--apply` refuses on it. The check on `raw_items` (the article de-duplication key)
reads the biggest table, so if the dry run reports it timed out, re-run with a larger `--timeout`.

Expected duration: 536 MB of indexes is minutes of rebuild, plus the duplicate scans. Only
`--apply --yes` writes a journal: `.context/collation_repair-<time>.jsonl`, one line per step with
its duration.

What `REINDEX INDEX CONCURRENTLY` locks: a SHARE UPDATE EXCLUSIVE lock on the table and the index
while it builds a second copy beside the first. Reads and writes carry on. Vacuum (autovacuum too),
schema changes and another index build on that table wait. On the way it waits for every older
transaction in the database to finish, not only those touching the table. The tool's 10 s
`lock_timeout` bounds each of those waits. When one runs out (any transaction open longer, even
idle), it drops the invalid copy the attempt left and retries that index after a pause, up to four
attempts.

**If it stops** (four timeouts on one index, a lost connection, the backup window), the version is
NOT refreshed and the warning stays until a full run. Run the dry run. It lists any INVALID
`…_ccnew` / `…_ccold` leftover index with the `DROP INDEX CONCURRENTLY IF EXISTS …;` to run as admin.
`_ccnew` is an unfinished copy, and the original index is intact. `_ccold` is the old index after a
rebuild that succeeded. Drop them, then run `--apply --yes` again. The tool keeps no state, so a
re-run rebuilds every index again. It refuses while leftovers remain.

**If duplicates are listed**, stop. The tool prints counts per index, never key values, and never
deletes a row. Which row survives is a data decision: file it with the index names and counts.
`--apply` refuses until every unique index checks clean.

**Verify:** the tool's `AFTER` table shows every database `ok` (re-run the dry run to see it again).
A fresh connection prints no WARNING (`psql "$PROD_RO_DATABASE_URL" -c 'select 1'`).
`railway_logs.py Postgres` shows checkpoint lines and no "collation version mismatch". From the same
connection the tool also refreshes `postgres`, `template1` and `template0` if they mismatch. They
hold no user indexes, and `template0` cannot be connected to at all. It refreshes any libc/ICU
collation in `pg_collation` whose own version moved. It lists any other mismatched database for a
run connected to that database.

What it rebuilds: every index whose key collation is versioned, whose key type compares text
without one (jsonb, a range over text, a composite with a text field, a domain or array over those),
or whose expression or predicate compares text. It does not catch deeper nesting, such as a
composite inside a composite.

### 2.2 The `api` service

1. `⌘K → New Service → GitHub Repo` → select **Matryx-Social-Labs/prism** (grant repo access
   if asked). Railway detects the `Dockerfile` + `railway.json` automatically; after the cutover
   the settings come from `.railway/railway.ts` (§2.3a).
2. Rename the service to `api`.
3. Service → **Settings**:
   - **Networking → Generate Domain** (note it — the web app needs it).
   - Start command: leave empty (Dockerfile default runs uvicorn; it does not migrate).
   - Migrations run in the pre-deploy step, and only there, when the service has
     `PRISM_SERVICE_ROLE=api` (§2.3b). Without the variable the step fails and the deployment stops.
4. Service → **Variables** (use *References* for the DB/Redis ones):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `postgresql+asyncpg://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/${{Postgres.PGDATABASE}}` — note the **`+asyncpg`** driver suffix; adjust `Postgres` to your pgvector service's name |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` |
   | `OPENROUTER_API_KEY` | your key from <https://openrouter.ai/keys> — chat models (`LLM_PROVIDER=openrouter`) and Jev decisions (`PRISM_MODEL_DECIDE`) both use it |
   | `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` / `LANGFUSE_BASE_URL` | from Part 1 |
   | `CORS_ORIGINS` | `http://localhost:3000` for now; append `,https://<your-vercel-domain>` after Part 3 (any `*.vercel.app` preview URL is already allowed by the API's regex) |
   | `PRISM_ADMIN_TOKEN` | a long random string (guards `/api/v1/admin/*`) |
   | `PRISM_SERVICE_ROLE` | `api` — the pre-deploy step migrates only on the service that says so (§2.3b) |

   Optional model overrides: `PRISM_MODEL_GATE`, `PRISM_MODEL_CLASSIFY`,
   `PRISM_MODEL_EXTRACT`, `PRISM_MODEL_CORRELATE`, `PRISM_MODEL_AGENT`,
   `PRISM_MODEL_JUDGE` (defaults in `.env.example`).

### 2.3 The `worker` service

1. `⌘K → New Service → GitHub Repo` → the **same repo** again. Rename to `worker`.
2. Service → **Settings**:
   - **Start command**: leave empty. The Dockerfile `CMD` runs `python -m worker` when the service
     has `PRISM_SERVICE_ROLE=worker`, and the API otherwise. Set that variable on the worker.
   - No public domain needed.
3. **Variables**: same set as `api` (Railway shared variables help here), plus optionally
   `PRISM_INGEST_INTERVAL_MINUTES` (default `5`). The worker needs `PRISM_ADMIN_EMAILS` and a
   real `PRISM_EMAIL_PROVIDER` too: it emails the founders when collection stops under the
   LLM budget floor, when less than two days of credit remain, and when items are given up
   after repeated permanent failures (`common/alerts.py`, 0.0.117.0).
   With `console` (the default) off localhost, the API and the worker refuse to start (0.0.141.88).

### Worker memory (T-090)

The worker held 13.9 GB (Railway, December 2026; `anon` memory, not cache). The cause is the
embedding model's working memory, not a leak: each ONNX run needs memory in proportion to
batch × sequence length, fastembed's default batch of 256 put every chunk of a long article (and
every window of a podcast episode) into one run, and the twelve enrichment slots ran the model at
the same time. The process kept the high-water mark.

Measured with `tools/worker_memory_replay.py` (12 slots as in production, 500 production article
bodies, every 25th replaced by a 50,000-character one, three 120-window podcast calls; LLM calls
stubbed), inside Linux (`python:3.12-slim`, the lockfile's packages, a 7 GB container cap):

| Variant | Peak RSS | End RSS | Articles/s |
|---|---|---|---|
| Before (batch 256, no lock) | killed at 7 GB before article 100 | — | 0.26 (first 50) |
| `MALLOC_ARENA_MAX=2` alone | killed at 7 GB before article 100 | — | — |
| ONNX `enable_cpu_mem_arena=False` alone | killed at 7 GB near article 275 | — | — |
| One embedding run at a time (lock) alone, 100 articles | 6.4 GB | 5.9 GB | 0.11 |
| Batches of 16 alone, 100 articles | 3.4 GB | 3.4 GB | 0.21 |
| Lock + batches of 16, 100 articles | 2.4 GB | 2.4 GB | 0.12 |
| Lock + batches of 16 + `MALLOC_ARENA_MAX=2`, 100 articles | 2.1 GB | 2.1 GB | 0.11 |
| The same, all 500 articles | 2.2 GB | 2.2 GB | 0.12 |
| **Shipped** (batches take turns on the event loop), 100 articles | 2.2 GB | 2.1 GB | 0.12 |

The loaded model alone is 1.5 GB. Shipped: `common/embeddings.py` embeds in batches of 16
(`EMBED_BATCH`), one batch at a time (async callers take turns per batch on the event loop), and the image sets `MALLOC_ARENA_MAX=2`. The arena switch is not
shipped: with the lock it used more memory and ran slower. The lock caps embedding at one ONNX
session's `PRISM_EMBED_THREADS` (default 4) cores, so the replay, which does nothing but embed, is
slower; production averages 0.19 vCPU, so the extract call, not the embedding, sets its pace.
If a backlog ever waits on embedding, raise `PRISM_EMBED_THREADS` (a redeploy, no code).

**The figure.** The worker's `/healthz` answers `{"status": "ok", "rss_bytes": N}`: resident bytes
of the worker process from `/proc/self/statm` (null off Linux). It is total resident memory (anonymous plus file-backed pages, the model included); in the replay
it read about 45 MB above `anon`, because onnxruntime holds the model in anonymous memory. Read it with
`railway ssh --service worker -- sh -c 'curl -s localhost:$PORT/healthz'`. `/admin/pipeline` does not
show it yet: that needs the worker to publish it to Redis and the API and the page to read it.

**Founder follow-up (FOUNDER-TODO S-20).** A week after the promote, read the worker's memory on
Railway; then set a memory limit on the worker at twice that steady state, so a regression
restarts the worker instead of growing the bill.

### 2.3a Deploy settings: `railway.json` and `.railway/railway.ts`

Railway stops reading `railway.json` on 2027-01-01 (https://docs.railway.com/infrastructure-as-code,
read 2026-12-11). `.railway/railway.ts` holds the same settings for `api` and `worker`: builder
`DOCKERFILE`, `/Dockerfile`, the 16 watch patterns, `/healthz`, restart `ON_FAILURE` x5, no start
command, and on `api` the pre-deploy command (§2.3b). Variables are unmanaged: the file never reads or writes them. `railway config plan` needs
the `railway` npm package (root `devDependencies`).

The file is a named partial (`prism-app`). It owns only `api` and `worker` (with `api`'s domain).
Postgres, Redis and their volumes are owned by no partial, and the docs say apply leaves them alone.
**Nobody may ever add Postgres, Redis or a volume to this file.**

**Until the cutover, production still reads `railway.json`.** The plan has never been run on the
real file: before the cutover it refuses (`api is already managed by /railway.json`). Run on
2026-12-11 against a copy: with no services declared, "already up to date"; with only `worker`,
the changes in step 2 below and nothing else.

The founder's steps, from a checkout linked to project `prism`, environment `production` (cutover
and undo act on the linked environment only):

0. Freeze promotes: write a file in `~/prism-program/holds/`. The ops release session reads that
   directory before every promote; `make promote` itself does not, so do not run `make promote` by
   hand until step 4 is done. Do steps 1–3 in one sitting, outside 20:00–23:45 UTC. Run `npm ci`.
1. `railway config migrate cutover`, then `railway config migrate status`. On 2026-12-11 only `api`
   had a Config File path; the worker still reads `/railway.json` by some other route, not
   confirmed which. The docs say cutover starts no deployment; the CLI prints a redeploy warning.
   Which is right is not confirmed, nor what a deploy uses between cutover and apply.
   If the plan in step 2 then refuses on `worker` (`already managed by /railway.json`), run
   `railway config migrate undo` and stop.
2. `railway config plan --environment production --verbose --detailed-exit-code --out /tmp/t027b.plan`.
   Exit 0 means no change; exit 2 means changes are pending. Expected changes, from the worker-only
   run: on `worker` (and, not confirmed, on `api`) `build.watchPatterns` null → the 15 patterns,
   `deploy.healthcheckPath` null → `/healthz`, `deploy.restartPolicyType` null → `ON_FAILURE`,
   `deploy.restartPolicyMaxRetries` null → 5. On `api` also `deploy.preDeployCommand`: either no
   change (the service already has it from `railway.json`) or null → `["sh /app/db/predeploy.sh"]`;
   on `worker` it may be planned for removal, which is harmless (the worker's run only prints the
   skip line). Any `Delete` line, any other service, or any other
   change: run `railway config migrate undo` and stop. On exit 0, still run step 3: a partial's first
   apply "runs even when the plan shows no configuration changes, so that the claim is recorded"
   (Railway docs, read 2026-12-11).
3. `railway config apply --plan /tmp/t027b.plan`. Never `--confirm-destructive`.
4. The first deploy of each service comes with the next promote that touches a watch pattern, or a
   manual redeploy in the dashboard. Check: `https://api.readprism.news/healthz` returns 200, the
   worker logs `prism worker starting`, and each deployment's details show the settings above.
   Whether `railway config migrate undo` still works after apply: the docs do not say, not
   confirmed. Fallback: roll back the deployment in the dashboard, or fix forward in the file
   (plan, then apply).
5. Only then delete `railway.json`, update this section, and remove the hold.

The cutover writes `.railway/.cac-migration.json` (gitignored); undo needs it, so run undo on the
machine that ran the cutover.

A later change to a deploy setting goes in the file production reads at that time, and in both
files while both exist. The pre-deploy command (§2.3b) is in both: `railway.json` gives it to both
services until the cutover, `.railway/railway.ts` to `api` only after it.

### 2.3b Migrations: the pre-deploy step (T-026 phase 3)

Each deployment runs `sh /app/db/predeploy.sh` between its build and its start (`deploy.preDeployCommand`).
The script runs `alembic upgrade head` when `PRISM_SERVICE_ROLE` is exactly `api`. With `worker` it prints
`predeploy: PRISM_SERVICE_ROLE='worker' is not 'api': no migration run` and exits 0. With no value it
fails the step: it prints that no migration was run and the deployment is stopped. Any other value
(`API`, a trailing space) fails the step too, so a typo cannot pass for a skip. This step is the only place
migrations run: the image's start command does not migrate (T-026 phase 4). So a service that loses the
variable stops deploying instead of shipping code against an unmigrated schema.
Migrations take no lock of their own (`db/env.py`), so only one service may run them: the worker, which
reads the same `railway.json`, always prints the skip line.

What Railway's pages say about the step (read 2026-12-15): it runs in a separate
container made from the application image, with the service's variables and the private network, and no volumes. "If your
command fails, it will not be retried and the deployment will not proceed." It has no time limit unless
**Pre-deploy Timeout** is set in the service's settings; leave that empty, because a timeout would
kill a `CREATE INDEX CONCURRENTLY` part-way and leave an INVALID index. The pages do not say which
directory the command starts in, or whether a redeploy with no new build runs it again. The script
changes to the repository root itself, and a second run at head changes nothing.

Rules:

- **One api deployment at a time.** Do not promote, and do not change a variable on `api`, while an
  api deployment is in progress: two deployments would run two migrations at once.
- **A deployment that fails at the pre-deploy step is not retried.** The previous deployment keeps
  serving (Railway's page says only that the new one "will not proceed"). The worker from the same
  commit waits below head with its healthcheck failing (below), so its deployment fails too and the
  previous worker keeps running. So after every promote check that the api deployment reached SUCCESS and `alembic_version` is at head
  (`RELEASE.md` step 3). Read the step's log. If the migration lost its lock wait
  (`LockNotAvailable`), check for an INVALID index first (db/README.md), then redeploy. If the command
  itself could not start, revert the commit: Railway reads `railway.json` from the commit it deploys.
- **Never bring a previous deployment back across a migration.** Its code meets a schema it was not
  written for (an image older than v0.0.141.197 cannot even boot: it migrates at boot and alembic
  refuses the newer revision). A migration with an `autocommit_block()` can also leave part of its
  work behind when it fails. Fix forward; do not use the dashboard's rollback across a migration.
- **The API checks the schema when it starts** (`assert_schema_at_head`, `api/deps.py`). Below the
  code's head, it logs `api_schema_behind` with both revisions and does not start: the deployment fails
  its healthcheck and the previous one keeps serving. That means the pre-deploy step did not migrate;
  check `preDeployCommand` and `PRISM_SERVICE_ROLE=api`, then redeploy. A database ahead of the code
  only logs `api_schema_ahead`, and a check that cannot reach the database logs
  `api_schema_check_skipped`; both start.
- No migration between 20:00 and 23:45 UTC (Part 7).
- **The worker waits for the schema to reach its code's head** (`wait_for_schema_head`,
  `worker/__main__.py`), because Railway may start it before the api's pre-deploy step has finished.
  While it waits, its `/healthz` answers 503 with `{"status": "error", "schema": "<why>", "rss_bytes": n}`,
  so the new worker deployment does not go live and the previous worker keeps working. It never exits,
  and it logs one line a change of state, not a poll: `worker_schema_behind` (both revisions),
  `worker_schema_check_failed` (the read failed: the database is unreachable or has no `alembic_version`
  table; it names the exception's type, and logs again when the type changes, as the 503 text does),
  `worker_schema_wait_long` (an error after 240 s of waiting, repeated every 240 s while the wait lasts),
  `worker_schema_ahead` (a revision the code does not know; it starts, as the api does) and
  `worker_schema_at_head`. Locally, the remedy is `uv run alembic upgrade head`. Railway does not probe a
  restarted container, so for a worker that restarted into a schema below head or an unreadable database,
  the repeated `worker_schema_wait_long` line (and its 503) is the only sign.
- **A migration longer than Railway's 300 s health window fails the worker deployment** (after
  `worker_schema_wait_long`). The previous worker keeps running on the new schema. Once the api
  deployment is SUCCESS, redeploy the worker. A longer window is a `healthcheckTimeout` in
  `railway.json`, which applies to both services.

The variable must be set on every service in every Railway environment: `api` on the `api` service,
`worker` on the `worker` service. A change to it redeploys the service; make it with no deployment
running and outside 20:00–23:45 UTC. The Dockerfile treats every value but `worker` as the API.

### 2.4 Verify

- Both services deploy green; `https://<api-domain>/healthz` returns `{"status":"ok"}`.
- Worker logs show `prism worker starting` and an ingestion run.
- `https://<api-domain>/api/v1/feed` returns events after the first run (~2–5 min).
- Auto-deploy: push any commit to `main` → both services rebuild (watch paths in
  `railway.json` skip rebuilds for `web/`-only changes).

**What the health checks mean (T-026).** Railway calls `/healthz` only while a new deployment
starts; a red answer fails that deploy and never restarts a running service. The API's is 503 when
it cannot get a session or `SELECT 1` fails, or when the freshness query fails with SQLSTATE class 08
or 53100 (disk full); a statement timeout stays 200. The worker's is 503
`{"status": "error", "stale": {consumer: age_s}, "rss_bytes": N}` when a consumer has not beaten for
2 × `HEARTBEAT_S` (120 s), and 503 with `"schema"` in place of `"stale"` while it waits for the schema
(2.3b).
- A backlog threshold is deferred until a week of `streams.*.waiting` readings exists.
- A handler that outlives `HEARTBEAT_MAX_S` (1800 s, the code's own "hung") reads stale.
- After Redis returns, green takes up to one reclaim interval (`HEARTBEAT_S`, 60 s).
- A database-down freshness answer is cached 10 s (`DB_DOWN_CACHE_S`), any other 60 s.
- False green: the worker stays 200 while Postgres is down (its messages are held, it keeps beating).
- False green: the worker is 200 before any consumer has started.
- False green: a connection drop with no SQLSTATE during the freshness query stays 200 (the ping
  catches a database that is fully down).

### 2.5 The database's public address is encrypted (TLS)

**State.** Since 2026-12-14 13:54 UTC the production Postgres offers TLS on Railway's public TCP proxy
(before, clear text), switched on as the admin with three settings and a reload, pointing at the
self-signed "snakeoil" pair Debian's `ssl-cert` package puts in the image:
```sql
ALTER SYSTEM SET ssl_cert_file = '/etc/ssl/certs/ssl-cert-snakeoil.pem';
ALTER SYSTEM SET ssl_key_file  = '/etc/ssl/private/ssl-cert-snakeoil.key';
ALTER SYSTEM SET ssl = on;
SELECT pg_reload_conf();
```
`ALTER SYSTEM` writes `postgresql.auto.conf` on the volume, so it outlives a redeploy. Read 2026-12-14
through the read-only role: `SHOW ssl` `on`, `pg_stat_ssl` `t`, `TLSv1.3`. Way back: `ALTER SYSTEM
RESET` the three, reload; the tools then refuse production.

**Three limits, until T-026-c's runbook (below) is applied.** Steps 3 and 4 close them; step 3's way
back reopens 1 and 3.
1. **An image without the snakeoil pair stops the server at start.** The tag floats (§2.1a): run the
   way back before changing the image. After step 3 the pair is on the volume.
2. **TLS is offered, not demanded:** the rules are `host`, `sslmode=disable` gets plaintext.
3. **`require` does not prove who the server is:** the snakeoil key ships in a public image.
Railway's `postgres-ssl` image was not used: its wrapper wants the volume at `/var/lib/postgresql/data`
(ours: `/var/lib/postgresql`) and pins pgvector 0.8.x (ours ships 1.0.0).

#### A certificate of our own and TLS demanded (T-026-c)

**FOUNDER ONLY**, as the admin in psql over the existing TLS session (`sslmode=require`), in a quiet
hour outside 20:00–23:45 UTC; the database is reloaded, never restarted. **Keep this session open until
a second connection passes each check:** a reload never ends it, so it is the way back. Second
connections: `psql "host=<proxy host> port=<proxy port> user=<admin> dbname=<db> sslmode=verify-full
sslrootcert=$HOME/prism-program/secrets/prod-db-ca.crt"`, psql prompting for the password (never on a
command line). On the founder's Mac psql is `/opt/homebrew/opt/libpq/bin/psql` (Homebrew's keg-only
`libpq`, not on PATH); the blocks need psql itself (`\gset`, `\a`, `\t`), not a GUI. Every block below was rehearsed as written on 2026-12-20 on a local
`pgvector/pgvector:pg18` container (18.7, Debian 13, OpenSSL 3.5) in production's state: each step and
way back, forward again, renewal, restarts and the escape.

**1. Prechecks.** Must print no `network | f` row (step 4 locks such a client out: find it first),
then `t`, then `errors` 0. Then **write down** the two paths the last two lines print: the escape below
needs `data_directory` once the server no longer starts, when nothing can ask it (the read-only role is
refused both settings).
```sql
SELECT CASE WHEN a.client_addr IS NULL THEN 'unix socket'
            WHEN a.client_addr IN ('127.0.0.1', '::1') THEN 'loopback' ELSE 'network' END AS arrives_by,
       s.ssl, count(*) AS sessions
FROM pg_stat_activity a JOIN pg_stat_ssl s USING (pid) WHERE a.backend_type = 'client backend'
GROUP BY 1, 2 ORDER BY 1, 2;
SELECT current_setting('hba_file') = current_setting('data_directory') || '/pg_hba.conf' AS hba_in_data_directory;
SELECT count(*) AS rules, count(*) FILTER (WHERE error IS NOT NULL) AS errors FROM pg_hba_file_rules;
SHOW data_directory;
SHOW hba_file;
```

**2. The certificates, made on the server.** `COPY … TO PROGRAM` runs as `postgres` in the data
directory. Each run writes its own `prism-tls/<UTC date-time>/` and never touches the pair in use;
the CA key is deleted, a failure leaves nothing (`program "…" failed` / `exit code N`), and an empty
name variable stops the script. Must print `COPY 1`.
```sql
COPY (SELECT 1) TO PROGRAM $sh$
set -eu
: "${RAILWAY_TCP_PROXY_DOMAIN:?}" "${RAILWAY_PRIVATE_DOMAIN:?}"
umask 077; top=$(pwd); d=prism-tls/$(date -u +%Y%m%dT%H%M%SZ)
trap 'rm -rf "$top/$d.tmp"' EXIT  # a failure leaves nothing, the CA key included
mkdir -p prism-tls; mkdir "$d.tmp"; cd "$d.tmp"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 825 -subj '/CN=Prism database CA' \
  -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout ca.key -out ca.crt
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=$RAILWAY_TCP_PROXY_DOMAIN" \
  -addext "subjectAltName=DNS:$RAILWAY_TCP_PROXY_DOMAIN,DNS:$RAILWAY_PRIVATE_DOMAIN" \
  -keyout server.key -out server.csr
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -copy_extensions copy -days 820 -out server.crt
openssl verify -CAfile ca.crt server.crt
rm -f ca.key ca.srl server.csr; cd "$top"; mv "$d.tmp" "$d"
$sh$;
```
Then (again after any reconnect) set psql variables to the newest directory and list them all
(`ca.crt`, `server.crt`, `server.key` in each):
```sql
SELECT 'prism-tls/' || max(d) || '/server.crt' AS cert, 'prism-tls/' || max(d) || '/server.key' AS key,
       'prism-tls/' || max(d) || '/ca.crt' AS ca
FROM pg_ls_dir('prism-tls') AS d WHERE d ~ '^\d{8}T\d{6}Z$' \gset
\echo :cert :key
SELECT d AS dir, f AS file FROM pg_ls_dir('prism-tls') AS d, pg_ls_dir('prism-tls/' || d) AS f ORDER BY 1, 2;
```
Read the CA (public, kept out of the repo) with `\a`, `\t`, `SELECT pg_read_file(:'ca');`, `\a`, `\t`
(no `+` at line ends) and paste `-----BEGIN CERTIFICATE-----` to `-----END CERTIFICATE-----` into
`~/prism-program/secrets/prod-db-ca.crt`. Each run makes a new CA: take it from the directory step 3 uses.

**3. Use the new pair.**
```sql
ALTER SYSTEM SET ssl_cert_file = :'cert';
ALTER SYSTEM SET ssl_key_file  = :'key';
SELECT pg_reload_conf();
```
Check from a second connection (by the proxy's name; the certificate holds no address): `SELECT ssl
FROM pg_stat_ssl WHERE pid = pg_backend_pid()` → `t`. **This connection is the only proof:** after a
bad file `pg_reload_conf()` still says `t`, `pg_file_settings` shows nothing, the old pair stays in use
(log: "SSL configuration was not reloaded") and the bad value waits in `postgresql.auto.conf` for the
next restart, which fails (the escape below). If it fails, the way back first. Then re-run
`~/prism-program/ops/create_ro_role.py` and, in a shell that sourced `prod-ro.env`, `uv run python -W
ignore::RuntimeWarning -m tools._tls "$PROD_RO_DATABASE_URL"`: it prints `server certificate verified
against prod-db-ca.crt, valid until <date> (<n> days)` and exits 1 under 30 days or on a failed
verification. Way back: `ALTER SYSTEM SET` the two settings to the previous directory (the listing
above), or on the first run to the snakeoil pair (the State block's first two lines), then `SELECT
pg_reload_conf();`. Old directories stay for this. After a way back to the snakeoil pair, also move
`~/prism-program/secrets/prod-db-ca.crt` aside and re-run `create_ro_role.py`, or every shell that
sourced `prod-ro.env` fails closed.

**4. Demand TLS.** 4a backs `pg_hba.conf` up byte for byte, once (CSV with control characters as
delimiter and quote leaves tabs and backslashes alone; rehearsed). `COPY` to a file needs an absolute
path, hence the `DO` blocks; they write `<data_directory>/pg_hba.conf`, never `hba_file` (the escape
points that at the backup). Must print `backup written` (after a way back: `kept as it is`), then `t`;
run after the change it raises "differs" and writes nothing.
```sql
DO $$ DECLARE backup text := current_setting('data_directory') || '/pg_hba.conf.before-T-026-c';
BEGIN
  IF (pg_stat_file(backup, true)).size IS NOT NULL THEN
    IF md5(pg_read_file(backup)) = md5(pg_read_file('pg_hba.conf')) THEN
      RAISE NOTICE 'the backup exists and equals pg_hba.conf: kept as it is'; RETURN;
    END IF;
    RAISE EXCEPTION 'the backup exists and differs from pg_hba.conf: not overwritten';
  END IF;
  EXECUTE format($q$COPY (SELECT NULLIF(l, '') FROM regexp_split_to_table(rtrim(pg_read_file(%L), E'\n'), E'\n')
    WITH ORDINALITY AS t(l, n) ORDER BY n) TO %L WITH (FORMAT csv, DELIMITER E'\x01', QUOTE E'\x02')$q$,
    current_setting('data_directory') || '/pg_hba.conf', backup);
  RAISE NOTICE 'backup written';
END $$;
SELECT md5(pg_read_file('pg_hba.conf.before-T-026-c')) = md5(pg_read_file('pg_hba.conf')) AS backup_identical;
```
4b writes the new file from the backup, never from itself (`COPY` empties its target before its query
reads; rehearsed): every `host` line not for `127.0.0.1/32` or `::1/128` becomes `hostssl`, and
`pg_hba_file_rules` checks the file on disk before it is loaded. First check the volume's free space in
Railway's dashboard (this database has filled its disk before). Must print `0 | 0 | ≥1` and only
`host` → `hostssl` changes (the image's file: one line). **If 4b errors or prints anything else, run
4's way back at once, before anything else:** a truncated `pg_hba.conf` bites only at the next reload
or restart, and then locks everyone out.
```sql
DO $$ DECLARE backup text := current_setting('data_directory') || '/pg_hba.conf.before-T-026-c';
BEGIN
  IF (pg_stat_file(backup, true)).size IS NULL THEN
    RAISE EXCEPTION 'no backup: run 4a first';  -- COPY empties its target before it reads, so check first
  END IF;
  EXECUTE format($q$COPY (SELECT CASE WHEN (regexp_split_to_array(btrim(l), '\s+'))[1] = 'host'
                         AND (regexp_split_to_array(btrim(l), '\s+'))[4] NOT IN ('127.0.0.1/32', '::1/128')
                        THEN regexp_replace(l, 'host', 'hostssl') ELSE NULLIF(l, '') END
    FROM regexp_split_to_table(rtrim(pg_read_file(%L), E'\n'), E'\n') WITH ORDINALITY AS t(l, n) ORDER BY n)
    TO %L WITH (FORMAT csv, DELIMITER E'\x01', QUOTE E'\x02')$q$,
    backup, current_setting('data_directory') || '/pg_hba.conf');
END $$;
SELECT count(*) FILTER (WHERE error IS NOT NULL) AS errors,
       count(*) FILTER (WHERE type = 'host' AND address NOT IN ('127.0.0.1', '::1')) AS host_not_loopback,
       count(*) FILTER (WHERE type = 'hostssl') AS hostssl FROM pg_hba_file_rules;
SELECT b.n AS line, b.l AS before, a.l AS after
FROM regexp_split_to_table(pg_read_file('pg_hba.conf.before-T-026-c'), E'\n') WITH ORDINALITY AS b(l, n)
JOIN regexp_split_to_table(pg_read_file('pg_hba.conf'), E'\n') WITH ORDINALITY AS a(l, n) USING (n)
WHERE a.l IS DISTINCT FROM b.l;
```
Only when both print as above: `SELECT pg_reload_conf();`. From a second connection: `sslmode=disable`
is refused (`FATAL: no pg_hba.conf entry for host "<address>", user "<user>", database "<db>", no
encryption`), `verify-full` prints `t`. A reload keeps open sessions, and the API's pool
(`common/db.py`, no recycle) holds sessions from before it (rehearsed: a plaintext session from before
the reload still counts `network | f`), so with the admin session open, restart the API and the worker
in Railway (the old pools log the known "SSL error: unexpected eof" pair, T-096-l), then run step 1's
first query again: every `network` row `t` and the app's sessions back, `/healthz` 200, the worker's
stages advancing. Any `f`, or no app sessions: the way back at once. Way back (must print `t | 0`;
rehearsed: md5 equal to the original's), then `SELECT pg_reload_conf();`:
```sql
DO $$ DECLARE backup text := current_setting('data_directory') || '/pg_hba.conf.before-T-026-c';
BEGIN
  IF (pg_stat_file(backup, true)).size IS NULL THEN RAISE EXCEPTION 'no backup: nothing to restore from'; END IF;
  EXECUTE format($q$COPY (SELECT NULLIF(l, '') FROM regexp_split_to_table(rtrim(pg_read_file(%L), E'\n'), E'\n')
    WITH ORDINALITY AS t(l, n) ORDER BY n) TO %L WITH (FORMAT csv, DELIMITER E'\x01', QUOTE E'\x02')$q$,
    backup, current_setting('data_directory') || '/pg_hba.conf');
END $$;
SELECT md5(pg_read_file('pg_hba.conf')) = md5(pg_read_file('pg_hba.conf.before-T-026-c')) AS restored,
       (SELECT count(*) FILTER (WHERE error IS NOT NULL) FROM pg_hba_file_rules) AS errors;
```
**If the server does not start after a restart** (a bad `ssl_*` value in `postgresql.auto.conf` or a
broken `pg_hba.conf`; Railway can restart it on its own; no shell). Command-line settings beat both
files: write down the service's current custom start command (if any) so it can be put back, then set
it, temporarily, to `postgres -c
ssl_cert_file=/etc/ssl/certs/ssl-cert-snakeoil.pem -c ssl_key_file=/etc/ssl/private/ssl-cert-snakeoil.key
-c hba_file=<data_directory written down at step 1>/pg_hba.conf.before-T-026-c`, redeploy, and as the admin
`ALTER SYSTEM SET` the two settings to a directory from step 2's listing; `SELECT name, setting,
(pg_stat_file(setting, true)).size AS bytes FROM pg_file_settings WHERE name IN ('ssl_cert_file',
'ssl_key_file') ORDER BY seqno;` must show bytes on each name's last row; run 4's way back (4b waits:
`pg_hba_file_rules` reads the overriding file). Remove the override, redeploy, run 3's and 4's checks.
Rehearsed in Docker: a key setting pointing at a missing file, then an empty `pg_hba.conf`, each stop
the start ("could not access private key file", "could not load pg_hba.conf"); with these `-c`
arguments as the command (entrypoint kept) it started, the SQL fix worked, the plain start came back.
**The Railway half is not rehearsed** (how its custom start command meets the image's entrypoint is
undocumented): check first that it replaces the image's CMD, not the ENTRYPOINT (without
`docker-entrypoint.sh`, `postgres` runs as root and refuses). Emergencies only.

**Renewal.** Server certificate 820 days, CA 825. Before the date the check prints, and whenever the
TCP proxy gets a new domain (`verify-full` then fails closed): steps 2 and 3, then replace
`prod-db-ca.crt` at once. Until step 3's reload the old CA verifies, a restart included (rehearsed).

**Other clients and the limits left.** The API, the worker, migrations (asyncpg, no `ssl`) and the
nightly `pg_dump` (libpq, `PGSSLMODE` unset) use `prefer`: they negotiate TLS, so `hostssl` does not
lock them out; they do not verify. Accepted: clients step 1 cannot see (Railway's Data tab, a desktop
GUI, psql on a laptop) must ask for TLS after step 4 (libpq's default `prefer` does). The CA is fetched
once over a `require` session: trust on first use. The backup is 0644 (`COPY` makes new files 0644
whatever `data_directory_mode` says); it holds no secret.

**How the tools behave.** Every tool in `tools/` that builds or takes a database URL (`--db`,
`--index-url`, `REPAIR_DATABASE_URL`, `PROD_RO_DATABASE_URL`, the Railway lookup) passes it through
`tools/_tls.py`: a non-local host gets `sslmode=require` in place of `disable`, `allow` or `prefer`;
`verify-ca`/`verify-full` and a URL's `sslrootcert` are kept. With `PGSSLROOTCERT` set, every non-local
URL is raised to `verify-full` instead, admin URLs included: an admin tool in a shell that sourced
`prod-ro.env` (or exported `PGSSLROOTCERT`) verifies too. So does ANY other non-local database such a
tool reaches (another service's Postgres over its proxy): it is checked against our CA and fails, so
unset `PGSSLROOTCERT` for those. Tools on the app's engine (`common/db.py`)
get the same rule from `tools/__init__.py`. asyncpg's `require` is mandatory: no TLS is an error
("rejected SSL upgrade"), never plaintext. Local (left alone): `localhost`, `127.0.0.1`, `::1`, `db`,
`postgres`, unix sockets, `*.railway.internal`. `create_ro_role.py` writes `secrets/prod-ro.env`: with
no `secrets/prod-db-ca.crt`, `PROD_RO_DATABASE_URL=…?sslmode=require`; with it, the script connects
with `verify-full` itself (so it fails before step 3) and writes
`PROD_RO_DATABASE_URL=…?sslmode=verify-full` plus `PGSSLROOTCERT=<absolute path of the CA>`.

**A new tool** that opens its own connection passes its URL through `require_tls` (asyncpg) or
`engine_tls` (SQLAlchemy: its asyncpg dialect rejects `sslmode=` in the URL, so the mode moves to
`connect_args`), and gets a row in `tests/test_prod_url_tls.py`.

---

## Part 3 — Web app on Vercel (CLI deploy from GitHub Actions)

**Why CI instead of the Vercel GitHub integration:** the Hobby plan blocks the
GitHub integration on private organization repos, and it only accepts deploys
whose commit author email matches the Vercel account owner. The workflow in
`.github/workflows/ci.yml` solves both (same pattern as routeHer/safera): it
deploys via the Vercel CLI on every push to `main`, and re-authors HEAD inside
the runner to `contact@matrixsociallabs.com` — the Vercel account email — so
the owner check passes no matter who authored the commit. The re-author is
local to the runner; GitHub history is never rewritten. Deploys run only after
the backend and web verify jobs are green.

### 3.1 One-time Vercel project setup (local machine)

```bash
npm i -g vercel
vercel login                    # log in as contact@matrixsociallabs.com
cd <repo-root>
vercel link                     # create/link project: scope = the account, name = prism
```

Then in the Vercel dashboard → project **Settings**:
- **Root Directory**: `web` (critical — the Next.js app lives there). If
  `vercel link` generated a repo-root `vercel.json` with a `services` block,
  its `"root"` must also be `"web"` — a `"."` root makes Vercel detect the
  FastAPI backend and fail with *"must specify an entrypoint for runtime python"*.
- **Environment Variables**: not usable for `NEXT_PUBLIC_*` here ⚠️ — this
  team forces env vars to **Sensitive**, and sensitive values pull as *empty
  strings* outside Vercel's own builders, so the prebuilt CI deploy would bake
  `""` into the client bundle (the feed then calls the Vercel origin and 404s).
  The workflow instead pins `NEXT_PUBLIC_API_URL` deterministically in the
  "Inject public build env" step — change the API domain there.

`vercel link` writes `.vercel/project.json` locally (gitignored) containing the
two IDs you need next:

```bash
cat .vercel/project.json   # → {"orgId":"...","projectId":"..."}
```

### 3.2 GitHub secrets

Create a token at <https://vercel.com/account/settings/tokens> (scope: the
account that owns the project; no expiry or 1 year). Then add the three
secrets — either in GitHub UI (repo → Settings → Secrets and variables →
Actions → New repository secret) or via the CLI:

```bash
gh secret set VERCEL_TOKEN      --repo Matryx-Social-Labs/prism   # paste the token
gh secret set VERCEL_ORG_ID     --repo Matryx-Social-Labs/prism   # orgId from project.json
gh secret set VERCEL_PROJECT_ID --repo Matryx-Social-Labs/prism   # projectId from project.json
```

| Secret | Where it comes from |
|---|---|
| `VERCEL_TOKEN` | vercel.com → Account Settings → Tokens → Create |
| `VERCEL_ORG_ID` | `.vercel/project.json` → `orgId` (starts `team_` or user id) |
| `VERCEL_PROJECT_ID` | `.vercel/project.json` → `projectId` (starts `prj_`) |

### 3.3 How the workflow behaves

- **Every push / PR**: `backend` (ruff + import check + tests) and `web`
  (Next.js production build) must pass.
- **Push to `main` only**: `deploy-web` re-authors HEAD, runs
  `vercel pull → vercel build --prod → vercel deploy --prebuilt --prod`,
  and prints the deployment URL in the run summary. Production deploys are
  serialized so rapid pushes don't race.
- **The web deploy is skipped when nothing it is built from changed**
  (`web/`, `vercel.json`, `.github/workflows/ci.yml`) since the commit that is
  live: the deployment `www.readprism.news` points at, so a rollback moves
  the baseline too. Each deployment is stamped `meta.prismSha=<main commit>`,
  and the job reads it back from the Vercel API. A new deployment starts with
  an empty page (ISR) cache, and backend-only promotes were redeploying the web
  3–11 times a day. If the live deployment has no stamp, or the commit is
  unknown, it deploys. The run summary says which happened.
  **A Vercel dashboard env change is invisible to the diff:** force a deploy
  with `gh workflow run ci.yml --ref main`.
- **Nothing runs on the Edge runtime.** `vercel.json` declares the web as a
  service, and Vercel refuses Edge output from a service: `vercel build`
  passes and `vercel deploy --prebuilt` fails with "Edge Runtime is not
  supported in services", so a promote would ship the API and the worker and
  leave the web on the old release (it happened on `dev`, 2026-12-04, before
  any promote). There is no middleware (T-055-e); one would be Edge unless its
  config said `runtime: "nodejs"`. A route is Edge when it exports `runtime = "edge"`. CI's web job fails on
  either (`npm run check:edge`, which reads the build's
  `middleware-manifest.json`).
- **One preview deploy before merge** for a change to `vercel.json`,
  `web/next.config.ts` (its `redirects()` included), a new middleware or a route's `runtime`: CI builds with
  `next build` and never runs the deploy step, so only a preview shows what
  Vercel will refuse. (A dispatched run uses the workflow file on `dev` and
  checks out only the code at `ref`: to try an edit to `preview.yml` itself
  add `--ref <branch>`; the production deploy steps in `ci.yml` run on `main`
  alone and no preview exercises them.)
  `gh workflow run preview.yml -f ref=<full SHA>`, then read the preview
  through the CLI, since an anonymous request is sent to sign-in:
  `vercel curl / --deployment <preview URL> -- -sI` (add
  `-H "cookie: prism.returning=1"` to see the 307 to `/feed`).
- **Function region**: the Vercel project's default function region is the
  one next to the API (Railway `asia-southeast1` → Vercel `sin1`). Every
  server render calls the API, so a far region adds a round trip to each
  fetch (it was `iad1`, Washington, until 2026-09-27).
- Pushing workflow files requires the `workflow` OAuth scope:
  `gh auth refresh -h github.com -s workflow` once, if a push is rejected
  with "refusing to allow an OAuth App to … workflow".

### 3.4 After the first deploy

Back in Railway → `api` service → append your production Vercel domain to
`CORS_ORIGINS` (comma-separated). Preview `*.vercel.app` domains are already
covered by the API's built-in regex:

```bash
railway variables --service api --set "CORS_ORIGINS=http://localhost:3000,https://<your-app>.vercel.app"
```

---

## Part 4 — Wire Langfuse into your workflow

- **Traces**: Langfuse UI → Traces — every pipeline stage (`relevance-gate`,
  `classifier`, `extract-shared`, `perspective-impact`, `agent-qa`) appears with model,
  tokens, and latency. Agent chats group under Sessions.
- **Prompts**: run `uv run python evals/sync_prompts.py` once (locally, with the
  Langfuse env vars set) to publish the versioned prompts with the `production` label.
  After that, edit/iterate prompts in the Langfuse UI — the pipeline picks up the
  `production`-labeled version, falling back to the in-repo copies if Langfuse is down.
- **Evals**: `uv run python evals/run_all.py` uploads the gold datasets and runs
  experiments (see `evals/README.md`).

## Part 5 — Error tracking (Sentry)

Off until a DSN is set: with no `SENTRY_DSN` the API, the worker and the web do not start the SDK. Errors only: no tracing, no session replay, no breadcrumbs.

| Where | Variable | What it reports |
|---|---|---|
| Railway `api` | `SENTRY_DSN` | unhandled request errors (with the route template) and every log line at `error` |
| Railway `worker` | `SENTRY_DSN` | every log line at `error`, with its exception; a crash of the process |
| Vercel (runtime) | `SENTRY_DSN` | server render and route errors (`web/src/instrumentation.ts`) |
| The web build | `NEXT_PUBLIC_SENTRY_DSN` | errors in a reader's browser — see below before setting it |

- **Release** is the `VERSION` file on all three, so an issue names the release it first appeared in.
  Railway does not redeploy on a change to `VERSION` alone (`railway.json` `watchPatterns`), so after a
  web-only release the API and the worker keep reporting the release they were last built from — which
  is the code they are running.
- **Environment** is the SDK's default (`production`); set `SENTRY_ENVIRONMENT` to tell another apart.
- **What an event may carry** (`common/sentry.py`, `web/src/lib/reportError.ts`): the event name or the
  route template, the exception's type, first line and stack, the release. Not a log line's fields, a
  request's address, query string, headers, cookies or body, a frame's variables, an email address, or
  SQLAlchemy's statement-and-parameters tail. An exception's first line is the one place a value can
  still be quoted; treat a new one that does as a bug. One report per event name, exception type and raise site per ten
  minutes per process: Railway's logs keep every line, Sentry gets the first. A browser sends at most five per page load.
- **Browser reports are a separate switch.** `NEXT_PUBLIC_SENTRY_DSN` is read at build time, and the
  deploy builds in GitHub Actions, where the Vercel project's variables pull as empty strings (§3.3):
  setting it in the Vercel dashboard does nothing. Switching browser reports on is one pinned line in
  the "Inject public build env" step of `ci.yml` (and `preview.yml`), made only after the privacy page
  names Sentry (Jira PRISM-89, PRISM-91). A DSN is public by design; it ships in the page.
- **In the Sentry project:** turn on *Prevent Storing of IP Addresses* (Settings → Security & Privacy),
  and keep the default alert that emails on a new issue.
- **Dead letters** email the founders as well (`common/stream.py::_dead_letter` → `common/alerts.py`),
  once per topic and error type per twelve hours, Sentry or no Sentry.
- **To check it works** after setting a DSN, from a laptop with the service's variables (one line), then
  look for `sentry_check` in the project, in the environment `local`, tagged with the release:

  ```bash
  SENTRY_ENVIRONMENT=local railway run --service worker uv run python -c "from common.sentry import init; init('worker'); import logging; logging.getLogger('check').error('sentry_check')"
  ```

## Part 6 — Cloudflare in front of the API (FA-14)

**The founder follows this runbook after the release that carries it (0.0.141.65, T-033) is promoted, not before.**
Before that release the record at `GET /api/v1/events/{id}` varied by reader: a signed-in reader with a paid lens
got that lens's brief inside it. A cache at the edge could have handed a paid brief to an anonymous reader. From
this release the record is identical for every caller and carries only the free Reader brief; paid lenses come
from `GET /api/v1/events/{id}/brief?lens=`, which is never cached. Verify the promote is live (step 7) before you
switch the proxy on. The settings below are described, not click-by-click; Cloudflare's menus move.

1. **Proxy the host.** Proxy `api.readprism.news` through Cloudflare. SSL mode: Full (strict).
2. **Two cache rules.** One cache rule has one cache key, so the record needs its own rule. Both rules share the
   same eligibility conditions. All of these must hold:
   - method is `GET`;
   - there is no `Authorization` header;
   - the `Cookie` header does not contain the session cookie's name followed by `=`. The name is the API's
     `PRISM_SESSION_COOKIE` setting (`prism_session` when unset). Check production's value on the API service
     before you write `prism_session=` into the rule;
   - the path does not contain `%`. An encoded slash would let `/api/v1/events/<id>%2Fbrief` look like a record to
     the edge while the origin serves the paid brief;
   - there is no `Origin` header. The API echoes the caller's origin in its CORS header and Cloudflare ignores
     `Vary: Origin`, so a cached copy would carry the wrong origin. Server-side fetches (Vercel, crawlers) send
     none;
   - the path matches the rule's own list below.

   Settings on both rules:
   - Eligible for cache.
   - Edge TTL: use the origin's `Cache-Control`; bypass the cache when the header is absent.
   - Browser TTL: respect the origin.
   - Serve stale while revalidating.
   - Respect strong ETags. The API sends one on a listed route that does not set its own `Cache-Control`, and
     answers a matching `If-None-Match` with `304`. The entity page and the routes in `api/routes/hubs.py` set
     their own `Cache-Control` and get no ETag; neither does a body over 2 MB (`MAX_TAGGED_BYTES`).

   **Rule A, "API record" (the record path only).** Cache key: ignore the query string. The record takes no
   query, and every unknown query string would otherwise be a separate miss sent to the origin. Place it above
   rule B so it applies to the record. The path, as a regular expression:

   ```
   ^/api/v1/events/[0-9a-f-]{36}$
   ```

   **Rule B, "API public reads" (the other public paths).** Cache key: the default, which includes the query
   string. Paths (from `api/cache_headers.py`, plus the routes in `api/routes/hubs.py` that set their own
   `s-maxage`):

   ```
   ^/api/v1/(feed|search|trending|corrections|sources|digest/markets|billing/plans|lenses|regions|taxonomy|professions|languages|archive)$
   ^/api/v1/trending/[^/]+(/developments)?$
   ^/api/v1/entity/[^/]+$
   ^/api/v1/events/[0-9a-f-]{36}/versions$
   ^/api/v1/regions/[^/]+$
   ^/api/v1/archive/[0-9]{4}-[0-9]{2}-[0-9]{2}$
   ```

   `/api/v1/regions/hubs` is covered by the `regions/[^/]+` line. A record id is a UUID, written as the API
   writes it (36 characters, lower case), so the record lines match that shape and nothing else.
   `/api/v1/events/{id}/brief`, `/questions` and `/ask` are not in either list and must never be added. If
   `api/cache_headers.py` gains a row, add it here too.

   There is no separate bypass rule. Anything that does not match a rule is not cached, so a signed-in request
   (a Bearer token or the `prism_session` cookie) always reaches the origin.
3. **Close the origin to direct traffic.** Removing the `*.up.railway.app` domain does not prove the origin is
   closed: the custom domain may still answer at Railway's edge when called with that Host header. The proof is a
   request for `api.readprism.news` sent straight to Railway's edge, skipping Cloudflare, and it must fail:
   ```bash
   curl --resolve api.readprism.news:443:<Railway edge address> https://api.readprism.news/healthz
   ```
   To check: whether Railway can restrict inbound traffic to Cloudflare's published address ranges, and whether
   Railway's proxy appends to `X-Forwarded-For`. Until the direct request fails, anyone who learns the Railway
   address can skip the edge.
4. **Trusted proxy hops, only after the direct request in step 3 fails.** `client_ip` in `api/deps.py` reads
   `X-Forwarded-For` from the right, stepping back over `PRISM_TRUSTED_PROXY_HOPS` proxy hops. Raise it by one on
   the API service only once that request fails. With the extra hop trusted and the origin still reachable, a
   caller who skips Cloudflare can forge `X-Forwarded-For` and pick their own address, which defeats the Ask caps
   and the anonymous lens meter. If the direct request cannot be made to fail, leave the hops as they are and
   accept the trade-off: the anonymous caps then key on Cloudflare's address, not the reader's, so readers who
   arrive through the same Cloudflare address share one allowance. The same holds for search and `/check`: the per-address search limit (60 a minute) would then be
   shared by every reader behind one Cloudflare address.

   Do steps 1, 3 and 4 in one sitting. Between the proxy going on and the hops change, the anonymous Ask and
   lens-meter caps key on Cloudflare's address, so all anonymous readers share one cap.
5. **Crawler rules** on this host:
   - Block AI bots: on.
   - Verified search bots: allowed (a page render may call the API).
   - Never challenge or block Vercel's server-side fetches (they carry no browser and cannot solve a
     challenge), or the Razorpay webhook, `POST /api/v1/billing/razorpay/webhook`. Cover both with a skip rule
     placed above any bot or challenge rule.
   - Candidate, not applied: a block on the scraper networks named in the Vercel cost notes (Tencent, Alibaba).
     Decide whether to enable it after reading a week of edge analytics.
6. **Purge by URL** after a takedown or a record merge. Purge both forms, with and without the trailing query the
   web uses, for the record and the pages that list it:
   - `https://api.readprism.news/api/v1/events/{id}` (its cache key ignores the query, so this one URL covers it;
     a merged record answers with a 308 to its survivor, so purge the old id and the survivor);
   - `https://api.readprism.news/api/v1/events/{id}/versions`;
   - the feed, entity and region URLs that showed it, if a takedown must disappear at once. They expire on their
     own within their `Cache-Control` window otherwise.
   **Browsers.** An edge purge does not reach a browser that already holds the record. With
   `max-age=30, stale-while-revalidate=600`, a browser may show a taken-down or merged record once more, for up
   to ten minutes after its copy went stale, before it revalidates. This is a known limit, not a fixed one.
7. **Verify.**
   ```bash
   curl -s -D - -o /dev/null https://api.readprism.news/api/v1/events/<id>           # run twice: the second shows cf-cache-status: HIT
   curl -s -D - -o /dev/null -H 'Authorization: Bearer x' https://api.readprism.news/api/v1/events/<id>   # not HIT (BYPASS or DYNAMIC)
   curl -s -D - -o /dev/null -H 'If-None-Match: <etag from the first reply>' https://api.readprism.news/api/v1/events/<id>   # 304
   ```
   Each command is a GET that prints the headers only (`curl -sI` sends HEAD, which the API refuses with 405).
   Also confirm the reply has an `ETag` header before the first step; if it does not, the release is not live.
8. **To verify later (T-033):** after a week, the edge hit ratio on anonymous record reads should be at least 90%.
   Only then may the per-process memo in `api/routes/hubs.py` be deleted and a second API worker be added: until
   then the memo is the only cache those routes have.

## Part 7 — Backups (T-026)

Each night the worker dumps the database to Cloudflare R2 bucket `prism-db-backups` (`common/backup.py`):
`prism-<UTC time>.dump` (`pg_dump -Fc`, zstd) and beside it `prism-<UTC time>.counts.json`, the exact row
count of every table taken in the dump's own snapshot. **A `.dump` without its `.counts.json` is not a
backup** (the upload completes even when pg_dump dies; the counts are written only when both succeed).

- **When.** Every 15 minutes 20:00–23:45 UTC (01:30–05:15 IST); the first tick that claims the night in Redis
  (`backup:<date>`) dumps, the rest return. A failed or cancelled run frees the claim at once, so the next
  tick retries. A worker killed hard (SIGKILL, an out-of-memory kill) leaves the claim held until it expires
  (about 3 h 20 min, longer than any run), so a kill late in the window can cost that night's backup: the
  `backup_overdue` email is what tells you. It runs in every worker process whatever `--stages` or
  `PRISM_INGESTION_ENABLED` say (its own scheduler in `worker/__main__.py`).
- **No migrations or `DROP`s between 20:00 and 23:45 UTC.** pg_dump holds ACCESS SHARE on every table while
  it runs; DDL queued behind it blocks every reader of that table until the dump ends.
- **Variables, worker only:** `BACKUP_S3_ENDPOINT` (`https://<account>.r2.cloudflarestorage.com`),
  `BACKUP_S3_BUCKET` (`prism-db-backups`), `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` (an R2
  "Object Read & Write" token scoped to that bucket). Unset = no backup and one `backup_not_configured` log
  line. `PRISM_BACKUP_ENABLED=false` is the kill switch (one `backup_disabled` line; the 30-hour check
  still runs). These four are the destination (LEGAL-04).
- **Tokens.** The worker's token is scoped to this one bucket and nothing else; the drill uses a separate
  "Object Read" token. R2 has no write-without-delete scope, so if the plan allows, add a **bucket lock
  rule of 14 days**: then a leaked worker token cannot delete or overwrite a backup. The dump holds the
  account, session and payment rows in full; at rest it is protected only by R2's own encryption, so
  treat both tokens and any downloaded `.dump` as production data.
- **Retention** is the bucket's own 14-day lifecycle rule; the job never deletes an object.
- **Emails** (`common/alerts.py`, at most one per key per twelve hours): `backup_failed` with the error
  (credentials masked) — later failures the same night are in the worker log only. `backup_overdue` comes
  from a separate check at minute 5 of every hour (UTC), kill switch or not: it emails within about an
  hour of the newest `.counts.json` turning 30 hours old, or of there being none — so **within an hour of
  the first deploy with the variables set, one arrives, expected** (no backup yet), and it repeats every
  12 hours until a backup completes. `backup_overdue_check_failed` when the bucket cannot be listed (the
  dump does not depend on the listing). None of them can see unset variables or a worker that never
  started: before any table is dropped, run a drill from R2 that same day.
- **Logs:** `backup_done` (stem, bytes, seconds, tables), `backup_failed`, `backup_overdue`,
  `backup_overdue_check_failed`, `backup_claim_release_failed`, `backup_done_mark_failed`.
- **Size bound** (heap + TOAST; the 19 GB on disk includes indexes, which a dump does not carry):

  ```sql
  SELECT pg_size_pretty(sum(pg_table_size(c.oid))) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema');
  ```
- **Every image build now reaches apt.postgresql.org** (for `postgresql-client-18`) and checks the PGDG
  signing key file against a sha256 pinned in the `Dockerfile`. If PGDG re-signs or re-issues that file,
  builds fail at that step; running services stay up on the image they have. To update the pin: download
  `https://www.postgresql.org/media/keys/ACCC4CF8.asc`, confirm `gpg --show-keys` prints fingerprint
  `B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8` (or the new one PGDG announces on postgresql.org), then put
  its `sha256sum` in the `Dockerfile` line and in `tests/test_backup.py`.

**Restore drill** — into a LOCAL Postgres 18 only, and only the disposable Docker server below:
pg_restore executes whatever the dump holds. `scripts/restore_drill.py` refuses any other host before
connecting. It takes the newest `.counts.json`, creates `prism_drill_<time>`, streams the dump into it,
and prints `table | dump | restored | ok`; exit 0 = every count matches and pg_restore exited 0, 1 = any
difference, an empty counts file or a pg_restore error, 2 = a non-local target or a counts file naming a
dump other than its own. `--allow-restore-errors` is legitimate only when the target lacks an extension
the source has (pg_cron, pgaudit): the errors are printed and the counts decide.

Laptop set-up for the commands below: Docker, and this repo's image. On Linux add
`--add-host=host.docker.internal:host-gateway` to every `docker run` that names `host.docker.internal`.

```bash
docker build -t prism-backend .
docker run -d --name prism-drill -p 55432:5432 -e POSTGRES_PASSWORD=drill pgvector/pgvector:pg18 \
  -c maintenance_work_mem=1GB
# the drill's read-only R2 token ("Object Read" on prism-db-backups); placeholders:
export BACKUP_S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com BACKUP_S3_BUCKET=prism-db-backups \
  BACKUP_S3_ACCESS_KEY_ID=<read-only key id> BACKUP_S3_SECRET_ACCESS_KEY=<read-only secret>
docker run --rm -e BACKUP_S3_ENDPOINT -e BACKUP_S3_BUCKET -e BACKUP_S3_ACCESS_KEY_ID -e BACKUP_S3_SECRET_ACCESS_KEY \
  prism-backend python scripts/restore_drill.py --target postgresql://postgres:drill@host.docker.internal:55432/postgres
# done: docker exec prism-drill psql -U postgres -c 'DROP DATABASE "<the name it printed>"'; docker rm -f prism-drill
```

A local dump without R2 (no credentials): `python -m common.backup --dest /some/folder`, then the drill
with `--source /some/folder`. `--scratch <name>` re-compares an already-restored database.

**To verify after a promote (three nights):** the worker logged three `backup_done`, one drill from R2 (above)
prints every table ok, and the bucket lists three nightly stems. The image carries rclone; the `r2` remote
exists only through these variables (same read-only token):

```bash
export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare RCLONE_CONFIG_R2_REGION=auto \
  RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true RCLONE_CONFIG_R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com \
  RCLONE_CONFIG_R2_ACCESS_KEY_ID=<read-only key id> RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=<read-only secret>
docker run --rm -e RCLONE_CONFIG_R2_TYPE -e RCLONE_CONFIG_R2_PROVIDER -e RCLONE_CONFIG_R2_REGION \
  -e RCLONE_CONFIG_R2_NO_CHECK_BUCKET -e RCLONE_CONFIG_R2_ENDPOINT -e RCLONE_CONFIG_R2_ACCESS_KEY_ID \
  -e RCLONE_CONFIG_R2_SECRET_ACCESS_KEY prism-backend rclone lsf r2:prism-db-backups --include '*.counts.json'
```

Never run rclone against R2 with `-vv` or `--dump`: they print the request headers.

## Troubleshooting

| Symptom | Fix |
|---|---|
| API 500s with `InvalidPasswordError` / connection refused | Check `DATABASE_URL` reference points at the pgvector service and includes `+asyncpg` |
| A burst of 500s with `QueryCanceledError: canceling statement due to statement timeout` on several unrelated routes at once (and `statement_timeout_hit` / `story_assign_failed` on the worker in the same minutes) | **The database's file cache is too small for what is being read, not one bad query.** Postgres here runs with `shared_buffers` = 128 MB (the template default) on a 19 GB database, so nearly every read is served by the operating system's file cache inside the container's memory limit. Measured 2026-12-11 (T-096): Postgres logged 2 statement timeouts in the 18 days before its memory was capped at 6 GB and 286 in the 31 hours after; the `/hubs` scan took 21 s on a cold cache and 2 s warm, with the same plan. Count them per hour: `railway logs --service Postgres --lines 5000 --json --filter "statement timeout"` (add a deployment id from `railway deployment list --service Postgres` for the period before a restart; the filter reaches across the whole deployment, the unfiltered read only the last 5,000 lines). Which queries: `railway logs <api deployment id> --service api --lines 5000 --json --filter "/app/api/queries"`. Then either give Postgres more memory (the service's memory limit in Railway) or shrink what must stay warm (T-091, T-096-b). `pg_stat_database.blks_read` does not answer this: with 128 MB of shared buffers a "read" is usually a copy from the file cache, and `track_io_timing` is off. Run a suspect query twice with `EXPLAIN (ANALYZE, BUFFERS)` through the read-only role — the gap between the first and second run is the cache |
| `extension "vector" is not available` | The Postgres service isn't a pgvector image — redeploy using a pgvector template |
| Feed is empty | Check worker logs for collector errors; trigger manually: `curl -X POST -H "X-Admin-Token: $PRISM_ADMIN_TOKEN" https://<api-domain>/api/v1/admin/pipeline/run` |
| No traces in Langfuse | Verify the three `LANGFUSE_*` vars on **both** services; keys are project-scoped |
| Traces missing but prompts/API work (SDK logs `Internal Server Error … exporting span batch`) | The Langfuse **ingestion chain** is down inside the Langfuse Railway project: trace writes go web → MinIO (S3 event upload) → Redis → worker → ClickHouse, while prompt/read APIs only need Postgres. Two failures found (and fixed) on this deployment, both template defaults that don't survive Railway: **(1) langfuse-worker CRASHED** with `ZodError … NEXTAUTH_URL Invalid URL` — its value was a bare `https://` (unresolved template); fix: `railway variables --service langfuse-worker --set 'NEXTAUTH_URL=https://${{langfuse-web.RAILWAY_PUBLIC_DOMAIN}}'`. **(2) web logs showed `Failed to upload JSON to S3 … The Access Key Id you provided does not exist`** — web/worker shipped with `minio`/`minio123` defaults while the MinIO service generated random root credentials; fix: set all four `LANGFUSE_S3_{EVENT,MEDIA}_UPLOAD_{ACCESS_KEY_ID,SECRET_ACCESS_KEY}` vars on **both** web and worker to `${{minio.MINIO_ROOT_USER}}` / `${{minio.MINIO_ROOT_PASSWORD}}`, then redeploy both. Verify with `curl -s -X POST <langfuse-url>/api/public/ingestion -u pk:sk -H 'Content-Type: application/json' -d '{"batch":[{"id":"t1","type":"trace-create","timestamp":"<now-iso>","body":{"id":"tr1","name":"smoke","timestamp":"<now-iso>"}}]}'` — expect **207**, and the trace visible via `GET /api/public/traces` within ~30s |
| Ask agent errors | Verify `OPENROUTER_API_KEY` and the credit balance (`GET /api/v1/admin/status`); a 402/429 puts the LLM client in a cooldown (`common/llm.py`) — look for `llm_quota_cooldown` in the logs |
| Web can't reach API | `NEXT_PUBLIC_API_URL` has no trailing slash; CORS_ORIGINS includes your Vercel domain |
| An api deployment sits in the pre-deploy step for a long time, or fails there | The migration runs in the pre-deploy step (§2.3b), before the new container starts; the previous deployment keeps serving meanwhile. A slow data migration only delays the deployment. A failed one, or `PRISM_SERVICE_ROLE` missing on `api`, stops it, and it is not retried: read the step's log, fix forward, redeploy. **Keep heavy migrations short:** prefer a **set-based SQL migration** (a single `UPDATE`) over a row-by-row Python loop over a large table (v0.0.55.0's lens-key remap looped ~4.5k events), or run the backfill as a separate one-off (`tools/backfill_*`) *after* the deploy that adds the column. |
