# Direction A · Space — the system on one page

Task T-081 · decision D-24 · 2026-12-04 · fills in [`../README.md`](../README.md) §1 column A, in §2's order, under its eleven rulings. Contrast figures are computed (WCAG relative luminance, run 2026-12-04). Font file sizes are from `../font-facts.md`. Positions on Today are measured on the drawn page; the others are arithmetic from the tokens below.

## 1. In five lines

1. It starts from the reader's task: a ₹8–10k Android phone, three minutes, any of thirteen languages.
2. Space separates, at a scale a reader cannot miss: 64 px between edition items on a phone, 96 from medium up and between sections. There is no rule, border or divider on a reading surface, and no card.
3. One sans per script, in two weights, 400 and 700. Hierarchy is size, weight and space: an edition item's headline is 28 px, the first 34, and the first headline is the largest thing on each screen. An item starts at its position, a figure at its headline's size.
4. No hue. Seven greys, light and dark. The action colour is ink: text you can tap is underlined, a headline, a count sentence or a figure's label that opens ends in an arrow, a control is a rounded outline, and the main action is filled.
5. A state is words behind one square mark. A count is a sentence with heavier figures. Nothing scrolls sideways, and one bar at most is pinned.

## 2. Palette, light and dark, with computed contrast

Seven tokens a theme, all neutral: chroma zero and no undertone, since an undertone is a hue. Text on the ink fill uses `--ground`.

| Token | Light | Dark | Its one job |
|---|---|---|---|
| `--ground` | `#FFFFFF` | `#000000` | The page |
| `--over` | `#F4F4F4` | `#1C1C1C` | The ground of what sits over the page: a pinned bar, the rail, the sidebar, a panel, the toast |
| `--tone` | `#E9E9E9` | `#2E2E2E` | A fill that is gone in a moment: under a finger, or where content is still loading |
| `--ink` | `#111111` | `#E8E8E8` | What is read or acted on: text, underlines, icons, the fill of the main action, the two marks, the current bar, the focus ring |
| `--ink-2` | `#595959` | `#A8A8A8` | Text that supports a headline: an edition item's position, the facts line, credits, `Read`, the names of destinations that are not current |
| `--edge` | `#7D7D7D` | `#7A7A7A` | The outline of a control |
| `--scrim` | `rgb(0 0 0 / 0.5)` | `rgb(0 0 0 / 0.7)` | Covers the page behind a panel that blocks it |

| Pairing | Light | Dark | Needs |
|---|---|---|---|
| `--ink` text on `--ground` · on `--over` (bars, panels, the toast, the count on `Following`) · on `--tone` | 18.88 · 17.17 · 15.55 | 17.14 · 13.91 · 11.08 | 4.5 |
| `--ink-2` text on `--ground` · on `--over` · on `--tone` | 7.00 · 6.37 · 5.77 | 8.83 · 7.17 · 5.71 | 4.5 |
| `--ground` text on the `--ink` fill of the main action | 18.88 | 17.14 | 4.5 |
| `--edge` control outline against `--ground` · `--over` · `--tone` (pressed) | 4.12 · 3.74 · 3.39 | 4.89 · 3.97 · 3.16 | 3 |
| Focus ring, current bar, state mark, arrow and the main action's fill, in `--ink`, against `--ground` · `--over` | 18.88 · 17.17 | 17.14 · 13.91 | 3 |
| Icons in `--ink-2` (the tick beside `Read`, destinations not current), against `--ground` · `--over` | 7.00 · 6.37 | 8.83 · 7.17 | 3 |
| Not boundaries, printed so nobody relies on them: `--over` · `--tone` against `--ground` | 1.10 · 1.21 | 1.23 · 1.55 | none |

- **The split by kind of outlet has no fills.** It is words and counts (§6), so there is no neighbouring pair to check. No meaning rests on a difference of tone: every state also has a word, a mark, a weight or a place (§6, §7). A greyscale screenshot of A is the screenshot, except for a photograph.

## 3. Typefaces per script

All SIL OFL 1.1 (Google, Noto). Files are woff2 as the font host serves them, one variable file a face, `wght` only. A uses 400 and 700 and nothing between.

| Script | Face | File, KB |
|---|---|---|
| Latin, and every figure in every language | Noto Sans | 35.9 |
| Devanagari (Hindi, Marathi) | Noto Sans, its own Devanagari subset | 99.3 |
| Kannada | Noto Sans Kannada | 90.6 |
| Urdu | Noto Nastaliq Urdu, Arabic subset (README: Nastaliq in every direction) | 239.2 |
| The other seven | Noto Sans Bengali · Gujarati · Gurmukhi · Malayalam · Oriya · Tamil · Telugu | 107.9 · 112.5 · 33.8 · 89.4 · 98.8 · 50.4 · 123.8 |

- **A Hindi reader downloads 135.1 KB** (Latin 35.9 + Devanagari 99.3), **a Kannada reader 126.4 KB** (35.9 + 90.6), **an Urdu reader 275.1 KB** (35.9 + 239.2). The totals are the font facts' own: the files for the reader's own script.
- **Today as drawn costs more** (measured at 390×844 in a fresh browser, every file the page's text needs, the other scripts' headlines in `Everything reported today` included): 352 KB in 5 files in English, Hindi and Kannada alike, 612 KB in 7 files in Urdu.
- A file loads only when its script is on the page. A page that prints a headline in another script, as a record's list of reports does, adds that script's file. `"Noto Sans"` is first in the family list for every script, so digits, spaces and Latin names inside Urdu or Kannada come from the file already loaded.

## 4. The type scale and its per-script adjustments

Eight sizes, whole pixels: **12 · 14 · 16 · 18 · 24 · 28 · 34 · 44**. Two weights. No capitals as a style, no letter-spacing and no italics in any script, Latin included. Each cell is size / weight / line height.

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline: a record's headline, a story's name | 34 / 700 / 1.15 · from expanded 44 | 34 / 700 / 1.45 · from expanded 44 | 34 / 400 / 1.8 · from expanded 44 |
| Item headline: an edition item. The edition's first item is one step up | 28 / 700 / 1.2 · first item 34 / 700 / 1.15 · from expanded 34 and 44 | 28 / 700 / 1.45 · first item 34 · from expanded 34 and 44 | 28 / 400 / 1.8 · first item 34 · from expanded 34 and 44 |
| An edition item's position | its headline's size / 400 / 1.2, `--ink-2` | the same | the same |
| `Latest`'s headline | 24 / 700 / 1.2 | 24 / 700 / 1.45 | 24 / 400 / 1.8 |
| A heading: a section's heading (`Summary`, `Who reported it`, `Exact words`, a professional reading's name, `Everything reported today`, `How it unfolded`, a search group), an `app` page's own heading, the end block's, a panel's title | 18 / 700 / 1.4 | 18 / 700 / 1.6 | 24 / 400 / 1.8 |
| Row headline: a row, a timeline entry, `Began`; also a button's label | 16 / 700 / 1.4 | 16 / 700 / 1.6 | 16 / 400 / 1.8 |
| Body: a summary, a quote's words, reported speech, the lists in a panel | 16 / 400 / 1.5 · from expanded 18 | 16 / 400 / 1.6 · from expanded 18 | 18 / 400 / 1.8 |
| The facts line: the count sentence, whose headline it is, times, credits, `[n]`, the words of a state, `Read` | 14 / 400 / 1.45 | 14 / 400 / 1.6 | 16 / 400 / 1.8 |
| A label: a label inside a thing (a story's subject, `Where it stands`, `Latest`, `Began`, a day in a timeline, a panel's language group, `Reported, not a direct quote`). A chip is the same at 400, and 700 when selected | 14 / 700 / 1.45 | 14 / 700 / 1.6 | 16 / 400 / 1.8, in `--ink` |
| A figure in the story header | 24 / 700 / 1.2 | the same: digits are Latin | the same |
| A figure in a sentence | 14 / 700 | 14 / 700 | 16 / 700, inside 16 px text, a quarter of its size clear of the words beside it |
| A destination's name in the bottom bar | 12 / 400, current 700 / 1.3 | 14 / 1.6 | 16 / 400 / 1.8 |

- **Indian scripts** keep the Latin sizes at every role, the headline roles included (a record's headline, a story's name, an edition item), with a floor of 14 (README ruling 11). Their headlines are set at 1.45, at which the Hindi and Kannada shots show no mark clipped and none touching the next line, conjuncts with a reph, ू and ृ, and Kannada's subscript consonants included; every other role is at 1.6. **Urdu** is 400 at every role, because Noto Nastaliq Urdu at 700 breaks its joins (گاندھی is drawn apart); hierarchy there is size alone, a label is told from the facts line by `--ink` against `--ink-2`, and a selected chip or the current destination by its tick or bar; the Latin figures inside it stay 700. A headline's last line has 8 px more under it, for Nastaliq's descenders. Urdu takes the Latin sizes at the headline roles, at `Latest`'s headline (24) and at a row's headline (16, which is also its floor), so an Urdu headline in a row is no larger than the Latin ones beside it and a story's name leads its `Latest`. A facts or state line is one size: with an Urdu word in it, the whole line is 16. It is one step up at every other role, except its body from expanded, which stays 18 since 20 has left the scale; a floor of 16 and a line height of 1.8, because Nastaliq is small on its body. Line heights are where testing starts (constraint 9).
- **Where the old 20 went:** an edition item's headline moved to 28, `Latest`'s headline to 24, an `app` page's own heading, the end block's and a panel's title to 18, and Urdu's body from expanded stays at 18.
- **A headline is 700 whether or not it has been read.** Its weight ranks it on the screen; it is not the sign that it can be tapped (the arrow is) or that it is unread (nothing is; read has its own mark). **An edition item's position** is its figure at its headline's size, 400, `--ink-2`, on a line of its own at the start edge, 4 px above the headline: the landmark the item starts at. It is always shown.
- `Part of` is two lines that stack 4 px apart from the top: `Part of` and the story, filling the room up to `Follow`'s 12 px gap, then `{d} developments` on a line of its own. `Follow` sits beside them, centred on the pair. The block has this one shape on every item and at every width where the two fit side by side.
- A quote is body text in quotation marks, in ink, indented 24 px at the start. No rule beside it, not italic. Its line is two parts: the speaker and the role, which wrap as they must, then the language (when it is not the page's), the outlet and the time on a line of their own. The outlet and the time are one part that never breaks; the language stays on their line, and takes a line above them only where the three are wider than the column. Reported speech is body text with its label and no marks, at the column's edge, not indented.
- **Who wrote it comes first.** `Written by software from the {k} reports below` is a facts line 4 px under the `Summary` heading, before the text. A professional reading is the same: its name as a section's heading, `Written by software from the reports above` under it, its text, then its points as a list, 16 px apart, so a point's own lines hold together; each point hangs from a mid-dot in `--ink-2` (the dot between facts), its text set in 16 px from it.
- Figures in the story header and times in a timeline are tabular, so columns line up. 12 px has two uses, both Latin: the five names in the compact bar and the digits of the count on `Following`.

## 5. Space, shape and the kinds of line

**Space**, seven steps: 4 · 8 · 12 · 16 · 24 · 64 · 96.

| Gap | Where |
|---|---|
| 4 | Between the lines of one thing: position, headline, whose headline it is, the count; a section's heading and the line that says who wrote it; the two lines of `Part of` |
| 12 | Between the parts of one thing: before a quote, before `Part of`, before a photograph (an edition item's, and a record's after `Summary`) |
| 24 | Between rows, in `Everything reported today` and every list; under the edition's head, which belongs to the list it heads; above a record's headline, under its bar; between `Part of` and a record's actions, which close the page as one group. Also the indent of a quote |
| 64 | Between edition items at compact; above a day's label in a timeline; above the group that closes a record (`Part of` and the actions) |
| 96 | Between edition items from medium up; before a labelled section, whose heading is a real heading; before the footer. Nowhere else |

Each thing starts at something that is already content: an item at its position, a row at its 700 headline (a report's row at its outlet and time), a timeline entry at its time in a 56 px gutter, a section at its heading. `Older developments` starts at the gutter's edge, under the entries it continues.

**One edge a row.** A row, an edition item, a timeline entry, `Latest`, `Began` or a quote whose headline or words run the other way from the page (an Urdu headline on an English page, an English quote on an Urdu one) takes that text's edge: its headline or words start there, and every line under them sits at the same edge by alignment. Only the headline or the quote's words carry the other direction; the lines in the page's language (facts, state, label, position, `Part of`, a quote's line), at any depth, keep the page's direction for the order of their parts, so a ` · ` stands between two parts and never at a line's edge. The page margin is 16 at compact and 24 at medium. Prose is never wider than 680 px.

**Shape.** Rounded corners belong to controls: 8 px on a button and a field, a full pill on a chip, and 8 px on the pressed fill under a target. A panel has 16 px corners. Everything that is not a control is square: a photograph, the toast, a loading block, the state mark. The count on `Following` has no shape at all.

**Lines.** By README ruling 2, A has **one counted kind of line** and no rule or border anywhere else. No dashed, dotted or hatched form exists, and no shadow.

| Line | Counted | Its one meaning | Where |
|---|---|---|---|
| Solid 3 px, `--ink` | yes | This is the current one | The current destination (under its name in the bottom bar, down its start edge elsewhere); the selected reading |
| A link's underline, 1 px `--ink`, text decoration | no | This text can be tapped | Links, the labels of the story header's figures, a reading that is not selected |
| A control's closed outline, 1 px `--edge` | no | This is a control | A button that is not the main action, a chip, a field |
| The focus ring, 2 px `--ink`, 2 px clear of the control | no | The keyboard is here | Every control, in both themes |

## 6. A count, how widely, one source, moving or quiet

| What | How A shows it |
|---|---|
| A count on a row | The sentence `Reported by {k} outlets in {l} languages` in the facts line, 14 / 400 `--ink-2`, its two figures 14 / 700 `--ink`; then ` · `, `Latest` and the time. Once. No logos, bar, tiles or language codes beside it |
| How widely, inside a record | `Who reported it`, then `{k} of the {N} outlets Prism reads`, then the split as its sentence of words and counts with the figures heavy, then one row a report: outlet · time, then its headline, its `[n]` (14 / 400 `--ink-2`) after the last word and before the arrow. The split is not drawn at all, and so is the same at one outlet |
| One source or many | Many: the count sentence and nothing else. One: the sentence, then on its own line the state mark and `One source so far` |
| Moving or gone quiet | Moving: `Latest` and its time, on every count line and on a story found in search. Quiet: the mark and `Nothing new in {d} days.`; the block's label is the mark and `Last development`, with its date. In a list every row carries one or the other |
| Provisional | The mark and `Provisional grouping` beside the subject; its sentence under the name, as body text |
| Read or unread | Read: a tick and the word `Read`, 14 / 400 `--ink-2`. On an edition item they follow the position on its line, 8 px after it; on a row they are a line of their own under the facts line. Unread: nothing. The position, the headline, its weight and its arrow do not change |
| Not counted yet | `—` in the figure's place in `--ink-2`, the label kept and not underlined, `Not counted yet` beneath |

- **The state line.** An 8 px solid `--ink` square, then the words at facts size in `--ink`, on a line of their own under the facts line, never cut. It differs from a fact in three ways, none of them tone alone: the mark, a line to itself, and ink in place of `--ink-2`. The words are not bold. The normal state has no mark and no badge. **Two marks, two meanings:** the square says something about the news; the tick says something the reader did: an item read, a chip chosen, a story followed.
- **Figures in other scripts.** The digits are Latin in every language and are set in Noto Sans 700, so the heavier figure does not use a script's own bold; in Devanagari, Kannada and Nastaliq the words around it stay 400. In Urdu the figure is 14 px inside 16 px text and is isolated left to right.
- **Audit §5's eleven:** the headline wins (§4) · one source in words (above) · quotes, under the printed rule (§4) · the report row (above) · who wrote what, as facts lines · honest empty states (§13) · an ending, spec 01's end block · onboarding, not on these screens · out of how many (above) · contrast (§2) · the timeline, as a time gutter (§5).

## 7. What says "this can be tapped"

| Form | What a tap does | Where |
|---|---|---|
| A headline, or a count sentence, that ends in an arrow | Opens that report, record or story. The whole row or item is the target | On an edition item and a report found in search the count sentence, not the outlet's headline, so the tap is not taken for that outlet's article; rows, `Latest`, `Began`, timeline entries, a record's reports, a story found in search; and the label under each of the story header's figures, which ends in the same arrow, figure and label one target |
| Underlined text | Goes where the words say, or does it in place | A name in a summary, the story after `Part of`, `See the original`, `Following →`, the way back, the label under each of the story header's figures, a reading not selected, the footer |
| Rounded and filled with ink | The screen's main action. One in a screenful at most | `Follow` in a story's header, `Tell me when tomorrow's edition is ready`, `Ask about this story` |
| Rounded with an outline | Acts here, or takes typing | `Follow` on an item, `Share`, `Menu`, `Try again`, `Close`, a chip, the search field. `{n} more` is a chip set after the last whole chip at the row's 8 px gap, saying how many chips it holds; it opens the row in place, wrapped, and opens no panel |
| A destination: an icon with its name, in the navigation | Goes to that destination | The bottom bar, the rail, the sidebar, `Menu` when open |

- Five forms, each with one result; none changes when an item has been read. **Nothing else can be tapped:** text with no underline and no arrow, outside a control and outside the navigation. That covers body text, a quote, the facts line (but an edition item's or a found report's count sentence), a state line, `Read`, a position, a section's label, a figure whose label is not underlined, and a photograph.
- The arrow is the `back` drawing turned to point onward, `--ink`, set after the headline's last word (on a record's report, after its `[n]`) and kept on that word's line: 16 px after a row's headline, an edition item's count line (after its time, the line's last word) and a figure's label, 24 px (the icon size) after a 28, 34 or 44 px headline, centred on the letters' height. It points the way the page reads, whatever the text it follows. Under a headline that runs the other way it leaves the text and sits where the page's lines end, level with the headline's last line. On the component sheet a cell that draws a language is the page for this: its direction turns the arrow. Only a last word wider than its line (200% text) may break, and then the arrow follows its last part. From expanded up, pointing at a headline underlines it. Pressed: `--tone` fills the whole target. A read item is the same target as an unread one.
- A selected chip keeps its outline and gains a tick and a 700 label. `Following` is an outlined button with a tick and the changed word. Busy: the label becomes the spec's own (`Following…`) on `--tone` and the control keeps its size; no spinner. Unavailable: an `--ink-2` label, the outline kept, and the reason in words beside it.
- The toast is a square band of `--over`: a tick and the words, 14 / 400 `--ink`, from the start edge. At compact it runs across the foot of the screen, above the bottom bar where there is one; from medium up it is sized to its words, 24 px above the foot, starting at the content column's edge. It has no close: it leaves on its own, and `Link copied` has nothing to undo.
- Every target is 44 × 44 px or more and 8 px from the next, at 360 × 640: a one-line headline's link and the story after `Part of` reach 44 by padding that does not move the lines; the search field is 44 high inside its outline; `Clear` is 44 wide. A chip is 44 high. No gesture is needed anywhere.
- **Icons** are the drawings in `shared/icons.js`: 24 px in the navigation and in controls, 16 px beside text (the arrow, the tick), drawn with a 1.5 px stroke. The current destination's icon is not filled, since the file has no filled forms; its stroke is 2.5 px.

## 8. Navigation at each width, for both kinds of page

| Width | An `app` page | A `record` page |
|---|---|---|
| Compact, under 600 | The wordmark at the start edge on a row of 48 px, not pinned. A **bottom bar**, pinned, `--over`, 64 px: five targets of 64 × 56 with 8 between (352 of 360), an icon over the name | The same wordmark row, then a **top bar**, `--over`, 56 px, which pins when it reaches the top: at the start an arrow and the way back, named and underlined (`Back to Today`); at the end `Menu`, the word in an outlined button. No bottom bar |
| Medium, 600–1023 | A **rail** of its own at the start edge, `--over`, 88 px wide: five targets of 72 × 64, an icon over the name at 14 px. The wordmark heads the content column | The same rail and wordmark. The way back is an underlined link under the wordmark |
| Expanded and up | A **left sidebar**, `--over`, 240 px: the wordmark, then five rows of 44 px, an icon beside the name at 16 px. `Search` is a destination, not a field | The same sidebar. The way back is an underlined link at the head of the column |

- **The current destination differs in two ways besides tone:** the 3 px `--ink` bar, which is its sign (under its name, inside the bottom bar; down its start edge in the rail, the sidebar, the wrapped list and `Menu`), and with the bar, weight: its name in 700 and its icon's stroke 2.5 px. The other four are 400, 1.5 px, `--ink-2`.
- `Following` carries its count as bare digits, 12 / 700 `--ink`, at the top end corner of its icon: no fill, no shape. `Menu` opens a panel that blocks the page: the five as rows in order, with the same names and count, and `Close`.
- **At 320 px** the five targets are 56 × 56 with 8 between (312 of 320). A name that needs two lines in an Indian script or Urdu grows the bar, to 96 px at most. **At 200% text**, when a name is wider than its target or the wordmark wider than the sidebar (the address is never broken), and whenever the screen is under 480 px high, nothing is pinned: the five sit under the wordmark as a wrapped list of 44 px rows, in the page's flow. Nothing is cut and nothing scrolls sideways.
- Pinned at 360 × 640: 64 px on an `app` page, 56 px on a `record` page; one bar, opaque. The page's scroll padding is the bar's height and the focus ring's, set whenever the bar is pinned, so a focused control is never under it.
- **A panel's list** scrolls inside the panel, not the panel itself, and takes the keyboard (its ring is drawn inside the panel's edge), so a long `Who reported it` can be read without a pointer and Tab never lands on the dialog. `Close` and Escape return focus to what opened it.
- **The column.** At medium it is centred in the width beside the rail, 680 px at most. From expanded up it is 680 px and starts 64 px after the sidebar; the width beyond it stays empty on every page, a story's included: `Who reported it` opens as the panel, never drawn open beside the header.
- The footer, with Help and the grievance contact, is the same list on every page at every width. The wordmark is the address as text from `shared/lib.js`, Noto Sans 700, 16 px at compact and 18 above. No drawn mark.

## 9. A professional reading, present and absent

- **Present, two readings or more:** a section under its one name, then text tabs, one a reading, each 44 px high. The selected tab is 700 with the 3 px bar beneath it. The others are 400 and underlined, like any text that can be tapped. No hue and no shape. Choosing one swaps the text at once, and the change is announced as a status. Not on these screens: the record drawn has one reading.
- **Present, one reading:** its name as a section's heading (18 / 700), then `Written by software from the reports above` as a facts line 4 px under it, its text, and its points as a list, 16 px apart, each hanging from an `--ink-2` mid-dot. One option is not a switch. **Absent:** nothing. No heading, no empty tab, no gap. Nothing on a row or on Today points to a reading.

## 10. Its two motions, and reduced motion

| Motion | Where | Duration and easing |
|---|---|---|
| **Slide in** | A blocking panel (`Menu`, `Who reported it`): from the bottom at compact, from the end edge above | 200 ms in, 150 ms out, ease-out `cubic-bezier(0.2, 0, 0, 1)` |
| **Fade in / Fade out** | The toast (`Link copied`) and the scrim | 150 ms, the same ease-out |

Everything else is instant: a reading's swap, `See the original`, the pressed fill, a chip, a read mark. Only transform and opacity change. No motion draws a line. No crossfade, no shimmer, no spinner, no figure counting up. **With reduced motion both durations are 0: the panel and the toast are simply there, and nothing moves.**

## 11. Dark as its own design

- **The ground is black**, `#000000`, and the hierarchy is lightness alone. Nothing is tinted. **Raised means lighter:** a bar, the rail, a panel or the toast is `#1C1C1C` on black; in light the same things are a step darker than the page.
- **Ink is `#E8E8E8`, not white:** 17.14:1 on black for 700 headlines. `--ink-2` is 8.83:1.
- **The ink fill is the brightest thing on a dark screen**, and one screenful holds one at most. Today's first screen has none: `Follow` on an item is outlined.
- Under a panel the scrim dims the page's text to under a third, so the panel is the lit part of the screen. A photograph is shown as printed in both themes, and no text is ever set over one.

## 12. What it deliberately does not have

An accent hue, or any hue · a serif · a monospace · italics, capitals or letter-spacing · a rule, hairline or border on a reading surface · cards and shadows · a dashed, dotted or hatched form · a gradient, a spectrum or a drawn mark · a bar or any drawing of the split by kind of outlet · outlet logos in a stack · language codes · a badge for the normal state · a fill or a rounded corner on anything that is not a control or a panel · a timeline rail or dots · a row that scrolls sideways · a pinned action bar · a spinner or shimmer · a photograph before a headline · a weight between 400 and 700 · a size under 12 px · a spec string typed by hand (all come from `shared/lib.js`).

## 13. The thirteen questions

| Question (audit §8) | A's answer |
|---|---|
| The count sentence on a row, once | The facts line under the headline: the sentence in `--ink-2`, its two figures 14 / 700 `--ink`, then `Latest` and the time. Nothing else on the row counts |
| One source from many, moving from quiet, in greyscale | A is greyscale already. The square mark and `One source so far` on a line of their own; `Latest` against the marked `Last development` and `Nothing new in {d} days.` |
| Today's first screen, and where the first headline starts | The wordmark row, `Today · {date}`, `{n} stories · updated {HH:MM}`, the first item whole at 34, the bottom bar; at 844 also the second's position and its headline at 28. The first headline starts at 21.1% of 844, and at 27.9% at 360 × 640 (measured). On Search the first result starts about 250 px down: 30% and 39% |
| The lead item with and without a photograph | The same item. With one, the photograph follows the count sentence at full measure, 3:2, square, its credit beneath as a facts line. The headline does not move |
| A story's name, four figures, `Latest` and `Began` on a first screen | Subject, the name at 34, the figures as a 2 × 2 grid at 24 over underlined labels that end in the arrow, `Latest` with a 24 headline, `Began` with a 16 one. The name, the figures and `Latest` fit; `Began` starts near the fold, and `Follow` and `Share`, which spec 06 orders after `Began`, start just under it: 866 px on the default story and 848 on the stress story at 390 × 844 (measured) |
| A record's first screen on a phone, and what is pinned | The wordmark row, the top bar, 24 px of space, the headline from about 128 px (15% of 844, 20% of 640), whose headline it is, the count, then 96 px and `Summary` with who wrote it. Pinned: on Today and Search the bottom bar, 64; on a record and a story the top bar, 56. The actions sit at the record's end, in the flow |
| A professional reading, present and absent | Text tabs under its name: bar and weight on the selected, an underline on the others, an instant swap. Absent: nothing (§9) |
| What can be tapped, and what a tap does | Five forms, each with one result (§7): a headline that ends in an arrow, underlined text, the ink fill, a rounded outline, a destination in the navigation |
| What separates sections, and the kinds of line | 96 px and the section's label; 64 px between edition items on a phone, 96 from medium. One counted line: solid 3 px, the current one. An underline and a control's outline are not counted, and each has one meaning (§5) |
| A fact line that does not fit; chips that continue sideways | A ` · ` is drawn only between two facts that share a line, so a wrapped line neither ends nor starts with one, and a fact breaks within itself only when it is wider than the line; nothing is cut. Chips never continue and none is cut: the row shows the whole chips that fit on one line, then `{n} more` at the row's gap, which opens the row in place, wrapped. At 200% text and under 360 px the row wraps of itself and has no control |
| Loading, empty, error, not counted yet | Loading: still, square `--tone` blocks the size of the lines they stand for, announced: on Today an edition item's, on Search a row's (two headline lines and a facts line, 24 apart, under the chip row, which keeps its place). Empty: the given sentence as body text where the content would start. Error: the mark, the sentence, `Try again`. `—` with `Not counted yet` |
| One whole screen in Urdu, mirrored | `dir="rtl"`: the position, the state mark, the time gutter and the sidebar on the right; the order of the five runs right to left; arrows turned; Nastaliq one step up at 1.8; figures, Latin names and `[n]` isolated. An Urdu row among Latin rows carries its own `lang` and `dir` and takes the right edge, its lines with it; an English quote on an Urdu page takes the left |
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
  --text-1: 12px; --text-2: 14px; --text-3: 16px; --text-4: 18px; --text-5: 24px; --text-6: 28px; --text-7: 34px; --text-8: 44px;
  --weight-text: 400; --weight-strong: 700; --leading-figure: 1.2; --leading-indic: 1.6; --leading-indic-head: 1.45; --leading-urdu: 1.8;
  --leading-headline: 1.15; --leading-item: 1.2; --leading-row: 1.4; --leading-body: 1.5; --leading-facts: 1.45;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 64px; --space-7: 96px;
  --column: 680px; --column-start: 64px; --column-2: 320px; --gutter-time: 56px; --state-mark: 8px;
  --radius-control: 8px; --radius-panel: 16px; --radius-pill: 999px; /* controls and panels only; all else is square */
  --line-current: 3px; /* the one counted line */ --underline: 1px; --outline: 1px; --ring: 2px; --ring-offset: 2px;
  --icon: 24px; --icon-text: 16px; --icon-stroke: 1.5px; --icon-stroke-current: 2.5px;
  --target: 44px; --target-gap: 8px; --wordmark-row: 48px; --bar-bottom: 64px; --bar-top: 56px; --rail: 88px; --sidebar: 240px;
  --slide-in: 200ms; --slide-out: 150ms; --fade: 150ms; --ease-out: cubic-bezier(0.2, 0, 0, 1);
}
[data-theme="dark"] {
  --ground: #000000; --over: #1C1C1C; --tone: #2E2E2E;
  --ink: #E8E8E8; --ink-2: #A8A8A8; --edge: #7A7A7A; --scrim: rgb(0 0 0 / 0.7);
}
@media (prefers-reduced-motion: reduce) { :root { --slide-in: 0ms; --slide-out: 0ms; --fade: 0ms; } }
```

## 15. Risks

Each says what would show it in testing. Where a test could force a hue, the risk names the smallest one.

1. **Nothing is blue, and the signs are small.** A headline's sign is an arrow, 16 px on a row and 24 beside the larger headlines; a selected chip differs by a tick and weight; the current destination by a bar and weight. *Shows in:* the cold read, if fewer than three of four say a row opens its report, name the selected chip, or see that the story's four figures are links. *Smallest fix:* the arrow moves to a 24 px column at the row's end. Not a colour.
2. **Two weights and no serif may not let the headline win in every script.** At 1.45 and 1.8 a four-line 700 headline in Hindi or Urdu is a tall dark block, and 14 or 16 px labels in 700 may close up in Kannada and Nastaliq. *Shows in:* the cold read of Today in Hindi and Urdu ("what is the main thing here?"), the component sheet's label row, and 200% text. *Smallest fix:* labels in those scripts go one size up at 400.
3. **The underline runs through below-base forms.** Devanagari and Kannada conjuncts and Nastaliq's descending strokes cross a line set at the Latin offset. *Shows in:* the component sheet's link row in Hindi, Kannada and Urdu at 14 and 16 px. *Smallest fix:* an underline offset per script, and for Urdu the line beneath the whole line box.
4. **An error looks like any other state, and loading is faint.** `Today's edition could not load.` is ink behind the mark. Loading blocks are 1.21:1 in light and 1.55:1 in dark against the ground, under 3:1; the toast's band is 1.10:1 and 1.23:1. *Shows in:* a task test timing how long a reader takes to notice an error, an offline message or `Link copied`, and loading seen in daylight on the reference phone. *Smallest exception, only if that test fails:* one red, for the text of a `role="alert"` message alone, its contrast computed first, the mark and the words kept. Loading blocks would move to `--edge` (4.12:1 · 4.89:1).
5. **Urdu held at the Latin size in rows and at `Latest`.** An Urdu row's headline is 16 and `Latest`'s 24, as in Latin, so they do not out-scale their neighbours; Nastaliq at 16 is small on its body. *Shows in:* an Urdu reader's read of Today's rows, a record's reports and a story's `Latest` at 390, which must confirm both are comfortable. *Smallest fix:* the row back to 18.
6. **Today's first screen has eleven type styles in six sizes** (34, 28, 18, 16, 14, 12; measured at 390, the wordmark left out), over an aim of eight and five. The other three first screens are within it (record 6 and 4, story 7 and 4, search 8 and 4). Two of Today's are the position at 400 beside each headline size, the landmark an item starts at; the others are roles a reader can name (the quote's words, `Follow`, the section's heading, the bar's names and count). *Shows in:* the cold read of Today. *Smallest fix:* none without flattening the direction. The same screen holds 38 pieces of text (27 lines or paragraphs), over the aim of 24: a miss.
7. **What a phone's own faces might save is unmeasured.** AOSP lists Noto Sans Devanagari and Noto Sans Kannada with static 400 and 700, which is why A keeps to those two weights: a page drawn from the phone's faces would match the downloaded one. If the build named those faces first (`src: local(…)`), a Hindi or Kannada reader could fetch Noto Sans Latin alone, 35.9 KB. AOSP lists them as fallbacks without names, so a browser may not match them, and no Android build checked has a Nastaliq face: Urdu stays 275.1 KB. *Shows in:* the network panel on the reference phone (T-059), per language.
