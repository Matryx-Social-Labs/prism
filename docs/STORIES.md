# Stories

How a record joins a persistent story, how stories are refreshed, merged and served. Checked against the code at v0.0.138.0 (2026-12-04).

## 1. What a story is

A record (`events`) represents one happening. One qualifying article from one outlet can stand alone. Further reports of the same happening add evidence to that record. A new development has its own event ID. A story groups these developments. Each record can belong to at most one story, with a facet describing its role (`correlation/verify.py::FACETS`).

A reader meets a story as a row on `/trending`, as the page `/trending/<slug>` with its developments and photos, and as a link from a record's page when the story holds two or more records.

A story is created by the first record that fits no existing story, and persists from then on. A second kind, the running story (section 3), is created by a founder for a war, a dispute or a tournament.

## 2. How a record joins a story

Assignment is `correlation/stories.py::assign_story`. It is called from `correlation/consumer.py::analyze_event_now`, the deferred analysis that runs off the ingest path after a record's debounce. It runs once per record: it does nothing when `PRISM_STORIES` is `off`, when the record was merged away, or when the record already has a row in `story_events`. An exception is logged and never fails the analysis; `tools/assign_stories.py` places a missed record later.

**Lock.** `assign_story` takes the transaction lock `stories.assign` (`common/db.py::wait_for_xact_lock`) first, so two records of one new story that arrive together cannot found two stories. The programme's backend audit (2026-11-24) notes that the lock is held across the judge call; T-010 and T-011 change that (section 10).

**Candidates** (`stories.py::_candidates`, at most `CANDIDATES` = 3 plus up to 2 by centre):
1. The story of any record the verifier linked to this one as a later development (`event_links`, method `verified`, relation `leads_to`).
2. The stories of the record's nearest earlier records by the English gist embedding of the founding article (`articles.gist_embedding`, HNSW index since 0.0.126.0). The index scan returns the nearest `ANN` = 200 articles inside a 14-day window (`WINDOW_DAYS`), keeps those within cosine distance `NEIGHBOUR_DIST` = 0.11, and groups them by story.
3. The two big stories nearest by centre (`stories.py::_big_story_centroids`). A big story has `BIG_STORY` = 20 records or more, or is a running story, and moved in the window. The centre is the mean of its members' gists. For Iran-war records the story had missed, the story was among the nearest three by centre 73% of the time against 52% by nearest member (Ukraine 100% against 38%), measured 2026-10-02 (code comment in `stories.py`, changelog 0.0.131.0).

**The judge.** One Jev call per record (`stories.py::_judge`, trace `story-assign`, timeout `VERIFY_TIMEOUT_S` = 6 s) asks, for each candidate story, whether the record is part of it (a probability, stored as `noul`) and which facet it is. The judge reads the story as a block (`_story_block`): its founding report (a running story's scope line instead), its latest report, and the two members nearest the record. Every answer is written to `story_verdicts`, upserted on `(event_id, story_id)`.

**Attach floors** (`common/config.py`, `stories.py::join_floor`):

| Story | Floor | Measured |
|---|---|---|
| Ordinary (`prism_story_min`) | 0.70 | Prototype 2026-10-01 on 12,941 records (24 Sep to 1 Oct): precision 0.92 to 0.97 on 60 read; Flydubai 13% to 92% in one story. `common/stories.py` records 0.93 to 0.98 of joins right on 60 read blind, 2026-10-02. |
| Running (`prism_story_running_min`) | 0.60 | 2026-10-02: of 105 running-story judgements between 0.45 and 0.90, 101 belonged; none of about 20 between 0.55 and 0.70 was wrong. |

**Which story wins** (`stories.py::_established`). Among the stories at or above their floor: a running story first, then the one with the most records, then the oldest; the judge's score only breaks a tie. Reason (2026-10-02): a splinter scoring 0.89 took records from the main story that scored 0.87 (two of three Flydubai records outside it). The other passing stories stay in `story_verdicts` for the merge pass.

**Nothing qualifies.** The record founds a story (`_found`) with itself as `anchor_event_id`. The story is `shadow` when `PRISM_STORIES=shadow` and `dormant` when it is `live`; it is listed only once the refresh pass finds it earned that (section 4). A judge that fails or times out also founds a story: the cheaper mistake, left for the merge pass.

## 3. Running stories and scope lines

A running story has a one-line `scope` written by a founder, for an ongoing war, dispute, campaign or tournament. Its developments are not each a development of another (medal by medal, or diplomacy, strikes and oil prices in a war), so the judge alone left them in dozens of stories: Asian Games 109 and Iran war 48 stories in the 2026-10-01 prototype (`tools/story_anchor.py` docstring).

What differs from an ordinary story:
- The judge reads the scope line instead of a founding report (`_story_block`), and the lower floor 0.60 applies (`join_floor`).
- It wins ties over ordinary stories and leads `/trending` (section 8).
- It is listed for 72 hours after its latest record instead of 24 (`RUNNING_LISTED_FOR_H`) and is not required to have two outlets.
- It keeps the founder's title when relabelled, and is never absorbed by the merge pass (`story_merge.py::_orient`).

`tools/story_anchor.py` creates one. It is a dry run unless `--apply` is given: it lists every judge-built story first reported in the last `--days` (default 30) whose founding headline matches `--match`, prints the judge's answer to "is it part of the scope", and with `--apply` calls `stories.py::create_running_story` and absorbs every story at or above `PRISM_STORY_MIN` into it. Absorbed stories redirect to it.

## 4. Refresh

`stories.py::refresh_stories` is called by the worker loop `_trending_reconciler` (`worker/__main__.py`) every `PRISM_TRENDING_INTERVAL_S`, default 600 seconds, when `PRISM_STORIES=live`. One SQL statement recomputes for each story that is active, or has two or more records and was updated within 72 hours:
- `source_count`: distinct outlets (publisher, or source slug) over the story's RSS records, each counted at its first article's own publication time.
- `velocity`: those outlets whose first report is within the last 6 hours (`HEAT_H`). Outlets are counted by their own publication time, so a backlog read today cannot make an old story look new (0.0.130.0).
- `status`: `active` when the story has two or more records, two or more outlets and its newest record was first reported within 24 hours (`LISTED_FOR_H`), or when it is a running story with a record in the last 72 hours; otherwise `dormant`.

A second query relabels every story that changed in the last 20 minutes (`RELABEL_MIN`) and has two or more records: label, cast, hero record, sector and regions, read through `correlation/stories.py::_community_facts` and `_label`. A running story keeps its label.

## 5. The merge pass

A story can still split: a splinter founded before the main story was a candidate, or one the judge passed alongside the main story. `correlation/story_merge.py` folds such stories. The worker loop `_story_merger` runs it every `PRISM_STORY_MERGE_INTERVAL_S`, default 3,600 seconds, over the pairs raised in the last two intervals, when `PRISM_STORY_MERGE` is `shadow` or `live`.

**Pairs** (`story_merge.py::_PAIRS`), always from verdicts the judge already gave:
- a record passed for a story other than its own, at that story's join floor;
- a story of two or more records whose founding report scored 0.5 or more (`FOUNDER_HINT`) against another story;
- with `centroid=True` (backlog tool only), each small story and the big story whose centre is nearest its founding report, within cosine distance 0.12.

**Two readings.** The smaller story S (never a running story) is absorbed into L (a running story, else more records, else older) when both S's founding report and its latest report are judged as part of L at L's join floor plus `MERGE_MARGIN` = 0.15 (`plan_merges`, `_readings`). Measured 2026-10-02 on production, 1,563 pairs from the judge's own verdicts: at floor plus 0.10, 35 of 40 read right, and the five doubtful merges all scored under plus 0.15, where 18 of 18 read right.

**No chains** (`admissible`). Within one pass a story is absorbed at most once, a story that takes merges is never absorbed, and nothing joins a story already absorbed. A big story takes any number of merges in one pass (0.0.132.1: before it, the ten-day backlog folded 19 splinters where the two-day canary had folded 72). At most `MAX_PAIRS` = 300 pairs are judged per pass.

**Apply.** Judging runs without the lock; `apply_merges` takes `stories.assign` briefly and calls `stories.py::absorb`, which re-points the absorbed story's `story_events` rows to the target, merges the `member_event_ids` lists, and sets `merged_into` on the absorbed story (status `dormant`, or `shadow` if it was shadow). In `shadow` mode the plan is only logged (`story_merge_shadow`).

**Redirect.** `GET /api/v1/trending/{slug}` follows `merged_into` up to 8 hops to the canonical story and returns `canonical_slug`, so an old link keeps resolving (`api/queries/stories.py::_resolve_story`). Share links (`common/share_links.py`) follow a story's merges the same way, up to 8 hops; for a record they follow its one `merged_into` step.

**Backlog.** `tools/merge_stories.py` (`--hours` default 240, `--centroid`, `--max-pairs` default 5000) prints the merges it would make; `--apply` absorbs them.

## 6. Breaking (deleted)

The Breaking marker (`correlation/heat.py`, flag `PRISM_BREAKING`) ran in shadow from 2026-10-05 and was deleted on 2026-12-14 (T-021, founder decision D-10). Its shadow read failed both bars: 49 false alarms in 8 full weeks against a bar of one a week, and 29 of 49 must-hit happenings caught against a bar of 0.8 ([the read](./evals/breaking-shadow-read-2026-12-12.md)). Nothing ever read its output.

The four columns it wrote on `events` (`breaking_at`, `breaking_outlets`, `breaking_languages`, `breaking_sudden`) are no longer written, nor mapped by the ORM. They stay until T-028 drops them after a confirmed backup.

## 7. Storage

| Table.column | Written by | Read by |
|---|---|---|
| `story_events (event_id PK, story_id, noul, facet, created_at)` | `_found`, `_join`, `absorb`; `correlation/merge.py` hands a merged record's place to the survivor | `_candidates`, `_story_block`, `story_merge.py`, `tools/stories_live.py`, record links, trending list and detail, facets, search, related stories, story-wide Ask (`agent/rag.py`) |
| `story_verdicts (event_id, story_id, noul, facet, distance, model, created_at)` | `assign_story` | merge pass (`_PAIRS`); replay evidence |
| `stories.anchor_event_id` | `_found`, `create_running_story` | refresh, merge pass, `common/stories.py::boundary_status` |
| `stories.scope` | `create_running_story` | `join_floor`, listing order, merge pass |
| `stories.member_event_ids` (JSONB) | `_found`, `_join`, `absorb`, `tools/stories_live.py`, `correlation/merge.py` | refresh candidate filter, `podcasts/match.py`, `xposts/match.py` |
| `stories.source_count`, `velocity`, `status` | `refresh_stories` | `/trending` |
| `stories.label`, `cast`, `hero_event_id`, `sector`, `regions` | `_found`, `refresh_stories` | `/trending` |
| `stories.merged_into` | `absorb` | slug redirect |
| `stories.pinned_until` | `/api/v1/admin/stories/{slug}/pin` | `/trending` order |
| `events.breaking_*` | nothing since T-021 (section 6) | nothing |

**Reader membership** comes from `story_events`. The event ID is the primary key. A record merge transfers the absorbed record's place to the survivor if needed and removes the absorbed ID. The query alias `member_event_ids` in `api/queries/stories.py` is built from these rows. The stored JSON column supplies no fallback. For story counts and pages, `story_members` also includes the hero once if absent.

**Story resolution** follows merges to the canonical slug. A missing, anchorless or shadow destination returns 404. A story with an anchor has a verified boundary, even if only one member remains.

## 8. Serving

API (`api/routes/`):
- `GET /api/v1/trending` lists unmerged, anchored stories that are active or have a current pin. A dormant story can still resolve without being listed. Shadow stories never appear. Pins lead, followed by running stories, then velocity, stored source count and last update. Filters include `state`, `sector` and `subject`. The default limit is 20, with a maximum of 50.
- `GET /api/v1/trending/{slug}` returns `canonical_slug`, whole-story counts, facets, latest and first records, outlets, photos, related stories and a page of developments (30 by default). The order is newest first by first publication time, falling back to first seen, with event ID breaking ties.
- `GET /api/v1/trending/{slug}/developments` (`trending.py::trending_story_developments`): further pages of the same story by a `before` cursor, optionally one facet (since v0.0.138.0).
- `GET /api/v1/events/{id}` redirects a merged record to its survivor (308). A record gets a `story_slug` only when it belongs to an anchored, non-shadow story with at least two distinct `story_events` rows. Otherwise it remains readable on its own. Listing and indexing are separate decisions.
- Search (`search.py`) groups matches by story; story-wide Ask (`agent/rag.py::retrieve_grounding`, `story_wide=True`) reads the story's records from `story_events`.
- `/api/v1/admin/stories` (`admin_stories.py`): listing, search, pin and unpin (1 to 30 days, audited).

**Counts and paging.** The list and detail use a stored summary when available, otherwise they count live. `counts.developments` counts distinct records across the story. `counts.outlets` counts distinct registered news publishers. The `outlets` list groups reports by publisher and language, so one publisher can occupy several rows. When no mastheads are counted, `source_count` falls back to the stored count. A story asks to be indexed only with a verified boundary, at least two developments and a served source count of at least two.

**Reading from a record.** Open the feed item's event ID to get `story_slug` and `available_lenses`. For a complete chronology, require a verified boundary and follow unfiltered `next_before` cursors to the end. Require at least two distinct event IDs, including the open record's canonical ID. Their count must match `counts.developments`. If membership is incomplete or uncertain, keep the record readable on its own.

Web (`web/src/app/`): `/trending` (list), `/trending/[slug]` (the story page), `/story/[id]` (a record page, despite the name, with a link to its story), and the sitemap, which lists every story whose page asks to be indexed (`GET /api/v1/sitemap/stories`). The rule is stated once, `common/stories.py::story_indexable`, applied to rows by `api/queries/stories.py::indexable_stories`; the list and the story payload carry it as `indexable`, and the page's robots, the sitemap and IndexNow read that. A merged slug answers a permanent redirect (308) to its canonical story.

## 9. Flags and operations

All default to `off` in `common/config.py`. The programme's backend audit (2026-11-24) records production as `PRISM_STORIES` live since 2026-10-02, `PRISM_STORY_MERGE` live. The values themselves are set per environment in Railway; no checked-in record of them exists until T-003.

| Flag | Modes | Effect |
|---|---|---|
| `PRISM_STORIES` | off, shadow, live | off: no assignment. shadow: assigns, stories unserved. live: stories served and refreshed by `refresh_stories`. |
| `PRISM_STORY_MERGE` | off, shadow, live | shadow logs planned merges; live applies them. |
| `PRISM_STORY_MIN`, `PRISM_STORY_RUNNING_MIN` | float | Attach floors 0.70 and 0.60. |
| `PRISM_TRENDING_INTERVAL_S`, `PRISM_STORY_MERGE_INTERVAL_S` | seconds | 600 and 3,600. |

**Going live** (`tools/stories_live.py`), once `PRISM_STORIES=live` reaches the worker. One transaction, holding `stories.assign`: lists every judge-built story's records in `member_event_ids` (a shadow story turns dormant), runs `refresh_stories(everything=True)`, and redirects each anchorless story whose records sit at least half in one judge-built story (following absorptions) to it; the other anchorless stories go dormant. Without `--apply` it prints and rolls back. `--revert <journal>` puts the stories back in shadow and restores the rows it changed; run it once `PRISM_STORIES=shadow` has reached the worker; a journal written before 2026-12-10 uses an older key and can no longer be reverted by the tool (the layer it would restore is deleted).

| Tool | Purpose |
|---|---|
| `tools/assign_stories.py` | Places the backlog in first-report order (`--days` 14, `--limit`, `--reset-shadow`). Refuses to run with the flag off. One judge call per record with a nearby story. |
| `tools/audit_stories.py` | Read-only scoring of one status: size distribution, fragmentation of watched stories, a blind-read sample of attaches. |
| `tools/story_anchor.py` | Creates a running story (section 3). |
| `tools/merge_stories.py` | Merge backlog (section 5). |
| `tools/stories_live.py` | Go-live and revert. |

## 10. Known limits and what is planned

Planned work is not built.
- **Two membership stores** remain for compatibility. Reader queries use `story_events`. Podcast and X matching still read the JSON column.
- **The earlier grouping's tables remain** (audit S3): nothing reads or writes them, and T-028 drops them after a backup. No `make` target scores the live story layer.
- **The assignment lock is held across the judge call** (audit row 8). T-010 moves judges outside the lock; T-011 gives stories their own loop, stored centroids (today the centre is averaged from every member's gist per call) and a cheaper projection.
- **Refresh relabels one story at a time** (audit row 11); covered by T-011.
- **Story page**: since v0.0.138.0 (T-007) it opens on where the story stands and its latest development, one page of developments at a time. T-052 is story page v2: catch up in 30 seconds, then the timeline.
- **IndexNow announces a story when its page asks to be indexed** (T-009-b): judge-built, two or more developments, two or more outlets (`common/stories.py::story_indexable`, the rule the page's robots and the sitemap apply), counted as the page counts them, in the run after the story gains a record or absorbs another story (since T-009-c: the same candidates as the stories sitemap, listed or not, since a story is stamped before the refresh pass lists it; and the absorbed story's old address once). The module constant `STORY_BOUNDARY_STATUS` is now only what `boundary_status` returns for an anchorless story; the API serves `route` and `branches` as null.
- **Splits remain possible.** The merge pass folds splinters after the fact, and a record the judge cannot read founds its own story first.

## 11. What was retired

Until 2026-10-02 stories were a global community partition of the actor graph, rebuilt every 15 minutes, with a branch tree and an hourly LLM veto, kept only while a story trended. It could not hold a story past about 25 records: on 2026-10-01 the Iran war's 360 records sat in 198 groups and the Flydubai attack's 102 in 35 (`correlation/stories.py` docstring, changelog 0.0.125.0). Persistent stories replaced it in v0.0.125.0 (shadow, 2026-10-01) and v0.0.130.0 (live, 2026-10-02). The founder approved deleting the code on 2026-10-02; T-004 deleted it, and T-028 drops its tables.

Documents: [STORYLINE-DESIGN.md](./archive/STORYLINE-DESIGN.md), [STORY-GRAPH.md](./archive/STORY-GRAPH.md), [the stories, breaking and segments plan](./archive/plans/stories-breaking-segments.plan.md).
