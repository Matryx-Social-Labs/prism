# The landing page in the chosen look (T-083-d)

Third session, 22 December 2026. The three earlier pages are withdrawn and removed; git has them at `592692a1`. Each was a first screen about one story. This starts again from what the page must contain, and follows the advisor's ruling of the same day.

**What is here:** `scope.html`, one phone-width page with all eight sections in order, their real words and real data. It is for reading the scope. It is not one of the three designs, and no staging was attempted. Open `index.html`, or `scope.html` with `?theme=light` or `?notes=off`.

## The page, section by section

**Eight sections, with a header above and a footer below.** The first proposal had twelve. The 23 live landing and about pages read for this have a median of nine, counting header and footer.

The page shows the product at three sizes: a day, one story in it, and a story over many days. Then it shows your language, why to believe it, and the way in.

| # | Section | What it says | The real product on screen | Data behind it | How it differs from the one before |
|---|---|---|---|---|---|
| 1 | **Today** (first screen) | Follow the story, not the headlines. Prism reads 40 Indian news outlets in 13 languages and shows each story once, with every outlet that reported it. | The day's list, most reported first. Each row has its count of outlets. Tap a row to open it. A small control changes the headlines to Hindi or Kannada | Monday 14 December: 441 stories from two outlets or more | It opens the page: rows, in several colours |
| 2 | **One story, every outlet** | Open a story and every outlet that reported it is there. | The story's page: the count, all the reports with links to their outlets, one quote in its exact words | November's inflation figure: 15 outlets, 6 languages, 18 reports. Gold | From a list of many to one thing, opened |
| 3 | **A story that runs for days** | The story is kept, so day one is still there on day eighty. | One long story as its days, a column a day. One outlet's first headline and its latest. A switch: "One day only" or "The whole story" | The 2027 IPL auction: 84 days, 21 outlets, 9 languages, 240 reports. Green | Time runs sideways. Nothing else on the page does that |
| 4 | **In your language** | Prism reads outlets in 13 languages. Read a story in yours. | One story's reports, one language at a time, each outlet's own headline in its own script | The WhatsApp and Instagram outage: 16 outlets, 10 languages, 22 reports. Blue | Large type in many scripts is the picture |
| 5 | **Why you can believe it** | Exact words or nothing. | A plain table. Each rule stands beside the real thing: a quote and its report, a headline marked as Prism's own, the corrections page, the list of outlets, who is responsible | All real. The corrections page lists none today, and the row says so | No glass, no colour. The quietest section, on purpose |
| 6 | **Ask about a story** | A question is answered from the reports, and the answer names them. | One question that was really asked, with its answer | **Held back:** its screen is not yet drawn in the new look | Marked text beside numbered reports |
| 7 | **Questions** | Six short answers. | Words only | What does it cost? Who writes it? Where do the reports come from? Does it replace the outlets? Which languages? Is there an app? | A list that opens |
| 8 | **Start here** | Read the day's news. | The main button, then the ways in: a language, a state, a subject, a date | The live site's own pages and counts. Search joins when its screen exists | A directory |

**What was merged, cut or held back**
- **First screen and Today are one section.** They showed the same screen twice.
- **"What is free" is a line, not a section.** It has nothing to show. It stands under the main button and is the first answer in Questions.
- **"Find" became the ways in, in section 8.** Alone it proves little.
- **Readings for work move into section 6** and wait with it.
- **Seven sections can be designed now.** A section goes live only when the screen it shows is live. Until then it is absent, never "coming soon".
- **Follow, the daily notification, prices and Plus do not appear.** The first two are not built and checkout is closed.

**One main action:** the button to the day's news. It is in section 1, in section 8, and in the header once the first has scrolled away.

**Before this page can go live**
1. **The live service has collected no news since 15 December.** The page shows Monday 14 December, the last whole day, prints that date and does not call it today.
2. **One outlet's hours are wrong in the data.** Its reports show a date and no hour, and the page never says who reported first.

### What the research says about these eight

Read on 22 December 2026: 23 live landing and about pages, 10 pages pieced together from Mobbin (desktop only), and section searches on 21st.dev. Section counts come from page markup and are within about one.

- **Agrees:** the news itself belongs in the first screen, not in a section below it. No page gives "what is free" its own section. Pages without testimonials show real items, explain their method and name who is behind it, which is sections 1 and 5. A page can show its whole breadth by following one thing through time, or by giving each job its own section. Neither needs a grid of features.
- **Differs, 1:** pages on Mobbin that show one item and its history usually do it in one section. Sections 2 and 3 are two here. The ruling stands, because they show two different stories and two different shapes. If the page feels long, this is the first pair to join.
- **Differs, 2:** eight sections with a header and a footer make ten, one more than the median of nine. While section 6 waits, the page has nine.
- **Thin evidence:** only 6 of the 23 pages had questions on them, and none was a news page. What a stranger asks most there is whether it works on their device, what it is, and what it costs. All three are answered in section 7 or above it.

## How each section stands today

| # | On the page now | Still to come |
|---|---|---|
| 1 | Five real rows. The headlines change to Hindi or Kannada. A row opens that story in the Today prototype | Its final form is the Today that is chosen. `TODAY` in `build.mjs` is the one line to change |
| 2 | The story, its counts, its 15 outlets, one exact quote, and all 18 reports behind a button | Its final form is the story's page that goes with that Today |
| 3 | **Working.** A column a day; drag, tap or use the arrow keys. `One day only` and `The whole story` | Its staging |
| 4 | **Working.** Ten languages, one at a time. It opens in the browser's language if an outlet reported the story in it, else English | Its staging |
| 5 | **Working.** Five rules, each beside the real thing | Its staging |
| 6 | A dashed note and its words | Its screen in the new look, then one question that was really asked |
| 7 | Six questions that open | Nothing |
| 8 | The button, subjects, states, dates, languages | Search, when its screen exists |

**The faults the critic found in the parts kept here, and what was done**

| Fault | Now |
|---|---|
| The second headline came too late on a phone | Both headlines stand together, above the chart |
| Headlines were cut short, and marks under letters were cut | No line limit anywhere on the page |
| One article was counted twice | Dropped in the build |
| The chart followed the mouse from anywhere | It answers only a press on the columns |
| `One day only` faded words until they could not be read | The two headlines leave and one sentence says how many reports are left out |
| The switch moved the page | The space is held, for all 84 days as well |
| Bright, middle and dark bars were a code nobody was told | Every bar is drawn alike; height is the only thing it says |
| On a phone the chart stood at the left edge and blocked scrolling | It runs sideways, and an upward swipe scrolls the page |
| The story was not named | Named, with `Prism's headline` or the outlet's name under it |

## How the three designs will differ

The words, the data, the eight sections and their order are the same in all three. The idea that organises the page is not.

| | A. The product, unrolled | B. One day, followed down | C. The whole product on the first screen |
|---|---|---|---|
| Idea | Each section is the real screen at full width, one under another | The first screen's list opens on one story, and that one pane goes down the page: the story, its days, its languages, a question about it | The promise over a set of the product's views; each opens to its full section below |
| First screen | Today's rows, edge to edge | Today's rows, with one about to open | A deck to swipe on a phone; a board of all the views on a desktop |
| Motion | Each view prints in as it arrives | One pane that changes shape between sections | The deck's snap |
| Colour | The room takes each section's subject colour | Many colours first, then one story's colour to the end | Every subject colour at once, on the first screen |
| Desktop | A centre column, the sentence in the margin, sides alternating | The pane held at one side while the words pass | A grid |
| Risk | A long stack, if the shapes are not kept distinct | One story again, which is why the last three were withdrawn | Views too small to read; each must be a crop at a readable size |

**The test:** cover the first screen. Any other screenful must still tell you which of the three you are in.

**What building this page showed**
- **A** can start from this page: its sections already stand alone. Without staging it reads as a stack, which is A's risk exactly.
- **B** needs one story that carries sections 2, 3, 4 and 6. The auction comes closest: 84 days, 21 outlets, 9 languages. It has not been tried in sections 2 and 4, and no question about it has been chosen for section 6. Settle that before B is drawn.
- **C** needs a small, readable form of all six views. Section 3 has one (its columns) and section 4 has one (one headline in one script). Section 5 has none yet.
- **The first screen does not yet meet the ruling.** It asks for three rows in view at 390 by 660. This page shows one whole row and the start of a second, because the promise, the sentence, the button, the date and the language control stand above them and take 450 px. Each design has to win that space back: a smaller promise, shorter rows, or the language control somewhere else.
- **The system's stylesheet locks scrolling**, because the app scrolls inside its panes. A page has to undo that on `html` and on `body`. Checks that move a page by script do not notice; only a real swipe or wheel does.
- In all three, the first two rows of 14 December are both Tech & Cyber. The ruling wanted three subjects in view. The order is by outlets, so it was not changed to get the colours.

## The data rules

In `facts.mjs`, checked by `facts.test.mjs`. The build stops when one fails.

1. **An hour that is not trusted is not printed.** That is every report from Amar Ujala, which is read 12 hours early, and every report stamped at midnight exactly, which is a date without an hour. Such a report shows its date, stands last in its day, is never one of the two headlines in section 3, and still counts.
2. **Nothing says who reported first.**
3. **One outlet, one second, one report.** The second is dropped. In the auction that removes one.
4. **An outlet with ten reports or more whose hours are printed, and none after noon, stops the build.** It would be another clock read wrong.
5. **Every count is made in the build** and compared with the saved data's own counts.
6. **No photograph, and none of the words "event" or "sources"** in anything Prism says. The build looks for them.

**Which story each section shows.** Section 1 is the day's own order and nobody chooses it. For sections 2 to 5 a person chose from the stories that meet the ruling's conditions: not politics; not deaths, disaster or war; not one living person's dispute, health or family; no politician's statement at rest. The ids are in the last lines of `facts.mjs`. **There is no automatic rule for them yet**, and the live page needs one, with a person to confirm.

In section 3 the two headlines come from one outlet: the one whose first and latest English reports are furthest apart. An outlet is passed over if either headline is somebody's statement in quotation marks.

**Fields the public API does not have, and this page needs**
- A story's number of reports, and its reports a day. Both are added up from every development.
- A mark that an outlet's hours are not trusted.
- A mark that a story is about deaths, a disaster, an allegation or one living person.

**Where the data came from.** Stories: `../../directions/a/data/` and `../today/data/`, saved on 15 December. Outlets and languages: `data/sources.json`. Corrections, states and one Prism headline: `data/live.json`. Both were read from the public API on 22 December.

## Words

All of Prism's own words are in `words.mjs`, once, for all three designs. Figures come from `facts.mjs`; none is typed. The button says `Read today's news` on the day itself and `Read the news of 14 December` on any other. The header has a shorter form, `Read the news`, so that it fits beside the logo at 320 px.

Changed by the copywriting and conversion passes: "what you follow" left section 8, because Follow is not built; each question is answered in its first few words; the free line stands under both buttons.

## The look

Linked and not copied: `tokens.css`, `glass.css` and `logo.css` from the chosen system. No new colour. What is this page's own is in `css/page.css`: one column and the size of the type. There is no light in the room behind the glass. That is staging, and each of the three designs places it differently. The logo is the product's own file, at the top and in the footer.

Rebuild: `node build.mjs`; if words changed, `uv run --no-project --with fonttools --with brotli python fonts.py`, then `node build.mjs` again. The fonts are cut to the letters used. The promise's own letters are inside the page, so it waits for no font.

## References

- Real items in the first screen instead of a claim: the news pages read on 22 December.
- A count beside the thing it counts (Typesense), and a "how counted" line under a figure (Auth0): sections 2 to 5.
- One activity bar a day, moved through by hand (21st.dev): section 3.
- Scripts as the picture (ElevenLabs, on Mobbin): section 4.
- No code was copied from 21st.dev, and no Mobbin image is here. The full research is in `.context/tmp/t083d/research2-{mobbin,live,21st}.md`, not in the repository.

## Measured

Chromium on one Mac, 22 December 2026, 17:37 to 17:39 UTC, **after the last edit** to the page. 90 checks, none failing.

- **Widths:** 320, 360, 375, 390, 430, 768, 1024, 1440 and 1920, both themes. No sideways scroll, nothing past an edge, nothing cut, in every language and with every list open.
- **Contrast, from the pixels behind the words:** 320, 360, 390 and 1440, both themes, at rest and with every list open, in Kannada and Urdu, on `One day only`. Hover, press and focus at 390 and 1440. The lowest is 5.36 for body text and 6.82 for large. The limits are 4.5 and 3.
- **By hand:** the page scrolls by finger and by wheel. On the chart a tap picks a day, a sideways drag moves through the days, and an upward swipe scrolls the page and keeps the day. With a mouse, passing over it changes nothing.
- **By key:** 78 stops, each in view below the header with a ring. The arrows walk all 84 days, and the page does not move by a pixel. 49 days say that no report came.
- **Targets:** 44 px or more. Links inside sentences are smaller.
- **Languages:** section 4 opened in Hindi, Kannada and English for browsers set to those, and in English for one set to French. Nine Indian scripts were looked at three times enlarged at 320 px: no mark is cut. Telugu appears only on some days of section 3 and was not looked at that way.
- **Reduced motion:** nothing moves; colours still fade. **Without JavaScript** all eight sections can be read.
- **Weight:** 445 KB at 390 wide, uncompressed, 324 of it fonts. The heaviest withdrawn page was 552. Layout shift 0.
- **First screen, whole rows in view, without the draft notes:** 1 at 390 by 660 and 360 by 640, none at 320 by 568, 2 at 1366 by 657, 3 at 1440 by 780.
- **First paint: not measured.** The Mac's load was 13.8, over the limit of 12.

**Not checked:** a real phone, Safari, Firefox, a screen reader, browser zoom. Links to other sites and to the live site were not opened; the five links inside the prototype answer.

## Open

**Waiting for a decision:** whether these are the eight sections, and which Today is chosen. The three designs start after both.

**Not done in this unit, on purpose**
- The three designs. Nothing here is staged, and there is no desktop layout: on a wide screen the page is one column in the middle.
- Section 6, and search in section 8. Their screens do not exist in the new look.
- Each view's loading, failed and thin-day form. They belong to the designs.
- `unslop`, `design-taste-frontend`, `emil-design-eng`, `impeccable`, an outside critique. They judge a design, and this is not one yet. 21st.dev's `check` was run on the page's main CSS and a sample of its markup: no findings.

**Needed before the page can go live**
- The live service has to be collecting news again.
- An automatic rule for the stories in sections 2 to 5, with a person to confirm.
- The hour rule in the live code, or the outlet's hours corrected.
- `/` and `/about` are different pages today. This page is meant for both.
- Links into the app go to `../../directions/a/` and `../today/`. They move when those do.
