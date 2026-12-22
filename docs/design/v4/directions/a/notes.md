# Direction A · Light through glass

T-099 (D-43), begun as T-085 (D-42). This file is also the Handoff. Last updated 2026-12-22, after the first session of T-099.

**State:** the founder chose this direction as the base, with parts of B and C built in. This session built three of those parts: the desktop front page, the key for the kind of
development, and the rulings on colour, outlets, days and theme. The rest is listed under Open, in the task file's order.

**What was measured when.** Figures marked T-099 were taken after this session's last edit, except where a line says otherwise. Figures marked T-085 are from before it, on the
old colours, and have not been repeated.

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
| Fourteen columns on a pane of the front page | reports on each of the last 14 days, straight in proportion, each story on its own scale; a tick is a day without one | "up to 24 a day", which says what the tallest column stands for; the first and last date on the largest pane; a label for screen readers |
| Length of a bar on the day ruler | reports published that calendar day in India | "12 reports, up to 5 outlets" while scrubbing |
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

### Contrast measured on the rendered pages (T-099)

The text is hidden and the pixels behind each line are read, at depth and in every state, in headless Chromium. A line fails when its worst 5% of
pixels fall under 4.5, or under 3 for large text (`con.mjs`).

After the last edit, with clear glass. 23,000 lines read, none failing:

| | At rest: lines, lowest | Hover, press, focus, selected | Menus and scrubbing |
|---|---|---|---|
| Phone, dark | 1,753, 4.68 | 519, 4.70 | 33, 5.43 |
| Phone, light | 1,753, 4.61 | 519, 4.65 | 33, 6.49 |
| Desktop, dark | 8,172, 4.62 | 926, 4.65 | 97, 5.26 |
| Desktop, light | 8,172, 4.59 | 926, 4.62 | 97, 5.19 |

With solid glass, read before the last edit (which changes no colour of words or glass): none failing, lowest 4.59 on desktop in both themes, 4.68 and 4.90 on the phone.


- **A fault in how early sessions measured (T-085).** The light under the pointer was painted *over* the words and washed them out on hover and press. Reading the declared
  colour of the words cannot see that. The light now lies under the words, and `ink.mjs` checks that words are painted in the colour they declare. T-099: 164 lines on the
  phone in each theme and 120 on desktop in light, none washed; on desktop in dark one small time, "9:01 am", falls short on hover, because its thin strokes do not reach
  the pure white they turn.
- Lines passing under an edge fade on purpose and were not judged: up to 218 on the phone, 110 on desktop.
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
| The light crosses the room to the hour being read, changing colour | 1.4 s `--snap` | instant |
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
  story open. The page starts with the date, a sentence that says what size, brightness and the columns mean, the order, and the subjects.
  A pane says: the story, what the newest report is of (icon, word, time and that development's own title), outlets, languages, and its fourteen days.
- **Opening a story** grows it out of its pane, photograph and headline first, while the shelf of all the stories (408 px, the same order, the same filters) slides in from
  the left. The front page stays behind, out of reach. From there, stories open from the shelf.
- **Going back** is the same move the other way. Escape, "All stories" at the top of the shelf, and the wordmark all go up to the front page, however many stories were opened.
  It is where it was left, and focus is on the pane of the story just closed. The browser's Back goes to the page before, which may be another story.
- **A link** to a story opens it with its shelf. Going up from it leads to the front page.
- **Two orders.** "Most reported" is the default: size is rank. In "Latest", place is time, so size stops being rank and the sentence at the top drops that claim; only brightness
  still counts outlets. The choice is kept, and the phone has it too.
- **Stories that have gone quiet** (no report in the last 14 days; 3 of the 28) stand under "Earlier" at the end, as slim rows, so a story of October is not the size of today's.
  The phone and the shelf have the same group, because all three come from one function (`groups()` in `js/list.js`).
- **The mosaic** is twelve columns. `plan()` gives sizes for any number of stories so that every row is full and no pane is larger than the one before it. `plan.test.mjs`
  checked 4,180 cases (every count from 1 to 60, every split between ten outlets and fewer, both widths, and 400 random "Latest" orders), and `front.mjs` measures the
  panes as drawn. Stories under ten outlets are slim rows. Rows grow with their words, so no story's headline is cut, in Urdu either. A development's title is held to
  two lines, one on a slim row.
- **The glass stays off the subject of the photograph.** The picture fills the part of the pane that is not covered (72% of the height; 84% on the lead; the right 44% on a
  wide pane) and ends just under the glass. A mirrored copy goes on from there, so the glass has the same colours behind all of it. The glass covers 56% of a pane at most.
- **A photograph that does not load** leaves a pane drawn as plain coloured glass from the start (`error` in `js/front.js`). With the photographs, this is the only plain pane.
- **Subjects** are clear glass with a point of colour, and only the chosen one is filled: nine full colours in one row came too near a rainbow. The phone keeps A's filled ones,
  because it shows two or three at a time.
- **Loading** shows the panes' places at their real sizes, in grey, because no story means no subject. **If the stories do not load** it is said in the same place, with
  "Try again" focused.
- **Keys:** Tab reaches "Skip to the stories" first; j and k move between panes; Enter opens; Escape goes up.

## The two compositions

- **Phone:** one full-width column that changes rhythm (a tall lead that ends above the dock, photograph panes, plain lit panes,
  rows). A dock under the thumb holds Stories, Following, Search and Settings; in a story it becomes back, day ruler and follow; in
  a report it becomes back, "Read at" the outlet, and next. The story and the report are layers over the list.
- **Desktop:** the front page above, then a story in its room with the shelf floating over it. The hour of each development is a tag on its pane's left edge (and not repeated
  inside the pane), the date is a glass tile, small panes sit in pairs when their heights are close and each ends where its words end, and the day ruler runs down the right
  edge (hidden on stories of three days or fewer). In light, the opening photograph is a framed window instead of a full bleed. A report opens as a pane on the right while the
  shelf slides away.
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
- **The kind of a development** is the record's own `facet`. The front page prints the kind of the development that holds the newest report.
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

## What React Native would add

- **Gestures:** swipe back from the edge with the story shrinking into its pane under the finger; pinch a story closed; drag the day
  ruler with real momentum.
- **Haptics:** a light tick as the ruler crosses a day, a firmer one on the day with most reports, a soft one when a report lands.
- **Shared elements:** the pane, its photograph and its headline as one continuous object, in place of a clip that grows.
- **Shaders:** glass that bends the photograph on every phone (Skia), light that shifts slightly with the phone's tilt, and the
  system's own glass where the platform has it.
- **Other:** a Live Activity for a followed story, using the same lit, half-lit and unlit rule.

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

- **Item 3, from C:** loading and failure in place on the list, a story and a report, including a photograph that fails (done on the front page only) and the phone dock's empty
  pill when a story's reports fail; Back and Escape one level up everywhere (Escape does so on the desktop); C's Urdu setting; C's solid reading sheet for a report's words.
- **Item 5, grave stories:** the palette on a specimen page beside the normal one. No real story is marked.
- **Item 6, faults carried over:** the speaker's name twice under a quote; the Hindi headline whose lines touch; unfolded reports, a chosen language and the order forgotten when
  a story closes. Two are done: the marker under the chosen order now waits for the typeface, and the long frame in the long story has its cause found and removed (see Scroll).
- **Item 7, the floor phone:** slowed six times, the front page holds and the phone's long story does not quite (see Scroll). The phone's list was not measured slowed. No real device.
- **Item 8, what React Native takes further:** the section above is T-085's. The full page is not written.

### Open from this session

- The API needs `publisher_name` beside `publisher`. The prototype's names were written from the key.
- The point each photograph is centred on was set by hand for these 28 stories, and differs for nearly every one. The real page needs it from the picture itself, or a rule.
- Some outlets' pictures have words or a mark in them, which the crop can cut.
- From 1,000 to 1,239 px the wide panes are narrow and their glass covers more (69% of the width, against 58%).
- In light on desktop the short day ruler is a dull grey where it lies over a black photograph (T-085).

### Checked, and how

After the last edit, in Chromium by script:
- `front.mjs`: 46 behaviours of the desktop, none failing: order, sizes as drawn, filters, both orders, search, opening, going back by Escape, button, wordmark and browser, focus,
  links, reduced motion, photographs blocked, the list blocked and "Try again", counts against rows, kinds, the calendar day.
- Contrast and scroll, as given above. Front page, story and phone list looked at again in frames.
- `plan.test.mjs`: 4,180 arrangements, none with a hole or out of order. `hue.mjs`: 10,944 readings, all nearest their own subject (see Palette).

Before the last edit, which touches no layout and no colour of words:
- Solid glass and `ink.mjs`, `alive.mjs`. Frames at 320, 390, 768, 1024, 1240, 1440 and 1920, both themes at the main sizes, no sideways scroll at any. Both moves, frame by frame.
- 21st.dev `check` on the front page's stylesheet, a pane's markup and the changed rules: 0 errors, 0 warnings. A few small edits came after it. Nothing was copied.

### Not checked

- Safari since the front page was built, Firefox, a real phone, a screen reader, `prefers-contrast: more`.
- T-085's scripts of phone gestures and quick reversals were not run again.
- T-085's 28 frames in `.context/tmp/t085-a/final/` show the old colours. This session's 11 are in `.context/tmp/t099/final/` (not committed), named by width, theme and screen.

The scripts are in `.context/tmp/t099/` (`front.mjs`, `con.mjs`, `hue.mjs`, `plan.test.mjs`, `data.mjs`, `move.mjs`, `shots.mjs`) and `.context/tmp/t085-a/` of the workspace, not committed: `contrast4.mjs` (contrast), `ink.mjs` (words washed over), `alive.mjs` (colour down the
story), `light.mjs` (light against pane), `needle.mjs` (day marker), `pairs.mjs`, `states.mjs` (sheet of control states), `scroll.mjs`, `bugs.mjs`, `gest.mjs`,
`cine.mjs` (films), `solid.mjs`, `rm.mjs` (reduced motion), `abort.mjs` (failures), `hosts.mjs` (picture hosts), `final.mjs`.
