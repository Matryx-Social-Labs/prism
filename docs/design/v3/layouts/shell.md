# The shell: size classes, tracks and margins

Design System v3, direction D, phase 3a (T-082; rulings P1 to P12 and R1 to R9, 2026-12-14). The built pages are the
truth: `docs/design/v3/directions/d/` with `d/layout.css` linked last on every page, and the tokens in
[`design/tokens.v3.json`](../../../../design/tokens.v3.json) under `component.shell`. Measurements are in
[`../measurements/phase-3a.md`](../measurements/phase-3a.md). What each kind of page does with the tracks is in
[`templates.md`](templates.md).

## Purpose

The shell is the frame every page sits in: the page's side margin, the masthead with the wordmark and the five
destinations, the lens bar's place, and the fixed tracks the content uses. Its job is to keep the reading measure and
the navigation the same thing at every width, so a reader who learned the phone knows the tablet and the desktop.
Extra width buys margin, the evidence beside a record, a page's own list, or nothing. It never buys longer lines.

## The five size classes

Width alone decides the class (spec 05: height is not consulted, so a phone held sideways is medium).

| class | width | what it is |
|---|---|---|
| compact | under 600 | a phone. Under 375 the five sit closer and the bar's segments narrow (the old "compact-narrow" is now a step inside compact) |
| medium | 600 to 1023 | a tablet upright, a phone on its side, or a narrow desktop window |
| expanded | 1024 to 1279 | a tablet on its side or a small laptop: the desktop masthead, the bar docked, the list rail |
| large | 1280 to 1535 | a laptop or desktop window: adds the detail pane where a page fills it; the scope takes one line |
| xlarge | from 1536 | a large desktop screen: everything as large, and the shell stops growing at 1600 |

The edges are `component.shell.breakpoint.medium` (600), `.expanded` (1024), `.large` (1280) and `.xlarge` (1536).
Expanded and large are d/'s 1024 and 1280 unchanged (P1); phase 3a added 600 and 1536. Specs written before 3a say
"expanded-wide" for what is now large and xlarge.

### Why the breakpoints sit on `@container page`

- Every layout rule queries the `page` container, not the window. A page drawn inside the components sheet or a
  frame lays out by its own width, so one rule serves the page and the sheet.
- A custom property cannot sit in a query, so the breakpoints have no CSS variable. They live in the JSON only, marked
  `$extensions.prism.query`, and `tokens-check.mjs` skips a token so marked (it exits 0: drift 0, unclaimed 0).
- **Two things stay on `@media`:** the centred modal sheet from 1024 (it is in the top layer, outside the page
  container), and the height test for a short screen, `@media (max-height: 479px)`. The xlarge cap's padding also
  sits on `@media (min-width: 1536px)`, because it is set on `.shell`, which is the `page` container itself and
  cannot query its own width.
- **One edge is in rem:** `component.shell.breakpoint.two-track`, 47.5rem (760 px at 16 px text). It moves with the
  reader's text size, so at 200% text the medium pages keep one column.

## Fixed tracks

There is no 12-column grid. A page is built from these tracks and nothing else.

| track | token | value | what it carries |
|---|---|---|---|
| margin | `component.shell.gutter` · `margin-medium` · `page-x` | 20 · 40 · 72 | the ground. A photograph may bleed across it to the screen's edge; never a control, a line or a label |
| column | `component.shell.column` | 680 | the record being read: headline, whose, count, brief, quotes, the story's timeline. Prose never runs wider (DESIGN.md Reading measure) |
| search column | `component.shell.search-column` | 760 | search's field and results, from 1024 |
| cover text | `component.cover.text-width` | 620 | the text of Today's cover from 1024 |
| rail | `component.shell.rail` | 264 | the page's own list ("Stories that run for days"), at the start side, from 1024. Also the least width of a record's ledger at medium. "Rail" alone always means this list rail (P3) |
| detail | `component.shell.detail` | 400 | evidence about what the column holds, from 1280, where a page fills it (search's pane) |
| day gutter | `component.timeline.day-gutter` | 136 | a story's days beside the timeline line, from two-track |
| cap | `component.shell.max-width` | 1600 | the shell's greatest width, from xlarge |

## Margins and tracks per class

| class | margin | column and tracks | masthead | lens bar |
|---|---|---|---|---|
| compact | `gutter` 20 | one column, `w − 40` | `masthead-height` (48) least; two rows on a page that lists the day; the wordmark and Menu on a page that shows one thing, then the top bar | floats at the foot, at most the screen less 12 a side |
| medium | `margin-medium` 40 | one column, `min(680, w − 80)`; centred on search, `/you`, `/plus` and `/account`. From 47.5rem: the record's reading beside its ledger at 1.6 : 1 (ledger at least `rail`), a story's now and then at 7 : 5 with the day gutter, Today's photograph beside the lead | one row, `masthead-height-medium` (3.5rem, 56 px) least: the wordmark, the day or scope, the five as words; no Menu. The five take a line of their own when they do not fit | 480 px high or more: floats at the foot. Under 480 high: the compact form at the end of the masthead row, in the flow |
| expanded | `page-x` 72 | column 680 (cover text 620, search 760); a record 1.6 : 1; the rail 264 where a page has a list of its own | `masthead-height-desktop` (88): the wordmark with the day or scope, the five, the bar | docked at the masthead's end, at most `component.bar.max-width-desktop` (404); the compact form by fit |
| large | 72 | as expanded; the detail pane 400 where a page fills it; Today in two parts | 88; the scope on one line | as expanded |
| xlarge | `max(72, (w − 1600) / 2 + 72)` | as large, inside the 1600 cap; a photograph still reaches the screen's edge | 88, inside the cap | as expanded |

Medium's column formula and margin are the critic's table with the 40 margin (R9). At xlarge the margin has no token:
it is the formula on `component.shell.max-width` and `page-x`. From 1536 to 1599 the cap is inert and the page is
exactly large; the cap bites from 1600.

## The shell at each class

### Compact (under 600)

Unchanged by phase 3a. A page that lists the day (Today's cover and End, search) has the wordmark and the day or the
lens's scope on the first row and the five on the second; destinations that do not fit at their target and gap move
behind **Menu**, and any that fits is shown. A page that shows one thing (a record, a story, one happening of the
edition) has the wordmark and Menu, then the top bar: the way back named for where it goes, `{k} of {n}`, Share.
The lens bar floats at the foot over the content.

### Medium (600 to 1023)

- **Masthead: one row on every page (R1).** The wordmark, the day or the scope beside it as on the phone (it wraps
  before anything else), and the five as words at the row's end. No Menu at medium, on any page: a record or a story
  carries the five as a page that lists the day does (spec 05 rule 4), and keeps the top bar under the masthead.
- **The five move whole.** When they do not fit beside the wordmark they take a line of their own (English and
  Kannada at 600; at 768 with 200% text). Fit decides, by flex wrap, never a breakpoint.
- **No navigation rail** (R1): it costs the column and adds icons. **No two-row desktop masthead squeezed into
  600** (R1). **No bottom tab bar** on the web (P11).
- **The lens bar (R2).** On a screen 480 px high or more it floats at the foot, as on the phone (at 768 × 1024 the
  dock is 348 wide). Under 480 px high it leaves the foot and sits in its compact form at the end of the masthead row,
  in the flow; nothing is pinned.
- **Margin:** 40 on every page, and the top bar's controls stand on it.
- Nothing in the masthead is pinned at any height; it scrolls with the page.

### Expanded, large and xlarge (from 1024)

From 1024 up nothing in d/ changed in phase 3a except the 1600 cap (R6). One 88 px masthead holds the wordmark with
the day or scope beside it, the five, and the bar docked at the end, at most 404 wide. A lens set that does not fit
the docked bar takes the compact form by fit; six lenses take it at 1024, 1280 and 1440 (R6, P6). The masthead does
not give the bar more room. The list rail (264) appears where a page has a list of its own; from 1280 the detail pane
(400) where a page fills it.

### What pins, and the limits

- At most two pinned bars, together at most 128 px of a 360 × 640 screen (DESIGN.md Density).
- **Nothing is pinned on a screen under 480 px high** (R2), at any width. At medium the bar moves into the masthead
  row; on a phone under 480 high it sits in the flow at the page's foot.
- **A sticky side track is not "pinned"** unless it covers content (P4): the story's rail at 264 sits in its own track
  and may stay sticky.
- Measured after the build: the largest pinned sum on any page at any width was 104 px; at medium 58 (the floating
  bar); at 844 × 390, 0.

## The xlarge cap

- From 1536 the shell holds `component.shell.max-width` (1600), centred; past 1600 only the margins grow. Nothing new
  fills the sides (P7): no second column, no rail that was not there at large, no decoration.
- **Only a photograph crosses the cap** (R7). Today's cover photograph, the record's photograph and search's pane
  photograph reach the screen's edge; their credit and every line of text stay inside the cap. A photograph cut at the
  cap would end in a hard edge on the black and read as a card.
- A classic scrollbar would make the bleed one half-scrollbar too wide, so the shell clips sideways overflow
  (`overflow-x: clip`); the page never scrolls sideways.

## The phone on its side

A phone held sideways (844 × 390 in the measurements) is medium by width and short by height:

- the masthead is one row with the compact lens bar at its end (measured 58 high), and nothing is pinned;
- Today's photograph sits beside the lead, never above it (the width is past 47.5rem);
- a record and a story take their two tracks (past 47.5rem);
- a sheet rises from the foot (the centred sheet is from 1024 wide).

## Right to left

Every side is a logical property (`inline-start`, `inline-end`), so an Urdu page mirrors whole: the five sit at the
row's left end, a photograph bleeds to the left edge, a record's ledger is on the left, the rail on the right. Every
side track keeps the page margin at the screen's edge in both directions. A mask that is a physical gradient has its
right-to-left twin beside it: `component.cover.dissolve-desktop-rtl` is new in 3a for the medium cover. Measured at
768: Urdu mirrors, Hindi is unchanged.

## 200% text

- Rows use `min-height` and sizes are rem, so 200% text grows the masthead and rows; at 768 the medium masthead grows
  to 146 high and the five take their own line.
- The two-track edge is in rem, so at 200% text every medium page keeps one column, and Today keeps the phone cover.
- The px breakpoints do not move with text: a 768 window at 200% text is still medium.
- At 320 with 200% text: no page scrolls sideways (the components sheet does, 42 px, in the baseline too), and two
  targets under 44 remain on search in Urdu, both in the baseline.

## References

File: `~/prism-program/design-refs/layouts/shell.md` (6 mobile, 8 desktop; `coverage.md` row `shell`, 6/8).
**The tablet tier is not from Mobbin**: Mobbin has no tablet screens. The researcher described Material 3's adaptive
navigation and iPadOS 18 from memory; those rows are not counted. The refs file proposes a navigation rail with words
for 600 to 1023; ruling R1 rejected it after the comps.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | Bloomberg | https://mobbin.com/screens/96bc363a-7b0f-4a05-a3cd-8e3da931375a | a word always present for each destination | the icon over it |
| mobile | The New York Times | https://mobbin.com/screens/e79318d6-21b3-4100-89ea-66eb54b788dd | destinations in words | the underline on the current one |
| mobile | FotMob | https://mobbin.com/screens/c2817d7c-11ef-423e-9e99-43220bfcb644 | Following as a place among five | the coloured header ground |
| desktop | The New York Times (article) | https://mobbin.com/screens/9239f156-16b4-4dc7-acb2-91215afcbe68 | one column; the margins left empty | the toolbar |
| desktop | Voicenotes | https://mobbin.com/screens/622a1687-d956-490e-8066-6ed1587c2ba9 | at a very wide window nothing fills the sides | the subscribe pill |
| desktop | Threads | https://mobbin.com/screens/870f7eae-bc5b-47e4-8aa1-c24e3764fbd4 | content capped to one width, the rest empty | the floating plus |
| desktop | Uxcel (article) | https://mobbin.com/screens/14786aaf-e5c6-4706-bf93-28951c72718f | the side card is the first thing to drop when narrow | the upgrade and badges |
| desktop | Matter | https://mobbin.com/screens/ec7d4ed6-bee0-474b-8efa-0391295af579 | a quiet labelled rail beside the reading | the excerpts |
| desktop | Substack (article) | https://mobbin.com/screens/748e369a-1f0e-444f-a010-dd66dafd23bb | the column centred on the page | the icon-only rail |

## Right and wrong uses

Right:
- A 768 window: the wordmark, the day and the five in one 56 px row on a 40 margin, the bar floating at the foot.
- A phone on its side: the same row with the compact bar at its end, nothing pinned.
- A 1920 screen: the page laid out as at 1600, centred, the cover photograph running to the screen's edge.
- An Urdu page at medium: the five at the left end of the row, the photograph bleeding left.

Wrong:
- A navigation rail, icons or Menu at medium.
- A second column of prose, a related-reading rail or anything new added past 1600 to fill the sides.
- Text, a credit or a control crossing the cap.
- A sticky masthead or a floating bar on a screen under 480 px high.
- A breakpoint that changes the five or the bar where fit should decide.

## For the mobile app

- **Size classes.** iOS gives a horizontal size class, not a width: an iPad full screen is regular, a narrow Split View
  or Slide Over window is compact. Material's window size classes (from the refs file, from memory: compact under
  600 dp, medium 600 to 839, expanded from 840) do not match the web's 1024. Open: which native class takes the
  medium form, and whether a foldable unfolded is medium or expanded, is the app lane's (T-083).
- **Tab bar or sidebar.** The web has no bottom tab bar. The app's form of the five (a system tab bar beside the lens
  bar, iPadOS's tab bar that becomes a sidebar, or the web's masthead) is open (`components/navigation.md` Open); a
  tab bar is a second pinned bar under the 128 px limit.
- **Safe areas.** Margins are added to the safe-area insets, never replace them: the floating bar stands above the
  home indicator, and a photograph bleeds under the status bar and the sensor housing only where the platform allows
  content there. A phone on its side has side insets; the 40 margin sits inside them.
- **The cap** has no native equivalent: an iPad is narrower than 1600 points. A Mac or a large Android window keeps the
  column at 680 and leaves the rest empty.
- **Re-measure on a device:** the medium row with Kannada's five at the largest Dynamic Type; the bar's place on an
  iPad in Split View at each width; the phone on its side with the side insets; the photograph's bleed under the
  status bar; 44 pt and 48 dp targets with their gaps.

## Open

- **For T-083:** spec 05 still allows `9+` on Following ("as a number (`9+` above nine)"); v3's navigation.md forbids
  it and wins (P9). Spec 05 is not edited in phase 3a.
- **For the founder (R4):** at tablet width, does a record show "Who reported it" beside the reading from 760 (built,
  the brief at about 45 characters a line at 768), or keep one column at the full measure with a link?
- Margin tokens per class: the plan named `component.shell.margin-{compact..xlarge}`; the build added only
  `margin-medium`. Compact uses `gutter`, expanded and large `page-x`, xlarge a formula.
- Whether the five can wrap inside their own line at 600 with 200% text: layout.css allows it; not measured.
- The first headline's position at 768 × 1024 and 844 × 390 against the 40% rule: not in the 3a sweep.
- The record's photograph at medium dissolves through `--mask-cover-d` left to right but `--mask-band-d-rtl` right to
  left (`layout.css`): not a mirrored pair. Intended or not is not recorded.
- Today's photograph at 200% text keeps the phone cover with the band on top; the critic asked for it to be removed
  (critique fix 9). Not built, not ruled.
