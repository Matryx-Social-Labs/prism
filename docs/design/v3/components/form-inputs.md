# Form inputs

## Purpose

Form inputs are the few places where a reader tells Prism something: an email address, a time for the daily
edition, whether a story's alerts are on, how often an email comes, which languages to read the news in. There are
four: a **text field** (the email field), a **select** (the daily time, the interface language), a **switch** (a
setting that takes effect the moment it is pressed) and **choice rows** (one of a few, or several of a list). A
choice inside a settings row of `/you` applies at once and is announced; a choice inside a task sheet waits for its
action, Save or Turn on (ruling R4, README decision 44). Every state is said in words: a label above every input, the switch's "On" or "Off",
an error as a sentence under its field. The 2 px ink edge means chosen and nothing else, so an error never borrows
it. The search field is not here: it is [`search.md`](search.md)'s.

## References

File: `~/prism-program/design-refs/components/form-inputs.md` (9 mobile, 3 of them reused from `input.md`; 6
desktop, 2 reused; the web query returned mostly form builders). The file's gaps are kept: no true disabled text
field and no help line paired with an error appear in any reference.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Deepstash | a switch row: the label, one help line under it, the control at the end | the dark switch as the only cue: here a word too |
| mobile | BitePal | a one-of group for a choice, a switch for on and off | the green fill as the sole cue |
| mobile | Air NZ | a quiet heading over each group; a help line under each switch row | the teal fill |
| mobile | Uxcel | a value shown at the row's end | the icons on each row |
| mobile | Otter AI | gating said in words | the segmented Default / Light / Dark (DESIGN.md: no segmented control but the lens bar) |
| mobile | Instacart | the error as a sentence under the field | the red border and warning icon |
| mobile | Cal AI | | a red label as the only error cue; a disabled action while invalid |
| desktop | Tines | the label above the field, the help under it | the builder chrome |
| desktop | Coda | a choice list as rows | the heavy fills |
| desktop | Pi | a check on a chosen item of a list | the green fill; the asterisk as the only "required" |
| desktop | Mindtrip | one sentence per rule under the field | the emoji and the red-only cue |
| desktop | Substack, OpenAI Platform | the sentence under the field | the icon inside the field; the red label |

**Phone and desktop.** On a phone the settings are rows (the label, its sentence, the control at the row's end, the
whole row the 44 px target) and a field runs the column's width with its label above it; a select opens the
platform's own picker. On desktop the same rows and fields sit in a narrower column, in a sheet at most
`component.sheet.width` or in `/you`'s column (templates.md places `/you`: one 680 column at the start edge); a select opens the browser's list. Same on
both: the label above and never the placeholder, the help under the field, the error as words under it, state in
words. No reference's hue-only error or hue-only switch is taken.

## Anatomy

DOM (D's `ui.js`): `UI.textField` → `div.tf` > `label.label` + `input.tf-i` + `p.tf-h` (help) +
`p.tf-h[role=status]` (busy, empty unless busy) + `p.state[role=alert]` (error, empty unless there is one); the input's
`aria-describedby` names the help, the status and the alert, always (an empty one adds nothing); `UI.select` → `div.tf` > `label.label` + `span.sel-row` > `span.sel` (`select` + the chevron icon) +
`span.facts` (text beside it); `UI.switchRow` → `button.sw[role=switch][aria-checked]` > `span.sw-l` + `span.sw-d` +
`span.sw-c[aria-hidden]` (`span.sw-w`, the two words, + `span.sw-t`, the capsule); `UI.choices` →
`fieldset.chs` > `legend.label` (or `aria-labelledby` the sheet's title) + `p.sec-l` + `div.ch-list` > `label.ch`
(`input.vh` + `span.ch-t` + the check icon).

| part | token |
|---|---|
| label | `.label`: the text voice, `semantic.role.meta`, `primitive.fontWeight.strong`, `semantic.{theme}.ink` (Urdu 400); above the input, `primitive.space.1` gap |
| text field | fill `semantic.{theme}.raised`; edge `primitive.stroke.hairline` in `semantic.{theme}.ink-3`; corners `primitive.radius.field`; padding-inline `primitive.space.4`; at least 48 px tall (no token, Open 4); the text voice at `semantic.role.src` in `ink`, leading 1.3 (no token, Open 4); never glass |
| help | `.tf-h`: `semantic.role.meta` in `ink-2`, under the field; it stays when an error shows |
| error | `p.state` in `role="alert"`: the text voice at `semantic.role.small`, `primitive.fontWeight.text` (400, never set like a label), `ink`; under the help when there is one, else under the field, by the field's own gap `primitive.space.1`; the next field's label stands `primitive.space.5` below, so the error groups with its own field; the edge stays the `ink-3` hairline |
| select | the small field: `primitive.radius.field`, the `ink-3` hairline, `raised`, at least `primitive.size.target` tall; padding-inline-end makes room for the chevron (`primitive.size.icon-small`, `ink-2`, `primitive.space.4` from the inline end); `appearance: none` on a native `<select>` |
| beside a select | `span.facts` (the zone, "IST"), `primitive.space.3` after it |
| switch row | the whole row is the button: at least `primitive.size.target`, padding `primitive.space.2` taken back by an equal negative margin, corners `primitive.radius.record`; the label `semantic.role.ui` 600 in `ink`, its sentence `semantic.role.meta` in `ink-2`, gap `primitive.space.1` by `primitive.space.4` |
| state word | "On" or "Off", `semantic.role.meta`, `ink-2` off and `ink` on; both words stacked in one cell so the width is the longer word's; the control leading, never 1 |
| capsule | `primitive.size.target` by `primitive.space.6`, edge `primitive.stroke.outline` in `ink-3`, corners `primitive.radius.control`; knob a `primitive.space.4` disc in `ink-2` at the inline start, `primitive.space.1` in. On: the knob is the seat at the inline end, the track `flood-hover` with a 2 px `ink` edge (DESIGN.md Motion, the prototype's `switch`) |
| choice group | `fieldset` with its `legend` (`.label`, `ink`), or, where a sheet's title is the question, no legend and `aria-labelledby` the title's id (no fieldset is left without a name); the sentence `.sec-l` (`semantic.role.small`, `ink-2`) names the group's rule and describes it |
| choice row | `label.ch`: at least `primitive.size.target`, padding `primitive.space.2` by `primitive.space.3`, gap `primitive.space.3`, corners `primitive.radius.record`; the text voice `semantic.role.ui`, `ink-2` at rest; a second line `semantic.role.meta` in `ink-2` (leading 1.4, no token); a hairline in `hair` between rows; the real input visually hidden |
| chosen row | `ink`, `primitive.fontWeight.strong` (Urdu `primitive.fontWeight.text`: the seat alone), on the lit seat, whose rim is the 2 px `ink` edge (DESIGN.md The lit seat); the hairline beside it hidden. Multiple: a seat per chosen row, and the check icon (`primitive.size.icon`, stroke `primitive.stroke.icon`) at the row's end too |
| press and hover (switch, choice row) | the press `flood-press` over the row, at once (README decision 127); the hover `flood-hover` over the row, gated to `(hover: hover) and (pointer: fine)` |

## Variants

- **Text field (email).** `type="email"`, `autocomplete="email"`, `dir="auto"`. Spec 03's email way on: in the
  explanation when the browser cannot notify, and in `/you` · Email when signed out.
- **Select.** The daily time (`Time`, half-hours 07:00 to 21:30, the zone printed beside it as text, not part of
  the value: spec 03), and `Read Prism in` on `/you` (each language by its own name, with its `lang`: spec 04).
- **Switch.** Only where the press takes effect at once (ruling B1, DESIGN.md Lines): `Alerts for this story` in
  what opens from `Following` (spec 02), and `/you`'s settings (spec 03's daily edition, Stories you follow, Per
  story; spec 02's privacy switch).
- **Choice rows, single.** One of a few: spec 03's Email `Daily · Weekly · Off` and `Theme` (`System · Light ·
  Dark`) on `/you`, which apply at once with `Saving…` in the group's status (R4); spec 04's `Read Prism in` in
  onboarding, which applies at once by re-rendering the step. The edge and the weight mark the chosen row; no check
  (the lens sheet's chosen row is the same form).
- **Choice rows, multiple.** Several of a list, settled by a later action: spec 04's `Read the news in` (Save,
  Cancel) and spec 03's explanation (Turn on, Not now; ruling F1, R1). The check and the edge; the group says in
  words that several may be chosen (spec 04's sentence does; the explanation's group, named by its sheet's title,
  says `Choose any that apply.`, PRODUCT.md V-40).

## States

Every input here sits in place: none arrives or leaves (a gated switch's sheet is [`sheet.md`](sheet.md)'s). Hover
answers only under `(hover: hover) and (pointer: fine)`; press answers on touch. Reduced motion sets every duration to
0 and every scale to 1 and keeps `--t-hold` and `--t-press-min` (README decision 126). A pin opens the reference
prototype held in that state. The sheet's choice rows are [`sheet.md`](sheet.md)'s and take the choice rows' states.

| state | text field and select | switch and gated switch | choice rows | prototype |
|---|---|---|---|---|
| default | the label, the empty or filled field, the help | the word "Off" or "On", the capsule; a gated switch draws its stored value and says it at the end of its description | rows in `--ink-2`, the chosen one on the seat | the blocks `text-field`, `select`, `switch`, `gated-switch`, `choice-row` |
| hover | the field's `--outline` edge turns `--ink-2`, at once | the track's `--outline` edge turns `--ink`; on, the track also takes `--flood-press`; the gated switch the same | `--flood-hover` over the row, at once | [field](../interaction/prototype.html?pin=text-field:hover), [select](../interaction/prototype.html?pin=select:hover), [switch](../interaction/prototype.html?pin=switch:hover), [gated](../interaction/prototype.html?pin=gated-switch:hover), [rows](../interaction/prototype.html?pin=choice-row:hover) |
| pressed | a text field: does not apply: a press focuses it. A select: `--flood-press` at once, held at least `--t-press-min` | the knob squashes to `--knob-squash` over `--t-squash` (reduced motion: no squash); the gated switch the same, and its knob does not travel | `--flood-press` over the row, at once, held at least `--t-press-min` (README decision 127) | [select](../interaction/prototype.html?pin=select:pressed), [switch](../interaction/prototype.html?pin=switch:pressed), [gated](../interaction/prototype.html?pin=gated-switch:pressed), [rows](../interaction/prototype.html?pin=choice-row:pressed) |
| focus | the ring (`--ring`, `--ring-offset`, its `--ring-halo`) on the field's own corners, `--r-field`; the edge stays the hairline | the ring and its halo round the row, `--r-ring` | the ring and its halo on the row, never on the hidden input; a single choice draws it on the chosen row, with the seat inside the ring | [field](../interaction/prototype.html?pin=text-field:focus), [select](../interaction/prototype.html?pin=select:focus), [switch](../interaction/prototype.html?pin=switch:focus), [gated](../interaction/prototype.html?pin=gated-switch:focus), [rows](../interaction/prototype.html?pin=choice-row:focus) |
| disabled | does not apply: only a button is ever disabled (DESIGN.md Numbers) | does not apply: a switch the browser blocks is the gated switch. It stays operable and opens spec 03's explanation: a button with `aria-haspopup="dialog"`, not `role="switch"`; it does not move (README decision 55) | does not apply: a row is never disabled | the table's reasons, under each block |
| busy | "Saving…" replaces the help, in `--ink`, in the field's polite status (`role="status"`, in the page empty before); the input `readonly` (spec 03); the action's own busy ring is [`button.md`](button.md)'s. A select at once on `/you` (`Time`): "Saving…" in the row's own status line (`p.lr-st`, in the page empty before), and the busy ring runs round the select toward `--busy-reach` over `--t-busy`, once, and rests where it stopped | the knob's ring toward `--busy-reach` over `--t-busy`, once, and spec 03's "Saving…" in place of the sentence. A gated switch has no busy: it opens its sheet at once | the group `aria-busy="true"` and the chosen seat's ring toward `--busy-reach` over `--t-busy`; in a settings row (R4) "Saving…" in the group's status line, in the page empty before; in a task sheet the sheet's action goes busy | [field](../interaction/prototype.html?pin=text-field:busy), [select](../interaction/prototype.html?pin=select:busy), [switch](../interaction/prototype.html?pin=switch:busy), [rows](../interaction/prototype.html?pin=choice-row:busy) |
| done | the help says where the mail goes, `These will come to {address}.`, fading in over `--t-fade`; the action's ring closes over `--t-fade`, rests a third of `--t-hold`, then goes. A select: the ring closes the same, and the daily switch's sentence prints the new time over `--t-fade` | the knob's ring closes over `--t-fade`, rests a third of `--t-hold`, then goes; On or Off stays. A gated switch's result is its sheet: it rises over `--t-sheet` · `--ease-drawer` by `--sheet-shift` with its `--lip-h` lip under 1024, and fades in over `--t-fade` from 1024; the knob does not move | the seat's ring closes over `--t-fade`, rests a third of `--t-hold`, then goes; the chosen row stays | [field](../interaction/prototype.html?pin=text-field:done), [select](../interaction/prototype.html?pin=select:done), [switch](../interaction/prototype.html?pin=switch:done), [gated](../interaction/prototype.html?pin=gated-switch:done), [rows](../interaction/prototype.html?pin=choice-row:done) |
| selected | the select shows its chosen option; a text field has no selected state | on: the knob is the seat and travels to the inline end on `--t-seat` · `--ease-seat` (by keyboard and with reduced motion, at once); the track takes `--flood-hover` and the `--rule` ink edge; the word "On" in `--ink`. A gated switch draws its stored value the same and never moves | the lit seat: its `--seat-rim-c` ink rim, weakest at `--rim-lo`, travels to the row on `--t-seat` · `--ease-seat` and first lights from `--seat-from` over `--t-magnify` (by keyboard and with reduced motion, at once); the words `--ink`, 600 (Urdu 400: the seat alone); multiple: a seat per chosen row, and the check | [select](../interaction/prototype.html?pin=select:selected), [switch](../interaction/prototype.html?pin=switch:selected), [gated](../interaction/prototype.html?pin=gated-switch:selected), [rows](../interaction/prototype.html?pin=choice-row:selected) |
| empty | an empty field shows its label and help; the placeholder is never the label (D draws none) | does not apply: a switch is always on or off | a multiple choice with none chosen is a valid answer where its sentence says so ("Choose none to see every language", spec 04) | the default blocks |
| error | the words written into the field's `role="alert"` (in the page empty before), under the help, which stays: the info icon, then the words in `--ink` at `--fs-2`; `aria-invalid="true"` on the input; the edge stays the hairline, never a 2 px edge ("Enter a valid email address.", spec 03). A select that could not save: "That did not save. Try again." under the row, and the select returns to what it was | could not save: "That did not save. Try again." in the alert under the row, and the switch returns to what it was (spec 03). A gated switch has no error: opening a sheet cannot fail | the same, above the rows; the choice returns to what it was | [field](../interaction/prototype.html?pin=text-field:error), [select](../interaction/prototype.html?pin=select:error), [switch](../interaction/prototype.html?pin=switch:error), [rows](../interaction/prototype.html?pin=choice-row:error) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 with 200% text the inputs stay inside 320 and nothing in an input scrolls sideways ([phase-2c.md](../measurements/phase-2c.md), Fields; the masthead's wordmark does not, DESIGN.md Open items) |
| compact | a field runs its column's width; a switch row and a choice row run the column's width, the row the target; a select is as wide as its longest option |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | in a task sheet at most `component.sheet.width` ([`sheet.md`](sheet.md)); on `/you`, one 680 column at the start edge (templates.md) |
| expanded-wide | as expanded |

## Content rules and limits

- **A label above every input**, in words, never the placeholder alone (DESIGN.md Size classes). A choice group's
  `legend` is its question (`Email`); in a task sheet whose title is the question it goes (`Read the news in`).
- **Help and error are sentences.** One help line under a field; the error under it in the same column, in the
  spec's words ("Enter a valid email address."), after the info icon, in `ink`. Never hue, never the icon alone, no 2 px edge.
- **The switch's word is the state.** "On" and "Off" are new strings (ruling B1), English in every language until
  T-046. The knob's place and the fill repeat the word and never replace it.
- **A switch only where the press takes effect at once.** A setting that waits for Turn on or Save is choice rows,
  so no word says "On" for something that is not on (ruling F1).
- **At once in a settings row, on its action in a task sheet** (R4). A switch, a select or single choice rows in a
  row of `/you` save on the press and say so (`Saving…` in a status line there from the start; on failure "That did
  not save. Try again." under the row or the group, the control returned to what it was). The same rows inside a
  task sheet change nothing until its action (`Save`, `Turn on`); Cancel, Escape and the scrim leave what was
  stored. A switch whose press needs a permission not yet given does not move: it opens spec 03's explanation (R5).
- **A multiple choice says so in words** (DESIGN.md Lines): spec 04's sentence does it for languages; elsewhere
  `Choose any that apply.` (PRODUCT.md V-40).
- **Lengths.** None is fixed by DESIGN.md or D. Labels, sentences and choices wrap and are never cut; the state
  word keeps the longer word's width so a long translation never moves the capsule.
- **Devanagari and Kannada.** The script's floor and leading (`primitive.lineHeight.indic`) on every line; a
  language's own name in a select or a row carries its `lang`.
- **Urdu and right to left.** The capsule and the knob mirror (the knob starts at the right); the chevron sits at
  the left; a run's edges mirror; every weight is 400, so in Urdu a chosen row is told by its edge and, in a
  multiple choice, its check; the chosen row stays at 400 too. An English fallback inside an Urdu page is isolated
  (LRI … PDI) so its full stop stays at its end. The email field takes `dir="auto"` (Open 6).
- **English fallbacks** in a Hindi, Kannada or Urdu page carry `lang="en"` on the element that holds them (a label,
  a sentence, a choice, an error), so they are read in an English voice and set at the Latin size and leading
  (`primitive.lineHeight.latin` and the Latin size steps, under `[lang]:lang(en)`). In Urdu their weight stays 400
  (Open 5).
- **Worst cases.** At 200% text the switch's sentence wraps under its label and the capsule keeps the row's end;
  the time list runs 30 options.

## Accessibility

- **Roles and names.** A text field and a select are named by their `<label for>`. A switch is a `button` with
  `role="switch"` and `aria-checked`, named by its label (`aria-labelledby`), its sentence its description
  (`aria-describedby`, spec 02 and 03); the visible word and capsule are `aria-hidden`, since `aria-checked` says
  it. Choice rows are a `fieldset` named by its `legend`, or by the sheet's title through `aria-labelledby` (on the
  page 14 by a legend, 20 by a title, 0 without a name; phase-2c.md, Fix round after the final review), described by its sentence, with real `radio` or `checkbox` inputs, each
  row its input's `label` (spec 04).
- **Errors (3.3.1, 4.1.3).** The alert is in the DOM before the error, empty; the words are written into it; the
  input takes `aria-invalid="true"`, and its `aria-describedby` always names the alert (ruling M9). Measured on the
  18 text fields of `d/components-2c.html`: the alert present in 18 (empty in 13; the 5 error frames hold words),
  named by `aria-describedby` in 18 ([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews). The
  page's frames are static, so they cannot show the moment an alert fills; the reference prototype fills it live (`text-field`, error).
- **Busy (4.1.3).** "Saving…" sits in a polite status that is in the page from the start, empty, so it is
  announced; the input is `readonly` while busy (present in 18 of 18 fields, "Saving…" in the 3 busy frames).
- **Keyboard.** Tab reaches each input in DOM order; Space or Enter turns a switch; arrow keys move and choose
  inside a single choice (native radios); Space ticks a multiple choice's row. Focus stays where it was after a
  switch turns.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, with its ground halo; on a
  row, drawn on the row (DESIGN.md Lines). 0 clipped and 0 missing rings on `d/components-2c.html`.
- **Targets and gaps.** Every input and row at least 44 × 44: 333 controls on the page, 0 under 44 at every width
  in both themes (Fix round after the reviews); separate controls at least `primitive.space.2` apart; the rows of a group abut, each at least 44
  (README decision 19's rule for a list) ([phase-2c.md](../measurements/phase-2c.md), Switch and choice rows).
- **Focus and chosen.** Both use a 2 px ink line, so they are told apart by more than the line: the focus ring is a
  full outline at `primitive.stroke.ring-offset` with its ground halo and `primitive.radius.ring`; the chosen edge is
  inset, on `primitive.radius.record`, with no halo, plus the check in a multiple choice. In a single choice the
  arrow keys move and choose together (native radios), so focus never rests on an unchosen row while another is
  chosen (ruling X16). A focused row scrolls whole, ring and halo, into a scrolling sheet's view.
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 390, 768 and 1440, nor at 200% text at 320 inside
  the components (the page's wordmark overflows at 200% at 320, DESIGN.md Open items). With the 1.4.12 text spacing
  values: 0 px sideways and no clipped ink on five pages at 320 ([phase-2c.md](../measurements/phase-2c.md), Fix
  round after the reviews).
- **Forced colours.** The chosen row is Highlight with HighlightText on both its lines (the second line 14.37 dark
  scheme, 19.09 light, where it was 1.62 and 2.49), its check HighlightText; an off switch is a
  CanvasText edge and knob on a transparent track, an on switch a Highlight track and edge with a HighlightText
  knob (DESIGN.md Colour); the field's edge and the ring survive as border and outline
  ([phase-2c.md](../measurements/phase-2c.md), Forced colours).

| pair | dark | light | source |
|---|---|---|---|
| typed text: `ink` on `raised` | 15.20 | 17.49 | DESIGN.md |
| label, error: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md |
| help, sentence, off word: `ink-2` on `ground` | 8.37 | 6.85 | DESIGN.md |
| field edge against its fill (non-text) | 5.33 | 5.65 | DESIGN.md; [phase-2c.md](../measurements/phase-2c.md), Fields |
| field edge against the surface round it, least measured (non-text) | 5.01 | 5.27 | [phase-2c.md](../measurements/phase-2c.md), Fields |
| switch off: the track's edge, least (non-text) | 5.01 | 4.67 | [phase-2c.md](../measurements/phase-2c.md), Switch and choice rows |
| switch off: the knob (non-text) | 7.19 | 6.07 | the same |
| switch on: the track, and the knob against it (non-text) | 16.63 | 16.30 | the same |
| chosen row's 2 px edge (non-text) | 14.28 | 16.30 | the same |

- **Reduced motion.** The knob moves and the track changes at once (the transitions are 0 s, measured); the press
  shows by colour.

## Right and wrong uses

Right:
- `Alerts for this story` as a switch in what opens from `Following`, with "On" beside the capsule.
- `Email` as single choice rows `Daily · Weekly · Off` on `/you`, the chosen one with the 2 px edge, saved on the
  press with `Saving…` in the group's status.
- `Read the news in` as multiple choice rows with the check, its sentence above them, then Save and Cancel.
- The time as a native select with "IST" beside it as text.
- "Enter a valid email address." under the field's help, the edge unchanged, the next label well below it.

Wrong:
- A switch in spec 03's explanation, where nothing is on until Turn on.
- A field in error drawn with the 2 px ink edge, a red edge or an icon alone.
- Native radio circles or checkboxes drawn by the platform: an empty ring and a filled dot already mean one source
  and many.
- Three chosen rows drawn as three stacked boxes.
- A placeholder as a field's only label, or a disabled field.
- An error that sits as close to the next field's label as to its own field, or one set at 600 like a label.
- A custom single choice where focus can rest on an unchosen row (roving focus without selection): the ring and the
  chosen edge would then be the only difference.

## Native note

| web | native |
|---|---|
| text field, `type="email"` | iOS `TextField` with `.keyboardType(.emailAddress)`, `.textContentType(.emailAddress)`; Android `OutlinedTextField` with `KeyboardType.Email`, the help as `supportingText` |
| the error under it, `aria-invalid` | the same sentence under the field; iOS posts it as an announcement; Compose `isError` with `Modifier.semantics { error(...) }`. No red edge: the edge stays `ink-3` |
| native `<select>` | iOS `Picker` with the menu style; Android `ExposedDropdownMenuBox`; the time is the same list of half-hours, not a free time picker |
| switch with its word | iOS `Toggle` (it announces on and off itself; the word is drawn beside it); Compose `Switch` with `Modifier.toggleable(role = Role.Switch)` on the row. The system switch's colours are set to the capsule's: `ink` track on, `ink-3` edge off |
| choice rows | SwiftUI a `List` row per choice with the selected trait (`.isSelected`) and the 2 px edge drawn on the row; Compose `Modifier.selectableGroup()` with `selectable(role = Role.RadioButton)` or `toggleable(role = Role.Checkbox)` per row |

Re-measure on a device: the capsule and its word at the largest Dynamic Type and font scale; the system switch's
own colours against `ground` in both themes; that VoiceOver and TalkBack read a choice row's state once, not the
hidden input and the row twice; the email keyboard; the picker's list in Urdu.

## Open

Differences from `docs/design/specs/02-follow.md`, `03-notifications.md` and `04-language.md`, which are not edited:

1. **Spec 03's explanation has "two switches"**, the one the reader came for first and on. Here they are multiple
   choice rows (ruling F1: a switch there says "On" before Turn on is pressed or the browser allows it). Spec 03's
   "Both switches off" state becomes neither row chosen, with the same line `Choose at least one, or Not now.` A
   founder question, with the critic's reason.
2. **Spec 03 and spec 02: turning a switch on with no permission yet** opens the explanation, so that press does not
   take effect at once. Ruled (R5, README decision 45): the switch does not move and turns on only when permission
   is granted. Built on `/you` (`d/you.html?device=off|blocked`); from Following's panel (the panel closes first,
   then the sheet) not built (Open: T-083).

Other open items:

3. **The explanation's sentence saying several may be chosen**: answered by PRODUCT.md V-40, `Choose any that
   apply.`, built in phase 2d-i as the group's description; the group keeps its name from the sheet's title (ruling
   X11).
4. **No token** for the text field's 48 px height, its text's 1.3 leading or a choice row's second-line 1.4 leading.
   Phase 4a.
5. **"On" and "Off"** are derived from spec 03's wording, not spec strings; English in every language (ruling B7).
   Inside a Hindi or Urdu page an English fallback is marked: `lang="en"` on the element that holds it, the Latin
   size and leading under `[lang]:lang(en)` (190 unmarked runs on the page before, 10 after, and those 10 are Hindi
   and Urdu sentences holding a Latin name). In Urdu the weight rule (`:lang(ur)`, a descendant selector) still sets
   400 on an English label; setting it by the element's own language would move weights on many controls, so it is
   left. T-046 for the words.
6. **The email field in an Urdu page** takes `dir="auto"`, so an empty or template value starts at the right;
   `dir="ltr"` for an address is proposed (the critic, below its bar). Phase 4a.
7. **When a field is checked** (on leaving it, or on the sheet's action) is not decided in D. Every field draws its
   alert empty; the error frames hold their words, as static frames. Open: T-083; the reference prototype draws the
   moment it fills (`text-field`, error).
8. **"Saving…" for a switch or a select**, and "That did not save. Try again." under a changed switch or select row:
   drawn on `d/components-2d.html` (phase 2d-i) and, for `Time`, live in `d/you.html`; a switch in the page redraws
   at once with no busy word; the reference prototype draws the switch's busy, done and error live.
9. **The check marks a chosen row, "Read" and a done toast.** Settled in DESIGN.md Iconography: the check means
   "yes" and never stands alone; it sits beside the word or the edge that says what is affirmed ("Read"; a chosen
   row's label and edge; a toast's sentence). One icon, one meaning.
10. **Closed in 3a: medium.** `/you`'s settings page is [`settings-row.md`](settings-row.md) and
    [`../pages/settings.md`](../pages/settings.md) (phase 2d-i); its column is one 680 column at the masthead's start edge (templates.md).
11. **Text metrics were measured with web fonts blocked** in most runs (fallback fonts); widths, lines and heights
    need a re-measure with the fonts loaded in phase 4a.
12. **Closed: "Read Prism in" changed the page on an arrow press** (in Chromium on Windows and Linux an arrow key on
    a closed select changes the value). Since phase 2d-i's fix round a pointer's choice applies at once and an arrow
    key's waits for Enter or for focus to leave the select (3.2.2, ruling F10); the reload returns focus to it.
13. **Switches side by side** on the board are 4 px apart (the row's negative margin); the 8 px rule holds for the
    visible capsule and for stacked rows. A board gap, phase 4a.
14. **An unchosen choice row has no visible boundary** (accessibility review M6, 1.4.11, 3.3.2): `.ch` draws no edge
    and no box until chosen, so in "Choose any that apply" a row's being tickable shows only on focus. The chosen
    row's edge and check make the state perceivable; the empty row as a control is not. Phase
    2c's drawn comparison chose this form and phase 2d-i keeps it (ruling F12); a 3:1 empty box (`ink-3`) on every
    row is the proposal. Owner: phase 4a.
