# Direction A · Light through glass

T-085, D-42. This file is also the Handoff. Last updated 2026-12-22, at the end of the fourth session.

**State:** a clickable prototype on real data, phone and desktop, dark (lead) and light, ready to be shown. All six of the taste critic's points
have been acted on. The long story now keeps its colour to the end: at every one of 40 depths, in all four of phone and desktop, dark and light,
the dullest screen has more colour than the typical screen had before.

**Order of the last edits.** *Edit 1* was the last change to anything seen at rest. *Edit 2* came after it and changed one tint: the chosen
item of a menu while the pointer is on it. "After" below means after edit 1, and after edit 2 wherever edit 2 could matter.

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
| Hue of lit and half-lit glass, date tiles, the ruler, the foot of clear panes | the story's subject (eight) | the subject's name |
| Lit, half-lit or clear glass, on stories and on each development | 10 or more outlets, 3 to 9, 1 or 2 | "21 outlets" |
| Where the light stands in the room, and its colour | the hour of the first report of the development being read, India time: left at midnight, high at noon, right at night | the time on each pane |
| Where light enters each development's pane, and its colour | the hour of its first report, on the same scale | the time on the pane |
| Light on a pane's rim and in the air round it | this is the pane being read | (none needed: it is where the reader is) |
| How a date tile is lit | outlets of that day's most widely reported development | the counts on the panes under it |
| Length of a bar on the day ruler | reports that day | "12 reports, up to 5 outlets" while scrubbing |
| Colour of a bar | outlets of that day's most widely reported development: 10 or more, 3 to 9, fewer | the same words |
| Space between two days | days with no report | a line that says so |
| Sheet edges under "n more reports" | reports not shown yet | the number |

Brightness now always means outlets. The room no longer dims with a day's number of reports, because that was a second meaning for the same thing.

The colours cast into the room come from the photograph being read (`js/ambience.js`): each one is drawn once, small and soft, tinted 42%
with the subject's own colour, and after that only scaled and crossfaded. They are atmosphere and carry no meaning. "All" among the
subject filters is neutral, because it is no subject's colour.

## Palette

All values are OKLCH (lightness, chroma, hue) and live in `css/tokens.css`. *Lit* is where light enters, *mid* is the body of the
glass, *far* is the thick corner, *deep* is the same glass unlit, *dim* is the half-lit body in dark. The hue travels through each
pane, warmer where light enters and cooler where it leaves, so a pane holds two or three neighbouring colours instead of one.

| Subject | lit | mid | far | deep | dim | hue |
|---|---|---|---|---|---|---|
| Politics | .88 .09 28 | .73 .195 6 | .67 .21 350 | .33 .12 346 | .47 .175 6 | 4 |
| Civic & Safety | .93 .10 84 | .79 .155 56 | .70 .18 40 | .35 .095 32 | .50 .135 46 | 50 |
| Business & Markets | .97 .11 110 | .87 .165 92 | .79 .16 70 | .38 .098 54 | .47 .098 76 | 90 |
| Sports | .95 .14 124 | .82 .18 146 | .72 .13 172 | .33 .065 180 | .46 .12 150 | 150 |
| Health | .95 .075 166 | .82 .12 190 | .72 .125 222 | .34 .075 232 | .47 .085 198 | 190 |
| Education | .93 .07 205 | .78 .13 234 | .69 .155 256 | .33 .11 262 | .47 .115 242 | 234 |
| Technology | .86 .085 240 | .70 .165 266 | .66 .19 290 | .31 .145 288 | .45 .19 270 | 266 |
| Entertainment | .89 .09 335 | .73 .175 314 | .66 .19 292 | .31 .145 288 | .46 .18 312 | 312 |

The light has four stations in the day, and an hour between two of them gets a mix. Morning and evening are different colours on purpose:
with two ends only, 8 am and 4 pm looked the same.

| Subject | dawn, 6 am | noon | dusk, 6 pm | night, midnight |
|---|---|---|---|---|
| Politics | .72 .18 18 | .82 .155 55 | .64 .24 342 | .50 .24 296 |
| Civic & Safety | .80 .15 66 | .90 .155 92 | .67 .21 30 | .50 .20 354 |
| Business & Markets | .85 .16 78 | .93 .155 100 | .73 .18 52 | .56 .20 22 |
| Sports | .86 .17 134 | .92 .18 114 | .68 .13 188 | .50 .14 240 |
| Health | .84 .12 174 | .91 .13 152 | .63 .14 230 | .48 .19 274 |
| Education | .80 .125 218 | .88 .115 192 | .60 .19 264 | .47 .23 296 |
| Technology | .74 .14 246 | .84 .12 218 | .58 .23 292 | .46 .23 316 |
| Entertainment | .74 .18 334 | .80 .155 6 | .58 .24 300 | .46 .24 274 |

Inside dark glass that light is held at lightness .49 (`--beam`) with a chroma of at least .17, so pale words stay readable and the glass stays
colourful. In Business and Civic its hue also moves 42 and 30 degrees toward red, because yellow at that lightness is olive.

**A cost of this:** a politics story at noon is lit orange, close to Civic's hue. The subject's own hue stays on everything in the first row of
the table above, and the subject is named, so hue is never the only sign.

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

The text is hidden and the pixels behind each line are read, at depth and in every state, in headless Chromium. A line fails when its worst 5% of
pixels fall under 4.5, or under 3 for large text. All figures were taken after the last edit.

| Size and theme | At rest: lines, failing, lowest | Hover, press, focus, menus, scrubbing: lines, failing, lowest | Solid glass: failing, lowest at rest / in states |
|---|---|---|---|
| Phone 390, dark | 1,575, **0**, 4.56 | 530, **0**, 4.92 | **0**, 4.70 / 4.93 |
| Phone 390, light | 1,575, **0**, 5.07 | 530, **0**, 5.45 | **0**, 5.17 / 5.29 |
| Desktop 1440, dark | 6,369, **0**, 4.53 | 559, **0**, 4.75 | **0**, 4.70 / 4.87 |
| Desktop 1440, light | 6,369, **0**, 4.75 | 559, **0**, 4.76 | **0**, 5.25 / 5.50 |

- Lowest is for body text. Large text on desktop in dark goes down to 3.49 (3.48 with solid glass), where 3 is needed.
- **A fault in how earlier sessions measured.** The light under the pointer was painted *over* the words and washed them out on hover and press.
  Reading the declared colour of the words cannot see that, so earlier passes in those states were wrong. The light now lies under the words, and
  `ink.mjs` checks that words are painted in the colour they declare: 148 lines at each size and theme. On the old version it finds 34 washed lines on
  desktop in dark and 28 on the phone in light. Now it finds none, apart from 6 readings of small times on desktop in dark, whose thin strokes do not
  reach the pure white they turn on hover.
- Lines passing under an edge fade on purpose and were not judged: up to 226 on the phone, 78 on desktop.
- Not on screen where it looked, so not read: "n more reports" on a clear pane, and a fully lit row in Sports, in their hover and press states.

## The glass recipe

- **Edge:** a 1 px ring that is bright at the top left, almost gone in the middle and brighter again at the far corner, plus
  inset shadows for a 5 px inner band and a darker foot.
- **Body of a plain pane:** *lit* from the top left, *mid*, and *far* in the opposite corner. No blur, so a list of them costs little.
- **Lit slab over a photograph:** *lit* 40%, *mid* 74%, *far* 86% from top to bottom over
  `blur(20px) saturate(2.4) contrast(.5) brightness(1.5)`. The contrast and brightness pair lifts dark photographs, which is what
  keeps coloured glass from turning muddy.
- **Half-lit slab:** the half-lit colour at 42% to 80% over `blur(20px) saturate(2.2) brightness(.62)`; where the ink is dark (light
  theme, and gold and amber in dark) the backing is lifted with `contrast(.5)` and brightness 1.2 to 1.62 instead.
- **Clear panes in the timeline, the quotes and the neighbouring reports:** light enters at the top, from the place and in the colour of the hour;
  the subject's colour gathers at the foot (46%, 150 px high); under both is *deep* with 1.3 times its chroma at only 55%, so the light standing in
  the room shows through and changes as the pane passes. That is what keeps a run of 30 clear panes alive. No blur.
- **Half-lit and lit panes:** the same light at the top over a full body of the subject's colour, so they stand out from clear ones.
- **The pane being read** takes the light on its rim and in the air around it (`.dev.now::before`). Its fill does not change, because fill means outlets.
- **The light under the pointer** lies in the glass, beneath the words (`z-index:-1`), with a brighter rim. Behind pale words it is deep colour, never
  white (`--gather`). On a list pane it lies between the photograph and the slab.
- **Unlit panes in the list, dark:** a faint tint of the hue over smoke, which holds the room's light back so the words stay readable.
  `--unlit` must contain gradients only, because other rules stack it above a colour.
- **Chrome (dock, tools, shelf):** dark `blur(22px) saturate(1.9) brightness(.62)` under `oklch(.22 c h / .50)` with a chroma of .034 to .05 by subject; light
  `blur(22px) saturate(2.2) contrast(.5) brightness(1.62)` under `oklch(.985 .012 h / .66)`.
- **Report sheet:** `blur(34px) saturate(1.9) brightness(.5)`; light `blur(34px) saturate(2) contrast(.45) brightness(1.62)`, which stops it going grey
  over a black photograph. Its words fade out under the handle once it is scrolled.
- **Bent rim:** the dock's parts bend what is behind their edge with an SVG displacement map (bezel 22, scale 64, blur 9). Chromium
  only; other browsers get the plain chrome.
- **Solid glass:** one set of rules, `[data-glass=solid]`, used for the reader's setting, `prefers-reduced-transparency`, and browsers with
  no `backdrop-filter`. Surfaces keep their colour and light and lose what is behind them. `prefers-contrast: more` strengthens edges and
  secondary text.
- **Page edges on the phone** are a masked `blur(14px) saturate(1.5)`: words go out of focus and the room's light stays. There is no strip of colour.
- **A trap in the CSS:** the light theme's `[data-theme=light] [data-s]` block outranks a single class, so rules that set a pane's
  ink are written `:root .lit` and `:root .half`. Without `:root`, light text goes pale again.

### Scroll smoothness, measured

Real GPU (Apple M1 Pro), headless Chromium, scrolled by synthesised touch fling or wheel, one run at a time, after the last edit. The story is the
877-development one, about 7,200 px of it. Other programs were busy on the same Mac (load 12 to 22).

| | Frames | Median | 99th | Longest | Over 34 ms |
|---|---|---|---|---|---|
| Phone, dark, long story | 228 | 16.7 ms | 33.3 ms | 50.0 ms | 0.4% |
| Phone, light, long story | 230 | 16.7 ms | 16.8 ms | 50.0 ms | 0.4% |
| Desktop, dark, long story | 249 | 16.7 ms | 33.3 ms | 50.0 ms | 0.4% |
| Desktop, light, long story | 249 | 16.7 ms | 33.3 ms | 49.9 ms | 0.4% |
| Phone, dark, list | 114 | 16.7 ms | 16.8 ms | 16.8 ms | 0% |
| Desktop, dark, list | 108 | 16.7 ms | 16.8 ms | 16.8 ms | 0% |
| Phone, dark, open report | 115 | 16.7 ms | 16.8 ms | 33.3 ms | 0% |
| Desktop, dark, open report | 106 | 16.7 ms | 16.8 ms | 33.4 ms | 0% |

No long tasks. Each long-story run had one frame of about 50 ms; on the phone in dark the third session's longest was 33.4 ms, and the cause was not
looked for. Not measured: the list and report in light, and a slowed processor. An M1 Pro says nothing about a mid-range phone.

### Colour down the long story

40 depths, photographs hidden, after the last edit. "Before" is the third session's version, measured the same way.

| | Chroma, typical screen: before, now | Dullest screen: before, now | Change from the screen above it: before, now |
|---|---|---|---|
| Phone, dark | .119, **.153** | .105, **.125** | .040, **.056** |
| Phone, light | .038, **.064** | .031, **.053** | .019, **.033** |
| Desktop, dark | .115, **.140** | .099, **.122** | .041, **.051** |
| Desktop, light | .050, **.072** | .040, **.060** | .019, **.025** |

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
| A report's headline travels between tile and report; the two faces crossfade | with the pane | 160 ms fade |
| Folded reports unfold and the panes below make room | 520 ms `--flick`, 28 ms apart; 420 ms `--smooth` | appear in place |
| The light crosses the room to the hour being read, changing colour | 1.4 s `--snap` | instant |
| The room takes the colours of the next photograph | 1.2 s crossfade | instant |
| Order or language changes inside a story | 320 ms, 18 px | instant |
| A photograph fails and its space closes up | .42 s | instant |
| Room changes hue | .9 s | instant |
| The pane being read takes the light on its rim | .45 s fade | instant |
| Photographs drift behind their glass while scrolling | ±6.5%, opening photograph 14% | off |
| Filtering the list | 480 ms move; panes from off screen arrive in 320 ms | instant |
| Next or previous report | 300 ms, 26 px | instant |
| Theme change, top to bottom like a blind | .62 s | instant |
| Press / menus from their button | 120 ms, scale .94 to .982 / 280 ms `--smooth` | no scale on panes and pills / fade |

## The two compositions

- **Phone:** one full-width column that changes rhythm (a tall lead that ends above the dock, photograph panes, plain lit panes,
  rows). A dock under the thumb holds Stories, Following, Search and Settings; in a story it becomes back, day ruler and follow; in
  a report it becomes back, "Read at" the outlet, and next. The story and the report are layers over the list.
- **Desktop:** a 408 px glass shelf of stories floats over the open story's room, with following, language and settings in its top
  row beside the wordmark. The hour of each development is a tag on its pane's left edge (and not repeated inside the pane), the date is a glass tile, small panes sit in
  pairs when their heights are close and each ends where its words end, and the day ruler runs down the right edge (hidden on stories of three days or fewer). In light, the opening photograph is a framed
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
- The third session added photograph addresses to 1,366 of that story's 1,751 reports (721 developments have at least one). They were read
  from Prism's public API on 2026-12-22 and matched by article link. Nothing else in the file changed.
- NDTV and Manorama refuse to serve their photographs to other sites (403), so `js/data.js` drops those addresses and the rows stand
  without a picture. Of 32 picture hosts sampled, only these two failed.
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

## What the fourth session changed

The critic's points, in its order, then what measuring turned up.

1. **Clear panes faded to grey-plum.** The cause was a nearly opaque dark fill. They are now clear glass that the room's light shows through, the subject's
   colour holds at the foot, and the light has four colours in a day instead of two.
2. **On the phone the light showed only in the gutters.** It now lies on the rim of the pane being read and in the air around it, and shows through the pane.
3. **The light could stand at the wrong hour.** Room and pane now both use the development's first report, and the light also moves straight after a jump.
   Checked at 17 places on each size: never more than 1 minute apart.
4. **Paired panes stretched to equal height.** Each now ends with its words, and pairs are chosen more strictly. Over the first 60,000 px the gap under the shorter
   pane went from a median of 19 px to 7, and its 90th percentile from 156 to 69. The largest is still 211 px (it was 271).
5. **The flat strip at the phone's top edge** is now a soft blur that keeps the room visible.
6. **Lesser points:** date tiles and ruler bars are lit by outlets; Business goes to amber instead of olive; the arrow sits in the corner of small photographs and
   beside the words on large ones; the time is printed once on desktop; half-lit stands further from clear.
7. **Found by measuring:** the pointer's light washed out words (above); dragging the day ruler selected its text; the light report went grey over a black photograph;
   the day marker stood off its bar until the first scroll; words ran up under the report's handle; the new soft edges still blurred with solid glass.

## What is unfinished

### Open

- **When a story's reports fail to load on the phone, the middle of the dock is an empty pill.** "Try again" works.
- Noon light on a politics story is close to Civic's hue (see Palette).
- In light on desktop the short day ruler is a dull grey where it lies over a black photograph.
- Some outlets' pictures have words baked in, which the thumbnail crops.
- One frame of about 50 ms in each long-story scroll, cause unknown.

### Final frames

24 frames in `.context/tmp/t085-a/final/` of the workspace (not committed), named `<390 or 1440>-<dark or light>-<screen>.png`. Shot after edit 1; no frame
shows a menu, so edit 2 does not affect them. All 24 were looked at, as reduced sheets. `timeline` is the deeper frame (4,650 px on the phone, 5,600 on
desktop) and `timeline-deep` the shallower one (1,000 and 3,300): the names are the wrong way round and were kept so that they match earlier sets.

### Checked, and how

In Chromium by script, at 390 × 844 and 1440 × 900, all after the last edit:
- 24 behaviours, no failures and no page errors; a second script of phone gestures and quick reversals, no page errors.
- Reduced motion at both sizes: nothing moves. Fades remain.
- Failures: photographs blocked, the list blocked, a story's reports blocked. "Try again" inside a story brings its reports
  back; the one on the list was not pressed.
- Solid glass in both themes: nothing blurs, and its screens were looked at.
- Ten kinds of control at rest, hovered, pressed and focused, photographed on desktop in both themes and looked at. Menu items were measured, not photographed.
- 21st.dev `check`: nine changed files, 0 errors, 0 warnings, 20 notes about colours written out in full (12 of them in the token file, where they belong).

### Not checked

- Safari, Firefox, a real phone, a slowed processor, a screen reader.
- `prefers-contrast: more`, and any width other than 390 and 1440.
- Films of the motion (`cine.mjs`) were not repeated. The transitions themselves were not edited; the light they carry was.
- Keyboard use was scripted in dark only.

### What comes next

1. The founder looks at it.
2. If it is chosen: a mid-range Android phone and Safari with the long story open, before any of it is built.

The scripts are in `.context/tmp/t085-a/` of the workspace (not committed): `contrast4.mjs` (contrast), `ink.mjs` (words washed over), `alive.mjs` (colour down the
story), `light.mjs` (light against pane), `needle.mjs` (day marker), `pairs.mjs`, `states.mjs` (sheet of control states), `scroll.mjs`, `bugs.mjs`, `gest.mjs`,
`cine.mjs` (films), `solid.mjs`, `rm.mjs` (reduced motion), `abort.mjs` (failures), `hosts.mjs` (picture hosts), `final.mjs`.
