# Story page · comp A: "In place, at every width" (T-083-b)

Open `a.html` (served over http, e.g. `python3 -m http.server` from `docs/design/v3`, then
`/screens/story/comps/a.html`). It opens on the long story. The strip ("Comp A controls") switches story
(long, short, one, quiet), theme, glass tier, the reader's languages, following with a last-read point,
arrival from a shared link, reduced motion and a failed load. The address selects each state:
`?story=short|one|quiet`, `&theme=light`, `&glass=full|lean|solid`, `&langs=en|hi`,
`&at=<development id>`, `&read=<development id>`, `&motion=reduce`.

Built on `directions/d/tokens.css` and `interaction/prototype.css` (comp D's controls). `a.css` holds only
the page layout and the line's own parts. `a.js` is plain JS with no library, and its data is `../data/stories.js`.

## The variant

The timeline is the page. Each development is one entry on a 1 px ink-3 line, newest first. An entry
shows its time, Prism's headline, whose headline it is, the count sentence, and its first reports in the
order they were published, printed on the line at rest. "All {k} reports" opens the rest under the rows
already printed: it grows the entry downward, pushes later entries down, and moves nothing above it.
There is no pane and no sheet for reports at any width.

- **320–759**: a single column. The day label sits on the line above its entries. Each report row shows
  the time and the outlet, then the outlet's own headline in its script below.
- **760–1023**: the days move into a 136 px date gutter (`--day-gutter`), and the day label is sticky
  inside its own section. Report rows become a ledger with three columns: time, then outlet and
  language, then headline.
- **1024 and wider**: the masthead carries the five destinations and the lens bar. The rail of other
  running stories sits at the start and is sticky. The reading column stays one column (gutter + 46rem);
  the extra width goes to the date gutter and the report ledger, never to a second pane.

How the reader keeps their place:

- Opening never moves the opener. The rows print in below it, top down, 22 ms apart for at most 8 rows.
- Opening an entry while another is open closes the other one, and the page scrolls by the height the
  page above lost, so the opener stays under the finger.
- "Close the {k} reports" at the foot puts the entry back where it was on screen when it was opened.
  Focus returns to the opener.
- The line keeps one rhythm: at rest, an entry holds at most 3 report rows whatever its k. The count
  sentence says the size: "Reported by 20 outlets in 8 languages".

## Answers

**A. What the reader sees first.** The story's name, the span ("{d} days running · {n} developments ·
{k} outlets · {l} languages"), Follow, the state lines, then "How it unfolded" with the latest
development as the line's first entry. The latest is not a separate hero. A hero would print the latest
headline twice, and the head's job is to say what the story is and how big. On the short story, the label
equals the latest headline ("UAE delegation meets Prime Minister…"), so that one line does repeat. I
accept it, because the entry carries the report rows and the label does not. Began (the first
development's headline, more than 6 developments, the p90) sits in the head from 760. On a phone it is
reached from "{d} days running", which jumps there, so the phone's first screen goes to the latest
development.

**B. Which reports print at rest.** The first 3 in published order. That is every report of 90% of
developments (p90 = 3), so most entries are complete at rest. Under a reader-language filter, the first 3
in the reader's languages print. When the first report came in another language, one line says so in
words: "First reported by The Times of India, in English, at 04:00". The other languages are counted
("4 reports in 3 other languages: …") and are one press away ("Show the 4"). Nothing is hidden without
being counted. A development with no report in the reader's language says "No report in हिन्दी."

**C. The 1-to-27 range.** An entry at rest is bounded whatever k is: stamp, headline, whose line, count
line, and at most 3 rows. The 27-report development is the same height at rest as a 3-report one. Opened,
it shows all 27 rows in order, then up to 3 quotes (of 18) with "All 18 quotes", then the close at its foot.
I did not build paging inside an opened set. The data's maximum is 27, and a set of 177 would page 30 at a
time with the same "Show {n} more" control as the line.

**D. The first screen.** Measured in the shots:
- Long story, 390×844: the latest development's stamp and headline are on screen above the band at
  y ≈ 575–640.
- Short story, 390: the latest headline starts at y ≈ 620. To get it there, names over 40 characters step
  down to `--fs-6` on a phone, so the 61-character label takes 3 lines instead of 4.
- 320×640: the head, Follow and "How it unfolded" fill the screen. The latest's stamp shows at the fold
  and its headline is just below it. I did not shrink the head further for this, because a 2-line name and
  the span at 44 px targets are what a reader needs to know where they are. This is open (see below).

**E. A long story stays navigable.** The jump appears only on a story longer than one page (30
developments). "Jump to a date" and every day label open it: as a sheet under 600 and as an anchored
panel from 600. It lists the latest, where you read up to (when following), Began, then the months with
their counts. Each month opens to its days, each day with its count. Choosing a day loads a window of 30
developments around it, starting at that day's newest entry, scrolls there, and focuses it with "You
jumped to Saturday 5 December. Back to the latest". The unloaded stretch stays on the line as one row:
"46 developments, 12 Dec back to 6 Dec, not loaded yet." with "Show 30 older developments". The foot of
the line reads "60 of 878 developments shown." A shared link (`&at=`) loads that development's window,
opens its reports in place, scrolls to it and names "Back to the latest".

**New since you read** (strip: "Pretend the reader follows it and last read"):
- the word **New** on each development after the read point;
- a **New** mark on reports that came in after the read point on developments the reader had seen;
- the divider "You read up to here, {day}, {time} IST" between the last unseen and first seen entry;
- the head line "{n} new developments, and {m} new reports on earlier ones, since you read on {day}
  at {time} IST";
- "Where you read up to" as a row in the jump.
I chose this over a collapsed "seen" block. A follower comes back for what changed, and the divider keeps
the seen entries in the same rhythm, so nothing reflows when they scroll past it. The first Follow asks
once whether to remember (Remember / Don't remember), as spec 02 says.

**No sticky bars on a phone.** The band is about 117 px, and the pinned-bar cap is 128 px, so the day
label is sticky only in the gutter from 760 (under the masthead from 1024).

## Measurements

All measurements were taken in Playwright 1.66 (playwright-core) with Chromium 1255, headless. Every
viewport and every flow (open, close, jump, older, fail, Follow, keyboard) logged 0 console errors.

| What | 390 | 1440 |
|---|---|---|
| Live blur layers at rest: full | 1 (band, 13.2% of the screen) | 1 (masthead, 9.8%) |
| … with a sheet or panel open: full | 1 (sheet lip; the band yields) | 1 (Who: dialog lip) · 2 (Jump: masthead + panel) |
| Lean | 1 at rest, 1 with a sheet | 1 at rest, 1 with a sheet |
| Solid | 0 | 0 |
| 320×640, full | 0: the band is over the per-layer area cap, so it prints solid | – |
| Press on "All {k} reports": pointerdown to a painted change, 5 presses | 16, 22, 21, 23, 29 ms | 29, 34, 30, 26, 17 ms |
| Overflow at 320 (long, and short with `langs=hi`) | none (scrollWidth = 320) | – |
| Tap targets under 44 px | none (the headline link's own box is 24 px; its `::after` makes the target 46 px) | none |
| Heading order skips | 0 | 0 |

Contrast was measured against `--ground` from computed colours, on the 27-report development.

| Text or edge | Dark | Light |
|---|---|---|
| ink-2 at 13–15 px: times (mono), count line, language, arrival note, subtitle | 8.37 | 6.85 |
| ink-3 at 13 px: whose line, day counts, quote attribution, rail counts | 5.83 | **5.27** (worst text) |
| The line (1 px ink-3) | 5.83 | 5.27 |
| Section rule, node fill, opener ring (ink) | 16.63 | 16.30 |
| Hairline between report rows (`--hair`) | 1.31 | 1.28 |

The hairline between report rows is a separator, not a component's edge. Each row is identified by its
time, outlet and headline, and its pressed state is a flood. It uses the house `--hair` token, as every
list does. It is flagged for the components lane anyway (below).

## Skills run and what each changed

- **design-html**: I followed its doctrine and craft sections: semantic sections, real content, states,
  and breakpoints at 375/768/1024/1440. I deviated where the brief binds:
  - no Pretext (the brief allows no library; CSS `text-wrap: balance/pretty` and the house line-heights
    do the text);
  - no `contenteditable`;
  - no output to the gstack state root (the brief fixes the paths);
  - no questions to the user.
- **Screenshots**: Playwright from node, not the `browse` skill. The comp needed scripted states:
  arrival, open, jump, fail, timing and blur readouts. Playwright let one script do all of it and record
  numbers. The shots are viewport-only and quantised to 256 colours with Pillow (pngquant is not
  installed).
- **Bugs the shots found, now fixed:**
  - the rail's class collided with `tokens.css .rail` and squeezed it to 136 px (renamed `.srail`);
  - default `h5` margins made each report row 100 px tall;
  - the node drifted to the arrival note (it now sits on the stamp);
  - the column's right edges disagreed between head and line (one max-width on `main`);
  - "No development for 1 days";
  - the gap row read oldest-first;
  - the strip opened by default on desktop and hid the first screen (closed now);
  - the first entry fell below the band at 390 (the day meta went onto one line, Began moved off the
    phone head, the subtitle was shortened);
  - the headline's focus ring covered the stamp, then cut the glyphs (the target moved to an `::after`).
- **design-taste-frontend**: most of its plan does not apply to a product screen in a house system
  (photographs, a dealt hero, effects, the finish-gate scripts), so I did not run those, and say so. Its
  checklist items that do apply:
  - buttons say a verb and an object: "Older developments" became "Show 30 older developments", and
    "Show them" became "Show the 4";
  - tap size, overflow at 320 and heading order were measured (table above).
- **emil-design-eng**:
  - the opened rows now print top down in published order (22 ms apart, capped at 8 rows), not all at
    once; the stagger is off under reduced motion;
  - checked: the chevron turns with ease-out on `--t-fade`; nothing animates when the jump panel is
    opened from the keyboard (the prototype's `now` class); collapse is instant, because content leaving
    should not hold the reader.
- **unslop:unslop, POLISH mode.** The direction:
  - *Product*: a reader that follows one story across outlets and languages, newest first, every report
    linked to its publisher.
  - *Character*: a night edition: calm, counted, never loud.
  - *World*: a newspaper's archive at night under glass lenses; no literal prism imagery.
  - *Moments*: a development's reports opening in place on the line; a shared link landing on its
    development.
  - *Signature*: the 1 px line with ring and filled nodes; the lens flip stays the system's.
  The audit found light slop only. I removed a period from a short status line ("30 older developments
  shown"). The 11 px and 10/13 px values are centring values for 44 px targets, which the pass allows.
  The italic on Latin quotes is DESIGN.md's rule and stays.
- **mcp__21st__check**: two calls. The first sent a.css in full and a.html with its inline gate script,
  font link and mark abridged. The second sent a.js's line, entry, opener, jump and press code (about 45%
  of the file). Both returned 0 findings. Both calls are logged in `~/prism-program/design-refs/21st-usage.md`.
  No find, show or create was used, and nothing was copied.

## Self-critique

- On the short story, the name and the latest headline are the same sentence, on the first screen
  together. A real fix needs product: either the label should not be the latest headline, or a
  2-development story should start at its first development. I argue for keeping it, but it reads as a
  repeat.
- The 1440 frame is calm, but the column is narrow for a 1440 screen. Comp A's promise (one reading
  column) costs the side margin, and the rail of four stories does not fill it.
- One-source entries spend a 44 px row on "One source so far" and repeat what the ring node already
  says. Spec 06 asks for the words. A long run of one-source days reads as a list of rings and that
  sentence.
- The selected opener ("Close the 27 reports") shows the seat's lit fill. That is the D control family's
  selected state, but at 1440 it is the heaviest thing on the line.
- The jump panel's day rows show a bare count ("6"). The month row says "developments" and the days
  inherit it, but a screen reader hears just "Tue 15 Dec 6".
- The 320×640 first screen does not reach the latest development's headline.

## Open

- The 320×640 first screen (D above).
- Paging inside an opened set above 30 reports: designed in words, not built (the data has none).
- The read mark does not move as the reader scrolls. The comp sets "last read" from the strip only.
- The split of outlets by kind (wire, national, regional) is not in the data, so Who reported it groups
  by language only.
- There is no Menu button. The band carries the five destinations, and the frame probe and the compact
  lens bar are not built.
- RTL: every property is logical and Urdu rows carry `dir="rtl"`, but the page was not rendered mirrored
  (the data has no Urdu story).
- The screenshots are Chromium only. iOS Safari's backdrop-filter and the composited-layer glyph clipping
  of Indic marks were not checked.

## Asks of the components lane

1. **Line entry**: the stamp with its node, Prism's headline, the whose line, the count line with the
   opener, and the report rows, as one component. Its node is filled for many sources and a ring for
   one, and it sits on the stamp, never on the entry box.
2. **In-place opener**: "All {k} reports · {q} quotes" → busy (skeleton row) → rows print top down →
   "Close the {k} reports" at both ends. Expanded = the seat's selected state; please decide whether that
   fill is right on a line of text links, or whether expanded should be the chevron alone.
3. **Report row ledger**: two rows on a phone (time · outlet, then headline in its script); three
   columns from 760 (4.5rem · 9.5rem · 1fr). The house line-heights for Indic and Urdu rows apply.
4. **Jump**: a sheet under 600, an anchored panel from 600; month disclosure rows with day rows. Day rows
   need an accessible name with the noun ("6 developments").
5. **Gap row**: "{n} developments, {date} back to {date}, not loaded yet." with its loader, sitting on
   the line.
6. **`--hair` between list rows** measures 1.28–1.31:1 on both grounds. Please rule on whether list
   separators are exempt from the 3:1 edge rule, or raise the token.
7. **The headline link's 44 px target**: a `::after` that reaches 11 px past the text, so the focus ring
   stays on the words. The same pattern would fit `.c-open` in rows.
8. A class-name rule: `tokens.css` owns `.rail`, so page sheets need their own prefix. Comp A collided with
   it.
