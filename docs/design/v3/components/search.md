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

DOM: `search.qbox` > `h1 > label.vh` "Search" + `div.field.qf` (search icon, `input[type=search]`, `button.linkish`
Clear); then `.chips`, `p.pscope[role=status]`, `section.sg` × 2 (`h2.sh` + `ol.sf-l > li.found.sf` or
`ol.rf-l > li.found.ri`); from 1280 the pane `.detail`.

| part | token |
|---|---|
| field | fill `semantic.{theme}.raised`; edge `primitive.stroke.hairline` (D: `hair`; DESIGN.md: `ink-3`, Open 3); `min-height` 64 px, from 1024 76 px, with corners of half that height (no token: `primitive.radius.field` is the small field's; Open 1); padding-inline `primitive.space.5` (from 1024 `primitive.space.6`) and `primitive.space.1`; gap `primitive.space.3`; never glass |
| icon | the search icon in `semantic.{theme}.ink-2`, drawn at 22 px in D (DESIGN.md: 20, Open 1) |
| query | the record voice, `primitive.fontWeight.mid`, `primitive.fontSize.6`, from 1024 `primitive.fontSize.7`; leading 1.2 (no token); Urdu `primitive.fontSize.5` at 1.9 (the value of `primitive.lineHeight.urdu`); caret `semantic.{theme}.ink` |
| placeholder | "Search stories, people, places" (spec 05) in `semantic.{theme}.ink-3`; on a phone it steps down to `primitive.fontSize.4` so it reads whole |
| Clear | `.linkish` in the text voice, `semantic.role.small`, `semantic.{theme}.ink-2`, at least `primitive.size.target` tall; shown only while the field holds text |
| group | `section.sg`, `primitive.space.7` above (`primitive.space.8` from 1024) |
| group heading | `h2.sh`: the section's name (text voice 600, `semantic.role.brief`) over the 2 px rule (`primitive.stroke.rule`, `ink`); its count at the far end in `semantic.role.meta`, `ink-2` |
| a story found | `li.found.sf`: its name `a.open > h3.row-h` at `semantic.role.row`, full width; then one facts line, `{d} developments · Latest {time}` (the time mono) or `{d} developments · Nothing new in {d} days.`; padding `primitive.space.4` above, `primitive.space.3` below |
| a report found | `li.found.ri`: the story row ([`story-row.md`](story-row.md)); the rows of the list share one count column |
| between rows | `primitive.stroke.hairline` in `semantic.{theme}.hair` |
| scope line | under a lens only: `{Lens} reads {k} of the {n} shown here` or `No {Lens} reading here` ([`lens-switch.md`](lens-switch.md)) |
| selected, from 1280 | the ink flood at `semantic.{theme}.flood-reader` behind the row, reaching `primitive.space.3` into the margin, corners `primitive.radius.record`, and `aria-current="true"` |

## Variants

- **Empty field.** Focused on arrival, so a phone's keyboard is up; the placeholder; nothing below.
- **Holding the query.** The query run, Clear at the end, the results below.
- **One kind chosen.** A kind chip shows its group alone; All shows both (chip.md).
- **With the pane (from 1280).** The first story is selected on arrival; a story prints its name, developments and
  latest in words and the found reports that belong to it; a report prints the cover form.

## States

| state | field | result groups | in D |
|---|---|---|---|
| default | the query in a raised capsule | Stories, then Reports | drawn |
| hover | Clear turns ink, gated to `(hover: hover) and (pointer: fine)` | the headline underlines, gated | in CSS |
| pressed | Clear: the text control's press ([`button.md`](button.md)) | the buttons' tone over the row at once | in CSS |
| focus | the ring (`primitive.stroke.ring`, `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`) on the field while the input has focus, and its edge turns ink | the ring on the row; D draws a story result's ring on its link (Open 4) | drawn |
| disabled | does not apply: the field is never disabled; Clear is left out when there is no text | does not apply: no reading component is ever disabled (DESIGN.md, Numbers) | |
| busy | live, holding the query | three skeleton rows in their place ([`skeleton.md`](skeleton.md)) | drawn (`state=loading`) |
| selected | does not apply | from 1280 the flood and `aria-current`: tone alone on screen (Open 2) | drawn |
| empty | the placeholder, nothing below | `Nothing found for "{q}".` and no chips, no groups, no pane ([`empty-and-error.md`](empty-and-error.md)) | drawn (`field=empty`, `state=empty`) |
| error | live, holding the query | `Search could not load.` with Try again (`role="alert"`) | drawn (`state=error`) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the input 144.7 × 56 at 320 (measure.md §2); the query scrolls inside it when longer |
| compact | the input 214.7 × 56 at 390; no pane; a result opens its page |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact (592.7 × 56 at 768) |
| expanded | the field at 76 px in the `component.shell.search-column` column; no pane |
| expanded-wide | as expanded (616.7 × 56 at 1440), and the pane |

## Content rules and limits

- **A long query scrolls inside the field.** The input keeps one line; when the query is longer than the field the
  text scrolls within it (the caret's end stays in view while typing), it is never cut by an ellipsis and the page
  never scrolls sideways. Measured: at 320 with 200% text the field shows 113 px of a 264 px query; at 390 with 200%
  text, 183 px; a plain Latin query is cut at 320 (111 px in 108) (measure.md §4).
- **The label is never the placeholder.** "Search" is the `h1`'s label, read but not shown; the placeholder is a
  hint that goes when the reader types (DESIGN.md, Size classes).
- **Groups.** Stories that run for days first, then Reports. A story never leads with a figure; a report leads with
  its count of outlets. Headlines and names wrap and are never truncated. The lens marks; it never reorders or
  filters (DESIGN.md, Lens behaviour).
- **Counts.** Each group's count and each chip's are counted from the results, printed as numbers.
- **Devanagari and Kannada.** A Kannada whose line runs 2 lines at 320 and 5 at 200% text (measure.md §4); it wraps.
- **Urdu and right to left.** The field mirrors (the icon at the right, Clear at the left); the selected row's flood
  mirrors. A result whose headline runs the other way carries its direction on the headline alone; its facts keep the
  page's. Urdu query at step 5 and 1.9 (not measured, for-docs §9).

## Accessibility

- **Roles and names.** `<search>` is the landmark; the input is `type="search"` named by its label "Search"; Clear
  is a `button` named "Clear". Each group is a `section` named by its `h2`; each result's headline an `h3`.
- **Keyboard.** The field, Clear, the chips, each story, each report, in DOM order. Clear empties the field and puts
  focus in it (D, ui.js). With the pane on, Enter on a result selects it without a fade; with it off Enter opens the
  page. Choosing a chip updates one polite status with the count now shown (chip.md).
- **Targets and gaps.** The input 56 px tall; Clear 63.3 × 44 with 12 px to the input; chips 50.5 × 44 at 8 px; story
  results at least 44 px tall (measure.md §2).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps a focused result clear of the floating bar.
- **Contrast** (dark · light): the query, ink on raised 15.20 · 17.49; placeholder, ink-3 on raised 5.33 · 5.65;
  Clear and icon, ink-2 on raised 7.65 · 7.35 (DESIGN.md); group count, ink-2 on ground 8.37 · 6.85; facts, ink-3 on
  ground 5.83 · 5.27; on the selected row ink-3 4.64 · 4.57, the thinnest margin in these components (measure.md §3).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll on results, empty or error at 320, 200% text or 195 css px
  (measure.md §4); the query scrolls in its field. Text spacing overridden: not measured yet.
- **Reduced motion.** The pane prints a result at once (its fade, `primitive.duration.fade`, becomes 0).

## Right and wrong uses

Right:
- The query run, large, in the field; the chips with each kind's count; the stories, then the reports.
- A story found as its name and one line in words, with no figure.
- `Nothing found for "{q}".` alone under the field.

Wrong:
- Recent searches, trending queries or suggestions under an empty field (ruling 7).
- Search results drawn on the timeline's line and nodes (review M8).
- A glass field, or a placeholder used as the field's only label.
- A query cut with an ellipsis, or a field that wraps the query onto two lines.

## Native note

- **Field.** iOS `.searchable` in the navigation bar; Android `SearchBar`. `.searchable` may not take the serif query
  size: then the system field is the system's and the serif stays in the results (pages/search.md).
- **Pane.** No pane on a phone; on an iPad the pane is the detail column of a split view.
- **Gestures.** A long press on a result previews it (context menu with preview) with Open and Share; no swipe; no
  pull to refresh (a search is run, not refreshed).
- **Re-measure on a device:** the keyboard over the first result at 375; the Nastaliq query's height; the 44 pt
  targets with Dynamic Type at its largest.

## Open

1. **No token** for the field's heights (64, 76 px), its corners (32, 38 px), the query's 1.2 leading or the icon's
   22 px. Phase 4a, with T-084 (DESIGN.md Open items names the field's radius).
2. **The selected result** in the pane is marked by the flood and `aria-current`, tone alone on screen (row against
   its neighbour 1.257 dark, 1.151 light, measure.md §3). Whether it takes the 2 px edge or another cue is phase 3
   (DESIGN.md Open items); not ruled here.
3. **D differs from DESIGN.md:** the field's edge is `hair`, where DESIGN.md gives a field's hairline in `ink-3`
   (5.83 · 5.27 on ground). DESIGN.md holds. Phase 4a.
4. **D differs from DESIGN.md:** a story result's focus ring is on its link, not on the row. Phase 4a.
5. **The field's language.** D sets `lang="en"` on the input whatever the reader types; a query in another script
   needs the interface language and `dir="auto"`. Phase 4a, with T-046.
6. **How a query runs** (on Enter or as typed), and what the results do after Clear (D leaves them), are not decided
   in D. Phase 3.
7. **D's component sheet draws a field error** (a 2 px ink edge and an alert line) that no page uses; the 2 px ink
   edge already means a chosen or current item (DESIGN.md, Lines). Phase 4a.
8. **Counts in mono.** The group heading's count and the kind chips' counts are set in `.fig` (mono); chip.md and
   DESIGN.md keep counts out of mono. Phase 4a.
9. A kind with no results (chip.md Open), the field at 195 css px (the input 20 px wide, beyond 1.4.10's 320), and an
   offline search: not yet drawn in D: gallery, phase 4a.
