# Deployment Guide — Railway (backend + Langfuse) & Vercel (web)

Everything scriptable lives in the repo (`Dockerfile`, `railway.json`, migrations run
automatically on API start). This guide covers the dashboard steps you click through once;
after that, every push to `main` auto-deploys backend and web.

Topology:

| Piece | Where | Purpose |
|---|---|---|
| `api` service | Railway (this repo) | FastAPI, public domain, runs migrations on boot |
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
can be its own Railway service from the same repo/image:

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

### 2.2 The `api` service

1. `⌘K → New Service → GitHub Repo` → select **Matryx-Social-Labs/prism** (grant repo access
   if asked). Railway detects the `Dockerfile` + `railway.json` automatically.
2. Rename the service to `api`.
3. Service → **Settings**:
   - **Networking → Generate Domain** (note it — the web app needs it).
   - Start command: leave empty (Dockerfile default runs migrations + uvicorn).
   - ⚠️ **Migrations run before uvicorn** (`alembic upgrade head && uvicorn …`), so a
     slow migration delays the web server and the `/healthz` healthcheck fails until it
     finishes — see the *"API healthcheck fails right after a deploy"* row below before
     writing a data-backfill migration.
4. Service → **Variables** (use *References* for the DB/Redis ones):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `postgresql+asyncpg://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/${{Postgres.PGDATABASE}}` — note the **`+asyncpg`** driver suffix; adjust `Postgres` to your pgvector service's name |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` |
   | `OPENROUTER_API_KEY` | your key from <https://openrouter.ai/keys> — chat models (`LLM_PROVIDER=openrouter`) and Jev decisions (`PRISM_MODEL_DECIDE`) both use it |
   | `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` / `LANGFUSE_BASE_URL` | from Part 1 |
   | `CORS_ORIGINS` | `http://localhost:3000` for now; append `,https://<your-vercel-domain>` after Part 3 (any `*.vercel.app` preview URL is already allowed by the API's regex) |
   | `PRISM_ADMIN_TOKEN` | a long random string (guards `/api/v1/admin/*`) |

   Optional model overrides: `PRISM_MODEL_GATE`, `PRISM_MODEL_CLASSIFY`,
   `PRISM_MODEL_EXTRACT`, `PRISM_MODEL_CORRELATE`, `PRISM_MODEL_AGENT`,
   `PRISM_MODEL_JUDGE` (defaults in `.env.example`).

### 2.3 The `worker` service

1. `⌘K → New Service → GitHub Repo` → the **same repo** again. Rename to `worker`.
2. Service → **Settings**:
   - **Start command**: `python -m worker`
   - No public domain needed.
3. **Variables**: same set as `api` (Railway shared variables help here), plus optionally
   `PRISM_INGEST_INTERVAL_MINUTES` (default `5`). The worker needs `PRISM_ADMIN_EMAILS` and a
   real `PRISM_EMAIL_PROVIDER` too: it emails the founders when collection stops under the
   LLM budget floor, when less than two days of credit remain, and when items are given up
   after repeated permanent failures (`common/alerts.py`, 0.0.117.0).

### 2.4 Verify

- Both services deploy green; `https://<api-domain>/healthz` returns `{"status":"ok"}`.
- Worker logs show `prism worker starting` and an ingestion run.
- `https://<api-domain>/api/v1/feed` returns events after the first run (~2–5 min).
- Auto-deploy: push any commit to `main` → both services rebuild (watch paths in
  `railway.json` skip rebuilds for `web/`-only changes).

### 2.5 Encrypting the database's public address (TLS)

**Why.** Laptops and workspaces reach production Postgres over Railway's public TCP proxy, and
until this is done that proxy offers no TLS: a connection asking for `sslmode=require` is
refused and `pg_stat_ssl` reports `ssl = false`. Queries and their results (account and billing
rows included) cross the internet in clear text; only the password is protected, by the SCRAM
login. The API and the worker use Railway's private network and are not affected.

**What this does and does not do.** It makes the server *offer* TLS. It does not make the server
*demand* it: the new image never adds `hostssl` rules (`wrapper.sh` lines 349–384 only re-add a
`host all all all` rule to a `pg_hba.conf` reset to initdb's defaults), and the rules on a stock
install are `host` (TLS optional), not `hostssl` (check with
`SELECT type, address, auth_method FROM pg_hba_file_rules;`). So a client that does not ask for
TLS still gets a plaintext session. Encryption is enforced by the clients: the
tools, once the T-026-b pull request is merged (see the end of this section). Done means both:
`ssl` is true for a proxy session, and the tools refuse a plaintext one.

**Sources, read 2026-12-10:** <https://github.com/railwayapp-templates/postgres-ssl> (`wrapper.sh`,
`init-ssl.sh`, `Dockerfile.18`, `README.md`) and <https://docs.railway.com/databases/postgresql>.
Railway does not document this as a procedure; **the steps below are inferred from the image's
code**, read but not tested. Line numbers are those files on 2026-12-10.

**Before you start.** The checks below read settings only. Run them over the proxy as today.
1. Pick a quiet hour. The change restarts the production database once.
2. **Take a Railway volume backup of the Postgres service. This is the required backup and the
   real way back for data.** Do not `pg_dump` the database over the proxy now: that would carry
   the whole database across the internet in clear text, which is the leak being fixed.
   Restoring from a dump would also mean rebuilding the vector (HNSW) indexes, which takes
   hours. If you want a dump as well, take it after TLS is on, with `sslmode=require` added to the
   URL, and delete the file when you are done.
3. Write down the image and tag the service runs today. The way back needs it.
4. Write down the answers to these:
   ```sql
   SHOW server_version;
   SHOW data_directory;
   SHOW shared_preload_libraries;
   SHOW max_connections;
   SELECT extname, extversion FROM pg_extension;
   SELECT default_version FROM pg_available_extensions WHERE name = 'vector';
   SELECT datname, datcollversion, pg_database_collation_actual_version(oid) FROM pg_database;
   ```
5. **Version.** `server_version` must be 18.x. Use the image's per-minor tag at or above it, not
   the floating `:18`. The README's "Available image tags" lists major tags (`:17`, "Always points
   to the latest minor version") and minor tags (`:17.6`, "Pins to specific minor version for
   stability"; its example marks the minor tag "recommended for production"), so for a server on 18.N the image is
   `ghcr.io/railwayapp-templates/postgres-ssl:18.N` (or a later 18 minor). Check the tag exists
   first, e.g. `docker manifest inspect ghcr.io/railwayapp-templates/postgres-ssl:18.N`.
6. **Where the data lives.** The volume's mount path must be exactly `/var/lib/postgresql/data`,
   and `data_directory` must start with `/var/lib/postgresql/data` and be the same path as the
   service's `PGDATA` variable. `wrapper.sh` exits on a different mount path (lines 12–16) or a
   `PGDATA` outside it (lines 29–33). If `data_directory` and `PGDATA` differ, stop: the image
   would start on an empty `PGDATA`, and the stock Postgres entrypoint creates a new, empty
   database there.
7. **pgvector.** The image pins pgvector to 0.8.x (`Dockerfile.18` line 50,
   `PGVECTOR_PKG_VERSION=0.8.*`). If the installed `vector` `extversion` is newer than 0.8.x,
   **stop** and ask for help: an extension library older than the installed extension is the
   dangerous direction. If it is 0.8.x or older, carry on.
8. **Every other extension.** Each row of `pg_extension` must ship with the image: Postgres's own
   contrib modules (Prism's migrations create `pg_trgm` and `vector`; `plpgsql` is built in),
   pgvector, PostGIS, pgaudit, pg_cron and pgmq (`Dockerfile.18`, README "Extensions"). Stop if
   one is not.
9. **Pin `max_connections`.** On boot the wrapper writes `max_connections = 500` into
   `postgresql.auto.conf` unless that file already sets it (`wrapper.sh` lines 486–494). This
   database has had `/dev/shm` outages from per-session shared memory, so keep today's value:
   `ALTER SYSTEM SET max_connections = <the value you wrote down>;` (it takes effect at the
   restart). Leave the service's `RAILWAY_SHM_SIZE_BYTES` variable as it is.

**The change.** Set the Postgres service's source image to
`ghcr.io/railwayapp-templates/postgres-ssl:18.N` (step 5) and redeploy. That is one restart; the
API and the worker reconnect on their own. What the image does on this first boot, from the
image's code:
- `wrapper.sh` (line 322) finds `postgresql.conf` but no certificate and runs `init-ssl.sh`. It
  creates a certificate authority and a server certificate in `/var/lib/postgresql/data/certs` on
  the volume and appends to `postgresql.conf` (lines 482–491): `ssl = on`, the three certificate
  paths, and `shared_preload_libraries = 'pg_stat_statements,pgaudit,pg_cron'`.
- It sets `max_connections = 500` unless you pinned it (step 9).
- In the background it compares each database's recorded collation version with the image's C
  library. If they differ, it rebuilds every index that depends on the collation with
  `REINDEX INDEX CONCURRENTLY`, then refreshes the stamps (`fork_collation_refresh`, line 2629;
  README "Collation drift at boot"). Expect load for a while if that happens.

**The check.** Add `sslmode=require` to the proxy URL's query string (with `?`, or with `&` if it
already has one), then run:
```sql
SHOW ssl;                                                 -- on
SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid(); -- t
SHOW max_connections;                                     -- the value you wrote down
SELECT extversion FROM pg_extension WHERE extname = 'vector';
SELECT default_version FROM pg_available_extensions WHERE name = 'vector';
SELECT datname, datcollversion, pg_database_collation_actual_version(oid) FROM pg_database;
```
`https://<api-domain>/healthz` returns 200. If pgvector's `default_version` is newer than its
`extversion`, run `ALTER EXTENSION vector UPDATE;` once; if they match, do nothing. If the
collation versions differ in the last query, the background rebuild is still running (or
failed): read the Postgres logs for `collation-refresh` lines and check again later.

**The way back.** The new image changed two settings the old image cannot start with:
`ssl = on` (the old image has no certificates) and a preload list naming pgaudit and pg_cron,
which the old image does not ship. While the new image is still running, put both back:
```sql
ALTER SYSTEM SET shared_preload_libraries = '<the value you wrote down>';
ALTER SYSTEM SET ssl = off;
```
`postgresql.auto.conf`, where `ALTER SYSTEM` writes, is read after `postgresql.conf`, so these win
over the appended lines. **Then** set the old image back and redeploy. Do not restart on the new
image in between: on every boot its wrapper adds its libraries back to an `ALTER SYSTEM` preload
list (`wrapper.sh` lines 462–482). For data, the volume backup is the way back.

**Afterwards.**
1. Merge the pull request that makes the tools require TLS (T-026-b). Not before: they refuse a
   production connection without it.
2. Have the read-only role script (`~/prism-program/ops/create_ro_role.py`) changed to require
   TLS, then re-run it so the stored URL in `secrets/prod-ro.env` carries `sslmode=require`.
3. The certificates are made by the image, not by a public authority: a CA created on the volume
   (3650 days) signs a server certificate for localhost, the private domain and the proxy domain
   (`init-ssl.sh` lines 120–131). `sslmode=require` encrypts but does not check who the server is;
   `verify-full` would need the CA's `root.crt` on each machine. The server certificate lasts 820
   days (`SSL_CERT_DAYS`, line 71) and is renewed on a boot within 30 days of its expiry.

**How the tools behave after the merge.** Every tool in `tools/` that builds or takes a database
URL (`--db`, `--index-url`, `REPAIR_DATABASE_URL`, the Railway lookup) passes it through
`tools/_tls.py`: a non-local host gets `sslmode=require`, replacing a weaker `disable`, `allow`
or `prefer`, and a stricter `verify-ca`/`verify-full` is kept. The tools on the app's own engine
(`common/db.py`: `repair_attaches`, the `backfill_*` and `merge_*` tools and others) get the same
rule from `tools/__init__.py`, which adds `ssl=require` to a non-local `DATABASE_URL` (from the
environment or `.env`) before any engine is built. asyncpg treats `require` as mandatory, so a
server that does not offer TLS is an error ("rejected SSL upgrade"), never a plaintext
fallback. `localhost`, `127.0.0.1`, `::1`, the docker compose names `db` and `postgres`, unix sockets
and `*.railway.internal` are left as they were; a list of hosts counts as local only when every host in it is.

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
  any promote). Middleware is Edge unless its config says `runtime: "nodejs"`;
  a route is Edge when it exports `runtime = "edge"`. CI's web job fails on
  either (`npm run check:edge`, which reads the build's
  `middleware-manifest.json`).
- **One preview deploy before merge** for a change to `web/src/middleware.ts`,
  `vercel.json`, `web/next.config.ts` or a route's `runtime`: CI builds with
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

## Troubleshooting

| Symptom | Fix |
|---|---|
| API 500s with `InvalidPasswordError` / connection refused | Check `DATABASE_URL` reference points at the pgvector service and includes `+asyncpg` |
| `extension "vector" is not available` | The Postgres service isn't a pgvector image — redeploy using a pgvector template |
| Feed is empty | Check worker logs for collector errors; trigger manually: `curl -X POST -H "X-Admin-Token: $PRISM_ADMIN_TOKEN" https://<api-domain>/api/v1/admin/pipeline/run` |
| No traces in Langfuse | Verify the three `LANGFUSE_*` vars on **both** services; keys are project-scoped |
| Traces missing but prompts/API work (SDK logs `Internal Server Error … exporting span batch`) | The Langfuse **ingestion chain** is down inside the Langfuse Railway project: trace writes go web → MinIO (S3 event upload) → Redis → worker → ClickHouse, while prompt/read APIs only need Postgres. Two failures found (and fixed) on this deployment, both template defaults that don't survive Railway: **(1) langfuse-worker CRASHED** with `ZodError … NEXTAUTH_URL Invalid URL` — its value was a bare `https://` (unresolved template); fix: `railway variables --service langfuse-worker --set 'NEXTAUTH_URL=https://${{langfuse-web.RAILWAY_PUBLIC_DOMAIN}}'`. **(2) web logs showed `Failed to upload JSON to S3 … The Access Key Id you provided does not exist`** — web/worker shipped with `minio`/`minio123` defaults while the MinIO service generated random root credentials; fix: set all four `LANGFUSE_S3_{EVENT,MEDIA}_UPLOAD_{ACCESS_KEY_ID,SECRET_ACCESS_KEY}` vars on **both** web and worker to `${{minio.MINIO_ROOT_USER}}` / `${{minio.MINIO_ROOT_PASSWORD}}`, then redeploy both. Verify with `curl -s -X POST <langfuse-url>/api/public/ingestion -u pk:sk -H 'Content-Type: application/json' -d '{"batch":[{"id":"t1","type":"trace-create","timestamp":"<now-iso>","body":{"id":"tr1","name":"smoke","timestamp":"<now-iso>"}}]}'` — expect **207**, and the trace visible via `GET /api/public/traces` within ~30s |
| Ask agent errors | Verify `OPENROUTER_API_KEY` and the credit balance (`GET /api/v1/admin/status`); a 402/429 puts the LLM client in a cooldown (`common/llm.py`) — look for `llm_quota_cooldown` in the logs |
| Web can't reach API | `NEXT_PUBLIC_API_URL` has no trailing slash; CORS_ORIGINS includes your Vercel domain |
| API healthcheck fails right after a deploy, then recovers on its own | The API container runs `alembic upgrade head` **before** uvicorn (`Dockerfile` CMD), so a slow migration delays the web server past Railway's `/healthz` grace window → the deploy shows unhealthy and may restart (`restartPolicyType: ON_FAILURE`). It self-heals: once the migration finishes uvicorn starts, and any restart re-runs `alembic upgrade head` as a fast no-op (already at head). **Prevent it for heavy migrations:** prefer a **set-based SQL migration** (a single `UPDATE`) over a row-by-row Python loop over a large table (v0.0.55.0's lens-key remap looped ~4.5k events and tripped this), or run the backfill as a separate one-off — `railway run --service api alembic upgrade head` — *before* deploying the code that depends on it. |
