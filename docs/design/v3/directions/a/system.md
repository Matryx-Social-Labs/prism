# Direction A · Space — the system on one page

Task T-081 · decision D-24 · 2026-12-04 · fills in [`../README.md`](../README.md) §1 column A, in §2's order.
Contrast figures are computed (WCAG relative luminance, run 2026-12-04). Font sizes on disk are from
`.context/t081/font-facts.md`. Pixel positions below are arithmetic from the tokens, not yet measured on a page.

## 1. In five lines

1. It starts from the reader's task: a ₹8–10k Android phone, three minutes, any of thirteen languages.
2. Space separates. There is no rule, border or divider on a reading surface, and no card.
3. One sans per script, in two weights: 400 and 700, the two every Android script file has. Hierarchy is size,
   weight and space, and the first headline is the largest thing on each screen.
4. No hue. Seven greys, light and dark. The action colour is ink: text you can tap is underlined, a control has
   an edge or an ink fill.
5. A state is words behind one square mark. A count is a sentence with heavier figures. Nothing scrolls sideways,
   and one bar at most is pinned.

## 2. Palette, light and dark, with computed contrast

Seven tokens a theme, all neutral (chroma zero, no undertone: an undertone is a hue). Text on an ink fill uses `--ground`.

| Token | Light | Dark | Its one job |
|---|---|---|---|
| `--ground` | `#FFFFFF` | `#000000` | The page |
| `--over` | `#F4F4F4` | `#1C1C1C` | The ground of what sits over the page: a pinned bar, the rail, the sidebar, a panel |
| `--tone` | `#E9E9E9` | `#2E2E2E` | A fill that is gone in a moment: under a finger, or where content is still loading |
| `--ink` | `#111111` | `#E8E8E8` | What is read or acted on: text, underlines, filled controls, the state mark, the current bar, the focus ring |
| `--ink-2` | `#595959` | `#A8A8A8` | Text that supports a headline: the facts line, credits, labels of things not current |
| `--edge` | `#7D7D7D` | `#7A7A7A` | The boundary of a control |
| `--scrim` | `rgb(0 0 0 / 0.5)` | `rgb(0 0 0 / 0.7)` | Covers the page behind a panel that blocks it |

| Pairing | Light | Dark | Needs |
|---|---|---|---|
| `--ink` text on `--ground` · on `--over` · on `--tone` | 18.88 · 17.17 · 15.55 | 17.14 · 13.91 · 11.08 | 4.5 |
| `--ink-2` text on `--ground` · on `--over` · on `--tone` | 7.00 · 6.37 · 5.77 | 8.83 · 7.17 · 5.71 | 4.5 |
| `--ground` text on an `--ink` fill (filled button, selected chip, the count on `Following`, toast) | 18.88 | 17.14 | 4.5 |
| `--edge` control boundary against `--ground` · `--over` · `--tone` (pressed) | 4.12 · 3.74 · 3.39 | 4.89 · 3.97 · 3.16 | 3 |
| Focus ring, current bar, state mark and icons, all `--ink`, against `--ground` · `--over` | 18.88 · 17.17 | 17.14 · 13.91 | 3 |
| A filled control's own edge: `--ink` fill against `--ground` · `--over` | 18.88 · 17.17 | 17.14 · 13.91 | 3 |
| Not boundaries, stated so nobody relies on them: `--over` · `--tone` against `--ground` | 1.10 · 1.21 | 1.23 · 1.55 | none |

- **The split by kind of outlet has no fills.** It is words and counts (§6), so there is no neighbouring pair to check.
- No meaning rests on a difference of tone: every state also has a word, a weight, a shape or a place (§6, §7).
- A screenshot of A in greyscale is the screenshot, except for a photograph. None of the sixteen constraints asks for a hue.

## 3. Typefaces per script

All SIL OFL 1.1 (Google, Noto). Files are woff2, one variable file a face, `wght` only. A uses 400 and 700 and nothing between.

| Script | Face | File, KB |
|---|---|---|
| Latin (and every figure, in every language) | Noto Sans | 35.9 |
| Devanagari (Hindi, Marathi) | Noto Sans, its own Devanagari subset | 99.3 |
| Kannada | Noto Sans Kannada | 90.6 |
| Urdu | Noto Nastaliq Urdu, Arabic subset (README: Nastaliq in every direction) | 239.2 |
| The other seven | Noto Sans Bengali 107.9 · Gujarati 112.5 · Gurmukhi 33.8 · Malayalam 89.4 · Oriya 98.8 · Tamil 50.4 · Telugu 123.8 | as listed |

- **A Hindi reader downloads 135.1 KB** (Latin 35.9 + Devanagari 99.3). **A Kannada reader 126.4 KB** (35.9 + 90.6).
  **An Urdu reader 275.1 KB** (35.9 + 239.2). Totals are the font facts' own. A page that prints a headline in
  another script, as a record's reports do, adds that script's file.
- **An Android phone that already has the face: 35.9 KB**, Noto Sans Latin alone, for Hindi and for Kannada. AOSP
  lists Noto Sans Devanagari and Noto Sans Kannada as static 400 and 700, which is why A has only those two
  weights: the phone's file and the downloaded one draw the same page. Android's own Latin sans is Roboto, so
  the Latin file is still fetched. This figure needs the build to name the phone's face first
  (`src: local(...)`, then the file); whether the phone's browser answers that is not measured (risk 5). The
  drawn pages use the font host's stylesheet and always download.
- **Urdu is 275.1 KB on every phone.** No Android build checked has a Nastaliq face.
- `"Noto Sans"` is first in the list for every script, so digits, spaces and Latin names inside Urdu or Kannada
  come from the file already loaded.

## 4. The type scale and its per-script adjustments

Eight sizes, whole pixels: **12 · 14 · 16 · 18 · 20 · 24 · 28 · 34**. Two weights. No capitals as a style, no
letter-spacing and no italics, in any script, Latin included. Each cell is size / weight / line height.

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline: a record's headline, a story's name | 28 / 700 / 1.25 · 34 / 700 / 1.2 from expanded | 28 / 700 / 1.6 · 34 from expanded | 34 / 700 / 1.8 |
| Item headline: an edition item, `Latest`, an `app` page's own heading. The edition's first item is one step up | 20 / 700 / 1.3 · first item 24 / 700 / 1.25 | 20 / 700 / 1.6 · first item 24 | 24 / 700 / 1.8 · first item 28 |
| Row headline: a row, a timeline entry, `Began`, a button's label | 16 / 700 / 1.4 | 16 / 700 / 1.6 | 18 / 700 / 1.8 |
| Body: summary, a quote's words, reported speech, lists in a panel | 16 / 400 / 1.5 · 18 from expanded | 16 / 400 / 1.6 · 18 from expanded | 18 / 400 / 1.8 · 20 from expanded |
| The facts line: the count sentence, whose headline it is, times, credits, the words of a state | 14 / 400 / 1.45 | 14 / 400 / 1.6 | 16 / 400 / 1.8 |
| A label: a section's heading, `Latest`, a group's name, a chip | 14 / 700 / 1.45 (a chip 400) | 14 / 700 / 1.6 | 16 / 700 / 1.8 |
| A figure in the story header | 24 / 700 / 1.2 | the same: digits are Latin | the same |
| A figure in a sentence | 14 / 700 | 14 / 700 | 14 / 700 inside 16 px text |
| A destination's name in the bottom bar | 12 / 400, current 700 / 1.3 | 14 / 1.6 | 16 / 1.8 |

- **Indian scripts** keep the Latin sizes with a floor of 14 and a line height of 1.6 at every role, headlines included.
- **Urdu** is one step up at every role, with a floor of 16 and a line height of 1.8: Nastaliq is small on its body.
- 1.6 and 1.8 are where testing starts (constraint 9). A headline's line height comes down only after a clipped-glyph check passes.
- 12 px has one use: the five names in the compact bar, in Latin. `[n]` is 14.
- A quote is body text in quotation marks, in ink, indented 24 px at the start. It has no rule beside it and is not italic.
- A first screen uses five sizes at most (Today: 24, 20, 16, 14, 12) and eight type styles.
- Figures in the story header and times in the timeline use tabular figures, so columns line up.

## 5. Space, shape and the kinds of line

**Space**, seven steps: 4 · 8 · 12 · 16 · 24 · 32 · 48.

| Gap | Where |
|---|---|
| 4 | Between the lines of one thing: headline, whose headline it is, the count |
| 12 | Between the parts of one thing: before a quote, before `Part of` |
| 24 | Between rows. Also the start gutter of an edition item, which holds its position |
| 32 | Between edition items; above a day's label in a timeline |
| 48 | Between sections, with the section's label after it |

Space never works alone at the largest gaps. An item starts at its number, a row at its 700 headline, a timeline
entry at its time in a 56 px gutter, a section at its label. So the gaps stay small: a row costs 24 px of
separation, where a row ruled with 12 px either side of a hairline costs 25. The page margin is 16 at compact
and 24 at medium. Prose is never wider than 680 px.

**Shape.** Rounded: 8 px on controls, photographs and the pressed fill; 16 px on a panel's corners; a full pill
on chips and on the count on `Following`. The state mark is the one square thing. A pill is only ever a filter.

**Lines: two kinds, on controls only.**

| Kind | Its one meaning | Where |
|---|---|---|
| Solid 1 px | You can tap this | The underline of a link (`--ink`, drawn as text decoration); the edge of a button, chip or field (`--edge`) |
| Solid 3 px, `--ink` | This is the current one | The current destination; the selected reading |

The focus ring is separate: a 2 px `--ink` outline, 2 px clear of the control, on every control in both themes.
No dashed, dotted or hatched form exists. No shadow.

## 6. A count, how widely, one source, moving or quiet

| What | How A shows it |
|---|---|
| A count on a row | The sentence `Reported by {k} outlets in {l} languages` in the facts line, 14 / 400 `--ink-2`, with its two figures 14 / 700 `--ink`; then ` · ` and the time. Once. No logos, bar, tiles or language codes beside it |
| How widely, inside a record | `Who reported it`, then `{k} of the {N} outlets Prism reads`, then the split as its sentence of words and counts with the figures heavy, then one row a report. No drawing of the split at all |
| One source or many | Many: the count sentence, and nothing else. One: the sentence, then on its own line the state mark and `One source so far` |
| Moving or gone quiet | Moving: `Latest` and its time. Quiet: the mark and `Nothing new in {d} days.`, and the block's label reads `Last development` behind the mark, with its date. In a list every row carries one or the other |
| Provisional | The mark and `Provisional grouping` beside the subject; its sentence under the name, as body text |
| Read or unread | Unread: the headline is 700. Read: the headline is 400 and a tick is shown, with the text `Read`: under the position on an edition item, at the start of the facts line on a row |
| Not counted yet | `—` in the figure's place in `--ink-2`, the label kept and not underlined, `Not counted yet` beneath |

**The state line.** An 8 px solid `--ink` square, then the words at facts size in `--ink`, on a line of their own
under the facts line, never cut. It differs from a fact by three things, none of them tone alone: the mark, a line
to itself, and ink in place of `--ink-2`. The words are not bold, because 700 at 14 px closes up in Kannada and
Nastaliq. The normal state has no mark and no badge.

**Figures in other scripts.** The digits are Latin in every language and are set in Noto Sans 700, so the heavier
figure never depends on a script's own bold. The words around them stay 400. In Urdu the figure is 14 px inside
16 px text, since Latin digits stand taller than Nastaliq at one size, and is isolated left to right.

## 7. What says "this can be tapped"

| Form | What a tap does | Where |
|---|---|---|
| Underlined text | Goes where the words say | A name in a summary, the story after `Part of`, `See the original`, `Following →`, the way back, the footer |
| A headline in a list, 700 | Opens that report. The whole row or item is the target | Edition items, rows, `Latest`, `Began`, timeline entries, results |
| A figure over an underlined label | Opens what it counts | The story header's four figures |
| Rounded and filled with ink | The screen's main action. One in a screenful at most | `Follow` in a story's header, `Tell me when tomorrow's edition is ready`, `Ask about this story` |
| Rounded with an edge | Acts here, or takes typing | `Follow` on an item, `Share`, `Menu`, `Filter`, `Try again`, a chip, the search field |

- **Never tappable:** `--ink-2` text, the state line, a section's label, a figure whose label is not underlined.
- Pressed: `--tone` fills the whole target. From expanded up, pointing at a headline underlines it.
- A selected chip is filled and gains a tick. `Following` is an edge button with a tick and the changed word.
- Busy: the label changes to the spec's own (`Following…`) on `--tone`; the control keeps its size. No spinner.
- Unavailable: `--ink-2` label, edge kept, and the reason in words beside it.
- Every target is 44 × 44 px or more and 8 px from the next, at 360 × 640. A chip is 44 high.

## 8. Navigation at each width, for both kinds of page

| Width | An `app` page | A `record` page |
|---|---|---|
| Compact, under 600 | The wordmark on a row at the top, not pinned. A **bottom bar**, pinned, `--over`, 64 px: five targets of 64 × 56 with 8 between (352 of 360), an icon over the name | A **top bar**, pinned, `--over`, 56 px: at the start an arrow and the way back, named and underlined (`Back to Today`); at the end `Menu`, the word in an edge button. No bottom bar |
| Medium, 600–1023 | A **rail** of its own at the start edge, `--over`, 88 px wide: five targets of 72 × 64, icon over name at 14 px. The wordmark heads the content column | The same rail. The way back is an underlined link at the head of the column |
| Expanded and up | A **left sidebar**, `--over`, 240 px: the wordmark, then five rows of 44 px, icon beside name at 16 px. `Search` is a destination here, not a field | The same sidebar, and the way back as at medium |

- **The current destination differs in three ways besides tone:** a 3 px `--ink` bar (across the top of its target
  in the bottom bar, down its start edge in the rail and sidebar), its name in 700, and its icon filled. The
  other four are 400, `--ink-2`, outlined.
- `Following` carries its count as digits, 12 / 700 `--ground` on an `--ink` pill at the icon's corner.
- `Menu` opens a panel that blocks the page: the wordmark, the five as rows in order with the same names and
  count, and `Close`. On a compact `record` page the wordmark lives there and in the footer.
- Pinned at 360 × 640: 64 px on an `app` page and 56 px on a `record` page, one bar, opaque. Where a name in an
  Indian script or Urdu needs two lines the bar grows, to 88 px at most. Under 480 px high nothing is pinned:
  navigation sits at the top of the page, in its flow. Scroll padding keeps a focused control clear of a bar.
- The footer, with Help and the grievance contact, is the same list on every page at every width.
- In Urdu the sidebar and rail are on the right, the order runs right to left and the arrow points right.
- The wordmark is the address as text from `shared/lib.js`, Noto Sans 700, 16 px at compact and 18 above. No mark.

## 9. A professional reading, present and absent

- **Present, two readings or more:** a section under its one name, then text tabs, one a reading, each 44 px high.
  The selected tab is 700 with the 3 px bar beneath it; the others are 400. No hue and no shape. Choosing one
  swaps the text at once, and the change is announced as a status.
- **Present, one reading:** its name as a plain label and the reading beneath. One option is not a switch.
- **Absent:** nothing. No heading, no empty tab, no gap. Nothing on a row or on Today points to a reading.

## 10. Its two motions, and reduced motion

| Motion | Where | Duration and easing |
|---|---|---|
| **Slide in** | A blocking panel (`Menu`, `Who reported it`, `Filter`): from the bottom at compact, from the end edge above | 200 ms in, 150 ms out, ease-out `cubic-bezier(0.2, 0, 0, 1)` |
| **Fade in / Fade out** | The toast (`Link copied`) and the scrim | 150 ms, the same ease-out |

Everything else is instant: a reading's swap, `See the original`, the pressed fill, a chip, a read mark. Only
transform and opacity change, so the phone redraws no layout. There is no crossfade, no shimmer, no spinner and
no figure counting up. **With reduced motion both durations are 0: the panel and the toast are simply there, and
nothing moves.**

## 11. Dark as its own design

- **The ground is black**, `#000000`, and the hierarchy is lightness alone. Nothing is tinted.
- **Raised means lighter.** A bar, the rail or a panel is `#1C1C1C` on black. In light the same things step
  darker than the page. Both move toward the middle; neither theme is the other inverted.
- **Ink is `#E8E8E8`, not white:** 17.14:1 on black, so 700 headlines do not glare. `--ink-2` is 8.83:1.
- **An ink fill is the brightest thing on a dark screen**, so the rule of one filled button in a screenful
  matters most here. Today's first screen has none: `Follow` on an item is an edge button.
- Under a panel the scrim dims the page's text to under a third, so the panel is the lit part of the screen.
- A photograph is shown as printed, in both themes. No text is ever set over one.

## 12. What it deliberately does not have

An accent hue, or any hue · a serif · a monospace · italics, capitals or letter-spacing · a rule, hairline or
border on a reading surface · cards and shadows · a dashed, dotted or hatched form · a gradient, a spectrum or a
drawn mark · a bar or any drawing of the split by kind of outlet · outlet logos in a stack · language codes · a
badge for the normal state · a timeline rail or dots (the time gutter keeps the form) · a row that scrolls
sideways · a pinned action bar · a spinner or shimmer · a photograph before a headline · a weight between 400
and 700 · a size under 12 px.

## 13. The thirteen questions

| Question (audit §8) | A's answer |
|---|---|
| The count sentence on a row, once | The facts line under the headline: the sentence in `--ink-2`, its two figures 14 / 700 `--ink`, then the time. Nothing else on the row counts |
| One source from many, moving from quiet, in greyscale | A is greyscale already. The square mark and `One source so far` on a line of their own; `Latest` against the marked `Last development` and `Nothing new in {d} days.` |
| Today's first screen, and where the first headline starts | The wordmark row, `Today · {date}`, `{n} stories · updated {HH:MM}`, the first item, the top of the second, the bottom bar. The first headline starts about 146 px down: 17% of 844, 23% of 640 |
| The lead item with and without a photograph | The same item. With one, the photograph follows the count sentence at full measure, 3:2, with its credit beneath as a facts line. The headline does not move |
| A story's name, four figures, `Latest` and `Began` on a first screen | Subject, the name at 28, the figures as a 2 × 2 grid of links at 24, `Latest` with a 20 headline, `Began` with a 16 one, then `Follow` and `Share`: about 750 px for a two-line name, inside 844 |
| A record's first screen on a phone, and what is pinned | The top bar, then the headline from about 80 px (9%), whose headline it is, the count, `Summary`. Pinned: Today and Search the bottom bar, 64; a record and a story the top bar, 56. Actions sit at the record's end, in the flow |
| A professional reading, present and absent | Text tabs under its name, bar and weight on the selected, an instant swap. Absent: nothing (§9) |
| What can be tapped, and what a tap does | Five forms, each with one result (§7): underline, a 700 headline in a list, a figure over an underlined label, an ink fill, an edge |
| What separates sections, and the two kinds of line | 48 px and the section's label. Solid 1 px means it can be tapped; solid 3 px means it is current (§5) |
| A fact line that does not fit; chips that continue sideways | The line wraps at ` · `; the dot belongs to the fact after it and is clipped at the start of a line; nothing is cut. Chips never continue: the row shows what fits on one line and `Filter` at its end opens the rest |
| Loading, empty, error, not counted yet | Loading: `--tone` blocks the size of the lines they stand for, still, announced. Empty: the spec's sentence as body text where the content would start. Error: the mark, the sentence, `Try again`. `—` with `Not counted yet` |
| One whole screen in Urdu, mirrored | `dir="rtl"`: gutters, the state mark, the time gutter and the sidebar on the right; arrows turned; Nastaliq one step up at 1.8; figures, Latin names and `[n]` isolated left to right |
| Dark as its own design | Black ground, lighter raised surfaces, ink short of white, one fill a screen (§11) |

## 14. Tokens

```css
:root {
  /* colour: seven, no hue */
  --ground: #FFFFFF; --over: #F4F4F4; --tone: #E9E9E9;
  --ink: #111111; --ink-2: #595959; --edge: #7D7D7D; --scrim: rgb(0 0 0 / 0.5);
  /* type: one list; a file loads only when its script is on the page. Noto Sans first, for digits and Latin */
  --font: "Noto Sans", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Kannada",
          "Noto Sans Malayalam", "Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Telugu",
          "Noto Nastaliq Urdu", sans-serif;
  --text-1: 12px; --text-2: 14px; --text-3: 16px; --text-4: 18px;
  --text-5: 20px; --text-6: 24px; --text-7: 28px; --text-8: 34px;
  --weight-text: 400; --weight-strong: 700;
  --leading-headline: 1.25; --leading-item: 1.3; --leading-row: 1.4; --leading-body: 1.5;
  --leading-facts: 1.45; --leading-figure: 1.2; --leading-indic: 1.6; --leading-urdu: 1.8;
  /* space */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px;
  --measure: 680px; --gutter-time: 56px; --state-mark: 8px;
  /* shape */
  --radius-control: 8px; --radius-panel: 16px; --radius-pill: 999px;
  /* lines: two kinds, and the focus ring */
  --line-tap: 1px; --line-current: 3px; --ring: 2px; --ring-offset: 2px;
  /* targets and pinned bars */
  --target: 44px; --target-gap: 8px; --bar-bottom: 64px; --bar-top: 56px; --rail: 88px; --sidebar: 240px;
  /* motion */
  --slide-in: 200ms; --slide-out: 150ms; --fade: 150ms; --ease-out: cubic-bezier(0.2, 0, 0, 1);
}
[data-theme="dark"] {
  --ground: #000000; --over: #1C1C1C; --tone: #2E2E2E;
  --ink: #E8E8E8; --ink-2: #A8A8A8; --edge: #7A7A7A; --scrim: rgb(0 0 0 / 0.7);
}
@media (prefers-reduced-motion: reduce) { :root { --slide-in: 0ms; --slide-out: 0ms; --fade: 0ms; } }
```

## 15. Risks

Strict "no hue" fails none of the sixteen constraints on paper, and every state reads in greyscale. These are
what could still fail, each with what would show it.

1. **Nothing is blue, and a headline that opens a report carries no mark at all.** It rests on weight, place and
   what news lists usually do. *Shows in:* the cold read, if fewer than three of four say a row opens its report,
   or miss that the story's four figures are links. *Smallest fix:* an arrow at the end of each row. Not a colour.
2. **Two weights and no serif may not let the headline win in every script.** At 1.6 and 1.8 a four-line 700
   headline in Hindi or Urdu is a tall grey block, and 14 or 16 px labels in 700 may close up in Kannada and
   Nastaliq. *Shows in:* the cold read of Today in Hindi and Urdu ("what is the main thing here?"), the component
   sheet's label row, and 200% text. *Smallest fix:* labels in those scripts go one size up at 400.
3. **The underline is the only sign of a link, and it runs through below-base forms.** Devanagari and Kannada
   conjuncts and Nastaliq's descending strokes cross a line set at the Latin offset. *Shows in:* the component
   sheet's link row in Hindi, Kannada and Urdu at 14 and 16 px. *Smallest fix:* a per-script underline offset,
   and for Urdu the line beneath the whole line box.
4. **An error looks like everything else.** `Today's edition could not load.` is ink with a mark, like any state;
   loading blocks are 1.21:1 and 1.55:1 against the ground, below 3:1. *Shows in:* a task test timing how long a
   reader takes to notice an error or an offline message, and loading viewed in daylight on the reference phone.
   *Smallest exception, only if that test fails:* one red, for the text of a `role="alert"` message alone, its
   contrast computed first, the mark and the words kept. Loading blocks would move to `--edge`, 4.12:1.
5. **The 35.9 KB figure is unproven, and Urdu is the heaviest set of the three readers.** AOSP lists the Indian
   script faces as fallbacks without names, so a browser may not match `local()`, and the reader then downloads
   135.1 or 126.4 KB. *Shows in:* the network panel on the reference phone (T-059), per language.
