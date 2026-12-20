# Edition item and its end block

## Purpose

The edition is the day's five to seven most-reported happenings, the same for every reader of a language, and
finite: it says how long it is before the reader starts and says when it is over. An edition item is one of those
happenings as the edition holds it: in a numbered order, reachable from the cover as a row, open one at a time in
the sequence with "{k} of {n}", and marked "Read" once opened. The end block closes the edition: "You're up to
date", the edition's own figures, and one way on. This spec covers how the items make an edition; the cover block
is [`lead-item.md`](lead-item.md) and the row is [`story-row.md`](story-row.md).

## References

File: `~/prism-program/design-refs/components/edition-item.md` (8 mobile, 8 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Formula 1 | one item at a time, one wide Next at the foot | the segmented bar and the photograph bleed |
| mobile | Lloyds Mobile Banking | the position printed as a count, "1 of 4" | the mascot |
| mobile | Particle News | the end states what it is, the count, when to come back | the emoji, Less and More under cards |
| mobile | Pocket | a plain two-line end | the illustration; it prints no count, this one does |
| mobile | Spotify Wrapped | the last card summarises, with one share action | the gradient |
| desktop | Quartz | the list stops and asks for a click; the ask comes after the content | the ticker and category pills |
| desktop | Pinterest | a state line, when to return, one action | the tick icon |
| desktop | Turo | the remaining items in view beside the one being read | greyed future items |
| desktop | Matter | the read state at the item's side | the Resume button |

**Phone and desktop.** On a phone the sequence is one happening per screen with Previous · {k} of {n} · Next at
its foot (in the flow, not pinned); the End is the last step. From 1280 the cover's two parts hold the lead left and
the rest of the day's rows right; the End holds its closing words left, held in view, and the recap right. The swipe
is the phone's; desktop steps by the foot and the arrow keys.

## Anatomy

DOM (D's `ui-today.js`): `.td-front` > `article.cv` (the lead) + `.td-side` > `ol.rest[start=2]` + `p.facts.td-ed`; the
sequence `article.td-seq` + `nav.seqfoot`; the End `.td-end` > `section.end[aria-labelledby=end-h]` (`h2`,
`p.facts`, `p.body`, `.btn-row`) + `ol.rest.td-recap`, then the chart.

| part | token |
|---|---|
| edition head (spec 01) | `Today · {date}` and the provenance line `{n} stories · about {m} min · updated {HH:MM}`; not yet drawn in D (Open) |
| progress (spec 01) | `{k} of {n} read`, plain text beside the provenance line once one item is read; not yet drawn in D |
| the list | `ol.rest`, `primitive.space.7` above, a `primitive.stroke.hairline` rule in `semantic.{theme}.hair` at its top |
| edition line (D) | `p.facts.td-ed`: `{n} stories · updated {time}` after the rows, `semantic.role.meta`, `ink-3`, `primitive.space.4` above |
| read mark | "Read" on a row opened in this visit ([`story-row.md`](story-row.md)) |
| sequence foot | `nav.seqfoot`, `primitive.space.8` above, a hairline at its top: Previous (outlined; "Today" at k = 1), `{k} of {n}`, Next (main; End after the last) ([`button.md`](button.md)) |
| end block | `section.end`: a `primitive.stroke.rule` ink rule on top (`primitive.space.8` above it on the End page); fades in on `primitive.duration.fade` |
| end heading | `h2` "You're up to date": `semantic.role.head-bare` on a phone, `head-d` from 1024, record 500; another script steps `6` · `8`, an Indian script at leading 1.45 (no token, Open), Urdu at `primitive.lineHeight.urdu-head`, from 1024 `urdu-head-desktop` |
| end facts | `p.facts`: the day · `{n} of {n}` · `updated {time}`, separators only between two parts on a line |
| follow prompt | `p.body` `Follow a story and its changes appear here.`, `ink-2`; the empty form of spec 01's Your stories slot |
| actions | `.btn-row`, `primitive.space.5` above: `Tell me when tomorrow's edition is ready` (main), `Share today's edition` (outlined, with its icon) and its `role="status"` line |
| recap | `ol.rest.td-recap`, rows 1 to n, `primitive.space.7` above |

## Variants

- **The cover** (`today.html`): the lead, rows 2 to n, the edition line, then "Everything reported today".
- **One happening open** (`?view=seq&i=k`): the item's cover, its brief, the way to its record, its story with
  Follow, then the foot. Each step moves focus to the step's `article` (`tabindex="-1"`) without scrolling.
- **The End** (`?view=end`): the end block, the recap of all n rows (counts, Read marks, lens marks), then the chart.
- **Spec 01's other end forms**, not yet drawn in D: Your stories (up to three followed stories, `{k} new since you
  read` or `Nothing new since {day HH:MM}`, then `Following →`); `· {m} min` for one sitting under 15 minutes;
  `You'll be told at {HH:MM}.` with `Change` once the daily notice is on; yesterday's edition's end (`You're up to
  date with yesterday`, `Tell me when today's edition is ready`, no Share).
- **Under a lens**: the items are marked, never reordered; the masthead prints `{Lens} reads {k} of {n}` or `No
  {Lens} reading today` on the cover and the End only.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`edition-row`: one step of the sequence, a story row, and its foot, Previous (`Today` at k = 1) · `{k} of {n}` ·
Next). The row presses as a story row (instant, no scale); the foot's buttons press as buttons do. Every press is
held at least `--t-press-min`. Reduced motion: every duration 0 and every scale 1, so a step prints at once and a
busy ring stands at its reach.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the `edition-row` block; D's cover, sequence and End |
| hover | gated to `(hover: hover) and (pointer: fine)`: the row's headline underlines (`--underline`, `--underline-offset`, `currentColor`); the foot's outlined Previous takes `--flood-hover`, Next its main hover ([`button.md`](button.md)) | [hover](../interaction/prototype.html?pin=edition-row:hover) |
| pressed | the row: `--flood-row`, instant; the foot's buttons: `--flood-press` and `--press-scale` over `--t-squash` | [pressed](../interaction/prototype.html?pin=edition-row:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` halo round each row and each button | [focus](../interaction/prototype.html?pin=edition-row:focus) |
| disabled | does not apply: no reading component is ever disabled. At k = 1 Previous becomes "Today", never an unavailable button; a control inside uses `aria-disabled` ([`button.md`](button.md)) | the foot at k = 1 |
| busy | a step loading: one skeleton row in the step's place, "Loading" in the area's one status element, and the pressed button's ring out to `--busy-reach` over `--t-busy`, `aria-busy`. The edition loading: the day's heading in place and three skeleton rows, the region `aria-busy="true"`, its blocks `aria-hidden`, "Loading" in the same status element, which sits outside the skeleton (DESIGN.md Numbers; spec 01 Loading, amended). Follow while its state loads shows `Follow` with `aria-busy` ([`follow-control.md`](follow-control.md), [busy](../interaction/prototype.html?pin=follow:busy)) | [busy](../interaction/prototype.html?pin=edition-row:busy); D's three rows (phase-2b §9) |
| selected | does not apply: no item is chosen; where the reader is, is said by `{k} of {n}` and by "Read" | |
| done | after a step: the step's `article` prints (`--t-fade`) and takes focus (`tabindex="-1"`) without scrolling, so its headline is announced; `{k} of {n}` is said once in the polite status. A failed step brings back the article it was on | [done](../interaction/prototype.html?pin=edition-row:done) |
| empty | `No edition today.` in the text voice (`semantic.role.body`, `ink`) under the heading, written into the same status element that said "Loading", and no edition list; the chart beneath under its own heading when its own request succeeded (spec 01, Empty) | D's `?state=empty`; D fills the status 150 ms after paint, not as the change from loading |
| error | does not apply — to the row or the foot: they fail with their edition. `Today's edition could not load.` is written into a pre-existing `role="alert"` line, with Try again beside it; nothing from the failed load; the chart has its own request. Try again stays in place, `aria-busy` and `aria-disabled` while it retries; on success focus goes to the lead's headline, the first visible heading (`tabindex="-1"`, the focus ring shown; never the hidden `h1`), on failure the line and focus stay | D's `?state=error` (both requests failed) |

Arrive and leave do not apply: the edition sits in the page. A quiet day prints what there is (`3 stories`, three
items, `3 of 3`), never padded. Not ready yet (with and without yesterday's), finished earlier today, changed since
read and offline are spec 01's page states, not states of the row or the foot (Open).

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; the end buttons keep 8 px apart (206.9 × 44, phase-2b §2), and a row of buttons wraps rather than shrink ([`button.md`](button.md)); the foot's controls 8 px apart |
| compact | one column: cover, rows, edition line, chart; the sequence one happening per screen; the End heading at `head-bare` |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | one column from 1024 to 1279, the bar in the mast; end heading at `head-d`; end buttons 12 px apart |
| expanded-wide | the cover's two parts (lead left; photograph, rows and edition line right); the End's closing words sticky on the left, the recap right |

## Content rules and limits

- The edition holds five to seven items (spec 01, rule 1); a quiet day fewer, never padded. `n` is the number shown.
- `{m}` is the document's reading time; the time taken is measured. Either is left out rather than guessed.
- Your stories sits in the end block and outside the count, so `{n} of {n}` means the same n for everyone.
- `{k} of {n} read` is restored from this device's read marks; which items were read never leaves the device.
- An item is read once its last line has scrolled above the viewport's middle, or it was opened; the edition is
  finished when half the end block has been on screen for one second (spec 01, rule 3).
- In Hindi, Kannada and Urdu, `{k} of {n}` and `{n} of {n}` follow the language's order ("{n} में से {k}").
- The End heading in another script sets at step `6` · `8`; in Urdu at weight 400, least clear ink gap 10.92 /
  9.01 / 4.11 / 4.91 px at 320 / 390 / 768 / 1440 (phase-2b §9). Right to left, the foot, its arrows and the swipe
  mirror; a headline in the other direction aligns to the page's start edge (DESIGN.md Type).

## Accessibility

- **Structure.** Today's `h1` is "Today · {date}" (hidden in D). The lead `article.cv` stands before `ol.rest
  [start=2]`, named `Today's edition, stories 2 to {n}`; rows are `h2`. The recap is named `Today's edition, {n}
  stories`, rows `h2`. The sequence's step is an `article` labelled by its headline (`aria-labelledby`) and
  described by its foot's `{k} of {n}` (`aria-describedby`); the foot a `nav` named `Today's edition, {n} stories`.
- **The end block** is a `section` labelled by its `h2`; reaching it moves no focus.
- **Progress.** `{k} of {n} read` is plain text, not a live region, so it never announces while the reader scrolls.
- **Keyboard.** ← and → step through the sequence (ignored in a field or an open dialog); Back walks the steps.
- **Focus ring and halo** as every row and button; **focus not obscured (2.4.11)** by `scroll-padding-block-end`.
- **Target and gap.** End buttons 206.9 × 44, 8 px apart at 320 and 390, 12 at 768 and 1440; the foot's smallest
  control 72.9 × 44, 8 px apart at 320 (phase-2b §2).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll on the cover, the sequence, the End, empty, error or
  loading at 320, 195 css px or 200% text (phase-2b §4); under the 1.4.12 text spacing at 390 in en, hi and ur,
  Today has no sideways scroll, no clipped and no overlapping text (phase-2b §9).
- **Contrast** (dark · light; DESIGN.md table, phase-2b §3): heading, ink on ground 16.63 · 16.30; facts, ink-3
  on ground 5.83 · 5.27; follow prompt, ink-2 on ground 8.37 · 6.85; main button, ground on ink 16.63 · 16.30.
- **Reduced motion.** The step slide (`primitive.duration.step`) and the end block's fade (`primitive.duration.fade`)
  are instant.

## Right and wrong uses

Right:
- The cover, then rows 2 to n, then the chart under its own heading.
- "You're up to date" with the day, `{n} of {n}` and the update time, then Tell me and Share.
- A quiet day of three items printed as three, `3 of 3`.
- At step 1 the foot's left control reads "Today" and goes back to the cover.

Wrong:
- Yesterday's edition in place of an empty one, or an empty edition that still prints its list.
- An estimated reading time when the document carries none.
- Your stories counted in `{n}`.
- An item moved under the reader's hand when the edition changes (spec 01, rule 8: the reader pulls it in).
- Previous drawn as an unavailable button at step 1.

## Native note

- **Sequence.** A horizontal pager (`TabView(.page)` / `HorizontalPager`): the swipe and slide are the pager's own;
  the End is its last page (pages/today.md). A hardware-key step jumps.
- **Finished.** The "half the end block for one second" rule needs a visibility observer on the end block's view.
- **Offline** (the app only): `You are offline.` / `This is the edition saved at {HH:MM}.` then the saved edition.
- **Share.** The system share sheet; the status line in place, never a toast.
- **Re-measure on a device:** the pager's flick threshold; the End heading at the largest Dynamic Type size; 44 pt
  targets in the foot.

## Open

- Edition head (`Today · {date}` visible, `{n} stories · about {m} min · updated {HH:MM}`): not yet drawn in D:
  gallery, phase 4a. D hides the `h1` and prints `{n} stories · updated {time}` after the rows.
- `{k} of {n} read`: not yet drawn in D: gallery, phase 4a.
- End block's missing lines (Your stories, `· {m} min`, `You'll be told at {HH:MM}.` with `Change`): not yet drawn
  in D: gallery, phase 4a. D adds the recap of the n rows, which stays.
- The noun the edition counts its items by: `{n} stories` and `stories 2 to {n}`, while a story runs over days
  (DESIGN.md Open items; T-046).
- **The page heading moves between states:** D hides the `h1` "Today · {date}" on the cover and shows it on
  loading and empty, so it vanishes when the edition arrives, and the masthead prints the day a second time. One
  rule for every state (hidden, as D's cover, or visible, as spec 01's edition head) is phase 4a's, with the
  edition head.
- Spec 01's Copy line "`Record`, `lens` and `coverage` do not appear on this surface" contradicts its rule 17 and the
  bar named "Lens" (no ruling yet; T-046).
- The End heading's leading 1.45 in an Indian script is not a token (phase 4a); Urdu takes the Urdu tokens.
- Not ready yet, finished earlier today, changed since read, offline, a muted subject, the chart's own error with the
  edition loaded: not yet drawn in D: gallery, phase 4a. Follow loading and failing are drawn in the reference
  prototype ([`follow-control.md`](follow-control.md)).
