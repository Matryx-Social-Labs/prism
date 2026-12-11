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

DOM order (for-docs §2): `li.ri.row` > `div` (`a.open` > `h2|h3.row-h`, `p.whose`, `div.ri-m`, `p.state`, `span.read`)
> `span.ri-c[role=img]` (`span.ri-n[dir=ltr]`, `span.ri-u`). The grid draws `.ri-c` in column 1.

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
| one source | `p.state` "One source so far", text 600 at `semantic.role.small`, `ink`, with its ring mark (`primitive.stroke.outline`) |
| read mark | `span.read`: the check icon and "Read", `semantic.role.meta`, `ink-2` |
| target | `a.open::after` stretched over the `li`; the link is at least `primitive.size.target` (padding taken back by a negative margin) |
| separator | none between the edition's and the chart's rows; a hairline (`primitive.stroke.hairline`, `semantic.{theme}.hair`) above the edition's list and between search's report rows |

## Variants

- **Edition row** (`ol.rest`, rows 2 to n; and the End's recap `ol.rest.td-recap`, rows 1 to n): headline `h2`,
  links to the item in the sequence; carries "Read" once opened in this visit.
- **Chart row** (`ul.rows` under "Everything reported today"): headline `h3`, links to the record; filtered by the
  subject chips. From 1280 the chart runs in two columns and each row sizes its own count column (same formula).
- **Search's report row** (`ol.rf-l`): headline `h3`, hairline between rows; at 1280 a chosen result fills the
  detail pane (Selected below).
- **Under a lens**: the figure takes the lens hue and "{Lens} reading" appears on a row the chosen lens reads. A
  row it does not read stays in Reader form. Nothing reorders, filters or hides (DESIGN.md Lens behaviour).
- **One source**: "One source so far" with its ring mark under the facts.

## States

| state | what it looks like | in D |
|---|---|---|
| default | as Anatomy | drawn (Today, the chart, the End's recap, search) |
| hover | the headline underlines (1 px, offset 0.18em); nothing else changes | in CSS, but not gated to `(hover: hover) and (pointer: fine)` in D (Open) |
| pressed | the ink tone over the whole row, instant (DESIGN.md Motion: a press on a row) | in CSS at ink 6%, no token (Open) |
| focus | the 2 px ink ring and its ground halo on the row, not on the link (`.ri:has(a.open:focus-visible)`) | drawn |
| disabled | does not apply: no reading component is ever disabled; a row that cannot open is not drawn (DESIGN.md Numbers) | |
| busy | does not apply: rows arrive with their list; while it loads the list is the skeleton | |
| selected | search at 1280 only: the pressed flood (`semantic.{theme}.flood-reader`) and `aria-current`; tone alone on screen (DESIGN.md Open items) | drawn (`.found.is-sel`) |
| empty | a list with no rows draws no rows: Today prints "No edition today." and no edition list | drawn (`?state=empty`) |
| error | a failed load draws no rows, only its error line and Try again | drawn (`?state=error`) |

"Read" and the lens mark are not states of the row's box; they are words on it.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 the smallest row measured 280 × 140 (measure.md §2) |
| compact | full width inside `component.shell.gutter`; smallest row 350 × 116 at 390 |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact (728 × 92 at 768) |
| expanded | one column from 1024 to 1279, the bar in the mast |
| expanded-wide | the edition's rows beside the lead (556 × 92 at 1440); the chart in two columns, a count column per row |

Sizes are rem; the row grows with the reader's text size. At 200% text the count column grows with it
(128 / 128 / 173.9 px for two-, three- and four-digit figures, for-docs §2).

## Content rules and limits

- The headline wraps and is never cut; `text-wrap: balance`.
- The figure is a count of outlets, never higher than N. Four- and five-digit figures are grouped and wrap whole.
  The list's count column grows to its widest figure: measured gap to the headline 27 px ("41"), 12 px ("128",
  "1,284"), every headline of the list at one start (for-docs §2).
- One line of facts with at most two items: languages and time (DESIGN.md Density). A state ("One source so far")
  is separate from it and never cut.
- No photograph on a row (spec 01, Decided #2).
- Devanagari and Kannada: the headline at step `3` and `primitive.lineHeight.indic-row` (1.55); least clear ink
  gap between lines 5.0 / 4.5 / 5.5 / 5.5 px at 320 / 390 / 768 / 1440 (Kannada, for-docs §4).
- Urdu: the headline at `primitive.lineHeight.urdu-head` (2.2) and weight 400; least clear gap 4.72 / 2.7 / 2.33 /
  2.33 px (for-docs §4). Nastaliq lines interleave by design; the gap is what is kept.
- Right to left: the count column sits at the row's right (306 to 370 px at 390, for-docs §5); the figure stays
  left to right (`dir=ltr`); the facts are isolated (`bdi`).
- A headline not in the page's language carries its `lang` (and `dir`).

## Accessibility

- **Role and name.** A `li` in a named list (`Today's edition, stories 2 to {n}`; the recap `Today's edition, {n}
  stories`). The one link's name is the headline. The count is `role="img"` named `{k} of the {N} outlets Prism
  reads` and is not focusable.
- **Reading order.** Headline, whose headline, facts, lens mark, state, Read, then the count (DESIGN.md Numbers);
  the grid draws the count first. Focus order is DOM order.
- **Keyboard.** One Tab stop per row; Enter opens.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, round the row, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` brings the whole row clear of the floating bar.
- **Target and gap.** Each row is at least 44 px high (smallest 92 px, measure.md §2). Rows of one list abut (gap
  0): they are one list of equal targets, each at least 44 px, as segments of one control may (Decisions 11).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 195 css px or 200% text (measure.md §4). The lens
  mark wraps inside the row at 200% text (en 320: 152 × 73 px, 0 past the row, for-docs §7). Text spacing is not
  measured yet.
- **Contrast** (dark · light; DESIGN.md contrast table, measure.md §3): headline and figure, ink on ground 16.63 ·
  16.30; whose, unit and facts, ink-3 on ground 5.83 · 5.27; Read, ink-2 on ground 8.37 · 6.85; a figure in a lens
  hue, the hue on ground (lowest 4.94 light); on search's selected row ink-3 4.64 · 4.57.
- **Reduced motion.** The figure's re-ink (`primitive.duration.ink`) and the lens mark (`primitive.duration.lens-read`)
  are instant.

## Right and wrong uses

Right:
- The edition's rows under the cover, counts down one column, each opening its step of the sequence.
- The chart's rows under "Everything reported today", filtered by a chip, the order unchanged.
- A row the chosen lens reads: its figure in the hue and "{Lens} reading" at the end of its facts.
- "One source so far" in words with its ring, under the facts.

Wrong:
- A second link on the row (the outlet, the time): one row is one target.
- The count drawn before the headline in the DOM.
- A thumbnail, a dek, a fill or a card behind a row.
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

- **Reading order:** DESIGN.md (Numbers) puts the facts before the count; spec 01 (Decided #1, amended) says
  headline, whose, count, facts. D follows DESIGN.md; the two documents need one order (T-051).
- **Spec 01 differs from D:** each item an `<article>` whose h2 is the headline link, in one list 1 to n; D's rows
  are `li` and the lead stands outside the list (for-docs §3). Spec 01 shows each item's position; D's rows print
  none. Spec 01 says the chart keeps its thumbnails; D's chart rows have none (phase 3, with T-051).
- An item's story line (`Part of · {story} · {d} developments`) and quote are on spec 01's items and on no row.
- No token: the row's 6 px bottom padding and facts gap, the pressed tone (6%), the lens mark's 6 px gap (phase 4a).
- Row hover is not gated to a fine pointer in D, which DESIGN.md Motion requires (phase 4a).
- DESIGN.md Lines says a hairline separates rows; D draws none between the edition's and the chart's rows.
- Search's selected row is tone alone on screen (DESIGN.md Open items; phase 3).
- Hover, pressed, the lens mark's forced-colours and more-contrast forms: not yet drawn in D: gallery, phase 4a.
