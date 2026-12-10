# Direction B · Surface — the system on one page

Task T-081 · direction B of three ([`../README.md`](../README.md) §1 and its eleven rulings) · 2026-12-04. Contrast figures were computed
with a WCAG relative-luminance script (checked: `#767676` on white = 4.54), printed `light · dark`. Positions in px are arithmetic.

## 1. In five lines

1. **Surface separates.** The ground is a cool field a reader sees beside and between sheets; each thing that opens is a sheet.
2. **A sheet means "this opens", only.** Its page is that sheet, opened; what opens from there lies on the ground beneath it.
3. **Two voices.** A serif at weight 400, set large, for the news's own words; Noto Sans for the product's. No monospace.
4. **One hue, plum, on actions only.** No fill is tinted with it. Every state is a word. No red, green or amber.
5. **Three signs for a tap:** a sheet, its first line (an edition item's or a found report's count sentence) ending in a chevron, opens a page · an underline is a link · a capsule acts in place.

## 2. Palette, light and dark, with computed contrast

Eleven colour tokens a theme, one job each, and one shadow. Neutrals: hue 210–214°. The accent is plum, 320°. Set aside: cobalt
(today's hue), saffron and green (parties' colours in Indian news), red (the left's, and the usual error colour). Its own risk: §15.

| Token | Light | Dark | Its one job | Computed contrast, `light · dark` |
|---|---|---|---|---|
| `--ground` | `#CBD5DF` | `#1A212A` | The field: the page behind everything, bars and the rail | — |
| `--sheet` | `#FFFFFF` | `#323E4C` | A thing you can open, and that thing once open (a page, a panel) | against ground 1.49 · 1.49 |
| `--ink` | `#15202B` | `#E8EDF2` | Text to read; inverted, the toast | on ground 11.09 · 13.77 · on sheet 16.49 · 9.24 · on tint 13.85 · 11.03 · toast text 11.09 · 13.77 |
| `--ink-soft` | `#44505D` | `#BCC5CF` | The facts line, labels, credits, icons | on ground 5.54 · 9.29 · on sheet 8.23 · 6.23 · on tint 6.91 · 7.44 |
| `--accent` | `#93206C` | `#EBB4DC` | Actions: a link, the main action's fill, current | as text, and as a fill against its surface: ground 5.30 · 9.34 · sheet 7.88 · 6.27 · tint 6.62 · 7.48 |
| `--on-accent` | `#FFFFFF` | `#2B0F24` | The label on an accent fill | 7.88 · 10.11 · on the pressed fill 8.39 · 10.32 |
| `--tint` | `#E6ECF1` | `#273240` | The block of a professional reading: a cool tone between page and ground | against sheet 1.19 · 1.19 · against ground 1.25 · 1.25 |
| `--edge` | `#5F6B79` | `#9DA9B6` | The 1 px outline of a control that is not filled; the underline under a report's headline in a list of reports | on ground 3.65 · 6.78 · on sheet 5.43 · 4.55 · on tint 4.56 · 5.43 |
| `--focus` | `#15202B` | `#E8EDF2` | The focus ring | on ground 11.09 · 13.77 · on sheet 16.49 · 9.24 · on tint 13.85 · 11.03 |
| `--press` | ink at 6% | ink at 6% | Laid over a surface while it is pressed, hovered or busy | pressed sheet: soft 7.34 · 5.32, accent 7.03 · 5.35, edge 4.84 · 3.89 · pressed ground: soft 4.95 · 7.96, accent 4.75 · 8.00, edge 3.27 · 5.81 · pressed tint: soft 6.17 · 6.30, edge 4.07 · 4.60 |
| `--scrim` | ink at 50% | black at 60% | Behind a panel that blocks the page | no text sits on it |

**The sheet's edge.** Tone: 1.49:1 in both themes, and in light one small shadow (`0 1px 2px`, ink at 16%; its darkest possible
pixel is 2.01:1 against the sheet). No border. The step is under 3:1, so the edge is never a sheet's only sign: each sheet begins
with its headline, which is its link (16.49 · 9.24: at weight 400 it passes as normal text, not only as large), and takes `--press`
and the focus ring whole. A control whose outline is its only sign carries `--edge`, 3.27:1 at the least. The ring sits 2 px out,
on a surface colour. Accent and ink are 2.09 · 1.47 apart in lightness, so the accent never tells alone (§7, §8). No split has fills.

## 3. Typefaces per script

| Face | Used for | Licence · maker | woff2 the font host serves, one variable file, `wght` 400–700 |
|---|---|---|---|
| Literata | Latin headlines, quotes, the wordmark | SIL OFL 1.1 · TypeTogether | Latin 39.3 KB |
| Noto Serif siblings | Headlines and quotes in the Indian scripts | SIL OFL 1.1 · Google | Devanagari 127.3 · Kannada 121.8 · Bengali 191.6 · Gujarati 117.9 · Gurmukhi 28.3 · Malayalam 57.6 · Odia 66.6 · Tamil 52.8 · Telugu 99.3 KB |
| Noto Sans and siblings | All other text, in every script but Urdu's | SIL OFL 1.1 · Google | Latin 35.9 · Devanagari 99.3 (Noto Sans's own subset) · Kannada 90.6 · Bengali 107.9 · Gujarati 112.5 · Gurmukhi 33.8 · Malayalam 89.4 · Odia 98.8 · Tamil 50.4 · Telugu 123.8 KB |
| Noto Nastaliq Urdu | All Urdu, both voices | SIL OFL 1.1 · Google | Arabic 239.2 KB |

**What a reader downloads** (the wordmark is Latin, so everyone fetches Literata; a face loads only when a glyph needs it):
Hindi **301.8 KB** (39.3 + 127.3 + 35.9 + 99.3) · Kannada **287.6 KB** (39.3 + 121.8 + 35.9 + 90.6) · Urdu **314.4 KB** (39.3 +
35.9 + 239.2). From `../font-facts.md` (2026-11-25), `wght` only: no other axis, no italic file. These are the files for the
reader's own script. **Today as drawn costs more** (measured at 390×844 in a fresh browser, every file the page's text needs, the
other scripts' headlines in `Everything reported today` included): English 475 KB in 8 files · Hindi 575 KB in 9 · Kannada 594 KB
in 10 · Urdu 647 KB in 10.

## 4. The type scale and its per-script adjustments

Seven sizes, whole px: **12 · 14 · 16 · 20 · 24 · 30 · 38**. The serif is always 400, in every script; Noto Sans is 400 or 600.

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline (a record's, a story's name) | Literata 400 · 30/1.25 (38 from expanded up) | Noto Serif sibling 400 · 30/1.6 (38) | Noto Nastaliq Urdu 400 · 30/1.8 (38) |
| Item headline: the edition's first item 30 · every other edition item 24 · a row, a development, `Latest`, `Began` 20 | Literata 400 · 30, 24 or 20/1.25 | Noto Serif sibling 400 · 30, 24 or 20/1.6 | Nastaliq 400 · 30, 24 or 20/1.8 |
| Quote | Literata 400 · 16/1.5 | Noto Serif sibling 400 · 16/1.6 | Nastaliq 400 · 20/1.8 |
| A report's headline as printed | Literata 400 · 16/1.5 | Noto Serif sibling 400 · 16/1.6 | Nastaliq 400 · 16 on a 36 px line (`Latest`'s 20 × 1.8), the size of the rows it stands among, its underline clear of the line below |
| Body (a summary, a sentence) | Noto Sans 400 · 16/1.5 | Noto Sans sibling 400 · 16/1.6 | Nastaliq 400 · 20/1.8 |
| The facts line (whose headline, the count sentence, a quote's line, a state in words, the story link on an item) | Noto Sans 400 · 14/1.5 | Noto Sans sibling 400 · 14/1.6 | Nastaliq 400 · 16/1.8 |
| Label (a button, a chip, a position, `Latest` 14; a navigation name and a photo credit 12) | Noto Sans 600 · 14 or 12/1.5 | Noto Sans sibling 600 · 14/1.6, never 12 | Nastaliq 600 · 16/1.8 |
| Heading the product writes (`Today · {date}`, a section, a group of results) | Noto Sans 600 · 16/1.5 | Noto Sans sibling 600 · 16/1.6 | Nastaliq 600 · 20/1.8 |
| Figure (the story header's four), one step under the name | Noto Sans 600 · 24/1.25 (30 from expanded up), tabular figures | the same: digits stay Latin (D-01) | the same, isolated with `<bdi>` |

- The page's own heading is 16 px. Today's first screen in Latin: 5 sizes (12, 14, 16, 24, 30), 8 type styles. Nothing is under 12
  px, an Indian script under 14 or Urdu under 16. No letter-spacing, capitals or italics. Line heights and underline offsets (3 px,
  0.3 em, 0.5 em by script) are starting values. Wordmark: the address from `shared/lib.js`, Literata 400, 20 px, ink, no mark.
- First screens at 390, the wordmark left out: Today 8 styles and 5 sizes, a record 5 and 3, a story 6 and 5, search 7 and 5.
- In a line that holds Urdu, a figure followed by a word keeps 4 px after it: Nastaliq would otherwise close the space.

## 5. Space and shape, and the kinds of line

- **Space:** seven steps, 4 · 8 · 12 · 16 · 24 · 32 · 48. Inside a page a section has 32 above its heading and 12 below.
- **The field at 390:** 16 px of ground beside a sheet and between sheets (32 of 390 px across, 8.2%; a sheet is 358 wide). Today at
  390 × 844: wordmark row 48 · heading and facts line 57 · ground 16 · padding 16 · position line 25: the first headline starts at
  162 px (19% of 844; 25% of 640). With a four-line headline and a three-line quote, sheet two starts at 559: 229 px of it show.
- **A sheet:** 12 px corners, 16 px inside, one shadow in light. Its first line is a label (the position on an edition item,
  with a tick and `Read` beside it once read; the time on a development) or its headline, and it ends, at the far end, in the
  chevron: 20 px, `--ink-soft`, pointing the way the page reads, centred on that line; it takes no tap of its own. On an edition
  item and a report found in search the chevron ends the count sentence instead, the way to every report of the event, so the outlet's headline above it is
  not taken for that outlet's article. From expanded up a development's time stands in an 88 px gutter at the sheet's start
  (the rail's width), its headline beside it 16 px on, so the times read down one column; a development whose headline runs the other way has its gutter at the other side, where that headline starts. The rows of `Everything reported today` are 12 px inside and
  8 apart, so the list reads apart from the edition above it; every other sheet keeps 16. Inside a sheet there is never a sheet, a badge or a
  tile: its only fills are a filled capsule and, in an opened page, a reading's block; its only picture, one credited
  photograph. What cannot be opened is never a sheet: the edition head, the end block and headings are text on the ground.
- **An opened page.** The sheet holds what is read. At compact it fills the width, with 12 px corners and 8 px of ground above
  them, so the field shows at its top and returns at its foot. From medium up it is one sheet, 720 px at most, centred on the field: at 1440, 360 px of ground each side,
  48 px inside, a measure of 624. Whatever opens another page from it lies on the field beneath, as sheets: on a story, every
  development under `How it unfolded`; on a record, the story it belongs to. Actions and footer follow, on the ground.
- **Three shapes, one meaning each:** the sheet, 12 px corners (opens a page; two never sit side by side) · the capsule (a
  control that acts in place) · the inset, 8 px corners (a photograph, a reading's block, the toast: never a target).
- **Lines (ruling 2).** Counted kinds, a rule or border that divides or marks: none. Not counted, one meaning each: the 1 px
  underline in `--accent` is a link (in `--edge` inside a list of reports) · the 1 px closed outline in `--edge` is a control that acts in place · the 2 px ring in
  `--focus`, 2 px out, is keyboard focus. Neither motion draws a line.
- **Targets and icons:** 44 × 44 px or more, 8 px apart at 360 × 640. Icons are `shared/icons.js`, stroke only, never
  filled: 24 px in a bar or rail, 20 px beside text, 1.5 px stroke, `--ink-soft`; the current destination's stroke is 2 px.

## 6. A count, how widely reported, one source or many, moving or gone quiet

| Thing | How B shows it |
|---|---|
| The count; how widely, on a row | The sentence `Reported by {k} outlets in {l} languages · Latest {time}`, once an item, plain: facts-line type, one weight, in ink. Nothing else says it: no bar, no logos, no language codes, no tiles |
| How widely, inside a record | `Who reported it`: `{k} of the {N} outlets Prism reads`, then the split as labelled counts in words, one kind a line (a kind with no outlets is not printed), then one row a report: the outlet's name and its time, plain facts type; the headline as printed, with its `lang`, underlined, since it opens the report; `[n]`, tied to the headline's last word, 14 px Noto Sans in every script. No bar is drawn at any count |
| One source or many | `One source so far`, words in ink at the facts line's size and weight, on its own line under the count. Many sources is the ordinary state and says nothing |
| Moving or gone quiet | Every story row says which, in words: `Latest` before its time, or `Nothing new in {d} days.` in ink. On the story: `Last development`. Nothing is faded |
| Read | A tick and the word `Read`, a label in `--ink-soft`: beside the position on an edition item; on a row, on its own line under the facts line. The sheet, its headline and its shadow do not change, and nothing fades |
| Other states | `Provisional grouping` with its sentence · `—` with `Not counted yet` · reported speech in Noto Sans, labelled, never in the quote's serif |
| Not on these screens | Onboarding would be one question on one opened sheet. Nothing of it is drawn |

## 7. What says "this can be tapped"

| Sign or state | Means | Where and how |
|---|---|---|
| A sheet | Opens a page. The whole sheet is its headline's target | On the ground only: an edition item, a row, a search result, a development, the story a record belongs to. Its first line ends in the chevron; an edition item's or a found report's count sentence does |
| An underline | A link | 1 px `--accent`, always under what opens: the story link in an item, a report's headline as printed, each of the four figures, `Latest`'s and `Began`'s headlines. An outlet's name is never underlined. Inside a sheet, on the way back and in the footer the linked words are ink; the figures are accent. Inside a list of reports the underline is `--edge`, so a record's fifty do not rule it; `Latest`, `Began` and the story under `Part of` keep `--accent` |
| A capsule | Acts in place. Filled `--accent`: the one main action of a page, and nothing else | Outlined, label in ink 600: `Follow` on an item, `Share`, a chip, the search field; `{n} more` is outlined with its label at 400, the unchosen chip's weight. Filled: Today `Tell me when tomorrow's edition is ready` · a record `Ask about this story` · a story `Follow` · an error `Try again` |
| `Follow` and `Share` | — | On an item: the sheet's last row, the story link at its start and `Follow` at its end, outlined, each 44 high. In the story header: `Follow` filled, then `Share` outlined, one row closing the header. Once followed it reads `Following` with a tick and is outlined |
| Selected chip | One of a row is chosen | Outlined like the rest, a tick before its label, the label 600: the form `Following` has. Unselected: outlined, label in ink 400 |
| Busy · unavailable · an input in error | — | Busy: the words change as the spec gives them (`Following…` / `Unfollowing…`), `--press` is held on it until the answer, and it is `aria-busy` and `aria-disabled`, never `disabled`; nothing spins. Unavailable: outlined, label 400 in `--ink-soft`, the reason as a facts line beside it; never filled, never faded. In error: the outline stays 1 px `--edge`; the message is a label in ink, 14 px 600, on its own line under the field (`role="alert"`, `aria-describedby`, `aria-invalid`); no colour, icon or heavier outline says it |
| A panel | Something opened in place that blocks the page | `--sheet` over `--scrim`, 12 px corners, its title a product heading at the top start, a `Close` capsule at the top end, its list scrolling inside. Compact: full width from the bottom edge, 85% of the height at most. From medium up: a side panel at the end edge, 560 px wide, the full height, 12 px corners on its start side, 24 px inside, no motion; the page it was opened from stays in view beside it |
| Toast | A brief confirmation, not a control | An inset: 8 px corners, `--ink` fill, label in `--ground`, 16 px above the bottom bar; it leaves after 4 s, and a tap does nothing. It has no close: it leaves on its own and `Link copied` has nothing to undo |

## 8. Navigation at each width, for both kinds of page

| Width · page | Form | Pinned |
|---|---|---|
| Compact · `app` | The wordmark heads the page in a 48 px row that scrolls away. Bottom bar: the five, an icon over its name, in five equal cells with 8 px between (64 wide at 360, 56 at 320) | 56 px (8.8% of 640); one line taller when a name takes two |
| Compact · `record` | The same wordmark row, then a top bar that stays. At its start the way back: the back arrow and its name (`Back to Today`) as an underlined link, label 14 px 600 in ink, 44 high. At its end `Menu`: an outlined capsule, 44 high, the menu icon and the word. `Menu` opens a panel: the five in order, each a row 48 high, an icon beside its name, with the count | 48 px (7.5% of 640), growing the same way |
| Medium · both | A rail on the starting side, 88 px wide: the five, an icon over its name, cells 64 high or more. The wordmark heads the column. On a `record` page the named way back is an underlined link with the back arrow, on the ground above the page | the rail; no bar across |
| Expanded and up · both | Top bar: the wordmark at the start; then `Today` · `Stories` · the search field · `Following` · `You`, each an icon beside its name, the first icon on the column's starting edge. A `record` page adds the same way back above the page, and the destination the reader came through stays marked | 64 px (7.1% of 900) |

- Bars and the rail are opaque `--ground`, with no fade: a sheet passing beneath the bottom bar ends at its edge; one is pinned
  at a time; under 480 px high nothing is pinned. The scroll padding is each pinned bar's height plus the focus ring's 4 px,
  measured again on every resize, so focus is never under a bar. At 320 px wide or 200% text a name of two words wraps and its
  bar grows; the top bar wraps onto a second line and its search field grows with its text. The bar-or-list decision below is
  made again on every resize, a change of text size included. A name that is one word wider than
  its cell (the draft Kannada for `Following`) is never broken or shrunk: the five leave the bar and sit at the top of the
  page under the wordmark, a wrapped list, an icon beside each name, each 44 high and 8 apart, and nothing is pinned.
- **Current** differs three ways, two of them not colour: its icon's stroke is 2 px where the others' is 1.5, its name is 600
  where theirs is 400, and both are accent where theirs are `--ink-soft`. The count on `Following` is plain digits, 12 px, 600,
  ink, at the icon's upper end: no fill, no shape. The chip row is one line of whole chips; the outlined capsule
  `{n} more` follows the last one at the row's own gap and opens the row, every chip wrapped. At 320 px or at 150% text and more the
  row is open from the start and has no control. The footer is the same links on the ground at every width.
- **The search field is the Search destination.** Third in the fixed order: an outlined capsule 44 high, the search icon and
  the visible label `Search` at its start, then the input with `Search stories, people, places`. Its outline is drawn inside the
  capsule, so the input and its clear control are each 44 high. Sending a query, or none,
  opens Search; there it holds the query and its clear control, is marked current, and the page draws no second field. At
  compact and medium Search is a link in the bar or rail, and the one field heads the Search page.

## 9. A professional reading, present and absent

**Present:** on a record, after the quotes, one block a reading: an inset filled with `--tint`, a cool tone between page and ground.
In order: the reading's name as a product heading at the block's start, with the 44 px outlined chevron capsule at its end that opens
it in place (`aria-expanded`); `Written by software from the reports above` in soft facts type; the text in body type; its points
as a list. Text and points are announced as a status. Unlike a sheet it is darker than what it sits on, has no shadow and 8 px corners, is never on the
ground, and only its capsule responds. **Absent:** nothing: no heading, no gap, no block; no row marks a reading.

## 10. Motion: two, and what reduced motion does

| Name | What moves | Timing |
|---|---|---|
| **Shared element transition** | A pressed sheet travels and grows into its opened page; its headline is the shared element. Going back reverses it. Transform and opacity only | 200 ms open, 160 ms back, ease-out `cubic-bezier(0.2, 0, 0, 1)` |
| **Slide in** | At compact a panel (`Menu`, `Who reported it`) enters from the bottom edge and leaves the same way | 200 ms in, 160 ms out, the same ease-out |

Nothing else moves: no hover lift, shimmer, spinner or counting figure. As drawn here the first runs one way only, from a sheet
into its page, and only when the pages are served over http (a cross-document transition does not run from `file://`); going back
does not reverse it yet. It runs only where the browser can do it, and
is removed if it drops frames on the reference phone (T-059). **Reduced motion:** durations 0, transition off: nothing moves.

## 11. Dark as its own design

Dim, not black: the field is a slate, `#1A212A` (hue 214°, 13% lightness), and sheets are lighter, `#323E4C`, by the same step
as in light (1.49), with no shadow: tone alone carries a sheet. Ink is an off-white, 13.77:1 at most; no fill is white. The
accent lifts to a pale mauve under a dark label (10.11). The reading's block stays darker than its page. Photographs are not dimmed.

## 12. What B deliberately does not have

Monospace · a serif heavier than 400 · rules, dividers, a timeline rail · dashed or dotted lines, hatching · a drawn split ·
logos · badges · red, green or amber · an accent-tinted fill · a count in a capsule · filled icons · nested or side-by-side sheets.

## 13. The thirteen questions (audit §8)

| Question | B's answer |
|---|---|
| The count sentence on a row, once | Under the headline and whose headline it is: plain Noto Sans 400, 14 px, ink, with `Latest` and its time. Printed nowhere else on the row |
| One source or many, moving or quiet, in greyscale | Words in ink on a line of their own: `One source so far`; `Latest` before a time, or `Nothing new in {d} days.` No colour, fade or line form takes part |
| Today's first screen; where the first headline starts | The wordmark row, `Today · {date}` at 16 px, one facts line, then sheet one whole and the top of sheet two, over the bottom bar. The first headline, 30 px, starts at 162 px: 19% of 844, 25% of 640 (§5) |
| The lead item with and without a photograph | Without: sheet one differs from the rest only by its 30 px headline. With: the photograph sits inside the sheet after the count sentence, 326 px wide at 390, 8 px corners, its credit under it. The headline does not move |
| A story's name, four figures, `Latest`, `Began` on a first screen | One opened sheet: subject, the name at 30, the figures as a 2 × 2 grid at compact (a row of four from medium), each an underlined 24 px figure over its label, one step under the name, then `Latest` and `Began` as underlined 20 px headlines (the outlet under each is plain), then `Follow` and `Share`. With a name of three lines it ends at 766 px of 844; at 360 × 640 the screen reaches `Latest`'s headline |
| A record's first screen on a phone; what is pinned | The wordmark row, the 48 px bar, then the headline at 14.2% of 844 (18.8% at 360 × 640, measured), whose it is, the count, `Summary`. Pinned: Today and Search 56 px; a record and a story 48 px. `Ask about this story` and `Share` are one row on the ground after the page, not pinned |
| A professional reading, present and absent | Present: one named block in a cool tone with one capsule that opens it in place. Absent: nothing (§9) |
| What says "tap", and what a tap will do | A sheet, its first line ending in the chevron, opens a page · an underline, always under the words that open, is a link · a capsule acts in place, filled only when it is the page's main action (§7) |
| What separates sections; the kinds of line | The field between sheets, 16 px; 32 px and a heading inside a page. No counted line. An underline is a link, an outline a control, the ring focus (§5). Inside a list of reports the underline is the same 1 px in `--edge`, the quietest line colour B has; `Latest`, `Began` and `Part of` keep the full accent |
| A facts line that does not fit; a row that continues sideways | Each fact is one unit that carries its ` · ` before it, breaking only when it is wider than the line, and the line is clipped by one separator's width at its starting edge in either direction, so a ` · ` is drawn only between two facts on one line; a separator inside one fact is as wide as the line's own. On a quote's line at compact the language, outlet and time start a line of their own. The outlet and its time are one fact that never parts: a long name wraps inside itself with the time on its last line, and where the three are wider than the line the language takes the line above. The chip row shows its whole chips and `{n} more`, which opens it; at 320 px or 200% text it wraps (§8) |
| Loading, empty, error, not counted yet | Loading: sheets in the shape of what will arrive (an item's on Today; a row's under the chip row's reserved space in search) holding still bars in the ground's tone, with a hidden `Loading`. Empty: the spec's sentence as text on the ground. Error: the sentence and the filled capsule `Try again`. The page keeps one screen's height, so the footer stays at the foot. Not counted: `—` in the figure's place, `Not counted yet` under its label, no underline |
| One whole screen in Urdu, mirrored | `dir="rtl"`: the rail, the back arrow, every chevron and each sheet's last row swap sides; Nastaliq at 16 px or more, line height 1.8; Latin names, digits and `[n]` isolated. A row is one block with one edge: in a sheet, a report or a quote whose headline or words run the other way from the page, only that headline or quote carries the other direction; every other line keeps the page's order and is moved by alignment to the edge the headline starts from (a facts line there clips its separators at that edge), and the story name under `Part of` starts with them. The chevron still points the way the page reads |
| Dark as its own design | A dim slate field, lighter sheets by the same 1.49 step, no shadow, a mauve accent under a dark label (§11) |

## 14. Tokens

```css
:root {
  /* colour: one job each (§2) */
  --ground: #CBD5DF; --sheet: #FFFFFF; --tint: #E6ECF1; --ink: #15202B; --ink-soft: #44505D;
  --accent: #93206C; --on-accent: #FFFFFF; --edge: #5F6B79; --focus: #15202B;
  --press: rgb(21 32 43 / 0.06); --scrim: rgb(21 32 43 / 0.5); --shadow-sheet: 0 1px 2px rgb(21 32 43 / 0.16);
  /* type: one stack a voice; a face downloads only when a glyph needs it */
  --font-head: "Literata", "Noto Serif Devanagari", "Noto Serif Kannada", "Noto Serif Bengali", "Noto Serif Gujarati",
    "Noto Serif Gurmukhi", "Noto Serif Malayalam", "Noto Serif Oriya", "Noto Serif Tamil", "Noto Serif Telugu",
    "Noto Nastaliq Urdu", serif;
  --font-text: "Noto Sans", "Noto Sans Kannada", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi",
    "Noto Sans Malayalam", "Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Nastaliq Urdu", sans-serif;
  --size-1: 12px; --size-2: 14px; --size-3: 16px; --size-4: 20px; --size-5: 24px; --size-6: 30px; --size-7: 38px;
  --size-label: var(--size-1); --size-facts: var(--size-2); --size-body: var(--size-3);
  --weight-head: 400; --weight-text: 400; --weight-strong: 600; --leading-head: 1.25; --leading-text: 1.5; --underline-offset: 3px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px; --space-7: 48px;
  --radius-sheet: 12px; --radius-inset: 8px; --radius-control: 999px; --outline: 1px; --focus-width: 2px; --focus-offset: 2px;
  --field: 16px; /* ground beside a sheet and between two */ --target: 44px; --column: 720px; --panel: 560px;
  --icon: 24px; --icon-inline: 20px; --icon-stroke: 1.5px; --icon-stroke-current: 2px; --rail: 88px;
  --bar-bottom: 56px; --bar-record: 48px; --bar-top: 64px; --open: 200ms; --close: 160ms; --ease-out: cubic-bezier(0.2, 0, 0, 1);
}
[data-theme="dark"] {
  --ground: #1A212A; --sheet: #323E4C; --tint: #273240; --ink: #E8EDF2; --ink-soft: #BCC5CF;
  --accent: #EBB4DC; --on-accent: #2B0F24; --edge: #9DA9B6; --focus: #E8EDF2;
  --press: rgb(232 237 242 / 0.06); --scrim: rgb(0 0 0 / 0.6); --shadow-sheet: none;
}
/* per script: sizes and line heights are set here, never inherited from Latin */
:lang(hi), :lang(mr), :lang(kn), :lang(ta), :lang(te), :lang(bn), :lang(as), :lang(gu), :lang(pa), :lang(ml), :lang(or) {
  --leading-head: 1.6; --leading-text: 1.6; --size-label: var(--size-2); --underline-offset: 0.3em; }
:lang(ur) { --leading-head: 1.8; --leading-text: 1.8; --underline-offset: 0.5em;
  --size-label: var(--size-3); --size-facts: var(--size-3); --size-body: var(--size-4); }
@media (prefers-reduced-motion: reduce) { :root { --open: 0ms; --close: 0ms; } }
```

## 15. Risks

| Risk | What would show it in testing |
|---|---|
| **The sheet's edge is too faint.** A 1.49:1 step is under 3:1, and a cheap LCD in daylight flattens it further | The cold read: fewer than three of four say, sure, that a sheet can be opened. A greyscale shot of Today at reduced brightness in which the sheets cannot be counted |
| **The field costs length and leaves width.** With 16 px of ground round every sheet, Today is thirteen or more separate objects and a longer page; at 1440 one 720 px column leaves 720 px of bare ground | Today's length in screens at 390 against the baseline's 12; `things competing for attention` by eye not below the baseline's 14–17; the design review of the 1440 shots calls the page empty or a dialog |
| **Search's first headline is too low at 360 × 640.** It starts at 40.2% of the screen, over the limit of 40%: a miss | The first-headline measure at 360 × 640 |
| **Today's first screen holds 40 pieces of text** (35 lines or paragraphs), over the aim of 24: a miss | The pieces-of-text measure at 390 |
| **The download.** A Hindi reader fetches 301.8 KB of type for their own script and an Urdu reader 314.4 KB; Today as drawn costs 575 KB in Hindi and 647 KB in Urdu (§3), on the phone with the least to spare. What a phone's own Noto faces might save is unmeasured | T-059 on the reference phone: the time until the first headline is in its final face, and the layout shift when the serif arrives. If it is too slow, the serif is dropped in the Indian scripts, 127.3 KB less in Hindi |
| **Thin type in the scripts.** A 400 serif may not win at 20 px, or may break its hairlines on a low-density screen; an underline may touch marks below the base in Devanagari and Kannada and cut Nastaliq's strokes | The cold read asks what is read first on a row. The Hindi, Kannada and Urdu shots at 390 and at 200% text: a broken stroke, or an underline touching a glyph, fails accessibility 9 |
| **An Urdu report headline at 16.** Among 16 px report rows Nastaliq is set at 16/1.8, the house floor, where quotes keep 20; at 16 Nastaliq's marks are small | An Urdu reader confirms that a report's headline reads whole at 16 on the reference phone; if not, it goes back to 20 and the row stands out again |
| **Plum read as a party's colour**, most likely its pale dark-theme form: one regional party's colour is a bright pink | The cold read asks what the colour means: any reviewer naming a party, in either theme. Then the hue moves; nothing else in the system depends on it |
