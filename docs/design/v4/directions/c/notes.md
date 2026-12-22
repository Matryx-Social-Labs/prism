# Direction C · The story as a space

T-085. This file is also the Handoff. State after the second session, 2026-12-22.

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

**Contrast, measured last, on the final colours.** Rendered pixels behind each piece of text, worst 5 percent, seven
screens at two widths in two themes: **28 of 28 screens have nothing below AA; the lowest text is 5.44.** The first
session's dark theme went down to 2.7. Lowest per screen:

| Width, theme | List | List, scrolled | Dec | Urdu report | Oct | Nov | Report |
|---|---|---|---|---|---|---|---|
| 390 light | 7.36 | 6.56 | 7.05 | 7.42 | 7.48 | 6.22 | 8.80 |
| 390 dark | 7.17 | 5.48 | 7.04 | 7.98 | 8.47 | 8.46 | 10.83 |
| 1440 light | 7.41 | 7.51 | 5.96 | 7.42 | 7.30 | 6.99 | 7.04 |
| 1440 dark | 5.44 | 5.47 | 5.92 | 6.96 | 6.61 | 6.70 | 8.91 |

Not in this run: the statement tiles, the empty Following page, the seven months the data has no days in, and text
over a photograph while it is moving.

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
- Without backdrop blur, or when the reader asks for less transparency, glass becomes the solid reading sheet.
  More contrast adds a 2 px outline. One fault is open here: the pressed "Following" button (finding 6 below).

**Smoothness, measured last.** Chromium's own frame trace, real touch and wheel gestures, 60 Hz, M1 Pro with GPU:

| | Median, p95, worst ms | Drawn, dropped (light) | Drawn, dropped (dark) |
|---|---|---|---|
| 390 list, 6,000 px fling | 16.7, 16.8, 33.4 | 166, 4 | 195, 4 |
| 390 story, four drags and a flick | 16.7, 16.8, 16.8 | 284, 1 | 285, 1 |
| 390 dock, scrub across 60 days | 16.7, 16.8, 33.4 | 173, 2 | 173, 2 |
| 1440 list, 6,000 px scroll | 16.7, 16.8, 33.4 | 153, 10 | 153, 10 |
| 1440 story, wheel | 16.7, 16.7, 33.2 | 203, 3 | 205, 1 |
| 1440 story, jump and return | 16.7, 16.8, 16.8 | 133, 1 | 132, 0 |

These come from a quieter moment. Earlier the same day, with the machine far busier, a first pass down the list
dropped 5 to 16 frames at 390 and 17 to 55 at 1440, against 2 with photographs off: decoding full-size publisher
photographs is the cost, so production needs an image-resizing service. No real phone and no Safari was measured.

## Motion

| What moves | How |
|---|---|
| Travel between developments | Spring, .4 to .85 s by distance, no overshoot; a slight one after a flick |
| The near and far face of a pane | Fade against each other over the first third of a step |
| The photograph inside a pane | Slides up to 26 px a step behind its glass; on desktop up to 6 px with the pointer |
| Drag | Starts after 8 px, rubber band at both ends, release carries the speed. Meant to be 1:1; the pane moves 1.22 times the finger (finding 4 below) |
| Dock lens | Spring .26 s behind the finger; the panes follow |
| Room light | Fades to the new photograph in .7 s |
| Story opens | The card becomes the front pane, .52 s; the panes behind unfold, .55 s |
| Navigation and dock | Phone: one becomes the other, .5 s. Desktop: the dock rises, .5 s |
| Report opens, closes | Grows out of its row .44 s, returns .36 s; the panes step back .42 s |
| Date numeral | Rolls, .42 s |
| List card | Rises as it enters, its days unfold, shrinks to 88% as it leaves, without fading: tied to the scroll, not to time |
| Press | Shrinks to between .94 and .98 in 80 to 100 ms |

**Reduced motion:** springs jump to the end, the shared-element moves and the scroll-tied motion are off, the report
fades in 140 ms, the photographs do not slide. Not finished: finding 11 below.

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

**Interaction checks, on the final files: 40 of 40 pass** (tap, pull down, back keeps the place, drag, flick, tapping a pane
behind, dock scrub, All reports, next and previous, publisher link, click, wheel, hover, day sheet, search, Escape,
Tab order and ring, Enter, arrows, Page Up, focus return). They did not cover what the motion critic found below.
Widths 360, 768, 1024 and 1920, and reports in Urdu, Hindi, Kannada and Malayalam, were looked at before the last
round of changes and not again.

## What the critics said

**Look** (impeccable, design-taste-frontend, unslop): "Alive, colourful and more than tinted, but the colour code is
unexplained and the desktop day-block reads as an accordion fan." Taken: a straighter block, the month dots, the
lens with its date, true bar lengths, the date as title, counts first, rows without boxes inside boxes, statements
beside near-single developments, no fading of cards, a fuller Following page. Rejected: removing the band of the
previous month at the top of the ground, because it is what you travel towards.

**Motion, touch and glass** (emil-design-eng, apple-design, ecc:liquid-glass-design, 21st.dev `check`): "Strong idea
and smooth, but closing, grabbing and keyboard use break. Fix 1 to 7 before showing it." From 21st.dev `check` nothing
held. The report arrived at the end of this session: **none of its findings is applied**, and I have not reproduced them.

## Unfinished, in order

The motion critic's findings, with the place and the suggested fix:

1. `story.js openReport`: after a direct link or browser Forward, the first Close does nothing and a pull down sticks
   at 322 px. Use `place(hash, !!from)`.
2. `report.js open`: Page Down, Space and End do not scroll the report. Focus `.scroll`; add `tabindex=-1` to `.scroll.list`.
3. `story.js` pointerdown and `lift`: a second finger leaves the stage between two panes. `if (drag) return`; round `d.was`.
4. `story.js` drag and `frame`: the pane moves 1.22 times the finger and is gone by 102 px. Divide by `g.fall`;
   opacity `clamp((1+z)*4,0,1)`.
5. `dock.js from`: pressing the lens off its centre jumps six days. Keep the grab offset within 28 px; move after 3 px.
6. `base.css` preferences: with less transparency or more contrast, "Following" is white on near-white. Give
   `[aria-pressed=true].pill` the `--strong` ground. In forced colours use `Canvas` behind text and no blur.
7. `story.js row`: the `aria-label` hides every headline from screen readers. Delete it.
8. `main.js route`: slow data can open a story after the reader has gone Back. Check a turn number after the `await`.
   Catch a throwing `replaceState` in `place`, or the stage freezes.
9. `report.js close`: the closing sheet blocks the stage for 453 ms. Set `inert`, and `pointer-events: none` on the scrim.
10. `arrive`, `swap`: arrow keys drop focus to the body. Refocus `#stage` or `.scroll`.
11. Reduced motion: the loading bar flickers, pull down is ignored, stories cut hard. Use a still bar, a 1:1 drag and a
    160 ms fade.
12. States: disable Newer and Older at the ends; give the panes hover and press; step the dock slider by day, Up for
    newer; on the phone make the report `aria-modal` with the rest inert; let a small wheel step (over 20 px) travel
    and let a sideways wheel through.

Mine:

13. The lens covers part of the month label beside it ("Oc", "De").
14. Never tested: Safari, a real phone, VoiceOver, catching a move in the middle and reversing it.
15. Never tested with readers: whether they learn that a month is a colour. The dots and dates are there to teach it.

## Where the scratch is

`.context/tmp/t085-c/`, not in the repository. `act2.mjs <phone|flick|scrub|all|desk|keys>` are the interaction
checks, `contrast.mjs`, `smooth.mjs` and `ab.mjs` the measurements, `stall.mjs` the direct-link test, `wide.mjs`
other widths, `s/` the frames, `critic-look/` and `critic-motion/` the two critics.
