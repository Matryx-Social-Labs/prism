# The story page: critique of comps A, B and C (T-083-b)

An independent critic's read, 2026-12-21. I made none of the three comps. Everything below was measured by me in a
headless Chromium (the gstack browse binary) against `docs/design/v3` served on localhost, on the four real stories in
`data/stories.js`. I read the designers' own notes (`comps/{a,b,c}.md`) only after the ranking was written; the last
section checks their claims.

How to read the numbers:
- **Page px** is the distance from the top of the page with the comp's own control strip removed (the strip is 45 to
  69 px and is not part of the product). The floating band (lens bar and the five) starts at 713 px on a 390×844 screen
  and at 437 px on 320×568, so a row is on the first screen only if its bottom is under that.
- **Response** is from a scripted click to a painted frame (`performance.now()` and two `requestAnimationFrame`s in the
  page), 5 trials on the long story, median. "First" is the first changed frame (press or busy state). "Rows" is the
  frame in which the reports are painted. A and C wait on a **simulated** fetch when opening (A 600 ms, C 450 ms under
  1024, `NET_MS` / `SET_MS`); B simulates none. The simulation is not design, so the net figure is given too.
- **Blur** counts elements with a `backdrop-filter` that are visible at the same time.
- **Contrast** is computed from computed colours, alpha composited over the ground. Text on a gradient (C's lit seat)
  cannot be read this way; see the claims section.

Screenshots: `.context/tmp/t083b/critic/` (not in the repository).

## 1. Measurements

### First report row (page px, top to bottom; "yes" = whole row above the band or fold)

| comp | 390 short (median) | 390 long | 390 one source | 390 quiet | 320×568 short | 320×568 long |
|---|---|---|---|---|---|---|
| A in place | 737–861, no (all of it under the band) | 683–778, top only | 758–857, no | 737–861, no | 817, no | 742, no |
| B beside | 623–765, top only | 701–782, top only | 666–755, top only | 846–988, no | 688, no | 771, no |
| C both | 624–735, top only | **602–684, yes** | 677–764, top only | 671–808, top only | 705, no | 684, no |

| comp | 1024×768 short | 1024×768 long | 1440×900 short | 1440×900 long | 1440 one source | 1440 quiet |
|---|---|---|---|---|---|---|
| A | 771–896, no | 647–743, yes | 711–786, yes | 615–664, yes | 711–780, yes | 781–857, yes |
| B | 696–785, top only | 678–759, yes | 605–694, yes | 646–706, yes | 668–731, yes | 754–843, yes |
| C | **352–474, yes (pane)** | 394–487, yes (pane) | **352–450, yes (pane)** | 394–466, yes (pane) | 352–425, yes | 426–524, yes |

On the median story at 390 no comp puts a whole report row on the first screen. A is the furthest away: it prints the
story's name a second time as the latest development's headline (the two are the same sentence on the short story),
and Follow takes a row of its own.

### Everything else

| measure | A | B | C |
|---|---|---|---|
| Lowest text contrast, dark / light (390 short, 1440 long; mono times, whose line, counts, gap lines) | 5.83 / 5.27 | 5.83 / 5.27 | 5.83 / 5.27 (4.63 / 4.56 on the chosen entry's seat, the designer's pixel figure; not re-measurable from styles) |
| Response, open a development: first / rows, 390 | the reports are already on the line; the headline goes to the record page | 13 / 30 ms (sheet) | 14 / 497 ms (in place; 47 net of the simulated 450) |
| Response, open a development, 1440 | as 390 | 14 / 31 ms (pane) | 19 / 30 ms (pane) |
| Response, "All k reports", 390 | 15 / 663 ms (63 net of the simulated 600) | 14 / 30 ms | 14 / 497 ms (47 net) |
| Response, "All k reports", 1440 | 14 / 663 ms (63 net) | 13 / 29 ms | 13 / 30 ms |
| Blur layers at 390, full: rest → reports open → date jump open | 1 → 1 → 1 | 1 → **2** (band + sheet lip) → 1 | 1 → 1 → 1 |
| Blur at 390, lean / solid (rest and open) | 1 / 0 | 1 (lip wins when open) / 0 | 1 / 0 |
| Blur at 1440, full: rest → open → date jump | 1 → 1 → 2 (masthead + panel) | 1 → 1 → 2 | 1 → 1 → 2 |
| Blur at 1440, lean / solid | 1 / 0 | 1 / 0 | 1 / 0 |
| D-39 / DESIGN.md caps (phone 2 full, 1 lean; desktop 3 full, 1 lean; solid 0) | within | within (at the phone cap with the sheet open) | within |
| Targets under 44 px (320, 390, 1024, 1440; 4 stories) | 0 (headline and report links reach 44 through `::after`) | Began link `.b-bl` 40 px tall at 1024 and 1440 | 0 |
| Horizontal overflow (same 16 cases) | 0 | 0 | 0 |
| Console errors (same 16 cases) | 0 | 0 | 0 |
| Rendering faults found | none | **quotes print as `[object HTMLElement]`** in the pane and the sheet (12 times on one development of the long story) | none |

### The long-story check

The 177-report development is not in the data. The largest in the long story holds 27 reports, and its neighbours
hold 1, 1, 27, 1, 2. All three comps cut the line at 3 report rows, so the 27-report entry is about twice a 1-report
entry and a 177-report entry would be the same height as the 27-report one: the count, not the height, says the size.

| entry height (px) | A | B | C |
|---|---|---|---|
| 27 reports, closed, 390 | 531 | 526 | 515 |
| its 1-report neighbours, 390 | 421, 293 | 250, 276 | 260, 241 |
| 27 reports, closed, 1440 | 367 | 410 | 351 |
| its 1-report neighbours, 1440 | 349, 245 | 199, 226 | 166, 166 |

A's 1-report entries are the tallest (293 to 421 px at 390) because each one adds the "One source so far" row and an
opener for its quotes; the rhythm holds but the line is slow to scroll.

## 2. The seven things, scored 1 to 5

The median (short) story first; the long story decides thing 6.

| thing | A 390 | A 1440 | B 390 | B 1440 | C 390 | C 1440 |
|---|---|---|---|---|---|---|
| 1. Where it stands now, and how it began | 3: Latest is the first entry; Began is hidden under 1024, reached by "{d} days running" | 4 | 4: Began printed in the head (65 px) | 4 | 3: the start date rides the span ("since 17 Sep"); Began hidden under 1024 | 5: Latest with its reports in the pane, Began beside the name |
| 2. Developments in order, each with its reports | 3: first row entirely below the band; the name is printed twice | 4: the three-column report rows read best of the three | 3: the sheet covers 58% of the screen and repeats the rows already on the line | 4: "Who reported it" at rest shows who came first and how it spread | 4: closest to the top; "Same headline as the story's name" saves the repeat | 4: first row at 352 px, but the pane repeats the line |
| 3. New since last read | 5: count of new developments and of new reports on earlier ones, `New`, divider, and the signed-out Remember / Don't remember step | 5 | 3: count, `New`, divider; no remember step | 3 | 4: count, `New`, divider; no remember step | 4 |
| 4. Follow from the top, and know what it sends | 4: Follow on its own row; the panel says "2 or more outlets. At most 3 a day." | 4 | 2: Follow in the top bar, but nothing says what following sends | 2 | 5: Follow on the span row; the panel says the rule | 5 |
| 5. Find what was said | 4: verbatim, speaker and role, in place | 4 | 1: quotes do not render | 1 | 4: verbatim, speaker, reported speech labelled | 4 |
| 6. Move through a long story | 4: jump (devs > 30 only), "Back to the latest", the shared-link arrival line | 4 | 4: jump from the day heading, holes with "Show the next 30" | 4 | 4: jump, newer and older pages with the place held | 4 |
| 7. Keep their languages | 4 | 4 | 3: other languages named in English ("Malayalam") | 3 | 4 | 4 |
| **total of 35** | **27** | **29** | **20** | **21** | **28** | **30** |

Thing 6 was checked by opening the jump and loading older entries once per comp, not tested exhaustively.

### Read-only lenses

**Fixed truths.** All three: every count I sampled is computed from the data (B's per-outlet counts in "Who reported
it" match the data exactly, e.g. 181 and 138 for two outlets); quotes are verbatim and never truncated (no slicing or
ellipsis in any render path); development headlines say they are Prism's ("Prism's headline"); no machine summary on
the line; no prism imagery, beams or gradients beyond the mark. Exceptions: C's line drops the words "One source so
far" and "Reported by {k} outlets in {l} languages" on entries with 3 or fewer reports (DESIGN.md, Numbers: the words are
required at k = 1 and a mark never replaces them); B shows a count of quotes and then renders garbage in their place.

**Unslop audit (signs only, no fixes).** No sign in any comp: no hue gradients, glows, emoji, uppercase tracked labels,
`transition: all`, looping motion or italic emphasis; negative tracking only on display-size names. The one pattern
close to a sign is the lit seat drawn round a whole chosen entry in B and C (a raised card with a rim and a sheen on a
reading row), which DESIGN.md also rules out for story rows. Template check: none of the three could belong to another
product; the provenance rows, scripts and counts are its own.

**Impeccable critique lens (single context, no sub-agents, no snapshot persisted: a lens, not a full critique run).**
Detector: 2 advisory findings per comp, both a colour on the comp's own control strip, not the page (false positives
for the page). Nielsen heuristics, 0 to 4 (A / B / C): status 3/3/3, real-world match 3/2/3 (B's "remarks" vs
"quotes"), control 3/3/3, consistency 3/1/2 (B's broken quotes and English language names; C's missing count words),
error prevention 3/3/3, recognition 3/3/3, efficiency 2/3/3 (B and C step Newer and Older in the pane), minimalism 2/2/3
(A repeats the name; B's sheet repeats the line), recovery 3/2/3 (B has no failure path for opening), help 3/3/3.
Totals 28 / 25 / 29 of 40. Cognitive load is lowest in C at 390 and in A at 1440 (one column, no second surface).

## 3. Ranking

1. **C, both by size.** Best at the two widths that weigh most: the only comp whose first report row clears the band at
   390 (long story), the earliest first row at 1024 and 1440 (352 px, in the pane), Follow with its rule on the span
   row, quotes in place under 1024 and beside from 1024, and 0 targets under 44 px. Its faults are fixable: the pane at
   rest repeats rows the line also prints, and the count words are dropped on small entries.
2. **A, in place.** The best line at 1440 (the three-column report row) and the only comp that designs the signed-out
   "new since" form (Remember / Don't remember). It loses at 390, where it matters most: its first report row is wholly
   below the band on all four stories, because it prints the name twice on the median story and gives Follow its own row.
3. **B, beside.** It has two of the best single ideas (the "Who reported it" pane at rest: each outlet in the order it
   first reported, with its count; and Began in the head at 390) and the fastest open (30 ms, because it simulates no
   fetch). But quotes do not render (thing 5 fails), Follow does not say what it sends (thing 4), and under 1024 the
   non-modal sheet covers 58% of the screen while the band sits on its lowest 131 px and the line's rows repeat in it.

## 4. The hybrid, choice by choice

**A. Where the reports open: C's rule.** In place under 1024; from 1024 the line at left and the chosen development in
a pane. In place costs 0 blur layers and keeps the line visible; B's sheet took the phone to its 2-layer cap and covered
58% of the screen (354 to 844 px) with rows the line already shows. From 1024 the pane gives the earliest first report
row of any comp (352 px at 1024 and 1440 on the median story, against 605 to 771 px for the others). Two changes to C:
while a development is in the pane, its entry on the line prints the headline and its count sentence only, not its rows
(today the same row is on screen twice at 1440); and under Latest the pane at rest carries B's "Who reported it" list
(each outlet in the order it first reported the story, with its count), which repeats nothing the line shows and answers
"who reported first and how it spread" for the whole story.

**B. How many before "All {k} reports": 3, the first published, in the reader's languages first.** All three already
do this, and the data supports it (p90 is 3 on stories with a timeline, so 90% of developments show in full). Take
C's opener words ("All 10 reports and 7 quotes", naming what opening adds) and C's and B's fact line when the first
report is outside the reader's languages ("First reported by {outlet} at {time}, in {language}", the language in its
own script as A and C print it). Send the reports of the loaded page with the story, so opening never waits a round
trip: B's 29 to 31 ms is the result, against 497 and 663 ms with a fetch.

**C. The rhythm when one development has 177 and the next 1: the cut at 3 rows, plus the count words on every entry.**
Measured: the 27-report entry is 2.0 to 2.1 times a 1-report entry in B and C, 1.5 to 1.8 in A; 177 would measure the
same, because the rows stop at 3. Keep A's and B's words on every entry ("Reported by {k} outlets in {l} languages", or
"One source so far" with the ring), which C drops when the rows already show. Keep quotes behind the opener at rest
(no comp prints one at rest, and A's quote openers make its 1-report entries 293 to 421 px tall: put the quote count
in the opener's words, C's form, not on a row of its own).

**D. The 390 first screen: C's head, with two cuts.** Back, Share, the name, the span with "since {date}" and Follow at
its end (C), "Nothing new in {d} days" when quiet, How it unfolded in one line of description, then Latest with its
first report row. Take B's and C's replacement when the latest headline equals the name ("Same headline as the story's
name"; A spends 83 px on the repeat). Then drop the day heading above the newest entries, which story.md already
rules ("the three newest entries stand without a date"): in C it costs 49 px (497 to 546), and without it C's median
first row moves from 624–735 to about 575–686, clear of the band at 713. This is an estimate from the measured blocks,
to be re-measured. At 320×568 no comp reaches a report row (band at 437, rows from 684); that size gets the name, span,
Follow and Latest's headline, and says so in the page file.

**E. When the date jump appears: B's and C's union rule.** More than 30 developments, or a span over 31 days. A shows
it only past 30 developments, so a story of 12 developments over two months would get none. Keep A's arrival line
for a shared link ("You opened a link to this development", with "Back to the latest").

**F (signed-out "new since"): A's Remember / Don't remember step,** spec 02's own words, which B and C did not build.

## 5. Fixes

| severity | comp | where | fix |
|---|---|---|---|
| CRITICAL | B | `b.js`, the pane and sheet parts list: `d.quotes.map(quote)` is a nested array that the caller appends as one value, so it prints `[object HTMLElement],…` (12 times on one development of the long story, 4 on the quiet story) | spread it: `...d.quotes.map(quote)`; then check every reported-speech and quote form renders |
| HIGH | all | the 390 first screen on the median story: first report row A 737–861, B 623–765, C 624–735, band at 713 | the cuts in hybrid D; re-measure at 390 and 320 with a long Indic headline |
| HIGH | A | the latest entry on a story whose name is its headline prints the same sentence twice (`a.js` entry render; 83 px at 390) | B's or C's replacement line |
| HIGH | B | Follow (`b.js` `follow()`) toggles with a toast and nothing says what following sends | spec 02's panel: "Alerts for this story", "When a development is reported by 2 or more outlets. At most 3 a day.", Unfollow (A and C have it) |
| HIGH | B | under 1024 the non-modal dock (`#dock`, 354 to 844 px on 390×844) sits under the band (z-index 5 vs 6), which hides its lowest 131 px, and its body repeats the headline and the rows on the line | use in place under 1024 (hybrid A); if a sheet stays, the band yields while it is open and the sheet shows only what the line does not |
| HIGH | C | from 1024 the pane at rest repeats Latest's rows that the line also prints (the same row twice at 1440 long and 1024 short), story.md's reason for refusing a pane | the chosen entry's rows leave the line while the pane shows them; B's "Who reported it" fills the pane under Latest |
| MEDIUM | C | `c.js` `entry()`: `count` is null when the rows fit, so "One source so far" and "Reported by {k} outlets in {l} languages" are missing on the line | print the count sentence or the one-source words on every entry (DESIGN.md, Numbers) |
| MEDIUM | B, C | the chosen entry on the line carries the lit seat, a card with a rim (`b.css #lineW > .c-seat`, `c.js seatLine`); DESIGN.md: story rows take no fill, card or seat, and a selected result takes the pressed flood and the 2 px ink edge; C's own pixel reading of ink-3 on it is 4.56:1 in light | the selected-result form; it also removes the thinnest contrast on the page |
| MEDIUM | A, C | opening waits on a simulated fetch (`NET_MS` 600, `SET_MS` 450): rows paint at 663 and 497 ms | ship the loaded page's reports with the story; the busy ring stays for "Older developments" only |
| MEDIUM | A | at 390 Follow takes a row of its own under a span that already wraps to 2 rows | C's span row with Follow at its end |
| MEDIUM | B | the sheet title says "12 remarks" for what the opener calls "12 quotes" (`b.js` `sheetTitle`) | one word: quotes, with reported speech counted as "reported" |
| LOW | B | language-filter lines name languages in English ("in Malayalam") | the language's own name in its script, as A and C |
| LOW | B | the Began link `.b-bl` is 40 px tall at 1024 and 1440 | `display: inline-block` with the 44 px line box, or the `::after` reach A uses |
| LOW | A vs B, C | "Nothing new in 58 days" (A) vs "57 days" (B, C) for the same data | count calendar days in IST, as A does |
| LOW | B | the read time shows 01:43 where A and C show 01:42 for the same mark | truncate to the minute, never round up |
| LOW | B, C | the rail of running stories leaves the 1440 layout (the base keeps it from 1024) | the advisor rules where the other running stories go once a pane takes the right column |
| LOW | B, C | in the pane, a report's time on another day stacks in three lines ("14 / Dec / 16:18") | a wider time column or the day on its own line above the time |

## 6. Designers' claims checked

**A (`a.md`).**
- Holds: 1 blur layer at rest at both widths (band 13.2%, masthead 9.8%); contrast 5.83 / 5.27 for ink-3 at 13 px;
  no overflow at 320; no target under 44 px (the `::after` reach); 0 console errors; a first answer to a press well
  under 100 ms (I measured 14 to 15 ms headless).
- Holds with a caution: "the latest development's stamp and headline are on screen above the band" at 390 long. True
  for the stamp and headline; the first report row is not (683 to 778 page px), and on the short story the whole row is
  under the band (737 to 861). The notes do not claim a report row on the first screen, and say 320 is open.
- Not checked: the band printing solid at 320×640 because of the area cap (I measured 320×568).

**B (`b.md`).**
- Does not hold: "Targets: none under 44 px tall" (the Began link is 40 px at 1024 and 1440).
- Does not hold any more: the first-screen table's short-story figures (Latest headline 650 to 702, first row ends at
  894 viewport px). I measured the headline block at 531 to 615 page px and the row ending at 811 viewport px: the
  page has changed since, for the better, but the table is stale.
- Holds: the pane is solid (0 layers); 1 blur layer at rest; 0 console errors; contrast 5.83 / 5.27 on the ground.
- Not reported in the notes: quotes render as `[object HTMLElement]`. The notes say, correctly, that spec 02's Follow
  panel is not built.

**C (`c.md`).**
- Holds: at 390 on the long story the Latest entry with its report row is on the first screen (602 to 684 page px);
  at 1440 the pane's reports start at 394; blur 1 at rest, 2 with the jump panel or toast, lean 1, solid 0; no target
  under 44 px; 0 console errors; ink-3 5.83 / 5.27 on the ground.
- Cannot be re-measured from styles: 4.63 / 4.56 for ink-3 on the chosen entry's seat (a gradient). Taken as reported;
  it is 0.06 above the floor in light, which is why the fixes remove the seat.
- Incomplete: the notes say "One source so far" is said once in the header for a one-source story, which is right for
  that story, but do not say that the words also disappear from 1-report entries in many-outlet stories, which
  DESIGN.md requires.
- Holds, and named by the designer as the comp's cost: at 1440 "the line and pane say the same thing whenever Latest
  is small". The fix above answers it.
