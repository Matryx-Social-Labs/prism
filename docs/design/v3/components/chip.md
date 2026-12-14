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
the whole chips that fit come first and "{n} more" ends the line, opening the rest in a sheet; on desktop the line is usually long enough for all
of them, and a fine pointer adds the hover flood. The bottom Continue of the references disappears on both.

## Anatomy

| part | token |
|---|---|
| target | `min-height` and `min-width` `primitive.size.target` |
| shape | `primitive.radius.control` |
| side padding | `primitive.space.4` |
| edge, not chosen | `primitive.stroke.hairline` in `semantic.{theme}.ink-3` |
| edge, chosen | 2 px in `semantic.{theme}.ink` (the chosen or current item's edge, DESIGN.md Lines); no token names it yet (Open) |
| word | `primitive.fontFamily.text`, `semantic.role.small`; `primitive.fontWeight.text` in `ink-2`, chosen `.strong` in `ink`; leading the control leading, the script's own under `:lang()` |
| chosen fill | ink mixed at `semantic.{theme}.flood-reader` |
| count in a kind chip | a number in the chip's own text voice beside the word (search: `Stories 5`), never mono; All carries none |
| row | one line, gap `primitive.space.2`, one target high (`primitive.size.target`); its clip box leaves room for the focus ring and halo |
| "{n} more" | a chip of the same anatomy, never chosen, that opens the rest in a sheet ([`sheet.md`](sheet.md)) |
| press | `component.press.scale`, `primitive.duration.press`, `primitive.easing.out`, and the ink flood at once |

## Variants

- **Subject chips** (Today, "Everything reported today"): All, then the subjects the rows have, most rows first.
  Choosing one shows that subject's rows; the order inside stays the edition's.
- **Kind chips** (search): All · Stories {n} · Reports {n}, each count computed from the results. Choosing one shows
  that group alone; All shows both.
- **"{n} more"**: ends a row whose chips do not fit one line; it prints how many chips it holds. Pressing it opens
  a sheet (choice variant) holding those chips as plain rows, the same group with the same `aria-pressed`;
  choosing one filters, closes the sheet and returns focus to "{n} more". The row on the page stays one line
  (DESIGN.md Density).

## States

| state | what it looks like | in D |
|---|---|---|
| default | hairline ink-3 edge, ink-2 word at 400, no fill | drawn (sheet: Chips) |
| hover | the ink flood at `flood-reader`; gated to `(hover: hover) and (pointer: fine)` | in CSS; not drawn |
| pressed | shrinks to `component.press.scale` while held, and takes the ink flood at once; under reduced motion the flood only, so a press always shows | the scale in CSS; the flood is phase 2a's fix to D (a11y L2) |
| focus | the 2 px ink ring, offset 2 px, with its ground halo (`primitive.stroke.ring-halo`); the row's clip box leaves room for both | drawn: ring and halo unclipped ([phase-2a.md](../measurements/phase-2a.md) "Fix round", G) |
| disabled | does not apply: a chip exists only for a subject or kind the list has, so none is ever unavailable | |
| busy | does not apply: a choice filters rows already loaded, at once | |
| selected | 2 px ink edge, ink word at 600, the ink flood, `aria-pressed="true"`; exactly one chip in a row | drawn: chosen 2 px, resting 1 px, both 50.47 × 44 at weight 600, no shift ([phase-2a.md](../measurements/phase-2a.md) "After") |
| empty | a row that would hold All alone is not drawn; with no results there is no chip row (search's empty state) | search's empty state drawn; the All-alone case not drawn |
| error | does not apply: chips come from the same load as their list; a failed load draws neither, only its error line | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | one line with "{n} more"; the row may wrap at 320 px wide (DESIGN.md Density) |
| compact | one line: the whole chips that fit, then "{n} more", which opens the rest in a sheet; never a sideways-scrolling row |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | one line; all chips when they fit, otherwise "{n} more" as on a phone |
| expanded-wide | as expanded |

At 200% text the row may wrap at every class (DESIGN.md Density). The word is rem and the row grows with it, so a
larger text size never clips a chip.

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
- **Keyboard.** Each chip is a Tab stop in DOM order; Enter or Space chooses. "{n} more" carries
  `aria-haspopup="dialog"`; its sheet takes focus on open and returns it to "{n} more" on close, so focus is never
  lost to the page.
- **The result is announced (4.1.3).** Choosing a chip updates one polite status (`role="status"`) with the count
  of rows now shown, printed by the counted-structure rule (`{k} of {n}` below 30); the string is T-046's.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, an `outline`, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`).
  The row's clip box leaves room for the ring and the halo on every side.
- **Focus not obscured (2.4.11).** The floating bar never covers a focused chip (`scroll-padding-block-end`).
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px and 200% text the row may wrap and never scrolls sideways. The
  fit is measured on resize only in D: it must also run when text spacing or the font changes (not measured yet).
- **Target and gap.** At least 44 × 44 (measured: `button.chip` 49.4 × 44, "{n} more" 66.1 × 44). Chips are separate
  controls and keep 8 px apart (measured at 390: 8, passes).
- **Contrast** ([phase-2a.md](../measurements/phase-2a.md) §3, dark · light): the chosen fill against the ground 1.25 · 1.16, which is why it never
  marks the choice alone; chosen word, ink on the flood 13.35 · 13.99; chosen edge, ink on ground 16.63 · 16.30;
  resting word, ink-2 on ground 8.37 · 6.85; resting edge, ink-3 on ground 5.83 · 5.27 (non-text, 3:1 required).
- **Reduced motion.** The press scale becomes 1; the press shows by colour, the flood only.
- **Forced colours.** The edges become `ButtonText`; the chosen chip must keep its 2 px edge, which survives there.

## Right and wrong uses

Right:
- Today's "Everything reported today": All chosen, then the subjects, the row over the chart.
- Search: All · Stories 5 · Reports 8 over the results, so the reports below are announced before any scroll.
- "{n} more" at the end of a phone's row, opening the rest in a sheet.
- One row per screen, directly over the list it filters.

Wrong:
- A chip row that chooses a lens: the lens bar does that.
- Two chips chosen at once in a single-choice row.
- A chosen chip told only by its fill.
- A chip row that scrolls sideways and hides chips past the edge, or that wraps at 390 because "{n} more" was
  pressed.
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

- The chosen or current item's 2 px edge has no token; `primitive.stroke.rule` and `.ring` share the width but carry
  other meanings (phase 4a, with T-084).
- **D differs from this spec:** "{n} more" opens the row wrapped in D, and its sheet is not drawn; how the row shows
  a chosen chip that sits behind "{n} more" is not decided. Gallery, phase 4a.
- A kind with no results in search (a chip with a zero count, or none): undecided (phase 2b).
- The words "Filter" and "{n} more" are not from a spec; D's string table notes "Filter" was understood by 1 reader
  of 12 (T-046). Exclusive single-choice chips with `aria-pressed` are arguably a radio group: recheck with a screen
  reader (phase 4a).
- Hover, pressed, the result status and the All-alone empty case: not yet drawn in D: gallery, phase 4a.
