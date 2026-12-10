# Direction C · Line (the evolution)

T-081 · written 2026-12-04 · fills in [`../README.md`](../README.md) §1 column C, in §2's order, under its eleven rulings · every contrast figure is computed (WCAG 2 relative luminance) · every font size is from `../font-facts.md`.

## 1. In five lines
1. Today's identity with everything audit §4 marks remove or merge taken out. Three things on a first screen are ones today's site already has: warm paper with carbon ink and cobalt only on what acts; a Newsreader headline at 600 over an Anek facts line whose figures are Geist Mono; a 3 px ink rule.
2. Line separates. A hairline is drawn where a neighbour begins, and one heavy rule a page where the page's head ends. Nothing is dashed, dotted, hatched or framed.
3. How widely something was reported is one sentence with its figures in monospace. An item says nothing else about spread.
4. Cobalt is on what does something, an 8 px corner is on controls only, and a state is a word.
5. Two motions: the flip between readings (described, not built: no page here has two readings), and a press. Dark is warm carbon with opaque bars.

## 2. Palette, light and dark, with computed contrast
Fifteen colour tokens a theme (today's stylesheet: 105 colours). The admin's chart colours are outside it.

| Token | Light | Dark | Today's value, light · dark | Its job |
|---|---|---|---|---|
| `--paper` | `#F2EDE3` | `#141310` | `#F7F6F2` · `#0F1114` | the ground of every page; the label on a filled control |
| `--raised` | `#FFFFFF` | `#201F1B` | the same · `#171A1F` | what sits over the page: a pinned bar, the panel, the toast's band |
| `--hold` | `#E7E1D4` | `#2B2924` | `#EEECE6` · `#0A0B0D` | a place held for something not loaded yet |
| `--ink` | `#111317` | `#ECEAE3` | the same · `#F2F1ED` | headlines, text, figures, the heavy rule, the fill of the one selected chip |
| `--ink-2` | `#4A4E56` | `#A9A69C` | two greys, `#3F434A` and `#5B6069` · `#C3C6CC` and `#9A9FA8` | the facts line, labels, credits, a destination that is not current |
| `--line` | `#CFCCC3` | `#36342E` | `#DFDDD6` · `#2A2E35` | the hairline |
| `--edge` | `#85827A` | `#7E7A70` | `#8E8B82` · `#6A707A` | a control's outline: button, chip, field |
| `--action` | `#0B57D0` | `#8AB4F8` | the same · the same as text; the dark fill `#2A63D1` goes | what does something: link text, the one filled control, the focus ring |
| `--action-press` | `#0842A0` | `#B3CEFA` | the same · the same | the same, while pressed |
| `--alert` | `#B42318` | `#F28B82` | the same · the same | a field in error: its outline and the words beneath it |
| `--reading-1` … `-4` | `#117A48` `#7A3FC4` `#B8246B` `#8A6100` | `#4CC38A` `#B794F6` `#F48FB9` `#E0B04A` | the same · the same | a reading's mark, only beside its name: Policy's triangle `-1`, Cyber's square `-2`, Health's diamond `-3`, Markets' circle `-4` (ochre: green beside money reads as "up") |
| `--scrim` | `rgba(12,13,16,.48)` | `rgba(0,0,0,.62)` | the same · the same | the page behind a blocking panel |

| Pairing | Light | Dark | Needs |
|---|---|---|---|
| `--ink` on paper · raised · hold | 15.94 · 18.59 · 14.27 | 15.43 · 13.70 · 12.07 | 4.5 |
| `--ink-2` on paper · raised · hold | 7.16 · 8.35 · 6.41 | 7.63 · 6.77 · 5.96 | 4.5 |
| `--action` as text on paper · raised | 5.47 · 6.39 | 8.82 · 7.83 | 4.5 |
| the label (`--paper`) on an `--action` fill · on `--action-press` | 5.47 · 7.83 | 8.82 · 11.61 | 4.5 |
| the label (`--paper`) on the selected chip's `--ink` fill | 15.94 | 15.43 | 4.5 |
| focus ring: `--action`, 2 px, on a 2 px gap of paper · raised · hold | 5.47 · 6.39 · 4.90 | 8.82 · 7.83 · 6.89 | 3 |
| `--edge`, a control's only boundary, on paper · raised | 3.29 · 3.84 | 4.34 · 3.85 | 3 |
| `--line`, the hairline, on paper · raised | 1.38 · 1.61 | 1.49 · 1.33 | none: it is never a control's boundary and never a state |
| `--alert`, as words and as a field's outline, on paper · raised | 5.63 · 6.57 | 7.78 · 6.90 | 4.5 |
| reading mark 1 · 2 · 3 · 4 on paper; on raised | 4.61 · 5.40 · 5.14 · 4.75; 5.38 · 6.30 · 6.00 · 5.54 | 8.39 · 7.59 · 8.38 · 9.27; 7.45 · 6.74 · 7.44 · 8.23 | 3; the name beside it is its label, in `--ink` (first row) |
| reading mark 1 · 2 · 3 · 4 on an `--ink` fill | 3.45 · 2.95 · 3.10 · 3.36 | 1.84 · 2.03 · 1.84 · 1.66 | 3: not reached, so on a selected chip the mark is drawn in `--paper` (15.94 · 15.43) |
| current (`--ink`) against not current (`--ink-2`) | 2.23 | 2.02 | not relied on: the word's weight and the icon's stroke differ too (§8) |
| neighbouring fills in the split by kind of outlet | none | none | C draws no split: each kind is a word and a count (§6) |

Today's figures for what changed: the paper `#F7F6F2` read as white beside a white bar, so the paper is deeper and warmer (`#F2EDE3`, the place held for loading with it); the muted grey `#5B6069` is 5.85 on paper and 5.35 on the sunken fill; the hairline `#DFDDD6` is 1.26 and was also a control's boundary; the control edge `#8E8B82` is 3.15; current against not current in navigation is 1.01 in light and 1.26 in dark, by hue alone; white on the dark fill `#2A63D1` is 5.52. Gone with their devices: the four coverage colours, the reading tints and slots 5 to 8, the status colours, the accent tint, the spectrum stops. A fifth reading gets no hue until its pairs are computed.

## 3. Typefaces per script
All SIL OFL 1.1. One variable file a face, weights 400 to 700, no italic, no optical-size axis: as measured. The font host's stylesheet asks for Noto Serif's siblings at 400 and 500 (the headline weight in the Indian scripts, §4) Newsreader at 400, 500 (Latin letters and digits inside such a headline) and 600, and Geist Mono at 400 (a time) and 500 (a count); every weight of a face points at that one variable file, so the weights change nothing below. A file is fetched only when a glyph needs it, and text in another language carries its `lang`.

| Voice | Latin | The Indian scripts (KB) | Urdu |
|---|---|---|---|
| Headline | Newsreader, 58.2 KB | Noto Serif's siblings: Devanagari 127.3 · Kannada 121.8 · Bengali 191.6 · Gujarati 117.9 · Gurmukhi 28.3 · Malayalam 57.6 · Odia 66.6 · Tamil 52.8 · Telugu 99.3 | Noto Nastaliq Urdu, 239.2 KB, for both voices |
| Text | Anek Latin, 44.9 KB | Anek: Devanagari 257.3 · Kannada 113.4 · Bangla 155.9 · Gujarati 158.9 · Gurmukhi 32.2 · Malayalam 66.4 · Odia 88.9 · Tamil 50.9 · Telugu 139.7 | the same file |
| Figures | Geist Mono, 23.1 KB | the same Latin file: digits stay Latin (D-01) | the same |

| Reader | What the font host serves | Download |
|---|---|---|
| Hindi | Newsreader + Noto Serif Devanagari + Anek Latin + Anek Devanagari + Geist Mono | **510.7 KB** |
| Kannada | Newsreader + Noto Serif Kannada + Anek Latin + Anek Kannada + Geist Mono | **361.3 KB** |
| Urdu | Newsreader + Anek Latin + Geist Mono + Noto Nastaliq Urdu (the sum of the four; font-facts gives no total) | **365.4 KB** |

A headline printed in another language adds that script's serif (a Kannada headline on a Hindi reader's page: 121.8 KB); its facts line stays in the interface language. These are the files for the reader's own script. **Today as drawn costs more** (measured at 390×844 in a fresh browser, every file the page's text needs, the other scripts' headlines in `Everything reported today` included): English 526 KB in 9 files · Hindi 829 KB in 11 · Kannada 679 KB in 11 · Urdu 786 KB in 11.

## 4. The type scale and its per-script adjustments
Seven sizes, whole pixels (today 33): **12 · 14 · 16 · 18 · 22 · 28 · 36**. Three weights: 400 · 500 · 600. No letter-spacing, no capitals and no italics, in any script: a quote is upright serif inside quotation marks. On a first screen at 390, measured with the wordmark left out: Today 5 sizes and 10 type styles · a record 4 and 9 · a story 5 and 13 · search 5 and 11. Every one is over the aim of eight styles: a miss (§15).

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline: a record's, a story's name | Newsreader 600 · 28/1.2; 36/1.2 from expanded | Noto Serif 500 · 28/1.6; 36/1.6 | Nastaliq 400 · 28/1.8; 36/1.8 |
| Item headline: an edition item, `Latest`, `Began` | Newsreader 600 · 22/1.2; 28 from expanded | Noto Serif 500 · 22/1.6 | Nastaliq 400 · 22/1.8 |
| Row headline; a report's own headline; a story's name in a record's end block (link style); a quote (400) | Newsreader 600 · 18/1.2; quote 18/1.5 | Noto Serif 500 · 18/1.6 | Nastaliq 400 · 18/1.8 |
| Body: a summary, a reading | Anek 400 · 16/1.5; 18 from expanded | Anek 400 · 16/1.6; 18 from expanded | Nastaliq 400 · 18/1.8 |
| The facts line, in `--ink-2` | Anek 400 · 14/1.5 | Anek 400 · 14/1.6 | Nastaliq 400 · 16/1.8 |
| A label: `Today · {date}` and a section heading · a control · a timeline's day · a state · a navigation word | Anek 600 18/1.2 · 500 16/1.2 · 600 16/1.5 · 500 14/1.5 · 400 12/1.2 (600 when current) | 18 · 16 · 16 · 14 · 14, all /1.6 | 18 · 16 · 16 · 16 · 16, all /1.8 |
| A figure | Geist Mono at its sentence's size (14): a count 500, a clock time and a date's day 400; a story's four figures 22 at 500; `[n]` 12 | the same, Latin digits; `[n]` 14 | 16, the sentence's size, `[n]` included; isolated left to right, `--space-1` clear of the word after it |

- **`Today · {date}`** is the page's own heading and not a headline: Anek 600 18, directly over the heavy rule. Newsreader sets the words that were reported (a headline, a quote) and a story's name where it stands alone: a story's page, a search row, a record's end block. Under Today's `Part of` the name is Anek 14 in the link style.
- **Indian scripts:** a headline is weight 500 at every headline role, so the serif's thick and thin strokes show (ruling 11); the weight follows the headline's own language, not the interface's. Nothing under 14; every role starts at line height 1.6, headlines included (the audit found below-base forms touching the next line), and none is tightened before the stacked-conjunct test.
- **Urdu:** nothing under 16, body 18, line height 1.8 everywhere; one family. Every headline role is weight 400, because Nastaliq drawn heavier breaks the script's joins (گاندھی comes apart at 600), so headlines rank by size alone.
- **Monospace** is for Latin digits and their punctuation: a count, a clock time, `[n]`, `9+`, `—`. A count is 500, the one figure a line stresses; a clock time and a date's day figure are 400. A date's weekday and month are words and stay in Anek. Never a sentence, a label or a heading; never under 12. A thousands comma takes a whole mono cell (`5,695`): the face as served has no feature that narrows it.

## 5. Space, shape, and the two kinds of line
| Line | Drawn | Its one meaning | Where |
|---|---|---|---|
| Hairline | 1 px solid `--line` | A neighbour begins | Between neighbouring rows of one list (edition items, rows, reports, timeline entries, outlets, a reading's points, the five in `Menu`); between the page and a pinned bar, the rail or the toast's band; at the front of the flip, between the new reading and the old (§10). Always open, never a frame |
| Heavy rule | 3 px solid `--ink` | The page's head ends | Once a page, under the main heading and the lines that belong to it (on Search, under the field and its chip row). Off the lead item, off every section, never in a panel |

- **Not counted as lines, each with one meaning:** a link's underline is text decoration and means "this text goes somewhere". A control's closed outline, 1 px `--edge` on its 8 px box, is its shape and means "this is a control". The focus ring, 2 px `--action` set 2 px off, means "the keyboard is here". Sections are separated by space and a real heading.
- **Space:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. A row has 16 above and below, an edition item 24, a section 48 above its heading; 32 between `Who reported it`'s split and its first report; from expanded the page head starts 32 under the bar. Gutter 16 · 24 · 32 by width. Text never runs wider than 640. A page is at least the screen's height, so the footer stays at its foot.
- **One edge:** a block whose headline or quote runs the other way from the page (an Urdu headline on an English page, an English quote on an Urdu one) sets its lines at the edge that text starts at; each string keeps its own direction.
- **Shape:** two radii. 2 px for a photograph, the panel and a loading block; 8 px for controls and only controls. No shadow and no capsule: a count, a state and the toast take no control's fill or corners.
- **The panel** (`Who reported it`, `Menu`) blocks the page at every width, over the scrim, in `--raised`. At compact it is anchored to the bottom edge, full width, up to 85% of the height; from medium up, to the end edge, 400 wide, full height. Its title row is 56 high with `Close` at its end (an outlined control, the `close` icon and its word, 44 high); its content scrolls inside it and takes focus from the keyboard.
- **The toast** is a band: 44 high, `--raised` with `--ink` words, a hairline on its upper edge, above the bottom bar or at the foot where there is none; full width up to expanded, and from expanded up as wide as the measure (640), centred on the column. `Share` on a record and a story copies the page's link and shows it (`Link copied`); it leaves after four seconds. It has no close: it leaves on its own and holds nothing to undo.

## 6. A count, how widely reported, one source or many, moving or gone quiet
- **A count** is spec 01's sentence, once: Anek 14 in `--ink-2`, its figures in Geist Mono 500 in `--ink`, then ` · `, `Latest` and the time of the latest report in Geist Mono 400. The figures keep the sentence's size in every script (16 in Nastaliq), are isolated left to right, and stand `--space-1` clear of an Urdu word after them. In a quote's line the speaker and the role come first; then the language, the outlet and the time start a line of their own, as the line's last part. The outlet and its time never part: an outlet name too long for the line wraps inside itself, its time on its last line. The language is a part of its own before them, and where the three are wider than the line it stands above them. Each ` · ` keeps the same gap as between the line's other parts.
- **How widely reported:** on a row, that sentence and nothing else. Inside a record, `Who reported it` gives `{k} of the {N}` in words, then the split by kind of outlet as one line a kind that has outlets, the kind in Anek and its count in mono. Nothing is drawn. At one outlet there is no split, only `One source so far`.
- **One source or many:** `One source so far` on a line of its own under the facts line, Anek 500 14 in `--ink`: real text, never cut, never a badge. Many has no mark: the sentence says how many.
- **Moving or gone quiet:** spec 06's words on the same state line, `Nothing new in {d} days.`, with `Last development` heading the block in place of `Latest`. Nothing fades.
- **Position and read:** an edition item opens with a line holding its position, a mono 14 figure in `--ink-2`. Once read, the `check` icon and the word `Read` (Anek 14, `--ink-2`) stand beside the position; on a row they stand on its state line. The headline keeps its ink.

## 7. What says "this can be tapped"
Six forms. Nothing else is tappable, and nothing else carries an 8 px corner or cobalt. Targets are 44×44 or larger and 8 apart at 360. Busy keeps the control's size and swaps its words; unavailable keeps its outline and takes an `--ink-2` label.

| It looks like | A tap |
|---|---|
| An 8 px box filled with `--action`, label in `--paper`, 48 high. One a page at most | does the page's main thing, here |
| An 8 px box outlined in `--edge`, label in `--action`, 48 high (44 in a bar or a panel's title row) | does a second thing, here |
| Text in `--action`, underlined (the way back, a story's name, the label under each of a story's four figures, a footer link, `[n]`) | goes to what it names or counts; a story's figure is `--ink` mono 22 over its label, and the two are one target |
| A serif headline in a row, in ink, with an arrow in `--action` at the row's end (the `back` drawing turned to point the way the page reads) | opens that item; the whole row is its target. An edition item, and a report found in search, carries the arrow at the far edge of its count sentence, centred on it, and the whole item is its target, except `Part of`'s name and `Follow`, which keep their own. A story's `Latest` and `Began` headlines carry the same arrow at their far edge, centred on the headline, which keeps clear of it; the headline is the target. The arrow takes no tap of its own: a tap on it is the link's. Its side and turn follow the interface's direction, not the text's |
| An 8 px box outlined in `--edge`, label in `--ink`, 44 by 44 or more; selected is an `--ink` fill | filters the list beside it. A chip row shows the chips that fit whole on one line, then `{n} more`, an outlined control with a cobalt label at the row's gap, which opens the row and takes focus to the first chip it showed. Opened, under 360 px and at enlarged text the row wraps and has no control |
| An icon with its word in the navigation | goes to that destination |

The search field's clear control is its `close` icon alone inside the field, 44 by 44, with no outline of its own. Where the controls sit: `Part of` is three lines at the facts line's step: the label, the story's name, its count; on Today the name is in the link style, on a record's end block in the row headline's role. Its lines keep the block's edge (the page's start, or its headline's where that runs the other way), the name's lines too whatever its own direction. `Follow` is outlined on an edition item and on a record's story line, on a line of its own under `Part of`. In a story's header `Follow` is filled and `Share` outlined beside it, after `Began`. At a record's end `Ask about this story` is filled and `Share` outlined beside it. In Today's end block the notification action is filled and `Share today's edition` outlined beneath it.

## 8. Navigation at each width, for both kinds of page
Icons are `shared/icons.js`'s stroke drawings: 24 px in navigation, 20 px inside a control or a line of text, stroke 1.5. The current destination is `--ink`, its word at 600 and its icon's stroke at 2.5; the others are `--ink-2`, 400 and 1.5. No icon is filled. `Following` carries its count as a plain mono figure with no capsule: in the bottom bar raised beside the icon's upper end, so it widens no word and has no part in the fit below; elsewhere `--space-1` after its word. Pinned at 360×640: 57 px on an `app` page and 52 px on a `record` page, as measured, one bar each (the limit is two and 128). Under 480 px of height nothing is pinned and the rail becomes a row that scrolls away. The page's scroll padding is the pinned bar as measured plus 8, so focus is never under it, at 200% text too. At 320 the five targets are 56×48 with 8 between; at 200% text a word may take two lines and its bar grows; a name that is one long word and wider than its target is never broken: the five then leave the bar and sit as a wrapped list at the top of the page. In Urdu the order, the arrow and the rail's edge mirror.

| Width | An `app` page | A `record` page |
|---|---|---|
| Compact | The wordmark heads the page and scrolls away. A bottom bar is pinned: 56 high, `--raised`, opaque, a hairline on its upper edge, five targets of 64×48 with 8 between (352 of 360), icon over word | A top bar is pinned: 52 high, `--raised`, opaque, a hairline on its lower edge. At its start the way back: the `back` icon and its words (`Back to Today`) in the link style. At its end `Menu`: an outlined control, the `menu` icon and its word, 44 high. The wordmark heads the page under the bar and scrolls away. `Menu` opens the panel (§5): the wordmark, the five as rows 56 high, `Close` |
| Medium | A rail of its own at the start edge, 96 wide, a hairline on its inner edge: the five stacked, icon over word. The wordmark heads the content column | the same rail; the way back heads the content, above the headline |
| Expanded up | A top bar, 56 high, `--raised`, a hairline on its lower edge: the wordmark, then the five in a row, icon beside word. Nothing at its far end | the same bar; the way back heads the content, above the headline |

The footer's six links are in the link style, Anek 14: at compact one a row, 44 high, a hairline between; from medium up on one line, 24 apart.

## 9. A professional reading, present and absent
- **Present:** a section of the record under its own heading: the reading's mark (12 px, its shape, its hue), then its name in `--ink`; under it, in the facts line, `Written by software from the reports above`; then its text in Anek 16; then its points as rows of one list, a hairline between them and 16 above and below each. The hue is in the mark and nowhere else: no tint, no rule, no coloured text. The shape and the name say what the hue says, since green and ochre can merge for a red-green colour-blind reader. A second reading would add one row of chips under the heading, each a mark and a name; a single reading has no switch.
- **Absent:** nothing. No heading, no empty state, no mark on rows, no filter for it on Today.

## 10. Motion, and what reduced motion does
| Motion | Named | Values |
|---|---|---|
| The flip, when a reader changes reading (described, not built: the record drawn has one reading, so no page here runs it) | A **Reveal** by **Clip-path**: the new reading is uncovered from the top down. At its front travels the hairline, 1 px `--line`, with the new reading above it and the old below: a neighbour begins. No line of another width is drawn. Never a **Crossfade**. **Interruptible**: a second press swaps at once | 1 ms per px of the block's height, held between 480 and 960 ms (today 900 to 1800); `cubic-bezier(.45,.05,.2,1)`, an **Asymmetric easing** |
| A control being pressed | **Press / Tap feedback** | scale to 0.97, 120 ms, `cubic-bezier(.2,.7,.2,1)`, an **Ease-out** |

The block takes the new reading's height at once and the change is announced as a status message; nothing below it animates. Nothing else moves: no stagger, no scroll reveal, no shimmer, no counting figures, no sliding panel, no fading photograph. **With reduced motion nothing moves:** the flip is an instant swap and a press changes colour only.

## 11. Dark as its own design
The ground is warm carbon (`#141310`), the paper's own hue taken dark, where today's is a cool blue-black. What sits over the page is lighter than the ground (`--raised`, `#201F1B`) and fully opaque, with no transparency and no blur, so no page text shows through a bar. Ink is `#ECEAE3`, 15.43 on the ground. The one filled control is light blue with a ground-coloured label. Photographs are drawn at 90% brightness. The heavy rule and the one selected chip are the only solid ink shapes on a page.

## 12. What it deliberately does not have
No coverage bar, logo stack, language codes, stat tiles on a record, or badge for the normal state. No dashed, dotted or hatched form. No header right slot. No mono sentence, label or eyebrow, no capitals, no italic. No card, frame, shadow, capsule, tint or gradient. No filled icon. No text on a photograph. No spectrum, split light or prism mark: the wordmark is the address from `shared/lib.js` in Newsreader 18, the name at 600 in `--ink` and the rest at 400 in `--ink-2`, with no drawing.

What a reader of today's site finds unchanged on a first screen: (1) the ground, the ink and cobalt on nothing but what acts, in today's own values; (2) the headline in Newsreader 600 over a facts line in Anek with its counts and times in Geist Mono; (3) the 3 px ink rule, today above every section and here once, under the page's head.

**From today to C** (audit §4's 26 devices; "not on these screens" marks what README §4 does not draw)

| # | Device | What C does |
|---|---|---|
| 1 | 3 px ink rule, 25 places | One a page, under the page's head. Off the lead item and every section |
| 2 | Dashed border, 12 meanings | Gone, every use. `One source so far` in words |
| 3 | Dotted line | Gone. Its page is not on these screens |
| 4 | Hatching | Gone. A figure not counted yet is `—` with `Not counted yet`. A day not counted is not on these screens |
| 5 | Coverage bar | Gone everywhere. The split is a word and a count for each kind, inside `Who reported it` |
| 6 | Grey bar on the Stories list | Gone. That list is not on these screens |
| 7 | Outlet-logo stack | Gone. A report row names its outlet in words |
| 8 | Language codes | Gone. `in {l} languages` on a row; languages by name as the panel's group headings |
| 9 | Mono meta lines, caps eyebrows | One facts line a row, two items, Anek 14; only its figures are mono |
| 10 | Stat tiles | Gone on a record. A story keeps spec 06's four figures: mono in ink, each over its label in the link style |
| 11 | Status pills, 9 | Gone. An exception is a line of words in ink |
| 12 | Chip rows | One row on one line, 44 px chips, the whole chips that fit, then `{n} more` |
| 13 | "Has a professional read" toggle | Gone |
| 14 | Day tabs with bare numbers | Gone. Reaching another day is not on these screens |
| 15 | Photo deck, thumbnail strip | One credited photograph after the headline, its lines and the summary, its credit beneath it |
| 16 | Pinned section tabs | Gone. Sections are real headings |
| 17 | Pinned Ask and Share bar | Not pinned: `Ask about this story` and `Share` once, at the record's end |
| 18 | Lens switch | A row of chips, each a mark and a name, only where a second reading exists. Not on these screens: the record drawn has one reading |
| 19 | Header's right slot | Gone. The date is in Today's own heading |
| 20 | Footers, end blocks | Kept: Today's end block, and the six footer links on every page at every width |
| 21 | Bottom tab bar | Kept: opaque, the five names, current by the weight of its word and its icon's stroke |
| 22 | "For you" pill | Gone |
| 23 | Timeline rail | An entry is a mono time and a headline, one a row, a hairline between, under its day in Anek 600 16. The time stands above the headline up to expanded; from expanded up it stands in a gutter 88 wide (64 + 24) at the edge the headline starts at, the headline beside it. No dot, no upright rail |
| 24 | Quote cards | No card. Under `Exact words` and its rule: upright serif in quotation marks, its line beneath. Reported speech is Anek, labelled, without quotation marks. A quote's actions are not on these screens |
| 25 | Report rows | Kept, unframed: outlet, time, its headline in the script it was printed in, `[n]` |
| 26 | Blue-underlined names | Kept as the one link style. Which names are links is the data's |

## 13. The thirteen questions (audit §8)
| Question | C's answer |
|---|---|
| The count sentence on a row, once | Anek 14 in `--ink-2`, figures in Geist Mono 500 in `--ink`, then ` · `, `Latest` and the time. Nothing else on the row says how widely |
| One source or many, moving or quiet, in greyscale | Words only, on a state line in ink: `One source so far`; `Nothing new in {d} days.` with `Last development`. No hue, no fade, no line form |
| Today's first screen | The wordmark, `Today · {date}`, its one line, the heavy rule, item 1 from its position line, the bottom bar. The first headline starts at 20.1% of 844, and at 26.5% at 360 × 640 (measured) |
| The lead item with and without a photograph | Without: the same as every item. With: the photograph follows the item's headline, whose-headline line and count; column width, 3:2, 2 px corners, its credit beneath in Anek 14. The headline does not move |
| A story's name, four figures, `Latest`, `Began` | Top bar, wordmark, subject, name at 28, heavy rule, `Where it stands` as a 2×2 of mono 22 figures in ink over their underlined labels (four across from medium), then `Latest`. With a name of three lines the `Latest` headline is inside 640; `Began`, `Follow` and `Share` follow |
| A record's first screen; what is pinned | The top bar, the wordmark, the headline at 13.3% of 844 (17.5% at 360 × 640, measured), whose headline it is, the count, the heavy rule, `Summary`. Pinned: Today and Search the bottom bar (57, measured); a record and a story the top bar (52) |
| A reading, present and absent | Present: a headed section, mark and name. Absent: nothing |
| What can be tapped, and what a tap does | The six forms in §7: cobalt, an 8 px box, a serif headline in a row, a destination |
| What separates sections; the two lines | Space and a heading. Hairline: a neighbour begins. Heavy rule: the page's head ends |
| A fact line that does not fit; chips that run on | A ` · ` is drawn only between two parts on one line: each part carries its separator before it and the line clips the one that lands at a line's start, so a wrapped line has no dot at either end, a part breaks inside only when it is wider than the line, and nothing is cut or ellipsed. A chip row stays on one line and does not scroll: it shows the chips that fit whole, then `{n} more`, 44 px, which opens it. Under 360 px and at 200% text it wraps and has no control |
| Loading, empty, error, not counted yet | `--hold` blocks in the content's shape, still. Empty and error are the spec's words in ink under the heavy rule with the one way on as an outlined control, on Today and on search alike; a search field keeps its `--edge` outline when the search fails (`--alert` is a field the reader filled wrongly). `—` in mono with `Not counted yet` beneath, not a link |
| One whole screen in Urdu | Right to left throughout: Nastaliq 16 or more at 1.8, figures included, the bar's order and the arrows mirrored, position figures and, from expanded up, a timeline's time gutter at the right, figures in mono isolated left to right; an English headline or quote and its lines at the left |
| Dark as its own design | Warm carbon, lighter opaque bars, softened ink, a light blue filled control with a dark label (§11) |

## 14. Tokens
52 custom properties, 15 of them colours (today: 150 and 105).
```css
:root {
  --paper: #F2EDE3; --raised: #FFFFFF; --hold: #E7E1D4;
  --ink: #111317; --ink-2: #4A4E56; --line: #CFCCC3; --edge: #85827A;
  --action: #0B57D0; --action-press: #0842A0; --alert: #B42318; --scrim: rgba(12, 13, 16, .48);
  --reading-1: #117A48; --reading-2: #7A3FC4; --reading-3: #B8246B; --reading-4: #8A6100;
  --font-headline: "Newsreader", "Noto Serif Devanagari", "Noto Serif Kannada", "Noto Serif Tamil", "Noto Serif Telugu", "Noto Serif Bengali", "Noto Serif Gujarati", "Noto Serif Gurmukhi", "Noto Serif Malayalam", "Noto Serif Oriya", "Noto Nastaliq Urdu", Georgia, serif;
  --font-text: "Anek Latin", "Anek Devanagari", "Anek Kannada", "Anek Tamil", "Anek Telugu", "Anek Bangla", "Anek Gujarati", "Anek Gurmukhi", "Anek Malayalam", "Anek Odia", "Noto Nastaliq Urdu", system-ui, sans-serif;
  --font-figure: "Geist Mono", ui-monospace, Menlo, monospace;
  --text-1: 12px; --text-2: 14px; --text-3: 16px; --text-4: 18px; --text-5: 22px; --text-6: 28px; --text-7: 36px;
  --weight-regular: 400; --weight-medium: 500; --weight-strong: 600;
  --leading-tight: 1.2; --leading-text: 1.5; --leading-indic: 1.6; --leading-urdu: 1.8;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px;
  --radius-record: 2px; --radius-control: 8px; --hairline: 1px; --heavy-rule: 3px; --focus-ring: 2px; --target: 44px; --measure: 640px;
  --flip-min: 480ms; --flip-max: 960ms; --flip-ease: cubic-bezier(.45, .05, .2, 1); --press: 120ms; --press-ease: cubic-bezier(.2, .7, .2, 1);
}
[data-theme="dark"] {
  --paper: #141310; --raised: #201F1B; --hold: #2B2924;
  --ink: #ECEAE3; --ink-2: #A9A69C; --line: #36342E; --edge: #7E7A70;
  --action: #8AB4F8; --action-press: #B3CEFA; --alert: #F28B82; --scrim: rgba(0, 0, 0, .62);
  --reading-1: #4CC38A; --reading-2: #B794F6; --reading-3: #F48FB9; --reading-4: #E0B04A;
}
@media (prefers-reduced-motion: reduce) { :root { --flip-min: 0ms; --flip-max: 0ms; --press: 0ms; } }
```

## 15. Risks
| Risk | What would show it |
|---|---|
| **What is left may be taken for any serif news page.** The bar, the tiles and the badges are gone, and the flip is seen only on a record with two readings | Cold read: fewer than three of four say what the mono figures count, or name anything that sets the page apart |
| **Font cost.** 510.7 KB for a Hindi reader's own script, and 829 KB for Today as drawn in Hindi (§3), and four faces arriving in turn move the text. The fallback, named here only and not drawn: text in the Indian scripts in Noto Sans' siblings in place of Anek (Hindi 352.7 KB, Kannada 338.5 KB, as the font host serves them); those readers then lose the text voice. What a phone's own faces might save is unmeasured | T-059 on the ₹8–10k phone: time until text is in its final face, and layout shift as faces swap |
| **Mono figures inside Devanagari, Kannada and Nastaliq** may look pasted in, sit off the script's line, and are counted as separate pieces of text | The Hindi, Kannada and Urdu shots at 390; a native reader's review; the board's count of pieces against sentences |
| **The hairline may not be seen** (1.38 on paper, 1.33 on a dark bar) on a low-end screen or outdoors; rows are then separated by space alone and the flip's front is not seen | Today photographed on the reference phone at half brightness. If rows merge, `--line` moves toward `--edge` |
| **More type styles than eight on all four first screens** (390, wordmark left out): Today 10, a record 9, a story 13, search 11. Each is a miss, and the story's 13 is more than today's app has on that screen (11). Each pair that differs has a reason a reader can name: a count at 500 against a time at 400; the current destination at 600 against the others at 400; a control's word at 500 against a link's at 400; a state at 500 against the facts line at 400; and on a story an Urdu `Latest` headline at Nastaliq's one weight beside Latin headlines at 600 | The first-screen style count at the next measure; a cold reader who calls the facts line busy |
| **Today's first screen holds 44 pieces of text** (34 lines or paragraphs), over the aim of 24: a miss | The pieces-of-text measure at 390 |
| **The current destination may be too quiet:** it differs by ink, a word at 600 and a stroke of 2.5, with no fill and no mark | Cold read on a greyscale shot: fewer than three of four name the current destination |
