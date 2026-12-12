# Settings row

## Purpose

A settings row is one line of `/you`: the name of one thing Prism does for the reader, what it is set to now in
words, and the one control that changes it. The reader's job on `/you` is to see what Prism is set to do and change
one thing without hunting, so every row shows its current value before it is pressed (`07:30`, `English`, `Weekly`,
`Off`) and no row hides its value behind a press. Rows sit in a **ledger**: they abut, a hairline between them, under
a group's section rule. A row is never a card, carries no icon of its own and has no hue. The switch, the select,
choice rows and the task sheet a row opens are [`form-inputs.md`](form-inputs.md)'s and [`dialog.md`](dialog.md)'s;
this spec is the row round them and the page they make.

## References

File: `~/prism-program/design-refs/components/settings-row.md` (10 mobile screens from 10 products, 9 desktop from
9; `~/prism-program/design-refs/coverage.md` row `settings-row`, 10/9).

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | TextNow | https://mobbin.com/screens/ad5aa6e3-c55c-441c-ac9e-691473e07f92 | the row's end tells its kind: onward, a value, a switch | the green switch and red values as the only cue |
| mobile | Wispr Flow | https://mobbin.com/screens/4051a3c0-bc35-4b1d-8da6-13ebb3fa4781 | one sentence under a switch's name | the cards and the bare switch |
| mobile | Mindvalley | https://mobbin.com/screens/f84303db-a8d3-47de-a759-c9356cff6033 | the value at the row's end (`English`); sign-out apart at the foot | the black pill and leading icons |
| mobile | Jomo | https://mobbin.com/screens/5939e6bb-b9cc-4191-9ea0-7121e0ca2aab | a read-only fact as plain text; the leaving action last | the "Danger Zone" tint |
| mobile | Lifesum | https://mobbin.com/screens/ee803113-579b-4036-b500-f7fba873919a | name at the start, value at the end, for a fact | red text alone for an action |
| desktop | Later | https://mobbin.com/screens/09cb8f1d-0543-4622-9309-76ff51849d66 | one centred column; a value under its name, the control at the row's end | the pill buttons |
| desktop | Buffer | https://mobbin.com/screens/212b19ca-47d0-4574-aa67-6de419f6eb94 | switch rows with a sentence each, grouped | the side list |
| desktop | Magnific | https://mobbin.com/screens/b207ec8f-d232-47c6-b6db-a58a64550aef | groups ruled by lines, not boxes; language and theme as selects | |
| desktop | Canva, Featurebase | https://mobbin.com/screens/f6bdb971-2ed2-4383-95a3-a78c543450ba , https://mobbin.com/screens/93d7b140-d287-454a-8ff4-425abab1eb25 | the row: label, current value, a word to change it | the side list and the bordered card |

**Phone and desktop.** Every phone reference is one column of full-width rows with groups under small headings;
so is `/you` on a phone. On desktop the references use a side list of groups and a pane (Canva, Featurebase,
Lindy, komoot) when there are five or more groups, a single column when there are few (Later, Buffer). `/you` has
five groups and runs to about 2.2 screens at 1440, and is still one column of `component.shell.column` with no
side list (ruling R11, decision 51): the row's anatomy is the same on both, and only the column's place differs.
Whether desktop adds the rail listing the groups is put to the founder (Open 3).

## Anatomy

DOM (`d/ui-2d.js` `row`, `selRow`, `ledger`; `d/components-2d.css`). A ledger is `div.lg`; each row is one of
`a.lr.lr--go`, `div.lr.lr--ch`, `div.lr.lr--sel`, `div.lr` (a fact), `div.lr.lr--st` (a state line), or a 2c
switch `button.sw` and choice group `fieldset.chs` placed in the ledger. Inside `.lr`: `span.lr-l` (name),
`span.lr-d` (sentence), `span.lr-v` (value), then one control (`button.linkish.lr-c`, the arrow `.lr-i`, or the
`select`).

| part | token |
|---|---|
| row | a grid of `minmax(0, 1fr)` and `auto`, gap `primitive.space.1` by `primitive.space.4`; at least `primitive.size.target` tall; it bleeds `primitive.space.2` past the column on each side (a negative margin taken back by padding), so its press tone fills past the text; corners `primitive.radius.record` |
| ledger | rows abut; block padding `component.settings.row` (12) per row; a `primitive.stroke.hairline` in `semantic.{theme}.hair` between rows, inset `primitive.space.2`, so it meets the column's edges (fix 9); beside a choice group the hairline runs the row's full width |
| name | the text voice, `semantic.role.ui`, `primitive.fontWeight.strong`, `semantic.{theme}.ink` (Urdu 400) |
| sentence | `semantic.role.meta`, `primitive.fontWeight.text`, `ink-2`, under the name |
| value | `semantic.role.ui`, `primitive.fontWeight.text`, `ink`, at the row's end, aligned to it; a list value (`Read the news in`) and the value of a `Change` row on the line under the name; never underlined (fix 10) |
| a name in another script inside a value | its own `lang` in a `bdi`, at the script's leading (`primitive.lineHeight.indic` 1.6, `primitive.lineHeight.urdu` 1.9: no new token, R13) |
| `Change` | button.md's quiet control (`.linkish`): `semantic.role.ui`, 400, `ink`, the underline set; at least `primitive.size.target` wide; pressed 6% `ink` on `primitive.radius.ring` |
| onward arrow | the back icon turned, `primitive.size.icon-small`, `ink-2`; not turned right to left |
| select | form-inputs.md's small field at the row's end; the zone beside it as `.facts` (`semantic.role.meta`, `ink-3`), `primitive.space.2` after it |
| group | ui.js's section: the 2 px ink section rule (`primitive.stroke.rule`) and the group's name; `component.settings.group` (40) above each group |
| heading inside a group | `h3.label`, `semantic.role.meta`, 600, `ink`, `primitive.space.5` above, `primitive.space.2` below (`Per story`, `Email`) |
| leaving action | `Sign out`: `.linkish` in `ink`, `semantic.role.ui`, 400, `primitive.space.6` above, after the last group |
| page | `.yo`: at most `component.shell.column`, centred; the `h1` `You` in Newsreader at `primitive.fontSize.7` (`primitive.fontSize.8` from 1024), the only serif on the page |

## Variants

- **Onward** (`a.lr.lr--go`): `Account and payments` → `/account`. The whole row is the link; the arrow at its end.
- **Switch** (`button.sw`, 2c): `The daily edition`, `Stories you follow`, each `Per story` row, the Privacy switch.
  Applies at once. Where there is no permission it carries `data-open` and opens the explanation instead (R5,
  decision 45). A `Per story` row shows the story's name alone; `Alerts for ` is read before it, visually hidden.
- **Select at once** (`.lr--sel`): `Read Prism in`, `Time` (with `IST` after it), `State`, `Profession`. The chosen
  option is the value; a press anywhere on the row opens the select.
- **Change** (`.lr--ch`): `Read the news in` (opens the task sheet `#news`), `Subjects` (opens nothing: R2). The
  row is text with a visible quiet `Change` at its end, named `Change {setting}` (fixes 4, 18).
- **Fact** (`.lr` with `.lr-v` only): `Your plan` / `Free`. Not a control.
- **State line** (`.lr--st`): `On this device: on` / `off` / `blocked by the browser`, in DESIGN.md's one state-line
  form; blocked, `How to allow them` (`.lr-c`) at its end opens the blocked sheet.
- **Choice rows at once** (`.chs` in the ledger): `Email` (`Daily · Weekly · Off`) and `Theme`
  (`System · Light · Dark`). They apply at once and are announced (R4, decision 44).
- **Leaving action** (`.lr-out`): `Sign out`, quiet, last and apart; signed out, `Sign in` as the main button in
  its place. Deletion stays a sentence on `/account` (fix 16).

## States

| state | rule | in D |
|---|---|---|
| default | name, sentence, value in words, the control | drawn, every variant |
| hover | `flood-reader` over an onward or select row, the name of an onward row underlined; `Change` and `Sign out` take the underline set's `currentColor`; gated to a fine pointer | in CSS; frozen on the board (`.is-hover`) |
| pressed | 6% `ink` over an onward or select row, at once; over `Change` on its own target | drawn |
| focus | the ring and halo on the row for an onward row and a switch; on the `select` or `Change` for theirs | drawn |
| disabled | does not exist: only a button is ever disabled (DESIGN.md Numbers). An unavailable setting is left out, or its press opens the explanation (R5) | each cell says why |
| busy | `Saving…` replaces the row's sentence (the daily switch when `Time` changes) or stands in the group's status line (`.yo-busy`, Email); a `Change` row is unchanged until its sheet's `Save` stores | the Time row in the page; the others on the board |
| selected | does not exist as a state of a row: a switch says On or Off, a select shows its option, choice rows mark their own | each cell says why |
| empty | `Per story` with no follows: `You are not following a story yet.`; a profile value not chosen is `Not set`, never a placeholder (fix 11); `Read the news in` with none ticked is `Every language` | drawn |
| error | `That did not save. Try again.` in a `role="alert"` under the row; the control returns to what it was (spec 03). The group cannot load: `Your notification settings could not load.` and `Try again` | the board; the load error in the page |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | every row but an onward row stacks its value or control under the name (`@container page`, under 375); at 320 with 200% text nothing scrolls sideways ([phase-2d-i.md](../measurements/phase-2d-i.md)) |
| compact | the value or control at the row's end; a list value and a `Change` row's value under the name |
| medium | phase 3 (R10): measured at 768, not designed; until then as compact |
| expanded | one `component.shell.column` column, centred, no rail, no lens bar (R3, R11) |
| expanded-wide | as expanded |

## Content rules and limits

- **The value in words**, the current one, always shown: `Not set`, `Free`, `Every language`, `07:30`. A
  placeholder is never shown as a value.
- **One control per row**, at its end. A row never holds two presses.
- **A list value wraps, never cuts.** `Read the news in` with all thirteen ticked prints thirteen names in nine
  scripts, comma-separated, each in its own `bdi` with its `lang`, so Urdu's name keeps its direction in the run.
- **Times in the text voice** (R6, decision 46): `07:30`, `22:00`, `IST` are settings, not provenance.
- **Group order**: Your profile · Languages · Notifications · Privacy · Account (Theme first in Account), then
  `Sign out`. Inside Notifications, spec 03's order; `Per story` and `Email` are `.label` headings inside the group,
  and the fact line closes it.
- **No lens and no hue** on any row (R2). The live `Reads as {lens}` hint is not drawn.
- **No limits are fixed** by DESIGN.md or D on a name, a sentence or a value: they wrap.
- **Devanagari and Kannada**: the script's floor and `primitive.lineHeight.indic` on every line; language names and
  the day in script, the rest of a Hindi or Kannada page's row strings English with `lang="en"` where the product has
  none (R9).
- **Urdu and right to left**: logical properties; the capsule, chevron and `Change` mirror to the left; the onward
  arrow points left; every weight 400; Urdu names at 1.9 (measured, [phase-2d-i.md](../measurements/phase-2d-i.md)).
- **Worst cases drawn**: thirteen names in the value; the five longest story names in `Per story`; 320 at 200% text.

## Accessibility

- **Roles and names.** An onward row is a link named by its name. `Change` is a button named
  `Change {setting}` by `aria-labelledby` its own word and the row's name (`Change Read the news in`,
  `Change Subjects`), with `aria-haspopup="dialog"` where it opens a sheet. A switch is named by its label
  (`The daily edition`, `Stories you follow`, `Alerts for {story}`) and described by its sentence. A select is named
  by its row's `label for` (`State`, `Profession`, `Read Prism in`, `Time`) and described by the row's sentence. The
  `Email` choices are a radio group named `Email` (spec 03). The page has one `h1`, `You`.
- **Keyboard.** One Tab stop per row; Tab order is the page's order. Space or Enter turns a switch, opens a
  `Change` sheet or follows an onward row. Focus stays where it was after a switch or a choice at once.
- **Announcements.** `Saving…` and a confirmation are written into status lines that are in the page from the
  start, empty (decision 29); an error into a pre-existing `role="alert"`.
- **Focus ring.** 2 px `semantic.{theme}.focus` with its ground halo; 0 missing or clipped on `you.html` and
  `components-2d.html` ([phase-2d-i.md](../measurements/phase-2d-i.md)).
- **Targets.** Every row and control at least 44 × 44: 0 under 44 on the page, the sheets and the board.
- **Reflow and text (1.4.10, 1.4.12).** 0 px sideways at 320, 390, 768, 1024, 1440 and at 320 with 200% text.
- **Forced colours.** Rows have no fill at rest; the hairline, the ring (an outline), the switch and choice rows keep
  form-inputs.md's forced-colours forms.
- **Reduced motion.** Nothing in a row moves but the switch's knob, which is 0 s.

| pair | dark | light | source |
|---|---|---|---|
| name, value: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md |
| sentence: `ink-2` on `ground` | 8.37 | 6.85 | DESIGN.md |
| zone, address: `ink-3` on `ground` (the least text on the page) | 5.83 | 5.27 | DESIGN.md; [phase-2d-i.md](../measurements/phase-2d-i.md) |
| a control's edge, least of both themes (a field in error; non-text) | 5.01 | | [phase-2d-i.md](../measurements/phase-2d-i.md) (one figure for both themes) |

## Right and wrong uses

Right:
- `Time` with `07:30` in the select at the row's end and `IST` beside it as text.
- `Read the news in` with its names on the line under it and a visible `Change` at the end.
- Blocked: `On this device: blocked by the browser`, `How to allow them` at its end, and `Per story` shown as stored.
- `Sign out` as quiet words, last, apart from the groups.

Wrong:
- An icon or chevron on every row as decoration, or a card behind a group.
- A row whose value is only shown after it is pressed, or a placeholder (`Choose your profession`) as its value.
- A disabled switch for a setting the browser blocks: the press opens the explanation.
- `Sign out` as a bold row that reads as a label, or a red fill for it.
- Per-story switches turned Off because the device is blocked.

## Native note

| web | native |
|---|---|
| the ledger | iOS a `Form`/`List` in `.plain` style with a hairline separator inset to the column, no grouped boxes; Android a `LazyColumn` of rows with `HorizontalDivider` |
| onward row | iOS `NavigationLink`; Android a row with `Modifier.clickable(role = Role.Button)` and the arrow |
| switch row | form-inputs.md's `Toggle` / `Switch` with its word |
| select at once | iOS `Picker` with the menu style; Android `ExposedDropdownMenuBox` |
| `Change` | a `Button` with a `.plain` style and the underline; the sheet opens as `.sheet` / `ModalBottomSheet` |
| `Theme` | the same three choice rows; `System` follows the device's appearance setting |

Re-measure on a device: the row's height and its stacking at the largest Dynamic Type and font scale; Indic and
Urdu names in a value at 3x; that VoiceOver reads `Change Read the news in` as one name.

## Open

1. **The profile group** (R2, R14): `State`, `Profession`, `Subjects` are drawn as plain rows with `Not set`; no v3
   behaviour is invented. The `Subjects` `Change` opens nothing; the State and Profession selects hold only `Not set`.
   PRODUCT.md V-37 makes the scope's word `Where`; the live label `State` is kept (R14). For the founder, then
   whoever specifies the profile group (before T-083).
2. **Open: string for T-046.** The Privacy switch's sentence `Turning it off deletes what was kept.` (spec 02 gives
   it as prose only); the busy and failure words for `Sign out`; the zone (`{zone}`, R12, not drawn). Row strings in
   the Hindi, Kannada and Urdu frames stay English (R9). Answered: `On` / `Off` (V-40).
3. **The rail on desktop** (critique §3 row 1): put to the founder in request 20261212-150156-T-082. If he wants it,
   phase 3 adds it.
4. **Medium and the column's width**: phase 3 (R10).
5. **`Get Plus`** on the Free plan row is not drawn (Plus checkout is hidden today, spec 02); deletion in the product
   is T-057's.
6. **`Saving…` and the failure for a switch, an onward row and Email in the page** are drawn on the board only (the
   page redraws a switch at once): gallery, phase 4a.
