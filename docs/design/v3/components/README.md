# Component specifications, Design System v3

Direction D, "Night edition with glass lenses" (D-24). Task T-082. [`DESIGN.md`](../../../../DESIGN.md) is the law:
a spec here may add detail and may not contradict it. Where D's pages (`../directions/d/`) and DESIGN.md disagree,
DESIGN.md wins and the spec lists the difference under **Open**. Values are named by their path in
[`design/tokens.v3.json`](../../../../design/tokens.v3.json); `{theme}` in a path means `dark` or `light`, and a rule
names both themes' figures. Measured figures come from the token check (`node docs/design/v3/tokens-check.mjs`, the
contrast table in DESIGN.md), from `system.md` §3, or from the phase 2a and 2b measurements in the repo,
[`../measurements/phase-2a.md`](../measurements/phase-2a.md) and [`../measurements/phase-2b.md`](../measurements/phase-2b.md),
cited by file and section (the fix round's figures are phase-2b §9).
The page behaviour notes in [`../pages/`](../pages/) are reused, never restated differently.

## Index

| file | what it covers | phase | state |
|---|---|---|---|
| [`text-styles.md`](text-styles.md) | the three voices and every type role, per script | 2a | written |
| [`button.md`](button.md) | the main action, the outlined action, the quiet text control | 2a | written |
| [`chip.md`](chip.md) | the filter chip row and its "{n} more" control | 2a | written |
| [`navigation.md`](navigation.md) | the masthead, the five destinations, Menu, the top bar, the rail, the skip link | 2a | written |
| [`lens-switch.md`](lens-switch.md) | the lens bar, its panes, the drop, its compact form, and the lens reading | 2a | written |
| [`sheet.md`](sheet.md) | the sheet (Menu, Who reported it, the lens choice, a chip row's rest) | 2a | written |
| [`toast.md`](toast.md) | the toast | 2a | written |
| [`story-row.md`](story-row.md) | a row of a list: the count column, the headline, whose it is, the facts, the marks | 2b | written |
| [`lead-item.md`](lead-item.md) | the edition's lead: the photograph, the headline, the count and its languages, the quote | 2b | written |
| [`edition-item.md`](edition-item.md) | the edition's list after the lead, and its end block | 2b | written |
| [`coverage-indicator.md`](coverage-indicator.md) | coverage as a count and a sentence, and "Who reported it" | 2b | written |
| [`count-and-meta.md`](count-and-meta.md) | the count's two forms and the line of facts | 2b | written |
| [`quote.md`](quote.md) | a quote and reported speech, with their one attribution form | 2b | written |
| [`timeline.md`](timeline.md) | the timeline item and the day header | 2b | written |
| [`search.md`](search.md) | the search field and the result groups | 2b | written |
| [`skeleton.md`](skeleton.md) | the loading blocks | 2b | written |
| [`empty-and-error.md`](empty-and-error.md) | the empty and error states | 2b | written |

Later batches (2c partly built, 2d new) add rows here and follow the template below.

## Decisions every spec carries (orchestrator, phases 2a and 2b, and the 2b fix round)

These are rules, not proposals; DESIGN.md states each one first, and each spec repeats the ones that touch it.

1. **Lens bar compact form, by fit.** When the lens names do not fit, the bar becomes one full-width control (the
   chosen lens's shape and name, a disclosure icon, no drop) that opens a sheet of plain rows: the same radio
   group. Fit decides, never a breakpoint; the bar never scrolls.
2. **Navigation never scrolls or clips.** Destinations that do not fit move behind Menu; any that fits is shown.
   When Following is behind Menu, its count moves onto Menu.
3. **Names on glass hold 4.5:1** over pure black and pure white in both themes, enforced by the token check. The
   glass fill (72%) over a tone-mapped backdrop is the treatment (`semantic.{theme}.glass.fill`,
   `semantic.{theme}.glass-tone`); measured worst pixel 5.31 dark, 5.05 light.
4. **Focus is the ring plus a ground-coloured halo** (`primitive.stroke.ring-halo`). The halo is a hard band of
   ground, not a shadow. On a row the ring is drawn on the row. Focus never lands under the floating bar
   (`scroll-padding-block-end`); the bar floats over content at rest, and the page's end padding clears the last
   row.
5. **The lens bar follows the masthead** in the DOM and in focus order on every page, though on a phone it is drawn
   at the foot, because the lens changes how everything below it reads.
6. **Slot shapes:** slot 5 a portrait rectangle, slot 6 a landscape rectangle, 1.5 px corners (`rect-portrait`,
   `rect-landscape`); both open for the founder. A lens without a shape does not ship.
7. **Lens names are translated strings.** D prints English only because the product has no translated strings
   yet: an Open item for T-046, not a rule.
8. **A locked lens shows a word**, not only an icon. Following's count is a number in the text voice; a chip row
   stays on one line and "{n} more" opens the rest in a sheet (DESIGN.md Density).
9. **The current or chosen item** (a destination, a rail item, a sheet's row, a chip) carries a 2 px ink edge in
   every language, never tone alone.
10. **A toast** is `role="status"`, 5 s, holds no control and never takes focus, and is allowed only when the same
    news also shows in place. Share does not toast: it confirms with a status line in place and reports a failure
    with a `role="alert"` line. Follow may toast.
11. **Separate controls keep at least `primitive.space.2` (8 px) apart** (a house rule, stricter than WCAG 2.5.8).
    Segments of one control may abut when each is at least 44 px.
12. **A control's leading is a token** (the control leading in Latin; the script's own under `:lang()`), never a
    fixed 1 or 1.2. Sizes that hold text are rem; bars use `min-height`. A chip's press under reduced motion
    shows by colour.
13. **Motion is DESIGN.md's table.** No scan line; "{Lens} reading" appears on `primitive.duration.lens-read`; the
    sheet slides in from the foot and leaves the same way.
14. **Accessibility sections name** 1.4.10 (reflow at 320 css px), 1.4.12 (text spacing) and 2.4.11 (focus not
    obscured) where they apply. Under 1.4.12's values nothing overlaps: a line wraps or its gap grows (a report's
    time column on a record grows with its time and keeps `primitive.space.2` before the outlet's name, so its
    25 overlaps in Hindi and Urdu are 0, [phase-2b.md](../measurements/phase-2b.md) §9).
    Chip filtering announces its result count in a polite status. Follow says its state by its changing word, with
    no `aria-pressed` ([`button.md`](button.md)).
15. **A chosen chip** is marked by its 2 px edge, weight 600 and `aria-pressed="true"`, never by its fill alone
    (the fill is 1.25 dark, 1.16 light against the ground, [phase-2a.md](../measurements/phase-2a.md) §3).
16. **Focus order is DOM order.** No `tabindex` above 0.
17. **The count has two forms** (phase 2b). Where a figure leads (the lead, a record, a row), `{k} of the {N}
    outlets Prism reads`, with the languages on their own line (`{l} languages`, then each name in its own script);
    a row prints the figure with "outlets" under it and that sentence as its label. Where none leads (a timeline
    entry), `Reported by {k} outlets in {l} languages`. At k = 1 the count gives way to the words: a row, the cover (Today
    and search's pane), a record's head and a story's Latest block print "One source so far" once, with its line-form mark, and
    no figure, "outlet" or second label repeating it; the accessible name says it once. The final strings are
    T-046's.
18. **The lens mark reads `{Lens} reading`**, so "Read" keeps one meaning on a row (the visited mark). The scope
    strings (`{Lens} reads {k} of {n}`) and the token `primitive.duration.lens-read` are unchanged.
19. **Rows look count-first; the headline is first in the DOM.** The grid draws the count in the leading column;
    reading order is headline, whose headline, facts, count. The rows of a list abut (each at least 44 px, one
    target per row) and share one count column, as wide as the widest figure plus `primitive.space.3` and never
    narrower than `component.row.figure-column` (one exception: from 1280 Today's chart, in two columns, sizes a
    count column per row by the same formula). No hairline between rows where a count column leads (search's
    report rows included); rows without one (search's stories) keep theirs.
20. **No reading component is ever disabled.** What is unavailable is left out or said in words; a control inside
    one (Follow, Tell me, Share, Try again, Clear) uses [`button.md`](button.md)'s `aria-disabled` form.
21. **No photograph fade.** A photograph appears when it has loaded; nothing in D fades it ([phase-2b.md](../measurements/phase-2b.md) §7).
22. **Today's empty state** is "No edition today." with the chart beneath when the chart's own request succeeds;
    the edition's own list is not printed. Every empty sentence, search's too, takes one typography: the text voice
    at `semantic.role.body` in ink.
23. **Headline leading per script, and right to left.** Indian scripts 1.42 on a cover or record (1.35 from 1024)
    and 1.55 on a row; Urdu raised to 2.2 on a phone and on every row, 2 from 1024 on a cover or record, an Urdu
    quote `primitive.lineHeight.urdu-quote` and a record's Urdu report headline `primitive.lineHeight.urdu-report`
    (`primitive.lineHeight.*`; least clear gaps in DESIGN.md, Type, and [phase-2b.md](../measurements/phase-2b.md) §9). No `:lang(ur)` rule sets a
    literal leading; the token check fails on one. The reading components set every side with logical properties;
    a physical pair stands only beside its `:dir(rtl)` or `[dir="rtl"]` twin.
24. **A quote is verbatim or absent,** with its speaker and the outlet that printed it, in one attribution form. No
    reference shows an outlet or a time on a quote: those are this product's rules. It is printed in the language
    the article printed it; there is no translated quote. It appears on the edition's lead, each sequence happening
    and a record's "Exact words", never on rows 2 to n ([`quote.md`](quote.md)).
25. **A skeleton never loops.** D animates nothing there: no shimmer, no pulse.
26. **The search field scrolls its own text** when the query is longer than the field (measured: it clips at 200%
    text at 320); the hidden tail stays Open (a11y M4). Its edge is `ink-3`, a control's boundary at 3:1; its input
    takes the interface `lang` and `dir="auto"`. The selected result in search's pane takes the 2 px ink edge at its
    inline start beside the flood (decision 9), with `aria-current="true"` on its link.
27. **Other-direction text** (a headline, quote or name that runs the other way from the page) keeps its own `dir`
    but aligns to the page's start edge (`text-align: match-parent`), so it stays with its row ([phase-2b.md](../measurements/phase-2b.md) §9).
28. **Counts inside a sentence are in the text voice,** never mono, `{k} of {n}` included; mono is for times and
    `[n]` only.
29. **States are announced from elements that were already there.** Each area has one persistent, visually hidden
    `role="status"` from first paint: loading writes "Loading" into it, the outcome's words replace it. The visible
    empty sentence is a separate plain element whose words are also written to that status. A loading
    region is `aria-busy="true"` with `aria-hidden` blocks, three rows, and holds no status of its own; never a status
    inside a status. An error writes its line into a pre-existing `role="alert"`. Try again stays in the DOM, busy in
    place; on success focus goes to the region's first visible heading (`tabindex="-1"`, the focus ring shown; on
    Today the lead's headline, never the hidden `h1`).
30. **"Not counted yet" is printed alone,** in the figure's place, with no dash beside it.

## Size classes

DESIGN.md names the classes (spec 05: width alone decides) and what D has built inside them. Every spec uses these
five names:

| class | width | what DESIGN.md fixes |
|---|---|---|
| compact-narrow | under 375 | the five sit closer, the bar's segments narrow (`component.lens-key.width` narrow override) |
| compact | 375 to 599 | the phone form |
| medium | 600 to 1023 | **phase 3** designs it; until then D uses the phone form, which spec 05 rule 8 does not allow |
| expanded | 1024 to 1279 | the 88 px masthead, the bar docked, the rail |
| expanded-wide | from 1280 | the detail pane; the scope on one line |

## The template

Every spec has exactly these sections, in this order. Aim for 120 to 200 lines.

1. **Purpose.** One paragraph: the job the component does, in words a first-time reader understands.
2. **References.** Link the design-refs file (`~/prism-program/design-refs/components/<name>.md`). Name three or
   more mobile and three or more desktop references by app, each with what is taken and what is left. State how
   the component differs between phone and desktop.
3. **Anatomy.** Each part, mapped to token names (not raw values). Where no token exists, say so here and list it
   under Open.
4. **Variants.** Each variant, when it is used, what differs.
5. **States.** A table with a row for each of: default, hover, pressed, focus, disabled, busy, selected, empty,
   error. Every row is filled, or reads "does not apply" with the reason.
6. **Sizes per size class.** The five classes above. Medium may say "phase 3" only where DESIGN.md defers it.
7. **Content rules and limits.** Maximum lengths (only those DESIGN.md or D fix; never an invented number),
   truncation or wrap, Devanagari, Kannada, Urdu and right to left, the worst cases.
8. **Accessibility.** Role, accessible name, keyboard, focus ring, target size and gap, contrast pairs by token
   with the measured ratio and its source, reduced motion.
9. **Right and wrong uses.** Three to five of each, concrete.
10. **Native note.** What differs in the mobile app: the native equivalent of each web technique, platform limits,
    what must be re-measured on a device.
11. **Open.** Anything undecided, with the phase that settles it. A state not drawn in D reads "not yet drawn in
    D: gallery, phase 4a". A difference between D and DESIGN.md is listed here.

## Rules of writing

Plain declarative sentences. No marketing voice. No invented numbers, sample counts or example headlines beyond what
D's pages already show. Lens names are never listed as a fixed set: write `{Lens}`. No prism imagery language.
