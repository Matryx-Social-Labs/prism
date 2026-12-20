# Timeline item and day header

## Purpose

The timeline shows one story's developments in order, newest first (spec 02), on a story's "How it unfolded". Each
item is one development: its time, its headline (the link to its record), whose headline it is, and how widely it was
reported, in words: `Reported by {k} outlets in {l} languages`, or "One source so far". A 1 px line runs beside the
items and each item has a node on it: filled for many outlets, a ring for one, always beside the words that say the
same. The day header names the date where the day changes. The line is drawn only under one story's developments; a
list of unrelated items is rows (DESIGN.md, Lines).

## References

File: `~/prism-program/design-refs/components/timeline.md` (10 mobile, 10 desktop; the day-header rows are new).

| platform | app | taken | left |
|---|---|---|---|
| mobile | SCMP | the time over a headline on a line of nodes, newest first | the coloured dots |
| mobile | Citizen | each entry is a sentence with its time | reactions, video |
| mobile | theScore | time stamps in a gutter and group labels | the six-tab strip |
| mobile | TradingView | a provenance line beside each headline | the stacked logos |
| mobile | Monzo | the day header as a quiet line, weekday and date in words | the capitals; the amounts column |
| mobile | bunq | a day heading only where the day changes | "Today" and "Yesterday" alone: the date is always printed |
| desktop | GitLab | a date heading, then the times of that day | the tool chrome |
| desktop | Gumloop | a date gutter beside long entries | screenshots |
| desktop | Superhuman Docs | the day in a gutter at the inline start, the entries beside it | the avatars |
| desktop | Klarna | the latest first and a way to the rest | the link row |
| desktop | Basecamp | | empty days stated: a day with no development has no header here |

**Phone and desktop.** On a phone the timeline is one column: the line at the inline start, each day header above
its entries. From 1024 the timeline is a grid: the day headers move into a gutter at the inline start and the line
runs beside the entries, as the references' date gutters do. On both the date is printed in words, never a relative
word alone, and the older developments are reached by a button, not an endless scroll.

## Anatomy

DOM: `section.unf` (its `h2.sh`) > `.tl` > [`h3.tl-day`] + `ol.tl-l` (under a day header, `aria-labelledby` its
`h3.tl-day`) > `li.tl-e` > `span.node[aria-hidden]`, `p.facts.mono` time, `a.open > h3.row-h` (the newest three) or
`a.open > h4.row-h` (under a day header), `p.whose`, `p.facts` count sentence or `p.state` One source so far,
`span.lreads`. Then `p.older` > `.btn` "Older developments".

| part | token |
|---|---|
| the line | `border-inline-start` `primitive.stroke.hairline` in `semantic.{theme}.ink-3`; the items sit `primitive.space.5` in from it |
| item | 14 px block padding in story.css over the base's `primitive.space.3` (no token, Open 1); parts `primitive.space.1` apart, whose line 2 px under the headline |
| node | `component.timeline.node-size` round, `component.timeline.node-offset` from the item's start; `primitive.stroke.outline` edge in `semantic.{theme}.ink`; many outlets filled `ink`, one outlet filled `ground` (the ring); 3 px below `primitive.space.3` (no token, Open 1) |
| time | `semantic.role.mono` in `semantic.{theme}.ink-2`, `dir="ltr"` |
| headline | the record voice, `semantic.role.row`, `primitive.fontWeight.mid`, leading 1.26; another script `primitive.fontSize.3` with `primitive.lineHeight.indic-row`; Urdu `primitive.lineHeight.urdu-head` at 400; a 44 px target from 11 px of padding that an equal negative margin takes back |
| whose headline | `semantic.role.meta`, `semantic.{theme}.ink-3` |
| count | the text voice, `semantic.role.meta`, `semantic.{theme}.ink-3`, its figures in the sentence's own voice (never mono); never a leading figure |
| one source | `p.state` "One source so far", the common state line ([`state-marker.md`](state-marker.md)): the text voice at `semantic.role.small`, `primitive.fontWeight.strong`, `semantic.{theme}.ink` (Urdu `primitive.fontWeight.text`); its own ring mark is hidden because the node is the ring |
| lens mark | "{Lens} reading" with its pane (`component.pane.size-small`) in the chosen lens's hue, only on an item the chosen lens reads ([`lens-switch.md`](lens-switch.md)); the node stays ink |
| day header | `h3.tl-day`: the record voice, `semantic.role.src`, `primitive.fontWeight.mid`, `semantic.{theme}.ink`, leading 1.3 (no token); `primitive.space.6` above (none when first), `primitive.space.1` below |
| day header from 1024 | in a 136 px gutter column (no token, Open 1) at `semantic.role.row`, `primitive.space.4` from the line (`padding-inline-end`) |
| older | an outlined button ([`button.md`](button.md)), `primitive.space.5` above |

## Variants

- **The newest three.** They stand without a day header; their time carries the day when it is not today (a
  weekday and the clock within six days, the date beyond).
- **Under a day header.** The rest of the three most recent days (D: `NEWEST = 3`, `DAYS = 3`); the header prints
  `{weekday} {day} {month}` and each item prints the clock alone.
- **One source or many.** The ring and "One source so far", or the filled node and the count sentence. With no
  language data the sentence is `{k} outlets`.
- **Read by the chosen lens.** "{Lens} reading" under the item's words; nothing else changes and nothing reorders.
- **A provisional story.** The section's count reads `reports` (spec 06); the items are unchanged.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`timeline-item`: two items, then "Older developments", which appends the next two). An item presses as a story row
(a tone, instant, no scale); "Older developments" presses as an outlined button. Every press is held at least
`--t-press-min`. Reduced motion: every duration 0 and every scale 1, so older items print at once and the busy ring
stands at its reach.

| state | what it looks like | prototype |
|---|---|---|
| default | node, time, headline, whose line, count, on the line | the `timeline-item` block; D's story and component sheet (Timeline) |
| hover | gated to `(hover: hover) and (pointer: fine)`: the headline underlines (`--underline`, `--underline-offset`, `currentColor`); "Older developments" takes `--flood-hover` ([`button.md`](button.md)) | [hover](../interaction/prototype.html?pin=timeline-item:hover) |
| pressed | the item: `--flood-row` over it, instant; the button: `--flood-press` and `--press-scale` over `--t-squash` | [pressed](../interaction/prototype.html?pin=timeline-item:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` halo round the item, never on its words (DESIGN.md Lines); the button's ring on the button | [focus](../interaction/prototype.html?pin=timeline-item:focus) |
| disabled | does not apply: no reading component is ever disabled; "Older developments", if ever unavailable, is left out | |
| busy | "Older developments" busy on itself: `aria-busy`, its ring out to `--busy-reach` over `--t-busy`, a second press ignored. The timeline's own first load is the skeleton in its place, the header drawn as soon as the story arrives (story.md; [`skeleton.md`](skeleton.md)) | [busy](../interaction/prototype.html?pin=timeline-item:busy) |
| selected | does not apply: an item is never chosen; a lens's mark is not a selection | |
| done | the older items print under the last one shown (`--t-fade`) and focus moves to the first of them; the button goes when nothing older is left | [done](../interaction/prototype.html?pin=timeline-item:done) |
| empty | does not apply: a running story always has a development (spec 06); a day with no item gets no header | |
| error | "Older developments" failing: the button returns and the `role="alert"` line beside it says so (`--ink` words with the info icon, `--fs-2`). The timeline's own load failing: one line with Try again in its place ([`empty-and-error.md`](empty-and-error.md)) | [error](../interaction/prototype.html?pin=timeline-item:error) |

Arrive and leave do not apply: the timeline sits in the page.

From spec 02, for a followed story read before: each unseen item carries the word `New`, and between the last unseen
and the first seen item a divider labelled `You read up to here` with the day and time of the last read. Not yet drawn
in D (Open 4).

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | one column; the headline's target 259 × 44 at 320 ([phase-2b.md](../measurements/phase-2b.md) §2) |
| compact | one column; 329 × 44 at 390 |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | the day gutter and the line beside it; at most 920 px wide (no token, Open 1); 707 × 44 at 768 |
| expanded-wide | as expanded; 763 × 44 at 1440; no detail pane on a story (story.md) |

## Content rules and limits

- **Words carry the state.** The node repeats "one source" or "many"; it never replaces the words.
- **The count's form.** No figure leads an item, so it is the sentence `Reported by {k} outlets in {l} languages`
  (DESIGN.md, Numbers); `One source so far` at k = 1. The final strings in every language are T-046's.
- **Headlines** wrap and are never truncated. A development's time is mono; the date is never relative alone.
- **Order.** Newest first, the same with or without a lens (spec 01 rule 17; DESIGN.md, Lens behaviour).
- **Devanagari and Kannada.** The headline at 16 px and `indic-row` (least clear gap 5.0 px, Kannada, a row at 320:
  DESIGN.md, measured on Today's rows, which share the role); the meta lines at 15 px.
- **Other direction.** A headline that runs the other way from the page carries its `dir` on the headline alone and
  aligns to the page's start edge (`text-align: match-parent`), so it starts where its time and whose line start; its
  time, whose line and count keep the page's direction (story.md). Measured on the English story at 1440: an Urdu
  headline's ink starts at its whose line's x 493, where it started at 822 before ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Urdu and right to left.** The line, the node and the day gutter move to the right (logical properties; the node
  is a physical pair with its `:dir(rtl)` twin; [phase-2b.md](../measurements/phase-2b.md) §5). Headlines at `primitive.lineHeight.urdu-head`
  and 400; a weekday in a time falls to `primitive.fontFamily.mono-urdu`; a figure in an Urdu line keeps 0.3em either
  side.

## Accessibility

- **Structure.** A `section` named by its `h2`. The newest three's headlines are `h3`. Each day header is an `h3`,
  its items an `ol` named by that header (`aria-labelledby`), and their headlines `h4`, so heading navigation moves
  by day and the day contains its items (1.3.1). Each headline sits inside its link. The node is `aria-hidden`: the
  words say one source or many. Measured on the story: 3 day headers, 13 `h4`, 3 `h3`, 3 named lists
  ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Keyboard.** Each headline is a Tab stop in order, then "Older developments". Loading older items moves focus to
  the first new item ([done](../interaction/prototype.html?pin=timeline-item:done)).
- **Targets and gaps.** Every headline target is 44 px tall at every width; 66 px to the nearest other target
  ([phase-2b.md](../measurements/phase-2b.md) §2). The day header is not a target.
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps a focused headline clear of the floating bar.
- **Contrast** (dark · light): day header and the one-source line, ink on ground 16.63 · 16.30; time, ink-2 on ground 8.37 · 6.85; count and
  whose line, ink-3 on ground 5.83 · 5.27 ([phase-2b.md](../measurements/phase-2b.md) §3); the line, ink-3 on ground 5.83 · 5.27 and the node, ink
  on ground 16.63 · 16.30, non-text at 3:1 (DESIGN.md).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll on the story at 320, 390, 200% text or 195 css px
  ([phase-2b.md](../measurements/phase-2b.md) §4). With text spacing overridden (1.4.12 values) at 390 in en, hi
  and ur, the story has no sideways scroll, no clipped text and no overlapping text ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Reduced motion.** "{Lens} reading" appears at once; nothing else moves.

## Right and wrong uses

Right:
- A story's developments on one line, newest first, a ring and "One source so far" on a one-outlet item.
- The date once, where the day changes, in words.
- "Older developments" as a button under the last item shown.

Wrong:
- Search's stories, or the edition's rows, on a line with nodes: unrelated items are rows (review M8).
- A node in a lens hue (review M11), or a node that is the only sign of one source.
- A relative day ("Yesterday") without the date; a day header with no item under it.
- A large figure leading an item.

## Native note

- **List.** A list with one section per day; the day header is the section header and does not pin (D's does not).
  The line and the node are drawn per row at the leading edge (`leading`, never `left`), so the layout direction
  mirrors them.
- **Semantics.** The day header carries the header trait (iOS `.isHeader`; Compose `heading()`); neither platform
  has heading levels, so the day's section groups its items. An item may be one accessibility element read in DOM
  order: headline, whose line, count, time.
- **Gestures.** A long press offers Open and Share; no swipe on items (story.md).
- **Re-measure on a device:** the 1.5 px node edge and the 1 px line at 2x and 3x; Nastaliq at `urdu-head` in a
  native text view; the count sentence's wrap with Dynamic Type at its largest.

## Open

1. **No token** for the 136 px day gutter, the 920 px maximum width, the item's 14 px padding, the node's 3 px drop,
   the headline's 11 px target padding, or the day header's 1.3 leading. Phase 4a, with T-084
   (DESIGN.md Open items names the node).
2. ~~D differs from DESIGN.md~~: closed in T-082-i unit 2c. D drew the focus ring on the headline link; the reference
   prototype draws it round the item, as DESIGN.md says, and the build follows it.
3. **D's clock** under a day header is cut from the time string; for a day more than six days back that string is a
   date, so the cut prints part of it. The build takes the clock from the timestamp. Phase 4a.
4. Spec 02's `New` and `You read up to here`, the timeline's own loading and error, and the filled node in forced
   colours (a fill is dropped there): not yet drawn in D: gallery, phase 4a. "Older developments" loading, done and
   failing are drawn in the reference prototype (States).
5. "Older developments" is D's string, not a spec's; spec 02 loads a page of 30 (T-007). Final words: T-046.
