# Today and the record page (T-083-c): notes

Session 2, 22 December 2026. All three compositions are built as working pages, each with Today and the record page at 390 and 1440, dark and
light. `index.html` links to every page and state.

**State at 16:53Z. The pages are complete, and no browser has opened them since the last edits.** Those edits came at 16:45Z to 16:51Z, at the start
of a quiet window on the shared Mac: the shared logo, the way back, and small fixes in each composition. Every contrast, logo and keyboard
figure below was measured before them. "Still owed" lists what to run.

**Machine rule (orchestrator, 22 December):** one headless browser at a time across everybody. `.context/tmp/t083c/pw.mjs` holds the lock, and every
tool there uses it. A frame-time or timeout result taken at a load above about 12 is invalid.

## What each page is for

**Today** is where a returning reader learns what happened in one day. It gives up to seven records in a fixed order, says how
many outlets carried each, and tells the reader when they are done. Below that end, "Everything reported today" lists the rest of
the day, including records that belong to no story (194 of the 441 on the day used). A reader opens a record, moves to the next,
reaches the end, and then either leaves or browses.

**The record page** is one event in full. A reader checks it: which outlets reported it, in which languages, the exact words
people used, the link to each publisher, any correction, and where the event sits in its story if it has one.

Neither is a second Stories list. Stories is many panes, one for each running story, with no end. Today is one day, it is ordered
by how many outlets reported each record, and it finishes.

## The day used

| File | Day | What it is for |
|---|---|---|
| `data/day-2026-12-14.json` | 14 December, 441 items | The day to design on: the last one the archive marks as whole |
| `data/day-2026-12-15.json` | 15 December, 341 items | A day still filling: collection stopped at 9:53 pm India time, so it never completed |
| `data/day-2026-12-16.json` | 16 December | A real empty day: Prism was not collecting |
| `data/records/<first hex digit of id>.json` | 782 records | The record page, keyed by id |

14 December: 2,926 records in 12 languages; 441 came from two outlets or more and 2,485 from one. The archive counts the
one-outlet records and does not list them. For 15 December the file holds the 317 records from two or more outlets and 24 one-outlet
records from the feed.

The seven of 14 December, in order. The last two columns matter to composition 3:

| Id | Record | Subject, kind | Outlets | Languages | Reports | Outlets by midnight | Reports by midnight |
|---|---|---|---|---|---|---|---|
| `f62f94fa` | Azure outage reaches IndiGo | tech, impact | 23 | 10 | 63 | 22 | 59 |
| `68403feb` | WhatsApp and Meta outage | tech, event | 16 | 10 | 22 | 14 | 18 (one more has no time) |
| `f40cb184` | China earthquake | civic, event | 16 | 9 | 17 | 16 | 17 |
| `d9aecc9c` | Rajasthan civil code bill | politics, event | 16 | 7 | 21 | 16 | 17 |
| `f8918033` | Inflation at 6.17% | business, event | 15 | 6 | 18 | 13 | 13 |
| `37fee055` | Indian sailors off Oman | civic, people | 15 | 5 | 16 | 14 | 15 |
| `0bb2422c` | India and US trade deal | politics, diplomacy | 15 | 5 | 18 | 14 | 16 |

**Counts are as of the download on 22 December, not as of midnight.** Some reports arrived on the 15th. A page that prints "23
outlets" beside an axis ending at midnight must say that one of them reported later.

All seven belong to a story. For a record in no story, use `db403b7e` or `239f702c`, both in the 15 December edition.

### Data shapes

- Day: `date, whole, from, to, records, multi, single, languages, read` (outlets Prism reads, 40)`, prev, next, edition` (ids in order)`, items`. An empty day has `read_none: true`.
- Item: `id, s` subject`, o` outlets`, l` languages, most first`, r` reports`, a` first report time`, z` latest`, k` kind or null`, st` [slug, label, developments] or null`, p` [url, credit, focal point] or null`, h` {language: [headline, outlet]}.
- Record: `id, summary, brief, fixed` corrections`, r` [publisher, edition or null, language, title, time, url, image or null], oldest first`, q` [speaker, role, text, language, reported 0/1, report index, translated 0/1, 0 or [outlet, time, url]]`, near` {later, earlier} as [id, title, time, kind], or null.
- Rebuild: `node tools/build-data.mjs <folder of saved API answers>`. It uses no network. The saved answers are in this worktree's
  scratch folder (`.context/tmp/t083c/api/`), which is not committed.

### What the API does not give

- **The edition.** `/edition/{date}` answered 404 for 13 to 17 December. The builder applies the repository's own rule
  (`correlation/edition.py`): two outlets or more, most outlets, then most languages, two to a subject, seven at most. The rule's
  window is 6 am to 6 am. No public field says when Prism first saw a record, so the window here is midnight to midnight, India time.
- **Reading time.** Absent, so none is printed.
- **A focal point for photographs.** Set by hand in the builder for the seven of 14 December.
- **Kind, for a record in no story.** Kind comes from the story, so 247 of the 441 have one.
- **An outlet's headline as the title.** All 441 titles on 14 December are written by Prism. Spec 01 asks for an outlet's own, so
  the page prints one from `h`, labelled "{Outlet}'s headline".
- **Corrections.** The field exists and is empty on all 441, so the correction form has no real example here.

12 of the 441 have no usable photograph and 154 have no quote; both need a form of their own.
`c.ndtvimg.com`, `i.ndtvimg.com` and `img-mm.manoramaonline.com` did not load from another site, and `www.dharitri.com` and
`etimg.etb2bimg.com` send thumbnails, so the builder drops all five. One live record carries a malformed image address
(`https://www.sakshi.com` followed by Telugu text), which the data side should fix; the builder skips it.

## The three compositions, as built

The order in all three is the specification's: most reported first. Each says that its counts include reports after midnight.

### 1. One sheet (`whole.html`)
- **Reads:** the day is one pane of glass. The first story is open as lit glass in its subject's colour, with its photograph, its count and the way
  to its reports. The others are numbered lines that open in place, one at a time. On a phone, six stories and the start of the seventh are in view on arrival.
- **Ends:** at the sheet's last line, "{k} of 7 read" and "You're up to date". "Everything reported today" starts below the sheet, by subject.
- **Record:** a spread. Languages are rows with counts. Opening one shows its reports, and pressing a report puts that outlet's headline in the large type.

### 2. One at a time (`steps.html`)
- **Reads:** one story fills the window, words directly on its glass. Swipe, arrow keys, or an index of seven.
  On desktop the date, the counts and the index stand in a column at the left.
- **Ends:** on an eighth page that gives the seven back as a list, with the counts in a sentence.
  "Everything reported today" follows, 20 rows and then "Show all 441".
- **Record:** a wall of outlets' own headlines in their own scripts, then the quotes, the full list and the story.
  "Next" replaces the record, so the way back is still Today.

### 3. By the hour (`hours.html`)
- **Reads:** seven bands in rank order, each made of its real report times, on one midnight-to-midnight axis. Dragging the hour moves the light and
  makes each count climb. On desktop the story being read is a tall still pane at the left, and all seven bands share one axis at the right.
- **Ends:** at midnight, then everything reported, by hour. Reports after midnight have a printed line of their own.
- **Record:** the reports in the order they were published, with a figure that climbs from 1 to 23 outlets.
- Only the band being read is fully lit, so seven bars never make a rainbow strip.

### Files
`js/sys.js` is the only file that imports direction A's modules. `js/data.js` loads and counts. `js/chrome.js` holds the navigation, the logo, the
panels, the room's light and the router. `css/base.css` is shared. Each composition then has its own `css/{name}.css` and `js/{name}*.js`.

- **Routes:** `#/`, `#/r/<id>`, `#/day/<date>`.
- **Switches, before the `#`:** `?theme=dark|light`, `?lang=hi|ur|ml…`, `?state=loading|error|offline|record-error|nophoto`.
- **You** opens three choices that belong to the You page once it is drawn: Look, Glass, and Headlines first in.
- **Not in this preview:** Search, Following and You as pages, and any day but 14, 15 and 16 December. Each says so when pressed.

### Tokens added (none is in direction A)
- `whole.css`: `--t-in --t-r --t-on --t-done --t-done-ink --t-done-on`
- `steps.css`: `--t-day-lit --t-day --t-day-far --t-day-glass --t-hold --t-logo --t-seam`
- `hours.css`: `--t-hold`
- `base.css` sets plain grey `--lit --mid --far --deep --dim` at `:root`, for the moment before a page has a subject.

### The logo (D-44)
Every page carries it, in direction A's shared form (`directions/a/css/logo.css`), with the fixed files from `web/public/brand`. The full lockup is at the
head of the phone's Today, in the desktop bar, and above the index in One at a time. The mark alone is in the phone's record bar and in the rail.

- One at a time draws it at 24 px, not 26, from 360 to 389 px wide, because the date shares its row.
- On a phone it scrolls away with Today's header, so a scrolled phone Today shows no logo.

## For the system (T-099)

Specification 05 fixes five places in this order: Today, Stories, Search, Following, You, with names always visible. Direction A's
dock has four (Stories, Following, Search, Settings), so Today has no place in it. Direction A also titles its Stories page with a
large date. The date belongs to Today; Stories should be titled "Stories".

**The one proposal: the same five places everywhere, in one of three forms.**

| Where | Form |
|---|---|
| Phone, on Today, Stories, Search, Following, You | One glass bar under the thumb with all five, icon over name. The lit drop slides to the current place. |
| Phone, on a story or a single event | The same bar parts into three: the way back, named for where it goes ("Today"); the page's one action; and "Menu", which opens the five in the same order. This is direction A's parting dock with Menu added. |
| Desktop, every page | One bar across the top: wordmark, Today, Stories, the search field in the centre, Following, You. Direction A's front page has this bar already; it gains Today, Stories and You as words. On a story page the shelf of stories starts under the bar and gives up its own wordmark, search and tools. |

- Follow moves from the right part of direction A's dock onto the story page itself, beside the story's name, because Menu takes that place.
- Language, theme and glass leave the navigation (rule 3 of the specification) and live under You.
- Composition 2 is drawn with a rail down the left edge instead of the top bar. It gives the stage its full height, and costs 96 px of width on every other page, so it is not the proposal.
- The logo leads the desktop bar and the way back in the phone's parted bar, where it is the mark alone.
- "Next" should replace the record, as One at a time does, so that the way back is still Today. One sheet and By the hour still add a step, and their way back then says "Back".
- Drawn in `js/chrome.js` and `css/base.css` (`mount('top')`, `mount('rail')`, `place()`), ready to be taken.
- From 600 to 999 px the phone form is used here. The specification asks for a form of its own there; it is not drawn.

## References

**Mobbin** (17 finds; the saved collections "Today" and "Edition to end", mobile, were read first; the Today desktop, Record and Long
story collections were not re-read).

| Reference | What it gave |
|---|---|
| [Structured](https://mobbin.com/screens/1cd0bf62-61a6-495e-a56c-4cda5a7fe49d) | A day on one line, with quiet gaps named in words (3) |
| [The Atlantic, contents page](https://mobbin.com/screens/3ec13b72-1546-4d74-bac4-7401dd5002b6) | A whole edition on one page, numbered, no cards (1) |
| [CapWords](https://mobbin.com/flows/18f20f06-f2e7-451c-9b26-fed16f5c6fd4) | An end that gives the items back, with counts in a sentence (2). Its fan shape is banned here |
| [Tiimo](https://mobbin.com/flows/3611fdf7-da85-4f4f-8782-a65852a5ea2e) | The end as an object in the page that changes when reached (1) |
| [Apple Weather](https://mobbin.com/screens/077d4f75-232d-46ac-8a77-5f8bf0e91205) | An unfinished day shown by the stroke, not the hue (3) |
| [Headway](https://mobbin.com/screens/faa5ec35-0ac6-43d6-aba0-194f825a985e) | A numbered index that shows where you are (2) |
| [Pinterest](https://mobbin.com/screens/1e7422e6-472e-4ca1-8584-fb8760a9bbaa) | An end block with one door to the rest (all) |
| [Klook](https://mobbin.com/screens/222eaa0d-6ed6-4091-8b39-74a7df76026b) | Reports opened beside the event, language chips (record) |

Not found on Mobbin: news where position means time, participants grouped by language with counts, a real "nothing today" page.

**21st.dev** (16 searches, 14 patterns noted from still thumbnails, no code copied):
[sources stack that opens in place](https://21st.dev/@aadixc0de/components/sources),
[chips with counts](https://21st.dev/@cnippet-dev/components/v-toggle-10),
[segments that name the step](https://21st.dev/@dhxwhy/components/staged-progress-bar),
[sticky stack](https://21st.dev/@xevrion/components/xevrion-sticky-stack),
[day strip](https://21st.dev/@vovalopuh13/components/slot-week-picker),
[one-line retry](https://21st.dev/@aadixc0de/components/retry-spin).

**Live products:** read at 390 and 1440 on 22 December.

| Product | What it gave |
|---|---|
| [Kagi News](https://news.kagi.com/) | 12 stories, then "Mark all as read", then the footer: the end does not read as an end, so ours must say so. Its source block is worth taking: publishers and articles counted first, then a few rows |
| [Techmeme](https://www.techmeme.com/) | Outlet names in one running line are compact: about 12 in three lines at 1440 |
| [Wikipedia, current events](https://en.wikipedia.org/wiki/Portal:Current_events) | The language is named beside the outlet. Its calendar links only days that have entries |
| [Hacker News, past days](https://news.ycombinator.com/front?day=2026-12-20) | The plainest way between days: the date in words, back a day, forward a day |
| [Tangle](https://www.readtangle.com/) | A fixed order and a plain sign-off at the end |

No live product showed an empty day. The Economist, Axios, 1440, Morning Brew, The New York Times, AllSides and Ground News refused the
browser, so nothing here rests on them.

## What was measured, and when

Times are UTC on 22 December. **"Before" means before the last edits, so the figure has to be taken again.** The load was above 12 in every browser run, so there is no valid
frame time. Contrast counts are lines of text under 4.5:1, or 3:1 for large text.

| Check | One sheet | One at a time | By the hour |
|---|---|---|---|
| Last edit (shared files count) | 16:51 | 16:51 | 16:51 |
| Contrast at rest, 390 dark | Before, 16:39: 0 of 2,079, lowest 4.54 | Before, 16:32: 0 of 1,650, lowest 4.72 | Before, 16:40: **8 of 1,113** |
| 390 light | Before, 16:43: 0 of 2,063, lowest 4.84 | Before, 16:42: 0 of 1,650, lowest 4.56 | Not run on this layout |
| 1440 dark | **No clean run** | Before, 16:35: 0 of 2,704, lowest 4.57 | Before, 16:36: **11 of 1,717** |
| 1440 light | Before, 16:25: 0 of 3,708, lowest 4.76 | Out of date, 16:13 | Before, 16:37: **1 of 1,717** |
| Contrast in hover, press and focus | 2 readings under in each theme at 390, and in 1440 light, all on a focused number | No failures reported | 1 of 111 in each theme at 1440, 5 of 159 at 390 dark |
| Logo, in the older form | 72 read, 0 failing, lowest 4.53 | 80 read, 0 failing, lowest 4.91 | 72 read, 0 failing, lowest 4.73, on the older layout |
| Keyboard | Before: 2 flags on the phone's Today (language buttons off screen), 0 elsewhere | Owed | Before: 60 stops on each page and width, 0 flags |
| Reduced motion | Before: clean | Before: seen on the desktop Today | Before: worked, no errors |
| Solid glass | Never measured | Desktop Today seen, not measured | Never seen |

**By the hour's failures.** Two are real: the figure over the 15 December photograph (2.15) and "178 developments" (4.03). Both photo fades were changed
for them, and nobody has measured the result. The builder reads the rest as text passing under a fixed bar, or as text boxes larger than their
letters. That is not proven.

**The focused number in One sheet.** The focus ring is drawn inside the row and probably crosses the number's text box. That is not proven either.

Checked without a browser, after the last edits:
- Every script parses.
- The way back and the returning focus pass a test of the real router (`way.mjs`, jsdom): the link that was pressed gets the focus, the label is
  "Today" or "Back" according to where it goes, and "Next" in One at a time keeps "Today".
- The four logo files are served from the address the pages use.
- A pattern search of the scripts found no headline, outlet or quote placed in markup unescaped. The full read was at 15:43, before the later edits.

Earlier, and still true because the data has not changed: 782 of 782 records name as many outlets as they count.

**21st.dev `check`:** nothing to fix. `whole.css` and `base.css` went in full, everything else as excerpts. The logo change and the router change came after it.

**Critique so far:** mine, on frames up to 16:32Z, plus the builders' own readings. `ecc:liquid-glass-design` was not used by anyone.

## Still owed

1. From `.context/tmp/t083c`, run `bash owed.sh`, or `bash owed.sh hours` for one composition. It covers the logo, contrast at both widths and themes and in solid glass,
   the painted ink, the keyboard, the movements between pages, the widths, Hindi and Urdu, the 15 December page, and the 24 final frames in `final/`. The script itself has not been run.
2. Look at all 24 frames. `final/` is empty, and nobody has seen a page with the shared logo. On One sheet's phone page, `logo.css` puts a soft ground behind the logo: check that it does not show as a patch.
3. By the hour first: it is the only one with known contrast failures.
4. By hand, in One sheet: story 6, "Next", then "Back to the seven" must open Today.
5. Frame times, at a load under 12.
6. Safari and a real phone. Nothing has been opened on either.

## Weak points

- "You're up to date" shows even when 1 of 7 is read. The specification's rule 3 allows it, but it reads oddly.
- One sheet: a long headline on desktop squeezes the photograph, and the open story looks half empty without one. It loads several record files before it draws.
- By the hour: the 63-report record has many lit slabs and may look heavy.
- The names in the phone bar are 11 px.
- 15 and 16 December are the only other days, so the arrows soon reach a day that is not here.

## Next

1. The owed checks, then fix what they show and measure again after the last edit.
2. An independent critic, then the advisor (the orchestrator starts both).
3. The behaviour notes for web and for the app, which the task asks for and nobody has written.
4. The navigation form for 600 to 999 px.
