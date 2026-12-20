# The story page in v3: three comps (T-083-b, unit 1 of 4)

D-40: when someone opens a story it must make sense at once, and it must show the reports being made, along the
timeline, so a person can follow it. This folder holds three clickable comps of that page, drawn by three separate
designers on the same real data, for the critic and the advisor (unit 2) to choose from or combine. Open
[`index.html`](index.html).

| File | What it is |
|---|---|
| [`data/stories.js`](data/stories.js) | The data every comp draws. Read from the public API (`api.readprism.news`) on 2026-12-20 at 19:52 UTC. Tracking parameters (`utm_*`, `at_medium`, `at_campaign`) are removed from the links; nothing else is changed. |
| [`audit-production.md`](audit-production.md) | The unslop audit of today's production story page: light slop; the reports are not on the line; on a phone the timeline starts below the fold. |
| [`comps/a.html`](comps/a.html) · [`a.md`](comps/a.md) | A, in place: the full set opens on the line, at every width. |
| [`comps/b.html`](comps/b.html) · [`b.md`](comps/b.md) | B, beside: the full set opens in a solid pane from 1024, and in a sheet with a glass lip under 1024. At rest the pane lists who reported the story, in the order each outlet first did. |
| [`comps/c.html`](comps/c.html) · [`c.md`](comps/c.md) | C, both by size: on the line under 1024; master and detail from 1024, the pane holding the latest development at rest; the rail folds away. |
| `comps/shots/` | Each designer's own screenshots (viewport, quantised): `<comp>-<story>-<width>-<theme>[-state].png`. |

## The four stories (counts from the API; per-development figures computed from `stories.js`)

| | Story (its label, shortened) | Developments | Reports | Outlets | Languages | Days | Note |
|---|---|---|---|---|---|---|---|
| long | Russia–Ukraine war | 878 | 1,751 | 33 | 13 | 90 | 601 developments hold 1 report; the biggest holds 27; 549 carry a quote |
| short | UAE delegation meets the Prime Minister | 2 | 2 | 2 | 2 | 2 | the median case: 2 developments, 1 report each, in Malayalam and Hindi |
| one | Gokak taluk Kannada literary conference | 5 | 5 | 1 | 1 | 12 | one source so far, Kannada; not indexed |
| quiet | SC split over the Chief Election Commissioner appointment law | 12 | 42 | 20 | 6 | 18 | nothing new since 2026-10-11 |

Every development headline in these four stories is written by Prism from its reports (`by: "prism"`); the
outlets' own headlines are on the report rows. "Now" in the comps is the read time; a reader's state (signed in,
following, a last read, chosen languages, arriving at one development) is a control in each comp's strip, never data.

## What is common, and what differs

All three print a development's first reports on the line at rest, in the order they were published (outlet, the
outlet's own headline in its script, the time, a link out), and all three show up to 3 before "All {k} reports":
3 shows every report of 777 to 778 of the 878 developments in the long story. They differ in where the full set
opens (choice A) and in how they answer B to E. Each comp's notes give its answers, measured; the critic compares
them in unit 2.

| | A, in place | B, beside | C, both by size |
|---|---|---|---|
| B: which reports at rest | first published; under a language filter the reader's languages first, and the earlier report in another language named | first published in the reader's languages; one line names an earlier report in another language | first published, or the reader's languages first; a fact line keeps who reported first |
| C: 27 beside 1 | the same height at rest; opens in place to every row, then its quotes | the same shape at rest; the count and the opener say the size | the same rhythm; the pane takes the 27 from 1024 |
| D: first screen at 390, median story | the latest development's headline; no report row yet | the latest headline and the start of its one report row | the latest development and the start of its report row |
| E: when the jump appears | the long story; month and day, a 30-entry window around the chosen day | the long story; months, then days that hold a development | over 30 developments or over 31 days; months then days, the window moves |
| New since you read | `New` on entries and new reports, a divider, a count, a row in the jump | for a follower with a read mark: a count, `New`, a divider | a count in the header, `New`, a divider, also in the pane |
| Live blur layers, most (390 · 1440, full) | 1 · 2 | 2 · 2 | 2 · 2 |
| Worst text contrast measured | 5.27 | 5.01 | 4.56 (grey on the chosen entry's seat) |
| Slowest first answer to the opener (headless) | 34 ms | 44 ms | 32 ms |

The figures above are the designers' own measurements, as written in their notes; unit 2's critic measures again.

## Not done in this unit (each comp's "Open" lists its own)
- Urdu chrome and right to left, every size class beyond 320, 390, 768, 1024 and 1440, and every D-33 state of the
  page: unit 3.
- Paging inside a set of more than 30 reports (the archive's largest development holds 177): drawn by none.
- Asks of the components lane and the API are listed at the end of each comp's notes; unit 2 sends the kept ones as
  `prog note`s to the components session.
