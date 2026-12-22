# The landing page in the chosen look (T-083-d)

Three compositions, working HTML. Open `index.html` here, or `headlines.html`, `languages.html`, `weeks.html` (`?theme=light|dark`). Written 22 December 2026.

## What the page is for
Someone who has never seen Prism should see, on one screen, that it keeps a story as its reports in the order they were made. The product working on a real story is the argument; the words only name what is on the screen.

| Who arrives | What they know | What they should do next |
|---|---|---|
| From a shared link, having tapped the wordmark | One story, not what Prism is | Read today's stories |
| From search, for the name or for "news in Hindi" and the like | A name, or a need | Choose a language, or read today's stories |
| From a recommendation | "It keeps the whole story" | Try the thing on the first screen, then open that story in full |

One main action, one label everywhere: **Read today's stories**. Nothing about paying.

## The three arguments
1. **The headline changed** (`headlines.html`, Sports). One newspaper on Thursday and on Tuesday, saying nearly opposite things. The two panes start together, part, and the 66 reports between fall into place at the pace they came out. Drag or arrow through them; the report under the hand is shown, and the room's light moves to its hour.
2. **Everyone was reporting it** (`languages.html`, Tech). One Monday, ten languages. A clock runs from 1:57 am to 12:07 pm and each language lights at the minute of its first report. Drag the clock back and the panes go dark again. On a phone the ten panes are one deck.
3. **It had been coming** (`weeks.html`, Business). Twelve weeks of the RBI rate story, a column a day, a sheet a report. The promise stands in the quiet weeks between the two rises. "4 December only" takes away everything but one day. On a phone time runs down the left edge.

**My recommendation: 1.** It is understood without reading a caption, and it is the only one that shows why order matters. 3 is the most Prism-like and the lightest, and has no photographs to clear. 2 says the most about India but proves breadth more than following over days.

After the first screen each page answers what its argument leaves open: the days themselves, languages, Follow, who answers for it, three stories to start with.

## Data
- Stories come from `../../directions/a/data/`. `build.mjs` counts every figure on the page and stops if reports, outlets or languages disagree with `index.json`.
- 40 outlets and 13 languages: public API, read 22 December 2026, saved in `data/sources.json`. "No corrections listed": the live corrections page, same day.
- 1: 66 reports, 21 outlets, 8 languages, 10 to 15 December. 2: 150 reports, 28 outlets, 10 languages; 140 of them on Monday 14 December. 3: 314 reports, 27 outlets, 9 languages, 81 days.
- Left out because nobody has the figure: readers, reach, time saved.
- No politics story and no story about deaths invites a stranger. "Start with one of these" is the most widely reported story of three other subjects.

## References and what each gave
- Typesense hero: a count beside the live result it counts. Auth0 figures: a "how counted" line under a number.
- Prisma before and after, Ploy comparison, Granola: one real object shown twice, changed (composition 1).
- A timeline scrubber and stacked activity bars on 21st.dev: the hand moves through time, one mark per item (1 and 3).
- Fi day bands, SCMP, ElevenLabs on Mobbin: days as bands, scripts as the picture (2 and 3).
- Particle: a report count on the card is the fastest "many sources" signal. Linear: on a phone, crop the product at a readable size. Kagi News: text paints first.
- Google News Full Coverage, as seen that day: a flat list, not in time order, no count. That is the gap the page shows.
- Avoided: centred headline over a cut-off dashboard, a gradient word, a row of huge figures, a glowing closing box, a small-caps label over every section.
- Full research: `.context/tmp/t083d/research-{21st,mobbin,live}.md` (not in the repository). No code copied from 21st.dev; both of the day's copies are unused. Two sites refused the reader and were not retried.

## What is mine and not the system's
Linked: `tokens.css`, `glass.css`. No new colour tokens. In `css/base.css`:
- **The room's light is deeper by night.** Here words stand on the room, not on glass; with the prototype's light they measured 2.3 to 4.4. The hue is held to the subject's. Business has its own fixed value and must be looked at again if the palette ruling moves gold.
- Reading sections lay a half-clear ground over the room by night.
- `--sx --sy --ss` place the sun; `--sun-l` caps its lightness.
- Fonts are cut to the words used (`fonts.py`, OFL). The promise's own letters (2 KB) are inside the page, so the headline waits for no font.

Rebuild: `node build.mjs`, then `fonts.py` if words changed, then `build.mjs` again.

## Measured
After the last edit, Chromium on one Mac:
- **Contrast at rest**, from rendered pixels, every screen, both widths and themes: 5,992 lines, none under 4.5. Lowest 4.63 (gold, dark, phone).
- **Behaviour**: 66 checks pass: pointer, touch and keys on all three; Follow kept after a reload; theme switch; every Tab stop on screen with a ring; phone targets 44 px; nothing running or hidden under reduced motion; first screens whole without JavaScript; no console errors.
- **Speed**, 390 wide, 1.6 Mbps, 150 ms, CPU 4x, middle of three runs, uncompressed local server:

| Page | First paint | Largest paint (the promise) | Layout shift | Weight | Requests |
|---|---|---|---|---|---|
| headlines | 1.3 s | 1.3 s | 0.000 | 479 KB | 23 |
| languages | 1.2 s | 1.2 s | 0.009 | 517 KB | 20 |
| weeks | 1.0 s | 1.0 s | 0.000 | 255 KB | 14 |

An earlier set the same evening gave 1.1, 1.1 and 0.9 s. On the same throttle, one run each: Kagi 0.6 s, Inshorts 1.5, Google News 2.2.

Before the last four edits (a day label made stronger, a plural, a start position, a switch's first slide; no control's colour changed):
- **Contrast in hover, press and focus**, every kind of control: 1,908 lines, none under 4.5. Lowest 4.63.

## Known faults
- On `headlines`, the main button ends 775 px down a phone (`languages` 731, `weeks` 547). A short phone shows both headlines but not the button.
- Fonts for the Indian scripts are most of the weight (Urdu 99 KB, Devanagari 87 KB). They block nothing. Using the phone's own script fonts would save about 300 KB.
- `languages` on a phone cuts some first headlines at three lines, with an ellipsis.
- The Hindi list on `languages` holds two near-identical reports from one outlet at 4:51 am. Both are in the data.
- In `weeks`, sheets for lightly reported days are faint on the light theme. Each day's count is printed when it is chosen.

## Needs a decision or another task
- **Photographs and a named athlete** carry 1. The photographs load from the publisher; rights for a landing page are not settled, and neither is using one person's dispute to introduce Prism.
- **Which story is shown** needs a rule in production: for 1, one outlet with two reports days apart that disagree; for 3, a story over a month with two peaks. A person should approve it.
- Follow points at screens that are not live yet (T-050).
- `/` and `/about` are different pages today; this page is meant for both.
- Links to the app go to `../../directions/a/` and move when the prototype does.

## Next
Not done in this session, which stopped after its context was compacted:
1. `marketing-skills:cro` pass and `unslop:unslop` on the words.
2. `emil-design-eng`, `apple-design`, `impeccable`, `ecc:liquid-glass-design` passes.
3. 21st.dev `check` on the CSS and HTML.
4. A real phone, Safari and Firefox; widths between 390 and 1440, and 320; the solid-glass setting; a screen reader.
5. An outside critique. The faults found so far are the author's own.
