# T-082 phase 3a: measurements of the layout system

> Copied into the repo on 2026-12-14 from the workspace's `.context/t082-p3/` (`baseline.md`, `after.md`, `after2.md`,
> `after3.md`, `findings-before.md`, `findings-after.json`, `m13-text-before.json`, `m13-text-after.json`,
> `m13-text-seq.json`, `for-docs.md`, `for-docs-fix.md`, and the three reviews `review-critic.md`, `review-a11y.md`,
> `review-code.md`). Scripts and screenshots stay there: `sweep.mjs`, `compare.mjs`, `findings-measure.mjs`,
> `m13.mjs`, `a11y*.mjs`, `shots-before/`, `shots-after/`, `shots-after2/`, `shots-final/`, the frozen pages in
> `d-before/`. Nothing here was measured by the spec writer; every figure is from those files.

## Method

- **The sweep** (`sweep.mjs`): Playwright Chromium on the d/ folder served over http by node. 12 pages (`today`,
  `record`, `record?f=1`, `story`, `search`, `you`, `plus`, `account`, and the four component sheets) × 15 viewports
  (360, 390, 599, 600, 768, 1023, 1024, 1280, 1440, 1535, 1536 and 1920, each 900 high; 360 × 640; 844 × 390; 320 ×
  640 at 200% text) × dark and light × English, Hindi and Urdu: 1,080 loads. The final sweep (after3) adds 667 × 375
  and 568 × 320: 17 viewports, 1,224 loads. Each load waits for
  `html[data-ready="1"]` and 150 ms, then measures:
  - console errors and page errors;
  - sideways scroll: `scrollWidth − clientWidth` of the document;
  - targets under 44: visible links, buttons, inputs, selects, textareas, summaries, `role` button, tab, switch and
    link, and `tabindex` elements, under 43.5 px in either side (boxes of 2 px or less are excluded, so the visually
    hidden inputs are not counted);
  - pinned: fixed or sticky elements at the top or bottom edge at 40% scroll, at least half the width, summed, an
    element inside another counted once.
- **The baseline** ran on `d-before/`, d/ frozen before any 3a change; **after** ran on d/ with `layout.css` and the
  R8 fix.
- **Unchanged pages** (`compare.mjs`): today, record, story, search and you at 360, 390, 1024, 1280 and 1440, both
  themes, d-before plus only R8 against d: element rectangles (masthead, wordmark, nav, scope, bars, top bar, first
  headline, rows, column, main, rail, detail, photograph) and a pixel diff.
- **Carried findings** (`findings-measure.mjs`): the review and QA findings carried into phase 3, measured on
  `d-before/` in Chromium, dark unless noted. Six lenses were drawn by appending three entries to
  `DATA_READINGS.lenses` in a route-patched copy of `data-readings.js`: a stand-in sixth lens in scratch files only.
- **Contrast over the photographs** (`m13.mjs`, TEXT mode, fix round): Today with each of the 21 photographs in
  `shared/data.js`; the text's glyph lines clipped to the photograph's box, the text made transparent, the ground read
  per pixel. Reported as the worst photograph's 5th percentile (p5) and the least pixel.
- **Short screens and the status line** (`a11y.mjs first`, `a11y.mjs share`): the first headline's top as a share of
  the screen's height; the status line's box against the first heading's.

## Results: the sweep, before and after

| check | baseline (d-before) | after (d) |
|---|---|---|
| loads with console errors | 0 of 1,080 | 0 of 1,080 |
| loads with sideways scroll | 6: all `components.html` at 320 × 640, 200% text; 42 px (en, hi), 54 (ur) | 6: the same loads, 42 px each |
| loads with a target under 44 | 4: `today.html` at 1023, `.open` 983 × 38 (en, both themes); `search.html` at 320 × 640, 200%, Urdu, the input 39 × 89 (both themes) | 2: the search input only |
| pinned over 128 px at 390 wide or less and 640 high or less | 0 | 0 |
| largest pinned sum, any page and width | 104 (today, record, record?f=1, story, search) | 104 (the same) |

After the second coder (`after2.md`, 1,080 loads): errors 0, sideways 0, targets under 44 0, largest pinned 104.
**Final, after the fix round (`after3.md`, 1,224 loads):** errors 0, sideways 0, targets under 44 0 on every page and
viewport; largest pinned 104 (320 × 640 at 200% text), 58 at medium, 0 at 844 × 390, 667 × 375, 568 × 320 and from
1024; pinned over 128 at 390 wide or less and 640 high or less: 0.

Per viewport after the first coder: none except 320 × 640 at 200% text (6 sideways, 2 small); both cleared by the
second coder (after2).

## Results: what did not change

**Superseded by the last section, "What differs from dev, by width".** This is the first coder's state only; the final branch differs from dev in more places.

- At 360, 390, 1024, 1280 and 1440, today, record, story, search and you in both themes, against d-before plus only
  R8: 50 of 50 rectangle sets identical, pixel diff 0. Diffs of 3,000 to 14,000 px move between runs and reproduce
  when the baseline is compared with itself. 1536 is identical.
- Intended differences, all from R8 (the scope no longer flattened):
  - Today at 1280 and 1440: the scope box holds its widest lens line (53 → 173 wide), so the five move from x 333 to
    453;
  - Today at 360 and 1024: the scope box is 38 high, not 19; no pixel changes;
  - search: the Reader scope is hidden as designed, so the results start 16 px higher;
  - story: the empty scope is hidden, so the page is 12 px shorter.

## Results: the medium class and xlarge

| what | measured |
|---|---|
| masthead at 768 × 1024 | 56 high; the five from x 416; the floating bar 348 wide |
| masthead at 768, 200% text | 146 high; the five on their own line |
| masthead at 844 × 390 | 58 high, the compact bar at the row's end; 0 px pinned |
| the five at 600 | on their own line in English and Kannada |
| tab order at 768 | skip link, wordmark, the five, (on a record: Back, Share), the lens bar, `main`: the phone's order (kept by design, a11y M2) |
| Today's cover at medium, contrast over the photograph | the headline (35 px, large type) over its glyph lines, least 9.41 at 1023 over the 21 photographs (critic L3; the 3.9 in review.md came from the headline's box). The whose line ends 5 to 14 px before the photograph's box at 760 to 1023 (en, hi, ur, kn): 5.27 light, 5.83 dark (a11y L2) |
| first headline at 768 × 1024 | Today 10.8%, a record 13.7% (critic L9) |
| banners at 768 | 1 on each of the 7 pages (a record, a story, `/plus` and `/account` had 2; F11) |
| Urdu and Hindi at 768 | Urdu mirrors: the photograph bleeds left, the five sit at the left. Hindi as English |
| 1920 | the shell capped at 1600, margins `max(72, (w − 1600) / 2 + 72)`; Today's and the record's photograph reach the screen's edge; `overflow-x: clip` takes the classic scrollbar's half; 0 sideways |

Shots: `.context/t082-p3/shots-after/`.

## Before 3a: the carried findings, measured on d-before

From `findings-before.md`; what became of each is in the next two sections.

- **M9 (Today's desktop hero).** At 1440 `.fig-n` is 176 px, a 195 × 141 box at x 62, y 388 (review: the comp about
  250). The date is 53 wide at x 252, 28 px right of the wordmark's right edge (224), mid-masthead; masthead 88 high.
  Cover text 72 to 692; headline 58 px. At 390 the count is 120 px (133 × 96 at y 468).
- **L8.** "6 stories · updated 14:21" at page y 1,334 of an 844 viewport at 390 (rows start at 1,536; document
  3,917). At 1440 at y 951 of 900.
- **H2 (six lenses in the masthead).** Already holds: at 1024, 1280 and 1440 the nav is 312 × 44 inside the 88
  masthead, `scrollWidth` equals the width. Six lenses draw the compact form, 139 × 58.
- **M13 (the light photograph at 1440).** Today's photograph 880 × 540 at x 560; the headline box overlaps it by
  23,655 px. Light: headline contrast over it least 11.81, 5th percentile 12.52, median 14.83; mean luminance 0.792.
  Dark: least 12.09. Legibility holds; the brightness is the finding. The record's band never sits under the
  headline (overlap 0). Only one photograph per page offline: a ruling on five or more needs more records.
- **The wordmark at 320 with 200% text.** Overflow 0 px in English and Urdu on today, record, story and search
  (`.wm` 286 wide; page sideways 0). DESIGN.md's open item (a11y M5) is closed on this measurement.
- **The story header's list in Urdu at 320, 200% text.** Items run to x 332 in a 320 viewport: 12 px past the
  viewport, 32 past the header's content edge; the page itself does not scroll sideways. English at 200%: all inside.
- **`/you` at medium.** Before 3a the column stood at the start: 560 wide at 600, 680 at 768 (20 left, 68 right) and at
  1023 (323 empty at the right).
- **Share's status line.** The v3 hanging line exists only on `record.html?f=1`; `record.html` and
  `today.html?view=end` keep the earlier row with a second Share; `story.html` has the top-bar Share only.

## Carried findings: before and after

Before: `findings-before.md` (d-before). After: `findings-after.json`, `for-docs.md` "Second coder", `m13*.json`.

| finding | before | after |
|---|---|---|
| M9, Today's desktop hero | count 176 px at 1440; the day 28 px after the wordmark | unchanged, closed as built (176 is the chosen comp's `hero-d`; review.md) |
| L8, the edition line | y 1,334 of 844 at 390; y 951 of 900 at 1440 | unchanged (1,334; 951), closed as built: it stays after the rows (today.md) |
| H2, six lenses | nav one row 312 × 44 in the 88 masthead; compact bar 139 wide | the same: holds as built (qa.md) |
| M13, the light photograph (1440, 21 photographs) | own tone shown 0.26; box luminance 0.643; headline least 8.21 (box) | from 1280: 0.41; 0.531; least 5.14. At 1024 the same ramps gave p5 2.04, so they apply from 1280 only (F1) |
| the wordmark, 320 at 200% text | overflow 0 px, en and ur | not changed: closed on the measurement |
| the story header's list, Urdu, 320 at 200% | items to x 332, 12 px past the viewport | x 320, 0 past (the dot's slot `min(1em, var(--gutter))`) |
| Urdu headlines in an English page | aligned to the start edge (left) | unchanged: `text-align: match-parent`, as built by the tokens.css rule (critic L2). Open: phase 4b |
| Share's status line | hanging on `record.html?f=1` only; the row pushed the `h1` 132 → 156 at 390 | hanging under the top bar on the record, the story and Today's views; `h1` and document moved 0 px in 50 of 50 loads (320 at 200%, 390, 768, 1440, Urdu 390). One Share per page |
| the line against the heading (F12) | overlapped at 320 at 200%: 8 / 12 / 19 px (en / hi / ur) | clear by 20 / 16 / 9; at 390 and 768 clear by 11 / 8 / 5; the story at least 40, the single-story view 188 |
| search field, Urdu, 320 at 200% | input 39 wide (under 44) | 220 wide; Clear wraps under it |
| `components.html`, 320 at 200% | 42 px sideways (en, ur) | 0 |

## The fix round (rulings F1 to F13)

Contrast is p5 over the worst of 21 photographs (least pixel in brackets), from `m13-text-before.json` and
`m13-text-after.json`; the other figures from `for-docs-fix.md`.

| fix | before | after |
|---|---|---|
| F1 Today's headline over the photograph | 1024 light 2.04 (1.54), dark 4.29 (3.46); 1100 light 4.28 | 1024 light 4.78 (3.68), dark 4.79 (3.55) with F5; 1100 light 7.41, dark 7.38; 1279 at least 11.37; 1280 light 9.21, dark 12.19; 1440 light 13.95, dark 15.46. Large type: the least, 3.55, holds 3:1 |
| F2 first headline under 480 high (en) | Today 667 × 375 86%, 844 × 390 29%; a record 51%, 36%; a story 58%, 44%; the bar at 568 × 320 at y 3,162 | Today 34%, 29%; a record 38%, 36%; a story 39%, 38%; the bar on the first line (y 0). Pinned 0 on every short frame. Not met: see Carried to 4b |
| F3 the column at medium | x 44 at 768, 172 at 1023, 72 at 1024 | x 40 at 768 and 1023 (= the masthead), 72 at 1024 (the margin's step) |
| F4 Today's single-story view from 1024 | the photograph over the top bar; Share not hit-testable | the photograph from the bar's foot (y 144 to 548); Share hit-testable at 1024, 1279, 1280, 1440 and 1920, both themes; headline p5 at least 4.95. Raising the bar over the picture instead put "1 of 6" at 3.79 (1280 light), so it was not taken |
| F5 the five over Today's photograph | 1024 dark 1.19, light 1.49; 1100 1.40, 1.52; 1279 2.55, 2.22; 1280 2.21, 1.96; 1440 3.59, 3.09 | 5.73, 4.87; 6.04, 4.92; 6.88, 5.44; 6.64, 5.28; 7.30, 5.71; 1535 at least 6.26. 1536 untouched (4.69 light as built). Hindi, Urdu and Kannada at 1024 and 1280: at least 4.60 |
| F6 counts at 768 × 1024 (a record) | "21 of the 41 outlets" and "25 reports" twice each | each once: the hero's 21 of 41, the heading's 25 reports |
| F7 Today's photograph at 600 to 759 | 248 band; heads cut on 6 of 21 at 759 | 16:9 up to 360 (337 at 600, 360 from 640); heads cut on 0. Cost: first headline 33% → 43% at 600 × 900, 42% at 759 × 900 |
| F8 the record's photograph mask, right to left | `--mask-band-d-rtl` against LTR's cover mask | `--mask-cover-d-rtl`, a mirrored pair |
| F9 `.whose` at medium | reported over the photograph | measured 5 to 14 px clear of it; the cap (72%) kept, the comment corrected |
| F10 tokens-check | breakpoint tokens checked against nothing | each must stand in an `@container` query in d/; exit 0 |
| F11 banners | 2 on a record, a story, `/plus`, `/account` | 1 on each of the 7 pages |
| F12, F13 | the line overlapped (above); the hidden masthead bar marked compact | clear; not marked |

## Mutations

Each bug was put back, measured, and restored by the inverse edit.

- Second coder: the dot's slot `1em` → Urdu items to x 332 (12 px past), restored 320; `.field input` `min-width: 0` →
  the input 39 wide, restored 220; `.tbar .share-st` `position: static` → the `h1` moves 23.5 to 86 px on a record at
  320 and 390, restored 0 in 50 of 50.
- Fix round: F1's band at 1024 → the headline at 1024 light p5 2.35 (fails), restored 4.78. F5 off → the five at 1024
  dark 1.19, light 1.30, 1440 light 3.09 (fail), restored 5.73 / 4.87 / 5.71. F3's centring back → the column at 172
  at 1023 against the masthead's 40, 44 at 768 (fails), restored 40 / 40. F10: expanded 1024 → 1025 exits 1,
  two-track 47.5 → 7.5rem exits 1; restored, exit 0.

## The three reviews

| review | counts (critical / high / medium / low) | what happened |
|---|---|---|
| critic (`review-critic.md`) | 0 / 4 / 6 / 10 | H1 → F1, H2 → F2, H3 → F3, H4 → F4; M1 → F6, M2 → F7, M3 → F2, M4 ruled (1023 → 1024 is deliberate), M5 this docs pass, M6 re-measured (F1); L1 → F8, L2 left Open (Urdu alignment), L3 corrected in review.md, L4 ruled (Today keeps its photograph at 200% text), L5 and L8 written into shell.md, L6 the M9 disposition stands (its point on the empty band beside the figure at 1440 is not answered: Open: phase 4b), L7 the test lens unnamed, L9 closed with its numbers, L10 noted |
| accessibility (`review-a11y.md`) | 0 / 1 / 3 / 6 | H1 → F5; M1 → F11; M2 ruled (the bar's Tab stop is the phone's, by design); M3 ruled (the whole group may move to a second line; "never break inside the group"); L4 → F8; L6 → F12; L1, L2, L3, L5 no change |
| code (`review-code.md`) | 0 / 0 / 4 / 5 | M1 → F8, M2 → F9 (the comment, not the cap), M3 the docs reworded (as a11y M3), M4 → F10; L5 → F12, L6 → F13; L7 not changed (1023.01 to 1023.99 only); L8 the lens names gone from this file; L9 no finding |

## Carried to 4b

- The phone on its side (limit 40%): a story in Hindi and Urdu at 667 × 375 41 to 42%, Urdu at 844 × 390 41%; a record
  and a story in Kannada at 667 × 375 50 to 52% (masthead 102 + top bar 56). Outside F2's frames: 640 × 360 a record
  and a story 52 to 53%; 568 × 320 a record 44%, a story 46%, Today 42%.
- Today's first headline at 43% at 600 × 900 and 42% at 759 × 900 (F7's cost).
- The scores' misses, unchanged on the phone: Today 37 pieces of text (aim 24), 9 styles on Today and the story (aim
  8), 6 sizes on Today and the record (aim 5), Today's first headline at 360 × 640 46.7%.

## What differs from dev, by width

The one list of every intended difference of the final branch against `origin/dev` (the first-coder list above and the
"Intended differences" in `for-docs.md`, its "Second coder" section, `for-docs-fix.md` and `final.md`, merged). Pages:
today, record, story, search, you, plus, account, and the sheets `components.html` and `components-2c.html`. Nothing
else moved: 1920 and 1536 are identical to large apart from the cap.

| width | what differs from dev | ruling |
|---|---|---|
| 320 at 200% text | the story header's list stays inside (dot slot `min(1em, var(--gutter))`); the search field's input is 220 wide, Clear under it; `components.html` no longer scrolls sideways (title wraps); `.rc-top` has 28 px of top padding at least so the status line clears the heading | second coder, F12 |
| 360 and 390 | no Share in a record's actions row or on the End; Share's status line hangs under the top bar on the record, the story and Today's views; the masthead's date and lens line keep their lines (the scope box is 38 high, no pixel change); search results start 16 px higher (the Reader scope is hidden); a story is 12 px shorter; the top bar is a `div`, so one banner per page; in `components.html` the sheet's content sits 208 px higher (cause not traced, likely the record frame's actions row losing Share); in `components-2c.html` the scope is 173 wide, not 53, and the five move 373 to 493 | R8, second coder, F11 |
| under 600 | the five take their own line when the page is short (under 480 high) | F2 |
| 600 to 759 | the medium shell: one 56 masthead row with the five as words and no Menu, a 40 margin, the column at the masthead's start edge; Today keeps one track with the photograph as a 16:9 strip (337 at 600, 360 from 640); a record carries a plain "Who reported it" link; search, `/you`, `/plus`, `/account` start at the margin; the bar floats at the foot | R1 to R5, R9, F3, F7 |
| 760 to 1023 | as above, plus two tracks from 47.5rem: the record's reading beside its ledger at 1.6 : 1 (the ledger's repeated counts removed), a story's now beside then at 7 : 5 with the 136 day gutter, Today's photograph beside the lead | R4, R9, F6 |
| under 480 high, any width under 1024 | nothing pins; the compact bar sits on the masthead's first line, the five on a second line before the bar does; Today puts the headline before the photograph | R2, F2 |
| 1024 to 1279 | Today's photograph fades to a quarter under the masthead (`--mask-mast-d`); Today's single-story view starts its photograph below the top bar (y 144 to 548); the light record-band ramps are not used here | F5, F4, F1 |
| 1280 to 1535 | the same fade and photograph place; the light record-band ramps on Today's photograph (M13); the scope's widest line is held, so Today's five sit at x 453, not 333 | F5, F4, M13, R8 |
| 1536 and up | the shell caps at 1600 and the margins grow; Today's and the record's photograph run to the screen's edge, text stays inside the cap; `overflow-x: clip` | R7 |

Every row is a document or a measured page rule; none of it is a ruling made after the sweep. `final.md` (1,224 loads:
errors 0, sideways 0, targets under 44 0) and `compare.mjs` over 360, 390 and 1440 on all 11 pages are the evidence.
