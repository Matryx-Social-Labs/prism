# T-082 phase 2b: measurements of the frozen direction D reading components

> Copied into the repo on 2026-12-11 (phase 2b fix round, ruling R5) from the phase's working notes. Two edits: a garbled sentence in §1 and the item-8 ratios (token pairs restated, not measured here) are removed. Figures the fix round changes are marked "after the fix round"; its measurements are §9. Scripts, raw `*.json` and screenshots are kept outside the repo.

Source: a copy of `docs/design/v3/directions/d/` frozen before the fix round (d-before) only, served by `python3 -m http.server 8766` (`site/d` -> d-before, `site/shared` -> docs/design/v3/directions/shared; scripts kept outside the repo). Chromium (Playwright from gstack), `--use-angle=swiftshader`, device scale factor 2, `domcontentloaded` + `document.fonts.ready` (fonts come from Google Fonts; they loaded). Scripts: `m1.cjs` (item 1), `m2.cjs` (2), `m3.cjs` (3), `m4.cjs` (4), `m5.cjs` (5), `m6.cjs` (6); raw `m1-dark.json`, `m1-light.json`, `verify-*.json`, `m2.json` ... `m6.json`; screenshots `shots/rtl-*.png`. Paths in the tables are relative to d-before. `node docs/design/v3/tokens-check.mjs`: drift 0, failing ratios 0; its table holds ink / ink-2 / ink-3 on ground, raised, raised-2, the lens hues, the bar and the focus ring.

## Failures at a glance

| item | result | worst number |
|---|---|---|
| 1 Indian-script leading | Kannada, Malayalam, Telugu, Devanagari PASS at 1.42 / 1.35 / 1.55; Urdu FAILS (ink touches or overlaps) | Indic min clear gap 5.0 px (kn, row, 320); Urdu -0.5 px (5 px of overlapping ink, record headline 1440, 44 px at 1.9) and 0.5 px at 768 |
| 2 targets | all reading targets are 44 px or taller; two rows touch (gap 0) | story rows: 0 px between separate targets (row hit area = whole `.ri`); smallest gap otherwise 8 px |
| 3 contrast | PASS, every pair is a token-check pair | lowest text 5.27 (ink-3 on ground, light); ink-3 on the selected search row 4.64 dark / 4.57 light; selected row vs neighbour 1.26 dark / 1.15 light (tone alone, not 3:1); skeleton 1.16 / 1.12 |
| 4 reflow | no sideways scroll anywhere; the search field clips its query | field text 264 px in 113 px (320, text 200%) and in 20 px (195 px wide) |
| 5 RTL | CSS mostly logical; 6 physical rules wrong under rtl; two visible breaks | rail and story rows flush to the edge, Latin headline at leading 2 |
| 6 qa/review | M1 half fixed, M5 still true (empty only), L7 true, L9 true | 1,284 overlaps headline by 16.9 px (was 25) |
| 7 photograph fade | none in D | n/a |
| 8 disabled | one: `.btn[aria-disabled="true"]` | n/a |

## 1. Indian-script headline leading

Method (`m1.cjs`): on the real page (`today.html` for the row `.ri .row-h` and the lead `.cv .head`; `record.html` for `.rc-top .head`), at each width a clone of the element takes the real element's class, width and computed leading, a real `lang` and `dir` on the element, real text broken into explicit lines (line count and height checked equal to the natural wrap), black on white. One screenshot per line (others `visibility:hidden`), ink = mean channel under 128, exact Euclidean distance between the ink of line i and line i+1 (clear gap = (distance - 1 device px) / 2). "Row gap" = whitespace rows between the two lines' extreme ink, negative = the lines interleave. Two headlines per script: A = text already on the page (data.js outlet headlines: hi, ml, te, ur whole; kn has a Latin lead-in "Amarinder Singh Joins Congress:"), B = composed in the language from the page's RBI repo-rate headline. Both themes were run for geometry (dark all widths, light 390): the clone is black on white so the theme cannot change ink; 4 of 30 cases differ by 0.2 to 0.5 px in sub-pixel placement only.

Font that rendered (CDP `CSS.getPlatformFontsForNode`, none is a system fallback): hi `Noto Serif Devanagari`, kn `Noto Serif Kannada`, ml `Noto Serif Malayalam`, te `Noto Serif Telugu`, ur `Noto Nastaliq Urdu`; digits and Latin in `Newsreader 16pt`. Declared stack: `--f-record` (tokens.css:9-10). Weight 500 (400 for Urdu); sizes: row 16 px (`.row-h:not(:lang(en))`, tokens.css:158, leading 1.55; Urdu 2), lead and record 28 px at 1.42 (`.head:not(:lang(en))`, :155; desktop 44 px at 1.35, :176; Urdu 2 / 1.9, :156/:177). Note DESIGN.md's 1.42 is the lead and record headline only; the row headline is 1.55.

Minimum clear gap in css px at the declared leading (dark; min over samples A and B and every line pair; "gap / row gap"):

| script | context (selector) | 320 | 390 | 768 | 1440 | leading |
|---|---|---|---|---|---|---|
| hi | row `.ri .row-h` (today.html) | 5.54/5 | 6.5/6 | 9.12/6 | 9.12/6 | 1.55 |
| hi | lead `.cv .head`, record `.rc-top .head` | 7.5/6.5 | 6.78/6.5 | 12/7 | 7.5/7 | 1.42, 1.35 at 1440 |
| kn | row | 5/4.5 | 6.5/4.5 | 6.5/5.5 | 6.5/5.5 | 1.55 |
| kn | lead / record | 6.5/5 | 6.5/5 | 7.02/5.5 | 8.44/5.5 (record 10.5/4.5) | 1.42 / 1.35 |
| ml | row | 6/6 | 6/5.5 | 8.5/6 | 6.66/6 | 1.55 |
| ml | lead / record | 7.07/6 | 7.5/7 | 8.36/7 | 9.35/7 | 1.42 / 1.35 |
| te | row | 6.08/4 | 6/5 | 6.02/5 | 6.02/5 | 1.55 |
| te | lead / record | 8.56/5 | 6.93/5 | 6/5 | 8/4 | 1.42 / 1.35 |
| ur | row | 2/-6 | 0.62/-6 | 0.5/-5 | 0.5/-5 | 2 |
| ur | lead (record identical to 768) | 6.3/-4.5 | 3.04/-11 | 0.5/-9.5 | 1/-22 | 2 / 1.9 |
| ur | record | 6.3/-4.5 | 3.04/-11 | 0.5/-9.5 | **-0.5 (5 px of ink overlap)**/-21.5 | 2 / 1.9 |

Verdict: the four Indic scripts have no touching at any width or context (worst pair 5.0 px, kn row 320); the leading has headroom. Sweep of the leading with the same ink (the shift is analytic; checked against a real render at 1.2 and 1.35 for kn and ml lead 390, error at most 1 px from baseline snapping, `verify-1.2.json`, `verify-1.35.json`). Minimum clear gap over all contexts, widths and both samples, and its row gap:

| leading | hi | kn | ml | te |
|---|---|---|---|---|
| 1.2 | 0.5 / -0.5 | -0.5 / -2 (touches) | 0.5 / 0 | 0 / -2.5 |
| 1.3 | 1.74 / 1 | 1 / 0.5 | 2 / 1.5 | 2 / 0 |
| 1.35 | 2.66 / 2 | 2 / 1.5 | 3 / 2.5 | 3 / 1 |
| 1.42 | 3.62 / 3 | 3 / 2.5 | 4 / 3.5 | 4 / 2 |
| 1.5 | 4.6 / 4 | 4 / 3.5 | 5 / 4.5 | 5 / 3 |
| 1.6 | 6.46 / 6 | 6 / 5.5 | 7 / 6.5 | 7 / 5 |

Urdu sweep (min over all): 1.6 -0.5, 1.8 -0.5, 1.9 -0.5, 2.0 0.5, 2.15 2.0 px. So Urdu touches at 1.9 and 2.0 and clears 2 px only at about 2.15 (the quote's Urdu leading, tokens.css:472). Nastaliq lines interleave by design (row gap -4.5 to -22 at the declared leading), which is a property of the face; the gap is the question, and it is under 1 px at 768 (row and lead) and 1440 record.

**After the phase's own fixes** (2b, `m1-ur-after*.json`): Urdu is 2.2 (`primitive.lineHeight.urdu-head`) under 1024 and on every row, 2 (`urdu-head-desktop`) for the 44 px cover and record from 1024. Least clear gap, row 4.72 / 2.7 / 2.33 / 2.33 px at 320 / 390 / 768 / 1440; lead and record 10.74 / 9.01 / 3.8 under 1024, lead 4.89 and record 2.0 at 1440. 2.15 left a row 1.62 px at 768 and 1440, so 2.2 is the least single value; light at 390 matched dark exactly. **After the fix round:** see §9.

## 2. Targets and gaps (`m2.cjs`, geometry identical in light and dark except 2 sub-pixel cases)

Pages and states: today cover, seq (`view=seq&i=1`), end, empty, error; record; story; search results, empty, error, blank. Targets are links, buttons and the input inside `main`. A link with an absolutely positioned `::after` takes the box of its positioned ancestor (the row `li.ri` for `.ri a.open::after`, today.css:20). Gap = edge-to-edge distance to the nearest other target (0 = touching).

| component (selector, file) | smallest target (w x h) at 320 / 390 / 768 / 1440 | smallest gap to another target |
|---|---|---|
| story row (`.ri a.open`, hit area = `li.ri`; tokens.css:483, today.css:20) | 280x140 / 350x116 / 728x92 / 556x92 (today cover) | **0 px** (rows abut, only a hairline between) |
| lead item (`.cv-t a.open`; tokens.css:403) | 280x151 / 350x113 / 728x76 / 620x179 | 135 px to the first row |
| open happening headline (`.td-story a.open`) | 280x90 / 350x60 / 728x44 / 620x44 | 38.8 px (Follow) |
| edition end block controls (`.end .btn`, today end) | 206.9x44 at every width | 8 px (320, 390), 12 px (768, 1440) between the two buttons |
| sequence foot (`.seqfoot` Previous / Today / Next, today seq) | 84.5x44 (Follow in the same view); 72.9x44 Next | 8 px at 320 |
| tappable counts (`.sp-i`, story.css:20; no coverage bar exists in D) | 66.1x44 (390 "27 outlets"), 70.3x44 at 1440 | 8 px (320, 390), 15 and 16 px at 768, 1440 |
| "Who reported it" (`.more-link`) | 196.4x44 | 66.8 px |
| quote attribution links (`.qt figcaption`, `.said .cap`) | none: attribution is plain text, no link in D (ui.js:282) | n/a |
| timeline items (`.tl-e a.open`, story.css:86) | 259x44 / 329x44 / 707x44 / 763x44 | 66 px to the nearest other target (items are separated by their own non-link meta lines) |
| timeline day headers (`.tl-day`, an `h3`) | not a target, 16 px text | n/a |
| development links (`.st-dev a.open`) | 280x116 / 350x92 / 728x68 / 410x92 | 48 px (Latest to Began, 1440) |
| search field (`input`, search.css:20) | 144.7x56 / 214.7x56 / 592.7x56 / 616.7x56 | 12 px to Clear |
| search clear control (`.qf .linkish`) | 63.3x44 at every width | 12 px |
| group filter chips (`.chip`) | 50.5x44 ("All") | 8 px |
| result rows, story (`.sf .open`) | 280x68 / 350x68 / 728x44 / 760x44 | 33.8 px (link box; the row hit areas themselves touch the next row's padding) |
| result rows, report (`.rf-l .ri a.open`) | 216x94 / 286x70 / 664x46 / 696x46 | 49 px (link box) |
| report links on a record (`.reps a.t`) | 228x65 / 298x65 / 676x44 / 419x44 | 29 px |
| search group headings (`.sg .sh`) | not targets | n/a |

No target is under 44 px high at any width or state (smallest 44.0). The only 0 px gap is between story rows. Raw: `m2.json`.

## 3. Contrast not listed by the token check (`m3.cjs`; computed colours composited over the stacked backgrounds; 14 page states, dark and light)

Every text colour in the reading components resolves to ink, ink-2 or ink-3 on ground, so every pair is one the token check already lists; nothing is below its requirement (4.5, or 3 for 24 px and up). Per element:

| element (selector) | colour on ground | dark | light | px |
|---|---|---|---|---|
| row count `.ri-n` | ink | 16.63 | 16.30 | 35 |
| lead count `.fig-n` | ink | 16.63 | 16.30 | 120 |
| span count `.sp-n` | ink | 16.63 | 16.30 | 15 |
| meta line, unit, whose, bnote (`.facts`, `.ri-u`, `.whose`, `.bnote`) | ink-3 | 5.83 | **5.27 (lowest of all text)** | 13 |
| `.sh-n`, `.label`, `.st-subj` | ink-2 | 8.37 | 6.85 | 13 |
| timeline dates (`p.facts.mono`, `span.mono`) | ink-2 (story), ink-3 (row meta times) | 8.37 / 5.83 | 6.85 / 5.27 | 13 |
| timeline day header `.tl-day` | ink | 16.63 | 16.30 | 16 |
| quote attribution (`figcaption`, `.cap`) | ink-2 | 8.37 | 6.85 | 13 |
| empty state (`.nothing`; after the fix round search's empty state is `p.body.msg`, ink, 16 px, as Today's) | ink-2 | 8.37 | 6.85 | 23 |
| empty/error messages (`p.body.msg`), `.state` | ink / ink-2 | 16.63 / 8.37 | 16.30 / 6.85 | 16, 13 |

Other pairs: skeleton block (`.skel`, raised-2 on ground; tokens.css:635) 1.16 dark, 1.12 light (no 3:1 required). Selected search row at 1440 (`.found.is-sel::before`, ink flood 11 % dark / 7 % light over ground; search.css:46): the row's ground vs a neighbour's ground 1.257 dark, 1.151 light (below 3:1; the cue is tone and `aria-current` alone, as Open items says; **after the fix round** the selected row also takes the 2 px ink edge at its inline start, ink on ground 16.63 dark / 16.30 light, and `aria-current` sits on its link); text on the selected row: ink 13.23 / 14.16, ink-2 6.66 / 5.95, ink-3 **4.64 dark / 4.57 light** (the thinnest margin over 4.5 anywhere in these components). Text over a photograph (credit, "1 of 6") was covered by phase 2a. The count in a lens hue is in the token table (hue on ground).

## 4. Reflow (`m4.cjs`; dark and light, en; hi/kn/ur for cover, record, story, search results)

Modes: 320, 390, "text 200" (root font-size 200 %, at 320 and 390), 195 css px (390 at browser zoom 200 %).

| page | sideways scroll (documentElement.scrollWidth - width) | elements past the right edge | clipped content |
|---|---|---|---|
| today cover, seq, end, empty, error, loading | 0 in every mode | none | none |
| record | 0 | none | none |
| story | 0 | none | none |
| search results, empty, error | 0 | none | `input` (the field) clips its query with `overflow:clip; text-overflow:clip`: text 264 px in 113 px (320, text 200 %), 264 in 183 (390, text 200 %), 134 in 20 (195 px); the Latin query "Amarinder" is cut at 320 plain too (111 in 108) |

Max over every run: 0 px. Longest count / meta line (by characters, none truncated, none with ellipsis; they wrap):

| page, selector | text | chars | lines at 320 / 390 / 320 text 200 / 390 text 200 / 195 |
|---|---|---|---|
| today cover `p.langs` (tokens.css:461) | "11 languages" + the eleven language names | 74 | 3 / 3 / 5 / 4 / 5 |
| record `figcaption` (quote attribution) | speaker, role, outlet | 80 (hi 84, kn 100) | 2 / 2 / 4 / 4 / 4 (kn at 320: 3 lines, 7 at text 200) |
| story `div.dots.st-span` (story.css:20) | "70 days running 98 developments 27 outlets 9 languages" | 51 | 5 / 5 / 5 / 4 / 11 |
| search `p.facts.sf-d` | "29 developments Nothing new in 40 days." | 38 | 1 / 1 / 2 / 2 / 2 |
| hi/kn story `st-span` | | 50 / 65 | 5 / 5 at 320; kn 6 at text 200 |
| kn search `p.whose` | "ಇಂಗ್ಲಿಷ್ ಭಾಷೆಯಲ್ಲಿ Hindustan Times ಶೀರ್ಷಿಕೆ" | 43 | 2 at 320, 5 at text 200 |

## 5. Right to left

Physical properties in d-before that belong to the reading components (grep of `left|right|margin-left|margin-right|padding-left|padding-right|text-align:left/right|border-left/right|float|translateX|scaleX|to right/left|background-position` and 4-value shorthands in tokens, today, story, search, record css):

| file:line | rule | verdict under rtl |
|---|---|---|
| story.css:57 | `.st-rail a { padding: 10px var(--s-4) 10px 0 }` | WRONG: the right gutter stays on the right, text sits against the right edge (seen at 1440) |
| story.css:81 | `.unf .tl > .tl-day { padding: 14px var(--s-4) 0 0 }` | WRONG: the gap lands on the right, against the page edge, instead of between the day and the line |
| tokens.css:277 | `.rail { padding: var(--s-4) 0 var(--s-6) var(--page-x) }` (from 1024) | WRONG: the page margin stays on the left |
| tokens.css:286 | `.detail { padding: s-6 page-x s-6 s-6 }` (from 1280; `border-inline-start` is logical) | WRONG: asymmetry not mirrored |
| tokens.css:425 and search.css:69 | `.detail .cv-img { margin: -s-6 -page-x 0 -s-6 }` | WRONG: the photograph bleeds past the wrong edge |
| record.css:35 | `.rc-ph { margin: 0 -page-x 0 0 }` (from 1024) | WRONG: the photograph bleeds right; in rtl it is on the left column |
| tokens.css:463-464 | `.langs > * { margin-right }` with `[dir="rtl"] .langs > * { margin-left }` | handled by an override (a deliberate physical pair) |
| tokens.css:540-541 | `.tl:dir(ltr) .node { left }`, `:dir(rtl) { right }` | handled |
| tokens.css:172-173, 144 | `scaleX(-1)` arrow, undone by `:dir(rtl)` | handled |
| today.css:55 + ui-today.js:149 | `translateX(var(--td-dx) * 28px)`, dx negated when `dir=rtl` | handled |
| tokens.css:413-416, record.css:37-41 | gradient masks `to right`, `:dir(rtl)` `to left` | handled |
| tokens.css:351, 365 (`.seat left`) | the lens bar, not a reading component | listed for completeness |

`text-align:left/right`, `float`, `border-left/right`, `margin-left` and `padding-left` as single properties: none. Everything else (the row grid, `.ri-n justify-self:start`, `.tl` `border-inline-start`, `.cv-img inset-inline-end`, `.dl`, `.sp-i`) is logical.

Run (`m5.cjs`): `today.html` and `story.html`, (a) the page's own `?lang=ur` (dir=rtl lang=ur, strings translated) and (b) English strings with `html dir=rtl lang=ur` forced after render; 390 and 1440, dark and light; screenshots `shots/rtl-{today,story}-{ur,forced}-{dark,light}-{390,1440}.png`. No horizontal scroll (scrollWidth equals width in all 16 runs) and no element off screen. Mirrored correctly: row count at the right edge (x 332-370 at 390), headline to its left, cover photograph and its mask on the right with the fade towards the left, timeline line and node on the right (node centre on the line edge), day gutter on the right at 1440, Follow on the left, span line right-aligned. Visible breaks: (1) in the forced run the Latin headline "Ex-Punjab CM Capt ..." and "RBI increases repo rate ..." take `:lang(ur)` leading 2 (tokens.css:156, `.head:lang(ur)`), giving gaps like double spacing; with `?lang=ur` the headline is the page's own and fine; the rule keys on the element's `lang`, so a Latin headline inside an Urdu page needs its own `lang="en"` (the data does set it in the real page). (2) Story 1440: the rail's text and its current-item box run to the screen edge (story.css:57 above), "Stories that run for days" is clipped at the right edge. (3) The "1 of 6" meter reads "of 6 1" and "Photograph: The Indian Express" reads ":Photograph The Indian Express" in the forced run (English strings in an rtl paragraph; the `?lang=ur` run isolates them). (4) Story `ov` overlaps 8-10 px between a time line, a headline link and its whose line are the negative-margin 44 px target trick (story.css:86), identical in ltr.

## 6. qa M1, qa M5, review L7, review L9 in d-before (`m6.cjs`, `m6.json`)

- **qa M1** (row count column does not grow; 128 touches the headline, 1,284 overlaps it by 25 px). Now: the column is `--ri-col: 4rem` (64 px, tokens.css:36, `.ri` grid :483). Measured on `today.html?stress=1`, row 1, figure text replaced, headline left edge at 84 px: "41" gap 27 px; "128" figure 57.5 px wide, gap **7.9 px** (was -0.5: fixed); "1,284" figure 82.3 px wide, gap **-16.9 px** (still overlaps, was -25). At 200 % text (column 128 px, figure 70 px): "128" 15.8, "1,284" -33.9. Same at 320 and 390 and in hi (counts are Latin digits). Plausible counts stay under the 41 monitored outlets.
- **qa M5** (empty and error states print the list as well). `today.html?state=empty`: still true (14 rows, "Everything reported today 14", 7 chips, main 2,381 px high, under "No edition today."). `?state=error`: fixed (0 rows, one sentence and Try again, main 212 px). `?state=loading`: skeleton of 9 blocks, no list. Search empty and error: 0 rows.
- **review L7** (Hindi count "21 · Prism जिन 41 ... उनमें से"). Still true: `.fig-c` reads "21 / Prism जिन 41 समाचार संस्थानों को पढ़ता है, उनमें से"; Urdu the same shape ("21 / Prism جن 41 اداروں کو پڑھتا ہے، ان میں سے"), Kannada "21 / Prism ಓದುವ 41 ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳಲ್ಲಿ"; English "21 of the 41 outlets Prism reads" reads right; the figure precedes a clause that ends in "of them" in hi and ur.
- **review L9** ("Written by software from the 25 reports below" but no reports follow on desktop). Still true: at 1440 on the cover (`.td-lb .bnote`) and on the open happening, the sentence prints with a "Who reported it · 21 outlets" link and 0 visible report rows (0 `.reps li` in the DOM). On the phone cover it is hidden (`.td-lb` display none); on the phone open happening it prints with the same missing reports.

## 7. Photograph fade

None. `grep` of d-before CSS and JS for `transition`, `animation`, `@keyframes`, `opacity` on `img`, `.cv-img`, `.rc-ph`, `onload`, `decode`: the `<img>` elements (ui.js:304, ui-record.js:32, ui-sheet.js:127) have only `onerror` handlers; no rule fades a photograph. The only fades: `.end` (`fade-in` 160 ms, tokens.css:604) and search's pane `.pane-in` (160 ms, search.css:60), which also fades the report cover inside the pane as part of the pane, not the photograph. The "320 ms" in `docs/design/v3/pages/today.md:69` ("Photographs fade in (ui.js, 320 ms)") and `record.md:58` match nothing in ui.js; 320 ms is only `--t-sheet` (tokens.css:44). Motion table: no photograph row.

## 8. Disabled

One form: `.btn[aria-disabled="true"]` (tokens.css:573: 1.5 px `ink-3` edge, `ink-2` text, no fill, `cursor:not-allowed`, no transform); hover excludes it (tokens.css:594). Used by the sequence foot's Previous when k <= 1 (ui.js:424, `UI.button(..., { disabled: k <= 1 })`) and the components sheet's "Unavailable, with its reason" share button (ui-sheet.js:221). No `:disabled` or `[disabled]` selector exists. Not drawn: chips, the search field, Clear, count buttons (`.sp-i.nc` is a non-interactive count: `cursor:default`, `--ink-3`, not a disabled state), rows, timeline items, Follow. The disabled button's text is `ink-2` on the ground and its edge 1.5 px `ink-3`; both pairs are rows of the token check's table (DESIGN.md, Contrast).

## 9. After the fix round (2026-12-11)

Measured on `docs/design/v3/directions/d/` after the fix round (served on port 8767), same browser and settings as above. Scripts and raw files, kept outside the repo: (`verify.cjs`, `probe.cjs`, `m1-fix.cjs`, `m5-spacing.cjs` and their `.json`); screenshots `shots/fix-*.png`.

**Sweep.** Today, record, story and search in en, hi and ur; Today and search loading, empty and error in en and ur; the End in Urdu, the no-photograph cover, the component sheet: each at 320, 390 and 1440, dark and light (162 views). Sideways scroll 0 everywhere; no page error and no console error.

**Urdu headline leading where the fix round moved a literal onto the token.** Least clear ink gap in css px (method of §1: real render of the element's own computed font and leading, samples A and B, min of the two; dark and light identical).

| context (selector) | size, leading now (was) | 320 | 390 | 768 | 1440 |
|---|---|---|---|---|---|
| story, Latest (`.st-latest .st-dh`) | 28 px; 2.2 (was 1.9 from 1024) | 10.11 | 9.01 | 10.51 | 3.8 |
| Today, the End heading (`.td-end .end h2`) | 28 px at 2.2 (was 1.45); 44 px at 2 from 1024 | 10.92 | 9.01 | 4.11 | 4.91 |
| search, a report's cover in the pane (`.detail .cv .head`) | 28 px; 2.2 (was 1.45) | n/a | n/a | n/a | 9.21 |
| record, a quote (`.qt blockquote`) | 19 px; 2.3, `urdu-quote` (was 2.15; 2.2 earlier in the round) | 2.05 | 2.0 | 7.5 | 7.56 |
| record, a report's headline (`.reps .t`) | 16 px; 2.35, `urdu-report` (was 2.1; 2.2 earlier in the round) | 5.6 | 2.5 | 6.08 | 8.0 |

Every context clears 2 px at every width (least 2.0, the quote at 390). The quote and the report headline first moved to `urdu-head` (2.2) and still touched at 390 with sample B (quote 0.00, report -0.5; their old literals gave quote 0.21 / -0.5 / 4.5 / 4.6 and report 4.42 / -0.5 / 1.74 / 4.03), so each has its own token (ruling R18), the least value at 0.05 steps that keeps 2 px, checked by a real render at the next value down: quote 2.25 left 1.0 px and report 2.3 left 1.5 px at 390. The gap depends on where the line breaks, and the row figures in §1 were measured at a row's width.

**Other-direction text (R6).** English story at 1440: the Urdu headline's ink now starts at x 493, the start of its whose line (was 822, a 330 px hole); in the newest-three list, at 336 with its whose line at 336. Urdu Today at 390 and 1440 and Urdu story at 390: every Latin headline's ink ends at its row's right edge (306 / 564 / 370 / 349 px, equal to the whose line's), where it ended 3 to 325 px short before (325: the lead's English quote on Urdu Today at 1440).

**Other figures.** Bare cover figure: 176 px at 1440, 184 px at 390 (R9; unchanged). Search field edge: `ink-3`, computed rgb(143 139 132) dark; ink-3 on ground 5.83 / 5.27 and on raised 5.33 / 5.65, now rows of the token check at 3:1 (R13). Selected result: `border-inline-start` 2 px ink on `.found.is-sel::before`; one `a.open[aria-current="true"]`, no `li[aria-current]` (R15). Search's report rows: border-top 0 on all 8 (R8). Counts in a line (`.fig`): 0 of 91 in Geist Mono on Today, record, story and search at 1440 (R10). Loading: `.loading[aria-busy="true"]`, three rows, each `aria-hidden`, no status inside it; one status in main, "Loading" (R12).

**Text spacing (WCAG 1.4.12; a11y M5).** At 390, dark and light, en, hi and ur, on Today, record, story and search: line-height 1.5, paragraph spacing 2em, letter spacing 0.12em and word spacing 0.16em, set with `!important` on every element. Counted before and after the override: sideways scroll, text clipped inside an overflow box, and line boxes of text in two different elements that overlap (the floating bar, sheets and visually hidden text left out).

| page | sideways scroll | clipped text | overlapping text after the override |
|---|---|---|---|
| Today | 0 | 0 | 0 (one transient overlap in en dark, the "3 more" chip 10 x 9.8 px over the next row's headline, inside the chips' clip box; gone once the chips refit, 2.5 s) |
| record | 0 | 0 | 0 (before ruling R20: hi 25, ur 25: every report's time ran past its 3.25rem gutter into the outlet's name, 2 px in Hindi, 6 px in Urdu) |
| story | 0 | 0 | 0 |
| search | 0 | 0 | 0; the query's text 161 px in a 206 px input (en, hi), 131 in 175 (ur) |

The same in both themes. Before the override every count is 0.

**A report's time (ruling R20).** The reports list is one grid: the time column is `minmax(var(--rep-gutter), min-content)`, shared by every report (subgrid), with 8 px (`primitive.space.2`) kept after the time. Least ink gap between a time and its outlet's name, at 320, 390 and 1440 (the same at each): en 13 px (column 52) and 8 px under text spacing (column 54.8); hi 8 px (53) and 8 px (62); ur 8 px (56) and 8 px (65.6). Without the override the outlet's name moves 1 px in Hindi and 4 px in Urdu against before (English unchanged: the column stays 52). Every outlet name in a list keeps one start.

**One outlet (rulings R4, R19).** A row, the cover (Today and the search pane), a record's head and the story's Latest block print "One source so far" once and no figure: `.fig-c`, `.ri-c` and `.fig-n` count 0 in each, and no "1 outlet" (record `?one=1` at 390, story at 1440, the search pane at 1440 with a one-outlet report chosen, the component sheet). The Latest block keeps "1 language".

**Search's field to its chips (final review H1).** The status moved between the field and the chips, so the chips' rule became `.qbox ~ .chips`. The field's edge to the first chip: 25 px at 320, 390 and 1440 in en and ur, the same as before the fix round.

**Sweep after R18 to R20.** 174 views (the earlier 162 plus the one-outlet record in en and ur): sideways scroll 0, no page or console error.
