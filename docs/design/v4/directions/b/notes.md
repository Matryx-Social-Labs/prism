# Direction B · Daylight spectrum

State on 2026-12-22, after the third designer session and the last fixes (see "Last fixes, 22 December 2026"): clickable from the list to a story to a report and back, on phone and desktop, in both themes.
The critics' 24 findings are all worked through: 19 applied as proposed, 2 solved another way (3 and 13), 3 partly open (15, 16, 24). See "The 24 findings".

## Open it

Base: http://127.0.0.1:8921/docs/design/v4/directions/b/

- Stories: `#/`, and `#/following`
- Long story (878 developments): `#/s/russia-ukraine-war-39b035`
- Short story (2 developments), led by a Malayalam headline: `#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67`
- An open report: `#/s/russia-ukraine-war-39b035/f251d074/0`

Before the `#`, `?theme=light` or `?theme=dark` forces a theme, and `?hour=6` to `?hour=18` forces the hour of the daylight (join two with `&`).

## The idea

Every story is a piece of coloured glass lying on a table. By day the table is bright and the glass casts coloured shadows. At night the table is dark and the glass is lit from behind.
The hue says what kind of thing just happened, and the strength of the colour says how many outlets reported it, so the page can be read from across a room.
Opening a piece of glass goes into it: the tile becomes the story, the story becomes days in order, and a report unfolds out of the day it belongs to.

- **Lit glass in the dark.** A story with 25 outlets or more shines and takes dark ink. Below that the glass is dim and takes light ink.
- **The last 14 days, cast in the glass.** Every tile shows its own story as columns: one column per day, one block per development, the latest day in ink, and the count in words. A story with nothing in those days says how long it has been quiet. The lead story has the full chart instead, with its four largest kinds counted under it.
- **Thick edges.** A tile has a 6 px denser edge with a bright line inside it, like cast glass, and little gloss.
- **Daylight.** The reader's own hour sets which way the coloured shadows fall and how warm the ground is.
- **Photos drift** a little under the glass as the page scrolls.
- **Quiet keys.** The kind filter is clear glass with one bead of the kind's colour, its name and its count, sorted by count. Picked, the colour floods the key inside a ring of ink.
- **One selected state everywhere:** brighter glass inside a ring of ink.

## Colour

**Hue is the kind of development**, taken from the product's own `facet`. On the list it is the kind of the story's latest development.
Warm hues are what happened and its effects, cool hues are what is being done about it, violet and pink are who.
Each kind also has a word or an icon beside it. The smallest bricks in the large chart are the exception (finding 24). The small strips use one ink.

Contrast worked out from the tokens. `ink` is for headlines, `ink-2` for small text. "Dim" is dark-theme glass for 10 to 24 outlets, the step with the least room; the two steps below it are 7.4 or better.

| Kind | Light, full | ink | ink-2 | Dark, lit | ink | ink-2 | Dark, dim | ink | ink-2 |
|---|---|---|---|---|---|---|---|---|---|
| What happened | `#ff7a5e` | 6.8 | 5.5 | `#f96c50` | 6.8 | 6.3 | `#902915` | 7.6 | 7.0 |
| Impact | `#ffae52` | 9.4 | 7.6 | `#fca142` | 9.6 | 9.0 | `#7f3f00` | 7.4 | 6.8 |
| Reactions | `#fbe149` | 13.0 | 10.3 | `#edd340` | 12.9 | 12.0 | `#764700` | 7.2 | 6.7 |
| Response | `#73de86` | 10.0 | 7.9 | `#62cf77` | 9.8 | 9.1 | `#006424` | 6.8 | 6.4 |
| Talks | `#64e3e5` | 10.7 | 8.4 | `#53d4d6` | 10.7 | 9.8 | `#006163` | 6.7 | 6.3 |
| Investigation | `#73b9fa` | 8.2 | 6.5 | `#60abef` | 7.9 | 7.4 | `#1b5687` | 7.1 | 6.6 |
| Politics | `#bc9df3` | 7.7 | 6.2 | `#b391ee` | 7.6 | 7.2 | `#5c4285` | 7.5 | 6.9 |
| People | `#f099cc` | 8.4 | 6.8 | `#e58ac1` | 8.1 | 7.6 | `#793861` | 7.5 | 6.9 |
| Explainer | `#e1ded1` | 12.6 | 10.0 | `#c1beb0` | 10.4 | 9.7 | `#555349` | 7.1 | 6.6 |

| Role | Light | ratio | Dark | ratio |
|---|---|---|---|---|
| Ground | `#faf7ef` | | `#0e0e18` | |
| Text on the ground | near-black violet | 15.7 | warm white | 16.8 |
| Second text on the ground | grey violet | 7.6 | grey violet | 9.9 |
| Solid buttons, lowest | | 12.2 | | 14.6 |

**Strength is the number of outlets**, one scale everywhere: 1 or 2 outlets, 3 to 9, 10 to 24, 25 or more. In light that is 15, 40, 70 and 100 % colour over clear glass. In dark the first three steps are dim glass, each lighter and stronger than the last, and only the fourth is lit.
On desktop a key of four pieces of glass shows the scale. On a phone one line of text says it.
Dim Reactions uses a more orange hue (80 instead of 99), because dimmed yellow turns olive.

Politics is violet on purpose, because it is no large Indian party's colour.

**Measured on the page, before the last fixes (the newer figures are in "Last fixes"):** text against the pixels behind it, in 16 views at 390 and 1440, at rest, pressed and focused, and hovered at 1440, with selected states included. **None is under AA** in 5,616 readings in light and 5,786 in dark. The lowest small text is 4.77 in light and 4.65 in dark.

## Glass

- **Content glass (`.slab`)** is nearly opaque and carries no live blur, so lists stay smooth and text stays readable: a 158° gradient, a 6 px denser edge with a bright line inside it (`--edge`, `--dense`), and coloured shadows that move with `--sun`.
- **Glass over a photo (`.photo` + `.lens`)** is a second copy of the photo, blurred 14 px and tinted 70 to 90 % with the story's hue. The photo seems to pass under the glass without a `backdrop-filter`.
- **Panes (`--pane`)** are clearer glass inside a slab. In dark, the panes for long reading are dark (`.night`).
- **Keys (`.pick`)** are clear glass with a bead of colour, for the kind filter and the chips on a story.
- **Control glass (`.float`)** is the only live blur: 26 px at 150 % saturation in light, 22 px at 170 % in dark. The bars use it, so they pick up the colours scrolling beneath them.
- **Light on the glass (`--glint`)** comes up under the pointer and goes out under a press. **Edge light (`.rim`)** follows a mouse.
- **Fallback:** control glass turns solid with reduced transparency, higher contrast, or no `backdrop-filter`. Forced colours keeps outlines and drops the blurred photo.

## Two layouts

| | Phone | Desktop |
|---|---|---|
| Stories | overlapping stack of glass cards, floating bar under the thumb | mosaic where a tile's area is its rank by outlets; the keys above it are both legend and filter; 8 of 41 tiles show a photo |
| Story | newest day first, going down; the bar becomes Back, date and a small strip in one ink | columns of days, latest at the right; scrolling down the page moves back through the days, and a day taller than the window rises under its own date as it passes; a strip of the whole story with a glass loupe |
| Report | draggable sheet, publisher button pinned at the bottom | a column that opens beside its own tile, as tall as the window at most; its text scrolls inside it |

A tile has a fixed height and a headline can be in any script. A headline gets up to 4 lines (3 on the lead tile). `fit()` in `js/list.js` first drops the "Latest" line, then allows a fifth line, then shortens the headline, until the tile fits.

## Motion

| Where | What | Time |
|---|---|---|
| List, first load | tiles light up in turn | 520 ms, 32 ms apart |
| Press | scale to .982, the light goes out, spring back | 90 ms down, 280 ms back |
| Hover | 4 px lift, light comes up, edge light follows | 180 to 350 ms |
| Scroll | photos drift under their glass | follows the scroll |
| List to story and back | the tile becomes the hero (View Transition), and returns to the same tile and scroll place; the old glass stays solid under the new | 320 ms |
| Kind filter, list | the others drain to clear glass, then the mosaic closes up | 190 ms, then the move |
| Kind chips, story | the board fades down and back | 160 ms |
| Strip | bricks grow, from the latest day backwards | 720 ms |
| Board | day columns slide in; on a phone days rise 26 px | 560 ms, 46 ms apart |
| Loupe | follows the finger from where it was grabbed, magnifies the day, settles on the nearest day with news; the board moves with it all the way | spring; 220 ms after a click |
| Long jump along the strip | the page is there at once and the day slides in | 360 ms |
| Report on desktop | unfolds from its tile while every visible column glides; closing fades the reader and puts the board back where it was | 460 / 440 ms, closes in 340 ms, fade 160 ms |
| Report on phone | sheet; drag it down, or pull down from the top of the text; can be grabbed while it opens, and the dark behind it follows the finger | 440 ms spring, faster out after a flick |
| Follow | ink fills left to right, the tick is drawn; the button keeps its width | fill 200 ms |

Reduced motion: everything is instant, no photo drift, and page changes are a 120 ms fade.

## Type and scripts

Schibsted Grotesk (drawn for a newsroom) for Latin, the Anek family for nine Indian scripts, Noto Nastaliq Urdu for Urdu. Each script has its own line height, and only Latin is tracked.
The language control covers 13 languages: every tile leads with the newest headline in that language, exactly as its outlet wrote it. A story with no English report always leads with the outlet's own headline.

## Data

All real. 41 stories; 37 of them (836 developments) were frozen from the public API on 2026-12-22 at about 07:10 UTC. The newest report is from 15 December 2026.

- **Dependency:** the other four stories (Russia–Ukraine, UAE, Gokak, SC/CEC law) are read from `docs/design/v3/screens/story/data/stories.js`. If v3 is deleted, those four break.
- **Photos** are linked from the publishers' own sites with a credit, and none is stored here. A publisher can block or remove them at any time. Two are about 1.1 MB.
- **Quotes** are verbatim. Reported speech is labelled "Reported by X, not a direct quote".

## References, and what was taken

Structure and behaviour only. No code and no images were copied, and both 21st.dev copies for the day are unused.

Mobbin:
- [Me+](https://mobbin.com/screens/4f0d3199-a686-467f-b80a-db4c317fe8ee): the whole card carries its category's hue, with dark text
- [Gemini Notebook](https://mobbin.com/screens/1e02b456-3c42-41dd-a0e4-55ec5a2845b4): a tile as title plus source count
- [Givingli](https://mobbin.com/screens/2cfb2813-3ef8-49bd-8301-a9e91fe4917b): the 2+1 over 1+1+1 mosaic
- [TIDE](https://mobbin.com/screens/ed413bc9-2772-4650-b2fd-81a3e89bd964): floating glass capsule with an inner selected capsule
- [Structured](https://mobbin.com/screens/5e644756-2f41-4b88-90c2-2c4aab56667b): hue as the kind of event, quiet gaps said in words
- [Craft](https://mobbin.com/screens/f22b2e08-4f36-477f-beca-3c9fa9e2206a): a day as a column whose height is the day
- [Joi](https://mobbin.com/screens/554e109d-3695-41cd-8a06-c653d19a397e): the very large day number as a heading
- [Pinterest](https://mobbin.com/screens/26e43cf2-1909-430e-a47d-004b4cac71ad): a sheet with the publisher button pinned
- [Jomo](https://mobbin.com/screens/59761202-3969-40d5-a25e-efc3dea3cdc5): glass controls in a light-first app
- [Amie](https://mobbin.com/screens/99497487-ddd7-4ed5-a523-37ff062e1d9a): text in a darker shade of its own tint, categories with counts as the filter
- [monday/Dovetail filter](https://mobbin.com/screens/22ed0dc1-b637-4f30-94b5-05b7645331ba): selection shown by an outline, with the hue unchanged

21st.dev, search only:
- [44972](https://21st.dev/@automateflows/components/liquid-glass-notched-dock): glass dock
- [45444](https://21st.dev/@aloksivastava1025/components/cue-stacked-deck-scroll-reveal): coloured edges of a stack
- [43620](https://21st.dev/@alexander-rukin/components/chip): a count inside a chip
- [11443](https://21st.dev/@coss.com/components/drawer): the drawer

Live products: Particle (one hue washes a story page), Headspace (flat saturated tiles with dark ink on cream), Family (each hue owns one thing), The Verge (how it switches views on a phone).

Craft: Apple's guidance on materials (glass belongs to the control layer), Josh Comeau on `backdrop-filter`, Material 3 on motion durations.

Not found anywhere: a grid of bright translucent tiles, a floating glass bar on the web, or a good day scrubber. Those are drawn from scratch here.

## What the native app would add

- Loupe with real refraction (Skia or `expo-glass-effect`) and a light haptic tick per day.
- Tile to story to report as one shared-element move in Reanimated, which a finger can interrupt.
- Edge light that moves with the tilt of the phone.
- Sideways swipe between the reports of one development.
- Long press on a tile to look inside without leaving the list.
- Stacked cards with real depth as they scroll.

## Checked

Chromium with GPU on this Mac, unless another browser is named. "Final" means run on the code as it stands.

These rows are from before the last fixes; the checks that were run again are in "Last fixes".

| Check | Result |
|---|---|
| Contrast, both themes, at rest, hovered, pressed, focused, selected (final) | 0 under AA. One desktop view in light timed out for pressed and focused, and passed when run again on the same code. With the old white-on-white fault put back, the check fails at 1.00, so it does see hover on a selected row |
| Scrolling, list and long story, 390 and 1440, both themes, normal speed and CPU slowed 4 times, 195 frames each (final) | median 16.7 ms and p95 16.8 ms or better in all 16 runs; 2 slowed runs had 1 late frame each (33.4 ms) |
| Sideways scroll and tile fit at 360, 768, 1024, 1181, 1280, 1366, 1440, 1920, in English, Hindi, Malayalam and Urdu, plus the long story and an open report (final) | 0 px, 0 tiles over their glass |
| List → story → report → back → back, both sizes, with and without reduced motion (final) | right address each time, same scroll place, 0 px drift |
| Keyboard, sheet focus, reduced motion (final) | all pass; nothing runs on the list with reduced motion |
| Touch, synthetic: loupe, strip, sheet, swipes (final) | all pass; no target under 44 px on list and story |
| Desktop report, largest move in one frame at 60 fps, both themes | open 61 px, switch 59 px, close 105 px (it was 262), never backwards |
| Grabbing the loupe 30 px off-centre, or the sheet while it opens | 0 px jump |
| Longest publisher name on the pinned button, 390 and 360 | wraps to two lines and fits |
| Theme switch, "Show all" | work |
| Safari on iOS 27 (simulator), light (second session, before these changes) | list, long story and an open report drew correctly; nothing was tapped or dragged there |

Rows without "final" ran this session, before the last edits to the dark colours, the menu and the phone.

Scripts are in `.context/tmp/t085-b/` (not committed): `contrast2.mjs`, `fps.mjs`, `wide2.mjs`, `foot.mjs`, `flow2.mjs`, `touch.mjs`, `jank.mjs`, `slow.mjs`, `tok2.mjs`, `shoot.mjs`. Final screenshots, both sizes and themes: `.context/tmp/t085-b/final/`.

## Last fixes, 22 December 2026

**What changed**

- **The wheel moves through time** (`js/ride.js`, new). On a desktop story of more than four days, the page's own scroll is the place in the story: wheel, trackpad, Page Down, Space and arrows go from the latest day to the first. Before, the wheel stopped after 1,791 px with the board still on 15 December and about 63 % of the window blank. Sideways scroll, dragging and the strips still work, and the page follows them. Stories of up to four days scroll as a plain page.
- **"Show all" on a busy day** opens side-by-side columns, not one very tall one. An open report scrolls inside its own glass.
- **The small strips are one ink.** One column per day, its height is the number of developments, full ink under the loupe. With a kind picked, its share is full ink inside a faint whole. The large chart and its key are as they were.
- **Tab follows the screen.** The cause was the page order: days were written oldest first and shown from the latest. They are now written latest first.
- The large chart is not drawn while it is out of sight.

**Measured after the last edit** (Chromium with GPU)

| Check | Result |
|---|---|
| Wheel, long story, light and dark at 1440 | reaches 17 September at the last pixel of the page; 11 to 25 % of the window empty at any stop, tallest empty band 36 px |
| The same, light, at 1024 and 1920 | reaches the end; tallest empty band 54 px |
| Wheel, short story (2 days), light and dark | plain page, 282 px; tallest empty band 90 px |
| Wheel, six quieter stories (5 to 49 days) | all reach the first day; tallest empty band 36 to 216 px. Their tiles are few, so up to 65 % of the window is ground |
| Page Down, Space, arrows, End, Page Up, Shift+Space, Home; sideways wheel; dragging and clicking both strips; both themes | all move time, and the wheel goes on from the same place |
| Tab from the kind chips, both themes | 15, 14, 13, 12 December in turn, every focused item on screen, board moves at most about 650 px at a step; Shift+Tab goes back |
| Reports on desktop, both themes | open beside their tile inside the window, close back to the same place |
| List to story to report and back, keyboard, filters, search, reduced motion, touch | all pass; no target under 44 px |
| Overflow and tile fit, 360 to 1920 | 0 px, 0 tiles |
| Contrast, 7,263 readings in each theme | 0 under AA; lowest small text 4.77 in light, 4.65 in dark. Text inside the 22 px fade under a date is left out |
| Ink of the small strips | 5.3 in light, 6.8 to 7.2 in dark, typical column |
| Long story, 390 and 1440, both themes, normal and CPU slowed 4 times | median 16.7 ms, 0 late frames of 195 in all 8 runs |

**Safari 27.2 on this Mac**, still pictures of the list, the long story and an open report, light and dark, 1324 px wide. The driver needs a Safari setting that is off, so the windows were opened and photographed instead.

- The glass draws as in Chromium: photo blurred under the lens, thick edges, coloured shadows, the loupe, the one-ink strip. Colours are a little softer. The bar looks almost solid there; little colour shows through it.
- **One Safari fault, not fixed:** the ring around the open report's tile, and the shadows of the tiles, are cut off straight at the sides of the day. `content-visibility` clips there, and Safari does not follow the `overflow-clip-margin` that prevents it. The rule was there before these fixes (last line of `css/story.css`).
- **In both browsers, not fixed:** on some list tiles at this width the "67 developments" caption runs over the glass's edge.

Final screenshots taken again: the long story and the report at 1440. The other eight show nothing that changed.

## The 24 findings

Applied as the critics proposed, or close to it: 1, 2, 4 to 12, 14, 17 to 23.

Solved another way:

- **3, tiles looked like plastic.** Not a blurred photo under every tile, which would be filler and cost contrast. Each tile now carries its story's last 14 days, a thick cast edge and less gloss, and 8 tiles show a photo, up from 5.
- **13, the pieces had no counts.** The pieces are gone. Kinds are counted on the lead tile and on the story's own chips.

Partly open:

- **15.** On the long story at 1440 × 900 the first headline starts at about 768 px. It was about 880.
- **16.** A few long headlines in Indian scripts, and the lead headline on a phone when a filter is on, still end in "…".
- **24.** In the large chart the smallest bricks, outside the loupe, still tell kinds apart by colour alone. The small strips no longer use colour. The loupe draws the icons, the bubble names the kinds in words, and the lead tile has a counted legend.

## Not checked

- A real phone, Firefox, a screen reader, a touch screen at desktop width, and the browser's find-in-page on the long story.
- Safari in use: it was looked at in still pictures only, so its wheel, keys, Tab and frame rate are not checked.
- Pressing Back in the middle of a transition.
- The transition from list to story in dark at 390, since the fix to a white flash in it. Dark at 1440 and light at 390 were looked at after that fix.
- How long the board takes to come back after a kind chip (160 ms in the code, not measured).
- The pixel change of each control (`states.mjs`) and 21st.dev `check`, since these changes.

## Next

Show it to the founder. Then a real phone, and the list above.
