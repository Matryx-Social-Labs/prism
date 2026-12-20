# The story page in production: unslop audit (T-083-b)

- Read: 2026-12-20 19:53 UTC (`date -u`).
- Pages, both public and signed out:
  - https://readprism.news/trending/russia-ukraine-war-39b035 (a long story: 90 days, 878 developments, 33 outlets, 13 languages)
  - https://readprism.news/trending/uae-sheikh-theyab-arrives-in-india-to-boost-bila-24bd67 (the median case: 2 developments, 2 outlets, 2 languages)
- Widths: 390 × 844 and 1440 × 900, light theme, in a headless browser. The screenshots stay outside the repository
  because they hold publishers' photographs.
- The live page is Design System v2 (warm paper, cobalt). The comps are v3 (direction D). This audit says what the
  comps must fix or must not carry over. It does not ask for fixes to the live page.
- Method: unslop (Damir Sokolovsky, CC BY 4.0), polish mode. Where its rules and Prism's differ, the ruling in
  `~/prism-program/design-refs/TOOLS.md` section 1 stands.

## Direction (from DESIGN.md and PRODUCT.md, not new)

- **Product.** Keeps an Indian story as its reports in time order, across languages, so a reader can follow it over days.
- **Character.** Exact, unhurried, counted.
- **World.** A night edition: black page, type as the light, publishers' photographs, glass only where a lens sits.
- **Moments.** The story's line of developments with its reports on it, and the count of who reported it.
- **Signature.** The count printed as a count ("k of n" below 30), and the lens flip.

## Verdict

**Light slop.** The page is designed. It has no gradients, glows, emoji, hype or looping motion. The signs are
small: tracked uppercase labels, too many type sizes, mixed date formats, a wall of chips, and a heavy chart.
The real problem is not slop. The page does not meet D-40: on a phone the timeline starts below the fold, the
reports are not on the line, and who reported is hidden behind a number.

## Signs (unslop `signs.md`)

| Group | Sign | Where it lives | Level |
|---|---|---|---|
| Surfaces | Gradients, glows, washes, neon borders, glass | none | none |
| Surfaces | Every element highlighted | none: cobalt only on Plus and "Their report" | none |
| Type | Uppercase labels with wide tracking | LATEST, LAST DEVELOPMENT, COVERAGE, WHO REPORTED IT, PEOPLE AND ORGANISATIONS NAMED, REPORTS PER DAY (Anek 12.5px, 600, 1px tracking); HOW TO READ THIS on a development page | light |
| Type | Too many sizes | 13 text sizes in `main` (11 to 24px), with 11, 11.5, 12, 12.5, 13 and 13.5 side by side | light |
| Type | Numbers in mixed formats | header "15 Dec · 06:47", timeline "15 DEC / 06:47" in capitals, rail "22 OCT", "24 Oct"; no time zone on the story page (times are IST) | light |
| Type | Italic or negative tracking on small text | none (−0.46px only on 23px headings) | none |
| Icons | Emoji, mixed icon sets, nudged icons | none: one SVG set; outlet favicons are content | none |
| Spacing | Arbitrary values | timeline row: `top-[15px]`, `h-[9px]`, `pt-[3px]`, `w-[52px]`, `text-[11px]` (`StoryTimeline.tsx`); `[13.5px]` in `reading/parts.tsx` | light |
| Spacing | Empty band against a cramped column | 1440: on the long story the rail ends a third of the way down and leaves an empty column beside the list | light |
| Copy | Hype, exclamations, greetings | none | none |
| Copy | A key needed to read a form | "Hatched: a day not counted" under the reports-per-day chart | light |
| Copy | Uneven headline casing | development rows mix sentence case and Title Case | light (outlet text) |
| Components | Every element a boxed chip | long story: 10 facet chips and 8 people chips, all bordered 8px boxes, before the first development; the 8 people chips repeat in the rail | moderate |
| Components | A chart louder than its data | median story: two 1-report days drawn as solid black slabs, the heaviest thing on the screen | light |
| Components | Badges | development page: "One source so far" (dashed) next to "Verified record" (solid black) | light |
| Components | Equal stat cards | development page: four boxed figures, "878 developments" alone on a second row | light |
| Components | A dead end | "+21 more" under Who reported it is plain text, not a link | light |
| Visuals | Filler, stock, generated images | none: photographs are the publishers' own, credited | none |
| Motion | `animate-*`, `transition-all` | none found in the DOM | none |
| Template | Would fit another product | header (title, four figures, latest) reads like any dashboard; the timeline below it does not | light |

## What is wrong today for D-40

D-40: "when someone opens a story it must make sense at once, and it must show the collection of reports being
made, along the timeline, so a person can follow it."

1. **The timeline is below the fold on a phone.** At 390 × 844 the first development starts at 788px. Above it
   sit the title, four figures, the latest development, and on the long story 18 chips. A first look shows
   counts and filters, not the story.
2. **The reports are not on the line.** Each row is one headline and "1 outlet" or "9 outlets". Which outlets,
   in which languages, is one tap away on a separate page (`/story/<id>`). The collection of reports is never
   seen together.
3. **Who reported first is not shown.** Not on a row, not in the header. The rail ranks outlets by report count
   only.
4. **Languages are only a total.** "13 languages" appears once. No row says a report was in Hindi or Malayalam.
   English headlines stand in for reports in other languages and nothing on the row says so.
5. **Who reported is hidden on a phone.** Coverage and Who reported it are `hidden lg:grid` and live in a sheet
   behind the "33 outlets" figure, which looks like a plain number.
6. **The date jump is weak.** A day shows only as the date on its first row (11px mono, muted). No day heading,
   no gap, no sign that 6 days passed between the latest report and today. "Nothing new in 57 days" appears on
   the median story, but the long story only says "Latest 15 Dec".
7. **No overview of the whole span.** The long story shows about 30 of 878 developments, three days of 90, then
   "Older developments". The reports-per-day chart is withheld on the long story, the one that needs it.
8. **New since last read is not shown.** `MarkRead` records the visit, but nothing marks what came after it.
9. **Weight is not on the line.** Every dot is the same hollow circle. A one-source development and a
   nine-outlet one look the same until the reader reads the small count.
10. **The median story repeats itself.** The title and "Last development" are the same headline, so half of the
    first screen says one thing twice.

## What the comps must not repeat

- Counts and filters before the story. The first screen of a phone shows the line with reports on it.
- A development as a headline with "n outlets" and nothing else. Show the reports, their outlets and languages.
- Who reported hidden behind a figure that does not look like a control.
- Day changes marked only by a small date. A day, and a silence of days, must be visible.
- A wall of chips. Facets and people named appear once, not twice, and not ahead of the content.
- Tracked uppercase labels, more than a handful of sizes, and dates in more than one format. Print the time zone.
- A chart that needs a key ("Hatched: …"), or that is louder than the reports it counts.
- The same headline twice on the first screen.
- Badges that disagree ("One source so far" beside "Verified record").
- "+n more" that leads nowhere.
