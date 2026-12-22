# Direction A · Light through glass

T-085, D-42. This file is also the Handoff. Last updated 2026-12-22.

**State:** a clickable prototype on real data, phone and desktop, dark (lead) and light. The builder stopped because its
context was compacted once, as the brief asks. The defects under "What is unfinished" are known and **not fixed**.

## Open it

Serve the repository root (`python3 -m http.server 8921 --bind 127.0.0.1`), then open:

| What | Link |
|---|---|
| Stories, dark | http://127.0.0.1:8921/docs/design/v4/directions/a/ |
| Stories, light | http://127.0.0.1:8921/docs/design/v4/directions/a/?theme=light |
| Stories led by Hindi | http://127.0.0.1:8921/docs/design/v4/directions/a/?lang=hi |
| Long story (877 developments) | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/russia-ukraine-war-39b035 |
| Quieter story | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/supreme-court-bench-split-over-chief-election-co-8e8979 |
| Short story | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67 |
| One outlet, in Kannada | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/gokak-taluk-kannada-literature-conference-on-dec-382132 |

Fonts come from Google Fonts and photographs from the publishers' own servers, so it needs a network connection.

## The idea in three sentences

Every story is a pane of coloured glass, and its colour is its subject. How brightly the glass is lit is how many outlets
report the story, always with the number printed on it. Opening a story takes you into a room lit by that colour and by its
photograph, where the reports are laid out in time and the light dims on days with fewer reports.

## What carries meaning

| Seen | Means | Also said in words by |
|---|---|---|
| Hue | the story's subject (eight) | the subject's name |
| Lit, half-lit or unlit glass | 10 or more outlets, 3 to 9, 1 or 2 | "21 outlets" |
| Brightness of the room | how many reports the day being read has (three steps: 1, .8, .58) | "20 reports" beside the date |
| Sheet edges under "n more reports" | reports not shown yet | the number |
| Bars on the day ruler | reports per day | the date and count while scrubbing |

The colours cast into the room come from the photograph itself (a small blurred copy, scaled up). They are atmosphere and
carry no meaning.

## Palette

All values are OKLCH (lightness, chroma, hue) and live in `css/tokens.css`. *Lit* is where light enters, *mid* is the body of the
glass, *far* is the thick corner, *deep* is the same glass unlit, *dim* is the half-lit body.

| Subject | lit | mid | far | deep | dim | hue |
|---|---|---|---|---|---|---|
| Politics, rani pink | .87 .095 4 | .73 .195 4 | .63 .225 10 | .33 .115 2 | .47 .175 5 | 4 |
| Civic & Safety, tangerine | .92 .085 66 | .79 .155 54 | .70 .175 46 | .36 .085 46 | .51 .135 46 | 50 |
| Business & Markets, haldi yellow | .96 .09 98 | .87 .16 92 | .77 .155 82 | .37 .072 84 | .52 .108 82 | 90 |
| Sports, parrot green | .94 .11 138 | .82 .18 146 | .70 .17 152 | .33 .08 152 | .47 .125 150 | 150 |
| Health, sea glass | .94 .06 184 | .82 .12 188 | .71 .12 194 | .34 .062 194 | .47 .085 193 | 190 |
| Education, sky | .93 .055 228 | .79 .125 232 | .69 .145 238 | .34 .078 238 | .47 .11 238 | 234 |
| Technology, ultramarine | .85 .08 262 | .70 .165 265 | .61 .205 267 | .31 .13 266 | .45 .185 266 | 266 |
| Entertainment, jamun violet | .88 .085 312 | .73 .175 312 | .64 .215 314 | .32 .12 310 | .46 .175 311 | 312 |

| Role | Dark | Light |
|---|---|---|
| Ground | `.155 .034 h` | `.95 .045 h` |
| Text / secondary text | `.975 .008 h` / `.83 .03 h` | `.20 .045 h` / `.40 .055 h` |
| Hue used as text | `.84 .13 h` | `.42 .13 h` |
| Text on lit glass / secondary | `.17 .035 h` / `.27 .05 h` | the same |
| Text on half-lit glass / secondary | `.985 .008 h` / `.91 .035 h` | the same |

### Contrast calculated from the tokens

Opaque colours only. In each cell the first figure is main text and the second is secondary text; the last two columns add
hue-as-text. Below 4.5 is in bold.

| Subject | On lit glass, mid | On lit glass, far corner | On half-lit glass | On the dark ground | On the light ground |
|---|---|---|---|---|---|
| Politics | 7.1 / 5.6 | 4.9 / **3.9** | 7.2 / 5.7 | 18.2 / 11.5 / 10.7 | 15.2 / 7.9 / 7.5 |
| Civic & Safety | 9.3 / 7.4 | 6.8 / 5.4 | 5.8 / 4.6 | 18.2 / 11.5 / 11.0 | 15.3 / 7.9 / 7.4 |
| Business & Markets | 12.9 / 10.2 | 9.1 / 7.2 | 5.3 / **4.3** | 18.2 / 11.6 / 11.9 | 15.7 / 8.0 / 7.3 |
| Sports | 11.6 / 9.0 | 7.6 / 5.9 | 6.2 / 5.0 | 18.1 / 11.6 / 12.5 | 15.7 / 7.9 / 6.9 |
| Health | 11.4 / 8.9 | 7.7 / 6.0 | 6.2 / 5.0 | 18.1 / 11.6 / 12.5 | 15.6 / 7.9 / 6.4 |
| Education | 10.1 / 7.9 | 7.0 / 5.5 | 6.4 / 5.1 | 18.2 / 11.6 / 12.0 | 15.6 / 7.9 / 6.8 |
| Technology | 7.0 / 5.5 | 4.8 / **3.8** | 7.5 / 6.0 | 18.2 / 11.6 / 11.4 | 15.5 / 7.9 / 7.4 |
| Entertainment | 7.5 / 6.0 | 5.2 / **4.1** | 7.5 / 5.9 | 18.2 / 11.5 / 11.4 | 15.5 / 8.0 / 7.7 |

### Contrast measured on the rendered pages

Glass over a photograph cannot be judged from tokens, so the text was hidden and the pixels behind each line were read.
Five screens (list, long story, Kannada story, short story, open report), each at two scroll positions, in headless Chromium.
A line fails when its worst 5% of pixels fall under 4.5, or under 3 for large text.

| Size and theme | Lines read | Lines failing |
|---|---|---|
| Phone 390, dark | 231 | 14 |
| Phone 390, light | 231 | 3 |
| Desktop 1440, dark | 800 | 74 |
| Desktop 1440, light | 800 | **102** |

**So the direction does not meet AA yet.** The desktop shelf is on screen in every desktop frame, so its failures are counted
several times. Some failures are lines passing under a scroll edge, which fades them on purpose. The real ones are listed below.

## The glass recipe

- **Edge:** a 1 px ring that is bright at the top left, almost gone in the middle and brighter again at the far corner, plus
  inset shadows for a 5 px inner band and a darker foot.
- **Body of a plain pane:** *lit* from the top left, *mid*, and *far* in the opposite corner. No blur, so a list of them costs little.
- **Lit slab over a photograph:** hue at 40%, 74% and 86% from top to bottom over
  `blur(20px) saturate(2.4) contrast(.5) brightness(1.5)`. The contrast and brightness pair lifts dark photographs, which is what
  keeps coloured glass from turning muddy.
- **Half-lit slab:** *dim* at 36% to 74% over `blur(20px) saturate(2.2) brightness(.62)`.
- **Chrome (dock, toolbar, shelf):** dark `blur(22px) saturate(1.9) brightness(.62)` under `oklch(.20 .03 h / .50)`; light
  `blur(22px) saturate(2.2) contrast(.5) brightness(1.62)` under `oklch(.985 .012 h / .66)`.
- **Report sheet:** `blur(34px) saturate(1.9) brightness(.5)`; light `blur(34px) saturate(1.8) brightness(1.14)`.
- **Bent rim:** the dock's parts and the desktop toolbar bend what is behind their edge with an SVG displacement map (bezel 22,
  scale 64, blur 9). Chromium only; other browsers get the plain chrome.
- **Fallbacks written:** no `backdrop-filter` support, `prefers-reduced-transparency`, `prefers-contrast: more`, and a "solid
  glass" setting. The solid forms have not been looked at.
- **Cost:** kept down by painting the room as an 80 × 120 px gradient scaled up and by filling day sections only as they come near.
  **Scroll smoothness has not been measured.**

## Motion

`--smooth` is a critically damped spring (response .42). `--flick` has damping .8 (response .4) and is used where something is
thrown. `--snap` is `cubic-bezier(.23,1,.32,1)`.

| Moment | Duration and curve | With reduced motion |
|---|---|---|
| First load: the lights come up behind the panes, once | .9 s, 70 ms apart | already lit |
| Pane grows into its story; closing plays it backwards | 585 ms `--smooth` | 160 ms fade |
| The same, when the pane is off screen | 160 ms fade | the same |
| Report tile grows into the report | 585 ms `--smooth` | 160 ms fade |
| Desktop: shelf slides out, story moves left 424 px | 585 ms `--smooth` | instant |
| Drag the report down to close (phone) | follows the finger; returns in 520 ms `--flick` | follows the finger, returns at once |
| Dock divides into back, day ruler and follow | 520 ms; its faces crossfade in 220 ms | fade |
| Hidden reports fan out from under the last one | 520 ms `--flick`, 28 ms apart | appear in place |
| Filtering the list | 480 ms move, 320 ms arrival | instant |
| Next or previous report | 300 ms, 26 px | fade |
| Room changes hue / brightness | .9 s / .7 s | instant |
| Theme change, top to bottom like a blind | .62 s | instant |
| Press / menus from their button | 120 ms, scale .982 / 280 ms `--smooth` | no scale / fade |

## The two compositions

- **Phone:** one full-width column that changes rhythm (a tall lead, photograph panes, plain lit panes, rows). A dock under the
  thumb holds Stories, Following, Search and Settings; in a story it becomes back, day ruler and follow; in a report it becomes
  back, "Read at" the outlet, and next. The story and the report are layers over the list.
- **Desktop:** a 408 px glass shelf of stories floats over the open story's room, with the story beside it and a day ruler down the
  right edge. A report opens as a pane on the right while the shelf slides away. Esc closes, arrows change report, j and k move
  through the list.
- **Scripts:** Mona Sans for Latin, the Anek family for nine Indian scripts, Noto Nastaliq for Urdu. Choosing a reading language
  replaces a story's headline with an outlet's own headline in that language, with credit; stories without one come after a divider.

## The data

- 28 stories. 27 were read from Prism's public API on 2026-12-22 (673 developments). The Russia–Ukraine story comes from
  `docs/design/v3/screens/story/data/stories.js`, read 2026-12-20. It shows 877 of its 878 developments, because one had no report
  in that file. `read_at` in `data/index.json` is the time the files were built, not the time of reading.
- Nothing is invented: counts, headlines, statements and links are the record's. Story photographs were chosen by hand from the
  images the API lists, and each opened story credits its outlet with a link.

## References used

Mobbin, phone:
- [Weather](https://mobbin.com/screens/c56345fa-fc98-445f-9a38-3c8b44297e28): one field of colour with dim panes over it.
- [Apple Music](https://mobbin.com/screens/f090ae7c-0fc2-49a9-9b83-28a416f4c5ea): the room takes its colour from the item.
- [Open](https://mobbin.com/screens/e73eb46d-fcc4-441e-9d30-a33202b74ef1): two soft blooms on a near-black ground.
- [Particle](https://mobbin.com/screens/835a7ade-495e-4291-8dc0-050e515e9214): captions sit on the photograph's colour, count first.
- [Digg](https://mobbin.com/screens/0a3672ce-6e3b-4f56-9b11-2408d486c006): a frosted bar that names the outside source.
- [Oura](https://mobbin.com/screens/15588355-fb46-46b0-893d-f2197a1235f1): day headings that carry their own summary.

Mobbin, desktop:
- [Apple Music](https://mobbin.com/screens/c939c9b8-e195-4e43-92a6-b845d0b99243): a fixed item beside a reading column.
- [Revolut](https://mobbin.com/screens/5d6a8f30-b601-4860-a4c4-06bbe2820940): one pane per day.
- [Mercury](https://mobbin.com/screens/c6574c88-b41c-417d-acf3-3bd0fc60c6b1): a month ruler used as a scrubber.
- [Revolut Business](https://mobbin.com/screens/ba68f9d5-6855-4e18-a908-7e0732de25a3): list and detail side by side with no dimming layer.
- [YouTube Music](https://mobbin.com/screens/8a5e8785-a35d-423b-8070-a3dd065958b3): a pinned identity column.
- [Copilot](https://mobbin.com/screens/0a0469f6-8b30-4631-8f2d-1019de4caf73): tiles tinted by their own image.

21st.dev, behaviour only; no code was copied and neither code copy was spent:
- [47128](https://21st.dev/@floodesign/components/liquid-glass-tab-bar): the lens that slides under the chosen tab.
- [18015](https://21st.dev/@cult-ui/components/edge-blur): scroll edges in place of hard bars.
- [35180](https://21st.dev/@kevingirelli/components/spotlight): light that follows the pointer.
- [46731](https://21st.dev/@sajad/components/timeline-scrubber): the date ruler.
- [45363](https://21st.dev/@aloksivastava1025/components/cue-cell-to-card-calendar-expansion): a cell that grows into a card.

Skills loaded and used while building: `apple-design`, `emil-design-eng`.

## What React Native would add

- **Gestures:** swipe back from the edge with the story shrinking into its pane under the finger; pinch a story closed; drag the day
  ruler with real momentum.
- **Haptics:** a light tick as the ruler crosses a day, a firmer one on the day with most reports, a soft one when a report lands.
- **Shared elements:** the pane, its photograph and its headline as one continuous object, in place of a clip that grows.
- **Shaders:** glass that bends the photograph on every phone (Skia), light that shifts slightly with the phone's tilt, and the
  system's own glass where the platform has it.
- **Other:** a Live Activity for a followed story, using the same lit, half-lit and unlit rule.

## What is unfinished

### Defects, most serious first

1. **Light theme: secondary text is almost invisible on half-lit panes in the desktop shelf** (measured 1.0 to 2.3) and weak on
   panes whose whole body is lit (2.6 to 3.1, phone included). Cause confirmed: `[data-theme=light] [data-s]` in `css/tokens.css`
   is more specific than `.lit` and `.half` in `css/glass.css`, so `--tx-2` stays at the light theme's value. Likely fix, not tried:
   write those two rules as `:root .lit` and `:root .half`.
2. **"Before this" and "After this" in a report put Prism's headline above an outlet's name**, as if the outlet had written it
   (`around()` in `js/report.js`). Use that outlet's own headline, or drop the name. The headline is also set too large and does not
   line up with the name under it.
3. **Dark theme, small text under 4.5:** counts inside language chips (2.8), outlet name and time on report tiles (3.4 to 4.5), white
   headlines on half-lit yellow (3.7), the "Latest first / From the start" switch (4.4).
4. On an 844 px tall phone the dock covers the lead pane's line of counts (the line ends at 771 px, the dock starts at 762 px).
5. The Kohli and Rohit photograph is cropped through their heads.
6. Desktop: language chips wrap to two rows on stories with many languages and push the timeline down.
7. Desktop: a report with no statements still leaves the lower part of its pane empty.
8. While a story grows out of the shelf on desktop, the old and new headlines are briefly cut together along the moving edge.
9. A headline shows faintly behind the sticky date on the phone.
10. `settle` in `js/main.js` is unused and can go.

### Checked, and how

All in headless Chromium, by script, at 390 × 844 and 1440 × 900. No page or console errors in the screenshot runs (failed image
loads were filtered out of that log).
- Still frames in both themes: list, story opening, timelines of short, medium and 877-development stories, open reports.
- Slow-motion frames: phone list to story and back, for a pane that was off screen, so only the fade was seen; desktop list to story,
  and report open and close.
- Going back on the phone: the list returned to the same scroll position (700 px) and focus returned to the pane.
- Reduced motion: 60 ms after opening a story, only opacity was animating.
- The light report sheet once looked khaki-grey over a dark photograph. Its backing was changed and it is clean over a light
  photograph; it has not been looked at again over a dark one.

### Not checked

- Scroll smoothness, on any device. The brief asks for it to be measured.
- The phone's pane-to-story growth in motion, drag to close, scrubbing the ruler, search, follow, menus, theme change, language filter.
- Keyboard use and focus order, screen readers, 44 px targets, solid glass.
- Safari, Firefox, a real phone, and any width other than 390 and 1440.
- What a reader sees when a photograph or a data file fails to load.
- Not run: `design-taste-frontend`, `impeccable`, `ecc:liquid-glass-design`, `unslop:unslop`, 21st.dev `check`, and an
  independent critique. Screenshots came from a local Playwright script, not the `browse` skill the task names.

### What comes next

1. Fix defects 1 to 4, then measure contrast again until no line fails.
2. Measure scrolling on a mid-range Android phone and in Safari with the long story open.
3. Watch every transition at full speed and in slow motion, starting with the phone's pane-to-story growth.
4. Run the remaining skills and 21st.dev `check`, then get an independent critique.
