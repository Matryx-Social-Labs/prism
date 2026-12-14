# Direction D · QA: worst cases, accessibility, counts

T-081-d · 2026-12-10 · tested, not fixed; no file but this one was edited. Scripts and screenshots were kept
in a working folder outside the repository (the file names below are its own). Pages: `today`, `record`, `story`, `search` (+ `components` for target sizes only).
Browser: gstack Playwright 1.58.2 launched as `v2/shoot4.mjs` (SwiftShader), Chromium only. No screen reader, no real phone.

## 1. Method

- **Harness** `lib.mjs`: opens a page with `theme`, `lang`, query, width, media emulation, waits for `html[data-ready="1"]`.
  Worst cases enter through the data boundary, not the markup: `patch` appends to `shared/data.js` (long headline in
  ml/kn/hi/ur = the longest real headline of that language, ml/kn doubled; outlet counts 99, 100, 128, 1,284 in rows; hero 128
  or 1); `lenses6` appends Health, Policy and an unknown lens to `data-readings.js`'s lens list (Reader + 5 = six in the bar).
  The kit's own `stress=1` is used as well. Nothing in `d/` was touched.
- **break-ui** (recommended options): surface map = counts (hero, rows, nav `9+`), headline, outlet name, photo, lens set, states,
  sequence position, text size, width. Matrix: 4 pages x 8 widths (320 360 390 768 1024 1280 1440 1920) x normal/stress (64),
  headlines ml/kn/hi/ur x 320/390/1440 (36), six lenses x 4 pages x 320/360/390/768 (32), hi/kn/ur x 4 pages x 320/390 (24),
  sequence/End/states x 320/390/1440 (45), zoom 200% as 640 and 320 css px x 4 pages x normal/stress (16). `layout.mjs`,
  `states.mjs`, `layout-lib.mjs`: sideways scroll (`scrollWidth`), elements past the viewport edge, clipped boxes, content
  under the bar at the very end of the page, controls whose centre the bar covers at rest. Raw: `layout.json`, `states.json`.
- **Counts** (`counts.mjs`): `audit-data/measure.js` and `a11y.js` unedited plus `extra.js` from the P3 run
  (a working script, not in the repository), run after `data-ready`, first screen, not scrolled. Raw: `counts.json`.
- **Contrast** (`contrast-lib.mjs`, `contrast.mjs`): for every text line of the page, scrolled in 0.7-viewport steps: hide all
  text, screenshot, take the worst pixel under the line's rect, composite the text colour (alpha and ancestor opacity) over it,
  WCAG 2.x ratio. Bar text is measured with only the bar's text hidden (page text still behind the glass). Lines the bar overlaps
  are skipped (they are measured at another scroll). 30 states: 4 pages x dark/light x Reader/Markets, sequence 1, End, record
  `reading=1` with Markets/Cyber, Today with Cyber, `photo=0`, `stress=1` x 5. 3,126 line measurements. Raw: `contrast.json`.
- **A11y** (`a11y.mjs`, `bar.mjs`, `media.mjs`, `targets.mjs`, `dlg.mjs`): structure, Tab walk (140 stops max), focus ring by
  hiding the ring and sampling the band where it is drawn, radiogroup keys, media features (CDP `Emulation.setEmulatedMedia`
  for `prefers-reduced-transparency`, `prefers-contrast`, `forced-colors`), all interactive elements measured over the whole page.

## 2. Counts (first screen, light, not scrolled; same as `shared/scores.js`)

| Measure | Today 390x844 | Record | Story | Search | Today 360x640 | Today 1440x900 | n (what it is out of) |
|---|---|---|---|---|---|---|---|
| Pieces of text (textElements) | 48 | 33 | 31 | 39 | 36 | 77 | elements holding text |
| Pieces of text (textBlocks) | 40 | 27 | 27 | 33 | 30 | 61 | blocks |
| Controls in view | 12 | 5 | 11 | 19 | 10 | 15 | |
| Pictures (img/svg) | 5 | 6 | 6 | 5 | 5 | 5 | |
| Type styles (no wordmark) | 16 | 11 | 13 | 13 | 14 | 20 | of the text elements |
| Distinct font sizes | 10 | 8 | 8 | 8 | 9 | 12 | 12 13 14 15 16 19 32 34 35 120 on Today |
| Mono text elements | 8 | 6 | 4 | 8 | 4 | 17 | |
| Text colours / fill colours | 4 / 2 | 4 / 3 | 4 / 2 | 4 / 5 | 4 / 2 | 4 / 2 | |
| Line kinds | solid 1px | 1px, 2px | 1px | 1px, 2px | 1px | 1px | no dashed, no hatching |
| Gradients | 2 | 2 | 2 | 2 | 2 | 2 | the photo dissolve, the bar sheen |
| Pinned px (share of viewport) | 58 (6.9%) | 58 (6.9%) | 58 (6.9%) | 58 (6.9%) | 58 (9.1%) | 0 | the dock only; at 1440 story/search 764/812 px = sticky rail, not a bar |
| First headline starts (% of height) | 35.4 | 9.0 | 18.1 (title) | 39.7 (first story) | 46.7 | 17.7 | h1/h2 top, measured by hand for story and search |
| Count-sentence pieces | 3 (figure, clause, outlet total) | 3 | n/a | n/a | | | hero `.fig-c`; a row's count + facts = 5 |
| Targets under 44 | 0 of 12 | 0 of 5 | 0 of 11 | 0 of 19 | 0 of 10 | 2 of 15 | a11y.js, in view |
| Text under AA (a11y.js, flat colours) | 0 of 48 | 0 of 33 | 0 of 31 | 0 of 39 | 0 of 36 | 0 of 77 | this script ignores photos and glass; see 5.2 |
| Smallest text px / under 12 px | 12 / 0 | 12 / 0 | 12 / 0 | 12 / 0 | 12 / 0 | 11 / 1 | 1440: `span.mono` 13:07 at 11 px |
| Text under its script minimum (Indic 14, Urdu 16) | 0 | | | | 0 | 1 | hi 10 of 44, kn 10 of 31, ur 12 of 42 at 390 |
| Whole page, in viewport heights | 4.1 | 10.5 | 4.6 | 2.9 | 5.6 | 2.2 | |
| Dark = light? | identical on all four at 390 | | | | | | n = 4 pages x 2 themes |

The kit's aims (scores.js `aims`): Today text 24 / controls 12 / type styles 8 / sizes 5 / pinned at 360x640 128 px / first headline 40% /
line kinds 2 / hatching 0. D meets controls (12), pinned (58 px), line kinds (1-2), hatching (0); misses text (48), type styles (16),
sizes (10); first headline 35.4% at 390 and 46.7% at 360x640.

## 3. Findings

No CRITICAL (nothing unreadable or unreachable in a plausible case). 3 HIGH, 10 MEDIUM, 11 LOW.

### HIGH

**H1. A three-digit hero count makes Today scroll sideways at 320 and 360.**
Repro: `today.html?theme=dark&stress=1` at 320x800 and 360x800 (hero count 128, `DATA.stress.counts.outlets`). Selector
`.fig-c span.fig-t` ("of the 41 outlets Prism reads", right edge 375) and `b.fig`. `scrollWidth` 375 > 320 / 360 (also at 320 with the ml, kn
and hi headlines, and the sequence view `view=seq&i=1&stress=1`). At 390 it fits. Screenshots: `shot-today-stress_1-320.png`, `-320-b.png`
(clause pushed off the right edge). With the longest real Urdu headline in the lead (`patch:'ur'`, 320): `span.fig-n` spans -65..241 px,
the leading "1" of 128 is cut at the left edge (`shot-today-stress_1-320-ur.png`).

**H2. Six lenses break the desktop masthead.** Repro: Today at 1024, 1280 and 1440 with lenses = Reader, Cyber, Markets, Health, Policy, Energy
(`lenses6:true`, `lens=energy`). The five destinations (`nav.dests-nav`) stack vertically, 220 px tall in an 88 px masthead, and run over the
cover ("1 of 6"): nav rect top -66 / bottom 154 at 1280, -22 / 110 at 1440. At 1024 the bar is 592..1276 px, wider than the screen: page
scrolls sideways (`scrollWidth` > 1024) and Health is cut. Three lenses are fine at every width. Screenshot: `md.png`
(`desk-1024-six.png`, `desk-1280-six.png`, `desk-1440-six.png`). The phone bar with six lenses holds (section 4).

**H3. Photograph credit under 4.5:1.** `figcaption.facts` ("Photograph: The Indian Express", 13 px, ink-3 over the photo's dissolve) on
`record.html` (dark and light, Reader and Markets, also `stress=1`): worst pixel **3.44:1**; "Photograph: Aaj Tak" on
`record.html?reading=1&lens=markets` and `lens=cyber`: **3.17:1** (5th-percentile pixel 3.44 and 3.63). It is the only text under AA in 3,126
measurements (2 distinct elements, 8 of 30 states). Screenshot: `f-record-photo-credit-light.png`, `-dark.png`.

### MEDIUM

**M1. Row count column does not grow.** `.ri-n` is 37 px for two digits. With 128 the box is 56 px and the headline touches it (gap
-0.5 px, `rows-3digit-390.png`). With 1,284 (a count above the 41 monitored outlets, so not plausible today) the figure overlaps the
headline by 25 px (gap -25, `rows-stress-390.png`). Repro: Today `stress=1`, row for the Devanagari headline, 320 and 390.

**M2. Focus ring on the chosen lens in dark is under 3:1 at its worst pixel.** `button.lk` chosen (Reader), ring `#EEEBE5` 2 px, offset -3
over the seat's lit rim: 1.82 (search), 1.86 (Today sequence), 2.05 (story). The ring is visible (`ring4-story-dark-button_lk.png`);
the failure is where it crosses the rim glint. Light: no failure. Other stops (rows, chips, chrome links) were visible on 6 eyeballed
stops; my sampled "failures" on `a.open`/`a.figure` (1.0 to 2.9) came from the band touching text or underline and are not claimed.

**M3. Indic and Urdu text under the audit's script minimum (14 / 16 px).** Today `lang=hi` 390: 10 of 44 elements (12-13 px: counts `b.fig`,
"6 में से 1", photo credit, `p.whose`, times); `record` `lang=kn`: 10 of 31; Today `lang=ur`: 12 of 42 (nav `a.dest` 15 px, date 14 px,
credit 12 px, clause 15 px). Raw: `counts.json` `scriptMinList`.

**M4. Desktop targets under 44 px.** 1440x900, light/dark, four pages: Today 4 (`a.open` rows 502-558 x 23.9-26.4), record 3 (`a.t` 419 x 23.8-26.4),
story 12 (`a.open` 707 x 43.9), search 4 (`a.open` 706 x 43.9); 23 in all, 17 of them one pixel short (43.9), 6 at 24-26 px.
At 390: 2 (story `a.open` 283 x 43.9). `components.html`: 179 of 795 controls under 44 at 390, 64 of 798 at 1440 (sheet drawings:
`a` 40x40 x30, `button.lk` 101x41 x24, `a` 11x11 x16). Raw: `targets.json`. Exempt cites/in-sentence links: none present.

**M5. Today's empty and error states print the list as well.** `today.html?state=empty` ("No edition today.") and `?state=error`
("Today's edition could not load" + Try again) still show "Everything reported today 14" with all rows beneath. Screenshots
`m1.png` (frames 5, 6). Loading is a skeleton with the list absent.

**M6. Reduced motion leaves 160 ms transitions.** With `prefers-reduced-motion: reduce`, 10 elements on every page still transition
(`button.lk` color/font-weight, `.pane .pb` fill-opacity/stroke-opacity; 0.16 s). The seat travel, magnify, hue and WAAPI stretch are 0 s
and no animation runs (`document.getAnimations()` 0 before and after a lens change). Raw: `media.json`, `rm.mjs`.

**M7. Forced colours: Reader and Cyber panes both outlines of near-equal rectangles** (13x17 and 15x15, no fill). Told apart by
their printed names only; Markets (circle) is distinct; the chosen segment is `Highlight` with `HighlightText`
(`media-forced-colors-dark.png`, `-light.png`). Names are always present, so nothing is by shape alone.

**M8. Hindi and Urdu hero count reads figure-first.** The visual order is big 21, then "Prism जिन 41 समाचार संस्थानों को पढ़ता है, उनमें से"
(Urdu mirrored: "... ان میں سے"); the clause ends in "of those" and expects the figure after it (`one-hi-hero.png`, `one-ur-hero.png`). The
off-screen sentence reads correctly. The footer says these strings are a draft.

**M9. Text-only zoom is not honoured.** All sizes are `px` (0 `rem` in `tokens.css`); raising the root font size 16 -> 32 px leaves the
headline at 35 px. Browser zoom works: 640x450 and 320x450 css px (1280 and 640 at 200%) reflow with no sideways scroll on all four pages
in the normal data; with `stress=1` Today scrolls at 320 (H1).

**M10. Lens bar is reached late by keyboard.** It is the 31st of 37 stops on Today, 33rd of 39 on a record, 29th of 35 on a story, 26th
of 32 on search, 10th of 16 in the sequence; the floating bar is first in sight and last in order. No focused control was under the bar in
the 12 Tab walks (`underBar` 0). Not a failure of a criterion; recorded because the bar is the page's main control.

### LOW

- **L1.** Phone nav wraps to two rows: en at 320; kn at 360 and 390 (`nav.dests-nav` 88 px). With `Following 9+` and `stress=1`, hi at 320/360 too.
- **L2.** The bar is full width, not "the screen less 12 px a side": `barW` = viewport at 320, 360, 390 (tokens.css:192 comment). At 320 even three lenses
  (3 x 112 = 336) do not fit the 308 px track: "Markets" is cut ("Marke") until scrolled; the fade marks it. `shot-today-stress_1-320.png`.
- **L3.** At the very end of the page the sticky bar rests in the flow above the footer (top 528 of 800), not at the foot of the screen.
  The last row *can* be scrolled clear of it: overlap with content at the end = 0 in all 156 + 61 runs.
- **L4.** At rest, the bar covers the centre of 1-2 row links on the first screen and mid-page at 320-768 (`covered` in `layout.json`): reachable
  by scrolling; sequence `view=seq&i=3..6` also leaves `button.btn` (Follow/Next) under the bar mid-page.
- **L5.** Heading order: `story.html` at 1440 has the rail's h2 "Stories that run for days" before the h1 (phone: correct); `search.html` at 1440
  starts with an h2. Today's h1 is visually hidden (`.vh`); h1 count is 1 on every page.
- **L6.** `lang` missing on 4 language names (`bdi` "ଓଡ଼ିଆ", "ಕನ್ನಡ") in `record.html` ("Who reported it" chips, parent `lang="en"`). Headlines carry `lang`/`dir`;
  Urdu has `dir="rtl"`. (3 further hits were Devanagari danda in other-script text: false positives.)
- **L7.** The Today cover has a second `nav` with no accessible name (`nav.seqfoot`, `navs: ['Primary', null]`).
- **L8.** `a[href="#"]` placeholders: 9 per page, 20 on story (prototype links).
- **L9.** The lead photograph and record photograph have `alt=""`; the credit is in the figcaption. Decorative treatment of a news photo.
- **L10.** `prefers-contrast: more`: the bar becomes ground + ink border (good), but meta greys (`--ink-3`) are unchanged
  (`media-contrast-more-dark.png`).
- **L11.** Smallest text 11 px at 1440 (`span.mono` time, Today): under the 12 px floor in scores.js.

## 4. What held up

- **Sideways scroll:** none on any page at 320-1920 with the day's data; with `stress=1` none at 390-1920 (320 and 360: H1).
- **Headlines:** the 160-char English test headline, the longest real Urdu, Odia, Hindi (125), Marathi (127), Kannada and Malayalam (doubled to ~230
  chars) wrap at 320/390/1440 with no clipping; Urdu rows RTL and right-aligned; the Malayalam outlet name (~110 chars) wraps.
- **Counts:** 99, 100, 128 in rows and 128 in the hero (390+), "9+" in the nav, 1 outlet ("1 of the 41 outlets", "1 language", "One source so far"): no overflow
  (except H1, M1).
- **No photograph** (`photo=0`): cover rebalanced, no gap (`one-nophoto.png`). A lens with no reading: "No Cyber reading today" in the scope,
  "No Cyber reading for this happening." in the brief. Loading, empty, error on Today and Search: all present with role/aria (`role=status`, `role=alert`).
- **Sequence:** item 1 shows Today + Next (no dead Previous), item 6 shows Previous + End, End page has the full list and the two actions; i=7 clamps to 6.
- **Six lenses on the phone:** the track scrolls (672 px in 308-378), `data-fade` shows the hidden side, arrow keys scroll the chosen segment into
  view (checked visible after every key at 320 and 390).
- **Radiogroup:** `role=radiogroup` + `aria-label`, `role=radio` + `aria-checked`, roving `tabindex`, Arrow Left/Right/Up/Down (wraps), Home, End, Space/Enter
  select; focus follows; address updates; the scope line (`p.scope role=status`) swaps to "No X reading today" / "Markets reads 1 of 6". Whether a
  screen reader announces the swap (content shown/hidden by display) is inferred from `role=status`, not heard.
- **Keyboard and landmarks:** skip link first, logical order (masthead, content, chips, rows, bar, footer), one `main`, `header`, `footer`, named `nav`s,
  modal `<dialog>` on story (focus inside, Tab cycles, Escape closes, focus returns to "27 outlets"). Focus ring is 2 px ink on dark and light.
- **Reduced transparency:** bar goes solid (`--glass-solid`), no backdrop blur. **Greyscale:** panes differ by shape (rectangle, square, circle, diamond,
  triangle, hexagon, bar) and the name is always printed (`grey-bar6.png`, `grey-today-markets.png`).
- **Contrast with a lens:** hue text (count, "Markets read", names, brief label) passes in dark and light with Markets and Cyber chosen;
  bar text over page content: 0 failures in 30 states.
- **Pinned:** 58 px (6.9%), one bar; nothing hidden under it at the end of any page.

## 5. Notes on the numbers

1. The `a11y.js` figure of 0 text under AA is real for flat colours only; the pixel pass found the 2 caption elements in H3.
2. Ring-contrast sampling is noisy where the band touches the element's own text; only M2 is claimed (spot-checked by eye).
3. Findings from `stress=1` use test content as labelled in the kit; H2 and the 6-lens runs use a lens set the API does not yet return.
4. Not tested: real devices, screen readers, Safari/Firefox, 400% zoom on a phone, the font-load fallback (fonts load from Google at test time).

## Disposition in Design System v3 (T-082, 2026-12-10)

Each finding is closed by a rule in the root `DESIGN.md` (the section named) or deferred to a phase of T-082.
The findings above are unchanged; D's pages are not changed in phase 1.

- H1: closed by DESIGN.md §Type (the count never passes the screen's edge).
- H2: deferred to phase 3 (six lenses on desktop).
- H3: closed by DESIGN.md §Colour (the credit sits on the ground, never on the photograph).
- M1: deferred to phase 2b.
- M2: closed by DESIGN.md §Lines (focus at 3:1 at its worst pixel; inside the bar, clear of the drop's rim).
- M3: closed by DESIGN.md §Type (floors per script).
- M4: closed by DESIGN.md §Spacing (44 × 44 at every width).
- M5: deferred to phase 2b.
- M6: closed by DESIGN.md §Motion (every duration a token, 0 under reduced motion).
- M7: closed by DESIGN.md §Iconography (Reader has no shape; D's pages differ until phase 2a).
- M8: deferred to phase 2b.
- M9: closed by DESIGN.md §Type (sizes in rem; D's CSS differs until phase 2a).
- M10: deferred to phase 2a.
- L1: deferred to phase 2a.
- L2: deferred to phase 2a.
- L3: closed by DESIGN.md §Material (sticky, never covering the last thing on the page).
- L4: deferred to phase 2a (the bar covering row tap targets is an open item in DESIGN.md; §Material keeps the focused control clear of it).
- L5: closed by DESIGN.md §Size classes and the shell (one `h1`, the first heading).
- L6: closed by DESIGN.md §Type (`lang` on every run not in the interface language).
- L7: closed by DESIGN.md §Size classes and the shell (every `nav` named).
- L8: deferred to phase 2a.
- L9: closed by DESIGN.md §Colour (a photograph's `alt` is never empty; D's pages differ until phase 2a).
- L10: closed by DESIGN.md §Colour (`ink-3` steps up to `ink-2` under more contrast).
- L11: closed by DESIGN.md §Type (nothing under step 1).
- §2's missed aims (text, type styles, sizes; the first headline at 360 × 640): recorded in DESIGN.md §Density,
  deferred to phase 3.

## Disposition in phase 2a (T-082, 2026-12-11)

Numbers from [`measurements/phase-2a.md`](../../measurements/phase-2a.md) (§5 to §7, "After" and "Fix round").

- M10: closed by decision. The lens bar follows the masthead in the DOM and in focus order on every page, though on
  a phone it is drawn at the foot, because the lens changes how everything below it reads (DESIGN.md §Lens
  behaviour). Before: the bar was stop 32 of 38 on Today, 26 of 32 on search, 30 of 36 on a story, 35 of 41 on a
  record at 390. After: on Today and search the bar follows the skip link, the wordmark and the five; on a record,
  a story and the sequence it follows the skip link, the wordmark, Menu, Back and Share. The critic's H14 (move the
  bar after `main`, or call it an exception to "visual order follows the DOM") is not taken.
- L1: closed by DESIGN.md §Size classes and the shell. The row no longer wraps (24 of 24 cases one row of 52 px);
  it scrolled instead in Kannada (1 hidden at 320 and 390, 2 at 320 with stress). Now destinations that do not fit
  move behind Menu and any that fits is shown: Kannada 4 and Menu at 320 to 390 (Following behind it), 1 and Menu
  at 195 css px; English with stress 3 and Menu at 320, Following's count on Menu; Hindi and Urdu all five; 0 cut,
  page scroll 0.
- L2: closed by DESIGN.md §Material (the compact form, by fit). For three lenses the finding was refuted: the bar is
  the viewport less 24 px (296, 310, 348 px at 320, 360, 390) and every label shows whole. With five lenses the
  track scrolled (Health 55%, Policy 0% at 320). Now that set takes the compact form (one control the bar's full width, 284 × 46 at 320,
  page scroll 0), and three lenses fit at 320 (track 277 of 277).
- L4: closed by DESIGN.md §Lines and §Material. At rest the floating bar covered 57 of the first row's 140 px at
  390 (14 of its link's 92 px) and 38 of a link's 44 px at 768; docked at 1440 it covers nothing. Ruled: the bar
  floats over content at rest; the page's end padding clears the last row (at the end of every page at least 64 px
  lie between the bar and the last row, and 0 px of any link is covered); focus is never under the bar
  (`scroll-padding-block-end`). The critic found focus on rows 9 and 10 at 390 under the bar before D set the
  scroll padding; D's `tokens.css` now sets it from the bar's tokens.
- L8: closed in D. Before: 12 `a[href="#"]` in the DOM of Today, search and a record, 23 on the story, and activating
  one jumped from scroll 600 to 0. After: activating one keeps the scroll (400 stays 400).

## Disposition in phase 2b (T-082, 2026-12-11)

Numbers from [`measurements/phase-2b.md`](../../measurements/phase-2b.md) (before; §9 for after).

- M1: closed in D and by DESIGN.md §Numbers (one count column per list). Before: the column was a fixed 64 px per
  row; on `today.html?stress=1` at 320 and 390 "128" left 7.9 px to the headline and "1,284" overlapped it by
  16.9 px (-33.9 at 200% text). Now the rows of a list share one column, as wide as the widest figure plus
  `primitive.space.3` and never under `component.row.figure-column`: "41" 64 px, gap 27 (unchanged); "128" 68.1 px,
  gap 12; "1,284" 92.9 px, gap 12, every headline of the list moved to the same start; at 200% text 128 px, 128 px
  and 173.9 px, gaps 54.1, 15.8, 12; English and Hindi alike; no sideways scroll. In the chart's two columns from
  1280 each row sizes its own column the same way.
- M5: closed by spec 01 (Empty, Error, rule 16) and DESIGN.md §Numbers; no change in D. Nothing from the failed or
  empty edition load is drawn: error draws the heading, one sentence and Try again (0 rows); empty draws "No
  edition today." and no edition list (0 edition rows). The chart under empty is its own request, which succeeded in
  that frame, so it stands (14 chart rows, 7 chips); D's error frame is the case where both requests failed.
- M8: closed with review L7 (the same finding): the clause comes first on screen, in the DOM and in the accessible
  name in Hindi, Kannada and Urdu.

## Disposition in phase 3 (T-082, 2026-12-14)

Numbers from `.context/t082-p3/findings-before.md` and `findings-after.json` (six lenses: three entries appended to
`DATA_READINGS.lenses` by a route patch, the last a stand-in sixth lens in scratch files only; no shipped file names a
sixth lens).

- H2: closed in D by DESIGN.md §Material (the compact form, by fit); refuted as built, no change in phase 3. Today
  at 1024, 1280 and 1440 with six lenses: the five (`nav.dests-nav`) are one row, 312 × 44 at y 22 to 66, inside the
  88 px masthead (it stacked to 220 px and ran over the cover in this finding); `scrollWidth` equals the width at
  each (1024, 1280, 1440; it was wider at 1024); the bar takes its compact form, 139 px wide (813, 1069 and 1229 to
  its end at 952, 1208, 1368), against 107 at 1024 and 348 at 1280 and 1440 for three lenses. The six-lens
  shots: `.context/t082-p3/shots-after2/h2-six-1024.png`, `h2-six-1440.png`.
