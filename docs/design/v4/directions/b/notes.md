# Direction B · Daylight spectrum

State on 2026-12-22, after the second designer session: clickable from the list to a story to a report and back, on phone and desktop, in both themes.
The three known faults are fixed (outlet counts outside their glass, sideways scroll at 1280, dark small text on Impact and Reactions).
Two independent critiques ran at the end, and **none of their 24 findings has been applied**. They are under "Unfinished", in the order to do them. Do the first four before the founder sees the page.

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

What the second session added:

- **Lit glass in the dark.** A widely reported story shines and takes dark ink. A story with few outlets stays dim and takes light ink. Before this, dark was the light theme dimmed, and Impact and Reactions looked brown and olive.
- **Pieces.** Each tile holds small overlapping panes, one per kind of news in the story, as wide as its share of the developments. The colours mix where they overlap. The lead story has a chart instead, with one brick per development on a day axis.
- **Daylight.** The reader's own hour sets which way the coloured shadows fall and how warm the ground is.
- **Photos drift** a little under the glass as the page scrolls.
- **One selected state everywhere:** brighter glass inside a ring of ink.

## Colour

**Hue is the kind of development**, taken from the product's own `facet`. On the list it is the kind of the story's latest development.
Warm hues are what happened and its effects, cool hues are what is being done about it, violet and pink are who.
Each kind also has a word or an icon beside it. The bricks in the chart and the strip are the exception (finding 24).

Contrast worked out from the tokens. `ink` is for headlines, `ink-2` for small text. "Dim" is dark-theme glass for 2 to 4 outlets.

| Kind | Light | ink | ink-2 | Dark, lit | ink | ink-2 | Dark, dim | ink-2 |
|---|---|---|---|---|---|---|---|---|
| What happened | `#ff7a5e` | 6.8 | 5.5 | `#f96c50` | 6.8 | 6.3 | `#6c281b` | 7.4 |
| Impact | `#ffae52` | 9.4 | 7.6 | `#fca142` | 9.6 | 9.0 | `#603501` | 7.3 |
| Reactions | `#fbe149` | 13.0 | 10.3 | `#edd340` | 12.9 | 12.0 | `#583b00` | 7.1 |
| Response | `#73de86` | 10.0 | 7.9 | `#62cf77` | 9.8 | 9.1 | `#174d24` | 7.0 |
| Talks | `#64e3e5` | 10.7 | 8.4 | `#53d4d6` | 10.7 | 9.8 | `#034b4c` | 7.0 |
| Investigation | `#73b9fa` | 8.2 | 6.5 | `#60abef` | 7.9 | 7.4 | `#204464` | 7.1 |
| Politics | `#bc9df3` | 7.7 | 6.2 | `#b391ee` | 7.6 | 7.2 | `#473763` | 7.2 |
| People | `#f099cc` | 8.4 | 6.8 | `#e58ac1` | 8.1 | 7.6 | `#5c304a` | 7.3 |
| Explainer | `#e1ded1` | 12.6 | 10.0 | `#c1beb0` | 10.4 | 9.7 | `#43413a` | 7.1 |

| Role | Light | ratio | Dark | ratio |
|---|---|---|---|---|
| Ground | `#faf7ef` | | `#0e0e18` | |
| Text on the ground | near-black violet | 15.7 | warm white | 16.8 |
| Second text on the ground | grey violet | 7.6 | grey violet | 9.9 |
| Solid buttons, lowest | | 12.2 | | 14.6 |

**Strength is the number of outlets**, one scale everywhere: 1 outlet, 2 to 4, 5 to 14, 15 or more. In light that is 20, 46, 76 and 100 % colour over clear glass. In dark the first two steps are dim glass and the last two are lit.
Dim Reactions uses a more orange hue (82 instead of 99), because dimmed yellow turns olive.

Politics is violet on purpose, because it is no large Indian party's colour.

**Measured on the page, on the final code:** 1,074 pieces of text against the pixels behind them (6 views, 390 and 1440, both themes). **None is under AA.** The lowest is 4.8 in light and 4.7 in dark.
This is text at rest. Hover states were not in the measurement, and one of them fails (finding 1 below).

## Glass

- **Content glass (`.slab`)** is nearly opaque and carries no live blur, so lists stay smooth and text stays readable: a 158° gradient, a bright rim drawn in the border, denser colour in the lower edge, and coloured shadows that move with `--sun`.
- **Glass over a photo (`.photo` + `.lens`)** is a second copy of the photo, blurred 14 px and tinted 70 to 90 % with the story's hue. The photo seems to pass under the glass without a `backdrop-filter`.
- **Panes (`--pane`)** are clearer glass inside a slab. In dark, the panes for long reading are dark (`.night`).
- **Control glass (`.float`)** is the only live blur: `blur(22px) saturate(185%) brightness(1.05)`. The bars use it, so they pick up the colours scrolling beneath them.
- **Light on the glass (`--glint`)** comes up under the pointer and goes out under a press. **Edge light (`.rim`)** follows a mouse.
- **Fallback:** control glass turns solid with reduced transparency, higher contrast, or no `backdrop-filter`. Forced colours keeps outlines and drops the blurred photo.

## Two layouts

| | Phone | Desktop |
|---|---|---|
| Stories | overlapping stack of glass cards, floating bar under the thumb | mosaic where a tile's area is its rank by outlets; the key above it is both legend and filter |
| Story | newest day first, going down; the bar becomes Back, date and a small strip | columns of days, left to right, latest at the right; a strip of the whole story with a glass loupe |
| Report | draggable sheet, publisher button pinned at the bottom | a column that opens beside its own tile |

A tile has a fixed height and a headline can be in any script. `fit()` in `js/list.js` first drops the "Latest" line, then shortens the headline, until the tile fits.

## Motion

| Where | What | Time |
|---|---|---|
| List, first load | tiles light up in turn | 520 ms, 32 ms apart |
| Press | scale to .982, the light goes out, spring back | 90 ms down, 280 ms back |
| Hover | 4 px lift, light comes up, edge light follows | 180 to 350 ms |
| Scroll | photos drift under their glass | follows the scroll |
| List to story and back | the tile becomes the hero (View Transition), and returns to the same tile and scroll place | 460 ms spring |
| Kind filter | the others drain to clear glass, then the mosaic closes up | 190 ms, then the move |
| Strip | bricks grow, from the latest day backwards | 720 ms |
| Board | day columns slide in; on a phone days rise 26 px | 560 ms, 46 ms apart |
| Loupe | follows the finger, magnifies the day until its bricks fill the glass, settles on the nearest day with news | spring |
| Long jump along the strip | the page is there at once and the day slides in | 360 ms |
| Report on desktop | unfolds from its tile while later columns move aside | 460 / 440 ms, closes in 340 ms |
| Report on phone | sheet; drag it down, or pull down from the top of the text | 440 ms spring, faster out after a flick |
| Follow | ink fills left to right, the tick is drawn | 420 ms |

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

Chromium with GPU on this Mac, unless another browser is named. "Final" means run on the code as it stands. The rest ran earlier the same session, before the last edits to the list and the dark tokens.

| Check | Result |
|---|---|
| Sideways scroll at 360, 390, 768, 1024, 1280, 1366, 1440, 1920, list and long story (final) | 0 px everywhere, no page errors |
| Tile contents inside their glass, English, 390, 1280, 1440 (final; a forced huge headline makes the check fail, so it works) | 41 of 41 |
| The same in Hindi, Malayalam and Urdu | passed at 1024 and wider |
| Contrast at rest, both themes (final) | 1,074 texts, 0 under AA |
| Scrolling, list and long story at 390 and 1440, 195 frames each, light only | median 16.7 ms and p95 16.8 ms or better, at normal speed and with the CPU slowed 4 times; the worst was the long story at 390, slowed, with 2 late frames of 195 (33 ms) |
| Touch, synthetic: loupe, strip, sheet (small drag, long drag, flick, pull from the text), swipes | all pass; no target under 44 px on list and story |
| List → story → report → back → back, both sizes, with and without reduced motion | right address each time, same scroll place, 0 px drift |
| Keyboard: Tab, Enter, `j`, Esc, arrows, PageDown, Home, End, menu keys | all pass; focus stays inside the sheet and returns after closing |
| Reduced motion | nothing runs on the list |
| Solid fallback | right with reduced transparency and higher contrast; the last fix to it was not photographed again |
| Safari on iOS 27 (simulator), light | list, long story and an open report draw correctly; nothing was tapped or dragged there |

21st.dev `check`: 7 notes, all about hard-coded colours, all rejected (6 are mask stops, 1 is the white photo credit on its dark label). Only `css/list.css` went in whole; the other files went as excerpts.

Scripts for all of this are in `.context/tmp/t085-b/` (not committed): `contrast.mjs`, `final.mjs`, `foot.mjs`, `fps.mjs`, `touch.mjs`, `states.mjs`, `flow2.mjs`, `shoot.mjs`.

## Unfinished

From two independent critiques, plus what this session left. Nothing here is applied. "Tried" means the critic tested it in their own browser only.

**First, before anyone is shown the page**

1. **Desktop, selected report row under the mouse: near-white text on white.** `css/story.css`, line 84: use `.rep:not([aria-current=true]):hover`. The contrast and state checks missed it because neither combined selected with hover.
2. **The filter row reads as a spectrum band**, which the founder forbids: nine full-colour keys in rainbow order. Rest `.key button` at `--d:30%` (tried) and sort by count (not tried).
3. **Most tiles still look like plastic, not glass.** Only 5 of 41 show a photo on desktop, though all 41 stories have one. In `tile()`, put the blurred photo under every tile: 8 px blur, tint .62 / .74 / .92, keep the credit (tried, and it read as glass; 2 of 46 texts in light then fell under 4.5, the worst 4.29).
4. **Dark list: the first 19 tiles all have the same strength.** Set `depth()` in `core.js` to 25 / 10 / 3, and give dark `data-d="2"` light ink on `oklch(.455 calc(var(--C)*.78) var(--h))` (tried; 5.2 or better from tokens, not measured over photos).

**Motion**

5. Closing or switching a report on desktop: the reader vanishes in one frame and the clicked column jumps 90 to 510 px. In `openReport`, measure the columns before `old.remove()`; in `closeReport`, move every visible column and fade the reader out in 160 ms.
6. Phone sheet grabbed while it is still opening jumps 358 px, and the dark behind it ignores the finger. Start `pullStart` (`app.js`) from the live transform and tie the dark to the pull.
7. Desktop loupe: jumps 30 px when grabbed off-centre and 665 px on a click, and the board moves a whole day (352 px) at a time. Keep the grab offset, ease clicks over 220 ms, and move the board smoothly between days. Its black hover outline also hides the glass rim.
8. List ↔ story: headlines show double and the glass turns see-through on the way. Give the old and new page equal times in `reader.css`, and keep the old slab opaque under the new one. Pressing Back mid-way snaps, so shorten the move to .32 s.
9. Kind chips on a desktop story blank the board, then take 942 ms to bring it back. Drop `.enter` in `setKind` and fade in 160 ms.
10. The phone sheet overshoots and shows a 12 px gap under itself. Make the reader 80 px taller than the sheet.
11. Follow: its label cannot be read for about 40 ms and the button grows 24 px. Fill in .2 s and reserve the width of "Following".
12. `.dev.seen` removes the glass shadows for 1.1 s. Animate `outline` instead.

**Layout and content**

13. The pieces carry no counts, and a tile's own kind can be missing: the G20 tile is coloured Impact and has no Impact pane. From 900 to 1420 px a fourth pane is hidden. In `pieces()`, print the counts, sort by share, always include the latest kind, and say "+n" for the rest.
14. The wordmark is missing from the desktop story bar.
15. Long story at 1440 × 900: the first headline starts at about 880 px. Make the strip 96 px and the hero 240 px.
16. Headlines are cut on 7 tiles at 1440 and 14 at 1280, often with room to spare. Allow 4 lines when there is no "Latest" line.
17. Phone story: headlines and labels show through the sticky day label. Remove the `sticky` (the bar already shows the date) or make it solid.
18. Desktop, empty Following and no search results: the button falls outside its card (`.none{grid-row:span 2}`).
19. Language menu: 3 of 13 languages are hidden with nothing to show that it scrolls.
20. With a filter or search on, the heading still says "41 stories".
21. A card with one report prints the same time twice.
22. Some photo crops lose their subject (a table lamp, when Impact is filtered).
23. The pinned publisher button was made smaller for long names, but not looked at with one.
24. Bricks in the lead tile's chart and in the strip tell kinds apart by colour alone. On a story, the kind filter picks one kind out; the lead tile has no such help.

Good as they are, say the critics: the lead tile, dim dark glass, the report column and sheet, the Indian scripts, the loupe's magnification, the bar's tint, the sheet's spring-back, the focus ring.

**Not checked by anyone**

- A real phone, Firefox, a screen reader, and tapping or dragging in Safari.
- Transitions in dark, at widths other than 390 and 1440, story back to list on a phone, the theme switch, and "Show all".
- Scrolling in dark, or over photos under every tile (finding 3 would add 36 blurred photos, so measure again).

## Next

Apply 1 to 4, measure contrast again with hover included, and measure scrolling again. Then 5 to 12, watched at quarter speed, then 13 to 24. After that, a real phone.
