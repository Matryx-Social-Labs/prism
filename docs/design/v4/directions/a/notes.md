# Direction A · Light through glass

T-085, D-42. This file is also the Handoff. Last updated 2026-12-22, at the end of the third session.

**State:** a clickable prototype on real data, phone and desktop, dark (lead) and light. The dark timeline, which went flat after the
opening, has been rebuilt with coloured glass, photographs and light that follows the hour. A taste critic then looked at it: the phone is
alive to about 6,400 px and flattens deeper in the long story; on desktop the room stays alive but the panes go flat in places. **None of
the critic's five changes has been made.**

**The last edit came after the final checks.** It relit the open report, its quotes and its neighbouring reports. Only four stills were
looked at afterwards, with no page errors. Contrast, scrolling, the 24 behaviours, reduced motion and solid glass have not been repeated
since. The third session stopped because its context was compacted once, as its brief asks.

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
| Where the light stands in the room, and its colour | the hour being read, India time: left at midnight, high at noon, right at night; bright and warm at noon, deep at night (known fault: see the critic's point 3) | the time on each pane |
| Where light enters each development's pane, and its colour | the hour of its first report, on the same scale | the time on the pane |
| Brightness of the room | how many reports the day being read has: 10 or more, 3 to 9, fewer (1, .88, .76) | "20 reports" beside the date |
| Space between two days | days with no report | a line that says so |
| Sheet edges under "n more reports" | reports not shown yet | the number |
| Bars on the day ruler, and their three colours | reports per day; 10 or more, 3 to 9, fewer | the date and count while scrubbing |

The colours cast into the room come from the photograph being read (`js/ambience.js`): each one is drawn once, small and soft, tinted 42%
with the subject's own colour, and after that only scaled and crossfaded. They are atmosphere and carry no meaning. "All" among the
subject filters is neutral, because it is no subject's colour.

Date tiles are lit by the day's reports while panes are lit by outlets. The critic found that confusing (point 6).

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

The light itself has two ends, *noon* and *night*, mixed by the hour:

| Subject | noon | night |
|---|---|---|
| Politics | .80 .155 44 | .52 .225 316 |
| Civic & Safety | .87 .15 86 | .56 .20 18 |
| Business & Markets | .93 .155 98 | .64 .175 42 |
| Sports | .90 .18 126 | .56 .115 204 |
| Health | .90 .125 158 | .53 .15 252 |
| Education | .86 .115 202 | .50 .20 284 |
| Technology | .80 .125 230 | .48 .225 308 |
| Entertainment | .80 .165 348 | .48 .225 276 |

Inside dark glass that light is held at lightness .53 (`--beam`) so pale words stay readable. In Business and Civic its hue also moves 34
and 26 degrees toward red, because yellow at that lightness is olive.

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

| Size and theme | Lines read | Failing | Lowest ratio | When |
|---|---|---|---|---|
| Phone 390, dark | 595 | 0 | 4.93 | before the last five edits |
| Desktop 1440, dark | 2,350 | 0 | 4.56 | before the last five edits |
| Phone 390, light | 595 | 0 | 5.45 | before the last six edits |
| Desktop 1440, light | 2,358 | **18** | **2.81** | before the last five edits |

- **Desktop light is not shown to pass.** The 18 lines were outlet names and times on lit panes. The cause was found (a light-theme rule
  outranked the lit pane's ink) and fixed, but the page was not measured again. The run before that fault appeared had 0 failing, lowest 4.56.
- **The report, its quotes and its neighbours have a new background** since these runs, in both themes, so their contrast is unknown.
- On the phone, 54 lines passing under the top or bottom edge fade on purpose. They were counted apart and not judged.

## The glass recipe

- **Edge:** a 1 px ring that is bright at the top left, almost gone in the middle and brighter again at the far corner, plus
  inset shadows for a 5 px inner band and a darker foot.
- **Body of a plain pane:** *lit* from the top left, *mid*, and *far* in the opposite corner. No blur, so a list of them costs little.
- **Lit slab over a photograph:** *lit* 40%, *mid* 74%, *far* 86% from top to bottom over
  `blur(20px) saturate(2.4) contrast(.5) brightness(1.5)`. The contrast and brightness pair lifts dark photographs, which is what
  keeps coloured glass from turning muddy.
- **Half-lit slab:** the half-lit colour at 42% to 80% over `blur(20px) saturate(2.2) brightness(.62)`; where the ink is dark (light
  theme, and gold and amber in dark) the backing is lifted with `contrast(.5)` and brightness 1.2 to 1.62 instead.
- **Panes in the timeline, the quotes and the neighbouring reports:** three layers. Light enters at the top, from the place and in the
  colour of the hour; the opposite lower corner glows in the subject's colour; under both is the glass itself (*deep* at 72% when unlit,
  *dim* when half-lit, *mid* when lit). The rim is brightest where the light enters. No blur.
- **Unlit panes in the list, dark:** a faint tint of the hue over smoke, which holds the room's light back so the words stay readable.
  `--unlit` must contain gradients only, because other rules stack it above a colour.
- **Chrome (dock, tools, shelf):** dark `blur(22px) saturate(1.9) brightness(.62)` under `oklch(.22 c h / .50)` with a chroma of .034 to .05 by subject; light
  `blur(22px) saturate(2.2) contrast(.5) brightness(1.62)` under `oklch(.985 .012 h / .66)`.
- **Report sheet:** `blur(34px) saturate(1.9) brightness(.5)`; light `blur(34px) saturate(1.8) brightness(1.14)`.
- **Bent rim:** the dock's parts bend what is behind their edge with an SVG displacement map (bezel 22, scale 64, blur 9). Chromium
  only; other browsers get the plain chrome.
- **Solid glass:** one set of rules, `[data-glass=solid]`, used for the reader's setting, `prefers-reduced-transparency`, and browsers with
  no `backdrop-filter`. Surfaces keep their colour and light and lose what is behind them. `prefers-contrast: more` strengthens edges and
  secondary text.
- **Page edges on the phone** run out into `--rim`, a dark tint of the subject, where they used to be black.
- **A trap in the CSS:** the light theme's `[data-theme=light] [data-s]` block outranks a single class, so rules that set a pane's
  ink are written `:root .lit` and `:root .half`. Without `:root`, light text goes pale again.

### Scroll smoothness, measured

Real GPU (Apple M1 Pro), headless Chromium, scrolled by synthesised touch fling or wheel. The story is the 877-development one, about
7,200 px of it. The critic's browser may have been running at the same time.

| | Frames | Median | 99th | Longest | Over 34 ms |
|---|---|---|---|---|---|
| Phone 390, dark, long story | 233 | 16.7 ms | 33.3 ms | 33.4 ms | 0% |
| Desktop 1440, dark, long story | 249 | 16.7 ms | 33.3 ms | 50 ms | 0.8% |
| Phone, light, long story | | 16.7 ms | | 33.3 ms | |
| Desktop, light, long story | | 16.7 ms | | 33.4 ms | |
| Phone, dark, list | | 16.7 ms | | 16.8 ms | |
| Phone, dark, open report (885 px) | | 16.7 ms | | 33.4 ms | |

No long tasks in any run. Blank cells were not written down. These runs came before the last edit, which changed only the look of the
report, its quotes and its neighbours, so the report row is the one it could affect. Not measured: the list and report on desktop, the list
and report in light, and a slowed processor. An M1 Pro says nothing about a mid-range phone.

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
| Room changes hue / brightness | .9 s / .7 s | instant |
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
  row beside the wordmark. The hour of each development is a tag on its pane's left edge, the date is a glass tile, small panes sit in pairs when their
  heights are close, and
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

## What the third session changed

1. **The timeline in dark.** It alternated crimson with brown-grey smoke, had no photographs past the opening and ended in black bands. Now
   every pane is coloured glass lit from its own hour, reports carry photographs, and the photograph being read colours the room.
2. **Closing, unfolding, theme change and filtering** were filmed. Closing a story, closing a report, filtering, unfolding and opening jumped
   or doubled; they were fixed and filmed again, clean.
3. **Failures.** With photographs blocked, story data blocked ("Try again" works) or the list blocked, each screen stays usable.
4. **Solid glass** now has one rule set and covers every screen.
5. **The open report** (last edit): report, quotes and neighbours use the timeline's glass, because they were still brown-grey.

## What the taste critic said, not acted on

It saw the dark timeline at both sizes, before the last edit. Of 877 developments, 725 are unlit and 14 fully lit; the longest unlit run is 30.

1. **Unlit panes fade to grey-plum at the bottom.** Hold the subject's colour to the lower edge and widen the change of hue by hour. Flattest
   on the phone at 20,000 and 40,000 px, on desktop at 3,600 and 85,000 px.
2. **On the phone the room's light shows only in the gutters, as a brown stain.** Let it light the rim and top edge of the pane being read,
   not its fill, because fill means outlets.
3. **A fault: the light can stand at the wrong hour.** The room follows a development's last report, the pane shows its first
   (`js/story.js:152` against `:65`). A 12:32 am pane gets noon light. After a jump deep into the story the light also stayed at noon until
   the next scroll.
4. **Paired panes on desktop stretch to equal height**, leaving about 250 px empty in places. End each pane where its words end.
5. **The phone's top edge is a flat plum strip** (`.edge`). Fade the text there and keep the room visible.
6. **Lesser points:** light date tiles by outlets, as panes are (69 of 86 days glow, 12 contain a development with 10 or more outlets); rust
   over plum and olive in Business look muddy; arrow discs cover faces; desktop prints each time twice; half-lit is too close to unlit.

Keep, it said: the fully lit pane with its stacked sheets, the opening slab, the large photographs, the headline type, the printed counts,
the scrubber and the green of Sports.

## What is unfinished

### Final frames

24 frames in `.context/tmp/t085-a/final/` of the workspace (not committed), named `<390 or 1440>-<dark or light>-<screen>.png`.
- **The six `report-kannada` frames show the report as it was before the last edit.** Run `node final.mjs` there to replace them.
- `timeline` is the deeper frame (4,650 px on the phone, 5,600 on desktop); `timeline-deep` is the shallower one (1,000 and 3,300). The names
  are the wrong way round.
- Phone frames and desktop dark were reviewed as contact sheets. Desktop light was not looked at.

### Checked, and how

In Chromium by script, at 390 × 844 and 1440 × 900. All of it came before the last edit.
- The 24 behaviours passed, before the last motion fixes: next and close, slow and flick drags, pull-down, both kinds of back, double tap,
  quick j/k, a report closing onto its tile, focus return, unfolding, Tab closing menus and others.
- Reduced motion at both sizes, after the motion fixes: nothing moves.
- Solid glass, eight screens in both themes: nothing still blurs. Two faults were fixed and not photographed again.
- Failures: the screens held, then four small faults were fixed (a stale day ruler, an empty dock, an unlit room, a photograph under its slab)
  and the test was not run again.

### Not checked

- An order change was filmed but the film was not looked at.
- Date bubble while scrubbing, search field and its counts, hover, press and focus states, since their earlier fixes.
- `prefers-contrast: more`; 21st.dev `check` on this session's code.
- Safari, Firefox, a real phone, a screen reader, keyboard use in light, any width other than 390 and 1440.

### What comes next

1. Make the critic's changes, starting with the unlit panes and the wrong hour.
2. Then repeat contrast in both themes (desktop light and the open report first), `bugs.mjs`, `abort.mjs`, `solid.mjs`, `rm.mjs`, `scroll.mjs`
   and the final frames.
3. Seen in the last stills and not fixed: on the phone, a scrolled report's words run up under the sheet's handle with no fade; the Business
   report is still brown. Some outlets' pictures have words baked in, which the thumbnail crops.
4. Measure on a mid-range Android phone and in Safari, with the long story open.

The scripts used are in `.context/tmp/t085-a/` of the workspace (not committed): `contrast.mjs`, `scroll.mjs`,
`bugs.mjs`, `cine.mjs` (films), `solid.mjs`, `rm.mjs` (reduced motion), `abort.mjs` (failures), `hosts.mjs` (picture hosts), `final.mjs`.
