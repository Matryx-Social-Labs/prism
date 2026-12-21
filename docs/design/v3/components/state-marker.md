# State marker (the state line)

## Purpose

A state line says, in words, that something about a happening or a story is not the normal case: it comes from one
outlet so far, its grouping is provisional, it has gone quiet, or its record was corrected. It is one short line
apart from the line of facts, in the text voice, and the words carry the state; a mark may repeat a word and never
replaces it. The normal case has no line at all: a story that is moving shows the fact `Latest {time}`, which is
not a state line, and a happening with many outlets shows its count. "Read" is the one inline mark with an icon, on
an item opened in this visit. Corrected is said on a record only and leads to the record's Corrections section.

## References

File: `~/prism-program/design-refs/components/state-marker.md` (5 mobile, 5 desktop). Caveat kept from the file: no
news product marks "one source so far" or "corrected"; both are designed from Fey and incident.io and from the dated
correction line at the foot of an article (the Guardian, the BBC: described, not counted).

| platform | app | taken | left |
|---|---|---|---|
| mobile | LinkedIn | an updated state as plain words with its time | the byline block |
| mobile | South China Morning Post | an ended state said as a word | the yellow rules, the tag's fill |
| mobile | YouTube | the outlet count printed beside the update's age | the video hero |
| mobile | Finimize | the state sits with the facts it qualifies | the pink as the cue |
| mobile | DAZN | a time on every entry is the proof a story moves | the per-kind icons |
| desktop | Fey | one source as a sentence with its reason | the red tint, the sentiment tags |
| desktop | The New York Times | the word first; an age beside it | the red as the only cue |
| desktop | incident.io | a state in words with its elapsed time | the yellow banner, the warning icon |
| desktop | YouTube | a shape beside the word | the red ground |
| desktop | Quartz | an updated day printed in full | the share chips |

**Phone and desktop.** The line is the same on both: words, one line where it fits, under the block it qualifies.
The references put an explanation beside the mark on desktop; here the explanation is the line itself (provisional
carries its sentence under the story's name), so nothing is added at width. Same on both: no tag, no fill, no hue.

## Anatomy

DOM (D's `ui.js`, `UI.state`): `p.state` > [`span.ring[aria-hidden]`] + the words. Read is `span.read` > the check
icon + "Read" (`UI.readMark`).

| part | token |
|---|---|
| words | `primitive.fontFamily.text`, `semantic.role.small`, `primitive.fontWeight.strong`, `semantic.{theme}.ink`; leading the body leading under `:lang()`. Urdu: `primitive.fontWeight.text` (D's `tokens.css`, the Urdu weight rule) |
| ring (one source only) | `component.state.ring` square, round, a `primitive.stroke.outline` border in `currentColor`, no fill; gap `primitive.space.2` before the words |
| Read | the check icon at `primitive.size.icon-small`, stroke `primitive.stroke.icon`; "Read" in `semantic.role.meta`, `primitive.fontWeight.text`, `semantic.{theme}.ink-2`; gap `primitive.space.1` |
| corrected line | `p.state` > `a` to the Corrections section; the link takes a 44 px line box (`primitive.size.target`) and the prose underline ([`link.md`](link.md)) |
| Corrections entry | `.corrs > li`: the day in `semantic.role.mono`, `semantic.{theme}.ink-3`; the reason in words and the note verbatim, each `semantic.role.body`; parts `primitive.space.1` apart, `primitive.space.3` block padding, a `primitive.stroke.hairline` in `semantic.{theme}.hair` between entries |
| place | apart from the facts line, never one of its items (DESIGN.md Density); on a row 6 px under the facts (no token, as [`story-row.md`](story-row.md)); on a story's or record's head `primitive.space.3` above; under the cover's count `primitive.space.6` above |

## Variants

- **One source** ("One source so far", with the ring). Where a count would stand at k = 1: a row (under the facts,
  the count column empty), the cover's count (Today and search's pane), a record's head, a story's head and its
  Latest block, and a timeline entry, where the ring is hidden because the node is the ring (README 17). Said once
  per place; no "1", "outlet" or second label repeats it.
- **Provisional** ("Provisional grouping", no mark). On a story's head under the subject, and the sentence "These
  reports may belong together. {brand} has not confirmed an order of events." under the story's name (spec 06).
  The second figure then reads `reports`.
- **Quiet** (`Nothing new in {d} days.`, no mark). A story with no development in 7 days or more (spec 06 rule 7):
  `Last development` replaces `Latest` with its date, and the state line stands apart from the facts. On a story's
  head it is under the span line; in search's story results the facts hold `{d} developments` alone and the state
  line sits under them (R1 1A).
- **Read** (the check and "Read"). On an edition row and the End's recap once the item was opened in this visit.
  It is not a `p.state`: it is a word on the row ([`story-row.md`](story-row.md)). The check means "yes" and never
  stands alone: it sits beside the word or the edge that says what is affirmed ("Read"; a chosen row's label and
  edge in [`form-inputs.md`](form-inputs.md); a toast's sentence in [`toast.md`](toast.md)). One icon, one meaning
  (DESIGN.md Iconography).
- **Corrected** (`Corrected {day}`, a link). In a record's head only, never on a row. It leads to a "Corrections"
  section at the record's end, one entry per correction: the day (mono), the reason in words ("The outlet corrected
  its report." or "{brand} corrected its own error."), and the note verbatim (R1 1B).
- **Moving is not a variant.** `Latest {time}` is a fact on the facts line; it needs no word of its own, and a
  badge for the normal state is not in the system (DESIGN.md, does not contain).

D uses the same `p.state` form for an error line (`role="alert"`, [`empty-and-error.md`](empty-and-error.md)), for
Follow's "That did not save. Try again." ([`follow-control.md`](follow-control.md)) and a field's error
([`form-inputs.md`](form-inputs.md), there at weight 400), and for "Test content, not news" on its stress data; none
is a state of the happening.

## States

The state line is words, not a control, so most rows do not apply. The corrected line is the one exception: its
words are a link, drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html),
block `corrected-link`: `Corrected {day}` and the Corrections heading it leads to). Its press is a tone with no
scale, instant, held at least `--t-press-min`. Reduced motion changes nothing here: nothing in it moves.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the `corrected-link` block; D's one source (pages), provisional and quiet (pages and `components-2c.html` A), Read, corrected as its template |
| hover | the corrected link only, gated to `(hover: hover) and (pointer: fine)`: its underline (`--underline`, `--underline-offset`) turns from `--ink-3` to `currentColor`; the other lines do not apply because there is nothing to press | [hover](../interaction/prototype.html?pin=corrected-link:hover) |
| pressed | the corrected link only: the ink tone at `--flood-press` over its 44 px line box, instant, no scale. The other lines do not apply: nothing to press | [pressed](../interaction/prototype.html?pin=corrected-link:pressed) |
| focus | the corrected link only: the `--ring` ink ring, offset `--ring-offset`, corners `--r-ring`, and its `--ring-halo` ground halo round the link's line box. The other lines are not focusable | [focus](../interaction/prototype.html?pin=corrected-link:focus) |
| disabled | does not apply: no reading component is ever disabled (README 20) | |
| busy | does not apply: a state line arrives with its block; while the block loads it is the skeleton | |
| selected | does not apply: nothing in it is chosen | |
| done | does not apply: the corrected link jumps to the Corrections section, and the section, focused, is the result | |
| empty | the normal case prints no line: a moving story shows `Latest {time}`, many outlets show the count | D's pages |
| error | does not apply: an in-page link cannot fail, and a failed load draws nothing as if true, so no state line from it; its error line is [`empty-and-error.md`](empty-and-error.md)'s | |

Arrive and leave do not apply: a state line sits in its block.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; one line at 320 in every language measured (phase-2c, State lines) |
| compact | full width of its block, under the facts or the head line it qualifies |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | as compact; the record's head and its Corrections section keep their column |
| expanded-wide | as expanded |

Its size is rem, so it grows with the reader's text; it wraps rather than cuts.

## Content rules and limits

- **Words always.** Every state is said in words; the ring repeats "one source" and never stands alone.
- **One form everywhere** (R1 1C): the timeline entry takes the same line as the story's head (it was 400, 13 px,
  ink-2; now 600, 15 px, ink; Urdu 400, 16 px; phase-2c, State lines). The story page grew 32 px and search 55 px
  from this ruling and from quiet leaving the facts (phase-2c, Sweep).
- **Never cut, never inside the facts.** A state is separate from the facts line and never cut short (DESIGN.md
  Density). Two lines in one block stack: provisional and test content on a story's head sit 12 px apart; on a row
  a test line and one source sit 134 px apart, never adjacent (phase-2c, State lines).
- **Corrected.** Record only. The data is `EventDetail.corrections[]` (`created_at`, `reason`: `source_correction`
  or `prism_error`, `note`, `title`). It carries no report id, so a correction is never pinned to one report row.
  The note is printed verbatim. D's data holds no correction, so the line and the section are drawn as their
  template with `{day}` and `{note}` visible (A2), never with an invented note or date.
- **Strings.** "One source so far", "Provisional grouping", `Nothing new in {d} days.`, `Last development`, "Read",
  `Corrected {day}` and the two reasons are D's; the Indian-language forms are drafts until T-046.
- **Devanagari and Kannada.** `semantic.role.small` at the script's floor and leading; one line at 320 measured.
- **Urdu.** Weight 400 at 16 px (`primitive.fontWeight.text`); the ring sits at the inline start, the right.
- **Right to left.** The ring and the check sit before the words in reading order; a day in a Corrections entry is
  `dir="ltr"`.

## Accessibility

- **Role.** A plain paragraph; read in the flow where it stands. The ring and the check are `aria-hidden`: the
  words are the whole message. A one-outlet row has no count image; "One source so far" is read once, as text.
- **The corrected link** is a real link to the section's `id`; its name is its words (`Corrected {day}`).
- **Keyboard.** Only the corrected link is a Tab stop, in DOM order.
- **Focus ring.** On the corrected link: 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`,
  corners `primitive.radius.ring`, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`).
- **Target.** The corrected link takes a 44 px line box; the other lines are not targets.
- **Not by hue.** Every line is ink or ink-2; none uses a lens hue. A greyscale screenshot of the story loses
  nothing (phase-2c, State lines).
- **Reflow and text (1.4.10, 1.4.12).** One line at 320 in en, hi, kn and ur, 0 px overflow (phase-2c, State
  lines); under larger text it wraps. With the 1.4.12 text spacing values: 0 px sideways and no clipped ink on the
  five pages at 320 ([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews).

| pair | dark | light | source |
|---|---|---|---|
| words and ring: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md; phase-2c, State lines |
| Read: `ink-2` on `ground` | 8.37 | 6.85 | DESIGN.md |
| a Corrections day: `ink-3` on `ground` | 5.83 | 5.27 | DESIGN.md |
| the corrected link's underline: `ink-3` on `ground` (non-text) | 5.83 | 5.27 | DESIGN.md; phase-2c, Links |

- **Reduced motion.** Nothing in it moves.

## Right and wrong uses

Right:
- "One source so far" with its ring under a row's facts, and nothing in the count column.
- `{d} developments` on search's facts line, then `Nothing new in {d} days.` on its own line under it.
- "Provisional grouping" under a story's subject, with its sentence under the name.
- `Corrected {day}` in a record's head, leading to the Corrections section with the reason in words.

Wrong:
- A "Still moving" or "Live" word on every moving story: the normal state takes no badge.
- `Nothing new in {d} days.` as an item of the facts line.
- A corrected mark on a row, or a correction pinned to one report.
- One source told by the ring alone, or by a hue.
- A state line in a tag, a fill or a lens hue.

## Native note

| web | native |
|---|---|
| `p.state` words | a text view in the text voice; on a row it joins the row's one accessibility element, after the facts |
| the ring, `aria-hidden` | a drawn circle stroke (SwiftUI `Circle().strokeBorder`; Compose `Modifier.border` with `CircleShape`), hidden from accessibility (`accessibilityHidden(true)`; `clearAndSetSemantics {}`) |
| the corrected link to `#corrections` | a button that scrolls to the section (`ScrollViewReader.scrollTo`; `LazyListState.animateScrollToItem`) and moves accessibility focus to its heading (`AccessibilityFocusState`; a `FocusRequester` on the heading) |
| Read's check icon | the same line icon from the product's set, hidden from accessibility; "Read" is the label |

Re-measure on a device: the ring at 3x beside the words; Urdu at weight 400 with the largest Dynamic Type size; the
corrected link's 44 pt target.

## Open

1. **Corrected is for the founder** (decisions §12, question 2): whether a corrected record says so in its head and
   whether Prism's own errors are labelled as Prism's. The default is taken (yes to both, record only).
2. **The day's form** in `Corrected {day}` and in an entry is not fixed (relative, a weekday, a date); T-046.
3. **Corrected is not drawn with data:** D's data holds no correction, so the line and section are a template
   (A2). With real data: gallery, phase 4a.
4. **Moving and quiet on a Stories row:** the Stories page is not drawn (Open: T-083). The audit asks that every row in
   a mixed list says moving or quiet, or sits under a heading that does.
5. ~~The corrected link's press tone~~: closed in T-082-i unit 2c. D's `:active` rules had none; the reference
   prototype draws `--flood-press` over its line box (States).
6. **Text spacing (1.4.12)** on the state lines at widths above 320, and the corrected link under forced colours:
   not measured (phase 4a). The row's 6 px gap above a state line has no token (phase 4a, as story-row.md).
7. **Provisional is unreachable** on D's pages (`story.html` always loads a verified story); it is drawn on
   `components-2c.html` only. Gallery, phase 4a.
8. The footer's site-wide "Corrections" link and the record's "Corrections" section share a name; whether the
   section's name changes is T-046's.
