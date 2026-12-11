# Button

## Purpose

A button is a word the reader presses to do one thing: go on (Next, End), ask, share, follow a story, try a failed
load again. It is a capsule in ink with its word inside. Filled ink means "the main thing to do here", and a screen
has at most one; every other button is outlined. A button says its state in its word ("Following…", "Following"),
never by colour alone, and it never changes size while it works.

## References

File: `~/prism-program/design-refs/components/button.md` (6 mobile, 7 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Gojek | busy: the label becomes the verb in progress, the box stays in place | the second spinner above the button |
| mobile | Universe | busy keeps the button's size, so nothing beside it moves | a spinner with no word |
| mobile | Alta | the main and secondary pair at the thumb; the main one plainly inert while unavailable | two near-identical greys on dark: main and secondary must differ by more than tone |
| mobile | Apple News | two plain words as the pair ("Not Now", "Turn On") | a red fill as the only cue |
| mobile | Google News | one outlined secondary action under a row | its icon |
| desktop | Descript | filled against outlined tells the two roles apart | the low-contrast disabled label |
| desktop | Care.com | the busy label stays a word; the neighbouring button stays usable | dimming the whole page |
| desktop | Tines | a plain phrase while working, not a bare spinner | nothing |
| desktop | NYT Cooking | the label and the state change together ("Saved") | the red fill and the folder menu |

**Phone and desktop.** The same button on both: as wide as its word, never stretched to the screen. On a phone the
edition's Next and End sit at the foot of a happening, in the thumb's reach (not pinned). On desktop a pointer adds
the hover flood; nothing else changes.

## Anatomy

| part | token |
|---|---|
| target | `min-height` and `min-width` `primitive.size.target` |
| shape | `primitive.radius.control` |
| side padding | `primitive.space.5` |
| edge | `primitive.stroke.outline` in `semantic.{theme}.ink` (outlined and main alike) |
| main fill · its word | `semantic.{theme}.ink` · `semantic.{theme}.ground` |
| word | `primitive.fontFamily.text`, `semantic.role.ui`, `primitive.fontWeight.strong`; leading the control leading (1.3), the script's own under `:lang()`, never a fixed 1 |
| icon (optional, before the word) | an interface icon from the line set, gap `primitive.space.2`; size and stroke have no token (Open) |
| hover flood | ink mixed at `semantic.{theme}.flood-reader` |
| press | `component.press.scale`, `primitive.duration.press`, `primitive.easing.out` |
| pressed flood (outlined) | ink mixed at 11% in both themes in D: no token (Open) |
| pressed fill (main) | `semantic.{theme}.ink-2`, edge `ink-2` |
| unavailable | edge `semantic.{theme}.ink-3`, word `semantic.{theme}.ink-2`, no fill |
| row of buttons | gap `primitive.space.2` between lines, `primitive.space.3` between buttons |

## Variants

- **Main** (`.btn--main`): filled ink. One per screen at most: Next and End at the foot of a happening, Ask on a
  record. It has no hover flood.
- **Outlined** (`.btn`): every other action. Follow, Share, the End's follow prompt, Try again.
- **Toggle**: an outlined button whose word says the state: Follow, then "Following". Pressing it again undoes it.
  D's Follow. It carries **no `aria-pressed`**: the changing word is the state, as DESIGN.md's "words carry state"
  and its vocabulary ("Follow") ask, and a changing label with `aria-pressed` would announce the state twice.
- **With an icon**: an icon before the word (Share). The icon mirrors in a right-to-left page when it points.
- **Quiet text control** (`.linkish`): an underlined word with no edge, for an action inside a line or a field
  (Clear). It keeps the 44 px target.
- **As a link**: an `a` styled as a button when it navigates (Next to the next happening). It keeps every rule here.

## States

| state | what it looks like | in D |
|---|---|---|
| default | as Anatomy | drawn (sheet: Main · secondary) |
| hover | outlined and quiet only: the ink flood at `flood-reader`; gated to `(hover: hover) and (pointer: fine)`; the main button has none | in CSS; not drawn on the sheet |
| pressed | shrinks to `component.press.scale` while held; outlined takes the 11% flood, main turns `ink-2`; under reduced motion colour only | drawn (sheet: Pressed) |
| focus | the 2 px ink ring, offset 2 px, corners `primitive.radius.ring`, with its ground halo (`primitive.stroke.ring-halo`) outside it | drawn, ring and halo (sheet: Focus) |
| disabled | `aria-disabled="true"`: edge ink-3, word ink-2, no fill, no press; it stays focusable and its reason is visible text beside it, joined by `aria-describedby` | drawn (sheet: Unavailable, with its reason) |
| busy | the word becomes the verb in progress ("Following…"), `aria-busy="true"`, the same box; no spinner | drawn (sheet: Busy) |
| selected | a toggle that is on: its word says so ("Following"); the edge stays ink; a toast may confirm, since the word already shows the news in place | in the pages' behaviour (ui.js `follow`); not drawn on the sheet |
| empty | does not apply: a button always carries its word | |
| error | the button returns to its previous word and state, and one line beside it says what failed, with `role="alert"` | not drawn in D |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; a row of buttons wraps to a second line rather than shrink a button under its target |
| compact | as wide as the word plus `primitive.space.5` a side; at least `primitive.size.target` either way |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | as compact; the hover flood applies under a fine pointer |
| expanded-wide | as expanded |

The word's size is rem, so the button grows with the reader's text size; its height is a minimum, never fixed.

## Content rules and limits

- The word is a verb or a short verb phrase from the string table. No length limit is fixed until T-046 sets the
  strings; the longest D carries is "Share today's edition", and its Kannada and Urdu forms are longer.
- A long word wraps inside the button to a second line and the button grows; it is never cut or shrunk.
- Busy and done words are their own strings ("Following…", "Unfollowing…", "Following"), translated with the rest.
- In Urdu the word sets at weight 400 (Nastaliq's joins break above it), so main and outlined differ by fill and edge,
  and busy by its word. In Devanagari and Kannada the word keeps its script's floor (step `2`).
- An icon never replaces the word. A button with only an icon does not exist in this system.

## Accessibility

- **Role and name.** `<button type="button">`, or `<a href>` when it navigates. The name is the visible word; the
  icon is `aria-hidden`. A toggle's name is its changing word, with no `aria-pressed` (Variants). Busy carries
  `aria-busy="true"`.
- **Share's result.** Share says what happened beside itself, never in a toast: an empty `role="status"` line is
  drawn with the button, so its first change is announced; "Link copied" fills it, and a failed copy puts one line
  in it with `role="alert"`. The next action empties it.
- **Keyboard.** Enter and Space press a button; Enter follows a link. An unavailable button is reached by Tab and
  does nothing when pressed, so its reason can be read.
- **Focus ring.** 2 px `semantic.{theme}.focus` (`primitive.stroke.ring`), offset `primitive.stroke.ring-offset`,
  corners `primitive.radius.ring`, as an `outline` (forced colours: `Highlight`), with its
  `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`) outside it. Ring on ground 16.63 · 16.30, on
  raised-2 (a sheet) 14.28 · 18.25.
- **Focus not obscured (2.4.11).** The floating bar never covers a focused button (`scroll-padding-block-end`).
- **Target and gap.** At least 44 × 44 (measured: smallest `button.btn` 84.5 × 44, `a.btn` 99.6 × 44). Separate
  buttons keep at least `primitive.space.2` apart (measured in a button row at 390: 8, passes).
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px a row of buttons wraps; at 200% text and with text spacing
  overridden a long word wraps inside its button, which grows (its height is a minimum). Text spacing is not
  measured yet.
- **Contrast** (dark · light): main word, ground on ink 16.63 · 16.30; main pressed, ground on ink-2 8.37 · 6.85;
  outlined word and edge, ink on ground 16.63 · 16.30; unavailable word, ink-2 on ground 8.37 · 6.85, its edge ink-3
  on ground 5.83 · 5.27 (non-text, 3:1 required); ink on the hover flood 13.35 · 13.99 ([phase-2a.md](../measurements/phase-2a.md) §3, the same
  flood on a chip).
- **Reduced motion.** `component.press.scale` becomes 1 and `primitive.duration.press` 0: the press is colour only.

## Right and wrong uses

Right:
- Next at the foot of a happening, filled; Previous beside it, outlined.
- Follow outlined at the end of a story's span line, turning to "Following" when pressed.
- Share today's edition unavailable before the edition is ready, with "Today's edition is not ready yet." beside it.
- Try again, outlined, under one line that says the load failed.
- Clear as a quiet text control inside the search field.

Wrong:
- Two filled buttons on one screen.
- A spinner in place of the word while busy.
- A lens hue on a button, or any hue: a button is ink.
- Greying a button with no reason shown.
- A capsule used as a tag or a label: the capsule is a control's shape and nothing else's.

## Native note

- **Press.** A custom button style reads the pressed flag (SwiftUI `ButtonStyle` `isPressed`; Compose
  `interactionSource`) to scale to `component.press.scale` and change the fill. No tap highlight of the platform's own.
- **Busy.** The word change is what a screen reader hears; where the platform does not re-read a changed label,
  post an announcement with the new word.
- **Unavailable.** The platform's disabled flag reads as "dimmed" and blocks the press; the reason stays visible
  text beside the button and is its accessibility hint.
- **Targets.** 44 pt on iOS, 48 dp on Android (the platform's own minimum).
- **Re-measure on a device:** the label at the largest Dynamic Type size (it must wrap, never clip); the press
  feel at 120 ms; the ink-2 pressed fill on OLED black.

## Open

- The interface icon's sizes (20 px, 16 px) and stroke (1.75) have no token (phase 4a).
- **D differs from the token set:** the outlined button's pressed flood is a literal 11% in both themes, where the
  hover flood is `flood-reader` (11% dark, 7% light). Tokenise it, and measure ink on the light 11% flood (phase 4a).
- DESIGN.md lists the disabled state as undecided (Open items, phase 2b); this spec takes D's form (focusable,
  `aria-disabled`, reason beside it) for the founder to confirm in 2b.
- Hover, selected (a toggle that is on) and error: not yet drawn in D: gallery, phase 4a.
- Button word lengths are not fixed until T-046 sets the strings.
