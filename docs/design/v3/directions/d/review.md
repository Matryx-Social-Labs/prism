# Direction D · final design review

T-081-d · 2026-12-10 · by a critic who built none of it.

**What I read:** the four screens, the comp (`concepts/v2/4-night-glass.html` and its screenshots), the
droplet study, `system.md`, `../../pages/*.md`, the task's rulings, README §4–§5 and the audit's §6.1 and §8.

**What I ran:** I looked at every final shot the brief lists and drove the pages in Playwright with SwiftShader (as
`shoot4.mjs` does): lens choice on all four screens; the sequence by click and keys; 320, 360, 600, 768, 1024, 1280
and 1920 wide; short screens. The counts come from the audit's `measure.js` and `a11y.js` plus T-081's `extra.js`,
run after `data-ready`, the way `shared/scores.js` was made. Contrast is the worst pixel behind the hidden text.

## Scores

| Screen | plan-design-review (IA · states · journey · slop · system · a11y/responsive · decisions → mean) | impeccable (A) | mine |
|---|---|---|---|
| Today (cover, sequence, End) | 7 · 7 · 8 · 8 · 6 · 5 · 7 → **6.9** | **7** | **7.5** |
| Record | 8 · 6 · 7 · 8 · 6 · 5 · 7 → **6.7** | **6** | **7** |
| Story | 5 · 6 · 7 · 4 · 5 · 5 · 6 → **5.4** | **5** | **5.5** |
| Search | 7 · 7 · 6 · 7 · 6 · 6 · 6 → **6.4** | **5** | **6.5** |

- **impeccable, Nielsen: 25/40.** Status 3, match 2, control 3, consistency 2, error prevention 3, recognition 3,
  flexibility 2, minimalism 3, recovery 2, help 2. Verdict: "authored for this product" (the 21 with its sentence
  and the row of scripts belong to no other product).
- **impeccable detector.** Markup clean. Of the 19 CSS findings, every `design-system-color` hit is a shadow or scrim
  alpha checked against the old v2 DESIGN.md, `overused-font` is the Urdu `.mono` fallback, and `bounce-easing` is
  the magnify curve: all false positives. Browser: `story` has 10 `tight-leading` (19 px at 1.25), real but minor.
- **How the skills ran.** Non-interactive, taking the recommended option each time. plan-design-review: scope
  "a specific path"; no AI mockups (the built screens are what is judged); outside voices skipped.
  impeccable: two isolated sub-agents (A design review, B detector).

## The counts (first screen, 390×844; light and dark identical)

| | text elements · blocks | controls | type styles · sizes | mono | first headline | pinned |
|---|---|---|---|---|---|---|
| Today cover | **48 · 40** (aim 24) | 12 (aim 12) | **16 · 10** (aim 8 · 5) | 8 | 35.4% | 58 px, 1 bar |
| Today, one open (`seq`) | 38 · 30 | 6 | 16 · 11 | 6 | 30.0% | 58 |
| The End | 42 · 36 | 12 | 10 · 8 | 10 | 44.8% (heading) | 58 |
| Record | 33 · 27 | 5 | 11 · 8 | 6 | 9.0% | 58 |
| Story | 31 · 27 | 11 | 13 · 8 | 4 | 18.1% (name) | 58 |
| Search | 39 · 33 | 19 | 13 · 8 | 8 | 38.6% (first story) | 58 |

- **Against A, B and C** (390, light): their Today had 38, 38 and 42 text elements, 8–11 styles and 5–6 sizes; their
  records had 13–14 text elements. D is the densest on Today and on the record, whose brief starts on screen one.
- **Count sentence.** The scripts' count sentence (`Reported by k outlets in l languages`) is printed nowhere. It is
  replaced by "21 of the 41 outlets Prism reads"; rows print a bare figure.
- **Lines, targets, AA.** Two kinds of line (solid 1 and 2 px), no hatching (limits 7 and 9 hold). No target under
  44 px at 390 or at 360×640. No text under AA by the script.
- **Script floors** (Indic 14 px, Urdu 16 px). A, B and C had **0** below them. D has **7 to 19 per Hindi, Kannada
  or Urdu screen** (hi · kn · ur): Today 10 · 7 · 12; record 10 · 10 · 9; story 9 · 9 · 14; search 15 · 15 · 19.
- **Pinned at 360×640:** one bar, 58 px (9%). It stays pinned under 480 px high (H6).

## Findings

**No CRITICAL. HIGH 8 · MEDIUM 13 · LOW 9.**

**Founder rulings: none broken.** No drawn prism device is left on the four screens; Policy's triangle is on the
sheet only, as an open question. Glass is on the bar alone (`backdrop-filter` only in `tokens.css` `.bar`). Hue
stays on the panes, the names, the counts a lens reads, and the brief's label and rule. One extension is not
ratified (M11).

### HIGH

- **H1 · All screens in hi, kn and ur: the script floors are broken.** Shots `today-390-dark-hi.png`, `-ur.png`,
  `record-390-dark-kn.png`, `story-390-dark-ur.png`.
  - Devanagari at 13 px: "6 में से 1", "अब तक की स्थिति", "ताज़ा", the whose-headline line. Credits at 12 px.
  - Urdu at 15 px (the five destinations), 14 px (the date) and 13 px (labels), although `system.md` §4 says
    "Urdu never under 16".
  - Fix: per-script floors in `tokens.css` on `.pos`, `.whose`, `.facts`, `.label`, `.langs`, the destination links
    and the mast date (`:lang(ur)` 16, the Indic list 14); the same for the labels in `story.css` and `search.css`.
- **H2 · Today `stress=1`: the page scrolls sideways by 55 px at 320 and 15 px at 360.** A 3-digit count (128 at
  120 px) pushes "of the 41 outlets Prism reads" off the screen; at 390 the sentence keeps one word a line. Breaks
  WCAG 1.4.10 and ruling 5. Fix: in `ui.js` `UI.cover` (the `.fig` row), wrap the sentence under the figure when
  the figure has 3+ digits or the container is under 400 px (container query), and size the figure by digit count.
- **H3 · At compact, the record, the sequence and the End have no wordmark and no Menu; the story has no Menu.**
  Shots `record-390-dark.png`, `today-seq-390-dark.png`. Breaks ruling 4 and README record/story §1: from these
  pages a phone reaches Stories, Search, Following and You only through Back. `pages/story.md` applies ruling 4;
  the record does not. Fix: `ui-record.js` and `ui-today.js` top bar take the story's mast and add `Menu`; the
  story adds `Menu`.
- **H4 · Story header: four big figures, the one slop tell left.** Shots `story-390-dark.png`,
  `story-1440-dark.png`.
  - "70 / 98" at 120 px over "27 / 9" at 54 px, as a 2×2 grid, is the "big-number hero metric tiles" pattern.
  - The hero figure means "outlets" on the other screens; here it means "days".
  - The 38 px name is dwarfed, and at 320 px "70" and "98" nearly touch, so they read as 7098.
  - Fix: in `ui-story.js` and `story.css`, set Where it stands as one line of four labelled figures at 34 px,
    each still a link. If any figure stays hero-sized, it is outlets.
- **H5 · Light 1440: the photograph credit fails AA.** Worst pixel 3.60 on `today-1440-light.png` and 4.46 on
  `record-1440-light.png`, where the credit sits on the grey sweater; `system.md` §3 prints 6.49. Fix: move the
  desktop `.credit` in `today.css` and `record.css` below the image onto paper; re-measure; correct §3.
- **H6 · Short screens: the bar stays pinned.** At 640×360 and 390×460 the 58 px bar covers the lead headline
  (a phone held sideways). Limit 13: nothing pinned under 480 px high. Fix in `tokens.css`:
  `@media (max-height: 479px) { .dock { position: static } }`.
- **H7 · Edition rows (cover and End) print a bare figure and a headline without its outlet.** Shot
  `today-390-dark.png`, rows 2–6. "19" never says outlets, and no row says whose headline it is. README Today §3
  asks for both, and limit 5 asks for a count in words; a row must stand alone in an alert or a shared screenshot.
  Fix: in `ui.js` `UI.row`, add the whose line under the headline (as on the cover) and print "outlets" once over
  the figure column.
- **H8 · The type scale has sprawled, and nothing says why.**
  - First screen of Today: 16 styles and 10 sizes (aims 8 and 5). About 25 sizes in the CSS (aim 8).
  - Raw sizes that §4 omits: `story.css` 20, 22, 26; `search.css` 21, 22, 34; `today.css` 30, 44; `tokens.css` 17,
    19, 25, 27.
  - No scores file exists under `d/`, although plan step 5 asks for one and the audit asks that a missed aim be
    explained.
  - Fix: every raw `font-size` becomes a `--fs-*` token on one scale; write `d/scores.md` with the table above
    and the reasons.

### MEDIUM

- **M1 · Sequence and record under a lens: the marker splits the count sentence.** It reads "19 · ● Markets read ·
  of the 41 outlets Prism reads", as if the lens counted (inherited from the comp). Fix: in `ui.js`, move the
  marker out of the `.fig` block, after the languages line or onto the brief's label.
- **M2 · Story, search and record: the scope line is wrong, and its live region is noisy.** Story and search say
  "Markets reads 1 of 6" (the edition's scope) beside "No Markets reading here". The record's status region holds
  "Fri 4 Dec / No Cyber reading today / Markets reads 1 of 6" at once, so a screen reader hears all three. Fix in
  `ui.js`: word the scope per page off Today; put `aria-hidden` on the outgoing span.
- **M3 · hi, kn and ur: the bar stays English** ("Reader · Cyber · Markets") while the five destinations are
  translated. Fix: lens short names (`ui.js` line 173) through `P.t`.
- **M4 · At 320 px, the bar and the nav do not fit.** With three lenses the bar cuts "Markets" behind the edge fade.
  "You" wraps alone onto a second nav line on Today and search (at 360 too, with "Following 9+"). Fix: segments
  96 px under 360; a smaller gap between destinations.
- **M5 · Today on a phone: a photograph removes the lead's quote.** README: `photo` changes nothing else.
  `pages/today.md` records the choice, but the quote is a fixed truth of the edition. Fix: keep the quote, or get
  the founder's yes as a change to spec 01.
- **M6 · Sequence: "Who reported it · 21 outlets" looks like an empty section.** It is a heading with nothing under
  it (`today-seq-390-dark-full.png`). Fix: in `ui-today.js` line 76, make it a plain link with the arrow ("All 21
  outlets and their headlines").
- **M7 · Story rail (desktop) and search selection: the 2 px rule has a second meaning.** It also marks the current
  item as a side stripe (`story.css:83`, `search.css:59`). Breaks limit 8; impeccable bans side stripes. Fix:
  mark the current item by ink and weight.
- **M8 · Search draws its stories on the story timeline.** The 1 px rail and filled nodes (`search.css:32`) imply a
  sequence among unrelated stories, and the node's "many sources" meaning is lost. Fix: draw them as rows, like
  Today's.
- **M9 · Today 1440: the desktop hero lost the comp's scale.** The count is 176 px against about 250 in
  `v2/4-desktop.png`, which leaves a dead band beside it; "Fri 4 Dec" floats alone mid-mast. Fix: in `today.css`,
  the desktop `.fig-n` back to the comp's size, and the date beside the wordmark.
- **M10 · Every phone shot: content shows around the floating bar** ("8 languages · 05:03" under it, half a figure
  at its left). Fix: a 24 px scroll-edge fade in the ground colour on `tokens.css` `.dock::before` (not glass).
- **M11 · Story under a lens: the timeline nodes take the lens hue** (`story.css:66`, `.tl-e.lit .tl-n`). That goes
  beyond "count, name, brief label and rule". Fix: an ink node with "Markets read" in words, or ask the founder.
- **M12 · Record quotes run together.** Consecutive quotes sit 8–12 px apart, so each attribution runs into the
  next opening mark. Direct and reported speech also use two attribution forms (comma and line break; middle dots).
  Fix: `.qt + .qt` 28 px in `record.css`; one attribution format.
- **M13 · Light theme: the photograph looks bleached** (`today-390-light.png`, `today-1440-light.png`). The dissolve
  into paper lifts half the picture. Fix: in light, dissolve the lower 30% only, and no side dissolve on desktop.

### LOW

- **L1.** The sequence's quote time ("13:07") is 11 px mono; the audit's floor is 12 and §4 says 11.
- **L2.** The drop's specular reads as a stray white dash at 390 in every bar shot. Make it smaller or fainter.
- **L3.** The story rail's Geist Mono comma reads "1 , 452". Use Newsreader figures there.
- **L4.** Story: the subject line is an `h2` before the `h1`.
- **L5.** `system.md` §13 cites a working note on the base, which is not in the repo. §7 lacks the
  sequence slide (240 ms), recorded only under the skills.
- **L6.** The `-full` shots have the chip row open and wrapped; at 390 the page is right (three chips and
  "3 more"). Reshoot before the board.
- **L7.** The Hindi count reads "21 · Prism जिन 41 … उनमें से", figure before its clause. Draft words (T-046).
- **L8.** On the phone cover, "6 stories · updated 14:21" sits after the rows, below the fold (README Today §2).
- **L9.** Today on desktop says "Written by software from the 25 reports below", but no reports follow.

## Judged against the brief's questions

- **Comp fidelity.** The phone cover, the Markets frame and the no-photograph cover hold the comp almost pixel for
  pixel. The only loss is the desktop hero (M9). The End is a real ending; on desktop its left column stands tall
  and empty.
- **Product truths.** The count is printed but bare on rows (H7). Quotes are verbatim with the speaker, and
  reported speech is labelled and unstyled. One source versus many is told in words and shape ("One source so far"
  with a ring); the giant "1" on a one-source record is honest, if heroic. Targets pass; AA passes except H5. RTL
  mirrors correctly. No Indic mark is clipped, but the script floors are not met (H1).
- **Consistency.** The bar and the ground are one system. The chrome differs per screen (H3). The hero figure means
  outlets on Today and the record, days and developments on the story, and developments in the search pane (H4).
  The type scale has sprawled (H8).
- **Light and desktop.** Light is designed, not inverted; its weak point is the photograph (M13, H5). Desktop is
  first-class on Today and the record.
- **Story and search, which had no comp frame, are less considered than Today.** The story's header is a template,
  search borrows the timeline, and their states are correct but bare.

## What a fix round should do, in order

1. H1: script floors in `tokens.css`, `story.css`, `search.css`; re-run `extra.js` until 0 in hi, kn and ur.
2. H3: wordmark and Menu on the record, the sequence and the End; Menu on the story.
3. H2 and M4: wrap the count sentence for 3-digit figures and under 400 px; fit the bar and the nav at 320;
   sweep 320 to 1920 for sideways scroll.
4. H6 and M10: unpin the bar under 480 px high; the scroll-edge fade behind it.
5. H5 and M13: the light credit off the photograph; a shorter light dissolve; re-measure; correct §3.
6. H4: the story header as one line of four labelled figures.
7. H7: the whose line and the "outlets" unit on edition rows.
8. H8, L1 and L5: one type scale in tokens, no raw sizes in page CSS, `d/scores.md`; make `system.md` §4, §7 and
   §13 true.
9. M1 and M2: the marker out of the count sentence; scope worded per page; one live string.
10. M3: lens names through `P.t`.
11. M5 and M6: keep the lead's quote with a photograph (or get the founder's yes); "Who reported it" as a link.
12. M7 and M8: no side stripes; search results as rows.
13. M9: the desktop count at the comp's size; the date beside the wordmark.
14. M11 and M12: ink nodes (or the founder's call); space between quotes and one attribution form.
15. Reshoot every final shot (L6); re-run `measure.js`, `a11y.js`, `extra.js` and the contrast check; then the
    cold read.

## What is genuinely good and must not be touched

- **The cover.** The photograph dissolves into warm black. The headline is in the record's serif. The count is the
  hero beside its sentence, and the languages are written in their own scripts. It is the comp, built faithfully,
  and only Prism could make it.
- **The bar as the one glass object, and the drop.** The drop is drawn, not sampled. The bar is a radio group with
  arrows mirrored right to left, and is instant from the keyboard. Contrast is measured over glass and over
  photographs. There are fallbacks for reduced transparency, more contrast and forced colours.
- **Hue discipline.** Reader is all ink. A lens lights only what it reads, prints its scope in words ("Markets reads
  1 of 6", "No Cyber reading today") and never reorders anything.
- **The edition as a sequence with a real End.** Previous, k of n and Next; arrow keys step through it; focus moves
  to `main`; it ends on "You're up to date".
- **The no-photograph cover.** The count grows into the space: no plate, no placeholder.
- **The record's evidence.** Verbatim quotes with their attribution line. Reported speech is labelled and never set
  as a quote. Reports keep the data's order, each headline in its own script, and Urdu rows start at the right.
- **"One source so far"** in words with its ring, on rows, records and story entries.
- **The measured basics.** 44 px targets everywhere. Two kinds of line, no hatching. Solid colour pairs at 5.01 or
  better. A clean detector.
- **The four `pages/*.md`.** Each gives the hero's rationale, component states, motion with its reduced-motion form,
  focus order, RTL, and a "For the mobile app" section with real native equivalents and a list to re-measure on
  a device. They are the model for every page that follows.

## Disposition in Design System v3 (T-082, 2026-12-10)

Each finding is closed by a rule in the root `DESIGN.md` (the section named) or deferred to a phase of T-082.
The findings above are unchanged; D's pages are not changed in phase 1.

- M1: closed by DESIGN.md §Lens behaviour ("{Lens} read" under the count, never inside its sentence).
- M2: closed by DESIGN.md §Lens behaviour (a scope only where a list is on screen; one status message).
- M3: closed by DESIGN.md §Lens behaviour (lens names translated with the interface; D's pages differ until phase 2a).
- M4: deferred to phase 2a.
- M5: closed by DESIGN.md §Numbers, coverage and state (founder's ruling, D-24: the phone cover drops the quote).
- M6: closed by DESIGN.md §Lines (never a heading with nothing under it).
- M7: closed by DESIGN.md §Lines (no side stripe; the current item by ink and weight).
- M8: closed by DESIGN.md §Lines (the timeline only under one story; unrelated items are rows).
- M9: deferred to phase 3.
- M10: closed by DESIGN.md §Material (content behind the bar is the material; no fade added).
- M11: closed by DESIGN.md §Colour (a hue never reaches a timeline node).
- M12: closed by DESIGN.md §Numbers, coverage and state (one attribution form) and §Spacing (quotes 40 apart).
- M13: deferred to phase 2c (the photograph).
- L1: closed by DESIGN.md §Type (nothing under step 1, mono included).
- L2: deferred to phase 2a.
- L3: closed by DESIGN.md §Type (mono for provenance only; counts in the record's figures).
- L4: closed by DESIGN.md §Size classes and the shell (one `h1`, the first heading).
- L5: half closed: the sequence slide (240 ms) is in DESIGN.md §Motion; the uncommitted working note system.md §13 cites is deferred to phase 4b.
- L6: deferred to phase 4b.
- L7: deferred to phase 2b.
- L8: deferred to phase 3.
- L9: deferred to phase 2b.
- scores.md misses (Today's pieces of text, type styles on Today and the story, sizes on Today and the record,
  the first headline at 360 × 640): recorded in DESIGN.md §Density, deferred to phase 3.

## Disposition in phase 2a (T-082, 2026-12-11)

Numbers from [`measurements/phase-2a.md`](../../measurements/phase-2a.md) (§4, §7, "After" and "Fix round").

- M4: closed by DESIGN.md §Material (the compact form, by fit) and §Size classes and the shell (destinations behind
  Menu). At 320 with three lenses the finding was refuted (bar 296 px, Markets 100% visible; the five on one row,
  You not hidden). It held for Kannada (1 to 2 destinations hidden) and for five lenses (Health 55%, Policy 0%).
  After: five lenses take the compact form at 320 (page scroll 0); Kannada shows 4 destinations and Menu at 320 to
  390; at 195 css px and at root 200% nothing scrolls sideways and nothing is cut.
- L2: deferred to phase 4b. Confirmed in dark, refuted in light: the specular is 6 × 2 px at opacity 0.7, 5.33:1
  against the bar in dark (half-maximum area 1.5 css px²), 1.05:1 in light. DESIGN.md has no rule for its size or
  strength beyond "one specular, top left" (Open items).

## Disposition in phase 2b (T-082, 2026-12-11)

Numbers from [`measurements/phase-2b.md`](../../measurements/phase-2b.md) (before; §9 for after).

- L7: closed in D and by DESIGN.md §Voice (where the sentence ends on the figure, the clause comes first). On
  screen and to assistive technology it was already true: a CSS class (since removed) drew the clause first in Hindi, Kannada
  and Urdu, and the count's accessible name is the whole sentence ("Prism जिन 41 … उनमें से 21"). The measurement
  still read "21 / Prism जिन 41 …" because the DOM kept the figure first and only CSS moved it; the DOM now follows
  the sentence too (copying the text, or reading without CSS, gives the clause first). Checked on Today and a
  record in en, hi, kn and ur at 390. The Indian-language words stay drafts for T-046.
- L9: closed by DESIGN.md §Numbers ("the way to those reports follows it"), which D meets: at 1440 the note is
  followed by "Who reported it · 21 outlets", a link to the record's list. One residue goes to T-046 (DESIGN.md Open
  items): "below" names a link, not a list printed under the note.

## Disposition in phase 2c (T-082, 2026-12-12)

Numbers from `.context/t082-2c/for-docs-3.md` (headless Chromium, one photograph).

- M13: half closed. On a phone and in search's detail pane the mask now ends where the credit's line starts
  (`component.cover.dissolve`, `dissolve-pane`), so the credit and "1 of n" stand on flat ground in both themes
  (light, phone: credit min 5.39 → 6.85, "1 of n" 5.37 → 6.85; pane 5.60 / 5.59 → 6.85; dark 6.68 / 8.16 → 8.37)
  and the milky tail under the phone's picture is shorter. The desktop bleach stays open, assigned to phase 3
  (layouts) in DESIGN.md Open items: a fourth light-only form, the record band's shorter side ramp, to be measured on
  five or more photographs, a bright one among them. The comparison board's three forms did not fix it (their
  screenshots: `.context/t082-2c/boards/photo-form*`).

## Disposition in phase 3 (T-082, 2026-12-14)

Numbers from `.context/t082-p3/findings-before.md` and `findings-after.json`, and `m13*.json` (`m13.mjs`: headless
Chromium, every photograph in `shared/data.js` on Today's cover, 21 of them).

- M9: closed as built; no change. The count is 176 px at 1440 because the chosen comp sets it there
  (`concepts/v2/4-night-glass.html`, `.dk .fig-n { font-size: 176px }`) and DESIGN.md §Type names it (`hero-d`, 11 =
  176); the "about 250" was read off `v2/4-desktop.png`, which is not in the repo and is not the chosen comp. The
  date already sits beside the wordmark, as DESIGN.md §Size classes says ("the wordmark with the day"): `Fri 4 Dec`
  starts 28 px (`primitive.space.6`) after the wordmark's end (224 → 252) at 1440, the five after it. (The comp puts
  the day after the five; DESIGN.md is the later rule.)
- L8: closed as built; no change. `pages/today.md` places the edition line after the rows ("Then the edition line"),
  and the chosen comp's cover has no edition line at all; README §2's "edition head" was the brief for the three
  directions. Moving the line above the cover would push the headline and the first row down a line on every phone
  (D-24 keeps row 2 on the first screen). It stays where it is: at 390 × 844 at y 1334, at 1440 under the rows'
  column at y 951 of 900; the masthead carries the day.
- M13: closed in D. In light, from 1280, Today's cover takes the record band's shorter ramps
  (`component.photo.dissolve-band-desktop`; `tokens.css`, the `[data-theme="light"] .cv-img img` rule in its own
  `min-width: 1280px` block; fix round F1: from 1024 it put the headline at p5 2.04 over the worst photograph, so
  1024-1279 keeps the cover's mask, and with the masthead fade of F5 the headline there is at least p5 4.78). Over the 21 photographs at 1440 the share of the photograph's box shown at its own tone (within
  0.05 luminance) went from 0.26 to 0.41 on average and the box's mean luminance from 0.643 to 0.531 (the pictures'
  own: 0.316); the brightest (own 0.55) 0.781 → 0.703, the cover's own Amarinder Singh 0.677 → 0.534 (kept 0.19 →
  0.34). The headline over the photograph is at least 5.14 (was 8.21) on all 21. Dark is unchanged by M13 (F5's masthead fade, 1024-1535, is both themes'). Medium keeps the
  desktop cover's mask: with these ramps the headline fell to 1.73 at 1023, as built, measured over the headline's box, it is at
  least 3.9 at 1023 and 4.82 at 768 over the 21; measured over its glyph lines (the phase 3a critic, L3) the least at
  1023 is 9.41. Large type either way (3:1).
