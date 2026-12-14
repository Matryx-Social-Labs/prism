# T-082 phase 3a: measurements of the layout system

> Copied into the repo on 2026-12-14 from the workspace's `.context/t082-p3/` (`baseline.md`, `after.md`,
> `findings-before.md`, `for-docs.md`). Scripts and screenshots stay there: `sweep.mjs`, `compare.mjs`,
> `findings-measure.mjs`, `shots-before/`, `shots-after/`, the frozen pages in `d-before/`. Nothing here was measured
> by the spec writer; every figure is from those files.

## Method

- **The sweep** (`sweep.mjs`): Playwright Chromium on the d/ folder served over http by node. 12 pages (`today`,
  `record`, `record?f=1`, `story`, `search`, `you`, `plus`, `account`, and the four component sheets) × 15 viewports
  (360, 390, 599, 600, 768, 1023, 1024, 1280, 1440, 1535, 1536 and 1920, each 900 high; 360 × 640; 844 × 390; 320 ×
  640 at 200% text) × dark and light × English, Hindi and Urdu: 1,080 loads. Each load waits for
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
  `DATA_READINGS.lenses` in a route-patched copy of `data-readings.js`; those names are test content only.

## Results: the sweep, before and after

| check | baseline (d-before) | after (d) |
|---|---|---|
| loads with console errors | 0 of 1,080 | 0 of 1,080 |
| loads with sideways scroll | 6: all `components.html` at 320 × 640, 200% text; 42 px (en, hi), 54 (ur) | 6: the same loads, 42 px each |
| loads with a target under 44 | 4: `today.html` at 1023, `.open` 983 × 38 (en, both themes); `search.html` at 320 × 640, 200%, Urdu, the input 39 × 89 (both themes) | 2: the search input only |
| pinned over 128 px at 390 wide or less and 640 high or less | 0 | 0 |
| largest pinned sum, any page and width | 104 (today, record, record?f=1, story, search) | 104 (the same) |

Per viewport after: no viewport has a sideways scroll, a small target or an error except 320 × 640 at 200% text (6
sideways, 2 small). At medium, at 844 × 390 and at 1920: 0 sideways and 0 small targets. Pinned after: medium at most
58 (the floating bar), 844 × 390 0.

## Results: what did not change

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
| tab order at 768 | skip link, wordmark, the five, (on a record: Back, Share), the lens bar, `main`: the phone's order |
| Today's cover at medium, least contrast over the photograph | headline light 8.7 to 10.4, dark 5.2 to 7.9; the whose line no longer overlaps the photograph (it was 2.0 to 2.5 with the band mask). For comparison, the baseline at 1024 light: headline 3.1, whose line 3.9 |
| Urdu and Hindi at 768 | Urdu mirrors: the photograph bleeds left, the five sit at the left. Hindi as English |
| 1920 | the shell capped at 1600, margins `max(72, (w − 1600) / 2 + 72)`; Today's and the record's photograph reach the screen's edge; `overflow-x: clip` takes the classic scrollbar's half; 0 sideways |

Shots: `.context/t082-p3/shots-after/`.

## Before 3a: the carried findings, measured on d-before

From `findings-before.md`; the fixes belong to the second coder (next section).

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

## Carried findings: second coder

TODO for the orchestrator: fill each line from the second coder's measurements, or mark it not done. Nothing here is
measured yet.

- TODO M9: the desktop count's size and the date's place at 1440, against the comp.
- TODO L8: the edition line's y at 390 × 844 and at 1440 × 900, against the fold.
- TODO M13: the light photograph on five or more photographs, a bright one among them; the ruling.
- TODO the story header's Urdu bleed at 320, 200% text: px past the viewport and the content edge (target 0).
- TODO Urdu headlines in an English page (`dir="rtl"` on the element), story Latest and rows; re-shot at 768.
- TODO the v3 share status line on `record.html`, `story.html` and `today.html`: the `h1`'s move when the line shows
  (target 0 px).
- TODO `components.html` at 320, 200% text: the 42 px sideways scroll.
- TODO the re-run sweep after the second coder (`node .context/t082-p3/sweep.mjs after2`): the same table as above.
