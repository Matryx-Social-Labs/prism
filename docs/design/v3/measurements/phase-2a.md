# T-082 phase 2a: measurements of the frozen direction D pages

> Copied into the repo on 2026-12-11 (phase 2b fix round, ruling R5) from `.context/t082-2a/measure.md`, unchanged. The scripts, raw `m*.json` and screenshots it names stayed in `.context/t082-2a/` on the machine that made them; the figures here are the record.

Source measured: `.context/t082-2a/d-before/` (served from `.context/t082-2a/site/`, `python3 -m http.server 8765`; `site/d` is a symlink to `d-before`, `site/shared` to `docs/design/v3/directions/shared`). Browser: gstack Playwright (chromium) with `--use-gl=swiftshader --enable-unsafe-swiftshader`, device scale factor 2, so `backdrop-filter` renders. Scripts: `.context/t082-2a/m1.cjs` ... `m9.cjs`, `gen.py`, raw numbers in `m*.json`. Screenshots: `.context/t082-2a/shots/`. Default theme of the pages is light (`?theme=dark` for dark). Line references are to files in `.context/t082-2a/d-before/` (identical to `docs/design/v3/directions/d/` at the freeze). Ratios are WCAG 2.x relative luminance, as `docs/design/v3/tokens-check.mjs` computes them (alpha composited over the stated ground, sRGB linearised, (L1+0.05)/(L2+0.05)).

Fixed facts used throughout: the bar is `.bar` (tokens.css:289-296), glass fill `--glass` alpha 0.72 (tokens.css:67 dark, :87 light), resting name `--on-glass-2` (:68, :88), chosen name `--lo` per lens (:59-64, :79-84; applied :342), the drop is `.seat` (:319-343). Focus ring: 2 px `--ink`, offset 2 px, radius 6 px (:140); in the bar offset -6 px, radius 18 px (:310). D's CSS contains zero `rem` (grep count 0 in tokens, today, record, story, search css).

## Failures at a glance

| item | failure | number | smallest fix |
|---|---|---|---|
| 1 | lens names on glass at pure #000 / #fff | dark: resting 4.12 (on #fff), chosen policy 3.43, slot-6 3.31, markets 4.48 (all on #fff); light: resting 4.42, chosen health 3.53, policy 4.06, markets 3.59, slot-5 3.75, slot-6 3.55, cyber 3.53 (all on #000) | `--glass` alpha 0.72 to 0.82 (tokens.css:67 and :87): worst pixel then 4.57 dark, 4.54 light. Model-only (no drop tint) says 0.78; 0.82 is the pixel-verified minimum at 0.01 steps (0.81 gives 4.44) |
| 2c | focus ring over the chosen-lens drop | dark 1.41 to 2.46 on every backdrop and slot (light passes, min 3.31) | ground-coloured halo, 1 px outside and 1 px inside the ring: pixel-verified min 4.53 dark, 8.01 light |
| 2a | focus ring over the cover photograph | the sampled placements pass (min 8.57 dark, 10.69 light), but the worst pixel of the photograph itself is 1.22 / 1.18 dark and 1.11 / 1.13 light | the same halo, 1 px outside: neighbours are then ground, 16.63 dark / 16.30 light |
| 2d | skip link ring | 1.99 dark, 2.38 light: the link sits on the wordmark and the ring lands on its glyphs | outer halo `box-shadow: 0 0 0 5px var(--ground)`: 16.63 / 16.16 |
| 4 | 195 css px (390 px at 200% browser zoom) | page scrolls sideways 23 px (Today) to 69 px (record/story); bar track 241/159, Markets 0% visible; nav clips 2 of 5; masthead scope 75 px tall in a fixed 48 px row | `rem`/min sizes: `.mast-row` and `.tbar` `height` to `min-height` (tokens.css:192, :221), wordmark allowed to shrink, sizes in `rem` |
| 4 | root font-size 200% changes nothing | `.lk` stays 15 px, body 16 px, bar 348 px wide: D uses 0 `rem` | convert `--fs-*`, `--lk-w`, `--lk-h`, `--target`, `--ri-col`, mast heights to `rem` (tokens.css:15-16, :30-32, :192, :221, :450, :465) |
| 5 | adjacent targets under 8 px | lens segments 0 px; destinations 2 px (0 px under 375); wordmark to destination 2 px; Menu/Share and Back/Menu 4 px; footer links 0 px between wrapped lines; story `sp-i` pairs 0 px | see item 5 table |
| 6 | bar covers row targets at rest | 390: 57 px of the first row (of 140), 14 px of its link (of 92); 768: 44 px of a row, link centre covered; 1440: none (docked) | dock `margin-top` plus `scroll-padding-bottom` are not enough at rest; see item 6 |
| 7 | qa L8 | 12 `a[href="#"]` in the DOM of Today, search, record; 23 on story; activating one: scroll 600 to 0 | replace with real routes or `<span>`; prototype only |
| 8 | bar semantics gaps | group named "Read the day as", not "Lens"; names stay English in hi; busy state not exposed; locked state is a label swap only | see item 8 |

## 1. Lens names on the glass bar, worst backdrop

Method: a plate of pure #000 or #fff is placed under the bar (inside `.shell`, z-index 4; the bar is z-index 5 with `backdrop-filter: blur(18px) saturate(1.5)`, tokens.css:292-293). (a) = glass fill alpha 0.72 composited over the plate, plus the drop's `--seat-base` (3% white, dark only; tokens.css:71) for a chosen name, ink = the name's computed colour. (b) = screenshot with the glyphs made transparent, worst pixel (lowest contrast) over the whole glyph box; (c) = worst pixel in a 4 px strip just left of the glyph box. Viewport 390 x 844, bar in the dock. The chosen name was measured on the Reader segment with `data-lens` switched to each slot (the page has three lenses). Threshold 4.5.

| theme | viewport | backdrop | name | ink | (a) computed | (b) worst pixel | (c) next to glyph | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|---|---|---|
| dark | 390 | #000000 | resting (on-glass-2) | (203, 198, 190) | 11.2 | 10.93 | 10.93 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen reader | (238, 235, 229) | 15.04 | 13.2 | 14.62 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen health | (255, 226, 235) | 14.76 | 12.22 | 14.35 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen policy | (243, 187, 142) | 10.49 | 8.97 | 10.19 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen markets | (180, 243, 200) | 14.14 | 11.68 | 13.74 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen slot-5 | (157, 249, 255) | 14.85 | 12.28 | 14.43 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen slot-6 | (143, 201, 246) | 10.1 | 8.69 | 9.82 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #000000 | chosen cyber | (224, 212, 255) | 12.81 | 10.75 | 12.45 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | resting (on-glass-2) | (203, 198, 190) | 4.22 | 4.12 | 4.12 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen reader | (238, 235, 229) | 5.58 | 4.97 | 5.44 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen health | (255, 226, 235) | 5.48 | 4.64 | 5.35 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen policy | (243, 187, 142) | 3.89 | 3.43 | 3.8 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen markets | (180, 243, 200) | 5.25 | 4.48 | 5.12 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen slot-5 | (157, 249, 255) | 5.51 | 4.7 | 5.38 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen slot-6 | (143, 201, 246) | 3.75 | 3.31 | 3.66 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| dark | 390 | #ffffff | chosen cyber | (224, 212, 255) | 4.75 | 4.08 | 4.64 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | resting (on-glass-2) | (74, 71, 65) | 4.47 | 4.42 | 4.42 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen reader | (22, 21, 19) | 8.81 | 8.14 | 8.72 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen health | (149, 34, 90) | 3.82 | 3.53 | 3.78 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen policy | (111, 59, 0) | 4.4 | 4.06 | 4.36 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen markets | (0, 95, 19) | 3.83 | 3.59 | 3.79 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen slot-5 | (0, 86, 90) | 4.09 | 3.75 | 4.05 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen slot-6 | (1, 86, 131) | 3.81 | 3.55 | 3.77 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #000000 | chosen cyber | (100, 58, 158) | 3.84 | 3.53 | 3.8 | 4.5 | **FAIL** | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | resting (on-glass-2) | (74, 71, 65) | 8.98 | 8.88 | 8.88 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen reader | (22, 21, 19) | 17.7 | 16.18 | 17.5 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen health | (149, 34, 90) | 7.68 | 6.83 | 7.59 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen policy | (111, 59, 0) | 8.85 | 7.85 | 8.75 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen markets | (0, 95, 19) | 7.7 | 6.91 | 7.61 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen slot-5 | (0, 86, 90) | 8.22 | 7.27 | 8.13 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen slot-6 | (1, 86, 131) | 7.66 | 6.85 | 7.57 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |
| light | 390 | #ffffff | chosen cyber | (100, 58, 158) | 7.71 | 6.83 | 7.63 | 4.5 | PASS | tokens.css:67/87, :68/88, :342 |

Smallest glass alpha that makes every pair pass (re-measured by overriding `--glass` and re-sampling every pair, step 0.01):

| theme | viewport | alpha | worst pair | worst pixel ratio | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|
| dark | 390 | 0.72 (now) | slot-6 chosen on #fff | 3.31 | 4.5 | **FAIL** | tokens.css:67 |
| dark | 390 | 0.81 | slot-6 chosen on #fff | 4.44 | 4.5 | **FAIL** | tokens.css:67 |
| dark | 390 | **0.82** | slot-6 chosen on #fff | 4.57 | 4.5 | PASS | tokens.css:67 |
| light | 390 | 0.72 (now) | health chosen on #000 | 3.53 | 4.5 | **FAIL** | tokens.css:87 |
| light | 390 | 0.81 | health chosen on #000 | 4.45 | 4.5 | **FAIL** | tokens.css:87 |
| light | 390 | **0.82** | health chosen on #000 | 4.54 | 4.5 | PASS | tokens.css:87 |
| both | 390 | 0.78 (model only: dark 0.773, light 0.782) | - | - | 4.5 | too low: the drop's lit rim lowers the pixel by about 0.3 to 0.5 | - |

Ring ratios for the contrast table (ink on the surface, from the tokens): glass over #000 / #fff at alpha 0.72 is 15.99 / 6.03 dark and 8.81 / 17.70 light; at 0.82, 15.71 / 8.69 dark and 11.49 / 17.63 light. Screenshots: `shots/m1-*-plate-*.png`.

## 2. Focus ring, 3:1 at the worst adjacent pixel

Method: the ring (2 px, offset `o`, radius `r` from the computed style of the element with `.is-focus`) is made transparent; the pixels in the two 1 px bands touching it (just inside and just outside the ring, signed distance to the rounded rectangle) are screenshotted and the worst contrast against the ring colour (`--ink`: EEEBE5 dark, 161513 light) is taken. Threshold 3.0. Rows are the placements that exist in D; rows marked halo are prototypes.

| theme | viewport | case | element | ring | worst neighbour ratio | worst neighbour rgb | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|---|---|
| dark | 390 | (a) nav, ring edge over photograph top | dest:Today | o=2, r=6 | 11.62 | 58,41,33 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (a) nav, ring edge over photograph top | dest:Stories | o=2, r=6 | 10.7 | 61,48,38 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (a) nav, ring edge over photograph top | dest:Search | o=2, r=6 | 10.19 | 65,51,42 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (a) nav, ring edge over photograph top | dest:Following | o=2, r=6 | 8.97 | 66,61,62 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (a) nav, ring edge over photograph top | dest:You | o=2, r=6 | 10.1 | 65,52,41 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (a) lead row link over photograph | open:Ex-Punjab CM | o=2, r=6 | 15.7 | 20,18,17 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (c) chosen lens, over the drop / backdrop page content | lk:Reader | o=-6, r=18 | 2.34 | 155,155,153 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop page content | lk:Cyber | o=-6, r=18 | 9.25 | 62,60,56 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop page content | lk:Markets | o=-6, r=18 | 14.62 | 27,26,24 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen lens, over the drop / backdrop #000000 | lk:Reader | o=-6, r=18 | 2.46 | 151,151,150 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop #000000 | lk:Cyber | o=-6, r=18 | 15.05 | 24,23,22 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop #000000 | lk:Markets | o=-6, r=18 | 15.05 | 24,23,22 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot health / backdrop #000000 | lk:Reader | o=-6, r=18 | 1.69 | 200,177,184 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot policy / backdrop #000000 | lk:Reader | o=-6, r=18 | 2.34 | 191,146,109 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot markets / backdrop #000000 | lk:Reader | o=-6, r=18 | 1.76 | 140,191,156 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot slot-5 / backdrop #000000 | lk:Reader | o=-6, r=18 | 1.67 | 123,196,200 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot slot-6 / backdrop #000000 | lk:Reader | o=-6, r=18 | 2.4 | 112,158,192 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot cyber / backdrop #000000 | lk:Reader | o=-6, r=18 | 1.93 | 176,166,199 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen lens, over the drop / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.71 | 182,182,181 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop #ffffff | lk:Cyber | o=-6, r=18 | 5.61 | 93,92,91 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (b) lens pane segment / backdrop #ffffff | lk:Markets | o=-6, r=18 | 5.61 | 93,92,91 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot health / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.43 | 216,193,200 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot policy / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.94 | 207,162,125 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot markets / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.48 | 156,207,172 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot slot-5 / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.41 | 139,212,216 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot slot-6 / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.99 | 128,174,208 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 390 | (c) chosen drop, slot cyber / backdrop #ffffff | lk:Reader | o=-6, r=18 | 1.62 | 192,182,215 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 1440 | (a) nav over photograph | dest:Today | o=2, r=6 | 16.63 | 11,10,9 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) nav over photograph | dest:Stories | o=2, r=6 | 16.3 | 15,13,11 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) nav over photograph | dest:Search | o=2, r=6 | 14.4 | 34,26,20 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) nav over photograph | dest:Following | o=2, r=6 | 10.94 | 61,46,35 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) nav over photograph | dest:You | o=2, r=6 | 8.57 | 80,61,53 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) bar lens over photograph (chosen, drop) | lk:Reader | o=-6, r=18 | 1.98 | 172,168,168 | 3 | **FAIL** | tokens.css:140 (ring), :310 (in-bar) |
| dark | 1440 | (a) bar lens over photograph | lk:Cyber | o=-6, r=18 | 8.84 | 68,62,58 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 1440 | (a) bar lens over photograph | lk:Markets | o=-6, r=18 | 9.84 | 66,54,43 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| dark | 1440 | (a) row link over photograph | open:Ex-Punjab CM | o=2, r=6 | 11.92 | 54,40,31 | 3 | PASS | tokens.css:140 (ring) |
| dark | 1440 | (a) row link over photograph (not over the photograph: the photograph is gone by y 400; the worst neighbour is the row's ink-3 meta text, 143,139,132 dark / 103,100,94 light) | open:MPC Raises R | o=2, r=6 | 2.85 | 143,139,132 | 3 | n/a | tokens.css:140 (ring) |
| dark | 1440 | (a) row link over photograph (not over the photograph: the photograph is gone by y 400; the worst neighbour is the row's ink-3 meta text, 143,139,132 dark / 103,100,94 light) | open:Walmart appo | o=2, r=6 | 2.85 | 143,139,132 | 3 | n/a | tokens.css:140 (ring) |
| dark | 390 | (d) raised-2: sheet [data-close] | btn:Close | o=2, r=22 | 14.28 | 30,28,26 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (d) raised-2: sheet .dest | dest:Today | o=2, r=6 | 14.28 | 30,28,26 | 3 | PASS | tokens.css:140 (ring) |
| dark | 390 | (d) raised-2: sheet .panel-body | panel-body:TodayStories | o=-2, r=6 | 10.28 | 55,53,50 | 3 | PASS | tokens.css:140 (ring), :582 |
| dark | 390 | (d) raised: search field (ring on ground, box raised) | field:Clear | o=2, r=32 | 16.63 | 11,10,9 | 3 | PASS | tokens.css:140 (ring), :550 |
| dark | 390 | (d) raised-2: skip link (ring on ground) | skip:Skip to the  | o=2, r=6 | 1.99 | 173,168,160 | 3 | **FAIL** | tokens.css:140 (ring), :142 |
| light | 390 | (a) nav, ring edge over photograph top | dest:Today | o=2, r=6 | 12.35 | 228,209,196 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (a) nav, ring edge over photograph top | dest:Stories | o=2, r=6 | 12.68 | 229,212,201 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (a) nav, ring edge over photograph top | dest:Search | o=2, r=6 | 13.71 | 238,220,207 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (a) nav, ring edge over photograph top | dest:Following | o=2, r=6 | 11.12 | 210,200,196 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (a) nav, ring edge over photograph top | dest:You | o=2, r=6 | 13.87 | 240,221,208 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (a) lead row link over photograph | open:Ex-Punjab CM | o=2, r=6 | 15.03 | 234,233,230 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (c) chosen lens, over the drop / backdrop page content | lk:Reader | o=-6, r=18 | 5.2 | 137,137,133 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop page content | lk:Cyber | o=-6, r=18 | 11.86 | 210,208,205 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop page content | lk:Markets | o=-6, r=18 | 16.94 | 248,246,245 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen lens, over the drop / backdrop #000000 | lk:Reader | o=-6, r=18 | 3.31 | 105,105,102 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop #000000 | lk:Cyber | o=-6, r=18 | 8.72 | 180,179,178 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop #000000 | lk:Markets | o=-6, r=18 | 8.72 | 180,179,178 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot health / backdrop #000000 | lk:Reader | o=-6, r=18 | 4.71 | 206,88,144 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot policy / backdrop #000000 | lk:Reader | o=-6, r=18 | 3.66 | 151,101,44 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot markets / backdrop #000000 | lk:Reader | o=-6, r=18 | 4.93 | 43,152,64 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot slot-5 / backdrop #000000 | lk:Reader | o=-6, r=18 | 3.88 | 43,127,131 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot slot-6 / backdrop #000000 | lk:Reader | o=-6, r=18 | 4.94 | 44,141,193 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot cyber / backdrop #000000 | lk:Reader | o=-6, r=18 | 4.04 | 137,101,188 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen lens, over the drop / backdrop #ffffff | lk:Reader | o=-6, r=18 | 5.55 | 142,142,139 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop #ffffff | lk:Cyber | o=-6, r=18 | 17.5 | 251,250,249 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (b) lens pane segment / backdrop #ffffff | lk:Markets | o=-6, r=18 | 17.5 | 251,250,249 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot health / backdrop #ffffff | lk:Reader | o=-6, r=18 | 5.8 | 223,105,161 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot policy / backdrop #ffffff | lk:Reader | o=-6, r=18 | 4.63 | 168,118,61 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot markets / backdrop #ffffff | lk:Reader | o=-6, r=18 | 6.07 | 60,169,81 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot slot-5 / backdrop #ffffff | lk:Reader | o=-6, r=18 | 4.87 | 60,144,148 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot slot-6 / backdrop #ffffff | lk:Reader | o=-6, r=18 | 6.1 | 61,158,210 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 390 | (c) chosen drop, slot cyber / backdrop #ffffff | lk:Reader | o=-6, r=18 | 5.08 | 154,118,205 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 1440 | (a) nav over photograph | dest:Today | o=2, r=6 | 16.3 | 243,242,239 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) nav over photograph | dest:Stories | o=2, r=6 | 15.92 | 242,239,235 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) nav over photograph | dest:Search | o=2, r=6 | 14.54 | 237,228,220 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) nav over photograph | dest:Following | o=2, r=6 | 12.75 | 232,212,199 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) nav over photograph | dest:You | o=2, r=6 | 10.69 | 219,193,181 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) bar lens over photograph (chosen, drop) | lk:Reader | o=-6, r=18 | 5.16 | 141,135,134 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 1440 | (a) bar lens over photograph | lk:Cyber | o=-6, r=18 | 14.02 | 236,223,218 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 1440 | (a) bar lens over photograph | lk:Markets | o=-6, r=18 | 15.11 | 246,231,221 | 3 | PASS | tokens.css:140 (ring), :310 (in-bar) |
| light | 1440 | (a) row link over photograph | open:Ex-Punjab CM | o=2, r=6 | 11.66 | 222,203,193 | 3 | PASS | tokens.css:140 (ring) |
| light | 1440 | (a) row link over photograph (not over the photograph: the photograph is gone by y 400; the worst neighbour is the row's ink-3 meta text, 143,139,132 dark / 103,100,94 light) | open:MPC Raises R | o=2, r=6 | 3.09 | 103,100,94 | 3 | n/a | tokens.css:140 (ring) |
| light | 1440 | (a) row link over photograph (not over the photograph: the photograph is gone by y 400; the worst neighbour is the row's ink-3 meta text, 143,139,132 dark / 103,100,94 light) | open:Walmart appo | o=2, r=6 | 3.09 | 103,100,94 | 3 | n/a | tokens.css:140 (ring) |
| light | 390 | (d) raised-2: sheet [data-close] | btn:Close | o=2, r=22 | 18.25 | 255,255,255 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (d) raised-2: sheet .dest | dest:Today | o=2, r=6 | 18.25 | 255,255,255 | 3 | PASS | tokens.css:140 (ring) |
| light | 390 | (d) raised-2: sheet .panel-body | panel-body:TodayStories | o=-2, r=6 | 14.21 | 227,227,226 | 3 | PASS | tokens.css:140 (ring), :582 |
| light | 390 | (d) raised: search field (ring on ground, box raised) | field:Clear | o=2, r=32 | 16.3 | 243,242,239 | 3 | PASS | tokens.css:140 (ring), :550 |
| light | 390 | (d) raised-2: skip link (ring on ground) | skip:Skip to the  | o=2, r=6 | 2.38 | 86,83,77 | 3 | **FAIL** | tokens.css:140 (ring), :142 |

Whole photograph: the ring colour against every pixel of the cover photograph as rendered (filter and mask over the ground, text hidden). The photograph is arbitrary news content, so the worst pixel is the bound for any ring that lands on it.

| theme | viewport | case | worst ratio | worst pixel | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|
| dark | 390 | ring colour vs every pixel of the photograph as rendered (filter+mask over ground) | 1.22 | 219,213,205 | 3 | **FAIL** | tokens.css:365-366, :380 (photograph), :56/:76 (--img) |
| dark | 1440 | ring colour vs every pixel of the photograph as rendered (filter+mask over ground) | 1.18 | 218,218,210 | 3 | **FAIL** | tokens.css:365-366, :380 (photograph), :56/:76 (--img) |
| light | 390 | ring colour vs every pixel of the photograph as rendered (filter+mask over ground) | 1.11 | 38,30,24 | 3 | **FAIL** | tokens.css:365-366, :380 (photograph), :56/:76 (--img) |
| light | 1440 | ring colour vs every pixel of the photograph as rendered (filter+mask over ground) | 1.13 | 48,28,13 | 3 | **FAIL** | tokens.css:365-366, :380 (photograph), :56/:76 (--img) |

Ring rows to add to the contrast table (ink on surface, from the tokens; pixel-confirmed for the sheet buttons: 14.28 dark, 18.25 light):

| surface | dark | light | threshold | pass/fail |
|---|---|---|---|---|
| ground | 16.63 | 16.30 | 3 | PASS |
| raised | 15.20 | 17.49 | 3 | PASS |
| raised-2 (sheet, toast, skip link box) | 14.28 | 18.25 | 3 | PASS |
| glass-solid (bar, solid form) | 14.28 | 18.25 | 3 | PASS |
| glass 0.72 over #000 / #fff | 15.99 / 6.03 | 8.81 / 17.70 | 3 | PASS |
| glass 0.82 over #000 / #fff | 15.71 / 8.69 | 11.49 / 17.63 | 3 | PASS |

Would a ground-coloured halo fix the failures? Yes, numerically. Widths: 1 px outside the ring and 1 px inside it (ring 2 px, so 4 px in all). Outside rings (offset +2): `box-shadow: 0 0 0 5px var(--ground)` (2 offset + 2 ring + 1) fills the gap and the outer pixel; in the bar (offset -6) two 1 px ground rings at 3 px and 6 px inset (pseudo-elements). Measured with the same band method, ring colour against the halo pixels:

| theme | viewport | case | ratio | threshold | pass/fail |
|---|---|---|---|---|---|
| dark | 390 | HALO 1px+1px (ground) chosen reader · #000000 | 6.55 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen health · #000000 | 5.13 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen slot-5 · #000000 | 5.14 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen slot-6 · #000000 | 6.46 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen reader · #ffffff | 5.12 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen health · #ffffff | 4.53 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen slot-5 · #ffffff | 4.56 | 3 | PASS |
| dark | 390 | HALO 1px+1px (ground) chosen slot-6 · #ffffff | 5.71 | 3 | PASS |
| dark | 390 | HALO outer ground box-shadow 5px (2 offset+2 ring+1) skip link | 16.63 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen reader · #000000 | 8.01 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen health · #000000 | 8.67 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen slot-5 · #000000 | 8.38 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen slot-6 · #000000 | 9.07 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen reader · #ffffff | 9.77 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen health · #ffffff | 9.63 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen slot-5 · #ffffff | 9.18 | 3 | PASS |
| light | 390 | HALO 1px+1px (ground) chosen slot-6 · #ffffff | 9.99 | 3 | PASS |
| light | 390 | HALO outer ground box-shadow 5px (2 offset+2 ring+1) skip link | 16.16 | 3 | PASS |

All 14 chosen-drop halo rows per theme pass; the minimum is 4.53 dark (health on #fff) and 8.01 light (reader on #000). Screenshots: `shots/m2-*-halo-chosen-black.png`, `shots/m2-*-photo-*.png`, `shots/m2-*-sheet-390.png`. The lens pane (b) never meets the ring: the pane begins 15.1 px from the segment edge and the in-bar ring ends 6 px in, so 9.1 px clear (pane geometry from `m8.json`).

## 3. Chosen chip

| theme | page | pair | fill vs neighbour (ground) | threshold | pass/fail | what else marks it chosen | CSS |
|---|---|---|---|---|---|---|---|
| dark | today 390 | All: fill 35,34,33 vs ground 11,10,9 | 1.25 | 3 | **FAIL** alone | border 1px ink 16.63:1 (unchosen 1px ink-3 5.83:1); weight 600 vs 400; text ink 13.35:1 on fill vs ink-2 8.37:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |
| dark | search 390 | All: fill 35,34,33 vs ground 11,10,9 | 1.25 | 3 | **FAIL** alone | border 1px ink 16.63:1 (unchosen 1px ink-3 5.83:1); weight 600 vs 400; text ink 13.35:1 on fill vs ink-2 8.37:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |
| dark | today 1440 | All: fill 35,34,33 vs ground 11,10,9 | 1.25 | 3 | **FAIL** alone | border 1px ink 16.63:1 (unchosen 1px ink-3 5.83:1); weight 600 vs 400; text ink 13.35:1 on fill vs ink-2 8.37:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |
| light | today 390 | All: fill 227,225,223 vs ground 243,242,239 | 1.16 | 3 | **FAIL** alone | border 1px ink 16.3:1 (unchosen 1px ink-3 5.27:1); weight 600 vs 400; text ink 13.99:1 on fill vs ink-2 6.85:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |
| light | search 390 | All: fill 227,225,223 vs ground 243,242,239 | 1.16 | 3 | **FAIL** alone | border 1px ink 16.3:1 (unchosen 1px ink-3 5.27:1); weight 600 vs 400; text ink 13.99:1 on fill vs ink-2 6.85:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |
| light | today 1440 | All: fill 227,225,223 vs ground 243,242,239 | 1.16 | 3 | **FAIL** alone | border 1px ink 16.3:1 (unchosen 1px ink-3 5.27:1); weight 600 vs 400; text ink 13.99:1 on fill vs ink-2 6.85:1; aria-pressed=true in group "Filter" | tokens.css:540-542, :30 (--outline) |

The flood (11% ink dark, 7% light, `--flood-reader` tokens.css:69, :89) is 1.26 / 1.15 against the ground by tokens, 1.25 / 1.16 sampled: low contrast on its own, as the review said. It is backed by: border colour `--ink` against `--ink-3` (16.63 vs 5.83 dark, 16.30 vs 5.27 light, so both pass 3:1 against the ground and differ in lightness), weight 600 against 400, text `--ink` against `--ink-2`, and `aria-pressed="true"` inside `role="group"` named "Filter" (ui.js:118, :123). Measured oddity: the border is specified 1.5 px (`--outline`, tokens.css:30) but Chromium renders 1 px at device scale 2 and 3 (row of pixels across the left edge: dsf 2 `227,238` then fill, dsf 3 `233,238,238`), so chosen and unchosen borders are the same width, told apart by colour only; Safari and Firefox may draw 1.5. Chosen "All" is 50.47 px wide at weight 600. Screenshots: `shots/m3-chips-*.png`.

## 4. The bar at 320 px, and at 390 px with text at 200%

"Root font 200%" is `html{font-size:200%}` at 390 px. "Browser zoom 200%" cannot be set from the page, so it is the equivalent viewport: 390 px at 200% is 195 css px wide, 320 px at 200% is 160. Three lenses (Reader, Cyber, Markets) as the page ships. Sideways scroll = `scrollWidth - clientWidth` of the document; clipping = share of a segment or label inside the track's visible box.

| theme | viewport | page | bar | nav and masthead | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|
| dark | 320 (320 css px) | today.html | page scroll 0 px; bar x12 w296 (93% of vw; margin 12/12); track 284/284; Reader w97 seg 100% label 100%; Cyber w91 seg 100% label 100%; Markets w97 seg 100% label 100%; lk overlap 0.0 px | nav rows 1, scroll 292/292, clipped 0; mast row 48 (content 48); wm x20-172 scope x184-300 | 0 px scroll, 0 clipped, 0 overlap | PASS | tokens.css:192, :221, :240-246, :297 |
| dark | 320 (320 css px) | record.html | page scroll 0 px; bar x12 w296 (93% of vw; margin 12/12); track 284/284; Reader w97 seg 100% label 100%; Cyber w91 seg 100% label 100%; Markets w97 seg 100% label 100%; lk overlap 0.0 px | nav rows -, scroll -, clipped -; mast row 48 (content 48); wm x20-172 menu x229-310 | 0 px scroll, 0 clipped, 0 overlap | PASS | tokens.css:192, :221, :240-246, :297 |
| dark | 390 root-font 200% (390 css px) | today.html | page scroll 0 px; bar x21 w348 (89% of vw; margin 21/21); track 336/336; Reader w112 seg 100% label 100%; Cyber w112 seg 100% label 100%; Markets w112 seg 100% label 100%; lk overlap 0.0 px | nav rows 1, scroll 368/368, clipped 0; mast row 48 (content 48); wm x20-172 scope x197-370 | 0 px scroll, 0 clipped, 0 overlap | PASS | tokens.css:192, :221, :240-246, :297 |
| dark | 390 root-font 200% (390 css px) | record.html | page scroll 0 px; bar x21 w348 (89% of vw; margin 21/21); track 336/336; Reader w112 seg 100% label 100%; Cyber w112 seg 100% label 100%; Markets w112 seg 100% label 100%; lk overlap 0.0 px | nav rows -, scroll -, clipped -; mast row 48 (content 48); wm x20-172 menu x299-380 | 0 px scroll, 0 clipped, 0 overlap | PASS | tokens.css:192, :221, :240-246, :297 |
| dark | 390 zoom 200% (195 css px) | today.html | page scroll 23 px; bar x12 w171 (88% of vw; margin 12/12); track 241/159 SCROLLS; Reader w80 seg 100% label 100%; Cyber w80 seg 99% label 100%; Markets w80 seg 0% label 0%; lk overlap 0.0 px | nav rows 1, scroll 269/167 SCROLLS, clipped 2; mast row 48 (content 62); wm x20-172 scope x184-184 | 0 px scroll, 0 clipped, 0 overlap | **FAIL** | tokens.css:192, :221, :240-246, :297 |
| dark | 390 zoom 200% (195 css px) | record.html | page scroll 69 px; bar x12 w171 (88% of vw; margin 12/12); track 241/159 SCROLLS; Reader w80 seg 100% label 100%; Cyber w80 seg 99% label 100%; Markets w80 seg 0% label 0%; lk overlap 0.0 px | nav rows -, scroll -, clipped -; mast row 48 (content 48); wm x20-172 menu x184-264 | 0 px scroll, 0 clipped, 0 overlap | **FAIL** | tokens.css:192, :221, :240-246, :297 |
| dark | 320 zoom 200% (160 css px) | today.html | page scroll 58 px; bar x12 w136 (85% of vw; margin 12/12); track 241/124 SCROLLS; Reader w80 seg 100% label 100%; Cyber w80 seg 55% label 18%; Markets w80 seg 0% label 0%; lk overlap 0.0 px | nav rows 1, scroll 269/132 SCROLLS, clipped 3; mast row 48 (content 62); wm x20-172 scope x184-184 | 0 px scroll, 0 clipped, 0 overlap | **FAIL** | tokens.css:192, :221, :240-246, :297 |
| dark | 320 zoom 200% (160 css px) | record.html | page scroll 104 px; bar x12 w136 (85% of vw; margin 12/12); track 241/124 SCROLLS; Reader w80 seg 100% label 100%; Cyber w80 seg 55% label 18%; Markets w80 seg 0% label 0%; lk overlap 0.0 px | nav rows -, scroll -, clipped -; mast row 48 (content 48); wm x20-172 menu x184-264 | 0 px scroll, 0 clipped, 0 overlap | **FAIL** | tokens.css:192, :221, :240-246, :297 |

Search and story at the same viewports show the same bar and nav numbers; story and record page-scroll at 195 css px is 69 px and at 160 css px 104 px (the Menu button, `tb mast-menu`, ends at x 264 on a 195 px screen). At 390 with root font 200% the layout is identical to 390 normal (px everywhere), so it passes only because nothing grows: text does not scale, which is itself the failure of WCAG 1.4.4 on a device that enlarges text by root font size.

A set of five lenses (Health and Policy added to the data, `m4b.cjs`): the track scrolls by design with the edge fade (`data-fade="r"`):

| theme | viewport | lenses | track | segments visible | pass/fail | CSS |
|---|---|---|---|---|---|---|
| dark | 320 | 5 | 400/284 | Reader 100, Cyber 100, Markets 100, Health 55, Policy 0 | scrolls by design (the fade marks it) | tokens.css:297, :244 |
| dark | 360 | 5 | 400/324 | Health 100, Policy 5 | same | tokens.css:297 |
| dark | 390 | 5 | 560/354 | Health 16, Policy 0 | same | tokens.css:297 (112 px segments) |

Kannada nav: five destinations scroll inside the row (they no longer wrap): hidden destinations 1 at 320 and 390, 2 at 320 with `stress=1` (scroll 354/292). Hindi, Urdu, English: none hidden at 320, 360, 390.

Fixed px widths involved (none is rem):

| what | value | file:line |
|---|---|---|
| lens segment width `--lk-w` | 112 px (80 px under 375 container width) | tokens.css:31; :244 |
| lens segment height `--lk-h`, bar padding, pane, fade edge | 46 px, 5 px, 22 px, 20 px | tokens.css:31 |
| segment minimum and padding | `min-width: var(--target)` 44 px; padding 0 12px 0 11px (0 8px under 375) | tokens.css:304-305; :245 |
| track columns | `grid-auto-columns: minmax(var(--lk-w), auto)` | tokens.css:297 |
| drop width and height | `--lk-w` x `--lk-h`; specular 6 x 2 at left 15, top 7 | tokens.css:319, :333 |
| row figure column `--ri-col` | 64 px; grid `var(--ri-col) minmax(0,1fr)` | tokens.css:32, :450 |
| record report time gutter | 52 px | tokens.css:465 |
| masthead row | `height: 48px` | tokens.css:192 |
| record top bar | `height: 48px` | tokens.css:221 |
| desktop masthead | `--mast-h-d: 88px`; docked bar `--bar-max-d: 404px` | tokens.css:26, :33, :258 |
| nav destination | padding 0 10px (0 4px under 375), column gap 2 px (0 under 375), margin-inline -10 px | tokens.css:193, :196, :200, :241-243 |
| target size | `--target: 44px` | tokens.css:30 |
| search field | `min-height: 48px`; `.qf` 64 / 76 px | tokens.css:545; search.css:12, :47 |
| sheet, toast | `min(100%, 520px)`; `max-width: 420px`; toast bottom `16px + --lk-h + 2 * --bar-pad + 12px` | tokens.css:570, :585-586 |
| type steps | 13, 15, 16, 19, 23, 28, 35, 44, 58, 120 px | tokens.css:15-16 |

Screenshots: `shots/m4-*`, `shots/m4-5lenses-*`.

## 5. Target sizes and gaps

Every visible `a[href]`, `button`, `input`, `[role=radio]` and tabbable region on Today (cover, sequence, end), record, story, search and the component sheet at 320, 390 and 1440 (dark), plus the Menu sheet open at 320 and 390. Size = border box of the element (a row link is stretched to its row by `a.open::after`, today.css:19).

| theme | viewport | element (smallest instance) | size px | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|
| dark | 390 | a.wm | 151.7 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.dest | 44.0 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.lk[radio] | 91.0 x 46.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.chip | 49.4 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.chip.chip-more | 66.1 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.tb.mast-menu | 69.0 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.tb | 83.3 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.tb | 82.1 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.btn | 99.6 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.btn | 84.5 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.open | 286.0 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.more-link | 196.4 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.linkish | 63.3 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.sh | 350.0 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.figure | 165.0 x 55.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a.sp-i | 101.9 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | button.sp-i | 66.1 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | input | 193.7 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | div.panel-body[region] | 348.0 x 340.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |
| dark | 390 | a | 44.0 x 44.0 | 44 x 44 | PASS | tokens.css:30, :182, :200, :222, :304, :522, :540 |

At 320 and 1440 the smallest instance of each is also 44 x 44 or larger (no element under 44 in either dimension at any of the three widths; `m5.json` `small` is empty). Menu sheet (7 interactive elements, 282 x 323 at 320, 352 x 323 at 390): all at least 44. Toast: not interactive (`<p role="status" aria-live="polite">`, `pointer-events: none`), 128.2 x 44 px, 10.0 px above the bar at 320 and 390 (bar top 494 / 770, toast bottom 484 / 760), tokens.css:585-586.

Pairs of adjacent targets closer than 8 px (edge to edge; the same pair at the other widths unless stated):

| theme | viewport | pair | gap px | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|
| dark | 320, 390, 1440 | lens segment ~ lens segment (Reader / Cyber / Markets) | 0 | 8 | **FAIL** | tokens.css:297 (no column-gap) |
| dark | 390, 1440 | destination ~ destination (Today / Stories ...) | 2 | 8 | **FAIL** | tokens.css:193 (`column-gap: 2px`) |
| dark | 320 | destination ~ destination | 0 | 8 | **FAIL** | tokens.css:241 (`column-gap: 0`); the text is 8 px apart through 4 px padding each side (:243) |
| dark | 320, 390, 1440 | wordmark ~ first destination | 2 (Today), 4 under Back/Menu | 8 | **FAIL** | tokens.css:182, :192 |
| dark | 320, 390, 1440 | Menu ~ Share, Back ~ Menu (record top bar) | 4 | 8 | **FAIL** | tokens.css:221-222 |
| dark | 320, 390, 1440 | footer links on wrapped lines (Help / Sources, ...) | 0 vertical (16 px horizontal) | 8 | **FAIL** | tokens.css:597 (`gap: 0 16px`) |
| dark | 320, 390 | story `sp-i` pair (70 days running / 27 outlets) | 0 | 8 | **FAIL** | story.css:16 |
| dark | 320 (story, search) | Follow button / row link ~ bar (at rest) | 2.2 / 1.7 | 8 | **FAIL** (the bar floats over content, see item 6) | tokens.css:236 |
| dark | 390 | chips (All / Politics ...), buttons in a `btn-row` | 8 | 8 | PASS | tokens.css:30, :538 |
| dark | 390 | toast ~ bar | 10.0 | 8 | PASS | tokens.css:585 |

Footnote: the component sheet (`components.html`) stacks many bars and footers, so its cross-component overlaps are layout of the sheet, not of the components, and are left out.

## 6. qa L4: the fixed bar over row targets at rest

Bar = `.dock .bar`, sticky 16 px above the foot of the column (tokens.css:236), 58 px tall (46 + 2 x 5 padding + 2 border). Row target = `.ri` (the whole row; today.css:18-19); link = `a.open`. At rest = scroll 0, first screen. Max over scroll = every 20 px. Dark theme.

| theme | viewport | page | covered at rest (first screen) | over the whole scroll | end of page | threshold | pass/fail | CSS |
|---|---|---|---|---|---|---|---|---|
| dark | 320 | today.html | rows: none; links: none | max 58 px of rows at scroll 240; a row centre is under the bar at 54 of 191 stops | end of page: bar rests in flow at top 297, last row bottom 233, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 320 | today.html&view=seq&i=3 | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 58 stops | end of page: bar rests in flow at top 297, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 320 | search.html | rows: none; links: link open:BJP and Shirom: 4 of 68 px; link open:Sonia Gandhi u: 20 of 68 px (centre) | max 58 px of rows at scroll 460; a row centre is under the bar at 24 of 105 stops | end of page: bar rests in flow at top 297, last row bottom 0, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 320 | story.html | rows: none; links: link btn:Follow: 4 of 44 px | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 185 stops | end of page: bar rests in flow at top 296, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 320 | record.html | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 536 stops | end of page: bar rests in flow at top 296, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 390 | today.html | rows: MPC Raises Repo Ra: 57 of 140 px; Walmart appoints R: 1 of 116 px; links: link open:MPC Raises Rep: 14 of 92 px | max 58 px of rows at scroll 0; a row centre is under the bar at 53 of 153 stops | end of page: bar rests in flow at top 572, last row bottom 508, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 390 | today.html&view=seq&i=3 | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 41 stops | end of page: bar rests in flow at top 572, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 390 | search.html | rows: none; links: link open:Duty to tell B: 33 of 68 px | max 58 px of rows at scroll 160; a row centre is under the bar at 22 of 83 stops | end of page: bar rests in flow at top 572, last row bottom 0, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 390 | story.html | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 159 stops | end of page: bar rests in flow at top 572, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 390 | record.html | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 452 stops | end of page: bar rests in flow at top 573, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 768 | today.html | rows: Cross-voting row: : 14 of 92 px; PUMA signs cricket: 44 of 92 px; links: link open:PUMA signs cri: 38 of 44 px (centre) | max 58 px of rows at scroll 0; a row centre is under the bar at 45 of 101 stops | end of page: bar rests in flow at top 815, last row bottom 751, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 768 | today.html&view=seq&i=3 | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 19 stops | end of page: bar rests in flow at top 815, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 768 | search.html | rows: ‘Will not contest : 58 of 147 px (centre); links: link open:‘Will not cont: 14 of 70 px | max 58 px of rows at scroll 0; a row centre is under the bar at 19 of 47 stops | end of page: bar rests in flow at top 816, last row bottom 0, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 768 | story.html | rows: none; links: link open:’یہ مودی کا وص: 43 of 52 px (centre) | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 117 stops | end of page: bar rests in flow at top 815, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | **FAIL** | tokens.css:236-237, :231 (page padding), :450 |
| dark | 768 | record.html | rows: none; links: none | max 0 px of rows at scroll 0; a row centre is under the bar at 0 of 310 stops | end of page: bar rests in flow at top 816, last row bottom -, last interactive (A:Terms) covered 0 px; page bottom padding 48px + dock margin 16px | 0 px covered at rest | PASS | tokens.css:236-237, :231 (page padding), :450 |
| dark | 1440 | today.html | dock `display:none` (bar is in the masthead) | - | - | PASS | tokens.css:259 |
| dark | 1440 | today.html&view=seq&i=3 | dock `display:none` (bar is in the masthead) | - | - | PASS | tokens.css:259 |
| dark | 1440 | search.html | dock `display:none` (bar is in the masthead) | - | - | PASS | tokens.css:259 |
| dark | 1440 | story.html | dock `display:none` (bar is in the masthead) | - | - | PASS | tokens.css:259 |
| dark | 1440 | record.html | dock `display:none` (bar is in the masthead) | - | - | PASS | tokens.css:259 |

Reading: at 390 the bar covers 57 px of the first row (41% of its 140 px) and 14 of 92 px of its headline link; the centre is clear. At 768 it covers the centre of a row link (38 of 44 px). At 1440 it is docked and covers nothing. The last row is reachable on every page: at the end of the page the bar sits in the flow with at least 64 px (48 px page padding + 16 px dock margin) between it and the last row, and 0 px of any link is covered (qa L3 still holds). Mid-page a row passes under the bar at 53 of 153 scroll stops at 390 (35%), always clearing within 58 px of scroll. Screenshots: `shots/m6-today-390-rest.png`, `shots/m6-today-320-rest.png`.

## 7. qa M10, L1, L2, L8 and review M4, L2

| finding | one line | reproduction | number | verdict | file:line |
|---|---|---|---|---|---|
| qa M10 | the lens bar is the late stop in the Tab order | real Tab presses from the page start until focus lands on `.lk` | 390 (dock): today 32 of 38, search 26 of 32, story 30 of 36, record 35 of 41; 1440 (masthead): today 8 of 41, search 8 of 38, story 8 of 50, record 8 of 45 | confirmed on a phone (6 stops from the end), not at 1440 (8th) | ui.js:481 (`.dock` after `main` and footer), tokens.css:236 |
| qa L1 | the phone nav wraps to two rows (88 px) in en at 320, kn at 360 and 390 | nav distinct row tops and height, 4 languages x stress x 320/360/390 | 24 of 24 cases: 1 row, 52 px; kn clips instead: hidden destinations 1 at 320 (scroll 332/292), 1 at 390 (397/368), 2 at 320 with stress (354/292) | refuted as a wrap (now `nowrap` plus scroll); replaced by clipping in kn | tokens.css:196 |
| qa L2 | the bar is full width, not the screen less 12 px; three lenses do not fit 308 px | bar width and track at 320, 360, 390 | bar 296 / 310 / 348 px = viewport 24 px; track 284/284 at 320 (Reader 97, Cyber 91, Markets 97 px = 285 incl. rounding), 100% of each label visible | refuted for three lenses (12 px margins hold, `--lk-w` 80 under 375); with five lenses the track scrolls (item 4) | tokens.css:237, :244 |
| qa L8 | `a[href="#"]` placeholders | count in DOM and visible; click one at scroll 600 | DOM / visible at 390: today 12/9, search 12/9, story 23/7, record 12/6; at 1440 story 23/20; click: scrollY 600 to 0, URL gains `#` | confirmed (9 per page visible on Today and search, 20 on story at 1440) | ui.js:22, :147, :415, :449, :459; ui-story.js:94 |
| review M4 | at 320 the bar cuts "Markets" and the nav wraps "You" | item 4 at 320 and 360, en, stress | bar 296 px, Markets 100% visible; nav 1 row, 292/292, `You` not hidden; at 360 with Kannada 332/332 | refuted for three lenses and en; holds for kn (1 to 2 hidden) and for five lenses (Health 55%, Policy 0%) | tokens.css:240-246 (the fix, 80 px segments) |
| review L2 | the drop's specular reads as a stray white dash at 390 | seat screenshot with and without `.seat::before`; the brightest changed pixel | dark: 145,145,144 against 31,29,27 without it = 5.33:1, half-max area 1.5 css px2, 6 x 2 px at left 15, top 7, opacity 0.7, rotated -16 degrees, 3 px above the pane (pane top 10.7 px); over #000 5.39:1, over #fff 3.14:1. Light: 1.05:1. Opacity 0.35: 2.36:1; 4 x 1.5 px at 0.35: 2.28:1 | confirmed in dark, refuted in light (invisible) | tokens.css:333 |

## 8. The lens bar's DOM semantics today

Markup: ui.js:232-244 (`UI.lensBar`). Accessibility tree (Playwright `ariaSnapshot`, `?lang=en`, 390):

```
- radiogroup "Read the day as":
  - radio "Reader" [checked]
  - radio "Cyber"
  - radio "Markets"
```

Locked (`locked: ['cyber']`, ui.js:241): `- radio "Cyber lens, free readings spent": Cyber` (an `aria-label` replaces the visible name; the label begins with the visible name, so label-in-name holds). Busy (`busy: 'markets'`): no change in the bar (`lensOf` sets `busy`, ui.js:183, but `lensBar` never reads it; `aria-busy` exists only on `UI.button`, ui.js:108). In Hindi (`?lang=hi`) the group is named "आज को इस तरह पढ़ें" and the radios stay "Reader", "Cyber", "Markets" (`<span lang="en" dir="ltr">`, ui.js:241; the review M3 finding).

| theme | viewport | what AT hears / state | value | threshold (DESIGN.md open item 5) | pass/fail | file:line |
|---|---|---|---|---|---|---|
| dark | 390 | role and name of the container | radiogroup, "Read the day as" (ui.js:56 string `readDayAs`) | a radio group named "Lens" | **differs**: a sentence-like name, translated, so arguably better; DESIGN says "Lens" | ui.js:237, :56 |
| dark | 390 | each radio named by its visible name | "Reader", "Cyber", "Markets", `lang="en"`, checked via `aria-checked` | named by the visible lens name | PASS (hi: stays English, review M3) | ui.js:240-241 |
| dark | 390 | shape hidden from AT | `svg.pane aria-hidden="true" focusable="false"`; `.seat aria-hidden="true"` | hidden | PASS | ui.js:195, :238 |
| dark | 390 | roving tabindex and keys | checked radio `tabindex=0`, others `-1`; ArrowRight moved focus and choice (checked `false,true,false`) | one Tab stop, arrows move | PASS | ui.js:240, :574 |
| dark | 390 | the choice announced | `.scope` is `role="status"`, one `span.on` visible, 2 others `aria-hidden`; after ArrowRight it reads "No Cyber reading today" | one message | PASS | ui.js:247-248, :558 |
| dark | 390 | locked state | label swap only: no `aria-disabled`, still focusable and checkable; the lock icon is `aria-hidden` | state exposed | partial | ui.js:241 |
| dark | 390 | busy state | not in the bar markup | `aria-busy` on the group or radio | **FAIL** | ui.js:183, :237 |
| dark | 390 | position in set | implicit "1 of 3" from the three `role=radio` siblings in one group; the group has an extra `div.track` wrapper (no role) | set size exposed | PASS in Chromium | ui.js:237 |

## After (phase 2a fixes, measured on the LIVE `docs/design/v3/directions/d/` pages)

Served from `docs/design/v3/directions` (`python3 -m http.server 8766`), same SwiftShader recipe (`BASE=http://127.0.0.1:8766/d/`, scale 2). Scripts: `m1-after.cjs`, `m2-after.cjs` (copies of m1/m2 writing `*-after.json`), `after.cjs` (scroll, bar form, the five, gaps, console, switching, Tab order; `after.json`), `glass-shots.cjs`. Screenshots: `shots/glass-before-*`, `shots/glass-after-*`, `shots/m1-after-*`, `shots/m2-after-*`, `shots/after-*`.

| item | before | after | threshold | pass/fail |
|---|---|---|---|---|
| 1 names on glass, worst pixel (alpha 0.82; slot 6 now the pill) | dark 3.31 (slot-6 chosen on #fff), light 3.53 (health chosen on #000) | dark 4.70 (slot-6 chosen on #fff; resting 5.89), light 4.61 (health chosen on #000; resting 5.77); on the other plate dark 8.77, light 6.98; all 32 pairs pass | 4.5 | PASS |
| 2c ring over the chosen drop, every slot, #000/#fff plates (two 1 px ground halos) | dark 1.41 to 2.46 | dark min 4.71, light min 8.42 (12 rows each); over page content 5.60 / 8.61; at 1440 over the photograph 6.01 / 9.65 | 3 | PASS |
| 2d skip link (outer halo `0 0 0 calc(--ring-offset + --ring + --ring-halo)` ground) | 1.99 / 2.38 | 16.63 / 16.16 | 3 | PASS |
| 2a nav ring over the photograph top | 8.97 / 11.12 | 6.68 / 8.56 (the halo now borders it; the 8 px gaps moved the destinations) | 3 | PASS |
| 2a row link at 1440, ring next to the row's own ink-3 meta glyphs | 2.85 / 3.09 (n/a) | 2.85 / 3.09: unchanged, the halo is painted under the next sibling's text | 3 | **not fixed** (see note) |
| 3 chip | chosen and unchosen both 1 px (1.5 specified) | chosen 2 px border, padding 15 px; unchosen 1 px, padding 16 px; both 50.47 x 44.00 at weight 600: no shift | - | PASS |
| 4 195 css px (390 at 200% zoom), five pages | page scroll 23 to 69 px; track 241/159; Markets 0% | page scroll 0 on all five; the bar is compact (one 95 x 46 control in a 107 px bar); nav 2 shown, 3 behind Menu, 0 cut; Urdu 0 | 0 | PASS |
| 4 root font 200% at 390, five pages | nothing grew (0 rem) | `--fs-*`, `--lk-w/h`, `--ri-col`, `--mast-h(-d)`, `--rep-gutter` in rem: body 32 px; the bar compact (141 x 92 control); nav 2 shown, 3 behind Menu; page scroll 0 | 0 | PASS |
| 4/6 320 with five lenses | track 400/284, Policy 0% | compact (95 x 46), scroll 0; also compact at 390 and at 1440 (docked bar 404 px) with five | 0 | PASS |
| 4 320 / 390 / 768 / 1440, three lenses | - | full bar, track 277/277 at 320, 336/336 above; page scroll 0; no console error on any of the five pages at any width | - | PASS |
| 5 gaps between separate targets (masthead, top bar, footer) | 0 to 4 px | least 8.0 px in all 77 page/viewport/language cases (destinations 8; wordmark to the five 8; Menu to Back 8 at 195, 12 in one row; wrapped footer links 8) | 8 | PASS |
| 7 the five in kn/hi/ur at 195, 320, 360, 390, with and without stress | kn: 1 to 2 hidden by scroll | kn 3 shown + Menu at 320 to 390; 2 + Menu at 195; en with stress 3 + Menu at 320; hi, ur: all 5; 0 cut, 1 row, page scroll 0 | 0 cut | PASS |
| 8 Tab order at 390 | the bar 26th to 35th stop | today and search: skip, wordmark, the five, then the bar; record, story, sequence: skip, wordmark, Menu, Back, Share, then the bar. Visually the dock still sits at the foot (sticky at 770 of 844; after main and its foot, before the footer) | - | PASS |
| 9 `a[href="#"]` | scroll 600 to 0 | scroll 400 to 400 | - | PASS |
| switching | - | click Reader to Cyber; ArrowRight to Markets (focus follows); Home to Reader; compact: tap opens `#lenses`, tap Health chooses and closes (focus back on the control, label "Health"), Enter reopens, ArrowDown chooses Policy, Escape closes | - | PASS |

Note on 2a row link: the ring is on `a.open`, whose 10 px padding and -10 px margin make its box touch the row's meta line; the ground halo is a box shadow, painted under that later text. Raising the link above it (position + z-index) would cover the meta glyphs with ground and shrink the stretched row target while focused, so it is left as measured.

Checks: `node docs/design/v3/tokens-check.mjs` exit 0 (drift 0, unclaimed 0, failing 0); the new rows: names on glass over #000/#fff (16 rows), ring on raised, raised-2, glass-solid, glass over #000/#fff; and a floor `GLASS_MIN_ALPHA = 0.82`. Mutation: setting the dark glass back to 0.72 fails 4 rows (the alpha floor, resting on #fff 4.25, policy 3.90, slot-6 3.75).

## Fix round (2026-12-11)

Renderer note: `--use-gl=swiftshader` drops any backdrop-filter containing blur (the whole filter); every number below
uses `--use-angle=swiftshader --enable-unsafe-swiftshader`, which renders it.

| item | measure | result |
|---|---|---|
| H1 glass | fill 0.72 + backdrop tone (dark brightness(0.55), light contrast(0.4) brightness(1.6)); pixel worst over #000/#fff, every slot, chosen + resting | dark 5.31 (slot-6 chosen on #fff), light 5.05 (health chosen on #000); other plate worst dark #000 8.95, light #fff 7.03 (were 4.70 / 4.61 at 0.82). Model worst dark 6.09, light 5.46. ACCEPTED |
| check floor | names on glass over #000/#fff need 5.3 in the model (4.5 + 0.8 rim) | 16 rows pass; GLASS_MIN_ALPHA removed |
| row ring | `.ri:has(a.open:focus-visible)`, worst pixel in the bands beside the ring, 1440 | search 12.82 dark / 12.68 light; today 16.40 / 15.87 (>= 3) |
| C1 lead | ring on the lead headline, light and dark 390 | visible, no stray square |
| focus under bar | Tab through today/search/story/record 390, today 320, 1440 | 0 stops with ring or halo under the bar |
| H2 nav | Kannada 320/360/390 | Today, Stories, Search, You, Menu; stress=1 en 320 Menu shows "9+", name "Menu, Following, 12 stories moved" |
| H3 compact | five lenses at 320 | control 284 of 296 px, no drop, "Lens Reader"; sheet rows plain; ArrowDown+Enter and Space choose and close, focus back on control; locked shows "Locked", description "Free readings spent" |
| H4 shapes | 12 px, 1x and 2x, both themes | portrait and landscape rects distinct from square and each other by aspect; at 1x the landscape reads close to a dash |
| G chips | ring on a chip; "{n} more" | ring unclipped; focus on first revealed chip |
| I share | ok / failure | "Link copied" status in place; failure line role=alert; cleared on next click |
| sweep | five pages x 320/390/768/1440 x dark/light + Kannada/Urdu 390 | 0 console errors, 0 sideways scroll |
| check | `node docs/design/v3/tokens-check.mjs` | exit 0: 284 tokens, 242 claimed, drift 0, unclaimed 0, failing 0 |
| mutations | halo colour transparent; ring-halo 0; dark tone off; slot-6 back to capsule radius | each exit 1 (tone off: 5 rows, slot-6 3.75); each undone by exact inverse edit, exit 0 |

Halo kept as a zero-blur box-shadow spread in the ground (a pseudo-element version collides with D's existing ::before/::after).
