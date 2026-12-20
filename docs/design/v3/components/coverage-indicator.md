# Coverage indicator

## Purpose

The coverage indicator tells a reader how widely a happening was reported: how many outlets carried it, out of how
many Prism reads, in which languages, and, on a record, which outlets and of what kind. **There is no coverage bar
in D.** The indicator is the counted words and the figure: a count in one of two forms, the languages on their own
line, "One source so far" when one outlet carries it, and inside a record "Who reported it", the split in words and
counts and then every report. State is carried by words and the ring mark (a ring or a filled node beside the
words; "Not counted yet" where a figure is missing), never by hue alone. A lens hue may reach the count's figure only, and only when the chosen lens reads
the happening.

## References

File: `~/prism-program/design-refs/components/coverage-indicator.md` (Mobbin first and second pass).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Ground News | the count of sources printed under the row ("6 Sources") | the bar, its left / centre / right meaning and its colours |
| mobile | Particle News | counts grouped, then the list under them | the left-to-right rating scale and the bar |
| mobile | Phantom | a heading count, then a printed count per group, then the list to drill into | sentiment labels and red / green |
| mobile | Glassdoor | the total printed | the bars |
| mobile | Spotify for Creators | the raw count first | the percent, which misleads on a small n |
| desktop | Perplexity | a printed count of sources on every story; the outlets one step away | the generated summary |
| desktop | Skype | "k of n" wording ("2 of 3 people voted") | the poll |
| desktop | Turo | the base n printed ("Based on 64 guest ratings") | the star scores |
| desktop | Expedia | raw counts and the total in the header | the star scale and its bars |

**Phone and desktop.** The words are the same on both. On a phone "Who reported it" on a story opens in a sheet; on
a record it is a section after the brief. From 1024 the record's reports run as a ledger in the right column, the
length of the page (pages/record.md); the cover's desktop brief adds the link "Who reported it · {k} outlets". The
references' bar disappears on both: a bar would put a proportion in hue where a count in words says it exactly.

## Anatomy

| part | where | token |
|---|---|---|
| the share | a figure leads (the cover, a record, a row's label) | `{k} of the {N} outlets Prism reads`; the figure and the sentence are one image ([`count-and-meta.md`](count-and-meta.md)) |
| the sentence | no figure leads (a timeline entry) | `Reported by {k} outlets in {l} languages`; no language data: `{k} outlets`; `semantic.role.meta` |
| the languages | under the share | `{l} languages`, then each name in its own script (`p.langs`, `semantic.role.small`) |
| one source | k = 1 | "One source so far", text 600 at `semantic.role.small`, `ink`, with the ring mark: an unfilled ring, `component.state.ring`, in `primitive.stroke.outline` ([`state-marker.md`](state-marker.md)); in the count's place, said once, with no figure or label repeating it |
| not counted | a figure missing | the words "Not counted yet" in the figure's place, the label kept, `ink-2` (`.nc`); no dash; never a control |
| Who reported it, head | a record (`#f-who`) | the section's name and its report count over a `primitive.stroke.rule` ink rule (`.sh`, `.sh-n`) |
| the split | under the head | the kinds of outlet in words and counts, joined by ` · ` (`.sec-l`, `semantic.role.small`, `ink-2`) |
| the reports | under the split | every report in the data's order: time in the gutter (`component.reports.time-gutter`, `semantic.role.mono`, `ink-3`), the outlet in ink (no `[n]`), the outlet's own headline in its script; hairline between (`semantic.{theme}.hair`; these rows have no count column); the row is [`report-list-item.md`](report-list-item.md) |
| the span's counts | a story's span line | outlets and languages as buttons (`.sp-i`, `aria-haspopup="dialog"`) that open the Who reported it sheet ([`sheet.md`](sheet.md)): outlets grouped by language, each group's count |
| the timeline node | a story's entries | a ring for one source, filled for many, always beside the words (`component.timeline.node-size`) |

## Variants

- **The share with its figure** (cover, record, row): which form appears is decided by whether a figure leads,
  never by space.
- **The sentence** (a timeline entry): no figure leads; the count is words.
- **One source**: both forms give way to the words. "One source so far" with its ring, once, and no "1",
  "outlet" or count label beside it (DESIGN.md Numbers); on a record the section shows the single report.
- **Not counted**: "Not counted yet" in place of the figure; the span's item stops being a control.
- **Under a lens**: the figure re-inks in the lens hue (`primitive.duration.ink`); the words stay ink; "{Lens}
  reading" goes under the count, never inside its sentence; timeline nodes stay ink.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`coverage-count`: the first story row's count, a quiet text control that opens Who reported it, as the span's counts
on a story do). Tones run on `--t-fade` · `--ease-out`; a press is a tone with no scale, instant, held at least
`--t-press-min`. Reduced motion: every duration 0 and no translate, so the sheet appears in place.

| state | what it looks like | prototype |
|---|---|---|
| default | the share or the sentence, the languages, the split, the reports; the span's counts in `ink-2`, their unit underlined in `--ink-3` | the `coverage-count` block; D's Today, record and story |
| hover | gated to `(hover: hover) and (pointer: fine)`: the span takes a `--flood-hover` pill (the quiet text control's hover) and its counts turn `--ink` and their underline (`--underline`, `--underline-offset`) `currentColor`; a section head that is a link underlines its name | [hover](../interaction/prototype.html?pin=coverage-count:hover) |
| pressed | the span's counts: the ink tone at `--flood-press` over the target, instant, no scale, held at least `--t-press-min` | [pressed](../interaction/prototype.html?pin=coverage-count:pressed) |
| focus | the `--ring` ink ring, offset `--ring-offset`, with its `--ring-halo` ground halo, on the span's count or the link | [focus](../interaction/prototype.html?pin=coverage-count:focus) |
| disabled | does not apply: no reading component is ever disabled. A figure not counted is "Not counted yet" and is not a control; it is not a disabled button (phase-2b §8) | D's `story.html?stress=1` |
| busy | does not apply: the count comes with its happening; the record's sections hold their places while it loads | |
| selected | does not apply: nothing in the indicator is chosen | |
| done | the press opens Who reported it ([`sheet.md`](sheet.md)): under 1024 the sheet slides up `--sheet-shift` over `--t-sheet` · `--ease-drawer`, its `--lip-h` lip live; from 1024 it fades in over `--t-fade`. The count itself does not change; focus returns to it when the sheet closes | [done](../interaction/prototype.html?pin=coverage-count:done) |
| empty | k = 1: "One source so far" in words with its ring; no languages data: the sentence prints the outlets alone | D's `record.html?one=1`, the timeline |
| error | does not apply — on its own: the count fails with its happening, whose error line says so; nothing from a failed load is drawn as if true | |

Arrive and leave do not apply: the count sits in the page; the sheet it opens arrives and leaves as
[`sheet.md`](sheet.md) says.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; the span line wraps by item, each a 44 px line box |
| compact | Who reported it on a story opens in a sheet from the foot; on a record it is a section after the brief and the photograph band (pages/record.md) |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | the record's two columns: who reported it as the right-hand ledger |
| expanded-wide | as expanded; the cover's lead brief adds "Who reported it · {k} outlets" |

## Content rules and limits

- Counts are counted and printed as numbers; below 30 a share is `{k} of {n}`. No percent, no bar, no proportion
  drawn (DESIGN.md Numbers).
- N is the outlets Prism reads, from T-038's document; k never exceeds it.
- The split names kinds of outlet in words; no outlet or tone rating and nothing that can be read as one.
- Four- and five-digit figures are grouped and wrap whole; the span line wraps by item (story `st-span`: 5 lines at
  320, 11 at 195 css px, phase-2b §4).
- The outlet's own headline keeps its script and `lang`; its time stays left to right. A headline in the other
  direction aligns to the page's start edge (DESIGN.md Type).
- An outlet's name in Latin letters is `<bdi lang="en">` in a report row and a quote's attribution (D's `ui.js`
  `outletName()`); a name in another script keeps its line's `lang`.
- In Hindi, Kannada and Urdu the clause comes first and the figure last (the DOM puts the clause first: D's `UI.count`). In Urdu a figure inside a
  line has 0.3em either side.
- The final words of both forms in every language are T-046's.

## Accessibility

- **The figure and its sentence** are one `role="img"` with one label, `{k} of the {N} outlets Prism reads`.
- **The span's counts** are buttons named by their figure and label, `aria-haspopup="dialog"`; the sheet returns
  focus to the button that opened it.
- **The way to the reports** ("Who reported it · {k} outlets") is a link to the record's `#f-who`, a real target.
- **Keyboard.** Each span count, each report headline and the link is a Tab stop in DOM order.
- **Focus ring and halo** as everywhere; **focus not obscured (2.4.11)** by `scroll-padding-block-end`.
- **Target and gap.** Span counts 66.1 × 44 at 390, 70.3 × 44 at 1440, 8 px apart at 320 and 390, 15 and 16 at 768
  and 1440; "Who reported it" 196.4 × 44, 66.8 px from the nearest target; a record's report links at least 44 high,
  29 px apart (phase-2b §2).
- **Reflow (1.4.10).** No sideways scroll on the record or the story at 320, 195 css px or 200% text (phase-2b §4).
- **Text spacing (1.4.12).** At 390 under the 1.4.12 values: the story clean in en, hi and ur; on the record, in
  Hindi and Urdu, every report's time ran past a fixed `component.reports.time-gutter` into the outlet's name, by
  2 px (hi) and 6 px (ur) (phase-2b §9). A time must never run into its outlet's name: the reports are now one grid
  whose gutter is at least `component.reports.time-gutter` and grows with its widest time (D's `tokens.css`,
  `.reps`).
- **Contrast** (dark · light; DESIGN.md table, phase-2b §3): figures, ink on ground 16.63 · 16.30; split and
  section count, ink-2 on ground 8.37 · 6.85; report times and the timeline sentence, ink-3 on ground 5.83 · 5.27;
  a figure in a lens hue, the hue on ground (lowest 4.94 light).
- **Forced colours.** The ring mark is a border in `currentColor`, so it survives; the words carry the state anyway.
- **Reduced motion.** The re-ink is instant; the sheet appears without sliding.

## Right and wrong uses

Right:
- The cover's figure with `of the {N} outlets Prism reads`, the languages on their own line under it.
- A timeline entry's `Reported by {k} outlets in {l} languages`.
- "One source so far" with its ring, once on a record.
- "Not counted yet" where the languages were not counted.

Wrong:
- A coverage bar, a segmented strip or a percent.
- One source told by a colour, or by the ring with no words.
- The split coloured by kind of outlet.
- The share's sentence on a timeline entry, where no figure leads.
- A figure not counted drawn as a greyed button, or as a dash beside its words.
- "One source so far" beside a "1 outlet" that says the same.

## Native note

- **One image.** The figure and its sentence are one accessibility element with the sentence as its label.
- **The sheet.** The native sheet (iOS `presentationDetents`, Android bottom sheet) with the system curve; outlets
  grouped by language.
- **The reports.** A lazy list (`List` / `LazyColumn`) with the header first; long press on a report offers Open
  the report and Copy link (pages/record.md).
- **Re-measure on a device:** the ring mark and the timeline ring at 3x; the span line's wrap at 375 and 430;
  Indic outlet headlines at large Dynamic Type sizes.

## Open

- The final strings of both forms, "Not counted yet" and "One source so far" in every language (T-046).
- "Written by software from the {k} reports below" points at reports not on screen on the desktop cover and the
  open happening (review L9); "below" goes to T-046.
- An outlet name's language: the data does not carry it, so D marks Latin names `lang="en"`; whose lines carry
  none (a11y M3; the language from T-038's document).
- Not yet drawn in D: gallery, phase 4a: the record's loading and error forms, the ring mark under forced colours.
  Hover and pressed on the span's counts are drawn in the reference prototype (States).
