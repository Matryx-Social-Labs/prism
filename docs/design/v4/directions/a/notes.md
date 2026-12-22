# Direction A · Light through glass

T-099 (D-43), begun as T-085 (D-42). This file is also the Handoff. Last updated 2026-12-22, after the third session of T-099.

**State:** the founder chose this direction as the base, with parts of B and C built in. The first session built the desktop front page, the key for the kind of development, and
the rulings on colour, outlets, days and theme. The second took the desktop back to an independent critic and fixed what they found, built loading, failure, Back and Escape on every
level, gave the report a solid sheet, made the grave palette on its own page, and started on the slow phone. The third gave the page a form for slow phones that it changes to by itself, ran the
skills and a third critic, corrected the opening photographs, and was reading everything again when the work was **paused at 19:05 UTC on 22 December**. What that reading covered, and what it still owes, is under
"What is unfinished".

**What was measured when.** Each table says which session took it. Figures marked T-099 without a session are the first session's, and T-085's are older, on the old colours. Neither was
repeated unless a line says so.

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

The slow phone's form can be seen anywhere: run `localStorage['a.slow']='true'` in the console and load again. Settings, "Clear", undoes it.

Fonts come from Google Fonts and photographs from the publishers' own servers, so it needs a network connection.

## The idea in three sentences

Every story is a pane of coloured glass, and its colour is its subject. How brightly the glass is lit is how many outlets
report it, always with the number printed on it. Opening a story takes you into a room lit by that colour and by its
photograph, where the reports are laid out in time and the light stands where the hour you are reading is.

## What carries meaning

| Seen | Means | Also said in words by |
|---|---|---|
| Hue of lit and half-lit glass, date tiles, the ruler, the foot of clear panes | the story's subject (eight) | the subject's name, on every pane, row and opening |
| Lit, half-lit or clear glass, on stories and on each development | 10 or more outlets, 3 to 9, 1 or 2 | "21 outlets" |
| Where the light stands in the room, and its colour | the hour of the first report of the development being read, India time: left at midnight, high at noon, right at night | the time on each pane |
| Where light enters each development's pane, and its colour | the hour of its first report, on the same scale | the time on the pane |
| Light on a pane's rim and in the air round it | this is the pane being read; with a report open on a desktop, the pane that report is from | (none needed: it is where the reader is) |
| How a date tile is lit | outlets of that day's most widely reported development | the counts on the panes under it |
| Icon and word on a story, a development, a report | the kind of development: what happened, response, talks, reactions, impact, investigation, party politics, people, explainer | the word, always beside the icon |
| Size of a pane on the desktop's front page, in "Most reported" | how many outlets report the story: no pane is larger than the one before it | the outlet count, in large figures |
| Fourteen columns on a pane of the front page | reports on each of the last 14 days, straight in proportion, each story on its own scale, which never closes in on fewer than ten; a tick is a day without one | "89 reports on 14 Dec", the tallest column's count and day; the first and last date on the largest pane; a label for screen readers |
| Length of a bar on the day ruler | reports published that calendar day in India | "12 reports, up to 5 outlets" while scrubbing |
| Colour of a bar | outlets of that day's most widely reported development: 10 or more, 3 to 9, fewer | the same words |
| Space between two days | days with no report | a line that says so |
| "8 on this day" on a development | it has more reports than its whole day, because it went on: how many are of that day (43 of the 1,550 developments) | the words |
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
- **Measured:** by its maker in the second session, no line under 4.5, lowest 4.56, at 390 and 1440, both themes, clear and solid, every state, and 18,688 readings of hue all nearest their own subject. In the third its markup was
  brought up to the product's, and then only clear glass at rest was read: none failing in the four runs, lowest 4.76. Its states, solid glass and hue have not been read since that change.
- **The third critic did not pass it:** Business, Civic and clear glass have to be drawn again (see the critic's section).

### Contrast measured on the rendered pages (T-099)

The text is hidden and the pixels behind each line are read, at depth and in every state, in headless Chromium. A line fails when its worst 5% of
pixels fall under 4.5, or under 3 for large text (`con.mjs`).

Third session, on the page as it is now (read 19:01 to 19:08 UTC): 18,203 lines, none failing. The last three rows are older and still owed.

| | At rest: lines, lowest | Hover, press, focus, selected | Menus and scrubbing |
|---|---|---|---|
| Phone, dark, clear | 1,788, 4.68 | 543, 4.93 | 33, 5.29 |
| Phone, dark, solid | 1,788, 4.68 | 543, 4.91 | 33, 6.75 |
| Phone, light, clear | 1,788, 4.99 | 543, 4.90 | 33, 6.52 |
| Phone, light, solid | 1,788, 4.93 | 543, 4.90 | 33, 7.74 |
| Desktop, dark, clear | 7,733, 4.62 | 924, 4.62 | 90, 5.24 |
| Desktop, light, solid (third session, before the critic's fixes) | 7,916, 4.58 | 924, 4.62 | 94, 5.19 |
| Desktop, light, clear (second session) | 7,922, 4.65 | 915, 4.62 | 94, 5.19 |
| Desktop, dark, solid (third session, before the critic's fixes) | 6,069, 4.57 | not read | not read |

The logo, second session, on every screen at 320, 390, 1024, 1440 and 1920, with bright and dark panes passing under it, clear and solid glass (`logo.mjs`, 173 readings in each of four runs), none failing:

| | Quiet letters, lowest | Name | Triangle |
|---|---|---|---|
| Dark, clear / solid | 4.94 / 5.07 | 11.62 / 11.94 | 11.63 / 12.37 |
| Light, clear / solid | 4.97 / 4.97 | 14.61 / 14.61 | 13.87 / 14.70 |

- **A fault in how early sessions measured (T-085).** The light under the pointer was painted *over* the words and washed them out on hover and press. Reading the declared
  colour of the words cannot see that. The light now lies under the words, and `ink.mjs` checks that words are painted in the colour they declare. T-099, third session: 180 lines on
  the phone in each theme, none washed. Second session: 120 on desktop in light, none washed; on desktop in dark one small time, "9:01 am", falls short on hover, because its thin strokes do not reach
  the pure white they turn.
- Lines passing under an edge fade on purpose and were not judged: up to 193 on the phone, 86 on desktop.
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
- **Bent rim:** the dock's parts bend what is behind their edge with an SVG displacement map (bezel 22, scale 64, blur 9). Chromium
  only; other browsers get the plain chrome.
- **Solid glass:** one set of rules, `[data-glass=solid]`, used for the reader's setting, `prefers-reduced-transparency`, and browsers with
  no `backdrop-filter`. Surfaces keep their colour and light and lose what is behind them. `prefers-contrast: more` also closes the glass, and strengthens edges and
  secondary text.
- **Page edges on the phone** are a masked `blur(14px) saturate(1.5)`: words go out of focus and the room's light stays. There is no strip of colour.
- **A trap in the CSS:** the light theme's `[data-theme=light] [data-s]` block outranks a single class, so rules that set a pane's
  ink are written `:root .lit` and `:root .half`. Without `:root`, light text goes pale again.

### The slow phone's form, and how the page chooses it

A phone that cannot keep up gets the same design without live blur. Nobody has to find a setting.

- **What changes:** every surface that blurred what is behind it takes the solid form, except that glass over a photograph keeps the photograph's own colours, from the eight-pixel copy that the
  front page uses (`.soft`; `data-soft` on the page). Lists, the opening of a story and the front page look nearly the same as with live blur. The dock, the report's header and the menus are plain.
  A blurred area on the phone's list goes from 16 to 0.
- **The rule** (`js/smooth.js`): the frames of the first second in which the page really moves are timed, once for the list, once for the front page and once for each story opened. If more than one in ten took over
  34 ms, live blur is off from then on, and the device remembers it. Fewer than 20 frames decide nothing.
- **When:** the change waits until the page has been still for 120 ms, so it is never seen in the middle of a scroll.
- **The reader can overrule it.** Settings says "simpler on this device" beside "Clear"; choosing "Clear" again brings live blur back and measures again. "Solid" always wins.
- **Tests:** `node --test docs/design/v4/directions/a/js/smooth.test.mjs`, 11 tests of the rule; eight faults put in on purpose were each caught. In a real browser, 18 checks of the change at 390 and 1440: none left blurring in the list, a
  story or a report, remembered after a reload, and undone from Settings.
- **Its limits.** Safari scrolls on a thread of its own, so an iPhone can drop frames that this rule cannot see. And slowing a Mac's processor does not imitate a weak graphics chip: no run here came near one in ten,
  so **the limit has never been met by a real device.** It is to be set on the floor phone.

### Scroll smoothness, measured

**Third session, the slow phone, with the Mac's load between 8 and 12.** Dark, headless Chromium on the M1 Pro's own graphics, the processor slowed six times, old and new in turn. Each pair is one run: the share of
frames over 20 ms, then over 34 ms. This replaces the second session's table, which was taken with a load of 25 to 130.

| Slowed six times | Before the second session | After it | Now | Now, slow phone's form |
|---|---|---|---|---|
| Long story, phone | 22.6 / 1.6, 18.7 / 1.6 | 5.5 / 0.9, 9.0 / 1.9, 8.1 / 1.9 | 4.1 / 1.4, 5.5 / 1.4, 11.8 / 2.0 | 4.1 / 0.5, 9.3 / 2.9, 8.1 / 1.9 |
| List, phone | 8.9 / 6.3, 8.6 / 3.7 | 2.3 / 1.1, 3.4 / 1.1, 3.6 / 3.6 | 1.1 / 1.1, 3.5 / 2.3, 3.4 / 2.3 | 3.4 / 1.1, 3.1 / 3.1, 3.4 / 1.1 |
| Front page, desktop | 0 / 0, 0 / 0 | 0 / 0, three times | 0 / 0, three times | 0 / 0, three times |

- **When:** this table was taken 17:0x to 17:3x UTC, before the third critic's fixes. After them, with the load at 10 to 12: the long story slowed six times 8.8 / 2.4 (longest 117 ms), the front page 0 / 0 in both forms, and not
  slowed: long story 0.4 / 0 (longest 33.2 ms), list and front page 0 / 0. One run each. **The slowed list and the slow phone's form of the long story were not taken again:** the load rose past 12. (One run of the latter began at 10 and
  ended at 28: 16.0 / 4.0. It is not a result.)
- **Longest frame now:** 100 to 117 ms in the long story, 50 in the list. **Not slowed:** long story 0.4% over 20 ms and none over 34, longest 33.3 ms; list and front page none over 20.
- **The slow phone's form is not faster here,** because on this Mac blur is the graphics chip's work and only the processor was slowed. It is meant for a phone whose graphics chip is the weak part. That is not measured.
- **What cost most was not live blur.** It was the room's light changing colour: a colour held in a custom property and moved over 1.4 s restyles everything that reads it, on every frame.
  Now two lights lie on each other and one fades up as the other fades down, which the graphics processor does alone.
- **What is left:** the panes of a day being laid out as they come near (74 ms at six times), one relayout of the whole page, perhaps an Indian script's typeface arriving (not proven), and
  a photograph being decoded when the page rests (about 42 ms).
- **After that trace** the panes were made to fill by time, a row at a time while the browser has 5 ms to spare (`SPARE` in `js/story.js`), and the front page's glass lost its live blur. Both are in the
  table above.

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
| Pull the report down to close (phone) | follows the finger, can be caught in flight; returns in 520 ms `--flick`, leaves in 160 to 320 ms by how fast it was let go. A second finger changes nothing | follows the finger, then at once |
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
| Next or previous report | 300 ms, 26 px; with the arrow keys at once, so repeated presses keep up | instant |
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
- **Under 1,240 px** the first screen is the lead beside two wide panes, not three small ones, so each has room for its photograph: their glass covers 60% of the width, where it was 69%.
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
- **The opening photograph** ends 110 to 130 px below the top of the glass at every width, so what the glass covers is little and the same everywhere, and each photograph's point can be set once. Its own colours go on behind the glass.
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
  replaces a story's headline with an outlet's own headline in that language, with credit and with the story's own name under it; stories without one come after a divider. A Hindi or Marathi
  text with a dotted letter that also carries a vowel below it (ड़ू) reaches into the next line, so it alone is set at 1.62 (`tongue()` in `js/util.js`; 2 of 757 headlines).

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

## The proposal for five places, and what this system would change to take it

`docs/design/v4/screens/today/notes.md`, "For the system (T-099)", proposes the same five places everywhere: Today, Stories, Search, Following, You. **Nothing of it is built here; it waits for a ruling.**
To take it, this system would change the following.

| Part | Now | With the proposal |
|---|---|---|
| Phone's dock on the main pages | Four: Stories, Following, Search, Settings | Five. A place is 56 px wide on a 320 px phone, so "Following" needs the narrow cut of the type there. `TABS` in `js/dock.js`, the fourths in `css/dock.css` |
| Settings, and the reading language | A menu under the thumb; the language at the top of the list | A page, You, that does not exist yet. Changing the language is then two steps away instead of one, on every device |
| Title of the stories | The date, "15 December" | "Stories". The panes print times without a day ("2:01 pm"), which the date above them explains, so the day has to be said beside the count: "28 stories, to 15 December" |
| Dock in a story | Back, the day ruler, Follow | Back with its name, the ruler, Menu. The ruler has to stay as the page's one action, because it is the way through a long story; the name takes about 28 px from its 214 |
| Dock on an open report | Back, "Read at", next report | Where Menu goes is not said. Next is needed more than Menu here, so the proposal should leave this dock as it is |
| Follow | In the dock on a phone, in the opening on a desktop | In the opening on both. It then leaves the screen with the opening, after the first scroll |
| Desktop bar | On the front page, and as a short bar over a story under 1,360 px | On every page: Today, Stories, search, Following, You. The shelf starts 74 px lower and loses its logo, tools and search; the short bar goes; the day ruler, the dates that stick, the opened report and the opening photograph all start under it |
| Way up | One root: "All stories", Escape and the logo go to the front page | Two roots. Each entry of the history has to know whether its story was opened from Today or from Stories (`entry` in `js/main.js`), and the word on the way back follows it |
| Address | `#/` is the stories | Today needs its own, and one of the two has to be the first page |
| Logo on a phone's story | The mark at the top left of the photograph, a link to the stories | The proposal puts it in the way back, where one control would have two meanings. Recommended: leave it where it is |
| 600 to 999 px | The phone's form | Not drawn in the proposal either |

What the proposal gets right about this page: the date does belong to Today, and "Settings" is not a place a reader goes to.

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

Faces in the opening photograph, found on the way (replaced since: see The two compositions): the photograph is held to 38% of the window's width, so in dark at 1440 six portraits are clear of the title where they were half under it. Two mouths are still covered
(the Karjat story and the visit to Varanasi).


## What the third critic said, and what was done (third session)

An independent critic who knew nothing of the reasoning used the whole prototype at 390 and 1440 in both themes, and judged the grave colours. Their report is `.context/tmp/t099/critic3/report.md`
(not committed). **Their verdict:** "The desktop front page and dated timeline are strong, and Back, Escape and recovery work. It is not ready: changing language breaks stories, printed counts
contradict each other, and no live story is grave."

| Must fix | Done |
|---|---|
| In Hindi, Tamil and Urdu a story takes the name of one stray report, and its counts are of all languages | the outlet's own headline still leads, because no headline is translated, and **the story's own name stands under it** on every pane and in the opening. The opening counts what is shown: "53 of 211 reports in Hindi". Which report lends its headline is still only the newest one in that language; a better choice needs the API (see open) |
| The menu of report languages opens past the top of the screen, "All languages" out of reach | a menu opens on the side with more room and is never taller than that room. If more lies below, its last line fades |
| Day and pane disagree ("8 reports" beside "16 reports"), and a story of 7 to 15 December says 8 days | where a development has more reports than its whole day, it says how many are of that day. Days are counted on the calendar, both ends included: 8 of the 28 stories gained one |
| No live story is grave | **not done: it needs a ruling.** What makes a story grave, and who decides it, is not settled. The critic names the war and the earthquake as the first two |
| "Latest" is not the newest report | **left as it is, for a ruling.** The order and the time on a pane are those of the newest *development*, which is what opening the story shows. The newest *report* can be of an older development, and then the time would not match the words beside it |
| The phone's list says "What happened, 6:47 am" and not what | the development's title stands under it, and less of the pane is photograph. The narrow rows and the desktop shelf still give only the kind and the time |
| The phone's list and the shelf tell subjects apart by colour alone | the subject is written on every pane and row |

| Should fix | |
|---|---|
| The bright rim marks a neighbour of the open report | done: with a report open, the pane it is from has the rim |
| "1 day with nothing new, and 1 more report on what had begun" | done: "1 day with nothing new, only 1 more report on earlier news", clear of the next date |
| While the stories load, the logo is grey and the dock's chosen place is blank | done: only the logo has colour then, and no place is chosen until the stories are there |
| A hard edge across the foot of the front page, in light | done |
| Clear glass in dark (one or two outlets) looks disabled | open. It is the palest of the three strengths on purpose, and the critic is the second to read it as switched off |
| A phone loses the story's name after the first scroll, and so does a desktop with a report open | open |
| "All languages 1,751" counts reports and "All kinds 877" beside it counts developments | open |
| An Urdu lead on the desktop pushes its counts under the fold | open |
| A credit lies on a forehead (the UAE story, phone); thumbnails cut faces | open, with the point each photograph is centred on |
| "Explainer" at 2.97 where the row of kinds fades out | left: words that run under an edge fade on purpose, and it can be scrolled into view |

**To leave out, in the critic's view, none of it done:** the second "Try again" in the phone's dock; subjects with no story and the order switch on an empty screen; an outlet's headline that repeats Prism's word for word; the small chart when
its peak is one to three reports; two of the three ways to close a report on the phone; the arrows on a report that is the only one; order and filters on a story of two reports.

**The grave colours, by the critic.** All eight keep their hue and none looks broken. Politics, Sports and Technology work, Technology best; Entertainment works and leans to Politics; Health and Education work alone and are near twins.
**Business fails:** at full strength it is far lighter than the other seven, a faded mustard. **Civic is doubtful:** deeper, but as strong a colour as before. **Clear glass fails for all eight:** near black in dark, and in light the same as
normal. **In light** the full strength is the heaviest thing on a pale page, so louder and not quieter; the half-lit step is the one to build from.

**The skills pass** (`design-taste-frontend`, `emil-design-eng`, `apple-design`, `impeccable`, `ecc:liquid-glass-design`, `unslop:unslop`), before the critic: twelve points, eleven done. Among them: the thumb under a chosen place or order is
neutral, because a place in the app has no subject; a second finger no longer leaves a dragged report stuck; a report leaves as fast as it was thrown; arrow keys change report without a slide; the opening photograph is not
shown again in the first day. Set aside: a colour of our own for selected text. From the data and not from the design: Prism's headlines mix Title Case with sentence case.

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

### Working on this machine

**On this Mac, never `pkill` or `killall`, and never stop a process by a pattern.** Other work shares the machine, and a loose pattern has taken down its containers. Stop only a process whose number you wrote down when
you started it, and first check with `ps -p <pid> -o command=` that it is still yours. A check whose browser was closed under it can print "failing 0" with no lines read: that is no result (`final3.sh sum` says so).

### What comes next, in the task file's order

- **Rulings asked for:** what makes a story grave and who decides it; whether "Latest" means the newest development or the newest report; the five places (above); whether a slow phone may change to the simpler glass without
  being asked, as it now does.
- **Item 5, grave stories:** Business, Civic and clear glass have to be drawn again, and in light the full strength made quieter (the critic, above). Then the specimen is read again. No real story is marked.
- **Item 7, the floor phone:** the page's form and its rule are built and tested. The rule's limit has to be set on a real phone: an Android with a weak graphics chip, and Safari on an iPhone, which this rule cannot measure.
- **Found while stopping:** in a story read in Hindi the opening says "53 of 211 reports in Hindi", but the outlets, languages and days beside it are still the whole story's.
- **The critic's open points,** in the table above: clear glass in dark first, then the story's name after the first scroll.

### Open since the first session

- The API needs `publisher_name` beside `publisher`. The prototype's names were written from the key.
- The API should choose which report lends its headline in each language: the newest is often about a side matter.
- The point each photograph is centred on was set by hand for these 28 stories, and differs for nearly every one. The real page needs it from the picture itself, or a rule. In this session four were corrected and all 28 looked at,
  at 390 and 1440 in dark and at 1440 in light: each shows what it is of. The Karjat photograph is so close that a chin or a forehead is always cut.
- Some outlets' pictures have words or a mark in them, which the crop can cut.
- In Urdu, two lines of one text touch in 3 of about 590 settings, by a few points of ink, as they do in print. A line height of about 2.55 instead of 2.4 clears the worst of them and makes every Urdu text 6% taller.

### Checked, and how

The page was last edited at 18:58 UTC on 22 December: one selector for readers with reduced motion. Nothing else had changed since 18:05, so what was read after 18:05 without that setting still stands.

**Read on the page as it is now:**

| Check | When (UTC) | What it showed |
|---|---|---|
| Every kind of page opens (`alive2.mjs`) | 18:54 | no error |
| Front page (`front.mjs`) | 18:54 | 47 hold, 0 do not |
| List, story, report, Back, Escape, recovery (`jour.mjs`) | 18:55 | 80 hold, 0 do not |
| The slow phone's form (`switch.mjs`), and its rule (`js/smooth.test.mjs`) | 18:55, 18:41 | 18 of 18; 11 of 11 |
| Layouts of the front page (`plan.test.mjs`) | 18:41 | 4,180, none bad |
| Reduced motion (`rm.mjs`), 15 actions on the phone and 13 on desktop | 18:58 | nothing moves. **It had found a fault:** the light behind a story still slid for 1.4 s. That is the 18:58 edit |
| Lines of one text touching, Hindi and Urdu (`lines.mjs`) | 18:56 | Hindi none; Urdu 3 on the phone (2, 5 and 15 px) and 2 on desktop (4 px) |
| Contrast: phone, both themes, clear and solid; desktop, dark, clear (`con.mjs`) | 19:01 to 19:08 | 18,203 lines, none failing, see the table under Contrast |
| Words washed over, phone, both themes (`ink.mjs`) | 19:02, 19:04 | 180 lines each, none |
| 21st.dev `check` | 18:20 | 24 of 25 files, no errors, no warnings; 24 notices of a colour written out, none of them real. The skipped file is `js/smooth.test.mjs` |

**Still owed, because the work was paused.** Run from `.context/tmp/t099/`, with the page served on port 8921 and one browser at a time (`lk.sh` sees to it):

| Owed | How |
|---|---|
| Contrast on desktop in light, clear and solid | `./lk.sh node con.mjs 1440/light 14`, then again with `solid` at the end |
| Contrast on desktop in dark with solid glass | `./lk.sh node con.mjs 1440/dark 14 solid` |
| Words washed over, desktop, both themes | in `../t085-a/`: `../t099/lk.sh node ink.mjs 1440/dark`, then `1440/light` |
| The logo, the grave page (rest, states, clear, solid) and hue | `./final3.sh c`, about 10 minutes |
| Timings: the slowed list, and the long story in the slow phone's form | `VS="story list" KS="new soft" ./perf3.sh 2 6`; it leaves out a run when the load is over 12 |
| Looking at the frames of loading and failure (24 are made, `g/e-*.png`) and making those at 320, 768, 1024 and 1920 (`./shots3.sh widths`) | those at 320 to 1920 made before 18:05 were looked at and showed no fault; of loading and failure only the logo, the colours and the dock were looked at |
| Four of the 27 final frames, a story "From the start" | `finalframes.sh` asks for `[data-order=old]` and `st.mjs` cuts it at the second `=`; it needs a selector without one |

`END=2400 ./final3.sh b` and `END=2400 ./final3.sh c` run the first four rows in one go, into `out3/`; `./final3.sh sum` then says which runs are no result. Without `END` they start nothing after 19:35 UTC.

### Not checked at all

- Safari since the front page was built, Firefox, a real phone, a screen reader.
- T-085's scripts of phone gestures and quick reversals were not run again; the drag that closes a report changed this session.

Frames are in `.context/tmp/t099/final/` (not committed), named by width, theme and screen; earlier sessions' are in folders inside it.

The scripts are in `.context/tmp/t099/` of the workspace, not committed. `final3.sh a`, `b` and `c` run nearly everything above in turn and leave the answers in `out3/`: `front.mjs` and `jour.mjs` (behaviour), `switch.mjs` (the slow phone's form),
`con.mjs` and `grave/con-grave.mjs` (contrast), `logo.mjs`, `hue.mjs`, and from `.context/tmp/t085-a/` `rm.mjs` (reduced motion), `ink.mjs` (words washed over), `lines.mjs` (lines printing over each other). Others: `perf3.sh` (timings, old and new in turn),
`heroes-p.mjs` and `heroes-d.mjs` (every opening photograph on one sheet), `shots3.sh` and `tile.mjs` (frames and sheets), `grey.mjs` (what has a colour while the page loads), `plan.test.mjs`, `alive2.mjs` (does every page open).
