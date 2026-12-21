# Story row

## Purpose

A story row is one happening in a list: the edition's items after the lead, the End's recap, the chart of
everything reported today, search's reports. It shows how many outlets carried the happening, the headline, whose
headline it is and one line of facts, and the whole row opens that happening. It looks count-first, because the
count is the claim a reader scans down a list for, but it reads headline-first, because the headline is what a
reader needs to hear first. A row is one target, it never scrolls sideways, and rows of one list line up on one
count column so no figure ever touches a headline.

## References

File: `~/prism-program/design-refs/components/story-row.md` (6 mobile, 6 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Particle News | the outlet count as the first thing printed on the row | the square thumbnail |
| mobile | Apple News | age and outlet on one meta line under the headline | the menu actions |
| mobile | Perplexity (finance) | the row without a photograph scans as well as one with | the full date stamp, long in Indian scripts |
| mobile | Google News | outlet, headline, age, in that order | the Picks card |
| mobile | Yahoo News | nothing beyond the meta line's place | "reads" (popularity; Prism counts outlets), the photograph |
| desktop | Perplexity | the count of sources printed on every story | the outlet strip on the row (it belongs to the record) |
| desktop | Threads (Trending now) | the count on the meta line, not in a badge | the post count and the summary label |
| desktop | The New York Times | hairlines between rows as the only separator | the byline and dek |
| desktop | Binance Square | a leading column that holds one fact for every row | time as that column (here it holds the count) |

**Phone and desktop.** The row is the same on both: the count column at the row's start, the headline beside it,
no photograph and no dek. On a phone the rows run full width under the cover; from 1280 the edition's rows sit
beside the lead in the right part of the cover and the chart's rows run in two columns. A fine pointer adds the
headline's underline on hover; a phone has none.

## Anatomy

DOM order (D's `ui.js`, `UI.row`): `li.ri.row` > `div` (`a.open` > `h2|h3.row-h`, `p.whose`, `div.ri-m`, `p.state`,
`span.read`) > `span.ri-c[role=img]` (`span.ri-n[dir=ltr]`, `span.ri-u`). The grid draws `.ri-c` in column 1. A
one-outlet row has no `span.ri-c` at all.

| part | token |
|---|---|
| row | top padding `primitive.space.4`, bottom 6 px (no token, Open); no fill, no card |
| count column | `component.row.figure-column` minimum; the list's grid column is as wide as its widest figure plus the figure gap |
| figure gap | `primitive.space.3` (`.ri-n` `margin-inline-end`) |
| figure | `component.row.figure-size` (`semantic.role.row-n`), `primitive.fontFamily.record`, `primitive.fontWeight.light`, leading 0.9; `semantic.{theme}.ink`; grouped digits |
| unit "outlets" | `semantic.role.meta`, `primitive.fontFamily.text`, `semantic.{theme}.ink-3`; wraps inside the column |
| headline | `semantic.role.row`, record 500, leading 1.26; another script step `3` at `primitive.lineHeight.indic-row`; Urdu `primitive.lineHeight.urdu-head`, weight 400 |
| whose headline | `semantic.role.meta`, `ink-3`, `primitive.space.1` above |
| facts line (`.ri-m`) | `semantic.role.meta`, `ink-3`: `{l} languages` · the latest time in `semantic.role.mono`; see [`count-and-meta.md`](count-and-meta.md) |
| lens mark | `.lreads > .lread`: the lens's pane at `component.pane.size-small` and `{Lens} reading`, weight `.strong`, in the lens hue, at the facts line's end |
| one source | `p.state` "One source so far", text 600 at `semantic.role.small`, `ink`, with its ring mark (`primitive.stroke.outline`), in column 2 under the facts; the count column stays empty |
| read mark | `span.read`: the check icon and "Read", `semantic.role.meta`, `ink-2` |
| target | `a.open::after` stretched over the `li`; the link is at least `primitive.size.target` (padding taken back by a negative margin) |
| separator | none between rows: every list of rows shares a count column, which draws the row's start (DESIGN.md Lines); a hairline (`primitive.stroke.hairline`, `semantic.{theme}.hair`) stands above the edition's list only |

## Variants

- **Edition row** (`ol.rest`, rows 2 to n; and the End's recap `ol.rest.td-recap`, rows 1 to n): headline `h2`,
  links to the item in the sequence; carries "Read" once opened in this visit.
- **Chart row** (`ul.rows` under "Everything reported today"): headline `h3`, links to the record; filtered by the
  subject chips. From 1280 the chart runs in two columns and each row sizes its own count column (same formula).
- **Search's report row** (`ol.rf-l`): headline `h3`, no hairline between rows (phase-2b §9: border 0 on all 8);
  at 1280 a chosen result fills the detail pane (Selected below).
- **Under a lens**: the figure takes the lens hue and "{Lens} reading" appears on a row the chosen lens reads. A
  row it does not read stays in Reader form. Nothing reorders, filters or hides (DESIGN.md Lens behaviour).
- **One source** (k = 1): the count gives way to the words. No figure, no "outlet" and no count label: "One
  source so far" with its ring mark, once, under the facts; the count column stays empty, so the headline keeps
  the list's start (DESIGN.md Numbers).

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`story-row`: Today's rows; the first row's count is the live coverage count, [`coverage-indicator.md`](coverage-indicator.md)).
A row has no surface of its own: its press is a tone with no scale, instant, held at least `--t-press-min`. Reduced
motion: every duration 0, so the Read mark and the selected row appear at once.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the `story-row` block; D's Today, chart, End recap and search |
| hover | gated to `(hover: hover) and (pointer: fine)`: the headline underlines (`--underline`, offset `--underline-offset`, `currentColor`); nothing else changes | [hover](../interaction/prototype.html?pin=story-row:hover) |
| pressed | the ink tone at `--flood-row` over the whole row, instant, no scale, held at least `--t-press-min` (decision 127); the platform's tap flash is off | [pressed](../interaction/prototype.html?pin=story-row:pressed) |
| focus | the `--ring` ink ring, offset `--ring-offset`, corners `--r-ring`, with its `--ring-halo` ground halo, round the row, not the link (`.ri:has(a.open:focus-visible)`) | [focus](../interaction/prototype.html?pin=story-row:focus) |
| disabled | does not apply: no reading component is ever disabled (README 20); a row that cannot open is left out (DESIGN.md Numbers) | |
| busy | does not apply: rows arrive with their list; while it loads the list is the skeleton ([`skeleton.md`](skeleton.md)) | |
| selected | search with the pane on (from 1280) only: `--flood-hover` over the row and the `--rule` ink edge at its inline start (mirrored in Urdu; DESIGN.md Lines; ink on ground 16.63 · 16.30); `aria-current="true"` on the row's link, never on the `li` | [selected](../interaction/prototype.html?pin=story-row:selected) |
| done | a row opened in this visit: the check and "Read" print on it (`--t-fade`) and stay for the visit | [done](../interaction/prototype.html?pin=story-row:done) |
| empty | a list with no rows draws no rows: Today prints "No edition today." and no edition list | D's `?state=empty` |
| error | does not apply — on its own: the row fails with its list; a failed load draws no rows, only its error line and Try again ([`empty-and-error.md`](empty-and-error.md)) | D's `?state=error` |

Arrive and leave do not apply: a row sits in the page. The lens mark is not a state of the row's box; it is words on
it.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 the smallest row measured 280 × 140 (phase-2b §2) |
| compact | full width inside `component.shell.gutter`; smallest row 350 × 116 at 390 |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) (728 × 92 at 768) |
| expanded | one column from 1024 to 1279, the bar in the mast |
| expanded-wide | the edition's rows beside the lead (556 × 92 at 1440); the chart in two columns, a count column per row |

Sizes are rem; the row grows with the reader's text size, and the count column with it (the list's grid track
is at least `component.row.figure-column` and as wide as its widest figure, D's `tokens.css`, Rows).

## Content rules and limits

- The headline wraps and is never cut; `text-wrap: balance`.
- The figure is a count of outlets, never higher than N. Four- and five-digit figures are grouped and wrap whole.
  The list's count column grows to its widest figure, so every headline of the list starts at one edge. A fixed
  column is what let "1,284" overlap its headline (phase-2b §6).
- One line of facts with at most two items: languages and time (DESIGN.md Density). A state ("One source so far")
  is separate from it and never cut.
- No photograph on an edition row (spec 01, Decided #2). The chart's rows carry none in D either; spec 01 keeps
  the chart's thumbnails (Open).
- Devanagari and Kannada: the headline at step `3` and `primitive.lineHeight.indic-row` (1.55); least clear ink
  gap between lines 5 / 6.5 / 6.5 / 6.5 px at 320 / 390 / 768 / 1440 (Kannada, phase-2b §1).
- Urdu: the headline at `primitive.lineHeight.urdu-head` (2.2) and weight 400; least clear gap 4.72 / 2.7 / 2.33 /
  2.33 px (phase-2b §1, after the phase's own fixes). Nastaliq lines interleave by design; the gap is what is kept.
- Right to left: the count column sits at the row's right (the figure at x 332 to 370 at 390, phase-2b §5); the
  figure stays left to right (`dir=ltr`); the facts are isolated (`bdi`).
- A headline not in the page's language carries its `lang` (and `dir`). One that runs the other way keeps its
  `dir` and aligns to the page's start edge (`text-align: match-parent`), so it stays with its row: Latin
  headlines on an Urdu page end at the row's edge, like their whose lines (phase-2b §9).

## Accessibility

- **Role and name.** A `li` in a named list (`Today's edition, stories 2 to {n}`; the recap `Today's edition, {n}
  stories`). The one link's name is the headline. The count is `role="img"` named `{k} of the {N} outlets Prism
  reads` and is not focusable. A one-outlet row has no count image; "One source so far" is read once, as text.
  On a hub, the count is named `{n} outlets`. The whose line awaits the headline's outlet. A headline outside
  the interface language shows its language name, separate from the outlet-language facts (README 108, spec 04).
- **Reading order.** Headline, whose headline, facts, lens mark, state, Read, then the count (DESIGN.md Numbers);
  the grid draws the count first. Focus order is DOM order.
- **Keyboard.** One Tab stop per row; Enter opens.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, round the row, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` brings the whole row clear of the floating bar.
- **Target and gap.** Each row is at least 44 px high (smallest 92 px, phase-2b §2). Rows of one list abut (gap
  0): they are one list of equal targets, each at least 44 px, as segments of one control may (Decisions 11).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 195 css px or 200% text (phase-2b §4); the lens
  mark wraps inside the row. Under the 1.4.12 text spacing at 390, in en, hi and ur, Today and search show no
  sideways scroll, no clipped text and no overlapping rows (phase-2b §9).
- **Contrast** (dark · light; DESIGN.md contrast table, phase-2b §3): headline and figure, ink on ground 16.63 ·
  16.30; whose, unit and facts, ink-3 on ground 5.83 · 5.27; Read, ink-2 on ground 8.37 · 6.85; a figure in a lens
  hue, the hue on ground (lowest 4.94 light); on search's selected row ink-3 4.64 · 4.57, and its 2 px edge, ink
  on ground 16.63 · 16.30.
- **Reduced motion.** The figure's re-ink (`primitive.duration.ink`) and the lens mark (`primitive.duration.lens-read`)
  are instant.

## Right and wrong uses

Right:
- The edition's rows under the cover, counts down one column, each opening its step of the sequence.
- The chart's rows under "Everything reported today", filtered by a chip, the order unchanged.
- A row the chosen lens reads: its figure in the hue and "{Lens} reading" at the end of its facts.
- "One source so far" in words with its ring, under the facts, and nothing in the count column.

Wrong:
- A second link on the row (the outlet, the time): one row is one target.
- A "1" and "outlet" beside "One source so far": one fact printed twice.
- The count drawn before the headline in the DOM.
- A dek, a fill or a card behind a row; a hairline between rows that share a count column.
- A third item on the facts line, or a separator left at the start of a wrapped line.
- A lens that moves a row up, or greys the rows it does not read.

## Native note

- **One element.** The row is one accessibility element (iOS `accessibilityElement(children: .combine)` with an
  explicit label in reading order; Compose `Modifier.semantics(mergeDescendants = true)` on a `clickable` row),
  headline first, the count's sentence after the facts.
- **The count column.** A lazy list cannot measure every row, so the column width comes from the data: the widest
  grouped figure in the list, never under `component.row.figure-column`.
- **Press.** The platform's highlight is replaced by the ink tone over the row. Long press offers Share and Follow;
  no swipe actions on rows (they would fight the sequence pager, pages/today.md).
- **Re-measure on a device:** Nastaliq and Kannada row leading in a native text view; the count column at the
  largest Dynamic Type size; 44 pt rows.

## Open

- Spec 01 keeps the chart's thumbnails (Decided #2); D's chart rows have none (Open: T-083, with T-051).
- An item's story line (`Part of · {story} · {d} developments`) is on spec 01's items and on no row of D's; the
  quote is ruled off rows 2 to n (spec 01, amended 2026-12-11), the story line is not (T-051).
- The noun the edition counts its items by ("stories 2 to {n}") while a story runs over days (T-046).
- The link's name is the headline alone, so a list of links cannot tell a read row from an unread one (a11y L2):
  whether "Read" joins the name is phase 4a's.
- No token: the row's 6 px bottom padding and facts gap, the lens mark's 6 px gap (phase 4a). The pressed tone is
  `--flood-row` (decision 127).
- The lens mark's forced-colours and more-contrast forms: not yet drawn in D: gallery, phase 4a. Hover and pressed
  are drawn in the reference prototype (States).
