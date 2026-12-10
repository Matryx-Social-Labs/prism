# Direction D, round 2: critique of the three visual concepts

Critic who made none of this, 2026-12-10. Method: single-context (run as a delegated agent; impeccable's
two-sub-agent split was not used). Assessment A (visual review of every shot plus live pages) was recorded
before the impeccable detector ran. Evidence comes from the shots of the three comps (a working folder, not in the repository), the live pages driven with
gstack's Playwright (lens clicks with and without reduced motion, worst-pixel contrast, target boxes,
computed fonts), the `impeccable detect` scan, and the brief's references (`dark-glass.md`,
`glass-and-motion.md`, the `d-dark-*` images, BAD ones included).

## Scores (1-5; one line of evidence each)

| | 1 · light behind the page | 2 · a drop of glass | 3 · night edition |
|---|---|---|---|
| a. Two-second impression | **2.** A competent dark news app with a lens-coloured fog field; Cyber turns it into the violet glow of Calm/Stardust (`1-today-cyber.png`) | **3.** The Reader page is the calmest and most composed; glossy marbles with glow puddles and a green-rimmed glowing card drag it back to 2008 | **4.** Photo dissolving into black, a 176 px light serif figure and one bar: closest to something a studio shipped |
| b. Light and glass, no prism | **3.** No diagram; the "light" reads as a gradient wash (the detector flags a chromatic radial wash and a coloured glow) | **3.** No diagram, but the bead is an illustrated object, a gumdrop, not a material | **4.** Nothing drawn at rest; the re-read draws a hairline across the screen and overprints two headlines mid-scan (`3-today-reread-midscan.png`) |
| c. The lens | **2.** On Today a lens only tints the fog: clicking Cyber changed one label ("Also read as"); marks are 9×9 px, so the shape is unreadable and hue carries it | **3.** Hue + drop shape + name; Reader alone looks best of the three; but Cyber is hidden on Today and choosing Markets swaps the lead | **3.** Hue + shape + name in one bar (marks 11 px); felt at a glance (the count and brief re-ink); honest "No Cyber reading in today's edition" |
| d. Type and composition | **3.** Best phone density (lead, quote, story line and next story all on screen 1); headline 28 px is timid under a full-bleed face | **4.** Best type detail: "21 of the 41 outlets Prism reads", the languages in their own scripts, an italic verbatim quote; screen 1 is one story and ~150 px of nothing | **4.** The count as hero is unmistakable, but 176 px against a 31 px headline inverts the hierarchy and makes screen 1 a poster |
| e. Glass doing a job | **2.** Glass sits over a photo (legitimate), but two stacked capsules on the man's face, a blurred photo copy and animated washes: mud on a cheap Android | **3.** The pane is 96% solid (legible); the beads are gradient spheres on flat black, glass with nothing behind it | **4.** One bar over scrolling content (its real job), labels 10:1 over the ghosted text; one blur per screen |
| f. Urdu/Hindi, light, desktop | **3.** Urdu works but the nav capsule sits on the subject's mouth; light fades the photo to haze; desktop is strong but a green fog lies over a pink turban | **4.** The Urdu frame is the best in the set (RTL chrome, Nastaliq, a verbatim Urdu quote from the data); light holds; desktop is a real two-column page | **4.** Hindi holds (Noto Serif Devanagari, translated chrome, quote left verbatim); light holds; desktop is the best front page. No RTL frame |
| g. Product truths | **3.** Count, quote with speaker and "5 developments" all present; every control is **40 px** tall (fails 44) | **4.** Count with denominator, speaker, role, outlet and time, "Written by software from the reports"; nav "You" is 23×43 px | **4.** All targets ≥44, AA passes (meta 5.6:1); record: "12 Indian-language · 7 English national"; "of the 41 Prism reads" is ungrammatical |
| h. Buildable into the 4 screens | **3.** The idea needs a photo for every lead; without one it is only fog | **4.** Needs no photos; the pane maps to the brief; the bead is the hardest component to make not-tacky | **4.** The bar is one component; the record's time-gutter rows are already the story-timeline grammar; the cover needs a no-photo variant |
| **Total /40** | **21** | **28** | **31** |

Impeccable heuristics (1, 2, 3, 4, 6, 7, 8 scored; 5, 9, 10 n/a for static comps): 1 = 17/28, 2 = 20/28, 3 = 21/28.
Detector: comp 1 has a colored-glow-shadow and a chromatic radial wash; comps 2 and 3 have off-palette literals only
(expected: DESIGN.md is v2 and not binding for D, per D-23). The detector **missed** comp 2's caustic glow puddles and
glowing card rim; those I saw in the shots.

## Every slop tell on screen

- **Comp 1.** Lens-hued fog field over half the screen (generic gradient field); a violet Cyber field (the
  purple-glow tell); a white ring around the selected Cyber pill; two pill capsules stacked over a face;
  pill litter (10 rounded pills on screen 1); 9 px dots as lens marks; green fog over an orange-pink photo on
  desktop (mud); hero face cropped at the mouth by glass in the Urdu frame.
- **Comp 2.** Glossy Aqua marbles with specular blobs and soft-coloured shadow puddles (the "BAD graphite glow"
  family); the Reader "drop" is a squashed black jelly bean; a glowing green 1 px rim card with an inner glow;
  green bullet dots; a dead band above the dock; a 20-line wall of model prose in a box on desktop. At rest: no
  muddy glass, no gradient field, no card grid. It is cleaner than it first looks.
- **Comp 3.** A whole paragraph of body prose set in lens green (hue on prose, ~120 px tall); a 104 px
  two-deck bar (8 targets in one capsule) that sits over the next story; the re-read scan line plus the
  overprinted half-swapped headlines; a dead quadrant bottom-left on desktop; "of the 41 Prism reads".

## Ranking

**3 > 2 > 1.** Comp 3 is the only one whose Reader frame (what most readers will ever see) already looks
authored. Comp 2 has the best typographic manners and the best script frame. Comp 1 is a dark-template answer:
its "light" is a fog, and its lens does nothing to Today but change the fog's hue.

## A hybrid beats the winner. What it takes and what it cuts

| Element | Take | Cut |
|---|---|---|
| Ground and material | 3's warm black (#0A0908-ish) and the photo dissolving into it (MLS/Spotify) | 1's washes, blurred photo copy and fog entirely |
| Glass | 3's single floating bar, the only glass, solid at rest and blurred only with content under it | 1's second capsule; 2's beads |
| Lens expression | 2's idea that the lens is a piece of glass, made a **material, not an object**: the selected bar segment becomes tinted glass (10-14% hue, 1 px hue rim at 40%) with the lens shape at 14-16 px. 3's hue in figure: the count re-inks in the lens hue | 2's glossy spheres, caustic puddles and green-rimmed card; 3's green prose paragraph (the brief stays ink; only its label and the count take the hue) |
| Type scale | 3's light Newsreader figure, but at ~120 px, not 176; headline 34-36 px. 2's count sentence ("21 of the 41 outlets Prism reads"), the languages in their own scripts, the italic verbatim quote | 1's 28 px headline |
| Desktop | 3's composition (lead + photo + ranked list with counts, languages, times); fill the dead quadrant with the brief | 2's boxed prose wall |
| Motion | 2's "dye through water": the new reading diffuses through the brief block only, 400-600 ms, soft mask, layout never moves; reduced motion = instant | 3's visible scan line and the overprint mid-state |
| Script frames | 2's Urdu frame as the RTL benchmark; 3's Hindi frame | |
| Edition behaviour | 1's per-item line ("Markets read" / "Also read as · Markets") marks which stories carry a reading **without** reordering | 2's reorder and 3's cover jump, until decided (see below) |

## Ten fixes the build must make (to comp 3 / the hybrid)

1. **Shrink the hero count from 176 px to ~120 px** (weight 300 holds) and raise the headline from 31 to 34-36 px,
   so the headline still leads and the next story enters screen 1.
2. **The 104 px two-deck bar covers the next story** (it starts at y=770, under the bar's top at 726). Make
   the bar one row of 56-60 px (destinations), and move the lens control to a single segmented row that
   appears above it only on scroll-up or on a happening. Or reserve a 120 px bottom inset so nothing sits under it.
3. **Lens marks are 11 px glyphs beside the name.** Redraw at 14-16 px inside the selected glass segment:
   Markets circle, Cyber square, Health diamond, Policy triangle, Reader none. Line weight 1.5 px when unselected,
   filled when selected, so shape still reads in greyscale.
4. **Take the lens hue off body prose.** The brief stays ink #EEEBE5. Hue only on the lens name, the count
   and a 2 px leading rule on the brief block, never on more than one line of text.
5. **Kill the scan line and the overprint.** The re-read must never show two headlines at once: cross only
   the lens-dependent blocks (count colour, brief) and leave the headline untouched, or fade the cover in
   120 ms. No drawn horizontal line, which is exactly what the founder called robotic.
6. **Fix the copy:** "of the 41 outlets Prism reads" (comp 2's wording), and put "Photograph: The Indian
   Express" under the photo, not jammed into the headline credit line.
7. **A no-photo cover.** Half the happenings will have no photograph. Specify it: the count alone, larger,
   on the ground, with no grey plate and no placeholder gradient.
8. **Selected-segment glass must sit on something.** Over flat black it is grey mud. Let the bar be solid
   #161513 with a 1 px top rim at white 24%, and blur only while content scrolls under it. Floor: fully
   solid under `prefers-reduced-transparency` / `prefers-contrast`, and on the low-end Android test.
9. **Desktop dead quadrant:** put the lead's brief (or the lens reading) under the quote in the left column,
   and align the ranked list's top to the headline's cap height, not to the photo's fade.
10. **Add the RTL frame for the bar** (Urdu: segment order mirrored, shapes not mirrored), and re-measure the
    ghosted text under the bar at its worst scroll position (today 10:1; keep ≥4.5 at every position).

## Behaviour the comps invented (the product has not decided)

- **Comp 2 reorders the edition when a lens is chosen** ("Finance / Trader readings first"; its own notes
  say spec 01 does not say this).
- **Comp 3 jumps Today's cover to the first happening the lens reads** (Markets opens on "2 of 6", skipping
  the lead), while keeping the order.
- **Comp 2 hides lenses with no reading today** (Cyber absent from Today). That conflicts with "pickers render
  whatever /api/v1/lenses returns"; comp 3's "No Cyber reading in today's edition" is the honest alternative.
- **Whether the lens is per day or per happening:** comp 2 has both "Read the day as" and "Read it as";
  comp 1 tints the whole edition. Undecided.
- **Comp 2 opens a happening as a sheet over Today** rather than a page in the sequence. That changes the
  built `d/` structure (cover, one-at-a-time sequence, End).
- None of the three shows the End, the story timeline or search, so the hybrid's claim to cover all four
  screens rests on the record rows and the bar, not on drawn frames.

## Would the founder be impressed by the winner's Today frame?

Probably not called slop, and that is a first. `3-today-reader.png` has no beam, no fog, no card litter, and
reads like an edition: a real photograph going dark under a big serif headline and a huge number. But he asked
for "glass or water-drop effects" and "colours" on black, and comp 3's Reader frame has neither: one dark bar and
no colour at all. I expect "clean, but where is the idea?" on the Reader frame. On the Markets frame I expect
"robotic" if he sees the scan line and the green paragraph. The hybrid answers both: the lens arrives as a
piece of tinted glass in the bar with its shape, and the light re-inks only the count. That is what to show
him, Reader and Markets side by side. Do not show comp 2's marbles. They answer "water drop" literally and
look like a 2008 toolbar, which is the fastest way to hear "AI slop" again.

## Shots that best represent the recommendation

`3-today-reader.png` (cover and ground) · `3-desktop.png` (desktop composition) ·
`3-record.png` (record rows and time gutter) · `2-1-today-reader.png` (the type manners to borrow).

Questions skipped: run as a non-interactive delegated critique; recommended options taken. No snapshot was
written to `.impeccable/critique/` (writes kept to this file only).
