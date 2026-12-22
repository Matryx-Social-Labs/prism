# Today and the record page (T-083-c): notes

Session 1, 22 December 2026. **No page is built yet.** This folder holds real data and the tool that builds it.
The three compositions below are decided on paper only: no HTML, CSS or JS exists for them, and `css/` and `js/` are empty.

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

## The three compositions (decided, not built)

The order in all three is the specification's: most reported first.

### 1. One sheet (`whole.html`)
- **Reads:** the whole day is one pane of glass on one screen: seven numbered lines, each led by its outlet count, no photo tiles.
  A line opens in place as lit glass in its subject's colour, with the photograph, one quote and the way to the record. The other
  lines stay clear, and the room takes the open item's light. A read line gets a mark and the word "Read".
- **Ends:** at the sheet's last line, "You're up to date". Everything else starts below the sheet.
- **Record:** a two-page spread. Languages are rows with counts. Opening one shows its reports and changes the large headline to an
  outlet's own headline in that language.

### 2. One at a time (`steps.html`)
- **Reads:** each item fills the window with its subject's glass, words directly on it. The reader swipes, uses the arrows, or picks
  from a labelled index of seven. The dock splits into back, "2 of 7" and next. On desktop, a wide stage with its neighbours at the edges.
- **Ends:** on an eighth page where the seven come back as a list to tap, with counts in a sentence.
- **Record:** a wall of every outlet's own headline in its own script, then quotes, the full list and the story.

### 3. By the hour (`hours.html`)
- **Reads:** seven bands in rank order on one midnight-to-midnight axis, each made of its real report times. Dragging the hour moves
  the room's light and makes each count climb.
- **Ends:** at midnight, then everything reported, by hour. The counts at midnight are the "by midnight" columns above (22 for the
  Azure outage, not 23), so later reports need their own printed line.
- **Record:** reports in the order they were published. A fixed figure climbs from 1 to 23 outlets and languages light up as they join.
- **Risk:** seven long bars in seven hues would be a rainbow strip, which is banned. Use separate marks, with only the band being
  read fully lit.

### States each one needs
Rest, hover, press, focus, selected, loading (same box sizes, no shift), an empty day (16 December, saying Prism was not
collecting), failure (in the block that failed, with a retry), a day still filling (15 December, "so far", with the time last read),
a failed photograph, reduced motion, solid glass, and the whole page by keyboard.

### Planned files
`js/sys.js` is the only file that imports direction A's modules, so its changes reach these pages in one place. Then `data.js`,
`chrome.js` (dock and bar), `chart.js` (everything reported), `record.js`, and one JS and one CSS file for each composition. Pages link
`../../directions/a/css/tokens.css` and `glass.css`. Routes: `#/`, `#/r/<id>`, `#/day/<date>`. Switches: `?theme=`, `?lang=`,
`?state=loading|error|offline`. A record whose story is not in direction A's prototype links to the live story page.

No token has been added. None is waiting for the system session.

## For the system session: navigation

Specification 05 fixes five places in this order: Today, Stories, Search, Following, You, with names always visible. Direction A's
dock has four (Stories, Following, Search, Settings), so Today has no place in it. Direction A also titles its Stories page with a
large date. The date belongs to Today; Stories should be titled "Stories".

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

## What was checked, and when

| Check | When | Result |
|---|---|---|
| Every record names as many outlets as it counts | After the last data edit | 782 of 782 |
| Day totals, the seven, kinds, photographs, quotes, times by midnight | After the last data edit | As printed above |
| Photo hosts load in Chromium | Before the last data edit | The hosts named above failed or sent thumbnails |
| Direction A seen at 390 and 1440 dark (list) and 1440 dark (story), and the live feed at 1440 | Before direction A's latest changes | Look again before building |

**Not checked, because no page exists:** contrast, keyboard, reduced motion, scrolling, states, both themes, 390 and 1440, the craft
skills, 21st.dev `check`, own critique. A live record page was not opened either.

## Next

1. Look at direction A again; its glass, list, front and story styles changed during this session.
2. Build the shared files, then composition 1 with its record page at 390 and 1440 in both themes. Look at it before starting 2 and 3.
3. Build 2 and 3, then every state in each.
4. After the last edit: contrast (4.5:1, 3:1 for large text), keyboard, reduced motion, scrolling, and screenshots in both themes.
5. Run the craft skills and 21st.dev `check` (log it in the usage ledger), then critique and fix.
6. Write the behaviour notes for web and for the app.
