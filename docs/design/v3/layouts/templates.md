# Templates: the kinds of page and the tracks they use

Design System v3, direction D, phase 3a (T-082). One section per kind of page that d/ draws. Each says what the kind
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
| medium, under two-track | one column on the 40 margin; the phone's cover, the photograph above the text |
| medium, from two-track | still one track (R3): the lead's text at the start (58% of the column, whose line at 72% so small type stops where the photograph starts), the photograph beside it at the end, 62% wide and `component.cover.photo-height-medium` (360) tall, bleeding to the screen's edge; rows under the lead, as at 1024. The count at the phone's size |
| expanded | one column on 72 with the bar in the masthead; cover text 620; the photograph top right, `photo-height-desktop` (540), dissolving left and down |
| large | two parts (today.md): the lead at the left; the photograph and the rest of the day's rows at the right; the chart in two columns |
| xlarge | as large inside the cap; the photograph reaches the screen's edge |

**The second track.** Today never takes a second column at medium: two tracks at 1023 would reverse at 1024, where
the rows sit under the lead (R3; the critic measured the reversal in comp B). From 1280 the rows sit beside the lead.

**First on screen.** On a phone at 390 × 844 the first headline starts at 35.4% (DESIGN.md Density); at 360 × 640 at
46.7% (missed). At medium: not measured in 3a (Open in shell.md).

**Worst cases.**
- No photograph (`?photo=0`): the bare cover, type on the ground, the count at `hero-bare` (184) under 1024. The
  medium rules apply to a cover with a photograph only, so a bare cover keeps the phone form at medium.
- One source: the hero prints "One source so far" with its ring, no figure.
- A long Indic headline: wraps at the script's line height inside the 58% text column; not measured at medium in 3a.
- Urdu at 768: mirrored; the photograph bleeds left, the five at the row's left end (measured).
- Contrast over the photograph at medium (least): headline light 8.7 to 10.4, dark 5.2 to 7.9; the whose line no
  longer meets the photograph (phase-3a.md).

**References** (`~/prism-program/design-refs/layouts/today-edition.md`, `coverage.md` row `today-edition` 6/6):
Particle News, a counted end and an article count on each row
(https://mobbin.com/screens/8ad7ff8c-b21a-4e6c-b53f-89bcc2768947); Substack, one narrow reading column on a wide
screen (https://mobbin.com/screens/a73e691c-0ab5-4bfd-b0b6-7e4323728b03); Quartz, two short ledgers under section
heads (https://mobbin.com/screens/254f5c0f-befa-440f-a3b8-cf1f0049845d). A news product's web "caught up" end is not
from Mobbin.

**In d/:** `today.html` (`?photo=0`, `?view=seq&i=k`, `?view=end`). The sequence (`.td-seq`) keeps the phone cover at
medium.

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

**First on screen.** The headline, whose, the count line and the brief's start; from two-track the photograph and the
ledger's head beside them. Not measured against the 40% rule at medium in 3a.

**Worst cases.**
- No photograph (`?photo=0`): no band, no plate; the header spans both tracks.
- One source (`?one=1`): "One source so far" once, with its ring; the top bar's middle is empty.
- A long Indic headline: wraps in the 1.6 track at the script's line height; at 768 that track is 396 px. Not
  measured at medium in 3a.
- Podcasts after the brief (`record.html?f=1`): the rows below move down one, as from 1024.

**References** (`~/prism-program/design-refs/layouts/record.md`, `coverage.md` row `record` 8/8): Perplexity's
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

**First on screen.** The name, the span line, Follow and Latest's headline.

**Worst cases.**
- No photograph: the story's normal; nothing is drawn in its place.
- One source: Latest prints "One source so far" with its ring.
- An Urdu headline inside an English page aligns to the page's start edge only when it carries its own `dir`; at 768
  the comps showed Urdu headlines left-aligned (a d/ fault carried to the second coder).
- The span line's list in Urdu at 320 with 200% text ran 12 px past the viewport before 3a (carried to the second
  coder; phase-3a.md).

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
| medium | one column centred, at most 680 inside the 40 margins |
| expanded | the field and results in `component.shell.search-column` (760) at the start edge; no pane |
| large | the 760 column and the detail pane (400) with the selected result printed in |
| xlarge | as large inside the cap; the pane's photograph reaches the screen's edge |

**The second track.** The detail pane, from 1280 only. No list rail at any width: search has no list of its own to
hop between.

**First on screen.** The field directly under the masthead, then the chips and the first results.

**Worst cases.**
- No results: one honest sentence, the field kept.
- A query in another script: the input runs its own way (`dir="auto"`).
- Urdu at 320 with 200% text: the input is 39 px wide, under 44 (in the baseline and after; phase-3a.md).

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
| medium | one column of 680 centred inside the 40 margins (before 3a it stood at the start with up to 323 px empty at the end) |
| expanded, large | one 680 column at the page's start edge (x 72 to 752 at 1440), not centred; no rail; sheets centred |
| xlarge | as large inside the cap |

**The second track.** None. A rail on `/you` is put to the founder (request 20261212-150156) and not drawn.

**First on screen.** The page's heading and the first group's rows, each with its current value.

**Worst cases.** Long names in Urdu and Malayalam; at 200% text the language step's foot sheds to the main action
(settings.md). Under 375 a row's value goes under its name.

**References** (`~/prism-program/design-refs/layouts/settings.md`, `coverage.md` row `settings` 11/10): Later, one
centred column for a short settings page (https://mobbin.com/screens/09cb8f1d-0543-4622-9309-76ff51849d66); MLS, what is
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
| medium | one column of 680 centred inside the 40 margins |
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

## Not yet drawn (phase 3b)

- **Hub:** an entity, sector, state or day page; chart rows under section heads.
- **Marketing:** the landing (`/`) and `/about`.
- **Sign-in form:** Google and email, the emailed code step.
