# Direction A · Light through glass

T-085, D-42. This file is also the Handoff. Last updated 2026-12-22, at the end of the second session.

**State:** a clickable prototype on real data, phone and desktop, dark (lead) and light. The four defects the first session left
are fixed. No line of text failed AA on the screens measured, and a story scrolled at a median of 16.7 ms a frame on an M1 Pro
(light contrast and scrolling were measured before the last edits).
The second session stopped because its context was compacted once, as its brief asks. What it did not check is listed at the end.

## Open it

Serve the repository root (`python3 -m http.server 8921 --bind 127.0.0.1`), then open:

| What | Link |
|---|---|
| Stories, dark | http://127.0.0.1:8921/docs/design/v4/directions/a/ |
| Stories, light | http://127.0.0.1:8921/docs/design/v4/directions/a/?theme=light |
| Stories led by Hindi | http://127.0.0.1:8921/docs/design/v4/directions/a/?lang=hi |
| Widely reported story (politics) | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/narendra-modi-to-visit-united-states-for-g20-sum-8b1019 |
| Business, gold glass | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85 |
| Technology | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/microsoft-cloud-service-outage-affects-indigo-ai-f3710f |
| Long story (877 developments) | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/russia-ukraine-war-39b035 |
| Short story | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67 |
| One outlet, in Kannada | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/gokak-taluk-kannada-literature-conference-on-dec-382132 |

Fonts come from Google Fonts and photographs from the publishers' own servers, so it needs a network connection.

## The idea in three sentences

Every story is a pane of coloured glass, and its colour is its subject. How brightly the glass is lit is how many outlets
report it, always with the number printed on it. Opening a story takes you into a room lit by that colour and by its
photograph, where the reports are laid out in time and the light stands where the hour you are reading is.

## What carries meaning

| Seen | Means | Also said in words by |
|---|---|---|
| Hue | the story's subject (eight) | the subject's name |
| Lit, half-lit or unlit glass, on stories and on each development | 10 or more outlets, 3 to 9, 1 or 2 | "21 outlets" |
| Where the light stands in the room | the hour being read, India time: left at midnight, high at noon, right at night | the time on each pane |
| Brightness of the room | how many reports the day being read has: 10 or more, 3 to 9, fewer (1, .8, .6) | "20 reports" beside the date |
| Space between two days | days with no report | a line that says so |
| Sheet edges under "n more reports" | reports not shown yet | the number |
| Bars on the day ruler | reports per day | the date and count while scrubbing |

The colours cast into the room come from the photograph itself (a small blurred copy, scaled up). They are atmosphere and
carry no meaning. "All" among the subject filters is neutral, because it is no subject's colour.

## Palette

All values are OKLCH (lightness, chroma, hue) and live in `css/tokens.css`. *Lit* is where light enters, *mid* is the body of the
glass, *far* is the thick corner, *deep* is the same glass unlit, *dim* is the half-lit body in dark. The hue travels through each
pane, warmer where light enters and cooler where it leaves, so a pane holds two or three neighbouring colours instead of one.

| Subject | lit | mid | far | deep | dim | hue |
|---|---|---|---|---|---|---|
| Politics | .88 .09 28 | .73 .195 6 | .67 .21 350 | .33 .12 346 | .47 .175 6 | 4 |
| Civic & Safety | .93 .10 84 | .79 .155 56 | .70 .18 40 | .35 .095 32 | .50 .135 46 | 50 |
| Business & Markets | .97 .11 110 | .87 .165 92 | .79 .16 70 | .36 .08 60 | .47 .098 76 | 90 |
| Sports | .95 .14 124 | .82 .18 146 | .72 .13 172 | .33 .065 180 | .46 .12 150 | 150 |
| Health | .95 .075 166 | .82 .12 190 | .72 .125 222 | .34 .075 232 | .47 .085 198 | 190 |
| Education | .93 .07 205 | .78 .13 234 | .69 .155 256 | .33 .11 262 | .47 .115 242 | 234 |
| Technology | .86 .085 240 | .70 .165 266 | .66 .19 290 | .31 .145 288 | .45 .19 270 | 266 |
| Entertainment | .89 .09 335 | .73 .175 314 | .66 .19 292 | .31 .145 288 | .46 .18 312 | 312 |

| Role | Dark | Light |
|---|---|---|
| Ground | `.155 .016 h` | `.95 .045 h` |
| Text / secondary text | `.975 .008 h` / `.90 .032 h` | `.20 .045 h` / `.40 .055 h` |
| Hue used as text | `.88 .11 h` | `.42 .13 h` |
| Text on lit glass / secondary | `.17 .035 h` / `.215 .045 h` | the same |
| Text on half-lit glass / secondary | `.985 .008 h` / `.945 .025 h` | the two inks of lit glass |

- **Dark ground is nearly neutral** so that yellow and orange stay gold and amber over it. A tinted ground turned them brown.
- **Half-lit in dark** is the hue turned down (*dim*). Business (`.70 .138 82`) and Civic (`.65 .155 48`) are the exceptions: they
  stay bright and carry dark ink, because yellow turned down is brown.
- **Half-lit in light** is *mid* at 50% in white with dark ink, so more coverage always means more colour: white, pastel, full.

### Contrast measured on the rendered pages

Glass over a photograph cannot be judged from tokens, so the text is hidden and the pixels behind each line are read. Nine
screens, each at three scroll positions, in headless Chromium. A line fails when its worst 5% of pixels fall under 4.5, or under 3
for large text.

| Size and theme | Lines read | Failing | Lowest ratio | First session's failures |
|---|---|---|---|---|
| Phone 390, dark | 595 | 0 | 4.90 | 14 of 231 |
| Desktop 1440, dark | 2,409 | 0 | 4.67 | 74 of 800 |
| Phone 390, light | 582 | 0 | 5.24 | 3 of 231 |
| Desktop 1440, light | 2,413 | 0 | 4.72 | 102 of 800 |

- The dark rows were measured after the last edits. **The light rows were measured just before the last batch** (interaction and
  keyboard fixes) and were not repeated.
- On the phone, lines passing under the top or bottom edge fade on purpose. They were counted apart and not judged: 54 in dark,
  81 in light.
- The first session's method also counted clipped lines, so its figures are not strictly comparable.

## The glass recipe

- **Edge:** a 1 px ring that is bright at the top left, almost gone in the middle and brighter again at the far corner, plus
  inset shadows for a 5 px inner band and a darker foot.
- **Body of a plain pane:** *lit* from the top left, *mid*, and *far* in the opposite corner. No blur, so a list of them costs little.
- **Lit slab over a photograph:** *lit* 40%, *mid* 74%, *far* 86% from top to bottom over
  `blur(20px) saturate(2.4) contrast(.5) brightness(1.5)`. The contrast and brightness pair lifts dark photographs, which is what
  keeps coloured glass from turning muddy.
- **Half-lit slab:** the half-lit colour at 42% to 80% over `blur(20px) saturate(2.2) brightness(.62)`; where the ink is dark (light
  theme, and gold and amber in dark) the backing is lifted with `contrast(.5)` and brightness 1.2 to 1.62 instead.
- **Unlit in dark:** a faint tint of the hue over smoke (`oklch(.19 .022 h / .7)`), which holds the room's light back so the words
  stay readable. `--unlit` must contain gradients only, because other rules stack it above a colour.
- **Chrome (dock, tools, shelf):** dark `blur(22px) saturate(1.9) brightness(.62)` under `oklch(.20 .03 h / .50)`; light
  `blur(22px) saturate(2.2) contrast(.5) brightness(1.62)` under `oklch(.985 .012 h / .66)`.
- **Report sheet:** `blur(34px) saturate(1.9) brightness(.5)`; light `blur(34px) saturate(1.8) brightness(1.14)`.
- **Bent rim:** the dock's parts bend what is behind their edge with an SVG displacement map (bezel 22, scale 64, blur 9). Chromium
  only; other browsers get the plain chrome.
- **Fallbacks:** no `backdrop-filter` support, `prefers-reduced-transparency`, `prefers-contrast: more`, and a "solid glass" setting.
- **A trap in the CSS:** the light theme's `[data-theme=light] [data-s]` block outranks a single class, so rules that set a pane's
  ink are written `:root .lit` and `:root .half`. Without `:root`, light text goes pale again.

### Scroll smoothness, measured

Real GPU (Apple M1 Pro), headless Chromium 159, dark theme, the politics story above, about 7,200 px of scroll by synthesised
touch fling or wheel. The machine was busy (load average about 344).

| | Frames | Median | 95th / 99th | Longest | Over 34 ms | Long tasks |
|---|---|---|---|---|---|---|
| Phone 390 at 3x | 222 | 16.7 ms | 16.8 / 16.8 ms | 166.7 ms | 0.9% | 0 |
| Desktop 1440 at 2x | 255 | 16.7 ms | 16.8 / 16.8 ms | 33.4 ms | 0% | 0 |

A reviewer measured the 877-development story separately: median 16.7 ms while scrolling, longest frame 86 ms while dragging the
day ruler. **These runs came before the last edits** and were not repeated. An M1 Pro says nothing about a mid-range phone.

## Motion

`--smooth` is a critically damped spring (response .42). `--flick` has damping .8 (response .4) and is used where something is
thrown. `--snap` is `cubic-bezier(.23,1,.32,1)`.

| Moment | Duration and curve | With reduced motion |
|---|---|---|
| First load: the lights come up behind the panes, once | .9 s, 70 ms apart | already lit |
| Pane grows into its story; report tile grows into its report | 585 ms `--smooth` | 160 ms fade |
| Either one closing, back into the pane or tile it came from | 420 ms `--smooth` | 160 ms fade |
| The same, when the pane is off screen | 160 ms fade | the same |
| Desktop: the outgoing story fades under the new one | 160 ms | instant |
| Desktop: shelf slides out, story moves left | 585 ms `--smooth` | instant |
| j and k through the list | no animation, so repeated presses keep up | the same |
| Pull the report down to close (phone) | follows the finger, can be caught in flight; returns in 520 ms `--flick`, leaves in 320 ms | follows the finger, then at once |
| Dock divides into back, day ruler and follow | 520 ms; its faces crossfade in 220 ms | fade |
| Folded reports unfold and the panes below make room | 520 ms `--flick`, 28 ms apart; 420 ms `--smooth` | appear in place |
| The light crosses the room to the hour being read | 1.4 s `--snap` | instant |
| Room changes hue / brightness | .9 s / .7 s | instant |
| Photographs drift behind their glass while scrolling | ±6.5%, opening photograph 14% | off |
| Filtering the list | 480 ms move, 320 ms arrival | instant |
| Next or previous report | 300 ms, 26 px | instant |
| Theme change, top to bottom like a blind | .62 s | instant |
| Press / menus from their button | 120 ms, scale .94 to .982 / 280 ms `--smooth` | no scale on panes and pills / fade |

## The two compositions

- **Phone:** one full-width column that changes rhythm (a tall lead that ends above the dock, photograph panes, plain lit panes,
  rows). A dock under the thumb holds Stories, Following, Search and Settings; in a story it becomes back, day ruler and follow; in
  a report it becomes back, "Read at" the outlet, and next. The story and the report are layers over the list.
- **Desktop:** a 408 px glass shelf of stories floats over the open story's room, with following, language and settings in its top
  row beside the wordmark. The timeline carries the hour of each development on a rail at its left, small panes sit in pairs, and
  the day ruler runs down the right edge (hidden on stories of three days or fewer). In light, the opening photograph is a framed
  window instead of a full bleed. A report opens as a pane on the right while the shelf slides away.
- **Keyboard:** Esc closes, arrows change report, j and k move through the list, Home and End work in menus, focus returns to the
  pane or tile that was opened. The browser's back button and the dock's back button do the same thing.
- **Beside a report:** "Just before this" and "Just after this" show the neighbouring developments' first report, in that outlet's
  own words with its name, time and photograph. Prism's headline is never put above an outlet's name.
- **Scripts:** Mona Sans for Latin, the Anek family for nine Indian scripts, Noto Nastaliq for Urdu. Choosing a reading language
  replaces a story's headline with an outlet's own headline in that language, with credit; stories without one come after a divider.

## The data

- 28 stories. 27 were read from Prism's public API on 2026-12-22 (673 developments). The Russia–Ukraine story comes from
  `docs/design/v3/screens/story/data/stories.js`, read 2026-12-20. It shows 877 of its 878 developments, because one had no report
  in that file. `read_at` in `data/index.json` is the time the files were built, not the time of reading.
- Nothing is invented: counts, headlines, statements and links are the record's. Story photographs were chosen by hand from the
  images the API lists, and each opened story credits its outlet with a link.
- The fourth item of each story's `photo` in `data/index.json` is a focal point set by hand, so faces are not cropped. The real
  product would need one computed for each photograph.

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

Skills used: `apple-design`, `emil-design-eng`, `design-taste-frontend`, `impeccable`, `ecc:liquid-glass-design`, `unslop:unslop`.

## What React Native would add

- **Gestures:** swipe back from the edge with the story shrinking into its pane under the finger; pinch a story closed; drag the day
  ruler with real momentum.
- **Haptics:** a light tick as the ruler crosses a day, a firmer one on the day with most reports, a soft one when a report lands.
- **Shared elements:** the pane, its photograph and its headline as one continuous object, in place of a clip that grows.
- **Shaders:** glass that bends the photograph on every phone (Skia), light that shifts slightly with the phone's tilt, and the
  system's own glass where the platform has it.
- **Other:** a Live Activity for a followed story, using the same lit, half-lit and unlit rule.

## What the second session changed

1. **The four known defects:** pale secondary text in light; Prism's headline above an outlet's name; small dark-theme text under
   4.5; the dock covering the lead pane's counts.
2. **The lesser ones:** the cropped photograph; language chips now stay on one scrolling row; the headline showing behind the
   sticky date; the unused function. The empty lower half of a report without statements now holds neighbouring reports, but
   that was not looked at again on desktop.
3. **Three independent reviews** (taste, motion and material, keyboard and states). Their findings were applied, some with
   different values. The taste critic's verdict before those fixes: new and alive on the phone list and at desktop openings, but dark
   timelines went dead on scroll and desktop had visible breakages. That is why the timeline is now panes lit by their own outlets,
   with photographs, a moving light and colour that travels. **The critic has not seen the result.**

## What is unfinished

### Checked, and how

In Chromium by script, at 390 × 844 and 1440 × 900.
- 24 behaviours replayed after the fixes, all passing, with no page errors: next and close, slow and flick drags, pull-down on
  content, both kinds of back, tapping outside a menu, double tap, ten quick j/k, four quick clicks, a report closing onto its tile,
  focus return, unfolding, focus after a language filter, Tab closing menus.
- Deep link, scrubbing, follow, following, search, Malayalam and settings run without page errors.
- Filmed in slow motion and clean: the phone's pane growing into its story (dark), the desktop's story change (dark) and a desktop
  report opening (light).
- Stills in both themes at both sizes: list, story opening, timeline, open report.
- Solid glass and reduced transparency: the phone timeline only.
- 21st.dev `check`: 12 notes, all "hard-coded colour", none a real fault here (mask stops, fallbacks and `@property` initial values, which
  must be literal). The files were retyped into the tool without most comments, and it is written for React and Tailwind, so a clean
  result says little.

### Not checked

- **A final set of frames** at both sizes and themes, and a critique of it, after the last edits.
- Scrolling in the list, in an open report and in light; any scrolling after the last edits; light contrast after the last batch.
- Not looked at again after their fixes: the date bubble while scrubbing, the search field and its counts, hover, press and focus
  states, a desktop report without statements.
- Not filmed: closing, unfolding, theme change, filtering.
- Reduced motion after the light's transition was changed; `prefers-contrast: more`; solid glass on desktop.
- Safari, Firefox, a real phone, a screen reader, keyboard use in light, any width other than 390 and 1440.
- What a reader sees when a photograph or a data file fails to load.

### What comes next

1. Shoot the final frames, repeat light contrast and scrolling, and have the taste critic look again.
2. Measure on a mid-range Android phone and in Safari, with the long story open.
3. Film the closing transitions and the theme change.

The scripts used are in `.context/tmp/t085-a/` of the workspace (not committed): `contrast.mjs`, `scroll.mjs`, `bugs.mjs`, `cine.mjs`.
