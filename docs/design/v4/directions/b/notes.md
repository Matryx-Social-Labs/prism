# Direction B · Daylight spectrum

State on 2026-12-22: clickable from the list to a story to a report and back, on phone and desktop, in both themes.
**Not ready to show yet.** The last edit round left three faults, the first of them on the opening desktop screen. They are listed first under "Unfinished", each with its cause.
The design skills and the independent critique have not been run.

## Open it

Base: http://127.0.0.1:8921/docs/design/v4/directions/b/ (put `?theme=light` or `?theme=dark` before the `#` to force a theme)

- Stories: `#/`, and `#/following`
- Long story (878 developments): `#/s/russia-ukraine-war-39b035`
- Short story (2 developments), led by a Malayalam headline: `#/s/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67`
- An open report: `#/s/russia-ukraine-war-39b035/f251d074/0`

## The idea

Every story is a piece of coloured glass lying on a bright table in daylight.
The hue says what kind of thing just happened, and the depth of the colour says how many outlets reported it, so the page can be read from across a room.
Opening a piece of glass goes into it: the tile becomes the story, the story becomes days in order, and a report unfolds out of the day it belongs to.

## Colour

**Hue is the kind of development**, taken from the product's own `facet`. On the list it is the kind of the story's latest development.
Warm hues are what happened and its effects, cool hues are what is being done about it, violet and pink are who.
Colour never works alone: each one has a word, an icon and a printed count beside it.

Contrast below is worked out from the tokens at full depth, the hardest case. `ink` is for headlines, `ink-2` for small text.

| Kind | Light | ink | ink-2 | Dark | ink | ink-2 |
|---|---|---|---|---|---|---|
| What happened | `#ff8474` | 7.3 | 5.6 | `#9e2d23` | 6.7 | 5.2 |
| Impact | `#ffae52` | 9.4 | 7.2 | `#9a5800` | 5.1 | **4.0** |
| Reactions | `#fbe149` | 13.0 | 9.8 | `#7c6c00` | 4.8 | **3.8** |
| Response | `#73de86` | 10.0 | 7.4 | `#226632` | 6.4 | 5.1 |
| Talks | `#64e3e5` | 10.7 | 8.0 | `#00686a` | 6.1 | 4.8 |
| Investigation | `#73b9fa` | 8.2 | 6.1 | `#115b94` | 6.6 | 5.1 |
| Politics | `#bc9df3` | 7.7 | 5.9 | `#654297` | 6.9 | 5.4 |
| People | `#ff99c4` | 8.8 | 6.8 | `#913360` | 6.7 | 5.2 |
| Explainer | `#e1ded1` | 12.6 | 9.6 | `#4a483e` | 8.4 | 6.6 |

Bold = under 4.5:1. Solid buttons are 12.2 or better in both themes.

| Role | Light | ratio | Dark | ratio |
|---|---|---|---|---|
| Ground | `#f8f7f2` | | `#12121a` | |
| Text on the ground | near-black violet | 15.6 | warm white | 16.3 |
| Second text on the ground | grey violet | 7.6 | grey violet | 9.6 |

**Depth is the number of outlets**, one scale everywhere: 1 outlet 20 % colour, 2 to 4 46 %, 5 to 14 76 %, 15 or more 100 %. The rest of the mix is clear glass.

Politics is violet on purpose, because it is no large Indian party's colour.

**Measured on the page.** 1,114 pieces of text were checked against the pixels behind them (6 views, 390 and 1440, both themes); 34 came out under AA, 29 of them different places.
Eight of the 29 are not faults: four are a bar title that is hidden until you scroll, and four are large figures partly behind the floating phone bar.
Three are real in light and the other 18 are in dark. See "Unfinished".

## Glass

- **Content glass (`.slab`)** is nearly opaque and carries no live blur, so lists stay smooth and text stays readable. It is a 168° gradient from lighter to full to deeper colour, two soft white glints, a bright line on the top edge, denser colour at the edges, and a coloured shadow cast on the table.
- **Glass over a photo (`.photo` + `.lens`)** is a second copy of the photo, blurred 14 px, lifted and tinted 62 to 88 % with the story's hue. The photo seems to pass under the glass without a `backdrop-filter`.
- **Control glass (`.float`)** is the only live blur: `blur(22px) saturate(185%) brightness(1.05)`. It is used by the bars, so they pick up the colours scrolling beneath them.
- **Edge light (`.rim`)** follows the pointer, on fine pointers only.
- **Fallback:** the control glass turns solid with reduced transparency, higher contrast, or no `backdrop-filter`.

## Two layouts

| | Phone | Desktop |
|---|---|---|
| Stories | overlapping stack of glass cards, floating bar under the thumb | mosaic where a tile's area is its rank by outlets; the key above it is both legend and filter |
| Story | newest day first, going down; the bar becomes Back, date and a small strip | columns of days, left to right, latest at the right; a strip of the whole story with a glass loupe |
| Report | draggable sheet, publisher button pinned at the bottom | a column that opens beside its own tile |

## Motion

| Where | What | Time |
|---|---|---|
| List, first load | tiles light up in turn | 520 ms, 32 ms apart |
| Press | scale to .982, spring back | 90 ms down, 280 ms back |
| Hover | 4 px lift, edge light follows | |
| List to story and back | the tile becomes the hero (View Transition), and returns to the same tile and scroll place | 460 ms spring |
| Kind filter | the others drain to clear glass, then the mosaic closes up | 190 ms, then the move |
| Strip | bricks grow, from the latest day backwards | 720 ms |
| Board | day columns slide in; on a phone days rise 26 px | 560 ms, 46 ms apart |
| Loupe | follows the finger 1:1, settles on the nearest day with news | spring |
| Report on desktop | unfolds from its tile while later columns move aside | 460 / 440 ms, closes in 340 ms |
| Report on phone | sheet; drag 1:1, dismissed past 28 % or a flick | 440 ms spring |
| Follow | ink fills left to right, the tick is drawn | 420 ms |

Reduced motion: everything is instant, and page changes are a 120 ms fade.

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

Chromium with GPU, on this machine:

- List → story → report → back → back, on phone and desktop, with and without reduced motion. Every address was right, the publisher link pointed at the right site, and the list returned to the same scroll place (900 → 900).
- Kind filter (41 → 6 → 41), search, Follow and the Following page.
- Strip by keyboard (arrow, Home). Tab reaches the bar, the key and the tiles, and Enter opens a story.
- No sideways scroll at 360, 390, 768, 1024, 1440 and 1920. **1280 fails, see below.**
- Scrolling the list by script held 16.7 ms a frame at phone and desktop size. This Mac is fast, so it says little about a cheap phone.
- No page or console errors in any screenshot.

## Unfinished

Left by the last edit round. Fix these before anyone is shown the page:

1. **Desktop list: the outlet count falls out of the glass** on the lead tile (by 16 px), the tall tile (29 px) and one ordinary tile (7 px); with Impact filtered even the chart falls out. The new chart (`shape()` in `js/list.js`, `.shape` in `css/list.css`) needs more height than the tiles have. Quick undo: `.shape{display:none}` above 900 px. Better: show it only in the lead tile, make that glass start higher than 40 %, and drop the chart when the headline takes three lines.
2. **1280 px: the list is 1379 px wide** and scrolls sideways. The key row (`.key button`, `min-width:max-content`) does not fit; let it wrap or tighten below 1400 px.
3. **Dark Impact and Reactions fail contrast** for small text (4.0 and 3.8), because I brightened both. Going back to `.490/.110` and `.500/.098` in `css/tokens.css` gives 4.6 and 4.3, so Reactions also needs lighter small text.

Contrast, smaller:

4. Light: "13 languages" drops to 2.4 and "outlets" to 3.9 at their worst points, on the two tiles where that line falls out of the glass (fault 1). The lead tile's time is 4.3 on the phone, over the photo.
5. Dark: Talks is 4.3 in places.

Seen in the frames:

6. Desktop with a report open: the outline of the tile it came from is cut off at the sides, and the glass bridge between the two reads as a loose yellow square.
7. Desktop: after closing a report with Back, the story sat 103 px away from where it was. With reduced motion it was exact, so the scroll animation is the suspect.
8. Hindi and Malayalam headlines are set too tight on the lead tile, and marks touch the line below.
9. Some photo crops lose their subject: a table lamp instead of the people, when Impact is filtered.
10. Phone: a long publisher name wraps to two lines in the pinned button.
11. The board's shadows are cut off at the column edge. In dark, Impact and Reactions still look brown and olive.

Not done at all:

- The design skills (`design-taste-frontend`, `emil-design-eng`, `apple-design`, `impeccable`, `liquid-glass-design`, `unslop`), 21st.dev `check`, and an independent critique.
- Safari and Firefox, a real phone, and dragging the sheet or the loupe by touch.
- Watching the transitions in motion: their end states were checked, not how they feel.
- `j`, `k` and Esc with a report open, and a screen reader.
- Dark screenshots since the last edit round.

## Next

Fix 1 to 3, retake 390 and 1440 in both themes, run the skills and the critique, then watch every transition at quarter speed and on a phone.
