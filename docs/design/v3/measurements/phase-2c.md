# T-082 phase 2c: measurements of the nine partly built components in direction D

> Copied into the repo on 2026-12-12 from the phase's working notes: the measurements before the work
> (`measure.md`) and the three coders' hand-overs (part one, part two with the comparison boards, the fix round
> that applied the board picks). Figures are restated, not measured again here. Scripts, raw `*.json` and screenshots
> are kept outside the repo. "Before" is the frozen copy of D taken before phase 2c; "after" is D as each round left
> it; where two rounds measured the same figure, the later one is given.

## Method

**Before.** A frozen copy of `docs/design/v3/directions/d/` (d-before), served by `python3 -m http.server`, Chromium
through Playwright (gstack) with `--use-angle=swiftshader`, device scale factor 2, `domcontentloaded` and
`document.fonts.ready`. Themes `?theme=dark|light`; languages `?lang=en|hi|kn|ur` (Urdu right to left); widths 320,
390, 768 and 1440. Text at 200% is `html { font-size: 200% }` (the type is rem-based; checked). Photographs are
hot-linked from outlet hosts, so every image request was answered from a local 1200 × 675 JPEG, or held back 2.5 s,
or refused, so that each run repeats. Rules used: a target 44 × 44; 8 px between separate targets; a focus ring at
3:1 and not clipped; text 4.5:1 (3:1 from 24 px); the mono floor 11 px; state never by hue alone; reflow at 320 px and
at 200% text; logical properties.

**After.** The same browser and settings on the live `d/` after each round (part one on port 8778; the fix round's
"before" was HEAD 1716fa5 served on 8779 and its "after" the working tree on 8778). Text over a photograph: ink over
the real pixels with the text hidden, every pixel under the text's box, reported as least / 5th percentile / median,
and the share of pixels under 4.5; "flat" means least = 5th percentile = median, no picture pixel under the box.
Forced colours were emulated in both page themes. `node docs/design/v3/tokens-check.mjs` after every round: drift 0,
unclaimed 0, failing ratios 0, exit 0 (part one: 304 tokens, 260 custom properties claimed).

## Failures at a glance

| # | component | before | after |
|---|---|---|---|
| 1 | rows | story rows' links 0 px apart (608 pairs); the story rail's links 0 px at 1440 (80 pairs) | unchanged by ruling: README decision 19 (rows of a list abut, each at least 44, one target a row) |
| 2 | links | focus ring clipped: 4 px of the ring and 5 px of the halo on the span counts at every width; the rail 4 px at 1440 | 0 clipped |
| 3 | links | 25 of 25 report links leave the site, nothing said; the 1 inline link 1.00:1 with no underline | said once before the list in 4 languages; 0 inline links without an underline |
| 4 | Follow | the filled form identical on and off but for the word; the outlined form's face 1.36:1 when on | the word is the state; outlined everywhere |
| 5 | Follow | width +19.8 px (en) to +62.3 px (ur) when pressed | 0.00 px across five states |
| 6 | photograph | a failure moved the headline 144 px and kept the credit | the credit goes; the move stands by ruling |
| 7 | photograph | `alt` and the record's caption said the credit twice | said once |
| 8 | Who reported it | 200% text at 320: a row +60 px, the sheet +44 px sideways (Kannada at 390 +22) | 0 and 0 |
| 9 | sheet | a press on the scrim closed 0 of 28; the edge `hair` 1.68 dark / 2.20 light against the scrimmed page | closes every run; the edge `ink-3` 6.07 / 3.44 |
| 10 | field | the error had no `aria-invalid` and no `aria-describedby`, and a 2 px ink edge | both present; the edge the hairline |
| 11 | photograph | the credit and "1 of n" over the picture on the phone cover and in the pane | on flat ground |

## 1. Sweep

Before (`m1`, 164 loads: 2 themes × en, hi, kn, ur × 6 pages × 320, 390, 768, 1440): 0 console or page errors, 0 px
sideways scroll everywhere; sideways overflow only inside Who reported it at 200% text (§12).

After part one: the same 164 loads, 0 errors, 0 px sideways; 176 more targeted loads, 0 errors, 0 sideways. A pixel
diff against d-before: Today at 390 dark 0 px changed; Today at 1440 light 340 px (the way on's underline offset
only); the record, the sequence and the top bar change as ruled; the story page grows 32 px (the timeline's state
lines, R1 1C) and search 55 px (quiet lines leave the facts, R1 1A). Nothing else moved.

After the fix round: none on `components-2c`, Today, story, record and search × 320, 390, 768, 1440 × dark and light
(40 loads): no console or page error, no sideways scroll.

## 2. State lines

| figure | before | after |
|---|---|---|
| size, weight | 15 px rows and the story's head, 16 px empty and error, 13 px the timeline (`.tl-e`); Anek 600; no mono | the timeline 600 · 15 px · ink (Urdu 400 · 16 px), as the story's head; the ring hidden there, the node is the ring |
| contrast | ink 16.63 dark / 16.30 light (Today, record, search); ink-2 8.37 / 6.85 in the story's `.st-dev` and `.tl-e` | ink 16.63 / 16.30 everywhere |
| ring (one source) | 10 × 10 px, 1.5 px `currentColor`, no fill; its contrast that of its text | `component.state.ring` (10) |
| told apart | words always; "Test content, not news" and "Provisional grouping" have no shape; a greyscale screenshot of the story loses nothing | the same |
| lines | 1 line at every width and language, Kannada and Urdu at 320 included; 0 px overflow | the same |
| two in one block | the story's head with provisional and test: stacked 12 px apart; a row with test and one source: 134 px apart, never adjacent | the same |
| quiet in search | inside the facts line, as its second item | apart: 2 of 5 stories carry `p.state` (600 ink; Urdu 400) under facts holding only `{d} developments`; the 3 moving keep `· Latest {time}` |
| moving, corrected | not drawn | moving is the fact `Latest {time}`; corrected drawn as its template only (no correction in D's data) |

## 3. Report row

`record.html .reps > li`, dark in every language and width, light in English.

| figure | before | after |
|---|---|---|
| row height | 94 to 162 px at 320 and 390, 73.2 to 102 at 768, 73.2 to 124.4 at 1440 (en); Urdu 98.2 to 203.8 at 320 | unchanged |
| headline target (`a.t`, padded 10 px, margin −10 px) | 228 × 64.8 (320), 298 × 64.8 (390), 676 × 44 (768), 419 × 44 (1440) at least; Kannada 227 × 46.4 at 320 | unchanged |
| gap to the next row's target | 29.2 px at least | unchanged |
| time gutter | 3.25 rem: 47 px en, 53 hi and kn, 56 ur; at 200% text 86 / 98 / 104 px, 27 to 33% of a 320 screen, the headline 176 px | unchanged |
| lines | the outlet 1 line at 320 and 390 (3 and 2 at 200% text); the headline 4 lines at 320, 3 at 390, 11 and 8 at 200% text | unchanged |
| outlet | `ink-2` 8.37 / 6.85, with `[n]` in mono | `ink` 16.63 / 16.30; `[n]` 0 |
| time | `ink-3` 5.83 / 5.27 | unchanged |
| focus ring | on `a.t` | on the row, with its halo, 16.63 / 16.30; 0 clipped at 320, 390, 1440 × 4 languages × 2 themes |
| hover, press | none | the headline underlined 1 px, 3.2 px offset (0.2em at 16 px), `currentColor`; 6% ink over the row |
| leaving the site | 25 of 25 links external; no `target`, `rel`, icon or hint | no per-link mark; a sentence before the list in 4 languages; 25 of 25 (Kannada 32 of 32) same tab |

## 4. Follow

`[data-follow]` on story, record and the sequence (62 runs: click, click again, Enter, Space).

| figure | before | after |
|---|---|---|
| target | 84.5 to 157.6 wide × 44 (en story 132 × 44) | at least 44 high (widths: Follow width) |
| gap | 8 px to Share on a record at 320 | unchanged |
| filled form (story) | on and off identical but for the word (face against ground 1.00) | gone: outlined everywhere |
| outlined, on | an 11% ink flood, face against ground 1.36; edge 13.21; text 9.69 dark / 12.23 light | the word is the state; word and edge `ink` on `ground` 16.63 / 16.30 |
| ARIA | none; the name flips Follow / Following | busy `aria-busy` + `aria-disabled` (focus stays); Following `aria-haspopup="dialog"`, `aria-expanded="false"`; the name `Follow {story}`; Enter and a click both work |
| announcement | the toast "Following" for 5 s on; nothing off | the toast "Following" on a follow, none on an unfollow, and a standing one cleared |
| busy | static markup only, never reached | `Following…`, `Unfollowing…` in the same box |

## 5. Follow width

Before: pressing changed the width by +19.8 px (en record, 84.5 to 104.3), +55.3 (hi), +53 (kn), +62.3 (ur, 95.3 to
157.6); 0 px overflow, no wrap at 320. After: 0.00 px across all five states (Follow, Following…, Following,
Unfollowing…, Follow) on story, record and sequence, at 320, 390 and 1440 dark and 390 light, in en, hi, kn and ur.
Widths: en 129.6, hi 160.8, kn 204.0, ur 167.1 px. The sweeps after part one and the fix round found 0 px
sideways scroll on these pages at 320.

## 6. Following panel

On D's pages, story, record and Today × 390, 768, 1440 × en and ur: 18 of 18 runs pass, after part two and again
after the fix round. Under 600 the modal sheet; from 600 the anchored panel inside the screen, 8 px under its control;
focus lands on the switch; Space turns it; Escape closes with focus back on Following; the setting is kept on reopen;
Tab out closes the anchored form and stays trapped in the modal one; a press outside closes it; Unfollow goes busy,
then Follow. The anchored panel's edge, `ink-3` against the page, 5.83 dark / 5.27 light. At 200% text at 320 the
page stays 320 wide; the first-follow ask's two answers fit to one column.

## 7. Links

| figure | before | after |
|---|---|---|
| targets | `a.open` 216 × 44, `.more-link` 192.9 × 44, `a.t` 224 × 44, `a.sp-i` 72 × 44, `button.sp-i` 46.3 × 44, `a.dest` 44 × 44, `button.linkish` 63.3 × 44 | unchanged |
| colour against its ground | ink 16.63 / 16.30; footer and count links ink-2 8.37 / 6.85 | unchanged |
| colour against the text round it | 1.00 for every kind | unchanged; the underline tells a link in a line |
| underlines | 4 offsets (0.25, 0.2, 0.22, 0.18em), 2 colours | every underline at rest 1 px, 0.20em, `ink-3` (8F8B84 / 67645E): `.more-link`, `.linkish`, `.figure .fu`, `.sp-u`; `currentColor` on hover; every hover gated to a fine pointer |
| inline link | 1 (`a.open` in `article.sp`, 1.00:1, no underline) | 0 on Today, record, story and search at 390 and 1440; the prose rule in place |
| ring clipped | `.sp-i`: 4 px of the ring and 5 px of the halo at 320, 390, 768, 1440 (64 rings in the sweep); `.rail a` 4 px at 1440 (8) | 0 at 320, 390, 768, 1440, en, kn, ur, both themes (24 runs); the sweep 0 for both |
| `:visited` | 0 rules | 0 rules |

## 8. Icon and word controls

Before: no icon-only button in 164 loads. Every icon sits beside a word: `button.tb` Share 82.1 × 44, `a.tb` Back
65.2 × 44, `.mast-menu` 69 × 44 (Kannada at 320); `button.btn` with an icon 84.5 × 44, Close 104 × 44; `a.wm` 151.7
× 44; `.dest` with its icon (Menu) 54.7 × 44. Gaps 8 px at least. Icons 20 px (16 on `.dest`), stroke 1.75, `aria-hidden`,
ink 16.63:1 (ink-2 8.37). After: `.tb`'s gap 6 → 8 px and padding 10 → 8 px (`primitive.space.2`), the top bar's side
padding 10 → 12 px; the icons stay on the gutter (20 px), each control is 2 px narrower, and Kannada and Urdu at 320
wrap to two lines exactly as before.

## 9. Lens bar and chips

Unchanged in phase 2c. The bar: `role="radiogroup"` named "Lens", `role="radio"` segments, one in the tab order;
the arrow toward the end moves and chooses, Home returns to the first, ArrowLeft goes forward in Urdu; segments 112 ×
46 (80 × 46 under 375 px, so three fit at 320: the bar 289.2 / 295 px), 0 px apart (one composite control); no
compact form at 320 to 1440 in four languages; the ring 2 px ink inside the segment, 15.6:1, not clipped. Names on
the glass (pixel median behind the label): dark 390 resting 10.8, chosen 14.2; light 390 resting 8.8, chosen 17.3.
Chips (`aria-pressed`): 44 high, 50.5 wide ("All") at least, 8 px apart; edge `ink-3` 5.83 / 5.27, pressed 2 px ink
13.21; "{n} more" 65.6 × 44. Destinations (`aria-current`): 44 × 44 at least, 8 px apart. No `role="tab"`,
`tablist` or `tabpanel` anywhere.

## 10. Fields

Before: one input in D, the search field (search.md); its error form drew a 2 px ink edge (16.63 / 16.30) and a
`p.state[role=alert]` under it, with no `aria-invalid`, no `aria-describedby` and no icon.

After part one: the 2 px edge rule deleted; the edge stays 1 px `ink-3`, 5.33 dark / 5.65 light against its face;
`aria-invalid="true"` and `aria-describedby` point at the `p[role=alert]` directly after the field.

After part two and the fix round, on `components-2c` (text field, select): the field's edge against its fill 5.33
/ 5.65, against the surface round it 5.01 / 5.27 at the least; text on the page, least of 461 elements, 5.83 dark /
5.27 light. At 200% text at 320 the page stays 320 wide (the only rows wider than their cell are `.ch` rows inside the
drawn 390 and 1440 frames, which scroll in their own frame by design).

## 11. Switch and choice rows

Control edges against what lies round them (3:1 required), dark / light, after the fix round:

| edge | dark | light |
|---|---|---|
| switch off: the track's edge | 5.01 | 4.67 |
| switch off: the knob | 7.19 | 6.07 |
| switch on: the track | 16.63 | 16.30 |
| switch on: the knob against the track | 16.63 | 16.30 |
| a chosen row's 2 px edge | 14.28 | 16.30 |
| the board's native box or radio, off (pixel max; the losing form) | 5.36 | 4.06 |

Targets: 240 controls on `components-2c` (369 with the boards' losing forms), 0 under 44 px at every width in both
themes. Focus: 0 clipped and 0 missing rings, the sheets' titles included. Reduced motion: the switch's transitions
0 s, `--sheet-shift` 0 px, `--t-press` 0 ms. A run of chosen rows (multiple, dark, 1440): two adjacent rows share one
edge (the first its head and sides, the second its foot and sides, no hairline between); three adjacent: head /
sides only / foot; the same right to left (Urdu).

## 12. Task sheet and centred modal

| figure | before | after |
|---|---|---|
| modal | `:modal` true 28 of 28; named by its `h2` 28 of 28 | unchanged |
| focus on open | Close, 28 of 28 | Close where the sheet has it; in a task sheet with a dismissing action, its title with a 2 px ring and no Close in the head |
| trap | 0 escapes to the page; Tab wraps through the dialog and the browser | Tab stays in the sheet (12 presses; it passes only through the browser's own chrome, as a native modal does) |
| Escape | closes 28 of 28, focus back on the opener 28 of 28 | unchanged |
| a press on the scrim | closes 0 of 28 | closes in every run (Who reported it at 320, 390, 1440; Menu at 320, 390; both themes); a press inside stays open; focus back on the opener |
| the sheet's edge against the scrimmed page | `hair` over `raised-2`, 1.68 dark / 2.20 light (computed) | `ink-3` 6.07 / 3.44 (rendered; token check 6.07 / 3.45); against the sheet's face 5.01 / 5.90 |
| scrim | dark black at 66%, 1.04:1 against the dark ground; light ink at 40%, 2.53:1 | light ink at 20% (at most 25%) |
| fade | opacity 0 → 1 over 320 ms with the slide | under 1024: opacity 1 at 40 ms into the slide (Menu mid-slide, transform 312 to 336 px); from 1024: an opacity fade, no transform |
| size | Menu 282 / 352 / 520 × 355; Who reported it 282 / 352 / 520 × 716 (320 / 390 / 768 and 1440); corners 16 px | at 390 the foot sheet's bottom at 844, top corners 16, bottom 0, 352 wide (19 px a side, Chromium's `dialog:modal` margin); from 1024 centred: 520 × 416 at x 460, y 242 in 1440 × 900 and at x 252, y 176 in 1024 × 768, 16 px on all four corners |
| Who reported it at 200% text | a row +60 / +39 / +92 / +65 px (en, hi, kn, ur at 320), the sheet +44 / 23 / 76 / 49 px sideways; Kannada at 390 +22 / +6 | 0 and 0 in every case, both themes; the count goes under the name (en at 320: 22 of 27 rows) |
| two closes | Close and Not now (or Cancel) in the same task sheet | no sheet on the page has two closes |

## 13. Photograph and masks

| figure | before | after |
|---|---|---|
| cover box | 320 × 248, 390 × 248, 768 × 248, 880 × 540 at 1440; the file 1200 × 675 | unchanged |
| record box | 320 × 240, 390 × 240, 768 × 240, 542.8 × 482.1 at 1440 (ur 542.8 × 576.8); the file 1200 × 800 | unchanged |
| crop | 57% of a 16:9 picture's height at 390 × 248; 91.7% of its width at 1440; a 3:2 record picture 75% of its width at 1440 (ur 62.7%) | unchanged |
| `alt` | on every image: "Photograph: {outlet}", the credit, not a description | unchanged |
| said once | the record said it twice (`alt` and caption) | once on cover and record at every width, en and ur, both themes (the tree holds only the `img`) |
| while loading | the box reserved and transparent: the ground shows, no tone, no blur; layout shift 0 | unchanged |
| fade | none | none |
| failure | the cover's headline up 144 px at 390 (304.9 → 160.9), 0 at 1440; the record 303 px shorter at 390; the cover kept printing its credit | the credit removed (0 left); the failed form equals the never-photographed form exactly (headline top 160.9 at 390, 158.9 at 1440, both themes); "1 of n" stays |

The light cover board (part two; one photograph; ink with the text hidden, least / 5th percentile / median, share
under 4.5):

| form | frame | headline | credit | "1 of n" |
|---|---|---|---|---|
| 1, light-only masks | 390 | 6.61 / 8.84 / 16.3 · 0% | 1.08 / 1.47 / 2.10 · 87% | 1.00 / 1.07 / 1.39 · 100% |
| 1 | 1440 | 3.60 / 4.87 / 16.3 · 1.9% | 6.85 · 0% | 6.85 · 0% |
| 2, a light filter | 390 | 15.28 / 15.73 / 16.3 · 0% | 5.28 / 5.52 / 5.92 · 0% | 5.27 / 5.32 / 5.65 · 0% |
| 2 | 1440 | 11.34 / 13.42 / 16.3 · 0% | 6.85 · 0% | 6.85 · 0% |
| 3, as is (picked) | 390 | 15.32 / 15.73 / 16.3 · 0% | 5.39 / 5.60 / 5.97 · 0% | 5.37 / 5.42 / 5.70 · 0% |
| 3 | 1440 | 11.81 / 13.72 / 16.3 · 0% | 6.85 · 0% | 6.85 · 0% |
| dark, for reference | 390 | 15.95 / 16.53 / 16.63 · 0% | 6.68 / 7.16 / 8.06 · 0% | 8.16 / 8.16 / 8.27 · 0% |
| dark | 1440 | 12.09 / 14.69 / 16.63 · 0% | 8.37 · 0% | 8.37 · 0% |

At 1440 the credit and "1 of n" sit on the ground, not on the picture. Form 1 fails at 390 (its mask holds the
picture solid to 70%) and at 1440 (no side dissolve, so the headline's start crosses the picture). n = 1: a brighter
photograph moves every figure. The masks after the fix round are in §15.

## 14. Forced colours

Before: the only `@media (forced-colors)` block was the lens bar's; under it the chosen row's edge (a `box-shadow`)
and the switch's knob and fill were dropped, so a chosen row was weight alone (none in Urdu) and on and off differed
only by the word. After the fix round (emulated, both page themes): an off switch a transparent track with a
CanvasText edge and knob; an on switch a Highlight track and edge with a HighlightText knob; a chosen row, single and
multiple, Highlight with HighlightText, an unchosen one transparent; the multiple's check visible in HighlightText.

## 15. Fix round

The board picks (rulings B1 to B8) applied on HEAD 1716fa5.

- **The phone and pane masks** (B5): the phone mask transparent by 76% (190 of 248 px, where the credit's line
  starts), the pane's by 79% (222 of 280); the desktop masks unchanged. Over the picture, before → after:

| frame | credit | "1 of n" | headline |
|---|---|---|---|
| phone cover 390, light | 5.39 / 5.60 / 5.97 · 0% → 6.85 flat | 5.37 / 5.42 / 5.70 · 0% → 6.85 flat | 15.32 least → 16.30 flat |
| phone cover 390, dark | 6.68 / 7.16 / 8.06 · 0% → 8.37 flat | 8.16 / 8.16 / 8.27 · 0% → 8.37 flat | 15.95 least → 16.63 flat |
| search pane, light | 5.60 / 5.81 / 6.20 · 0% → 6.85 flat | 5.59 / 5.64 / 6.01 · 0% → 6.85 flat | 15.59 least → 16.30 flat |
| search pane, dark | 7.09 / 7.48 / 8.16 · 0% → 8.37 flat | 8.22 / 8.27 / 8.28 · 0% → 8.37 flat | 16.18 least → 16.63 flat |

- **Busy keeps its fill** (B6): a busy main action is `ink-2` with `ground` words, the pressed pair, 8.37 dark /
  6.85 light; a busy outlined button keeps its `ink` edge and words.
- **One close** (B6): no sheet on the page has two closes (§12).
- **The switch's word** leading moved from 1 to the control leading; forced colours as §14.
- **Strings** (B7): the web has no translated interface strings, so the 34 strings of the page and the 11 phase 2c
  strings in D's `DS` fall back to English in every language; in a right-to-left page an English fallback is
  isolated (LRI … PDI).
- The page after the round: 240 controls, 0 under 44 px; 0 clipped rings; 461 text elements, least 5.83 dark / 5.27
  light; the Following panel 18 of 18 runs.
