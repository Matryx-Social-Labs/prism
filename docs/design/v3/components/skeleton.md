# Skeleton

## Purpose

A skeleton stands where content will be while it loads: a few still blocks in the shape of rows, a little lighter
than the page, announced to assistive technology as loading. It holds the place of the content only; the page's own
chrome (the masthead, the lens bar, Today's heading, search's field) stays real and usable around it. It never moves:
no shimmer, no pulse, no loop (DESIGN.md, Motion: "Nothing loops, nothing shimmers"). When the content arrives it
takes the skeleton's place at once. It also stands under a lens's brief while that reading is being written, after
the sentence that says so.

## References

File: `~/prism-program/design-refs/components/skeleton.md` (6 mobile, 5 desktop; stills only: Mobbin cannot show a
shimmer, and D animates nothing here).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Garmin Connect | blocks in the shape of the rows, on a dark ground | nothing |
| mobile | Swiggy | blocks matching the real rows' geometry | the 8 px rounded thumbnail (records are cut square) |
| mobile | Bluesky | a row's anatomy as blocks: lines of falling length | the avatar |
| mobile | Perplexity | the tabs stay live while the content loads | the gradient sweep |
| mobile | Particle News | | one large card for the lead: no card here |
| desktop | Headspace | blocks under a live header | the grid of tiles |
| desktop | ElevenLabs | row blocks under live filters (search's field stays) | nothing |
| desktop | Babbel | a few blocks, not a screenful | nothing |
| desktop | Midday | the rail stays live | the card blocks |
| desktop | Fabric | | the list and the reading pane both as skeletons: D draws no pane while loading |

**Phone and desktop.** The same blocks on both, in the column the content will take: one column on a phone, the
reading or search column on desktop. The chrome stays real on both. From 1280 search draws no detail pane while it
loads, so there is no pane skeleton.

## Anatomy

DOM: `p.vh[role="status"]` "Loading" (the area's one status, a sibling before the region), then
`div.loading[aria-busy="true"]` > one `span[aria-hidden="true"]` per row, each holding three `i.skel`. No role and no
text inside the region.

| part | token |
|---|---|
| region | `display: grid`, rows `primitive.space.5` apart |
| announcement | the area's status `p.vh[role="status"]`, present and empty from first paint; "Loading" (D's string, translated) is written into it, visually hidden |
| block | `semantic.{theme}.raised-2` fill, corners `primitive.radius.record`, height 1em of the text voice |
| one row | three blocks: 92% of the column by 1.4em; 64% by 1.4em, 6 px below; 40% by 1em, 12 px below (inline styles in ui.js; no token, Open 1) |
| no edge, no line | a block has no outline, no hairline and no shadow |
| no motion | no transition and no animation of its own; no duration token applies |

## Variants

- **A list loading.** Three rows: Today's edition and search's results (`UI.loading(3)`), and, in the build, the
  story's timeline (`pages/story.md`). Spec 01's Loading is three rows' worth too (amended 2026-12-11).
- **A reading being written.** One row under the brief's label; `Writing the {Lens} reading…` is the brief's own
  status (`p.bnote[role="status"]`), and the row carries none, so one status is announced, never one inside another
  ([`lens-switch.md`](lens-switch.md)).
- **No photograph form.** A photograph never has a skeleton, plate or placeholder (DESIGN.md, Colour); it appears when
  it has loaded, with no fade.

## States

| state | what it looks like | in D |
|---|---|---|
| default | the blocks, still, on `--raised-2`, in the content's place | drawn (`state=loading` on Today and search; component sheet: Loading) |
| hover | does not apply: not interactive | |
| pressed | does not apply: not interactive | |
| focus | does not apply: holds nothing focusable and is not a Tab stop | |
| disabled | does not apply: nothing in it can be used, and no reading component is ever disabled | |
| busy | it is the busy form of the region it stands in: the region carries `aria-busy="true"` and the area's status says "Loading". The prototype draws it as search's results, the edition, a sheet's body and the results under a busy search field | [results](../interaction/prototype.html?pin=search-result-row:busy) · [edition](../interaction/prototype.html?pin=edition-row:busy) · [sheet](../interaction/prototype.html?pin=sheet:busy) · [search field](../interaction/prototype.html?pin=search-field:busy) |
| selected | does not apply: nothing in it is chosen | |
| empty | the load found nothing: the skeleton gives way at once to the empty sentence, written into the same status ([`empty-and-error.md`](empty-and-error.md)) | drawn as the separate state |
| error | the load failed: the skeleton gives way at once to the error line, written into the area's alert, with Try again | drawn as the separate state; Try again: [pin](../interaction/prototype.html?pin=outlined-button:error) |

The content replaces the blocks at once, never by a crossfade (DESIGN.md has no motion for it, and a duration not in
its table is not used).

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the blocks' widths are shares of the column, so they fit at 320 ([phase-2b.md](../measurements/phase-2b.md) §4: Today loading, 0 px sideways scroll) |
| compact | as compact-narrow |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | in the column the content takes (`component.shell.search-column` on search) |
| expanded-wide | as expanded; no pane skeleton |

At 200% text the blocks grow with the text (em) and nothing clips.

## Content rules and limits

- **No words, no numbers inside a block**, no sample headline and no fake count.
- **Where it stands.** In the place of what is loading, and only there: under Today's heading, under search's field
  and chips' place, in the timeline's place under a story's header. Chrome and content that has arrived stay drawn.
- **How many.** Three rows, on Today, on search and under a story's header; one under a brief. Never a screenful: an
  edition is never padded, so more rows than a quiet day holds would promise items that may not come.
- **Right to left.** Blocks are block-level with share widths, so they start at the page's inline start: the right in
  Urdu.
- **Scripts.** The blocks take the text voice's em, not a script's leading, so an Urdu or Kannada row lands taller
  than its skeleton (Open 4).

## Accessibility

- **Announced (4.1.3).** Each area has one persistent, visually hidden `p.vh[role="status"]`,
  present and empty from first paint. Loading writes "Loading" into it; the outcome's words then replace "Loading"
  in the same element (the empty sentence; on search, the count of what was found). The visible empty sentence is a
  separate plain `p.body.msg` with no role, whose words are also written to that status, so a reader hears
  "Loading" and then the sentence once. A region inserted with its text is often not announced, so neither is
  (specs README, rule 6). Never a status inside a status. The region is `aria-busy="true"` and its blocks are
  `aria-hidden`. Measured: three rows, each `aria-hidden`, no status
  inside the region, one status in main ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Keyboard and focus.** Nothing to reach; focus stays where it was. Once the content arrives, focus is not moved.
- **Targets.** None.
- **Contrast.** A block, raised-2 on ground: 1.16 dark, 1.12 light ([phase-2b.md](../measurements/phase-2b.md) §3). No 3:1 is required: a block is
  neither content nor a control. The state is carried by the announcement; on screen it has no word (Open 3).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 390, 200% text or 195 css px ([phase-2b.md](../measurements/phase-2b.md) §4).
  The blocks hold no text, so text spacing does not change them.
- **Reduced motion.** Nothing moves in any mode, so nothing changes.
- **Forced colours.** Backgrounds are dropped there, so the blocks vanish; the announcement stays (Open 4).

## Right and wrong uses

Right:
- Three still rows under Today's heading while the edition loads, the masthead and the lens bar usable.
- The field holding the query, three rows under it, while a search runs.
- `Writing the {Lens} reading…`, then one row, in the brief.

Wrong:
- A shimmer, a pulse or a sweep across the blocks.
- A skeleton over the whole page, the masthead or the lens bar included.
- A block where a photograph will be.
- A skeleton that stays when the load has failed or found nothing.

## Native note

- **Drawing.** The same still blocks as plain views, or the platform's placeholder form without its animation: iOS
  `.redacted(reason: .placeholder)` with no shimmer added; Compose's placeholder with no highlight. A lazy list keeps
  its real header (the masthead, the field) as its first item.
- **Announced.** One accessibility element named "Loading" (iOS `accessibilityLabel`, posted once as an announcement;
  Android `contentDescription` with a polite live region; React Native `accessibilityState={{ busy: true }}`).
- **Reduce Motion** changes nothing: nothing moves.
- **Re-measure on a device:** the block against OLED black (1.16 in the browser); the blocks against a real row's
  height at Dynamic Type sizes in Kannada and Urdu.

## Open

1. **No token** for a row's three block widths and heights or their 6 px and 12 px gaps (inline styles in ui.js).
   Phase 4a, with T-084.
2. **Spec 01's provenance line** has a loading state of its own that D does not draw: not yet drawn in D: gallery,
   phase 4a.
3. **No visible word.** Every state is said in words (DESIGN.md, Fixed truths), but the loading word is hidden and the
   blocks hold 1.16 · 1.12 against the ground. Whether "Loading" shows on screen is phase 4a.
4. **The blocks' shape.** D's row skeleton has no block in the count column, so a row's figure arrives in empty
   space, and Today's skeleton has no shape for the cover, which arrives first and largest; whether they hold those
   places, and the forced-colours form: not yet drawn in D: gallery, phase 4a. How much taller an Urdu or Kannada
   row lands than its skeleton: not measured, phase 4a.
5. **When it shows.** No delay is set before a skeleton appears, so a fast load flashes it. Phase 4a.
