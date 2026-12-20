# Story page, comp C: both, by size (T-083-b)

Open `c.html` from a static server at `docs/design/v3` (it loads `../data/stories.js`, the public-API data read
20 December 2026). Address: `?story=long|short|one|quiet`, `&theme=light`, `&glass=full|lean|solid`,
`&motion=reduce`, `&lang=all|en|hi`, `&read=<development id>` (following, last read there),
`&at=<development id>` (arriving from a link), `&strip=0` (hide the comp controls). The strip ("Comp C controls")
sets the same states. Reader states such as language, last read, arrival and Follow are comp controls, not data.

## The variant

Under 1024 the line is the page. Each development prints its first report rows on the line at rest, and
"All {k} reports" opens the rest inside the line, in place. From 1024 the page is master and detail. The name and
the line sit at left, and each entry there still prints its first rows, set a step smaller. The chosen
development's full set sits in a docked pane at right. The pane is solid (0 blur layers), in the reading flow,
sticky under the masthead and scrolls on its own, while the line keeps its own scroll. The lit seat marks the
chosen entry. Opened, chosen and the opener are one piece of state, drawn wherever the width puts it.

At rest the pane holds Latest's development in full: its reports in published order, then its quotes. So the
header carries no Latest. The header holds only the name, the span figures with Follow, the state lines (returning,
quiet, one source) and, from 1024, the Began line. Nothing on the page prints Latest twice as a summary. Latest's
entry on the line is the master row, and the pane is its detail.

## A: how the reports sit on the line, against the seven things

1. **Where it stands, how it began.** Under 1024 the first entry is Latest, labelled "Latest", or "Last
   development" when the story is quiet. Quiet means 7 days or more, so "Nothing new in {d} days." prints in the
   header. When the latest is 1 to 6 days old, a stated gap reads "No development in the 5 days since 15 Dec" above
   it. The span's first figure reads "90 days running, since 17 Sep" and opens Began. From 1024 a Began line with the
   first headline sits under the span, and the pane holds Latest.
2. **Developments in order, each with its reports.** Each entry shows its time, Prism's headline, "Prism's
   headline, from {k} reports", up to 3 report rows (time, outlet, the outlet's own headline in its own script,
   linked out), then one count-and-opener line. The rows are the record, so no tap is needed to see who reported.
3. **New since you read.** See below.
4. **Follow.** The Follow button sits on the span line and is pressed in place
   (busy, then "Following", then the toast "Following on this device."). Pressing it again opens the panel: "Alerts
   for this story" (switch), "When a development is reported by 2 or more outlets. At most 3 a day.", then Unfollow.
5. **What was said.** Quotes live in the development's set, after its reports ("What was said · n quotes"). The
   opener counts them ("All 27 reports and 18 quotes"; "2 quotes" when every report is already shown). Reported
   speech is labelled "Reported speech" and never quote-styled.
6. **A long story.** Pages of 30, day headings with their count, gaps stated in days, and the jump by month then by
   day (E).
7. **Their languages.** See B.

## B: how many at rest, and which

3 at rest, at every width. In the long story the 90th percentile development has 3 reports: 601 of 878
developments have 1, 176 more have 2 or 3, so 777 of 878 print whole on the line and the opener never appears
for them. The 3 rows are the first published, in published order. Undated reports go last and say "No time".

When the reader chose languages, the rows are the first 3 in the reader's languages, still in published order. If
the first report overall is in another language, one fact line keeps it on record: "First reported by Deccan
Herald at 06:47, in English". If the reader's languages have none, the line says "No report in हिन्दी yet". The rest
is one tap away and named by what it is: "1 report in English", or "22 reports in 7 other languages". It is
counted, never forced and never hidden without a count. Opening that case shows the other-language rows at once,
so it is never two taps.

## C: one rhythm at 1 and at 27, and at 177

Every entry is the same shape: time, headline, whose line, at most 3 rows, then one line with the count and opener.
The size is said by the count, never by the entry's height. A 1-report entry has no count line, because its row
already says it. A 27-report entry has 3 rows and "20 outlets in 8 languages · All 27 reports and 18 quotes". At 177
the entry is the same height, with 3 rows and "All 177 reports". Opened in place under 1024, or in the pane from
1024, the set prints its rows in published order. Not built: at 177 the in-place set should page by 30 inside the
entry ("30 of 177 shown · More reports"). The data has no 177-report development, so no row was drawn. This is open.

## D: the first screen, measured

| Width | What is on it | Measured |
|---|---|---|
| 390×844 | mast, back and Share, the name, "90 days running, since 17 Sep · 878 developments · 33 outlets · 13 languages", Follow, How it unfolded with its count, Jump to a date, the gap line, the day heading, the Latest entry **with its report row** | Latest entry 480–696, its row 602–684, band top 713 |
| 320×640 | the same down to How it unfolded and its count | heading 374–398, band top 509, Latest's head at 562 (under the band). It shows on the first scroll. |
| 1440×900 | name, span with Follow, Began; How it unfolded, Latest's entry with its row; **the pane: Latest in full** | the pane's reports start at 394 |

The Indic rows were checked at 390 in the Hindi frame and in the quiet story (Malayalam). They run to 3 lines
with no clip at `--lh-row-in`. No story label in the data is Indic, so a long Indic name was not measured. It wraps
by `text-wrap: balance`, and `overflow-wrap: anywhere` stops it running past the edge.

## E: the jump, and arriving

"Jump to a date" appears when a story has more than 30 developments or spans more than 31 days. It opens a sheet
(under 1024) or an anchored panel (from 1024) that lists only months with a development and their counts
("November 2026 · 297 developments"). Choosing a month lists only its days that have developments. Choosing a day
moves the line's window to that day and never filters. "Showing from Wednesday 28 October." comes with "Back to the
latest" and "Newer developments", and "Older developments" with "{n} of 878 shown" sits at the foot, with the scroll
anchored. The foot of the last page says "This is where the story began, 17 Sep 2026."

Arriving from a shared link or an alert (`&at=`) opens the window at that development's day and opens its set (in
place under 1024, in the pane from 1024). It says "You opened a link to one development, 9 Nov. Back to the
latest". Focus stays where the browser puts it, and the page does not grab focus.

## New since you read

This applies only when following, and last read is set as a comp control. The header says "9 new developments
since you read, 14 Dec, 17:36 IST". Each newer entry carries the word "New", and so does the pane when it holds one.
The line has a divider "You read up to here, 14 Dec, 17:36 IST" (a 1 px ink rule, not hue). Unfollowing clears
all of it.

## Other decisions

- **The rail at 1440 folds away.** The line needs the width for Indic report rows next to the pane. The rail would
  repeat the Stories destination. The other running stories are listed after the line at every width ("Stories
  that run for days").
- **The 1024 switch.** A set open in place becomes the chosen development beside the line. The entry keeps its
  screen position, and its head is never under the masthead. Going back below 1024, the chosen development opens in
  place. This was checked both ways in the browser.
- **Moving between sets.** Under 1024 the reader opens any entry in place, and several can be open. From 1024 the
  reader chooses an entry and the pane follows. The pane's foot has Newer and Older, each with the neighbour's
  headline. "Latest" at the pane's top returns to rest.
- **The same headline as the story's name** (short and one-source stories): the entry and the pane say "Same
  headline as the story's name" and do not print it twice (audit #10).
- **One-source story:** "One source so far" is said once, in the header, and not on each entry.

## Measurements

| What | 390 | 1440 |
|---|---|---|
| Live blur layers, full | 1 at rest (band); 2 with the toast (band + toast); 1 with a sheet (the lip; the band is held static) | 1 at rest (mast); 2 with the jump panel or the toast |
| Live blur layers, lean | 1 (band); 1 with a sheet (the lip wins) | 1 (mast) |
| Live blur layers, solid | 0 | 0 |
| The pane | not drawn | 0 (solid ground, always) |
| Press first answer on the report opener (5 presses) | 24–32 ms | 30–32 ms |
| Console errors | none (4 stories × 2 widths, plus every flow below) | none |
| Sideways scroll at 320 | none (scrollWidth 320) | — |
| Targets under 44 px outside running text | none | none |

Contrast was computed from styles against the ground. On the lit seat it was measured from pixels.

| Text or edge | Dark | Light |
|---|---|---|
| ink (names, headlines, report rows, New, Latest, node ring) | 16.63 | 16.30 |
| ink-2 (fact lines, outlet names, gap lines, labels, the Began headline) | 8.37 | 6.85 |
| ink-3 (times in mono, whose line, day count, Began, "of n shown"; the figures' underline; the line's 1 px rule) | 5.83 | 5.27 |
| **worst: ink-3 on the chosen entry's lit seat** | **4.63** | **4.56** |

Flows driven in the browser (gstack's headless Chromium, `$B`; Aside is not installed): open and close in place;
the 27-report development through `&at=` at 390 and 1440; the switch both ways; pane Newer and Older; Older
developments; Jump by month, then day, then Back to the latest; Follow, the panel, then Unfollow; "Fail the next
action" on the opener ("The reports did not load. Check the connection, then press the count again."); the lens bar
("No Cyber reading here"); dir=rtl (the line, nodes and rows mirror; no sideways scroll). Share in headless Chromium
answers with its error state "Could not copy the link", because clipboard permission is denied there. A real browser
was not tried.

## Shots (`shots/c-*.png`, viewport only, octree-quantised, 568 KB for 17)

long 390 and 1440 in dark and light; short 390 and 1440; one 390; quiet 390; long 320; Hindi 390; the
27-report development opened at 390 and in the pane at 1440; new since you read at 390 and 1440; lean 390; 768;
1024.

Critique per shot:
- At 1440 the chosen entry's lit seat is heavy for a 180 px record, and the house seat's small specular tick shows
  at its top corner.
- The pane at rest on the long story holds a 1-report Latest, so it adds only "One source so far". It earns its
  width on a big development (the 27 frame) and not at rest on this data.
- 320×640 leaves Latest below the band.
- Short at 1440 is mostly the name.
- The quiet story reads well, because "Nothing new in 70 days." and "Last development" carry it.
- Light theme: the seat's grey wash is the weakest contrast on the page (4.56).

## Skills run, and what each changed

- **design-html** was used as a checklist only. Its Pretext, contenteditable, state-root and AskUserQuestion steps
  conflict with the brief (no libraries, files only under comps), so they were skipped. Its ship floor and lint
  changed three things. "Back to the latest" now links to a real address instead of `#`. The two-column page is
  capped (it ran 1970 px at 1920). The lint's other blocks sit in the shared `tokens.css` and `prototype.css` (listed
  in the asks).
- **design-taste-frontend** ran in review mode. It is a marketing-site skill, so its photo, hero and effect rules do
  not apply. Its edges, tap-size, 320-overflow and heading-order checks were run as a script, and all passed. It
  changed nothing.
- **emil-design-eng** found no `transition: all`, every hover gated by `hover-fine`, press by scale token, and
  `c-print` used only one-shot on new nodes. It changed nothing.
- **unslop (polish)** snapped the compact row padding from 6 px to `--s-2` and dropped the period on "No report in
  … yet". The template check passes: the line of dated reports is Prism's alone.
- **browse** took every frame. It found and fixed:
  - `null` printed in the header;
  - the pane collapsed to 37 px (a `.pane` class clash with tokens.css; renamed `st-pane`);
  - "Sept" from en-GB (and then "Sepember", fixed);
  - the opener saying "All 1 report" in the Hindi state;
  - the header pushing Latest off the phone's first screen (Follow now runs on after the counts, and Began moves
    into the first figure);
  - the arrival link grabbing focus;
  - the width switch losing the entry.
- **21st check** ×3 (c.css core rules, c.html body markup, c.js seat, press and open-in-place): 0 findings. The
  ledger line is in `~/prism-program/design-refs/21st-usage.md`. No find, create or show.

## Self-critique

- The variant's strength is also its cost at 1440. The line and pane say the same thing whenever Latest is small,
  which is most of the time on this data (601 of 878 developments have one report).
- Under 1024 several sets can be open at once. That is good for comparing, but a long open set pushes the line
  far down, and only "Show fewer" (at its foot and at the opener) brings it back.
- The pane's Newer and Older steps print the neighbour's headline ragged at the end edge. They work but read
  untidy.
- Hiding the Began headline under 1024 trades thing 1 against the first screen. The date stays visible ("since 17
  Sep") and the headline is one tap away.

## Open

- In-place paging for sets above 30 (C, at 177).
- The Menu button was omitted, because the five destinations ride in the band.
- Real-device checks were not done (iOS glyph clipping, real clipboard and share).
- Urdu chrome was not done (only dir=rtl was smoke-tested).
- Lens readings were not done: the data has none, so only "No {Lens} reading here" is drawn.

## Asks of the components lane

1. Namespace `tokens.css` `.pane` (the lens glyph's SVG class). A page layout class of that name collapses to a
   22 px square.
2. A "row seat" for tall records. The lit seat over a 180 px entry is heavy, and its specular tick shows. A quieter
   fill, or the seat drawn on the node and time only, would do.
3. Fix the design lint's blocks in shared files:
   - `prototype.css` `.c-fld` and `.c-trk` transition `box-shadow` while focus sets it, so the ring fades in;
   - `tokens.css` `.tf-i` draws focus with a border;
   - `prototype.css` `.c-under` uses pure #000/#FFF;
   - `tokens.css` `html:has(dialog:modal) { overflow-x: hidden }` breaks `position: sticky`, so this comp's pane
     unsticks while a sheet is open;
   - the double sticky `.rail` and `.detail`.
4. A shared IST date formatter in `packages/core`: en-GB prints "Sept", and the house short month is three letters.
5. A story-line entry component (time, headline, whose line, up to N report rows, then the count-and-opener line)
   with an in-place set and a paged set, used by both the line and the pane.
6. Share: use `navigator.share` on touch before the clipboard, and give a design for the clipboard-denied state.
