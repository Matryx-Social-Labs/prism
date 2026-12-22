# Direction A · Light through glass

T-099 (D-43), begun as T-085 (D-42). This file is also the Handoff. Last updated 2026-12-22, after the second session of T-099.

**State:** the founder chose this direction as the base, with parts of B and C built in. The first session built the desktop front page, the key for the kind of development, and
the rulings on colour, outlets, days and theme. The second took the desktop back to an independent critic and fixed what they found, built loading, failure, Back and Escape on every
level, gave the report a solid sheet, made the grave palette on its own page, and started on the slow phone. The rest is under "What is unfinished", in the task file's order.

**What was measured when.** Figures marked "second session" were taken after its last edit, except where a line says otherwise. Figures marked T-099 without that are the first
session's, and T-085's are older, on the old colours. Neither was repeated unless a line says so.

## Open it

Serve the repository root (`python3 -m http.server 8921 --bind 127.0.0.1`), then open:

| What | Link |
|---|---|
| Stories, dark | http://127.0.0.1:8921/docs/design/v4/directions/a/ |
| Stories, light | http://127.0.0.1:8921/docs/design/v4/directions/a/?theme=light |
| Stories, latest first | the same page, "Latest" at the top right |
| Stories led by Hindi | http://127.0.0.1:8921/docs/design/v4/directions/a/?lang=hi |
| Widely reported story (politics) | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/narendra-modi-to-visit-united-states-for-g20-sum-8b1019 |
| Business, gold glass | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85 |
| Technology | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/microsoft-cloud-service-outage-affects-indigo-ai-f3710f |
| Long story (877 developments) | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/russia-ukraine-war-39b035 |
| Short story | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67 |
| A report in Urdu | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/russia-ukraine-war-39b035/469447e8/5 |
| A link to a report that is not there | http://127.0.0.1:8921/docs/design/v4/directions/a/#/s/russia-ukraine-war-39b035/ffffffff/0 |
| Grave stories, every subject beside its normal colours | http://127.0.0.1:8921/docs/design/v4/directions/a/grave.html (`?theme=light`) |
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
| Icon and word on a story, a development, a report | the kind of development: what happened, response, talks, reactions, impact, investigation, party politics, people, explainer | the word, always beside the icon |
| Size of a pane on the desktop's front page, in "Most reported" | how many outlets report the story: no pane is larger than the one before it | the outlet count, in large figures |
| Fourteen columns on a pane of the front page | reports on each of the last 14 days, straight in proportion, each story on its own scale, which never closes in on fewer than ten; a tick is a day without one | "89 reports on 14 Dec", the tallest column's count and day; the first and last date on the largest pane; a label for screen readers |
| Length of a bar on the day ruler | reports published that calendar day in India | "12 reports, up to 5 outlets" while scrubbing |
| Colour of a bar | outlets of that day's most widely reported development: 10 or more, 3 to 9, fewer | the same words |
| Space between two days | days with no report | a line that says so |
| Sheet edges under "n more reports" | reports not shown yet | the number |

Brightness now always means outlets. The room no longer dims with a day's number of reports, because that was a second meaning for the same thing.

The colours cast into the room come from the photograph being read (`js/ambience.js`): each one is drawn once, small and soft, tinted 42%
with the subject's own colour, and after that only scaled and crossfaded. They are atmosphere and carry no meaning. "All" among the
subject filters is neutral, because it is no subject's colour.

## The logo (D-44)

The logo is the fixed one: the triangle with its band, from `web/public/brand/`, as drawn. One shared form, `css/logo.css`, for this page and every other; the pages in `screens/` link it
beside `css/tokens.css` and after `css/glass.css`. Nothing was added to or changed in those two files. The files are read from `web/public/brand/` by a relative address, so there is one copy.

```html
<a class="logo" href="#/" aria-label="readPrism.news, all stories"><i></i></a>       the lockup
<a class="logo mark glass chrome" …><i></i></a>                                       the mark alone, on a round of glass
```

| Screen | What stands there |
|---|---|
| Front page, desktop, also while it loads or has failed | lockup, left end of the bar |
| List, phone: Stories, Following, Search, also while it loads or has failed | lockup, top left |
| Story, desktop from 1,360 px | lockup, at the head of the shelf |
| Story, desktop from 1,000 to 1,359 px, and any desktop story beside an open report | lockup, in the story's own bar with "All stories" |
| Story, phone | the mark alone, top left of the opening |
| Report, phone | the mark alone, in the strip of the story left above the sheet |
| Grave specimen page | lockup, top left |

- **It is a link to the stories everywhere,** with the same name for a screen reader, 44 px high. The mark is 26 px (22 px on a phone under 360 px). Gap .42 and words .95 of that, as in
  `web/src/components/Brand.tsx`, which is how the file is drawn. **The address** is the lockup's own words; the page prints it nowhere else.
- **Only the mark is ever used alone, never the words.** It is not drawn in the dock, whose places are the way through a story, nor in a report's header, where it would stand beside the
  outlet's name as if the report were Prism's.
- **It answers a pointer and a press with the ground behind it.** The logo itself is not coloured, scaled, faded or moved, except with the whole pane it stands on.
- **Contrast.** The quiet letters are the weak part. Bright panes passing under the bar took them to 3.5:1 in dark, and the phone's list to 3.6:1 in dark (Civic) and 3.8:1 in light. So the end of a
  glass bar that holds the lockup is closed (72% of `--chrome-solid`, fading out past it), and on the phone's list a soft ground of the same lies behind it. A page that puts the lockup in any `.chrome` bar gets this by itself.
- **At the switch to "Prism News",** when the app is out: replace the two lockup files, and the name in `LOGO` in `js/util.js`. The box keeps its width of 7.625 times the mark whatever the
  words are. "Prism News" in the same type is shorter, so nothing in a bar will move. If the new drawing has another shape than 183 by 24, that one number in `css/logo.css` changes.

## Palette

All values are OKLCH (lightness, chroma, hue) and live in `css/tokens.css`. *Lit* is where light enters, *mid* is the body of the
glass, *far* is the thick corner, *deep* is the same glass unlit, *dim* is the half-lit body in dark. The hue travels through each
pane, warmer where light enters and cooler where it leaves, so a pane holds two or three neighbouring colours instead of one.

| Subject | lit | mid | far | deep | dim | hue |
|---|---|---|---|---|---|---|
| Politics | .87 .085 318 | .67 .185 299 | .62 .185 289 | .30 .135 291 | .43 .19 298 | 300 |
| Civic & Safety | .90 .075 62 | .79 .155 52 | .70 .18 38 | .35 .095 32 | .50 .135 44 | 46 |
| Business & Markets | .97 .11 108 | .87 .165 92 | .79 .16 75 | .38 .082 73 | .47 .098 78 | 90 |
| Sports | .95 .14 124 | .82 .18 146 | .72 .13 164 | .33 .065 164 | .46 .12 150 | 148 |
| Health | .95 .075 171 | .82 .12 186 | .72 .115 200 | .34 .062 200 | .47 .08 190 | 186 |
| Education | .91 .085 209 | .78 .13 224 | .68 .14 236 | .33 .066 233 | .47 .105 226 | 222 |
| Technology | .86 .072 247 | .69 .165 258 | .60 .20 268 | .30 .13 267 | .45 .175 260 | 258 |
| Entertainment | .87 .08 6 | .74 .185 352 | .67 .215 338 | .33 .12 340 | .48 .18 352 | 350 |

No two subjects are nearer than 36 degrees. Politics is a deep violet, which is no large party's colour, and pink belongs to Entertainment (T-099).

The light has four stations in the day, and an hour between two of them gets a mix. The hour may brighten, deepen and lean the subject's hue. It may never
take it nearer to another subject's hue than to its own.

| Subject | dawn, 6 am | noon | dusk, 6 pm | night, midnight | most colour deep in dark glass |
|---|---|---|---|---|---|
| Politics | .74 .16 310 | .81 .15 319 | .60 .235 292 | .46 .24 285 | .225 |
| Civic & Safety | .79 .14 56 | .86 .098 63 | .66 .21 32 | .50 .185 25 | .14 |
| Business & Markets | .86 .16 84 | .94 .16 104 | .77 .16 77 | .62 .13 78 | .113 |
| Sports | .86 .17 136 | .93 .18 123 | .68 .14 162 | .48 .105 163 | .12 |
| Health | .85 .13 178 | .92 .12 172 | .64 .115 199 | .49 .082 199 | .086 |
| Education | .81 .125 216 | .88 .105 210 | .61 .13 233 | .47 .10 233 | .098 |
| Technology | .74 .13 252 | .82 .095 248 | .57 .22 268 | .44 .24 272 | .16 |
| Entertainment | .76 .16 358 | .82 .115 9 | .62 .25 338 | .47 .205 331 | .195 |

The last column (`--bc`) is there because a screen clips a colour it cannot show, and clipping moves its hue: violet light clipped to blue, green to teal. Light inside
dark glass is held at lightness .49 (`--beam`) with no more colour than its hue can hold there. In Business its hue stops at 80 and in Civic it moves 12 degrees toward red, because
yellow at that lightness is olive.

**Checked by `hue.mjs`:** every subject, every half hour of the day, both themes, every place the light is used, both as the browser computes the colour and as an sRGB screen
paints it. All 10,944 readings are nearest their own subject. The closest call is Health's unlit glass, 4.6 degrees from the boundary. The old palette failed 6,777 of 10,176.

| Role | Dark | Light |
|---|---|---|
| Ground | `.155 .016 h` | `.95 .045 h` |
| Text / secondary text | `.975 .008 h` / `.90 .032 h` | `.20 .045 h` / `.40 .055 h` |
| Hue used as text | `.88 .11 h` | `.42 .13 h` |
| Text on lit glass / secondary | `.17 .035 h` / `.215 .045 h` | the same |
| Text on half-lit glass / secondary | `.985 .008 h` / `.945 .025 h` | the two inks of lit glass |

- **Dark ground is nearly neutral** so that yellow and orange stay gold and amber over it. A tinted ground turned them brown.
- **Half-lit in dark** is the hue turned down (*dim*). Business (`.70 .138 82`) and Civic (`.65 .155 45`) are the exceptions: they
  stay bright and carry dark ink, because yellow turned down is brown.
- **Half-lit in light** is *mid* at 50% in white with dark ink, so more coverage always means more colour: white, pastel, full.

### Grave stories

Stories about deaths or war get the same eight hues, quieter. The specimen is `grave.html`, every subject beside its normal colours, in both themes and with solid glass. No real story is
marked: what counts as grave, and who decides it, is not settled here.

- **To use it:** link `css/grave.css` last, and put `data-grave` beside `data-s` on what belongs to the story (its pane, its glass, the report, the day ruler, the room, its part of the dock).
  Never on the page, the list or the front page.
- **Its limit:** in dark, grave lit glass is about as bright as normal half-lit glass, so beside normal stories the brightness no longer tells how widely a story is reported. The number of
  outlets does, as everywhere.
- **Exceptions:** Civic is a burnt orange and Business an old gold with dark words, because both turn brown when they are only dimmed.
- **Measured by its maker, before two small later edits to the page (the lamp's markup and the logo):** no line under 4.5, lowest 4.56, at 390 and 1440, both themes, clear and solid, every state. 18,688 readings of
  hue, all nearest their own subject. The page was looked at again after those edits; the contrast was not read again.

### Contrast measured on the rendered pages (T-099)

The text is hidden and the pixels behind each line are read, at depth and in every state, in headless Chromium. A line fails when its worst 5% of
pixels fall under 4.5, or under 3 for large text (`con.mjs`).

Second session, after the last edit (published 16:33 UTC, read 16:33 to 16:43), with clear glass. 22,446 lines read, none failing:

| | At rest: lines, lowest | Hover, press, focus, selected | Menus and scrubbing |
|---|---|---|---|
| Phone, dark | 1,753, 4.68 | 525, 4.93 | 33, 5.32 |
| Phone, light | 1,753, 4.99 | 525, 4.90 | 33, 6.49 |
| Desktop, dark | 7,921, 4.65 | 915, 4.61 | 94, 5.22 |
| Desktop, light | 7,922, 4.65 | 915, 4.62 | 94, 5.19 |

The logo, on every screen at 320, 390, 1024, 1440 and 1920, with bright and dark panes passing under it, clear and solid glass (`logo.mjs`, 173 readings in each of four runs), none failing:

| | Quiet letters, lowest | Name | Triangle |
|---|---|---|---|
| Dark, clear / solid | 4.94 / 5.07 | 11.62 / 11.94 | 11.63 / 12.37 |
| Light, clear / solid | 4.97 / 4.97 | 14.61 / 14.61 | 13.87 / 14.70 |

The rest of the page with solid glass was last read in the first session: none failing, lowest 4.59. It has not been read since.

- **A fault in how early sessions measured (T-085).** The light under the pointer was painted *over* the words and washed them out on hover and press. Reading the declared
  colour of the words cannot see that. The light now lies under the words, and `ink.mjs` checks that words are painted in the colour they declare. T-099: 164 lines on the
  phone in each theme and 120 on desktop in light, none washed; on desktop in dark one small time, "9:01 am", falls short on hover, because its thin strokes do not reach
  the pure white they turn.
- Lines passing under an edge fade on purpose and were not judged: up to 191 on the phone, 86 on desktop.
- Not on screen where it looked, so not read in their hover and press states: "n more reports" on a clear pane (on desktop also on a half-lit one), a fully lit row in Sports,
  "Follow" in a phone's story, and the phone's "Read at" and next in a report.

## The glass recipe

- **Edge:** a 1 px ring that is bright at the top left, almost gone in the middle and brighter again at the far corner, plus
  inset shadows for a 5 px inner band and a darker foot.
- **Body of a plain pane:** *lit* from the top left, *mid*, and *far* in the opposite corner. No blur, so a list of them costs little.
- **Lit slab over a photograph:** *lit* 40%, *mid* 78%, a mix of *mid* and *far* 88% from top to bottom over
  `blur(20px) saturate(2.4) contrast(.5) brightness(1.5)`. The contrast and brightness pair lifts dark photographs, which is what
  keeps coloured glass from turning muddy.
- **Half-lit slab:** the half-lit colour at 54% to 84% over `blur(20px) saturate(2.2) brightness(.62)`; where the ink is dark (light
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
- **Report:** three parts. The header and the bar that leads out are glass; the sheet that is read is solid, in the subject's own tint (dark `oklch(.245 c*1.2 h)`, light
  `oklch(.988 .009 h)`), with the light of its hour along the top edge. No word of a report's body lies on live blur, in either theme.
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

**Second session, the slow phone.** The long story on the phone, dark, with the processor slowed six times, old and new in turn for two rounds. **The Mac's load was 25 to 130, far above the 12 that the
programme accepts, so these numbers are a direction and not a result.** They are to be taken again.

| | Frames over 20 ms | Over 34 ms |
|---|---|---|
| Before | 55.9%, 51.5% | 7.7%, 9.7% |
| After | 18.3%, 19.0% | 6.5%, 5.8% |

- **What cost most was not live blur.** It was the room's light changing colour: a colour held in a custom property and moved over 1.4 s restyles everything that reads it, on every frame.
  Now two lights lie on each other and one fades up as the other fades down, which the graphics processor does alone.
- **What is left:** the panes of a day being laid out as they come near (74 ms at six times), one relayout of the whole page, perhaps an Indian script's typeface arriving (not proven), and
  a photograph being decoded when the page rests (about 42 ms).
- **After that trace** the panes were made to fill by time, a row at a time while the browser has 5 ms to spare (`SPARE` in `js/story.js`), and the front page's glass lost its live blur. Neither
  change has been timed.

First session, on an unslowed Mac, before these changes:

T-099, the same way, after the last edit, with the Mac busier than in T-085 (load 15 to 60). Two runs of each, both given.

| | Longest frame | Over 34 ms |
|---|---|---|
| Desktop, dark, front page | 33.4, 16.8 ms | 0%, 0% |
| Desktop, light, front page | 33.3, 33.4 ms | 0%, 0% |
| Desktop, dark, long story | 66.7, 33.4 ms | 1.2%, 0% |
| Phone, dark, long story | 50.1, 33.3 ms | 0.9%, 0% |
| Phone, dark, list | 16.8, 16.8 ms | 0%, 0% |

**The cause of the long frames, found this session.** The room takes its colours from the photograph being read. Drawing that photograph small makes the browser decode it on
the page's own thread, up to 46 ms each, and on the front page a new subject also restyled the whole page in the middle of a scroll. Before the change 4 to 7% of the front page's
frames were over 34 ms, the longest 117. Now both wait until the page has been still for 120 ms (`REST` in `js/ambience.js`), so the room changes colour when the reader stops. The long
story had the same cause. The long frames left in its first runs came while the Mac was busiest and were gone in the second, so they are not proven to be the page's own.

With the processor slowed six times, one run each: the front page has one frame over 34 ms (150 ms; before the change seven long tasks and a longest of 283). The phone's long story has
3.0% over 34 ms, the longest 117, and a third of its frames miss 60 a second. That is for item 7, with a real phone.

T-085, before the new colours and the second row of filters:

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

T-099, with the new colours. Taken before the last edit, which changes when the room takes a photograph's colours and not which; the first row was repeated after it, with the same result.

| | Chroma, typical screen | Dullest screen | Change from the screen above it |
|---|---|---|---|
| Phone, dark | .173 | .158 | .033 |
| Phone, light | .072 | .056 | .026 |
| Desktop, dark | .159 | .132 | .024 |
| Desktop, light | .072 | .056 | .020 |

More colour than in T-085, and less change from one screen to the next: the light of the hour now stays nearer its own subject than any other, so it travels less far.

T-085, on the old colours:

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
| Desktop: the pane's own photograph travels with it and gives way to the story's once the two lie on each other; counts and buttons come last | with the pane | 160 ms fade |
| Desktop: the shelf comes in beside an opening story and leaves with it; the day ruler from the right | 585 ms `--smooth` | instant |
| Pointer on a pane of the front page: it rises 4 px and takes a rim, its photograph grows 3.5% | 180 ms, photograph 700 ms `--snap` | light only |
| The panes' places while the stories load | opacity .5 to 1, 1.6 s | still |
| Either one closing, back into the pane or tile it came from | 420 ms `--smooth` | 160 ms fade |
| The same, when the pane is off screen | 160 ms fade | the same |
| Desktop: the outgoing story fades under the new one | 160 ms | instant |
| Desktop: shelf slides out, story moves left | 585 ms `--smooth` | instant |
| j and k through the list | no animation, so repeated presses keep up | the same |
| Pull the report down to close (phone) | follows the finger, can be caught in flight; returns in 520 ms `--flick`, leaves in 320 ms | follows the finger, then at once |
| Dock divides into back, day ruler and follow | 520 ms; its faces crossfade in 220 ms | fade |
| A report's headline travels between tile and report; the two faces crossfade | with the pane | 160 ms fade |
| Folded reports unfold and the panes below make room | 520 ms `--flick`, 28 ms apart; 420 ms `--smooth` | appear in place |
| The light crosses the room to the hour being read, changing colour | 1.4 s `--snap`; the colour changes by one light fading up as another fades down | instant |
| Places waiting for the stories, the reports or a report; a line runs along the foot of the first | breathing 1.6 s, line 1.3 s, for as long as it takes | still, the line whole |
| "Try again" pressed | the places come back at once and stay at least .5 s, so the press is seen even when the answer is the same | the same, still |
| The room takes the colours of the next photograph | 1.2 s crossfade | instant |
| Order or language changes inside a story | 320 ms, 18 px | instant |
| A photograph fails and its space closes up | .42 s | instant |
| Room changes hue | .9 s | instant |
| The pane being read takes the light on its rim | .45 s fade | instant |
| Photographs drift behind their glass while scrolling | ±6.5%, opening photograph 14% | off |
| Filtering the list | 480 ms move; panes from off screen arrive in 320 ms | instant |
| Next or previous report | 300 ms, 26 px | instant |
| Order changes, on the list or the front page | as filtering | instant |
| Theme change, top to bottom like a blind | .62 s | instant |
| Press / menus from their button | 120 ms, scale .94 to .982 / 280 ms `--smooth` | no scale on panes and pills / fade |

## The desktop front page, and how it relates to the list and a story

- **What a reader sees first** is the front page (`#front`, `js/front.js`): all the stories as panes of glass, the most widely reported largest. There is no list column and no
  story open. The page starts with the date, the number of stories, the order, and the subjects. No sentence explains it (see the second critic).
  A pane says: the story, the development it opens on (icon, word, time and that development's own title), outlets, languages, and its fourteen days. "Latest" is the order of those times.
  A photograph more than two days older than that development has its own day in the credit, here and in the opened story: "Photo: …, 13 Dec".
- **Opening a story** grows it out of its pane, photograph and headline first, while the shelf of all the stories (408 px, the same order, the same filters) slides in from
  the left. The front page stays behind, out of reach. From there, stories open from the shelf.
- **Going back** is the same move the other way. Escape, "All stories" at the top of the shelf, the wordmark and the browser's Back all go up to the front page, however many
  stories were opened from the shelf.
  It is where it was left, and focus is on the pane of the story just closed.
- **A link** to a story opens it with its shelf. Going up from it leads to the front page.
- **Two orders.** "Most reported" is the default: size is rank. In "Latest", place is time, so size stops being rank; only brightness
  still counts outlets. The choice is kept, and the phone has it too.
- **Stories that have gone quiet** (no report in the last 14 days; 3 of the 28) stand under "Earlier" at the end, as slim rows, so a story of October is not the size of today's.
  The phone and the shelf have the same group, because all three come from one function (`groups()` in `js/list.js`).
- **The mosaic** is twelve columns. `plan()` gives sizes for any number of stories so that every row is full and no pane is larger than the one before it. `plan.test.mjs`
  checked 4,180 cases (every count from 1 to 60, every split between ten outlets and fewer, both widths, and 400 random "Latest" orders), and `front.mjs` measures the
  panes as drawn. Stories under ten outlets are slim rows. Rows grow with their words, so no story's headline is cut, in Urdu either. A development's title is held to
  two lines, one on a slim row.
- **The glass stays off the subject of the photograph.** The picture fills the part of the pane that is not covered (72% of the height; 84% on the lead; the right half of a wide pane) and ends just under the
  glass. From there its own colours go on, from a copy of it eight pixels across (in `data/index.json`), which is also what is there until it has loaded.
- **The panes' glass has no live blur.** Behind the tint lies the same eight-pixel copy, so nothing is blurred by the browser while the page scrolls. The bar, the shelf and the story still use live glass.
- **The room is lit by the panes,** each in its subject's colour, as a shadow that is painted once and scrolls with it.
- **A photograph that does not load** leaves a pane drawn as plain coloured glass from the start (`error` in `js/front.js`). With the photographs, this is the only plain pane.
- **Subjects** are clear glass with a point of colour, and only the chosen one is filled: nine full colours in one row came too near a rainbow. The phone keeps A's filled ones,
  because it shows two or three at a time.
- **Loading** shows the panes' places at their real sizes: in grey on a first visit, because no story means no subject, and in the light the reader left on a later one. **If the
  stories do not load** it is said in the same place, with "Try again" focused. It asks again without leaving the page.
- **Keys:** Tab reaches "Skip to the stories" first; j and k move between panes; Enter opens; Escape goes up.

## The two compositions

- **Phone:** one full-width column that changes rhythm (a tall lead that ends above the dock, photograph panes, plain lit panes,
  rows). A dock under the thumb holds Stories, Following, Search and Settings; in a story it becomes back, day ruler and follow; in
  a report it becomes back, "Read at" the outlet, and next. The story and the report are layers over the list.
- **Desktop:** the front page above, then a story in its room with the shelf floating over it. The hour of each development is a tag on its pane's left edge (and not repeated
  inside the pane), the date is a glass tile, small panes sit in pairs when their heights are close and each ends where its words end, and the day ruler runs down the right
  edge (hidden on stories of three days or fewer; on a rail of 14 days or fewer each bar has its number). In light, the opening photograph is a framed window instead of a full
  bleed. From 1,360 px the shelf stands beside a story, and a report opens as a pane on the right while the shelf slides away. From 1,000 to 1,359 px there is no shelf beside a
  story, because the story was cut off there: "All stories" stands above it, and beside an open report the story is laid out again, narrower, with what was pressed kept at its
  height. From 1,760 px up to three small panes share a row and a report's own row has three columns.
- **Three levels, one entry each in the browser's history:** the stories, a story, a report. Back in the browser, Back on the page and Escape all go up one. Another story from the
  shelf, and the next report, take the place of the one before. A link puts the levels above it behind it. Chrome skips such entries until the reader has touched the page, so Back
  on a link nobody has touched yet leaves the site, as it does on every site.
- **A story remembers** its order, its language, its kind and what was unfolded while the page is open. Choosing another reading language clears the language, and only that.
- **Keyboard:** Esc goes up one level (report, story, list), arrows change report, j and k move through the list, Home and End work in menus, focus returns to the
  pane or tile that was opened. The browser's Back and Forward return to the place the reader left, in the list and in the
  story.
- **Beside a report:** "Just before this" and "Just after this" show the neighbouring developments' first report, in that outlet's
  own words with its name, time and photograph. Prism's headline is never put above an outlet's name.
- **Scripts:** Mona Sans for Latin, the Anek family for nine Indian scripts, Noto Nastaliq for Urdu. Each script carries its own line height (`--lh` in
  `css/tokens.css`: Urdu 2.4, Odia and Telugu 1.44, the others 1.34). Choosing a reading language
  replaces a story's headline with an outlet's own headline in that language, with credit; stories without one come after a divider.

## The data

- 28 stories. 27 were read from Prism's public API on 2026-12-22 (673 developments). The Russia–Ukraine story comes from
  `docs/design/v3/screens/story/data/stories.js`, read 2026-12-20. It shows 877 of its 878 developments, because one had no report
  in that file. `read_at` in `data/index.json` is the time the files were built, not the time of reading.
- The third session added photograph addresses to 1,366 of that story's 1,751 reports (721 developments have at least one). They were read
  from Prism's public API on 2026-12-22 and matched by article link. Nothing else in the file changed.
- NDTV and Manorama refuse to serve their photographs to other sites (403), so `js/data.js` drops those addresses and the rows stand
  without a picture. Of 32 picture hosts sampled, only these two failed.
- **Outlets are counted by publisher,** as the API counts them, and rows print the publisher with the edition after it: "BBC · Telugu". The number printed is the number of
  publishers the rows name, in 28 of 28 stories (the Russia–Ukraine story: 46 feeds, 33 publishers, 33 printed). For each of the 673 developments read from the API, the publishers
  counted here equal its own `source_count`.
- **Is the publisher available for each report? Yes.** `SourceRef.publisher` is on every report of `GET /events/{id}`, and also on `GET /sources`. It is a key, not a name to print:
  no feed of the BBC carries the publisher's own name, so its name here was written from the key. The API needs a small `publisher_name`.
- **A day's reports** are those published on that calendar day in India, whichever development they belong to. A development stands on the day it began.
- **The kind of a development** is the record's own `facet`. The front page and the list print the kind of the development a story opens on (`new` in `data/index.json`).
- Nothing is invented: counts, headlines, statements and links are the record's. Story photographs were chosen by hand from the
  images the API lists, and each opened story credits its outlet with a link.
- The fourth item of each story's `photo` in `data/index.json` is a focal point set by hand, so faces are not cropped. The real
  product would need one computed for each photograph.

## References used

For the desktop front page (T-099):
- [NYT front page](https://mobbin.com/screens/cebaf6e8-d7fc-4fcb-a050-1dc9607724dc): one lead of about two thirds, then steps down; the photograph's credit small, inside it.
- [Farfetch Tech](https://mobbin.com/sites/sections/bb0c9b72-80a7-4680-9496-386752a3b302): rank read from width and from having a photograph.
- [Matter](https://mobbin.com/screens/d2a723f2-d379-4900-8131-b2a679760e8b): a plate of colour at the foot with more than half of the photograph clear.
- [Going](https://mobbin.com/screens/11e20868-bb75-4ff5-92bc-9e7dc5dbc9ff): slim rows as the end of an uneven list.
- [Perplexity Discover](https://mobbin.com/flows/78dcd39e-9c68-4c35-b15a-b35631fa89ad): a count at the foot of every tile. Its sizes follow a pattern and not the count, which this page avoids.
- [Apple Newsroom](https://mobbin.com/sites/sections/dfca67a3-ecd3-4204-b091-74b9370f04da): words in the lower third of the photograph.
- [Etsy](https://mobbin.com/screens/060b84d1-a334-4e7e-94e6-85801de20219): filters in one row that scrolls sideways, the order at the right.
- [Perplexity, an article](https://mobbin.com/screens/fa28b1b4-e249-46f0-a225-087a1c36e00b): a way back with its destination written on it.
- [Evernote](https://mobbin.com/screens/51d8de51-7e4c-4775-9a55-d78faf93b199): a list about a quarter wide beside the reader, the open item raised.
- [OpenAI usage](https://mobbin.com/screens/b781c7ac-618d-4946-9ef2-808f6f933d71): label, large figure, columns; only the end dates; a day of nothing is a tick.
- 21st.dev [bento grid](https://21st.dev/@luv-jeri_c92deb60/components/bento-grid) and [sparkline](https://21st.dev/@bklitai/components/bklit-sparkline): unequal panes with no holes; about 18 columns stay legible. Looked at, not copied.
- No reference shows a mosaic turning into a side list, so that move is this design's own.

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

Skills used (T-099 used all but `design-taste-frontend` and `impeccable`): `apple-design`, `emil-design-eng`, `design-taste-frontend`, `impeccable`, `ecc:liquid-glass-design`, `unslop:unslop`.

## What the React Native app takes further

The app keeps this system: the same subjects and colours, the same lit, half-lit and clear glass by outlets, the same three levels, and one way up from each. It goes further where a hand on
the glass can do what a page cannot. Nothing here is built; numbers marked C were measured in direction C's prototype, in a browser.

### 1. Travel through depth, inside a story (from C)

On the web a story is a column that scrolls. In the app it can also be a stack: the development being read stands in front, the older ones go back into the distance behind it, each
showing its time, its first line and a small picture.

- **Drag down to go back in time,** flick to go further. The point under the finger stays under it (C: within .9 px over 162 px), the pull stretches at both ends of the story, and letting
  go carries the finger's speed. A slow drag of 160 px moves one development and a flick of the same length moves three (C).
- **The move** is a spring of .4 to .85 s by distance, with no overshoot, or a slight one after a flick.
- **What changes from C.** The ground keeps the subject's colour; C's colour for each month is not taken. The light still stands at the hour of the development in front, so it crosses the
  room as the reader travels. Lit, half-lit and clear mean outlets here too.
- **The column stays,** as the other way to read the same story, and is the one a screen reader gets. Nobody outside the project has tried the stack, so it should be tested with readers
  before it is the way a story opens.
- **With reduced motion** the next development fades in, in 160 ms; the drag still follows the finger.
- **Limits to hold.** At most five panes drawn at once, their photographs already at the size shown. The panes behind are small, so they carry a picture blurred beforehand, never live blur.

### 2. The month dock that is dragged

The day ruler in the dock, one bar for each day, becomes something held. The lens stays where the finger took it (C: it moves after 3 px and follows .26 s behind) and the story follows.

- **A tick for each day that has reports, a firmer one at a new month, a soft stop at both ends.** A day without a report passes in silence, so an empty week is felt as well as seen.
  The phone's own setting for touch feedback is obeyed.
- **Let go with speed** and the lens runs on and settles on a day that has reports, never on an empty one.
- **Pull the dock up** to see whole months: the same bars, one row for each month, for a story of 90 days or more. New here, not in A or C, so it needs a drawing first.
- For a screen reader it is one adjustable control: swipe up or down for a day, and it says the date, its reports and its outlets.

### 3. The pane that becomes the story, and the row that becomes the report

On the web the story's layer is cut to the pane's shape and grows, so the pane only seems to become it. In the app it is one object all the way: photograph, glass and headline each travel
from where they were to where they will be, with nothing crossfaded.

- **It can be caught in flight** and thrown back, or on.
- **Swipe from the edge** and the story shrinks into its pane under the finger. Let go early and it returns. This is the platform's own way back, so it goes up exactly one level, like
  Back and Escape on the web, and on Android it is the predictive back gesture.
- **Swipe sideways** in a report for the next report of the same development.
- **Hold a pane** to look into the story without leaving the list. This replaces what a pointer gets by resting on a pane.

### 4. Motions held back on the web

| Held back | Why, on the web | In the app |
|---|---|---|
| Travel through depth | it takes the scroll away from the browser, and find in page, the keyboard and a screen reader suffer | section 1 |
| Glass that bends what is behind it, on every pane | only Chromium can, so only the dock's rim has it | the system's glass on iOS 26 and later; Skia where that is missing and the phone can carry it |
| Light that leans with the phone | a page must ask permission to read the tilt | a few degrees on the pane being read; off with reduced motion |
| The room taking a photograph's colours while it scrolls | drawing the photograph costs up to 46 ms, so the page waits until it is still | worked out once, when the photograph is loaded, off the thread that draws |
| Ticks under the finger | Safari does not offer pages the phone's vibration | sections 2 and 3 |
| Photographs that drift far behind their glass | held to ±6.5% | ±10%, tied to the scroll on the drawing thread |
| Panes parting further as reports unfold | every pane below is laid out again | the same spring, on positions already known |

### 5. Which glass on which phone

- **iOS 26 and later:** `expo-glass-effect` for the dock, the report's header and the menus. Its glass vanishes if it or anything above it is faded below full opacity, so these parts arrive
  by moving and growing. The tint is the subject's.
- **Older iOS, and Android 12 and later:** `expo-blur`. On Android it blurs one named target behind it, which suits this design: the room and the list are the target.
- **Android 11 and older, "reduce transparency", and any phone that drops frames:** the solid glass this page already has. The look is held by colour and light, not by blur.
- **Panes in a list or a timeline never use live blur,** on any phone. Here they do not either.
- **To measure on the floor phone before the design is fixed:** the long story by flick, the dock dragged end to end, the pane opening and caught half-way, five panes of the stack. Each
  should hold 60 frames a second.

### 6. The same in both, and to be kept the same

Colour, hour light, counts and the words of every state come from one source for both. Loading, failure and "Try again" stand in the same places. The levels are the same three, and what a
story remembers is the same. A followed story can also be a Live Activity on the lock screen, by the same rule of lit, half-lit and clear.

Sources for section 5, read 2026-12-22: [expo-glass-effect](https://docs.expo.dev/versions/latest/sdk/glass-effect/), [expo-blur](https://docs.expo.dev/versions/latest/sdk/blur-view/).

## What the independent critic said of the desktop front page, and what was done

An Opus critic who had not built it called the first screen strong and the composition worth keeping, and the page not ready. All ten of their must-fix points were acted on:

| Said | Done |
|---|---|
| Panes without a photograph look like plastic | every large pane has its photograph, and stories under ten outlets are slim rows |
| The key at the top claims things the page does not do | rewritten to what is true; columns are straight in proportion and print what the tallest stands for |
| The largest pane names a topic, and its glass hides the picture | the newest development is larger there; the glass is about 150 px high, from 234 |
| Three stories with no report for weeks look current | they stand under "Earlier", on the phone too |
| A kind without the development it belongs to says little; "Politics" is printed twice | the development's title is beside it; the kind is "Party politics" |
| Nine filled filters in a row come near a rainbow | on the desktop, clear glass with a point of colour |
| Glass lies over faces | the picture ends just under the glass, which covers 56% of a pane at most |
| The opening move loses the photograph and squares the corners early | the photograph travels, corners stay round, words come last |
| Loading shows other shapes than the page, on a green ground | the same shapes, in grey |
| Words are cut by the bar at the top | they blur out before it |

Not done, on purpose: less colour in the dark (the founder chose the look), rewriting headlines from Title Case (they are the record's own words), and removing an outlet's
mark that is part of its photograph. The page was not shown to the critic again after the fixes.

## What the second critic said, and what was done (second session)

Another independent critic, who had built nothing here, saw 24 frames at 1024, 1440 and 1920 in both themes and then used the page. No banned imagery was found. Their report is
`.context/tmp/t099/critic2/report.md` (not committed).

**Is the sentence under the date needed? No, and no key anywhere.** It explained something the first three screens do not show, and in the light theme it was not true to the eye. The counts
are on every pane. The one fact that would have been lost, what the columns count, is now on each strip: "89 reports on 14 Dec".

| Must fix | Done |
|---|---|
| From 1,000 to 1,279 px the open story is cut off | under 1,360 px no shelf stands beside it, and the story has the window |
| At 1024 counts are printed over photographs, and credits end in dots | every count stands on its pane's glass from 1,000 to 1,920 px, and a credit too long for its place takes two lines. 896 panes read at eight widths in English and Urdu: in two (the lead in Urdu at 1,000 and 1,024) the boxes of two lines meet, with a clear gap to the eye |
| The lead's photograph is 83 days old and says nothing of it | 23 of the 28 photographs were chosen again, from the story's own latest reports. One more than two days older than the news on its pane prints its day |
| A pane's line of news is not what opens (5 of 28 stories) | the pane prints the development the story opens on: its kind, its time and its own title |
| An opened story shows a poster, not its reports | the glass starts higher, the order and Follow share the line with the counts, and languages are one menu. The first report is at about 595 to 635 px on a phone, 490 at 1024 by 768, 580 at 1440 by 900 and 655 at 1920 |
| At 1920 a quarter of the open story is empty | three small panes abreast and three columns of reports from 1,760 px. The critic asked for a fixed third column with the newest report open on arrival; the advisor's ruling was three abreast, so that a story still opens on its time |
| "ReactionsThe only report" runs together | a gap, on one baseline |


| Worth doing | Done |
|---|---|
| Mirrored photographs at the edges of the glass | gone. Past its end the photograph goes on as its own colours, a copy eight pixels across, so nothing of the picture is seen twice |
| Credits on heads | they stand just above the glass, at the right. At 1440 one still lies on a chin (the Karjat pane) |
| The date outranks the news | 44 px instead of 78, and the first pane starts at 208 px instead of 268 (1440) |
| The first screen is one colour | every pane lights the ground round it in its own subject's colour |
| Wide panes at 1920 keep small type | their English headlines are 30 px from 1,680 px |
| A seam across the top | gone |
| A short story's rail has no days | each bar has its number on a rail of 14 days or fewer |
| Slim panes cut the news | two lines from 1,240 px; at 1,024 still one, and most are cut |
| "5 more reports" is a tall empty tile | 84 px, at the top |
| Light, deep in the war story: lilac on lilac | the ground has about half the colour, the cards are as they were |

Faces in the opening photograph, found on the way: the photograph is held to 38% of the window's width, so in dark at 1440 six portraits are clear of the title where they were half under it. Two mouths are still covered
(the Karjat story and the visit to Varanasi).


## What the fourth session of T-085 changed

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

## Fifth session of T-085, 2026-12-22: the fixes before showing it

Three items from the advisor's list, and nothing else.

**1. Lines of Urdu printing over each other.** The general rule for "not English" outranked every Urdu rule, so Urdu took a Latin-like line height in the report
headline, the quotes, the list, the opened story's headline and the timeline. Now the script carries its own line height and the general rule only reads it.
Checked by drawing each line of a headline alone and counting the pixels two lines share, for up to 60 headlines or quotes of each of 12 languages in each place:

| Texts with lines that share ink | Phone: before, now | Desktop: before, now |
|---|---|---|
| Urdu | 622 of 699, **2** of 758 | 379 of 444, **3** of 542 |
| The other eleven languages | 218 of 5,284, **13** of 5,723 | 89 of 3,495, **7** of 4,242 |

"Now" covers one more place on the phone and two more on desktop, hence the larger totals. The other scripts had the same fault more faintly, mostly Odia and Telugu in
list headlines, so they were given room by the same rule. What is left is marks that graze each other, except the one Hindi headline listed under Open.

**2. Back on a desktop.** With no story in the address, the page kept whichever story was open. Now `#/` shows the first story, as it does on arrival (since T-099 it shows the front page). The list,
and the story beside it, return to where they were left; focus returns to the pane that was opened; Forward returns to the place in the story. Escape goes from a
report to its story and from a story to the list, also after several stories or after arriving by a link. In the search field it leaves the story alone.
Not kept: reports unfolded, a language chosen or the order changed inside a story that was closed. `back.mjs` has 48 checks over both sizes; 11 of them failed before.

**3. Real Safari.** Safari 27.2 on this Mac, 1324 px wide, and three 390 px frames in one page. `safaridriver` was refused because remote automation is off, and no setting was
changed; pages were opened with `open` and photographed with `screencapture`. Safari paints the glass: photographs blur and tint under the slabs, the shelf, the dock and
the soft top edge blur what is behind them, and no words show through an open report, in dark and light. Beside Chromium at the same size the layout and the glass match;
exact colours were not compared. The dock's bent rim is Chromium only, as before. The Back journey was also run inside Safari and passed. Photographs only: how
smoothly it scrolls and moves there was not judged.

**After the last edit** (`css/tokens.css`, a comment; before it `js/main.js`): 24 behaviours and 48 Back checks, no failures; contrast as in the table above, no line failing.
One run of the 24 stopped on a time limit while the Mac was overloaded; run alone it passed. Scripts added: `lines.mjs`, `need.mjs`, `back.mjs`, `ur.mjs`, `final5.mjs`,
and `safari/`.

## What is unfinished

### What comes next, in the task file's order

- **Item 5, grave stories:** the palette and its specimen are made; nobody but their maker has judged them. No real story is marked.
- **Item 6, faults carried over:** the Hindi headline whose lines touch is not looked at yet. The rest is done: a speaker is named once (31 of 3,270 statements repeated the name),
  the marker under the chosen order waits for the typeface, and a story remembers what was chosen and unfolded in it. The long frame in the long story is smaller, not gone (see Scroll).
- **Item 7, the floor phone:** the largest cost is found and removed; the rest is under Scroll. Still to do: the page's own switch from live blur to a blurred picture. A rule to try: count
  the frames of the reader's first second of scrolling, and if more than one in ten takes over 34 ms, switch and remember it. The list and the front page slowed, Safari on an iPhone and a
  real Android are not measured.
- **The skills pass and a third look:** `design-taste-frontend`, `emil-design-eng`, `apple-design`, `impeccable`, `ecc:liquid-glass-design` and `unslop:unslop` were not run on this
  session's work, and no critic has seen it.

### Open since the first session

- The API needs `publisher_name` beside `publisher`. The prototype's names were written from the key.
- The point each photograph is centred on was set by hand for these 28 stories, and differs for nearly every one. The real page needs it from the picture itself, or a rule.
- Some outlets' pictures have words or a mark in them, which the crop can cut.
- From 1,000 to 1,239 px the wide panes are narrow and their glass covers more (69% of the width, against 58%).
- On a phone the opening photograph of the G20 story shows the sign and neither of the people. The point it is centred on was set for the front page's wide pane.
- On a phone, a word of the story shows faintly behind the mark in the strip above an open report.
- In light on desktop the short day ruler is a dull grey where it lies over a black photograph (T-085).

### Checked, and how

After the last edit, on the published page, in Chromium by script, with the Mac's load between 17 and 55:
- `front.mjs`: 47 behaviours of the desktop, none failing: order, sizes as drawn, filters, both orders, search, opening, going back by Escape, button, logo and browser, focus, links, reduced motion,
  photographs blocked, the window made narrow and wide again, counts against rows, kinds, the calendar day.
- `jour.mjs`: 80 behaviours at 390 and 1440, none failing. "Try again" pressed for the stories, a story and a report, failing a second time and then succeeding, without leaving the page, also from the
  phone's dock; Back, Escape and the buttons after a direct link; a report and a story that are not there; next and then Back; what a story remembers; a speaker named once; photographs blocked; loading and
  opening a report with reduced motion.
- `con.mjs` and `logo.mjs`, as given under Contrast. One logo on every screen, 44 px high to the touch, with room beside it.
- `plan.test.mjs`: 4,180 arrangements, none with a hole or out of order.
- Looked at in frames: front page, phone list, story and report at 390 and 1440 in both themes, six opening photographs, the head of the grave page. No sideways scroll in any.
- 21st.dev `check` on the changed styles and markup: nothing to fix. Nothing was copied.

Just before the last edit (which held the opening photograph lower on desktop and corrected the time in the front page's closing line): the front page at 1024 in light and 1920 in dark.

### Owed: checks the next session runs first

They were not run because the machine was promised to another project from 16:45 to 17:30 UTC. From `.context/tmp/t099/`, one browser at a time (`./lk.sh node …`):
1. **Solid glass:** `con.mjs 390/dark 14 solid`, and the same for `390/light`, `1440/dark`, `1440/light`.
2. **The grave page:** `grave/con-grave.mjs`, 390 and 1440, both themes, clear and solid.
3. **Frames** at 320, 768, 1024 and 1920 in both themes of front page or list, story and report; loading and failure in place at 390 and 1440 (`st.mjs` with `wait=` and `fail=`), looked at and not only pressed.
4. **Reduced motion** on every screen (`../t085-a/rm.mjs`), words washed over (`../t085-a/ink.mjs`), hue (`hue.mjs`, because the front page's room light is new).
5. **Urdu lines** at the new size (`../t085-a/lines.mjs`), and the Hindi headline of item 6.
6. **Every timing,** with the load under 12: `perf.mjs` for the long story, the list and the front page, old (`base2/`) and new in turn, and one unslowed run of each.

### Not checked at all

- Safari since the front page was built, Firefox, a real phone, a screen reader, `prefers-contrast: more`.
- T-085's scripts of phone gestures and quick reversals were not run again.

Frames are in `.context/tmp/t099/final/` (not committed), named by width, theme and screen; the first session's are in `final/first-session/`.

The scripts are in `.context/tmp/t099/` (`jour.mjs`, `logo.mjs`, `perf.mjs`, `st.mjs`, `front.mjs`, `con.mjs`, `hue.mjs`, `plan.test.mjs`, `data.mjs`, `move.mjs`, `shots.mjs`) and `.context/tmp/t085-a/` of the workspace, not committed: `contrast4.mjs` (contrast), `ink.mjs` (words washed over), `alive.mjs` (colour down the
story), `light.mjs` (light against pane), `needle.mjs` (day marker), `pairs.mjs`, `states.mjs` (sheet of control states), `scroll.mjs`, `bugs.mjs`, `gest.mjs`,
`cine.mjs` (films), `solid.mjs`, `rm.mjs` (reduced motion), `abort.mjs` (failures), `hosts.mjs` (picture hosts), `final.mjs`.
