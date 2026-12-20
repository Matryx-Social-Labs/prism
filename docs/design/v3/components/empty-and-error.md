# Empty and error states

## Purpose

An empty state says, in one honest sentence, that there is nothing here, and draws nothing from the empty list. An
error state says, in one line, that something could not load, offers Try again, and draws nothing from the failed
load as if it were true (DESIGN.md, Numbers). Both stand in the place of what is missing, and only there: the page's
chrome, and any part that has its own request and succeeded, stay drawn and usable. Neither is ever a toast, a
banner over the page, a placeholder, an illustration or a hue. Today's empty edition prints "No edition today." with
the chart beneath when the chart's own request succeeded; the edition's own list is not printed (spec 01, Empty).

## References

File: `~/prism-program/design-refs/components/empty-and-error.md` (8 mobile, 8 desktop). Caveat kept from the file:
no news product showed a page-level error; the error rows are other products.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Noom | one sentence and one Try again, the tab bar still live | the title over the sentence; the illustration |
| mobile | Glow | the minimal form | the icon |
| mobile | Whering | the error scoped to the content area of a live screen | the mono voice |
| mobile | Netflix | the shortest empty form | the button under it: an empty edition offers none |
| mobile | Particle News | | the leaked parser text: never machine text in a state |
| desktop | TIDAL | a sentence and one action inside the live shell | the toast repeating it: an error is never a toast |
| desktop | Canva | the error scoped to the one panel that failed, the others usable | the illustration |
| desktop | Buffer | Try again beside the thing that failed | the red fill |
| desktop | Codecademy | the zero state names what was searched | suggestions, unless they are real results |
| desktop | Gemini Notebook | | Clear search as the way out: the field is right there |

**Phone and desktop.** The same words on both. The references scope an error to its panel on desktop; here it is
scoped on both, because Today's edition and its chart are two requests: when the edition fails, the chart still shows
if its own request succeeded (spec 01, rule 16). On a phone the state sits under the page's heading or field in the
one column; on desktop in the column the content would take.

## Anatomy

| part | token |
|---|---|
| empty sentence | one typography everywhere, Today's and search's alike: a plain `p.body.msg` with no role, the text voice, `semantic.role.body`, `primitive.lineHeight.latin-body`, `semantic.{theme}.ink`, at most `component.shell.column` wide; its words are also written to the area's hidden status (Accessibility) |
| error | `div.msg`: a grid, `primitive.space.3` between its parts, set at the start; it carries no role |
| error line | `p.state[role="alert"]`, present and empty before the error, the line written into it: the text voice, `semantic.role.small`, `primitive.fontWeight.strong`, `semantic.{theme}.ink` (Urdu 400) |
| Try again | the outlined button ([`button.md`](button.md)), outside the alert, so the alert never reads the button's name |
| place | in the region of what failed or is empty; under search's field `primitive.space.7` |

## Variants

| variant | words (drafts until T-046) | what stays |
|---|---|---|
| Today, empty | `No edition today.` | the page's heading; the chart under its own heading when its own request succeeded |
| search, nothing found | `Nothing found for "{q}".` | the field holding the query; no chips, no groups, no pane |
| search, empty field | nothing (not an empty state: ruling 7) | the field, focused |
| Today, error | `Today's edition could not load.` · Try again | the heading; the chart when its own request succeeded (D's error frame draws the case where both failed) |
| search, error | `Search could not load.` · Try again | the field holding the query |
| story, error | `This story could not load.` · Try again · the link `All stories` (spec 06) | the record's navigation |
| record, error | that the record could not load, with Try again (record.md; no string fixed) | the top bar and the headline from the edition |
| a part with nothing | left out, never drawn empty: no quotes, no "Exact words" (record.md) | everything else |

Spec 01's messages that are not errors (`Today's edition is not ready yet.` / `It is written at {HH:MM}.`, and the
app's `You are offline.` / `This is the edition saved at {HH:MM}.`) use the empty form and are not yet drawn in D. The
lens's own lines (`No {Lens} reading today`, `No {Lens} reading here`, `No {Lens} reading for this happening.`) are
[`lens-switch.md`](lens-switch.md)'s.

## States

| state | what it looks like | in D |
|---|---|---|
| default | the sentence, or the error line and Try again | drawn (`state=empty`, `state=error`; component sheet: Empty, Error) |
| hover | does not apply — to the words: they are not a control. Try again takes the outlined button's hover, `--flood-hover`, under a fine pointer only | Try again: [pin](../interaction/prototype.html?pin=outlined-button:hover) |
| pressed | Try again takes the outlined button's press: `--flood-press` and `--press-scale` on `--t-squash`, held at least `--t-press-min` | [pin](../interaction/prototype.html?pin=outlined-button:pressed) |
| focus | the state never takes focus (its status or alert is announced instead); Try again is a Tab stop in DOM order, with the ring (`--ring`, `--ring-offset`, `--ring-halo`) | drawn; [pin](../interaction/prototype.html?pin=outlined-button:focus) |
| disabled | does not apply: no reading component is ever disabled; Try again is never disabled | |
| busy | after Try again: the button stays in the DOM and turns `aria-busy="true"` and `aria-disabled="true"` in place, keeping focus, its ring drawn by `--busy-reach` on `--t-busy` (button.md); on success the content replaces the state and focus goes to the region's first visible heading (`tabindex="-1"`, the focus ring shown). Under reduced motion the busy ring is still | drawn (Today focuses the lead's headline, never the hidden `h1`; search its first group heading); [pin](../interaction/prototype.html?pin=outlined-button:busy) |
| selected | does not apply: nothing in it is chosen | |
| empty | this is the empty state itself | drawn |
| error | this is the error state itself; a retry that fails again keeps the same line, and focus stays on Try again. The repeat is the outlined button's error: the alert line under it, `--ink` words and the info icon at `--fs-2`, `role="alert"` | [pin](../interaction/prototype.html?pin=outlined-button:error) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the sentence wraps in the column; Try again keeps 44 px ([phase-2b.md](../measurements/phase-2b.md) §2: no target under 44 in any state) |
| compact | as compact-narrow |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | in the content's column (search: `component.shell.search-column`); no pane on search's empty or error |
| expanded-wide | as expanded |

At 200% text the sentence wraps and nothing clips ([phase-2b.md](../measurements/phase-2b.md) §4: Today empty and error, search empty and error,
0 px sideways scroll in every mode).

## Content rules and limits

- **One sentence.** It says what is missing in the reader's words ("Today's edition", "Search"). No cause is
  guessed, no code, no parser text, no apology, no illustration.
- **Nothing from the failed or empty load is drawn.** No list, no count, no chips, no zero.
- **Error is words in an alert**, never a hue, an icon alone or a toast.
- **One typography.** An empty sentence is the text voice in ink on every page; never the record voice, which is for
  the record and would read as a headline.
- **The query** in `Nothing found for "{q}".` is the reader's own text, verbatim; it wraps (a word longer than the
  column breaks).
- **Devanagari and Kannada.** The text voice at the script's leading (`primitive.lineHeight.indic`) and floor.
- **Urdu and right to left.** The sentence starts at the right; Try again sits at the inline start of its line; the
  error line sets at 400. The strings are drafts until T-046.

## Accessibility

- **Announced (4.1.3).** Each area has one persistent, visually hidden `p.vh[role="status"]`,
  present and empty from first paint. Loading writes "Loading" into it; the outcome's words then replace "Loading"
  in the same element (the empty sentence; on search, the count of what was found). The visible empty sentence is a
  separate plain `p.body.msg` with no role, whose words are also written to that status, so a reader hears
  "Loading" and then the sentence once. A region inserted with its text is often not announced, so neither is
  (specs README, rule 6). Never a status inside a status. An error writes its line into a pre-existing empty
  `role="alert"` (`p.state`), announced once without moving focus. D writes the words 150 ms after the element
  paints (`SAY_MS`).
- **Keyboard.** Try again is a `button`, a Tab stop after the chrome. Pressed, it stays and goes busy in place, so
  focus is never lost to the page (2.4.3); on success focus moves to the region's first visible heading (on Today the lead's headline, with its ring), on failure it stays on
  the button.
- **Targets and gap.** Try again is at least 44 px tall ([phase-2b.md](../measurements/phase-2b.md) §2); it stands alone, so no gap applies.
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps a focused Try again clear of the floating bar.
- **Contrast** (dark · light): the empty sentence, ink on ground 16.63 · 16.30 ([phase-2b.md](../measurements/phase-2b.md) §3); the error line,
  ink on ground 16.63 · 16.30 (DESIGN.md); Try again per button.md.
- **Reflow and text (1.4.10, 1.4.12).** As Sizes. Text spacing was measured on the four pages' loaded states at
  390 (no sideways scroll, no clipped text, [phase-2b.md](../measurements/phase-2b.md) §9), not on the empty and error states (Open 3).
- **Reduced motion.** Nothing moves: a state appears at once.

## Right and wrong uses

Right:
- "No edition today." with the chart under its own heading when the chart's request succeeded.
- "Search could not load." with Try again under the field, which still holds the query.
- A record with no quotes: no "Exact words" section at all.

Wrong:
- The empty edition's list printed under "No edition today." (qa M5).
- An error as a toast, or with a red hue, or as an icon without words.
- A placeholder, an illustration or "Nothing here yet" standing where a section would be.
- Suggestions or trending items under "Nothing found", unless they are real results.
- Yesterday's edition shown in place of today's empty one (spec 01, Empty).

## Native note

- **Semantics.** The loading word and then the outcome's words, the empty sentence included, are announced through
  the platform's accessibility announcement (React Native `AccessibilityInfo.announceForAccessibility`; iOS
  `AccessibilityNotification.Announcement`; Android a polite live region), not left as plain text; the visible
  sentence beside it is plain text. An error is announced once the same way (Android may use an assertive region).
- **Offline.** The app shows the saved edition with its saved time under `You are offline.` (spec 01), not an error;
  the web has no offline copy, so offline there is "could not load".
- **Re-measure on a device:** the error line and Try again with Dynamic Type at its largest; that VoiceOver and
  TalkBack read the alert once.

## Open

1. **The query's language.** Inside `Nothing found for "{q}".` D prints the query with no isolation and no `lang`;
   the build isolates it in a `bdi`, with its `lang` only where the product knows the query's language. T-046.
2. **One status through the states.** D's states are address parameters, so each state draws its own hidden
   status; the one status carried from "Loading" to the outcome's words: not yet drawn in D: gallery, phase 4a. The
   build keeps one element.
3. **Text spacing** (1.4.12 values) on the empty and error states, in en, hi, kn and ur at 390: not measured.
   Open: phase 4b.
4. Not yet drawn in D: gallery, phase 4a: the chart's own error with the edition loaded; the story's and the record's
   errors; spec 01's not-ready-yet (with and without yesterday's) and offline; a failed retry; `All stories` beside
   the story's error.
5. Strings marked "not from a spec" in D (`Nothing found for "{q}".`, `Search could not load.`): T-046.
