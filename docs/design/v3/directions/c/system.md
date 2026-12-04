# Direction C · Line (the evolution)

T-081 · written 2026-12-04 · fills in [`../README.md`](../README.md) §1 column C, in §2's order · every contrast figure is computed (WCAG 2 relative luminance) · every font size is from `.context/t081/font-facts.md`.

## 1. In five lines
1. Today's identity with everything audit §4 condemns taken out: warm paper, carbon ink, one cobalt, a serif headline over Anek text, square records, pressed controls. A reader of today's site knows it at once.
2. Line separates, and there are two kinds only: a hairline between neighbours and one heavy rule a page. Nothing is dashed, dotted, hatched or framed.
3. How widely something was reported is one sentence with its figures in monospace. With the bar, the tiles, the logo stack and the badges gone, that sentence is what the product looks like.
4. Cobalt means "this does something", an 8 px corner means "this is a control", and a state is a word.
5. One signature motion, the flip between readings. The price of the three voices: 510.7 KB of fonts for a Hindi reader, against 135.1 KB for the all-sans set.

## 2. Palette, light and dark, with computed contrast
Fifteen colour tokens a theme (today's stylesheet: 105 colours). The admin's chart colours are outside it.

| Token | Light | Dark | Its job |
|---|---|---|---|
| `--paper` | `#F7F6F2` | `#141310` | the ground of every page; the label on a filled control |
| `--raised` | `#FFFFFF` | `#201F1B` | what sits over the page: a pinned bar, the panel, `Menu` |
| `--hold` | `#EEECE6` | `#2B2924` | a place held for something not loaded yet |
| `--ink` | `#111317` | `#ECEAE3` | headlines, text, figures, the heavy rule, the fill of the one selected chip |
| `--ink-2` | `#4A4E56` | `#A9A69C` | the facts line, labels, credits, a destination that is not current |
| `--line` | `#CFCCC3` | `#36342E` | the hairline |
| `--edge` | `#85827A` | `#7E7A70` | a control's outline: button, chip, field |
| `--action` | `#0B57D0` | `#8AB4F8` | what does something: link text, the primary fill, the focus ring |
| `--action-press` | `#0842A0` | `#B3CEFA` | the same, while pressed |
| `--alert` | `#B42318` | `#F28B82` | an error's icon and a field in error, always with its words |
| `--reading-1` … `-4` | `#117A48` `#7A3FC4` `#B8246B` `#8A6100` | `#4CC38A` `#B794F6` `#F48FB9` `#E0B04A` | a reading's mark (circle, square, diamond, triangle), only beside its name |
| `--scrim` | `rgba(17,19,23,.5)` | `rgba(0,0,0,.6)` | the page behind a blocking panel |

| Pairing | Light | Dark | Needs |
|---|---|---|---|
| `--ink` on paper · raised · hold | 17.20 · 18.59 · 15.74 | 15.43 · 13.70 · 12.07 | 4.5 |
| `--ink-2` on paper · raised · hold | 7.72 · 8.35 · 7.07 | 7.63 · 6.77 · 5.96 | 4.5 |
| `--action` as text on paper · raised | 5.91 · 6.39 | 8.82 · 7.83 | 4.5 |
| the label (`--paper`) on an `--action` fill · on `--action-press` | 5.91 · 8.45 | 8.82 · 11.61 | 4.5 |
| the label (`--paper`) on an `--ink` fill: selected chip, toast | 17.20 | 15.43 | 4.5 |
| focus ring: `--action`, 2 px, on a 2 px gap of paper · raised · hold | 5.91 · 6.39 · 5.41 | 8.82 · 7.83 · 6.89 | 3 |
| `--edge`, a control's only boundary, on paper · raised | 3.55 · 3.84 | 4.34 · 3.85 | 3 |
| `--line`, the hairline, on paper · raised | 1.48 · 1.61 | 1.49 · 1.33 | none: it is never a control's boundary and never a state |
| `--alert` on paper · raised | 6.08 · 6.57 | 7.78 · 6.90 | 4.5 |
| reading mark 1 · 2 · 3 · 4 on paper; on raised | 4.98 · 5.82 · 5.54 · 5.12; 5.38 · 6.30 · 6.00 · 5.54 | 8.39 · 7.59 · 8.38 · 9.27; 7.45 · 6.74 · 7.44 · 8.23 | 3; the name beside it is its label, in `--ink` (first row) |
| reading mark 1 · 2 · 3 · 4 on an `--ink` fill (a selected chip) | 3.45 · 2.95 · 3.10 · 3.36 | 1.84 · 2.03 · 1.84 · 1.66 | 3: fails, so on a selected chip the mark is drawn in `--paper` (17.20 · 15.43) |
| current (`--ink`) against not current (`--ink-2`) | 2.23 | 2.02 | not relied on: weight and a filled icon differ too (§8) |
| neighbouring fills in the split by kind of outlet | none | none | C draws no split: each kind is a word and a count (§6) |

What changed from today's values, and why:
- *Kept:* paper, ink, cobalt as text (5.91 on paper), its pressed value, the alert red, the four reading hues. The label on cobalt goes from white (6.39) to `--paper` (5.91), so a filled control needs no token of its own.
- *Muted text:* today's two greys (`#3F434A`, and `#5B6069` at 5.85 on paper, 5.35 on the sunken fill) become one, `#4A4E56`, at 7.07 or better on every ground. Small grey text was audit problem 3.9.
- *Hairline:* `#DFDDD6` (1.26 on paper) becomes `#CFCCC3` (1.48), and it is no longer any control's boundary. Controls take `--edge`: today's `#8E8B82` passes at 3.15, and C moves it to `#85827A` (3.55) for margin.
- *Current in navigation:* today cobalt against the muted grey is 1.01 in light and 1.26 in dark, hue alone. C marks it by ink, weight 600 and a filled icon.
- *Dark:* every neutral changes, cool blue-black to warm carbon (§11). Today's dark button fill `#2A63D1` (white on it 5.52; the fill on its ground 3.43) goes: the fill is `#8AB4F8` with a ground-coloured label, 8.82.
- *Gone:* the four coverage colours (in dark, navy against orange was 1.21), the reading tints and slots 5 to 8, the status colours, the accent tint, the spectrum stops. A fifth reading gets no hue until its pair is computed.

## 3. Typefaces per script
All SIL OFL 1.1. One variable file a face, weights 400 to 700, no italic, no optical-size axis: as measured. A file is fetched only when a glyph needs it, and text in another language carries its `lang`.

| Voice | Latin | The Indian scripts (KB) | Urdu |
|---|---|---|---|
| Headline | Newsreader, 58.2 KB | Noto Serif's siblings: Devanagari 127.3 · Kannada 121.8 · Bengali 191.6 · Gujarati 117.9 · Gurmukhi 28.3 · Malayalam 57.6 · Odia 66.6 · Tamil 52.8 · Telugu 99.3 | Noto Nastaliq Urdu, 239.2 KB, for both voices |
| Text | Anek Latin, 44.9 KB | Anek: Devanagari 257.3 · Kannada 113.4 · Bangla 155.9 · Gujarati 158.9 · Gurmukhi 32.2 · Malayalam 66.4 · Odia 88.9 · Tamil 50.9 · Telugu 139.7 | the same file |
| Figures | Geist Mono, 23.1 KB | the same Latin file: digits stay Latin (D-01) | the same |

| Reader | Downloads | C | All-sans set (1a) |
|---|---|---|---|
| Hindi | Newsreader + Noto Serif Devanagari + Anek Latin + Anek Devanagari + Geist Mono | **510.7 KB** | 135.1 KB |
| Kannada | Newsreader + Noto Serif Kannada + Anek Latin + Anek Kannada + Geist Mono | **361.3 KB** | 126.4 KB |
| Urdu | Newsreader + Anek Latin + Geist Mono + Noto Nastaliq Urdu (the sum of the four; font-facts gives no total) | **365.4 KB** | 275.1 KB |

A headline printed in another language adds that script's serif (a Kannada headline on a Hindi reader's page: 121.8 KB more); its facts line stays in the interface language. **The trim, if the low-end Android budget forces one:** text in the Indian scripts moves from Anek to Noto Sans' siblings, the face the phone already has; Anek stays for Latin. Hindi falls to 352.7 KB (Anek Devanagari 257.3 out, Noto Sans' Devanagari 99.3 in), Kannada to 338.5 KB. What the identity loses: the text voice, for every reader of an Indian script. Their page becomes Noto Serif over Noto Sans, and C differs from B only in Latin, in its figures and in its lines.

## 4. The type scale and its per-script adjustments
Seven sizes, whole pixels (today 33): **12 · 14 · 16 · 18 · 22 · 28 · 36**; a first screen uses five at most (Today 12 · 14 · 16 · 18 · 22; a record 14 · 16 · 18 · 28). Three weights: 400 · 500 · 600. No letter-spacing, no capitals and no italics, in any script: a quote is upright serif inside quotation marks, so one rule holds for Latin and non-Latin and no italic file is fetched.

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline: a record's, a story's name | Newsreader 600 · 28/1.2; 36/1.2 from expanded | Noto Serif 600 · 28/1.6; 36/1.6 | Nastaliq 600 · 28/1.8; 36/1.8 |
| Item headline: an edition item, `Latest`, `Began` | Newsreader 600 · 22/1.2 | Noto Serif 600 · 22/1.6 | Nastaliq 600 · 22/1.8 |
| Row headline; a report's own headline; a quote (400) | Newsreader 600 · 18/1.2; quote 18/1.5 | Noto Serif 600 · 18/1.6 | Nastaliq 600 · 18/1.8 |
| Body: a summary, a reading | Anek 400 · 16/1.5 | Anek 400 · 16/1.6 | Nastaliq 400 · 18/1.8 |
| The facts line, in `--ink-2` | Anek 400 · 14/1.5 | Anek 400 · 14/1.6 | Nastaliq 400 · 16/1.8 |
| A label: section heading · control · state · navigation word | Anek 600 · 18/1.2 · 500 16/1.2 · 500 14/1.5 · 500 12/1.2 | 18 · 16 · 14 · 14, all /1.6 | 18 · 16 · 16 · 16, all /1.8 |
| A figure | Geist Mono 500, at its sentence's size (14); a story's four figures 28; `[n]` 12 | the same, Latin digits | 14 inside a 16 px sentence; isolated left to right |

- **Indian scripts:** nothing under 14; every role starts at line height 1.6, headlines included (the audit found below-base forms touching the next line), and none is tightened before the stacked-conjunct test passes.
- **Urdu:** nothing under 16, body 18, line height 1.8 everywhere; one family, so size and weight alone rank.
- **Monospace** is for Latin digits and their punctuation: a count, a clock time, `[n]`, `9+`, `—`. A date's weekday and month are words and stay in Anek. Never a sentence, a label or a heading; never under 12.

## 5. Space, shape, and the two kinds of line
| Line | Drawn | Its one meaning | Where |
|---|---|---|---|
| Hairline | 1 px solid `--line` | One thing ends here and its neighbour begins | Between neighbouring rows of one list (edition items, rows, reports, timeline entries, outlets, the five in `Menu`) and along the inner edge of a pinned bar or the rail. Always open and full width; never a frame, a state or an underline to a heading |
| Heavy rule | 3 px solid `--ink` | The page's head ends here | Once a page, under the main heading and the lines that belong to it (on Search, under the field and its one chip row). Off the lead item, off every section, never in a panel |

- **Not lines:** a control's outline is 1 px solid in `--edge`, closed, on its 8 px box. It is the control's shape and adds no third kind (the kinds stay 1 px solid and 3 px solid). The focus ring is separate: 2 px `--action`, 2 px off the control. Sections are separated by space and a real heading, with no line.
- **Space:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. A row has 16 above and below, an edition item 24, a section 48 above its heading. Gutter 16 · 24 · 32 by width. Text never runs wider than 640.
- **Shape:** two radii. 2 px for a record's things (a photograph, the panel, a toast, a loading block); 8 px for controls and only controls: an 8 px box is always something to press. No shadow anywhere.

## 6. A count, how widely reported, one source or many, moving or gone quiet
- **A count** is spec 01's sentence, once: Anek 14 in `--ink-2`, its figures in Geist Mono 500 in `--ink`, then ` · ` and the time. The figures are heavier, darker and in another face, so the eye lands on them. In Devanagari and Kannada the figures keep the sentence's size; in Nastaliq they drop to 14 inside a 16 px sentence, because Latin digits stand taller than the script beside them, and they are isolated left to right.
- **How widely reported:** on a row, that sentence and nothing else. Inside a record, `Who reported it` gives `{k} of the {N}` in words, then the split by kind of outlet as one line a kind that has outlets, the kind in Anek and its count in mono. Nothing is drawn. At one outlet there is no split, only `One source so far`.
- **One source or many:** `One source so far` on a line of its own under the facts line, Anek 500 14 in `--ink`: real text, never cut, never a badge. Many needs no mark: the sentence says how many.
- **Moving or gone quiet:** a list's rows sit under a heading that says which, and a quiet row also prints spec 06's `Nothing new in {d} days.` on its state line. Nothing fades. A read item's position numeral becomes a tick with the text `Read`.

## 7. What says "this can be tapped"
Five forms, and nothing else is tappable or has an 8 px corner or cobalt on it. Targets are 44×44 or larger and 8 apart at 360. Busy keeps the control's size and swaps its words; unavailable keeps the outline, takes an `--ink-2` label and says why beside it.

| It looks like | A tap |
|---|---|
| An 8 px box filled with `--action`, label in `--paper`, 48 high | does the page's main thing, here |
| An 8 px box outlined in `--edge`, label in `--action` | does a second thing, here (`Follow`, `Share`, `Try again`) |
| Text in `--action`, underlined (a name in a summary, a story's four figures, `[n]`) | goes to what it names or counts |
| A serif headline in a row | opens that item; the whole row is its target |
| An 8 px box outlined in `--edge`, label in `--ink`, 44 high; selected is an `--ink` fill | filters the list beside it |

## 8. Navigation at each width, for both kinds of page
Each destination is an icon with its word, at every width. Current is `--ink`, weight 600 and a filled icon; not current is `--ink-2`, weight 400 and an outlined icon. `Following` carries its count as a mono figure. Pinned at 360×640: 56 px on an `app` page, 52 px on a `record` page, one bar each (the limit is two and 128). Under 480 px of height nothing is pinned and the rail becomes a row that scrolls away. Scroll padding equals the bar, so focus is never under it. At 320 the five targets are 56×48; at 200% text a word may wrap and its bar grows. In Urdu the order, the arrow and the rail's edge mirror.

| Width | An `app` page | A `record` page |
|---|---|---|
| Compact | The wordmark heads the page and scrolls away. A bottom bar is pinned: 56 high, `--raised`, opaque, a hairline on its upper edge, five targets of 64×48 with 8 between (352 of 360) | One top bar pinned: 52 high, `--raised`, opaque: the way back as an arrow and its words (`Back to Today`) and `Menu`. `Menu` opens a blocking panel with the wordmark, the five as rows and `Close`. No bottom bar; the page's actions sit once, at its end |
| Medium | A rail of its own at the start edge, 96 wide, a hairline on its inner edge: the five stacked, icon over word. The wordmark heads the content column | the same rail; the way back heads the content |
| Expanded up | A top bar, 56 high, `--raised`: the wordmark, then the five in a row. Nothing at its far end | the same bar; the way back heads the content |

## 9. A professional reading, present and absent
- **Present:** a section of the record under its own heading, the reading's mark (12 px, its shape, its hue) and then its name in `--ink`. The body is Anek 16, with the line saying software wrote it. Where a second reading exists, one row of chips sits under the heading, each a mark and a name; a single reading has no switch. The hue appears in the mark and nowhere else: no tint, no rule, no coloured text. Hue is never the signal, since the shape and the name say the same and green and ochre can merge for a red-green colour-blind reader.
- **Absent:** nothing. No heading, no empty state, no mark on rows, no filter for it on Today.

## 10. Motion, and what reduced motion does
| Motion | Named | Values |
|---|---|---|
| The flip, when a reader changes reading | A **Reveal** by **Clip-path**: a 2 px `--ink` scan bar travels down the block and the new reading is uncovered behind it. Never a **Crossfade**. **Interruptible**: a second press swaps at once | 1 ms per px of the block's height, held between 480 and 960 ms (today 900 to 1800: too long for something done twice running); `cubic-bezier(.45,.05,.2,1)`, an **Asymmetric easing** |
| A control being pressed | **Press / Tap feedback** | scale to 0.97, 120 ms, `cubic-bezier(.2,.7,.2,1)`, an **Ease-out** |

The block takes the new reading's height at once and the change is announced as a status message; nothing below it animates. The scan bar is a filled shape that exists only while it moves, like the focus ring. Nothing else moves: no stagger, no scroll reveal, no shimmer, no counting figures, no sliding panel, no fading photograph.
**With reduced motion nothing moves:** the flip is an instant swap and a press changes colour only.

## 11. Dark as its own design
Not an inversion. The ground is warm carbon (`#141310`), the paper's own hue taken dark. What sits over the page is lighter than it (`--raised`, `#201F1B`) and fully opaque: no transparency and no blur, so no page text shows through a bar. Ink is `#ECEAE3`, 15.43 on the ground, not white. The action is a light blue fill with a ground-coloured label. Photographs are drawn at 90% brightness. The heavy rule and the one selected chip are the only solid ink shapes on a page; if a squint at the component sheet shows either out-shouting the headline, both drop to `--ink-2`.

## 12. What it deliberately does not have
No coverage bar, logo stack, language codes, stat tiles on a record, or badge for the normal state. No dashed, dotted or hatched form. No header right slot. No mono sentence, label or eyebrow, no capitals, no italic. No card, frame, shadow, tint or gradient. No spectrum, split light or prism mark: the wordmark is the address from `shared/lib.js` in Newsreader 18, the name at 600 in `--ink` and the rest at 400 in `--ink-2`, with no drawing. No text sits on a photograph. **What carries the identity now:** the ground, the ink and the one cobalt; the serif headline over Anek; the count sentence with its mono figures on every item; the single heavy rule under each page's head.

Audit §5's eleven survivors each have a place: 1 in §4 · 2 and 9 in §6 · 3 in row 24 · 4 in row 25 · 5 as the line under `Summary` and under a reading · 6 in §13 and row 14 · 7 and 8 in row 20 · 10 in §2 · 11 in row 23.

**From today to C** (audit §4's 26 devices)

| # | Device | What C does |
|---|---|---|
| 1 | 3 px ink rule, 25 places | One a page, under the page's head. Off the lead item and every section |
| 2 | Dashed border, 12 meanings | Gone, every use. `One source so far` in words |
| 3 | Dotted line | Gone |
| 4 | Hatching | Gone. `Not counted` in words in an empty cell |
| 5 | Coverage bar | Gone everywhere. The split is a word and a count for each kind, inside `Who reported it` |
| 6 | Grey bar on Stories | Gone |
| 7 | Outlet-logo stack | Gone. A logo only beside its outlet's name in a report row |
| 8 | Language codes | Gone. `in {l} languages`; names inside `Who reported it` |
| 9 | Mono meta lines, caps eyebrows | One facts line a row, two items, Anek 14; only its figures are mono |
| 10 | Stat tiles | Gone on a record. A story keeps spec 06's four figures as underlined cobalt links |
| 11 | Status pills, 9 | Gone. An exception is a line of words in ink |
| 12 | Chip rows | One row, one line, 44 px chips; everything else behind one filter control beside it |
| 13 | "Has a professional read" toggle | Gone |
| 14 | Day tabs with bare numbers | Gone. One text control opens the archive calendar |
| 15 | Photo deck, thumbnail strip | One credited photograph under the headline's lines, its credit beneath it. No arrows, counter or strip |
| 16 | Pinned section tabs | Gone. Sections are real headings; "What changed" joins `Who reported it` |
| 17 | Pinned Ask and Share bar | Not pinned. One block at the record's end: `Ask about this story`, `Share` |
| 18 | Lens switch | Kept, only when a second reading exists; chips with mark and name; the flip kept |
| 19 | Header's right slot | Gone. The date is Today's own heading |
| 20 | Footers, end blocks | Kept: `You're up to date` and its one next step; the six footer links on every page at every width, 44 px targets. Onboarding keeps one question a step |
| 21 | Bottom tab bar | Kept: opaque, five names, current by weight and a filled icon |
| 22 | "For you" pill | Gone from Today |
| 23 | Timeline rail | A mono time, a headline, one entry a row under a hairline. No dot, no upright rail |
| 24 | Quote cards | No card. Under `Exact words` and its rule: upright serif in quotation marks, its line beneath, its actions 44 px targets. Reported speech is Anek, labelled, with no quotation marks |
| 25 | Report rows | Kept, without a frame: outlet, time, its headline in its own script, `[n]` |
| 26 | Blue-underlined names | Kept: the one link style |

## 13. The thirteen questions (audit §8)
| Question | C's answer |
|---|---|
| The count sentence on a row, once | Anek 14 in `--ink-2`, figures in Geist Mono 500 in `--ink`, then ` · ` and the time. Nothing else on the row says how widely |
| One source or many, moving or quiet, in greyscale | Words only: `One source so far` on its own line in ink; rows under a heading that says moving or quiet; `Nothing new in {d} days.` No hue, no fade, no line form |
| Today's first screen | The wordmark, `Today · {date}`, its one line, the heavy rule, item 1, the bottom bar. The first headline starts about 150 px down, 23% of 640 (by arithmetic from the tokens; measured in phase 3) |
| The lead item with and without a photograph | Without: the same as every item. With: the photograph follows the item's headline, whose-headline line and count; column width, 3:2, 2 px corners, its credit beneath in Anek 14. The headline does not move |
| A story's name, four figures, `Latest`, `Began` | Top bar, subject, name at 28, heavy rule, `Where it stands` as a 2×2 of mono 28 figures with labels (four across from medium), then `Latest`. With a name of three lines `Latest` is inside 640; `Began`, `Follow` and `Share` follow |
| A record's first screen; what is pinned | The top bar, then the headline at about 76 px (12% of 640), whose headline it is, the count, the heavy rule, `Summary`. Pinned: Today and Search the bottom bar (56); a record and a story the top bar (52) |
| A reading, present and absent | Present: a headed section, mark and name, chips only with a second reading. Absent: nothing |
| What can be tapped, and what a tap does | Cobalt, or an 8 px box, or a serif headline in a row: the five forms in §7 |
| What separates sections; the two lines | Space and a heading. Hairline: a neighbour begins. Heavy rule: the page's head ends |
| A fact line that does not fit; chips that run on | The line wraps at its ` · `, which is dropped at the break; never cut, never an ellipsis. Chips scroll on one line, a half-shown chip at the edge, the filter control beside the row and never over it |
| Loading, empty, error, not counted yet | `--hold` blocks in the content's shape, still. Empty and error are the spec's words with one way on, the error with an `--alert` icon. `—` in mono with `Not counted yet` beneath, not a link |
| One whole screen in Urdu | Right to left throughout: Nastaliq 16 or more at 1.8, the bar's order and the arrow mirrored, numerals and time gutter at the right, figures in mono isolated left to right |
| Dark as its own design | Warm carbon, lighter opaque bars, softened ink, a light blue action with a dark label (§11) |

## 14. Tokens
52 custom properties, 15 of them colours (today: 150 and 105).
```css
:root {
  --paper: #F7F6F2; --raised: #FFFFFF; --hold: #EEECE6;
  --ink: #111317; --ink-2: #4A4E56; --line: #CFCCC3; --edge: #85827A;
  --action: #0B57D0; --action-press: #0842A0; --alert: #B42318; --scrim: rgba(17, 19, 23, .5);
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
  --action: #8AB4F8; --action-press: #B3CEFA; --alert: #F28B82; --scrim: rgba(0, 0, 0, .6);
  --reading-1: #4CC38A; --reading-2: #B794F6; --reading-3: #F48FB9; --reading-4: #E0B04A;
}
@media (prefers-reduced-motion: reduce) { :root { --flip-min: 0ms; --flip-max: 0ms; --press: 0ms; } }
```

## 15. Risks
| Risk | What would show it |
|---|---|
| **Too little is left to be this product.** Without the bar and the badges C can read as any serif news page, and the flip is seen only on a record with two readings | Cold read: fewer than three of four say what the mono figures count, or name anything that sets the page apart |
| **Font cost.** 510.7 KB for a Hindi reader is 3.8 times the all-sans set, and four faces arriving one after another move the text | T-059 on the ₹8–10k phone: time until text is in its final face, and layout shift as faces swap. Past the budget, the trim in §3 |
| **Mono figures inside Devanagari, Kannada and Nastaliq** may look pasted in, sit off the script's line, and are counted as separate pieces of text | The Hindi, Kannada and Urdu shots at 390; a native reader's review; the board's count of pieces against sentences |
| **The hairline may not be seen** (1.48 on paper, 1.33 on a dark bar) on a low-end screen or outdoors, and then C is rows in space | Today photographed on the reference phone at half brightness. If rows merge, `--line` moves toward `--edge` |
| **A record's first screen at compact has no wordmark:** the bar holds the way back in words and `Menu` | Screenshots of a shared record: can a stranger say where it is from? If not, the wordmark returns above the headline |
