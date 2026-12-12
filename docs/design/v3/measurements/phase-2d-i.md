# T-082 phase 2d-i: measurements of the settings row, the language picker and the notification explanation

> Copied into the repo on 2026-12-12 from the build's hand-over (`.context/t082-2d1/for-docs.md`, "Measured") and
> the critic's measured notes (`critique.md`, "m:"). Figures are restated, not measured again here. Scripts and
> screenshots are kept outside the repo (`.context/t082-2d1/shots-build/`, 18 frames). "Before" is the page as first
> built; "after" is the page after the build's own fixes.

## Method

The gstack browse daemon (Chromium) on `docs/design/v3/directions/d/you.html` (its three flows `?f=you|step|offer`
and their states) and `components-2d.html`. Widths 320, 390, 768, 1024 and 1440; 320 with 200% text
(`html { font-size: 200% }`, `?text=200`); dark and light; English, Hindi, Kannada and Urdu (right to left). Rules
used, as phase 2c: a target 44 × 44; 8 px between separate targets; text 4.5:1; a control's edge 3:1; a focus ring
not clipped by an ancestor; reflow at 320 and at 200% text; DESIGN.md Density's 128 px for pinned bars. Contrast is
the least text pair found on the pages. `node docs/design/v3/tokens-check.mjs` after the build: exit 0, drift 0,
unclaimed 0, failing ratios 0; DESIGN.md's contrast table was not regenerated (the check did not ask).

## Results

| # | check | what was read (the hand-over names the tool and the sweep, not its scripts) | before | after |
|---|---|---|---|---|
| 1 | sideways scroll, `you.html` | page `scrollWidth` less the viewport, every width and 320 at 200% | 0 | 0 |
| 2 | sideways scroll, the board at 320 / 390 / 1440 | the same on `components-2d.html` | 1148 / 1078 / 28 px (the iframes widened their flex item) | 0 |
| 3 | gap between targets in a task sheet | a row scrolled to the body's edge against `Save` | 4 px | 8 px (`.panel-acts` padding-top `primitive.space.2`; 24 px at the end of the scroll) |
| 4 | gap between specimens side by side on the board | the rows' bleed | 4 px | 20 px |
| 5 | targets under 44 px | every control in `main`, the sheets and the board | 0 | 0 |
| 6 | the step's heading at 320 / 200% | where `Your languages` breaks | bare (`language` / `s`) | hyphenated (`lan-` / `guages`) |
| 7 | the step's foot height, 320 / 390 / 1024 | `.ob-acts` `offsetHeight`, pinned | 121 / 69 / 44 px | the same |
| 8 | the step's foot at 320 / 200% | the same | 157 px, pinned | unpinned (`.ob-acts--flow`): it ends the list |
| 9 | `Continue` at 1440 × 900 | the main action's bottom edge from the top | 333 px | the same |
| 10 | least text contrast, dark / light | text against what is under it | 5.83 / 5.27 (the board's notes 4.51 in light) | the same |
| 11 | least control edge | a control's boundary against its surroundings | 5.01 (a field in error) | the same |
| 12 | Urdu names' leading (the step, the sheet, the value line) | computed `line-height` over `font-size` | 1.90 | the same |
| 13 | focus rings missing or clipped by an ancestor | Tab through every page and sheet | 0 | 0 |
| 14 | console errors | every load | 0 | 0 |

Row 10's 5.83 / 5.27 is `ink-3` on `ground` (DESIGN.md's contrast table). The board's 4.51 is its own notes, not the
product.

## Before the build: the three comps (critique.md)

| figure | measured |
|---|---|
| Urdu `اردو` leading on the step and `/you` value; Urdu second names | 1.30; 1.40 (comps A and B), against DESIGN.md's 1.9 |
| the pinned foot at 320 × 640 with 200% text | 157 to 161 px in all three comps |
| the actions bar at 320 × 640, 200% text (comps B, C) | 332 px wide: 12 px of sideways scroll |
| the desktop step's `Continue` (comp C) | at y = 993 on a 900 px screen |
| comp C's phone foot at 360 × 640 | 69 px |

The build answers each: Urdu 1.90 (row 12), the foot unpinned past 128 (row 8), 0 sideways (row 1), `Continue` at
333 px (row 9).

## Names and flows checked

- Accessible names: `Change Subjects`, `Change Read the news in` (with the space; comp A's was `…inEnglish`); the
  switches `The daily edition`, `Stories you follow`, `Alerts for {story}` (the prefix visually hidden); the selects
  by their row's label (`State`, `Profession`, `Read Prism in`, `Time`).
- Keyboard order follows the page.
- Flows run: `Turn on` granted → `Alerts are on.` and focus on Follow; `perm=denied` → the blocked swap, focus on the
  new title, `Use email instead` → `Get told by email`; `Try again` → the group redrawn, focus on its heading.

## Tokens added

`component.settings.row` = `{primitive.space.3}` (12 px, `--settings-row`); `component.settings.group` =
`{primitive.space.7}` (40 px, `--settings-group`). No new Urdu leading: `primitive.lineHeight.urdu` (1.9) is reused.
Two 2c rules changed in `tokens.css`: `.ch-l` and `.ch-s` take the script's leading (`var(--lh-b, …)`), and
`.panel-acts` padding-top went from 4 px to `primitive.space.2` (row 3).

## Not measured

Medium widths are measured for overflow only, not designed (R10). Text metrics with the 1.4.12 spacing values, the
moment a status or alert fills, and the step's and sheet's busy, error and loading states: gallery, phase 4a. A real
device: [`../pages/settings.md`](../pages/settings.md), "For the mobile app".
