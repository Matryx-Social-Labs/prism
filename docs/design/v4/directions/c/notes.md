# Direction C · The story as a space

T-085. This file is also the Handoff. State on 2026-12-22, about 13:15 IST.

## The idea

A story is a place you move through, and the direction you move in is time. Every date has its own colour, so
the page changes colour as you travel and you can feel how far back you have gone before you read a date.
Everything is a sheet of coloured glass: a day in the list, a development in the story, a report in your hand.

## Open it

Serve the repository root, then open the links (`python3 -m http.server 8921 --bind 127.0.0.1`).
Base: `http://127.0.0.1:8921/docs/design/v4/directions/c/`

| Screen | Address after the base |
|---|---|
| Stories list, light / dark | `?theme=light` / `?theme=dark` |
| Long story, newest day | `#/s/russia-ukraine-war-39b035` |
| Long story, October rose, 20 reports | `#/s/russia-ukraine-war-39b035/070003a6` |
| Long story, November amber, 27 reports | `#/s/russia-ukraine-war-39b035/f251d074` |
| Short story | `#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67` |
| Open report, led by Hindi | `#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67/4b10d600/0` |
| One source, Kannada (not yet looked at) | `#/s/gokak-taluk-kannada-literature-conference-on-dec-382132` |

It leads light. The theme button switches it and the choice is kept.

## What each screen is

- **List.** A story's card is the front of a slab. Behind it is one glass sheet for each day the story has run,
  newest nearest, fuller in colour on days with more reports. On desktop the slab runs across the page, each
  sheet can be hovered for its date and count, and a click opens the story at that day.
- **Story, phone.** Developments are panes receding upwards, newest nearest. Drag down to go back in time. The
  dock at the thumb is the whole story, one bar a day, with a lens to slide along it.
- **Story, desktop.** Three places at once: the title and the date on the left, the corridor in the middle, the
  reports of the front development on the right. Wheel, arrow keys, dock and two buttons all travel.
- **Report.** The row opens out into a sheet: headline in its own language, statements, link to the publisher.
  Pull it down, press Escape or use the close button to put it back.
- **Back.** The list returns to where it was, and the pane shrinks into its card.

## Colour, and what it means

One rule: **colour is the date.** Each month has a hue, the 15th sits on it, and the days between turn from one
to the next, always the same way round. A date looks the same in the list, the story, the dock and the report.

| Month | Hue | Month | Hue | Month | Hue |
|---|---|---|---|---|---|
| Jan | 300 | May | 320 | Sep | 262 sapphire |
| Feb | 20 | Jun | 50 | Oct | 355 rose |
| Mar | 110 | Jul | 130 | Nov | 70 amber |
| Apr | 215 | Aug | 196 | Dec | 192 turquoise |

Colour never carries the meaning alone: the date is always written, and so is the number of reports. A pane's
edge thickness (up to seven sheets) also shows how many reports it holds.

Roles, as OKLCH with `H` the date's hue (`css/base.css`):

| Role | Light | Dark |
|---|---|---|
| Ground | .79 .112 H | .32 .088 H |
| Text | .215 .05 H | .97 .018 H |
| Secondary text | .36 .065 H | .85 .05 H |
| Main button, its label | .4 .115 H, white | .87 .115 H, .2 .06 H |
| Reading sheet | .985 .012 H | .31 .068 H |
| Pane behind, top to foot | .935 .062 H to .885 .092 H | .43 .1 H to .36 .09 H |
| Cut edge | .71 .155 H | .8 .135 H |

In dark, the ground, panes and reading sheet get up to .055 lighter towards yellow, so amber is not mud.

### Contrast, measured

**Every hue.** Solid pairs, all hues in steps of 2 degrees; the figure is the worst hue.

| Pair | Light | Dark |
|---|---|---|
| Text on reading sheet | 16.4 | 10.7 |
| Secondary text on reading sheet | 10.0 | 7.4 |
| Label on main button | 8.1 | 11.0 |
| Text on a pane behind | 11.5 | 5.8 |
| Secondary text on a pane behind, foot | 7.2 | 5.5 |
| Text on the plain ground token | 8.7 | 9.4 |
| Cut edge on the ground (not text) | **1.2** | 5.6 |

**Rendered pixels.** Text colour against what is really behind it, glass and photos included, only where text is
painted, worst 5% of pixels. AA is 4.5, or 3 for large text.

| Screen | 390 light | 1440 light | 390 dark | 1440 dark |
|---|---|---|---|---|
| List | 6.5 pass | 7.5 pass | **3.0, 4 below** | **4.0, 4 below** |
| Story, October | not measured | 7.5 pass | **2.7, 2 below** | 3.0 pass |
| Story, November | 8.6 pass | 6.3 pass | **3.8, 7 below** | not measured |
| Report | 9.8 pass | 8.5 pass | 8.3 pass | 4.9 pass |

**Light passes wherever it was measured. Dark does not pass yet.** The lines below AA in dark:

- Navigation on the phone list: "Stories" 3.0, "Search" 3.9.
- Card on the list: time 4.0 to 4.1, outlet name 4.2, summary line 4.5 (just under).
- Front pane: language and time of a report 3.8 to 4.4, time of the development 4.1.
- One headline on a pane behind, 2.7. It is partly covered by the pane in front, so the reading may include the
  bright edge that covers it. Check by eye.

## Glass

Two kinds, so that reading never happens on something you can see through.

- **Control glass** (dock, navigation, round buttons): white from 62% to 38%, or in dark the date's own tint from
  30% to 26%; `blur(16px) saturate(1.75)` on what is behind; a bright 1.5 px line on the top edge; a 1 px inner
  line; the date's colour pooled at the foot; a shadow tinted with the date.
- **Front pane:** the date's tint at 92% to 80%, `blur(18px) saturate(1.5)`, the same edges.
- **Panes behind and the reading sheet** are solid tints with glass edges, with no live blur.
- **The dock's lens** holds a real 2.3 times copy of the strip, so it needs no filter that only Chromium has.

Live blurs on screen in a story: five on a phone, seven on desktop. Without backdrop blur, or when the reader
asks for less transparency, glass turns into the solid reading sheet. More contrast adds a 2 px outline.

**Smoothness, measured.** Time between frames in headless Chromium on an M1 Pro with its GPU, at 390 and 1440:

| Movement | Median | 95th percentile | Worst |
|---|---|---|---|
| Eight steps through the corridor | 16.7 ms | 16.7 ms | 16.8 ms |
| A long jump, and the trip home | 16.7 ms | 16.8 ms | 16.8 ms |
| Scrolling the list | 16.7 ms | 16.8 ms | 16.8 ms |

That is a steady 60 frames a second with no long tasks. It times the page's own thread, moved by keyboard and
script. It does not prove smoothness under a finger, on a real phone, or in Safari.

## Motion

| What moves | How |
|---|---|
| Travel between developments | Spring, response .4 to .85 s by distance, no overshoot; a slight one after a flick |
| Drag | 1:1 after 8 px, one pane per about 156 px on a phone, rubber band at both ends, release carries the speed |
| Dock lens | Spring .26 s behind the finger; the corridor follows |
| Wheel | Spring .22 s, settles on a pane 130 ms after the wheel stops |
| Story opens | The card becomes the front pane, .52 s; the panes behind unfold, .55 s |
| Report opens, closes | Grows out of its row .44 s, returns .36 s; the corridor steps back .42 s |
| Date numeral | Rolls, .42 s |
| Desktop report tiles | .46 s, 45 ms apart |
| Navigation becomes the dock | .5 s |
| Press | Shrinks to between .94 and .98 in 80 to 100 ms |

**Reduced motion:** springs jump to the end, shared-element transitions are skipped, the report fades in 140 ms.
Contrast was measured with reduced motion on, so those screens open that way; its behaviour was not reviewed.

## Type and Indian scripts

Anek, which is one family drawn for Latin and nine Indian scripts, so a Hindi or Kannada headline has the same
weight and colour as an English one. Noto Nastaliq Urdu for Urdu, with more line height. The Hindi report is the
screen led by an Indian script. No line of Urdu has been looked at.

## Data

29 stories read from the public API on 2026-12-22 and frozen in `data/` (about 3 MB, half of it the long story).
Headlines, statements, counts, times and links are as published; tracking parameters were removed and times are
in IST. Each list photo was picked by hand from that story's own published photos. Photos load from the
publisher with a credit and disappear if they fail. The newest report in the set is from 15 December.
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

## Unfinished, in the order to take it

1. **Dark contrast.** The lines listed above are below AA.
2. **Direct story links sometimes do not open.** In measuring, 3 of 32 loads, a different frame each time, still
   showed no story after about 9 s. The machine was heavily loaded (load average 285). A likely cause, not
   proven: `js/main.js:108` waits for every web font before it opens the address. A repeat test was stopped
   because of the load.
3. **The flick may not work.** In the only automated flick the front development did not change, and that check
   was written so that it could not fail. Slow drags do work.
4. **No result yet** for scrubbing the dock by touch, the "All reports" sheet, going from it to one report, and
   next report. The run stopped at a screenshot that timed out.
5. **Seen in the last frames:**
   - Dark November reads as brown.
   - A sliver of a third line shows under a two-line Hindi headline on the phone.
   - Headlines on the panes behind are cut through the middle of a line.
   - The front pane's blur picks up grey from the photos behind it.
6. **Doubts for the critic:**
   - A 90-day slab, and the dock, pass through nearly every hue. Does that read as a spectrum, which the
     founder ruled out?
   - The first screen of the list is mostly turquoise, because 13 of the 29 stories last moved on 15 December.
   - In light, the cut edges are only 1.2 against a ground of the same date.
7. **Never looked at:** the list card's tint from the story's first day, dark desktop list after its last
   changes, the one-source and the Supreme Court stories, Urdu, very long headlines, widths other than 390 and 1440.
8. **Never run:** the Opus critic; the skills design-taste-frontend, emil-design-eng, impeccable and
   liquid-glass-design on the result; the 21st `check`; Safari; a real phone; a full keyboard pass; forced
   colours. Only apple-design and part of unslop were read.

**Passed in a real run,** headless Chromium. Phone: open a story from the list, open a report, pull it down to
close, drag to an older development, tap a pane behind, return to the same place in the list, browser back to the
same development. Desktop: open, wheel, open a report, Escape, arrow keys, click a day sheet to open the story at
that day, search. No page errors. These ran before the last tint change to the list cards.

## Where the scratch is

`.context/tmp/t085-c/`, not in the repository: `build_data.py` rebuilds `data/`, `act.mjs` is the interaction
run, `contrast.mjs`, `sweep.mjs` and `fps.mjs` are the measurements above, `deep.mjs` is the direct-link test,
`s/` has the screenshots, `research/` the three research files.
