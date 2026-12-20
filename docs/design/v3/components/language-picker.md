# Language picker

## Purpose

The language picker asks spec 04's two questions, which have different shapes: **which language Prism speaks to
the reader** (one answer, `Read Prism in`) and **which languages the news may appear in** (several, `Read the news
in`). It appears three ways: as step 1 of onboarding (`Your languages`, `1 of 4`), as two rows of `/you` ·
Languages, and as the `Read the news in` task sheet those rows open. Every language is shown by its own name in its
own script, with its name in the interface language as a second line; never a flag and never a code (R8, decision
48). The main action carries the count (`Continue with {k} languages`), and none ticked is a valid answer that
reads every language.

## References

File: `~/prism-program/design-refs/components/language-picker.md` (9 mobile screens from 9 products, 10 desktop
from 10; `~/prism-program/design-refs/coverage.md` row `language-picker`, 9/10). Reused, not re-run:
`languages.md`, `flows/choose-language.md`.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | Locals | https://mobbin.com/screens/f35fe4e8-ca4a-4df0-b2a2-1603e97a57ea | the count in the main action (`Continue with 2 languages`) | the search row, letter dividers, chosen pinned to the top (spec 04: the list never re-orders on the step) |
| mobile | Vivid | https://mobbin.com/screens/8d44e1ab-19ff-439e-aad3-c7ebed982e06 | the own name over the name in the interface language; the whole row the target | the flags, the search |
| mobile | inDrive | https://mobbin.com/screens/61ec11bc-74d7-49f2-9b77-ee1b36f8f892 | Hindi, Bangla, Kannada in their scripts with a second line | |
| mobile | Wispr Flow | https://mobbin.com/screens/3eb5538e-5121-4365-87fe-1e6ba63cce24 | a chosen row told by more than a tint | the tint as a cue, the Auto-detect row |
| mobile | Bumble | https://mobbin.com/screens/d6765ba7-8ad8-4e38-a87f-e3e5879fe756 | `Your languages` as a page; a count in the action | the cap |
| desktop | Wix | https://mobbin.com/screens/499824e4-ec07-4859-9daf-60a7deac22db | two separate questions, each with its sentence | the preview panel |
| desktop | Microsoft Loop | https://mobbin.com/screens/145dcc83-f44b-4f52-a726-8f47c8dd1cfa | the display language apart from the reading languages | the native list for 100+ names |
| desktop | Calm | https://mobbin.com/screens/d4bdd9a9-8781-4a29-b133-c289718562a0 | one column of own names | the image ground |
| desktop | YouTube Music | https://mobbin.com/screens/0c3803c8-6235-4f4a-a225-653f31bc209a | the language as rows of a settings page | the dialog with a side list |
| desktop | Telegram, Skype | https://mobbin.com/screens/40931dc3-a039-4c63-a55f-d245750c04b8 , https://mobbin.com/screens/db1c111e-de6c-499c-9ed4-8eac3087592f | a right-to-left name keeps its direction inside a left-to-right row | the search |

No reference shows the two questions for a news reader, a right-to-left page layout, or a Kannada, Malayalam or
Tamil line in a picker; every reference with search has 40 or more entries. Prism has thirteen: no search (hybrid
row 7).

**Phone and desktop.** On a phone the step is one column, its actions pinned at the foot (the main action with
its count, `Skip for now` quiet beside or under it; past 128 px the main action alone, decision 57). From 1024 the step splits: the step line, the heading,
question 1 and the actions at the start (`component.shell.detail` wide), the one-column list beside them, so
`Continue` stays in view at 1440 × 900 (B's desktop, hybrid row 6). On `/you` the questions are two rows on both;
the sheet is a foot sheet under 1024 and centred from 1024 ([`dialog.md`](dialog.md)).

## Anatomy

DOM (`d/ui-2d.js` `stepMain`, `newsSheet`, `langItems`; `d/components-2d.css` `.ob*`). Both questions are 2c's
choice rows (`UI.choices`): question 1 single, question 2 multiple.

| part | token |
|---|---|
| step line | `1 of 4`, `.facts` (`semantic.role.meta`, `ink-3`), `primitive.space.2` under the masthead |
| heading | `h1.head` `Your languages`, Newsreader at `primitive.fontSize.7` (`primitive.fontSize.8` from 1024): a page heading is the record voice (decision 58); hyphenated where a word is wider than the column |
| a question | `fieldset.chs` with its `legend` in the text voice at `semantic.role.ui`, 600, `ink` (fix 5); the group's sentence `.sec-l` (`semantic.role.small`, `ink-2`); `primitive.space.6` above |
| under question 1 | `The menus and labels.`, `.tf-h` (`semantic.role.meta`, `ink-2`), `primitive.space.2` under the group |
| a language row | form-inputs.md's choice row; the own name `.ch-l` with its `lang` (and `dir="rtl"` on Urdu's name only) at the script's leading (fix 6: `primitive.lineHeight.indic` 1.6, `primitive.lineHeight.urdu` 1.9), the second line `.ch-s` in the interface language |
| actions (phone) | `.ob-acts`: sticky at the foot, `ground`, the screen's full width (fix 7), a `primitive.stroke.hairline` in `hair` on top; padding `primitive.space.3` (the safe-area inset at the foot when larger); gap `primitive.space.2` by `primitive.space.5`; the main action grows, `Skip for now` is `.linkish` in `ink` |
| actions past 128 px | when the full foot would pass 128 px (DESIGN.md Density; 200% text), `.ob-acts--one`: the foot stays pinned holding only the main action, and `Skip for now` (`.ob-skip--end`) ends the list, `primitive.space.5` under it (ruling F8, decision 57). The main action's label may wrap: at 320 × 640 with 200% text it takes two lines in a 105 px foot |
| actions unpinned | `.ob-acts--flow`: static, ending the list, when even the main action alone would pass 128 px (not reached in D's sweep), and under 480 px of height. The 128 px check skips the desktop's foot, which is not a pinned bar |
| desktop split | from 1024: columns `component.shell.detail` and `component.shell.column`, `primitive.space.9` apart; the actions sticky `primitive.space.5` from the top, no hairline, no fill |
| `/you` rows | settings-row.md: `Read Prism in` a select at once, described by `Choosing one changes this page at once.` (a pointer's choice applies at once; after an arrow key it waits for Enter or for focus to leave); `Read the news in` a `Change` row, its names on the line under it |
| sheet | dialog.md's task sheet titled `Read the news in`: the sentence, the thirteen rows, `Save` (main) and `Cancel` at the foot, outside the scrolling body, `primitive.space.2` below it |

## Variants

- **The step** (`/onboarding`, a bare page: the wordmark only, no lens bar, R3). Question 1, then question 2, then
  the actions. Question 1 applies at once: the step re-renders in the chosen language, focus stays on the chosen
  row, and the new interface language is ticked in question 2 (a tick already there stays; choosing English again
  keeps both). The list keeps the order it had when the step first drew (spec 04 rule 4; ruling F8).
- **The step without question 1.** Spec 04 rule 2 hides it while only one interface language is finished; D hides
  it only on the Urdu frame (Urdu is not an interface language). See "Differs from spec 04" below.
- **`/you` · Languages**: two rows (settings-row.md). `Read Prism in` reloads the page under the new language when
  the choice is committed (a pointer's choice at once; from the keyboard on Enter or on leaving the select), then
  focus is on the select (ruling F10).
- **The sheet**: question 2's list in a task sheet. Only `Save` stores; `Cancel`, Escape and a press on the scrim
  restore the ticks as they were.

## States

The rows are [`form-inputs.md`](form-inputs.md)'s choice rows and sit in place; the sheet's arrival and leave are
[`sheet.md`](sheet.md)'s. Hover answers only under `(hover: hover) and (pointer: fine)`; press answers on touch.
Reduced motion sets every duration to 0 and every scale to 1 and keeps `--t-hold` and `--t-press-min` (README
decision 126). A pin opens the reference prototype held in that state.

| state | step | sheet and rows | prototype |
|---|---|---|---|
| default | the interface language and the browser's languages ticked (spec 04; a board frame uses a fixed list, English and Hindi, not the machine's); `Continue with {k} languages` | the stored ticks | the block `language-row` |
| hover | `--flood-hover` over a row, at once | the same | [row](../interaction/prototype.html?pin=language-row:hover) |
| pressed | `--flood-press` over the row, at once, held at least `--t-press-min` | the same | [row](../interaction/prototype.html?pin=language-row:pressed) |
| focus | the ring and halo (`--ring`, `--ring-offset`, `--ring-halo`) on the row; a single choice draws it on the chosen row | the same; the sheet opens with focus on its title | [row](../interaction/prototype.html?pin=language-row:focus) |
| disabled | does not exist: the main action is never disabled with none ticked, because none ticked is valid (spec 04 rule 6); a row is never disabled | the same | the table's reason, under the block |
| busy | the main action reads `Saving…`, `aria-busy`, `aria-disabled` (spec 04); its busy ring runs toward `--busy-reach` over `--t-busy`, once; the rows' group `aria-busy` | `Save` the same | [Save](../interaction/prototype.html?pin=language-row:busy) |
| done | the action's ring closes over `--t-fade`, rests a third of `--t-hold`, then goes | the sheet closes; the row's value reprints over `--t-fade` | [the value](../interaction/prototype.html?pin=language-row:done) |
| selected | the lit seat on each chosen row: its `--seat-rim-c` ink rim, weakest at `--rim-lo`, first lighting from `--seat-from` over `--t-magnify` (with reduced motion, at once); `--ink`, 600, and the check (Urdu 400: the seat and the check) | the same | [row](../interaction/prototype.html?pin=language-row:selected) |
| empty | none ticked: `Continue with every language`, valid | the row's value `Every language` | the default block, none ticked |
| error | `That did not save. Try again.` above the actions: the info icon, then the words in `--ink` at `--fs-2`; the choices stay as set (spec 04) | above the sheet's actions; the row keeps the stored value | [above the actions](../interaction/prototype.html?pin=language-row:error) |
| loading | a loading state shaped like the rows, announced as loading; the main action waits; `Skip for now` works (spec 04). Its form is [`skeleton.md`](skeleton.md)'s rows on `--raised-2`, as the search results draw it ([search results](../interaction/prototype.html?pin=search-result-row:busy)); the prototype holds no list that loads here | the same in the sheet's body | the table has no loading column for a row |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | one column; the foot pinned at 121 px tall at 320; at 320 × 640 with 200% text the full foot would be 157 px, so the foot holds `Continue …` alone, pinned, 105 px (its label on two lines, the action at y 548 to 628 of 640) and `Skip for now` ends the list; the heading hyphenates (`lan-` / `guages`) |
| compact | one column; the foot 69 px at 390; at 390 with 200% text the main action alone, 105 px |
| medium | as compact, on the 40 px margin; the split is not drawn at medium. Open: phase 3b (sign-in and onboarding) |
| expanded | the split; the foot 44 px; the sheet centred at most `component.sheet.width` |
| expanded-wide | the split; `Continue` ends 459 px from the top at 1440 × 900 |

Figures: [phase-2d-i.md](../measurements/phase-2d-i.md).

## Content rules and limits

- **Names from the API's list** (R8): own name first, the interface language's name second, left out when the two
  are the same. D uses the fixture's `हिन्दी`; spec 04 writes `हिंदी` (Open 2). Never a flag or a code.
- **Order** (spec 04 rule 4): the interface language, English, then by outlets read; never re-ordered on the step.
- **The count is a count**: `Continue with {k} languages` · `Continue with 1 language` · `Continue with every
  language`. The number of languages Prism reads is never written in copy.
- **No search, no "interface", no "locale"**, no "Select all".
- **Wrap, never cut**: a name, its second line and the main action's words wrap; the main action wraps rather than
  widen the page (fix 2).
- **Devanagari, Kannada and the other Indian scripts** at their floor and 1.6; **Urdu** at 1.9 with `dir="rtl"`
  on its name only, so the check and the second line keep their side (spec 04 States). Measured 1.90 on the step,
  the sheet and the value line.
- **English fallbacks** in a Hindi or Urdu frame carry `lang="en"` (R9).

## Accessibility

- **Roles and names.** Question 1 a `fieldset` with its legend and real radios; question 2 the same with
  checkboxes; each row its input's label (spec 04). The sheet's group is named by the sheet's title. Each name
  carries its `lang` (and `dir` for Urdu), so a screen reader pronounces it.
- **Keyboard.** Arrow keys move and choose within question 1; Space ticks a row of question 2; Tab reaches the main
  action, then `Skip for now` (past 128 px, `Skip for now` at the list's end comes before the main action). After
  question 1 changes, focus stays on the chosen row (spec 04); the re-render is not announced (a11y L5: phase 4a).
  After `Read Prism in` on `/you` reloads the page, focus is on the select.
- **The count** is the main action's text; no live region announces each tick (spec 04).
- **Focus not obscured (2.4.11).** The pinned foot is opaque and full-width; a focused row scrolls clear of it.
- **Targets.** Every row and action at least 44 × 44; 0 under 44. A row scrolled to the sheet body's edge stays
  8 px from `Save` (was 4).
- **Reflow (1.4.10).** 0 px sideways at every width and at 320 with 200% text.
- **Forced colours.** form-inputs.md's: a chosen row Highlight with HighlightText on both lines.
- **Reduced motion.** The sheet's slide or fade is 0; question 1's re-render is instant in every mode.

| pair | dark | light | source |
|---|---|---|---|
| a name: `ink-2` on `ground` (at rest) | 8.37 | 6.85 | DESIGN.md |
| chosen name: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md |
| step line: `ink-3` on `ground` | 5.83 | 5.27 | DESIGN.md |
| chosen row's 2 px edge (non-text), on the sheet's ground, not the page's (on the step the row sits on `ground`: `ink` on `ground` 16.63 / 16.30, above) | 14.28 | 16.30 | [phase-2c.md](../measurements/phase-2c.md), Switch and choice rows |

## Right and wrong uses

Right:
- `ಕನ್ನಡ` over `Kannada`, the row its checkbox's label.
- `Continue with every language` with none ticked, never disabled.
- `Read Prism in` re-rendering the step at once, focus kept.
- On `/you`, `Change` opening the sheet; `Cancel` leaving the ticks as stored.

Wrong:
- A flag, `EN` or `hi` as a language's label.
- A search field for thirteen names, or a filter string no spec gives.
- Chosen languages lifted to the top of the list as they are ticked.
- A pinned foot that leaves the list's hairlines showing past its sides, or one taller than 128 px.
- A crossfade when question 1 changes the page.

## Native note

| web | native |
|---|---|
| step page | a full-screen step in the onboarding stack; the actions in a bottom safe-area bar |
| choice rows | form-inputs.md's selectable rows (`.isSelected`, `selectableGroup`) |
| `Read Prism in` | iOS 13+ and Android 13+ hold a per-app language in system settings; whether the app's row sets it in place or opens system settings is T-074's (see [`../pages/settings.md`](../pages/settings.md)) |
| the sheet | iOS `.sheet` with a large detent; Android `ModalBottomSheet` |
| `lang` on a name | iOS `accessibilityLanguage`; Compose `LocaleSpan` / `Modifier.semantics` language |

Re-measure on a device: the foot's height at the largest Dynamic Type and font scale against the 128 px rule; Urdu
and Malayalam names at 3x; that VoiceOver and TalkBack switch voice for each own name.

## Open

### Differs from spec 04

Spec 04 is not edited in this phase (ruling D1). Where D differs on purpose, it is said here and the founder is asked.

- **`Read Prism in` and question 1 are drawn while Hindi is a draft.** Spec 04 rule 2 hides both while only one
  interface language is finished, and Hindi is not finished (T-054). The reference pages show them in the English
  and Hindi frames so that the state can be drawn and measured; the product follows spec 04's rule. D hides question
  1 only on the Urdu step (Urdu is not an interface language); `/you` in Urdu still shows the row (the critic would
  drop it there too). Founder asked (request 20261212-172837-T-082); T-054 decides when Hindi counts as finished.

Other open items:

1. **Spec 04's own order rule** reads both "the interface language first" and "never re-ordered on the step"; D
   fixes the order when the step first draws (ruling F8). Spec 04's wording is for its owner, T-054.
2. **`हिन्दी` against `हिंदी`**: the fixture and the API write one, spec 04 and `packages/core` the other; core's
   `LANG_NATIVE.en` is `EN`, a code (brief §7.8). T-054.
3. **Busy and error** are drawn in the reference prototype (`language-row`): `Save` reads `Saving…` and the value
   reprints when it stores. Spec 04 says `Saving…` "replaces the value" on `/you`; the prototype follows the board,
   so spec 04's owner, T-054, settles which. Loading takes skeleton.md's rows and is not held in the prototype.
4. **Closed: focus back on the select** after `Read Prism in` changes on `/you` (spec 04): D reloads with `#ui` and
   focuses the select on load (ruling F10).
5. **The one-time offer** on an English page (spec 04 "The offer") is not in this batch (Open: phase 3b).
6. **Medium**: Open: phase 3b (onboarding's own layout).
7. **Open: string for T-046**: Hindi strings beyond D's drafts stay English (R9); none invented.
