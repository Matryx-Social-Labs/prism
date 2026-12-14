# Direction D · measured after the fix round

Task T-081-d · 2026-12-10. D's counts in the terms of [`../shared/scores.js`](../shared/scores.js), beside A, B and
C as that file records them (it is not edited here).

**How D was measured.** The same three scripts as `scores.js`: `docs/design/v3/audit-data/measure.js` and `a11y.js`
(unedited) and the P3 run's `extra.js` (a working script, not in the repository), run after `html[data-ready="1"]` at the same sizes: the first screen at
390 × 844 not scrolled, wide at 1440 × 900, small at 360 × 640, Reader chosen. `scores.js` ran them in the gstack
browse binary; D's run used Playwright's Chromium with SwiftShader (a working script, not in the repository). Every D figure
was taken in light and in dark, and the two agreed every time, so **n = 2 page loads behind each D figure** (one
light, one dark). A, B and C are one light load each (n = 1), as `scores.js` records them.

**One change in what is counted, stated openly.** D's wordmark is now one link whose accessible name is the address;
"read", "Prism" and ".news" are drawn from its attributes, so the scripts find no text in it. Before the fix round it
was three text pieces and two type styles. Counted the old way, every D figure for pieces of text below is **3
higher** and every styles figure **2 higher**.

## The first screen at 390 × 844

| | pieces of text | text blocks | controls | type styles | sizes | pinned px | first headline | targets under 44 |
|---|---|---|---|---|---|---|---|---|
| **D Today** | **37** | 36 | 12 | 9 | 6 (13 15 16 19 35 120) | 58 | 35.4% | 0 |
| A Today | 38 | 27 | 9 | 11 | 6 | 64 | 20.1% | 0 |
| B Today | 38 | 35 | 9 | 8 | 5 | 56 | 19.2% | 0 |
| C Today | 42 | 34 | 10 | 10 | 5 | 57 | 20.1% | 0 |
| **D record** | **30** | 27 | 7 | 8 | 6 (13 15 16 19 35 120) | 58 | 14.7% | 0 |
| A record | 13 | 10 | 2 | 6 | 4 | 56 | 15.2% | 0 |
| B record | 13 | 12 | 2 | 5 | 3 | 48 | 14.2% | 0 |
| C record | 14 | 11 | 3 | 9 | 4 | 52 | 13.3% | 0 |
| **D story** | **29** | 23 | 14 | 9 | 5 | 58 | n/a † | 0 |
| A story | 29 | 25 | 8 | 7 | 4 | 56 | 18.0% | 0 |
| B story | 26 | 24 | 8 | 6 | 5 | 48 | 17.7% | 0 |
| C story | 28 | 25 | 9 | 13 | 5 | 52 | 16.2% | 0 |
| **D search** | **43** | 31 | 19 | 6 | 3 | 58 | n/a † | 0 |
| A search | 39 | 29 | 15 | 8 | 4 | 64 | 29.6% | 0 |
| B search | 35 | 32 | 14 | 7 | 5 | 56 | 30.5% | 0 |
| C search | 36 | 28 | 16 | 11 | 5 | 57 | 28.4% | 0 |

The pinned figure is D's lens bar, the only pinned thing on a phone (one bar).

## Wide, 1440 × 900

| | pieces of text | text blocks | controls | type styles | sizes | pinned px | first headline | targets under 44 |
|---|---|---|---|---|---|---|---|---|
| **D Today** | **67** | 61 | 16 | 11 | 8 (13 15 16 19 23 35 58 176) | 0 | 17.7% | 0 |
| A Today | 48 | 33 | 11 | 9 | 5 | 900 | 16.6% | 0 |
| B Today | 50 | 46 | 11 | 6 | 4 | 64 | 22.4% | 0 |
| C Today | 45 | 36 | 11 | 10 | 5 | 56 | 22.4% | 0 |
| **D record** | **52** | 42 | 12 | 10 | 6 (13 15 16 19 58 176) | 0 | 19.6% | 0 |
| A record | 17 | 14 | 6 | 7 | 4 | 900 | 7.6% | 0 |
| B record | 17 | 16 | 6 | 5 | 3 | 64 | 20.0% | 0 |
| C record | 18 | 15 | 7 | 11 | 5 | 56 | 14.7% | 0 |
| **D story** | **69** | 52 | 27 | 14 | 6 | 764 | 22.8% | 0 |
| A story | 36 | 32 | 14 | 8 | 5 | 900 | 10.3% | 0 |
| B story | 32 | 30 | 14 | 6 | 5 | 64 | 23.2% | 1 |
| C story | 33 | 30 | 13 | 14 | 7 | 56 | 17.4% | 0 |
| **D search** | **77** | 63 | 25 | 9 | 5 | 812 | 12.9% | 0 |
| A search | 55 | 39 | 17 | 6 | 3 | 900 | 23.7% | 0 |
| B search | 41 | 38 | 15 | 5 | 4 | 64 | 24.6% | 5 |
| C search | 44 | 34 | 18 | 11 | 5 | 56 | 29.8% | 0 |

D's desktop has no pinned bar (the bar docks in the masthead and scrolls away); story's 764 and search's 812 are their
rails, which stick. Today's 16 px is the Urdu name in the languages line, held at 16 by the Urdu floor.

## Small, 360 × 640

| | pieces of text | controls | type styles | sizes | pinned px | first headline | targets under 44 |
|---|---|---|---|---|---|---|---|
| **D Today** | **29** | 10 | 7 | 5 | 58 | 46.7% | 0 |
| A / B / C Today | 31 / 31 / 32 | 9 / 9 / 10 | 11 / 8 / 10 | 6 / 5 / 5 | 64 / 56 / 57 | 26.5 / 25.3 / 26.5% | 0 / 0 / 0 |
| **D record** | **30** | 7 | 8 | 6 | 58 | 19.4% | 0 |
| A / B / C record | 13 / 13 / 14 | 2 / 2 / 3 | 6 / 5 / 9 | 4 / 3 / 4 | 56 / 48 / 52 | 20.0 / 18.8 / 17.5% | 0 / 0 / 0 |
| **D story** | **21** | 13 | 8 | 5 | 58 | n/a † | 0 |
| **D search** | **33** | 18 | 6 | 3 | 58 | n/a † | 0 |

## Scripts at 390 × 844, light

| | pieces of text | type styles | sizes | under the script's floor |
|---|---|---|---|---|
| D Today, Hindi | 35 | 8 | 5 (15 16 28 35 120) | 0 |
| D record, Kannada | 28 | 7 | 5 (15 16 19 28 120) | 0 |
| D Today, Urdu | 31 | 7 | 4 (16 28 35 120) | 0 |

† `extra.js` finds the headline by its text and takes the highest match; on D's story and search the highest match is
an element that is not drawn (a 0 × 0 box reports top 0), so the script prints 0. That is the script, not a position;
the story and search figures are the other coder's screens as they stood when measured.

## Against the aims in `scores.js`

| aim | D | met? |
|---|---|---|
| Today, pieces of text ≤ 24 | 37 (40 counted the old way) | **missed** (A 38, B 38, C 42) |
| Today, controls ≤ 12 | 12 | met |
| type styles ≤ 8 | Today 9, record 8, story 9, search 6 | **missed on Today and story**; met on record and search |
| sizes ≤ 5 | Today 6, record 6, story 5, search 3 | **missed on Today and record** (the 120 hero and the 35 headline are both there, with 13 15 16 19) |
| pinned px at 360 × 640 ≤ 128 | 58 | met |
| pinned bars ≤ 2 | 1 | met |
| first headline ≤ 40% at 390 | Today 35.4%, record 14.7% | met at 390; Today at 360 × 640 is 46.7%, **missed** there |
| targets under 44 | 0 on every page and the component sheet | met |

**The orchestrator's ruling 7** (at most 6 sizes and 9 styles on the first screen; Today at 390 at 38 pieces of text
or fewer, with the count sentence, the languages, the lens bar and the start of the second row kept): met at 390 by the
scripts, 6 sizes, 9 styles, 37 pieces, all four kept. Counted with the wordmark as three pieces it is 40, two over.
Desktop Today uses 8 sizes and 11 styles; the ruling does not set a desktop figure, and D does not meet the 6 there.
