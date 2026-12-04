# Direction B · Surface — the system on one page

Task T-081 · direction B of three ([`../README.md`](../README.md) §1) · written 2026-12-04. Every contrast figure was computed
that day with a WCAG relative-luminance script (sRGB; checked against `#767676` on white = 4.54) and is printed `light · dark`.
Positions in px are arithmetic from the tokens, not measurements: phase 3 measures the drawn pages.

## 1. In five lines

1. **Surface separates.** The ground is cool and tinted. Each thing a reader can open is a lighter sheet on it. A sheet means
   "you can open this" and nothing else.
2. **The page is the sheet, opened:** full width at compact, one centred column on the ground from medium up. Inside it,
   space and a heading separate sections. No sheet inside a sheet, no rules.
3. **Two voices.** A serif for the news's own words (a headline, a story's name, a quote). Noto Sans for everything the
   product says. No monospace, no capitals, no letter-spacing, no italics.
4. **One hue, plum, for actions only.** Every state is a word. There is no red, green or amber.
5. **Three signs for a tap:** a sheet opens a page · an underline is a link inside a sheet · a capsule acts in place.

## 2. Palette, light and dark, with computed contrast

Eleven colour tokens a theme, one job each, and one shadow. The neutrals share one hue (210–214°); the accent is hue 320°.

| Token | Light | Dark | Its one job | Computed contrast, `light · dark` |
|---|---|---|---|---|
| `--ground` | `#D5DDE5` | `#1A212A` | The page behind everything; the fill of bars and the rail | — |
| `--sheet` | `#FFFFFF` | `#323E4C` | A thing you can open, and that thing once open (a page, a panel) | against ground 1.37 · 1.49 (see below) |
| `--ink` | `#15202B` | `#E8EDF2` | Text to read (inverted, it is the toast) | on ground 12.02 · 13.77 · on sheet 16.49 · 9.24 · on tint 13.38 · 7.45 · toast text 12.02 · 13.77 |
| `--ink-soft` | `#4A5663` | `#BCC5CF` | The facts line, labels, credits, icons | on ground 5.46 · 9.29 · on sheet 7.49 · 6.23 · on tint 6.08 · 5.02 |
| `--accent` | `#93206C` | `#EBB4DC` | Actions: a link, the primary fill, selected, current | as text on ground 5.74 · 9.34 · on sheet 7.88 · 6.27 · on tint 6.39 · 5.05 · as a fill the same figures |
| `--on-accent` | `#FFFFFF` | `#2B0F24` | The label on an accent fill | 7.88 · 10.11 |
| `--tint` | `#F3E3EE` | `#5A4263` | The block of a professional reading | against sheet 1.23 · 1.24 (never the only sign: §9) |
| `--edge` | `#667280` | `#9DA9B6` | The 1 px boundary of an outlined control | on ground 3.57 · 6.78 · on sheet 4.90 · 4.55 · on tint 3.98 · 3.67 |
| `--focus` | `#15202B` | `#E8EDF2` | The focus ring | on ground 12.02 · 13.77 · on sheet 16.49 · 9.24 · on tint 13.38 · 7.45 |
| `--press` | ink at 6% | ink at 6% | Laid over a surface while it is pressed or hovered | pressed sheet: soft 6.68 · 5.32, accent 7.03 · 5.35 · pressed ground: soft 4.89 · 7.96, accent 5.15 · 8.00 · pressed tint (ink labels only): 11.92 · 6.41, edge 3.54 · 3.16 |
| `--scrim` | ink at 50% | black at 60% | Behind a panel that blocks the page | no text sits on it |

**How a sheet is told from its ground.** By tone: 1.37:1 in light, 1.49:1 in dark. In light one small shadow adds an edge
(`0 1px 2px`, ink at 16%; its darkest possible pixel is 1.86:1 against the sheet). Dark has no shadow, so its tone step is
larger. There is no border. Both steps are under 3:1, so the edge is never the only sign that something is there: every
sheet begins with its headline, which is the link (16.49 · 9.24), takes `--press` while pressed, and shows the focus ring
around its whole shape. A control whose boundary is its only sign (an input, an outlined button, an unselected chip)
carries `--edge`, 3.57:1 or better. The ring sits 2 px outside a control, so it only ever touches a surface colour.

**Why plum.** Cobalt is today's and direction C's. In Indian news saffron and green read as parties' colours; red is the
left's and the usual error colour; a blue would sit too near the ground's own hue to come forward. Plum is 110° from the
ground, warm enough to advance on a cool page, dark enough to carry a white label, and no national party's colour.
Accent and ink are only 2.09 · 1.47 apart in lightness, so nothing is told by the accent alone: a link also has its
underline, the current destination a filled icon and a heavier label, a selected chip a tick.

**The split by kind of outlet has no fills.** It is four labelled counts (§6), so no pair of neighbouring fills exists.

## 3. Typefaces per script

| Face | Used for | Licence · maker | woff2, one variable file, `wght` 400–700 |
|---|---|---|---|
| Literata | Latin headlines, quotes, the wordmark | SIL OFL 1.1 · TypeTogether | Latin 39.3 KB |
| Noto Serif siblings | Headlines and quotes in the Indian scripts | SIL OFL 1.1 · Google | Devanagari 127.3 · Kannada 121.8 · Bengali 191.6 · Gujarati 117.9 · Gurmukhi 28.3 · Malayalam 57.6 · Odia 66.6 · Tamil 52.8 · Telugu 99.3 KB |
| Noto Sans and siblings | All other text, in every script but Urdu's | SIL OFL 1.1 · Google | Latin 35.9 · Devanagari 99.3 (Noto Sans's own subset) · Kannada 90.6 · Bengali 107.9 · Gujarati 112.5 · Gurmukhi 33.8 · Malayalam 89.4 · Odia 98.8 · Tamil 50.4 · Telugu 123.8 KB |
| Noto Nastaliq Urdu | All Urdu, both voices | SIL OFL 1.1 · Google | Arabic 239.2 KB |

**What a reader downloads** (the wordmark is Latin, so every reader fetches Literata; a face is fetched only when a glyph
needs it): English **75.2 KB** (39.3 + 35.9) · Hindi **301.8 KB** (39.3 + 127.3 + 35.9 + 99.3) · Kannada **287.6 KB**
(39.3 + 121.8 + 35.9 + 90.6) · Urdu **314.4 KB** (39.3 + 35.9 + 239.2). Figures are from `.context/t081/font-facts.md`
(measured 2026-11-25). Only `wght` was requested: Literata's optical-size axis is not used and no italic file is loaded.
AOSP lists Noto Sans and Noto Serif for both Indian scripts as system faces; whether a ₹8–10k phone really has them is
T-059's to measure, so these figures assume it does not.

## 4. The type scale and its per-script adjustments

Seven sizes, whole pixels: **12 · 14 · 16 · 18 · 22 · 28 · 36**. Two weights: 400 and 600. Line height is 1.25 for Latin
headlines and 1.5 for Latin text; 1.6 for everything in an Indian script; 1.8 for everything in Urdu (starting values,
to be confirmed on the drawn pages: accessibility 9).

| Role | Latin | Indian scripts | Urdu |
|---|---|---|---|
| Headline (a record's headline, a story's name) | Literata 600 · 28/1.25 (36 from expanded up) | Noto Serif sibling 600 · 28/1.6 (36) | Noto Nastaliq Urdu 600 · 28/1.8 (36) |
| Item headline (an edition item 22; a row, a timeline entry, `Latest`, `Began` 18) | Literata 600 · 22 or 18/1.25 | Noto Serif sibling 600 · 22 or 18/1.6 | Nastaliq 600 · 22 or 18/1.8 |
| Quote | Literata 400 · 18/1.5 | Noto Serif sibling 400 · 18/1.6 | Nastaliq 400 · 18/1.8 |
| Body (a summary, a sentence) | Noto Sans 400 · 16/1.5 | Noto Sans sibling 400 · 16/1.6 | Nastaliq 400 · 18/1.8 |
| The facts line (whose headline, the count sentence, a quote's line) | Noto Sans 400 · 14/1.5 | Noto Sans sibling 400 · 14/1.6 | Nastaliq 400 · 16/1.8 |
| Label (a button, a chip, `Latest`, a state in words 14; a navigation name and a photo credit 12) | Noto Sans 600 · 14 or 12/1.5 | Noto Sans sibling 600 · 14/1.6, never 12 | Nastaliq 600 · 16/1.8 |
| Heading the product writes (`Today · {date}` 28; a section 18) | Noto Sans 600 · 28/1.25 or 18/1.5 | Noto Sans sibling 600 · 28 or 18/1.6 | Nastaliq 600 · 28 or 18/1.8 |
| Figure (the story header's four) | Noto Sans 600 · 28/1.25, tabular figures | the same: digits stay Latin (D-01) | the same, isolated with `<bdi>` |

- Nothing is under 12 px. An Indian script is never under 14 px and Urdu never under 16 px, so 12 px is Latin only.
- No letter-spacing, no capitals and no italics on any script, Latin included: one rule, nothing to forget.
- A link's underline sits lower in scripts with marks below the base: 3 px in Latin, 0.3 em in an Indian script, 0.5 em
  in Urdu (starting values).
- The wordmark is the address from `shared/lib.js`, in Literata at 18 px, ink, the name part 600 and the rest 400. No mark.
- Today's first screen in Latin uses 5 sizes (12, 14, 18, 22, 28) and 7 type styles.

## 5. Space and shape, and the kinds of line

- **Space:** seven steps, 4 · 8 · 12 · 16 · 24 · 32 · 48. Inside a page a section has 32 above its heading and 12 below.
- **Three shapes, one meaning each:** the sheet, 12 px corners (opens a page) · the capsule (a control that acts in place:
  button, chip, input) · the inset, 8 px corners (a photograph, a professional reading: not a target).
- **Why seven sheets at 390 are not cards on grey.** A sheet is 8 px from the screen edge and 8 px from the next, so the
  ground is a joint (16 of 390 px, 4.1% of the width), not a field. One sheet an item; never a sheet, a fill, a badge or a
  boxed picture inside one; one radius, one shadow, one fill, one left edge for every line of text. What cannot be opened
  is never a sheet: the edition head, the end block and every section heading are text on the ground.
- **From medium up:** one column, 720 px at most, centred. Two sheets never sit side by side, so there is no grid of
  tiles at 1440; the extra width is ground. A page's padding is 16 at compact, 24 at medium, 48 from expanded up.
- **One kind of line: solid, 1 px, meaning "this responds to you".** It is drawn in two places: the boundary of an outlined
  control (`--edge`) and the underline of a link (`--accent`). No rule, hairline, divider or timeline rail is on any
  reading surface; the timeline is a time gutter and a headline. The focus ring is separate: 2 px solid `--focus`, 2 px out.
- **Targets:** 44 × 44 px or more, 8 px apart at 360 × 640. The bottom bar is five cells of 64 × 56 with 8 between
  (352 px). A sheet's last row holds the story link and `Follow`, each 44 high, 8 apart, 12 below the text above.

## 6. A count, how widely reported, one source or many, moving or gone quiet

| Thing | How B shows it |
|---|---|
| The count | The sentence `Reported by {k} outlets in {l} languages · {time}`, once an item, plain: facts-line type, one weight, in ink |
| How widely, on a row | That sentence and nothing else: no bar, no logos, no language codes, no tiles |
| How widely, inside a record | `Who reported it`: `{k} of the {N} outlets Prism reads`, then the split as four labelled counts in words, one a line, then one row a report (outlet · time, the headline as printed with its `lang`, `[n]`). No bar is drawn at any count |
| One source or many | `One source so far`, a label in ink on its own line under the count. Many sources is the ordinary state and says nothing |
| Moving or gone quiet | Every story row says which, in words: `Latest` and its time, or `Nothing new in {d} days.` as a label in ink. On the story: `Last development`. Nothing is faded |
| Other states | `Provisional grouping` with its sentence · `Read` with a tick · `—` with `Not counted yet` · reported speech in Noto Sans, upright, labelled, never in the quote's serif |

Survivors not on these four screens keep their place: onboarding is one question on one opened sheet; the ending is
the end block, text on the ground under the last sheet; "out of how many" is the first line of `Who reported it`.

## 7. What says "this can be tapped"

| Sign | Means | Where |
|---|---|---|
| A sheet | Opens a page. The whole sheet is its headline's target | On the ground only: an edition item, a row, a search result |
| An underline (1 px, `--accent`) | A link | Inside a sheet or a page: the story link in an item, a name in a summary, a timeline entry's headline, a report's headline, each of the four figures |
| A capsule | Acts in place and opens no page | `Follow`, `Share`, a chip, the filter control, the search field. Filled with `--accent`: the one main action of a page. Outlined, label in ink: every other |

Inside an edition item only two things are their own targets, and both carry a sign the rest of the sheet does not: the
story link is underlined and `Follow` is a capsule. They sit together in the sheet's last row. Everything else opens the item.

## 8. Navigation at each width, for both kinds of page

| Width · page | Form | Pinned |
|---|---|---|
| Compact · `app` | Bottom bar: the five, an icon over its name. The wordmark is a 48 px row at the top that scrolls away | 56 px (8.8% of 640) |
| Compact · `record` | Top bar: a back arrow with the named way back (`Back to Today`) at the start, `Menu` at the end. `Menu` opens a panel: the wordmark, then the five in order with their names | 48 px (7.5% of 640) |
| Medium | A rail on the starting side, 88 px wide: the five, an icon over its name, in cells 64 high. The wordmark heads the column | the rail; no bar across |
| Expanded and up | Top bar: the wordmark · `Today` · `Stories` · the search field · `Following` · `You`, each an icon beside its name | 64 px (7.1% of 900) |

- Bars and the rail are opaque `--ground`. One is pinned at a time, 64 px at most. Under 480 px high nothing is pinned.
- **Current** is a filled icon and a 600 label, in accent; the others are an outlined icon and a 400 label in `--ink-soft`.
- `Following` carries its number in a small accent capsule (12 px, 600, `9+` above nine). Nothing else carries a count.
- **The search field is the Search destination.** It stands third, in the fixed order: an outlined capsule 44 high, the
  search icon and the visible label `Search` at its start, then the input with `Search stories, people, places`. Sending a
  query opens Search; sending it empty opens blank Search. On Search the field holds the query and its clear control, its
  label is marked current, and the page draws no second field. At compact and medium Search is a link, and the one field
  heads the Search page.

## 9. A professional reading, present and absent

**Present:** on a record, after the quotes, one block a reading: an inset filled with `--tint`, headed by the reading's
name (a section heading, the string from `shared/lib.js`) with one outlined capsule that opens it in place
(`aria-expanded`). Open, it holds the reading in body type; a profession's own terms appear only there. The change is
announced as a status. **How it is told from a sheet:** it is the only tinted fill in the product; it has no shadow; it
is never on the ground, only inside an opened page; only its capsule responds, not the block; it has a name where a
sheet has a headline. In greyscale it is a named block with a button. No hue or shape per reading, no flip, no switch.
**Absent:** nothing. No heading, no gap, no empty block. Rows and edition items never mark that a reading exists.

## 10. Motion: two, and what reduced motion does

| Name | What moves | Timing |
|---|---|---|
| **Shared element transition** | A pressed sheet travels and grows into its page's column; its headline is the shared element. Going back reverses it. Transform and opacity only | 200 ms open, 160 ms back, ease-out `cubic-bezier(0.2, 0, 0, 1)` |
| **Slide in** | At compact a panel (`Menu`, `Who reported it`, the filter) enters from the bottom edge and leaves the same way | 200 ms in, 160 ms out, the same ease-out |

Nothing else moves: no hover lift, no shimmer, no figure counting up, nothing that advances by itself. The reading's
block, the toast and the scrim appear at once. The first motion runs only where the browser can do it; elsewhere the
page simply appears. If it drops frames on the reference phone (T-059) it is removed and B keeps one motion.
**Reduced motion:** both durations are 0 and the transition is off. Page and panel swap in place. Nothing moves.

## 11. Dark as its own design

Dim, not black: the ground is a slate, `#1A212A` (hue 214°, 13% lightness). Sheets are lighter than it, `#323E4C`, and
because a shadow does not read on a dim ground there is none: the tone step alone carries the sheet, and it is larger
than in light (1.49 against 1.37). Ink is an off-white, 13.77:1 at most; no fill is white. The accent lifts to a pale
mauve and the main button inverts with it: a mauve fill under a dark label (10.11). The tint turns lighter than its page
and plum-shifted, where in light it is darker; the step is the same (1.24, 1.23). Bars stay opaque. Photographs are not
dimmed. Every pairing in §2 was computed for dark on its own, not derived from light.

## 12. What B deliberately does not have

Monospace · rules, dividers, hairlines and a timeline rail · dashed or dotted lines and hatching · any drawn split or
coverage bar · outlet logos · badges and pills for state · red, green or amber · a sheet inside a sheet, or two side by
side · thumbnails on rows · gradients, a spectrum, blur or see-through bars · capitals, letter-spacing, italics · a hue,
shape or flip for a reading · shimmer, hover lift, counting figures · an action bar pinned under a record.

## 13. The thirteen questions (audit §8)

| Question | B's answer |
|---|---|
| The count sentence on a row, once | Third line of the sheet, under the headline and whose headline it is: plain Noto Sans 400, 14 px, ink, with its time. Printed nowhere else on the row |
| One source or many, moving or quiet, in greyscale | Words in a 600 label in ink: `One source so far`; `Latest` and a time, or `Nothing new in {d} days.` No colour, fade or line form takes part |
| Today's first screen; where the first headline starts | The wordmark row, `Today · {date}`, one facts line, then item 1 and the top of item 2, over the bottom bar. The headline starts about 144 px down: 17% of 844, 23% of 640 |
| The lead item with and without a photograph | Without: the same sheet as items 2 to n. With: the photograph sits inside the sheet after the count sentence, full inner width, 8 px corners, its credit under it. The headline does not move |
| A story's name, four figures, `Latest`, `Began` on a first screen | One opened sheet: subject, the name at 28, the figures as a 2 × 2 grid at compact (a row of four from medium), each an underlined figure over its label, then `Latest` and `Began` as underlined 18 px headlines. At 390 × 844 all of it and `Follow` fit; at 360 × 640 it reaches `Latest`'s headline |
| A record's first screen on a phone; what is pinned | The 48 px bar, then the headline at 64 px (8% of 844), whose it is, the count, `Summary`. Pinned: Today and Search 56 px; record and story 48 px. `Ask about this story` and `Share` are one row at the end of the page, not pinned |
| A professional reading, present and absent | Present: one tinted, named block with one capsule that opens it in place. Absent: nothing (§9) |
| What says "tap", and what a tap will do | A sheet opens a page · an underline is a link · a capsule acts in place (§7) |
| What separates sections; the kinds of line | The ground between sheets; 32 px and a heading inside a page. One kind of line, solid 1 px, on controls and links only (§5) |
| A facts line that does not fit; a row that continues sideways | The line wraps; each separator belongs to the fact after it and is clipped at a line start, so none is stranded. The chip row is one line that scrolls; the filter control stays fixed at its end, opaque, and opens every option in a panel, so no swipe is needed |
| Loading, empty, error, not counted yet | Loading: sheets of an item's size holding bars in the ground's tone, still, with a hidden `Loading`. Empty: the spec's sentence as text on the ground. Error: the sentence and a filled capsule `Try again`. Not counted: `—` in the figure's place, `Not counted yet` under its label, no underline |
| One whole screen in Urdu, mirrored | `dir="rtl"`: the rail, the position numbers, the back arrow and every chevron swap sides; Nastaliq at 16 px or more, line height 1.8; Latin names, digits and `[n]` isolated |
| Dark as its own design | A dim slate, lighter sheets with no shadow, a mauve accent with a dark label (§11) |

## 14. Tokens

```css
:root {
  /* colour: one job each (§2) */
  --ground: #D5DDE5;  --sheet: #FFFFFF;  --tint: #F3E3EE;
  --ink: #15202B;     --ink-soft: #4A5663;
  --accent: #93206C;  --on-accent: #FFFFFF;
  --edge: #667280;    --focus: #15202B;
  --press: rgb(21 32 43 / 0.06);
  --scrim: rgb(21 32 43 / 0.5);
  --shadow-sheet: 0 1px 2px rgb(21 32 43 / 0.16);

  /* type: one stack a voice; a face downloads only when a glyph needs it */
  --font-head: "Literata", "Noto Serif Devanagari", "Noto Serif Kannada", "Noto Serif Bengali", "Noto Serif Gujarati",
    "Noto Serif Gurmukhi", "Noto Serif Malayalam", "Noto Serif Oriya", "Noto Serif Tamil", "Noto Serif Telugu",
    "Noto Nastaliq Urdu", serif;
  --font-text: "Noto Sans", "Noto Sans Kannada", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi",
    "Noto Sans Malayalam", "Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Nastaliq Urdu", sans-serif;
  --size-1: 12px; --size-2: 14px; --size-3: 16px; --size-4: 18px; --size-5: 22px; --size-6: 28px; --size-7: 36px;
  --size-label: var(--size-1);  --size-facts: var(--size-2);  --size-body: var(--size-3);
  --weight-text: 400;  --weight-strong: 600;
  --leading-head: 1.25;  --leading-text: 1.5;
  --underline-offset: 3px;

  /* space, shape, line */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px; --space-7: 48px;
  --radius-sheet: 12px;  --radius-inset: 8px;  --radius-control: 999px;
  --line: 1px;  --focus-width: 2px;  --focus-offset: 2px;
  --target: 44px;  --column: 720px;
  --bar-bottom: 56px;  --bar-record: 48px;  --bar-top: 64px;  --rail: 88px;

  /* motion */
  --open: 200ms;  --close: 160ms;  --ease-out: cubic-bezier(0.2, 0, 0, 1);
}

[data-theme="dark"] {
  --ground: #1A212A;  --sheet: #323E4C;  --tint: #5A4263;
  --ink: #E8EDF2;     --ink-soft: #BCC5CF;
  --accent: #EBB4DC;  --on-accent: #2B0F24;
  --edge: #9DA9B6;    --focus: #E8EDF2;
  --press: rgb(232 237 242 / 0.06);
  --scrim: rgb(0 0 0 / 0.6);
  --shadow-sheet: none;
}

/* per script: sizes and line heights are set here, never inherited from Latin */
:lang(hi), :lang(mr), :lang(kn), :lang(ta), :lang(te), :lang(bn), :lang(as), :lang(gu), :lang(pa), :lang(ml), :lang(or) {
  --leading-head: 1.6;  --leading-text: 1.6;  --size-label: var(--size-2);  --underline-offset: 0.3em;
}
:lang(ur) {
  --leading-head: 1.8;  --leading-text: 1.8;  --underline-offset: 0.5em;
  --size-label: var(--size-3);  --size-facts: var(--size-3);  --size-body: var(--size-4);
}
@media (prefers-reduced-motion: reduce) { :root { --open: 0ms; --close: 0ms; } }
```

## 15. Risks

| Risk | What would show it in testing |
|---|---|
| **The sheet's edge is too faint.** 1.37:1 in light and 1.49:1 in dark are far under 3:1, and a cheap LCD in daylight flattens them further | The cold read: fewer than three of four say, sure, that a sheet can be opened. A greyscale shot of Today at reduced brightness in which the sheets cannot be counted |
| **The surface idea fails at both ends.** At 390, fifteen or more sheets on Today read as the cards the audit removed; at 1440, one 720 px column on bare ground reads as unfinished | `things competing for attention` by eye on Today at 390 is not below the baseline's 14–17; the design review of the 1440 shots calls the page empty or a dialog |
| **The download.** A Hindi reader fetches 301.8 KB of type and an Urdu reader 314.4 KB, more than twice a sans-only set, on the phone with the least to spare | T-059 on the reference phone: the time until the first headline is in its final face, and the layout shift when the serif arrives. The fallback is known: drop the serif in the Indian scripts, saving 127.3 KB in Hindi |
| **The underline as the link's sign** may touch marks below the base in Devanagari and Kannada and cut the sloping strokes of Nastaliq | The Hindi, Kannada and Urdu shots at 390 and at 200% text: any underline touching a glyph fails accessibility 9. Fewer than three of four cold readers call an underlined headline a link |
| **Plum read as a party's colour**, most likely its pale dark-theme form: one regional party's colour is a bright pink | The cold read asks what the colour means: any reviewer naming a party, in either theme. Then the hue moves; nothing else in the system depends on it |
