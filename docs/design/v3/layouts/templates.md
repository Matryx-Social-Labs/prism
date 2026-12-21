# Templates: the kinds of page and the tracks they use

Design System v3, direction D, phase 3a (T-082); the hub, phase 3b-i. One section per kind of page that d/ draws. Each says what the kind
is for, which tracks of the shell it uses at each of the five size classes ([`shell.md`](shell.md)), what a second
track holds and from what width, what is first on screen, and the worst cases. The pages in
`docs/design/v3/directions/d/` are the truth; the page notes in [`../pages/`](../pages/) give each page's behaviour and
are not restated here. Classes: compact under 600, medium 600 to 1023, expanded 1024 to 1279, large 1280 to 1535,
xlarge from 1536. "Two-track" is `component.shell.breakpoint.two-track`, 47.5rem (760 px at 16 px text).

Every kind shares these rules: one `h1`; prose at most `component.shell.column` (680); a second track only where the
page already has the content for it (never a summary, related reading or anything new); at xlarge everything inside
the 1600 cap and only a photograph crosses it.

## Edition: Today

**For.** Learn what happened today in the edition's order, and know when done. The lead's count is the hero.

| class | tracks |
|---|---|
| compact | one column on the 20 margin: the cover (photograph dissolving down, `1 of n`, headline, whose, the count, the languages), then rows 2 to n, then "Everything reported today"; the bar floats at the foot |
| medium, under two-track | one column on the 40 margin; the phone's cover, the photograph above the text as a strip at its own 16:9, at most `component.cover.photo-height-medium` (360) high (F7: heads kept on all 21 photographs at 759; the phone's 248 band cut 6). Under 480 px high the headline comes before the photograph |
| medium, from two-track | still one track (R3): the lead's text at the start (58% of the column, whose line at 72% so small type stops where the photograph starts), the photograph beside it at the end, 62% wide and `component.cover.photo-height-medium` (360) tall, bleeding to the screen's edge; rows under the lead, as at 1024. The count at the phone's size |
| expanded | one column on 72 with the bar in the masthead; cover text 620; the photograph top right, `photo-height-desktop` (540), dissolving left and down, and to a quarter under the masthead to 1535 (`--mask-mast-d`, F5: AA for the five over it) |
| large | two parts (today.md): the lead at the left; the photograph and the rest of the day's rows at the right; the chart in two columns |
| xlarge | as large inside the cap; the photograph reaches the screen's edge |

**The second track.** Today never takes a second column at medium: two tracks at 1023 would reverse at 1024, where
the rows sit under the lead (R3; the critic measured the reversal in comp B). From 1280 the rows sit beside the lead.
The step from 1023 to 1024 still changes the composition (the lead gains its quote and brief, the headline grows):
deliberate, because medium is its own tier, not a narrow desktop.

**First on screen.** On a phone at 390 × 844 the first headline starts at 35.4% (DESIGN.md Density); at 360 × 640 at
46.7% (missed). At 768 × 1024 at 10.8%; on a phone on its side at 34% (667 × 375) and 29% (844 × 390). Over 40%:
43% at 600 × 900 and 42% at 759 × 900, the photograph strip's cost (Open, carried to 4b).

**Worst cases.**
- No photograph (`?photo=0`): the bare cover, type on the ground, the count at `hero-bare` (184) under 1024. The
  medium rules apply to a cover with a photograph only, so a bare cover keeps the phone form at medium.
- One source: the hero prints "One source so far" with its ring, no figure.
- A long Indic headline: wraps at the script's line height inside the 58% text column; not measured at medium in 3a.
- Urdu at 768: mirrored; the photograph bleeds left, the five at the row's left end (measured).
- Contrast over the photograph at medium: the headline (large type) least 9.41 at 1023 over the 21 photographs on
  its glyph lines; the whose line ends 5 to 14 px before the photograph's box, on the ground (5.27 light, 5.83 dark).
  From 1024: the headline p5 at least 4.78 at 1024, the five at least 4.87, over the 21 (phase-3a.md).

**References** (`~/prism-program/design-refs/layouts/today-edition.md`, `coverage.md` row `today-edition` 6/6):
Particle News, a counted end and an article count on each row
(https://mobbin.com/screens/8ad7ff8c-b21a-4e6c-b53f-89bcc2768947); Substack, one narrow reading column on a wide
screen (https://mobbin.com/screens/a73e691c-0ab5-4bfd-b0b6-7e4323728b03); Quartz, two short ledgers under section
heads (https://mobbin.com/screens/254f5c0f-befa-440f-a3b8-cf1f0049845d). A news product's web "caught up" end is not
from Mobbin.

**In d/:** `today.html` (`?photo=0`, `?view=seq&i=k`, `?view=end`). The sequence (`.td-seq`) keeps the phone cover at
medium; from 1024 its photograph starts below the top bar (y 144 to 548 at 1024), so Share is never under it (F4).

## Reading page: a record

**For.** Check a happening: who carried it, in which languages, what exactly was said. The count is the hero, and
"Who reported it" is the evidence.

| class | tracks |
|---|---|
| compact | one column: the wordmark and Menu, the top bar, header, brief, photograph band, Who reported it, the exact words, the story, actions |
| medium, under two-track | one column on the 40 margin; the five in the masthead and the top bar under it; under the header a plain link "Who reported it" to the section, with no number (R5) |
| medium, from two-track | two tracks, 1.6 : 1 (R4): the reading (header, brief, the exact words, the story, actions) beside the ledger, at least `component.shell.rail` (264) wide. The photograph heads the ledger beside the headline and bleeds to the screen's edge; Who reported it runs under it, level with the brief's rule. With no photograph the header spans both tracks |
| expanded, large | d/'s 1.6 : 1 from 1024, unchanged; the photograph's column at least `component.photo.band-min-height-desktop` (360) tall |
| xlarge | as large inside the cap; the photograph reaches the screen's edge, its credit inside the cap |

**The second track.** The ledger, Who reported it, beside the reading from 47.5rem (R4: the default built, put to the
founder). From layout.css's grid, the reading is 396 px at 768 and 563 at 1023 (the content less the 28 px gap, less a
ledger of at least 264). The DOM order stays the phone's, so the reading order does not change with the width.
Each count is printed once on the first screen: from two-track the ledger's "{k} of the {n} outlets" line and the
brief note's figure are hidden (the hero keeps "{k} of {n}", the list's heading "{n} reports"; F6).

**First on screen.** The headline, whose, the count line and the brief's start; from two-track the photograph and the
ledger's head beside them. The first headline at 13.7% at 768 × 1024; on a phone on its side at 38% (667 × 375) and
36% (844 × 390); in Kannada at 667 × 375 at 50 to 52% (Open, carried to 4b).

**Worst cases.**
- No photograph (`?photo=0`): no band, no plate; the header spans both tracks.
- One source (`?one=1`): "One source so far" once, with its ring; the top bar's middle is empty.
- A long Indic headline: wraps in the 1.6 track at the script's line height; at 768 that track is 396 px. Not
  measured at medium in 3a.
- Podcasts after the brief (`record.html?f=1`): the rows below move down one, as from 1024.

**References** (`~/prism-program/design-refs/layouts/record.md`, `coverage.md` row `record` 6/6, products mobile/desktop): Perplexity's
article, sources beside or under the reading (https://mobbin.com/screens/8a7e1093-c868-416c-9242-a686ba8ead7d);
Phantom, the count as the heading over the report list
(https://mobbin.com/screens/1876925c-4297-496c-a575-e3bdb829ddc6); Microsoft Copilot, the reading column with an index
beside it (https://mobbin.com/screens/602ae92b-9bf8-49dd-9e44-7632bab04bf0). A full outlet-by-outlet list on the web
is not from Mobbin.

**In d/:** `record.html` (`?reading=1`, `?one=1`, `?photo=0`, `?lang=hi|kn|ur`), `record.html?f=1`.

## Reading page: a story

**For.** Follow a story over days: where it stands now, how it began, and the developments between.

| class | tracks |
|---|---|
| compact | one column: the name, the span line, Follow, Latest then Began stacked, then the timeline with its days as headers |
| medium, under two-track | one column on the 40 margin; the five in the masthead and the top bar |
| medium, from two-track | now and then side by side, Latest beside Began at 7 : 5; the timeline's days in their own gutter, `component.timeline.day-gutter` (136), beside the line. No list rail under 1024 |
| expanded, large | the list rail (264) at the start, "Stories that run for days", sticky in its own track; now and then; the day gutter |
| xlarge | as large inside the cap |

**The second track.** Now | then from 47.5rem. No detail pane at any width: at rest it would repeat Latest (story.md).

**First on screen.** The name, the span line, Follow and Latest's headline. On a phone on its side the first headline
starts at 39% (667 × 375) and 38% (844 × 390); in Hindi and Urdu at 41 to 42%, in Kannada 50 to 52% (667 × 375; Open,
carried to 4b).

**Worst cases.**
- No photograph: the story's normal; nothing is drawn in its place.
- One source: Latest prints "One source so far" with its ring.
- An Urdu headline inside an English page carries its own `dir` and, as built, aligns to the page's start edge (left):
  `text-align: match-parent` in tokens.css, deliberate code, not a fault. The critic (L2) asked for it to be ruled
  once; no ruling yet. Open: phase 4b (the page-language pass).
- The span line's list in Urdu at 320 with 200% text ran 12 px past the viewport before 3a; the dot's slot is now
  `min(1em, var(--gutter))` and the items end at 320, 0 px past (phase-3a.md).

**References** (`~/prism-program/design-refs/layouts/long-story.md`, `coverage.md` row `long-story` 8/7): Gumloop's
changelog, a date gutter beside long entries (https://mobbin.com/screens/5d21bfe5-0345-4eea-a155-f7b34365f7d8); Coda,
the plainest dated ledger (https://mobbin.com/screens/98832909-79de-46db-b570-eba8121b85ae); SCMP, time over text on a
line, newest first (https://mobbin.com/screens/559c0a36-a743-4f52-b07d-e1168b816803).

**In d/:** `story.html`.

## List: search

**For.** Find a story or a report and open it. Search is a choosing page.

| class | tracks |
|---|---|
| compact | one column: the field under the masthead, the chips with counts, the scope line, stories, then reports; no pane |
| medium | one column at the masthead's start edge on the 40 margin (F3), widening with the window (943 at 1023) |
| expanded | the field and results in `component.shell.search-column` (760) at the start edge; no pane |
| large | the 760 column and the detail pane (400) with the selected result printed in |
| xlarge | as large inside the cap; the pane's photograph reaches the screen's edge |

**The second track.** The detail pane, from 1280 only. No list rail at any width: search has no list of its own to
hop between.

**First on screen.** The field directly under the masthead, then the chips and the first results.

**Worst cases.**
- No results: one honest sentence, the field kept.
- A query in another script: the input runs its own way (`dir="auto"`).
- Urdu at 320 with 200% text: the input is 220 px wide (it was 39, under 44); Clear wraps under it (phase-3a.md).

**References** (`~/prism-program/design-refs/layouts/search.md`, `coverage.md` row `search` 9/7): NYT, filters in
one line over a text list (https://mobbin.com/screens/7c2efce8-5971-48e0-953f-9a109e0067ad); Quartz, the count as the
first line (https://mobbin.com/screens/f8625bc0-e555-444f-aa28-c90615d275c9); SCMP, the printed result count and two
filters on a phone (https://mobbin.com/screens/d61f166e-8b72-4c72-b48b-0dd3fbfff365). Also
`~/prism-program/design-refs/layouts/list.md` (8/7) for a plain list page.

**In d/:** `search.html`.

## Settings: `/you`

**For.** See what Prism is set to do, and change one thing without hunting.

| class | tracks |
|---|---|
| compact | one column of groups; sheets from the foot |
| medium | one 680 column at the masthead's start edge on the 40 margin (F3): x 40 at 768 and 1023, then 72 from 1024, the margin's step |
| expanded, large | one 680 column at the page's start edge (x 72 to 752 at 1440), not centred; no rail; sheets centred |
| xlarge | as large inside the cap |

**The second track.** None. A rail on `/you` is put to the founder (request 20261212-150156) and not drawn.

**First on screen.** The page's heading and the first group's rows, each with its current value.

**Worst cases.** Long names in Urdu and Malayalam; at 200% text the language step's foot sheds to the main action
(settings.md). Under 375 a row's value goes under its name.

**References** (`~/prism-program/design-refs/layouts/settings.md`, `coverage.md` row `settings` 11/10): Later, one
column for a short settings page (its centring not taken, F3) (https://mobbin.com/screens/09cb8f1d-0543-4622-9309-76ff51849d66); MLS, what is
followed first and preferences after (https://mobbin.com/screens/4f38ff14-74bb-4bc0-88b2-a20b46ef864d); Pipedrive, a
side list for a long settings page, which Prism's short list does not need
(https://mobbin.com/screens/c9ab9c9b-56b8-451f-b63b-23c8690a7449).

**In d/:** `you.html`.

## Form: `/account` and `/plus`

**For.** `/account`: see the plan's state and take the one action it allows. `/plus`: choose a plan and pay, with the
terms beside the action.

| class | tracks |
|---|---|
| compact | one column; sheets from the foot, their foot pinned |
| medium | one 680 column at the masthead's start edge on the 40 margin (F3); `/plus` stacked |
| expanded, large | `/account`: one 680 column at the page's start edge. `/plus`: the paid plans beside Free, a hairline at Free's start edge |
| xlarge | as large inside the cap |

**The second track.** On `/plus` from 1024, Free beside the paid plans. None on `/account`.

**First on screen.** `/plus`: the heading, the offer line and the plans. `/account`: the plan's heading and its state
line.

**Worst cases.** At 320 with 200% text nothing scrolls sideways and the heading hyphenates (plus.md); the cancel sheet's
foot with `Cancel anyway` in view at 200% text.

**References** (`~/prism-program/design-refs/layouts/form.md`, `coverage.md` row `form` 8/8): Walmart, a bare stack
with no card (https://mobbin.com/screens/d220c386-e627-49d2-b2ac-e197da425d9e); Kajabi, a label and sentence beside
the fields (https://mobbin.com/screens/0212958c-aa37-4ac3-88ca-f7441380b71a); Cosmos, the destructive action quiet
and last with its consequence (https://mobbin.com/screens/fcbe23bc-052e-4676-8c67-5299949475a6).

**In d/:** `account.html`, `plus.html`.

## Hub: one subject's home

Phase 3b-i. Six kinds share one template: an entity (a person or an organisation), a sector, a subject, a state,
the state index and a day. Every kind is a `record` page in spec 05's sense: the top bar holds the way back, named for
where it goes ("Back to Today", "Back to States", "Back to Archive", a subject's "Back to {parent}"), and Share.
At compact the five are behind Menu (README 99). The page's behaviour is in [`../pages/hub.md`](../pages/hub.md) and its figures in
[`../measurements/phase-3b-i.md`](../measurements/phase-3b-i.md).

**For.** See what has been reported about one subject, and how widely, and keep it: the name, one line of facts, at
most one control, then its list of happenings as chart rows under section heads.

| class | tracks |
|---|---|
| compact | one column on the 20 margin: the header (the name as `h1` at `fs-7`, one step down past about 40 characters; a day's date at `fs-5`, on one line at 390; the facts line; Follow on the `h1` line when it fits, else at the facts line's end), then the list, then the rest as plain sections |
| medium, under two-track | one column on the 40 margin, as compact |
| medium, from two-track | entity, state and day: two tracks at 1.6 : 1, the second at least `component.shell.rail` (264), the gap `primitive.space.6`; the header spans both; the list in the first track, the rest in the second. Sector, subject and the state index: one track of `component.shell.search-column` (760) at the start edge, the rest margin |
| expanded | as medium from two-track; the gap `primitive.space.8`; the `h1` at `fs-8`, one step down (`fs-7`) for a long name and a day's date |
| large | as expanded; the gap `primitive.space.9` |
| xlarge | as large inside the 1600 cap |

**Order of blocks, per kind.** The DOM order is the header, the list, then the rest. From 47.5rem the grid moves the
supporting sections into the second track. Below 47.5rem it draws the state's desks sentence above the list. In the
DOM the sentence follows the list at every width (D-3).
- **Entity:** the name; "As the reports put it: {role}"; the facts line `{n} stories · {q} quotes · {r} reported`
  (the last two link to the quotes) with Follow; "Reports", last updated first, the latest 30, then "Older stories"; then
  "What {name} said" (beside the list from 47.5rem, not sticky). One record or no quotes: one track at every width.
- **Sector:** the name and Follow; one line of sub-topic links ending in "{n} more"; the list, with the scope chips
  (All · National · World · the reader's state) on its section head, on the same line from 47.5rem when they fit.
  The sub-line names the filtered result. The header has no facts line or count (README 106).
- **Subject:** the name; the facts line `{n} stories` with Follow; the child links; the list. The parent is the way
  back ("Back to {parent}").
- **State:** the name; the facts line `{n} stories from two or more outlets · last {d} days` with Follow; the desks
  sentence; "Reported by two or more outlets" (the newest 60, most outlets first); "One source so far" (the newest
  20); Subjects, their counts summing to the header's; "Quoted in {name} stories". From 47.5rem the desks sentence
  heads the second track without a section rule. Subjects and Quoted follow it, sticky in their own track.
- **State index:** "News by state" and its one sentence; States, then Union territories, each a list of places in
  the record voice with one count each, alphabetical, never ranked.
- **Day:** the date with its weekday; the facts line (two or more outlets · one outlet, counted but not listed ·
  languages) and the reading note; the pager (previous day · Every day · next day or Today's stories), under the
  facts below 47.5rem and on the `h1` line from 47.5rem; one group a subject, largest first, five rows each with the
  rest revealed in place. Both the top and foot pagers are named navigation landmarks. From 47.5rem "By subject" (names only, linking to the groups)
  sits in the second track, sticky; under 47.5rem it is not drawn.

**What spans.** The header, at every width from 47.5rem. Nothing else crosses both tracks.

**What sits beside, from 47.5rem.** Only the page's own sections: the quotes beside an entity's list; the desks,
Subjects and the speakers beside a state's; "By subject" beside a day's groups. A short second track stays beside a
long list, sticky in its own track with its own scroll (`100dvh` less twice `primitive.space.4`); under 480 px high
it is static. It covers nothing, so it is not a pinned bar (DESIGN.md Density).

**What is absent, and why.**
- **No rail** at any width (README 102). A rail from 1024 only reversed the composition at 1024 (R3), and a hub has
  no list of its own to hop between: the facts line's links are its index.
- **No second track on a sector, a subject or the state index.** None has evidence of its own; all-time topic counts
  beside today's list are related reading.
- **No Follow on a day.** A day is not a subject.
- **No portrait, crest, map, banner or photograph.** The product has none for a person, an organisation or a place,
  and a hub row carries none.
- **No tabs.** Sections are plain heads; sub-topics and a state's subjects are links; the scope is the one chip row.
- **No "Developing" rail on a subject.** Related reading (brief Q7), not the page's own content.

**First on screen.** The name, the facts line, Follow and the first row's headline. In the review-fix sweep at
390 × 844 in English, the first headline starts at 35.3% (entity), 39.7% (sector), 36.2% (subject), 39.2% (state)
and 35.9% (day). For these five cases it starts at 28.1–30.6% at 768 × 1024 and 32.6–38.6% at 1440 × 900.
English passes the 40% limit at 390 and 1440, including the one-record and long-name cases. The measured
misses in Hindi, Kannada and Urdu, at 1024 × 768 and on short screens are carried to 4b with their figures.
[Phase 3b-i measurements](../measurements/phase-3b-i.md#misses-over-40-and-their-rulings)

**Worst cases.**
- One record (`case=one`): one track at every width; the first headline at 30.0% at 390.
- A long name (`case=long`, 72 characters, from `entity-org-longname`): one step down; 38.8% at 390.
- Empty (`state=empty`): the name with the page's empty state and supporting sections. The unread day keeps
  its reading note and pagers. An empty entity at 390 can put Follow on a line of its own.
- Urdu at 390: the state, 47.5%, the largest 390 miss in the sweep.
- 200% text at 320 and 768: 0 px sideways; Follow takes its own line.

**References** (`~/prism-program/design-refs/layouts/hub.md`, `products/hub-live-sites.md`): Medium's topic page, the
name, counts as numbers and one Follow above the list (https://mobbin.com/screens/55d72d42-492b-4376-bae0-7e1b9d6fea49);
Matter's person page, the list is the page under a one-block header
(https://mobbin.com/screens/026a6d38-6e0a-47d0-bb40-e174715d67bb); Perplexity Finance's company page, facts beside the
feed, never above it (https://mobbin.com/screens/65e48bb5-94a0-436f-8938-3c33ea6ea281). The day: Wikipedia's Current
events day page and The Guardian's day archive (live, not from Mobbin): the date as heading, previous and next day,
plain topic heads, no count (ours adds the printed count). The tablet tier is from live sites only: Mobbin has no
tablet screens.

**In d/:** `hub.html?kind=entity|sector|subject|state|states|day` (`case=one|long|thin`, `follow=on`,
`state=loading|empty|error`, `lang=en|hi|kn|ur`, `lens`, `text=200`).

## Not yet drawn (phase 3b-ii)

- **Marketing:** the landing (`/`) and `/about`.
- **Sign-in form:** Google and email, the emailed code step.
