# Direction D: cold read (2026-12-10)

Method: ONE model playing four readers in sequence, from screenshots only (not four people).
No source, design doc or task file was read. Each reader's images were viewed in order and
their answers noted before the next reader's images were opened. Images are the
final screenshots of the four pages (a working folder, not in the repository). All files existed; `today-390-light.png` and `record-390-light.png` were used for Reader 4.

## Reader 1: phone, plain (today / record / story / search, 390 dark)
1. A news reader that shows how widely a story is covered, across Indian languages. Not just a feed of headlines.
2. "This story was reported by 21 of the 41 outlets Prism reads." (The line "The Economic Times's headline" above it made me pause: is 21 about ET?)
3. Colour: apart from the photo, only the three lens icons (grey Reader, purple Cyber, green Markets). I guess they name lenses. The bottom bar switches lens; tapping Markets should re-read the same stories through a markets angle.
5. Tap the lead headline, expecting the full story with the list of outlets.
6. Story: a running storyline; "70 days running" and "98 developments" are its age and its number of updates, with 27 outlets and 9 languages below. Search: I saw only "Stories that run for days"; the "Reports" tab is unexplained here.
7. The bar covers the last visible row on every screen; text runs under it. "Business & Markets" label while Reader is chosen is odd.
8. Calm. Studio-led typography, with a software-looking glass bar.

## Reader 2: phone, Markets chosen
1. Same product: one story, many outlets, plus a lens that re-reads it.
2. Same sentence: 21 of 41 outlets.
3. Green = Markets, nothing else coloured. Bar chooses the lens.
4. Changed: top right now says "Markets reads 1 of 6", story 19 turned green with "Markets read", the record page got a green rule and a "Finance / Trader" reading of the RBI hike. Meaning: of today's 6 stories, Markets wrote a reading for 1 (the lead has none). "Markets read" tags the one that has it.
5. Tap the green 19. Expect the markets reading.
6. Story page: unchanged by lens, yet the header still says "Markets reads 1 of 6", which does not describe this page. Search: "No Markets reading here", clear.
7. "confidence 0.8" and "Finance / Trader" are jargon; "reports above" here vs "reports below" in Reader (record images).
8. Considered. Studio.

## Reader 3: desktop (5 images)
1. A multilingual coverage tracker with lenses.
2. 21 of the 41 outlets Prism reads (record page adds: 25 reports, 13 Indian-language and 8 English national).
3. Green marks the Markets lens; the pill top right is the lens switch; Markets would recolour and tag stories.
4. Same as Reader 2; "Markets reads 1 of 6" = one of six front-page stories has a Markets reading.
5. Tap the 19 story in the right list, expecting its page.
6. Story: age and update count of a storyline, with a "One source so far" open-circle tag on the latest item (one outlet, not many). Search: left = running Stories, right = Reports, single articles, with a lead count 21 or 1 and "One source so far" on thin ones.
7. Lens pill floats over the photo (today-1440-dark.png), lower contrast. Brief truncates mid-word ("five year...").
8. Editorial. Studio.

## Reader 4: light theme and other scripts
1. Same product.
2. 21 of 41 outlets (Hindi and Urdu read correctly as a sentence only in Hindi).
3. Light: only lens chips coloured, much paler (green/purple chips low contrast).
5. Tap the headline.
7. Urdu: the "21 ... Prism reads" sentence is bidi-tangled (today-390-dark-ur.png); "تصویر" colon lands on the wrong side. Hindi fine.
8. Careful, bilingual by design. Studio, with a few software seams.

## Understood correctly (k of 4; "of n" where the reader did not see the screen)
| Item | Count |
|---|---|
| Count sentence (21 of 41 outlets) | 4 of 4 |
| ...without hesitating at "X's headline" label | 1 of 4 |
| Colour = lens identity (only Markets in colour) | 2 of 4 (the two with a lens chosen) |
| Lens bar switches lens, Markets re-reads | 4 of 4 |
| What changed with a lens | 2 of 2 who saw it |
| "Markets reads 1 of 6" meaning | 2 of 2 |
| Story's two figures (days, developments) | 3 of 3 who saw the story |
| Search's two kinds (storylines vs reports) | 1 of 3 who saw search (R3, desktop) |
| One source vs many | 1 of 1 who saw it (story-1440-dark.png, search-1440-dark.png) |

## Confusions and defects
- Lens bar covers the last row / clips text on every 390 screen: today-390-dark.png, record-390-dark.png, story-390-dark.png, search-390-dark.png (and markets/light variants).
- "The Economic Times's headline" sits directly over the 21 and reads as if it explained the number: today-390-dark.png, today-1440-dark.png.
- Story header "Markets reads 1 of 6" appears where it means nothing: story-390-dark-markets.png.
- Phone search has no visible Reports group in the first screen, so the two kinds are unclear: search-390-dark.png.
- Copy inconsistency, "from the reports above" vs "below": record-390-dark-markets.png vs record-390-dark.png.
- Jargon "Finance / Trader", "confidence 0.8": record-390-dark-markets.png.
- "25 reports" next to "21 outlets" with no explanation: record-1440-dark.png.
- Lens pill over the photo, low contrast: today-1440-dark.png, today-1440-dark-markets.png.
- Brief truncated mid-word: today-1440-dark.png.
- Urdu bidi tangle in the count sentence and photo credit: today-390-dark-ur.png.
- Light theme: lens chips pale, Reader icon low contrast: today-390-light.png, record-390-light.png.
- Search selected-row marker hangs outside the left margin: search-1440-dark.png.
- Story page Urdu "latest" block is right-aligned in a left-aligned page (fine for script, reads as a stray): story-390-dark.png, story-1440-dark.png.
- Nothing looked like an unfilled template or lorem text.

## Feel
R1 calm, R2 considered, R3 editorial, R4 careful. Verdict: reads as studio-designed (type scale, restraint, one big number); software seams are the glass lens bar, the pale light-theme chips, bidi handling and the "written by software" strings.
