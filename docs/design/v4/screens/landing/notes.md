# The landing page in the chosen look (T-083-d)

Three compositions, working HTML. Open `index.html` here: it links every page and form. Add `?theme=light|dark`. Second session, 22 December 2026.

| Page | What it is |
|---|---|
| `headlines.html` | 1, with the outlet's photographs |
| `headlines-no-photo.html` | 1, the same story with the photographs withheld |
| `headlines-next.html` | 1, the rule's second story: a trade deal, no person, no photograph |
| `headlines-no-fit.html` | 1 on a day when no story fits the rule |
| `languages.html` | 2, no photograph in it |
| `weeks.html` | 3, no photograph in it |

## What the page is for
Someone who has never seen Prism should see, on one screen, that it keeps a story as its reports in the order they came out. The product working on a real story is the argument.

| Who arrives | What they know | What they should do next |
|---|---|---|
| From a shared link, having tapped the wordmark | One story, not what Prism is | Read today's stories |
| From search, for the name or for "news in Hindi" and the like | A name, or a need | Choose a language, or read today's stories |
| From a recommendation | "It keeps the whole story" | Try the first screen, then open that story in full |

One main action, one label everywhere: **Read today's stories**. Nothing about paying.

## The three arguments
1. **The headline changed** (`headlines`). One outlet's headline on a Thursday and on the Sunday after, and the 52 reports between them. The two panes start together and part, and the reports fall in at the pace they came out. Drag or arrow through them.
2. **Everyone was reporting it** (`languages`). One Monday, ten languages. A clock runs through the morning and each language lights at the minute of its first report. On a phone the ten panes are one deck.
3. **It had been coming** (`weeks`). Twelve weeks of the RBI rate story, a column a day, a sheet a report. The promise stands in the quiet weeks between two loud days. "4 December only" takes away everything but one day. On a phone time runs down the left edge.

**My recommendation: 1.** It is understood without a caption, it is the only one that shows why order matters, and its rule finds a story most often. 3 is the most Prism-like and the lightest, but few stories fit it. 2 proves breadth more than following over days.

## Which story is shown: the rule
The code is `choose.mjs`; nothing on these pages is picked by hand. Politics is left out of all three.

1. **The headline changed.** One outlet, two days 3 to 6 days apart. On each day its English report is of the development most outlets carried that day (three or more). The developments differ, the two headlines share at least two uncommon words, at least 20 reports lie in the window, and at least one came out between. First is the pair whose quieter day had the most outlets, then the one with the most reports between.
   The report shown at rest led the last day before the second headline.
2. **Everyone was reporting it.** The day on which the most outlets reported one story, among days with at least 20 outlets and 8 languages.
3. **It had been coming.** A story of at least 60 days and 100 reports, with two loud days at least 40 days apart, each at least three times the loudest day in the weeks between.

**When no story fits 1:** the most widely reported story with reports on at least three of its last six days, from the first of those days to the latest. The sentence then says "so you can see how it got from Thursday to Tuesday" and does not claim that a headline changed. 2 and 3 have no such form yet. On a day without a story for them, show 1.

**The photograph:** the page shows photographs only when both reports have one and they are switched on; if either fails to load, both panes turn to the form without. Layout, argument and order stay the same.

On the 28 stories saved for the prototype:

| Rule | Stories that fit | First |
|---|---|---|
| 1 | 4 | Vinesh Phogat and the WFI: The Times of India, 10 to 13 December; 52 reports, 21 outlets, 8 languages |
| 2 | 3 | The Microsoft outage, 14 December: 140 reports, 28 outlets, 10 languages |
| 3 | 1 | The RBI repo rate: 68 reports on 7 October, 61 on 4 December |

The second for 1 is the India and Canada trade deal: The Economic Times, 9 to 14 December, 130 reports, 22 outlets, 7 languages.

**Fields used** (public API): from `/api/v1/trending` and `/trending/{slug}`, `sector`, `label`, `counts`, `developments[].id`, `first`, `latest`; the rest of a story's developments from `/trending/{slug}/developments`; from `/api/v1/events/{id}`, `sources[]` with `publisher`, `title`, `url`, `published_at`, `language`, `image_url`; from `/api/v1/sources`, `outlets` and `feeds[].language`.

**Fields that do not exist:**
- A story's number of reports, and its reports per day. Both have to be added up from every development's sources.
- A mark that a story is about deaths or a disaster. This matters: one of the three stories that fit rule 2 is an earthquake.
- A mark that a headline is an allegation, or is about a politician in a story filed elsewhere.
- A mark that an outlet's headline on a story changed. The rule infers it.
- Whether a story's main name is a person. Only an event's `entities[]` have a type.

Until those exist, the rule proposes and a person confirms.

## What each pass changed
- **`marketing-skills:cro`**: the button now comes before the evidence on phones and used to end 775 px down; it ends at 286 on `headlines`, 312 on `languages`, 528 on `weeks` (390 wide). "Free to read, without an account" stands beside it. One main action and one quiet link. Pages are about a third shorter.
- **`unslop:unslop`**: the label above every heading is gone, and the grid of identical language cards; section headers no longer all share one shape. Only the report that led a day is on glass, the others are plain lines. Spacing is on a 4 px grid.
- **`emil-design-eng`**: first-screen motion is shorter (about 2.3 s and 2.8 s; `languages` was 3.6 s). A switch that animated its width does not. Only the first finger or pointer scrubs.
- **`apple-design`**: light sits behind glass and not behind words. The solid-glass setting works here, and follows the system's reduced-transparency setting.
- **`impeccable`**: its detector and its floor of rules, by me. The detector found the animated width. It also listed many contrast faults that rendered pixels do not show; it cannot resolve the glass's ink. Its separate two-reviewer critique was **not** run.
- **`ecc:liquid-glass-design`**: written for iOS, so only its principles apply: no glass inside glass, one pane for the chart, a solid form for everything.
- **21st.dev `check`**: **not run.**

## The logo
The product's own lockup (`web/public/brand/readprism-lockup-on-{dark,light}.svg`), untouched, is at the top left and in the footer of every page here: the on-dark file over dark, the on-light file over light. It links to the top of the page and is named "readPrism.news". The mark is 24 px high on phones, 28 on tablets, 32 on a desktop; the product's bar uses 26. The target is at least 44 px high. The box keeps the full address's width, so "Prism News" can take its place later without the header moving. The mark's band is the only place on the page with the full spread of colour.

## The light
Measured against `tokens.css` (sha1 `fca989e1`) and `glass.css` (`4094fb29`) as they stood at 15:14 and again at 15:30 UTC, 22 December 2026.

The first session darkened the room's light by night so that words could stand on it, and gave Business a value of its own. Both are gone: the light is now the system's own colour, untouched. Instead it is placed low, behind the glass, so words on the first screen stand on the ground beside it. Sections further down lay a 56% ground over it at night. If the palette moves again, nothing here has a fixed colour to correct.

## What is mine and not the system's
Linked, not copied: `tokens.css`, `glass.css`. No new colour tokens.
- `--low`, `--climb`, `--ss` place the light and set its size.
- The chart's sheets are all one size, so a taller column is always more reports.
- Fonts are cut to the words used (`fonts.py`, OFL). The promise's own letters are inside the page, so the headline waits for no font.

Rebuild: `node build.mjs`, then `fonts.py` if words changed, then `build.mjs` again. The build counts every figure and stops if reports, outlets or languages disagree with `index.json`.

## Data
- Stories: `../../directions/a/data/`. 40 outlets and 13 languages: public API, read 22 December 2026, saved in `data/sources.json`. "No corrections listed": the live corrections page, same day.
- Left out because nobody has the figure: readers, reach, time saved.

## References and what each gave
- Typesense hero: a count beside the live result it counts. Auth0 figures: a "how counted" line under a number.
- Prisma before and after, Ploy comparison, Granola: one real object shown twice, changed (1).
- A timeline scrubber and stacked activity bars on 21st.dev: the hand moves through time, one mark per item (1 and 3).
- Fi day bands, SCMP, ElevenLabs on Mobbin: days as bands, scripts as the picture (2 and 3).
- Particle: a report count is the fastest "many sources" signal. Linear: on a phone, crop the product at a readable size. Kagi News: text paints first.
- Google News Full Coverage, as seen that day: a flat list, not in time order, no count. That is the gap the page shows.
- No code copied from 21st.dev, no Mobbin image here. Full research: `.context/tmp/t083d/research-{21st,mobbin,live}.md` (not in the repository).

## Measured
Chromium on one Mac, 22 December 2026. "Final" means after the last edit, the logo.

- **Widths, final**: 320, 360, 375, 390, 768, 1024, 1440 and 1920, both themes, all six pages: 96 frames, no sideways scroll, nothing past the edge, no console error. Overlapping text was looked for by script and by eye. `weeks` ran off a 320 px screen until this check compared against the real screen width; fixed.
- **Short phones, final**: the promise and the main button are both in view without scrolling at 390x844, 375x667, 360x640 and 320x568 on every page. The lowest the button ends is 548 px on a 640 px screen (`weeks`).
- **Logo, final**: 96 placements (six pages, top and footer, four widths, both themes). The quiet letters against the pixels behind them: lowest 4.87.
- **Text contrast, from rendered pixels**, **final** for `headlines`, `languages` and `weeks`, at 390 and 1440, both themes, at rest and under hover, press and focus: 7,218 lines, none under 4.5. Lowest 4.59 (`headlines`, dark, desktop). The three other forms of `headlines` were measured the same way before the logo, except that `headlines-no-fit` was measured at rest only: none under 4.5.
- **Behaviour, final**: 66 checks pass: pointer, touch and keys on all three; Follow kept after a reload; theme switch; every Tab stop on screen with a ring; phone targets 44 px; nothing running or hidden under reduced motion; first screens whole without JavaScript.
- **Solid glass, motion on, no JavaScript**: first screens looked at, at 390 and 1440, before the logo. Solid glass was hiding the photographs on phones; fixed and looked at again.
- **Photographs refused by the network**: both panes turn to the form without, at 390 and 1440.
- **Real Safari**, first screens on a desktop, before the logo: the layout holds on all three. Kannada and Telugu words had holes, because Safari builds some vowel signs from parts that the cut fonts lacked. Fixed in `fonts.py` and seen whole in Safari.
- **Weight, final**, 390 wide, uncompressed local server: `headlines` 505 KB, without photographs 498, `languages` 552, `weeks` 289. The logo is 27 of each. Layout shift 0.008 or less.
- **First paint: not measured.** The runs (1.6 Mbps, 150 ms, processor slowed six times) were taken while other work kept the Mac's load above 20, so they are thrown out. Run `perf.mjs` when the load is under 12.

## Open
- Not run: first paint on a quiet machine; 21st.dev `check`; `impeccable`'s two-reviewer critique; an outside critique.
- Not looked at: a real phone, Safari on a phone, Firefox, a screen reader. Safari below the first screen, and Safari with the logo.
- On `headlines` with photographs, the second pane ends 38 px below the edge of a 844 px phone: the credit takes a second line there. The promise, the button and both headlines are above it.
- `languages` on a phone cuts some first headlines at three lines, with an ellipsis.
- Fonts for the Indian scripts are most of the weight (Urdu 99 KB, Devanagari 87 KB). They block nothing.
- Rules 2 and 3 have no form for a day without a story.
- Follow points at screens that are not live yet (T-050). Links into the app go to `../../directions/a/` and move when the prototype does.
- `/` and `/about` are different pages today; this page is meant for both.
- For T-099: the sports light near noon looks olive at night; and the logo's letters are a serif beside the page's sans.
