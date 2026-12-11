# Count line and meta line

## Purpose

The count line says how many outlets carried a happening, and what that number counts. It has two forms, and which
one appears depends on whether a figure leads. Where a figure leads (the cover, a record, a row) it is the share,
`{k} of the {N} outlets Prism reads`, with the languages on their own line. Where none leads (a timeline entry) it
is the sentence `Reported by {k} outlets in {l} languages`. The meta line is the quiet line of facts beside a count:
the languages and the latest time on a row, the edition's or the End's own figures, whose headline it is. Both are
words with figures in them; neither is a control, and neither is ever drawn as a bar.

## References

File: `~/prism-program/design-refs/components/count-and-meta.md` (8 mobile, 7 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Particle News | the count as the first word of the line, the time opposite | nothing |
| mobile | Phantom | the count and the time as the row's credential; a day total printed | bullish / bearish labels |
| mobile | Apple Weather | one hero figure with its qualifier under it | the forecast cards |
| mobile | Target | the base n stated ("based on 282 ratings") | the stars |
| mobile | Yahoo News | the article count printed in the meta | the reads count: Prism never prints readers |
| desktop | Perplexity Discover | the outlet count as a numeral on every story | the right rail |
| desktop | Turo | "based on n" printed | the stars |
| desktop | Otter AI | a share printed as numbers on one line | nothing |
| desktop | Amplitude | figure and caption as a pair | the charts |

**Phone and desktop.** The words are the same. The hero figure is 120 px on a phone and 176 from 1024, its
sentence at `semantic.role.ui` beside it and wrapping under it when the two do not fit; the languages line moves from
`semantic.role.small` to `semantic.role.ui` from 1024. A row's count and meta line do not change between classes.

## Anatomy

| part | token |
|---|---|
| hero figure (`.fig-n`) | `semantic.role.fig` (phone), `fig-d` (from 1024), `fig-bare` (no photograph, phone); `primitive.fontFamily.record`, `primitive.fontWeight.light`, leading 0.8, lining figures; `semantic.{theme}.ink` |
| its sentence (`.fig-t`) | `semantic.role.ui`, `primitive.fontFamily.text`, `ink`; at most 15 characters a line, 22 in another script or right to left |
| the pair (`.fig-c[role=img]`) | wraps; column gap 14 px phone (no token), `primitive.space.5` from 1024; row gap `primitive.space.2`; `primitive.space.6` above |
| row figure (`.ri-c`) | `component.row.figure-size`, record 300, leading 0.9, in `component.row.figure-column` at least; unit "outlets" under it at `semantic.role.meta`, `ink-3` |
| languages (`p.langs`) | `{l} languages` in ink, then each name in its script in `ink-2`; `semantic.role.small`, leading 1.8; gap `primitive.space.3` between names; Urdu names at `semantic.role.body` |
| the sentence form | `p.facts`: `semantic.role.meta`, `primitive.fontFamily.text`, `ink-3` |
| meta line on a row (`.ri-m`) | `semantic.role.meta`, `ink-3`: `{l} languages` · the latest time; `primitive.space.1` row gap, 10 px column gap (no token) |
| time | `semantic.role.mono`, `primitive.fontFamily.mono` 500, tabular, `ink-3`; `mono-urdu` in an Urdu page |
| separator | ` · ` drawn only between two parts on one line (`.dots > .dl > .dp`); never stranded at a wrapped line's start |
| whose headline | `p.whose`, `semantic.role.meta`, `ink-3`, `primitive.space.1` under the headline |

## Variants

- **The share, hero** (cover, record): the figure, then `of the {N} outlets Prism reads`; one image to a screen
  reader. In Hindi, Kannada and Urdu the clause comes first and the figure last (`.fig-c--after`).
- **The share, row**: the figure with "outlets" under it; the share is the image's label only.
- **The sentence** (timeline entry): `Reported by {k} outlets in {l} languages`; no language data: `{k} outlets`.
- **k = 1**: "One source so far" with its ring mark, in place of either form ([`coverage-indicator.md`](coverage-indicator.md)).
- **The edition's lines**: `{n} stories · updated {time}` after the rows; the End's `{day} · {n} of {n} · updated
  {time}`; spec 01's provenance line (Open).
- **Under a lens**: the figure takes the lens hue; the sentence stays ink; "{Lens} reading" sits under the hero
  count, or at the end of a row's meta line, never inside the sentence. `Read`, `{k} of {n} read` and `{Lens} reads
  {k} of {n}` keep their words.

## States

| state | what it looks like | in D |
|---|---|---|
| default | as Anatomy | drawn |
| hover | does not apply: neither line is a control (a count that opens a sheet is the coverage indicator's) | |
| pressed | does not apply: not a control | |
| focus | does not apply: the count is `role="img"` and not focusable; the row's or the headline's ring covers it | |
| disabled | does not apply: no reading component is ever disabled; a figure not counted is `—` with "Not counted yet" | drawn on the story (`?stress=1`) |
| busy | does not apply: the lines arrive with their happening; a list loading is the skeleton | |
| selected | does not apply | |
| empty | a part with no data is left out: no languages data, the sentence prints the outlets alone and the row's meta line the time alone | drawn (the timeline) |
| error | does not apply on its own: a failed load draws no count, only its error line | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the bare hero figure shrinks below its step where a three-digit figure would pass the edge; the sentence wraps under the figure |
| compact | hero `semantic.role.fig`; languages `semantic.role.small` |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | hero `semantic.role.fig-d`; languages `semantic.role.ui` |
| expanded-wide | as expanded; search's detail pane keeps the hero at `hero` |

## Content rules and limits

- Counts are counted and printed as numbers; below 30 a share is `{k} of {n}`. Never a percent on a small n, never
  readers (DESIGN.md Numbers).
- Four- and five-digit figures are grouped and wrap whole; a row's count column grows to the widest (for-docs §2).
- One line of facts per row, with at most two items; a state is separate from it (DESIGN.md Density).
- The lines wrap; none is truncated or ends in an ellipsis. Longest measured: the cover's languages line, 74
  characters, 3 lines at 320 and 5 at 200% text (measure.md §4).
- Indian scripts: step `1` and its aliases become step `2`, leading `primitive.lineHeight.indic`. Urdu: steps `1`
  and `2` become step `3`, weight 400, leading `primitive.lineHeight.urdu`; a figure inside an Urdu line has 0.3em
  either side.
- Figures and times stay left to right (`dir=ltr`); each part of a meta line is isolated (`bdi`); each language's
  name carries its `lang` and `dir`. The languages' gap is a physical margin with its `[dir="rtl"]` twin.
- The final words of both forms in every language are T-046's.

## Accessibility

- **One image.** The hero figure and its sentence are one `role="img"` labelled `{k} of the {N} outlets Prism reads`
  (in the language's own order); a row's count likewise. Assistive technology never hears the figure and the words
  apart.
- **Order.** The count follows the headline and whose headline in the DOM; on a row it follows the facts.
- **Not live.** None of these lines is a live region; the lens's scope line is the one status message.
- **Reflow and text (1.4.10, 1.4.12).** Every line wraps at 320, 195 css px and 200% text; no sideways scroll
  (measure.md §4). Text spacing is not measured yet.
- **Contrast** (dark · light; DESIGN.md table, measure.md §3): figures and sentence, ink on ground 16.63 · 16.30;
  language names, ink-2 on ground 8.37 · 6.85; meta line, unit, whose and times, ink-3 on ground 5.83 · 5.27 (the
  lowest text of the reading components); a figure in a lens hue, the hue on ground (lowest 4.94 light); ink-3 on
  search's selected row 4.64 · 4.57.
- **More contrast.** `ink-3` steps up to `ink-2`.
- **Reduced motion.** The figure's re-ink (`primitive.duration.ink`) is instant.

## Right and wrong uses

Right:
- The cover's figure, `of the {N} outlets Prism reads` beside it, then `{l} languages` and each name in its script.
- A row's meta line: `{l} languages` · the latest time in mono.
- A timeline entry: `Reported by {k} outlets in {l} languages`.
- In Hindi the clause first and the figure last, read as one sentence.

Wrong:
- `{k} sources`, a percent, or a count of readers.
- The share on a timeline entry, or the sentence under a hero figure.
- A third fact on a row's meta line.
- "{Lens} reading" inside the count's sentence.
- A separator left at the start of a wrapped line.

## Native note

- **One element.** The figure and its sentence are one accessibility element labelled by the sentence (iOS
  `accessibilityElement(children: .ignore)` with a label; Compose `clearAndSetSemantics`).
- **Separators.** A flow layout that drops the separator at a line start (SwiftUI `Layout`; Compose `FlowRow` with
  the separator drawn by the item that follows).
- **Dynamic Type** grows the sentence and the meta line, not the hero figure (pages/today.md).
- **Re-measure on a device:** the 15-character measure beside the figure at large text; Geist Mono and the Nastaliq
  fallback for times in Urdu; the languages line's wrap with real names.

## Open

- **D differs from DESIGN.md:** D's `figs()` sets every number inside a sentence in mono (`b.fig`), so the outlet
  count in `Reported by {k} outlets…`, the N of the share and the section counts are mono; DESIGN.md Type says mono
  is never a count of outlets or developments. Meanwhile "{k} of {n}" on the cover is in the text voice, where
  DESIGN.md puts its digits in mono (phase 4a).
- The hero pair's 14 px column gap, the meta line's 10 px gap and the languages' Urdu leading 1.2 have no token
  (phase 4a).
- The final strings of both forms, `outlets`, and the Indian-language drafts (T-046).
- Spec 01's provenance line `{n} stories · about {m} min · updated {HH:MM}` in the edition head: not yet drawn in D:
  gallery, phase 4a.
- The count's forced-colours and more-contrast forms of a figure in a lens hue: not yet drawn in D: gallery, phase 4a.
