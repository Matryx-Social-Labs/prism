# Search field and result groups

## Purpose

The search field holds the query the reader ran, set large in the record's voice, so the page says what it is about
without a title. Under it the results come in two kinds, each under its own heading with its count: **stories that run
for days** (a story's name and how much has happened) and **reports** (single happenings, as Today's rows). One chip
row filters by kind ([`chip.md`](chip.md)). Nothing below the field is a suggestion or a history: an empty field has
nothing under it (ruling 7, `pages/search.md`). The kinds are told apart in words and structure, never by hue, and no
figure leads a story, because the large figure means outlets everywhere.

## References

File: `~/prism-program/design-refs/components/search.md` (8 mobile, 8 desktop) and `input.md` (the field).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Apple News | the field with its clear control as a word or mark at its end | the microphone; recent searches (ruling 7) |
| mobile | Bloomberg | results grouped by kind, each group under its heading | the capitals and SHOW ALL; the watch buttons |
| mobile | SoundCloud | the kinds scope the same query | the Follow buttons on results |
| mobile | SCMP | the count of results over the rows | thumbnails; Sort by |
| mobile | Particle News | the zero state names what was searched | the tabs kept over no results (here no chips) |
| desktop | Circle | the count in each kind's label | a tab row: here a chip row |
| desktop | Quartz | the count as a first line | the tag pills |
| desktop | Codecademy | the kind of a result named in words | the dropdown of suggestions |
| desktop | Spotify | the chosen result shown beside the list (the pane from 1280) | the shelves |
| desktop | Stripe | | the command palette and its dimmed page |

**Phone and desktop.** On a phone the field sits directly under the masthead (the lens bar is at the foot, so the
field is not above the keyboard as in the references), the chips and the first stories follow, and a result opens its
page. From 1024 the field grows to the query's larger step in a `component.shell.search-column` column. From 1280 a
detail pane (`component.shell.detail`) prints the selected result, and clicking a result selects it instead of
leaving. No Cancel word (the five are always there), no dropdown, no palette. Spec 05 allows Search to be the field
itself in the masthead from 1024; D keeps it a destination and the field on the page.

## Anatomy

DOM: `search.qbox` > `h1 > label.vh` "Search" + `div.field.qf` (search icon, `input[type=search][dir=auto]`,
`button.linkish` Clear); then `p.vh[role=status]` (the area's one status), `.chips`, `p.pscope[role=status]`,
`section.sg` × 2 (`h2.sh` + `ol.sf-l > li.found.sf` or `ol.rf-l > li.found.ri`); from 1280 the pane `aside.detail`
named "Selected result".

| part | token |
|---|---|
| field | fill `semantic.{theme}.raised`; edge `primitive.stroke.hairline` in `semantic.{theme}.ink-3` (a control's boundary at 3:1); the field `min-height` 64 px (76 from 1024), its input 56 px tall, corners of half the field's height (no token: `primitive.radius.field` is the small field's; Open 1); padding-inline `primitive.space.5` (from 1024 `primitive.space.6`) and `primitive.space.1`; gap `primitive.space.3`; never glass |
| icon | the search icon in `semantic.{theme}.ink-2`, drawn at 22 px in D (DESIGN.md: 20, Open 1) |
| query | the record voice, `primitive.fontWeight.mid`, `primitive.fontSize.6`, from 1024 `primitive.fontSize.7`; leading 1.2 (no token); Urdu `primitive.fontSize.5` at `primitive.lineHeight.urdu`; caret `semantic.{theme}.ink` |
| placeholder | "Search stories, people, places" (spec 05) in `semantic.{theme}.ink-3`; on a phone it steps down to `primitive.fontSize.4` so it reads whole |
| Clear | `.linkish` in the text voice, `semantic.role.small`, `semantic.{theme}.ink-2`, at least `primitive.size.target` tall; shown only while the field holds text |
| status | `p.vh[role=status]`, visually hidden, present from first paint: `{n} results for "{q}"`, then `Showing {name}` when a result is chosen with the pane on |
| group | `section.sg`, `primitive.space.7` above (`primitive.space.8` from 1024) |
| group heading | `h2.sh`: the section's name (text voice 600, `semantic.role.brief`) over the 2 px rule (`primitive.stroke.rule`, `ink`); its count at the far end in `semantic.role.meta`, `ink-2`, in the heading's own voice (never mono) |
| a story found | `li.found.sf`: its name `a.open > h3.row-h` at `semantic.role.row`, full width; then one facts line, `{d} developments · Latest {time}` (the time mono), or, for a story gone quiet, `{d} developments` alone and the state line `Nothing new in {d} days.` under it, apart from the facts ([`state-marker.md`](state-marker.md)); padding `primitive.space.4` above, `primitive.space.3` below |
| a report found | `li.found.ri`: the story row ([`story-row.md`](story-row.md)); the rows of the list share one count column |
| between rows | between story results, `primitive.stroke.hairline` in `semantic.{theme}.hair`; between report results none: the count column draws the row's start (DESIGN.md, Lines) |
| scope line | under a lens only: `{Lens} reads {k} of the {n} shown here` or `No {Lens} reading here` ([`lens-switch.md`](lens-switch.md)) |
| selected, from 1280 | the ink flood at `flood-hover` behind the row, reaching `primitive.space.3` into the margin, corners `primitive.radius.record`, and a `2 × primitive.stroke.hairline` edge in `semantic.{theme}.ink` at its inline start (README decision 9); `aria-current="true"` on the row's link |
| the pane's heading | names what it counts: only the chosen story's reports, never a bare "Reports" beside the list's (Open 7) |

## Variants

- **Empty field.** Focused on arrival, so a phone's keyboard is up; the placeholder; nothing below.
- **Holding the query.** The query run, Clear at the end, the results below.
- **One kind chosen.** A kind chip shows its group alone; All shows both (chip.md).
- **With the pane (from 1280).** The first story is selected on arrival; a story prints its name, developments and
  latest in words and the found reports that belong to it; a report prints the cover form.

## States

The field and the rows sit in place: neither arrives nor leaves. Hover answers only under
`(hover: hover) and (pointer: fine)`; press answers on touch. Reduced motion sets every duration to 0 and keeps
`--t-hold` and `--t-press-min` (README decision 126). Clear is the quiet text control: its states are
[`button.md`](button.md)'s. A pin opens the reference prototype held in that state.

| state | field | result groups | prototype |
|---|---|---|---|
| default | the query in a raised capsule | Stories, then Reports | the blocks `search-field`, `search-result-row` |
| hover | the field's `--outline` edge turns `--ink-2`, at once; Clear's underline turns from `--ink-3` to `currentColor` | the headline's `--underline` (at `--underline-offset`) turns from `--ink-3` to `currentColor` | [field](../interaction/prototype.html?pin=search-field:hover), [row](../interaction/prototype.html?pin=search-result-row:hover) |
| pressed | does not apply: a press focuses the field; Clear takes its own press ([`button.md`](button.md)) | `--flood-row` over the row, at once, held at least `--t-press-min`, no scale | [row](../interaction/prototype.html?pin=search-result-row:pressed) |
| focus | the ring (`--ring`, `--ring-offset`, its `--ring-halo`) on the field's corners, `--r-field`, while the input has focus; the edge stays the hairline | the ring and its halo round the row, never on its words | [field](../interaction/prototype.html?pin=search-field:focus), [row](../interaction/prototype.html?pin=search-result-row:focus) |
| disabled | does not apply: the field is never disabled; Clear is left out when there is no text | does not apply: no reading component is ever disabled (DESIGN.md, Numbers) | the table's reasons, under each block |
| busy | the field holds the query, `readonly`, the region `aria-busy`; the busy ring runs round the field toward `--busy-reach` over `--t-busy`, once, and rests where it stopped | three skeleton rows on `--raised-2` in their place ([`skeleton.md`](skeleton.md)); the status says "Loading" | [field](../interaction/prototype.html?pin=search-field:busy), [rows](../interaction/prototype.html?pin=search-result-row:busy) |
| done | the ring closes over `--t-fade`, rests a third of `--t-hold`, then goes; the results print over `--t-fade` | does not apply: a row navigates, and the next page is its result | [field](../interaction/prototype.html?pin=search-field:done) |
| selected | does not apply: a field holds words and is never chosen | from 1280 `--flood-hover` behind the row, the `--rule` ink edge at its inline start and `aria-current` on the link | [row](../interaction/prototype.html?pin=search-result-row:selected) |
| empty | the placeholder, nothing below | `Nothing found for "{q}".` and no chips, no groups, no pane ([`empty-and-error.md`](empty-and-error.md)) | the default block, an empty query |
| error | holds the query | `Search could not load.` in an alert with Try again: the info icon, then the words in `--ink` at `--fs-2`; on success focus goes to the first group's heading. A row has no error of its own: it fails with its search | [field](../interaction/prototype.html?pin=search-field:error) |

Forced colours: the field's edge is a 1 px `CanvasText` outline and the ring `CanvasText`; the selected row's edge is a `--rule` `Highlight` border at its inline start (a box-shadow is dropped there), with `aria-current` on its link, so the selection never rests on the wash.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the input 144.7 × 56 at 320 ([phase-2b.md](../measurements/phase-2b.md) §2); the query scrolls inside it when longer |
| compact | the input 214.7 × 56 at 390; no pane; a result opens its page |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) (592.7 × 56 at 768) |
| expanded | the field at 76 px in the `component.shell.search-column` column; no pane |
| expanded-wide | as expanded (616.7 × 56 at 1440), and the pane |

## Content rules and limits

- **A long query scrolls inside the field.** The input keeps one line; when the query is longer than the field the
  text scrolls within it (the caret's end stays in view while typing), it is never cut by an ellipsis and the page
  never scrolls sideways. Measured: at 320 with 200% text the field shows 113 px of a 264 px query; at 390 with 200%
  text, 183 px; a plain Latin query is cut at 320 (111 px in 108) ([phase-2b.md](../measurements/phase-2b.md) §4).
- **The label is never the placeholder.** "Search" is the `h1`'s label, read but not shown; the placeholder is a
  hint that goes when the reader types (DESIGN.md, Size classes).
- **Groups.** Stories that run for days first, then Reports. A story never leads with a figure; a report leads with
  its count of outlets. Headlines and names wrap and are never truncated. The lens marks; it never reorders or
  filters (DESIGN.md, Lens behaviour).
- **Counts.** Each group's count and each chip's are counted from the results, printed as numbers in the line's own
  voice, never mono. A one-outlet report in the pane prints "One source so far" once in the count's place, with no
  figure ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Devanagari and Kannada.** A Kannada whose line runs 2 lines at 320 and 5 at 200% text ([phase-2b.md](../measurements/phase-2b.md) §4); it wraps.
- **Other direction.** A result whose headline runs the other way carries its `dir` on the headline alone and aligns
  to the page's start edge (`text-align: match-parent`); its facts keep the page's direction ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Urdu and right to left.** The field mirrors (the icon at the right, Clear at the left); the selected row's flood
  and its edge mirror. The input takes the interface's `lang` and `dir="auto"`, so a query in another script shapes
  and runs its own way; the query's echo in the status sits in a `bdi` with the query's language where the product
  knows it. Urdu query at step 5 and `primitive.lineHeight.urdu`.

## Accessibility

- **Roles and names.** `<search>` is the landmark; the input is `type="search"` named by its label "Search"; Clear
  is a `button` named "Clear search" (it holds the visible word, 2.5.3). Each group is a `section` named by its `h2`;
  each result's headline an `h3`. The pane is an `aside` named "Selected result", never "Search", the landmark's name.
  The page title carries the query (2.4.2).
- **Announcements (4.1.3).** One polite status, present and empty from first paint, says `{n} results for "{q}"` when
  results arrive; with the pane on, choosing a result rewrites it to `Showing {name}`. Loading, empty and error write
  into their own persistent regions ([`empty-and-error.md`](empty-and-error.md)). Choosing a chip updates one polite
  status with the count now shown (chip.md).
- **Keyboard.** The field, Clear, the chips, each story, each report, in DOM order. Clear empties the field and puts
  focus in it (D, ui.js). With the pane on, Enter on a result selects it without a fade; with it off Enter opens the
  page. `aria-current="true"` sits on the chosen result's link, never on its `li`, which is not announced as current.
- **Targets and gaps.** The field 64 px tall, its input 56; Clear 63.3 × 44 with 12 px to the input; chips 50.5 × 44
  at 8 px; story results at least 44 px tall ([phase-2b.md](../measurements/phase-2b.md) §2).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps a focused result clear of the floating bar.
- **Contrast** (dark · light): the field's edge, ink-3 on ground 5.83 · 5.27 and on raised 5.33 · 5.65 (non-text, 3:1
  required; token check); the query, ink on raised 15.20 · 17.49; placeholder, ink-3 on raised 5.33 · 5.65; Clear and
  icon, ink-2 on raised 7.65 · 7.35 (DESIGN.md); group count, ink-2 on ground 8.37 · 6.85; facts, ink-3 on ground
  5.83 · 5.27; on the selected row ink-3 4.64 · 4.57, the thinnest margin in these components; the selected row's
  edge, ink on ground 16.63 · 16.30 ([phase-2b.md](../measurements/phase-2b.md) §3, §9).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll on results, empty or error at 320, 200% text or 195 css px
  ([phase-2b.md](../measurements/phase-2b.md) §4); the query scrolls in its field. With text spacing overridden at 390 in en, hi and ur: no
  sideways scroll, no clipped text, no overlap; the query shows 161 px in a 206 px input (en, hi), 131 in 175 (ur)
  ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Reduced motion.** The pane prints a result at once (its fade, `primitive.duration.fade`, becomes 0).

## Right and wrong uses

Right:
- The query run, large, in the field; the chips with each kind's count; the stories, then the reports.
- A story found as its name and one line in words, with no figure; a quiet one with its state line under the facts.
- `Nothing found for "{q}".` alone under the field.

Wrong:
- Recent searches, trending queries or suggestions under an empty field (ruling 7).
- Search results drawn on the timeline's line and nodes (review M8); a hairline between report rows.
- A glass field, a field edge in `hair`, or a placeholder used as the field's only label.
- A query cut with an ellipsis, or a field that wraps the query onto two lines.
- A selected result marked by its flood alone.

## Native note

- **Field.** iOS `.searchable` in the navigation bar; Android `SearchBar`. `.searchable` may not take the serif query
  size: then the system field is the system's and the serif stays in the results (pages/search.md).
- **Pane.** No pane on a phone; on an iPad the pane is the detail column of a split view, its selection the list's
  own selected state (`.isSelected` trait; Compose `selected`), with the 2 px edge drawn on the row.
- **Announcements.** The result count is posted once as an announcement (iOS `AccessibilityNotification`; Android
  a polite live region).
- **Gestures.** A long press on a result previews it (context menu with preview) with Open and Share; no swipe; no
  pull to refresh (a search is run, not refreshed).
- **Re-measure on a device:** the keyboard over the first result at 375; the Nastaliq query's height; the 44 pt
  targets with Dynamic Type at its largest.

## Open

1. **No token** for the field's heights (64, 76 px), its corners (32, 38 px), the query's 1.2 leading or the icon's
   22 px. Phase 4a, with T-084 (DESIGN.md Open items names the field's radius).
2. **The hidden tail of a long query** (a11y M4): the field scrolls its own text and the status, being visually
   hidden, does not show the cut part; a visible echo would print the query twice. Phase 4a.
3. **Closed: the result's focus ring.** D drew it on the link; the reference prototype draws it round the row, as
   DESIGN.md asks (`search-result-row`, focus).
4. **D differs from this spec:** D names Clear "Clear", not "Clear search"; the pane stays after the footer in the
   DOM. Phase 4a.
5. **How a query runs** (on Enter or as typed), and what the results do after Clear (D leaves them), are not decided
   in D. Open: T-083.
6. **Closed: the field's error.** The edge stays the `ink-3` hairline; the error is words in a pre-existing
   `role="alert"` under the field, with `aria-invalid` and `aria-describedby` on the input (ruling R4 4A; the 2 px
   edge means chosen only). Its rules are [`form-inputs.md`](form-inputs.md)'s; no page uses it on search.
7. **The pane's heading** prints "Reports {n}" beside the list's own "Reports {n}"; its words must say it counts the
   chosen story's reports. T-046.
8. **Strings.** `{n} results for "{q}"`, `Showing {name}` and "Selected result" are D's drafts (en, hi, kn, ur).
   T-046.
9. A kind with no results (chip.md Open), the field at 195 css px (the input 20 px wide, beyond 1.4.10's 320), a
   failed retry, and an offline search: not yet drawn in D: gallery, phase 4a.
