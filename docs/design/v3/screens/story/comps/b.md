# Comp B: beside, at every width (T-083-b)

Open `b.html` (served over http from `docs/design/v3`, for example `python3 -m http.server` in that folder, then
`/screens/story/comps/b.html`). The comp's strip at the top switches story (long, short, one source, quiet), theme,
glass tier, the reader's languages, follow state and read mark, and arrival. Address: `?story=short`, `&theme=light`,
`&glass=lean|solid`, `&langs=hi|en`, `&reader=following&read=<id>`, `&at=<development id>`, `&motion=reduce`.
Files: `b.html` (104 lines), `b.css` (204), `b.js` (574), built on `directions/d/tokens.css` and
`interaction/prototype.css` (comp D classes). Data: `../data/stories.js`, read from the public API on 20 December 2026
at 19:52 UTC.

## A. The variant

**The line holds the developments, newest first. Under each, its first reports print on the line at rest; its full set
opens beside the line, never inside it.**

- On the line, every entry is the same shape: its time (with `Latest` or `Last development` on the first), Prism's
  headline, whose headline it is, the count sentence (or `One source so far`), up to three report rows (time in the
  gutter, outlet, the outlet's own headline in its own script, a link out), then one opener line:
  `All 27 reports · 15 quotes · 3 reported`, with `{n} in {m} other languages` (or `{n} in English`) beside it when the reader's languages
  leave some out.
- **From 1024, the pane.** A docked column beside the line, solid (0 blur layers), sticky under the masthead with its own
  scroll. The line keeps its scroll. The chosen entry gets the lit seat, cut square because it sits on a record, and the
  seat travels along the line from one chosen entry to the next (transform only; instant for keyboard and reduced
  motion). The entry is scrolled into view only when it is out of view.
- **Under 1024, the sheet.** It rises over the line with comp D's glass lip and an opaque body. It is not modal and has no
  scrim, so the line above it stays live: tapping another entry swaps the sheet's content without closing it. It rests at
  58 % of the screen, drags up to its tall stop (`--sheet-max-h`; the lip, and a flick counts), drags down to close. The chosen entry is scrolled to sit
  above it, with the seat on it.
- **Moving from one set to the next without closing:** `Newer` and `Older` at the head of the pane or sheet (disabled at
  the ends with the reason given), or choose any other entry on the line. A step announces the development to a screen
  reader; focus stays on the step control.

**What the pane holds at rest: `Who reported it`.** Each outlet (masthead, not feed: BBC's 8 language services are one
row) in the order it first reported this story, with the day and time of its first report and how many reports it has
filed. Choosing a row opens the development that outlet reported first. The reader's languages come first; the rest are
one tap away (`{n} outlets in other languages`). After a read mark, an outlet that joined since carries `New`.
Argued from the data: the long story has 33 outlets that arrived over 90 days, and who reported first is binding
(published order) but nowhere else visible as a whole; `Latest` is already the first entry on the line, so repeating it
would waste the column. Spec 06 allows Who reported it to stand open beside the header, so the span's `33 outlets` and
`13 languages` figures move focus to it (from 1024) or open it in the sheet (under 1024).

## B. How many reports on the line, and which

**Up to 3, the first published among the reader's languages, in published order.** 778 of the long story's 878
developments have 3 or fewer reports (89 %), so for nine in ten the line shows the whole set and the opener only adds the
quotes. When the first report overall is in a language the reader did not choose, one line says so:
`First reported by {outlet}, in {Language}, at {time}.` When none is in their languages (seen in the Hindi frame):
`No report in Hindi. First reported by Deccan Herald, in English, at 06:47.` and the opener reads `Its report`. Times in
the gutter carry the day too when the report is from another day than the development (`9 Nov 09:05`); two reports in the
same minute say `same minute`; an undated report says `No time`.

## C. Rhythm: 27 against 1, and 177

Every entry is head + at most 3 rows + one opener line, so the 27-report development (Mon 9 Nov, `Modi holds telephone
conversation with Zelenskyy, reiterates need for peace`) is the same height as a 3-report one; its size is carried in
words (`Reported by 20 outlets in 8 languages`, `All 27 reports · 15 quotes · 3 reported`) and in a filled node (many
mastheads) against a ring (one). A one-report entry is shorter by two rows, which is the honest difference. At 177 the
line would be the same; the pane or sheet would list all 177 in published order (as it lists 27 now). Not built: a 177
list would page at 30 with `Show the next 30`, the line's own pattern. No development in the data reaches 177.

## D. The first screen, measured (long and short stories, Playwright, CSS px)

| | strip (comp only) | Latest headline | first report row ends | band starts |
|---|---|---|---|---|
| long, 390×844 | 45 | 612 to 696 | 827 | 713 |
| short, 390×844 (Malayalam report) | 46 | 650 to 702 | 894 | 713 |
| long, 320×568 | 46 | 662 to 778 | 931 | 437 |
| short, 320×568 | 69 | 724 to 808 | 1,026 | 437 |

At 390 the first screen holds the name, the counts, Began, the section rule and the Latest headline whole, above the
band. The first report row does not fit; it is the first thing a thumb brings up. Without the comp's strip the figures
move up by 45. At 320×568 the first screen holds the name, the counts and Began; the line starts one swipe down. Long
Indic headlines wrap whole (Devanagari and Malayalam rows checked at 320 and 390; no clipping, no overflow, 0 px
horizontal scroll at 320, 390, 768, 1024, 1440). A story name past 32 characters steps down one size, past 52 two, so the
short story's 64-character name takes 4 lines, not 6.

## E. Jump by date

- **When:** only when a story has more than 30 developments or runs past 31 days. Of the four stories only the long one
  (878 developments over 90 days) gets it.
- **How:** the day headings are the control (a chevron beside the day; in flow on a phone, so no new pinned bar; sticky in
  the day gutter from 1280). It opens the months, then the days of that month that hold a development, each with its
  count. Anchored glass panel from 600 px wide (scaled from its trigger); a modal sheet under 600.
- **It jumps, never filters.** The first page (30 newest) stays; the chosen day loads with the 30 after it; between them a
  counted gap row (`{n} developments from {day} back to {day} are not shown.` + `Show the next 30`). A return
  line names what happened (`You jumped to Mon 9 Nov.`) with `Back to the latest`.
- **Loading older:** `Older developments` at the foot, busy (`Loading…`) then done, with a status line (`30 older developments shown`).
- **Shared link (`&at=`):** opens at that development's day, opens it beside, return line `You arrived at a development
  from Mon 9 Nov.`. **Alert:** opens at the top (spec 02); new entries carry `New`.

## New since you read

Only for a reader who follows the story and whose read mark is remembered (strip: `Follows it (remembered)`, then
`Pretend they last read just after`). The header says `3 new since you read, Tue 15 Dec, 03:17 IST`; unseen entries carry
`New` after their time; a rule `You read up to here, Tue 15 Dec, 03:17` sits where the reader stopped; in the pane, reports
and outlets after the mark carry `New`. Following sets the mark to now. Nothing of this shows to a reader who has not
followed.

## Glass: live blur layers, measured

| tier | width | at rest | sheet or pane open | open + toast | jump open |
|---|---|---|---|---|---|
| full | 390 | 1 (band) | 2 (lip, band) | 2 (toast drawn static) | 1 (modal lip; band static under it) |
| full | 1440 | 1 (mast) | 1 (pane is solid) | 2 (mast, toast) | 2 (mast, panel) |
| lean | 390 | 1 (band) | 1 (lip wins, band static) | 1 | 1 |
| lean | 1440 | 1 (mast) | 1 | 1 | 1 |
| solid | both | 0 | 0 | 0 | 0 |

At 320×568 the band is more than 15 % of the screen, so it is drawn static (D-39's one-surface rule): 0 at rest, 1 with
the sheet. The counter in `b.js` enforces the caps by priority (modal lip, sheet lip, band, mast, panel, toast) and
writes the count to the strip.

## Measurements

| what | result |
|---|---|
| Worst text contrast (new parts), dark | 5.01:1, `Prism's headline` (ink-3) on the sheet's raised body |
| Worst text contrast, light | 5.27:1, ink-3 (gap lines, times, whose) on ground |
| Mono times, gutter and pane | 5.83 dark, 5.27 light |
| The line rule (1 px ink-3) as an edge | 5.83 dark, 5.27 light (3:1 needed) |
| Node ring edge | 16.6 dark, 16.3 light |
| First answer to a press on the opener / an entry | 28 to 44 ms from pointer-down to painted frame (390, 1440, 320; headless Chromium, so a phone will be slower; budget 100) |
| Console errors | 0 at every width, theme, tier and story shot |
| Targets | none under 44 px tall outside running text at 320, 390, 768, 1024, 1440 |
| Heading order | no skipped level |

## Skills run, and what each changed

1. **design-html** (first): its doctrine and craft sections set the build (semantic regions, focus rings, real content
   only). Skipped by Prism's rules: the Pretext library (the brief forbids libraries), the gstack output folder (files go
   to the brief's paths), and its questions (no one to ask).
2. **Screenshots**: the set below was taken with Playwright driving Chrome for Testing (scripted states: `?at=`, clicks,
   measurements). The gstack browse tool was run on the long story at 390 and gave the same frame and no console errors.
   Each shot was looked at; what it changed: the node sat on `Latest` (a stray `left: auto`), the span's dots floated at
   the top of 44 px figures, Follow took its own row on a phone (moved to the top bar), `Sept` became `Sep`, the pane's
   rows took three lines (BBC's 8 languages now read `8 languages`), a `null` printed in the pane, the sheet's body and
   the pane heading showed a focus ring after a script focus, the chosen entry was scrolled out of view when fonts loaded
   late (the jump now waits for the faces), the long story names took 6 lines, the strip opened by default on desktop and
   pushed the page down, `The story is named after this development` was followed by a meaningless `Prism's headline`,
   and `1 outlet · 1 language` repeated `One source so far` (now `One source so far: Prajavani`).
3. **emil-design-eng**: the sheet's drag gained a flick (0.11 px/ms settles it whatever the distance), friction instead
   of a hard stop upward, and a one-finger guard. Confirmed: the jump panel scales from its trigger, keyboard-opened
   surfaces are instant, the sheet leaves faster (240) than it comes (320), only transform moves.
4. **design-taste-frontend**: a marketing-site skill; its photograph, hero-entrance and dealt-moment rules conflict with
   the data rules and were not applied. Its tap-size, overflow-at-320, heading-order and equal-edge checks were run by
   script at five widths: all clean.
5. **unslop (polish)**: direction D's five lines. Audit found no emoji, gradient, glow, uppercase label or exclamation;
   two off-grid values fixed (the entry indent 26 to 28 px; the seat's offsets 10/6 to 12/8, now even on both sides).
6. **21st check** ×2 (b.css + b.html; the interaction half of b.js): 2 errors, both `a11y-anchor-href` on `href="#"`
   for Back and the destinations. Kept: in the comp they go nowhere by design; the product gives them routes. The b.css
   and b.html passed were lightly trimmed copies (strip markup and head shortened). 0 copies used.

## Self-critique

- The phone's first screen spends 200 px on the name, counts and Began before the line; the first report row is below the
  band at 390. Began could move under the line's last entry on a phone; I kept it in the header because the start of a
  90-day story is otherwise 878 entries away.
- On a phone with the sheet open, the sheet repeats the headline the seat marks just above it. The sheet has to stand
  alone once the line scrolls, so the repetition is the price of the non-modal sheet.
- The 1,024 to 1,279 range has no day gutter, so day headings scroll with the line and the jump control scrolls away;
  `Back to the latest` and the next day heading are always near, but there is no pinned way to jump there.
- `Who reported it` names publishers by a prefix rule over feed names; a publisher field from the API would be exact.
- Follow toggles directly with busy and done and a toast; the spec 02 panel (what following does, the read mark) is not
  built.
- The pane's 27-report list is long: no paging is built for a 177 list.

## Open

- Paging inside the pane or sheet for very large sets (C).
- Spec 02's Follow panel.
- A reduced-transparency pass on a real device (the prototype's rules are inherited, not re-tested here).
- RTL: logical properties throughout and directional icons flip; no Urdu frame was shot.

## Asks of the components lane

1. **A non-modal docked sheet**: comp D's lip (glass) over an opaque body, no scrim, the line behind stays live, rests at
   a fraction of the screen, lip drag with flick to a tall stop or to close, sits under the band. This comp builds it as
   `.b-dock` from `.c-lip` + `.c-shb`.
2. **A seat on a record**: the lit seat cut square (`--r-record`) and without the control seat's glint, which lands on the
   entry's time. Overridden in `b.css` as `#lineW > .c-seat`.
3. **Focus moved by script to a heading or a sheet body** should not draw the control ring (it is a reading position).
4. **`.dots` with 44 px figures**: the dot separator needs centring for inline-flex items, and the wrapped row's leading
   dot must be clipped without clipping the first figure's focus ring.
5. **Asks of the API lane (not components):** a publisher name and id on each outlet, so feeds group by masthead exactly.
