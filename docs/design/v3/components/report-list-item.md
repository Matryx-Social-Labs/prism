# Report list item (the report row)

## Purpose

A report row is one outlet's report of a happening, inside a record's "Who reported it": the time it was published,
the outlet, and the outlet's own headline as it printed it, in its own script. The headline is a link that opens
the report on the publisher's site, in the same tab, so Back returns the reader to the record. Rows run in the
data's order, one under another with a hairline between, and their times share one gutter that grows with the
widest time, so a time never runs into its outlet's name. It is not a story row: it has no count column, it opens
the publisher rather than Prism, and its headline is quoted, never written by Prism.

## References

File: `~/prism-program/design-refs/components/report-list-item.md` (7 mobile, 6 desktop). Caveat kept from the
file: no reference shows a language beside the outlet, and none shows a whole record as one list per outlet on web.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Perplexity | outlet, then time, then the full headline | the outlet mark |
| mobile | Google | outlet and age as one quiet line | the heart and more row |
| mobile | Fidelity | a compact row with a hairline between | the thumbnails |
| mobile | Cash App | the outlet as the row's first word | the headline cut to one line (a headline is never cut) |
| mobile | Stake | the source in grey over a headline that wraps in full | the ticker chip |
| mobile | Particle News | nothing beyond the order | the upper-case outlet, the photo squares, the byline |
| mobile | TradingView | a time on every row | the tiny icons |
| desktop | Fey | outlet and time on one line of their own | the summary, the sentiment tag |
| desktop | Microsoft Copilot | the meta line above the headline | the cards and photographs |
| desktop | OKX | the printed time | the two columns, the snippet |
| desktop | Perplexity | a printed count of sources | outlet marks without names |
| desktop | Nextdoor | the link says where it goes | the "Read article" button on every row, the reactions |
| desktop | mymind | | the external glyph beside the outlet (R2 2C) |

**Phone and desktop.** The row is the same on both: the time in the gutter at the row's start, the outlet, then the
headline wrapping in full. On a phone "Who reported it" is a section after the brief and the photograph band; from
1024 the reports run as a ledger in the record's right column, the length of the page (pages/record.md). The
references' link-out glyph and labelled button are left on both: every report link leaves the site, so a mark
would sit on every row and say nothing (R2 2C); the list says it once instead (M3).

## Anatomy

DOM (D's `ui.js`, `UI.reports`, `UI.reportRow`): `p.vh[id]` "Each headline opens its report on the publisher's site."
then `ol.reps` > `li` > `span.mono[dir=ltr]` (the time) + `div` > `p.o` (the outlet) + `a.t[lang][aria-describedby]`
(the headline, described by that sentence).

| part | token |
|---|---|
| list | a grid whose first column is at least `component.reports.time-gutter` and as wide as its widest time; each row a subgrid of it |
| row | 14 px block padding (no token, Open 4); a `primitive.stroke.hairline` in `semantic.{theme}.hair` under each row (DESIGN.md Lines: rows without a count column); no fill |
| time | `semantic.role.mono`, `primitive.fontFamily.mono` (`mono-urdu` in an Urdu page), `semantic.{theme}.ink-3`, `dir="ltr"`; `primitive.space.2` before the outlet; D's `P.time`: `HH:MM` today, the weekday and time within six days, else the day and month |
| outlet | the text voice, `semantic.role.meta`, `primitive.fontWeight.text`, `semantic.{theme}.ink`; a Latin name is `<bdi lang="en">` |
| headline | the record voice, `semantic.role.src`, `primitive.fontWeight.text`, leading 1.4, `text-wrap: pretty`; another script `semantic.role.body` at 1.65; Urdu `primitive.lineHeight.urdu-report`; the report's own `lang` |
| target | the headline link is at least `primitive.size.target` high (10 px padding taken back by an equal negative margin, no token) |
| what the list says once | a visually hidden sentence before the list: the links open the publishers' sites; each headline link points at it with `aria-describedby`, so it is one sentence in the page |

## Variants

- **A record's reports** (`#f-who`, under the section head, its count and the split in words): every report in the
  data's order.
- **The ledger** (from 1024): the same rows in the record's right column.
- **One source** (k = 1): one row, under "One source so far" in the record's head ([`state-marker.md`](state-marker.md)),
  with nothing in it changed (drawn from D's one-outlet record on `components-2c.html` B).

Not this component: the outlet list in the "Who reported it" sheet (outlets with a count of reports, not links,
[`sheet.md`](sheet.md)), and search's report results, which are story rows ([`story-row.md`](story-row.md)).

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`report-row`: the rows of Who reported it, each headline in its own script). The row presses as a story row: a tone
with no scale, instant, held at least `--t-press-min`. Reduced motion changes nothing here: the row does not move.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the `report-row` block; D's `record.html`, `components-2c.html` B |
| hover | gated to `(hover: hover) and (pointer: fine)`: the headline underlines (`--underline`, offset `--underline-offset`, `currentColor`) | [hover](../interaction/prototype.html?pin=report-row:hover) |
| pressed | the ink tone at `--flood-row` over the whole row, instant, no scale (decision 127); the platform's tap flash is off | [pressed](../interaction/prototype.html?pin=report-row:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` ground halo round the row, not round the headline (DESIGN.md Lines) | [focus](../interaction/prototype.html?pin=report-row:focus) |
| disabled | does not apply: no reading component is ever disabled (README 20); a report with no address is left out of the list | |
| busy | does not apply: the reports arrive with the record; while it loads the record is the skeleton | |
| selected | does not apply: a report is opened, never chosen | |
| done | does not apply: the row opens the publisher's page, and that page is the result | |
| empty | does not apply: a record has at least one report; at k = 1 the list holds one row | D's one-outlet record (k = 1) |
| error | does not apply — on its own: the list fails with its record, whose error line says so | |

Arrive and leave do not apply: a row sits in the page.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; rows 94 to 162 px high at 320 (en), Urdu 98.2 to 203.8 (phase-2c, Report row) |
| compact | full width of the column; the headline target 298 × 64.8 at 390 |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) (rows 73.2 to 102 px at 768) |
| expanded | the ledger in the record's right column |
| expanded-wide | as expanded; rows 73.2 to 124.4 px at 1440 |

The time column is the larger of `component.reports.time-gutter` (3.25 rem: 52 px at 16 px, 104 at 200% text) and
the list's widest time. Measured with real fonts on the record at 390: 52 px in English (widest time 47), 53 in
Hindi (53), 56 in Urdu (56); at 200% text 104 px in all three (times 86, 98 and 104), a third of a 320 px screen
(phase-2c, Fix round after the reviews). Kannada was not re-measured.

## Content rules and limits

- **The headline is verbatim and whole.** It wraps and is never cut (the Cash App form is left): 4 lines at 320,
  3 at 390; 11 at 200% text at 320 (phase-2c, Report row).
- **The outlet is named before the headline**, in ink. No `[n]`: no brief prints a citation it would match
  (R2 2B; Open 1).
- **The time never runs into the outlet's name.** The gutter grows with the widest time and keeps `primitive.space.2`
  before the name, so under the 1.4.12 values the 2 px (Hindi) and 6 px (Urdu) overlaps are 0 (README 14).
- **Devanagari and Kannada.** The headline at `semantic.role.body` and leading 1.65; Kannada's target at 320 is
  227 × 46.4.
- **Urdu.** The headline at `primitive.lineHeight.urdu-report`; the time column sits at the start edge, the right
  (the time at x 314 to 370 at 320); the time stays left to right.
- **Right to left.** One explicit `[dir="rtl"]` rule moves the time's padding, because the time is `dir="ltr"`;
  every other side is logical.
- **Worst case.** The longest outlet name keeps one line at 320 and 390 and takes 3 lines at 200% text at 320; the
  tallest row at 200% is 780 px (en) and 797 px (ur) of a 900 px screen. 0 px sideways in every case.

## Accessibility

- **Role and name.** The list is an `ol` in the section named "Who reported it". Each row's one link is named by the
  headline, in its `lang`. The time and the outlet are read before it.
- **Leaving the site** (M3). Every report link opens the publisher's site in the same tab, with no `target`, no icon
  and no hidden text on the link. The list says it once, in the sentence before it, in every language (en, hi, kn,
  ur measured: 25 of 25 links, Kannada 32 of 32, same tab; phase-2c, Report row). Each link is described by that
  sentence (`aria-describedby`), so a reader tabbing link to link, or reading a links list, hears it after the
  headline: 25 of 25 links on the record at 390, one sentence in the page (phase-2c, Fix round after the reviews).
  The English sentence carries `lang="en"` in a Hindi, Kannada or Urdu page until T-046 translates it.
- **Keyboard.** One Tab stop per row, Enter opens; focus order is DOM order.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners `primitive.radius.ring`,
  round the row, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`); 0 clipped at 320, 390 and
  1440 in four languages and both themes (phase-2c, Report row).
- **Links in rows** rely on the row's layout, not an underline at rest: a headline is a block of its own, so it is
  not told from the text round it by colour (1.4.1 does not apply); it underlines on hover.
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` brings the row clear of the floating bar.
- **Target and gap.** Each headline link at least 44 high (smallest 676 × 44 at 768, 419 × 44 at 1440); 29.2 px
  to the next row's target.
- **Reflow and text (1.4.10, 1.4.12).** 0 px sideways in the row at every width, language and at 200% text; under
  the 1.4.12 values the time keeps its gap (README 14).

| pair | dark | light | source |
|---|---|---|---|
| headline and outlet: `ink` on `ground` | 16.63 | 16.30 | phase-2c, Report row |
| time: `ink-3` on `ground` | 5.83 | 5.27 | phase-2c, Report row |
| ring round the row: `ink` on `ground` | 16.63 | 16.30 | phase-2c, Report row |

- **Reduced motion.** Nothing moves; the press tone is instant.

## Right and wrong uses

Right:
- The outlet in ink, then its headline as it printed it, in its script, wrapping in full.
- The time in the gutter, the gutter wide enough for a weekday and time in Urdu.
- One row under "One source so far" on a one-outlet record.
- The ring round the row when its link has focus.

Wrong:
- An out-arrow or "opens in a new tab" on every row; a new tab.
- A `[n]` beside the outlet.
- A headline cut to one line, or rewritten.
- A count column or a figure on a report row.
- The outlet list in the "Who reported it" sheet drawn as links.

## Native note

| web | native |
|---|---|
| `ol.reps`, one link per row | a lazy list (`List`; `LazyColumn`) with the section head first; each row one accessibility element (`accessibilityElement(children: .combine)`; `semantics(mergeDescendants = true)`), the headline its label |
| the link, same tab | an in-app browser (`SFSafariViewController`; Custom Tabs), so closing it returns to the record; its "opens the publisher's site" is said once, as the list's accessibility hint |
| hover underline | none |
| press tone | the ink tone over the row in place of the platform's highlight |
| the grid gutter | the widest time in the list measured from the data, never under `component.reports.time-gutter` |

Long press on a report offers Open the report and Copy link (pages/record.md). Re-measure on a device: the gutter at
the largest Dynamic Type size in Urdu; Indic headlines at large sizes; 44 pt rows.

## Open

1. **`[n]`** returns only when a brief prints citations that match it (R2 2B): T-084.
2. **A report's language.** The references suggest a word for it; the data does not carry an outlet's language
   (T-038), and D prints none.
3. **Text spacing (1.4.12)** on the ledger from 1024, and the hover, pressed and focus forms on the ledger in the
   light theme: not yet drawn in D: gallery, phase 4a.
4. No token: the row's 14 px block padding, the time's 3 px top offset, the headline's -8 px top margin, the link's
   10 px padding (phase 4a). The press tone is `--flood-row` (decision 127). The 14 and 10 are off the space scale: phase 4a snaps them to
   `primitive.space.3` or `primitive.space.4` rather than adding a token for 14 (the critic).
5. The time column at 200% text takes a third of a 320 px screen (104 px); whether the time moves above the outlet there is
   Open: T-083.
6. **The native in-app browser** is this spec's reading of "same tab, Back returns"; the app lane confirms it
   (Open: T-083, app lane).
7. **Text metrics were measured with web fonts blocked** in the fix round and the accessibility review (fallback
   fonts), except the time column, measured with real fonts; they need a re-measure with the fonts loaded in phase 4a.
