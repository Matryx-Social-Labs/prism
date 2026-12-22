# Today and the record page (T-083-c): notes

## What Today and the record page contain

This is the list the pages were built from, checked against `PRODUCT.md` and the live site's code. "In the product" says what exists on readPrism.news now.
**Planned** means decided and not built, and **new here** means these designs propose it. The same parts are in all three compositions unless a row says otherwise.

**Today: one day, in seven stories, with an end.**

| Part | What it tells the reader | What is on screen | In the product |
|---|---|---|---|
| Logo | Whose page this is | The fixed logo, top left. When the top of the page has scrolled away, the mark alone stays | Built |
| Five places | Where else to go | Today, Stories, Search, Following, You, always by name | Planned in this form. Only Today and Stories open in the preview |
| The day | Which day this is | The date and weekday as the heading, and one press to the day before or after | Built, as a strip of days and an archive |
| The day's facts | How long it is, how fresh, how far they have come | "7 stories", "updated 11:59 pm", then "3 of 7 read" | Planned |
| **The seven stories** | What happened that day, the most reported first | Seven, in a fixed order that is the same for everybody. Each has the rows below | Planned. The live page is one long list |
| · Count | How widely it was reported | The number of outlets, the number of languages, the time of the latest report | Built |
| · Headline | What happened, in an outlet's own words | The headline in the reader's language when an outlet wrote one, and whose it is | Planned. The live page prints Prism's own headline, labelled |
| · Subject and kind | What it is about, and what sort of development it is | The subject by name. An icon with its word: What happened, Impact, Talks, People and others. 194 of the 441 stories have no kind and print none | Subject built. The kind is in the data, and printing it on Today is new here |
| · Photograph | What it looked like | One outlet's photograph with its credit. A story without one keeps its colour | Built, small |
| · One quote | Somebody's exact words | A direct quote with the speaker, their role, the outlet and the time. None is printed when none fits. One sheet prints it on the desktop only | Quotes are built on a story's own page. On Today they are planned |
| · Its longer story | Whether this belongs to something that has run for days | "Part of", the story's name, how many developments it has, and Follow | Stories are built. Follow is planned; only its server side exists |
| · The way in | Where the evidence is | "Read all 63 reports" | Built |
| **The end** | That they are done | "You're up to date", how many were read, up to three followed stories, "Tell me when tomorrow's edition is ready", "Share today's edition" | Planned, with the daily notice. The button is drawn and nothing is sent. Sharing is built |
| **Everything reported today** | The rest of the day | All 441 stories from two outlets or more: count, headline, subject, kind, longer story, "Read". It narrows by language, and by subject. It says that 2,485 more came from one outlet each and are not listed | The full list and the subjects are built. Narrowing by language here is new |
| The hour (By the hour only) | When the news came in | A clock the reader can drag or play from midnight to midnight, and every report as a mark at its time | New here |
| When something is missing | What is wrong, and what to do | Loading boxes, a day still filling ("so far"), a day with no news read ("No edition today."), a failure with "Try again", offline | Built in other forms. An offline copy exists nowhere yet |

**The record page: one event, and everybody who reported it.**

| Part | What it tells the reader | What is on screen | In the product |
|---|---|---|---|
| Way back, next, share | Where they are in the day | "Today", "Next, 2 of 7", "Share this story" | Share built. The order of the seven is planned |
| Headline and photograph | What happened, and who says so | An outlet's own headline in its own script, whose it is, a photograph with its credit | Built, with Prism's headline in place of the outlet's |
| Counts | How many reported it | Outlets, languages and reports. How many had come by midnight and how many came later | Counts built. The split at midnight is new here |
| Summary | What happened, in short | Two or three sentences, marked "Written by software from 63 reports". One at a time also has the longer summary | Built |
| **Every report** | Who reported it, in which language, when, and in what words | Each report with its outlet, language, time and headline as printed, linked to the publisher | Built |
| **Exact words** | What was said, and by whom | Every quote as printed, in its own script, with the speaker, their role and the report. Reported speech is marked "Reported, not a direct quote" | Built |
| Its longer story | What came before and after | "Part of", the story's name and its number of developments, the development before and the one after, Follow | Built, except Follow |
| Corrections | Whether anything was put right | "No corrections.", or what was wrong and when | Built |

**On the live record page today, and in none of the three:**

| Part | Proposed place |
|---|---|
| **Readings for work** (what Plus sells), and the free limit on them | In the summary's place. The summary is the general reading, so a professional one replaces it there. Specification 01 also marks on Today which stories have the chosen reading |
| **Ask about this story** | After the reports, and as the page's action on a story that has no "Next" |
| "Something wrong?", to report a problem | Beside Corrections |
| People and organisations named, and related stories | After its longer story |
| Listen to the summary, more photographs, earlier versions of a headline | Not placed. Say if any of them should go |

They were not in this task's brief, and nobody chose to drop them. **The composition that is chosen needs readings and Ask drawn before it is built.** Podcast clips and posts on X are
off in the product, and are not drawn here. Also planned and not drawn: the reading time, a breaking strip, "new since you read", "You finished today's edition at", and yesterday's edition standing in before today's is ready.

## Which of the three

**One sheet** is best at the thing Today is for: seeing the whole day and finishing it. On a phone the first story and five more headlines are in view on arrival,
on a desktop all seven are, so one minute is enough to know the day. Its record page puts the languages side by side, and pressing a report shows that outlet's
headline large. It is weakest at drawing a reader in. Six of the seven are lines of small type without a picture, and the first press on a line opens it in
place, so the reports are two presses away.

**One at a time** is best at one story. It has the largest photograph, headline and count of the three, and swiping suits a phone. It is weakest at the day: on a phone the
other six are only numbers along the top, so a reader must go through all of them to learn what happened. On a desktop it needs a rail down the left
where the other pages have a bar across the top. It also puts the most work on the machine, with up to six live blurs on screen against one to three.

**By the hour** is best at showing when the news came in, which no other news page we looked at does, and its record page is the closest to "a story is its reports
laid out in time". It is weakest on arrival: half of the first phone screen is a clock, and the reader has to learn what the hour does before it helps. Everything in it rests on
report times, and one outlet's times are wrong in the data today.

**I recommend One sheet, for both pages.** It is the only one that gives the day and its end without asking anything of the reader first. One thing is worth taking from By the hour
later, once the times are repaired: the reports in the order they were published, with the count climbing beside them, as a second way to read One sheet's record page.

## Where this stands

**Stopped at 19:07Z, 22 December, on the orchestrator's instruction, before the last run of the checks was complete.** The three compositions are complete as working pages, each with
Today and the record page, from 320 to 1920 px, dark and light. The last edit to a page was at 18:52Z, and no file is half-written. About half of the checks were
repeated after it. "What was measured, and when" has those figures, and "Still owed" has the rest with the command for each. The 24 final frames are from after the last edit.

`index.html` links to every page and state. `behaviour.md` says how each part behaves on the web and in the app.

**Machine rule (orchestrator, 22 December):** one headless browser at a time across everybody. `.context/tmp/t083c/pw.mjs` holds the lock, and every
tool there uses it. A frame-time or timeout result taken at a load above about 12 is invalid.

**Stopping a check (orchestrator, 22 December).** Never use `pkill` or `killall`, and never kill by a pattern. Stop a process only by a PID you started and recorded yourself
(`cmd & echo $!`), and only after `ps -p <pid> -o command=` shows it is still your command. At 18:06Z a loose pattern in this unit, meant for one script, also matched
Docker's processes and shut Docker down for every workspace on the Mac. `owed.sh` writes its PID to `owed.pid`, `m.sh` to `m.pid`, and `browser.lock` holds the PID of the running check.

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

The seven of 14 December, in order. "By midnight" leaves out the reports whose hour is not certain, and they have their own column:

| Id | Record | Subject, kind | Outlets | Languages | Reports | Outlets by midnight | Reports by midnight | No certain time |
|---|---|---|---|---|---|---|---|---|
| `f62f94fa` | Azure outage reaches IndiGo | tech, impact | 23 | 10 | 63 | 21 | 57 | 2 |
| `68403feb` | WhatsApp and Meta outage | tech, event | 16 | 10 | 22 | 13 | 17 | 2 |
| `f40cb184` | China earthquake | civic, event | 16 | 9 | 17 | 15 | 16 | 1 |
| `d9aecc9c` | Rajasthan civil code bill | politics, event | 16 | 7 | 21 | 15 | 16 | 1 |
| `f8918033` | Inflation at 6.17% | business, event | 15 | 6 | 18 | 12 | 12 | 1 |
| `0bb2422c` | India and US trade deal | politics, diplomacy | 15 | 5 | 18 | 13 | 15 | 1 |
| `37fee055` | Indian sailors off Oman | civic, people | 15 | 5 | 16 | 14 | 15 | 1 |

**Counts are as of the download on 22 December, not as of midnight.** Some reports arrived on the 15th. A page that prints "23
outlets" beside an axis ending at midnight must say what happened to the others.

### One outlet's times are not certain

Prism has read one Hindi outlet's 12-hour clock without its "pm". So a report it published in the afternoon is stored 12 hours early, and one from the
morning is stored correctly, and nothing in the data says which is which. A repair is filed. Until it is done:

- `tools/build-data.mjs` gives that outlet's reports no time at all, in one line (`CLOCK_WRONG`). There are 87 of them in the 782 records, and in 55 records one of them was the first.
- They are listed after the others under "No certain time", they are linked and quoted as before, and they count towards the outlets. They stand at no hour, and are never first.
- In By the hour they are left out of the marks, the clock and the climbing count, and the page says how many: "1 report has no certain time".
- The time a story was first reported, and its latest report, are worked out again without them. That changed the first time of 33 stories on 14 December and 22 on the 15th.
- It also swapped the sixth and seventh of the seven. They tie on outlets and languages, and the later report breaks the tie.
- After the repair: empty that set and run the builder again.

A development that is not in this folder keeps the first time Prism gave it, and that could still be this outlet's.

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
- **Record:** the reports in the order they were published, with a figure that climbs as each new outlet reports. Reports with no certain time are listed after them and do not raise it.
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
head of the phone's Today, in the desktop bar, and above the index in One at a time.

- One at a time draws it at 24 px, not 26, from 360 to 389 px wide, because the date shares its row.
- One sheet lays the ground behind it across the whole width of the page, behind the date. As a patch around the logo it showed on the light page and dimmed the date.

**One logo is on screen at every moment, top left.** It is the lockup while the head of Today is in view, and the mark alone when it is not. The mark is never in the
dock, because the thumb's bar has the reader's places in it and the logo is not one of them.

| Where | Form |
|---|---|
| Phone, Today scrolled | The mark at the head of a slim bar of glass, with the date and "3 of 7 read" |
| Phone, record page | The mark on a round of glass. It widens into the bar, with the headline, when the headline has left the screen |
| Phone, By the hour | The mark at the head of the bar that composition already has: the clock and ruler, or the climbing count |
| 600 to 999 px, and One at a time on a desktop | The mark at the head of the rail |
| Desktop bar | The lockup, always |

### From 600 to 999 px

A rail of glass 88 px wide stands at the left with the five places, icon over name, and one column of the phone's page stands beside it. On a record page a small dock holds the
way back and "Next". It needs no Menu, because the rail shows all five. A phone held sideways gets this form too.

## For the system (T-099)

Specification 05 fixes five places in this order: Today, Stories, Search, Following, You, with names always visible. Direction A's
dock has four (Stories, Following, Search, Settings), so Today has no place in it. Direction A also titles its Stories page with a
large date. The date belongs to Today; Stories should be titled "Stories".

**The one proposal: the same five places everywhere, in one of four forms.**

| Where | Form |
|---|---|
| Phone, on Today, Stories, Search, Following, You | One glass bar under the thumb with all five, icon over name. The lit drop slides to the current place. |
| 600 to 999 px | A rail, 88 px wide, with all five. On a story or an event, a small dock with the way back and the page's one action, and no Menu. |
| Phone, on a story or a single event | The same bar parts into three: the way back, named for where it goes ("Today"); the page's one action; and "Menu", which opens the five in the same order. This is direction A's parting dock with Menu added. |
| Desktop, every page | One bar across the top: wordmark, Today, Stories, the search field in the centre, Following, You. Direction A's front page has this bar already; it gains Today, Stories and You as words. On a story page the shelf of stories starts under the bar and gives up its own wordmark, search and tools. |

- Follow moves from the right part of direction A's dock onto the story page itself, beside the story's name, because Menu takes that place.
- Language, theme and glass leave the navigation (rule 3 of the specification) and live under You.
- Composition 2 is drawn with a rail down the left edge instead of the top bar. It gives the stage its full height, and costs 96 px of width on every other page, so it is not the proposal.
- The logo leads the desktop bar. On a phone it is the mark at the top left ("The logo", above), and never in the dock.
- "Next" replaces the record in all three, so the way back is still "Today".
- Drawn in `js/chrome.js` and `css/base.css` (`mount('top')`, `mount('rail')`, `place()`), ready to be taken.
- From 600 to 999 px it is a rail with one column beside it, in all three compositions.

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

Times are UTC on 22 December. A line of text fails under 4.5:1, or under 3:1 when it is large. The test reads the pixels that are really behind each line, at several depths of each page.

**The last edits were at 18:51 to 18:52, and `base.css` is shared, so they count for all three.** In the table, **bold** is a figure taken after them. The others are older and owed again.

| Check | One sheet | One at a time | By the hour |
|---|---|---|---|
| Contrast at rest, 390 dark | **19:03: 1 of 1,927, at 4.49, see below** | 18:09: 0 of 1,589, lowest 4.76 | **18:59: 1 of 1,099, see below** |
| 390 light | 18:02: 0 of 2,022, lowest 4.80 | **19:01: 0 of 1,590, lowest 4.61** | 17:48: 0 of 1,123, lowest 5.13 |
| 1440 dark | 18:06: 0 of 3,637, lowest 4.79 | 18:07: 0 of 2,664, lowest 4.62 (large) | **19:00: 2 of 1,681, see below** |
| 1440 light | 18:03: 0 of 3,730, lowest 4.76 | **19:02: 0 of 2,665, lowest 4.63 (large)** | 17:49: 0 of 1,720, lowest 4.85, large 3.16 |
| Hover, press and focus | **390 dark: 2 of 171, see below** | **Light: 0 of 246 at 390 and 0 of 267 at 1440** | **Dark: 2 of 162 at 390 and 1 of 111 at 1440, see below** |
| Contrast in solid glass | Never measured | Never measured | Never measured |
| Logo: contrast, and exactly one on screen | **19:04: 136 read, 0 failing, lowest 5.22** | **19:05: 136 read, 0 failing, lowest 4.91** | 17:56: 136 read, 0 failing, lowest 4.73 |
| The journey, with and without reduced motion | **18:57: 0 failing** | **18:57: 0 failing** | **18:57: 0 failing (195 checks over the three)** |
| 320 to 1920 px, no sideways scroll and nothing cut | **18:58: 64 views, 0 faults** | **18:58: 64, 0** | **18:58: 64, 0** |

The contrast rows leave out lines that are under or beside a bar, or still fading in. The test counts those apart: 17 to 89 and 0 to 30 in each run.

**What the remaining contrast readings are.** Each kind was looked at in a crop.
- *One sheet, a record on a phone, "16 reports by midnight, 4 more on 15 December": 4.49 where 4.5 is needed.* This one is real, and it is not fixed. The line stands in the shade above the bar
  at the bottom, and clears it as the reader scrolls.
- *"19" in By the hour's bar on a phone, read as 2.39.* In the crop the figure stands clear on the dark bar. Why the test reads it low was not traced.
- *"18 outlets" on By the hour's lit tile, twice.* The line's box is taller than the tile. The figure itself stands on the tile at 6.8:1.
- *A focused number or headline.* The focus ring passes through the text's box and goes round the letters without touching them. On a phone the test also puts focus on a
  closed band in By the hour, which a reader cannot do there.

**Found and fixed in this session**
- By the hour, phone: at the end of a record the mark lost its round of glass and stood on the text. Checked at 227 positions at 17:54, 0 bad.
- By the hour, desktop: long Urdu, Hindi, Malayalam and Tamil headlines ran on to the photograph. Seen right at 18:56.
- One sheet: the ground behind the logo showed as a patch and dimmed the date. The new "Today" pill was too weak on a photograph in the dark theme.
- One sheet had no way back in the page on a desktop, and its Follow was cut at 320 px. By the hour's end block was cut at 320 px, and the returning focus landed off the screen.
- One sheet could lift a report with no certain time to the top of its language, and By the hour could number one as a "first".
- A day with nothing in it kept the colour of the story before it and showed a white line round the page. Seen right at 18:56.
- A design pass (finished 18:21) kept numbers and their nouns on one line, gave every control an answer to a press, set the names in the phone's bar at 12 px, and lined up edges.

**Frame times**, 18:47 to 18:49, at a load of 8 or less, just before the last small edits: 18 runs, Today and a record in each composition, at 1440, at 390, and at 390 with the processor slowed
six times. The median was 16.7 ms in every run, and no frame was over 34 ms except on By the hour's Today at 390 slowed: 2.6% were, and the longest was 100 ms.

**Glass** (`ecc:liquid-glass-design`, 17:44): no blur lies inside another, and nothing answers a hand without being a control. One to three live blurs are on screen in One sheet and By the
hour, and up to six in One at a time on a desktop.

**The data** (16:58): 782 of 782 records name as many outlets as they count. **21st.dev `check`** (18:58, after the last edit): nothing to fix in the changed styles. **`impeccable`'s detector**
(18:21, before the last small edits): 49 findings. 39 compare colours with the old `DESIGN.md` and do not count. The rest are the loading shimmer, a glow and a radial light on each page,
and one height that is animated in One sheet; all are meant.

## Still owed

Run these from `.context/tmp/t083c`. `bash owed.sh` does rows 1 to 5 in order, one browser at a time, and writes to `owed.log`. It has been checked for syntax and not run. The earlier results are in `m.log`.

| # | Owed since the last edit | Command |
|---|---|---|
| 1 | The logo in By the hour | `node logo.mjs hours` |
| 2 | Contrast in solid glass, never measured, six runs | `node con.mjs <c> 390/dark solid jobs-<c>.json`, and `1440/light` |
| 3 | The order of the Tab key on a record page, never measured, six runs | `node keys.mjs <c> 390 '#/r/f62f94fa-2b72-4765-b6be-5a52e0529f19' 170`, and `1440` |
| 4 | Contrast in clear glass, seven runs: By the hour and One sheet in light, One at a time in dark, One sheet at 1440 dark | `node con.mjs <c> <width>/<theme> clear jobs-<c>.json` |
| 5 | The painted ink of Indian scripts, since the headlines moved | `node ink.mjs <c> 390/dark clear jobs-<c>.json` |
| 6 | Frame times, only if a page changes again | `bash perf3.sh`, results in `perf3.log` |
| 7 | Safari and a real phone. Nothing has been opened on either | By hand |

`<c>` is `whole`, `steps` or `hours`. Before starting:
- The pages must answer at `http://127.0.0.1:8921/`. If they do not, run `python3 -m http.server 8921 --bind 127.0.0.1` from the top folder of the repository.
- `pw.mjs` holds the Mac's quiet blocks as fixed dates, the last one until 06:00Z on 23 December. Ask the orchestrator for the current ones and replace the list `QUIET`.
- `con.mjs` saves a picture of each failing line in `fail/`. Look at it before changing a page: most readings so far were not faults.
- After any edit to a page, run `bash m.sh`. It is the whole set and takes the 24 frames again.

## Weak points

- One sheet, record on a phone: one small line reads 4.49:1 in the shade above the bottom bar. A slightly lighter shade there, or stronger text, would settle it.
- "You're up to date" shows even when 1 of 7 is read. The specification's rule 3 allows it, but it reads oddly.
- One sheet: a long headline on desktop squeezes the photograph, and the open story looks half empty without one. It loads several record files before it draws.
- By the hour: the 63-report record has many lit slabs and may look heavy. "Midnight" stands three times on the first phone screen. When a record opens, its headline crosses the line under it for a moment.
- By the hour, desktop: Urdu is set as large as English, so a long headline takes five lines and pushes the counts down.
- One sheet and One at a time, desktop: the lead headline of 14 December ends with one word alone on its last line.
- One at a time: the rows of "Everything reported today" carry much small grey text.
- One sheet: when the end opens, a second after the last line is read, the lines above it move up by 150 px on a desktop. What is below stays where it was.
- 15 and 16 December are the only other days, so the arrows soon reach a day that is not here.

## Next

1. An independent critic, then the advisor (the orchestrator starts both).
2. The founder's choice of a composition. Readings and Ask must be drawn in it before it is built.
3. When the publication times are repaired: empty `CLOCK_WRONG`, rebuild the data, and take the final frames again.
