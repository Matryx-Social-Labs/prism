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
| icon (optional, before the word) | an interface icon from the line set at `primitive.size.icon` (`icon-small` 16), stroke `primitive.stroke.icon`, gap `primitive.space.2` |
| hover flood (outlined, quiet) | ink mixed at `flood-hover` (`--flood-hover`, 11% dark, 7% light; decision 127) |
| hover fill (main) | ink at `component.press.main-hover` (`--main-hover`) over the ground |
| press | `component.press.scale`, gives in `primitive.duration.squash`, returns in `primitive.duration.press`, held at least `primitive.duration.press-min` |
| pressed flood (outlined, quiet) | ink mixed at `flood-press` (`--flood-press`, 18% dark, 12% light; decision 127) |
| pressed fill (main) | ink at `component.press.main-pressed` (`--main-press`) |
| on (a toggle) | the outline becomes the lit rim, `component.seat.control-rim-width` (`--seat-rim-c`, 2 px); the body stays clear (decision 116) |
| unavailable | edge `semantic.{theme}.ink-3`, word `semantic.{theme}.ink-2`, no fill |
| row of buttons | gap `primitive.space.2` between lines, `primitive.space.3` between buttons |

## Variants

- **Main** (`.btn--main`): filled ink. One per screen at most: Next and End at the foot of a happening, Ask on a
  record. Its hover lightens the fill (`--main-hover`); it takes no flood.
- **Outlined** (`.btn`): every other action. Follow, Share, the End's follow prompt, Try again.
- **Toggle**: an outlined button whose word says the state: Follow, then "Following". Pressing "Following" opens
  what opens from it (spec 02): the alerts switch and Unfollow ([`follow-control.md`](follow-control.md)). D's
  Follow, outlined on every surface, as wide as its longest word in every language, busy in place. It carries **no `aria-pressed`**: the changing word is the state, as DESIGN.md's "words carry state"
  and its vocabulary ("Follow") ask, and a changing label with `aria-pressed` would announce the state twice.
- **With an icon**: an icon before the word (Share, Close, Previous). The icon mirrors in a right-to-left page when
  it points.
- **Quiet control with icon** (`.tb`): the icon and its word, no edge and no fill, for the top bar's way back, Share
  and Menu ([`navigation.md`](navigation.md)). Gap and inline padding `primitive.space.2`, at least
  `primitive.size.target` either way; the word in the text voice at `semantic.role.ui`, `primitive.fontWeight.text`,
  `ink`; the top bar's side padding is `component.shell.topbar-padding`. Hover, the `flood-hover` flood; pressed,
  the `flood-press` tone over the target in the shape `primitive.radius.control` and the press scale; an opener
  (Menu) keeps `flood-press` while its panel is open; focus, the ring and its halo. It is what this
  system has in place of an icon button ([`icon-button.md`](icon-button.md)).
- **Quiet text control** (`.linkish`): an underlined word with no edge, for an action inside a line or a field
  (Clear). It keeps the 44 px target.
- **As a link**: an `a` styled as a button when it navigates (Next to the next happening). It keeps every rule here.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html)): the main button
is its Save, outlined its Share today's edition and Try again, the quiet control with icon its Menu, the quiet text
control its Clear. Tones run on `--t-fade` · `--ease-out`; a press gives in `--t-squash`, returns in `--t-press` and
is held at least `--t-press-min`. Reduced motion: every duration 0 and `--press-scale` 1, so a press is colour only;
`--t-hold` and `--t-press-min` are reading times and keep their values.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the blocks above |
| hover | gated to `(hover: hover) and (pointer: fine)`. Main: the fill eases to ink at `--main-hover` over `--ground`, never the flood. Outlined and quiet with icon: the ink flood at `--flood-hover` over the target. Quiet text: its underline turns from `--ink-3` to `currentColor` (`--underline`, `--underline-offset`) | [main](../interaction/prototype.html?pin=main-button:hover) · [outlined](../interaction/prototype.html?pin=outlined-button:hover) · [quiet icon](../interaction/prototype.html?pin=quiet-icon-control:hover) · [quiet text](../interaction/prototype.html?pin=quiet-text-control:hover) |
| pressed | main: the fill to ink at `--main-press` and the scale to `--press-scale`; outlined and both quiet controls: the ink flood at `--flood-press` and `--press-scale` | [main](../interaction/prototype.html?pin=main-button:pressed) · [outlined](../interaction/prototype.html?pin=outlined-button:pressed) · [quiet icon](../interaction/prototype.html?pin=quiet-icon-control:pressed) · [quiet text](../interaction/prototype.html?pin=quiet-text-control:pressed) |
| focus | the `--ring` ink ring, offset `--ring-offset`, corners `--r-ring`, with its `--ring-halo` ground halo outside it | [main](../interaction/prototype.html?pin=main-button:focus) · [outlined](../interaction/prototype.html?pin=outlined-button:focus) · [quiet icon](../interaction/prototype.html?pin=quiet-icon-control:focus) · [quiet text](../interaction/prototype.html?pin=quiet-text-control:focus) |
| disabled | main: `aria-disabled="true"`, the edge `--outline` in `--ink-3`, the word `--ink-2`, no fill, no press; it stays focusable and its reason is visible text under it, joined by `aria-describedby` (drawn on Turn on). Outlined: does not apply on its own: Share is always available, and an outlined verb is `aria-disabled` only while busy. Quiet with icon: does not apply, because Menu and Back are never unavailable. Quiet text: does not apply, because Clear is left out while the field is empty | [main](../interaction/prototype.html?pin=main-button:disabled) |
| busy | the word becomes the verb in progress ("Saving…", "Following…"), `aria-busy="true"`, the same box, a second press ignored; a ring runs once toward `--busy-reach` over `--t-busy` and rests where it stopped if the work outlasts it (main: in `--ground` inside its edge; outlined: the seat's ring; quiet text: round its target). No spinner, nothing loops; under reduced motion the ring stands at its reach. Quiet with icon: does not apply, because it acts at once: it opens or navigates | [main](../interaction/prototype.html?pin=main-button:busy) · [outlined](../interaction/prototype.html?pin=outlined-button:busy) · [quiet text](../interaction/prototype.html?pin=quiet-text-control:busy) |
| selected | outlined, a toggle that is on: the outline becomes the lit rim (`--seat-rim-c`, its weakest arc at `--rim-lo`), lighting from `--seat-from` over `--t-magnify` and moving on `--t-seat` · `--ease-seat`; the body stays clear and the word says the state; Follow is the one toggle ([`follow-control.md`](follow-control.md)). Quiet with icon, an opener: `--flood-press` held while its panel is open (`aria-expanded="true"`). Main and quiet text: does not apply: each is an action, never a choice | [outlined](../interaction/prototype.html?pin=outlined-button:selected) · [quiet icon](../interaction/prototype.html?pin=quiet-icon-control:selected) |
| done | main: the ring closes over `--t-fade`, rests, then goes (`--t-hold`). Outlined: the same, and a changed word stays `--t-hold` (Share's check and "Link copied", the rim lit). Quiet text: Clear empties the field and focus is back in it. Quiet with icon: does not apply: an opening has no result of its own, the panel is it | [main](../interaction/prototype.html?pin=main-button:done) · [outlined](../interaction/prototype.html?pin=outlined-button:done) · [quiet text](../interaction/prototype.html?pin=quiet-text-control:done) |
| empty | does not apply: a button always carries its word | |
| error | main and outlined: the button returns to its earlier word and state, and one line under it says what failed: `--ink` words with the info icon at `--fs-2`, `role="alert"`, never a toast. Quiet with icon and quiet text: does not apply, because each acts on the device and nothing goes out to fail | [main](../interaction/prototype.html?pin=main-button:error) · [outlined](../interaction/prototype.html?pin=outlined-button:error) |

Arrive and leave do not apply: a button sits in the page; it is not a surface.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; a row of buttons wraps to a second line rather than shrink a button under its target |
| compact | as wide as the word plus `primitive.space.5` a side; at least `primitive.size.target` either way |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | as compact; the hover flood applies under a fine pointer |
| expanded-wide | as expanded |

The word's size is rem, so the button grows with the reader's text size; its height is a minimum, never fixed.

## Content rules and limits

- The word is a verb or a short verb phrase from the string table. No length limit is fixed until T-046 sets the
  strings; the longest D carries is "Share today's edition", and its Kannada and Urdu forms are longer.
- A long word wraps inside the button to a second line and the button grows; it is never cut or shrunk.
- Busy and done words are their own strings ("Following…", "Unfollowing…", "Following"), translated with the rest.
  They must differ by more than punctuation in every language: "Following…" and "Following" differ by the ellipsis
  alone, and so do D's Hindi and Urdu drafts, so the spoken name does not tell busy from done; `aria-busy` carries
  the state until T-046 settles the words ([`follow-control.md`](follow-control.md) Open 15).
- In Urdu the word sets at weight 400 (Nastaliq's joins break above it), so main and outlined differ by fill and edge,
  and busy by its word. In Devanagari and Kannada the word keeps its script's floor (step `2`).
- An icon never replaces the word. A button with only an icon does not exist in this system ([`icon-button.md`](icon-button.md)).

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
- **Contrast** (dark · light): main word, ground on ink 16.63 · 16.30; main pressed, ground on ink-2 8.37 · 6.85
  (measured on D's `ink-2` fill; on `--main-press` not re-measured, Open);
  outlined word and edge, ink on ground 16.63 · 16.30; unavailable word, ink-2 on ground 8.37 · 6.85, its edge ink-3
  on ground 5.83 · 5.27 (non-text, 3:1 required); ink on the hover flood 13.35 · 13.99 ([phase-2a.md](../measurements/phase-2a.md) §3, the same
  flood on a chip).
- **Reduced motion.** `component.press.scale` becomes 1 and `primitive.duration.press` 0: the press is colour only.

## Right and wrong uses

Right:
- Next at the foot of a happening, filled; Previous beside it, outlined.
- Follow outlined at the end of a story's span line, turning to "Following" when pressed, its outline the lit rim.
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
  feel at 120 ms; the `--main-press` pressed fill on OLED black.

## Open

- The floods are tokens now (decision 127: `--flood-hover`, `--flood-press`). Ink on the light `--flood-press` (12%)
  and ground on `--main-press` are not measured yet (phase 4a).
- DESIGN.md lists the disabled state as undecided (Open items, phase 2b); this spec takes D's form (focusable,
  `aria-disabled`, reason beside it) for the founder to confirm in 2b.
- Button word lengths are not fixed until T-046 sets the strings.
