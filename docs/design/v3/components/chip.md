# Chip

## Purpose

A chip row narrows a list to one kind of thing: the day's reports by subject on Today, the results by kind (stories
or reports) on search. Each chip is a small capsule with a word; exactly one is chosen at a time, and "All" is always
first and puts the whole list back. The chosen chip is marked three ways at once (a heavier edge, a heavier word,
and its pressed state to assistive technology), so it never rests on a faint fill. A chip filters the list it sits
over and nothing else; a lens is never a chip, and a chip never reorders.

## References

File: `~/prism-program/design-refs/components/chip.md` (7 mobile, 7 desktop; board E5, E7, F5 and D5 cited there).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Reddit | the chosen state carries a mark of its own besides the fill; the row ends with a control for the rest | the Continue gate |
| mobile | Digg | the selection printed as a count | emoji icons |
| mobile | X | the limit printed as numbers above the chips | rows that expand into chip rows |
| mobile | Flipboard | a plainly different chosen state | the hash prefix and capitals |
| desktop | Binance | the row sits directly over the list it filters; "All" is the explicit reset | the widget column |
| desktop | Dollar Shave Club | a printed count beside the filter | nothing |
| desktop | X | chips directly over the list, applied at once | the side widgets |
| desktop | Nextdoor | a thicker edge on the chosen chip | the thicker edge as the only cue (here it is one of three) |
| desktop | The New York Times | the result count printed beside the filters | the drop-down filters |

**Phone and desktop.** On both the row is one line over its list and a choice applies at once (no Save). On a phone
the whole chips that fit come first and "{n} more" ends the line; on desktop the line is usually long enough for all
of them, and a fine pointer adds the hover flood. The bottom Continue of the references disappears on both.

## Anatomy

| part | token |
|---|---|
| target | `min-height` and `min-width` `primitive.size.target` |
| shape | `primitive.radius.control` |
| side padding | `primitive.space.4` |
| edge, not chosen | `primitive.stroke.hairline` in `semantic.{theme}.ink-3` |
| edge, chosen | 2 px in `semantic.{theme}.ink`: no token names a 2 px control edge (Open) |
| word | `primitive.fontFamily.text`, `semantic.role.small`; `primitive.fontWeight.text` in `ink-2`, chosen `.strong` in `ink` |
| chosen fill | ink mixed at `semantic.{theme}.flood-reader` |
| count in a kind chip | the figure beside the word (search: `Stories 5`); All carries none |
| row | one line, gap `primitive.space.2`, its height one target (`primitive.size.target`) until opened |
| "{n} more" | a chip of the same anatomy, never chosen, that opens the row |
| press | `component.press.scale`, `primitive.duration.press`, `primitive.easing.out` |

## Variants

- **Subject chips** (Today, "Everything reported today"): All, then the subjects the rows have, most rows first.
  Choosing one shows that subject's rows; the order inside stays the edition's.
- **Kind chips** (search): All · Stories {n} · Reports {n}, each count computed from the results. Choosing one shows
  that group alone; All shows both.
- **"{n} more"**: ends a row whose chips do not fit one line; it prints how many chips it holds. Pressing it opens
  the row to all chips, wrapped.

## States

| state | what it looks like | in D |
|---|---|---|
| default | hairline ink-3 edge, ink-2 word at 400, no fill | drawn (sheet: Chips) |
| hover | the ink flood at `flood-reader`; gated to `(hover: hover) and (pointer: fine)` | in CSS; not drawn |
| pressed | shrinks to `component.press.scale` while held, and takes the ink flood at once; under reduced motion the flood only | the scale is in CSS; no pressed colour (Open) |
| focus | the 2 px ink ring, offset 2 px, with a 5 px ground halo outside it | not drawn for a chip |
| disabled | does not apply: a chip exists only for a subject or kind the list has, so none is ever unavailable | |
| busy | does not apply: a choice filters rows already loaded, at once | |
| selected | 2 px ink edge, ink word at 600, the ink flood, `aria-pressed="true"`; exactly one chip in a row | drawn, with a 1.5 px edge (Open) |
| empty | a row that would hold All alone is not drawn; with no results there is no chip row (search's empty state) | search's empty state drawn; the All-alone case not drawn |
| error | does not apply: chips come from the same load as their list; a failed load draws neither, only its error line | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | one line with "{n} more"; the row may wrap at 320 px wide (DESIGN.md Density) |
| compact | one line: the whole chips that fit, then "{n} more"; never a sideways-scrolling row |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | one line; all chips when they fit, otherwise "{n} more" as on a phone |
| expanded-wide | as expanded |

At 200% text the row opens wrapped at every class. The word is rem; the row's one-line height is the target's, so a
larger text size opens the row rather than clipping it.

## Content rules and limits

- At most one chip row on a screen, on one line; it may wrap only at 200% text or 320 px wide (DESIGN.md Density).
- A chip's word never wraps inside the chip and is never cut: a chip that does not fit whole moves behind "{n} more".
- No length limit is fixed until T-046 sets the subject names; the worst case is a long subject name in Kannada or
  Malayalam at 320, which goes behind "{n} more" whole.
- Professional terms stay inside a professional reading, never on a general chip. Lens names are never chips.
- A count in a chip is counted and printed as a number.
- In Urdu every chip sets at 400 (Nastaliq), so the chosen chip there is the 2 px edge, the ink word, the flood and
  `aria-pressed`. The row follows the page's direction: All starts the line on the right, "{n} more" ends it on the left.
- In Devanagari and Kannada the word keeps its script's floor (step `2` is already above it).

## Accessibility

- **Role and name.** A `role="group"` named by its job (D: "Filter", translated) holding `<button type="button">`
  chips, each with `aria-pressed`. Each chip's name is its word and count.
- **Keyboard.** Each chip is a Tab stop in DOM order; Enter or Space chooses. "{n} more" opens the row and moves
  focus to the first chip it revealed.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, an `outline`, with its 5 px `semantic.{theme}.ground` halo.
- **Target and gap.** At least 44 × 44 (measured: `button.chip` 49.4 × 44, "{n} more" 66.1 × 44). Chips are separate
  controls and keep 8 px apart (measured at 390: 8, passes).
- **Contrast** (measure.md §3, dark · light): the chosen fill against the ground 1.25 · 1.16, which is why it never
  marks the choice alone; chosen word, ink on the flood 13.35 · 13.99; chosen edge, ink on ground 16.63 · 16.30;
  resting word, ink-2 on ground 8.37 · 6.85; resting edge, ink-3 on ground 5.83 · 5.27 (non-text, 3:1 required).
- **Reduced motion.** The press scale becomes 1; the press shows the flood only.
- **Forced colours.** The edges become `ButtonText`; the chosen chip must keep its 2 px edge, which survives there.

## Right and wrong uses

Right:
- Today's "Everything reported today": All chosen, then the subjects, the row over the chart.
- Search: All · Stories 5 · Reports 8 over the results, so the reports below are announced before any scroll.
- "{n} more" at the end of a phone's row, opening the row to all chips.
- One row per screen, directly over the list it filters.

Wrong:
- A chip row that chooses a lens: the lens bar does that.
- Two chips chosen at once in a single-choice row.
- A chosen chip told only by its fill.
- A chip row that scrolls sideways and hides chips past the edge.
- A chip used as a label or tag on a row: the capsule is a control's shape and nothing else's.

## Native note

- **Semantics.** A button with the selected trait (iOS `accessibilityAddTraits(.isSelected)`; Compose
  `Modifier.selectable` or a chip's `selected`), the platform's chip styled to this anatomy (no check mark, no tonal
  fill as the only cue).
- **The row.** Native chip rows usually scroll sideways; this one does not: whole chips, then "{n} more", as on the web.
- **Press.** The pressed flag scales and floods, as the button does.
- **Re-measure on a device:** the 2 px edge against 1 px at 2x and 3x (Chromium drew 1.5 px as 1 px at both); the
  Dynamic Type size at which the row opens wrapped; long Indic subject names at 320 pt.

## Open

- The chosen chip's 2 px edge has no token; `primitive.stroke.rule` and `.ring` share the width but carry other
  meanings. Add one (phase 2a, with T-084), and DESIGN.md's Lines should name it.
- **D differs from this phase's decision:** D draws the chosen edge at `primitive.stroke.outline` (1.5 px), which
  Chromium renders at 1 px at device scales 2 and 3, the same as the resting edge (measure.md §3). Fixed in D this
  phase.
- **D contradicts DESIGN.md:** a chip press in D is the scale only; under reduced motion it shows nothing, where
  DESIGN.md's Motion table says "colour only". Add the pressed flood (phase 2a).
- **D's focus loss:** "{n} more" hides itself once the row opens, so focus falls to the page; move it to the first
  revealed chip (phase 2a).
- Search's kind chips print their count in mono; DESIGN.md's mono rule names times, `[n]` and the digits of
  `{k} of {n}`, not a count of results (phase 2b).
- A kind with no results in search (a chip with a zero count, or none): undecided (phase 2b).
- The words "Filter" and "{n} more" are not from a spec; D's string table notes "Filter" was understood by 1 reader
  of 12 (phase 3, with T-046).
- Hover, pressed, focus and the All-alone empty case: not yet drawn in D: gallery, phase 4a.
