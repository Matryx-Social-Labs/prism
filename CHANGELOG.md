# Changelog

All notable changes to Prism are documented here.
Format: [MAJOR.MINOR.PATCH.MICRO] — dated YYYY-MM-DD.

## [0.0.141.251] - 2026-12-22

### Removed — the design documents of the superseded look (D-42)
- The look is being redesigned completely. CLAUDE.md's Design System section now says so: new design work follows
  `docs/design/v4/`, fixes to the live site follow `docs/archive/DESIGN-v2.md`, and a short list says what still holds.
  DESIGN.md says at its top that it no longer binds new design work, and the documents that pointed to it for new work
  (README.md, PRODUCT.md, `docs/README.md`, `docs/FRONTEND.md`, the v3 component specs' README) say the same.
- Deleted: `docs/design/claude-design/`, the story page's three comps with their index and audit, and
  `docs/design/v3/directions/` except six files that the CI token checks, the interaction prototype and PRODUCT.md
  still read (`d/tokens.css`, `d/layout.css`, `d/ui.js`, `shared/data.js`, `shared/lib.js`, `shared/icons.js`).
- Kept: the story page's real data, `docs/design/v3/screens/story/data/`, with its README cut to describe it.
- Docs only: nothing on the live site changes.

## [0.0.141.250] - 2026-12-21

### Added — the 32 component specs' States tables say what the reference prototype draws (T-082-i unit 2c)
- Every spec's States table now matches the prototype: the tokens, the motion, the reduced-motion and forced-colours
  forms, a `?pin=` link for each drawn state, and a reason for each state the control does not draw.
- The follow control settles decision 116: the lit rim, never a fill. Decision 127 is amended: the row flood is on
  every tappable row. `states.md` is regenerated from the prototype's table, with an `id` column.
- `docs/design/v3/interaction/specs-check.mjs` and its self-test check the specs against the prototype; `npm run
  check:tokens` runs both in CI.
- Prototype: a copied link confirms in place (no toast), Following's press answers under reduced motion and forced
  colours, the copy matches the specs, the audio clip's Try again is its own button, and the drop highlight is one rule
  in `d/tokens.css`.
- Docs only: nothing on the live site changes.

## [0.0.141.249] - 2026-12-21

### Added — the story page in v3: three comps of the reports laid out in time (T-083-b unit 1, D-40)
- `docs/design/v3/screens/story/`: three clickable comps of the story page, drawn by three designers on the same real
  data, differing in where a development's full set of reports opens: A on the line at every width; B beside it (a
  solid pane from 1024, a sheet with a glass lip under it); C on the line under 1024 and in a pane from 1024. In all
  three the first reports of each development print on the line when the story opens, in the order they were
  published. Notes, measurements and screenshots per comp; `index.html` opens them.
- `data/stories.js`: four real stories read from the public API (a long one of 878 developments, the median case of
  2 developments with one report each, one from a single outlet, a quiet one), with tracking parameters removed.
- `audit-production.md`: the unslop audit of today's production story page.
- Documents only: nothing on the live site changes.

## [0.0.141.248] - 2026-12-21

### Added — comp D written back: state, motion and material tokens, DESIGN.md, native notes and the reference prototype (T-082-i unit 2b)
- `design/tokens.v3.json` and `docs/design/v3/directions/d/tokens.css`: the six states' values as tokens (hover and press
  floods, busy and done, the seat's weakest arc and hover rim, press-min, toast time), the glass surfaces' lip and
  `--surface-glass`, exits for the sheet, dialog and menu, and reduced-motion overrides that set every duration to 0
  and every scale to 1. One blur radius, 12 px. The lens drop's rim is 2 px (its weakest arc went from 1.72 to 3.28:1).
  The chosen-state seat is one recipe (tokens.css "SEAM"), and none of its rim stops is mixed with transparent.
  `packages/tokens` is regenerated. The live site's `globals.css` is unchanged.
- DESIGN.md Material and Motion describe comp D. Glass goes on the seven surfaces that float over the reading, and
  everything in the reading is solid with the lit seat. Phones and computers get one of three tiers: full, lean or
  solid. The device gate reads memory only, and iPhones always keep the glass. Other parts: the frame probe, the
  limits on blurred layers and area, the reader's own settings, and motion of glass.
- `docs/design/v3/interaction/native.md`: notes for the app (Expo in full, SwiftUI and Compose in one line each).
  `components/README.md` adds decisions 116–130.
- `docs/design/v3/interaction/prototype.html` (with its CSS and JS beside it) is the reference T-041 builds from. It
  covers all 44 controls in states.md, in every state including disabled and error. Each state can be pinned from
  the URL. A table maps every control and state to its tokens. The page shows the device gate's code, has Hindi,
  Urdu and Kannada samples, and works at 200% zoom. Seven checks run on load.
- Docs only: nothing on the live site changes.

## [0.0.141.247] - 2026-12-20

### Added — the story page's research and brief (T-083-a, D-40)
- `docs/design/research/story-page/`: `findings.md` (seven products' story or topic pages read signed out on
  2026-12-20, yes / no / partly on six questions, what was not read, and how far the founder's claim holds on that
  evidence), `patterns.md` (timelines, open-in-place entries, a pane beside the line, the jump by date, the "new
  since" marker and restoring the reader's place, from other kinds of product), `data.md` (production counts:
  developments per story, reports and languages per development, how long stories run) and `brief.md` (the page's
  purpose, its hero, the seven things a reader must be able to do with the evidence for and against the current
  design, and the open choices for the advisor). No comp is drawn; T-083 draws.
- Nothing from another product or from 21st.dev is in the repository: no screenshot, no copied text. Docs only:
  nothing on the live site changes.

## [0.0.141.246] - 2026-12-20

### Changed — PRODUCT.md says what a story is on Prism (T-083-a, D-40)
- Purpose gains one paragraph: an aggregator groups today's articles about a topic; Prism keeps each story's
  reports, each dated by when its outlet published it, across the languages it reads, so a reader can follow it over days.
  What is built (developments newest first, each opening to its reports) and what is planned (the reports on the
  story's own timeline, T-083; what is new since the reader last read, spec 02) are said apart. No company is named
  or compared. Docs only: nothing on the live site changes.

## [0.0.141.245] - 2026-12-20

### Added — comp D: the controls family with more glass, decided surface by surface (T-082-i unit 2a)
- `docs/design/v3/interaction/comps/d.html`: the synthesis the founder asked for (D-39, "more glass surfaces like in
  B"). Glass on the surfaces that float over content: the lens bar and the phone's five destinations as one band, the
  desktop masthead (the lens bar docks in it from 1024), the menu, the toast, and the sheet and dialog as a glass lip
  over an opaque body. Chips, buttons, Follow, the field, the switch and rows stay solid and carry comp C's lit seat.
- One blur radius (12 px), a live-layer budget per screen (phone at most 2, desktop at most 3, one on the lean tier),
  and three tiers (full, lean, solid) chosen before first paint: lean when not Apple and Save-Data or device memory
  of 4 GB or less. Every surface has a designed solid form. The chosen lens's edge holds 3:1 on any backdrop.
- `interaction/index.html` opens on D, with C and D side by side; `interaction/README.md` records the advisor's
  per-surface table and the critic's measurements. Docs only: nothing on the live site changes.

## [0.0.141.244] - 2026-12-20

### Changed — the sign-in page in plain words, and its last text arrows become icons (T-046)
- "An account adds" says `10 closer readings a day`, not "professional lens readings", as the Plus page and the
  story's reading already do.
- After the link is sent, the way out reads `Open Today while you wait`, not "Today's record is open while you
  wait"; the way out under the form reads `Back to the story without an account`.
- The page's two text arrows are now `BackArrow` / `ForwardArrow`, and both way-out links share one style
  (`inline-flex`, 44px tall, a 4px gap to the icon). The arrow guard (`web/src/components/icons.test.ts`) no longer
  allows any file: `ARROWS_ALLOWED` and its expiry test are gone.
- Nothing about signing in changed: no auth logic, API call or route.

## [0.0.141.243] - 2026-12-20

### Changed — reader links end in the arrow icon, not a text arrow (T-043-b)
- 35 link and button labels across 23 reader files ("All plans →", "← Today", the day links on `/feed/<date>`, the
  Today desk's "All …" links, press, for-publishers, watchlist, Ask's limit links …) now draw `ForwardArrow` /
  `BackArrow` (`web/src/components/icons.tsx`): the ArrowRight / ArrowLeft stroke icons at 14px, in the line of text,
  `aria-hidden`, and turned to face the reading direction under `:dir(rtl)`. The link's accessible name loses only the
  arrow, which screen readers used to read out as "right arrow".
- The glyph guard (`web/src/components/icons.test.ts`) bans → and ← too, also as `&rarr;` `&larr;` `\u2192` `\u2190`.
  `web/src/app/signin/page.tsx` keeps its two arrows until T-034 lands; the guard allows that file by name and fails
  once it has no arrow left, so the allowance cannot outlive it.

## [0.0.141.242] - 2026-12-20

### Added — every control answers every action: three clickable comps of the controls family and the pick (T-082-i unit 1)
- `docs/design/v3/interaction/states.md`: every interactive element in the 31 v3 component specs against the six
  states (hover, pressed, focus, selected, busy, done) and arrive/leave, each cell drawn, written only, missing or
  justified. Hover is the weakest state: 7 of 44 elements drawn.
- `docs/design/v3/interaction/comps/{a,b,c}.html`: three self-contained clickable comps of the same controls
  (buttons, Follow, the five destinations, chips, a field, a switch, the lens bar, sheet, dialog, toast, rows, menu),
  dark and light, 390 to 1440, Hindi and Urdu, reduced motion. A keeps glass on the lens bar only; B carries the
  bar's glass to every control over content; C makes the family one through the bar's seat, with one blur layer.
- C is the pick (independent critic, then the advisor), revised with A's drop rim, desktop floating bar, masthead
  press and Urdu rules; `index.html` is the one link; `README.md` holds the measured comparison and the choice.
- Docs only: nothing in the product, the build or CI reads these files.

## [0.0.141.241] - 2026-12-20

### Changed — the icon set is data the web and the app share, and four text glyphs are icons now (T-043)
- New workspace package `@prism/icons` (`packages/icons`) holds the 27 icons as data: name to SVG nodes on the 24 grid,
  each with its own stroke width or fill, tags `path`, `rect` and `circle` only, so the app can draw the same set with
  react-native-svg. One `IconName` type. No React and no DOM in the package; its lint and no-DOM typecheck run in CI.
- `web/src/components/icons.tsx` keeps every export name and draws from that data. A fixture taken from the old file
  proves all 27 icons render the same markup as before.
- Two icons are added, Plus and ChevronRight, from Lucide 1.94.0 (ISC, with Feather's MIT notice; `packages/icons/LICENSES.md`).
- The text glyphs `✓` and `+` on the follow chips, `›` in the subject and state breadcrumbs and `↓` after "on this story"
  are now Check, Plus, ChevronRight and ArrowDown, sized to the glyphs' ink. The icons are hidden from screen readers;
  the down arrow is no longer read out. A guard test fails if one of these glyphs returns to reader code.
- The package also holds the lens shapes (by the v3 token shape names) and the uncounted hatch as an SVG pattern; the
  admin trend chart's hatch reads it. The live lens marks and the CSS hatch are unchanged.
- The token ratchet is locked at the lower counts this left (raw px 554, inline colour styles 492).

## [0.0.141.240] - 2026-12-20

### Added — one vector per record, judged as search would serve it, on a fresh blind query set (T-037 phase 3e-2b)
- `tools/record_knn_judge.py` builds a fresh set of 100 search queries, `tools/gold_search_fresh.jsonl`, in the old set's
  mix of English and Indian-language queries. The queries are written from sampled records without looking at any search
  output. The tool then runs today's text search beside a tail of at most 3 nearest records from a one-vector-per-record
  index, prepares blind judging batches with hidden controls (two judges on every added row), and scores both against
  the build bar fixed before any result was read. Measurement only: no route, model or migration changes, and nothing
  reaches readers. The bar's verdict on this run is that search stays text-only.

## [0.0.141.239] - 2026-12-20

### Changed — Ask's whole-story read is bounded, and says so when it falls back (T-091 follow-up 2)
- A Plus question reads every development's reports. On the largest stories that read could take several seconds
  in the database before any answer began. It now runs under a 4-second statement timeout, in a savepoint.
- Past the bound, Ask answers from this development's reports and says so before anything else: "I couldn't
  search all of this story's reports in time just now, so this answer draws on this development's reports only."
  A Plus reader never gets less than a free one, and never a silently smaller answer.
- It is not an error: no error event, no statement-timeout count, one info log line (`ask_story_out_of_time`). A
  cancel by hand (`pg_cancel_backend`, also SQLSTATE 57014) is still an error.
- The member filter reads `word_count > 0` instead of trimming every member's full text; both writers set it from
  the text. On the largest served story the two filters keep the same members (0 differ), and the read is about a
  third faster warm. Text of tabs or newlines only no longer takes a slot.
- `tools/eval_ask.py` builds the judge's sources after the answer, in the scope the answer used.
- No migration, no flag, no API or web change.

## [0.0.141.237] - 2026-12-20

### Changed — Exa's crawler keeps the story pages and is refused the rest; /about refreshes hourly (T-092)
- Exa's crawlers were half the web's renders. `robots.txt` now refuses ExaSearchBot the entity, quote and private
  pages and keeps the story and trending pages open to it, since a cited answer lands on a story; its image crawler,
  which fetched share images, is refused everything. Search engines and the other citing crawlers are unchanged.
- `/about` refreshes each hour instead of each minute, and so do the feed, record and question fetches it makes
  (Next re-renders a page at its shortest fetch clock). Its live example may be an hour old. Every other caller of
  those fetches keeps its clock. A refresh during an outage of the feed or the records now fails, so the cache
  keeps the last good page instead of an hour of "no example".


## [0.0.141.236] - 2026-12-20

### Added — Design System v3 tokens are generated beside v2, behind a preview switch (T-040)
- `design/gen_css.py` now walks `design/tokens.v3.json` into a new package, `packages/tokens`: `tokens.css` with
  every rule under `:root[data-ds="v3"]`, `src/tokens.ts` (typed light and dark values for the app) and
  `src/tailwind-preset.ts`, whose classes are named after the custom properties (`bg-ground`, `p-s-6`,
  `text-fs-4`, `rounded-r-record`, `duration-t-press`, `z-z-dock`). A new token group flows through with no
  generator change, and `--check` covers all three files.
- Preview: `?ds=v3` turns v3 on for that browser (`localStorage` key `prism.ds`) and `?ds=v2` turns it off. It is
  not linked from anywhere, and the server never reads it.
- With no switch set, readers see no change: the existing CSS files from `next build` are byte-identical, and one
  v3 file is added.
- CI: `npm run check:tokens` runs a ratchet on raw px (555), hex colours (37), arbitrary spacing (116) and inline
  colour styles (494) in reader code, whose counts may only fall, plus `docs/design/v3/tokens-check.mjs`.
- Fixed during review: the `prefers-contrast: more` override now reaches a light-themed `<html>`.
- No migration, no flag, no API change.

## [0.0.141.234] - 2026-12-20

### Added — a kNN latency study: can search's gist nearest-neighbour step answer inside production's memory? (T-037 phase 3e-2a)
- `tools/knn_latency_bench.py` copies the gist vectors and the join's four tables out of production through the
  read-only role (keyset chunks under the 5 s cap), builds each index option in a local, memory-capped Postgres
  container at production's versions (PostgreSQL 18, pgvector 0.8.5, shared_buffers 128 MB) and times 3e-1's kNN
  statement against it: every article (vector, halfvec), every article in a side table with an inline halfvec, or one
  vector per record. The memory sweep (the index's share at 2.0, 1.5, 1.0 and 0.5 GB) is the curve a later memory
  limit is read against. Measurement only: no route, model or migration changes, and nothing reaches readers.

## [0.0.141.233] - 2026-12-20

### Added — a runbook for the production database's own certificate and TLS demanded; the tools verify it (T-026-c)
- `docs/DEPLOYMENT.md` §2.5: a founder-only runbook, all admin SQL with reloads and no restart. It makes a CA and a
  server certificate on the server (the key never leaves the volume, the CA key is deleted), points the server at
  them, and turns every non-loopback `pg_hba.conf` rule into `hostssl` from a byte-for-byte backup. Each step has
  its checks and its way back, plus renewal and a start-command escape if the server will not start. All of it was
  rehearsed on a local `pgvector/pgvector:pg18` container, ways back, renewal and restarts included. The escape's
  Railway half was not rehearsed.
- The tools raise a non-local URL to `verify-full` when `PGSSLROOTCERT` is set, and a URL's `sslrootcert` now
  works on SQLAlchemy engines too. `python -m tools._tls <url>` checks the server's identity against the CA
  without logging in, prints the certificate's end date and days left, and exits 1 under 30 days.
- Nothing changes in production until the founder runs the runbook.

## [0.0.141.232] - 2026-12-20

### Added — a fetch probe that measures a page fetch exactly as production makes it (T-098 unit 1)
- `python -m tools.fetch_probe <urls.csv | ->` reads `source,url` (plus optional stored fields it passes through)
  and fetches each page once with the client the worker uses: the same honest user agent, the vetted transport
  and the non-public-address guard, the same timeout and redirects. No retry, at most 2 requests a host a second
  (robots.txt included), no database, no model call; one CSV row a URL to stdout (status, final host, bytes,
  words as production extracts them before the feed-dependent guards, content type, page title, time, the edge
  headers, robots.txt for our string). It writes nothing to disk.
- `enrichment/fulltext.py` hands the probe its client (`fetch_client`) and its extraction (`extract_page`):
  a move, the page fetch and the stored text are unchanged.

## [0.0.141.231] - 2026-12-20

### Changed — /grievance is served from the cache; crawlers rendered it on every hit (T-092)
- The page read its query (`?kind=`, `?record=`, the prefill a record's "Something wrong?" link carries) on the
  server, so every hit was a function render: a tenth of the web's renders in a sample of 4,000, mostly proxy
  networks that ignore robots.txt. It is now prerendered at the monthly count's 300 s clock, and the form reads the
  query in the browser (`app/grievance/PrefilledForm.tsx`, inside Suspense; the page's HTML holds the empty form).
- The monthly count's fetch now throws on a failed reply, so a failed refresh keeps the last good page; only a
  build with no API prints "cannot be reached" (`lib/build` `nullAtBuild`, as the state and archive pages do).
- `check:cache` expects `/grievance` at 300 s.

## [0.0.141.227] - 2026-12-20

### Changed — enrichment stores an article's first chunk only, and Ask embeds the reports per question (T-091 phase 3)
- Enrichment writes one `article_chunks` row an article, chunk 0, the one correlation reads when an article founds
  an event. The other chunks were stored for Ask alone.
- Ask no longer reads `article_chunks`. It takes up to `top_k` members with text (8 for a record, 16 story-wide),
  those whose gist embedding is nearest the question first and then the newest, chunks their text, takes passages
  round-robin across them up to 16, embeds them in slices of 4 so a search query can use the model between
  slices, ranks them by cosine and stores nothing.
- What a reader sees change: with many members sharing the 16-passage cap, a long article is searched only in its
  first passages, where it used to be searched end to end.
- `tools/repair.py`'s markup repair writes chunk 0 only, as enrichment does.
- No migration and no deletion: rows already stored keep every chunk.

## [0.0.141.226] - 2026-12-17

### Added — the extraction bake-off measures a cheaper model language by language, on production's own call (T-013)
- `tools/bakeoff_extract.py` is rebuilt on the T-012 bench's harness: `sample` draws equal parts per language from
  production through the read-only role (each language spread over its outlets, then its short, middle and long
  thirds) plus the adjudicated gold-claim articles; `run` sends every model through the production extraction call
  with one budget for the folder, every candidate pinned to one provider, and the fallback model off, so a refusal
  is counted as a refusal and not stored as the candidate's answer; `report` prints, per language, refusals,
  headline and brief rules, quotes kept and in the article's own script, entity and gist agreement with the
  incumbent beside the incumbent's own rerun (the noise floor), gold quotes found, tokens, and the monthly cost and
  saving at 5,000 and 50,000 articles a day weighted by production's language mix, per language and in all.
- The T-012 bench now keeps each attempt's native finish reason and refusal flag, so a refusal from a provider
  that answers empty is still read as one.
- Tools only: no model is called by this release and nothing in the api, web or worker changes.

## [0.0.141.225] - 2026-12-17

### Fixed — the readers-and-follows migration's downgrade says what it now does (T-035-e)
- `aca68aec92c6`'s `downgrade()` said the watchlist table would be left behind as a snapshot. Since `3a7538dd9a80`
  dropped that table (its downgrade recreates it empty), downgrading past both loses every follow. Comment only.
- The check of the 2026-12-14 backup found every watch the old table held in `follows` (3 watches, 2 accounts), so
  nothing is restored.

## [0.0.141.224] - 2026-12-17

### Changed — the /trending list and the archive pages read by index instead of walking whole tables (T-091-c)
- The /trending list picked its 3 active stories by reading all 152k: its "pinned while the pin holds" clause
  could use no index. The clause now has one (migration `a3c9e1f47b20`, a partial index on `stories.pinned_until`,
  built concurrently), so the list's rule is two small index reads; so is the worker's summary refresh's read of it
  (its clearing of the rest, every 10 minutes, still reads every story).
- An archive day page and the archive index found the first and last article of each day by reading every article.
  They now read the fetch-time index: on production the index went from a 413 ms walk to 3 ms, and the answers are
  identical (101 read days and two day windows compared). `fetched_at` and `created_at` are the same insert time on
  every article.
- Not changed here: the hourly podcast matcher's per-window `stories` read, the largest source left (about 240 walks
  in a minute each hour), is replaced by T-028 phase 4 (#466, held); the stories sitemap's read (once an hour).

## [0.0.141.223] - 2026-12-17

### Changed — /healthz's freshness read uses indexes instead of walking whole tables (T-091-b)
- Three indexes, built concurrently (migration `c5a89f55cbb7`): `raw_items(observed_at)`, the pending items'
  `raw_items(observed_at) WHERE relevance = 'pending'`, and `articles(fetched_at) INCLUDE (id, raw_item_id)`. The
  freshness window, the newest observation and the oldest pending classification now read an index, and the
  correlation age reads articles through the covering index. Measured on a copy shaped like production: one read
  went from about 730k buffers to 279k, and from 3 full passes of `raw_items` to 1 (4 to 1 when the window is
  empty); `articles` from 1 to 0. The figures are unchanged: the SQL is the same.
- Not yet: the oldest pending enrichment (relevant items with no article, of any age) still walks `raw_items` once
  per read, and the correlation age `event_memberships` once; exact figures need both.

## [0.0.141.222] - 2026-12-17

### Added — the search bench measures meaning matches (T-037 phase 3e-1)
- `tools/search_bench.py --knn` embeds each judged query on the machine running the bench, finds the records whose
  English gist is nearest on production (read-only), and scores today's search against three ways of adding those
  records. 738 more judged results go into `tools/gold_search.jsonl`. Nothing a reader sees changes: the numbers say
  meaning matches would find much more, but too many of the extra rows are wrong and the lookup is far too slow
  today, so they are not served.

## [0.0.141.221] - 2026-12-17

### Added — a dead or complaining address stops getting bulk email (T-036-c)
- Resend can now tell the API when an email bounced for good or was marked as spam
  (`POST /api/v1/email/resend/webhook`, signed by Resend, refused when unsigned, stale or forged). The accounts at
  that address have the week's stories and the daily email turned off, as the unsubscribe link would. Sign-in and
  billing emails still go. Until `RESEND_WEBHOOK_SECRET` is set the endpoint answers 503 and nothing changes.

### Changed — the send log carries no address
- A sent email's log line names Resend's message id and the subject, not the recipient. A refused send says the
  status, Resend's error name and its message with any address masked. (The console sender, which only runs on a
  laptop, still logs the address and the message: the local sign-in tool reads it.)

### Fixed — a sign-in email is not lost to a moment's rate limit
- When Resend refuses a send for its rate limit and asks to wait 5 seconds or less, the send waits and tries once
  more. A longer wait is a quota and fails at once, as before.

## [0.0.141.220] - 2026-12-17

### Added — where a search's time goes, one log line per request (T-037-c phase 1)
- Every request to `/api/v1/search` writes one `request_trace` log line: its status and total, every
  connection taken from the pool (after its health check), every statement with the start and length of
  each, the commit, and a few marks inside the route, so a gap between two steps is Python or Redis time.
  Statement text only, never what was searched. No header and no new route; other routes write nothing.

### Fixed — a pasted message's check gives the request its own time limit back
- The check's word search ran in a savepoint that kept its 3 s limit for the rest of the request, and the
  savepoint's end was sent in a way the limit could cancel. It now ends the same way the partial lookup does,
  through one shared helper, which also releases the savepoint so one limited lookup inside another cannot
  leave the outer limit on.

### Fixed — a search the API fails no longer reads "Nothing found"
- A 5xx on the first page of a search now shows that search is unreachable, as a network failure does. A
  4xx other than the rate limit still reads as no results.

## [0.0.141.219] - 2026-12-17

### Changed — stories are read from one place, the judge's (T-028 phase 3)
- Every page, list and feed that shows a story now reads its records from the story's own record table only. The
  older stored list of records is no longer read anywhere a reader or a crawler can see (it is still written until
  a later phase stops it, and is dropped after that).
- Old groupings made before stories were judged (288, all dormant and never listed or indexed) are retired: their
  pages answer 404, they leave the story list, search and related stories, and about 1,264 old record pages lose
  their "Provisional grouping" link. No reader followed any of them.
- 1,946 stories merged into one of those groupings also answer 404 instead of redirecting to a page that is gone.
  The other 2,468 merged stories keep their permanent redirect to the story that absorbed them. Whether a story
  answers 404 is decided where its merge chain ends, so a chain that ends at a live story always redirects.
- The stories sitemap and IndexNow pick their stories from the same record table. The same 18,628 stories qualify
  as before, and the sitemap's query is about twice as fast. IndexNow now announces every story absorbed into
  another (a few dozen addresses a day, each a redirect), since what an absorbed story held moves with it.
- A shadow story is never served, also at the end of a merge chain.

### Removed
- The worker's hourly `story_membership_drift` log line and its check: there is one list of records now, so there
  is nothing to compare.
- No migration, no flag, no model call, no API schema change.

## [0.0.141.218] - 2026-12-17

### Added — search shows records that hold most of your words, under their own label (T-037 phase 3d)
- The search page now asks for partial matches. Records that hold most but not every word of a search (3 of 4
  words, or all but two of five or more) are listed below every full match, under the label "Matching most of
  your words" with their count. They never sit in the full-match list, and a story's records are grouped within
  each section separately.
- "More results" asks for them too, and is no longer offered once they have arrived, so a search with exactly
  one page of full matches still shows its partial matches on the next page.
- If the partial lookup runs out of time, the page shows the full matches alone, with no error.
- When only partial matches exist, the page says no story has every word, then lists them. One status line,
  present from the start, tells a screen reader what was found; focus moves to the new section when "More
  results" brings it.

### Fixed — a search that asks for partial matches could answer 500
- The partial lookup's 300 ms limit could cancel the rollback of its own savepoint, which left the request's
  transaction aborted. The rollback is now sent as one plain message: still under the limit, but the client's
  round trip no longer counts against it.

### Measured — the number of words a partial match needs stays as it is
- 174 more judged results in `tools/gold_search.jsonl`, judged blind. Asking only 2 of 4 words raised the mean
  reciprocal rank from 0.560 to 0.620 (n=100), but only 16 of its 181 extra top-10 rows were relevant and the
  slowest searches got 89 ms slower, so by the rule fixed beforehand it was not adopted.
- No migration, no flag, no model call, no API schema change.

## [0.0.141.217] - 2026-12-17

### Changed — tests seed stories the way production holds them (T-028 phase 2)
- Tests that built a story with its members only in the old `stories.member_event_ids` list now give it an
  anchor and `story_events` rows, as every live story has. A later phase removes the code that reads the old
  list; these tests would otherwise have broken with it.
- Merged stories in the seeds hold no `story_events` rows, and a simulated merge moves the anchor as
  `correlation/merge.py` does. The story-paging test now also fails if an anchored story ever counts its old list.
- Tests about stories with no anchor are unchanged; that later phase decides them.
- Tests only: no product file, no migration, no flag, nothing to release.

## [0.0.141.216] - 2026-12-17

### Changed — a story's old member list gets a default, and five retired columns leave the ORM (T-028 phase 1)
- Migration `72a5d08d9acb`: `stories.member_event_ids` defaults to `[]`. A catalogue change only; nothing is
  rewritten. It ships a release ahead of the code that will stop writing the column, because the worker
  deploys apart from the API's migration step.
- `enrichments.sentiment` and `events.breaking_at`, `breaking_outlets`, `breaking_languages`,
  `breaking_sudden` are no longer mapped by the ORM or named by the fixture tools. Nothing read them. The
  columns stay in the database until the last phase of T-028 drops them, after a confirmed backup.
- `tests/test_retired_tables_unread.py` now renames those five columns away and runs ORM reads and an
  enrichment write on them; putting a column back in the ORM fails it.
- No reader-visible change, no API change, no flag.

## [0.0.141.215] - 2026-12-17

### Added — search is limited to 60 a minute for one address, and the page says so (T-037-b)
- One address may send 60 searches a clock minute. Past that the answer is 429 with `Retry-After: 60` and
  `Cache-Control: no-store`, decided before any database work. The count is kept in Redis; without Redis, or
  when it takes longer than 250 ms, the search goes through. An IPv6 address is counted by its /64.
- `/check`'s daily cap (300) now also counts an IPv6 address by its /64, and its 429 is `no-store`.
- The search page says "Too many searches just now. Try again in a minute." when a first page or "More
  results" is refused, instead of "Nothing found" or a connection message.
- Not in this release: the partial lookup's round trips are unchanged (measured: the statement itself takes
  about 20 ms at p50 on production's database, read-only, 71 queries).

## [0.0.141.214] - 2026-12-17

### Added — the page `/admin/quality`: the four daily pipeline figures, each day with its count (T-019, phase 6)
- A founder-only page beside Pipeline and Spend prints what `GET /api/v1/admin/quality` returns for the last 7
  UTC days, newest first: model cost per article, copies the judges found, re-reads whose two orders disagree,
  and the watched stories' fragmentation (one small table per watched story).
- A share below 30 is printed as "k of n"; from 30 it is a rate with its count beside it. A day not counted is
  a dash that reads "not counted", never 0. Today's row is marked "so far" and the copies figure's last two
  days "provisional", with the floor it was counted at.
- A figure the API could not read says so while the others still show. The two sampled precisions are named as
  not measured yet.
- No chart: seven points whose counts differ are a table. No API change: the response is typed by hand in
  `web/src/lib/admin.ts`, as every admin page's is (admin routes are not in the public API schema).
- The admin `DataTable` takes two optional props: `caption` (a name a screen reader hears) and `fit` (every
  row shown, a row's name never split mid-word, the scroll box reachable by keyboard). Other pages are unchanged.

## [0.0.141.213] - 2026-12-17

### Changed — a search also finds a record through its member headlines (T-037 phase 3c)
- A record now matches when every word of the search is somewhere in its search document, member headlines
  included. A match that needs a headline ranks below every match of today (a new tier 4), so nothing a
  search returned before moves down. "Check a forward" is unchanged: it still needs every word in the title,
  summary or cast.
- New, off unless asked for: `partial=true` on `GET /api/v1/search` adds, when a page is short, records holding
  most of the words (all but one for up to four words, all but two for five or six), ranked by words found,
  below every full match. The response names them in `partial_ids` and says in `partial_timed_out` when that
  lookup gave up at its 300 ms limit. The site does not ask for them yet: they will be labelled first.
- Measured on production through the read-only role, 100 judged queries, the same hour for both: every result
  the old search returned keeps its order for all 100, and 20 of them gain headline matches below; the lookup
  itself took p95 174 ms against 179 ms. MRR@10 0.287 before, 0.417 now, 0.560 with partial matches on (the
  five Indian languages: 0, 0.240, 0.414). The bar of 0.6 is not met yet.
- 274 more results were judged for the bench by a model that did not write the queries, blind, with 40 hidden
  controls (39 agreed; a first round at 35 of 40 was thrown away). Each judgement records who judged it.
- Known and open: the search route has no rate limit, and a `partial=true` request can spend up to 300 ms more
  database time.

## [0.0.141.211] - 2026-12-17

### Added — a daily email of the morning edition, behind `PRISM_NOTIFY_EMAIL` (default off: nothing is sent) (T-036-b, phase 2b)
- An account can turn the daily email on (`PUT /api/v1/me/daily-email`, refused with a documented 409 while the
  flag is off) and off, and stop it from any copy in one click (`GET` asks, `POST` stops:
  `/api/v1/daily-email/unsubscribe`, RFC 8058). Its consent and its links are its own: stopping it leaves the
  week's stories as they were, and the other way round. The toggles' answers (the digest's too) are now
  `private, no-store`.
- A new stage of the notification tick (`notify/edition_email.py`, after the edition trigger, only while
  `PRISM_NOTIFY` is `dry_run` and `PRISM_EDITION` is live) mails each account that turned it on the stored
  edition of its OWN local day, from its edition time in its own zone and language. Never the day before's:
  with no edition yet for that day, nothing is written and the next tick tries again.
- The subject is the edition trigger's title, counted from the items the email lists; each item is an outlet's
  own headline, its count of outlets as the story page prints it, and the story's link. An item with no outlet
  headline is left out and counted; an edition with none left is not mailed. The footer says who sends it and
  carries the one-click unsubscribe, also sent as List-Unsubscribe headers.
- `dry_run` writes what would go to `notification_log` (kind `edition_email`, `email:dry_run:<date>`) and sends
  nothing; it never blocks the live send. `live` claims the day as `sending`, only while consent still holds,
  and the provider's answer makes it `sent` or `failed`. A failed send is tried at most 3 times, at least 30
  minutes apart; a row left `sending` (the mail may have gone) is not tried again.
- Live sends one email a second (half Resend's limit, which sign-in emails share), at most 150 a tick; the
  readers after are counted `deferred` and go at the next tick. After 3 failed sends in a row the tick stops
  sending and the rest, counted `stopped`, are left unclaimed for the next tick. A reader whose edition cannot
  be composed is skipped and logged; the others are mailed. The tick's log names the stage's mode.
- Live refuses to send while `PRISM_API_URL` or `PRISM_WEB_URL` is localhost, with the placeholder admin
  token, or with any email provider but Resend.
- Migration `1656f0a5ab44`: `users.daily_email_opted_in_at` and `daily_email_unsubscribed_at`; notification_log
  allows kind `edition_email` and statuses `sending` and `failed` (checks added unvalidated, validated after
  the commit; the migration can be re-run). The flag stays off and no account has opted in.

## [0.0.141.210] - 2026-12-17

### Added — the daily quality figures for the founders: `GET /api/v1/admin/quality` (T-019, phase 5)
- The route answers the founder allowlist only, takes `days` from 1 to 30 (default 7), counts UTC days and is
  `no-store`. Like every admin route it is not in the public API schema.
- Cost per article: the model spend ledger for the day over the articles fetched that day. It is a lower bound,
  and a day's spend includes work on articles fetched earlier.
- Copies the judges found: records first seen that day that were merged, or whose founding report a stored
  verdict puts at or above the verified-tier floor against a record first seen at most 72 hours earlier (the
  lower score when both orders were asked). It sees only pairs the candidate search reached, so it is NOT a
  duplicate rate. It is null on a day the merge pass asked nothing and nothing was merged; the last two days
  are marked provisional.
- Order split: of the escalation re-reads where both orders returned a score, those whose two orders fall on
  opposite sides of the attach line. It is counted from this release on by two new counters in
  `correlation/verify.py`; earlier days are null.
- Watched-story fragmentation: per watched story and day, the matched records, how many sit in the largest
  story and how many stories. The watch list and its matching moved from `tools/audit_stories.py` to
  `common/quality.py`, which the tool now imports. Records in no served story count as unplaced.
- Every figure carries its count beside the rate, and a part not counted is null, never 0. Each figure is read
  in its own transaction with a 5 second limit; one that cannot be read is returned as unavailable while the
  others answer.
- The two sampled precisions (wrong-attach rate, story attach precision) are not in the response until a daily
  sample exists.
- The Iran exclusion pattern is now matched on whole words (it used to drop titles containing "clashes"). That
  also changes `tools/audit_stories.py`'s counts.
- No page yet (phase 6), no migration, no flag, no model call.

## [0.0.141.209] - 2026-12-17

### Fixed — the photo fingerprint no longer rests on a call Pillow is removing (T-093-b)
- `dhash_bytes` read the 72 greyscale pixels with `Image.getdata()`, which Pillow 13 deprecates and Pillow 14
  (2027-10-15) removes. It now reads them with `tobytes()`. The fingerprint of a picture is unchanged: 12 images
  of 9 formats hash the same on the old and the new code, and three are pinned in a test that runs with
  deprecations raised as errors.
- The function answered `None` for any exception, so the removal would have turned every fingerprint into
  `None` with no error anywhere (repeated photos back in a story's rail). Bytes that are not a usable image are
  still a quiet `None`; anything else is now logged as `image_hash_error` with the error's type, and still
  answers `None`.

## [0.0.141.207] - 2026-12-17

### Changed — the landing is answered with no function in the way: the returning reader's redirect is a routing rule (T-055-e)
- A returning reader (cookie `prism.returning`) is still sent from `/` to `/feed` with a 307, but by a
  `redirects()` rule in `web/next.config.ts`, not by a middleware. The middleware ran as a function on every
  request to `/`. In Vercel's request logs for the 24 hours to 2026-12-17 10:48 UTC, 398 of 475 requests to `/`
  were a cold start of that function and took 570 to 1,414 ms (median 843); the 77 that met a running one had
  a median under 100 ms. Most of those requests are link previews and crawlers, each arriving alone.
- What changes for a reader: every query word on `/` now goes on to `/feed` (the middleware carried `ref`, `s`
  and `utm_*` and dropped a word given twice). `/feed` reads none of them on the server, and the usage beacon
  reads a word's first value, as it already does for a first visitor on the landing.
- Checked on a preview deployment: with the cookie `/` answers 307 to `/feed` with its words; without it the
  prerendered landing is served, and the request log shows no function event for `/`.
- `web/src/middleware.ts` is deleted, and a test fails if one comes back.

## [0.0.141.205] - 2026-12-17

### Added — `make eval` scores the live judges against the calibration labels; three rows are gated (T-019, phase 2c)
- `evals/snapshot.py` reads the view `label_answers` through the read-only role and writes aggregates only: per
  0.05 score cell of each label set, the counts answered same, follow-up, different, unsure and skipped, and the
  band's share of its set. No id, no text and no population is written.
- `evals/quality.py` prints a second table: for each set and score range the rate weighted by band (the draw is
  even per band, not proportional), the effective number of labels, a Wilson lower bound and a verdict
  (holds / does not hold / not enough labels). A figure is the precision INSIDE its range, not above the threshold.
- Gated in `evals/baseline.json` (exit 1 when k, n or the range moves): the verified-tier floor, the record merge
  floor and the story placement floor. The attach band is printed only: the attach decision reads scores the
  label set does not carry.
- What counts as right follows the judge's own question: for records only "same" (a follow-up founds its own
  record); for stories "same" or "follow-up". A person's answer replaces the model labeller's.
- The labels are one model labeller's and unaudited; the rules of the scoring were fixed in writing before any
  label was joined to a score. No threshold changes with this release, and nothing production runs changes.

## [0.0.141.204] - 2026-12-17

### Fixed — a feed that is refused again and stays down is told within hours, and so is its recovery (T-025-h)
- Since 0.0.141.192 a feed's own refusal email is capped at one a day, so a feed told, recovered and down
  again the same day was silent for up to 24 hours even when it stayed down. A feed not yet told of its
  present outage is now told once that outage is 6 hours old (`FEED_RELAPSE_TOLD_AFTER_HOURS`), at its next
  retry, once per outage. Outages shorter than that are still under the daily cap: four of them in a day
  send one refused and one recovered email (the first is told as before, at its twelfth failed poll). A
  feed that alternates outages of 6 hours or more with recoveries sends a pair for each, up to four a day.
- The recovered email is now sent once per telling: its throttle key carries the time of the newest refusal
  email the recovered feeds were named in, so the recovery of a relapse that was told is emailed, and a flap
  that was not told stays quiet for the 24 hours that key lives. A recovery whose count cannot be reset still sends one email a day.
- On the day of this release a host that recovered earlier in the day may send one more recovered email (the
  old key names are still in Redis). No migration, no flag.

## [0.0.141.202] - 2026-12-17

### Changed — the worker starts only on a schema at its code's head, and fails its deployment until then (T-026, phase 5)
- The worker used to wait up to 600 s for one named column and then exit. It now waits for the database's
  revision to reach its code's head, the same check the API makes, with no deadline: an exit would spend the
  platform's five restarts.
- While it waits, its `/healthz` answers 503 with `{"status": "error", "schema": "<why>", "rss_bytes": n}`, so a
  new worker deployment goes live only on its own schema and the previous worker keeps working meanwhile. The
  503 starts before the health endpoint opens, so the first probe cannot read 200 during the first read.
- It logs one line a change of state, not a poll: `worker_schema_behind`, `worker_schema_check_failed` (with the
  exception's type, since a database with no `alembic_version` table lands here as well as an unreachable one;
  a different type logs again, and its message is logged only for a network or database error, never a URL
  parser's, which may quote the URL),
  `worker_schema_ahead` (it starts, as the API does) and `worker_schema_at_head`. A `worker_schema_wait_long`
  error comes after 240 s, before Railway's 300 s health window fails the deployment, and again every 240 s:
  Railway does not probe a restarted container, so that line is the only sign of one waiting. The lines carry
  the local remedy, `uv run alembic upgrade head`.
- A migration longer than 300 s fails the worker deployment and leaves the previous worker on the new schema;
  docs/DEPLOYMENT.md says to redeploy the worker once the api is SUCCESS. The API's own start-up check is
  unchanged. No migration, no flag.

## [0.0.141.201] - 2026-12-17

### Changed — a search looks every word up in one document per record (T-037 phase 3b)
- A search reads `event_search`, the one document per record (title, summary and cast names) that 0.0.141.184
  added, instead of three lookups a word. What a search finds and the order it comes in are unchanged.
- Measured on production through the read-only role, the same 100 judged queries in the same hour: the first
  31 results are identical for all 100; a whole search took p50 207 ms and p95 474 ms, against 395 ms and
  1,425 ms before. Collection was paused during the measurement, so the database was quiet.
- A search whose words are all under three characters still scans, as before. Member headlines are in the
  document but are not matched yet.

## [0.0.141.200] - 2026-12-17

### Added — a record keeps a count of its independent accounts beside its outlets, stored and shown nowhere (T-014, phase 2)
- Each record rebuilt from now on holds `independent_count`: a copied text and the article it was copied from
  are one account, every other report counts as its outlet, and the count is never more than the outlet count.
- Only English copies are folded, because the copy bar was labelled on English pairs only. A language is added
  after its own held-out read; any other language counts itself.
- Nothing shows it: the web does not read it, the API does not serve it and Ask is not given it, until the
  held-out read of detections has passed (phase 3). While no origin is stored (production today, where
  detection is off) it equals the outlet count.
- The count is by text, not by the copied-from outlet's name: an outlet that ran a wire text first and also its
  own story stays two accounts. The labels bound pair precision, not this count; no record-level accuracy is
  claimed.
- Repair and recount tools that change a record's members or delete a copied-from article remove the stored key
  rather than leave it wrong; a missing key means "not known yet". No migration, no flag, no model call.

## [0.0.141.199] - 2026-12-17

### Fixed — an index for the placeholder-photo list, whose rebuild failed pages (T-096-k)
- The list of repeated pictures (outlet logos, stock shots) that are never shown as a story's photo is
  rebuilt every five minutes from the last 14 days of fetched items. With no index on when an item was
  fetched, each rebuild read the whole table twice, and in production it hit the API's 30 s statement
  timeout 16 times in six days, each a failed page for a reader.
- A new index on `raw_items (created_at)` (migration `c3f7b5364927`, built concurrently, so ingestion
  keeps writing) lets the planner read the 14-day window instead of the whole table. The production
  plan is read after the release. The query text is unchanged, so the list holds exactly the same
  pictures as before.

## [0.0.141.198] - 2026-12-17

### Changed — the notification dry run reads each reader in their own time zone and language (T-036-b, phase 2a)
- The notification tick, still a dry run that sends nothing, now takes each reader's time zone and language
  from their newest device that gave one, else the language their account holds, else India time and English.
- Quiet hours, the morning digest, the edition trigger, the daily cap and the logged local date all follow the
  reader's own day. The edition is told once a local day, from that day's edition or the day before's, never a
  later day's.
- A follow alert's headline and the edition are read in the reader's language where one exists, else English.
  A device zone the server cannot read falls back to India time and is logged.

## [0.0.141.197] - 2026-12-17

### Changed — the API no longer migrates when it starts (T-026 phase 4)
- The api container starts uvicorn only. Migrations run once, in Railway's pre-deploy step (`db/predeploy.sh`);
  a failed one stops the deployment and the previous one keeps serving.
- A missing or empty `PRISM_SERVICE_ROLE` now fails the pre-deploy step instead of skipping the migration.
- The API refuses to start on a database below its code's head: it logs `api_schema_behind` with both
  revisions and uvicorn exits, so the deployment fails its healthcheck and the previous one keeps serving.
  A database ahead of the code (an older container restarting) starts with an `api_schema_ahead` warning.
- Never bring a previous deployment back across a migration (docs/DEPLOYMENT.md §2.3b).

## [0.0.141.196] - 2026-12-17

### Changed — the overlap that makes an article a copy is 0.7, set from labelled pairs (T-014, phase 1b)
- An article is stored as a copy when at least 0.7 of its own five-word runs are found in an earlier
  article (was a starting 0.8). In a labelled draw of 172 cross-publisher pairs, read blind by two models
  with a third settling disagreements, all 132 pairs at or above 0.7 were copies (Wilson 95% lower bound 0.972); the
  four that were not sat between 0.51 and 0.61. The figures and their limits are in `docs/ML-EVALUATION.md`.
- The draw was English except one pair, so the bar is claimed for English only.
- Before any count uses an origin, 50 detections from shadow are read the same blind way and must hold no
  false positive.
- Nothing changes in production: `PRISM_ORIGIN` is still `off`, and nothing a reader sees uses an origin.

## [0.0.141.194] - 2026-12-16

### Fixed — the worker waits for the newest column before it starts (T-026-d)
- The worker's start-up wait now names `articles.origin_id`, the column 0.0.141.193 adds. It still named an
  older one, so a worker deployed together with that migration could have started before the column existed,
  and every read of an article would have failed until the API finished migrating.
- A test now fails when the newest migration adds a column and the wait does not name it.

## [0.0.141.193] - 2026-12-16

### Added — wire copy is recognised as it arrives, switched off: the detection, its column and the labelling tool (T-014, phase 1a)
- A new article's text is compared with articles read in the 48 hours before it whose titles are similar.
  When at least 0.8 of the new article's own five-word runs are found in an earlier one, the earlier article
  is stored as its origin (`articles.origin_id`). An origin is always an article with no origin of its own, so
  copies never chain. The 0.8 is a starting value: a labelled set fixes it before the switch is used.
- Nothing a reader sees changes, and every article still gets its own extraction. `PRISM_ORIGIN` is `off` by
  default; `shadow` stores the origin and counts the outcomes (`origin.detected`, `none`, `short`, `failed`,
  `same_url`, `root_gone`) and the time taken (`origin.detect`). There is no `on` yet.
- Detection can never lose an article: any error or a query over 3 seconds leaves the origin empty and is
  logged; an origin deleted before the article is stored is dropped, not fatal.
- Migration `3b8e6d1f0a27`: the column, its foreign key and check (added unvalidated, then validated), and two
  indexes built without blocking writes (`articles.fetched_at`, and the copies of an origin). Safe to re-run.
- `tools/gold_origin.py` draws blind pairs through the read-only role (cross-publisher, banded by overlap, with
  templated and short-inside-long strata), writes reader sheets and instructions outside the repository,
  merges two readers and an adjudicator, and scores precision with its interval, weighted by band. It prints
  "0.98" as met only with no wrong pair in at least 40 above the threshold.
- Release order: the worker reads the new column from its first article, switch on or off, so the migration
  must land before the worker restarts; an article handled in between fails and is retried without a second
  model call.
- Do not set `shadow` before the threshold is fixed by labels: an origin is written once, at the threshold in
  force that day.

## [0.0.141.192] - 2026-12-16

### Changed — a refused feed is told once the email really went out; a flapping feed emails once a day (T-025-g)
- A refused feed is marked as told (in its own collector state) only after the "Feeds refused by <host>" email
  was sent. A feed whose email was missed in the pass it became refused (the worker restarted, or the email
  could not go out) is told at its next retry, 30 minutes later. Before, a sibling feed's 24-hour window could
  keep it unsaid for up to a day.
- A feed that recovers and is refused again and again sends one refused and one "answer again" email a day,
  not one of each per cycle.
- A refused feed that answers while its failure count cannot be reset sends one "answer again" email a day,
  not one an hour, and no longer restarts its host's refusal window.
- Less email in one case, on purpose: a feed that was told, recovered, and goes down again inside the same 24
  hours is not emailed again until that window ends, even if it stays down.
- Once, at the first collection after this release: each host with a feed that is already refused gets one
  more refusal email, because no feed is marked as told yet.

## [0.0.141.191] - 2026-12-16

### Added — the extraction's hard-fact fields are measured and stay off: the bench tools and the result (T-012)
- `tools/bench_extract_facts.py` (sample, run, report) prices the fields behind `PRISM_EXTRACT_FACTS`
  (identifiers, figures, place, form) against production's schema on the same articles, with a second
  production arm as the noise floor; `tools/gold_extract_facts.py` writes blind label sheets and scores them.
- The final run (2026-12-16, 247 feed articles + 43 urls, 917 calls, USD 0.72) failed the pass rule on
  quotes: kept quotes per article fell to 0.80-0.85 of today's (the rule is 0.95). On cost, the figure fixed
  in advance (every pair) was +7%, under the +10% gate, but only because the off arm drew four runaway replies
  and the on arm none; on the pairs with no reply cut at the cap the fields cost about 15% more an article.
  The figures are in docs/ML-EVALUATION.md.
- `PRISM_EXTRACT_FACTS` stays off, so nothing served changes: the extraction schema and prompt production
  sends are the same as before.

## [0.0.141.190] - 2026-12-16

### Changed — a feed refused later on an already-refused host is told (T-025-f)
- A feed that becomes refused starts its host's 24-hour email window again, so the "Feeds refused by <host>"
  email goes out in that collection pass even when a sibling feed was already told hours earlier. Before, the
  second feed stayed unsaid until the host's window ran out, up to 24 hours.
- That email also names the host's refused feeds that were not asked in the pass (each is retried every 30
  minutes) under "Also refused, waiting for their next retry".
- The "answer again" email now ends with "Still refused on <host>: ..." when a sibling is still down, so it is
  not read as the whole host being back. It sends no extra refusal email.
- More email in one case, on purpose: feeds of one host that become refused in different passes send one
  email per pass in which one becomes refused. Feeds refused in the same pass still send one.
- A count that cannot be stored (the database refusing writes) does not make a feed "newly refused" on every
  pass: the window restarts only once the count is saved.

## [0.0.141.189] - 2026-12-16

### Changed — one alert email per cause, and a word when it clears (T-025-e)
- Feeds refused in the same collection pass that share a host are told in one email listing each feed (polls
  failed, last error, cut at 200 characters), once per host per 24 hours. Before, each feed sent its own.
- A feed that had been refused and fetches again sends one "recovered" email per host and pass, with how long
  it was down, measured from the first failed poll (a new watermark key, `rss_first_failed_at`); "unknown"
  when that time was never stored. The recovery ends the incident, so a second refusal the same day is told,
  unless another feed on the host is still refused.
- "No database backup in 30 hours" stays silent for 30 hours after the check first sees a bucket with no
  backup at all, so switching backups on no longer alerts before one was due. A bucket that holds a backup
  behaves as before, and a Redis that cannot be read still alerts.
- One feed whose poll raises no longer loses the other feeds' alert emails for that pass.

## [0.0.141.188] - 2026-12-15

### Changed — migrations get a step of their own before each deployment starts (T-026 phase 3)
- Railway now runs `sh /app/db/predeploy.sh` between a deployment's build and its start. The script runs
  `alembic upgrade head` when `PRISM_SERVICE_ROLE` is exactly `api`; with `worker`, or no value, it prints
  one line saying no migration was run and exits 0; any other value fails the step. The worker reads the same
  `railway.json`, so it always takes the skip: the api and the worker never migrate at once.
- Until `PRISM_SERVICE_ROLE=api` is set on the api service the step only prints that line, and migrations run
  where they always have: the API container still runs `alembic upgrade head` before uvicorn (a no-op once the
  step has migrated). That boot-time run is removed in a later release.
- A migration that fails in the step stops the deployment before it starts, and Railway does not retry it; the
  previous deployment keeps serving. Before, a failed migration at boot was retried up to five times, which
  could pass over a half-built index. `docs/DEPLOYMENT.md` §2.3b and `db/README.md` say what to check.
- The command is in `railway.json` and, for the api service only, in `.railway/railway.ts`.

## [0.0.141.187] - 2026-12-15

### Fixed — a deploy that leaves `PRISM_WEB_URL` out is no longer taken for a laptop (T-034-e)
- `is_local` read only the web URL, whose default is localhost. A deploy missing both `PRISM_WEB_URL` and
  `PRISM_ADMIN_TOKEN` would have accepted the placeholder admin token, and one missing both `PRISM_WEB_URL` and
  `PRISM_EMAIL_PROVIDER` would have written every sign-in link and code to its log. Production sets all three,
  so nothing was exposed.
- The second signal is `RAILWAY_ENVIRONMENT_ID`, which Railway sets on every build and deploy (its documented
  "Railway-provided variables"; present on the API and the worker). While it is set the process is a deploy:
  both start-up checks apply and the interactive docs stay closed. Nothing local sets it (CI, `make check`,
  compose and the workspace set-up were read). `railway run` on a laptop does set it, so that counts as a deploy too.

## [0.0.141.186] - 2026-12-15

### Fixed — the two worker and API statements still cancelled at 30 s (T-096-i phase 2)
- The entity tier of the candidate search (`correlation/clustering.py` `_match_by_entities`) read every record a
  common actor was ever in and only then applied the four-day window. It now builds the list of records inside
  the window once and reads only those. Measured on production (read-only role): the heavy case 17.7 s to 1.2 s,
  a typical one 806 ms to 279 ms; over 100 recent articles the old and the new statement gave the same record,
  weight and distance 100 times. A small article pays about 50 ms more for the list; an article with no publish
  date reads the whole list (240 to 410 ms, 3.3 s at worst).
- The story page's cast (`correlation/threads.py` `_story_cast`, `GET /api/v1/trending/{slug}`) is planned for
  its own members, as the timeline beside it already was: from a connection's sixth run Postgres chose a plan
  that expected 133 rows and read 66,174 (7 s on the largest story; 0.3 to 1.6 s now).
- No migration, no index. Not changed: neither statement's result or order.

## [0.0.141.185] - 2026-12-15

### Added — the quality loop can read /label work answers without who gave them, and draw its label sets (T-019 phase 2a)
- **Migration `7c1e5a90b4d2` adds the view `label_answers`**: the answers of work batches only (a qualification
  test or a practice round grades a person and is never in it), each with its task's payload, an opaque labeller
  reference so two labellers of one batch can be told apart, `machine` for the model labeller's account, and no name, email
  or time spent, no hidden check task, no answer of a revoked invite, and the batch as a hash of its key
  (the key of a self-join batch lets anyone answer). The read-only role is granted it by the ops role script, not by the migration.
- **`tools/gold_bands.py --draw`** reads production's stored verdicts since 2026-10-01 on the read-only role and
  writes four label sets, drawn evenly across score bands by seed, one pair an article within a set, shuffled so the order says
  nothing of the score, each task carrying its band's population: 200 attach pairs around the
  verifier's band, 100 verified-tier attaches just above their floor, 100 record-merge pairs, 100 story
  placements. Each task is the attach check /label already serves; the score, band and ids ride in keys /label
  never shows. `--push FILE` writes them as four unlisted work batches in one transaction: a production write,
  run only on approval.
- Nothing in the pipeline or the site reads either yet. Undo: `alembic downgrade -1` drops the view.

## [0.0.141.184] - 2026-12-15

### Added — one search document per record, kept by triggers; nothing reads it yet (T-037 phase 3a)
Migration `9e4b2c7a1f05` adds `event_search`: per record not merged away, its title and one text document
(title, summary, the cast's names once each in a fixed order, then the member headlines, a newline apart) and
`core`, the document's length before the headlines. `event_search_doc(id)` builds it; `refresh_event_search(ids)`
writes it, putting the record's row in place and locking it first, and writing only when something differs.
Triggers keep it current: on events (a new record, a changed title, summary, headline list or merge, a deletion,
TRUNCATE); on event_entities, a new link at commit (the pipeline adds a cast a link a statement, so a refresh at
each insert would lock between them and deadlock two attaches) and a removed or moved link a statement at a time;
and on an entity's rename. The migration fills it in batches at API start (a restart skips what is filled), then
builds the trigram index `ix_event_search_doc_trgm` CONCURRENTLY (waiting for a build a killed start left
running) and logs how long each took. Measured on a local copy of production's rows: the next phase's search over it returned the same
top 10 for 100 of 100 judged queries, p95 505 ms → 14 ms. Bulk tools that move links (entity fold, record merge,
repair) now also write these rows: run them while the pipeline is quiet, as now.
Undo: `alembic downgrade -1` drops the triggers, the three functions and the table; nothing else is touched.

## [0.0.141.183] - 2026-12-15

### Fixed — a model call that times out leaves the message pending instead of dead-lettering it (T-096-j)
- **`common/stream` treats the model client's connection errors as transient** (`APIConnectionError`, so
  `APITimeoutError` too), beside the provider 5xx of 0.0.141.179. The class-name test missed the timeout:
  "APITimeoutError" has no "connect" in it. A call cut by the 180 s deadline was already held; this covers
  the one shape that was not — a first attempt that fails fast and a retry that then times out.
- Found by the review of 0.0.141.179. No message was lost to it: the worker's log since that release shows
  no dead letter and no model timeout.

## [0.0.141.182] - 2026-12-15

### Changed — the attach repair can be applied to production and taken back (T-063 phase 2)
An independent review of `tools/repair_attaches.py --apply` and `--revert` found that a move committed with the
article in the wrong place when the judge failed, that the journal lived only beside the tool, that a revert did
not stick, and that the plan would leave some records with no article. Now:
- Each move writes its journal row into a new table, `repair_journal` (migration `b41d7e2c9f63`, additive), in
  the move's own transaction. `--revert-run <run>` undoes a run from the table; `--print-journal <run>` prints it.
- `--plan <csv>` moves only what a dry run's CSV marked "move"; with `--budget-usd 0` the plan applied is the
  plan that was read, or nothing is. `--limit N` is dealt across tier and month, not the N oldest rows.
- A move whose re-homing the judge did not answer is rolled back and the run stops; an article the live path
  would attach on a fuzzy tier without the judge's word stays where it is; the last article of a record stays;
  the apply refuses when Redis does not answer.
- The record's lens briefs and perspectives, written with the article that leaves, go with it and are restored by
  a revert, with the actors and the image. A revert goes on past an entry that fails, marks what it put back, and
  later applies leave those pairs alone. An article the live path puts back leaves its record as it was.
- `--read-sample <journal>` counts a run's moves as they stand now and writes 36 of them for a person to read.
- From the review of 0.0.141.180: a database address carrying both `ssl=` and `sslmode=` is refused, the window
  retry of `merge_duplicates` reads again only after a statement timeout (not an operator's cancel), and a
  negative `--sample-windows` is refused.
Nothing is applied by this release and no setting changes.

## [0.0.141.181] - 2026-12-15

### Fixed — the records sitemap no longer times out, and a timed-out read is a 503, not an unhandled error (T-096-i, phase 1)
- **The records sitemap and the Atom feed read `event_listing`, never a projection.** The month count opened
  every record's projection (stored out of line) to read its newest report time and was cancelled at the 30 s
  statement timeout 19 times in a day; a month's file 9 times. The same count over the listing ran in 987 ms
  on production (239,824 records listed, 40,252 indexed). Same records, same `lastmod`, same order.
- **`event_listing.latest_published_at`** (migration `b4e1f7a92c05`): the projection's value word for word,
  kept by the existing trigger and backfilled in small batches that skip any row a writer holds, so the
  backfill never waits on the pipeline and the pipeline waits on it for one small batch at most.
- **A read cancelled by the statement timeout is answered `503` with `Retry-After: 30`** and logged as one
  `api_statement_timeout` line (method and path), where it was `Exception in ASGI application` with a
  traceback, 63 times in a day. Only a GET or HEAD: a timed-out write, a statement cancelled by hand and
  every other database error are still a 500.

## [0.0.141.180] - 2026-12-15

### Added — the repair tools dry-run against the read-only role, and the record merge can read a sample (T-063 phase 1b)
`common/db.py engine_url()` turns an address written with `sslmode=` into the form the driver takes, so
`tools/repair_attaches.py` and `tools/merge_duplicates.py` connect with the read-only role. `merge_duplicates --events`
gains `--window-days` (a cold 7-day read passed that role's 30 s statement cap; a window the cap cancels is read
once more), and `--sample-windows K --seed N`: a dry run over K windows drawn across `--days`, every count labelled
as the sample's. A budget stop kept only the newest windows, which is not a sample of old duplicates. Refused with
`--apply`. Tools and tests only; nothing is applied and no setting changes.

## [0.0.141.179] - 2026-12-15

### Fixed — a model provider's 5xx no longer dead-letters the article (T-096-h)
- **A 5xx from the model provider is now an outage, not a bad message.** On 2026-12-15 OpenRouter answered 502
  ("Provider returned error") for an hour, and 559 `classified.items` went to the dead-letter stream unenriched:
  `_is_transient` knew connection errors, timeouts and Postgres "cannot serve" classes, but not
  `openai.APIStatusError`. A status of 500 or more now leaves the message pending, like a database outage.
  A 4xx stays permanent; 429 and the other quota codes were already transient (`LlmQuotaError`).
- **It still backs off.** With more than three messages failing, the topic is in an outage: one canary runs per
  redelivery window and the rest are held, with one `handler_transient_outage` line. A single article that
  always gets a 500 is still dead-lettered after six failures, so the provider is not retried for ever.

## [0.0.141.178] - 2026-12-15

### Removed — the old `watchlist` table (T-035-b)
T-035 copied every ticker and sector a reader watched into `follows` and moved `/api/v1/watchlist` onto it; the
table has been a frozen snapshot since, read and written by nothing. Migration `3a7538dd9a80` drops it and the
`Watchlist` model goes. Its `user_id` had no `ON DELETE CASCADE`, so a leftover row blocked deleting that
account. The migration first counts the rows whose account has no reader (such a watch never reached
`follows`); if there is one, it stops with an error and drops nothing. The downgrade recreates the table empty.
Merged only after the nightly backup, which holds the table, was confirmed.

## [0.0.141.177] - 2026-12-15

### Changed — the 3.7 GB vector index on article chunks that nothing read is dropped (T-096-a)
- **`ix_article_chunks_embedding_hnsw` is gone.** On production (read-only, 2026-12-11) it was 3,749 MB with
  `idx_scan` 0 over ~955k chunks. It was only written: every chunk insert walked the graph and pulled its pages
  into a 6 GB container's file cache, pushing out the pages readers need.
- **Ask is unchanged.** It is the only query that orders chunks by distance, and it filters to one event's or
  story's articles first: `EXPLAIN` on production of both shapes, the largest event (177 articles) included,
  reaches chunks through `uq_article_chunks_article_idx` and sorts them, never this index. That event took
  10.3 s on a cold cache, spent reading chunks, not sorting them.
- **Migration `5244cd8126b5`:** `DROP INDEX CONCURRENTLY IF EXISTS` with `lock_timeout` 30 s and no
  `statement_timeout`. The drop waits for every transaction holding a lock on `article_chunks` (a nightly
  `pg_dump`, a stuck worker transaction); if 30 s is not enough the deploy fails fast, the old release keeps
  serving, and the next deploy finishes the drop (`IF EXISTS` also drops an INVALID leftover). A test asserts
  the migrated database holds no vector index on chunks.
- **Rollback** is the `CREATE INDEX CONCURRENTLY` in `docs/DB-SCHEMA.md` (`article_chunks`), not
  `alembic downgrade`, which would also undo every later migration.

### Fixed — the admin edition test no longer fails on any day but 2026-12-14
- `web/src/app/admin/edition/page.test.tsx` pins `Date` to its fixtures' day; the page's day picker opens on today, so from 2026-12-15 three assertions failed and turned every pull request's web check red.

## [0.0.141.176] - 2026-12-14

### Security — tools refuse an unencrypted connection to a non-local database (T-026-b)
- The production database has offered TLS on its public address since 2026-12-14 13:54 UTC. From this release
  the tools demand it: a tool no longer opens a plaintext session to a database that is not local.
- Every tool in `tools/` that builds or takes a database URL (`--db`, `--index-url`, `REPAIR_DATABASE_URL`,
  `PROD_RO_DATABASE_URL`, the Railway lookup) asks for `sslmode=require`, and asyncpg refuses a server that
  declines TLS rather than falling back to plaintext. A weaker mode passed by hand is replaced;
  `verify-ca`/`verify-full` are kept. This covers the tools added since the change was written: the search
  bench, the collation repair, the attach replay and the embedding bench.
- The tools that use the app's own engine (`repair_attaches`, the backfill and merge tools and others) get the
  same rule: a non-local `DATABASE_URL`, from the environment or `.env`, gains `ssl=require` when `tools` is
  imported. The API and the worker are unchanged.
- Local databases, unix sockets, the docker compose names and Railway's private network are left exactly as
  they were, so local development and the test suite behave as before. A list of hosts counts as local only
  when every host in it is.
- A malformed `--db` URL is reported without echoing it (it holds a password).

### Changed — `docs/DEPLOYMENT.md` §2.5 records how TLS was switched on
- Three settings and a reload on the running server, pointing at the certificate pair the image ships; no
  restart and no image change. The earlier plan (Railway's TLS image) fails two prechecks on this database and
  was not used; the section says which.
- Three limits are written down: an image without those two files stops the server at start (so TLS is
  switched off before an image change); the server offers TLS but does not demand it, so the clients enforce
  it; and `require` encrypts without proving who the server is. T-026-c closes the last two.

## [0.0.141.175] - 2026-12-14

### Changed — the search bench has its baseline, and reads the encrypted read-only address (T-037)
Tools only; nothing served changes.
- `tools/search_bench.py` accepts a read-only address carrying `sslmode=require` (asyncpg spells it
  `ssl=`; passed through it failed at connect).
- `tools/gold_search.jsonl`: an independent judge marked all 208 unjudged top-10 results (103 relevant,
  105 not); no result is left unjudged.
- Baseline on production, 236,455 live records, 100 queries: **MRR@10 0.288** — English 0.577 (n=50),
  Hindi, Kannada, Malayalam, Odia and Tamil 0.000 (n=10 each); known-item 0.376 (n=30), entity 0.531
  (n=33), cross-language 0.000 (n=37). **p95 1,383 ms**, p50 408 ms, over the public proxy (44 ms a round
  trip). Both are under the task's bar (0.6, 200 ms), so phase 3 is needed.

## [0.0.141.174] - 2026-12-14

### Changed — no model call asks for perspectives or stance (T-004-b phase 2)
- **The event analysis and the lens brief no longer ask for perspectives, and no report is sent with a
  stance.** The record API still answers `perspectives: []`. The `perspectives` table is not written and
  not dropped; T-028 drops it.
- **The brief eval can regenerate, re-judge and compare.** `evals/brief_groundedness.py --regenerate` writes a
  brief again in memory from the record its model is sent, read-only (`PROD_RO_DATABASE_URL`, `sslmode`
  now honoured); `--rejudge` scores saved briefs again; `--compare` pairs two runs by record.
- **Measured on production records, read-only, before and after on the same records:** the Reader brief
  paired n=19, mean difference +0.066 grounded, one-sided 95% lower bound +0.017; the Markets lens brief
  paired n=20, +0.020, lower bound −0.019. The event analysis writes 738 → 516 output tokens a call.
- Until production's Langfuse `lens-brief` prompt is synced, the call still passes an empty
  `perspectives`, so the old prompt never reaches the model with its placeholder in it.

## [0.0.141.172] - 2026-12-14

### Changed — every setting is read in one place, and what the API serves has its own switches (T-003)
- **The sixteen raw `PRISM_` environment reads are `Settings` fields.** The worker's intervals and
  concurrency, the stream cap, the embedding threads, the transcription model and the two database timeouts
  keep their names, types and defaults. A test fails on any new raw read.
- **`PRISM_QUOTE_VERDICTS_SERVE`, `PRISM_X_SERVE` and `PRISM_PODCASTS_SERVE` decide what the API serves.**
  Unset, each takes its pipeline flag's value in that service, so nothing changes until one is set. The admin
  controls page lists them. `/api/v1/config` reports the serve settings as its `podcasts` and `x_posts`
  features.
- **Every service now validates every setting at startup.** A blank or malformed number or on/off value stops
  the service even if only the other service uses it.
- **No default changed and no flag was deleted.** Production's values are not in the repo yet: the manifests
  in `ops/` wait for the founder's export.

### Added
- **`docs/FLAGS.md`:** one row per setting, with its default, kind and reader.
- **`make env-prodlike`:** writes a local `.env` from `ops/prod.worker.env.manifest`; it refuses when the
  manifest is missing or sets nothing, and keeps the first `.env.bak`.
- **`.dockerignore`:** a local image build no longer copies `.env` into the image.

## [0.0.141.170] - 2026-12-14

### Added — Railway deploy settings for `api` and `worker` in `.railway/railway.ts`, not live until the founder's cutover (T-027-b)
- **`.railway/railway.ts`**, written by `railway config migrate --apply --variables unmanaged` (CLI 5.71.0),
  then cut down to a named partial (`prism-app`) that owns only `api` and `worker`. Settings match
  `railway.json`: builder `DOCKERFILE`, the 16 watch patterns, `/healthz`, no start command. Restart
  `ON_FAILURE` x5 is declared by hand (migrate left it out). Branch, check suites, build environment,
  region, `api`'s domain and networking, and `dockerfilePath` `/Dockerfile` are copied from the live
  services. Postgres, Redis and their volumes are not in the file and are owned by no partial. Variables
  are unmanaged; the file holds none.
- **Why:** Railway stops reading `railway.json` on 2027-01-01 (docs read 2026-12-11).
- **Production still reads `railway.json`**, which stays, until the founder's cutover, plan and apply
  (docs/DEPLOYMENT.md §2.3a).
- **What was run (read only):** the plan on the real file refuses before the cutover (`api is already managed
  by /railway.json`), so it has never been run on it. On copies: no services declared gives "already up to
  date"; only `worker` gives 2 changes and no delete (watch patterns, health check and restart policy go
  from null to the `railway.json` values, so the worker's own settings hold none of them today). The plan
  for `api`, and what a deploy uses between cutover and apply, are not confirmed.
- **`railway` npm package** (Railway's TypeScript SDK) pinned at 3.22.0 as a root dev dependency: `plan`
  evaluates the file with it. `.railway/.cac-migration.json` (the cutover's undo snapshot) is gitignored.
- **docs/DEPLOYMENT.md:** the worker has no start command; the Dockerfile `CMD` picks the role from
  `PRISM_SERVICE_ROLE`. The split-service start commands are marked as split-only.
- **A test keeps the two files' watch patterns equal** while both exist (`tests/test_railway_config_parity.py`):
  `notify/**`, added to `railway.json` after this file was written, was missing from it.

## [0.0.141.169] - 2026-12-14

### Fixed — the npm lock clears the critical and high advisories (T-093 phase 2)
Lock and two root overrides (`package-lock.json`, `package.json`); `web/package.json` is unchanged.
`npm audit` goes from 4 critical, 6 high and 9 moderate to 0, 0 and 9.
- In the web's production tree: **next 15.5.25 → 15.5.29**, **sharp 0.35.4 → 0.35.6**,
  **cross-spawn 7.0.6 → 7.1.2**, **source-map-js 1.2.1 → 1.3.0**, and one **postcss 8.5.35** where next
  carried its own 8.4.31 (the override `next › postcss`; no next 15 release moves that pin).
- In the test tooling only: **undici 7.29.0 → 7.30.5**, **vite 7.3.6 → 7.3.8**,
  **browserslist 4.28.6 → 4.29.6**, and **tinypool 1.1.1 → 2.1.2** (the override `vitest › tinypool`: vitest 3
  asks for 1.x and no 1.x release has the fix). The three suites run the same tests as before.
- Still open, all moderate and all tooling: vitest and @vitest/mocker (fixed only in vitest 4),
  minimatch under typescript-eslint, postcss-selector-parser.

## [0.0.141.167] - 2026-12-14

### Added — Sign in with Apple for the phone app (T-034 phase 3)
- **`POST /api/v1/auth/apple`** takes the ID token Apple gives the phone app, with the raw nonce the app
  hashed into its request, and starts the same session a magic link does: the app gets the token and no
  cookie, a browser gets the cookie and no token. There is no Apple button on the web.
- **It ships dark.** With `APPLE_CLIENT_IDS` unset, every Apple token is refused.
- **An Apple sign-in never takes over an account it should not.** The second time, Apple's own id finds the
  account, even when the token carries no email. The first time, it joins an existing account only when
  Apple says the address is verified, the address is not one of Apple's hide-my-email relays, and that
  account has no Apple id yet. A relay address gets its own account; an account linked to another Apple id
  is never moved. A first sign-in with no verified address is refused and told to sign in by email.
- **A token is accepted once.** Sending the same Apple token again is refused, so a copied token cannot
  open a second session.
- **The name Apple offers is never read or stored.**
- 30 Apple sign-ins an hour from one connection, counted apart from the 30 code guesses.
- A new Apple account gets the same one welcome email as any new account.
- Migration `e56d10a8ab6c` adds `users.apple_sub`, Apple's id for the reader, unique.

## [0.0.141.166] - 2026-12-14

### Added — `make eval` scores what production stores against the label sets (T-019 phase 3)
- **`python -m evals.snapshot`** reads production through the read-only role (no model call, no write) and writes
  `evals/datasets/prod_snapshot.jsonl`: ids, labels and stored scores, no text. It refuses any role but the
  read-only one, and writes nothing when under half of a set's ids are found.
- **Nine new rows in `make eval`**, printed and never gated, from the snapshot of 2026-12-14. Stored records
  against the July pair labels: 34 of 53 stored together are the same event, and 34 of 56 same-event pairs are
  together. Against the cross-language labels: 0 of 43 same-event pairs are stored together. The clip judge said
  "event" on 9 labelled clips, all 9 right, and refused 6 that the labellers accepted.
- **A test pins the snapshot's counts**, so a change to the scoring code fails CI; a new snapshot edits the pin
  in the same pull request.
- Not scored yet, measured: the story layer (the labelled story pairs are July and August events; judge-built
  stories start on 1 October) and the record verifier against human labels (no labelled pair has a stored
  verdict). Both need labels drawn from October onwards. Nothing in production changes.

## [0.0.141.165] - 2026-12-14

### Fixed — the Python lock clears the critical and high advisories (T-093 phase 1)
Lock only (`uv.lock`); `pyproject.toml` is unchanged. Clears 88 of the 89 open Dependabot alerts on Python
packages, all 6 critical and all 27 high among them.
- **pillow 12.3.0 → 13.0.0** (5 critical, 24 high, 14 medium). **fastembed 0.8.0 → 0.9.1** moves with it:
  every fastembed before 0.9.1 caps pillow below 13. Embeddings from the e5-base model are unchanged
  (cosine 1.0 against 0.8.0, largest difference 6e-9), and so is the image hash.
- **certifi 2026.6.17 → 2026.10.18** (1 critical). **urllib3 2.7.0 → 2.8.0** (2 high, 1 medium).
- **filelock 3.29.7 → 4.3.0** (1 high, 10 medium, 25 low; no 3.x release has the fix). Prism does not call it.
  huggingface-hub uses it to lock the model downloads.
- **mako 1.3.12 → 1.4.2**, **lxml-html-clean 0.4.5 → 0.4.7** (medium). **opentelemetry-api 1.43.0 →
  1.45.2** (medium); the rest of the opentelemetry set langfuse uses moves with it, and two of its new
  packages come in (`opentelemetry-exporter-http-transport`, `opentelemetry-exporter-otlp-common`).
- Still open: setuptools 84.0.0 (1 low), a build tool that is not installed in production.

## [0.0.141.164] - 2026-12-14

### Added — a browser can register for push notifications; nothing is sent yet (T-036-b phase 1)
- **`POST /api/v1/me/devices`** stores a browser's Web Push subscription (`endpoint`, `keys`, and optionally its
  `tz` and `lang`) for the caller's reader, issuing a signed-out reader as a follow does. The endpoint must be
  https on a known push service (FCM, Mozilla, Apple, WNS), because the sender will post to it. Keys must be the
  sizes Web Push needs. An unknown zone or language is refused.
- An endpoint is one row, owned by whichever reader last registered it with its keys. So a shared browser that
  signs out and registers again stops getting the account's alerts, even when it is refused a new reader. The
  endpoint alone moves or deletes nothing: it only works with the keys the browser sends alongside it (otherwise
  409). Re-registering keeps a zone or language the browser did not send again. A reader keeps its 10 most recently
  registered devices. **`DELETE /api/v1/me/devices`** (the endpoint in a JSON body, never the URL, which request
  logs keep) removes one of the caller's own.
- Signing in (`POST /me/follows/merge`) carries the browser's devices to the account, so they are not deleted
  along with the browser's reader. Migration `b3e8f1c27a64` adds `push_devices`.
- Nothing sends: the sender, the service worker and `PRISM_NOTIFY=live` wait on the VAPID keys (phase 3).

## [0.0.141.163] - 2026-12-14

### Added — a nightly database backup to Cloudflare R2, and a restore drill (T-026 phase 2)
- **The worker dumps the database every night** (`common/backup.py`), 20:00–23:45 UTC, to the R2 bucket named
  by `BACKUP_S3_*`, streaming `pg_dump` into `rclone` with no file on disk. Beside each dump it writes the exact
  row count of every table, taken in the dump's own snapshot; a dump without that counts file is not a backup.
  The job runs whatever `--stages` or `PRISM_INGESTION_ENABLED` say, never deletes (the bucket keeps 14 days),
  and keeps the credentials out of every command line and log line.
- **The founders get an email** when a backup fails, and when no complete backup is newer than 30 hours (an
  hourly check), so a night lost to a deploy is not silent.
- **`scripts/restore_drill.py`** restores the newest backup into a scratch database on a local Docker server
  and compares every table's count; it refuses any non-local target before connecting. Steps, tokens and the
  no-migrations-20:00–23:45-UTC rule are in `docs/DEPLOYMENT.md` Part 7.
- The image gains the Postgres 18 client (from PGDG, key checked against a pinned checksum) and rclone.
- Nothing runs until the four `BACKUP_S3_*` variables are set on the worker: until then, one log line.

## [0.0.141.162] - 2026-12-14

### Added — sign in with a 6-digit code from the email (T-034 phase 2)
- **The sign-in email carries a 6-digit code beside the link.** Typing it signs in the same as tapping the
  link, so a reader can open the email on one device and sign in on another. The code lives as long as the
  link (15 minutes), and only the newest email's code works: asking again kills the earlier one.
- **The sign-in page takes the code.** After asking for an email it offers a box for the code.
- **`POST /api/v1/auth/verify-code`** takes the email and the code and starts the same session the link
  does: a phone app gets the token and no cookie, a browser gets the cookie and no token. Every failure is
  one identical 401, so a reply never says whether an address has an account or a live code.
- **Guessing is capped.** 5 tries at one code; 10 an hour and 20 a day for one address, across all its
  codes, and asking again resets neither; 30 an hour from one connection, refused before the database.
  An address gets at most 10 sign-in emails an hour, and a request that arrives while that address's
  email is still being sent is turned away at once. A turned-away request gets the same `{ok: true}` and
  no email.
- **The link keeps working when the code is used up.** Running out of guesses spends only the code; using
  either the link or the code spends both.
- Migration `d5f3de745023` adds two columns to `auth_tokens`: the code's keyed hash and the guess count.
- `tools/signin_with_code.py` signs in with the code against a local API as the phone app would, reading
  the code from the API's console-email log.

## [0.0.141.160] - 2026-12-14

### Fixed — the API and the worker no longer start off a laptop with the console email provider (T-034-c)
- **Why:** `PRISM_EMAIL_PROVIDER` defaults to `console`, which writes the whole email to the log instead of
  sending it. A deploy that forgot the variable would have printed every sign-in link and six-digit code into
  the logs, and nobody would have received an email.
- **What:** with `PRISM_EMAIL_PROVIDER` unset or `console` and `PRISM_WEB_URL` not on localhost, the API refuses
  to start, and so does the worker, before it schedules anything; both exit with an error that names the
  variable. Set it to `resend` (with `RESEND_API_KEY`) on every deployed service. A laptop keeps `console`.

## [0.0.141.156] - 2026-12-14

### Added — `make eval`, the offline quality table (T-019 phase 1)
- **`make eval`** prints one table over the checked-in label sets, with n and a Wilson 95% lower bound beside every
  figure. Three rows today: quote attribution 58 of 59 (not gated); podcast clip candidate floor 23 of 53 at 0.84
  (gated); band escalation replay 65 of 67 on 160 model-labelled pairs, silver (not gated).
- **It exits 1** when a gated row's counts or threshold differ from `evals/baseline.json`. The test suite runs the
  same check, so CI enforces it.
- Comments and docs that called the band labels blind or human now say model-labelled. Nothing in production changes.

## [0.0.141.155] - 2026-12-14

### Added — Design System v3: the layout system (T-082 phase 3a)
Documents and reference pages only; nothing a reader sees changes until the screens are built.
- **Five size classes and the shell** in `docs/design/v3/layouts/shell.md`: compact, medium, expanded, large and
  xlarge; fixed tracks (margin, the 680 column, rail, detail); a 1600 cap that only photographs cross.
- **The tablet tier (600 to 1023 wide) designed in its own right**: one masthead row with the five as words, a
  40 px margin, the lens bar floating at the foot; a record shows who reported it beside the reading and a story
  shows now beside then from 760 wide; under 480 px high nothing pins.
- **Templates** in `docs/design/v3/layouts/templates.md` for the edition, the reading page, the list, settings and
  the form. Hub, marketing and sign-in follow in phase 3b.
- `DESIGN.md` rewritten for the five classes; README decisions 85 to 98; `measurements/phase-3a.md`
  (1,224 page loads: no console error, no sideways scroll, no target under 44 px).

### Fixed — in the v3 reference pages
- On Today from 1024 to 1535 wide the five destinations over the photograph measured 1.19:1 at worst; the
  photograph now fades under the masthead and they measure 4.6 or more.
- In light, Today's desktop photograph no longer bleaches (from 1280); the story header's list no longer runs
  12 px past a 320 px screen at 200% text; the share status line is on the record, the story and Today, and
  moves the headline 0 px; Share can be clicked on Today's single-story view; one banner landmark a page.

## [0.0.141.150] - 2026-12-14

### Added — an embedding bench on the human gold sets, and its result: keep e5-base (T-020)
- **`tools/bench_embeddings.py`** (`build`, `run MODEL`, `table`) scores eight embedders on local CPU, one process each,
  on the frozen manifest `evals/datasets/embed_bench.json` (ids and labels only; texts are rebuilt through the
  read-only role and never committed). Differences are paired bootstraps by cluster against e5-base.
- **Result, in `docs/ML-EVALUATION.md` §2.2:** no evidence that original text matches or beats the English gist for
  record matching; wire-copy skipping is not testable with embeddings (use shingles or MinHash); story neighbours
  stay on e5-base (BGE-M3's gain sits in native-script titles, Qwen3-0.6B's in neither stratum, at 3.35x and 7.60x
  the CPU); Tamil is untestable, so no model could pass. D-16 stands. Question 2 (a fine-tuned encoder) waits for a GPU budget; nothing was rented.
- Nothing in production changes.

## [0.0.141.149] - 2026-12-14

### Added — search shows the people and stories it finds by name, and pages on (T-037 phase 5)
The live search page (Design System v2) draws what `GET /api/v1/search` has served since phase 2.
- **People and organisations** whose name holds the phrase come first, each a link to its page (a state's
  name goes to its hub), as the v2 board drew them. Then **Stories** whose own name holds it, with their
  developments and latest date (the API leaves out the stories the first page already groups). Both sit above
  the Results head and outside its landmark, so the subject chips filter the records only. A search that finds
  only a person is no longer "Nothing found".
- **More results** loads the next page under the first. A story whose matches fall on two pages stays one group,
  in the order first reported. The "+" on the count now means a further page exists (it was a guess from a
  full page of 30). The button reads "Loading…" while it works and a status line counts the results shown. A page
  that fails says so and the button stays to try again; a page that lands after the reader typed on is dropped.
- Not on the page: the date window (no v2 control for it; Browse by day stays). After Back, only the first
  page is loaded again.

## [0.0.141.147] - 2026-12-14

### Added — check a forward: a pasted link or message → the record that reported it (T-037 phase 4)
`POST /api/v1/check` takes `{"url": …}` or `{"text": …}` (exactly one) and answers `{item}`: the record as search
serves it, with its outlet and language counts, or `item: null` — this link, or these words, are in no report we
hold. Never a verdict of true or false. The page that uses it is T-060's.
- **A link** is matched against the addresses of the reports we hold, after the same clean-up ingestion applies
  (tracking parameters, `http`/`https`, host case, the fragment); the newest record holding it wins. It is never
  fetched. An AMP, mobile-host or shortened copy of a link does not match.
- **A message** is matched by its six longest words (links, emoji and punctuation dropped, words under three or
  over thirty characters ignored, Indian scripts kept whole) through the search, every word required, top row.
  A message whose words are paraphrased returns nothing; one that takes over 3 seconds returns nothing too.
  A NUL character is a 422.
- One address may check 300 times a day (429 past it); a counting outage lets checks through.

## [0.0.141.145] - 2026-12-14

### Added — search pages on, takes a date window, and finds people and stories by name (T-037 phase 2)
All on `GET /api/v1/search`, all additive: a client that sends only `q` gets what it got before. The web is
unchanged; it gets the pages and the groups in a later phase.
- **Pages.** `before` takes the `next_before` of the last response (`tier~time~id`, the search's own order);
  `next_before` is present only when a further record exists. A malformed cursor is a 422.
- **A date window.** `since` (inclusive) and `until` (exclusive), on when the record was first seen; both need
  a time zone, and an empty window is a 422. They filter the records, not the two lists below.
- **`people`:** up to 5 people and organisations whose name holds the phrase, each with at least one listed
  record; exact name first, then names that start with it, then the shortest.
- **`story_matches`:** up to 5 stories whose own label holds the phrase, newest first, served stories only; a
  story already grouped in `stories` on the page is not repeated. Both lists come on the first page only, and
  not for a phrase under 3 characters (the trigram indexes cannot serve one).
- **Migration `e5c1a7d3b9f2`:** a trigram index on `stories.label`, built concurrently.
- **Not in this release:** a language filter. It read every matching record's projection before the page was
  cut; it returns when a record's languages sit on its listing row.
- **Not measured on production yet.** The read-only role still cannot read `event_listing`, so the bench has
  no number; the ranking of an unfiltered first page is the SQL it was.

## [0.0.141.143] - 2026-12-14

### Added — a judged set of 100 search queries and a bench for search, before search changes (T-037 phase 1)
- **`tools/gold_search.jsonl`: 100 queries, each with the production record it should find.** 50 English and 10
  each in Hindi, Kannada, Malayalam, Tamil and Odia (the five Indian languages with most records in a
  6,000-record sample). No reader searches are logged, so the queries are written by a model from sampled
  records and say so in `provenance`; a reader of each language has been asked to check the 50 Indian-language
  ones. Kinds: 30 known-item, 33 entity, 37 cross-language.
- **`uv run python -m tools.search_bench`** runs today's search for each query as the site does (the route's
  word split, a page of 30, the story grouping), read-only, and prints MRR@10 overall, by language and by kind
  with n beside each, the unjudged results (counted as misses), failed runs, and p50/p95 with the statements a
  search issues and the round trip to the database. `--dump-unjudged` writes the results nobody has judged,
  with the question to ask; `--apply-judgements` takes the answers back into the set.
- **No number yet.** The read-only production role cannot read `event_listing`, which search joins; the bench
  stops and says so. The baseline is recorded when the grant is made.
- No change to search, the API or the web: the route's word split and default page size moved into names the
  bench shares.

## [0.0.141.141] - 2026-12-14

### Added — a fetched page's own structured article body, and two publishers' site furniture removed, behind `PRISM_FETCH_QUALITY` (T-029)
- **New switch `PRISM_FETCH_QUALITY` (`off` | `shadow` | `on`, default `off`).** Off changes nothing. Shadow stores
  today's text and logs one line an article (`fulltext_fetch_quality`: url, host, which text would win, both
  lengths, characters stripped). On stores the new text.
- **The page's schema.org `articleBody` (NewsArticle, LiveBlogPosting) is read as an article text.** It is tried
  first on one publisher only (inc42: 12 of 12 saved pages, where the extractor returns about a third of the
  article). Everywhere else it is used only when the extracted text fails the existing guards, so an article that
  would have fallen back to the feed snippet can keep its body. It passes the same guards and a 400-character floor.
- **Prajavani's promo and app lines and Amar Ujala's leading metadata blob and label lines are removed** from the
  extracted text: exact measured strings, whole lines only. On 12 saved pages each: 19,447 to 18,262 characters
  and 97,547 to 92,717. No rule for Aaj Tak: nothing recurs in its text.
- **The check for leaked markup now runs in linear time** (it was quadratic on a crafted page); its result is
  unchanged on every input.
- Measured before (production, 7 days to 2026-12-14): snippet-only share Prajavani 32.8% of 4,409, Aaj Tak 17.6%
  of 1,804, Amar Ujala 0.1% of 714. The after reading needs the switch in shadow, then on.

## [0.0.141.140] - 2026-12-14

### Added — notifications, in dry run (T-036)
- **What each reader would be told is decided every 5 minutes and written down; nothing is sent.** With
  `PRISM_NOTIFY=dry_run` on the worker, `notify/` writes to `notification_log`: a follow alert when a story the
  reader follows (alerts on) gains a record two or more outlets reported, titled with a headline an outlet
  printed and its counts (no outlet line, no alert; never a Prism-written title); the daily edition trigger
  from the reader's chosen time ("Today: n stories · lead reported by k outlets in l languages"), only while
  the edition is served; and one morning digest of what was held.
- **The policy is in code from the first send:** quiet hours 22:00–07:00 in the reader's time, at most 3 follow
  alerts a reader a day, the overflow and the night held into a 07:00 digest; a merged record is not a second
  alert; one record in two followed stories is told once.
- **Founders read the dry run** at `GET /api/v1/admin/notifications` (the rows, the most follow alerts any reader
  would have had in a day, and alerts under two outlets, which must be 0). The log is kept 30 days.
- New table `notification_log`, kept per reader (a browser's rows move to the account at sign-in); migration
  `7c41d2a9e5f0`. The worker now waits for it at boot. Every reader is read in IST and English until devices
  carry a zone and language: the senders, device registration and `live` are T-036-b.

## [0.0.141.138] - 2026-12-14

### Fixed — the API's fallback outlet code takes whole Indian-script characters (T-064-f)
- **An outlet with no hand-written code** gets its initials from whole characters, by the same rule the web's
  fallback uses (`packages/core/src/graphemes.ts`, ported to `common/outlets.py`). Three code points of
  "ಕನ್ನಡಪ್ರಭ" ended on a hanging virama; a two-word name dropped each word's vowel sign. Every configured outlet
  has its own code today, so no page printed such a code yet.

## [0.0.141.136] - 2026-12-14

### Fixed — web cuts land on whole Indian-script characters (T-064-e)
- **The share card's headline** is cut on the shared character rule, so a Kannada or Gurmukhi card no longer
  ends on a consonant with a hanging virama before the "…".
- **The X draft** still budgets in code points (X's count) but cuts between whole characters, never between a
  consonant and its vowel sign.
- **The outlet monogram** picks its small face by character count, not UTF-16 length.

## [0.0.141.135] - 2026-12-14

### Fixed — a feed that prints a 12-hour clock with no AM or PM is read against the time we saw it, behind `PRISM_CLOCK12_FIX` (T-021-b)
- **One publisher's feed (Amar Ujala) prints a 12-hour clock with no AM/PM**, hours 01 to 12 only. About a third of
  its items (592 of 1,690 in 14 days) were stored about 12 hours early and dragged a record's "first reported" time
  back; items printed in the midnight hour were stored 12 hours in the future.
- **With the switch on, the collector reads such a time against the moment it saw the item.** An hour of 1 to 11
  that is 12 or more hours old (and under 24) is read as PM; a "12:xx" in the future is read as midnight.
- **`PRISM_CLOCK12_FIX` is `off`, `shadow` or `on`, default `off`.** Shadow logs one `pubdate_clock12` line a poll
  and changes nothing. Stored rows are not repaired here (T-021-c). No migration, no API change.

## [0.0.141.133] - 2026-12-14

### Added — /admin/edition: a founder previews the day's edition, pins, removes and clears (T-038 phase 4)
- **The page over phase 3's founder routes.** A day and a language picker; the edition as the next write would
  store it (whatever `PRISM_EDITION` says), in order, each record with its outlet and language counts, its lead
  outlet's headline, its story and quote, and a Pinned mark; the switch, the write hour and the stored version in
  the head line. Pin or Remove on each record, Pin on the next eligible records the rule did not choose, Clear on
  each pin or remove of the day. Every change is in the audit log and rewrites a stored edition of that day.
- **A slower answer for a day no longer picked is dropped**, so the list shown, and the day a pin is made on, is
  always the picker's. Clearing an override that is already gone counts as cleared.
- Web only: no migration, no contract change. `PRISM_EDITION=live` waits on the founder reading the shadow log
  and this preview.

## [0.0.141.132] - 2026-12-14

### Added — Design System v3: plan card and paywall, audio player, share card (T-082 phase 2d-ii)
Documents and reference pages only; nothing a reader sees changes until the screens are built.
- **Three more component specs** in `docs/design/v3/components/`: `plan-card-and-paywall.md`, `audio-player.md`,
  `share-card.md` (32 in all), with the behaviour notes for the web and the app in `docs/design/v3/pages/plus.md`,
  `account.md` and a new section of `record.md`; README decisions 59 to 84; `measurements/phase-2d-ii.md`.
- **Buying is stated plainly.** The price, its renewal and its GST are printed for every plan in every state and
  tied to every paying button, including the yearly switch offered while cancelling. No badge, no struck-out
  price, no urgency; declining is never lighter than accepting. The legal questions stay with Jira
  (PRISM-94, -88, -93, -98, -101); these are the cautious defaults.
- **Podcast clips are a first-class part of a story** (founder, request 20261212-175152): the section sits after
  the summary at every width, the story's top lines link to it, the transcript lights word by word, and while a
  clip plays its bar takes the place of the Ask and Share bar on a phone.
- **Share cards are dark** (request 20261212-182324), carry the headline with its label, the count in words and
  `readPrism.news`; no photograph, no coverage bar; a quote that does not fit whole is left off, never cut.
- Reference pages in `docs/design/v3/directions/d/`: `plus.html`, `account.html`, `components-2d2.html`, and the
  story variant at `record.html?f=1`. Nine tokens added to `tokens.css` and `design/tokens.v3.json` together.

## [0.0.141.131] - 2026-12-14

### Added — a switch that stops paying twice for a runaway extraction (T-012-b)
Nothing changes until it is set: `PRISM_RUNAWAY_GUARD` is `off` by default.
- **What it is for.** In production 30 of 5,000 extraction attempts (about 30 hours to 2026-12-14) filled a
  field with whitespace up to the 6,000-token output cap, failed to parse, and were retried with the first
  2,000 characters of the broken reply quoted back.
- **`shadow`** changes nothing and logs `structured_output_length_cut` for each such reply: output tokens,
  the characters the retry quotes back, and how the reply ends (counts only, never text).
- **`on`** retries the first cut-off reply with the same request, nothing quoted back; a second cut-off gets
  the old quoted retry, on a third attempt. Extraction's output cap drops from 6,000 to 4,000 tokens (the
  largest reply that finished, of 4,970, was 3,773).
- Only extraction opts in; every other model call retries as before. `structured_output_parse_failed` now
  carries `finish_reason`.

## [0.0.141.129] - 2026-12-14

### Added — a founder can preview a day's edition and pin or remove a record (T-038 phase 3)
Nothing a reader sees changes: `PRISM_EDITION` is still off by default.
- **A pin or a remove for a day** (`edition_overrides`, one row per day and record, the same in every
  language). A removed record is left out; pinned ones lead, in the rule's order. A pin never lets in a
  record with one outlet; a pinned record passes the two-per-subject cap but counts toward it.
- **`GET /api/v1/admin/edition/{date}?lang=`** shows a founder what the next write would store, whatever
  the switch says, with the next ten eligible records and the day's pins and removes.
- **`PUT` and `DELETE /api/v1/admin/edition/{date}/overrides/{event_id}`** set and clear one. Only a record
  that day's edition can hold is accepted. Each change is in the audit log and rewrites that day's stored
  edition at once, when one is stored.
- A pin or a remove follows its record when the record is merged into another.

## [0.0.141.127] - 2026-12-14

### Added — the day's edition is written on a schedule and can be served (T-038 phase 2)
Nothing a reader sees changes yet: the switch `PRISM_EDITION` is off by default.
- **The worker writes the edition.** In its 10-minute loop, once it is past 06:00 IST, the worker writes
  today's edition in every language (`PRISM_EDITION=shadow` or `live`). A language's version moves only when
  its document changed. The whole step stops after 120 s, each statement after 30 s; a failure is logged and
  the rest of the loop carries on.
- **`GET /api/v1/edition/{date}?lang=`** serves the stored document when the switch is `live`. A day with no
  edition (or a switch that is not live) is a 404 that carries the hour the edition is written; a quiet day
  with no items is a 200. The date is `YYYY-MM-DD` only. Public, cached for 60 s, with an ETag.
- **The lead item may carry a photograph**, a report's own picture credited to its outlet; never one without
  a credit. The other items carry none.
- Set `PRISM_EDITION` on both the worker (writes) and the API (serves). Not live until the founder preview
  (phase 3) exists.

## [0.0.141.126] - 2026-12-14

### Changed — Today and the day pages use the reader's words (T-046 phase 2b)
Words only.
- **Today** counts `stories`, not records (`60+ stories · 24 outlets`), and its empty, loading and error lines
  say "stories". The filter is `Has a closer reading`; a row's mark reads `Markets reading`, `Cyber reading`.
- **Today's order is named as it is:** `latest first`. The line said "most-reported first", but the list has
  always been newest-updated first.
- **The end of the list** reads `That's the end of today's list.` (the list stops at 60, so it never claimed
  to be everything) with `Yesterday's stories →`; the free-account line says "closer readings".
- **A past day** is headed `Stories first seen on` its date, counts `{n} from one outlet, counted but not
  listed`, and says `this day's list is not complete` where Prism stopped reading part-way.
- The landing says `Closer readings are free…`.
- Kept: page titles and descriptions; `1 outlet · one source so far` on a row.

## [0.0.141.125] - 2026-12-14

### Removed — the Breaking loop, which failed its shadow read (T-021)
Nothing a reader sees changes: the loop ran in shadow and nothing ever read its output.
- **The Breaking marker is deleted** (founder decision D-10, 2026-12-14): `correlation/heat.py`, its pass in the
  worker's ten-minute loop, the judge call that asked whether a record reports a sudden happening, and the
  settings `PRISM_BREAKING`, `PRISM_BREAKING_MIN_OUTLETS` and `PRISM_BREAKING_MIN_LANGUAGES`. A value still set
  in an environment is ignored.
- **Why:** the read of every firing from 2026-10-05 to 2026-12-12 failed both bars — 49 false alarms in the 8
  full weeks after the judge (6.1 a week; the bar is 1), and 29 of 49 must-hit happenings caught (the bar is
  0.8). The read is `docs/evals/breaking-shadow-read-2026-12-12.md`.
- **Kept:** the four columns the loop wrote on `events` (`breaking_at`, `breaking_outlets`,
  `breaking_languages`, `breaking_sudden`). Nothing writes them now; they are dropped by T-028 after a confirmed
  backup. The feed clock fault the read found is its own task (T-021-b).

## [0.0.141.123] - 2026-12-14

### Changed — three word choices the founder made (T-046 phase 2d)
Words only.
- **A provisional grouping counts "stories"**, no longer "records" or "reports": `5 stories · 4 outlets` on the
  Stories list, Today's rail, search, subject rails, the grouping's own page, its share text, its share card
  and its description. A verified story still counts developments.
- **The landing's eyebrow** is `India's verifiable news`.
- **The landing's language figure** reads `of the {N} languages Prism reads`.
- Kept: page titles, the feed title, the press paragraph and `/llms.txt` still say "India's verifiable news
  record".

## [0.0.141.122] - 2026-12-14

### Added — the rule that picks the day's edition, and the table that will hold it (T-038 phase 1)
Nothing is scheduled or served yet: no reader sees a change.
- **The selection rule** (`correlation/edition.py`): from the stories first seen in the 24 hours before 06:00 IST,
  the most-reported first (distinct outlets, then distinct languages, then newest), at most 7, at most 2 from
  one subject, never a story only one outlet reported. A quiet day gives fewer; nothing is added to fill it.
- **One document per language, the same stories in the same order in each.** Each item carries the lead outlet's
  own headline (an outlet's line in the reader's language when there is one; never a line Prism wrote), the
  outlet and language counts, one quote in direct speech with its speaker (never an outlet's translation where
  the quote check marks one), and the running story it belongs to. No reading time: it is left out, not guessed.
- **Table `editions`** (migration `4a8095046378`): one row per date and language, with a version that goes up
  only when the document changes.
- `uv run python -m correlation.edition --date YYYY-MM-DD` prints the day's documents and writes nothing;
  `--write` stores them.

## [0.0.141.121] - 2026-12-14

### Added — sessions know their device, and a phone app can sign in and manage them (T-034 phase 1)
- **A session remembers the device it was issued to.** A phone app's session stays alive while it is used:
  each use moves its expiry 30 days on, checked at most once an hour. The web's session keeps its fixed
  30 days, as before.
- **A phone app receives its session in the sign-in reply.** A sign-in that names a device and comes from
  the app gets a `token` key in the reply and no cookie. A browser never does: anything that sends Origin or
  Sec-Fetch-Site gets the HttpOnly cookie and no token, as before. Signing in again on the same device
  replaces that device's earlier session.
- **A signed-in reader can see and sign out their devices.** `GET /api/v1/me/sessions` lists them, newest
  first, with the one asking marked; `DELETE /api/v1/me/sessions/{id}` signs one out (404 alike for none
  and for another reader's); `DELETE /api/v1/me/sessions` signs out everywhere else and says how many.
  None of these replies is stored by a shared cache.
- **Google sign-in accepts several client ids** (web, iOS, Android), comma-separated in the one existing
  `GOOGLE_CLIENT_ID` setting.
- Nothing changes for a reader on the web.
- Migration `a5467f2955ed` adds four nullable columns to `sessions`: the device id, platform, app version
  and when it was last used.

## [0.0.141.120] - 2026-12-12

### Fixed — no follow stays on a name or story that was folded into another (T-035-d)
- **A follow left on a folded entity or an absorbed story now moves to the one that survived.** The fold and
  the story merge move the follows they can see; a follow saved in the same instant, or made before the fold
  moved follows, stayed on an id no page shows. The worker now looks for these every ten minutes
  (`follows_swept` in its log, counts only) and moves them: a chain of folds is followed to its end, a reader
  who followed both keeps one follow, with alerts on if either had them on.
- `uv run python -m tools.sweep_follows` prints how many are stranded and writes nothing; `--apply` moves them.

## [0.0.141.119] - 2026-12-12

### Changed — the publisher, press and shared words use the reader's words (T-046 phase 2c-iii)
Words only: no layout, link, limit or behaviour changed.
- **/for-publishers and /press** say "story" and "page" where they said "record", "the outlets Prism reads"
  or "outlets" where they said "monitored outlets", and "summary" where they said "brief". The press
  paragraph and the citation line still match `/llms.txt` word for word (`Cite a story as:`).
- **`/llms.txt`** uses the same words, names the pages as the site does (`Today`, `The outlets Prism reads`),
  and says a one-outlet story is marked "One source so far", which is what the site prints.
- **Share posts, share cards and the Atom feed subtitle:** `every story that names them`, `stories that name
  them`, `two or more outlets reported`. A day Prism did not read is shared as `Not counted: Prism was not
  reading the news that day.`
- **The shared free Ask budget** is named as on /plus: `The day's budget for free questions is spent. Back at
  5:30 am IST` (the Ask box, the upgrade sheet's heading and the API's 503 message), no longer "Ask is resting".
- **/plus's title and description** and one landing answer say "closer readings", not "professional readings".
- Kept: "India's verifiable news record" (held for the founder), a provisional grouping's count noun, other
  pages' titles and descriptions, legal text.

## [0.0.141.118] - 2026-12-12

### Fixed — following a name survives its fold into another spelling (T-035-c)
- **A reader who followed an entity that is later folded into another now follows the survivor.** The fold
  moved every mention and set the redirect but left `follows` rows on the folded id, which no page shows.
  A reader who followed both keeps one follow, with alerts on if either had them on.
- Follows are not written to the fold's journal, so undoing a fold leaves them on the survivor.
- `scripts/backfill_entity_slugs.py`, which deletes the duplicate rows outright, moves their follows first.

## [0.0.141.117] - 2026-12-12

### Changed — the Plus pages and emails use the reader's words (T-046 phase 2c-ii)
Words only: no limit, price, layout or behaviour changed.
- **/plus, the upgrade sheet, the plan card, the Plus welcome and the Plus FAQ** say "closer reading" where they
  said "lens" (`Every closer reading on every story`, `10 closer readings a day`), "story" and "report" where
  they said "record" and "source", and "Reading the news stays free for everyone".
- **Free Ask is named for what it reads:** `Answers from this development only`, against Plus's whole story.
- **"The free box rests" is now plain:** Ask stops for free readers when `the day's budget for free questions
  is spent`.
- **The weekly email is "The week's stories"** on the toggle, in the email (subject, body, unsubscribe line) and
  on its unsubscribe pages; the welcome and billing emails use the same words as the pages.
- Not changed here: the sign-in page (T-034 holds it), Today's own plan line (`FrontPage.tsx`, phase 2b), the
  legal text, page metadata, and "Ask is resting" on the Ask panel and its API message.

## [0.0.141.116] - 2026-12-12

### Fixed — the admin story filter and /trending?subject= match what was typed as text (T-096-g)
- **The admin story filter matches `%`, `_` and a backslash as themselves.** Typing `%` or `_` listed every
  served story, and a headline ending in a backslash could not be found by typing it.
- **`/api/v1/trending?subject=` no longer matches by wildcard.** `subject=%`, or a subject with `_` in place
  of a letter, listed stories as if it were a real subject; each now lists nothing. A real subject lists
  what it did before.
- The escape is one helper (`api/queries/stories.like_literal`) that search uses too.

## [0.0.141.114] - 2026-12-12

### Added — Design System v3: settings row, language picker, notification explanation (T-082 phase 2d-i)
Documents and reference pages only: nothing the live site runs changed.
- **Three new component specs** in `docs/design/v3/components/`: `settings-row.md`, `language-picker.md`,
  `notification-explanation.md`, each with references (at least 9 mobile and 9 desktop), anatomy, every state,
  accessibility and the native note. Chosen from three drawn comps by an independent critic's ranking.
- **`docs/design/v3/pages/settings.md`**: how the settings page, the first-run language step and the alerts
  offer behave on phone web, desktop web and in the app.
- **Reference pages** `directions/d/you.html` and `components-2d.html`: the settings page as one 680 px column
  starting at the page's edge; a setting in a row applies at once, a choice in a sheet waits for its action.
- **Alerts never overwrite a reader's choice.** With alerts off or blocked on the device no switch moves:
  pressing one opens the explanation, and each story keeps the setting it had.
- README decisions 42-58; `form-inputs.md`, `sheet.md`, `dialog.md` and DESIGN.md amended to match; two spacing
  tokens (`settings-row`, `settings-group`). The gap above a task sheet's actions is 8 px (was 4).
- Measured (`measurements/phase-2d-i.md`): no sideways scroll from 320 to 1440 or at 200% text, no target under
  44 px, lowest text contrast 5.83 dark / 5.27 light. Open: one focus ring clipped in a sheet at 320 x 640 with
  200% text (phase 4a).

## [0.0.141.113] - 2026-12-12

### Changed — the archive, state, name, corrections and set-up pages use the reader's words (T-046 phase 2c-i)
Words only: no layout, element, address, page title or description changed. The words come from PRODUCT.md,
"Words".
- **A counted item is a story.** `records from two or more outlets` is `stories from two or more outlets` on
  /archive, the day strip, the state list and each state's page; a name's page says `Newest stories` and
  `Older stories`, and `As the reports put it:` before a role.
- **`today’s record` is `today’s stories`** on the links out of /archive, /pulse and the Plus welcome.
- **/corrections** says a story is fixed and that Prism keeps every earlier version of a story.
- **/pulse.** The written section is `Summary`, `Written by software from the rows on this board, and
  nothing else.`; when the board cannot load: `The board is rebuilt every half hour.`
- **Set-up.** `States with a local outlet Prism reads`, `All states and union territories`, `Reading:`
  before the chosen profession's reading, and a state `gets its own view on Today`.
- The subject strip says `One page per story, from the outlets Prism reads. Every quote and report stays
  open.`; the listen button's name is `Listen to this read aloud`.
- Not changed here: the sign-in page, the Plus pages and emails, /for-publishers, /press and share text
  (later phases), and Today.

## [0.0.141.111] - 2026-12-12

### Fixed — search matches what was typed as text (T-096-f)
- **`%`, `_` and a backslash in a search are matched as themselves.** They went into the statement's
  pattern as written, where `%` means any run of characters, `_` any one character and a backslash escapes
  what follows: "100%" also found "1000 crore", "a_b" found "axb", and a word ending in a backslash found
  nothing at all. Each is now escaped before the search runs; the same indexes serve it.
- The trailing backslash never answered an error (the pattern always ends in `%`, which the backslash
  turned into a literal one); it answered 200 with no results.

## [0.0.141.110] - 2026-12-12

### Changed — the landing, /about and the shared lines use the reader's words (T-046 phase 2a-ii)
Words only: no layout, element, address, page title or description changed. The words come from PRODUCT.md,
"Words".
- **The count line.** `{k} of {n} monitored outlets` is now `{k} of the {n} outlets Prism reads` wherever it
  prints: the story page, the landing, /sources, share links, the share card and the weekly email.
- **The headline's byline.** `Headline by Prism · from {k} reports` is now `Prism's headline, from {k}
  reports`; `Headline as filed by {Outlet}` is now `{Outlet}'s headline`.
- **Landing.** The button is `Read today’s stories` (in the header too). A lens is a closer reading:
  `Closer readings`, the control `Reading`, `{Lens} reading`, `Summary`. The panel is `Who reported it`.
  The questions and the free/Plus grid say story, summary, reading and "exact words".
- **/about.** The steps are `One story`, `Who reported it`, `Summary`, `A closer reading`,
  `Ask about this story`. The glossary defines Story, Outlets Prism reads, One source so far, Who reported it
  and Closer reading. The lines on what Prism refuses and answers for say story and summary.
- **Everywhere.** The footer column is `About Prism` and its link `Outlets`; the missing page says
  `Page not found`; the skip link is `Skip to content`; a quote's place is `In the report`; earlier and later
  items are `developments`.
- Kept until the founder chooses: the landing eyebrow `India’s verifiable news record` and
  `{n} of {N} monitored languages`. Still to come: Today's rows (phase 2b), and the same words on the
  archive, Market Pulse, the Plus welcome and the publishers' page.

## [0.0.141.108] - 2026-12-12

### Fixed — search no longer reads every record to answer one query (T-096-e)
- **The search statement finds its matches through the indexes.** It was one condition over the whole
  `events` table (the word in the title, or the summary, or the record in a set built from the cast), which no
  index can serve: every search read all 228k records, and "india" took 27 s on a cold cache on 2026-12-11,
  3 s short of the timeout. Each place a word may sit is now its own index lookup, the matches are ranked on
  the listing, and `events` is opened for the page's rows only.
- **A common word is answered from the title lookup alone** when records with it in the title already fill
  the page, which is the page the whole statement would give.
- Measured on production through the read-only role, warm cache, old then new: "india" 1.05 s → 0.15 s
  (272k → 66k buffers), "nanavati" 0.40 s → 0.23 s (46k → 3.9k), "sun pharma" 2.3 s → 0.39 s (92k → 54k),
  "ai" 8.2 s → 1.2 s. Fourteen queries compared: twelve give the same records in the same order, one
  differs only among records with the same update time, and one is the change below.
- **One deliberate change:** when a one-letter word or a repeat is dropped and one word is left ("a india"),
  the title is ranked on that word. It used to be ranked on the typed phrase, which no title holds.
- Equal update times now order by id, so a page is the same on every request.

## [0.0.141.107] - 2026-12-12

### Changed — the record, story and search pages use the reader's words (T-046 phase 2a-i)
Words only: no layout, element, address or page title changed. The words come from PRODUCT.md, "Words".
- **Record page.** The sections are `Summary`, `Latest reports`, `Who reported it`, `From podcasts`,
  `Posts on X`, `How it unfolded` (`Provisional grouping` while the grouping is provisional) and
  `Corrections`. A one-outlet story is marked `One source so far`. The
  summary's note reads `Written by software from {k} reports.` The question box is `Ask about this story`,
  and an answer the reports do not hold is `Not in the reports`. The way back is `← Today`.
- **A lens is a reading.** The control is `Reading`, a professional view is `{Lens} reading`, and the limits
  speak of closer readings.
- **Story page and timeline.** The first kind of development is `What happened`; the names a story shares
  are `People and organisations named`; a timeline entry counts outlets; the chart is `Reports per day`.
- **Search.** The field is `Search stories`, the list is `Results`, and an empty search answers
  `Nothing found for “{term}”.`
- "Record", "lens" and "coverage" no longer appear in these strings. Still to come: the landing, /about, the
  footer, the skip link, "{k} of {n} monitored outlets" and "Headline by Prism" (phase 2a-ii), and Today's
  rows (phase 2b). Not changed, because each is more than a word: the Verified pill and the story rail's
  Coverage heading, and the count on a provisional grouping, which still says records until its noun is
  chosen.

## [0.0.141.106] - 2026-12-12

### Added — one place to read an account's allowance, and one place a client reads its start-up config (T-035 phase 3)
- **`GET /api/v1/me/entitlements`** answers a signed-in reader's plan and what is left of the rolling day's
  lens reads and questions, in the figures the gates themselves count. Plus is not metered on lenses, so
  `lens_reads` is null there, never a made-up 0. The 402 and 429 still decide; this only reports. Never cached.
- **`GET /api/v1/config`** is public and the same for everyone: the lens registry, three named switches
  (podcast clips, X posts, the weekly digest), the oldest app version still served and a kill-switch message.
  Cached five minutes with no stale copy after that.
- **Two settings, both empty today:** `PRISM_MIN_APP_VERSION` (digits and dots; a mistyped value stops the
  API at startup) and `PRISM_KILL_SWITCH_MESSAGE` (plain text, 280 characters at most).
- Nothing calls either route yet. Contract and client regenerated.

## [0.0.141.105] - 2026-12-12

### Added — a signed-in reader's profile follows them to a new browser, and the story page marks a story read (T-035 phase 2b)
- **The profile syncs once per account per browser.** On the feed, a signed-in reader's saved lens, state,
  interests, languages and scope are read from the account: the account wins where it holds a value, and the
  page shows the result at once. A signed-out reader keeps what the browser holds and nothing is called.
- **The browser fills the account's blanks only when sign-in was asked for there**, within the link's
  15 minutes. A sign-in link opened on another browser never moves that browser's choices into the account,
  and a second account on a shared browser never inherits the first one's state or interests.
- **The story page posts a read mark** for a signed-in reader (`POST /api/v1/me/reads`). The API refuses it
  until the reader has agreed to reading history, and nothing asks for that yet, so nothing is stored today.
  Consent is never sent from here.
- **`GET /api/v1/trending/{slug}` carries the story's `id`**, the same for every reader; for a merged story
  it is the surviving story's. Contract and client regenerated.

## [0.0.141.104] - 2026-12-12

### Changed — PRODUCT.md says what the code does, and holds the words a reader sees (T-046 phase 1)
- **`PRODUCT.md` is rewritten against the code.** Platform, Users, Purpose (the reader loop), Capabilities,
  the decisions that still bind, Brand and Accessibility. What is built, what is planned and what was removed
  are listed apart, so a plan is not read as a fact. One tagline: "Follow the story, not the headlines."
- **Gone from it:** the Leiden branch tree, the old typefaces and lens hues, the old tagline, "Platform: web"
  as the whole answer, and every motion and type value. Those values are read from `DESIGN.md` (new work) and
  `docs/archive/DESIGN-v2.md` (the live site).
- **New section "Words":** a table, rows V-01 to V-41, from each internal term to the words a general reader
  sees and where the internal term may stay. It answers every string the v3 component and page specs left
  open for this task; a string a spec already fixes is kept. The rows where this task chose the word are marked "Decided in
  T-046" for the founder to overrule.
- **No reader sees a change yet:** the labels on the site are a later phase.

## [0.0.141.101] - 2026-12-12

### Changed — the worker's and the API's health checks fail when a consumer or the database is down (T-026 phase 1)
- **The worker's `/healthz` says which consumer stopped.** It answered 200 whatever its consumers were doing;
  it now answers 503 with each consumer silent for over two minutes (2 × `HEARTBEAT_S`) and how long. A consumer
  shows life when Redis answers its reclaim pass (every minute), hands it messages, takes a long handler's claim
  renewal, or after each message it handles. A worker that has started no consumer yet still answers 200.
  Both answers are JSON and carry the worker's `rss_bytes` (T-090): `{"status":"ok","rss_bytes":N}`, or
  `{"status":"error","stale":{…},"rss_bytes":N}`.
- **The API's `/healthz` is 503 when the database cannot serve.** No session, a failing `SELECT 1`, or a
  freshness query that fails with a lost connection (SQLSTATE class 08) or a full disk (53100, the `/dev/shm`
  outages, when `SELECT 1` still passed) answers `{"status":"error",…}`; too many connections (53300) fails
  while connecting, so it is 503 too. A slow freshness query (statement timeout) still answers 200 with
  freshness "unavailable". A database-down answer is
  kept 10 seconds, any other a minute.
- **Railway reads these only while a deployment starts.** A red answer fails that new deployment and leaves a
  running service alone; it never restarts one. Production `/healthz` must still answer 200 before a promote.
- **A backlog threshold for the worker is deferred** until a week of `streams.*.waiting` readings sets the number.
- Known false greens, listed in `docs/DEPLOYMENT.md`: the worker stays 200 while Postgres is down, and a
  connection drop without a SQLSTATE during the freshness query stays 200.

## [0.0.141.100] - 2026-12-12

### Added — the reader's profile and read marks live on the server (T-035 phase 2a)
- **`api/routes/me_profile.py`:** `GET` and `PUT /api/v1/me/profile` read and change an account's state,
  languages in order, profession, lens, interests, scope, edition time and muted subjects. A PUT changes
  only the fields it sends; state, lens, scope and edition time are cleared by null. It never changes the
  name or the terms consent. Every value is checked against the same lists the pickers render, and a
  request with one bad field writes nothing.
- **Read marks:** `POST /api/v1/me/reads` marks a story read now; `GET /api/v1/me/reads?story=` answers
  when the account last read it and how many live records joined since, with the first of them. A story
  never read answers null, not zero. The answer is its own request and is not part of the story payload,
  which stays the same for every reader.
- **Consent and retention:** a read mark is stored only after the account agrees (`reads_consent: true`,
  sent with `adult: true` — the reader confirms being 18 or over; no age is stored). Without it the mark
  is refused (403) and nothing is kept. Withdrawing consent deletes the account's marks in the same
  request. A mark is kept 180 days after the reader last opened the story (`common/readers.py`, the one
  place the period is stated; the profile answer carries it). The worker removes expired marks daily,
  and with them signed-out readers nobody has written to for 400 days, with their follows.
- **`correlation/stories.py`:** when a story is absorbed into another, its read marks move to the
  survivor; a reader of both keeps the earlier mark, so no development is hidden.
- **Migration `b2e71930734c`:** table `reads` and six nullable columns on `users`. Deleting an account
  deletes its marks. Nothing is dropped.
- All four routes are for a signed-in account only and answer `private, no-store`. The web does not call
  them yet: the one-time copy of a browser's saved profile is the next phase.

## [0.0.141.98] - 2026-12-12

### Fixed — the worker's embeddings run one batch of 16 at a time; a replay holds 2.2 GB, not more than 7 (T-090)
- **What the worker held:** 13.9 GB on Railway, as process memory, not cache, and memory is most of the bill.
- **The measured cause:** the embedding model's working memory, not a leak. fastembed's default batch of 256 put
  every chunk of a long article (and every window of a podcast episode) into one ONNX run, and the twelve
  enrichment slots ran the model at the same time; the process kept the high-water mark.
- **`common/embeddings.py`:** the model runs one batch of 16 at a time, whoever calls. Async callers take turns
  per batch on the event loop, so a waiting slot holds no executor thread and a long call lets others in
  between its batches. **`Dockerfile`:** `MALLOC_ARENA_MAX=2`, so it needs no Railway variable.
- **Measured** with `tools/worker_memory_replay.py` in a Linux container on 500 production article bodies,
  12 slots as in production: before, killed at the 7 GB cap before article 100; now 2.2 GB peak over all 500,
  2.2 GB at the end. The replay, which only embeds, runs at 0.12 articles/s against 0.26 before; production
  averages 0.19 vCPU, so the extract call sets its pace. The table is in `docs/DEPLOYMENT.md`, "Worker memory".
- **`worker/__main__.py`:** the worker's `/healthz` answers `{"status": "ok", "rss_bytes": N}`, its resident
  memory. It is not on `/admin/pipeline` yet.
- **Not yet measured:** production's memory and throughput after the promote. After a week under 3 GB the
  founder sets a Railway memory limit on the worker at twice the steady state (S-20).

## [0.0.141.97] - 2026-12-12

### Added — what a reader follows lives on the server, for an account or a signed-out reader (T-035 phase 1)
- **`api/routes/me.py`:** `GET`, `POST` and `DELETE /api/v1/me/follows` list, add and remove a follow of a
  story, entity, subject, state or ticker. Signed in, the follows belong to the account and show on every
  browser it signs in on. Signed out, the first follow issues an HttpOnly `prism_reader` cookie, stored only as
  its hash; a cookie the server did not issue is never adopted, a cookie write from another site's page is
  refused, and an address is issued at most 300 readers a day. Each write renews the cookie, so a reader who
  keeps following keeps their follows. A GET creates and touches nothing. A reader follows at most 500 things.
  A merged story or folded entity is followed as the one it became.
- **Merging:** `POST /api/v1/me/follows/merge` moves the browser's signed-out follows into the account,
  once, and clears the cookie. The web does not call it yet (`web/src/lib/follows.ts`): signing in moves
  nothing by itself, and the follow UI will call it after asking the reader. A follow both sides have
  keeps alerts on if either had them on. A merge past the 500 cap is refused whole and nothing is lost.
- **`api/routes/watchlist.py`:** the watchlist reads and writes the same follows, so `/watchlist` and
  `/me/follows` are one list.
- **`correlation/stories.py`:** when a story is absorbed into another, its follows move to the survivor in one
  statement; a reader who followed both keeps one follow, alerts on if either had them on.
- **Migration `aca68aec92c6`:** adds `readers` and `follows` and copies every ticker and sector `watchlist` row into
  follows (trimmed; tickers upper-cased, sectors lower-cased; two that match after that are kept once). The old `watchlist` table is kept, unused; T-035-b
  drops it. The downgrade drops only the two new tables.

## [0.0.141.96] - 2026-12-12

### Fixed — Urdu is set in Noto Nastaliq Urdu and Noto Naskh Arabic on desktop browsers (T-008-c)
- **`web/src/app/layout.tsx`, `web/src/app/globals.css`:** the three Latin faces' metric fallbacks
  (`Newsreader Fallback` on Times New Roman, `Anek Latin Fallback` and `Geist Mono Fallback` on Arial) are now
  written by hand with a `unicode-range` that leaves out the Arabic blocks; next/font's own, which have no
  range, are switched off. Those local faces carry Arabic glyphs on macOS and Windows and sit ahead of every
  script face, so an Urdu quote was drawn in Times New Roman and Urdu body text in Arial, and the page's
  Nastaliq and Naskh faces never loaded. Measured on production before, and on a production build after, in
  Chromium on macOS: the quote went from 102 Times New Roman glyphs to Noto Nastaliq Urdu, body and outlet rows
  from Arial to Noto Naskh Arabic. An iPhone simulator already showed Nastaliq before and shows the same after.
  Windows and Android were not measured. The metric numbers are next's own, so Latin text and every Indian
  script draw as before; the Urdu line heights (1.8 on headings, 2 on running text) were measured with the
  real face and hold.
- **`web/src/app/fonts.test.ts`:** fails if a font call brings back an unranged fallback or a fallback's range
  reaches an Arabic block.

## [0.0.141.95] - 2026-12-12

### Changed — the two repair tools dry-run on a read-only role and journal what they apply (T-063 phase 1a)
- **Why:** the tool that re-judges old fuzzy attaches (`tools/repair_attaches.py`) and the one that folds old
  duplicate records (`tools/merge_duplicates.py`) could not do a dry run against production's read-only role:
  one wrote each verdict to the database even in a dry run. Neither kept a record of what an apply changed, so
  nothing could be undone.
- **Dry run writes nothing:** answers go to a local file and are reused when the run is repeated. A verdict
  already stored, in any mode, is reused instead of asked again, and the output says which source each score
  came from. `--apply` loads the file into the database before it moves or folds anything.
- **Sizing and spend:** `--count-only` sizes a run with no model key. `--budget-usd` stops the spend; a stopped
  run is named partial and exits non-zero. A 60-row sample is written beside the CSV.
- **Journal and revert:** `--apply` writes each move or fold to a journal before it commits, and
  `--revert <journal>` undoes them, newest first, and says what it cannot restore. A move revert does not
  restore the record's perspectives and briefs (the analysis pass writes them again), a follow-up link the
  move made, or pages already served. A fold revert does not restore the copy's perspectives and impacts, its
  story placement, articles that joined the survivor after the fold, or pages already served.
- **Whole history:** record folds over the whole history (`--events --days 400`) are planned in 7-day windows
  that overlap by the 72-hour pair window. A failed judge call or a bad journal fails the run, and an apply
  with a failed move exits non-zero.
- **Unchanged:** the hourly scheduled merge behaves as before. Nothing was applied to production. No migration;
  no reader-facing change.

## [0.0.141.94] - 2026-12-12

### Fixed — a test run leaves every table as a new database has it (T-034-f)
- **`tests/conftest.py`:** the session clean-up now empties every table except the three a migration fills
  (`alembic_version`, `corpus_meta`, `sources`), before the first test and after the last. Until now it named
  `events`, `raw_items` and `users`, and four tables nothing hangs off those kept growing on a reused test
  database: one run took `event_revisions` from 62,943 rows to 64,758, `label_batches` from 1,984 to 2,048 and
  `entities` from 790 to 808. After each of three consecutive full runs the database now holds 62 seeded
  sources, one `corpus_meta` row and nothing else. A migration that seeds a new table adds it to
  `_SEEDED_TABLES`; in CI, where the database is new, the run stops with exit 2 if a table outside that list
  holds a row before the first test. Tests only: no migration, nothing at runtime.

## [0.0.141.93] - 2026-12-12

### Added — Design System v3, phase 2c: nine more component specs (T-082 phase 2c)
- **Nine component specs in `docs/design/v3/components/`:** state marker (the state line and the record's
  Corrections section), report list item, follow control (with the panel it opens), form inputs (text field,
  select, switch, choice rows), photograph, link, dialog (the sheet's task variant, centred from 1024, and the
  anchored panel), and two short specs that say what the system does not contain and where the need goes:
  icon button and tabs. Each follows the template: references for mobile and desktop, anatomy, variants, nine
  states, sizes, content rules, accessibility, right and wrong uses, the native note, Open.
- **`docs/design/v3/directions/d/components-2c.html`** draws the new components and states in both themes, with
  Hindi and right-to-left frames. Following now opens the panel on D's pages.
- **`docs/design/v3/measurements/phase-2c.md`:** the figures behind the specs, before and after each fix.

### Changed
- **`DESIGN.md`:** a correction is shown on the record; a field's error is words, never the 2 px ink edge; an
  error is never a toast; underline means pressable words in a line; the check icon means "yes" and never stands
  alone; a photograph's credit is said once and sits on the ground; no tabs, no segmented control other than the
  lens bar, no icon-only control. Review M13 (the light photograph at desktop) stays open for phase 3.
- **D's pages:** report rows lose `[n]`, take the focus ring on the row and say once that links open the
  publisher's site; Follow is outlined everywhere and keeps its width; a foot sheet is full width on a phone and
  closes on a backdrop press; a task sheet's actions stay in view; English fallback strings carry `lang="en"`.
- **`design/tokens.v3.json` and the token check:** tokens for the new components and the photograph masks; the
  check now also guards the sheet against the scrim and refuses a literal mask in a page's CSS.
- Documents and static reference files only: nothing in the product reads them.

## [0.0.141.92] - 2026-12-12

### Fixed — a test run leaves `sources` and `users` as it found them (T-034-d)
- **Why:** each full backend run left 151 rows in `sources` and 2 in `users` on a workspace's reused test
  database (4,120 sources after about thirty runs). The collector reads enabled `sources` rows since
  0.0.141.83, so a test that counts or pages sources would pass in CI and fail on a database that had run a
  few hundred times.
- **`tests/conftest.py` empties `users`, and every source no migration seeded, with the records** — before
  the first test and again after the last, only ever on a database whose name ends in `_test`. A seeded
  source has a feed address and a leaked one has none; no migration seeds `users`.
- Measured on one test database: three full runs in a row each end at 62 sources and 0 users (2,136 passed);
  with the end-of-run step taken out, a run ends at 213 and 2.
- Tests only; nothing a reader or the API sees changes.

## [0.0.141.90] - 2026-12-12

### Added — Design System v3, phase 2b: the ten reading component specs (T-082 phase 2b)
- **Ten component specs in `docs/design/v3/components/`:** story row, lead item, edition item and end block,
  coverage indicator, count and meta line, quote, timeline item and day header, search field and result
  groups, skeleton, empty and error states. Each follows the phase 2a template: anatomy, variants, nine
  states, sizes per size class, content rules, accessibility, right and wrong, a native note, what is open.
- **Rules settled and written into `DESIGN.md` and spec 01:** the count's two forms; the lens mark reads
  "{Lens} reading"; a row looks count-first with its headline first in the DOM; at one outlet the count gives
  way to "One source so far", said once; a quote is printed in the language the article printed it, on the
  lead and the record, never on rows 2 to n; counts inside a sentence are in the text voice; no reading
  component is ever disabled; a skeleton is three rows under `aria-busy`; the selected search result carries
  the 2 px ink edge; the search field's edge is `ink-3`.
- **Direction D's reference pages are brought in line:** Urdu headlines, quotes and report headlines get
  their own leading so their lines keep at least 2 px clear (they overlapped by up to 5 px); the rows of a
  list share one count column, so a four-digit count no longer runs into its headline; physical CSS
  properties are logical, and text in the other direction aligns to the page's start edge; loading, empty,
  error and result counts are announced; text spacing (WCAG 1.4.12) no longer collides on a record.
- **Measurements are in the repo** (`docs/design/v3/measurements/phase-2a.md`, `phase-2b.md`), and the token
  check also fails on a literal line-height inside an Urdu rule (293 tokens, all contrast pairs pass).
- No reader-facing change: documents and reference files only; the live site is unchanged.

## [0.0.141.89] - 2026-12-12

### Fixed — the collector connects to the address the guard vetted (T-015-b)
- **Why:** the public-address check looked a feed's host up, then the connection looked it up again. A host
  with a short DNS lifetime could answer with a public address to the check and a private one to the
  connection, so a feed address added from /admin/sources could reach inside the deployment. Found by the
  security review of T-015 phase 2.
- **What:** feed, podcast, full-text and image fetches now look the host up once, when they connect, refuse
  unless every address it gives is public (the same rule as before), and connect only to one of those
  addresses. The connection still names the host, so certificates are checked against it as before. Redirects
  are still checked on every hop.
- **One connect deadline** covers the lookup and every address, tried IPv4 first; each address gets its share
  of the time left, so a dead one cannot use it all before the next is tried.
- **Environment proxies are no longer used** by these fetches: a proxy would look the host up itself. None is
  configured.
- **No migration.**

## [0.0.141.87] - 2026-12-12

### Added — every source's last seven days at /admin/sources, and adding or pausing one without a deploy (T-015 phase 2)
- **Why:** phase 1 made the `sources` table the registry, but changing a row still needed the database, and
  nothing said whether a source was worth reading: how much of what it sends the gate rejects, how often it is
  another feed's copy, how often only a snippet could be read, how long its articles are, how often they join
  an existing record, and what it costs.
- **`/admin/sources`** (founders only): one table of every source over the last seven UTC days, sortable by any
  column. Fetched, with a bar per day; rejected (at the gate or at extraction), duplicate and snippet-only
  shares, printed "k of n" below 30; median words with its n; how many of its articles joined an existing
  record; attributed cost; and the last poll, the last success and the failures in a row. A figure with nothing
  to count prints "—", never 0. If the counters run out of time the page says so and still lists every source
  with its controls.
- **Pause or resume a source** with its reason, which stays on the row and in the audit log, a replaced reason
  included; the confirm shows it again before a resume. A resumed source is collected on the next cycle, even
  one that was resting after repeated refusals.
- **Add a source** from the same page: it is collected from the collector's next cycle, with no deploy. The
  address must be a public http(s) host; a taken slug or address is refused in words. There is no sector
  field: the gate and the classifier decide what its reports are about. Every change is audited.
- **Attributed cost** counts only the stages that carry a source (the gate, the classifier, extraction) and
  starts from this release; earlier days read as not recorded, never $0. The ledger at /admin/spend is
  unchanged.
- **The feed-address guard** now refuses, rather than fails on, a malformed address (a bad port, an over-long
  name, a scoped IPv6 address).
- **No migration.** The counters read existing tables: measured on production, seven days take under half a
  second, so no index was added; the query has a 10-second limit.

## [0.0.141.86] - 2026-12-12

### Fixed — a record's ETag holds for as long as the record does (T-033-b)
- **Why:** `GET /api/v1/events/{id}` carried `monitored_checked_at`, the collector's latest poll, cached per
  process for 300 s. The ETag is a hash of the body, so it changed at least every five minutes and would have
  differed between two API processes: past 300 s a revalidation returned the whole body instead of a 304.
- **What:** the field is off the record (`monitored_outlets` stays: it changes when a source is added, not on
  a clock). The story page and the landing read the poll time from `GET /api/v1/sources` (`checked_at`, already
  there) on the server; the words on screen are the same ("· checked 3m ago", absent when unknown). An old web
  build on the new API simply prints no "checked".
- Perspectives, impacts, corrections and the record's entities break ties on `id`, so equal timestamps or
  names cannot reorder the body between reads.
- **Test:** two reads of one record with the collector polling in between give the same ETag and a 304
  (`test_the_record_etag_holds_when_the_collector_polls_again`), mutation-checked.

## [0.0.141.84] - 2026-12-12

### Fixed — a publisher photo reaches the reader on https or not at all (T-096-b phase 3)
- **Why:** the site's content policy refuses images on plain `http://`, rightly. Publisher photos stored with
  an http address were handed to readers as they were and blocked: 181 of the 183 `csp_violation` warnings in
  19 hours of API logs (`p.imgci.com` 142, `cms.therecord.media` 35, one S3 bucket 4). All three hosts answer
  on https with a valid certificate (checked 2026-12-11).
- **`common/images.py` `https_only`:** `http://` and `//` addresses become `https://`, an https address is
  left as it is, anything else (empty, `data:`, a relative path) is no photo. Applied wherever the API hands a
  reader a photo address: the feed, a record and its reports, story photos and developments, the trending
  chart's lead photo, and the rows of the state hubs, archive, subject, entity and search pages.
- A story photo with no usable address is left out of the story's photos instead of failing the response.
- **Not changed:** stored addresses, ingestion, the policy itself, the web. A photo whose host fails on https
  fails to load as a blocked one did. Settled archive day pages are cached for 7 days and keep the old
  addresses until they are rebuilt. X account pictures are not covered (that tier is not served).

## [0.0.141.83] - 2026-12-12

### Changed — the feeds live in the `sources` table, not in code (T-015 phase 1)
- **Why:** the 62 feeds were hardcoded entries in `ingestion/rss.py`, so adding or pausing one needed a code
  change and a deploy, and `common/outlets.py` imported the collector to read them.
- **`sources` gains** `url`, `sector`, `subsector`, `state`, `enabled` (default off) and `paused_reason`, with a
  check that nothing is enabled without a url. Migration `d9fa96a99d12` fills today's 62 rows from a frozen
  copy, only where a row has no url yet, so corrected names and publishers are left alone. The four feeds
  that were off (PIB, SEBI, Business Standard, Madhyamam) arrive off, each with its reason.
- **The collector reads the enabled rows on every cycle**, so a row change takes effect on the next poll.
  There is no fallback to a list in code: a failed read is a failed cycle (`collector_failed`), and no
  enabled source at all logs `sources_none_enabled` and emails the founders once a day.
- **The classifier takes a feed's sector from the row** and checks it against the taxonomy: an empty or
  unknown sector goes through the relevance gate and logs `source_sector_invalid`.
- **`common/outlets.py` imports nothing from `ingestion`** (pinned by `tests/test_import_direction.py`).
  `ingestion/seed.py` is gone; the migration seeds a fresh database.
- **The worker waits for `sources.enabled`** at start-up, so it never runs against the old schema.
- The collector's client refuses a non-public address on every request and redirect; that check's DNS
  lookup now runs off the event loop for every fetcher that uses it.
- **Rollback:** `alembic downgrade c6d9e7b01c93` from the new image before the old image is deployed. A
  downgrade followed by an upgrade resets every source to the seed.

## [0.0.141.79] - 2026-12-12

### Fixed — the feed, subject, entity, entity-sitemap and search queries pick their rows on the listing (T-096-b phase 2)
- **Why:** these still filtered or sorted on `events`, so each walked its heap or unpacked `projection` for
  rows it never returned. Measured on production on 2026-12-11, cold: the count under one subject 18.5 s
  (projection read on 73,631 records), the entity sitemap 26.0 s (933,247 buffers from memory and 246,149 from disk), a state's feed 11.7 s
  (692,650 records walked for 1,125 kept), search 27.4 s. The API cancels a statement at 30 s.
- **What changed:** each query chooses its rows on `event_listing` (phase 1's table) and opens `events` by
  primary key only for the rows it returns. The subject counts, the entity counts and the entity sitemap
  no longer read `events` at all. The rule "one outlet or more" and "not CVE-only" lives once, in
  `api/queries/listing.py`. No route and no response changed; no migration.
- **One difference a reader can meet:** an entity page and the entity sitemap no longer count a record that
  was merged away. A merge leaves the merged copy's cast row behind when the survivor already names that
  entity, so those copies were counted twice.
- **Search is not fixed.** It gets the same rule from the listing and nothing else; its 27.4 s statement
  still scans `events` (T-096-e).
- **Tests:** a test fails if any of the 14 statements filters, sorts or joins on `projection` again; nine
  of them must read `events` by key only, four not at all (search is exempt); new tests pin that a CVE-only record stays on entity, subject and
  search pages and that a record with no outlet stays in the feed.
- **Test database:** three older fixtures left stalled articles behind on every run until two recovery
  tests failed; they now clean up, and a run starts by emptying `raw_items` in the test database.

## [0.0.141.78] - 2026-12-12

### Fixed — the state hubs and the day archive no longer read every record's projection (T-096-b phase 1)
- **Why:** with the database held at 6 GB, 66 of the 138 requests that failed on a statement timeout in one
  19-hour deployment were these pages (`/regions/hubs` 55, the archive index 10, one state hub 1). Each read
  unpacked a record's whole `projection` (about 1.5 KB, stored out of line, 336 MB over 228k records) to
  learn a list of one or two outlet slugs. Measured on production on 2026-12-11: the hub index touched
  157,000 buffers (21.0 s cold), the archive index 353,000 (3.2 s warm), one state hub 90,000 (1.4 s warm).
- **New table `event_listing`:** one row per record that is not merged away, holding `first_seen_at`,
  `regions` and `projection->'source_slugs'` word for word, plus `sector`, `subject_path` and
  `last_updated_at` with an index on `(sector, last_updated_at)` for the feed, subject and entity queries
  that follow in phase 2. A trigger on `events` keeps it: it follows a new
  report, a changed state, a merge, an un-merge and a delete, and writes nothing when none of these changed.
  It has no foreign key: checking one would lock every record during the backfill.
- **`api/queries/hubs.py`:** the hub index, the archive index and the day page read `event_listing` alone;
  a state hub joins `events` by key only for its records from two or more outlets. No route and no response
  changed. A test fails if any of the three plans names `events` or `projection` again.
- **Migration `c6d9e7b01c93`** (on `71405fdc1fd5`). The table and trigger commit first; then the backfill
  runs outside a transaction, 500 heap blocks a statement in the order the records lie on disk, takes no row
  locks, and ends by adding any record it missed and dropping any row whose record was merged or deleted
  meanwhile. It reads all 336 MB of `projection` once, in the API container's start command, before the new
  API answers; the old one serves until then. Safe to run again after a failure.
- **Not in this release:** the feed, subject, entity, sitemap and search queries (phase 2 reads the same
  table); publisher photos on plain http (phase 3).

## [0.0.141.76] - 2026-12-12

### Fixed — the record candidate search no longer scans 20,000 rows to find nothing; a refused feed is reported once (T-096-c)
- **Record matching's two vector searches stop at the nearest record.** The distance limit was a SQL filter,
  applied after the index; when no record was near enough (most articles) pgvector's iterative scan kept
  going to its 20,000-row cap, which timed out on a cold cache. The query now returns the nearest record in
  the window and the limit is compared in code — the same answer. Measured on production with one probe:
  980 ms and about 210,000 buffers before, 13 ms and about 1,100 after.
- **A feed that fails 12 polls in a row (one hour) is logged once as `feed_refused`** with its status and the
  time it last delivered, and reaches the founder's alert email (at most once a day per feed). It is then
  polled every 30 minutes instead of every 5, and `feed_recovered` is logged when it answers again. A 200 or
  202 that carries no feed (a challenge page, an empty body) counts as a failure; a failure in our own
  database does not.
- **Madhyamam is paused.** Since 2026-12-08 the publisher answers every automated client with a browser
  challenge. Prism does not pass it; the feed is switched off and the source list says so.

## [0.0.141.75] - 2026-12-11

### Fixed — api and worker log lines carry their true level in Railway; one line per exception (T-094)
- **uvicorn's and alembic's lines are JSON at `info` on stdout.** Railway paints a line that is not JSON by its
  stream, and both printed plain text to stderr, so six start-up lines per deploy (`Uvicorn running…`,
  `Running upgrade…`) showed as errors. uvicorn's own log config, langfuse's handler on httpx and
  huggingface_hub's handler now give way to the app's JSON handler, and `db/env.py` uses it instead of
  `alembic.ini`'s logging.
- **One exception is one line.** uvicorn's "Exception in ASGI application" printed one stderr line per
  traceback frame (5,000 error lines for 25 failed requests); it is now one `error` line with the traceback in
  `exception`, like every other log line.
- **A publisher's 4xx/5xx is a `warning` with `status` and `host` and no traceback** (`rss_fetch_failed`,
  `fulltext_fetch_failed`, names unchanged). A parse crash or a database fault stays `error` with its traceback.
- **Third-party loggers (`trafilatura` and the libraries it uses) print at most `warning`** unless the record
  carries an exception; trafilatura's "empty HTML tree" is a page with no article, not our failure. No line is dropped.
- **Known gap:** a refused feed is now a warning, so Sentry no longer raises an event for it. Until T-096-c
  (feeds refused without anyone being told) lands, refused feeds show in the worker's `rss_fetch_failed`
  warnings (`railway_logs.py`).
- Postgres is unchanged: it writes everything to stderr; T-095's collation repair removes >99% of its volume
  (docs/DEPLOYMENT.md). No migration, no new setting.

## [0.0.141.74] - 2026-12-11

### Added — a tool and a runbook for the text indexes after a Postgres image moves the collation version (T-095)
- **Why:** the 2026-12-10 restart pulled a newer Postgres image (Debian 12 → 13), which moved glibc from 2.36
  to 2.41. The database still records 2.36, so every new connection logs a collation version WARNING, and
  44 indexes (536 MB) that sort text were built under the old order. Such an index can miss a row on lookup
  or let a unique key in twice.
- **`tools/collation_repair.py`, a dry run by default on a read-only session.** It lists each database's
  recorded and actual collation version, and every index that orders or compares text under a versioned
  collation, with its size. `--check-duplicates` counts the duplicate keys of each unique index with index
  scans off. It prints counts only, never key values. `--amcheck` runs `bt_index_check` on each B-tree. Both
  read whole tables, so run them in a quiet hour.
- **`--apply --yes` is the repair.** It re-checks duplicates and refuses on any, because which row survives
  is a data decision. It also refuses during the nightly backup (20:00–23:45 UTC). Then it runs `REINDEX
  INDEX CONCURRENTLY` one index at a time, smallest first, so reads and writes carry on. When a busy moment
  outlasts the lock timeout it drops that attempt's leftover and retries. Only when every index is rebuilt
  does it refresh the recorded versions, for this database and for `postgres`, `template0` and
  `template1`. Every step is journalled.
- **Runbook:** `docs/DEPLOYMENT.md` §2.1a. After any Postgres restart, read its first log lines and run the
  dry run. It also gives the founder's steps for the repair, what to do if it stops, and how to verify.
- **Nothing runs in production on merge.** The production run is the founder's. No migration.

## [0.0.141.71] - 2026-12-11

### Fixed — a record whose story placement fails is placed later, and records left without a story raise an alert (T-096-d)
- **A failed placement is retried.** When `assign_story` raised inside the analysis (statement timeouts, about
  five a day while the database is short of memory), the failure was logged as `story_assign_failed` and the
  record stayed without a story for ever; with `PRISM_STORY_LOOP` at `off` or `shadow` nothing tried again.
  The failure now goes to a retry queue (`dirty:story_retry`) with the story loop's back-off and cap, drained
  by the worker in every mode; a record that uses up its retries logs `story_retry_abandoned` as an error.
- **Records left without a story are found and reported.** At start and then hourly the worker queues records
  older than an hour (first seen within 72 hours) that have no story, at most 50 a pass and spaced 30 seconds
  apart, and logs `stories_unplaced` as an error with the full count, the oldest age and the first ten ids.
  No new setting; it runs wherever `PRISM_STORIES` does.

## [0.0.141.67] - 2026-12-11

### Changed — a story's nearest members are exact on every run; big stories are found once per ten minutes (T-011 phase 2b)
- **The two members the judge reads beside a story are now exact on every run.** Before, the query was neither
  exact nor ANN: a prepared statement's first five runs on each pooled connection got a custom plan, which
  used the HNSW index for stories of about 733 members or more, and later runs got a generic plan that sorted
  every member (856-1,407 ms on the 6,114-record story). The query now orders by the distance `+ 0`, so the
  planner never takes the index. Nothing else changes at the default.
- **`PRISM_STORY_NEAR=exact|ann`, shipped at `exact`.** `ann` keeps the query as it was and forces a custom
  plan on every run (`plan_cache_mode = force_custom_plan`, with the HNSW scan settings), so the planner picks
  the index for a big story and a sort for a small one. Measured on production (read-only): 10.4 ms p50 and
  41 ms p95 on the largest story; the top two matched on 124 of 136 index-served pairs, and each miss was a
  swap with a member a median 0.0027 further away. Below 100% the founder rules on switching it. Under `ann`
  `plan_cache_mode` and the HNSW scan settings stay in force for the rest of the transaction: every later
  statement is custom-planned, and story_merge's other vector query orders a CTE, so no index serves it.
- **The big stories are no longer found on every placement.** Finding them scanned the window's stories and
  grouped 70,502 story_events rows under the placement lock: 127 ms p50 on production, with spikes of 2.3 s
  and 7.6 s. Given the ids the read is 1.7 ms p50. A record first reported within the last day now reads ids
  found at most ten minutes ago (per process); the window, merges, the story's size and the stored sum are
  still read for each record. An older record (`tools/assign_stories`, backfills) finds them in the query as before.
- **Known and accepted:** inside the ten minutes, a story that reaches BIG_STORY records (20 today), and a
  story idle past the window that a new record revives, is not proposed by its centroid until the ids are
  found again (2-8 stories a day reach BIG_STORY on production); its nearest members still propose it.
- No migration.


## [0.0.141.65] - 2026-12-11

### Changed — the record is public and cacheable (T-033)
- **`GET /api/v1/events/{id}` is the same for every caller.** It no longer reads the session: a signed-in
  reader, a Plus reader and an anonymous one get the same bytes, with the free Reader brief only. Paid lenses
  come from `GET /api/v1/events/{id}/brief?lens=`, which was already gated on the server and is unchanged.
  A test sends three kinds of caller and asserts the bodies are equal and hold no paid text.
- **Public reads carry an `ETag` and honour `If-None-Match`.** The tag is a hash of the body, not of
  `last_updated_at`, so a record that changes through its clips, corrections or photos is never served stale
  with a `304`. The record is sent with `Cache-Control: public, max-age=30, stale-while-revalidate=600`.
- **The web fetches the record with no identity:** no token, no credentials, no `no-store`. The `authorization`
  header is gone from the record in the API schema and the generated client.
- **Operators:** `docs/DEPLOYMENT.md` Part 6 is the runbook for putting Cloudflare in front of the API (FA-14).
  Follow it only after this release is promoted. The hit ratio is to be measured for a week before the
  per-process memo in `hubs.py` goes.
- **What changes at promote, before any CDN:** a signed-in or Plus caller of `GET /events/{id}` no longer gets
  paid lenses inside the record (the web never relied on this; paid lenses come from `/brief`). The metered
  routes (`/brief`, `/questions`, Ask's errors) now send `Cache-Control: private, no-store`. Public reads carry
  an `ETag`. Nothing is cached at an edge until the founder applies Part 6.
- No migration.

## [0.0.141.64] - 2026-12-11

### Docs — what a burst of statement timeouts on unrelated routes means (T-096)
- **`docs/DEPLOYMENT.md`, Troubleshooting:** the database runs with 128 MB of shared buffers on 19 GB of data,
  so reads depend on the file cache inside the container's memory limit. Postgres logged 2 statement timeouts
  in the 18 days before the limit was set to 6 GB and 286 in the 31 hours after. The row gives the commands
  that count them per hour and name the queries, and says why `blks_read` does not answer the question.
- No code changes. The queries and the pipeline's handling are follow-ups T-096-b and T-096-c.

## [0.0.141.62] - 2026-12-11

### Changed — a story's centroid is stored, not recomputed per record (T-011 phase 2a)
- **`stories.gist_sum`:** the sum of the member gists (pgvector 0.8.5 has no vector x scalar, and cosine
  distance does not change with scale, so the sum ranks as the average did). It is set when a story is
  founded, added to atomically when a record joins, and summed when a story is absorbed. An unknown sum is
  NULL, and the reader falls back to the average for that story.
- **Why:** on production the per-record average over every big story's member gists took 1,269-1,504 ms
  inside the placement lock (measured 2026-12-11, read-only role). The new read could not be timed in
  production before the column exists.
- **Measured:** on 200 recent production records the sum and the average gave identical proposals for
  200 of 200.
- **`refresh_stories`** heals the sums of big in-window stories in one statement. It writes only when the
  sum differs beyond a tolerance (1e-6 cosine distance) and skips a story that changed during the pass, and
  it logs `story_sums_healed` (healed, still_null). It relabels all touched stories with one read and one
  write instead of one per story; a story whose facts vanished between the two reads is skipped with a
  warning.
- **Migration 71405fdc1fd5** (on b25acba8cf37): the nullable column and two indexes built CONCURRENTLY,
  `stories(anchor_event_id)` and `stories(merged_into)`.
- **The worker waits at start until `stories.gist_sum` exists** (checks every 5 s, exits after 10 minutes so
  the platform restarts it), because only the API runs migrations.
- **Not added:** `events(first_published_at)` (every reader uses the coalesce with first_seen_at) and
  `raw_items(relevance, created_at)` (no query would use it).
- **For the release:** check `alembic_version` is 71405fdc1fd5 after the promote and that
  `worker_waiting_for_schema` stops. No flag; placement proposals are unchanged.

## [0.0.141.58] - 2026-12-11

### Added — stories get their own placement loop, off by default (T-011 phase 1)
- **`PRISM_STORY_LOOP=off|shadow|on`.** `on` places a new record in its story as soon as its founding
  commits: the record is queued on its own due-queue and a worker sweeper runs `assign_story` at once. The
  debounced analysis keeps `assign_story` as the fallback, and a record is placed exactly once whichever
  path gets there first. `shadow` decides early, with no lock and no writes, and the later placement logs
  one `story_loop_shadow` line per record (early, late, same); a record the loop never decided, or a judge
  that failed, logs `same` as neither agreement nor disagreement. Shadow costs one extra judge call per new
  record that has candidate stories. `off` queues nothing.
- **Why:** measured on production on 2026-12-11 from `/healthz`, placement lag was p50 110 s and p95 526 s
  over 4,803 records in 24 h. Placement ran only inside the analysis, behind its 90 s debounce and a serial
  queue of analyses.
- **The due-queues' retry is capped:** a failed item is retried after 300 s, doubling, and dropped after 8
  retries with an error line; the analysis queue's retry was unbounded. A claim cancelled mid-run (a
  shutdown) is put back. With the loop on, a failed judge is retried instead of founding a story; the
  analysis' fallback still founds one, as before.
- **A story placement row's `created_at` is now the moment of the write (`clock_timestamp()`),** not the
  start of its transaction. The freshness lag figure is therefore not comparable with earlier days and
  must be re-baselined before the flag is switched.
- No migration. Nothing changes in production until the founder sets the flag.

## [0.0.141.55] - 2026-12-11

### Added — Design System v3, phase 2a: the seven frame component specs (T-082 phase 2a)
- **Seven component specs in `docs/design/v3/components/`:** text styles, button, chip, navigation, the lens
  switch and lens reading, sheet and toast. Each gives its anatomy, variants, nine states, sizes per size
  class, content rules, accessibility, right and wrong, a native note and what is still open.
- **Direction D's reference pages are brought in line with them:** the Policy lens is a hexagon; the lens bar
  is a radio group with a compact form where the names do not fit; names on the glass hold at least 4.5:1 over
  pure black and pure white through a tone-mapped backdrop; the focus ring stands on a halo of the ground;
  sizes are in rem; nothing clips at 320 px or at 200% text.
- **`node docs/design/v3/tokens-check.mjs` now guards glass contrast and the halo:** the names on the glass
  over their worst backdrops, the focus ring on every surface it is drawn on, and a halo on every focus rule
  that draws one (286 tokens, 68 pairs, all pass).
- No reader-facing change: documents and reference files only; the live site is unchanged.

## [0.0.141.54] - 2026-12-11

### Added — one day replayed through both record-matching paths (T-010 phase 4)
- **`tools/replay_attach.py`** runs a day of production articles, read once through the read-only role
  into a local scratch schema, through the legacy path and the optimistic path (`PRISM_MATCH`), and
  prints every article whose record or follow-up link differs. The judge is an oracle over the stored
  verdicts: no model key, and a verdict production never asked for is a timeout on both paths.
- **Result for 2026-12-09 UTC: 0 of 4,826 articles differ** (1,385 attached, 3,441 founded and 272
  follow-up links on each path). Articles go one at a time, so nothing races: the replay shows the two
  paths decide alike when nothing is racing, and the race handling stays covered by
  `tests/test_optimistic_attach.py`.
- `tools/scratch.build_scratch` takes optional per-table columns and a filter, and copies through a
  cursor so each batch stays under the read-only role's 30 s limit. Existing callers are unchanged.
- No runtime change: `PRISM_MATCH` stays `legacy`.

## [0.0.141.51] - 2026-12-11

### Fixed — the backend suite gives the same result on a reused test database (T-032-d)
- **Every run starts with no records.** `tests/conftest.py` empties `events`, and the tables that hang off
  it, once before the first test — only ever on a database whose name ends in `_test`. DB tests left
  about 160 records a run; the feed keeps the newest 120 a sector, so after a few runs
  `test_geo::test_feed_state_tiering` and then `test_atom_feed` failed locally and passed in CI.
  Two pytest runs at once on one test database now lose each other's rows.
- **The entity page tests remove the actors and records they seed.**
- **The Ask route test no longer spends the real limits.** Each run used one of the address's 60 anonymous
  questions a day in Redis; it now replaces the two brakes and asserts the route still calls them.
- Tests only; nothing a reader or the API sees changes.

## [0.0.141.50] - 2026-12-11

### Changed — the API's schema says which record and feed keys every reply carries (T-032-c)
- **Required keys are now written in `api/openapi.json`.** `OutletRef.language`, `SourceRef.funding`,
  `ClipShow.art_url` and `site_url`, and `FollowUpRef.source_count` are required (still nullable);
  `CyberControl`'s three fields are required strings (a stored item missing one is sent as ""), and
  `CorrectionOut.reason` is the literal `source_correction | prism_error`.
- **The top-level cyber and finance facts and `EventProjection.source_count` are no longer `| null`.** Their
  keys stay optional, because a key the writer never set is omitted. Lens leaves (CVSS vector and severity,
  affected items, exploitation, remediation, price impact parts) stay nullable; the web's types were wrong
  there and now match.
- **Checked in production before tightening** (read-only role, all 227,363 events): 0 stored null
  `source_count`, 0 of 6,731 control-mapping items with a null or missing field, 0 null top-level lens values.
- **The web uses the generated types.** `FeedItem`, `EventDetail`, `OutletRef`, `SourceRef`, `CyberLens`,
  `FinanceLens`, `FollowUpRef`, `ClipShow`, `ClipOut` and `RecordCorrection` are aliases of them; nine casts
  are gone and `fetchEvent` casts only `clips`. No reply changes shape and no page renders differently.
- A contract test in `tests/test_openapi_contract.py` pins the required keys.

## [0.0.141.49] - 2026-12-10

### Changed — the entity page reads older records by cursor, not by page number (T-032-b)
- **"Older records" replaces the numbered pager.** `/entity/<slug>?before=<cursor>` reads the next older
  records through the API's keyset cursor (`next_before`); "page n of N" is gone and a cursor page links
  back to "Newest records". Measured in T-031 on a 15.6k-record entity: offset 3,000 = 507 ms, cursor = 7.8 ms.
- **Old `?page=N` addresses answer a permanent redirect** to the entity's first page (any N, slugs in any
  script).
- **A cursor page is `noindex, follow`** with its canonical on the first page, and its structured data is the
  breadcrumb only. A malformed, repeated or exhausted cursor is a 404.
- The web no longer sends `offset` to the entity route (the API keeps it).

## [0.0.141.48] - 2026-12-10

### Changed — Design System v3 is written down: a new DESIGN.md and its token file (T-082 phase 1)
- **`DESIGN.md` is now Design System v3**, written from the chosen direction D, "Night edition with glass
  lenses" (D-24). The live site stays on v2 until T-084; its rules moved, unchanged, to
  `docs/archive/DESIGN-v2.md`, and `CLAUDE.md`, the READMEs, `docs/FRONTEND.md`, `docs/HOWTO.md` and
  `docs/API.md` point live-site work there.
- **`design/tokens.v3.json`** holds the values in the design-tokens format (primitive, semantic for dark and
  light, component): 271 tokens. Values only; nothing reads it yet (the build is T-040).
- **`node docs/design/v3/tokens-check.mjs`** proves the token file agrees with direction D's CSS and prints the
  contrast table for both themes (47 pairs, all pass). It is run by hand until T-040 wires it.
- **The founder's answers on D are applied:** the Policy lens's shape is a hexagon; a lens stays chosen for the
  day, marks the stories it reads and never reorders (spec 01, rule 17); the lead may carry its credited
  photograph, and on a phone the cover then drops the lead's quote (spec 01, note under Decided #2).
- Every open finding from D's review and QA is either closed by a rule in `DESIGN.md` or assigned to a later
  phase (`docs/design/v3/directions/d/review.md`, `qa.md`).
- No reader-facing change: documents and reference files only.

## [0.0.141.47] - 2026-12-10

### Changed — the labeller's internal routes have their own file (T-032 phase 5b)
- **No change to what runs.** The labelling types and the five labelling calls (join a batch, the guide, a
  batch, a task, an answer) moved unchanged from `web/src/lib/api.ts` to `web/src/lib/label-api.ts`. They call
  internal routes that are not in the published schema, so they stay hand-written; everything left in
  `api.ts` that calls a published route goes through the generated client. `api.ts` is 971 lines (was 1,224).

## [0.0.141.46] - 2026-12-10

### Changed — briefs, sign-in, billing, watchlist and grievance calls are read through the generated API client (T-032 phase 5a)
- **The reader's own calls go through the typed client:** the lens brief; sign-in (magic link, Google, the
  session cookie, sign-out, `/auth/me`, the weekly digest, the profile); billing (plans, the subscription,
  cancel, pause, resume, refund, payment history, checkout and verify); the watchlist; the grievance report
  and form. Each request is unchanged on the wire: same address, method, cookie handling, headers and body.
- **Their types come from the API's schema** instead of hand-written copies (plans, subscription, payments,
  watchlist items, grievance report, session and digest replies, the brief except its lens facts).
- **A garbled reply to payment verification still names the payment reference**, and so does a network
  failure at that step (it used to surface the raw error).
- An empty 2xx reply now gives each call its ordinary error message instead of a JSON parse error.
- Ask stays on a plain streamed fetch; the analytics beacon and the internal admin and labelling calls are
  unchanged. Removed two unused fetchers from `lib/session.ts` (professions, languages).

## [0.0.141.44] - 2026-12-10

### Changed — hubs, archive, entities, meta and the feed and sitemap handlers are read through the generated API client (T-032 phase 4)
- **More reads go through the typed client:** the state hubs, a state page, the archive and an archive day,
  the story sitemap feed, the entity page, sources, regions, the sector taxonomy, professions, lenses and the
  markets digest. So do the six route handlers: `feed.xml`, `news-sitemap.xml`, `entities-sitemap.xml`,
  `records-sitemap.xml`, `records-sitemap/[file]` and `go/[code]`.
- Addresses, cache times and error handling are unchanged.
- Ten more web types are aliases of the generated ones (`StateHubCount`, `StateHubs`, `ArchiveReading`,
  `ArchiveIndex`, `TaxonomySector`, `EntityRef`, `EntityQuote`, `PulseRow`, `PulseCompany`, `MarketDigest`);
  `web/src/lib/api.ts` goes from 1,302 to 1,246 lines.
- One behaviour change: regions, taxonomy, professions and lenses now give an empty list for a successful
  reply with an empty body; they threw before.
- Web tests: 147 files / 1,226 → 148 files / 1,254.

## [0.0.141.43] - 2026-12-10

### Changed — stories, subjects and search are read through the generated API client (T-032 phase 3)
- **Six more reads go through the typed client:** the trending list, a story, its older developments, a
  subject page, the subject tree, and search. Paths, parameters and replies are checked against the API's
  schema at compile time; eleven story and subject types are now aliases of the generated ones.
- Caching and errors are unchanged: stories and subjects are cached for 2 minutes, the subject tree for 15,
  search never; a missing story or subject is still a 404.
- Removed two fallbacks for an API older than the web (`counts` and `indexable` on a story): production has
  served both fields since T-007.
- The trending list's address to the API loses a trailing `?`, so its cache refills once after release.

## [0.0.141.42] - 2026-12-10

### Added — a fourth design direction, D, "Night edition with glass lenses" (T-081-d)
- **Documents and static pages only; nothing in the app changes.** `docs/design/v3/directions/d/` holds a
  complete new design system that keeps only the mark, the `readPrism.news` wordmark, the name and the
  typefaces: `system.md`, `tokens.css`, the component sheet, and Today, a record, a running story and search
  at phone and desktop sizes, dark (primary) and light, in English, Hindi, Kannada and Urdu.
- **The idea, after two rounds with the founder:** the interface feels like light and glass and never draws a
  prism. A near-black ground; the lead photograph dissolves into it; the count of outlets is the hero figure.
  Hue belongs to the professional lens and to nothing else. One glass object, the floating lens bar, whose
  chosen lens is a drop of glass with its rim lit in that lens's hue. A lens marks the stories it reads; it
  never reorders the edition.
- Today is an edition with a cover, a one-at-a-time sequence and a real end.
- **Both concept rounds are kept** under `d/concepts/` (three wireframes and the rejected drawn beam; three
  comps, the chosen comp and the droplet study) with the critiques and the reasons.
- **Tested as A, B and C were:** `d/review.md`, `d/qa.md`, `d/cold-read.md` (one model as four readers, said
  so), `d/scores.md`. D meets the control, pinned-height and target-size aims and misses the text aim on
  Today's first screen (37 pieces against 24; A–C: 38–42).
- **New: one behaviour file per page,** `docs/design/v3/pages/{today,record,story,search}.md` — what the page
  and its hero are for, how each component behaves on phone web and desktop web, and "For the mobile app".

## [0.0.141.41] - 2026-12-10

### Changed — the feed and a record are read through the generated API client (T-032 phase 2)
- **Five reads now go through one typed client** (`createApiClient` in `packages/api-client`, built on
  `openapi-fetch` 0.17.0): the feed, a record, its versions, its questions, and the corrections list. Paths,
  parameters and replies are checked against the API's schema at compile time.
- Caching is unchanged: a signed-in read of a record is never shared, an anonymous one is cached for 60 seconds.
  A missing record is still a 404 and an outage still a 5xx.
- An empty reply from the API for a record is now treated as a failure rather than parsed.
- No reader-visible change. A feed address with no parameters loses its trailing `?`, so cached feed reads are
  fetched once more after the deploy.

## [0.0.141.40] - 2026-12-10

### Changed — the web's record and feed types come from the API's own schema (T-032 phase 1)
- **A new `packages/api-client` holds TypeScript types generated from `api/openapi.json`.** Regenerate them with
  `npm run gen -w @prism/api-client`; the generated file is committed, and CI fails when it no longer matches
  the schema.
- **14 of the web's record and feed types are now aliases of the generated ones**, so `web/src/lib/api.ts` goes
  from 1,471 lines to 1,365. What their fields mean stays as comments above each alias.
- No reader-visible change and no runtime change.

## [0.0.141.39] - 2026-12-10

### Fixed — a production build that meets an erroring API fails instead of prerendering the state and archive pages empty (T-009-i)
- **The state hub, each state page and the archive page follow the sitemap's build rule.** At build time an API that
  answers with an error, or cannot be reached in time, now fails the build. Before, the build shipped `/state` with
  every count "Not counted yet", each `/state/<slug>` as noindex, and `/archive` saying it could not load, until the
  next refresh. A build with no API (a refused connection, as in CI's test build) still passes and prerenders them
  without counts, as before. The rule now lives in `web/src/lib/build.ts`, shared with the sitemap.
- **`/state` and `/archive` keep their last good copy when a refresh fails.** At request time they swallowed the
  error and cached the empty page, for 10 minutes and an hour; they now throw, so Next keeps serving the last good
  copy. A state page already did; its one-source rows still load best-effort.
- **The production deploy's one retry covers them.** The web deploy on `main` retries a build that failed on the
  sitemap, a state page or the archive once, a minute later.

## [0.0.141.38] - 2026-12-10

### Changed — an entity page counts its records in one read (T-031-b)
- **`GET /api/v1/entity/{slug}`:** the count behind `record_count` and `indexable` reads the actor's records once
  and stops checking the outlet rule at the fourth indexed record, which is all `indexable` asks. The reply is
  unchanged. Measured on production (read-only), an actor of 15,619 records, warm: 450–620 ms before, about
  220 ms after (335–390 ms if fewer than four of its records were indexed). 517 records: 15 ms to 12 ms.
  About 200 ms of what remains is reading the 15,619 records themselves; a stored count is T-033's.
- **Story pages always plan for their own members.** From the sixth call on a pooled connection the database
  switched the timeline statement to a generic plan: on a story of 6,099 records the first page went from
  50–70 ms to 90–180 ms. It now stays at 52–70 ms, the same fix the entity records took in 0.0.141.37.

## [0.0.141.37] - 2026-12-10

### Added — an entity's records can be paged by cursor (T-031 phase 5)
- **`GET /api/v1/entity/{slug}?before=`:** the reply carries `next_before`, the same opaque cursor the story route
  uses, over the list's own order (`last_updated_at` newest first, then id). `offset` still works and its replies
  are unchanged apart from the new key (10 replies compared byte for byte). The web still pages by `offset`.
- **Measured on production (read-only), an entity of 15,609 records:** a page after row 3,000 takes 7.8 ms by
  cursor against 507 ms by offset. The query now always plans for its own parameters: from the sixth call on a
  pooled connection the database had switched to a generic plan that read every record (1.6 s).

### Changed — the archive index reads each record's sources once
- `first_seen_days` unpacked the stored projection about four times a row; it now does so once (7.5 s to 2.2 s on
  production, the same 224,399 rows). It is still a full scan, as are the other archive queries: nothing is
  bounded here, a real bound needs a rollup or a cache (T-033).

## [0.0.141.36] - 2026-12-10

### Fixed — a production build that meets an erroring API fails instead of shipping a sitemap with no stories (T-009-h)
- **The deploy keeps the last good sitemap.** At build time an API that answers with an error, answers nothing, or
  cannot be reached in time now fails the build. Before, the build shipped `/sitemap.xml` without its subjects,
  stories, state pages or days, that copy was served for an hour, and the deploy threw away the previous good one.
  A failed build skips the deploy, so the previous deployment and its sitemap stay live.
- **Only a refused connection counts as "no API".** CI's test build points at `localhost:8000` with nothing
  listening; it still passes and ships the static pages, with the same one-line log as before.
- **The production deploy retries once.** Railway redeploys the API from the same push, so the web deploy on `main`
  retries a sitemap failure once, a minute later. If it fails again, the job's summary says the previous deployment
  is still live and to re-run the job when `https://api.readprism.news/healthz` is healthy. Previews are unchanged.

## [0.0.141.35] - 2026-12-10

### Changed — the API reads a story's members from `story_events` (T-031 phase 4)
- **One source for membership:** every member list, count and photo read under `api/` goes through one fragment in
  `api/queries/stories.py` (`story_members_sql` / `members_sql`). A story with an anchor is read from `story_events`
  in the order its reports joined; a story with no anchor (it has no `story_events` rows) and a shadow story keep
  reading the frozen `member_event_ids` list. The list is still written; nothing was dropped.
- **Readers moved:** the story page, the story list and its stored summaries, related stories, search's story groups,
  a record's story link, `/admin/stories` and the stories sitemap.
- **What a reader may notice:** 103 of the 432 listed stories show different photographs (85 different pictures, 18
  the same in a new order). Their stored list was partly in id order, left by an old backfill; photos are picked in
  member order, which is now join order for every story. Nothing else in a reply changes.
- **Timings on production (read-only role, warm):** list 42–46 → 36–49 ms; search 415–425 → 202–289 ms; related
  unchanged; a record's story link 9–12 → 0.15 ms; the story statement 0.5–0.9 → 9–14 ms on a 6,097-member story.
- **Not moved, by choice:** the sitemap's candidate rule (`common/stories.py`), IndexNow, and the podcast and X
  matchers still read the stored list; they must move before the column is dropped (T-028).

## [0.0.141.34] - 2026-12-10

### Fixed — a record address that is not a uuid answers 404, not 500 (T-009-g)
- **`/story/the-iran-war-2974be` and `/story/not-a-uuid` answer 404, not 500.** The API answers 422 for a record
  id that is not a uuid, and the web read that as an outage.
- **One guard in `fetchEvent` (`web/src/lib/api.ts`):** an id that is not a uuid is "not found" before any
  fetch, so the story and quote pages, their metadata, the share cards and share links all get it. `EVENT_ID`
  moves there from `lib/cards.tsx` and is now a strict uuid shape.
- **Only the canonical form passes:** a 32-hex, braced or `urn:uuid:` id now answers 404 where it used to 308 to
  the record; nothing on the site emits those forms.
- **Tests:** the lib guard, the story and quote pages end to end, and each `/card` path guard on its own;
  mutation-verified.

## [0.0.141.33] - 2026-12-10

### Fixed — a failed sitemap refresh keeps the last good copy instead of caching one with no stories (T-009-f)
- **The sitemap (`web/src/app/sitemap.ts`) no longer caches a copy with stories, subjects, state pages or days
  missing for an hour when the API fails during a refresh.** At request time any failed or missing list now throws,
  so the last good sitemap keeps being served and the refresh is retried. At build time, with no API, it still
  ships the static pages with one quiet line.
- **Tests:** each of the five fetches throwing at request time, a null answer counted as a failure, and the build
  case; mutation-verified.

## [0.0.141.32] - 2026-12-10

### Changed — entity and hub queries leave the route handlers; short links are a public route (T-031 phase 3b)
- **Moved, word for word:** the SQL of `api/routes/entity.py` and `hubs.py` now lives in `api/queries/entities.py`
  and the new `api/queries/hubs.py` (the hubs memo stays on the handlers); the helpers `label.py` shared with
  `labeller.py` are in the new `api/labelling.py`. No route module imports another route module.
- **`GET /api/v1/links/{code}` is in the published schema** (new `api/routes/links.py`, reply model `ShortLink`):
  same path, body, 404 and cache header as before; it reads only the five columns it uses.
- **The two founder grievance routes sit on an internal router**, still behind the admin check, so the list of
  routes hidden from the schema by name is down to the payment webhook and `/healthz`.

## [0.0.141.31] - 2026-12-10

### Changed — record, feed, search and subject queries leave the route handlers (T-031 phase 3a)
- **Moved, word for word:** the SQL of `api/routes/events.py`, `feed.py`, `search.py` and `subject.py` now lives in
  `api/queries/records.py` and `api/queries/search.py`; `indexable_sql` and the speaker helpers in
  `api/queries/entities.py`; `_cast_refs` in `api/queries/stories.py`. `api/routes/serialization.py` is now
  `api/serialization.py`.
- **No route module imports another route module**, except `label.py` from `labeller.py` (next phase).
- No reply, status, header or query changed; `api/openapi.json` is untouched.

## [0.0.141.30] - 2026-12-10

### Fixed — a passing web test run prints no stack trace (T-009-e)
- **The sitemap's "API down" test captures the error it provokes** and checks that it was logged, so the
  CI Test step no longer shows `sitemap: the story list failed Error: api down` with a stack on a green run.
- Test only: no page, route or reply changes.

## [0.0.141.29] - 2026-12-10

### Added — the attach labels tool can measure what the embedding and entity proposers add (T-010 phase 3)
- **`tools/gold_attaches --tier-recall`** reads, for each pair of the attach sample, the stored verdict and
  whether the gist top 5 held its record when the article arrived (an exact search over what existed then,
  so it is generous to the gist). It prints recall with every proposer and without the embedding and entity
  tiers, overall and per language, with counts. No model call.
- **Labels were unreachable** (the read-only role cannot read the labelling tables; the sheets are blank), so
  the run used the stored verdict as a stand-in and says so on the table. On it, the gist top 5 reaches
  118 of 119 tier attaches whose stored verdict passes 0.65 (the one miss is Kannada). The tiers' effect is
  the lower floor: 43 of the 119 sit between 0.65 and 0.85, 33 of them proposed by the embedding or entity
  tier, and a record only the gist found needs 0.85.
- The tiers stay; nothing in the pipeline changes.

## [0.0.141.27] - 2026-12-10

### Changed — story queries live in their own module (T-031 phase 2)
- **The story SQL moved out of the route file**, word for word, from `api/routes/trending.py` to the new
  `api/queries/stories.py`. The three story routes answer exactly as before; the worker, the sitemap and
  IndexNow import from the new module.
- **The worker counts where the two records of a story's members disagree.** On each trending tick, when
  stories are live, it logs `story_membership_drift`: how many listed, anchored stories have a different set
  in `story_events` than in `member_event_ids`, and how many were compared. Nothing reads `story_events` for
  serving yet; this number is what decides when it can.

## [0.0.141.25] - 2026-12-10

### Changed — every public and reader reply in the API is typed (T-031 phase 1)
- **The last 21 operations without a reply model have one**: the sign-in helpers, billing, the sitemaps,
  regions and grievances. Each serves the same JSON as before. The contract check now runs with no
  exemptions, so a new untyped reply fails CI.
- **Four routes stay out of the published schema, named in one list** (`HIDDEN` in `api/contract.py`): the
  Razorpay webhook, the health probe and the founders' two grievance routes. The check fails if any other
  public, reader or metered route is hidden, including one added outside FastAPI's own routing.
- **Confirming a payment and starting a checkout save their row before the reply is checked**, so a
  malformed reply can no longer undo the record of a payment Razorpay has taken.
- **Every public, reader and metered GET route is requested once in the tests and its body checked against
  its model**, served with real rows, the sitemaps included.
- No route, URL or reply body changes.

## [0.0.141.24] - 2026-12-10

### Added — record matching can run its judge outside the match lock; it is off (T-010 phase 2)
- **A second matching path, chosen by `PRISM_MATCH`** (`legacy`, `optimistic`; default `legacy`). The
  optimistic path asks the judge with no lock held, then takes the match lock only for a short commit that
  looks for reports attached meanwhile (same URL, a shared CVE id, or a gist inside the floor). It finds none
  and commits, or judges only those and tries once more. It runs only with `PRISM_EVENT_VERIFY=confirm` and
  the new column; otherwise the legacy path runs and one warning says why.
- **`event_memberships.seq`**, a number given to each membership under the match lock, is how the commit sees
  a rival that a clock would miss. New rows only; old rows stay empty. The migration re-runs after a failed
  index build.
- **`PRISM_CORRELATE_CONCURRENCY`** (default 1) is its own setting. Nothing raises it here.
- **Still racing after one retry**, the report joins the verified record in hand, and founds a record only
  when there is none. A record merged meanwhile is followed to its survivor.
- **A report whose entity writes deadlock is retried three times, then redelivered**, and a redelivery on the
  optimistic path writes the entities again.

### Changed — on both paths
- **A projection rebuild locks the record's row first**, so two rebuilds of one record, or a rebuild and a
  record merge, cannot interleave.
- **A report's entities are written in slug order, each slug once**, so concurrent writers cannot deadlock.

## [0.0.141.22] - 2026-12-10

### Fixed — the CI build says in one line that it has no API for the sitemap (T-009-d)
- **A passing build no longer prints a stack trace for `sitemap.xml`.** CI builds the web with no API, so the
  sitemap's story list is refused on every build. The log now says so in one line, with the reason:
  `sitemap: no API at build time (fetch failed: ECONNREFUSED) — stories are added at the first hourly refresh`.
- **Only a refused connection at build time gets that line.** An API that answers with an error during the
  production build, which reads the live API, still prints the full error, and so does any failure while the
  site is serving.
- No route, cache window or sitemap content changes.

## [0.0.141.21] - 2026-12-10

### Fixed — a database outage no longer re-runs every held message's paid work every five minutes (T-025-d)
- **While a topic is in an outage, one message per five minutes runs; the rest wait.** Before, every held
  message re-ran its handler on each redelivery, and enrichment's handler pays for the extraction before the
  write that fails. A simulated one-hour outage across twelve messages now makes 16 handler calls; it made 144.
  When a message succeeds again, the others follow on their next redelivery.
- **The same message is not tried twice in a row.** A message that fails for its own reason cannot keep the
  one slot and hold healthy messages back.
- **An outage ends after six hours.** Messages still failing then are dead-lettered, each with one error
  line. More than three messages failing at once with a per-query resource error (Postgres 53400, 53200) were
  held and re-run without end. The longest measured outage was 1 h 40 min.
- **A message leaves the outage count whenever it is acknowledged**, so leftovers cannot make a later outage
  inherit an old clock. The outage alert now starts ten minutes into an outage.
- No setting, model call or API response changes. A topic that is not in an outage pays one extra Redis read
  per message.

## [0.0.141.20] - 2026-12-10

### Changed — the Stories list reads counts and photos stored on the story row (T-007-b)
- **`/api/v1/trending` no longer joins every member of every story on each request.** The counts and photos
  are stored on the story row (`stories.summary`) and the worker rewrites them every ten minutes, under the
  same lock the stories refresh takes. Only rows whose summary changed are written. The story page reads the
  same stored inputs, so the list and the page agree.
- **A story with nothing stored yet is computed live**, as before: the first tick after this ships, and a
  newly pinned story until the next tick. A stored value can lag by up to one tick.
- **The photos query was rewritten.** Measured on production before the change: photos 3,736 ms, counts
  749 ms, the list itself 55 ms. The photos query was driven from a scan of all raw items behind the
  placeholder filter, a bad plan rather than a missing index; on production the rewrite ran in 0.37 s
  instead of 3.7 s. The speed of the list after release is not measured yet.
- New migration: `stories.summary` (jsonb, nullable).

## [0.0.141.18] - 2026-12-10

### Added — the record merge can run on a schedule; it is off (T-010 phase 1)
- **A worker loop folds duplicate records on a schedule**, set by `PRISM_RECORD_MERGE` (`off`, `shadow`,
  `live`; default `off`) and `PRISM_RECORD_MERGE_INTERVAL_S` (default one hour, at least 60 s). With the
  setting off the worker runs no query and no model call for it, so nothing changes until it is switched.
- **Shadow judges and stores the verdicts and applies nothing.** Each would-be fold is one
  `record_merge_shadow` log line with both records' ids and headlines and the judge's score. Live applies
  each fold on its own: a fold that fails is logged and the rest still apply, and the pass ends with a count
  of applied and failed.
- **A pair is never bought twice.** Stored verdicts are reused on every pass, and a pair whose judge call
  failed twice is not asked again until the worker restarts. The judge budget is $1 a pass.
- This is the safety net the faster record matching (the rest of T-010) needs running first.

## [0.0.141.17] - 2026-12-10

### Changed — the three design directions checked against collected references (static pages; no reader-facing change)
- **Every component (9), screen (4) and flow (5) the directions draw now has at least three phone and three
  desktop references from at least two products.** The references are kept outside the repo.
- **A reviewer read the three directions against them** and found no place where a reader would stumble, six
  medium and five small gaps. All of them are fixed except two, below.
- **A:** report rows lead with the outlet and the time; the desktop toast is a small card.
- **B:** the desktop story timeline has a time gutter, on the side where each headline starts; "Who reported it"
  is a side panel from 600 px.
- **C:** the time gutter its own text described is now drawn; the desktop toast is a centred card.
- **All three:** Today items and search rows open from the count sentence, so an outlet's headline is not taken
  for that outlet's article; the time carries the word "Latest".
- **Left open:** result counts in the filter chips, and a section index on the desktop record. Both need a
  ruling in the README before they are drawn.
- **Scores were measured again.** The fault counts are unchanged from before.

## [0.0.141.16] - 2026-12-10

### Changed — the record, the brief, the state hubs and the day archive are typed in the API document; the feed reads faster (T-030 phase 2)
- **The record's `projection` and the brief's `facts` have real types** in `api/openapi.json`, as do the four
  state-hub and day-archive replies. Generated TypeScript for these seven operations (the feed included) has
  no `unknown` in a reply. Every payload is JSON-equal to before: a key a record does not hold stays absent.
  All 223,692 stored projections and 33,749 brief facts in production were checked against the new types
  through the read-only role, with 0 failures.
- **The record serves `lens_cites` only for the lenses the reader has**, as it already did briefs and points.
  Production holds only the free reader's cites today, so no reply changes.
- **The feed fetches photos for the page it serves, not for every candidate, and no longer scans for the
  sector list.** On production (median of 3): 335 ms before, 111 ms after; the photo lookup runs 30 times,
  not 1,200. Items, order and photos are the same.
- **A podcast clip's words are served only as `[word, start, end]`**; a malformed stored word is skipped.
- **The list of untyped operations shrinks from 29 to 23** (the rest are T-031's), and the check now reads
  `patternProperties`.

## [0.0.141.14] - 2026-12-10

### Changed — a record that has been analysed says so itself (T-004-b phase 1)
- **The analysis writes `analysed_members` into the record's projection** once everything it produced is
  stored. Between regeneration tiers a record is skipped when it carries the marker or, for records analysed
  before today, perspectives rows. No model call, prompt or API response changes.
- **A result with impacts or briefs and no perspectives now counts as analysed.** Before, such a record bought
  the analysis again on every new report. An empty result, or one whose briefs could not be stored, is left
  unmarked and retried.
- **`tools/repair_attaches` clears the marker** where it deletes a record's perspectives, so the queued
  re-analysis still runs.

## [0.0.141.13] - 2026-12-10

### Removed — the Leiden-era leftovers: field provenance, the headline tier and a dead switch (T-004 phase 2)
- **Enrichment no longer writes `field_provenance`, and its model is gone.** The table stays until T-028;
  `tools/repair.py` and `tools/backfill_classification.py` still clear it.
- **The cross-language headline tier is deleted, with `PRISM_HEADLINE_TIER_THRESHOLD`.** The gist verifier
  superseded it. Production holds no `headline_xlang` membership, so nothing is orphaned.
- **The dead switch `PRISM_VETO_ENABLED` is gone** from settings and the admin controls page, and
  `.env.example` no longer lists either variable.
- **The docs describe the live story layer.** PIPELINE, STORIES, ARCHITECTURE, ML-EVALUATION, DB-SCHEMA, API
  and correlation/README no longer describe the Leiden layer, and mark the five retired database objects
  "dropped in T-028". `docs/AUDIT-2026-09.md` moved to `docs/archive`; `web/public/prism3d` is deleted.
- **The `tools/stories_live` journal key is renamed.** A journal written before today can no longer be reverted
  by the tool, because the layer it would restore is deleted.

### Kept, on evidence
- **The thread linker:** 377 of 1,090 recent stories with related stories would show none without it.
- **The perspectives writes:** the lens briefs read them. Follow-up: T-004-b.

## [0.0.141.12] - 2026-12-10

### Fixed — a full disk or a server that cannot serve no longer dead-letters every message at once (T-025-c)
- **A server-wide fault is held as an outage.** When Postgres ran out of disk or shared memory, every stream
  message failed and each was dead-lettered on its first failure, draining the queue. A full disk, running out
  of memory, too many connections, or a server shutting down, recovering from a crash or starting up is now
  treated like a lost connection: the messages stay pending and are retried, and only the existing outage rule
  applies.
- **The outage error names its cause.** The one error-level line per topic per 10 minutes now carries the
  failing exception's class (for a full disk, `DiskFullError`), so error tracking says what the outage is.
- **A statement timeout is unchanged.** It is still the query's own fault and is dead-lettered at the third.

## [0.0.141.11] - 2026-12-10

### Changed — one error shape, a published schema and its check, for every reader of `/api/v1` (T-030)
- **Every error body carries `error {code, message, details}` beside `detail`.** `code` is the status
  name (`not_found`, `payment_required`, `unprocessable_content`), `message` is for a person, `details` is
  a flat map of scalars: a 422 keys each field location to its message (two at one location joined with
  `; `), and a dict `detail` (the lens meter's 402, Ask's 429) has its fields lifted into it. An unknown
  path, a wrong method and an unhandled 500 answer the same way. `detail` is unchanged and deprecated: it
  stays until the generated client reads `error`. The headers an error carried (a merge's `Location`,
  `Retry-After`, `WWW-Authenticate`, CORS) are kept.
- **Routes are tagged by who may call them** (`public`, `reader`, `metered`, `internal`). Internal routes
  (labelling, the labeller workspace, `/admin`) are still served but are out of the published schema, so
  61 operations are published. Each has an operation id named by its code (`events_get_event`,
  `feed_get_feed`), stable when a path moves.
- **`/api/docs` and `/redoc` are closed outside local** (the web URL's host is `localhost` or
  `127.0.0.1`). `/api/openapi.json` is served everywhere.
- **`api/openapi.json` is committed and checked in CI** (`uv run python -m api.contract --check`): the build
  fails when the app's schema drifts from the file or when a published reply, success or error, is untyped.
  29 operations whose success replies are still untyped sit on an allowlist that can only shrink: an entry
  that is typed or gone fails the check until it is deleted.
- **`docs/API-CONVENTIONS.md`** writes down what holds across routes: resource names, errors, pagination
  and cursors, timestamps, operation ids, tags, compatibility and the schema check.

## [0.0.141.10] - 2026-12-10

### Removed — the retired story layer's code (T-004)
- **The Leiden story layer is deleted.** The partition, its veto and reconcile loops, the branch tree and the
  route map, their tools and their tests are gone: about 6,000 lines. The tables they wrote stay until a later
  release.
- **Whole-story Ask and the health check's story stage read the live story tables**, not the retired ones.
- **No page changes.** A story's route and branches were already served empty; they still are.
- **Whole-story Ask on older records.** 8,005 of 225,781 records (first seen 2026-07-22 to 2026-10-02) were grouped only by the retired layer's last run; Ask now answers those from the record alone.
- **The worker warns once when stories are not live** (`trending_not_live`): the story list does not move.
- `igraph`, `leidenalg` and `networkx` are no longer dependencies. `make sweep` and `make score` are removed;
  `uv run python -m tools.score_clustering` still runs.

## [0.0.141.9] - 2026-12-10

### Changed — the three design directions, tested, read cold and fixed (static pages; no reader-facing change)
- **Measured.** `docs/design/v3/directions/shared/scores.js` holds what the audit's own scripts count on
  every drawn screen of the three directions: first screens at 390 in both themes, 1440, 360×640, a
  screen in Hindi, Kannada and Urdu, the kinds of line in a whole direction, and what a reader downloads
  in fonts. It is generated; the comparison board (phase 4) prints from it.
- **Read cold, on 2026-12-04.** Twelve first-time readers, four a direction, were given the four screens
  and nothing else. A device passed when three of four were sure and right: A 28 of 34, B 24 of 36, C 25
  of 35. These totals were read before two fix rounds and have not been re-read; they do not score the
  current drawings. No reader of twelve could say who wrote a professional reading, where a story's four
  figures lead or what a report's `[n]` is for; `developments`, `Stories` against `Reports` and `outlets
  Prism reads` were not understood by 12, 11 and 10 of them. README §4 lists what is the contract's or the
  words', not a direction's.
- **README §4, "Fixed after the tests"** — now the same in all three: who wrote it comes before what it
  says; a row is one block with one edge, also when its text runs the other way; a quote's outlet and time
  never part in its line; a day and its time never break; a chip row never draws a cut chip and ends in
  `{n} more`; a moving story's time in search carries `Latest`; focus is never under a pinned bar; a page
  loaded at 200% text loses nothing (doubled text re-checked); one `h1`, 44 px targets, Urdu never under
  16 px.
- **Each direction, from its own review** (a design review and a critique on the drawn screens, worst-case
  content, doubled text, a keyboard walk, greyscale, right to left). A: headings take the heading role,
  reported speech leaves the quote's indent, `[n]` leads a report's row. B: every sheet ends its first line
  in a chevron, the accent fill means the main action only, what opens takes the tap. C: a paper that
  reads as paper, figures in ink, a cobalt arrow on what opens (what opens takes the tap), C keeps its
  bottom bar under a count. On a right-to-left page the bottom bar's count mirrors.
- **A final review** (0 critical, 2 high, both fixed in the documents) found the written misses stale. Each
  direction's page now matches the measurements. The main misses, said on the page: Today's first screen
  holds 38, 38 and 42 pieces of text against an aim of 24; A's Today (11) and all four of C's first screens
  (10, 9, 13, 11) have more type styles than the aim of 8; B's search at 360×640 starts its first
  headline at 40.2%, over the limit of 40%.
- **Still open, and said so.** C's flip is described, not built. B's transition is checked over http only.
  A one-outlet record page is not drawn. B against C in Hindi is still close for one strict reader of
  three: the two share a headline face there.
- `shared/lib.js`: two sentences no spec gives yet, marked as such — `readingNote` and `more`. README §1
  says the rename is closed (D-25) and why the three are still compared without a mark.

## [0.0.141.8] - 2026-12-10

### Fixed — the web deploys on a promote again
- The job on `main` that confirms a commit passed CI on `dev` reads the commit's check runs. The workflow's
  token no longer has that right by default, so on the 2026-12-10 promote the job failed with HTTP 403 and the
  web deploy that depends on it was skipped (the API and the worker, which Railway deploys, went out). The job
  now states the two permissions it needs: `contents: read` and `checks: read`.

## [0.0.141.7] - 2026-12-10

### Fixed — a stream message that keeps failing as a passing fault is no longer retried for ever in silence (T-025-b)
- **A poisoned message is dead-lettered.** A message whose handler keeps failing with a passing fault (a
  timeout, a connection or OS error) was redelivered for ever, never dead-lettered, never reported. It is now
  dead-lettered after 6 failed deliveries, when at most 3 messages on its topic are failing.
- **An outage still loses nothing.** When more than 3 messages on a topic are failing, it is treated as an
  outage: nothing is dead-lettered, and one error-level line per topic per 10 minutes reaches error tracking,
  from a message's third failed delivery.
- **The state is held in Redis per topic**, so a restart, a second worker or another topic's outage cannot
  disturb it. A Redis error leaves the message pending.
- **A balance that cannot be read becomes an error.** The budget refresh logs an error on every 4th
  consecutive failure, once an hour, instead of a warning each time.

## [0.0.141.6] - 2026-12-10

### Fixed — a brief is cut into points by one rule on every engine (T-064-d)
- **Initials and dotted abbreviations are no longer cut in two.** "M.K. Stalin", "B.R. Ambedkar" and
  "The U.S. President" were two points each, the name or the phrase split at its stop. Two or more single
  letters, each with its stop, in any script, now never end a point. Measured on 332,813 distinct stored
  briefs: 16,024 are cut differently from what the web showed.
- **A sentence that starts with a figure is its own point.** "Five died. 12 were hurt." was one point; a
  figure after a full stop now starts a new one, unless the word before the stop numbers it ("Sec. 144",
  "Art. 370", "No. 12").
- **One rule on every engine.** The `Intl.Segmenter` branch is gone: the web and the app (Hermes, which has
  none) now use the same regex.

### Known trades
- About 5 briefs where a sentence really ends in "U.S." stay joined to the next sentence.
- Lower-case "train no. 20608" is cut after "no." (2 briefs); it cannot be told from "He said no. 12 were hurt."

## [0.0.141.5] - 2026-12-10

### Fixed — the sitemap offers every story that asks to be indexed, not the first 50 (T-009-c)
- `sitemap.xml` asked the list API for 100 stories and the API stops at 50, so Google, which does not take
  IndexNow, was offered 50 story pages of at least 225 that asked to be indexed (public API and the live
  sitemap, 2026-12-04). A new route, `GET /api/v1/sitemap/stories`, serves every story whose page asks to be
  indexed — judge-built, two developments, two outlets, counted as the page counts them; listed or dormant,
  never shadow or merged — and the sitemap reads it. Story entries carry `lastmod` only: "hourly" was false
  for a story that has stopped moving.
- The rule "a story's page asks to be indexed" is stated once (`common/stories.story_indexable`, applied to
  rows by `api/routes/trending.indexable_stories`) and served as `indexable` on the story list and the story
  page's payload. The page's robots, the sitemap and IndexNow read it; the web kept two copies before.
- An old address of a merged story answers a permanent redirect (308, was 307), and IndexNow sends that
  address once, when the absorbed story held two or more records, so the engine meets the redirect.
- IndexNow sends what changed since the last accepted run (Redis key `indexnow:since`, read back ten minutes,
  at most a day) instead of a fixed 70 minutes every hour and again after every worker start. A refused post
  leaves the clock where it was, so the next run covers both hours. A story is sent whether or not the
  refresh pass has listed it yet (it is stamped up to ten minutes before), and the record rule is applied
  in the query, so its limit counts only records that ask to be indexed. A query that reaches its limit
  logs `indexnow_truncated`.

### Not built
- Announcing a story when one of its records gains an outlet without the story row moving: the count that
  decides it needs the read-only production role (S-5). The sitemap carries such a story within the hour.

## [0.0.141.4] - 2026-12-10

### Fixed — a share card is kept an hour, and never when it was drawn in the wrong face
- **A shared card's count stood still for a year.** Every card was sent next/og's `public, immutable,
  max-age=31536000`, so a link shared while a record had one outlet showed one outlet wherever the image was
  kept. A card is now `public, max-age=3600, s-maxage=3600` (one constant, `CARD_MAX_AGE` in `lib/cards.tsx`).
  The record page revalidates every 60 s, so a card's count trails its page by at most an hour and a minute.
  Chat apps keep their own copy whatever the header says.
- **Why an hour.** Of 660 multi-outlet records sampled from 20–30 November, the outlet count still moved after
  the first hour in 92%, after a day in 22%. Production served 14,433 card requests in 23.8 hours (3–4 December,
  about 14,500 a day); 927 were a repeat of a card already asked for that day, 168 within an hour and 759 later.
  A year's header turned only 5 of those 759 into a cached answer, so the hour costs about 5 renders a day
  against today, and at most 759 (5%) if the CDN had kept every copy. Repeats more than a day apart are not
  in the sample.
- **A card drawn while a font failed to download is sent `no-store`**, whatever its route asked, and the log
  says so ("share card: drawn without every face it asked for, not cached"). It used to be kept for a year with
  boxes for an Indian script.
- **A failed font download is no longer remembered.** It was kept as "no font" for the life of the server, so
  every later card with the same words was drawn wrong too; the next card now asks again. Each font request
  gives up after 5 s, and the font memory holds the newest 500 faces instead of growing without end.

## [0.0.141.3] - 2026-12-04

### Fixed — four shared rules that printed the wrong thing on Indian-language text
- **An entity was linked from inside a longer word.** The whole-word test in `packages/core` `entities.ts` knew
  letters and digits but not vowel signs or viramas, so "भारत" was linked from inside "भारती एयरटेल" (and
  "महाभारत", and Kannada "ಭಾರತೀಯ"), with the sign left outside the link. Marks and the two joiners now count as
  part of a word.
- **Two entities whose names differ only by case took each other's links.** With both "INDIA" (the bloc) and
  "India" on a record, whichever was listed first took the first mention in either case. A name's own spelling
  is now marked first, and a mention spelled exactly as another entity's name is never taken by a looser match.
  A record with one such entity still marks a mention in another case when its own spelling is absent.
- **An outlet's fallback code could be half a letter.** `fallbackCode` cut by UTF-16 unit: "ಪ್ರಜಾವಾಣಿ" gave "ಪ್",
  a consonant with a hanging virama, and "दैनिक भास्कर" gave "दभ", both vowel signs dropped. It now takes whole
  characters ("ಪ್ರಜಾ", "दैभा"), and reads every em or en dash in a name as a space ("The Hindu — Business — Line"
  is "HBL", was "HB—"). No outlet configured today has an Indian-script name, so no code on the site changes.
- **A quote cut for a share title or an Ask prompt could end mid-syllable** (or inside an emoji). `saidWords`
  now cuts on a whole character; the budget is unchanged.
- **One rule for "a character as a reader counts it"**, new `packages/core/src/graphemes.ts` (`clusters`,
  `clip`): a base with its marks and joiners, and the letter a conjunct-forming virama ties on. Not
  `Intl.Segmenter`: measured on ICU 78 it still cuts Kannada and Gurmukhi at the virama (it returns "ಪ್" for
  "ಪ್ರಜಾವಾಣಿ"), and the app's engine has none. Tamil's pulli is left out on purpose.
- **Today's date on the newsroom clock is arithmetic now** (`istToday`: UTC + 05:30), not the `en-CA` locale's
  date format, which the app's engine takes from the device. Compared with the old rule on 389,670 instants
  from 2024 to 2027, the minute around every 18:30 UTC turn second by second: the same day every time.
- **Measured.** 30 new assertions and a 14-row table of real words in Devanagari, Kannada, Bengali, Gurmukhi, Gujarati, Odia,
  Telugu, Malayalam, Tamil and Urdu; 25 mutations of the rules (each virama, each joiner, each fix put back)
  each fail a test. English output is unchanged at every call site. Both new regular expressions compile on
  the current Hermes compiler; nothing has yet been run on a device.
- **Not in this release** (T-064-e): the share card and the X draft still cut text their own way, and the
  outlet monogram sizes an Indian-script code by the wrong count.

## [0.0.141.2] - 2026-12-04

### Added — error tracking on the API, the worker and the web, off until a DSN is set (no reader-facing change)
- **Why.** Prism had no error tracking: a failure was a line in Railway's log that nobody was reading.
  An unhandled API error also went out without CORS headers, so the browser reported "Failed to fetch"
  where it should have shown a 500.
- **API and worker** (`common/sentry.py`, `sentry-sdk` 3). `init()` runs at start and returns at
  once without `SENTRY_DSN`, before the SDK is touched. Errors only: no tracing, no sessions, no breadcrumbs, and no client library
  is patched. Reported: an unhandled request error, named by its route template, and every log line at
  `error` with its exception — which covers each worker loop and each scheduled job as they are written
  today. The release is the `VERSION` file.
- **Web.** Server render and route errors go through `web/src/instrumentation.ts` (`SENTRY_DSN` on
  Vercel), tagged with the route template. Browser errors go through `lib/reportError`, called by two
  window listeners and the three error boundaries (an error with a digest is the server's to report); the SDK is fetched only when the first error happens
  (30 kB gzip, once), and with `NEXT_PUBLIC_SENTRY_DSN` unset the build holds no Sentry code at all —
  the shared first-load JavaScript is unchanged at 103 kB. Browser reports stay off until the privacy
  page names Sentry (Jira PRISM-89, PRISM-91): switching them on is one pinned line in `ci.yml`.
- **What an event may carry.** The event name or route template, the exception's type, first line and
  stack, the release. Not a log line's fields, a request's address, query string, headers, cookies or
  body, a frame's variables, or an email address; an exception's own first line is the one place a
  value can still be quoted. Version 3 of the Python SDK and version 11 of the JavaScript SDK both
  collect these by default; each is switched off by name. The Python tests assert on the serialised
  event; the web's were checked end to end against a local stand-in for Sentry's ingest. One report per
  event name, exception type and raise site per ten minutes per process (a loop failing every five
  seconds sends about 144 a day, not 17,000), and five per page load from a browser.
- **Unhandled API errors keep their CORS headers.** `ErrorInsideCors` (`api/cache_headers.py`) sits
  inside the CORS middleware, answers a JSON 500 when nothing has been sent, and re-raises so the
  server log and Sentry still see the error. Responses that are not unhandled errors are untouched.
- **A dead letter emails the founders** (`common/stream.py`), once per topic
  and error type per twelve hours — in the background so a slow mail provider cannot hold the message's ack. The email names the topic, the
  error type and how many are waiting; never the payload. This changes every existing alert too
  (`common/alerts.py`): one that could not be delivered is now logged at `error`, so the alert channel
  failing is itself reported, and a send cancelled at shutdown no longer mutes its key for the window.
- Docs: `docs/DEPLOYMENT.md` Part 5 (the variables per service, what to switch on in Sentry, how to
  check it), `.env.example`.

## [0.0.141.1] - 2026-12-04

### Fixed — a brief is cut into the same points where the engine has no `Intl.Segmenter`
- **What was wrong.** `sentences()` in `packages/core` cuts a brief with `Intl.Segmenter` and, where the engine
  has none, with a regex that cut at every full stop: "rose 2.5 per cent in May." came back as "rose 2." and
  "5 per cent in May." Firefox before 125 takes the regex; so will the app, always (Hermes in Expo SDK 58 has
  no `Intl.Segmenter`, checked 2026-12-04).
- **The regex now follows the segmenter's rules.** A full stop ends a sentence only before white space, and not
  when the next word, across any figures, is lower-case ("i.e. the repo rate", "Sec. 144 in the district",
  "Art. 370 was abrogated"); `! ? । ॥ ۔ ؟` end one wherever they stand, with their closing quote; a line break
  ends one. Decimals, grouped figures, "U.S." and web addresses stay whole. It has no lookbehind (Safari before
  16.4 cannot parse one) and is linear on long runs of stops or spaces.
- **Nothing changes where the segmenter exists**: that branch is untouched, so every current browser and the
  server print what they printed.
- **Measured.** One table of 26 inputs (English, Hindi, Kannada, Urdu) is run on both engines and must give the
  same sentences; thirteen mutations of the rule each fail it. On 900 paragraphs of this repository's own prose
  the old regex differed from the segmenter on 625 and the new one on 183, of which 169 are Markdown (a list
  dash or a link after a stop). Never measured on real briefs.
- **Known differences, not fixed here:** both engines join "Five died. 12 were hurt." and both cut
  "The U.S. President" in two; the segmenter alone cuts "पी.वी. सिंधु" at the inner stop.
- **`shortDate("")` threw `RangeError`** where `relativeTime("")` returns nothing. `shortDate` and `istTime` now
  return an empty string for a time they cannot read (`istTime` printed "Invalid Date"). `billingDay`,
  `istStamp` and `istDate` still throw.

## [0.0.141.0] - 2026-12-04

### Added — the one extraction call can return the hard facts later stages need (off by default; no reader-facing change)
- **Four new fields on the extraction, behind `PRISM_EXTRACT_FACTS` (`off` | `on`, default `off`):**
  `identifiers` (flight, train, vehicle, CVE, case, FIR, order, bill and tender numbers, as the article writes
  them), `figures` (quantity, unit, what it counts, whether it is a bound, and the article's own words for
  it), `place` (the name as written, its level, and the district and state the article names) and `form`
  (report, roundup, live blog, opinion, explainer). They go into `enrichments.shared_fields`; nothing reads
  them yet (place rules and the fact ledger are later work). With the flag off the model is shown none of
  them — the schema it receives loses the four properties and every definition only they used — and none is
  kept in `shared_fields` even if an article talks the model into sending one.
- **The article's or not stored.** `enrichment/facts.verify_facts` drops an identifier, a figure's words or a
  place name that is not in the title or the text the model saw, the way quotes are already checked. Matching
  forgives only what a faithful copy can differ by: Unicode composition, joiners, the script of the digits,
  curly quotes and dashes, whitespace, and letter case for identifiers and places. An identifier must stand
  as a whole code (`73` is not in `FZ1073`; `FZ1073ನಲ್ಲಿ` still carries `FZ1073`), and a figure's number must be
  one of the numbers in its own words (180, 7 and 17 against "174 passengers" are dropped; 500000 against
  "₹5 lakh" is kept). `raw_model_output` still keeps the model's answer. Drops log `facts_rejected` and count
  `extract.facts.kept.<language>` / `extract.facts.rejected.<language>`.
- **Personal numbers are refused as identifiers**, with or without a label in front: phone numbers, Aadhaar,
  PAN, bank accounts — a bare number is a code only at five to seven digits, and nine digits in a row never
  are. Sections of law and years are refused as `identifier_not_a_code`. An identifier needs a digit.
- **`articles.meta`** (new column): what the fetched page says about itself — its canonical URL, published
  and modified dates, author, and up to 40 links to other sites from inside the article. Filled only when the
  text came from the page; never served. A page that breaks the parser, or is over 5 MB, costs the metadata,
  never the article.

### Changed
- **An item is claimed before it is paid for.** Enrichment opened with a read; two deliveries of one item
  could both pass it and both pay for an extraction, and the loser was dead-lettered as a re-bill. It now
  takes a five-minute lease on the item (`raw_items.extract_claimed_at`) in one statement; a delivery that
  finds a live lease is left pending on the stream (`ExtractionClaimHeld`, counter `extract.claim_refused`) and
  is redelivered after five minutes, when the article exists or the lease has lapsed. Not covered: two raw
  items that carry one URL and arrive together.
- **`event_type` is a general happening type** (accident, crime, court, government action, election, protest
  … `other`), no longer a list of cyber incident kinds. Nothing branches on its value; existing rows keep
  theirs. A value off the list is stored as `other` and counted (`extract.event_type_off_list`).
- **`stance` and `sentiment` are no longer asked for or stored.** Neither was ever served. The
  `enrichments.sentiment` column stays, unwritten. The event-analysis prompt line that printed an article's
  stance prints `unknown` for new articles.
- The schema shown to a model no longer carries definitions nothing points at (`ExtractedImpact` rode in the
  cached extraction prefix after `impacts` was pruned). The prefix changes once with this release.
- `common/llm.pg_safe` (was `_strip_nul_characters`) also removes lone surrogates, which Postgres refuses
  like NUL; it now cleans page metadata as well as every stage's model JSON.
- `PRISM_EXTRACT_FACTS` accepts only `off` or `on`: any other value stops the API and the worker at boot.
- The `extract-shared` prompt fallback loses its stance and sentiment rules and says that text copied from
  the article is never translated. **Live only after republishing to Langfuse**
  (`uv run python evals/sync_prompts.py extract-shared`), and before `PRISM_EXTRACT_FACTS` is turned on.

### Migration
- `7edc6d834515`: `raw_items.extract_claimed_at timestamptz` and `articles.meta jsonb`, both nullable with no
  default (catalog-only). The worker reads the new column at once: let the migration land before the worker
  restarts, and confirm `alembic_version` after the promote.

### Not yet
- Tokens and cost per language before and after, and the labelled articles for identifier and figure
  precision, need live model calls; they are phase 2 of T-012. Leave the flag off until then.

## [0.0.140.7] - 2026-12-04

### Changed — six more rule modules move into `packages/core` (no reader-facing change)
- **Moved from `web/src/lib/` to `packages/core/src/`, with the tests they had:** `chart`, `archive`, `today`,
  `sources`, `quotes`, `entities` (`chart` and `sources` had none of their own). Every old path re-exports the core module, so no import changed and
  nothing under `web/src` outside `lib/` was edited. Core now holds seventeen modules; `thumb`, `photos` and `feedWindow` stay in the web until the app needs them.
- These six took the API's types (`FeedItem`, `ClaimOut`, `SpeakerClaims`, `EntityOut`, `ArchiveReading`, `MonitoredFeed`, `SourceRef`).
  Core declares the fields each rule reads (`ChartEntry`, `SubjectRow`, `TodayRow`, `DayReading`, `QuoteClaim`,
  `SpeakerGroup`) and a function that hands its input back is generic, so a caller keeps its own type:
  `chartOrder`, `bySubject`, `todaySections`, `monthGrid`, `findQuote`, `showcaseQuote`, `orderForReader`,
  `unitsForReader`, `markEntities`, `markBlocks`. Where a component imports a type that became generic, the
  web's shim binds it to the API's type after the re-export (`CalendarDay`, `TodaySection`, `TodayLayout`,
  `Segment`).
- New tests: `sources.test.ts` (an outlet's fallback code, the `[n]` index, the languages not yet read — a
  broken `fallbackCode` passed every test before), and one in `entities.test.ts` for the whole-word rule
  ("Indiana and India" marks only the second).

### Removed
- `web/src/lib/ticket.ts` and its three tests: nothing has called `ticketFacts` since the ticket page went
  (2026-09-18). `byLanguage` in `sources`: no caller and no test.

## [0.0.140.6] - 2026-12-04

### Fixed — the web can be deployed again: the middleware runs on the Node.js runtime (no reader-facing change)
- **What was wrong.** `web/src/middleware.ts` (0.0.137.7, T-005) sends a returning reader from `/` to
  `/feed`. Next builds middleware for the Edge runtime by default, and Vercel deploys the web as a
  service (`vercel.json`), which refuses Edge output: `vercel build` passed and the deploy step failed
  with "Edge Runtime is not supported in services". Production deploys the same way, so the next promote
  would have shipped the API and the worker and left the web on the old release. Nothing reached
  production; `main` has no middleware yet.
- **The fix** is one key: `export const config = { matcher: "/", runtime: "nodejs" }` (stable since
  Next 15.5). The redirect is unchanged: with the `prism.returning` cookie `/` answers 307 to `/feed`
  with `ref`, `s` and `utm_*` carried; without it `/` is the prerendered landing.
- **So it cannot come back unnoticed.** `npm run check:edge` (`web/scripts/check-no-edge.mjs`) fails when
  the build wrote any Edge middleware or Edge route; it runs in CI's web job, `make web` and
  `make check`. `docs/DEPLOYMENT.md` §3.3 says which changes need one preview deploy before merge and
  how to read a preview.

## [0.0.140.5] - 2026-12-04

### Changed — ten rule modules move into `packages/core`, behind a guard that keeps it free of the browser (no reader-facing change)
- **Moved from `web/src/lib/` to `packages/core/src/`, each with its tests:** `languages`, `regions`,
  `sectors`, `sentences`, `reading`, `quoteLink`, `dateline`, `staleness`, `headline`, `arc`. Every old
  path is a one-line re-export (`export * from "@prism/core/<name>"`), so no import changed and nothing
  under `web/src` outside `lib/` was edited. Edit a rule in `packages/core/src`.
- Where a module took one of the API's types it now declares the fields it reads (`OriginsOf` in
  `dateline`, `BylineOf` in `headline`); core imports nothing from the web.
- **The guard.** `npm run typecheck -w @prism/core` compiles the package with the ES2022 library only:
  no DOM and no Node types, so `window`, `fetch`, `URL` and `process` do not compile (tests are checked in
  a second pass, because importing vitest brings Node's types with it). `npm run lint -w @prism/core`
  refuses an import of React, Next or `@/…`, a browser or Node global, a `"use client"` or `"use server"`
  directive, and vitest outside a test file. CI runs both in the existing web job; `make web` and
  `make check` run them too.
- `@prism/core`'s `exports` is one pattern (`"./*": "./src/*.ts"`): a new module needs no entry.
- CI and `scripts/workspace_setup.sh` install with plain `npm ci` (every workspace, as Vercel's build does).
  The lockfile gained no package.
- Core's tests run with `TZ=Asia/Kolkata` set by the package's test script: two `billingDay` tests print
  an "IST" tag off Indian time. The web's setup file did the same for them before.
- Counted: web 150 test files / 1,215 tests + core 11 / 58, against 160 / 1,269 + 1 / 4 before — 161 files
  and 1,273 tests both times. Client JavaScript 3,017,543 → 3,017,547 bytes.

## [0.0.140.4] - 2026-12-04

### Added — the three design directions drawn on a record, a running story and search (static pages; no reader-facing change)
- `docs/design/v3/directions/a|b|c/`: `record.html`, `story.html` and `search.html`, built from each
  direction's existing pieces (`UI.record`, `UI.story`, `UI.search` in its `ui.js`). The same real records
  of 2026-12-04 in all three: a record with its 25 reports and 18 quotes, a 70-day story with its header
  as spec 06 orders it, one search and one that found nothing. `record.html` takes `reading=1` (the record
  that has a professional reading) and `lang=kn` (the record with Kannada reports); `story.html` takes
  `stress=1` (the largest story, a figure not counted); `search.html` takes `state` and `stress=1`.
- README §4, **"Fixed on these three screens"**: what would otherwise differ between the three. Every
  report and quote is drawn; the photograph comes after `Summary`; a reading is its name, text and points;
  a timeline is the three newest entries, then the three most recent days by date (the clock time alone
  under a date), then `Older developments`; `Who reported it` opens from the story's figures and is never
  drawn open; search's chips, counts and states; the order inside a row is the direction's.

### Fixed — from three reviews before merge
- No headline is underlined in B (the underline crossed Urdu's descenders); Urdu is drawn at weight 400
  everywhere in B; a figure not counted keeps its label in C; C's panels are native dialogs that close on
  Escape; an unknown reading no longer stops C's record; in A a headline's tap target stays inside its own
  block (it covered the story's first screen). Days since a story's latest development round down.
- B and C show `Filter` beside a chip row only where the chips do not all fit; where they fit, the control
  had nothing to reach.

### Not built
- C's flip between readings: the one record with a reading has one reading, so there is nothing real to
  flip between. B's sheet-to-page transition runs one way and only when the pages are served, not from a
  file. Both are said in the task's notes for the comparison board.

## [0.0.140.3] - 2026-12-04

### Fixed — a brief no longer rates how the coverage sounds
- Prism promises it rates neither an outlet's politics nor a report's tone, but about half of all Reader briefs
  said things like "Coverage across Indian outlets is uniformly positive or neutral" (public-API sample of
  2026-12-04: 550 of 1,087 multi-outlet records; 297 of 639 on a held-out set of other days). The landing's lens
  demo printed one. Every brief writer (the extractor, the analysis pass, the API, the sweep) now drops each
  sentence that rates the coverage's tone, and each watch point that does; a brief with nothing left is
  dropped with its points (`correlation/briefs.strip_tone_ratings`). The coverage must be what is rated: a
  person's tone ("the Governor struck a conciliatory tone"), a result ("reported positive results"), a test,
  a country's neutrality and lab or audit reports survive. Blind labelling of the 300 held-out cuts: 299 were
  ratings. About 1 cut in 8 also carried a second fact, which goes with it. Each cut logs `lens_brief_tone_cut`.
- The `lens-brief` and `event-analysis` prompt fallbacks ask where the reports differ on facts, never how the
  coverage sounds. **Live only after republishing to Langfuse:**
  `uv run python evals/sync_prompts.py lens-brief event-analysis`.
- `tools/repair_tone_briefs.py`: a dry run lists every stored sentence and point it would cut (TSV) and counts
  them; `--apply` journals the old briefs and writes only records unchanged since they were read. Nothing is
  repaired until the founder runs it. The landing's own tone filter (`usableBrief`) stays until then.

## [0.0.140.2] - 2026-12-04

### Changed — npm workspaces at the repo root; `packages/*` can be imported by the web (no reader-facing change)
- A root `package.json` declares the workspaces `web` and `packages/*`, with **one lockfile at the root**
  (`web/package-lock.json` is gone; the 674 locked packages kept their versions). `web/` did not move.
- **`packages/core`** (`@prism/core`) is the first package: the coverage counting ("k outlets", "k of n
  monitored outlets", the split by kind of outlet), moved from `web/src/lib/coverage.ts` with its tests.
  The old path re-exports it, so no import changed. It ships TypeScript source; Next compiles it
  (`transpilePackages`) and traces files from the repo root (`outputFileTracingRoot`).
- CI installs with `npm ci --workspace web --include-workspace-root` and runs `npm test` from the root
  (the web's suite and every package's); `make web` and `make check` do the same. The production deploy's
  "web unchanged" check also watches `packages/` and the root package files.
- `scripts/workspace_setup.sh` installs from the root; a workspace set up earlier can delete its stale
  `web/node_modules`.
- The client bundle is unchanged: 3,020,800 → 3,020,585 bytes of JS.

## [0.0.140.1] - 2026-12-04

### Fixed — IndexNow announces a story, not only its records
- The hourly IndexNow ping (`common/indexnow.py`) never sent a story page: it tested a module constant that
  is the status of the retired Leiden grouping, so the judge-built stories that have been served since
  2026-10-02 were left out. It now sends a story in the hour it gains a record or absorbs another story,
  and only when the story's page asks to be indexed: judge-built, two or more developments, two or more
  outlets, counted with the page's own counts (`common/stories.story_indexable`).
- The worker logs `indexnow_changed` with the number of records and stories in each run.
- Not changed: record announcements, the sitemaps, the page's robots rule.

## [0.0.140.0] - 2026-12-04

### Fixed — share cards draw Indian scripts and Urdu correctly; the record's card says who reported it
- **The card renderer shapes text.** Share images (the link preview WhatsApp shows, and the 4:5 and 9:16
  shapes) are now drawn by Takumi (`takumi-js`, a Rust renderer with the `next/og` interface) instead of the
  Satori that Next 15 bundles. The old one did no text shaping: Hindi, Kannada, Tamil and Bengali came out
  with unformed conjuncts and misplaced vowel signs, and an Urdu card failed outright. Measured on the same
  text before choosing: the bundled renderer (broken), Satori 0.64 with HarfBuzz (Indic shaped but lines ran
  past their box; Urdu lost its dots), Takumi (all five right). Every existing card was drawn through both
  renderers side by side and matches.
- **Urdu is set in Noto Nastaliq Urdu, right to left**, with numbers and Latin names in reading order; the
  reading voice is Noto Naskh Arabic. A card loads the faces for every script its words use, not only the first.
- **Each script gets the size and line height it needs**: Indian-script headlines at 1.35, Urdu at 2.2 and
  smaller, sizes stepped by how wide the script sets. A long headline or quote is cut at a word, never inside
  a letter cluster, and never reaches the coverage bar; an unbroken token wraps.
- **The record's card (D-18)** prints the story it belongs to, the headline as the page prints it, the page's
  own byline ("Headline by Prism · from n reports", or the outlet's), the coverage bar with its counts, and
  **"Reported by k outlets in l languages"**. The status pill, the subject and time line and the "of n
  monitored" denominator left this card. Its count, legend, story line and byline are larger, to be read at
  the width a chat app shows the card.
- **The quote card names the language the article printed in, in its own script** (हिंदी, ಕನ್ನಡ, اردو; English
  stays "English").
- A path longer than 28 characters (a record's id) is left off every card shape; the lockup is the address.
- If Takumi cannot draw a card, the old renderer draws it and the image is sent `no-store`, so a poor card is
  never kept. Cards keep the cache lifetime they had.
- `next.config.ts`: `@takumi-rs/core` is a server-external package (a native addon).

### Known
- Checked on a production build against the live read API, not yet on Vercel: a preview deploy of `dev`
  fails for an unrelated reason (the middleware's Edge function, task T-055-b). The real-phone WhatsApp check
  of the five scripts waits for the next release.

## [0.0.139.1] - 2026-12-04

### Added — the three design directions drawn: Today and a component sheet each (static pages; no reader-facing change)
- `docs/design/v3/directions/a|b|c/`: `tokens.css`, `ui.js`, `today.html` and `components.html` for
  **A · Space**, **B · Surface** and **C · Line**. Self-contained pages that open from a file: no build, no
  framework, nothing from `web/`. Each renders the same real records of 2026-12-04 through the shared
  library, so the three show identical content and differ only in look. `today.html` takes `theme`, `lang`
  (`en`, `hi`, `kn`, `ur`), `photo=1`, `stress=1` (worst-case content, labelled as test content) and
  `state=loading|empty|error`; the sheet draws every component README §4 lists in Latin, Devanagari,
  Kannada and Urdu.
- A link or a photograph address from the data is drawn only when it is `http(s)`; every string from the
  data is escaped; a page that cannot load a face says so at its foot.

### Changed — what eleven cold readings of the three Today pages decided
- **README ruling 11.** Readers given only the three Today screenshots at 390 px found the three different
  in kind in English every time, and B apart from both. A and C read as cousins in Hindi, so **A was
  redrawn at a scale where space and size separate**: headlines 28 and 34 at a phone's width (34 and 44
  on a desktop), 64 to 96 px between edition items, the item's position as a large light figure, and
  Indian scripts at the Latin sizes. **C's headline in the Indian scripts is weight 500**, not 600.
  The likeness in Hindi is not cured — bold Devanagari sans and serif read alike — and is carried to the
  next phase, which tests a paper for C that reads as paper.
- **Urdu headlines are weight 400 in A and C:** at 600 and 700 Noto Nastaliq Urdu broke a word's joins.
- One real story the search found is quiet by spec 06's rule (68 days without a development), so the
  component sheets draw "gone quiet" on it, with the days counted from the data.
- A ` · ` between two facts is drawn only when both are on one line.

## [0.0.139.0] - 2026-12-04

### Fixed — twelve things a first-time reader met in the first minute (found on production 2026-11-24)
- **Search finds words in any order.** "earthquake Nepal" found nothing while the day's lead was "Magnitude
  5.3 earthquake strikes Nepal's Koshi province": the query was matched as one phrase. Every word must now be
  in the headline, the summary or a name in the story's cast (up to six words; a repeated word and a single
  letter are ignored, a digit is kept). Order: the phrase in the headline, the phrase in the summary or cast,
  every word in the headline, then the newest. A one-word search orders exactly as before. A search of
  spaces returns nothing instead of the 30 newest records.
- **A record opens on its headline on a phone.** The photographs were lifted above the headline, which
  started at 487 px on a 390 px screen; it starts at 161 px. Headline, summary and counts come first, then
  the photographs.
- **A tablet reads a 640 px column.** The reading width applied only from 1024 px, so a 768 px screen read
  720 px lines; the column is 640 px and centred below 1024.
- **The "Has a professional read" switch no longer covers the subject chips.** Below 1280 px it has its own
  row. A row of chips that scrolls sideways fades at its right edge.
- **Indian-language and Urdu text.** Quotes in Indian scripts and Urdu are upright (those typefaces have no
  italic and the browser was slanting them). Headlines in Indian scripts get a line height of 1.35; Urdu gets
  1.8 on headlines and 2 on running text. Urdu runs right to left (`dir="auto"` beside `lang`). A headline's
  language comes from the API when it says, else from its script, judged by the majority of its letters.
- **Tapping Today goes to the top.** A list's scroll position is restored only when the reader comes back
  through history; a link, a typed address or a reload starts at the top.
- **The grey bar is gone from story rows.** It was the same length and colour on every row and counted
  nothing. The printed counts stay.
- **The landing and "How Prism works" no longer show a brief that describes the tone of coverage.** Both
  pages print a live record's Reader brief, and one said outlets were "uniformly positive and neutral in
  tone" beside the promise that Prism rates no report's tone. Each page now passes over such a brief. The
  brief itself is still written and still shown on its record's page: stopping it at the source is a
  separate task.
- **The header search field shows the focus ring.**
- **A line at the top while the next page loads**, when it takes longer than 150 ms; and rows dim while
  pressed.
- **"How to read this"**, one line on Today and on a record, opens to say what the round marks, the bar and
  the language codes are. It existed only in the right-hand column of the subject pages on a desktop.

## [0.0.138.2] - 2026-12-04

### Added — three design directions, defined before anything is drawn (documents only; no reader-facing change)
- `docs/design/v3/directions/README.md`: the brief and the screen contract for the three directions the
  founder will choose between. They differ in what separates one thing from the next: **A · Space** (a
  clean slate: one sans per script, no accent hue, no line on a reading surface), **B · Surface** (each
  thing a reader can open is a lighter sheet on a cool ground; serif headlines) and **C · Line** (today's
  identity with everything the audit condemned removed). The file fixes what must be identical across them:
  what each of the four screens and the component sheet contains, the page parameters, the shot list, how
  they are scored, and ten rulings from a cold review of the pages.
- `a/system.md`, `b/system.md`, `c/system.md`: each direction on one page in the same fifteen sections —
  palette for light and dark with computed contrast, typefaces per script with file sizes, the type scale,
  the kinds of line and what each means, how a count and a state are shown, navigation at each width,
  motion, tokens, risks. Fonts for a Hindi reader: A 135 KB, B 302 KB, C 511 KB.
- `shared/data.js`: real records pulled from the public API on 2026-12-04 at 14:21 IST (six edition items,
  fourteen more of the day, two records in full, one with a Markets reading, ten running stories, one
  story in full, one search), unedited. `shared/lib.js`: every sentence the behaviour specs give, once, in
  English and in draft Hindi, Kannada and Urdu, with the specs' plurals, times and headline states;
  `node docs/design/v3/directions/shared/lib.js` runs its checks. `shared/icons.js`: one set of twelve
  icons for all three. `font-facts.md`: measured sizes and licences of the candidate typefaces.
- Nothing is recommended yet. The screens are built next, then measured and read cold; the comparison
  board and the recommendation come last (decision D-24).

## [0.0.138.1] - 2026-12-04

### Changed — the documents describe the system that runs
- `docs/ARCHITECTURE.md` is rewritten. It says what runs today, lists what is retired but still in the
  code, and then gives the target architecture with the programme task that builds each missing part.
  Nothing planned is described as built.
- `docs/STORIES.md` is new: how a record joins a story, running stories, the refresh and merge passes,
  breaking, where membership is stored and which routes serve it. It replaces two design documents for
  the Leiden story layer, which has not been served since 2026-10-02.
- The Leiden sections of `docs/PIPELINE.md`, `docs/DB-SCHEMA.md` and `docs/ML-EVALUATION.md` are marked
  retired and kept. The live story loops and the `story_events` and `story_verdicts` tables are added.
- `docs/API.md` has the story page's paging (`limit`, `/developments`) from 0.0.138.0.
- `docs/README.md` names one source of truth for each topic.

### Moved — nothing deleted, nothing rewritten
- To `docs/archive/`: `BLUEPRINT.md`, `todos.md`, the July 2026 product documents, `ROADMAP`,
  `FEATURES`, `STORYLINE-DESIGN`, `STORY-GRAPH`, `desktop-design-brief`, `PLAN-LAUNCH`,
  `REBUILD-ISSUES`, and seven finished plans from `.claude/plans/`. `docs/archive/README.md` says what
  each was and what to read instead.
- To `tools/archive/`: twelve finished backfills, decided bake-offs and measurements of what was
  replaced. Run one as `python -m tools.archive.<name>`. The other tools the audit listed stay in
  `tools/`, because live code, a test or a `make` target still needs them or because they are not
  finished; `tools/archive/README.md` lists each with what holds it.

### For developers
- Comments, docstrings and links that named a moved file now give its new path (about twenty files
  outside `docs/` and `tools/`; no behaviour changes). Migrations and the changelog's older entries
  are history and keep the old paths. `tools/archive/unstamp_foreign_events.py` no longer runs when
  imported.
- Found while writing `STORIES.md`, not fixed here: `common/indexnow.py` never announces a story,
  because it tests a module constant that is `provisional` rather than the story's own status.

## [0.0.138.0] - 2026-12-04

### Changed — a long story opens on its latest development, one page at a time
- A story's page (`/trending/{slug}`) used to print every development it had, oldest first. The largest
  story in production (5,690 developments, measured 2026-11-24) was 7.57 MB of HTML and 587,525 px tall on
  a phone, with its latest record at the very bottom. The page now opens with where the story stands
  (days running, developments, outlets, languages, each opening what it counts), then its latest
  development and whose headline that is, then the 30 newest developments. **Older developments** loads
  the next 30. On a seeded local copy of that story the page is 119 KB of HTML and about 3,200 px tall.
- The kinds of development (The event, Investigation, Response…) are counted over the whole story and
  each one is fetched from the API when chosen, instead of filtering rows already on the page.
- On a phone, **Who reported it** opens from the outlets and languages figures: the outlets, grouped by
  language, with the split by kind of outlet in words. It used to sit at the foot of the page.
- A story that has had nothing new for seven days says so (`Nothing new in 10 days.`, `Last development`);
  a story from one outlet says `One source so far`. A verified story no longer carries a "Verified" pill
  or a sentence about checking: only a provisional grouping is marked.
- The record page's story section and the share card read the same whole-story counts; a share card
  draws its route only when it has every development's date.

### Fixed — the Stories list and a story's page print the same days and outlets
- The list counted days on the pipeline's clock and the page on the reports' clock (53 against 63 days
  on one story), and the page printed 31 outlets beside "Who reported it · 47". One function,
  `story_counts`, now feeds the list, the page's header, its outlet list and each record's counts: days
  from the first report to the latest, outlets as distinct mastheads. A test asserts list and page agree.
  A story whose only reports come from two feeds of one publisher is now one outlet, so it asks not to
  be indexed.
- A headline is credited to the outlet whose report carries exactly that headline, or to nobody.

### For developers
- `GET /api/v1/trending/{slug}?limit=` returns the header (`counts`, `facets`, `latest`, `first`,
  `outlets` with one entry per masthead and language) and the first page, newest first, with
  `next_before`. `GET /api/v1/trending/{slug}/developments?limit=&before=&facet=` returns further pages
  and nothing else; a malformed cursor or an unknown facet is a 422. Both are cached for 60 s.
- The web tolerates the earlier response shape (`fetchTrendingStory` derives `counts` when the API sends
  none), so the web and the API may deploy in either order. Remove that once this is in production.
- `web/src/components/reading/boundary.test.ts`: a server component may render what a `"use client"`
  module exports but not call it. Neither the build nor a jsdom render catches that; a production build
  of this change did.

## [0.0.137.7] - 2026-12-04

### Changed — the admin's visit numbers count readers; automated traffic is counted apart
- A page view, an arrival and a visitor-day now count only for a browser that sent both the arrival and
  a view of a page that IST day from one address. A scraper that changes address on every request never
  does, and that pattern was most of what the dashboard had been showing as page views.
- Everything else a browser sends as a view is counted separately, as "Page views (automated)", split by
  why: a declared crawler (these were dropped uncounted before); Chrome on Windows or macOS more than a
  year old (the last build an old Windows or macOS can run is exempt, and so is every phone, Chromebook
  and television); a view with no arrival from the same address and browser; and more than 20 arrivals
  with no referrer from one browser in a day, which also moves what that browser was counted for earlier
  that day.
- The counts before this release are unchanged and still include automated traffic; each note on
  `/admin` says from which day a figure counts readers only. The weekly CSV gains an `automated_views`
  column; its `page_views`, `visitor_days` and `arrivals` mean readers from this release on.
- A tab left open overnight sends its arrival again on the new day, and a story opened in a new tab from
  Prism's own pages says so; both are listed under "tab" in where visits came from, not under "direct".
- Known limits, to be sized by a hand count after the promote: a reader whose address changes inside one
  tab (wifi to mobile data) has the later views counted as automated until a new tab or a new day; a
  scraper on a current browser that keeps one address per page load still counts as a reader.

### Changed — the landing is served from the cache
- `/` no longer runs a function on every hit. The returning reader's redirect to `/feed` moved into
  middleware (it runs for `/` only), so the landing is prerendered and refreshed every 60 s, like
  `/about`. Its "from ₹…" price is read on that clock; `/plus` and checkout still read the live price.
- The wordmark no longer prefetches `/`: a reader who had just reached the chart could be shown the
  cached landing for five minutes.
- Entity pages stay rendered per request, by measurement: in six hours of production logs (2026-11-24)
  19,409 renders hit 18,286 different pages and 47 were fetched again within five minutes, so caching
  them would add a paid write to about 99 of every 100 renders. The page's unused `revalidate` is gone
  and the build now fails if the page becomes cached without that measurement being redone. Paging
  (`?page=`), addresses and canonicals are unchanged.
- Share images were checked on production and are cached (a year for link previews, ten minutes for
  the Instagram shapes); nothing changed.

### Changed — the daily ceiling on Ask spend is $5, down from $25
- Anonymous Ask closes for the day at 80% of the ceiling and free Ask at 100%; Plus continues. At the
  estimated cost of a free answer that is 8,000 and 10,000 answers a day.

## [0.0.137.6] - 2026-11-25

### Added — the pipeline's timings on `/admin/pipeline` (founders)
- The founder page now shows how long the slow parts take, per day: the wait for and hold of the match
  lock, each Jev call (event verify, story verify, escalation, story assign, entity variant) and how far
  past due the analysis queue runs, as a count with a p50, p95 and mean. It also shows the analysis queue
  now and articles per hour per stage over the last 24 hours. Nothing was measured before, so the
  throughput figures in the audit were estimates; these are the first recorded ones.
- Counters sit beside them: Jev timeouts and errors, extractions paid for twice (`extract.rebill`, with
  `extract.reattempt` as the upper bound: attempts that never returned are counted there),
  statements cancelled by the new timeout, and dead letters by topic and cause.
- `GET /api/v1/admin/pipeline?days=7` serves it. Each part comes back `null` when it cannot be read, so
  one unreadable store does not blank the page. Percentiles are the upper bound of a bucket; the mean is
  exact. Details in `docs/PIPELINE.md` §2.

### Changed — the worker cannot run an unbounded query; recovery stops re-sending queued work
- Every worker statement now stops after 120 s (`PRISM_WORKER_STATEMENT_TIMEOUT`, `0` turns it off, a unit
  is required). The periodic passes (trending, story merge, partition, veto) get 600 s. Waiting for an
  advisory lock is exempt, because a repair tool can hold one for minutes. A message whose statement is
  cancelled stays pending and is retried; the third timeout of the same entry dead-letters it with cause
  `statement_timeout`, which feeds the existing give-up-after-three rule and its founder email.
- Migrations run with a 5 s lock timeout (`PRISM_MIGRATION_LOCK_TIMEOUT`), so one that cannot get its lock
  fails the deploy instead of queueing every reader behind it. `CREATE INDEX CONCURRENTLY` switches the
  timeout off around the build; the rule is in `db/README.md`.
- `requeue_stalled` no longer republishes an item whose message is still unacked in its stage's stream; it
  was waiting its turn, and a second copy in the queue is how one extraction gets paid for twice. If Redis
  cannot answer, it requeues as before.
- A hung handler's message is released after 30 minutes: the heartbeat stops renewing it, so another slot
  can reclaim it.
- `/healthz` runs its freshness query at most once a minute per window, a failed answer included, and the
  answer carries `as_of`.

### For developers
- A missing Redis now fails the strict test run (`make test-db`, `make check`) instead of skipping.
- `tests/test_spend.py`'s store test runs in the full suite.

Nothing a reader sees changes and no flag default changes. The worker timeout is the change most able to
surprise in production; `PRISM_WORKER_STATEMENT_TIMEOUT=0` on the worker switches it off.

## [0.0.137.5] - 2026-11-25

### Added — the design audit the redesign starts from (documents only; no reader-facing change)
- `docs/design/v3/00-audit.md`: a verdict on the interface as it is on the live site, and the brief the
  three design directions are drawn from. It holds the measured baseline for the first screen of Today, a
  record, a running story and search (Today: 39 pieces of text, 18 type styles, 20 controls, the first
  headline 65% down); the ten worst problems, each with a screenshot; a verdict of keep, simplify, merge
  or remove on 26 recurring devices, each with a reference; what works and must survive; the limits and
  scores every direction is checked against; the words a newcomer must learn and their plain
  replacements; and the accessibility constraints, each marked as WCAG's or the house's.
- The evidence beside it, so the numbers can be re-run: `audit-data/` (the two measuring scripts and their
  output, the capture log, a census of words and line devices in the code, five independent critiques made
  from screenshots alone) and `audit-shots/` (the 18 screenshots the audit cites).
- Found on the way: no hatching is drawn on any page measured and no dashed line is on the first screen of
  Today, a record or a story; the clutter there is repetition, small grey text and controls. In the code
  the dashed line carries twelve meanings.

## [0.0.137.4] - 2026-11-25

### Changed — every `make` test target starts from an empty test database (developer tooling)
- `make test` and `make test-db` now drop, recreate and migrate the test database first, through the
  same `fresh-test-db` target `make check` uses. The suite leaves 165 events a run, and on about the
  fourth run against one database a feed test could not find the rows it had seeded; five runs in a
  row are now green (1,435 passed each). The single-head check runs before anything is dropped.
- Comments in six test files and two messages in `tools/load_fixtures.py` still described the time
  before a test database existed; they are corrected.

## [0.0.137.3] - 2026-11-25

### Added — behaviour specs for six surfaces not yet built (documents only; no reader-facing change)
- `docs/design/specs/`: what each new surface does and says — the edition and its end block, Follow and
  Following, the notification explanation and settings, the language step, navigation at each size class,
  and the story page's "Where it stands" header. Each gives its purpose, its content in order, every state,
  the exact copy, its rules and what it needs from the API. None says how anything looks: the design system
  is being redesigned from scratch, and these are what the new screens are drawn from.
- Decided in them: the edition's read marks stay on the device; what a reader has read of a followed story
  is kept only if they agree; following is free for five stories and nothing is unfollowed for a reader who
  ends up over; notifications are only ever turned on by the reader's own press; a skipped language step
  reads in the interface language alone; the same five destinations in one order at every width.

## [0.0.137.2] - 2026-11-25

### Added — a workspace sets itself up, on its own data (developer tooling; no reader-facing change)
- `bash scripts/workspace_setup.sh` takes a fresh worktree to a green `make check` in one step: the
  shared Postgres, a Redis container of its own, the venv on Python 3.13, `web/node_modules`, two
  databases named after the checkout (`prism_<workspace>`, `prism_<workspace>_test`), migrations, and
  a `.env` that points at them and carries no model or X key. `scripts/workspace_archive.sh` removes
  what it made. Two checkouts ran the whole gate at the same time: 1,429 backend tests and 1,077 web
  tests passed in each, and each wrote only to its own test database.
- The backend tests run on `TEST_DATABASE_URL` and refuse (exit 2) any database whose name does not
  end in `_test`. A local host used to be enough, which is how the shared dev database filled with
  test rows. `make check` refuses the same way before its migration round-trip, and starts from an
  empty test database: the suite leaves 165 events a run, and by the fourth run on one database a
  feed test could no longer find the rows it had seeded.
- CI fails when alembic has more than one head; its database is now `prism_test`.

### Fixed
- `.env.example`: seven empty keys followed by a comment (`KEY=   # note`) were read by python-dotenv
  as the comment's text, so a copied file failed six billing tests on an "ISO date". They are `KEY=""`.
- `make seed` loads into the database `.env` names instead of always the shared `prism`.

## [0.0.137.1] - 2026-11-02

### Fixed — Today's lead block on a desk
- With "Developing over days" in the right column, the column outgrew the lead and stretched the
  lead card into a blank gap above its footer; the columns now align to the top. A developing
  story's status pill hugs its words instead of running the card's width as a black bar.

## [0.0.137.0] - 2026-11-02

### Changed — Today is one page of sections, every record once
- Today printed its five most-reported records twice: a card rail at the top, then the same five
  at the head of the list. On a desk the subject rail and the right column ended after one
  screen, leaving 8,000px of empty sides beside a two-column stream of sixty cards.
- Now (patterns from Mobbin: the NYT homepage and Perplexity Discover for the desk, Bloomberg's
  and Yahoo News's Top News for the phone, Apple News's sections):
  - the lead beside "Most reported today", the next four ranked with their coverage and a small
    credited photo, and "Developing over days" under them (each story by its own name);
  - then the reader's state when they have set one, India by subject in the nav's order, and
    the world last: six records each, "k of n" and the subject's page for the rest;
  - the subject chips run across the top with the day strip; the professional-read toggle sits
    at the end of that row; the scope pills stay on the subject pages, where they still filter.
- Each record appears once (0 repeated links, from 5). The page is about half as long: 7,844px
  on a phone (from 14,334), 4,289px on a desk (from 9,312).
- The day strip takes "today" from the archive it lists, so just after midnight IST it does not
  call the day before yesterday "yesterday". A Search test that read the clock is pinned.

## [0.0.136.0] - 2026-11-02

### Added — yesterday's record and every day before it, one tap from Today
- There was no way from Today to yesterday: the day pages and the archive existed, linked only
  from the desktop footer, which a phone never shows. A day strip now sits under Today's heading
  and on every day page: Today, Yesterday, then dated days, each with its count of records from
  two or more outlets, ending in "All days →". A day Prism was not reading is listed but not
  linked, and has no count. On a day page every day is dated, because a settled day's page is
  cached for a week and a word like "yesterday" would go stale inside it. Today's list now ends
  with "Yesterday's record →". (Pattern: Peacock's day strip, Mobbin.)
- The archive is a calendar, one month per section: each read day is a link with its count;
  a day Prism was not reading is hatched; a day read in part or not complete is dashed, and
  says so to a screen reader. (Pattern: Instagram's archive calendar, Mobbin.)
- Search, before a query: the five records most reported today, and the day strip.
  (Pattern: LinkedIn's and Binance's search, Mobbin.)
- Actor pages reach every record: "Older records →" pages through them 30 at a time
  (`/entity/<slug>?page=N`, API `offset`), where before the page printed "4630 stories · the
  latest 30" and stopped. Each page is its own canonical address; a page past the end is a 404;
  the quotes stay on page one.

## [0.0.135.1] - 2026-11-02

### Changed — a record's search snippet leads with its coverage count
- Search Console, three months: 83% of impressions at positions 3–10 at about 2% CTR, a Prism
  record listed beside the outlets' own articles. What a record adds is the count across them,
  so its meta description now starts with it, in the page's own words: "13 outlets · 6
  languages. US President Donald Trump has dismissed…". The counts are the page's
  (`coverageText`), never a number the page does not print. To judge after four weeks: CTR at
  positions 3–10 in Search Console; revert `eventDescription` in `web/src/lib/seo.ts` if it fell.

## [0.0.135.0] - 2026-11-02

### Fixed — an outage told Google that live pages were gone
- Search Console listed twelve records as "Not found (404)". All twelve were live, and all were
  last crawled during the October database outages. The record, quote, story, actor and subject
  pages read any failed API call as "no such page", so a 500 from the API went out as a 404. A
  state page served itself as noindex instead. Only an API 404 means missing now (`NotFound`,
  `unlessMissing` in `web/src/lib/api.ts`). Any other failure throws, Next answers 5xx, and
  Google comes back later.
- Every API response says `X-Robots-Tag: noindex`. The API is data for the web app, and Search
  Console had `api.readprism.news/` in its 404 list.

### Changed — the records sitemap is an index of one file per month
- records-sitemap.xml was one file, capped at the protocol's 50,000 URLs. It listed 19,045
  records and October alone added 15,257, so within about two months the oldest would have
  fallen out without a word. It is now an index at the same address (the one submitted to
  Search Console), pointing to records-sitemap/<YYYY-MM>.xml, one month each by when Prism first
  saw the record. Search Console then reports indexing per month.

## [0.0.134.0] - 2026-11-02

### Changed — an actor page asks to be indexed only when it lists records that are indexed
- Search Console, 2026-11-02: 5,240 pages indexed and 7,953 discovered but never crawled. Every
  page in the sitemaps passed the technical checks (1,557 of 1,561 sampled), so the gap is how
  many pages Google thinks are worth its time. 11,120 of the 27,824 actor pages that asked to be
  indexed listed fewer than two records that are indexed themselves: a page of one-outlet
  rewrites, which Google already has from the outlet.
- The floor is still four records, now counted among the records two or more outlets reported,
  the record's own rule (`common/outlets.record_indexable`, and its SQL twin
  `record_indexable_sql`, held to the same answers by a test). Indexable actor pages: 27,824 to
  9,200. The page, the cast chips that link to it (nofollow below the floor) and the actors
  sitemap read the one rule. Every page still lists every record.

### Fixed — a story and its lead record had the same title
- A story is labelled with its lead record's headline, and its page was titled with the label
  alone, so the two competed for one title: all 25 duplicate titles in the crawl. A story's
  page is now titled "<label>: the story so far". The share card keeps the label.
- llms.txt described every story as a provisional grouping. Stories now say Verified or
  Provisional grouping, and the file says what each means, in the words the page uses.

## [0.0.133.3] - 2026-11-02

### Fixed — Vercel was rendering a story's complaint forms for crawlers
- Every story links to four complaint forms, `/grievance?kind=…&record=<the story>`, each a new
  address that renders on the server. Claude-SearchBot followed all four as pages, and browsers
  prefetched them: on 2026-11-02 they were 33% of Vercel's server renders, 79% of them
  Claude-SearchBot. robots.txt now closes `/grievance?` and the links are `nofollow` and never
  prefetched. `/grievance` itself, the IT Rules page, stays open.
- robots.txt refuses AhrefsBot and SE Ranking's crawler (14% of renders). They sell a backlink
  index to other sites' marketers and never send a reader. It also refuses Reflectionbot (2%),
  an AI lab's crawler with no answer product that cites. Search engines and the citing answer
  engines (OAI-SearchBot, Claude-SearchBot, PerplexityBot) stay open on every record.

## [0.0.133.2] - 2026-10-16

### Fixed — /trending and big story pages took 10 seconds
- A story's photos are picked from every picture its records carry: repeats and near-identical
  pictures dropped, one per publisher first, at most 8. The near-identical check compared every
  picture with every one already kept, across the whole story, before taking the first 8. On the
  3,699-record election story that was 17.7 million comparisons and about 10 seconds. Every
  /trending request paid it, because that story is on the list. The pick now stops once its 8
  can no longer change. The same photos are picked: checked on the 40 largest live stories, and
  by a test against the full scan on random stories. /trending on 40 stories: 15.5s to 2.3s.

## [0.0.133.1] - 2026-10-16

### Fixed — the API went down when a big story was opened
- A story's "related stories" query cast link ids to text (so the link indexes went unused) and
  probed every story, 40k of them and nearly all dormant, with jsonb `?` once per link. Since the
  merge pass (0.0.132.1) a story can have 3,699 records. On that story the query ran for over an
  hour, each visit started another copy, and 15 copies held the database's shared memory until
  every other query failed with "No space left on device". Pages read "Prism API not reachable".
  Links now compare as uuid and join only the active stories' records: 1.6s on that story where
  it never finished before, 0.2s instead of 4–8s on the next largest. The results are the same.
- Every API request now runs under a 30s statement timeout, so a slow query fails its one request
  instead of outliving it. The worker does not use the API's sessions and is unaffected.

## [0.0.133.0] - 2026-10-05

### Changed — breaking means something happened (shadow)
- Outlet counts could not tell a sudden happening from a widely carried statement: in three days
  of shadow, 4 of 11 firings were a speech, a pledge, a campaign launch and a party's candidate
  list. Each record that crosses the counts is now asked once whether it reports a sudden happening
  (a death, an accident, an attack, an arrest, a court order, an official finding, a result) rather
  than a statement, promise, launch or routine change, and breaks at 0.6 or more. On 18 labelled
  candidates from two weeks, every happening read 0.83 or more and five of the six statements 0.31
  or less. The reading is kept, so no candidate is asked twice; one the judge could not read is
  asked again on the next pass. Breaking stays in shadow.

## [0.0.132.1] - 2026-10-02

### Fixed — a big story takes all its splinters in one pass
- The merge pass let a story into one merge per pass, either side, to stop chains. A big story
  could therefore absorb one splinter an hour, and the ten-day backlog folded 19 splinters where
  the two-day canary had folded 72. Now a story is absorbed at most once, is never absorbed once
  it takes merges, and nothing joins a story already absorbed. A big story takes any number of
  merges in one pass, since they all point straight at it.

## [0.0.132.0] - 2026-10-02

### Added — a founder pins a story to the head of /trending
- /admin/stories lists what /trending leads with: the pinned and running stories, then the list in
  its own order, and a search over every served story by headline. A founder pins a story for
  1–30 days: it heads /trending, ahead of the running stories, and stays listed while the pin
  holds even if it has gone quiet. Unpinning returns it to the list's own order. Each pin and
  unpin is recorded against the founder in the audit log, and the row says "Pinned" first.

## [0.0.131.0] - 2026-10-02

### Changed — running stories keep their records; big stories are found by their centre
- A running story (a war, a tournament, written with a scope line) now takes a record the judge
  reads at 0.60 or more, instead of 0.70. The judge reads a scope line lower than a founding report:
  of 105 running-story judgements between 0.45 and 0.90, 101 belonged, and none of the ~20 between
  0.55 and 0.70 was wrong. "Women's hockey team celebrates Asian Games gold" (0.65) and "Yathindra
  demands cancellation of SIR" (0.66) had been founding stories of their own. When a running story
  and another story both pass, the running story takes the record.
- Every new record is also judged against the two big stories (20 records or more, or running)
  whose centre, the mean of their reports, is nearest. For Iran-war records the story had missed,
  the story was among the nearest three by centre 73% of the time against 52% by nearest report
  (Ukraine: 100% against 38%). The judge still decides.

### Added — the story merge pass (`PRISM_STORY_MERGE`, off | shadow | live)
- Hourly, a story the judge has tied to a bigger one is absorbed into it when its founding report
  and its latest report each read as part of it at the join floor plus 0.15. The tie can be a record
  it passed for both, or a founding report that scored 0.5 or more against the other. A running
  story is never absorbed. Merges are judged without holding up assignment, then applied briefly
  under its lock. Prototype on production (1,563 pairs): at the floor plus 0.10, 35 of 40 read
  right; the five doubtful merges all scored under plus 0.15, where 18 of 18 read right.
  `tools/merge_stories` runs the backlog (`--centroid` also pairs each small story with the
  nearest big story).

## [0.0.130.0] - 2026-10-02

### Added — stories go live (behind `PRISM_STORIES=live`)
- With the flag live, the stories the judge built are what /trending lists and what every story
  page and record page shows. A story is listed while it has two or more records from two or
  more outlets and its newest record was first reported in the last day. A running story (a war,
  a tournament, written with a scope line) is listed for three days after its latest record and
  leads the list. How hot a story is now counts outlets by their own publication time, so a
  backlog read today cannot make a two-day-old story look new.
- A judge-built story is served as verified. On a record's page it prints its developments by
  day with their kinds and this record marked; until now a verified story with no branch tree
  printed nothing there. A story link opens the story's page. A story is indexed only with two
  or more developments from two or more outlets.
- `tools/stories_live` turns them on in one transaction. It lists every story's records,
  refreshes their counts and labels, and redirects each old trending story to the new story
  holding at least half its records, so old links keep working. Without `--apply` it rolls
  back after printing what it did. `--revert` puts everything back.
- Live, the old trending pass rests, and so do its partition and the hourly LLM veto over it.
  Old trending stories that redirect nowhere leave the list (still resolvable), since nothing
  refreshes them any more. A Plus reader's story-wide question reads the judge-built story
  instead of the resting partition.
- A record's page names its story only when the story holds two or more records: a story of
  one is the record itself. The sitemap offers a story only when its page may be indexed.

### Changed — the established story wins
- When the judge passes a record for more than one story, it joins the one with the most
  records, then the oldest. A splinter scoring a hair higher had been taking records from the
  main story: two of the three Flydubai records outside it on 2 October (0.87 for the main story,
  0.89 for a splinter). The other passing stories stay on file for the merge pass.

## [0.0.129.1] - 2026-10-02

### Fixed — the trending pass keeps to its own stories
- The trending pass read every story, the persistent ones included. A shadow story anchored
  on the same record as a trending community was taken for it: six were made live on
  /trending with the community's records and 107 were merged into trending stories. Its
  pairwise pass also ran over all ~13,000 persistent stories and held the worker for about
  two minutes every ten. It now reads and sweeps only the stories it made.

## [0.0.129.0] - 2026-10-02

### Added — the kinds of development in a story
- Every development on a story page now carries what kind it is within the story, from the
  judge's fixed list (the event, investigation, response, diplomacy, people, reactions,
  politics, impact, explainers), and the list opens with counted chips that narrow it to one
  kind: on the Flydubai story, the event 13 · investigation 12 · response 9 · people 19 ·
  reactions 42 · politics 7. The chips appear only once a story's records carry two kinds or
  more, which happens as records join persistent stories.

## [0.0.128.0] - 2026-10-01

### Added — what is breaking (shadow)
- A record first reported in the last three hours is marked breaking when at least six
  outlets report it within two hours of the first report, in at least two languages, unless
  it was anticipated (its story already had three or more outlets in the 1–72 hours before:
  a medal, a match result). Each outlet counts once, at its first article's own publication
  time. Calibrated on 16 days of production arrivals: about 1.6 a day (an actor's death, a
  suicide bombing, the Pune drowning, a Supreme Court order). Stored on the record with the
  counts the front page will print; `PRISM_BREAKING` off | shadow | live, nothing shown yet.

## [0.0.127.0] - 2026-10-01

### Changed — the second reading asks in both orders
- The band's second reading now asks the verifier which of three the two reports are (the
  same happening, a later development, or different), once with the new report first and
  once with the record first, and attaches only when both say "same" at 0.80 or more. On the
  147 decided labelled pairs this takes 62% of the band's duplicate records at precision
  0.97, against 49% at 0.98 for two yes/no questions read in one order. Still off by default
  (`PRISM_EVENT_ESCALATE`).

## [0.0.126.0] - 2026-10-01

### Changed — the gist search uses an index
- Every incoming article searched the English gists of the last 14 days for the records it
  might belong to, and nothing indexed them: the index sat on the raw-text vectors the
  matching no longer uses, so the search scanned ~34,000 gists, about a second per article
  inside the one-at-a-time match lock. `articles.gist_embedding` now has an HNSW index, and
  the search (and the story layer's) asks for the nearest 200 in-window articles with
  pgvector's iterative scan, so the 14-day window is applied inside the scan and older
  lookalikes cannot crowd out a record that is in it. On 200 recent production articles the
  new query returned the same top five candidates as the old one 199 times.

## [0.0.125.0] - 2026-10-01

### Added — stories that persist (shadow)
- The story layer was a global partition rebuilt every 15 minutes and kept only while a
  story trended; it cannot hold a story past ~25 records, so the Iran war's 360 records sat
  in 198 groups and the Flydubai attack's 102 in 35. Every new record now joins one story
  at birth: the stories of its nearest earlier records (English gist) and of any record the
  verifier linked it to as a later development are proposed, and one Jev call asks whether
  it is part of each and what kind of development it is (event, investigation, response,
  diplomacy, people, reactions, politics, impact, explainer). Otherwise it founds a story.
  Prototype on 12,941 records: Flydubai 13% → 92% in one story, precision 0.92–0.97.
- Running stories for an ongoing war, dispute or tournament, judged on a one-line scope a
  founder writes: `tools/story_anchor.py` (dry run by default) creates one and absorbs the
  stories its scope covers; they redirect to it.
- `PRISM_STORIES` off | shadow | live (off by default). Shadow writes stories nobody is
  served; `tools/assign_stories.py` places the backlog in first-report order.
- A merged record hands its story place to the survivor; a story founded on it is
  re-anchored.

## [0.0.124.0] - 2026-10-01

### Changed — fewer duplicate records
- One happening reported in different words was still becoming several records: since
  every attach needs the verifier's word, a report it scored 0.65–0.85 against a record
  nobody else proposed founded its own (14% of new records on 1 October; "Iran claims
  seizure of US underwater drone" was four records, the Flydubai pilot's airlift five).
  The best refused candidate above 0.65 is now read a second time on both reports' opening
  text and attaches at 0.80 unless that reading calls it a later development
  (`PRISM_EVENT_ESCALATE`, off by default; shadow first). Measured on 160 blind-labelled
  pairs: 52 attached, one wrong (precision 0.98), half of the band's duplicates; four chat
  models read "same" too liberally (precision 0.76–0.89) at 2–100× the cost.
- Both answers are kept beside the first reading (`event_match_verdicts.lede_noul`,
  `lede_story_noul`).

### Fixed
- A story merged into another could be set active again later in the same trending pass
  (95 were); a merged story now stays dormant and the pass sweeps any left over.

## [0.0.123.0] - 2026-10-01

### Added — one name, one entity
- A person's or organisation's name spelled differently by different outlets was a
  different entity: the Flydubai pilot was fifteen, and stories split by language because
  the matching and the story graph join records on shared entities. Spellings that share a
  consonant skeleton, with evidence that they name one thing (the same record, a verified
  follow-up, or one story), are now judged by the verifier and folded into the commonest
  spelling. Every fold is journalled and can be undone; a pair one article names together
  is never folded.
- At ingest, when an article joins a record (`PRISM_ENTITY_VARIANTS`); for the backlog,
  `tools/entity_variants.py` (production dry run: 1,390 folds of 1,640 pairs judged, $0.015).

## [0.0.122.0] - 2026-10-01

### Changed — a timeline reads in the order things were reported
- A record's time was when Prism processed it. After the restart's backlog, every record of
  the Flydubai cockpit-attack story (articles published from 30 September 07:30 UTC)
  showed 1 October 08:18–12:14, and its timeline read in the order the queue drained.
  Records now carry `first_published_at`: the earliest member article's own publication
  time, inside a week before Prism first saw it and an hour after (RSS dates can be months
  old or in the future), kept on every attach, merge and repair.
- "Earlier and later in this story", the story timeline and the thread linker order by it,
  and every "leads to" link now runs from the record reported first; links stored the other
  way round are turned. A rejected thread link is never shown.
- Search collapses matches that share a story under it: the story's name, "k of n
  records", and the matches in the order first reported. "pilot" had listed 20 sibling
  records of one story, four of them one award.
- `tools/backfill_first_published.py` fills the records that predate the column (dry run
  by default).

## [0.0.121.1] - 2026-10-01

### Fixed — a repaired article no longer comes back on its own copy
- One article ingested from two feeds (The Hindu's national and state feeds, say) sat
  twice in a wrong record. The repair moved one copy and the other pulled it straight
  back by URL: 31 of the first 250 moves on 2026-10-01. Copies of the article now leave
  the record together and follow it wherever it lands; a membership that is a copy of the
  record's own founding article is kept. The pairs already pulled back are picked up
  again by the next run.

## [0.0.121.0] - 2026-10-01

### Changed — a report is judged against the record as it stands
- The verifier read each record only as founded: its first headline and summary. In a
  developing story the founder tells one facet, so later reports of the same happening
  scored 0.70–0.84 against it — one Gujarat award sat in five records. It now also reads up
  to two confirmed members' headlines nearest the incoming report. Only members the
  verifier or an exact rule confirmed are shown, so an old name-swept member cannot pull
  the next report in.
- Measured on the 300 labelled attach pairs: at the 0.65 floor, recall 0.727 → 0.770 at the
  same precision.

### Data — the matching floor is set from labels
- The attach-check batches in `/label` were labelled by a model labeller account (Claude
  Opus 5.5), on founder instruction, blind to the verifier's answers, and stored under its
  own account so they are never mistaken for human labels.
- From them, a record a matching rule proposed now attaches from 0.65
  (`PRISM_PROPOSAL_VERIFY_MIN`): precision 0.975, recall 0.727, against 1.000 and 0.466 at
  0.85.

## [0.0.120.0] - 2026-10-01

### Changed — a match a rule proposed is held to its own floor
- With every match confirmed by the verifier (0.0.118.0, switched on 2026-10-01), one
  floor of 0.85 split stories that belong together: in the first hour, 77 of 335 new
  records had a candidate scored 0.5–0.85, and one Flydubai cockpit attack sat in five
  records. When a matching rule proposed the record and the verifier did not call the
  report a later development, a hand read found the same happening 21/30 at 0.50–0.60,
  24/30 at 0.60–0.70 and 25/30 at 0.70–0.85.
- New setting `PRISM_PROPOSAL_VERIFY_MIN`: a proposed record attaches from that floor
  unless the verifier calls the report a later development (then it founds its own
  record, linked back). A record only the verifier's own search found keeps 0.85.
  Default 0.85, so nothing changes until it is set; the founders' attach labels set it.

## [0.0.119.1] - 2026-10-01

### Fixed — one refused article no longer pauses every model call
- OpenRouter answers 403 when its prompt-injection guardrail or a moderation flag refuses a
  single request; credit is 402. The client read every 403 as the account being out of
  quota and paused all model calls for two minutes. On the restart after the top-up, one
  Hindustan Times headline quoting a judge, "How does your system override law?", matched
  the guardrail's `system_override` pattern; each time it came back, extraction, the gate
  and the verifier stopped for two minutes, and the verifier timed out inside the pause (38
  articles in five minutes founded their own record instead of being checked).
- Now a refused request is that article's alone: it is tried once on the fallback model,
  then dead-lettered and given up after three tries like any article a model refuses. Jev
  calls get the same rule.

## [0.0.119.0] - 2026-09-30

### Added — the attach check in the labelling workspace
- A new task in `/label`: one report beside the record Prism put it in (the record's
  headline and summary as first reported; the report's headline as printed, with Prism's
  English rendering), answered **Same happening / Later development / Different
  happening / Not sure**. It is the human check on the verifier that now decides every
  match (0.0.118.0): the 300 pairs sampled from the week's matches go in as two batches,
  200 each with 100 read by both.
- `tools/gold_attaches --push` builds the batches from the blind sheets; `--score-batch`
  scores what founders answer there: agreement, the verifier's precision and recall at
  each floor, how often a follow-up link is right, and what the old rules really got right.

### Changed — founders label without an approval or a test
- An account on the admin email list is approved the moment it applies at `/label`,
  counts as qualified for every kind of task, and is never withdrawn by the live checks.
  The attach check has no test yet, so its batches show only to founders.

## [0.0.118.0] - 2026-09-29

Phase 1 of the data plan (`.claude/plans/data-accuracy-and-sources.plan.md`): every
article a fuzzy rule matched is confirmed before it joins a record. Founder decisions
2026-09-29: a record is one happening, follow-ups show as earlier/later links, the
backlog is repaired from a reviewed dry run, and two labellers check the verifier.

### Changed — every match is confirmed (`PRISM_EVENT_VERIFY=confirm`)
- The title, embedding and entity rules now only propose a record; the verifier decides,
  asking of each candidate whether the article reports the same happening and whether it
  is a later development of it. Measured against that same test on 781 production
  matches, the entity rule was right 44% of the time (it made 19% of all matches, and
  56% of the records shown as covered by two or more outlets were covered only through
  it or the embedding rule), the embedding rule 76%, the title rule 92%, the verifier
  100%.
- A later development founds its own record, linked to the one before it. The record
  page lists these under "Earlier and later" (`follow_ups` on the record API).
- If the verifier cannot answer, a title match still attaches (92% right) so an outage
  does not split every retelling; an embedding or entity match does not, since a new
  record that the merge folds later is the cheaper mistake. `PRISM_EVENT_VERIFY=live`
  restores the old rules exactly.

### Added — repairing what the old rules matched
- `tools/repair_attaches`: re-judges every fuzzy match in a window (answers kept in
  `event_match_verdicts`, mode `repair`); a dry run writes a CSV and moves nothing;
  `--apply` moves what the verifier rejects back through the live path. A moved article
  keeps the time it first arrived (so trending does not read it as new coverage), the
  record it left is rebuilt without moving up the feed, and its brief is rewritten. Dry run, 7 days: 4,217 matches, 1,891 under 0.5,
  452 of them follow-ups.
- `tools/gold_attaches`: two blind labelling sheets (300 article-vs-record pairs, 100
  read twice) and the scorer that checks the verifier against people rather than itself.
- `tools/score_cascade --confirm` replays the new mode on the labelled sets.

### Fixed
- A merged record could show the absorbed record's summary under its own headline (144 of
  878): the record's own founding article now always comes first.
  `tools/merge_duplicates --resummarise --apply` rebuilds them, and gives the 25 records
  an older fold left with two founders one.
- An article naming a folded spelling of an actor ("JP Nadda" for Jagat Prakash Nadda)
  brought no evidence for that actor to the entity rule.
- The record-merge floor has its own `--min`; merging at 0.87 no longer means raising the
  live attach floor for the whole service.

## [0.0.117.0] - 2026-09-29

Phase 0 of the data plan (`.claude/plans/data-accuracy-and-sources.plan.md`): what had to be
true before credit is added and collection resumes.

### Changed — each article's text is the article, not the feed's summary
- The page is fetched unless the feed carries the whole article (1,500+ characters). A feed
  summary cleared the old 400-character bar, so ~1,250 articles in 8 days were read from a
  summary: Times of India's 66 words, while the worker fetches the same pages at 635–984 words.
  A fetched page shorter than the summary is not kept.
- A page that is a list of other stories' headlines is refused for the summary. Aaj Tak's
  short-video pages read that way, and 26 of them had collected into one record of unrelated
  stories.
- Feeds and pages are fetched as `Prism/1.0 (+readprism.news)`. Publishers' shared firewall
  refused the old name because it carried a URL: Business Standard, NDTV Profit and PIB answer
  now (still off, until the first source wave). Every enabled outlet's pages answer as before.

### Changed — the two largest model lines cost less
- Extraction's fixed instructions are sent as one message marked for Gemini's cache: all
  4,380 tokens are read from cache on every call, where about 2,450 were. $0.00046 a call on
  20 production articles, from $0.00069 on the same articles.
- Record analysis runs at minimal reasoning on the pinned provider: 9.2 s and $0.00053 a
  call, from 39.5 s and $0.00166, with every record valid and the briefs as grounded.

### Fixed — failures that cost money or went unseen
- An article that fails permanently (a model refusal, an invalid record) is retried three
  times, then marked `failed`. It was re-sent and paid for every ten minutes, forever.
  Timeouts, quota and outages never count against an item, and more than 20 failing at once
  is read as a broken model or deploy: nothing is given up and the founders are told.
- The founders are emailed when collection stops under the LLM budget floor, when less than
  two days of credit remain (read from today's pace too, so it works right after a pause),
  and when items are given up. On 2026-09-28 collection stopped for 37 hours and nobody was
  told. An undelivered alert is tried again on the next pass. Needs `PRISM_ADMIN_EMAILS` on
  the worker.

## [0.0.116.0] - 2026-09-29

### Added — a Marketing page in the admin: tracked links, short links, posts and images
- `/admin/marketing` (in the admin's left nav): pick any public Prism page — a story, a
  quote, a person, a state, a day, the front page, Plus — and a platform (WhatsApp, X,
  Instagram, LinkedIn, Facebook, Threads, Telegram, Reddit, YouTube, email, a newsletter or a
  launch site), and get a link tagged with `utm_source`, `utm_medium`, `utm_campaign` and its
  own code in `utm_content`, plus a short link, `readprism.news/go/<code>`.
- A post for the platform, written only from the page's own facts and cut to fit X, with a
  button that opens X, WhatsApp, Telegram, LinkedIn, Facebook, Threads, Reddit or email with
  it. Instagram gets the caption without a link, and the page's images to post.
- A short link opens where its page lives now: a record merged into another, a story folded
  into another, or a person page named after a state, so the visit keeps its tags.
- Every page's share card can be downloaded as the link preview and in Instagram's post
  (1080 × 1350) and Story (1080 × 1920) shapes. People, state and day pages have their own
  cards now, printing their counts.

### Added — what each link brought, on the admin pages
- Per link: visits, then in the same tab a second story, a sign-in asked for, an account made,
  the Plus page and the weekly email; by platform and by campaign, beside "Where did you hear
  about Prism?". The Overview gains a "Founder links" section; People says how many accounts
  came in a visit from a founder link. Counts only, never who: a link's code is never stored
  on an account, and the privacy policy says what is counted.

### Fixed
- A link to the front page kept its campaign tags only for first-time visitors: a returning
  reader was sent on to `/feed` without them, and the visit lost its source.

## [0.0.115.0] - 2026-09-29

### Added — a Grievance Officer, and a queue behind "Something wrong?"
- `/grievance` names the Grievance Officer (Tejas ShylaShashidhara, Chief Executive
  Officer, grievance@readprism.news), takes a complaint with a reference number, emails
  an acknowledgement with a copy of the complaint as recorded, and publishes a monthly
  count of complaints received and decided, zeros included. A decision is due within
  15 days; the founders decide at `/admin/grievances`.
- "Something wrong?" on every story opens the same form, filled in.
- `/delivery`, `/press` (with the readPrism.news lockup and mark as SVG and PNG, and how
  to cite a record), and `/for-publishers` (what Prism takes from an outlet and gives
  back, each line checked in the code). The footer links them all.

### Added — pages for every state and every day
- `/state/<name>`: the stories placed in a state that two or more monitored outlets
  reported, with the outlets that have a desk there. Indexed from 20 such stories in 30
  days (15 states today). A person page named after a state now points to its state page.
- `/feed/<date>` and `/archive`: the record for each day Prism read. A day Prism did not
  read says so; a day it read in part prints the hours.

### Added — the week's record by email, and a welcome note
- An opt-in email on Sunday mornings (IST): the week's stories from two or more outlets,
  counted, and the week's corrections. Off by default; nothing is sent until you tick the
  box in your account. The unsubscribe link asks once, then stops it.
- A new account gets one short note on what it adds and how to delete it.

### Changed — Plus
- Checkout stays closed until the live payment keys are in (this site runs on test keys).
- Every price shows its GST: "₹149 a month, including ₹22.73 GST (18%)".
- Founding membership (500 members, ₹999 a year) is the recommended plan while seats
  last; the price you join at is kept for as long as you stay subscribed.
- The Plus page's prices and questions are in the HTML search engines read.

### Changed — search, sharing and measuring the launch
- Story share cards print "k of n monitored outlets"; every share card has alt text.
- Each story shows when it was first reported, in IST.
- `/llms-full.txt` (for answer engines), an Atom feed at `/feed.xml`, `lang="en-IN"`,
  entity pages as collections with breadcrumbs, sitemap dates from the newest report.
- Launch links carry a channel word (`?ref=producthunt`), counted once and removed from
  the address bar. One inline question asks where you heard about Prism; another asks
  whether you could check the story for yourself. Aggregates only; the privacy policy
  names them.
- For you invites readers who have not picked subjects; sign-in suggests a fix for a
  mistyped email address.

### Fixed
- `/healthz` said the pipeline was fine while it had read nothing for a day; it now
  reports it stalled (liveness stays up).
- Uttarakhand's rows printed "India" (its code was keyed IN-UT; the API uses IN-UK).

## [0.0.114.0] - 2026-09-29

### Changed — the landing says what Prism is, and answers a first visit
- **A plain first screen.** "India's verifiable news record" above the promise;
  a subhead that says what the page is ("each story's reports … onto one page");
  one label for the way in, **Read today's record**, everywhere; "Free to read.
  No account, no sign-up." beside the buttons; and the checks a cautious reader
  can make: the public outlet list, the public corrections log, the LLP.
- **Counted, never typed.** The "1 record per story" figure is gone; languages
  are counted out of the monitored set, like outlets. The lead says **Live**
  and pulses only while its newest report is under three hours old.
- **New sections:** what Prism won't do (three refusals, shared with How it
  works), Free vs Plus on its own, and nine questions a first visit asks, with
  FAQPage structured data built from the same words the page shows.

### Fixed — search engines read the record's address from <head>
- Story and story-arc pages streamed their title, canonical and robots tags
  into <body>, where Google ignores a canonical, and answered a missing or
  merged record with a 200. Both routes stopped streaming: a missing record is
  a real 404, a merged one a real redirect, and metadata is never streamed.
- Every page shares its own card and address; eleven kinds of page used to
  share as the homepage.
- A record's publication date is its first report's time, the same in the
  news sitemap and the structured data, and it no longer moves forward as
  outlets are added. The news sitemap lists every record from the last 48
  hours that asks to be indexed, not the ten in the newest hundred rows.
- Links to pages that ask not to be indexed (one-outlet records, provisional
  groupings) are `nofollow`, so hubs spend their links on pages that can rank.
- Sector pages list their sub-topics and a story links its subject, so 37
  subject pages that nothing linked to are reachable.
- GPTBot and ClaudeBot are refused with the other training crawlers; their
  vendors' search and user agents stay allowed. `llms.txt` no longer claims
  more than is true.

### Added — "What <name> said" on a person's page
Quotes from the person across their records, checked against the article
exactly as the story page checks them, reported speech labelled, "k of n"
counted; absent when there are none.

### Changed — Plus and signing in
- The renewal terms sit beside the founding price and above the button that
  opens the payment mandate. The welcome email sells the lenses and Ask, never
  a model. "3 without an account" says what it is: 3 a visit.
- At the lens limit an account gets the upgrade sheet on the story, and Plus
  returns a buyer to the story they came from. Signing up at a story or at
  Plus skips onboarding; "Skip for now" keeps the subjects already picked.
- A crafted sign-in link can no longer send a reader to another site after
  they sign in.
- Aggregate counts for the landing's buttons, onboarding steps, the For you
  tab, a visit's second and fifth story, and the lens limit; the privacy
  policy lists them.

### Performance
- An index on enrichments by article: the story page's lookup was a 21 ms full
  scan on production.

## [0.0.113.0] - 2026-09-28

### Changed — the record's phone bar carries the brand
A screenshot of a story on a phone now shows readPrism.news: the bar across the
top of the record, a story arc, a quote, a topic or person page, Sources, the
legal pages and Corrections is a back arrow on the left and the lockup centred.
The arrow still takes you back where you came from, and tells a screen reader
where that is ("Back to today").

## [0.0.112.0] - 2026-09-28

### Changed — the wordmark is the address: readPrism.news
prism.news is not ours (parked, for sale), and a reader who remembers only
"Prism" types the bare name and lands on someone else's page. The lockup now
spells what to type: the mark, then **readPrism.news** as one word, "read" and
".news" quiet in the muted ink, "Prism" in full ink and weight so it is still
the name you remember. Direction A of six on Claude Design's Wordmark board,
the only one that held on every surface.

- **Everywhere the brand appears**: the desktop bar, the phone masthead, admin,
  the labeller bar, the footer, every share card and every email. Screen
  readers say the address too ("read Prism dot news"); the name in running
  text stays Prism.
- **Phone datelines step down instead of clipping.** The wider lockup left the
  masthead's date as "MON 28 SE…" on a 320px phone; now narrower phones get a
  shorter form of the same line (Today drops the weekday, Stories its label,
  Pulse the word "updated"), and a quiet feed's "quiet since" is never cut.
- **Share cards and emails print the path, not the host**, since the lockup
  already says where you are.
- **A phone top bar that fits.** On the landing, How it works and Plus, a
  phone's top bar is now the lockup and one button. The theme follows your
  device, and Appearance (System · Light · Dark) moves to the footer, which
  now shows on a phone on those pages. On the landing the bar's "Today's
  record" appears once the big button in the hero has scrolled away.

## [0.0.111.0] - 2026-09-28

### Added — reported speech for Indian-language articles, labelled "reported"
Direct-only quotes dropped 55% of Indian-language claims against 16% of
English: Hindi, Kannada, Malayalam and Odia outlets mostly print what was said
without quotation marks ("X ने कहा कि…", "…ಎಂದು X ಹೇಳಿದರು"). Founder decision:
for Indian-language articles only, keep those words, and say what they are.

- **A reported claim is kept** when a speech verb frames it in the language's
  own pattern and the speaker is named beside it (read off 6,987 real
  articles; names matched across scripts). The fragment, one-speaker, repeat
  and narration rules all apply. English articles stay direct speech only.
- **It is never shown as a quote**: no quotation marks, upright on a dashed
  rule, "reported" beside the outlet, and "the article's report of what was
  said, not a quote" on its page and share card. Cards count "2 quotes ·
  1 reported". The landing and How it works still showcase only quotes.
- Measured: Indian-language claims kept rise from 48% to 69% (21 days); 59 of
  60 hand-checked reported claims were attributed right, and the rule that
  caught the one error ships with this. (#241)

- `tools/backfill_reported_claims.py` re-applies the rule to claims the
  direct-only gate dropped at write time (27 Sep 19:26 UTC on): the stored
  extractor output still holds them, so no model is called. Production dry run:
  9 claims in 9 Indian-language articles. (#242)

## [0.0.110.0] - 2026-09-28

### Changed — a plan is charged automatically until you cancel
Founder decision. Every plan renews at the price you joined at until you
cancel. The offer monthly used to stop after 12 charges and founding after 3,
and nothing re-offered them, so a paying reader would have lost Plus silently.
Every plan now asks Razorpay for 30 years of cycles: the longest a UPI Autopay
mandate may run (NPCI), inside Razorpay's 100-year limit. A UPI or eMandate
subscription cannot be updated once authorised, so a new price only ever
applies to a new subscription. The Terms and Refund policy now say what billing
and Razorpay do: automatic charges until cancelled at the joined price, pause
where the payment method allows it, mistaken charges refunded within six months
(Razorpay's normal-refund limit, not "no time limit"), and refunds that reach
you in 5–7 working days. The seven-day refund on yearly and founding charges was
checked against Razorpay's refund API and is unchanged. /plus says a plan renews
until you cancel. (#239)

### Fixed — the worker's "Failed to export span batch code: 404"
With Langfuse switched off, the OpenAI wrapper (`langfuse.openai`, every model
call) still built its own client from the raw `LANGFUSE_*` keys left on Railway
and exported spans to a Langfuse service that no longer exists. The switch now
also turns the SDK's tracing off. (#238)

## [0.0.109.0] - 2026-09-28

### Added — duplicate records merge record to record
`tools/merge_duplicates --events` judges pairs of records rather than single
articles. Candidates come from the founding articles' English gists, Jev
judges each pair's founding headline + summary, and groups are star-shaped: a
record joins the survivor (most publishers, then earliest) only on its own
verdict, first seen within 72h. Verdicts are stored (`mode='pair'`), so a
re-run pays nothing. Applied on production at 0.87 rather than the tier's 0.85:
the 0.85–0.87 band held two different daily RBI auctions and a second gold
folded into the first. 907 merges into 579 survivors for $0.22 of judge calls;
the Parvesh Verma slap went from six records to one of 15 outlets, and the
Yamuna Expressway bus fire from 23 to one. (#236)

### Fixed
- **A merged record's old address names the survivor as canonical** on the
  story and quote pages. The story page streams (`loading.tsx`), so the merge
  redirect reaches a crawler as an instant meta refresh with a 200, and the
  canonical was still naming the old address. (#233)
- **"CESC" is never linked to a ticker**: it names Kolkata's listed utility
  and Mysuru's state discom, which Kannada papers name weekly. Caught in the
  production revalidation dry run, before it wrote. (#234)
- `tools.securities --revalidate --apply` writes into records whose JSON is
  null; the first production apply failed in one transaction and wrote
  nothing. Applied after the fix: business and finance records with a ticker
  went from 451 to 915. (#235)

## [0.0.108.0] - 2026-09-27

The product audit of 27 Sep 2026: every surface walked on the live site, prod data measured, and the founder's decisions on it (Pulse is a ticker board; Plus sells every lens and more Ask; lens reads metered like Ask; quotes are direct speech only; Stories are related coverage; the duplicate backlog merges now; no vulnerability-record feeds).

### Fixed — a quote is the speaker's words inside the article's quotation marks, once, under one speaker
The verbatim check proved the words were in the article, not that the speaker
said them. The live LPU record printed a reporter's sentence as DIG Singla's
quote, gave Majithia's post on X to SSP Toora (and the landing page showcased
it as Toora's), printed one Toora sentence four times, and split "Saheb" from
"Saheb Singh". Founder decision 27 Sep: quotes are direct speech only.

- **Direct speech only** (`enrichment/claims.check_quote`): a quote is shown
  only when the article prints its words inside quotation marks. Fragments
  (under 4 words, or a list of words) and the reporter's attribution inside the
  marks are dropped too. The rules run when the card is built, so every stored
  claim is served under them without a backfill, and at write time for new
  ones.
- **One quote, one speaker**: words given to two speakers stay with the one the
  article names beside them, or with nobody.
- **One row per thing said**: the same words from several outlets are one quote
  citing the earliest report, with "Also in" for the rest. "Saheb" folds into
  "Saheb Singh" on one record; bodies never fold.
- **Quote links keep working**: a quote's address is now its words. Links
  shared before this map to the quote now holding their words, and a withdrawn
  quote's link opens its story.
- The landing and How it works showcase a quote several outlets carried,
  never the record's first.
- Measured: on the adjudicated gold set, precision went from 0.983 to 1.000
  and recall to 0.793 (all 12 losses are unquoted in their article). On the
  live window, 28.6% of claims are not direct speech: 16% of English claims
  and 55% of Indian-language claims. Events with a quote fell from 48% to 32%.

(#226)

### Added — duplicate records merge into the record they copy
The verified tier ran in shadow for 33 hours. In that time it judged about 750
new records to be copies of an existing one: the same happening, Jev ≥ 0.85.
Each was still served on its own, so one incident appeared as several rows,
each with fewer outlets than it really had.

- **`tools/merge_duplicates.py` folds each copy into the record Jev compared it
  against** (`correlation/merge.py`). If that record is itself a copy, the fold
  goes to the record it copies, never to a copy. The copy's reports, entities,
  paid lens unlocks, Ask sessions, thread links and story membership move with
  it. The survivor's counts are rebuilt in the same transaction, and its
  analysis is re-queued. A copy holding any report nobody judged the same
  happening is listed, not merged. Dry run by default; `--apply --limit N` for a
  canary. Safe to re-run.
- **A merged record's address redirects permanently to the survivor**
  (`events.merged_into`; the API answers 308, the story page redirects). The
  feed, search, subjects, sitemaps, watchlist, Pulse and the matcher skip it.
- Dry run on production, 2026-09-27: 591 merges into 409 records, 158 copies
  held back for reports nobody judged.

(#224)

### Fixed — a byline bio is never an article, and identical text is never a story
"Journalist Biography Profile" led the front page. Full-text extraction had
returned the author's bio for 56 of 255 Indian Express articles in 30 days,
and the site navigation for 11 of 47 RBI releases. Identical bodies embed
identically, so unrelated stories joined one record at score 1.000 (14
Madhya Pradesh stories in one, 11 railway stories in another, 7 RBI
releases in a third). The extractor then summarised the bio: "The provided
text contains the biographical profile of a journalist and does not report
on…".

- **A fetched page must be about its headline** (`enrichment/fulltext.py`).
  Under 15% of the title's content words, it falls back to the feed's own
  description. A page that opens exactly like another URL's on the same
  site, without opening on its own headline, is boilerplate
  (`enrichment/consumer.py`). Each refusal is logged with its reason.
- **Identical text under an unrelated headline is not one story**
  (`correlation/clustering.py`). Neither body-vector tier may use it.
- **Commentary about the input is not news.** Such an extraction is rejected
  like any non-news item, and such a brief is never served or stored.
- **`tools/repair --fulltext`** finds 145 affected articles and 95 events in
  production. The articles are re-enriched through the guarded path; junk
  records are dissolved and real ones trimmed. Dry run by default.

(#227)

### Fixed — "most-corroborated first" counted reports, not outlets
The front page's lead was five Indian Express reports of one story, from one
newsroom. A record's corroboration count was its number of articles, so an
outlet re-filing a story, or carrying it on several section feeds, read as
several outlets agreeing. In the live window 148 of 1,200 records overstated
it, and 82 passed as multi-source with a single publisher.

- **Corroboration is distinct publishers (mastheads), the unit /sources
  counts** (`correlation/consumer.py`). The chart order, Top of the record, the
  ranking boost and the one-source style now agree with the "k outlets" each
  row prints. Indexing and trending stories already counted publishers.
- **The record page counts outlets one way everywhere.** The header said "3
  outlets" while Who said what said "4", because The Times of India and its Delhi
  desk were two outlets there. The coverage bar and legend counted one per
  report. "Single source · not yet corroborated" now shows for one newsroom's
  five reports.
- `tools/backfill_source_count.py` recounts existing records. The default is a
  dry run; `--apply` writes only the count. Prod dry run: 3,363 of 26,701
  records change.

(#222)

### Fixed — the lens opens in a second and is metered like Ask
A Markets or Cyber tap took ~30 s: the brief was written on the tap (92% of
taps found none) by a model that spent 2,758 of 3,000 tokens thinking. The lens
facts (tickers, catalyst, CVSS, KEV, affected products) were shown to nobody,
an empty brief kept the reader's sample, and the out-of-samples card had no
way to Plus.

- **Written before the tap.** The analysis pass writes every lens a story
  offers, and a worker sweep writes the ones recent (mostly single-source)
  stories still lack: ~$4/month. A written lens opens in under a second.
- **When one is written on a tap, ~5 s, not 25 s:** minimal reasoning, pinned
  to Together. Bake-off on 20 live briefs: no steady grounding cost, a quarter
  of the price.
- **The facts come with the brief** (`/brief` → `facts`, behind the same gate)
  and print first; only the prose waits.
- **Free lens readings are metered like Ask:** 3 a session without an account
  (plus a per-address ceiling), 10 a day with one, every lens on Plus. The
  limit card says what would open it: an account, or Plus.
- **Nobody pays for an empty panel** (refund on an empty result, not only an
  error). A re-tap no longer pays the model twice (lock and wait above the
  deadline). Health/policy are refused before any gate or model call.
- The Reader lens no longer promises "both sides", and Markets no longer
  promises price reads: there is no price data.

(#228)

### Added — Market Pulse is a ticker board
Founder decision 1 (audit 2026-09-27). The Pulse was an essay the model wrote
over the 12 most recently touched business stories, with no time window; on
the day it was audited it named one ticker. It is now a board of the last 24
hours of business and finance reporting: the listed companies the record
named and the market-wide forces (RBI, SEBI, tax, duty, strikes, the rupee),
most-corroborated first, each row a record with its outlets counted by
masthead. Prism's reading is labelled as Prism's and is never a price. The
model may add three lines read from the rows, after them, and a line with a
number no row prints is dropped.

- **A ticker must name its company** (`common/securities.choose_tickers`): an
  extractor ticker is kept only when the headline, the opening or an
  organisation the article is about names it; one company, one ticker, India's
  listing first. Prod dry-run: 99 of ~1,440 stored tickers dropped, 28 moved to
  the primary listing. It does not catch a company that is named but not the
  story (the audit's CVX, JPM, GS): that needs more than names.
- **Company names become tickers**: organisations a business article is about
  that exactly match a listed name or alias are linked (venues, rating houses,
  groups and plain words never are). Precision 0.98 blind on 150 labelled
  held-out links (`tools/gold_company_links.jsonl`, `--score-links` gates at
  0.95); business and finance events with a ticker 462 → 965 of 4,336.
- **Backfill**: `python -m tools.securities --revalidate` (dry-run; `--apply`).
- `/pulse` rebuilt as the board, Follow on every company; the essay card,
  movers list and "Your tickers" rail are gone, and the watchlist no longer
  embeds the essay. Still free and noindex.

(#231)

### Fixed — a record is filed where its reports put it, and cyber means cyber news
The lead story, a Punjab campus protest, was filed under Business & Markets.
About half the business records that Mint, BusinessLine and ET's general feeds
started were not business: those feeds were declared business, so their items
skipped the gate and the classifier. A record also kept the sector of whichever
report founded it, and sector and subject disagreed on 6.4% of records. A
national bank strike was tagged Kerala. A child's burn death carried CWE-284.

- **General feeds go through the gate and the classifier.** Only genuinely
  single-topic feeds (ESPNcricinfo, RBI) declare a sector.
- **A record is filed by its reports:** the majority's sector, with ties going
  to the earliest report. The sector is always the subject path's, so sector
  pages and subject pages agree.
- **States are the classifier's call:** kept only when at least half the reports
  chose it. A feed's own state is never stamped on a record, and a merge no
  longer unions them.
- **Cyber facts are stored only on articles classified tech or cyber.**
- **The gate turns away live blogs, headline roundups and explainers that
  report no event.**
- **No vulnerability-record feeds** (founder, 2026-09-27). The NVD and CISA KEV
  collectors are removed. Cyber and tech now come from news: ETtech, ETCISO,
  MediaNama, Inc42, Entrackr, The Hindu and Mint technology, The Record,
  SecurityWeek, Krebs on Security, CyberScoop, The Register and BleepingComputer
  (back on). Each was verified from the production worker's own egress.
- `tools/backfill_classification` re-files the last 7 days. It is a dry run by
  default, and never re-dates a record.

(#229)

### Fixed — the pages say what the product does
The product audit (27 Sep) found copy promising what the code does not do,
and two subject chips that did nothing.

- **Search keeps the API's order.** It re-sorted most-outlets-first, so the
  exact "Sun Pharma" record sank below broad stories that mention it.
- **Every subject chip filters.** Education and Civic & Safety lit up on
  /search and /trending and left the list unfiltered: their records are
  sector `other`. Search results carry `subject_path`; /api/v1/trending takes
  `?subject=` (the hero record's subject, node or below).
- **Stories are related coverage** (founder decision #5). "Provisional" is
  said once above the list instead of on all 24 rows; a provisional grouping
  counts "N records", never "N developments"; "developments in order", "how
  it unfolded" and the developer note under the list are gone. An arc is
  titled with its hero record's Prism headline, not an outlet's.
- **Plus sells every lens and more of Ask, never a model** (decision #2). The
  free lens meter is printed (10 a day with an account, 3 without, decision
  #3); "A larger model on every answer" and "The model" row are gone.
- **No renewal or future-price promise** (D-b): "Are the prices final? Yes",
  "yours for 12 months", "held for 12 months" and "price locked 3 years" are
  removed. "500 of 500 seats" reads "500 seats left"; the offer badge gives
  the date it ends by instead of "first 1,000 readers".
- **"Back at midnight UTC" is "Back at 5:30 am IST"** on /plus and in Ask.
- **The profile copy says what the profile does** (D2): For you, a state
  scope and the reading a story opens in; nothing "re-sorts" Today.
- **/about and page descriptions promise only the outlets read** (no
  international press or wires), name no lens, and no longer sell watchlists
  (free) or alerts (not built). /sources leaves out an origin with no outlet.
- **The out-link arrow is the icon**, not a "↗" glyph, in six places;
  `components/icons.test.ts` guards it.

(#223)

### Fixed — search
- **Search leads with the record your words name.** A title match ranks above newer records that only mention the query in their summary or cast; recency orders within each group. (#225)
- **Search shows only served records.** A record hidden for having no sources (a bio or navigation page repaired away) no longer appears in search results. (#230)

## [0.0.107.0] - 2026-09-27

### Fixed — Plus subscribers read every lens
A reader on an active yearly plan saw "You've used your free Markets reads, 0
left". None of the three lens gates asked for the plan. The brief spent a free
sample from every signed-in reader, the record served paid lens fields only
for per-story unlocks, and the Cyber question did the same. So a subscriber
spent the 3 signup samples like a free reader and was then locked out. This
has been the case since the paywall shipped.

- **Plus opens Markets and Cyber on every story and never spends a sample**
  (`_on_plus` → `common/billing.plan_for`), on the brief, the record and the
  question, as `docs/BUSINESS-MODEL.md` §3 says. Free accounts keep their
  samples and the upgrade prompt; a lapsed Plus is a free account again.
- `tests/test_plus_lens_access.py` reproduces the report (402, "remaining": 0
  for an active `plus_yearly`) and covers free and lapsed readers. It was
  mutation-verified both ways.
- Checked against the business model: Ask limits already match (3 per session
  anonymous, 10 a day free, 100 a day Plus). Two differences are left for a
  decision rather than changed: free accounts get 3 samples in one counter
  (§2 says 3 Markets + 1 Cyber), and Market Pulse is served in full to
  everyone (§3 gates it by plan).

## [0.0.106.0] - 2026-09-27

### Fixed — indexable pages lost the site's Google directives
Found while verifying 0.0.105.0 live: a page whose metadata said
`robots: undefined` did not fall back to the layout's robots. Next erases them,
so every indexable record, actor page and subject page shipped with **no robots
meta at all**. They were still indexable, since no tag means indexable, but
without `max-image-preview:large` and `max-snippet:-1`, which govern large
images and full snippets in results and Discover. Actor and subject pages had
been this way since they shipped.

- `robotsUnless(indexable)` (`lib/seo.ts`) returns `{ robots: noindex, follow }`
  or nothing at all, and all five pages use it. Checked on a production build:
  indexable pages carry `index, follow` plus the googlebot directives, and the
  rest `noindex, follow`.
- The indexing tests now require the key to be absent, not merely undefined.

## [0.0.105.0] - 2026-09-27

### Changed — search engines are offered the records and stories worth indexing
Search Console's list of the 29 pages it crawled on 22 Sep and would not index
(`tools/seo_crawl_audit.py --urls`, new): all 29 pass every technical check.
The pattern is content. **13 of the 19 records came from one outlet**, a
rewrite of an article Google already has, and several were duplicates of
other records of ours. **All 4 stories were provisional groupings whose URL
named one event while the page showed another.**

- **A record asks to be indexed from its second outlet on**
  (`common/outlets.record_indexable`, counted by publisher as the page prints
  outlets). The raw-record feeds (NVD, CISA KEV) are not outlets, so a CVE
  both carry is still one machine record. 86% of 90 days' records have one
  source. They stay readable and
  linked (`noindex, follow`) and become indexable when a second outlet
  reports. The record page, its quote pages, the feed rows (`indexable`), the
  records sitemap, `sitemap.xml`, the news sitemap and IndexNow all read the
  one rule. The records sitemap goes from ~26k URLs to ~3.6k.
- **A story asks to be indexed once its boundary is verified.**
  `STORY_BOUNDARY_STATUS` moved to `common/stories.py` so the worker's IndexNow
  reads the same value as the API. Every story is provisional today, so none
  is indexed or announced. `/trending` itself is unchanged.
- The duplicates are left to the verified matching tier and the backlog
  merge.

## [0.0.104.0] - 2026-09-27

### Fixed — the signals that told Google to skip our pages
Search Console (21 Sep): 36 known pages, 4 indexed, 29 "crawled – currently
not indexed". A crawl of every sitemap URL as Googlebot
(`tools/seo_crawl_audit.py`, 476 URLs) found no redirects, errors, stray
canonicals or noindex pages in the sitemaps, but three problems we control:

- **Duplicate subject pages.** `/subject/business`, `/subject/health`,
  `/subject/entertainment` and `/subject/politics` listed exactly the records
  their `/sector/` page did (30 of 30), under the same title, and both were in
  the sitemap. The six sector-group subjects now name the sector page as
  canonical and leave the sitemap. Education, Civic and deeper subject nodes
  are their own lists and are unchanged.
- **Thin actor pages.** 29 of 100 indexable actor pages had under 150 words,
  and 28 of those were actors in exactly three records. The indexing floor is
  now four: 1 of 71 thin, and 71% of actor pages stay indexable. Links to the
  newly non-indexable pages turn `nofollow` through the same rule.
- **`/pulse`** renders in the browser, so a crawler got 26 words. It is out of
  the sitemap and `noindex` until it renders on the server.
- The "Page with redirect" pages are the three host variants moving to
  `https://www`, which is correct. `docs/SEO.md` records the audit.

## [0.0.103.0] - 2026-09-27

### Changed — a page renders the same bytes whenever it is rendered
Phase 2 of the caching plan, and a prerequisite for caching record pages.

- **Times on the server are absolute; the age is the browser's.** Every "12m
  ago" goes through `<Ago>`, which printed the age on the server. Vercel skips
  a cache write only when a refresh is byte-identical, so every refresh of an
  unchanged record would have been a paid write. The server now prints the
  IST time ("27 Sept 09:48"), which also serves crawlers and answer engines
  better than an age frozen into a cached page. The browser shows the age:
  hydration swaps it once with no mismatch, and client-side navigation shows
  it straight away.
- `/sources` printed its "read 3m ago" lines on the server directly; they go
  through `<Ago>` now.
- **Guard:** `components/deterministic.test.tsx` renders the story view, a
  story's arc, a chart row and the stories list at two times half an hour
  apart and requires identical HTML. It fails if the server prints an age
  again. `components/Ago.test.tsx` covers hydration: no mismatch, and the
  reader ends up seeing the age. Both were mutation-verified.

## [0.0.102.0] - 2026-09-27

### Changed — pages keep their cache, and each refreshes on the clock it declares
Phase 1 of the caching plan, web and CI half.

- **A backend-only promote no longer redeploys the web.** Every Vercel
  deployment starts with an empty page cache, and promotes redeployed the web
  3–11 times a day even when nothing in `web/` had changed. The deploy job now
  diffs `web/`, `vercel.json` and the workflow against the commit that is
  **live**, which is stamped on each deployment as `meta.prismSha`. It skips
  when nothing changed and deploys when the live commit is unknown. The run
  summary says which.
- **Both sitemaps re-rendered every minute.** A route refreshes at its
  shortest fetch, and they read the feed at the feed's 60 s, overriding their
  own 1 h and 15 min. `fetchFeed`, `fetchTrending` and `fetchSubjects` now take
  the caller's interval.
- **`/about` is cached (60 s) instead of rendered per visit.** Its live example
  needed `fetchQuestions` to be cacheable when anonymous. With a token it is
  still never cached, so a paid question can't be shared.
- **`check:cache` in CI** (`scripts/check-cache-windows.mjs`) reads the build's
  prerender manifest and fails when a cached route's refresh interval
  differs from the declared table. It failed on the previous code: both
  sitemaps at 60 s, `/about` uncached.
- The Vercel function region moves from `iad1` (Washington) to `sin1`
  (Singapore), next to the API, database and Redis on Railway
  `asia-southeast1`. This is a project setting, applied with this deploy and
  recorded in `docs/DEPLOYMENT.md`.

## [0.0.101.0] - 2026-09-27

### Changed — the API answers faster, and never makes a reader wait for a model
Phase 1 of the caching plan, backend half.

- **The feed query reads 1,200 events instead of all 26,727.** It took the latest
  120 per sector with a window function over the whole table, unpacking every
  event's projection to test it: 663 ms of an API call that took 1.0–1.6 s. It
  now walks the `(sector, last_updated_at)` index per sector: **48 ms, with
  identical rows**. That was checked on production for five parameter mixes
  (default, two sectors, national, world, one state), photos included. Events
  with no sector keep their own group, and a new test fails if they drop out.
- **The markets digest is served stale while it refreshes.** The first reader
  after its 3-hour expiry waited 27 s while the model rewrote it. Now the last
  digest (kept 24 h) is served at once, and one refresh runs behind it across
  requests and replicas. A failed refresh keeps the old digest. Only an empty
  cache still generates in the request.
- **Browser cache headers on public reads** (`api/cache_headers.py`). 15 of 17
  public GETs sent none, so browsers went back to Singapore every time. The
  allowlist covers the feed (30 s), search and trending (60 s), entity, record
  history, corrections, digest, sources and plans (300 s), and the
  vocabularies (1 h). Only a successful GET is marked, and a route's own
  header wins. A test reads every listed route's signature and fails if one
  depends on the signed-in reader, so a paid lens can never be cached as
  public.
- `tools/web_cache_report.py`: daily Vercel function calls, memory per 1,000
  calls and CDN hit/miss, plus first and warm response times with the serving
  region, for the pages and API calls that matter. The baseline is saved; each
  gate reruns it.

## [0.0.100.0] - 2026-09-27

### Changed — crawlers stop spending the site on pages they are told to drop
Vercel function calls went from 1–2k a day to 160–178k after the SEO release,
enough for a fair-use block on the Hobby plan (2026-09-27). Entity pages were 46%
of those calls, and **85% of the entity pages crawlers fetched were stubs**: an
actor in one or two records, whose page already says `noindex` (29 of 34 in a
production log sample; 84,764 entity pages exist, 9,951 are indexable).
Crawlers found them through the record's own links.

- **The API says which actors are stubs**: `indexable` on
  `EventDetail.entities[]` and `TrendingStoryDetail.cast_refs[]`, computed by
  the entity page's own rule (`api/routes/entity.indexable_sql`), so a chip and
  the page cannot disagree. The count stops at the floor: about 2 ms a record
  on production, 0.9 ms for the largest entity.
- **Links to stubs are `rel="nofollow"`**: the "Named in the reports" chips, the
  marked names in a record's text, and a story's cast. A record's NewsArticle
  JSON-LD still names a stub but no longer gives its URL.
- Nothing changes for a reader: every link still goes where it went.

Caching the record pages (ISR) was built and measured, then left out. Crawlers
almost never fetch the same URL twice inside a cache window, every first render
would add a paid cache write, and server-rendered relative times ("14m ago")
would make every refresh a write too. It would have raised the bill.

## [0.0.99.0] - 2026-09-27

### Changed — extraction pinned to one endpoint, so the cache actually hits
0.0.98.0 moved the schema ahead of the article so the ~8,000-token prompt could be
cached. On production it hit on 1 of 55 calls: OpenRouter serves Gemini from eight
endpoints (Vertex global/EU/US and AI Studio, each standard, flex and priority),
each with its own cache, and unpinned traffic rarely lands on a warm one.

- **Extraction is pinned to `google-ai-studio/flex`** (`PRISM_EXTRACT_PROVIDERS`,
  comma-separated, empty = OpenRouter's routing). Flex is Google's half-price tier.
  Measured on 30 articles at production concurrency: **30/30 cache hits, $0.00074 a
  call (was $0.00288), median 2.1 s, slowest 4 s, 30/30 valid**. Vertex flex was
  tried and rejected (18 s median). Fallbacks stay on: if flex is unavailable a call
  goes to a standard endpoint at the normal price, never to a lost article.
- `llm_call` log lines name the endpoint that served the call.

## [0.0.98.0] - 2026-09-27

### Changed — the model bill, cut where it was measured and shown where it goes
An audit of the OpenRouter bill (about $10 a day on average, $15 on busy days) found
extraction was ~78% of it, and why: every call sent ~8,000 input tokens, ~7,500 of
them the same prompt and JSON schema, placed AFTER the article, so the provider
cached none of it.

- **The schema now comes before the article** (`common/llm.structured_chat`), so the
  fixed prefix is cached. On 40 live articles an extraction fell from $0.00298 to
  $0.00175 (−41%), the prefix served from cache on 32 of 40, with identical validity,
  English headlines, briefs and entities, and verbatim quotes kept at 1.02 per article
  against 0.88. Every structured call benefits, not only extraction.
- **Sending the schema only once was measured and not shipped:** without the in-prompt
  copy the prefix is too short to cache and a call costs $0.00226.
- **The spend ledger** (`common/spend.py`): every chat call, Jev decision, Ask answer
  and podcast transcription records OpenRouter's own cost and tokens per stage per
  UTC day. `GET /api/v1/admin/spend` and **/admin/spend** show the balance, the runway
  to the collection floor, cost by day and by stage with its cache share. Days before
  the ledger read "not recorded", never $0. Recording never fails a call.

## [0.0.97.0] - 2026-09-25

### Added — one happening, one event (the verified matching tier, off by default)
Mushtaq Khan's death became 13 events from 22 articles; across a week, 10.1% of
events are copies of another. An event was matched on its founding article's
first 1200 raw characters, which separates same-happening pairs at AUC 0.46 on
hard same-language pairs. Measured on three labelled sets (docs/CANONICALIZATION.md):

- **The gist.** The extractor already writes an English headline and summary for
  every article in every language; embedded, they separate duplicates at AUC
  0.91–0.99. Stored as `articles.gist_embedding` at enrichment (migration
  `e5a9c3b7d2f1`; `tools/backfill_gist` fills the window, no LLM spend).
- **The judge.** No similarity threshold is safe alone — two co-operative
  societies' results sit at cosine 0.95 — so the gist only finds candidates and
  Jev decides: one call per article, up to five candidate events, each judged
  against its founding headline and summary (never transitively), attach at 0.85
  (precision 1.00 on the hard labels, 20/20 on a production sample). About
  $2–4 a month. Every answer is kept in `event_match_verdicts`.
- **Safe to switch.** `PRISM_EVENT_VERIFY=off|shadow|live`, default off; the tier
  runs last, only for articles every other tier refused; a slow or failing judge
  (6 s ceiling under the correlation lock) founds a new event exactly as before.
- **Measurement.** `tools/audit_event_dups` (the week's copy rate),
  `tools/gold_same_happening` (the September labels, compiled at last), and
  `tools/score_cascade --verify --sets` (replay with the tier on). Two wrong
  labels in `gold_pairs` corrected (a Thrissur leopard paired with a Palakkad one).

## [0.0.96.0] - 2026-09-25

### Fixed — search shows what the story shows, and finds the names it offers
- **No outlet fallback art on a search row.** The feed, entity and subject pages
  filtered placeholder pictures and search and the markets digest did not, so a
  search row could show Prajavani's `prajavani_fallback_image.webp` (on 141
  reports) that the opened story, which filters, never showed. Every route now
  picks a row's photograph through one join (`common/images.report_photo_join`)
  instead of three copies of it and two omissions.
- **A fallback with no fingerprint is still a fallback.** 16% of reports carry
  no image hash (the fetch failed), and those walked past the hash rule: TOI's
  generic image on 16 articles, HT's generic logo, Prajavani's horoscope art. A
  picture URL on four or more different articles in a fortnight is now furniture
  too.
- **"In the news now" finds its own names.** The chips are the cast of the
  trending stories, and search read only headlines and summaries, so 4 of the 6
  names offered on 2026-09-25 returned nothing. Search now also matches the
  people and organisations a record names, on a trigram index over
  `entities.name` (migration `d4b7e2a9c1f3`).

## [0.0.95.0] - 2026-09-24

### Changed — the product claims what it can show
An outside strategy report audited readprism.news. Its main finding held:
Prism promised more than a reader could check. Every claim was checked against
the code and the live API before anything changed (`.claude/plans/trust-india-indic.plan.md`).

- **Every count has its denominator.** A story reads "2 of 14 monitored outlets
  · checked 4m ago", not "2 outlets", on the record and the landing. The count
  links to **`/sources`** (new): every outlet Prism reads, by language, each with
  when it was last read, a feed silent for an hour on a dashed rule, and the
  most-read Indian languages it does not read yet. `GET /api/v1/sources` serves
  it with nothing operational in it.
- **No tone labels.** "neutral", "critical", "supportive" printed on every
  source row (76 of 76 sampled) beside a page saying Prism rates no outlet.
  They are gone from the cards and from the API.
- **No absolute claims.** "Nothing here is unsourced" sat beside a brief whose
  last line is inference; the brief now says it is written by software and that
  why-it-matters is Prism's reading. A single-source story reads "Single source
  · not yet corroborated". The privacy summary no longer says "we know nothing
  about you" beside the server logs it describes.
- **Report a problem, in four kinds** (a fact, a quote, an outlet that says
  something different, a missing outlet) at the foot of every record and on
  /about, each arriving with the record's address filled in.
- **/about** gains "The words on a record", a plain glossary, and its refusals
  now include "No count without its denominator". **The landing** leads with the
  evidence and states that the evidence is free and stays free. **/plus** sells
  whole-story answers rather than "the stronger model", and no longer promises
  how the offer ends: renewal terms are decided at the paid launch.

### Added — 19 Indian outlets
Indian Express, Scroll, Deccan Herald, Deccan Chronicle, Telangana Today,
Business Standard, Economic Times, Dainik Bhaskar, Navbharat Times, Maharashtra
Times, Sakshi, Dinamani, Qaumi Awaz, and three new languages: Malayalam
(Mathrubhumi, Madhyamam, Manorama), Odia (Dharitri, Sambad), Assamese (Asomiya
Pratidin). 33 mastheads across English and 12 Indian languages, from 14.

### Fixed
- /about printed a literal `\u2019` in its corrections paragraph.
- Odisha never got a name on the web: the API stamps `IN-OD`, the web looked up `IN-OR`.

### Docs
- `docs/COMPLIANCE-INDIA.md`: the IT Rules digital-media code (and the 2021 stay
  on Rules 9(1)/9(3)), DPDP phasing, CERT-In and consumer protection, laid out for
  a team decision.

## [0.0.94.0] - 2026-09-24

### Changed — `/admin` is drawn, not written
The founders said the dashboard read as prose. Every page is now charts and
panels, with the ledger's honesty rules kept: where a number comes from sits
behind an ⓘ on every panel, every chart turns into its table, a day not counted
is shaded and never drawn as zero, and below 30 a share is a count.

- **Overview** — eight headline tiles (the figure, how it moved against the
  period before as "+3 from 4" off a small base, a sparkline), then supply,
  visits, sign-ups, engagement, money and demand as chart panels: trends with
  the period before dashed under them, stacked splits (what happened to the
  reports fetched, where visits came from, lens opens by lens), ranked bars,
  the way to paying as a funnel, retention as a cohort grid, who reports first
  as a dot plot. Recharts, loaded on `/admin` only (CI checks it).
- **Coverage** (new) — outlets linked by the stories both reported: stories
  reported in two languages, the strongest links, every outlet, and a 3D
  network coloured by language that loads only when opened. Few stories shared
  across two languages while each reports plenty is what the cross-language
  merge hole looks like from here.
- **Labellers, batches, people, controls, audit** — search and filters with
  counts; batches as a progress board; each labeller's hidden checks as a bar;
  a 28-day activity strip per account; switches as ON/OFF state rows; the audit
  log as a timeline by IST day.

### Fixed
- Retention printed "0 came back" for weeks before sign-ins were counted
  (user_days began 23 Sep): those weeks, and a week only part-counted, now have
  no record rather than a zero.
- People called an abandoned checkout a Plus subscriber; only an active or
  retrying paid plan is Plus now, as in the overview's "paying".
- Switching the period quickly could leave a slower, older answer on screen.

## [0.0.93.0] - 2026-09-23

### Added — the founders' dashboard, `/admin`
One place to run the labeller workspace and read the product's numbers, open
only to the founders (`PRISM_ADMIN_EMAILS`; decision D1). Every change made
from it is written to `admin_audit` against the founder who made it.

- **Labellers and batches** — approve, pause, remove (answers kept, every kind
  withdrawn; decision D5), add an account directly, grant or withdraw a kind;
  every batch with its progress, list/unlist, open/close, the language gate;
  review a practice round or test and edit its explanations before publishing
  (still refused while a constant strategy could pass). `tools/label_admin` and
  `label_qualify` run the same code (`common/label_ops`).
- **The ledger** — visits, sign-ups, engagement (with weekly retention), money
  (paying, MRR, the way to paying), demand (hit the free question limit, locked
  lenses, upgrade prompts, languages readers chose) and supply (reports,
  stories, corroboration, **who reports first** — each outlet's first report of
  a story against anyone's, by the outlet's own clock) for 7/28/90 days against
  the period before. Every figure names where it was counted; days before
  counting began are empty, never zero; below 30 a share is printed as a count.
  A weekly CSV for investors.
- **People and controls** — every account with plan, activity and labelling;
  the feature switches as the API sees them (read-only; decision D4); "Collect
  now", audited.

### Added — counting how Prism is used, without knowing who
First-party and cookieless (decision D2): page views by kind of page, arrivals
by where they came from, shares, lens opens, Ask by entry point, the steps of
subscribing, and Ask refusals, as daily totals. Visitors are counted once a day
with a daily-rotating salt that is deleted within two days; no hash reaches the
database. Signed-in accounts record the day they were active, and nothing else
(decision D3). The beacon takes only words from closed lists, caps each visitor
and each address, and counts nothing while Redis is away. The privacy policy
says all of this.

### Changed
- **The same happening is the same incident, whatever day it was reported.**
  The guide and the task said "the same day"; 252 of the 364 candidates in the
  unlabelled cross-language batch are 1–5 days from their seed. Founder
  correction; no existing answer was affected.
- **The labelling guides go only to people who label.** They were in the site's
  public JavaScript; they are now served by the API to accounts that have
  applied (decision G1) and to a batch's own invites. `/label` shows a stranger
  the pitch and "Sign in". CI fails if any guide sentence reaches `.next/static`.

### Fixed
- The Ask limit's IP hash is salted daily. Unsalted sha256 of an IPv4 address
  can be reversed by trying all four billion, which made the privacy policy's
  "cannot be turned back into your address" untrue.
- `label_admin` with several emails ran them in one transaction: a typo in the
  second rolled back the first after it had printed as done.

## [0.0.92.0] - 2026-09-23

### Added — the labeller workspace (`.claude/plans/labeller-workspace.plan.md`)
Every quality gate on the roadmap waits on labels — the quote verdicts, the
cross-language merge tier, X posts — and the last labelling round came back
with its two labellers biased in opposite directions "because nothing made
them" read the guidance. Founder decisions 2026-09-23: open application with
admin approval, language gating, a 90% test per task kind, payment later.

- **`/label`** — sign in (Google or email link), say which languages you read
  well, apply. An admin approves (`tools/label_admin --pending / --approve`).
  Approved labellers see their batches with their own progress and a head count
  of labellers, never anyone's answers.
- **`/label/learn/<kind>`** — every task explained with DO / DO NOT and worked
  examples, readable before applying. The four guides moved out of the task page
  (1,018 lines to 639).
- **Practice and a qualification test per kind.** Practice marks each answer
  and says why. The test: 15 questions drawn at random from a 40-item pool in
  your languages, no feedback until the end, 90% to pass, a fresh draw 24 hours
  after a fail. Work of a kind appears only once its test is passed.
- **A test a lazy strategy cannot pass.** The claims answer key is 58 yes to 1
  no, so `tools/label_qualify` builds known "no" items by construction (the
  quote, asked about another person named in the same article) and refuses to
  publish any pool a constant strategy can pass. Production dry run: 20/20,
  every constant strategy at 50%. Explanations are drafted from each article's
  own attribution and written closed until a founder reviews and publishes.
- **The quote-rendering task** — "same statement in two languages?" and
  "spoken in the language printed?" — so the verdicts' gate is labelled on the
  dashboard, not in a CSV (`tools/gold_renderings --push / --score`).
- **Hidden checks in the work.** A known-answer item every so often; an
  account below 80% on its last 20 definite check answers loses the kind until
  it passes the test again (why 80% and not 90%: `common/label_scoring`).
- `tools/label_admin --board / --qualify / --languages / --list`.

### Security — found by review before any of this shipped
- CRITICAL: a listed batch's key minted an anonymous credential through the old
  `/join` route — no approval, no language gate, no pause. `/join` now refuses
  listed batches and practice/test rounds.
- CRITICAL: dropping a language mid-test made the rest of the draw vanish, and
  the attempt was scored over what had been answered — 3 of 3 is 100%. The draw
  is now authoritative for the attempt's life and scored as a whole.
- A retake never re-draws a question whose answer was already shown; starting
  an attempt is serialised; an answer outside your languages is refused; a
  check item's reply is identical to any other task's.
- The phase 3 migration's downgrade failed on any database where someone had
  practised twice; fixed and verified by hand against real rows.

### Changed
- `robots.ts` disallowed `/label/` — the trailing slash left the workspace
  itself crawlable. Now `/label`, plus a noindex layout.

### Not built, deliberately
- A web admin page. The app has no admin identity a browser can hold (admin is
  a server secret), so a page would mean putting that secret in a browser or
  adding roles to accounts — its own decision. The CLI covers it.
- Payment (founder decision); `ms_spent` is recorded per answer for when it lands.

## [0.0.91.0] - 2026-09-23

### Added
- **One statement printed twice is one quote, and a translation says so**
  (quote-language plan, Phase 1; founder decisions D-quote-1..4). Verbatim is
  checked against the article, not the speaker, so an outlet's own translation
  passes it. When one statement appears in two languages the card now shows it
  once with the other rendering beside it — "The same statement in 2 languages.
  At most one is the words as spoken." — and its fold counts statements, not
  quotes. A quote the model is confident was NOT spoken in the language printed
  is labelled "ಕನ್ನಡ translation", even alone on its card, and its share card
  reads "Translated into Kannada by TV9 Kannada" rather than VERBATIM. The model
  may only downgrade a claim, never assert which language was spoken
  (D-quote-4). One Jev call per speaker card (~$0.0001), verdicts cached as raw
  probabilities in the new `claim_verdicts` table, keyed by quote identity.
  **Shadow only**: `PRISM_QUOTE_VERDICTS` stays off on the API until
  `tools/gold_renderings --score` reads >= 0.95 on a founder-labelled sheet.
- `tools/gold_renderings` — shadow-judge the archive, export a stratified
  labelling sheet, score it against the gate.
- `tools/score_headline_signal` — IDF word cosine against an mE5 embedding of
  the extractor's English headlines. On the founder-reported UNGA pair: 0.329
  against 0.932.
- A cross-language label batch (key `tKECdZfjiL0n`, 150 tasks, 364 candidate
  pairs) — the labels the headline tier has been waiting for since 2026-09-17.

### Fixed
- **A quotation is the one value never translated into English.** The
  extraction prompt ordered every value into English and every quote verbatim;
  for an Indic article those cannot both hold. It names its exception now.
  Bake-off on identical articles, kn+hi: claims kept 0.82 -> 0.90 per article,
  headlines and briefs unchanged, no schema failures; English unchanged.
- **The cascade replay can measure the headline tier.** It titled replayed
  events with the outlet's native title and never copied `headline_by`, so the
  tier found nothing in any replay and could never have been scored on or off.
  (It still cannot be scored on `gold_pairs`: those articles predate the
  English headline field, which exists only from 2026-09-16 — hence the batch.)
- The subject tree placed the archive: 15,903 events for $1.56; all 15,915
  served events now carry a path, including every one created since deploy.

### Not done, deliberately
- The headline tier stays OFF. There is no labelled set it can be measured on
  until the batch above is answered, and this repo's rule is to flip a matcher
  tier on cascade-replay evidence only.
- The repair of the ~621 cross-language twins already on disk is not built.
  About fifteen tables reference an event id — `lens_unlocks` (readers' paid
  unlocks) among them, without a cascade — and a merged-away `/story/<id>` is
  already indexed and shared, so it needs a redirect. Which id survives is a
  product decision, and the plan sequences the repair after the tier's
  threshold is proven.

## [0.0.90.0] - 2026-09-23

### Fixed
- **A quote now says which language it was printed in.** A founder reported that
  a later Kannada report seemed to replace the English quotes on a story. Nothing
  was overwritten: claims are stored per article and never merged. Four things
  composed into it — the extractor canonicalises speaker names to English (10,763
  of 10,766 stored speaker strings are Latin), so a Kannada retelling lands on the
  SAME speaker card; the card was ordered newest-article-first; it shows two quotes
  and folds the rest; and **verbatim is checked against the ARTICLE, not against
  the speaker** (`enrichment/claims.py` asks whether the words are in this article,
  which an outlet's own translation satisfies perfectly). Measured on production:
  93 speaker cards mix scripts, and the fold held whichever outlet published last
  with nothing saying a language was missing.

  The sharpest case is Giorgia Meloni, who spoke **Italian**: Times of India
  printed an English translation, Prajavani a Kannada one, and Prism showed both
  as her exact words under a share card whose honesty line said VERBATIM. Neither
  is what she said — so "prefer English" would have been wrong twice over, and it
  would have emptied the 2,445 events whose claims come only from non-English
  sources, where the Indic quote IS the original.

  Now: every claim carries `lang` from `raw_items.language` (a join, no model call);
  `group_claims` rotates the languages so none can be pushed out of the fold,
  English first for a reader who has expressed no preference; the card prints the
  language beside the outlet in the provenance voice and counts languages the way
  the coverage bar does; a signed-in reader's own language leads the rotation with
  the other rendering beside it, never instead of it; and the quote share card
  reads VERBATIM IN <LANGUAGE> · outlet · date. The label says what was PRINTED
  and never claims which was spoken — that is the next phase, and it is founder-
  ratified to be decided by evidence (one utterance in two languages means at most
  one is the original) before any model is asked.

### Changed
- `common/languages.py` and `web/src/lib/languages.ts` cover every language Prism
  INGESTS, not only the ones onboarding offers, so a Punjabi quote is labelled
  "ਪੰਜਾਬੀ" and not "PA". `web/src/lib/coverage.ts` kept a second, longer copy of the
  same map while the shorter one was what the chips rendered from; there is one
  registry now.
- A reader-specific display order carries each quote's position in the API's array,
  because that position IS the quote's share address — renumbering would have handed
  a Kannada reader a share link whose card showed a different sentence.

### Added
- `.claude/plans/quote-language.plan.md` (founder decisions D-quote-1..4) and
  `.claude/plans/crosslingual-merge.plan.md` — the measured cross-language merge
  hole: 621 event pairs whose two Prism English headlines score >= 0.55, 915 events
  (5.6%), topped by byte-identical headlines. The quote fix lands first because
  merging multiplies mixed-language cards roughly tenfold.

## [0.0.89.0] - 2026-09-22

### Added
- **The subject tree.** A story now carries a path — `civic.crime.violent`,
  `sports.cricket`, `education.exams` — instead of one of ten flat sectors.
  59 nodes, eight roots, three deep where the corpus earned it
  (`common/subjects.py`); `events.subject_path` with a prefix index, so every
  story under a branch is one `LIKE` (migration `b4d18e7c3f20`).
  `sector`/`subsector` stay and are derived from the path, so every reader,
  URL and API response keeps working.
- **Two roots the corpus demanded.** `civic & safety` for crime, accidents,
  community life and weather: 22 % of production sat in `other`, which D3
  never shows as a heading, so a fifth of the product was unreachable.
  Clustered, it is not miscellaneous — ~53 % crime, ~23 % accidents, ~20 %
  festivals and community honours. `education` for exams, admissions and
  institutions, which had been landing in `business/corporate` (an IIM
  admission), `other` (an IB schools conference) and `health` (a NEET answer
  key). Measured on 250 live events: civic 32 %, education 6 %, and every node
  clears the ~30-stories-a-month floor below which a section is a promise the
  product cannot keep.
- **The spine is authored, the depth is derived.** Levels 1–2 are editorial
  judgement — they are the navigation and no clustering can tell you how a
  reader thinks about a beat. Level 3 exists only where 30 days of production
  put it there. Both halves earned their keep: clustering found the festivals
  beat that hand-authoring missed, and hand-authoring rejected what clustering
  proposed — `Asian Games 2026` as the largest sports "category" (a tournament,
  empty by March) and a politics tree split by state (geography is a facet).

### Changed
- Classification places a story with one `choice` per level, the parent fixed:
  eight siblings, then six, then four. The root and every level-2 menu ride in
  the call that already gates and classifies, because Jev answers every
  question in one parallel pass — so depth costs input tokens and no extra
  round trip. Only `tech.security` and `civic.crime` go three deep, and only a
  story that landed there is asked again. Measured $0.00009 an item; the whole
  archive re-places for about $1.30.
- **A parent is a valid resting place** (founder, 2026-09-22). Every child menu
  carries `general`, and a placement below `DESCEND_MIN_CONFIDENCE` stops at
  the parent: `civic.crime` is true about a story we could not split, where a
  guessed leaf would not be. An answer off the menu gives no path at all — an
  unplaced story is visible and fixable; one filed under the wrong root is not.

## [0.0.88.0] - 2026-09-22

### Added
- **Who writes this, and how to correct it.** `/about#accountability` says in
  four lines what a reader and a news policy review both need: every headline
  and brief is written by software from the reports under it and is bylined
  "Headline by Prism", the reporting belongs to the outlets, a quote is the
  article's words or it is absent, and a correction is dated rather than
  silent — with the address that reaches a person. The organisation schema has
  claimed `/about#status` as its `correctionsPolicy` since the schema existed
  and that anchor did not exist: the section it names is this one now, and a
  test fails if the anchor the schema points at is not on the page.

### Changed
- `docs/SEO.md` records what the owner has done (Search Console, Bing, the
  `hello@` alias) and what was decided against (Plausible, for now).

## [0.0.87.0] - 2026-09-22

### Security (H2)
- **The client address is the hop a trusted proxy vouched for.**
  `X-Forwarded-For` reads client, proxy1, proxy2…, and everything left of our
  own proxies' entries is whatever the caller chose to send — so reading the
  first entry gave one script with a rotating header an unlimited supply of
  identities, and the anonymous Ask cap (60 a day an address) was the brake it
  bypassed on its way to the day's shared spend ceiling. The address is now
  read `PRISM_TRUSTED_PROXY_HOPS` entries from the right (Railway = 1; 0
  trusts the socket). A signed anonymous cookie was considered and not added:
  a client drops a cookie as cheaply as it mints a session id, so it would
  have dressed up the same gap.

### Fixed (H9, H10)
- **Every way an item falls out of the pipeline now has a way back.**
  `requeue_stalled` covered two gaps and missed the third: an article whose
  enrichment committed but whose publish to `enriched.items` failed is done as
  far as classification and enrichment are concerned, and only the missing
  membership knows otherwise. It is re-driven now — and recovery is its own
  scheduled job rather than a step inside `run_all`, which meant the cost
  brake (or a budget floor) switched off the one thing that rescues stranded
  items exactly when there are most of them.
- **The dead letters have a reader.** `<topic>.dead` has been written since the
  streams existed and never read; `tools/redrive_dead.py` lists them by error,
  shows one in full, and re-drives the original payload to its live topic —
  dry-run by default, deleting the dead entry only once the publish returned.

### Added
- **An actor has a page.** `/entity/<slug>` lists every record naming one
  person, organisation or place, with the actor's own schema (`Person`,
  `Organization`, `Place`… — the extractor's loose vocabulary mapped, and
  `Thing` rather than a false claim when it is one of production's typos),
  `sameAs` the Wikidata item where one is known, and an `ItemList` of the
  records. The cast chips on a record and on an arc pointed at `/search`,
  which is `noindex`: the most-linked anchors on the site led somewhere no
  engine keeps, so no topical authority accrued anywhere (audit H29).
  A record's `about` now addresses each actor by the hub's own `@id`, so
  record and hub read as one graph instead of two mentions of a string.
  Every actor a chip names has a page — a link that 404s is worse than a thin
  one — but only an actor in three or more records asks to be indexed
  (`INDEXABLE_MIN_RECORDS`); prod has 55,214 entities and 5,995 above the
  floor. `GET /api/v1/entity/{slug}`, `GET /api/v1/sitemap/entities`,
  `entities-sitemap.xml`, and the slug now travels with every entity the API
  returns — identity is folded server-side, where `common.text.slugify` is
  Unicode-aware, never re-derived in a browser where an Indic name would fold
  to nothing.

## [0.0.86.0] - 2026-09-22

### Security (docs/AUDIT-2026-09.md C1, C2, H1, H3, H4, H5, H6, H7)
- **What the Ask agent reads from an article is data, not a rule.** The
  numbered sources and the projection were spliced into the SYSTEM turn of
  `agent-qa`; they now ride in the reader's turn between `<sources>` and
  `<structured>` tags, a sixth rule says text inside them is never an
  instruction, and an article's own closing tag is neutralised so it cannot
  end the block. Probed with a crude override on both Ask models before and
  after (n=4): neither obeyed it either time — this is depth, not a fix for a
  demonstrated takeover. `evals/sync_prompts.py agent-qa` publishes one prompt.
- **The admin token is checked in one place, in constant time, and the
  placeholder refuses to serve.** `require_admin` (`api/deps.py`) replaces
  three inline `!=` compares on `/admin/*` and the gold-set export;
  `assert_admin_token_configured` stops the API at start-up when
  `PRISM_ADMIN_TOKEN` is still `change-me` anywhere but a laptop.
- **Podcast fetches refuse private addresses.** Episode enclosure URLs are the
  publisher's; `podcast_client` carries the same `refuse_non_public` hook as
  the article fetch, on the first request and every redirect hop.
- **CORS previews are this project's.** `https://.*\.vercel\.app` matched every
  tenant on a shared suffix; the regex is now `prism-*-matrixsociallabs-projects`.
- **Security headers on every page**: no framing (the account page's cancel and
  refund are one click each), no MIME sniffing, a year of HSTS, unused browser
  features off. A CSP is deliberately not yet set — see `next.config.ts`.
- **Sign out revokes the session.** `DELETE /api/v1/auth/session` deletes the
  row for the bearer presented; the web's `clearSession` calls it, so the
  token is dead now rather than at its 30-day expiry.
- **A limiter or guard that is down says so.** `ask_burst_ok` and
  `ask_record_spend` log the failure they used to swallow; the Ask guard
  escalates to ERROR after five consecutive failures (still fail-open).

### Web (C6, H8)
- `next` 15.5.20 → 15.5.25 (`npm audit fix`: the critical `next` advisory
  bundle, `sharp`/libvips, `nanoid`, `fflate`). What remains is `postcss`
  vendored inside Next 15 — build-time only — and waits for Next 16.
- **ESLint exists now.** `eslint` + `eslint-config-next` (flat config,
  `npm run lint`, in CI and `make check`): `rules-of-hooks` and
  `exhaustive-deps` had never run here, so every `eslint-disable` comment in
  the tree was silencing a rule that did not exist. Zero problems at the
  first run once six unused bindings were removed.

### Changed (H16, H17, H18, H19, H23)
- **One deadline per model call.** `structured_chat` runs under
  `LLM_DEADLINE_SECONDS` (180 s) and the SDK retries once, not twice: the
  worst case for a hung provider was 2 × 3 × a fallback × 90 s ≈ 13 minutes
  holding an enrichment slot; it is now 180 s, then the message is redelivered.
- **A 429 pauses one model.** The cooldown is per model for rate limits and
  global only for 401/402/403 (the account); the judge model's weekly cap no
  longer stalls the gate, the extractor and the reader's Ask stream.
- **Thread-link verdicts are one round trip** (`executemany`), not one INSERT
  per candidate.
- **The embedding shadow gate is gone.** `classification/shadow_gate.py`,
  `PRISM_GATE_MODE` and the log line: every gated item paid one embedding to
  log a score whose calibration (2026-07-20, n=500 balanced: AUC 0.67, 0.72
  contrastive; at ≤3 % content loss it gated ~5 % of junk) had already ruled
  out enforcing it. The verdict lives here now.
- The `perspective-impact` prompt (merged into event-analysis long ago) is
  deleted from the fallbacks and from the Langfuse sync list.

### SEO / GEO (H28, H30, H31, Q5)
- **Records carry an image again — their own.** `NewsArticle` names the
  record's OG card (`/story/<id>/opengraph-image`, 1200×630), never the
  publisher's photograph; Top Stories and Discover do not consider a record
  without one.
- **The archive is in a sitemap.** `records-sitemap.xml` lists every served
  record from `GET /api/v1/sitemap/records` (one file to 50,000 URLs); the
  general sitemap stopped at the freshest hundred, so most of the corpus was
  invisible to crawlers within days.
- Visible dates are `<time datetime>`; `BreadcrumbList` (Prism → subject →
  record) on every record; `ContactPoint` on the organisation; a canonical on
  `/`; record and arc pages render once a minute (ISR) instead of per request.
- **Training crawlers are refused** (`Google-Extended`, `CCBot`,
  `Applebot-Extended`, `Bytespider`, `meta-externalagent`); the citing
  crawlers stay allowed. Founder decision; the trade-off is in `robots.ts`.

### Correlation (C3, C4)
- **One event per article is a constraint** (migration `a7c3e91d4b28`), and
  match-or-create runs under an advisory lock, so two consumers serialise on
  the database rather than on the deployment rule "correlation must stay at
  concurrency 1" that lived in two comments. Prod had 0 of 20,127 memberships
  in two events; the rule had held by luck of topology.
- **A replayed message resumes.** After a failure past the first commit the
  stream redelivers, and the guard used to return on seeing the membership —
  leaving the projection stale and the analysis never marked. It now skips
  the match and still rebuilds, briefs and marks.

## [0.0.85.0] - 2026-09-22

### Added
- **Typed decisions on Jev.** The relevance gate and the classifier can be one
  call to TypeSafe's Jev (`typesafe/jev-1.13`, OpenRouter's alpha Decisions
  API, the same key): ten typed questions — event, not-news, sector, sub-domain,
  Indian state, country, language, cyber, markets, fast lane — answered in one
  ~0.4 s pass with a probability each, folded into the same `GateResult` and
  `ClassificationResult` the LLM pair writes. `common/decisions.py` is the
  client (quota, retry and dead-letter semantics as `common/llm.py`, cost on
  every trace); `classification/decide.py` builds the questions from the
  taxonomy and the state table and holds the crossing points, each measured.
  Off by default: `PRISM_DECISIONS_MODE=shadow` runs Jev beside the pair and
  logs `decision_shadow` with both verdicts per field; `live` lets it answer,
  with `PRISM_DECISIONS_MIN_CONFIDENCE` sending the least-sure items back to
  the pair. Measured 2026-09-22 (`tools/bakeoff_decide`, 450 prod items the
  pair had labelled, 150 each en/kn/hi): gate agreement 77/89/85 %, sector
  90/90/83 % — Kannada holds — and where they disagreed on `business` and
  `markets` the LLM was the one wrong (a school shooting and a co-op's ₹51-lakh
  profit tagged market-moving). Gold sets: relevance 27/27, sector 31/32,
  sub-domain 12/13. Cost ≈ $0.00013 an item against ≈ $0.0008 for the two
  LLM calls. `evals/run_all.py --backend decide` runs the gold sets on it.
- **The pair judges on Jev.** `PRISM_JUDGE_BACKEND=decide` puts the clip
  judge, the X-post judge and the story veto on one Jev choice or noul each.
  Clip judge on the 42 gold pairs still in prod: event-precision 1.00, recall
  0.75, 3-way accuracy 0.88 (the LLM's cached verdicts: 1.00 / 0.56 / 0.71).
  Story veto on the 1,147 ratified pairs: keep-recall 0.88, separation 0.89;
  head to head on 162 the LLM keeps more (0.98 / 0.79) and Jev separates
  more (0.86 / 0.87) — a trade the founder chooses, so the default stays
  `llm`. Verdict caches carry the model, so a flip re-judges nothing settled.

### Changed
- **One pair judge.** `podcasts/judge.py` and `xposts/judge.py` were the same
  function twice; `common/pair_judge.py` is the one copy, and it judges pairs
  concurrently (four at a time, as the veto always did) and writes verdicts in
  one batched round trip where the copies asked one pair at a time and wrote
  one row at a time. Its failure path also logs now: the copies wrote
  `event=` into structlog's own message key, so a failed verdict raised
  `TypeError` inside the handler and took the run with it.
- **The classification write is one conditional UPDATE** (`... WHERE relevance
  = 'pending'`), not a re-SELECT and an ORM flush: a replayed message or a
  second worker that held the same item across the model call can no longer
  flip a settled row, and the stage does one round trip less per item. The
  feed-state stamp and the body cap are named helpers; results are copied,
  not mutated.

## [0.0.84.0] - 2026-09-21

### Added
- **X as a signal tier.** Posts from an allowlist of official accounts (the
  ministries, regulators, exchanges and the press office — never outlets,
  never the firehose) are polled by since_id every ten minutes, attached to
  the event they are about (a post that links a report we hold resolves
  exactly; otherwise kNN + cast/title evidence + a cached pairwise judge, one
  event per story, rematched over a 72 h hold so a post that precedes the
  outlets attaches when the story arrives) and shown as written in a new
  record section **On X** after Heard on — avatar, name and @handle to the
  profile, the time to the post, the X mark, *View on X*, and one mono line
  *First on X* when the earliest post strictly precedes the earliest report.
  Signal, never coverage: `event_x_posts` is a side table, so nothing in
  corroboration, trending or the feed sees it. Attached posts are re-checked
  weekly and a post gone on X is gone here. Off until `PRISM_X_ENABLED` and
  `X_BEARER_TOKEN` are set on the worker (shadow) and, after
  `tools/gold_xposts` reads ≥ 0.9, on the API. X bills $0.005 a post read;
  the allowlist is ≈ $2/day. `xposts/`, migration `f1c4a7d92e35`.
- **Origin feeds.** The Reserve Bank of India's press-release RSS is a source
  (deterministic finance sector; its zone-less pubDate is read as IST). PIB
  and SEBI are registered but off, with the measured reasons beside them.

### Changed
- Railway now redeploys on `podcasts/**` and `xposts/**` changes.

## [0.0.83.0] - 2026-09-21

### Added
- **The subscription's whole life on the account page.** Cancelling a monthly
  plan opens one sheet: the truth first (you keep Plus until the date), an
  optional reason, ONE offer matched to it — a pause of 1–3 months (Razorpay
  pauses at once, the worker resumes it on the day) or the yearly saving
  starting the day the month ends (a new subscription with `start_at`; the
  monthly is stopped at cycle end once it is authorised) — and "Cancel anyway"
  beside it at equal weight. The Refund policy's seven days on yearly/founding
  is one click on the plan card (Razorpay refunds the latest invoice's payment
  in full, normal speed; the plan ends at once). **Payments** lists every paid
  Razorpay invoice with its hosted link. `GET/POST /billing/{pause,resume,
  refund,history}`; `subscriptions` gains `current_period_start`, `refund_id`,
  `paused_until`, `starts_at`.
- **Search and answer-engine visibility.** `/feed`, `/sector/<slug>` and
  `/trending` are server-rendered (the rows are in the HTML a crawler receives;
  they were a skeleton), each with one `h1`, a canonical and an `ItemList`;
  `NewsArticle` JSON-LD on records now carries `isBasedOn` (the reports),
  `about` (entities) and the publisher by `@id`; story arcs carry `hasPart`;
  every page carries the `NewsMediaOrganization` + `WebSite` graph; a Google
  News sitemap (`/news-sitemap.xml`), `/llms.txt`, a web manifest, theme
  colours, `max-snippet`/`max-image-preview` directives; `/search` is
  `noindex`; the sitemap lists subjects and stories; the worker pings IndexNow
  hourly with what changed. `docs/SEO.md` records it and the owner's checklist.

### Changed
- **Every email in the record's voices.** The shell wore the retired world
  (Fraunces, IBM Plex Mono, warm ivory, the three-lens bar — a gradient by
  another name). Now: masthead with the mark, a mono meta line, the title in
  Newsreader, Hind body, facts on hairlines with mono labels, one accent
  button, a mono footer. New moments: cancel confirmed at once, paused, back
  on, yearly scheduled, ended (never "you keep Plus until" a date that has
  passed), refunded; nothing is sent on top of a refund.
- The Razorpay checkout prefills the account's email and locks it: Razorpay
  builds its customer, and addresses every invoice, from what is typed there.
- The Refund policy describes the button, the window and Razorpay's 5–7
  working days to the original method; `LEGAL_UPDATED` 2026-09-21.
- Unknown `/sector/<slug>` addresses 404 instead of rendering the whole chart
  under the root title.

## [0.0.82.1] - 2026-09-18

### Changed
- **Spectrum, wave 3 — the record.** The story page is rebuilt in the new world: a header
  that answers how current and how supported (status pill · updated · subject, the title
  in the record voice, the summary with entity marks, monograms + coverage bar + counts),
  one segmented lens control (keys 1/2/3 kept), then six sections in one order — The
  record · What changed · Who said what · How it unfolded / Related reporting · Why it
  matters · Coverage — and Ask beneath the evidence. Desktop rails: "On this story" and
  the reports as cards; phone: a back bar and a thumb bar with Ask and Share.
- **Who said what** is speaker cards: avatar, name, quotes in italic Newsreader, the
  outlet chip, time, `[n]`, "Open at the quote ↗" and "In the article"; two quotes per
  speaker, the rest on request.
- **Reports** are cards with the outlet's favicon, name, time and its own headline;
  "What changed" lists them as a timeline with the same icons.
- **Entity marks:** the story's named entities are underlined once each in the summary,
  the brief and the watch points; hover or tap opens a card with the kind, how often they
  are quoted here, and "All stories about X".
- Publisher photographs are gone from the record, the share card and the JSON-LD.

### Added
- `SourceRef.code/origin/language/publisher/domain` and `OutletRef.domain` from the source
  registry; outlet favicons are drawn from the outlet's own site with the monogram as
  the fallback.

## [0.0.82.0] - 2026-09-18

### Changed
- **Spectrum, wave 1.** The Reservation Chart is retired; DESIGN.md v3 records the new
  world. Tokens are generated into `globals.css` from `design/tokens.json`; the fonts are
  Newsreader (record), Hind (reading, every script) and JetBrains Mono (provenance). The
  shell is rebuilt: a desktop top bar with a visible search field, a phone masthead, the
  bottom tabs Today · Stories · Search · Watchlist · You, and one subject navigation that
  is chips on the phone and a rail on desktop.
- **Today** is rebuilt on the new story row: subject or place · time since the last
  report · languages; the title in the record voice; what changed; then outlet monograms,
  the coverage bar with its count, and the lens dot. Single-source rows are dashed.
  Publisher photographs are gone from every row. Desktop adds a "Developing over days"
  rail and a legend that teaches the record's glyphs.

### Added
- `FeedItem.outlets` and `SourceRef.code/origin/language` from a cached source registry,
  so the coverage bar and monograms are drawn from facts of the source, not a rating.

## [0.0.81.30] - 2026-09-18

### Fixed
- The morning's "empty responses" were Gemini refusing crime reports on content policy
  (`PROHIBITED_CONTENT` / `SAFETY`, 13 of 44 gate calls in one window) and the stream
  redelivering each five times as if the provider were down. A refused article now goes
  once to `PRISM_MODEL_FALLBACK` (glm-5.3-flash), which answers it; with the fallback
  unset the call fails permanently instead of round-tripping the queue.

## [0.0.81.29] - 2026-09-18

### Fixed
- Gate, classification, extraction and Ask moderation are back on gemini-3.1-flash-lite.
  The morning's empty OpenRouter envelopes were upstream bursts, not the model: they hit
  gemini-3.5-flash (6x the price) on 70% of gate calls twenty minutes after the switch,
  while the lite answered every probe. `llm_empty_response` now logs the envelope's
  error object so the next burst is diagnosed rather than routed around.

## [0.0.81.28] - 2026-09-18

### Fixed
- "In the article" now appears on every verified quote. Claim offsets are measured on
  whitespace-flattened article text, but the ticket sliced the raw text, so any quote
  after a paragraph break (12% of live claims) lost its context.

## [0.0.81.27] - 2026-09-18

### Fixed
- Strip PostgreSQL-incompatible NUL characters recursively from otherwise valid
  model JSON, preventing summaries or entity names from dead-lettering enrichments.

## [0.0.81.26] - 2026-09-18

### Fixed
- Treat provider completion envelopes with no choices as transient empty responses,
  so the stream retries them instead of permanently dead-lettering the article.

## [0.0.81.25] - 2026-09-18

### Fixed
- Replaced the failing Gemini 3.1 Flash Lite defaults for relevance, classification,
  extraction, and Ask moderation with the production-probed Gemini 3.5 Flash model.
- Send minimal reasoning on the first request to models that require it, avoiding a
  rejected request and noisy provider error on every structured pipeline call.

## [0.0.81.24] - 2026-09-17

### Added
- Canonical URL identity for ingested articles, with versioned normalization,
  duplicate reuse across tracking variants, a safe dry-run backfill, and a migration
  that preserves every publisher URL shown to readers.
- Durable freshness clocks for classification and first story visibility, plus API
  health telemetry for stage latency, oldest pending work, stream lag, and dead work.
- Conditional RSS polling with ETag and Last-Modified support, bounded feed
  concurrency, per-feed watermarks, isolated failures, and a five-minute default.
- Invite-only labelling support for current story-boundary and same-event sets, with
  coverage-aware scoring that refuses to bless an incomplete evaluation.

### Changed
- Story routes now fail closed while the held-out boundary evaluation is pending:
  readers see related coverage under review, never an unverified chronology or causal
  branch map. The API exposes the provisional boundary state explicitly.
- Transient dependency failures remain claimable in Redis instead of being converted
  into false permanent deaths after an arbitrary delivery count. Permanent failures
  retain their error and delivery metadata in the dead stream.
- Trending and landing surfaces now distinguish verified developments from related
  coverage, and product documentation records the evidence threshold required to
  restore timelines.

### Fixed
- Article extraction, event matching, and duplicate detection now agree on one URL
  identity without collapsing meaningful publisher query parameters.
- RSS timestamps are normalized to UTC before freshness comparisons, preventing naive
  and aware datetime mismatches from silently stalling feeds.

## [0.0.81.23] - 2026-08-03

### Fixed
- **Stories were topic blobs, not stories.** The Leiden partition ran on the same
  0.15 edge floor as the BFS timeline, and shared-actor edges say WHO, never WHAT
  HAPPENED — so one 58-event "story" was SC contempt notices, a TASMAC white paper,
  the Southern Zonal Council, the Chennai Mayor's cyberbullying complaint and CM
  Vijay lobbying Ford. All of Tamil Nadu politics, under one headline. Another held
  73 events spanning four days of national politics.
- `PARTITION_MIN_EDGE_WEIGHT = 0.50`, separate from `threads.STORY_MIN_EDGE_WEIGHT`
  which stays at 0.15 for the BFS timeline. Measured on the live graph (18,490
  events, 1,312 edges):

      floor   multi-event stories   largest   stories >=30
      0.15            146              80           8
      0.50            159              29           0
      0.80             94              10           0

  A strict improvement — **more** stories AND no blobs, because cutting weak edges
  splits a mega-community into real stories rather than deleting it. The CJP
  material separates into a 29-event political-response story and an 18-event
  medical/legal-aftermath story, both keeping their Hindi members.
- Resolution was the obvious lever and is the wrong one: sweeping it 1.0 -> 8.0 only
  moved the largest story 73 -> 25 and never changed the singleton count at all.
  The edges were the problem.

## [0.0.81.22] - 2026-08-03

### Fixed
- `enrichments.model` now records the provider actually called. It was hardcoded
  `f"ollama:{extract_model}"` while `llm_provider` defaults to `openrouter` and the
  OpenRouter key is set on the worker — so every row named a provider that had
  never been billed. Spend was being attributed to the wrong vendor, and a cost
  investigation on 2026-08-03 read the column and reached the wrong conclusion.
- The prefix is load-bearing, not decorative: `correlation/consumer.py` and
  `tools/scratch.py` both test `startswith("deterministic:")` to identify CVE
  records, which must never be fuzzy-matched. `deterministic:` is unaffected.

## [0.0.81.21] - 2026-08-03

### Fixed
- **The dateline now prints when the news happened, not when Prism looked.**
  `events.last_updated_at` is set to `now()` on every projection rebuild, so it
  records the ingest batch — the feed printed one identical timestamp against every
  story on the page, and **13,657 of 17,385 events (79%) were more than six hours
  from their newest article**, one by 7.7 hours. The projection now carries
  `latest_published_at` and the UI reads it through a single `newsTime()` accessor,
  falling back to `last_updated_at` where no article has a publication time.
- The serializer already used the event's own clock for RANKING, with the comment
  *"Recency = when the event happened, not when we ingested it"*. That principle had
  simply never been applied to display.

## [0.0.81.20] - 2026-08-03

### Fixed
- **"Single-origin" now means one masthead, not one country.** The flag warns a
  reader that only one newsroom is carrying a story and nobody has corroborated
  it — but it was computed as `len(origins) == 1` where origins are source
  COUNTRIES. On an India-first feed that is true of almost everything: it fired on
  **1,039 of 1,070 multi-article events (97%)**, so the warning appeared on nearly
  every story and told a reader nothing. Counting distinct publishers it fires on
  **612 (57%)**, which is the case actually worth flagging.
- Publishers rather than source slugs, so The Hindu's six regional feeds count as
  one newsroom. Two feeds of one masthead are not corroboration.

## [0.0.81.19] - 2026-08-03

### Fixed
- **The headline and the summary now describe the same article.** An event's title
  is copied from its FOUNDING article at creation and never changes, while its
  summary was taken from whichever article joined most recently — so for any event
  with more than one member the two described different news. Measured on
  production: **830 of 1,054 multi-member events, 79%**.
  Found by opening the live feed: the lead story read *"AAIB explains to SC why
  AI171 crash report is getting delayed"* above a summary about a seafarer missing
  in the Black Sea, because one late member had wrongly merged on the shared entity
  "Supreme Court". One bad merge at the tail replaced the whole event's summary.
- **Every DB-backed test was passing by luck of ordering.** `asyncio_mode = "auto"`
  gives each test a fresh event loop while `common/db.py` holds a module-level pool,
  so a connection opened on one test's loop and reused by the next raises
  `RuntimeError: got Future attached to a different loop`. Because the test modules
  guard on `_db_reachable()`, that crash surfaced as **"no database" and SKIPPED** —
  green, and testing nothing. conftest now disposes the engine between tests.

## [0.0.81.18] - 2026-08-03

### Fixed
- `tools/repair.py --titles` now cleans **`raw_items.title`**, the source, not only
  the derived copies in `events` and `stories`. Fixing copies alone is why this
  defect returned: 119 raw_items still carried HTML entities from before the
  `clean_text` choke point existed, and the 0.0.81.16 sweep copied one straight into
  a new event's title, because `INSERT INTO events ... SELECT ri.title` takes it
  verbatim. Applied: 121 rows unescaped, all four columns now at zero.
- Found by watching the first 90 minutes of resumed ingestion rather than by a test.
  Fresh fetches were clean throughout (0 escaped titles in 3 hours) — the forward
  fix works; the reintroduction came from a repair reading unrepaired history.

## [0.0.81.17] - 2026-08-03

### Fixed
- `test_the_positive_rate_is_what_the_measurements_assumed` claimed 18% positives in
  its docstring while asserting 14-17%. The set grew from 156 pairs to 398 in
  0.0.81.14 and the rate moved to 15.3% (61 of 398); the assertion was updated then
  and the prose was not. A test whose docstring disagrees with its assertion is
  worse than an undocumented one, because the docstring is what gets believed.

### Operations
- **Ingestion re-enabled** (`PRISM_INGESTION_ENABLED=true`). It had been off since
  2026-07-30 while the clustering was repaired, leaving the feed serving news
  almost four days stale. Safe to resume now: replayed over 1,428 articles the
  current matcher produces 40 clusters against 41 real events, and
  `PRISM_VETO_ENABLED` stays false so the hourly LLM pass cannot burn credits for a
  refinement that reached a reader roughly never.

## [0.0.81.16] - 2026-07-31

### Fixed
- A repair target now always keeps its **founding article**, so no event is ever
  left holding nothing. At 6 targets this never came up; at 252 it hit 14 events
  and the rehearsal refused the whole plan.
- Deleting those rows was the obvious fix and would have been wrong. Traced on
  production, the 14 are referenced by 17 `perspectives` and 27 `impacts` whose
  foreign keys are `ON DELETE NO ACTION` (the delete simply fails), by 2 stories as
  `hero_event_id`, and by **308 stories inside `stories.member_event_ids` — a jsonb
  array with no foreign key, so nothing cascades** and 308 storylines would have
  silently pointed at events that no longer existed.

### Changed
- **Ran the wider repair sweep on production.** 252 over-merged news events became
  687; 240 events created, 664 memberships moved, 45 retitled, 616 casts rebuilt.
  Verified after: 0 empty events, 0 orphaned articles, **0 stories with a dangling
  member_event_id**, memberships unchanged at 18,632, no event above 50 members.
  On the labelled slice B-cubed precision 0.8017 -> 0.8341 and macro purity
  0.9223 -> 0.9347.

## [0.0.81.15] - 2026-07-31

### Measured (and NOT shipped)
- A headline-agreement gate on the `entity_overlap` path was built, tested and then
  **discarded**. On held-out pairs it looked like a clear win — precision
  0.629 -> 0.833, wrong merges 13 -> 4, Cdet 0.260 -> 0.120. Replayed through the
  real matcher over 1,428 articles it lost badly:

      clusters (41 gold)        40  ->  80
      B-cubed recall        0.8227  ->  0.5178
      articles rejoining a
        story that exists      346  ->  124

  Predicted recall cost 9%; actual 37%. It took cluster count from near-perfect to
  double.
- The cause is compounding, which pairwise scoring cannot see because it has no
  state: every rejected merge starts a NEW event, that event becomes a smaller
  wrong candidate for the next article, and the story shatters. Recorded in
  `tools/gold_pairs` so the next person measuring on those labels reads it first.

## [0.0.81.14] - 2026-07-31

### Added
- A second independent random batch in `tools/gold_pairs` — 35 more uniformly
  sampled seeds, 242 more labelled pairs. **398 pairs, 61 positive** total.
- The two batches agree closely (P 0.613/0.629, R 0.679/0.667), which is the best
  available evidence that the sample is representative, and it makes batch 1 a
  legitimate train half and batch 2 a legitimate test half.

### Measured
- **First honestly-validated improvement.** An IDF-weighted word cosine over titles
  — not production's character trigrams — fitted on batch 1, frozen at 0.39, tested
  on batch 2: fit F1 0.723, test 0.692. A small gap, so it transfers. The same
  feature tuned on the biased slice scored 0.427 here.
- Against production on held-out data: `P 0.629 -> 0.944`, and **intersecting the
  two makes zero false merges in 242 pairs**, eliminating all thirteen of
  production's. By detection cost (a wrong merge weighted 4x a missed one) intersect
  scores 0.074 and cosine-alone 0.083, against production's 0.260.
- But the signals are largely redundant — the cosine uniquely catches 2 true pairs
  where production uniquely catches 7. It is a CONFIRMING signal, not new recall,
  and where to apply it needs a per-path breakdown that does not exist yet.

## [0.0.81.13] - 2026-07-31

### Added
- `tools/gold_pairs.py` — 156 hand-labelled same-event judgements over a **uniformly
  random** sample of 25 news articles, each surrounded by a deliberately over-broad
  candidate net. The counterpart to `gold_labels`, which covers only the six largest
  events and therefore cannot support a corpus-level claim.

### Measured
- On an unbiased sample, production scores **pairwise precision 0.613, recall
  0.679**. Over-merge (12 wrong merges) still slightly outweighs under-merge (9
  misses) — correcting the conclusion drawn from the biased slice, which had
  suggested fragmentation was now the dominant failure.
- **Pair completeness is 100%**: all 28 true pairs appeared in the candidate net.
  The matcher sees every sibling it fails to merge, so candidate generation is not
  the defect and blocking/LSH would buy nothing. That deletes a planned workstream.
- **A threshold tuned on the biased slice does not transfer.** An IDF-weighted title
  word-cosine picks 0.12 there and scores F1 0.427 on the random sample — worse than
  the cascade it would replace. The two sets have different negative distributions.
  Tuned on the random sample the same feature reaches F1 0.739, but that is fitted
  and evaluated on the same 156 pairs and is therefore optimistic. The set needs to
  grow before it can honestly do both jobs.

## [0.0.81.12] - 2026-07-31

### Fixed
- `tools/scratch --apply-plan` batches its writes. It issued one round trip per
  move — roughly 963 for a 1,428-move plan — and over the Railway public proxy the
  transaction stayed open long enough for the connection to be dropped mid-flight.
  `executemany` pipelines them into a handful of round trips **inside the same
  transaction**, so the repair stays all-or-nothing. A 1,428-move rehearsal now
  takes 30 seconds instead of timing out.
- That fix is what let the rehearsal reach its own assertions, which then **rejected
  the 252-event sweep**: 14 target events would have been left holding zero
  articles while their rows survived, dangling in feeds and trending. Caught before
  any write; the first repair had 0 of 6, so this only appears at scale.

## [0.0.81.11] - 2026-07-31

### Added
- `tools/scratch --min-members N --written-before DATE`, so the repair sweep is a
  parameterised operation rather than a hardcoded threshold of 20.
- The target query now **excludes CVE records**. They are one-event-per-CVE by
  construction (`find_event` returns early on `cve_record`), so replaying them can
  only reproduce what is already there — 12,788 of 16,732 events for no possible
  change. This is the difference between a sweep of 252 events and one of 13,040.

### Measured
- The corpus is **not** broadly fragmented, which the raw ratio suggested. Split by
  kind: CVE 12,788 events / 12,802 articles (1.001 per event, correct by design)
  versus news 3,962 events / 5,830 articles (1.471). Near-identical titles sitting
  in different events over six days: 12 pairs, **all CVEs, all correctly separate**.

## [0.0.81.10] - 2026-07-31

### Fixed
- **Ran the historical re-clustering repair on production.** The six events with
  >=20 members became 76; 110 of their 171 articles rejoined a story that already
  existed. Measured before and after against the hand labels:

      B3 precision  0.2908 -> 0.8017
      B3 F1         0.4440 -> 0.7313
      macro purity  0.4842 -> 0.9223
      clusters      6      -> 71   (56 real events)

  Corpus-wide: events with >=50 members 0, largest event 48 -> 30, orphaned
  articles 0, memberships unchanged at 18,632. The replay predicted these numbers
  exactly before anything was written.
- Gold labels are now keyed by **article id** rather than by position. The
  positional version broke the instant the repair moved articles between events —
  the scorer correctly refused to score rather than misaligning, but ground truth
  about an article belongs to the article, and nothing that re-clusters should be
  able to invalidate it.

## [0.0.81.9] - 2026-07-31

### Added
- `tools/scratch --score` replays the labelled articles through the real
  `find_event` and scores the result, instead of printing cluster sizes for a
  human to read.

### Discovered
- **The over-merge in production is historical damage, not a live defect.** Same
  171 articles, same labels: production as stored scores B-cubed precision 0.2908,
  purity 0.4842, 6 clusters. Replayed through today's matcher it scores **0.8017 /
  0.9223 / 71 clusters**, with 110 of 171 articles rejoining a story that already
  exists. The 0.29 was written by code predating the 0.0.79-81 fixes.
- **Today's matcher errs toward fragmentation** (71 clusters against 56 real
  events), which is the opposite failure. The `ent_cos` rule measured in 0.0.81.7
  raises precision and tightens the window, so it would push the live failure
  further in the direction it is already wrong. Not shipped.
- Docstrings in `tools/gold_labels.py` and `tools/score_clustering.py` now state
  which of the two numbers each measures, because reading 0.29 as "the algorithm is
  broken" is what nearly caused the wrong fix to ship.

## [0.0.81.8] - 2026-07-31

### Fixed
- **The entity matcher stopped scanning the whole corpus per article.** Its
  corroboration subquery had no parameterised path in, so Postgres materialised
  (event, entity) over every membership on each ingest — measured on production at
  51,840 rows sorted with a 2,952 kB external merge to disk. It is joined on
  `ee.entity_id = d.id`, so only this article's actors can ever survive; pushing
  that filter inside is exactly equivalent because the aggregate is already grouped
  by entity_id. **273.7ms -> 5.9ms, output verified identical (193 rows = 193).**
- Added the missing `event_memberships(article_id)` index. The table carries
  UNIQUE(event_id, article_id), so nothing led with article_id and every "which
  event holds this article?" lookup was a sequential scan — on the per-article path
  in both `_match_by_url` and `_match_by_entities`.

## [0.0.81.7] - 2026-07-30

### Added
- `tools/tune_entity_rule.py` — scores candidate entity-match rules over all 14,535
  pairs of the labelled articles in seconds, with no database writes and no
  re-clustering. The fast loop for changing the matcher.

### Measured
- **A rule that strictly dominates the one in production.** `ent_cos >= 0.45,
  n_shared >= 2, within 48h` versus production's
  `sum(1/df) >= 0.15 AND (max(1/df) >= 0.1 OR n_shared >= 4)`, like for like:
  precision 0.678 -> 0.867 (+28%), recall 0.133 -> 0.243 (+83%), wrong merges
  39 -> 23 (-41%), Cdet 0.0475 -> 0.0385 (-19%). Better on every axis, not a trade.
- The load-bearing change is replacing `max(1/df)` with a cosine over the full
  log-IDF entity vector. A max rule merges on the single rarest shared actor, so
  one coincidence carries the whole decision.
- Contradicting the literature on this corpus: removing the `BROAD_SHARED = 4`
  branch added in 0.0.80.5 makes things WORSE (Cdet 0.0481 vs 0.0475). It stays.

## [0.0.81.6] - 2026-07-30

### Added
- A hand-labelled gold clustering (`tools/gold_labels.py`) for the six largest
  production events, 171 articles read in publication order and assigned to the
  56 real-world events they actually belong to, plus `tools/score_clustering.py`
  to score production against it.
- **Baseline, measured: B-cubed precision 0.29, macro purity 0.48, 6 predicted
  clusters against 56 real events.** The worst cluster holds 22 distinct stories in
  49 articles. The scorer ranks the six exactly as reading them did — Assam floods
  cleanest at 0.86 purity, the CJP protest cluster worst at 0.20 — which is the
  metric agreeing with a judgement made before it existed.
- Deliberately a regression suite, not a corpus sample: these six were chosen
  because fusion is worst there, so B-cubed recall starts near 1.0 by construction
  and is not meaningful. Precision, purity and the cluster count are.

## [0.0.81.5] - 2026-07-30

### Added
- `correlation/cluster_metrics.py` — B-cubed, macro cluster purity, cluster counts
  and a TDT-style detection cost, so the next change to the matcher can be argued
  against a number instead of against a reading of a few clusters. Every threshold
  in `clustering.py` was picked by judgement; that caught the catastrophic failures
  and missed the subtle ones, and cost one revert (`MIN_TOP_IDF` shipped in
  0.0.80.0, walked back in 0.0.80.5).
- B-cubed **precision** is reported separately because it is the over-merge signal,
  and MUC is deliberately absent because it over-rewards merging — on the standard
  benchmark two systems 7.4 CEAF-e points apart both score above 98.8 on MUC.
- `detection_cost` defaults `c_fa` to 4x `c_miss`: an event that absorbs an
  unrelated story is a visible defect, two events that should have been one is a
  mild annoyance. F1 assumes those cost the same; they do not.

## [0.0.81.4] - 2026-07-30

### Fixed
- **A party is one entity, not two.** Outlets mix "BJP" with "Bharatiya Janata
  Party" freely, often inside a single article, and the two were separate rows:
  measured on production, bjp 176 articles vs bharatiya-janata-party 234, cjp 54 vs
  cockroach-janata-party 430, plus dmk/nda/tvk and three singular-plural org pairs.
  Each half carried half the document frequency, so the matcher's 1/df weighting
  scored a national fixture as twice as distinctive as it is — the opposite of what
  the IDF weighting exists to do. Folded by hand in `common/entity_aliases.py`.
- Folded by hand and NOT by an initialism rule, deliberately: in this corpus "BRS"
  initialises both Bharat Rashtra Samithi and the Boston Red Sox, and "CJP" also
  initialises four other organisations. A regression test asserts brs stays unfolded.

## [0.0.81.3] - 2026-07-30

### Added
- `PRISM_VETO_ENABLED` master switch for the grounded storyline veto, mirroring
  `PRISM_INGESTION_ENABLED`. **Set to false in production.**

### Fixed
- The hourly veto pass was paying for LLM work that almost never reached a reader.
  It loses twice: `persist_veto_overlay` publishes only if its base run is still
  current, and with a 15-minute base cadence against a ~13-minute veto it loses
  that race roughly half the time; and when it does win, `persist_base_run`
  unconditionally republishes with `veto_state='pending'` on the next tick, so the
  refinement is discarded within 15 minutes. Measured on production: of 10 retained
  partition runs exactly one carried an applied veto, and it survived 4m33s. The
  switch stops the spend; the structural fix (carry a previous run's veto decisions
  forward through the base pass) is deliberately not attempted here, because the
  veto's output has been observed exactly once and has not been judged worth keeping.

## [0.0.81.2] - 2026-07-30

### Fixed
- **Every development in a storyline is reachable again.** `BranchTree` listed a
  story's members as plain `<div>`s — titles that look tappable and aren't — so
  `/trending/{slug}` was a dead end. That was survivable while the event page
  carried its own timeline linking to siblings; 0.0.81.1 removed it, which left
  collapsed branch developments with no inbound link anywhere in the app. Spine,
  branch and satellite rows now link to `/story/{id}`; the development you are
  already on stays inert, and the branch toggle stays a button.

## [0.0.81.1] - 2026-07-30

### Fixed
- **One story, one timeline.** The event page and the story page each rendered
  "the story so far", but computed it from different member sets: the event route
  called `story_timeline(event_id)` against the LIVE partition, while
  `/trending/{slug}` builds the same arc from the story's FROZEN
  `member_event_ids`. The two could legitimately disagree about which
  developments exist. The arc belongs to the story, so the story page owns it and
  `GET /api/v1/events/{id}` no longer returns `story` at all — which also takes a
  Redis lookup and a partition/BFS assembly off the most-viewed route.

### Removed
- `EventDetail.thread` and `EventDetail.related`. The timeline superseded both in
  0.0.65 and no component ever read them. `fetch_thread` / `related_developments`
  stay in `correlation/threads.py` — still tested, still useful to the graph work.

## [0.0.81.0] - 2026-07-29

### Fixed
- **The entity feedback loop is closed.** `event_entities` is cumulative, so an
  actor arrived when an article was absorbed and stayed forever — every bad merge
  permanently widened what the event could match, and one event reached 978
  actors. New `article_entities` table lets the matcher ask how many of an event's
  OWN articles name an actor, so one inherited from a single mistaken member
  carries no weight. Backfilled from existing extractions; no LLM cost.

## [0.0.80.5] - 2026-07-29

### Fixed
- **A regression from 0.0.79.1.** Requiring one individually-specific shared actor
  rejected real stories: an article sharing eight actors with its event was
  refused because its rarest shared actor sat at df 12, just past the df<=10 the
  threshold implies. A broad cast overlap now satisfies the guard on its own.

## [0.0.80.4] - 2026-07-29

### Fixed
- A shared storyline link now lands on the live story however many merges deep.
  The route followed exactly one hop on the assumption that merges always point
  at a canonical story; production has a two-hop chain, so that link resolved to
  a story that was itself merged — dormant, and not what the reader should see.

## [0.0.80.3] - 2026-07-29

### Fixed
- **The commonest structured-output failure is now named, not guessed at.** In 50
  of 129 production failures the model returned the JSON Schema instead of an
  instance; the retry reported the symptom ("shared: Field required") and quoted
  the schema back, which encouraged it to echo again. 21 messages were dropped
  outright after retries ran out.

## [0.0.80.2] - 2026-07-29

### Fixed
- **The same article arriving via two feeds is now extracted once.** Dedupe keys
  on `(source_id, external_id)`, so a URL reaching us through a national feed and
  a regional one was fetched twice and sent to the model twice — 534 duplicate-URL
  groups, 355 wasted enrichments. The second copy reuses the first extraction and
  keeps its own article, so corroboration and the match trail are unaffected.

## [0.0.80.1] - 2026-07-29

### Fixed
- CVE summaries no longer ship HTML entities. The CVE lens builds its summary
  from raw NVD JSON and never passed through the `clean_text` choke point, so
  9 summaries created *after* that fix still carried `&amp;` and `&nbsp;`.
- BleepingComputer is disabled: it 403s on every 30-minute cycle. The block is on
  the egress IP, not our User-Agent — the feed returns 200 to the same UA from a
  residential address.
- The crawler now identifies itself as `Prism/1.0 (+https://www.readprism.news)`
  instead of `prism-prototype/0.1`, which named no product and gave no contact.

## [0.0.80.0] - 2026-07-29

### Fixed
- **Corroboration counts mastheads, not feeds.** The Hindu ships six regional RSS
  feeds and republishes the same article across them — 666 articles in that family
  share a byte-identical body — so one newsroom filing one story could report up
  to six independent sources. New `sources.publisher` column; unrelated sources
  default to their own slug and are unaffected.

## [0.0.79.3] - 2026-07-29

### Fixed
- **Romanisation variants of one party no longer split its cast.** जनता reaches
  us as both "Janta" and "Janata" and भारतीय as "Bharatiya" and "Bhartiya" — both
  correct, both in real mastheads — so live trending stories carried near-duplicate
  actors. Folded via a curated alias table, never by a transliteration rule.

## [0.0.79.2] - 2026-07-29

### Fixed
- **The partition retention pass had been failing every 15 minutes for days.**
  `partition_runs` references itself, and that self-FK is NO ACTION where the
  other two are CASCADE and SET NULL — so pruning an old base run that a retained
  overlay still pointed at raised a ForeignKeyViolation, deterministically, on the
  same row. It took the whole partition pass down with it and left the grounded
  veto stuck at `pending`, which is why an over-merged 107-member story stayed at
  the top of Trending.

## [0.0.79.1] - 2026-07-28

### Fixed
- **Outlets are no longer extracted as actors.** `prajavani` was the most-shared
  "entity" across a 139-article over-merge — the outlet doing the merging — and
  `tv9kannada` was the first cast name on a live trending story. Filtered at both
  the clustering gate and the entity graph, so the two cannot disagree.
- A match now needs at least one shared actor that is specific on its own, not
  merely specific in aggregate: three actors at df 15 summed past the IDF floor
  while none of them was actually particular.

## [0.0.79.0] - 2026-07-28

### Fixed
- **Kannada and Tamil articles no longer cluster on embedding distance alone.**
  The embedding model's subspace for those scripts is collapsed — unrelated
  articles sit as close as genuine duplicates — so one production event absorbed
  139 unrelated Kannada stories. Those scripts now match on shared actors only.
  Latin and Devanagari, both measured separable, are unchanged.

## [0.0.78.2] - 2026-07-28

### Fixed
- **Desktop story pages were missing their entire evidence layer.** Perspectives,
  the timeline, What to expect and every source lived inside the mobile-only
  tree, so desktop showed a headline, a brief and a lens board and then stopped —
  a story with 35 sources displayed none of them. Ask was unreachable on desktop
  for the same reason. Page height on a real story went 961px to 2023px.
- The sector page scrolled sideways at 390px: a grid item's default
  `min-width:auto` let the sort-chip rail widen the column instead of scrolling
  inside it.

## [0.0.78.1] - 2026-07-28

### Fixed
- Canonical, `og:url` and the sitemap pointed at the old Vercel deployment URL
  after the domain move, telling Google the throwaway host was the real site.
  The value is pinned in CI, so changing it in the Vercel dashboard had no
  effect — it was overwritten on every build.

## [0.0.78.0] - 2026-07-28

### Changed
- **The product is called Prism again**, and the mark is the prism again — a solid
  ink triangle standing on a spectrum bar, ported from `Prism Landing Desktop.dc.html`.
  `readprism.news` is secured. The design system never changed through either
  rename; only the name and the mark did, which is the tell that the spectrum
  hairline and the discrete lens hues were always the prism's argument.
- The sign-in email, API title, OG/JSON-LD metadata, share cards and every screen
  carry the name again. `PRISM_*` env vars and `prism.*` storage keys were never
  renamed and still aren't.

## [0.0.77.1] - 2026-07-27

### Fixed
- A sector with one story no longer gets a full-width row of its own on the
  desktop feed — one photo beside three empty columns read as a failed load.
  Thin sectors collapse into a single "Also filed" band, so every sector still
  appears in a quarter of the space.
- Dropped the red SINGLE-ORIGIN flag from sector rails. It fired on five bands
  out of six.

## [0.0.77.0] - 2026-07-27

### Changed
- **Every screen now has a desktop layout**, not the phone column stretched wide.
  Story shows all three lens readings side by side and re-inks the margin — the
  evidence changes with the lens, so cyber shows the CVE and markets the tickers.
  Trending is a ruled ledger of ranked storylines with the headline each is
  currently running under. Your Prism reads as a colophon. Search gains a margin
  ledger counting what matched and where it was filed.

## [0.0.76.2] - 2026-07-27

### Fixed
- **The desktop Feed was hiding most of the news.** It showed four sectors and
  dropped any sector with fewer than four stories — so on a normal feed five of
  nine never appeared at all, cybersecurity among them. Every sector now gets a
  band, however few stories it has, and a band with more to show links through to
  the full sector page.

## [0.0.76.1] - 2026-07-27

### Changed
- **The desktop Feed is a desktop layout now**, not the phone column stretched
  wide. A lead story with its own frame, the four next-biggest stories beside it,
  then each sector in its own band — with every source count, timestamp and origin
  moved out to a margin rail so the headlines read uninterrupted. (This shipped in
  0.0.76.0; that entry described only the trending fix it rode along with.)

## [0.0.76.0] - 2026-07-27

### Fixed
- **Trending showed the same story several times over.** One protest had taken 7
  of 17 slots, under near-identical titles. Each pass merged the duplicates and
  then immediately recreated them, so the count only ever grew. Slices of one
  story now fold into it instead of becoming new entries.

## [0.0.75.1] - 2026-07-27

### Fixed
- **Apostrophes in headlines showed up as `&#039;`.** Feeds hand us HTML-escaped
  text and nothing decoded it, so punctuation arrived as raw codes mid-sentence.
  Every affected headline was Hindi. New stories read correctly from now on;
  already-stored ones need a one-off pass.

## [0.0.75.0] - 2026-07-27

### Fixed
- **Storylines are trees again, not one flat pile.** The branch tree was
  attaching almost every development straight to the lead story, so a 29-part
  storyline opened as a single "21 developments" row with no structure to read.
  Developments now attach to what they actually follow from: the same storyline
  shows a six-part spine with branches of nine, two and one hanging off the
  developments that caused them, five levels deep.

## [0.0.74.3] - 2026-07-27

### Fixed
- **Clearing the search box left you stuck on "Searching…".** If you emptied the
  field while a search was still running, the page never came back — the spinner
  stayed and the trending entities and suggestions never returned. Clearing now
  always takes you back to the start screen.

## [0.0.74.2] - 2026-07-27

### Fixed
- **Search went blank when it failed.** If the request didn't come back, the
  results area showed nothing at all — no error, no explanation, and no hint the
  search had even run. It now says so, and it no longer tells you there were no
  matches when the truth is that it never got to look.
- The state dropdown in Your Prism survives the regions service being down, and
  now announces itself to screen readers.

## [0.0.74.1] - 2026-07-26

### Fixed
- **The sign-in email said Prism.** Subject, wordmark, button and sign-off — the
  first thing a new reader sees with our name on it, months after the rename.
  Its palette had also drifted cool against every other surface.

## [0.0.74.0] - 2026-07-26

### Added
- **The storyline branch tree.** A trending story is not a list — it forks, and
  some developments only loosely attach. Prism has been recording that shape on
  every partition run and never showing it. The storyline page now opens on
  TRUNK, which reads exactly like the timeline it replaces plus one counted line
  of structure; branches sit collapsed at the point they fork from, as a single
  tappable row; and ALL adds the loosely-attached developments, marked, so you
  are told which ones they are rather than having them quietly mixed in.

### Fixed
- **Trending names the story, not one outlet's headline.** Rows led with a single
  member's headline while the page they opened was titled with the story's own
  cast, so the two disagreed about what you had just tapped.

## [0.0.73.0] - 2026-07-26

### Fixed
- **Feed images no longer download at full article resolution.** A 64px thumbnail
  was pulling a 170KB publisher photo — up to 455KB for some — on every visible
  row. Prism now asks each publisher's CDN for a thumbnail-sized version where it
  supports one. Measured across a feed screen: 1,544KB → 314KB, an 80% saving.
  Hindustan Times and LiveMint serve only one fixed size, so those are unchanged.
- **Landing sections were invisible without JavaScript.** Six content sections
  were hidden by a reveal animation that only JavaScript could undo, so crawlers,
  link-preview bots and anyone whose script failed saw blank space. Matters for
  the public story pages coming next.
- **Share cards still said PRISM**, in Georgia on cool grey. They now carry the
  Prism name and the real typefaces on the warm ground.
- Trending shows the actual name of every Indian state. It knew seven and printed
  the raw code — "IN-BR" instead of "Bihar" — for everywhere else.

### Changed
- The scrolling feed composites one translucent blur instead of three, which is a
  common source of scroll stutter on mid-range Android.
- Feed and Trending no longer fire a throwaway un-personalised request on every
  mount before the profile loads: 6 requests down to 3, and 2 down to 1.
- The scope sheet is one component instead of two copies that had drifted apart.

### Fixed
- **The lens flip works again.** Tapping Cyber or Markets on a story did nothing
  at all if you weren't signed in — no re-typeset, no prompt, nothing — and the
  same was true of the pinned rail on a phone and the 1/2/3 keys on a desktop.
  The product's signature interaction was a dead button for every signed-out
  reader. It now flips, shows the story re-typeset through that lens, and offers
  to unlock it (still free, still just an account).
- **The feed reads as news again for cyber readers.** Choosing the Cyber lens
  turned the whole feed into a vulnerability changelog: no elections, no markets,
  no world news, and — stranger still — no cybersecurity *journalism* either,
  because raw CVE records are re-stamped every few minutes and buried the real
  reporting under them. Records now sit alongside stories roughly two-to-one for
  as long as there are stories to pace them. Readers on every other lens had been
  seeing no cybersecurity coverage at all for the same reason; they do now.
- **Your scope choice survives a refresh.** Picking a wider view and reloading
  snapped straight back to your state, and the sheet's "Applies everywhere"
  promise wasn't true between Feed and Trending. It is now.
- **The scope chip no longer names a filter it isn't applying.** With no state
  set it still read "Your state" or "National" over completely unfiltered
  stories, with the option greyed out so you couldn't correct it.
- Trending no longer quietly narrows a scope set on the Feed, which had been
  hiding your own state's news without being asked.
- The feed fills the page it is asked for whenever the corpus can supply it. A
  vulnerability-heavy sector used to hand back a third of one, and there is no
  way to ask for the rest.
- Sorting by top is score-ordered again, so the lead story is the top-ranked one.

### Changed
- Scope tiers read **All / \<state\> / National** everywhere, matching the design
  system. The Feed called the widest tier "World" while Trending called the same
  thing "National" one tap away. Your saved scope resets once.
- Scope chips are a full-size tap target on phones.
- Greyed-out scope options and locked lenses now say why they are unavailable
  instead of reading as broken controls — including to screen readers.
- The feed's candidate query keeps its index scan: an earlier cut of the
  cybersecurity fix made every request sort ~10MB to temp files.

## [0.0.71.0] - 2026-07-25

### Changed
- **The product is now called Prism.** "Prism" collided with the NSA's PRISM
  surveillance programme — an unwinnable association for a product whose whole
  pitch is transparency — and was squatted across every TLD. The new mark is a
  citation bracket holding three rules: one record, read three ways, the last
  line shorter because the story is still open. It replaces the prism triangle,
  which was the one place a gradient was allowed to sit permanently; the 3px
  spectrum bar is now the only coloured brand object.

### Fixed
- **Desktop was serving the phone layout.** Feed and Trending pinned a 620px
  column with no breakpoint, so on a 1440px screen readers got a narrow strip
  with 410px of dead space on each side, under two stacked brand headers. Both
  now use the full width, with provenance moved into a mono ledger rail in the
  left margin so the prose runs clean.
- **Search opened as a blank screen.** It now starts with trending entities
  pulled from live coverage, example queries, and the query itself set in the
  display face.

### Added
- **Flip lenses from the keyboard on desktop.** Press 1, 2 or 3. The phone has a
  thumb rail for this; a desktop reader had nothing, and the flip is the thing
  worth showing someone.
- **The landing page states the record up front** — a dateline carrying real
  source, story and origin counts, the way a newspaper masthead does.
- On phones the landing now shows the lens demo *before* asking you to sign up.
- **The story-branch structure is now served by the API.** Storylines have been
  splitting into branches and satellites since the partitioner shipped, and the
  shape was computed every run but never read by anything. `/trending/{slug}`
  now returns it, counted rather than summarised: developments, forks,
  satellites, depth. One real storyline reports 29 developments across 20 forks
  with 3 loosely-attached satellites — structure a flat list cannot show. The UI
  for it lands next.

## [0.0.70.0] - 2026-07-25

### Added
- **Prism on a phone is now a real app, not a shrunk desktop site.** Feed, Story,
  Trending and a new You hub were rebuilt mobile-first, with a bottom tab bar
  (Feed · Trending · Pulse · Search · You) as the navigation spine and a unified
  scope chip that opens a bottom sheet. Reading a story now puts the lens rail
  and Share/Ask in the thumb zone where you can reach them one-handed, and the
  coverage bar — how many outlets, how many origins, whether it's single-origin —
  is promoted onto the phone instead of hiding in a desktop sidebar.
- **You keep your place.** Returning from a story lands you exactly where you
  were on Feed, Trending, Search and Sector, with the list still populated
  instead of reloading from the top.
- **Every shared story now previews with an image.** Stories without a publisher
  photo — well over half of them — used to land in WhatsApp as a bare text link;
  they now get a generated card carrying the headline, sector and source count.

### Changed
- **Lens copy reads in plain language.** The sign-in prompt said "The
  Cybersecurity / GRC read of this story", which means nothing to anyone outside
  that profession. Lenses now describe what they tell you — "who's exposed by
  this, and what to fix first" — while pickers keep the role names.
- Sharing sends the headline rather than a naked link, and dismissing the share
  sheet no longer copies the link behind your back.

### Fixed
- **Tap targets, contrast and iOS zoom on the phone.** Lens pills were under the
  44px minimum, bottom-tab labels failed WCAG AA contrast, and both text inputs
  were small enough that iOS zoomed the page on focus and left it zoomed. The Ask
  chat also sat behind the pinned rail on notched iPhones.
- Tapping a lens scrolls the brief into view, so the re-typeset flip happens
  where you can see it instead of reading as a dead button.
- Two Trending filters could never return a story: Markets queried a subsector
  the API doesn't filter on, and Cyber is excluded from trending entirely.
- The phone no longer shows two stacked headers, a footer buried behind the tab
  bar, or a story timestamp that flickered on load.
- Hardened story pages: a headline containing markup can no longer break out of
  the structured-data block, and event ids are escaped in API paths.
- `/you` is excluded from search-engine indexing, alongside the account pages it
  replaces.

### Infrastructure
- **The web app has tests for the first time** — vitest, jsdom and Testing
  Library, wired into CI so every PR runs them. 39 tests cover the scroll
  restoration, sharing, navigation and header logic; each regression test is
  mutation-verified, meaning it was confirmed to fail when the bug it guards is
  put back.

## [0.0.69.0] - 2026-07-25

### Changed
- **Entity extraction now names people by personal name only.** The `extract-shared`
  prompt normalized script/language but not titles, so the LLM emitted
  `Union Education Minister Dharmendra Pradhan` alongside `Dharmendra Pradhan` — two
  entity rows for one person, which fragmented clustering, story-linking, and the
  trending merge. Added a rule to strip titles/offices/ranks/honorifics from PEOPLE
  (organizations kept whole). Verified empirically on real articles: titles stripped,
  entity recall preserved or improved. Published as Langfuse `extract-shared` v14
  (fallback in `common/prompts/fallbacks/` kept in sync). Only affects new extractions.

## [0.0.68.0] - 2026-07-25

### Changed
- **Trending detection now reads the global partition instead of per-seed BFS.**
  `detect_trending_communities` sources story membership from `_partitioned_members`
  (BFS only as a fallback for events not yet in a run), so trending communities match the
  boundaries `/events` serves — removing the last per-seed BFS caller.
- **Magnet-blind cast merge replaced with an IDF-weighted one.** The old "≥3 shared cast
  members → same story" rule (built for the BFS 30-event cap) would re-merge stories the
  veto deliberately SEPARATED when they shared 3 national magnets (Modi/Congress). It's
  replaced with a 1/df-weighted shared-cast overlap (per the IDF principle): distinctive
  protagonists (Cockroach Janta Party, Delhi Police) drive merges, ubiquitous actors don't.
  Genuine Leiden over-splits still re-merge; veto-separated stories stay separate.
  - Known limit: matching is on resolved entity names, so un-folded aliases (`Janta`/`Janata`,
    titled `Union Education Minister Dharmendra Pradhan` vs `Dharmendra Pradhan`) can miss a
    merge (a duplicate card) — never cause a wrong merge. Best fixed at extraction.

## [0.0.67.0] - 2026-07-24

### Added
- **Storyline partitioner wired into serving.** The global Leiden partition + grounded
  veto (staged in v0.0.66.0) now persists to durable, versioned runs and serves the
  canonical story timeline — replacing the entry-dependent per-seed BFS with a boundary
  that is consistent by construction. `story_timeline` reads the partition (BFS only as a
  fallback for events not yet in a run) and caches per `(current run, event)` so a run
  flip invalidates instantly.
  - **Immutable base/overlay runs with atomic cutover.** A cheap frequent Leiden pass
    publishes an immutable *base* run (`partition_runs`, `event_story`); the slow LLM veto
    publishes an *overlay* derived from a base and cuts over only if that base is still
    current (compare-and-swap). A partial-unique index guarantees exactly one live run;
    publishing takes a Postgres advisory lock. Old runs are pruned (keep last N).
  - **Veto verdicts cached and reused** (`story_veto`) keyed on a label-independent,
    versioned story signature, so an unchanged story skips the LLM. The veto prompt is now
    a Langfuse-managed prompt (`story-veto`) with a local fallback, and has a gold eval in
    `evals/run_all.py` (`veto` target) seeded from the validation run.
  - **Shareable trending stories keep their earned identity.** `/api/v1/trending/{slug}`
    now assembles from the story's frozen `member_event_ids` instead of recomputing live,
    so a shared link isn't silently repointed when the global partition shifts.
  - Worker runs a frequent `_partition_reconciler` (base) and a slow `_veto_reconciler`
    (overlay). Adds `event_entities(entity_id)` index for the partition's actor-graph join.

## [0.0.66.0] - 2026-07-24

### Fixed
- **Deferred analysis no longer drops events on failure.** `run_due_analyses` claims an
  event off the dirty set (`zrem`) *before* analyzing, but a failure — LLM timeout or
  **credits exhausted mid-run** — only logged and never re-queued, leaving the event
  permanently un-analyzed (no perspectives, no briefs). Found on live data: 35 multi-source
  events (e.g. an 8-source "WordPress wp2shell" cyber story) had zero perspectives/briefs.
  Failures now re-queue with a backoff so analysis self-heals when the LLM recovers.
- **Entity resolution** now folds trivial punctuation/acronym spelling variants so one
  real-world entity is one row. `D.K. Shivakumar`/`DK Shivakumar`, `J.P. Nadda`/`JP Nadda`
  and `Cockroach Janta Party (CJP)`/`Cockroach Janta Party` were separate entities, which
  quietly fragmented the story cast, the actor graph, and clustering. `entity_slug` (in
  `common/text.py`) canonicalises before slugify — deterministic and conservative, never
  fuzzy (fuzzy once over-merged 1638 CVEs into 7; `CPI(M)`≠`CPI`, `Janta`≠`Janata` stay
  distinct). A one-time backfill (`scripts/backfill_entity_slugs.py`) merged 24 duplicate
  groups on live data, re-pointing `event_entities`/`impacts` and preserving variants as aliases.
- **Relevance gate** scope broadened. The prompt was stale — scoped to "professional roles
  (cybersecurity/GRC and finance/markets)" only — so the gate dropped real general-interest
  Indian news: sampling the rejects surfaced *Assam floods death toll*, *SC orders special
  courts*, ministerial *resignations*, and protest news wrongly rejected. The rewritten
  `relevance-gate` covers politics, courts, protests, disasters, health, science, sports and
  the professional lenses, and clarifies that statements/demands/rulings by newsworthy actors
  **are** events (while still rejecting opinion columns, ads, listicles, gossip). Committed as
  the local fallback and staged in Langfuse (v12, `staging`); production label unchanged pending
  a check on the production model.

### Added
- **Storyline partitioner** (`correlation/partition.py`), staged and validated read-only, not
  yet wired to serving. Three layers per docs/STORYLINE-DESIGN.md: a global **Leiden** story
  boundary (consistency by construction — every development reads the same boundary), a
  spine-anchored branch tree, and a **grounded LLM veto** that separates entangled-politics
  over-merges (validated: cuts NEET/SIR/parliament out of the CJP protest story). Awaits the
  capable veto model before it replaces the on-read story graph.

## [0.0.65.0] - 2026-07-24

### Fixed
- Story graph: a **generic-entity stoplist** stops unrelated disasters/stories from
  linking through shared responders. On live data the Assam flood story pulled in
  the Sikkim tunnel collapse because both name `NDRF` / `Fire and Emergency Services`
  / the `Army` — agencies that respond to everything and are never a story's own
  protagonist. Their `df` is low in a small corpus, so IDF didn't suppress them and
  the embedding gate didn't either (a flood and a tunnel collapse embed close: both
  are "N dead, rescue ongoing, NDRF responds"). These entities are now story-graph
  stopwords — two events sharing only them are not one story. The list is deliberately
  narrow: specific bodies like `Delhi Police` (carries the CJP protest edge) and
  investigative bodies like the ED are kept. Verified on prod: Assam flood → its own
  story (Sikkim gone), CJP → all 12 cross-state developments intact. No LLM cost;
  self-corrects further at corpus scale.

## [0.0.64.0] - 2026-07-24

### Fixed
- Story timeline ("the story so far") no longer explodes across unrelated stories.
  A Cauvery-water story was pulling in 14 unrelated Tamil Nadu items (ammonia leak,
  school fees, cow slaughter, census…). Two causes, two fixes in the story graph
  (`correlation/threads.py`), both validated live:
  - **Roundup/live-blog exclusion.** "Tamil Nadu Today: …" / "… LIVE:" events pack
    many unrelated actors into one body and bridge everything. Excluded from the
    graph by a title marker AND a high entity count (the count keeps single-topic
    "… Q1 Results Today:" items, which have few entities, in the graph — and never
    touches real big stories, which carry no marker).
  - **Seed-relative topical-coherence gate.** A member must be embedding-close to
    the *seed*, not just its BFS neighbour — otherwise a legitimate dual-topic bridge
    ("CM Vijay reviews Mekedatu", water AND politics) leaks a whole cluster in one
    hop. A raised IDF bar can't do this (a mega-story's core actors are high-df
    magnets, so it would also drop cross-state links). Gate at cosine 0.55.
  - Result on prod: the Cauvery story goes 16 → 2 developments (both real water
    events) while the CJP/NEET story keeps its cross-state branches (Delhi / Mumbai /
    Patna), 13 → 12. Read-path change — every existing timeline benefits on deploy,
    no re-processing.

## [0.0.63.0] - 2026-07-23

### Fixed
- QA (end-to-end) findings — both from LLM endpoints failing during the credit stall:
  - **/pulse no longer hangs on "Composing today's market pulse…".** A cross-origin
    5xx from the digest endpoint is blocked as a CORS error and *rejects* the fetch,
    so `fetchDigest` threw and the page's `setLoading(false)` never ran. `fetchDigest`
    now catches and returns null → /pulse resolves to its "not available right now"
    empty state.
  - **Story lens brief returns an empty brief, not a 500.** `/events/{id}/brief` is an
    on-demand LLM synthesis; with the model quota exhausted it 500'd (the story page
    already degraded to "the <lens> read isn't available yet", but the 500 was noisy).
    It now catches the failure and returns an empty brief — same UI, no 500.

## [0.0.62.0] - 2026-07-23

### Fixed
- Design-review findings on the live feed v3:
  - **Per-card language tags now render.** The API returns `headline_lang: null`
    for every item, so the हिंदी/ಕನ್ನಡ tag never showed. Cards now fall back to
    Unicode-script detection (`detectScript`) from the headline text — a Devanagari
    or Kannada headline is tagged immediately, no backend dependency.
  - **Market Pulse no longer 500s.** `/api/v1/digest/markets` is a pure LLM
    synthesis; with the model quota exhausted it threw an unhandled 500 (which the
    browser reported as a CORS failure). It now degrades: LLM unavailable → the
    digest route 204s and the feed hides the Pulse card. Failures are never cached,
    so it recovers on the next request once the model is back.

## [0.0.61.0] - 2026-07-23

### Changed
- Feed **v3** (design `Prism UI Design.dc.html`, frame 3a): the feed's lens pills are
  gone — lens is a per-story flip, not a feed filter. In their place: a scope selector
  (All / <your state> / National) + a language-preference chip; Trending joins the nav
  (header, left rail, bottom tab bar) and the right rail gains a "Trending now" block.
- Removed the global lens switcher from the header chrome — the lens is set in "Your
  Prism" (/interests) and flipped per-story. Header stays monochrome (a deliberate
  departure from design v3, which kept a header lens chip; see DESIGN.md decisions).
- Cards tag their headline language (हिंदी / ಕನ್ನಡ) when it isn't the reader's primary,
  with a "translation available" hint. Scope tab shows the real state name (Karnataka).
- "Your Prism" (/interests) now manages reading languages; content shells unified to
  1240px (header/footer 1280px). Removed the standalone TrendingBlock component.

## [0.0.60.0] - 2026-07-23

### Fixed
- Feed default lens: **general reader, not cybersecurity**. `DEFAULT_LENS` was `"cyber"`,
  and `get_lens()` falls back to it for a missing OR unknown slug — so a visitor whose
  request carried no lens, or a stale pre-rename lens in localStorage, was served
  `/api/v1/feed` filtered to **cybersecurity-only** (all CVEs, single left-rail section)
  until a lens was re-sent. Confirmed on prod: no-lens feed returned 40/40 cybersecurity
  items; `lens=reader` returned the full sector mix. Default is now `"reader"` (sectors=[]
  → every story). The picker still leads with the professional beachhead (lens order is
  unchanged); only the ambiguous-case fallback moved.

## [0.0.59.0] - 2026-07-23

### Fixed
- Trending stories: **self-healing convergence** + a stronger same-story signal.
  Cast-identity dedup (0.0.58.0) still left the CJP/NEET mega-story as 4 cards: its
  8-member casts diverged per BFS window (Jaccard 0.23–0.45, under the 0.5 bar) and
  even the top-3 protagonists got re-ranked, so no fixed window matched. But the cast
  *intersection* is stable — every fragment shared exactly `{Cockroach Janta Party,
  Dharmendra Pradhan, Delhi Police}`. Two fixes: (1) `_same_story` now also matches when
  casts share ≥ 3 members outright (rank-independent); (2) reconcile runs a union-find
  **cross-story merge pass** so existing active stories that are the same story as *each
  other* collapse into the oldest — previously they could only merge against a freshly
  detected community, so once a cluster stopped trending its duplicates lingered 24h.
  Verified on prod: 6 → 1 CJP card, idempotent across passes.

### Notes
- Root-caused a separate prod symptom (stale/thin feed since ~02:09): **OpenRouter
  credits exhausted** → classification stage 402-ing → ~1189 raw items stuck unclassified
  (no data loss; they retry on cooldown and drain once credits return). Not a code change.

## [0.0.58.0] - 2026-07-23

### Fixed
- Trending stories: dedupe by **cast identity**, not just member-set overlap. On prod
  the CJP cluster (>30 events) exceeded `story_timeline`'s 30-event BFS cap, so each seed
  produced a different 30-member subset; member-overlap fell below 0.6 and one story
  fragmented into **6 near-duplicate trending cards**. Two communities are now the same
  story when member-overlap ≥ 0.6 **OR** cast (protagonist) Jaccard ≥ 0.5 — the
  protagonists are stable even when the capped member window shifts. Verified on prod:
  10 → 4 clean stories (the 6 CJP variants collapse to 1). Applies to both detection
  dedup and the reconciliation match.

## [0.0.57.0] - 2026-07-23

### Added
- **Trending stories** — persistent, shareable communities in the top slot (the thesis:
  "one story, not scattered headlines"). Replaces the old multi-source-event "Top Stories".
  - **Engine** (`correlation/trending.py`, no LLM): rank events by velocity (distinct NEW
    news outlets in 6h, CVE/raw feeds excluded) → group via the existing per-event
    community detection → dedupe by member-set overlap ≥ 0.6. A community earns a durable
    `stories` row only past a min-support gate (≥2 outlets, ≥2 events).
  - **Stable identity** — the reconciliation state machine keeps `/trending/<slug>` from
    silently changing meaning: match ≥0.6 → UPDATE (id + slug persist); no match → CREATE
    (slug frozen at creation from the cast); ≥2 matches → MERGE (oldest wins, the younger
    points `merged_into` and its URL resolves to the canonical); stops trending → `dormant`,
    never deleted (shared links never 404). Runs every 10 min off the ingest path.
  - **API**: `GET /api/v1/trending?state=&sector=` (scoped, ranked) + `GET /api/v1/trending/{slug}`
    (follows merges → `canonical_slug`, returns the live start→now timeline).
  - **Frontend**: feed "Trending now" block with a geo toggle (near-me / India) + auto-scope
    on sector pages; a `/trending` list page; `/trending/[slug]` shareable permalinks.
  - **Shareable** (D2:A): an auto-generated **`next/og`** social card per story (label + cast
    + outlet count + brand spectrum) so a forwarded link renders a premium preview — the
    WhatsApp-first India growth loop. Web Share API + copy-link affordance.

  Deferred: LLM "X vs Y" labels (extractive cast for now); pretty slugs beyond `label-<id6>`;
  per-story share-count analytics; the "what's new since you looked" badge.

## [0.0.56.0] - 2026-07-23

### Added
- **Phase 1: language-aware onboarding + feed** (Bangalore launch, en/hi/kn).
  - **Email-first auth (fixes a live bug).** `/auth/request` is now email-only and
    always returns the same 200 (enumeration-safe); the account is created only on a
    *verified* email; the profile (name, profession, state, languages, consent) is
    collected AFTER verify via `POST /auth/profile`. Verify returns `needs_profile` so
    new readers route to onboarding and returning readers land straight in the app —
    no more re-entering name/profession on every sign-in.
  - **Reader languages** (`users.languages[]`, ordered by preference; `state`,
    `consented_at`). `GET /api/v1/languages` serves the picker (native-script labels).
  - **Language-aware feed (rank, don't filter).** `_rebuild_projection` now stores
    `languages[]` + per-language `headlines[]`; the feed ranks preferred-language
    coverage up and renders each reader the headline in their top language, falling
    back to English (never hides an English-only story). The cluster stays
    cross-language; only display is localised — no re-clustering, no LLM.
  - **Onboarding UI**: email-only signin; two-step post-verify onboarding with a
    monochrome native-script language picker (order = tap sequence, primary first;
    language is not a lens so it carries no colour, per DESIGN.md) + explicit consent.
  - **Kannada sources**: Prajavani + TV9 Kannada RSS (validated Kannada, fresh).

  Deferred (documented): hard language-filter toggle + its GIN index (rank-not-filter
  needs no SQL array-overlap query yet); per-development timeline headline localisation
  (reuses the same `headlines[]` + `_pick_headline`); async batched projection backfill
  (existing events fall back to the event title until re-projected/re-ingested).

## [0.0.55.0] - 2026-07-23

### Changed
- Single-word lens slugs, consistent across API and frontend: `general`→`reader`,
  `cyber_grc`→`cyber`, `finance_trader`→`markets`. One key now refers to a lens on
  both sides (`common/lenses.py` registry, projections, prompts, professions, agent
  question seeding, and the whole frontend). The extraction `lens_fields` keys
  (`cyber`, `finance`) are unchanged. A data migration remaps the lens-keyed fields
  in existing event projections (`lens_briefs`/`lens_points` keys, `role_interests`)
  so the renamed frontend finds briefs without re-ingestion.
- Prompt fallbacks (classifier, lens-brief, event-analysis) emit the new keys. The
  live Langfuse prompts must be republished (`uv run python evals/sync_prompts.py`)
  or the LLM keeps emitting old keys and briefs render empty until it runs.

### Added
- Drafted (not yet shipped) **Health** and **Policy** lenses in the registry with an
  `upcoming` flag — kept for future work, excluded from `/api/v1/lenses` and never
  activating extraction, so the live picker still offers only Reader/Cyber/Markets.

## [0.0.54.0] - 2026-07-23

### Changed
- Mobile-first design refresh (v2). New mobile-only `BottomTabBar` (Feed / Pulse /
  Search / Saved) for app-like navigation on the core browsing routes, hidden on
  desktop (lg+) and on marketing/flow/story routes. Onboarding gains a profession
  picker backed by `fetchProfessions()` (`/api/v1/professions`). Refreshed landing,
  feed, sector, onboarding, StoryView, AskPanel, HeaderNav, PrismMark, LensDemo, and
  BriefPlayer. Frontend-only; deploys to Vercel on merge.

## [0.0.53.0] - 2026-07-23

### Fixed
- Actor graph: deduplicate `event_entities` to one row per `(event_id, entity_id)`.
  The unique key was `(event_id, entity_id, role)`, so the same entity could attach
  to one event multiple times under different roles (subject/mentioned/affected) as
  its member articles merged. The IDF-weighted actor-graph queries (`_match_by_entities`
  clustering + story-timeline edges) `sum(1/df)` over those role-rows **and** multiply
  seed-rows × neighbour-rows, so a duplicated actor inflated an edge weight N-fold —
  over-weighting exactly the bridges community detection then failed to cut, leaking
  unrelated stories into a trending story's timeline. Migration collapses to one row
  per `(event_id, entity_id)` (prefers the `affected` role for cast ordering) and swaps
  the unique constraint; the insert path now conflicts on `(event_id, entity_id)`.
  Validated on a fresh local snapshot: 190 duplicate pairs removed; the CJP story
  tightened from 23 → 20 developments. (Does not fully resolve mega-story over-grouping
  — that is a magnet-actor / small-corpus effect needing a cross-sector-spread signal.)

## [0.0.52.0] - 2026-07-22

### Fixed
- Event clustering (`_match_by_entities`): the **same** df-cutoff bug as the story
  timeline, one level lower. The `entity_overlap` merge tier excluded actors in
  > 2 events (my own KSU over-merge fix), so a trending story's same-development
  cross-language retellings — which share only that story's high-df core — never
  merged into one event either, compounding the fragmentation before the timeline
  even ran. Replaced the `df <= 2` cutoff with the same **IDF weighting** (`1/df`):
  keep every shared actor, require `sum(1/df) ≥ 0.15` plus the ≥2-actor floor. A
  shared national magnet (Google df49 → 0.02, CJP df82 → 0.01) contributes almost
  nothing so unrelated events sharing only magnets still don't merge (KSU
  re-validated: 12 unrelated Android CVEs sharing only "Google" stay separate),
  while a specific actor carries a genuine retelling.
- Event clustering: **near-dup single-actor tier**. In the near-dup embedding band
  (≤ 0.25) one IDF-strong actor is now enough to merge — two Hindi retellings of
  "16 Delhi Metro stations shut" sit at 0.20 distance but share only "Delhi Metro"
  (the ≥2-actor floor was splitting them). Above 0.25 the ≥2-actor floor still
  applies, since a lone shared actor there is more likely coincidental.

## [0.0.51.0] - 2026-07-22

### Fixed
- Story-timeline: IDF-weighted edges instead of a df cutoff — fixes trending-story
  fragmentation. The df<15 "distinctive actor" cutoff (from the KSU over-merge fix)
  deleted a *huge trending story's own core* (Cockroach Janta Party df82, Dharmendra
  Pradhan 76, Sonam Wangchuk 50 — all far above the cutoff), so its developments
  shared only excluded actors and the story shattered into **~82 orphan events**.
  Root cause: global document-frequency can't tell "central to one big story" (keep)
  from "ubiquitous across unrelated stories" (drop). Fix: stop *excluding* high-df
  actors; keep them all and **weight each shared actor `1/df`** (a magnet contributes
  ~0.01-0.02, a specific actor ~0.17), require an IDF-weighted (× temporal-decay) edge
  ≥ 0.15 plus the ≥2-actor floor, and let community detection separate stories by
  structure. Live: the CJP story regroups into coherent sub-stories (protest / police
  / legal / opposition); the cast strip now shows the story's real protagonists (was
  empty — they'd been excluded). Also applies to `_component_edges` and the cast query.
  **Known limitation:** a *cross-story* magnet that's lower-frequency than a story's
  own core (Trump df41 < CJP df82) can't be dropped by any frequency rule — one
  Trump-adjacent event ("tariffs") still joins a Trump-heavy Iran cluster. The real
  discriminator is cross-sector spread (Trump spans politics+business; CJP stays in
  politics) — a follow-up. Net: fixes the severe, common case (a story with its own
  actors) at the cost of a mild over-merge on dominant-cross-figure US-politics stories.

## [0.0.50.0] - 2026-07-22

### Changed
- Story timeline: temporal edge decay + community-detection split. Two refinements to
  `story_timeline`, both read-path (no LLM cost), prompted by a cross-model design note:
  - **Temporal decay** — each story edge is now weighted `shared_actors × e^(−0.03·days)`,
    a softer version of the hard 30-day window: a distant-but-similar event (a protest
    months ago sharing 2 actors) decays below threshold and can't false-join, while
    a same-day pair sails through. Live: dropped a stale 2025-10 event that the window
    let slip into the current Iran story (10 → 9 developments).
  - **Community detection** — the connected component can span closely-related
    sub-stories (Iran war + Lebanon peace) joined by a few bridge actors. Modularity
    (`networkx` greedy_modularity, pure-Python, tiny local graph) now cuts the weak
    bridges and returns the seed's community, so each development shows its own tight
    arc. Live: the 9-event component splits into a 6-event Iran-war story and a
    3-event Lebanon-peace story; an Iran development now shows the 6.
  Chosen `networkx` greedy-modularity over Leiden/`igraph` (a C-extension) — same
  modularity objective, no build complexity, validated on live data. Cached with the
  timeline (5-min TTL). New dep: `networkx`.

## [0.0.49.0] - 2026-07-22

### Changed
- Unified story timeline UI (PR 2 of 2). Replaced the story page's two per-event
  sections — "The thread" (causal `event_links`, collapsed 6→1 hub-to-leaf) and
  "The story so far" (actor branches, noisy) — with **one** `StoryTimeline` that
  renders the canonical `event.story` component from v0.0.48.0: every development of
  a story now shows the **same** chronological arc, with "you are here" on the
  current one and the causal "why" folded inline as a `↳` note under the development
  it explains. Same DESIGN.md treatment (monochrome, IBM Plex Mono dates, hairline
  rule, reveal-on-scroll). Deleted `ThreadRail.tsx` + `StoryTrail.tsx`.
  Follow-up (PR 3): drop the now-unused `thread`+`related` API fields and their
  `fetch_thread`/`related_developments` computation.

## [0.0.48.0] - 2026-07-22

### Added
- Canonical story timeline API (`story_timeline`, backend of a 2-PR feature). Story
  pages showed a per-event "thread" (causal `event_links`) that collapsed from 6
  nodes on a hub to 1 on a leaf, plus a "story so far" that leaked ubiquitous-actor
  noise ("Trump tariffs" in the Iran-war story via the shared "Donald Trump"). Root
  cause: no canonical story — each event computed its own neighborhood. Fix: the
  story is the connected component over **strong** edges — two events linked iff
  they share ≥2 **distinctive** actors (person/org with document-frequency < 15;
  calibrated on live data where a story's own core sits at df≤10 and cross-story
  magnets are df≥20). Transitive, so a leaf reaches the whole story via its hub;
  magnet-only links (two stories sharing just "Trump") aren't edges, so unrelated
  stories stay out. Every development yields the identical component → one
  consistent timeline. Validated on the live Iran story: a clean 10-development
  Middle-East arc, no tariff noise. On-read + Redis-cached (fail-open, 5-min TTL);
  bounded BFS (size 24, depth 4). Chosen over on-read Louvain after live validation
  showed the strong-edge component is enough — Louvain stays a documented refinement
  if closely-related sub-stories (Iran war vs Lebanon peace) need splitting.
  Added to `EventDetail.story` **alongside** `thread`+`related` so the current UI is
  untouched; PR 2 swaps the frontend to one `StoryTimeline` and drops the old fields.

## [0.0.47.0] - 2026-07-22

### Fixed
- Gate the cyber/finance lens *fields* behind sign-in, not just the lens brief.
  v0.0.46.0 let a signed-out reader flip to a locked lens in place (good) — but the
  lens-fields blocks (`lens === "cyber_grc" && cyber`, `lens === "finance_trader" &&
  finance`) were gated only by lens selection, not `isLocked`. So selecting the locked
  lens rendered the full pro payload (CVSS, affected products, remediation, the whole
  NIST/CIS/ISO control-mapping table; tickers/catalyst/price for markets) below the
  sign-in prompt. Added `!isLocked(lens)` to both blocks so a signed-out reader sees
  only the flip + the "sign in to unlock" prompt. (The brief was already gated.)

## [0.0.46.0] - 2026-07-22

### Changed
- Locked lens tabs now flip in place instead of bouncing to /signin. Clicking a pro
  lens (Cyber/Markets) as a signed-out reader hard-redirected to the sign-in page —
  losing your place on the story, and the signature re-typeset flip never played.
  Now the tab flips to the locked lens (scan line + re-ink in the lens hue) and
  reveals the in-place "sign in to unlock the {lens} lens (free)" prompt that already
  existed in the component but was unreachable. The reader sees "the memorable thing"
  and keeps their place; the freemium gate is unchanged (no brief is fetched or
  generated for a locked lens, so it stays free). `web/src/components/StoryView.tsx`.

## [0.0.45.0] - 2026-07-22

### Fixed
- Feed/story thumbnails all 404'd. Article images come from arbitrary news CDNs
  (tosshub, toiimg, thehindu, livemint, hindustantimes…). Next.js's server-side
  image optimizer (`/_next/image`) fetches them from Vercel's datacenter IPs, which
  those CDNs block (hotlink/bot protection) → every thumbnail returned a 404 (23 per
  feed load), showing gray placeholder boxes + flooding the console. Set
  `images.unoptimized: true` so next/image serves the CDN URL directly to the browser
  (real UA + referer, which the CDNs allow — verified tosshub 200 direct vs 404 via
  optimizer). `onError` still hides the few that fail. Trade-off: no server resize,
  but these are 92–120px JPGs. Also observed: the feed's API-unreachable state renders
  a clean inline notice (graceful degradation working).

## [0.0.44.0] - 2026-07-22

### Changed
- Extraction moved to a ~4.7× cheaper model. Extraction is ~66% of LLM spend
  (Langfuse: $4.87 of $6.50 in a day) — all on `qwen/qwen3.7-plus` ($0.32/$1.28 per
  M). Benchmarked cheaper models on 25 real India articles for entity reliability
  (entities drive clustering): gemini-3.1-flash-lite left **40% of articles with no
  entities** (recall 0.39), gemini-3.5-flash 96% empty, deepseek-v4-flash 25% empty +
  truncation — all unusable. **`qwen/qwen3.5-flash-02-23`** ($0.07/$0.26 per M) was
  the cheapest that stayed reliable: **0 empty, ~0.77 recall** vs qwen3.7-plus.
  Switched `prism_model_extract` and `prism_model_extract_light` to it (soft-news was
  on gemini-flash-lite, silently emitting no entities → those sectors couldn't cluster
  by entity). Projected: extraction ~$4.87/day → ~$1.0/day; total ~$6.5 → ~$2.6/day.
  Trade-off: ~23% fewer *peripheral* entities than qwen-plus; principal actors (the
  clustering signal) are retained. Analysis/brief/agent stay on qwen3.7-plus (quality,
  low volume). No code path change — config only.

## [0.0.43.0] - 2026-07-21

### Fixed
- OpenRouter `402 Insufficient credits` now pauses LLM calls instead of storming.
  `_QUOTA_STATUS` only covered 401/403/429, so a spent OpenRouter balance raised a
  full traceback on *every* queued item (gate/classify/enrich) — hundreds per
  minute — with no cooldown. Added **402** to the quota set: it now trips the
  global cooldown and raises `LlmQuotaError` (a `ConnectionError`), so the stream
  leaves the item pending and the pipeline **self-heals on top-up** (no redeploy,
  no data loss). Test: `tests/test_llm_quota.py`. Operational note: watch the
  OpenRouter credit balance — a 402 silently stalls the whole pipeline.

## [0.0.42.0] - 2026-07-21

### Fixed
- Entity-overlap over-merge ("KSU railway blockade" event whose brief was about an
  IIT Roorkee advisory). The `entity_overlap` match tier merged ~5 unrelated
  political stories into one blob: it required only "≥2 shared entities + embedding
  ≤0.55", counting *any* entity — so ubiquitous national figures (Rahul Gandhi,
  Congress, Modi), which appear in every day's political story, trivially satisfied
  the threshold, and once an event accumulated them it snowballed the whole topic.
  Fix (`correlation/clustering.py`): the tier now counts only **distinctive**
  actors — `person`/`organization` entities with document-frequency ≤ 2 within the
  match window (so recently-ubiquitous figures and weak types like place/government
  don't count) — and tightens the loose band 0.55 → 0.45. Validated on the live
  over-merge: KSU, the Kerala Congress march, the IIT gag-order, and the Uttarakhand
  HC story each separate into their own event, while the genuine Parliament-dharna
  articles (sharing specific actors) still cluster. Cross-language merging is
  unaffected (a retelling shares ≥2 low-df story actors at ≤0.42).

### Deploy
- Redeploy the **worker** (clustering is code). No env/migration. The fresh data
  already formed with the old tier keeps its over-merges until re-ingested — a
  wipe + re-ingest after deploy gives fully clean clustering.

## [0.0.41.0] - 2026-07-21

### Fixed
- Classifier over-tagging `cybersecurity` — a Bengaluru triple-murder story (the
  accused used an AI chatbot to plan it) was filed under `sector=cybersecurity`,
  which then offered the cyber lens on a crime story. Root cause: the classifier
  is a stochastic LLM (`gemini-3.1-flash-lite`) and the prompt didn't scope what
  `cybersecurity` means, so "AI chatbot + conceal evidence" drifted into it (3/5
  runs on the exact story). The taxonomy has no `crime` bucket, so such stories
  had nowhere honest to land. Tightened the classifier prompt: classify by the
  story's SUBSTANCE not incidental tools, `cybersecurity` is only attacks on/
  defense of systems (breaches, ransomware, CVEs, malware, security policy), and
  a crime that merely used a phone/app/chatbot is a crime (→ `other`). Verified:
  the story now classifies `other` 5/5. Prompt-only (Langfuse-managed) — no code,
  no worker redeploy; republish with `uv run python evals/sync_prompts.py`.
  Existing mislabeled events keep their sector until re-ingested.

## [0.0.40.0] - 2026-07-21

### Changed
- Extract-schema trim — the highest-volume LLM stage (`extract-shared`, one call
  per relevant article) no longer emits `claims` or `impacts`. Neither had a
  news-side reader: nothing reads `claims`, and correlation re-derives impacts in
  `event-analysis` from summaries+stance. `structured_chat` gained a `prune_fields`
  arg that drops those properties from the JSON schema shown to the model (top
  level + `$defs`), so it stops generating the `claims[]` + `impacts[{5 fields}]`
  arrays — fewer output tokens, less mid-JSON truncation (which was the failure
  mode corrupting `entities`, the clustering signal). The pydantic model keeps the
  fields (default `[]`); the deterministic `cve_lens` path still populates impacts
  for CVE records, so the cyber lens is unchanged.

### Deploy
- Redeploy the worker (the schema prune is code). Republish the prompt so prod's
  Langfuse-managed `extract-shared` matches the trimmed prose:
  `uv run python evals/sync_prompts.py`. No env or migration changes.

## [0.0.39.0] - 2026-07-21

### Changed
- Langfuse trace-export resilience — the SDK's 5s OTLP timeout is too short for a
  self-hosted instance; bumped `LANGFUSE_TIMEOUT` to 30s and `LANGFUSE_FLUSH_AT`
  to 128 (smaller batches) via the config bridge, so genuine slow-exports no
  longer drop traces. NOTE: the current "Failed to export span batch" on api +
  worker is actually a **500 Internal Server Error** from the self-hosted Langfuse
  OTLP ingestion endpoint (web health is 200, but the trace-ingestion path errors)
  — a backend issue in the `langfuse` Railway project (likely S3/MinIO blob
  storage or ClickHouse), NOT the SDK. This config helps timeouts but the 500
  needs the langfuse deployment fixed (see the langfuse-web/worker logs).

## [0.0.38.0] - 2026-07-21

### Changed
- Enrichment throughput — the stage's cost is the reliable-but-slow qwen extract
  (~42s, but I/O-bound so it parallelizes: 6 concurrent ≈ 1× latency). Raised the
  enrichment consumer to `concurrency=12` (batch 12) and sized the DB pool for it
  (`pool_size=20, max_overflow=20`). Roughly doubled local throughput (~4 → ~8
  items/min); prod gains more since the Langfuse span export is same-network there
  (locally the export retries were halving throughput).

### Known follow-ups
- Deeper enrichment throughput: embed (mpnet, CPU) contends at high concurrency;
  and `extract-shared` re-derives impacts that correlation also computes — trimming
  the extract schema would cut qwen's output size and latency.

## [0.0.37.0] - 2026-07-21

### Added
- Story trail — a **"The story so far"** timeline on the individual news page: a
  monochrome, chronological rail of the story's developments (branches) with a
  "Following" cast strip of the recurring actors, the current article marked
  in place ("You are here"). DESIGN.md-faithful: hairline rule, IBM Plex Mono
  dates (provenance), General Sans titles/cast, no lens hue (chrome), reveal-on-
  scroll stagger collapsing to instant under reduced-motion. Replaces the plain
  developments list; built from the existing `related` branches + entity cast —
  populates cross-language (an English politics event links to the Hindi CJP
  march via 4 shared actors).

## [0.0.36.0] - 2026-07-21

### Fixed
- Consistent central-actor extraction — `extract-shared` now instructs the model
  to always include the PRINCIPAL actors of a story (its main people, parties,
  organizations) even when an article covers a narrower sub-angle, and runs on
  **qwen** (gemini-3.5-flash reliably returned an EMPTY entities array under
  json_schema on the same text; qwen returned all six). Verified: the CJP march
  (Hindi), hunger strike (Hindi), and AIIMS (English) developments now all extract
  the same three actors — Cockroach Janta Party, Dharmendra Pradhan, Sonam
  Wangchuk — so branches share 3 and group into one story. `related_developments`
  raised to >=2 shared actors now that extraction is consistent.

## [0.0.35.0] - 2026-07-21

### Added
- Story branches — the event view now shows **"This story's developments"**:
  other events sharing a specific actor (person/organization, e.g. Sonam Wangchuk,
  Cockroach Janta Party) within a 30-day window. Entity-based (not LLM), so it
  surfaces the branches of a fast-moving story even when each is single-source and
  never thread-linked — and **cross-language** (the English AIIMS development links
  to the Hindi hunger-strike development via the shared actor). New `related`
  field on the event detail; `correlation.threads.related_developments`.

### Known follow-ups
- Down-weight ubiquitous actors by frequency to cut noise as volume grows.
- Story-level cumulative brief/perspectives across all branches (the events share
  1 actor today because extraction is fragmented — consistent central-actor
  extraction would let branches merge and earn a single story brief).

## [0.0.34.0] - 2026-07-21

### Changed
- Perspectives are now **actor-based, not origin-based** — the analysis groups
  coverage by WHO is framing the event (a party, an official/ministry,
  protesters, "Neutral reporting"), consolidated across all articles and
  languages, capped at 4 for readability. On a synthetic multi-source CJP input it
  produced "Cockroach Janta Party / Protesters", "Education Minister Pradhan /
  Government", and "Neutral reporting" — the competing narratives, not countries.
- The general brief is now **cumulative** for evolving stories — when member
  articles span multiple days/developments it writes the current state of the
  whole arc (began as X → then Y → now Z), so a late arrival gets the full story
  in one read. `event-analysis` prompt published to Langfuse.

## [0.0.33.0] - 2026-07-21

### Fixed
- Extraction reliability — `structured_chat` now sets a generous `max_tokens`
  (8192) so a large nested JSON can't truncate mid-string, and the complex
  `extract-shared` step runs on `google/gemini-3.5-flash` (the cheapest model
  malformed its JSON). Verified: extract now succeeds where flash-lite failed,
  and produces **canonical romanized entities from non-English text** — a Hindi
  article yielded `Abhijeet Dipke`, `Cockroach Janta Party`; another `Sonam
  Wangchuk`, `Kapil Sibal` — which is what lets cross-language coverage match.

## [0.0.32.0] - 2026-07-20

### Added
- Cross-language / same-story clustering — a new `entity_overlap` match tier
  merges coverage the near-duplicate embedding threshold misses: it requires >=2
  shared canonical entities plus a looser embedding band (<=0.55 distance) within
  the time window, so Hindi/Tamil/English retellings of one story become a single
  multi-source event (which then earns the deferred perspective/brief analysis).
  Uses the new events HNSW index.

### Changed
- `extract-shared` now emits all output in **English** and entity names in
  **canonical romanized form** (e.g. "Sonam Wangchuk", not the native script), so
  the same actor matches across languages and the feed reads in one language.
  Published to Langfuse.

### Known follow-ups
- End-to-end cross-language merge depends on enrichment reliably producing those
  canonical entities — the `extract-shared` flash-lite JSON reliability fix is the
  co-requisite before the real HI/EN CJP merge is fully validated on live data.

## [0.0.31.0] - 2026-07-20

### Changed
- Correlation throughput — decoupled the real-time attach from the expensive
  per-story analysis. Ingest now clusters/attaches an article to its event,
  merges the projection, and publishes `event.updates` immediately (no LLM), then
  marks the event dirty; a **debounced sweeper** runs perspectives/impacts/briefs
  + thread-linking once per story, coalescing a burst of coverage into a single
  pass (Redis ZSET, 90s leading debounce). **Single-source news skips the LLM
  entirely** — no competing perspective, and its brief renders on demand on first
  view. Measured locally: ~6× faster event formation (73 events/200s vs ~12/600s),
  and the LLM only runs on multi-source stories. New sweeper task in the worker's
  correlation stage.

### Known follow-ups
- Enrichment's `extract-shared` is now the bottleneck (flash-lite JSON failures) —
  needs a sturdier model/prompt.
- Cross-language / same-story clustering (looser band + entity overlap) so
  Hindi/Tamil/English coverage merges into one multi-source story.

## [0.0.30.0] - 2026-07-20

### Changed
- Multilingual embeddings — swapped `bge-small-en` (384) for
  `paraphrase-multilingual-mpnet-base-v2` (768) so cross-language coverage of the
  same story clusters together. Benchmarked + validated on the live CJP story:
  The Hindu (English) and Aaj Tak (Hindi) coverage of the same Parliament-march
  crackdown score 0.575 vs 0.179 for an unrelated story (bge-small couldn't
  separate Hindi at all: 0.56 vs 0.53). Migration `5493a4141cbb` moves the vector
  columns to 768 and **adds the missing HNSW index on `events.embedding`**
  (clustering + thread retrieval were doing a sequential cosine scan).

### Added
- India-language sources — Aaj Tak, Amar Ujala (Hindi), BBC Tamil (Tamil).
  Ingested + classified correctly (Hindi CJP items → politics).

### Known follow-ups
- Cross-language pairs (~0.57 sim) sit below the near-duplicate clustering
  threshold (0.88) — clustering needs a looser cross-language band + entity
  overlap (Wangchuk/Pradhan/CJP) to merge them, not tight embedding alone.
- `extract-shared` occasionally fails JSON on `gemini-3.1-flash-lite` (retries
  exhausted) — needs a sturdier model/prompt for that step.
- mpnet-base is ~1GB (vs ~130MB) — larger model download + RAM at runtime.

## [0.0.29.0] - 2026-07-20

### Added
- India-first, state-level geography. Onboarding now asks for your **state**
  (`/api/v1/regions`, ISO 3166-2, `covered` flag per state); the feed leads with
  your state, then national (`?state=IN-KA`, stable geo-tier over recency/score).
  State-edition sources (The Hindu state feeds + TOI metros) stamp their ISO
  3166-2 code deterministically through classification → `event.regions`, so the
  reader's local news surfaces first. New `common/regions.py`; `StateSelect`
  onboarding/interests component; profile gains `state`.

### Changed
- **Sources are India-only for now** — dropped international general outlets
  (BBC, Al Jazeera, Guardian, DW, France 24, SCMP, Dawn, TASS, CGTN, Anadolu,
  Press TV) and GDELT (international + rate-limited). Kept India national + state
  + the cybersecurity lens. RSS now runs **before** the CVE feeds so the general
  feed is never starved (CVE feeds stay cyber-lens-only, never in the general
  feed — a dedicated CVE section under cyber is a follow-up).
- Bulk pipeline stages (gate/classify/extract) → `google/gemini-3.1-flash-lite`
  (cheap + reliable structured output; the free `tencent/hy3` returned empty
  content).

### Verified (local, full pipeline on real India ingest)
- 827 India items ingested; state feeds tag `[IN, IN-XX]` through classification;
  correlation merges the state code into `event.regions` (Karnataka article →
  `[IN, IN-KA]`); feed `?state=IN-KA` surfaces the in-state event first. 28
  backend tests pass (+2 geo); frontend builds.

### Known follow-ups
- Correlation throughput is the bottleneck (~40s/event with briefs) — tune before
  scaling volume. City-level granularity + a separate CVE-advisories section under
  the cyber lens are next.

## [0.0.28.1] - 2026-07-20

### Fixed
- `.env.example` no longer ships an active `LANGFUSE_TRACING_ENVIRONMENT=development`
  line — it's commented out so a prod scaffold from the template can't inherit
  "development". Prod was never actually affected (Railway uses service variables,
  not this file; the config default is empty), but the template was misleading.
  Only local gitignored `.env` sets `development`.

## [0.0.28.0] - 2026-07-20

### Added
- Langfuse tracing environment — `LANGFUSE_TRACING_ENVIRONMENT` (bridged to the
  SDK in `common/config._export_langfuse_env`) tags traces so local/dev runs are
  filterable and never mixed with prod in the shared Langfuse. Local `.env` sets
  `development`; prod stays unset (`default`), so prod config is untouched.

## [0.0.27.0] - 2026-07-20

### Added
- Sign-up profiling — the sign-in form now collects **name + profession**
  (mandatory) so we can curate professional news lists later. Profession is a
  structured, sector-wise vocabulary (`common/professions.py`, 33 roles in 7
  groups, each mapped to a lens + interest sectors), served at
  `GET /api/v1/professions` and rendered as a grouped dropdown. Profile rides on
  the magic-link token and is stamped on the new user (migration `9ddbcc3fd269`
  adds `name`/`profession` to `users` + `auth_tokens`).
- Branded magic-link email (`common/email_templates.py`) — table-layout,
  inline-styled HTML following DESIGN.md (serif display, mono provenance, the
  spectrum bar, ink button), sent as HTML + plaintext via Resend.

### Changed
- Removed the "email delivery isn't wired" dev note from the sign-in page.
- Magic-link URL now honours `PRISM_WEB_URL` (set to the Vercel domain in prod).

## [0.0.26.0] - 2026-07-20

### Added
- OpenRouter as primary LLM provider (`LLM_PROVIDER=openrouter`) — one key, no
  weekly cap, per-token. Client picks base_url/key/headers by provider; Ollama
  stays as fallback. Per-stage model map moved to OpenRouter ids (free for
  high-volume/low-stakes stages, cheap-paid for content), all env-overridable.
- Ask-agent guardrail (`common/moderation.py`) — a cheap moderation pre-check
  rejects explicit/harmful/prompt-injection/spam questions before the RAG agent
  runs (no disallowed content, no paid junk prompts). Fails open with the agent's
  source-grounding as backstop. `PRISM_ASK_GUARD_ENABLED`, `PRISM_MODEL_GUARD`.
- Resend email sender (`PRISM_EMAIL_PROVIDER=resend`, `RESEND_API_KEY`,
  `PRISM_EMAIL_FROM`) — wires magic-link delivery to a real provider.
- Live-ingestion master switch (`PRISM_INGESTION_ENABLED=false`) — stops
  collectors + stalled-item requeue so no new news enters and the LLM pipeline
  idles: the cost brake while the prototype is being finished. On-demand
  briefs/Ask/digest still work.

### Notes
- New env documented in `.env.example`. Requires `OPENROUTER_API_KEY` (and
  `RESEND_API_KEY`) set on Railway before the backend deploys.

## [0.0.25.0] - 2026-07-20

### Changed
- Lens-brief grounding tuned — the brief prompt now explicitly forbids supplying
  names/places/dates/identifiers from the model's own world knowledge (the eval's
  top failure: naming the Genoa bridge or the Mexican state the record omitted),
  and pushes thin/single-source events to the shorter end of the range. Paired
  A/B on prod (same events, old cached vs freshly tuned): mean groundedness
  0.77 → 0.83, fixing the worst thin-record case (0.30 → 1.00). Published to
  Langfuse (lens-brief); `judge-brief-groundedness` + `market-digest` added to
  the sync manifest and published. Applies to newly generated briefs.

## [0.0.24.0] - 2026-07-20

### Added
- Market Pulse (`/pulse`) — an LLM-*synthesized* read across the day's top
  market stories (the value the feed's list can't give): a headline, a 2–3
  paragraph narrative connecting the through-lines, and grounded movers. Backend
  `GET /api/v1/digest/markets` generates from the top 12 finance/business events,
  caches in Redis for 3h with cross-replica single-flight (one LLM call per
  window, no table/migration). Grounding baked into the prompt (never invent
  numbers), and movers are **post-filtered to tickers that actually appear in the
  source events** — the LLM can't surface an inferred ticker. New `market-digest`
  prompt; response schema alias-tolerant. Header **Pulse** link; movers link to
  search. Generation verified against real prod data.

## [0.0.23.0] - 2026-07-20

### Added
- Brief groundedness eval (`evals/brief_groundedness.py`) — samples real lens
  briefs and LLM-judges each against the SAME structured record it was generated
  from (title, summary, perspectives, impacts, lens fields), flagging invented
  specifics. Guards the brief-depth work (longer briefs = more room to
  hallucinate). New `judge-brief-groundedness` judge prompt; verdict schema is
  alias-tolerant (Ollama doesn't enforce json field names — accepts
  grounded/score/grounded_score/groundedness_score). Baseline on prod (n=8):
  mean 0.66; briefs over-reach on thin/single-source records — a grounding gap
  to tune. Run: `python evals/brief_groundedness.py [N]`.

## [0.0.22.0] - 2026-07-20

### Changed
- Relevance-gate calibration verdict recorded (n=500 balanced DB-labeled
  `raw_items`): the embedding score can't safely replace the LLM gate. Max-cosine
  AUC 0.67; contrastive positive−negative anchors AUC 0.72, but at ≤3% relevant-
  news loss it gates only ~5% of junk, and ~13% junk-gated costs ~5% of real
  coverage — fails the "don't degrade content" bar. `enforce` stays unwired; keep
  the LLM gate. Documented in `common/config.py` + `classification/shadow_gate.py`
  so the roadmap item is closed rather than left as a stale "calibrate then flip".

## [0.0.21.0] - 2026-07-20

### Added
- Search — `GET /api/v1/search?q=` (keyword match across event title + summary,
  recency-ordered, no CVE-only filter since a query is explicit intent) and a
  `/search` page (debounced, URL-synced, StoryRowCard results) with a header
  search icon. No LLM.

### Changed
- Extracted the row→`FeedItem` serialization shared by feed and search into
  `api/routes/serialization.py` (`build_feed_item`); feed keeps its own curation
  filters (CVE-only, subsector). Pure refactor — all 21 backend tests pass.

## [0.0.20.0] - 2026-07-20

### Added
- `sitemap.xml` + `robots.txt` (native Next metadata routes) — the sitemap lists
  public pages and every story URL (from the feed, `lastModified` per event) so
  crawlers can discover the stories the v0.0.19.0 metadata describes; robots
  allows public content and disallows the user-specific pages (account, signin,
  auth, onboarding, interests, watchlist). Sitemap still serves the static pages
  if the API is down. Completes the crawlability half of SEO.

## [0.0.19.0] - 2026-07-20

### Added
- Shareable / SEO story pages — every story now emits per-story `generateMetadata`
  (title, canonical, OpenGraph `article`, Twitter `summary_large_image` with the
  event image, published/modified times, section) plus `NewsArticle` JSON-LD.
  Shares render a real card instead of a blank link; search engines can index
  and rich-result the pages. Site-wide OG/Twitter defaults + `metadataBase` on
  the root layout; `SITE_URL` resolves from `NEXT_PUBLIC_SITE_URL` → `VERCEL_URL`
  → localhost. Distribution win, no LLM.

## [0.0.18.0] - 2026-07-20

### Added
- Follow-from-story — one-tap follow toggles for a story's tickers and sector,
  inside the Markets lens block. Closes the watchlist loop: discover a signal
  while reading, follow it in place (no retyping on /watchlist). Lives in the
  auth-gated pro lens so every viewer can follow; reuses the watchlist API and
  normalizes to its stored form (ticker upper, sector lower) so toggle state
  reconciles with the list. Followed chips carry the finance hue.

## [0.0.17.0] - 2026-07-20

### Added
- Brief player — a "Listen" control on every lens brief that reads it aloud with
  sentence-level read-along highlight (the spoken sentence tints in the lens
  hue). Uses the browser's built-in Web Speech API (`speechSynthesis`) — no
  server TTS, no model call, no new dependency. Briefs are spoken one sentence
  at a time so the highlight tracks and long briefs dodge Chrome's ~15s
  single-utterance cutoff. Pause/resume/stop; hidden where the API is
  unsupported; narration cancels on lens switch and unmount. Reader-facing
  accessibility win that also makes the brief-depth work audible.

## [0.0.16.0] - 2026-07-20

### Added
- Watchlist ("Followed Signals") — read-only follows of tickers and sectors.
  New `watchlist` table (migration `149182e8b853`) + auth-gated routes: list,
  follow (idempotent, normalized — tickers upper, sectors lower), unfollow, and
  a matching-events feed (events whose sector or `finance.tickers` match a
  follow, via `jsonb_exists_any`). New `/watchlist` page (add/remove follows,
  see recent stories on your signals) + a header link when signed in. Push and
  alerts remain Phase 2 (they need delivery infra). Verified end-to-end over
  HTTP (auth + CRUD + matching + 401) in `tests/test_watchlist.py`.

## [0.0.15.0] - 2026-07-20

### Added
- Sign-in-gated professional lenses (no paywall — free once signed in): on a
  story, the general reader lens is open to everyone; the Markets and Cyber
  lenses show a lock and, on click, send signed-out readers to sign-in. The lens
  brief panel shows a "sign in to unlock" nudge instead of the pro read, the
  brief isn't fetched/generated for a locked lens, and a signed-out reader is
  never left parked on a locked lens (snaps back to general). Signed-in readers
  switch freely.

## [0.0.14.0] - 2026-07-20

### Changed
- Brief depth: the `lens-brief` and `event-analysis` prompts now produce
  substantive, structured briefs instead of a 3-5 sentence summary — general
  5-7 sentences (what happened → why it matters → what's contested → what to
  watch), professional (cyber/markets) 6-9 sentences with second-order effects,
  because depth is decision-relevant there. Grounding rules explicitly OVERRIDE
  length: if the event data is thin, state what is not yet known rather than
  invent detail to fill the brief (the trust failure mode of AI news). Output
  JSON shape is unchanged (text + points per lens), so no code change; one
  cached call per event, so cost/latency is ~flat. Runtime prompts live in
  Langfuse — `evals/sync_prompts.py` publishes these fallbacks to make it live.

## [0.0.13.0] - 2026-07-19

### Added
- Sign-in UI (magic link): `/signin` requests a one-time link, `/auth/verify`
  exchanges it for a bearer session, `/account` shows the account + sign out, and
  the header shows a sign-in link / account chip. Session is stored client-side
  (`lib/session.ts`); email is server-side + pluggable, so in dev the link prints
  to the API logs and the whole flow works with no provider. New sign-ins get the
  free Markets samples granted automatically.

### Fixed
- **`get_db` never committed**, so every write endpoint (auth — and later the
  paywall gate + watchlist) silently rolled back: the magic-link row was never
  persisted and verify always 401'd, even though the logic-level tests passed
  (they use `session_scope`, which commits). `get_db` now commits on success /
  rolls back on error, with a regression test that drives the dependency directly.

## [0.0.12.0] - 2026-07-19

### Changed
- Catalyst-type badge (design-review E1/D5): the markets catalyst (EARNINGS,
  REGULATORY, RBI, …) now renders as a proper IBM Plex Mono "evidence" chip on
  story cards and in the story view — the SEBI-safe reframe (what kind of event
  is moving this, sourced) rather than a buy/sell direction. Shown on any markets
  story (was hidden unless the finance lens was active), monochrome by default and
  the markets hue only when the finance lens is speaking (color-means-lens).

## [0.0.11.0] - 2026-07-19

### Changed
- CI backend job now runs against real Postgres (pgvector) + Redis services:
  `alembic upgrade head` (plus a down/up round-trip) runs on every PR, and the
  DB-dependent tests (atomic quota concurrency, magic-link auth flow, Redis
  single-flight) actually execute instead of skipping. A migration that fails
  `alembic upgrade head` now fails CI instead of reaching Railway.

## [0.0.10.0] - 2026-07-19

### Fixed
- **Backend deploys were failing their healthcheck** and Railway was silently
  keeping an old (pre-migration) release live. Root cause: the pgvector HNSW
  index build in migration `51de411d824c` used PARALLEL maintenance workers,
  whose dynamic-shared-memory segment overflows the small `/dev/shm` on Railway's
  managed Postgres (`could not resize shared memory segment … No space left on
  device`) — so `alembic upgrade head` in the start command aborted and the API
  never booted. Fix: build all indexes `CONCURRENTLY` (they sit on
  worker-written tables) inside an `autocommit_block`, `IF NOT EXISTS` for
  idempotency, and `SET max_parallel_maintenance_workers = 0` so the HNSW build
  runs single-threaded (~12s for 25k rows, no DSM allocation). The valid HNSW
  index was also built on prod out-of-band so this deploy's migration no-ops it.

## [0.0.9.0] - 2026-07-19

### Changed
- Hero prism, WebGL: the glass now uses proper `MeshTransmissionMaterial` settings
  (samples + resolution for smooth non-grainy refraction, `ior` 1.6, dispersion held
  at an elegant ~0.45 instead of a maxed-out fringe, subtle distortion), antialiasing
  on, retina `dpr`, and a single soft facet line instead of the hard double CAD
  wireframe — a premium glass prism rather than an outlined cone.
- Hero prism, static fallback (no-WebGL / reduced-motion / SSR): the flat hollow
  triangle is now a glassy filled prism with a soft glow and gradient-faded spectrum
  rays, so it reads as intentional even without the 3D scene.
- Renamed "Both Sides" → "Perspectives" across the app (story section title, landing
  copy, taglines, meta) and reframed "a political story has two framings" to "every
  story is told differently depending on who's telling it" — accurate to the N-origin
  reality and consistent with the "One story. Every perspective." tagline.

## [0.0.8.0] - 2026-07-19

### Changed
- On-demand lens-brief generation now single-flights across API replicas via a
  Redis lock (`common/locks.py`), replacing the in-process `asyncio.Lock` that
  only held within one process. A burst of viewers of the same (event, lens) now
  costs one LLM call fleet-wide, not one per replica — and, once the paywall
  lands, one sample decrement instead of a double-spend. Falls back to generating
  if the lock holder stalls, so a request never hangs. Exclusivity proven against
  live Redis in `tests/test_locks.py`.

## [0.0.7.0] - 2026-07-19

### Added
- Magic-link authentication (migration `de000473f0e5`): `POST /api/v1/auth/request`
  emails a single-use link, `POST /api/v1/auth/verify` exchanges it for a bearer
  session, `GET /api/v1/auth/me` returns the account. New `users` sign-ins get the
  free Markets samples granted automatically. Security (eng-review N3): tokens
  stored only as SHA-256 hashes, single-use + time-limited magic links, bearer
  sessions (no cookie → no CSRF), per-email rate limiting, and a DPDP consent gate.
- Pluggable email sender (`common/email.py`) — defaults to a console sender so
  auth works end-to-end in dev; swap `prism_email_provider` for a real backend later.
- `api/deps.py::get_current_user` — the bearer dependency the read-time gate,
  watchlist, and personalized brief will hang off.
- Full auth flow + security edges (single-use, expiry, rate-limit, bad token)
  verified against Postgres in `tests/test_auth.py`.

## [0.0.6.0] - 2026-07-19

### Added
- Freemium data model, step one: `users` and `usage_quota` tables (migration
  `02f6edae6a63`) plus `common/quota.py`. The Markets-lens sample cap is one
  counter per account, decremented with a single atomic
  `UPDATE ... WHERE remaining > 0 RETURNING` so concurrent viewers can never
  double-spend the last sample — the cost wall the paywall depends on. Proven by
  `tests/test_quota.py`: 25 concurrent consumers of a 5-sample account consume
  exactly 5 (the test skips cleanly when no database is reachable).

## [0.0.5.0] - 2026-07-19

### Added
- Database indexes on the read hot paths (migration `51de411d824c`): a composite
  `events(sector, last_updated_at DESC)` for the feed window, `event_id` indexes
  on `perspectives` and `impacts` for event-detail joins, and an **HNSW** ANN
  index on `article_chunks.embedding` so agent retrieval stops full-scanning the
  vector column. Applies and reverts cleanly (verified up + down against pg16).
  Prevents latency getting worse once paid "unlimited Ask" ships.

## [0.0.4.0] - 2026-07-19

### Added
- Relevance-gate shadow scorer: an embedding-based relevance score (fastembed,
  in-process, no new dependency) now runs alongside the LLM relevance gate and
  logs a `shadow_gate` line with the score and the LLM's pass/fail for every
  gated news item. Behavior-neutral — it does not filter anything yet. This is
  step one of the LLM cost fix: calibrate the score band from the logs, then set
  `prism_gate_mode=enforce` so only borderline items reach the LLM. Gated by
  `prism_gate_mode` (shadow | enforce | off; default shadow).

## [0.0.3.0] - 2026-07-19

### Changed
- Serving layer refactor: `api/main.py` (573 lines) split into `api/routes/`
  (meta, feed, events, admin) plus `api/schemas.py`. Behavior-identical — the
  served endpoint set is unchanged (locked by `tests/test_api_routes.py`). This
  is the refactor-first step before the freemium build adds auth, billing, and
  watchlist routers, so they land in their own modules instead of one 1000+ line file.

## [0.0.1.0] - 2026-07-19

### Added
- The re-typeset lens flip: switching lenses on a story now sweeps a
  lens-colored scan line across the analysis while it re-inks — the same
  story, visibly re-read. Plays only when you flip (never on page load) and
  collapses to an instant swap under reduced motion.
- A dedicated provenance typeface (IBM Plex Mono) for the evidence layer:
  timestamps, source counts, citation numbers, funding labels, and news-chain
  dates now read as data, distinct from prose.

### Changed
- UI typeface is now General Sans (self-hosted, with a true bold weight),
  replacing Space Grotesk.
- Chrome is monochrome: interface color now only ever signals which lens is
  speaking — region and coverage badges, thread links, label chips, and text
  selection re-inked to the neutral scale. Ticker chips stay in the markets
  hue by design (they are the markets lens speaking).
- Story and feed metadata is easier to read (higher-contrast provenance text).

### Fixed
- Mono-labeled chips no longer render synthesized faux-bold.
