# Stories

How a record joins a persistent story, how stories are refreshed, merged and served, and what is breaking. Checked against the code at v0.0.138.0 (2026-12-04).

## 1. What a story is

A record (table `events`) is one happening as reported by several outlets. A story groups the records that belong to one continuing story over days: an attack, the investigation after it, the responses, the reactions. Each record sits in exactly one story, with a facet that says what kind of development it is (event, investigation, response, diplomacy, people, reactions, politics, impact, explainer: `correlation/verify.py::FACETS`).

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

A second query relabels every story that changed in the last 20 minutes (`RELABEL_MIN`) and has two or more records: label, cast, hero record, sector and regions, read through `correlation/trending.py::_community_facts` and `_label`. A running story keeps its label.

## 5. The merge pass

A story can still split: a splinter founded before the main story was a candidate, or one the judge passed alongside the main story. `correlation/story_merge.py` folds such stories. The worker loop `_story_merger` runs it every `PRISM_STORY_MERGE_INTERVAL_S`, default 3,600 seconds, over the pairs raised in the last two intervals, when `PRISM_STORY_MERGE` is `shadow` or `live`.

**Pairs** (`story_merge.py::_PAIRS`), always from verdicts the judge already gave:
- a record passed for a story other than its own, at that story's join floor;
- a story of two or more records whose founding report scored 0.5 or more (`FOUNDER_HINT`) against another story;
- with `centroid=True` (backlog tool only), each small story and the big story whose centre is nearest its founding report, within cosine distance 0.12.

**Two readings.** The smaller story S (never a running story) is absorbed into L (a running story, else more records, else older) when both S's founding report and its latest report are judged as part of L at L's join floor plus `MERGE_MARGIN` = 0.15 (`plan_merges`, `_readings`). Measured 2026-10-02 on production, 1,563 pairs from the judge's own verdicts: at floor plus 0.10, 35 of 40 read right, and the five doubtful merges all scored under plus 0.15, where 18 of 18 read right.

**No chains** (`admissible`). Within one pass a story is absorbed at most once, a story that takes merges is never absorbed, and nothing joins a story already absorbed. A big story takes any number of merges in one pass (0.0.132.1: before it, the ten-day backlog folded 19 splinters where the two-day canary had folded 72). At most `MAX_PAIRS` = 300 pairs are judged per pass.

**Apply.** Judging runs without the lock; `apply_merges` takes `stories.assign` briefly and calls `stories.py::absorb`, which re-points the absorbed story's `story_events` rows to the target, merges the `member_event_ids` lists, and sets `merged_into` on the absorbed story (status `dormant`, or `shadow` if it was shadow). In `shadow` mode the plan is only logged (`story_merge_shadow`).

**Redirect.** `GET /api/v1/trending/{slug}` follows `merged_into` up to 8 hops to the canonical story and returns `canonical_slug`, so an old link keeps resolving (`api/routes/trending.py::_resolve_story`). Share links (`common/share_links.py`) follow a story's merges the same way, up to 8 hops; for a record they follow its one `merged_into` step.

**Backlog.** `tools/merge_stories.py` (`--hours` default 240, `--centroid`, `--max-pairs` default 5000) prints the merges it would make; `--apply` absorbs them.

## 6. Breaking

`correlation/heat.py::mark_breaking` runs on the same 10-minute loop as the refresh. It writes four columns on `events`: `breaking_at`, `breaking_outlets`, `breaking_languages`, `breaking_sudden`.

A record first reported in the last 3 hours is a candidate when at least `prism_breaking_min_outlets` = 6 outlets, in at least `prism_breaking_min_languages` = 2 languages, reported it within 120 minutes of its first report; each outlet counts once, at its first article's own publication time. It is dropped when anticipated: its story had three or more outlets on records first reported 1 to 72 hours earlier. Calibration 2026-10-01 on 16 days of production arrivals: 0 to 8 firings a day on counts alone, about 1.6 a day with the anticipated rule.

Each remaining candidate is judged once (`_sudden`) on whether it reports a sudden happening rather than a statement, pledge or launch, and breaks at 0.6 or more. On 2026-10-05, in three days of shadow, 4 of 11 firings had been speeches, pledges, launches and a candidate list. On 18 labelled candidates every happening read 0.83 or more and five of six statements 0.31 or less. The reading is stored, so a candidate is not judged twice; one the judge could not read is asked again next pass.

`PRISM_BREAKING` is `off | shadow | live`. **Nothing reads the columns.** A search of `api/`, `web/src`, `common/` and `correlation/` finds the `breaking_*` columns only in `common/models.py` and `correlation/heat.py` (`common/config.py` holds the settings), so even `live` shows nothing to a reader today. The programme's backend audit (2026-11-24) says the same.

## 7. Storage

| Table.column | Written by | Read by |
|---|---|---|
| `story_events (event_id PK, story_id, noul, facet, created_at)` | `_found`, `_join`, `absorb`; `correlation/merge.py` hands a merged record's place to the survivor | `_candidates`, `_story_block`, `story_merge.py`, `tools/stories_live.py`, record page (`api/routes/events.py`), the story page's facets (`api/routes/trending.py`, `correlation/threads.py`), story-wide Ask (`agent/rag.py`), `breaking` (`heat.py`) |
| `story_verdicts (event_id, story_id, noul, facet, distance, model, created_at)` | `assign_story` | merge pass (`_PAIRS`); replay evidence |
| `stories.anchor_event_id` | `_found`, `create_running_story` | refresh, merge pass, `common/stories.py::boundary_status` |
| `stories.scope` | `create_running_story` | `join_floor`, listing order, merge pass |
| `stories.member_event_ids` (JSONB) | `_found`, `_join`, `absorb`, `tools/stories_live.py`, `correlation/merge.py` | `/trending`, `/trending/{slug}`, search, related stories, `podcasts/match.py`, `xposts/match.py` |
| `stories.source_count`, `velocity`, `status` | `refresh_stories` | `/trending` |
| `stories.label`, `cast`, `hero_event_id`, `sector`, `regions` | `_found`, `refresh_stories` | `/trending` |
| `stories.merged_into` | `absorb` | slug redirect |
| `stories.pinned_until` | `/api/v1/admin/stories/{slug}/pin` | `/trending` order |
| `events.breaking_*` | `mark_breaking` | nothing |

**Membership is kept in two places.** The `story_events` table and the JSONB `stories.member_event_ids` are both written (`_found`, `_join`, `absorb`). Serving reads the member list from the JSONB column (`/trending`, `/trending/{slug}` and its `/developments` pages, search, related stories, podcast and X matching). `story_events` is read by the record page, the merge pass, the assignment code, story-wide Ask and, since v0.0.138.0, the story page for each development's facet: the facet counts (`api/routes/trending.py::_facet_counts`) and the facet filter on `/developments` (`correlation/threads.py::_timeline_page`). So a story whose two stores disagree can show facet counts that do not match its list. In production the JSONB probe caused the 2026-10-16 outage (0.0.133.1). In `shadow`, the JSONB list is kept empty by design so that a shadow story is not found by search or the record page.

**`stories` holds two populations.** Judge-built stories have `anchor_event_id` set; Leiden-era stories have it NULL. Nothing else tells them apart (audit S3). Code that serves both branches on it: `boundary_status` returns `verified` for a story with an anchor, and the record page falls back to a Leiden owner only for a record with no `story_events` row.

Status values in use: `active` (listed), `dormant` (not listed, still resolvable), `shadow` (never served).

## 8. Serving

API (`api/routes/`):
- `GET /api/v1/trending` (`trending.py::trending`): stories with `status = 'active'`, or pinned and not shadow, and not merged. Order: pinned, then running, then `velocity`, `source_count`, `last_updated_at`. Filters `state`, `sector`, `subject`; `limit` up to 50.
- `GET /api/v1/trending/{slug}` (`trending.py::trending_story`): follows `merged_into`, then returns the story's header (whole-story counts of days, developments, outlets and languages from `story_counts`; facets; the latest and first records; outlets; up to 8 photos; related stories) and one page of developments, newest first (30 by default), read from the story's `member_event_ids`.
- `GET /api/v1/trending/{slug}/developments` (`trending.py::trending_story_developments`): further pages of the same story by a `before` cursor, optionally one facet (since v0.0.138.0).
- `GET /api/v1/events/{id}` (`events.py`): the record's story slug, only when the story holds two or more records.
- Search (`search.py`) groups matches by story; story-wide Ask (`agent/rag.py::retrieve_grounding`, `story_wide=True`) reads the story's records from `story_events`, and still also the Leiden `event_story` partition.
- `/api/v1/admin/stories` (`admin_stories.py`): listing, search, pin and unpin (1 to 30 days, audited).

Web (`web/src/app/`): `/trending` (list), `/trending/[slug]` (the story page), `/story/[id]` (a record page, despite the name, with a link to its story), and the sitemap, which lists every story whose page asks to be indexed (`GET /api/v1/sitemap/stories`). The rule is stated once, `common/stories.py::story_indexable`, applied to rows by `api/routes/trending.py::indexable_stories`; the list and the story payload carry it as `indexable`, and the page's robots, the sitemap and IndexNow read that. A merged slug answers a permanent redirect (308) to its canonical story.

## 9. Flags and operations

All default to `off` in `common/config.py`. The programme's backend audit (2026-11-24) records production as `PRISM_STORIES` live since 2026-10-02, `PRISM_STORY_MERGE` live and `PRISM_BREAKING` shadow. The values themselves are set per environment in Railway; no checked-in record of them exists until T-003.

| Flag | Modes | Effect |
|---|---|---|
| `PRISM_STORIES` | off, shadow, live | off: no assignment. shadow: assigns, stories unserved. live: stories served; the Leiden partition and veto loops skip every cycle and `refresh_stories` replaces the Leiden trending pass. |
| `PRISM_STORY_MERGE` | off, shadow, live | shadow logs planned merges; live applies them. |
| `PRISM_BREAKING` | off, shadow, live | Computes and stores; nothing reads it (section 6). |
| `PRISM_STORY_MIN`, `PRISM_STORY_RUNNING_MIN` | float | Attach floors 0.70 and 0.60. |
| `PRISM_TRENDING_INTERVAL_S`, `PRISM_STORY_MERGE_INTERVAL_S` | seconds | 600 and 3,600. |

**Going live** (`tools/stories_live.py`), once `PRISM_STORIES=live` reaches the worker. One transaction, holding `stories.assign`: lists every judge-built story's records in `member_event_ids` (a shadow story turns dormant), runs `refresh_stories(everything=True)`, and redirects each Leiden story whose records sit at least half in one judge-built story (following absorptions) to it; the other Leiden stories go dormant. Without `--apply` it prints and rolls back. `--revert <journal>` puts the stories back in shadow and restores the rows it changed; run it once `PRISM_STORIES=shadow` has reached the worker.

| Tool | Purpose |
|---|---|
| `tools/assign_stories.py` | Places the backlog in first-report order (`--days` 14, `--limit`, `--reset-shadow`). Refuses to run with the flag off. One judge call per record with a nearby story. |
| `tools/audit_stories.py` | Read-only scoring of one status: size distribution, fragmentation of watched stories, a blind-read sample of attaches. |
| `tools/story_anchor.py` | Creates a running story (section 3). |
| `tools/merge_stories.py` | Merge backlog (section 5). |
| `tools/stories_live.py` | Go-live and revert. |

## 10. Known limits and what is planned

Planned work is not built.
- **Two membership stores** (audit S4; programme decision A7): the target is one store, `story_events`. Serving moves first (T-031, API contract II: stories, search, entities typed), then podcasts and X matching; the JSON column is dropped a release later after a backup (T-028).
- **Leiden code and tables remain** (audit S3): T-004 deletes the code; T-028 drops `partition_runs`, `event_story`, `story_veto` after a backup. The new layer still imports `_community_facts` and `_label` from `correlation/trending.py`, and story-wide Ask still reads `event_story` and `partition_runs` for a record with no judge-built story (`agent/rag.py`). `correlation/threads.py` still holds the partition readers (`story_timeline`, `branch_tree_for_members`), but no served route reaches them today: the first has no caller and the second is behind the `STORY_BOUNDARY_STATUS` gate described below. `make sweep` still scores the Leiden layer; `make score` scores the stored record clustering against the hand labels, which is not the story layer either. No `make` target scores the live story layer.
- **The assignment lock is held across the judge call** (audit row 8). T-010 moves judges outside the lock; T-011 gives stories their own loop, stored centroids (today the centre is averaged from every member's gist per call) and a cheaper projection.
- **Refresh relabels one story at a time** (audit row 11); covered by T-011.
- **Story page**: since v0.0.138.0 (T-007) it opens on where the story stands and its latest development, one page of developments at a time. Search and related stories still count from the stored member list (T-008, T-031). T-052 is story page v2: catch up in 30 seconds, then the timeline.
- **Breaking has no reader.** T-021 reads the shadow log and then either ships the strip or deletes the loop.
- **IndexNow announces a story when its page asks to be indexed** (T-009-b): judge-built, two or more developments, two or more outlets (`common/stories.py::story_indexable`, the rule the page's robots and the sitemap apply), counted as the page counts them, in the run after the story gains a record or absorbs another story (since T-009-c: the same candidates as the stories sitemap, listed or not, since a story is stamped before the refresh pass lists it; and the absorbed story's old address once). The module constant `STORY_BOUNDARY_STATUS` no longer gates it; the constant still keeps the route map and the branch tree off in `api/routes/trending.py` until T-004 deletes them.
- **Splits remain possible.** The merge pass folds splinters after the fact, and a record the judge cannot read founds its own story first.

## 11. What was retired

Until 2026-10-02 stories were a global Leiden partition rebuilt every 15 minutes, with a branch tree and an hourly LLM veto, kept only while a story trended. It could not hold a story past about 25 records: on 2026-10-01 the Iran war's 360 records sat in 198 groups and the Flydubai attack's 102 in 35 (`correlation/stories.py` docstring, changelog 0.0.125.0). Persistent stories replaced it in v0.0.125.0 (shadow, 2026-10-01) and v0.0.130.0 (live, 2026-10-02). The founder approved deleting the code on 2026-10-02; it is still in the repository until T-004.

Documents: [STORYLINE-DESIGN.md](./archive/STORYLINE-DESIGN.md), [STORY-GRAPH.md](./archive/STORY-GRAPH.md), [the stories, breaking and segments plan](./archive/plans/stories-breaking-segments.plan.md).
