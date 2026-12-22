# Direction C · The story as a space

T-085. This file is also the Handoff. State after the third session, 2026-12-22.

## The idea

A story is a place you move through, and the direction you move in is time. Each month has its own colour, so
crossing from November into December changes the whole room, and you feel how far back you are before you read a
date. Everything you touch is glass over something real: a photograph, the light of that photograph, or the days
already behind you.

## Open it

Serve the repository root (`python3 -m http.server 8921 --bind 127.0.0.1`).
Base: `http://127.0.0.1:8921/docs/design/v4/directions/c/`

| Screen | Address after the base |
|---|---|
| Stories list, light / dark | `?theme=light` / `?theme=dark` |
| Long story, newest day | `#/s/russia-ukraine-war-39b035` |
| Long story, October rose, 20 reports | `#/s/russia-ukraine-war-39b035/070003a6` |
| Long story, November amber, 27 reports | `#/s/russia-ukraine-war-39b035/f251d074` |
| All 27 reports of one development | `#/s/russia-ukraine-war-39b035/f251d074/all` |
| Short story, and its report led by Hindi | `#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67`, then `/4b10d600/0` |
| Report led by Urdu, right to left | `#/s/microsoft-cloud-service-outage-affects-indigo-ai-f3710f/4ddd952f/0` |
| Report led by Malayalam | `#/s/russia-ukraine-war-39b035/070003a6/6` |
| One source, Kannada | `#/s/gokak-taluk-kannada-literature-conference-on-dec-382132` |

It leads light. The theme button switches it and the choice is kept.

## What each screen is

- **List.** The title is the date you are at ("15 December"). A story is a block of coloured glass. Its face is the
  card, led by its counts; behind it stands one sheet for each day it has run, fuller on days with more reports. A dot
  in the month's colour sits beside "since 17 Sep" and beside each month on the dock, so the colour is taught where it
  is used. The days unfold behind the card as it scrolls into view, and the card shrinks a little as it leaves. The first story is a photograph under a plate of glass, the same object as a pane inside
  a story. On desktop every sheet answers the pointer: it lifts in its own month's colour, names its day, and opens
  the story there. An empty Following page says how to follow and shows the three stories most outlets cover.
- **Story, phone.** Developments are panes going back into the distance. The front one is a photograph with its
  headline and first reports on glass over it; each one behind shows its time, its first line and a small picture,
  never a headline cut in half. Drag down to go back in time, or slide the dock at the thumb.
- **Story, desktop.** Title and date on the left, the panes in the middle, the reports of the front development on
  the right. Wheel, arrow keys, dock and two buttons all travel. With one or two reports, the tile also carries what
  was said and by whom, because most developments have few reports.
- **Report.** The row opens into a solid sheet, because it is read. The outlet, the close button and the link to
  the publisher are glass, and the photograph and text run under them. On desktop the panes step back to make room.
- **Back.** The list returns to where it was, and the pane shrinks into its card.

## Colour, and what it means

**A month has a colour; a day wears its month's colour.** Inside a month the hue turns by 18 degrees from the 1st to
the 31st. The change comes at the turn of the month, all at once, and nothing ever passes through the hues between.

| Month | Light | Second light | Month | Light | Second light |
|---|---|---|---|---|---|
| Jan | 300 | 262 | Jul | 140 | 180 |
| Feb | 20 | 350 | Aug | 196 | 160 |
| Mar | 108 | 150 | Sep sapphire | 262 | 300 |
| Apr | 215 | 180 | Oct rose | 355 | 318 |
| May | 325 | 290 | Nov amber | 72 | 36 |
| Jun | 50 | 15 | Dec turquoise | 190 | 236 |

- **The ground** is the date you are at: its light on the left, its second light on the right.
- **A card in the list** wears the month its story *began* ("90 days, since 17 Sep"), so one screen holds four
  colours, and going back through a story ends in the colour of its card.
- **The second light** is the button, the selected tab and the edges, so every screen has two colours at least.
- **The dock's bars are clear** and as long as their count. Colour shows only under the lens, which carries its date,
  under the pointer, and in the month dots.
- **In the dark** each month has its own ground hue, because a dark yellow is only brown: November is ember (34). An amber
  ground (46) was tried in this session and read as rust, so it went back.

Colour never carries the meaning alone. The date and the number of reports are always written. A pane's edge
thickness (up to seven sheets) also shows how many reports it holds.

**Why the first session's version went.** It turned one hue wheel across the year. The dock and the long story's
block then showed every hue in order and read as a rainbow, and the block, tapering into its card, read as a beam.

Tokens are in `css/base.css`, the months in `js/time.js`. Roles, as OKLCH with `h` the light, `s` the second light,
`d` the dark ground:

| Role | Light | Dark |
|---|---|---|
| Ground, left and right | .79 .122 h (lighter for yellow), .755 .125 s | .31 .1 d, .24 .1 s |
| Text, secondary text | .215 .06 h, .35 .08 h | .975 .015 h, .885 .05 h |
| Main button and its label | .43 .15 s, white | .87 .13 h, .2 .07 d |
| Card | .945 .055 h to .865 .115 h to .815 .125 s | .43 .125 d to .36 .12 d to .35 .125 s |
| Reading sheet | .985 .014 h | .255 .07 (d - 16) |

**Contrast, measured after the last edit.** Rendered pixels behind each piece of text, worst 5 percent, ten screens at
two widths in two themes: **40 of 40 screens have nothing below AA; the lowest text is 5.44.** Lowest per screen:

| Screen | 390 light | 390 dark | 1440 light | 1440 dark |
|---|---|---|---|---|
| List | 7.36 | 7.17 | 7.41 | 5.44 |
| List, scrolled | 6.56 | 5.48 | 7.51 | 5.47 |
| December | 7.33 | 7.04 | 6.02 | 5.92 |
| Urdu report | 7.42 | 7.98 | 7.42 | 6.96 |
| October | 7.60 | 8.47 | 7.30 | 6.61 |
| November | 6.22 | 8.46 | 6.99 | 6.70 |
| Report | 8.80 | 10.83 | 7.04 | 8.91 |
| Following, empty | 6.64 | 6.38 | 7.51 | 5.44 |
| Statements beside a development | 7.15 | 6.96 | 7.50 | 5.50 |
| November, solid glass | 6.22 | 8.46 | 7.34 | 6.70 |

Not measured: the seven months the data has no days in, and text over a photograph while it is moving.

## Glass

| Surface | Recipe |
|---|---|
| Controls (dock, navigation, round buttons) | light: white 66% to 36%, `blur(16px) saturate(1.9)`. Dark: the month's ground 62% to 66%, `blur(18px) saturate(1.7) brightness(.62)` |
| Plate over a photograph | light: tint 80% to 86%, `blur(22px) saturate(2)`. Dark: 70% to 80%, `blur(24px) saturate(1.8) brightness(.55)` |
| All glass | a 1.5 px bright top edge, a 1 px inner line, the second light pooled at the foot, a tinted shadow |
| Cards, panes behind, reading sheet | solid tints with the same edges, no live blur |

- `brightness` in the dark is what holds contrast when a white photograph passes under white text.
- **The light in the room.** The front development's photograph is drawn at 9 by 6 pixels, stretched over the ground
  without its colour, and blended with soft-light: the date keeps its hue and only the lightness moves. No filter runs.
- **The dock's lens** holds a real enlarged copy of the bars, so it needs nothing only Chromium has.
- Without backdrop blur, or when the reader asks for less transparency or more contrast, glass becomes the solid reading
  sheet and nothing is blurred; more contrast adds a 2 px outline. Every glass surface was checked in both modes and
  both themes. The pressed "Following" button is now 8.8 in light and 10.8 in dark (it was 1.1). Forced colours sit
  on the system's own ground and were looked at.
- **Safari's glass has not been seen.** The WebKit build used for testing (26.0, headless) paints no backdrop blur at
  all, so it proves the page works there and says nothing about how the glass looks.

**Smoothness of the list.** The expensive part was repainting, not the photographs. Each card carried two scroll-tied
animations on `transform` (rising in, sinking away). Chromium cannot hand two animations of one property to the GPU, so
it repainted the cards at every step of the scroll. They are now one animation with named ranges, and it looks the same.
Cards also draw a 560 px copy of the publisher's photograph; that is a shortcut, and production still needs an image
service. Repainting per 6,000 px pass, over all runs, busy and quiet:

| Repainting, ms | 1440 down | 1440 back | 390 down | 390 back |
|---|---|---|---|---|
| Before | 397 to 547 | 375 to 410 | 312 to 434 | 221 to 295 |
| After | 20 to 49 | 2 to 4 | 20 to 49 | 1 to 4 |

**Gaps over 25 ms in the final list runs are not settled.** The machine was very busy (load 32 to 220). Two passes each way:

| | Gaps | Worst, ms |
|---|---|---|
| 1440 light | 0, 0, 0, 0 | 18 |
| 1440 dark | 10, 2, 10, 5 | 267 |
| 390 light | 1, 15, 2, 15 | 136 |
| 390 dark | 3, 2, 1, 1 | 101 |

The old and new pages were then run in turn, three pairs, down and back, with the machine busier still:

| Gaps over 25 ms | Old | New |
|---|---|---|
| 1440 dark | 8, 7, 2, 3, 24, 13 | 15, 12, 1, 4, 13, 19 |
| 390 light | 1, 2, 21, 16, 1, 1 | 2, 8, 23, 15, 2, 2 |

Both versions rise and fall with the load, but **the new one had more gaps in 9 of these 12 pairs**, usually by a few (116
against 99 in all). It always ran second, so this may be the order or the load; it may also be real. At 1440 light,
earlier and calmer, both had none. What is proven is about a tenth of the repainting; fewer visible gaps is **not**
proven. First thing to settle, on a quiet machine and with the order swapped: `node pass.mjs 1440 dark`, and with `OLD=1`.

**Story and dock**, final files, both themes: median 16.7 ms, 95th percentile 16.8 at most, worst 33.4. Frames over
20 ms, light and dark: 390 drags 0 and 0, 390 dock scrub 3 and 1, 1440 wheel 1 and 1, 1440 jump and return 0 and 0.
All of this is Chromium on an M1 Pro. No real phone was measured.

## Motion

| What moves | How |
|---|---|
| Travel between developments | Spring, .4 to .85 s by distance, no overshoot; a slight one after a flick |
| The near and far face of a pane | Fade against each other over the first 38% of a step |
| The photograph inside a pane | Slides up to 26 px a step behind its glass; on desktop up to 6 px with the pointer |
| Drag | Starts after 8 px; the point under the finger stays under it (within 0.9 px over 162 px); rubber band at both ends, release carries the speed |
| Dock lens | Held where it was touched, moves after 3 px. Spring .26 s behind the finger; the panes follow |
| Room light | Fades to the new photograph in .7 s |
| Story opens | The card becomes the front pane, .52 s; the panes behind unfold, .55 s |
| Navigation and dock | Phone: one becomes the other, .5 s. Desktop: the dock rises, .5 s |
| Report opens, closes | Grows out of its row .44 s, returns .36 s; the panes step back .42 s |
| Date numeral | Rolls, .42 s |
| List card | Rises as it enters, its days unfold, shrinks to 88% as it leaves, without fading: one animation, tied to the scroll, not to time |
| Press | Shrinks to between .94 and .98 in 80 to 100 ms. Panes behind the front one answer hover and press too |

**Reduced motion:** springs jump to the end, the shared-element moves and the scroll-tied motion are off, and the
photographs do not slide. A screen, a theme or a new place in a story fades in 160 ms, the report in 140. Dragging and
pulling down still follow the finger 1:1, and the loading bar stands still.

**Keyboard in a story:** arrows and Page Up/Down travel, wherever the focus is; Alt, Ctrl and Command combinations are
left to the browser. On the dock an arrow moves one day that has reports, a page moves a week, Home is the first day
and End the newest.

## Type and Indian scripts

Anek, one family drawn for Latin and nine Indian scripts, so a Hindi or Kannada headline has the same weight and
colour as an English one. Noto Nastaliq Urdu for Urdu. Two-line headlines in Indian scripts get a line height of
1.52, which is what keeps the marks of a hidden third line out of sight. The page draws before its fonts arrive.

## Data

29 stories read from the public API on 2026-12-22 and frozen in `data/` (about 3 MB, half of it the long story).
Headlines, statements, counts, times and links are as published; tracking parameters were removed and times are
in IST. Photographs load from the publisher with a credit and disappear if they fail. A development shows its first
photograph; Amar Ujala's come last, because that outlet sets words into its pictures.
Nothing here depends on `docs/design/v3`.

## References and what was taken

Mobbin, stills only:

- [Inkwell](https://mobbin.com/sites/sections/c9cb8250-16f2-4d1a-a31a-4868dadff328): depth as position in time.
- [Apple Wallet](https://mobbin.com/screens/30c73314-7baa-46a1-9419-155aa6282488): what is behind keeps a strip you can read and tap.
- [Superpower](https://mobbin.com/screens/8266f5d0-f942-4bfb-9d86-b0e3caad8658): depth by size and offset, no tilt.
- [Apple Weather](https://mobbin.com/screens/8fa4941b-c2a6-4810-8216-198808e068a6): the playhead and date strip.
- [Lumy](https://mobbin.com/screens/3ff53ce5-cd62-44f1-82e4-8c8cbe6c37a6): dragging changes the ground colour, and the reading stays clear of the thumb.
- [Sentry Replay](https://mobbin.com/screens/9a993b25-5aad-4f6e-bd3c-13e43457f618): track and content drive each other.
- [Stardust](https://mobbin.com/flows/31760c22-bff4-4975-9860-ac0dfb4bbb9b?tab=screens): the tapped card heads the next screen.
- [Pi](https://mobbin.com/screens/71ec3dde-9f6b-46e3-82c3-18fbcda80525): the picture repeats in the reading pane.
- [Particle](https://mobbin.com/screens/547456ac-562e-448f-86ce-b0a63e44257e): the lead story carries the photo.

21st.dev, looked at as thumbnails only: 44515, 45444, 8106, 49091, 46731, 2734, 18014, 47161, 31360. No code was
copied and neither of the day's two copies was used.

No product was found that uses a receding stack as a reading timeline, and no news product with a dock like this
one. That part is untested with readers.

## What the React Native app adds

- **Haptics:** a light tick for each day the lens crosses, a firmer one at a new month, a soft stop at both ends.
- **Gestures:** Gesture Handler and Reanimated on the UI thread, so drag, flick and the edge swipe back share one speed.
- **Shared elements:** card to pane to report as one object that can be caught mid-flight and thrown back.
- **Shaders:** Skia for the sheets' edges and the lens, with real bending of what is behind; system glass where iOS has it.
- **Tilt:** the corridor shifts slightly with the phone, off when reduced motion is on.

## What was broken, and is not

- **Stories that sometimes did not open** were not waiting for fonts. A frame can be stamped before the moment an
  animation started; the spring then got a negative step and counted down for ever, which locked the tab. It could
  strike on any travel. Fixed in `js/motion.js`, checked by `node js/motion.check.mjs`. Before: 7 stalls in 19 loads
  in the last run. After: 69 of 69 opened, and 28 of 28 again on the final files, median about 0.2 s.
- **The flick works.** A slow drag of 160 px moves one development, a flick of the same 160 px moves three.
- **A day sheet opened the wrong day** while the block was still unfolding (labelled 6 November, opened the 9th).
  A click now opens the day the label shows.

**Third session: the motion critic's twelve findings.** Each was reproduced on the old files, fixed, and checked in the
browser:

1. After a direct link the first Close works, and a pull down closes the report.
2. Page Down, Space and End scroll the report.
3. A second finger no longer leaves the stage between two panes, nor disturbs the open report.
4. The pane moves 1:1 with the finger and is still solid at 102 px.
5. Pressing the lens off its centre does not jump.
6. "Following" is readable with less transparency and more contrast; forced colours work.
7. Screen readers get the headlines.
8. Slow data cannot open a story after the reader has gone back, and a refused history call does not freeze the stage.
9. The page answers 7 to 20 ms after Close (it was 453).
10. Arrow keys keep the focus.
11. Reduced motion is finished, as described above.
12. Newer and Older stop at the ends; panes behind have hover and press; the dock steps by day; on the phone the report
    is modal; a small wheel step travels and a sideways wheel goes to the browser.

Also fixed: the lens no longer covers half a month label (labels fade out under it); panes behind stayed half
see-through after moving to a newer day; a sliver of photograph showed above far panes; a pasted address of another
report was ignored; Escape failed after a direct link; Alt+Left was swallowed; the lines above rows were curved.

**Interaction checks, on the final files: 98 of 98 pass**, among them catching a move in mid-air and throwing it back,
and three keys in one move. The new checks fail on the old files, so they test something. In WebKit at 390 and 1440,
opening a story, three arrows, a report, close and leave complete without an error.

## What the critics said

**Look** (impeccable, design-taste-frontend, unslop): "Alive, colourful and more than tinted, but the colour code is
unexplained and the desktop day-block reads as an accordion fan." Taken: a straighter block, the month dots, the
lens with its date, true bar lengths, the date as title, counts first, rows without boxes inside boxes, statements
beside near-single developments, no fading of cards, a fuller Following page. Rejected: removing the band of the
previous month at the top of the ground, because it is what you travel towards.

**Motion, touch and glass** (emil-design-eng, apple-design, ecc:liquid-glass-design, 21st.dev `check`): "Strong idea
and smooth, but closing, grabbing and keyboard use break. Fix 1 to 7 before showing it." From 21st.dev `check` nothing
held. **All twelve findings were applied in the third session.**

## Unfinished, in order

1. Final screenshots were not taken: the third session's context ran out first. `.context/tmp/t085-c/final/` is empty;
   working frames of the final look are in `s3/`. `look3.mjs` takes them.
2. Whether the list shows fewer frame gaps than before, in dark and at 390, on a quiet machine (see Smoothness).
3. Never tested: real Safari, a real phone, VoiceOver (names were read from Chromium's accessibility tree only).
4. Never tested with readers: whether they learn that a month is a colour. The dots and dates are there to teach it.
5. Not looked at again after the last changes: widths 360, 768, 1024 and 1920, and reports led by Hindi, Kannada and
   Malayalam. The direct-link stall test and 21st.dev `check` were not run again either.
6. On the first pass down the list about 30 frames get their main-thread part one frame late, roughly one for each new
   card. Nothing is seen missing; the cause is not found.
7. The hint "Drag down" is hidden under 1024 px, so a phone never says how to travel.

## Where the scratch is

`.context/tmp/t085-c/`, not in the repository. `act2.mjs <phone|flick|scrub|all|desk|keys>` and
`act3.mjs <direct|fingers|catch|sheet|names|keys|slow|calm|dock|modes|wheel>` are the interaction checks and `all.sh` runs
them. `pass.mjs <width> <theme>` and `cost.mjs` measure the list, `smooth.mjs` the story and dock, `contrast.mjs` the text.
`look3.mjs <folder> "name=width,theme,hash"` takes screenshots, `stall.mjs` is the direct-link test, `wide.mjs` other
widths. `OLD=1` before a check runs it on the version of commit 73605b73, kept in `old/`. `s3/` holds the third session's outputs,
`s/` the frames, `critic-look/` and `critic-motion/` the two critics.
