# Prism documentation

Every document here says what it covers and when it was last checked against the code. When a
document and the code disagree, the code is right and the document is a bug: fix it in the same
change. Documents that describe a system that no longer exists are in [`archive/`](./archive/README.md)
and nowhere else.

## One source of truth per topic

If two documents answer the same question, the one in this table wins and the other is wrong.

| Topic | The source | Notes |
|---|---|---|
| What runs today, and the target it is moving to | [ARCHITECTURE](./ARCHITECTURE.md) | the target and its decisions come from the programme plan |
| One article, stage by stage | [PIPELINE](./PIPELINE.md) | |
| How reports become one record | [CANONICALIZATION](./CANONICALIZATION.md) | |
| How records become a story | [STORIES](./STORIES.md) | |
| Tables | [DB-SCHEMA](./DB-SCHEMA.md) | the migrations in `db/versions/` are the final word |
| The HTTP API | [API](./API.md) | until programme task T-030 makes the OpenAPI schema the contract |
| The web app | [FRONTEND](./FRONTEND.md) | |
| Models, thresholds and how each was measured | [ML-EVALUATION](./ML-EVALUATION.md) | model-call cost: [OPTIMIZATION-LEDGER](./OPTIMIZATION-LEDGER.md) |
| The product | [`../PRODUCT.md`](../PRODUCT.md) | |
| Design of the live site | [`../DESIGN.md`](../DESIGN.md) and `design/tokens.json` | |
| Design of anything new | [`design/v3/`](./design/v3/) and the behaviour specs in [`design/specs/`](./design/specs/README.md) | the design system is being redrawn; until it goes live the live site keeps `DESIGN.md` |
| What shipped, and when | [`../CHANGELOG.md`](../CHANGELOG.md) | |
| Open work and its order | the programme: `~/prism-program/` (`STATE.md`, `PLAN.md`, `prog board`) | outside the repository; task ids in these documents (T-nnn) are its tasks |
| Prices and plans | `common/billing.py` | go-to-market: [marketing/MARKETING-PLAN](./marketing/MARKETING-PLAN.md); [BUSINESS-MODEL](./BUSINESS-MODEL.md) is the reasoning, not the price list |
| Flags and settings | `common/config.py` and `.env.example` | production's values live in Railway; programme task T-003 adds a checked-in record |
| Branches, promotion, tests | [`../CLAUDE.md`](../CLAUDE.md) | |
| Deploying and operating | [DEPLOYMENT](./DEPLOYMENT.md), [HOWTO](./HOWTO.md) | |
| Compliance research (India) | [COMPLIANCE-INDIA](./COMPLIANCE-INDIA.md) | research, not legal advice; open legal questions are tracked outside the repository |

## Start here

| If you want to… | Read |
|---|---|
| run Prism on your machine | [TUTORIAL](./TUTORIAL.md) |
| understand the whole system on one page | [ARCHITECTURE](./ARCHITECTURE.md) |
| follow one article from feed to screen | [PIPELINE](./PIPELINE.md) |
| understand how duplicate reports become one record | [CANONICALIZATION](./CANONICALIZATION.md) |
| understand how records become a story | [STORIES](./STORIES.md) |
| call or change the API | [API](./API.md) |
| work on the web app | [FRONTEND](./FRONTEND.md) and [`../DESIGN.md`](../DESIGN.md) |
| know what every table holds | [DB-SCHEMA](./DB-SCHEMA.md) |
| know which models run, how good they are, how that was measured | [ML-EVALUATION](./ML-EVALUATION.md) |
| deploy, or find out why production is unhappy | [DEPLOYMENT](./DEPLOYMENT.md), [HOWTO](./HOWTO.md) |

## Reference

| Document | Covers | Last checked |
|---|---|---|
| [ARCHITECTURE](./ARCHITECTURE.md) | processes and hosting, module map, one article's path, serving, auth and security, flags, delivery, observability; what is retired but still in the code; the target architecture and which task builds each part | 2026-12-04 |
| [STORIES](./STORIES.md) | how a record joins a story, running stories, refresh, the merge pass, breaking, storage, serving, flags and tools | 2026-12-04 |
| [PIPELINE](./PIPELINE.md) | worker loops and Redis Streams; ingestion, classification, enrichment, the record match cascade, analysis, podcasts, X posts, Ask; production configuration as of its date | 2026-09-25; the Leiden story layer in §7 marked retired 2026-12-04 |
| [API](./API.md) | every route: method, params, auth tier, response, caching; error conventions; how to add a route | 2026-09-25, with later routes added as they shipped |
| [FRONTEND](./FRONTEND.md) | every route in `web/`, the API client, state and cookies, key components, tests and the jsdom traps | 2026-09-25, with later changes added as they shipped |
| [DB-SCHEMA](./DB-SCHEMA.md) | every table, keys, indexes, who reads and writes it; ER diagrams | 2026-09-25; story tables brought up to date and the Leiden tables marked retired 2026-12-04 |
| [ML-EVALUATION](./ML-EVALUATION.md) | model inventory, embeddings and distance scales, every measured AUC, precision and recall with its date and dataset, gold sets, methodology rules, how to run each measurement | 2026-09-25; the Leiden measurements marked retired 2026-12-04 |
| [CANONICALIZATION](./CANONICALIZATION.md) | the record match cascade, the 2026-09-25 duplication audit, every per-article signal scored, the verified tier, cost, rollout | 2026-09-25 |
| [ENRICHMENT-SCHEMA](./ENRICHMENT-SCHEMA.md) | the extraction schema's intent; for the live field list read `enrichment/schemas.py` and [PIPELINE §5](./PIPELINE.md#5-enrichment) | |

## How-to

| Document | Covers |
|---|---|
| [TUTORIAL](./TUTORIAL.md) | zero to a running pipeline and a lens flip |
| [HOWTO](./HOWTO.md) | add a source, lens or language; trigger ingestion; inspect production; run the tests |
| [DEPLOYMENT](./DEPLOYMENT.md) | Railway (API, worker, Postgres, Redis, Langfuse) and Vercel; environment variables; troubleshooting |
| [LOCAL_DEV](./LOCAL_DEV.md) | local infrastructure and Langfuse |
| [SEO](./SEO.md) | sitemaps, structured data, IndexNow, owner-side search-console steps |

## Explanation and history

These stay beside the reference because part of each is still the best account of its subject. Read
the status first.

| Document | Status |
|---|---|
| [INGESTION-CLASSIFICATION](./INGESTION-CLASSIFICATION.md) | **historical** (2026-07-14): the ported design. Current behaviour: [PIPELINE §3–4](./PIPELINE.md#3-ingestion) |
| [DATA-SOURCES](./DATA-SOURCES.md) | the first sourcing strategy; what runs today is narrower and is stated at its top. The live outlet list is `GET /api/v1/sources` and `/sources` |
| [AGENT](./AGENT.md) | the design of the per-story Ask; current wiring in [PIPELINE §8](./PIPELINE.md#8-side-channels) |
| [OPTIMIZATION-LEDGER](./OPTIMIZATION-LEDGER.md) | model-call optimisations and what each saved |
| [AUDIT-2026-09](./AUDIT-2026-09.md) | the September hardening audit and what shipped; history |
| [BUSINESS-MODEL](./BUSINESS-MODEL.md) | the business reasoning; for prices read `common/billing.py` |

## Archive

[`archive/`](./archive/README.md) holds the first blueprint and roadmap, the July 2026 product
documents, the two designs of the Leiden story layer, the first desktop design brief, the launch
plan, the rebuild's defect log, the old `todos.md` and the finished plans. Each was moved unchanged.
Finished scripts are in [`../tools/archive/`](../tools/archive/README.md).

## Keeping these true

- A change that moves behaviour updates the document that describes it, in the same pull request.
- A document that stops being true is corrected or moved to `archive/`. It is not left in place with a
  warning, except where the table above says why.
- Numbers carry their source and date (`file:line`, the tool that produced them); a number with
  neither is not a measurement.
- Diagrams are Mermaid, rendered by GitHub; check they parse
  (`npx -p @mermaid-js/mermaid-cli mmdc -i diagram.mmd -o /tmp/out.svg`).
