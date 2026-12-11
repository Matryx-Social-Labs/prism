# Form inputs

## Purpose

Form inputs are the few places where a reader tells Prism something: an email address, a time for the daily
edition, whether a story's alerts are on, how often an email comes, which languages to read the news in. There are
four: a **text field** (the email field), a **select** (the daily time, the interface language), a **switch** (a
setting that takes effect the moment it is pressed) and **choice rows** (one of a few, or several of a list, settled
by a later Save or Turn on). Every state is said in words: a label above every input, the switch's "On" or "Off",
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
`component.sheet.width` or in `/you`'s column (phase 3 places `/you`); a select opens the browser's list. Same on
both: the label above and never the placeholder, the help under the field, the error as words under it, state in
words. No reference's hue-only error or hue-only switch is taken.

## Anatomy

DOM (D's `ui.js`): `UI.textField` → `div.tf` > `label.label` + `input.tf-i` + `p.tf-h` (help) + `p.state[role=alert]`
(error); `UI.select` → `div.tf` > `label.label` + `span.sel-row` > `span.sel` (`select` + the chevron icon) +
`span.facts` (text beside it); `UI.switchRow` → `button.sw[role=switch][aria-checked]` > `span.sw-l` + `span.sw-d` +
`span.sw-c[aria-hidden]` (`span.sw-w`, the two words, + `span.sw-t`, the capsule); `UI.choices` →
`fieldset.chs` > `legend.label` + `p.sec-l` + `div.ch-list` > `label.ch` (`input.vh` + `span.ch-t` + the check icon).

| part | token |
|---|---|
| label | `.label`: the text voice, `semantic.role.meta`, `primitive.fontWeight.strong`, `semantic.{theme}.ink` (Urdu 400); above the input, `primitive.space.1` gap |
| text field | fill `semantic.{theme}.raised`; edge `primitive.stroke.hairline` in `semantic.{theme}.ink-3`; corners `primitive.radius.field`; padding-inline `primitive.space.4`; at least 48 px tall (no token, Open 4); the text voice at `semantic.role.src` in `ink`, leading 1.3 (no token, Open 4); never glass |
| help | `.tf-h`: `semantic.role.meta` in `ink-2`, under the field |
| error | `p.state` in `role="alert"`: the text voice at `semantic.role.small`, 600, `ink` (Urdu 400), `primitive.space.1` under the field; the edge stays the `ink-3` hairline |
| select | the small field: `primitive.radius.field`, the `ink-3` hairline, `raised`, at least `primitive.size.target` tall; padding-inline-end makes room for the chevron (`primitive.size.icon-small`, `ink-2`, `primitive.space.4` from the inline end); `appearance: none` on a native `<select>` |
| beside a select | `span.facts` (the zone, "IST"), `primitive.space.3` after it |
| switch row | the whole row is the button: at least `primitive.size.target`, padding `primitive.space.2` taken back by an equal negative margin, corners `primitive.radius.record`; the label `semantic.role.ui` 600 in `ink`, its sentence `semantic.role.meta` in `ink-2`, gap `primitive.space.1` by `primitive.space.4` |
| state word | "On" or "Off", `semantic.role.meta`, `ink-2` off and `ink` on; both words stacked in one cell so the width is the longer word's; the control leading, never 1 |
| capsule | `primitive.size.target` by `primitive.space.6`, edge `primitive.stroke.outline` in `ink-3`, corners `primitive.radius.control`; knob a `primitive.space.4` disc in `ink-2` at the inline start, `primitive.space.1` in. On: the track `ink` (fill and edge), the knob `ground` at the inline end |
| choice group | `fieldset` with its `legend` (`.label`, `ink`), or no legend where a sheet's title names it; the sentence `.sec-l` (`semantic.role.small`, `ink-2`) names the group's rule and describes it |
| choice row | `label.ch`: at least `primitive.size.target`, padding `primitive.space.2` by `primitive.space.3`, gap `primitive.space.3`, corners `primitive.radius.record`; the text voice `semantic.role.ui`, `ink-2` at rest; a second line `semantic.role.meta` in `ink-2` (leading 1.4, no token); a hairline in `hair` between rows; the real input visually hidden |
| chosen row | `ink`, `primitive.fontWeight.strong`, an inset edge of `2 × primitive.stroke.hairline` in `ink`; the hairline beside it hidden. Multiple: the check icon (`primitive.size.icon`, stroke `primitive.stroke.icon`) at the row's end too, and a run of adjacent chosen rows draws one edge round the run |
| press and hover (switch, choice row) | the press 6% `ink` over the row, at once; the hover `semantic.{theme}.flood-reader` over the row, gated to `(hover: hover) and (pointer: fine)` |

## Variants

- **Text field (email).** `type="email"`, `autocomplete="email"`, `dir="auto"`. Spec 03's email way on: in the
  explanation when the browser cannot notify, and in `/you` · Email when signed out.
- **Select.** The daily time (`Time`, half-hours 07:00 to 21:30, the zone printed beside it as text, not part of
  the value: spec 03), and `Read Prism in` on `/you` (each language by its own name, with its `lang`: spec 04).
- **Switch.** Only where the press takes effect at once (ruling B1, DESIGN.md Lines): `Alerts for this story` in
  what opens from `Following` (spec 02), and `/you`'s settings (spec 03's daily edition, Stories you follow, Per
  story; spec 02's privacy switch).
- **Choice rows, single.** One of a few: spec 03's Email `Daily · Weekly · Off`, spec 04's `Read Prism in` in
  onboarding. The edge and the weight mark the chosen row; no check (the lens sheet's chosen row is the same form).
- **Choice rows, multiple.** Several of a list, settled by a later action: spec 04's `Read the news in` (Save,
  Cancel) and spec 03's explanation (Turn on, Not now; ruling F1). The check and the edge; the group says in words
  that several may be chosen.

## States

| state | text field and select | switch | choice rows | in D |
|---|---|---|---|---|
| default | the label, the empty or filled field, the help | the word "Off" or "On", the capsule | rows in `ink-2`, the chosen one marked | drawn |
| hover | does not apply: nothing changes under a pointer | the `flood-reader` tone over the row, gated | the same | in CSS |
| pressed | does not apply | 6% ink over the row, at once; the knob moves on `primitive.duration.press` | 6% ink over the row | drawn |
| focus | the edge turns `ink`, the 2 px ring and its ground halo, on the field's own corners | the ring and its halo round the row | the ring and its halo on the row, never on the hidden input; a chosen row keeps its own full edge inside the ring | drawn |
| disabled | does not apply: only a button is ever disabled (DESIGN.md Numbers). A switch the browser blocks stays operable and opens spec 03's explanation | as the field | as the field | |
| busy | "Saving…" replaces the help, in `ink`; the group `aria-busy="true"` (spec 03) | spec 03's "Saving…" in place of the sentence | not drawn: a choice is settled by its sheet's action, which goes busy | the field drawn; the switch's not yet drawn in D: gallery, phase 4a |
| selected | the select shows its chosen option; a field has no selected state | on: the `ink` track, the `ground` knob at the inline end, the word "On" in `ink` | single: the 2 px edge, `ink`, 600; multiple: the check too, a run as one edge | drawn, two and three adjacent rows in a run, right to left too |
| empty | an empty field shows its label and help; the placeholder is never the label (D draws none) | does not apply: a switch is always on or off | a multiple choice with none chosen is a valid answer where its sentence says so ("Choose none to see every language", spec 04) | drawn |
| error | the words under the field in its `role="alert"`, `aria-invalid="true"` and `aria-describedby` on the input; the edge stays the hairline, never the 2 px edge ("Enter a valid email address.", spec 03) | could not save: "That did not save. Try again." under the row, and the switch returns to what it was (spec 03) | the same, under the group | the field drawn; the others: not yet drawn in D: gallery, phase 4a |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 with 200% text the page stays 320 wide and nothing in an input scrolls sideways ([phase-2c.md](../measurements/phase-2c.md), Fields) |
| compact | a field runs its column's width; a switch row and a choice row run the column's width, the row the target; a select is as wide as its longest option |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | in a task sheet at most `component.sheet.width` ([`sheet.md`](sheet.md)); on `/you`, phase 3 places the column |
| expanded-wide | as expanded |

## Content rules and limits

- **A label above every input**, in words, never the placeholder alone (DESIGN.md Size classes). A choice group's
  `legend` is its question (`Email`, `Read the news in`); in a task sheet whose title is the question it may go.
- **Help and error are sentences.** One help line under a field; the error under it in the same column, in the
  spec's words ("Enter a valid email address."). No icon, no hue, no 2 px edge.
- **The switch's word is the state.** "On" and "Off" are new strings (ruling B1), English in every language until
  T-046. The knob's place and the fill repeat the word and never replace it.
- **A switch only where the press takes effect at once.** A setting that waits for Turn on or Save is choice rows,
  so no word says "On" for something that is not on (ruling F1).
- **A multiple choice says so in words** (DESIGN.md Lines): spec 04's sentence does it for languages.
- **Lengths.** None is fixed by DESIGN.md or D. Labels, sentences and choices wrap and are never cut; the state
  word keeps the longer word's width so a long translation never moves the capsule.
- **Devanagari and Kannada.** The script's floor and leading (`primitive.lineHeight.indic`) on every line; a
  language's own name in a select or a row carries its `lang`.
- **Urdu and right to left.** The capsule and the knob mirror (the knob starts at the right); the chevron sits at
  the left; a run's edges mirror; every weight is 400, so in Urdu a chosen row is told by its edge and, in a
  multiple choice, its check. An English fallback inside an Urdu page is isolated (LRI … PDI) so its full stop stays
  at its end. The email field takes `dir="auto"` (Open 6).
- **Worst cases.** At 200% text the switch's sentence wraps under its label and the capsule keeps the row's end;
  the time list runs 30 options.

## Accessibility

- **Roles and names.** A text field and a select are named by their `<label for>`. A switch is a `button` with
  `role="switch"` and `aria-checked`, named by its label (`aria-labelledby`), its sentence its description
  (`aria-describedby`, spec 02 and 03); the visible word and capsule are `aria-hidden`, since `aria-checked` says
  it. Choice rows are a `fieldset` named by its `legend` (or the sheet's title), described by its sentence, with
  real `radio` or `checkbox` inputs, each row its input's `label` (spec 04).
- **Errors (3.3.1, 4.1.3).** The alert is in the DOM before the error, empty; the words are written into it; the
  input takes `aria-invalid="true"` and `aria-describedby` pointing at it (ruling M9). Measured: both present and
  pointing at the alert directly after the field ([phase-2c.md](../measurements/phase-2c.md), Fields).
- **Keyboard.** Tab reaches each input in DOM order; Space or Enter turns a switch; arrow keys move and choose
  inside a single choice (native radios); Space ticks a multiple choice's row. Focus stays where it was after a
  switch turns.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, with its ground halo; on a
  row, drawn on the row (DESIGN.md Lines). 0 clipped and 0 missing rings on `d/components-2c.html`.
- **Targets and gaps.** Every input and row at least 44 × 44: 240 controls on the page, 0 under 44 at every width
  in both themes; separate controls at least `primitive.space.2` apart; the rows of a group abut, each at least 44
  (README decision 19's rule for a list) ([phase-2c.md](../measurements/phase-2c.md), Switch and choice rows).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 390, 768 and 1440, nor at 200% text at 320. With
  text spacing overridden: not measured yet.
- **Forced colours.** The chosen row is Highlight with HighlightText, its check HighlightText; an off switch is a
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
- `Email` as single choice rows `Daily · Weekly · Off`, the chosen one with the 2 px edge.
- `Read the news in` as multiple choice rows with the check, its sentence above them, then Save and Cancel.
- The time as a native select with "IST" beside it as text.
- "Enter a valid email address." under the field, the edge unchanged.

Wrong:
- A switch in spec 03's explanation, where nothing is on until Turn on.
- A field in error drawn with the 2 px ink edge, a red edge or an icon alone.
- Native radio circles or checkboxes drawn by the platform: an empty ring and a filled dot already mean one source
  and many.
- Three chosen rows drawn as three stacked boxes.
- A placeholder as a field's only label, or a disabled field.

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
   take effect at once, against the switch rule above. D does not wire it (a sheet does not open another sheet:
   follow-control.md Open 11). Phase 3.

Other open items:

3. **The explanation's two rows carry no sentence** saying several may be chosen (DESIGN.md Lines asks for one);
   spec 03 gives none and none is invented. T-046.
4. **No token** for the text field's 48 px height, its text's 1.3 leading or a choice row's second-line 1.4 leading.
   Phase 4a.
5. **"On" and "Off"** are derived from spec 03's wording, not spec strings; English in every language (ruling B7).
   Inside a Hindi or Urdu page an English fallback still carries the page's `lang`, not `lang="en"` (WCAG 3.1.2):
   the fix round marks it (ruling F2). T-046 for the words.
6. **The email field in an Urdu page** takes `dir="auto"`, so an empty or template value starts at the right;
   `dir="ltr"` for an address is proposed (the critic, below its bar). Phase 4a.
7. **When a field is checked** (on leaving it, or on the sheet's action) is not decided in D; D draws the error as a
   static frame whose alert already holds its words. Phase 3, and the gallery (phase 4a) draws it live.
8. **"Saving…" for a switch or a select**, and "That did not save. Try again." under a changed row: not yet drawn in
   D: gallery, phase 4a.
9. **The check also marks "Read"** ([`state-marker.md`](state-marker.md)). It always sits beside words and never in
   a list of readable rows next to a choice; if the founder wants one meaning per mark, the check leaves "Read".
10. **Medium, and `/you`'s settings page**: phase 3.
