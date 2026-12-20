# The story page's data, as counts (T-083-a, D-40)

Read from production Postgres on 2026-12-20, read-only (`default_transaction_read_only`, 5 s statement timeout), in
three passes: 15:10:13 to 15:10:25, 15:11:28 to 15:11:38 and 15:33:28 to 15:33:36 UTC. 27 aggregate statements; 24
answered (none slower than 2.2 s); 3 did not (two lacked permission, one passed the 5 s limit) and are marked "not
measured" below. Each window was announced and closed by `prog note`. Only counts are kept here: no row, no
story name, no address.

## What is counted

- **Served story**: a row of `stories` with an anchor (`anchor_event_id` set, so the judge built it), not `shadow` and
  not merged into another. It is the predicate serving reads membership by (`api/queries/stories.py`,
  `story_members_sql`; `api/routes/admin_stories.py`). It is every story that has a page, not only what `/trending`
  lists.
- **Development**: an event that is a member of a served story (`story_events`).
- **Report**: an article attached to a development (`event_memberships`). **Outlet**: a distinct source (feed) among a
  development's reports. A publisher with two language feeds counts twice here; the page counts mastheads, so the
  page's outlet figure can be a little lower.
- **Language**: the feed's language, none read as English (as `web/src/lib/coverage.ts` does).
- **Time**: a development's `first_published_at`, else its `first_seen_at` (the timeline's clock). "Days run" is the
  first to the last development, both days counted.
- Percentiles are `percentile_disc` (a real value from the data, never interpolated).

## All served stories

| | p50 | p90 | p99 | largest | n |
|---|---|---|---|---|---|
| Developments a story holds | 1 | 2 | 7 | 6,149 | 147,689 stories |
| Reports a development holds | 1 | 2 | 9 | 177 | 223,873 developments |
| Outlets a development holds | 1 | 2 | 8 | 36 | 223,873 |
| Languages a development holds | 1 | 2 | 5 | 13 | 223,873 |
| Languages a story holds | 1 | 2 | 5 | 13 | 147,663 (26 stories have no report attached) |
| Reports a story holds | 1 | 3 | 16 | 12,661 | 147,663 |
| Days a story runs | 1 | 2 | 16 | 91 | 147,689 |
| Developments on a story's busiest day | 1 | 1 | 3 | 425 | 147,689 |

- Stories by size: 129,061 hold 1 development (87%); 17,612 hold 2 to 9; 951 hold 10 to 99; 62 hold 100 to 999; 3
  hold 1,000 or more.
- Developments by reports: 179,251 hold 1 report (80%); 42,483 hold 2 to 9; 2,138 hold 10 to 99; 1 holds 100 or more
  (177 reports from 36 outlets in 13 languages).
- Status: all 147,689 served stories carry status `dormant` today. 142,684 (97%) have had no development for 7 days or
  more. The newest development in any served story is dated 2026-12-15; 5,005 stories had one in the last 7 days and
  52,518 in the last 30.

## Stories that hold two or more developments (the stories a timeline is for)

18,628 stories.

| | p50 | p90 | p99 | largest |
|---|---|---|---|---|
| Developments a story holds | 2 | 6 | 44 | 6,149 |
| Days a story runs | 5 | 15 | 43 | 91 |
| Days on which it had a development | 2 | 4 | 18 | 88 |
| Developments on its busiest day | 1 | 3 | 10 | 425 |
| Reports a development holds | 1 | 3 | 13 | 177 (n = 94,838 developments) |
| Languages a story holds | 2 | 4 | 9 | 13 |

- Developments with one report: 68,102 of the 94,838 that have a report attached (72%).
- The three largest stories hold 6,146, 2,195 and 1,927 developments with reports attached (6,149 counted by
  membership alone: three of the largest story's developments have no report), over 87, 85 and 34 days, with a
  development on 87, 85 and 33 of those days, in 13, 12 and 13 languages.

## What the page must be designed for

1. **The common story is short.** The median story with a timeline holds 2 developments and runs 5 days; 90% hold 6
   developments or fewer. The first screen at 390 must work for a story of 2 developments with 1 report each, without looking empty
   and without a control that has nothing to do (a date jump on a 2-entry line).
2. **The common development is one report.** 72% of the developments with a report on a multi-development story
   have one report.
   So "one source so far" is the normal entry, not an edge state, and showing a development's reports on the line
   costs one row for most entries.
3. **The tail is real.** 65 stories hold 100 or more developments; one holds 6,149
   over 87 days (about 70 a day; the busiest single day of any story held 425). The line must page by day and jump by day and by month, and
   one day can hold hundreds of entries.
4. **A development's reports range from 1 to 177.** p99 is 13 on a multi-development story. "All {k} reports" needs a
   cut-off near the p90 to p99 range (3 to 13), and a development of 177 must not push its neighbours off the screen.
5. **Languages are usually one or two per development** (p90 2, max 13) and two to four per story. Keeping the reader's
   languages first and counting the rest is cheap in the common case and matters in the large stories (12 to 13).
6. **Quiet is the normal state of the archive.** 97% of served stories have been quiet 7 days or more, so the quiet
   form of the page ("Nothing new in {d} days") is what a reader arriving from search sees most.

## A third pass (15:33:28 to 15:33:36 UTC)

| | count |
|---|---|
| Reports on served stories | 339,225 |
| of which with no publication time | 267 (0.08%) |
| Developments with two or more reports | 44,622 |
| of which the first two published in the same minute | 942 (2.1%) |
| of which the first report has no publication time | 167 |
| Story follows, and how large the followed stories are | not measured: the read-only role has no access to readers' follows |
| Developments with a quote extracted from one of their reports | not measured: the statement passed the 5 s limit |

So "who reported first" can be printed for almost every development; a tie in the same minute (2.1%) and an undated
first report (167) need a designed form.

## Caveats

- The two status facts (all `dormant`; nothing newer than 2026-12-15) are recorded as read, not explained here; they
  are for the pipeline lane. If the pipeline has stalled since 2026-12-15, the share of quiet stories is higher today
  than it would be in normal running; 52,518 stories (36%) had a development in the last 30 days.
- Whether the largest stories are one story or a topic grouped as one was not checked.
- Which stories readers follow was not measured, so nothing here says the long stories are the followed ones.
- 26 served stories have no report attached; the page needs a form for them.
