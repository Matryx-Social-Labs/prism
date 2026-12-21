# Component specifications, Design System v3

Direction D, "Night edition with glass lenses" (D-24). Task T-082. [`DESIGN.md`](../../../../DESIGN.md) is the law:
a spec here may add detail and may not contradict it. Where D's pages (`../directions/d/`) and DESIGN.md disagree,
DESIGN.md wins and the spec lists the difference under **Open**. Values are named by their path in
[`design/tokens.v3.json`](../../../../design/tokens.v3.json); `{theme}` in a path means `dark` or `light`, and a rule
names both themes' figures. Measured figures come from the token check (`node docs/design/v3/tokens-check.mjs`, the
contrast table in DESIGN.md), from `system.md` §3, or from the phase 2a, 2b and 2c measurements in the repo,
[`../measurements/phase-2a.md`](../measurements/phase-2a.md), [`../measurements/phase-2b.md`](../measurements/phase-2b.md),
[`../measurements/phase-2c.md`](../measurements/phase-2c.md), [`../measurements/phase-2d-i.md`](../measurements/phase-2d-i.md) and
[`../measurements/phase-2d-ii.md`](../measurements/phase-2d-ii.md), cited by file and section (phase 2b's fix round is
phase-2b §9; phase 2c's sections are cited by name, its fix round is "Fix round").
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
| [`state-marker.md`](state-marker.md) | the state line: one source and its ring, provisional, quiet, Read, corrected and the record's Corrections section; moving is a fact | 2c | written |
| [`report-list-item.md`](report-list-item.md) | the report row in a record's "Who reported it": time, outlet, the outlet's headline, same tab | 2c | written |
| [`follow-control.md`](follow-control.md) | Follow on every surface, its states, the panel it opens, the limit panel, the first-follow ask, after the press | 2c | written |
| [`form-inputs.md`](form-inputs.md) | the text field, the select, the switch, choice rows (single and multiple); the search field stays in search.md | 2c | written |
| [`photograph.md`](photograph.md) | the publisher's photograph: cover, record band, search's pane; the masks, the credit said once, the failed load | 2c | written |
| [`dialog.md`](dialog.md) | not a component of its own: the sheet's task variant and spec 02's anchored panel; the close rule | 2c | written |
| [`link.md`](link.md) | the five link forms, the one underline set, what underline means, no visited style | 2c | written |
| [`icon-button.md`](icon-button.md) | not in this system: where each need goes, the quiet control with icon | 2c | written |
| [`tabs.md`](tabs.md) | not in this system: no tabs, no segmented control but the lens bar; where each need goes | 2c | written |
| [`settings-row.md`](settings-row.md) | the row of `/you` and its ledger: onward, switch, select at once, Change, fact, state line, choice rows at once, Sign out | 2d-i | written |
| [`language-picker.md`](language-picker.md) | spec 04's two questions: the onboarding step, the `/you` rows, the `Read the news in` sheet | 2d-i | written |
| [`notification-explanation.md`](notification-explanation.md) | spec 03's offer, the explanation sheet and its blocked and email forms, the state on `/you` | 2d-i | written |
| [`plan-card-and-paywall.md`](plan-card-and-paywall.md) | `/plus`'s plan rows, the wall where a free allowance ends, the upgrade sheet, the plan on `/account`, cancelling | 2d-ii | written |
| [`audio-player.md`](audio-player.md) | podcast clips with their transcript, Now playing, read-aloud | 2d-ii | written |
| [`share-card.md`](share-card.md) | Share and its status line; the record, quote, story and brand cards | 2d-ii | written |

Phase 2c's nine partly built components and phase 2d's six new ones are written; their measurements are in
[`../measurements/phase-2d-i.md`](../measurements/phase-2d-i.md) and
[`../measurements/phase-2d-ii.md`](../measurements/phase-2d-ii.md), and the pages' behaviour in
[`../pages/settings.md`](../pages/settings.md), [`../pages/plus.md`](../pages/plus.md),
[`../pages/account.md`](../pages/account.md) and [`../pages/record.md`](../pages/record.md). Later batches add rows
here and follow the template below.

## Decisions every spec carries (orchestrator, phases 2a, 2b, 2c, 2d-i and 2d-ii, and their fix rounds)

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
    with a `role="alert"` line. Follow toasts "Following" and an unfollow "Unfollowed.", neither with a control (R3 3C; the control in place is
    the undo). A failed save is
    never a toast: the control returns to its earlier word and "That did not save. Try again." stands beside or under it as a
    `role="alert"` state line, the control the retry (ruling C1).
11. **Separate controls keep at least `primitive.space.2` (8 px) apart** (a house rule, stricter than WCAG 2.5.8).
    Segments of one control may abut when each is at least 44 px.
12. **A control's leading is a token** (the control leading in Latin; the script's own under `:lang()`), never a
    fixed 1 or 1.2. Sizes that hold text are rem; bars use `min-height`. A chip's press under reduced motion
    shows by colour.
13. **Motion is DESIGN.md's table.** No scan line; "{Lens} reading" appears on `primitive.duration.lens-read`; the
    sheet slides in from the foot and leaves the same way under 1024; from 1024 a modal sheet fades in, with no
    slide (decision 40).
14. **Accessibility sections name** 1.4.10 (reflow at 320 css px), 1.4.12 (text spacing) and 2.4.11 (focus not
    obscured) where they apply. Under 1.4.12's values nothing overlaps: a line wraps or its gap grows (a report's
    time column on a record grows with its time and keeps `primitive.space.2` before the outlet's name, so its
    25 overlaps in Hindi and Urdu are 0, [phase-2b.md](../measurements/phase-2b.md) §9).
    Chip filtering announces its result count in a polite status. Follow says its state by its changing word, with
    no `aria-pressed` ([`button.md`](button.md)); busy is `aria-busy` and `aria-disabled`; it keeps its longest
    word's width (M5); following, it carries `aria-haspopup="dialog"` and `aria-expanded`.
15. **A chosen chip** is marked by its 2 px edge, weight 600 and `aria-pressed="true"`, never by its fill alone
    (the fill is 1.25 dark, 1.16 light against the ground, [phase-2a.md](../measurements/phase-2a.md) §3).
16. **Focus order is DOM order.** No `tabindex` above 0.
17. **The count has two forms** (phase 2b). Where a figure leads (the lead, a record, a row), `{k} of the {N}
    outlets Prism reads`, with the languages on their own line (`{l} languages`, then each name in its own script);
    a row prints the figure with "outlets" under it and that sentence as its label. Where none leads (a timeline
    entry), `Reported by {k} outlets in {l} languages`. At k = 1 the count gives way to the words: a row, the cover (Today
    and search's pane), a record's head and a story's Latest block print "One source so far" once, with its ring mark, and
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
28. **Counts inside a sentence are in the text voice,** never mono, `{k} of {n}` included; mono is for times
    only (no `[n]` is printed, R2 2B).
29. **States are announced from elements that were already there.** Each area has one persistent, visually hidden
    `role="status"` from first paint: loading writes "Loading" into it, the outcome's words replace it. The visible
    empty sentence is a separate plain element whose words are also written to that status. A loading
    region is `aria-busy="true"` with `aria-hidden` blocks, three rows, and holds no status of its own; never a status
    inside a status. An error writes its line into a pre-existing `role="alert"`. Try again stays in the DOM, busy in
    place; on success focus goes to the region's first visible heading (`tabindex="-1"`, the focus ring shown; on
    Today the lead's headline, never the hidden `h1`).
30. **"Not counted yet" is printed alone,** in the figure's place, with no dash beside it.
31. **One state line everywhere** (R1). The text voice at `semantic.role.small`, 600, `ink` (Urdu 400), the timeline
    entry included; the one-source ring is `component.state.ring`, hidden on the timeline where the node is the ring.
    Moving is the fact `Latest {time}`, not a state line. Quiet is `Last development` and `Nothing new in {d} days.`
    as a line apart from the facts, never one of its items (search included). Corrected is a record's head line,
    `Corrected {day}`, linking to a Corrections section at the record's end (the day in mono, the reason in words,
    the note verbatim); never on a row. A state is words; a mark repeats a word and never replaces it.
32. **A report row** (R2, M3) names the outlet in ink before its headline, prints no `[n]`, and opens the publisher
    in the same tab with no icon; the list says once, in a visually hidden sentence before it, that its headlines
    open the publishers' sites. Ring and halo on the row; hover underlines the headline; press is 6% ink over the row.
33. **Follow** (R3, M5) is outlined on every surface, as wide as its longest word in every language, and busy in
    place (`Following…`, `Unfollowing…`, `aria-busy` and `aria-disabled`). `Following` carries
    `aria-haspopup="dialog"` and `aria-expanded` and opens the panel: a modal sheet named by the story at compact, a
    non-modal panel anchored under the control from medium (`component.sheet.anchor-width`). Its name is
    `Follow {story}` / `Following {story}`. A second press on `Following` closes the anchored panel, and
    `aria-expanded` always says whether it is open. A follow toasts "Following"; an unfollow toasts "Unfollowed."
    and keeps the story's alert setting, so a re-follow restores it (C2); a failed save is a state line in place,
    `role="alert"`, never a toast (C1, decision 10). Unfollow is the outlined button in every panel: it is an action,
    not a choice (X10). The differences from spec 02 are follow-control.md Open 1 to 6.
34. **One underline** (R7, M4): pressable words in a line, whether they go or open (`aria-haspopup` says which);
    `primitive.stroke.underline`, `primitive.stroke.underline-offset`, `ink-3` at rest, `currentColor` on hover, every
    hover gated to a fine pointer. A headline link underlines on hover only; a link in prose is underlined at rest.
    No `:visited` style. `.linkish` is a button.
35. **No icon-only control** (R6). Every icon sits beside its word; the top bar's Back, Share and Menu are
    button.md's quiet control with icon. Icons are `primitive.size.icon` / `icon-small`, stroke `primitive.stroke.icon`.
36. **No tabs, and no segmented control but the lens bar** (R8). Places are navigation, filters are chips, a two- to
    four-way setting is choice rows.
37. **A switch** (B1, F1) is the ink capsule with its state word beside it ("On", "Off"; the word says the state,
    the knob and the fill repeat it), the whole row its target, `role="switch"` with `aria-checked`, its sentence its
    description. It is used only where the press takes effect at once (the alerts in what opens from Following,
    `/you`); a choice that waits for Turn on or Save is choice rows. Under forced colours an on track is Highlight
    with a HighlightText knob ([`form-inputs.md`](form-inputs.md)).
38. **Choice rows** (B2, B3): the real input visually hidden, the row its label; never a native radio or checkbox.
    A chosen row in a single choice is the 2 px ink edge, ink and 600 (Urdu 400: the edge alone); in a multiple
    choice the check icon too, and a run of adjacent chosen rows draws one edge round the run. A multiple choice
    says in words that several may be chosen (the explanation's is `Choose any that apply.`, PRODUCT.md V-40: decision 49).
    A group with no legend is named by its sheet's title (`aria-labelledby`). Under forced colours a chosen row is
    Highlight with HighlightText on both its lines.
39. **A field's error is words** (R4 4A, M9): a sentence at weight 400 under the field's help (which stays), written
    into a `role="alert"` already in the page and empty before, with `aria-invalid="true"` on the input and
    `aria-describedby` naming the alert always. "Saving…" is written into a polite status, also there from the start. The edge stays the `ink-3` hairline: the 2 px ink
    edge means chosen or current and is never an error. A select is the native `<select>` styled as the small field.
40. **The dialog is the sheet** (R9, B4, B6, M8). A task sheet holds one short job (a few inputs, at most one main
    action); the body is never a long form or a reading. Under 1024 a modal sheet rises from the foot and slides, with
    no opacity fade; from 1024 it is centred, all corners `primitive.radius.sheet`, at most `component.sheet.width`
    and `min(85vh, component.sheet.max-height-centred)` (85vh superseded by decision 129: 80dvh), and fades in
    (a media query, not the page's container). One close: a sheet whose actions dismiss it (Not now, Cancel) has no
    Close and focus starts on its title (its ring shown only when focus came from the keyboard); a press that begins
    and ends on the scrim closes a modal sheet.
    Under 600 the foot sheet is the full width, its bottom corners square. In light the sheet's white face holds
    3:1 against the scrimmed page (the scrim ink at 43%); in dark no scrim can do that, so its `ink-3` hairline does
    (6.07:1). The body is a Tab stop only while it scrolls, and the dialog never scrolls round it. A task sheet's actions stand
    outside the scrolling body, at the sheet's foot, always in view; only the body scrolls between the title and them
    (final review H2: "Read the news in" showed neither Save nor Cancel at any width before). Spec 02's panel
    from Following is the one non-modal form, anchored from 600 ([`dialog.md`](dialog.md)). A busy button keeps its
    fill.
41. **A photograph is said once** (R5, M6, A1, B5): the `alt` carries the caption or "Photograph: {outlet}" (the
    API has no caption yet, so D's `alt` is the credit alone: photograph.md Open, T-084), the printed credit is
    `aria-hidden`. The credit (and on the cover "{k} of {n}") stands on flat ground: on a phone and in the pane the
    mask (`component.cover.dissolve`, `component.cover.dissolve-pane`) is gone where its line starts; a page's CSS
    names a mask by its token's custom property, never a literal (the token check fails otherwise). A failed load
    is the no-photograph form; the credit goes, "{k} of {n}" stays. The light photograph at desktop (review M13) was
    closed in 3a from 1280 only (F1; [`photograph.md`](photograph.md)).

Phase 2d-i (orchestrator rulings R1 to R14 and the critic's hybrid, 2026-12-12):

42. **The settings row** (hybrid rows 2 to 5): a row shows its current value in words at its end; a list value and
    a `Change` row's value sit on the line under the name, and under 375 px every value does. One control per row:
    the row is a link, a switch, a select at once, or plain text with a visible quiet `Change` named
    `Change {setting}`. Rows abut in a ledger, a hairline between them meeting the column's edges; a group is a
    section rule and its name, `component.settings.group` above it; `Sign out` is quiet words, last and apart
    ([`settings-row.md`](settings-row.md)).
43. **No lens bar on `/you` or onboarding** (R3): nothing there is read by a lens. Open: phase 3b (sign-in and onboarding) confirms it.
44. **A choice in a settings row applies at once and is announced; a choice in a task sheet waits for its action**
    (R4). On `/you` a switch, a select and single choice rows (`Email`, `Theme`) save on the press, `Saving…` in a
    status line there from the start (a switch's `Saving…` is drawn on the board only; on the page only `Time` shows it) (Theme, which is local, says its chosen option's name: decision 58); `Read the news in` and the explanation's kinds wait for `Save` or `Turn on`
    ([`form-inputs.md`](form-inputs.md)).
45. **A switch pressed with no permission does not move** (R5): it opens the explanation (blocked: its blocked
    form) and turns on only when permission is granted. From Following's panel the panel closes first, then the
    sheet opens (not yet built: Open: T-083). How a gated switch is exposed: decision 55.
46. **Chosen times and policy hours are in the text voice** (R6): `07:30`, `22:00`, `IST` in a setting or a
    sentence. Mono stays for provenance times; this narrows decision 28's "mono is for times only".
47. **A confirmation is said in place** (R7): `Alerts are on.` as a `role="status"` line where the offer stood or at
    the top of `/you` · Notifications; never a toast with an action (decision 10).
48. **Language names come from the API's list** (R8): the own name in its script with its `lang`, the interface
    language's name as a second line; never a code such as `EN` and never a flag.
49. **The explanation's kinds are multiple choice rows** (R1), not switches, and wait for `Turn on`; the group says
    `Choose any that apply.` (PRODUCT.md V-40). Spec 03's "two switches" stays a founder question.
50. **Stored per-story values are never overwritten** (critic's fix 1): blocked, never asked or `Stories you follow`
    off, the `Per story` switches show what the reader stored, under `Alerts are off on this device.` (spec 03
    States and rule 8). After a grant too, which differs from spec 03 rule 7: put to the founder
    ([`notification-explanation.md`](notification-explanation.md), "Differs from spec 03").
51. **Desktop `/you` is one `component.shell.column` column without a rail** (R11). The rail is the one question
    put to the founder (request 20261212-150156-T-082); if he wants it, phase 3b adds it (Open: phase 3b). Where the column stands:
    decision 56.
52. **The language step's actions stay in reach** (hybrid row 6, fixes 7 and 8): on a phone pinned at the foot,
    opaque and the screen's full width; past 128 px, decision 57; nothing pinned under 480 px high; from 1024 the
    step splits, question 1 and the actions beside the list. No search.
53. **Two tokens** (R13): `component.settings.row` (12, `primitive.space.3`) and `component.settings.group` (40,
    `primitive.space.7`). Urdu names in a run reuse `primitive.lineHeight.urdu` (1.9); no second Urdu leading.
54. **The profile group is not redesigned** (R2, R14): `State`, `Profession`, `Subjects` are plain rows with their
    value in words (`Not set`), no lens and no hue; the live label `State` stays, PRODUCT.md V-37 (`Where`) is
    recorded in [`settings-row.md`](settings-row.md) Open for T-083, which specifies the group. Amended by the fix
    round (F5): the selects hold the product's own lists, and `Subjects` goes onward to where subjects are chosen
    today, so no control on the page does nothing.

Phase 2d-i, fix round after the reviews (rulings F1 to F15, 2026-12-12):

55. **A gated switch is a button that opens a dialog** (F4, amends 45). While the device is off or blocked, every
    switch whose On needs the permission (`The daily edition`, `Stories you follow`, and each story's switch stored
    Off) is exposed as a button, not `role="switch"`: `aria-haspopup="dialog"`, its stored `On` or `Off` the end of
    its description, drawn in the switch's form with that value. A press opens the explanation (blocked: the blocked
    sheet); it does not move. A story's switch stored On stays a live switch (turning it off is free, decision 50).
    Turning a story On while `Stories you follow` is off turns `Stories you follow` on and says so in the status
    line (spec 03 rule 8). ([`settings-row.md`](settings-row.md).)
56. **The `/you` column starts at the page's start edge** (F6, amends 51 and R11's "centred"): where D's other pages
    start theirs, x 72 at 1440, 680 wide, not centred. Still no rail.
57. **Past 128 px the step's foot holds the main action alone** (F8, amends 52): when the full foot would pass
    128 px (200% text), it stays pinned with only the main action and `Skip for now` ends the list; the main action's
    label may wrap (two lines in a 105 px foot at 320 × 640). Only if the main action alone passes 128 px does the
    foot unpin. ([`language-picker.md`](language-picker.md).)
58. **A page heading is the record voice** (F15): the `h1` of a page (`You`, `Your languages`) is Newsreader, as on
    every D page; nothing else on these pages is serif. Amends the ruling "only the `You` heading" to "only page
    headings". The same ruling has Theme's change announced in a status line (Open: string for T-046).

Phase 2d-ii (orchestrator rulings R1 to R21 and the critic's hybrid, 2026-12-12; founder's answers to requests
20261212-175152 and 20261212-182324, 2026-12-14):

59. **No accent and no selling devices** (R1, R2). The main action is filled ink; links are ink with the one underline
    set. No eyebrow, no `Recommended` or `Launch offer` badge, no dashed box, no faded sold-out row, no segmented
    Monthly/Yearly switch: plans are single choice rows, founding first while it is sold, with no badge; sold out is a
    state line; `Launch offer` is a plain line of facts ([`plan-card-and-paywall.md`](plan-card-and-paywall.md)).
60. **A price is the text voice at `primitive.fontSize.5`**, 600 on the chosen row, never the record voice and never
    the hero (R3, hybrid row 1): the large figure means outlets.
61. **`/plus` is one choice and one action** (hybrid row 2): on a phone three plan rows and one filled action whose
    label follows the chosen row; from 1024 paid beside Free in two columns with a hairline between. No comparison
    table (hybrid row 3).
62. **The renewal sentence stands directly above the main action**: the total, GST and renewal in one sentence, in
    every state (decision 75). In the
    upgrade sheet it is pinned at the foot with the action and `Not now`; when that foot would take more than half the
    sheet (320 × 640 at 200% text) the whole sheet scrolls as one, `Not now` right after the accept: never the accept
    pinned alone (R19).
63. **A wall stands in the place of what stopped** (hybrid row 4): a state line with the count, one sentence and two
    outlined buttons of equal width; the story stays readable, nothing is blurred, the count takes no hue while the
    reading is locked. The upgrade sheet it opens has the checked gains, one line of links, no count line and no price
    figure; `Plus opens soon` is a disabled action with its reason and the monthly row's own line (total, GST,
    renewal) without "today" (hybrid row 5).
64. **The plan on `/account` is a heading, a state line and the one action the state allows** (hybrid row 6): `Refund`
    on its window's line, `Cancel` last, outlined, alone under a hairline; `Payments` under it; no payment-method row
    (R20). Past due says the grace sentence once, in the alert.
65. **A destructive verb is outlined or quiet, never filled** (`Cancel`, `Refund`, `Yes, cancel`, `Yes, refund`,
    `Cancel anyway`). Yearly confirms in place; monthly opens the cancel sheet, whose reasons are optional choice rows,
    whose offer is a sentence and a hug-width outlined button in the body, and whose `Cancel anyway` is pinned, full
    width, outlined (hybrid row 7). As CancelSheet.tsx: `Too expensive` earns `Switch to yearly`; every other reason
    earns the pause block (its not-available sentence while pausing is off), and `Missing something` shows its field
    and then that sentence (amended by the fix round, F17).
66. **Clips are a list with the playing clip open in place** (hybrid row 8): its transcript in the text voice, the word
    now lit by an ink step only (not said `ink-3`, said `ink-2`, now `ink`), never by weight or hue; the show's art
    at the target's size (in D the monogram: decision 81); no skip, no speed. Clips are live (request
    20261212-175152): the section is a first-class part of the story page (placement: decision 76).
67. **Now playing takes the action bar's place on a phone** (R6, hybrid row 9): two lines, the show's name (decision
    80) and `{m:ss} of {m:ss}`, no episode title; with the lens bar at most 128 px; unpinned past 128 px (200% text) and under
    480 px high; `Ask · {n} reports` returns when it stops. From 1024 it docks at the reading column's foot at the
    column's width, only while audio plays.
68. **Read-aloud is a quiet `Listen` at the end of `Written by software from {k} reports.`** (hybrid row 10): `{n}
    sentences · read aloud` (the synthetic voice's label, R13); speaking, `Pause` · `Stop` · `{i} / {n}`, the sentence
    read in `ink` and the rest in `ink-2`. One thing plays at a time (decision 82). Narration's controls are in one
    place: on that line while it is on screen, in Now playing once it scrolls off.
69. **In Urdu a player's row mirrors and its transport does not** (R14): play, next, the times and the progress line
    stay left to right.
70. **Share is on a page once, in the top bar; its status line hangs under the bar and moves nothing** (R11, hybrid
    row 12): `Link copied` in a `role="status"`, a failure in a `role="alert"`; the phone's action bar holds Ask alone.
    Since phase 3a the hanging line is on every top bar in D: the record, the story, Today's single-story view and End
    (`share-card.md` Open 7, closed).
71. **Share cards are dark, in v3 words, with no photograph** (R4, R5, R9, R17; request 20261212-182324 answered
    `dark`): the headline fitted from `component.card.head` (88) down to `.head-min` (40), its label tight under it,
    one foot row of `Reported by {k} outlets in {l} languages` (or `One source so far` with its ring) and the wordmark;
    no bar, no slot colour, no `[n]`, no `Verified`, no capitals as labels. A quote is whole or the card is the
    record's (R10). Record, quote, story and brand cards now; entity, state and day cards in phase 4a.
72. **Strings no source gives are the designers' working words marked `data-open-string`** (R20) and listed in each
    spec's Open for T-046; `{date}`, `{ago}` and `{graceUntil}` are filled from the fixture's day.
73. **The story's 2d-ii parts are drawn on `record.html?f=1`** (the build's departure): the live `/story/{id}` is D's
    record page; `record.html` without `f` is unchanged and `story.html` stays the thread page.
74. **Nine tokens**: `component.clip.transcript-max` (150) and `component.card.pad` (64), `.label` (44), `.head` (88),
    `.head-min` (40), `.mark` (36), `.tall` (1.4), `.ig-top` (250), `.ig-foot` (340).

Phase 2d-ii, fix round after the reviews (rulings F1 to F25, 2026-12-14):

75. **Renewal is stated in every state and tied to the action** (F1, amends 62 and 63). Every plan row's own line
    states the total with GST and the renewal (founding's `Renews at ₹999 a year until you cancel. 7-day full
    refund.`, yearly's and monthly's `Renews until you cancel.`). The sentence above the main action is drawn in every
    state: ready, `{price} today, then …`; checkout not ready, the chosen row's own line (only "today" goes); hidden
    once paid. Every buy action, enabled, busy, signed out or disabled, is `aria-describedby` that sentence, so a
    keyboard or screen-reader user hears the renewal at the button (3.3.4). The cancel sheet's `Switch to yearly`
    (a new yearly plan) prints the yearly row's own line above it and is described by it and its sentence. Every
    paying action is drawn by one function (`payBtn`, `ui-2d2.js`) that will not draw it without its terms
    ([`plan-card-and-paywall.md`](plan-card-and-paywall.md)).
76. **Clips come right after the brief, and the story's top lines say so** (F4; the founder's answer to request
    20261212-175152, clips live and first-class). At every width `From podcasts` follows the brief, before the exact
    words, the story, Follow and Ask. The record's head line carries the product's `Heard on {n} shows` (ChartRow's
    string, with the headphones icon) as a link down to the section; T-083's feed rows keep the same words. No new
    string ([`audio-player.md`](audio-player.md)). PRISM-198 gates the clip build in the product, not this spec.
77. **Play is named, not pressed** (F11). Play's name changes with its word, `Play the clip from {show}` / `Pause the
    clip from {show}`, and it carries no `aria-pressed`; buffering puts the visible `Loading…` in the name, with
    `aria-busy`.
78. **Audio speaks through one persistent status** (F10). One `role="status"` and one `role="alert"` sit in the clip
    section from load; they are written only on start, pause, resume, stop, the next clip starting and the end, and
    the alert only on a failure. Never per sentence or per second: counts and times are plain text. Controls are drawn
    once and updated in place.
79. **The lit word and sentence change instantly** (F14), with no transition in any mode (brief §3.8). A second,
    non-colour cue on the lit sentence is not added now; phase 4a's low-vision and screen-reader pass decides it
    (F24).
80. **Now playing is never icon-only and shows the show's name only** (F13, F23, amends 67). Under 300 px of bar width
    `Next clip` leaves the bar (it stays on the clip rows) and `Pause` keeps its word. The bar's first line is the
    show's name alone, wrapping, never cut; the publisher stays on the clip row. That keeps the two pinned bars within
    128 px in Urdu and with long names.
81. **D draws a monogram instead of outside art** (F16, amends 66). A design page requests nothing from another server
    and copies no publisher's image; the product keeps `ClipShow.art_url`.
82. **One thing plays at a time** (F10). Starting a clip stops narration; `Listen` pauses a clip. Every timer is held
    and cleared on pause, next, the end and leaving the page.
83. **Live regions are present at load** (F12, F15). Every status and alert is in the page from load and empty, kept
    out of the layout by `position: absolute`, never `display: none` (the payment line, the cancel sheet's offer, the
    busy line, the paid line, the audio's status and alert). A success is a status, never the alert (`You're on
    Plus. …`). A busy word is said once in a hidden status. A line drawn with the page (past due) is plain text, not
    an alert.
84. **Focus never falls to the page's body** (F9). When the focused control goes, focus moves to the control that
    replaces it or to the nearest one that does the same job: `Next clip` onto the last clip to the bar's `Pause`;
    `Try again` to the row's play control; the bar going to the clip's play control; paid on `/plus` to `Your plan`;
    `Keep listening` keeps it.

Phase 3a, the layout system (rulings P1 to P12 and R1 to R9, 2026-12-14; [`../layouts/shell.md`](../layouts/shell.md),
[`../layouts/templates.md`](../layouts/templates.md)):

85. **Medium is one masthead row on every page** (R1): the wordmark, the day, the five as words, no Menu, on a 40
    margin; the five never break inside the group, and the whole group may move to a second line when it does not
    fit (fix round, a11y M3: at 600 it does on Today, search and `/you`, not on a record or a story). Why: it keeps the phone's own row; a navigation
    rail costs the column and adds icons, and a two-row desktop masthead squeezed into 600 is spec 05 rule 8's
    "expanded form squeezed".
86. **At medium the lens bar floats at the foot; under 480 px high nothing pins** (R2, amended by 95). Why: one
    placement learned on the phone, with content behind the glass; nothing is pinned on a short screen. Its Tab stop
    is the phone's (after the five, before `main`), not its seat at the foot: kept by design (a11y M2).
87. **Today keeps one track at every medium width** (R3). Why: rows beside the lead at 1023 would jump back under it
    at 1024; from two-track only the photograph moves beside the lead.
88. **A record's reading stands beside "Who reported it" (1.6 : 1), and a story's now beside then, from 47.5rem**
    (R4). Why: the evidence is the product, and the rem edge keeps one column at 200% text. The default built; put to
    the founder as the one question.
89. **Under 47.5rem a record carries a plain "Who reported it" link with no number** (R5). Why: the count is never a
    link, and a link that repeats the count prints one number twice in a screenful.
90. **From 1024 up the layout keeps d/'s, with the 1600 cap at xlarge; six lenses take the compact form by fit** (R6).
    Why: the desktop is the founder's chosen direction; the day stays beside the wordmark and the bar's 404 cap stays.
    Amended by the fix round: Today's photograph changes from 1024 (94, 97, 98), and R8 moves Today's five 24 px at
    1279 → 1280 (429 → 453). The change of composition at 1023 → 1024 is deliberate: medium is its own tier.
91. **At xlarge only a photograph crosses the cap, to the screen's edge; text stays inside** (R7). Why: a photograph
    cut at the cap ends in a hard edge on the black and reads as a card.
92. **The masthead's date and lens line keep their lines** (R8): `UI.fit` no longer flattens the scope. Why: the fit
    had overwritten them as plain text after 150 ms, so the layout depended on timing.
93. **Margins and tracks are the critic's table with a 40 medium margin** (R9): `component.shell.margin-medium` (40),
    `masthead-height-medium` (3.5rem), `max-width` (1600) and the `breakpoint` group (600, 1024, 1280, 1536,
    `two-track` 47.5rem, held in the JSON only). Why: rem edges move with text size, and one fixed medium value sits
    between the phone's 20 and the desktop's 72.
94. **The light record-band ramps on Today's photograph apply from 1280 only** (fix F1, amends M13's "from 1024").
    Why: from 1024 they put Today's headline at p5 2.04 over the worst of 21 photographs; 1024-1279 keeps the cover's
    mask and reads at least p5 4.78.
95. **Under 480 px high, at any width under 1024, nothing pins** (F2): the compact bar sits on the masthead's first
    line, the five take the second line before it does, and Today puts the headline before the photograph. Why: on a
    phone on its side the first headline sat at 86% of the screen (Today, 667 × 375) and the bar at the page's foot.
96. **At medium every column starts at the masthead's start edge; none is centred** (F3, R9). Why: a centred column
    at 1023 (x 172 under a masthead at 40) jumped to the start edge at 1024, so the page had two alignments.
97. **On Today's single-story view from 1024 the photograph starts below the top bar** (F4). Why: raised over the
    bar it covered Share; raised above the picture the bar's "1 of 6" fell to 3.79, so the picture moved, not the text.
98. **From 1024 to 1535 Today's photograph fades to a quarter under the masthead** (F5, `--mask-mast-d`,
    `component.photo.dissolve-under-masthead`). Why: AA is a fixed rule; the five over the photograph were at p5 1.19
    (worst of 21, 1024 dark). This changes the chosen desktop by the least that passes (worst now 4.87); filed as a request to the founder (see the task file's Result — phase 3a).

Phase 3b-i, the hub (orchestrator's rulings, the critic's hybrid and the advisor's conditions, 2026-12-14;
[`../pages/hub.md`](../pages/hub.md), [`../layouts/templates.md`](../layouts/templates.md) Hub,
[`../measurements/phase-3b-i.md`](../measurements/phase-3b-i.md)):

99. **Every hub kind is a `record` page** (Q1): entity, sector, subject, state, the state index and a day carry the top
    bar (the way back named for where it goes, Share) and the five behind Menu at compact. Why: none is one of the
    five, and spec 05 already lists a person or subject page as a record page.
100. **On a hub the list leads, at every width and on every kind** (critique ruling 2): the DOM order is the header,
    the list, then the rest. Why: quotes first put an entity's first row at 83.2% of a 390 phone; the facts line's
    quote count is the way to the quotes, and a quote never sits between rows (24).
101. **From 47.5rem an entity, a state and a day take two tracks at 1.6 : 1, the second at least the rail (264), the
    header spanning both; a sector, a subject and the state index keep one 760 track.** The layout is the same at every
    width from 47.5rem. Why: one rule across the widths, so nothing reverses at 1024 (R3), and a second track only
    where the page has its own evidence for it.
102. **No rail on a hub** at any width (B set aside). Why: a rail from 1024 reversed the composition at 1024, and a
    day's rail of days was navigation to other pages; the facts line's links are the hub's index.
103. **Follow is on person, subject, sector and place hubs, never on a day.** A place is a state or a country (the
    founder, 2026-12-14, request 20261214-194605); hot topics under a place, followable on their own, come later.
    Why: a reader keeps a subject, a day is not one. Spec 02 names person, subject and company only and is not amended
    here: place as a followable kind goes to T-035, T-050 and T-083 in a note.
104. **On a hub, Follow's panel holds `Unfollow` alone, and focus goes to it** (spec 02; critique HIGH 13). `UI.follow`
    takes `plain`, and the opener focuses the switch where there is one, else `Unfollow`. Why: alerts are per story;
    the per-page try/catch round a missing switch hid the fault.
105. **A day prints five rows a group, "the 5 with most outlets of {n}", and reveals the rest in place** (ruling 3),
    with the pager at the top and the foot. Why: 357 rows stood before the foot pager (A, B), or 317 were stranded
    behind a link to `#` (C); the rows are in the reply, so the reveal fetches nothing.
106. **No count on a sector's header until the API has a window count** (ruling 5). Why: the all-time 28,344 over
    today's list was a misleading count; the sub-line's "the latest 60" is the list's count.
107. **A hub under a lens renders as Reader until the API carries a per-row lens field** (ruling 8): the lens bar stays,
    nothing is marked, no scope line. The field is a condition of shipping hubs (the advisor). Why: a ticker is not a
    lens reading, "No {Lens} reading here" would itself be unproven, and a switch that changes nothing reads as broken.
108. **A hub row has no whose-headline line until the API names the headline's outlet** (ruling 6), and its count is
    named `{n} outlets`. Why: never guess the outlet from `outlets[0]`; the kit's `{k} of the 41` was a fixture number in
    21 of 21 row names (critique CRITICAL 1).
109. **A quote set in its script's own face is the same style as the italic Latin quote**: a style count excludes
    per-script variants (MEDIUM 16). Why: one role with a per-script family (DESIGN.md Type); the entity hub is 9
    styles under that rule, inside ruling 7.
110. **A link inside a sentence reaches 44 px by padding with an equal negative margin**, at most one link a sentence,
    8 px from other controls (critique ruling 4). Why: README 11 has no inline exemption, and the padding costs no
    layout.
111. **The entity hub's "What {name} said" is a fourth place for a quote**: quote.md's form, no card, its attribution
    without the speaker (the heading names him), and "From {event}" linking to the record. Why: the live page has it;
    the section is the speaker's own.
112. **Follow sits on the `h1` line at every width when the name keeps its lines**, then at the facts line's end
    if needed. Follow can have its own line at 200% text or on an empty entity at 390. The fit is recalculated
    after a resize or font load, with focus restored if Follow had it.
113. **The empty hub keeps its header and prints no count; the error keeps the header too** (ruling 7). Why: the name
    says where the reader is; a count above "No story…" contradicted it (C's Sikkim).
114. **One chip row on a hub: the scope on a sector's list head** (Q5). Sub-topics, child subjects and a state's
    subjects are links, not chips. Why: one chip row a screen (Density), and a chip filters only the list it sits over.
115. **A Marathi candra A typed as U+0905 U+0945 is drawn as U+0972 at display only**; the data stays verbatim. Why:
    every shaper draws the do-not-use pair with a dotted circle; the advisor made it a condition for quotes on hubs.

Interaction, T-082-i unit 2b (orchestrator, 2026-12-20, from comp D; [`../interaction/README.md`](../interaction/README.md),
[`../interaction/prototype.html`](../interaction/prototype.html), DESIGN.md Material and Motion). Numbers 99 to 115
are phase 3b-i's (above). Each decision below comes from comp D (T-082-i unit 2b).

116. **Following is the lit rim, and the body stays clear.** The outline becomes the lit rim (2 px `--seat-rim-c`,
     hottest at the lower right), with the check and the word `Following`; no flood at rest, hover or press, so
     `follow-control.md`'s "no fill" holds. Hover strengthens the rim's weakest arc to full; press scales the control
     by `--press-scale`. Busy is the ring out to `--busy-reach`, with `aria-busy`. Why: D's Follow flooded on hover
     and press; that contradicted the spec. Drawn in the [prototype](../interaction/prototype.html) (`follow`).
117. **A pressed chip's words are set to `ink`**, 4.5:1 at any pixel density. Holds from unit 2a.
118. **No floating band from 1024.** The lens bar docks at the end of the sticky glass masthead as a well (sheen and
     top light, no fill, no blur); the masthead is `min-height 88px`, `padding-top 24px`, `top -24px`, so the stuck
     strip is 64 px. Under 1024 the band (lens bar and the five destinations, one plate) floats at the foot; the
     phone masthead is ground and does not stick. Why: the band at the foot sat over the side column between 1024
     and 1255. Pending the founder's answer to 20261220-203214, which can change the phone masthead row only.
119. **One blur radius, 12 px (`--blur`), never animated.** Holds.
120. **Glass is the seven floating surfaces:** the band (under 1024), the desktop masthead, the sheet lip and the
     dialog lip (64 px, graded to an opaque body), the toast, and the menu or anchored panel. Everything in the
     reading flow is solid with the lit seat, and the static form is always opaque. The tiers, the gate, the frame
     probe, the caps with their priority, and the reader settings above every tier are written once, in
     [DESIGN.md Material](../../../../DESIGN.md#material) (rules and code, not tokens).
121. **The prototype links `../directions/d/tokens.css`** (d.html copied a subset) and keeps the Google Fonts link
     like every D page. Holds.
122. **A resting chip's edge is `--outline` (1.5 px)**, like Follow's, so no arc antialiases below 3:1 at DPR 1
     (closes N3).
123. **`:lang(ur) .chip` has `padding-block: 0.9em 0`** (closes N4). In Chromium at 1024, light, DPR 2, the keheh's
     ink in "کھیل" clears the chip's top by 4.0 px, the chip 44.8 px tall; 0.15em and 0.8em still touch.
124. **The menu and anchored panel radius is `--r-sheet` (16 px).** d.html drew 31 px.
125. **The light lip keeps d.html's measured grade:** white at .6 on top, then `--surface-glass`, a 70% stop, then
     opaque `--raised-2` (the critic's accepted fix B1). Lip height and stops become tokens, not drifts.
126. **Reduced motion sets every motion duration to 0 and every scale to 1** (`--seat-squash`, `--knob-squash`,
     `--pane-press`, `--anchor-from`, `--press-scale`, the popover's from-scale), and removes every translate
     (`--toast-shift`, `--sheet-shift`, the popover shift 0). Reading times (`--t-hold`, `--t-toast`,
     `--t-press-min`) are not motion and keep their values. Why: d.html left literal scales.
127. **Floods are tokens.** `--flood-hover` 11% dark, 7% light (d.html's local `--flood`, renamed; `--flood-reader`
     stays Reader's tint). `--flood-press` 18% dark, 12% light, for outlined, quiet, chip, destination and menu choice
     rows. `--flood-row` 6%, for story rows only, on press and instant. *Amended 2026-12-21 (unit 2c):* `--flood-row`
     is the row flood for every tappable row (story, lead headline, edition, report, timeline, search result,
     settings), on press and instant. The prototype's table uses it on every row kind (prototype-table.js), and the
     table wins.
128. **Seat and drop recipes follow the existing tokens, not d.html's drifts:** `--ease-seat` falls back to
     (0.3, 1.1, 0.4, 1), `component.seat.squash` is 1.04 0.9, the lens drop keeps its 2 px 22% hue glow, and
     `--seat-base` light stays 0. The prototype re-measures every rim and drop arc at 3:1 or more
     (`?under=black|white|rows`). One exception: `--rim-lo` in dark is 64% (measured, luminance at least .26 on dark
     glass); in light it stays 62%. *The recipe the specs cite (unit 2c):* **the lit seat** is a `--flood-hover` body
     under a 2 px `--seat-rim-c` ink rim, hottest at the lower right and weakest at `--rim-lo`, no hue; it travels on
     `--t-seat` · `--ease-seat` and first lights from `--seat-from` over `--t-magnify`; by keyboard and under reduced
     motion it moves at once (126). **The lit rim** is that rim on an outlined toggle (Follow, Play); its body stays
     clear (116).
129. **Sheet height:** under 600 the sheet is `max-height: 86dvh`; the centred dialog keeps
     `--sheet-max-h-centred` 720px, capped at 80dvh. The dvh values become tokens beside it.
130. **Parked tokens:** keep `--t-busy`, `--t-hold` (= d.html's HOLD_MS), `--flood-press`, `--busy-reach`,
     `--seat-from`, `--t-toast`, `--t-press-min`, `--main-hover`, `--knob-squash`, `--pane-*`, `--anchor-from` and
     `--seat-rim-c` (Follow's lit rim and the control seat rim, 2 px). Drop `--busy-rim-a` (D never dims a state
     seat) and `--drop-lo` (the drop's arcs are fixed mixes). `NET_MS` stays a labelled simulation constant, not
     design. Tabs and the icon button have no element in d.html; the prototype draws them from the family rules
     (tabs: text and one travelling seat, weight 600; icon button: 44 px target, flood disc, press tone and scale).

Hub, phase 3b-i review fixes (21 December 2026):

131. **The hub's own controls take comp D's scoped rules** (R0). `hub-controls.mjs` selects the used control classes
     from `interaction/prototype.css`, keeps the relevant state and media rules, and scopes the result to the hub's
     main area outside dialogs. Urdu chip padding is scoped to the hub. The shared kit still draws the chrome and
     Follow panel. After editing the source, run `node docs/design/v3/directions/d/hub-controls.mjs`.
     `npm run check:tokens -w prism-web` checks the generated CSS for drift.
132. **Entity, sector and subject say "last updated first"** (R4). The rows show publication time and the captions
     name the API's order. The entity's quotes keep "newest first".
133. **A sector chip announces the filtered count in the sub-line** (R5). An empty scope names the scope and the
     measured window. All restores the original order line. The chosen chip's seat moves at once by keyboard or
     with reduced motion.
134. **A subject's parent names the way back** (R6). The facts line gives the subject's own count.
135. **A day's date uses `fs-5` below 47.5rem** (R8). Both pagers are named landmarks, with the direction and year
     in the dated links' accessible names. An unread day shows the reading note and pagers. The zero multi-outlet
     message applies to a day that was read and has no rows.
136. **A state's desks sentence has no section rule** (R10). Its place in the DOM follows the list. The grid can
     draw it above the list at compact and beside the list from 47.5rem.
137. **A hub names a headline's language when it differs from the interface** (spec 04). When the fixture has no
     Kannada sector feed, the Kannada interface draws the captured Politics rows in their original language.

## Size classes

DESIGN.md names the classes (spec 05: width alone decides) and what D has built inside them; the whole system is
[`../layouts/shell.md`](../layouts/shell.md). Every spec uses these five names (phase 3a, ruling P1). Specs written
before 3a say "compact-narrow" for the compact class under 375 and "expanded-wide" for large and xlarge; read them so.

| class | width | what DESIGN.md fixes |
|---|---|---|
| compact | under 600 | the phone form; under 375 the five sit closer, the bar's segments narrow (`component.lens-key.width` narrow override) |
| medium | 600 to 1023 | one masthead row with the five, no Menu; the 40 margin; the bar floating at the foot (under 480 px high, compact in the masthead and nothing pinned); two tracks on a record and a story from 47.5rem |
| expanded | 1024 to 1279 | the 88 px masthead, the bar docked, the rail |
| large | 1280 to 1535 | the detail pane; the scope on one line |
| xlarge | from 1536 | as large inside the 1600 cap |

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
   error (extra rows, such as locked or loading, and extra columns are fine). Every state the reference prototype
   ([`../interaction/prototype.html`](../interaction/prototype.html)) draws is described with its tokens by CSS
   name, its motion (duration and easing tokens, and the reduced-motion form) and a link to its static frame,
   `../interaction/prototype.html?pin=<id>:<state>`. A state not drawn gives the reason in one line: the prototype
   table's "J:" reason, or "does not apply:" and why. A sheet, dialog, toast or menu also gives arrive and leave.
   `node docs/design/v3/interaction/specs-check.mjs` enforces it: every spec has the section, the spec that owns a
   states.md row pins every state the table draws, every pin and `--token` is real, and the section never says
   "not drawn", "phase 4a" or a bare "does not apply".
6. **Sizes per size class.** The five classes above. Medium says what phase 3a decided ([`../layouts/shell.md`](../layouts/shell.md)); where 3a did not, it says "Open:" with an owner.
7. **Content rules and limits.** Maximum lengths (only those DESIGN.md or D fix; never an invented number),
   truncation or wrap, Devanagari, Kannada, Urdu and right to left, the worst cases.
8. **Accessibility.** Role, accessible name, keyboard, focus ring, target size and gap, contrast pairs by token
   with the measured ratio and its source, reduced motion.
9. **Right and wrong uses.** Three to five of each, concrete.
10. **Native note.** What differs in the mobile app: the native equivalent of each web technique, platform limits,
    what must be re-measured on a device.
11. **Open.** Anything undecided, with the phase that settles it. A state is never left open here as "not drawn":
    it is drawn in the prototype and pinned in States, or States gives the reason it has none. A difference between
    D and DESIGN.md is listed here.

## Rules of writing

Plain declarative sentences. No marketing voice. No invented numbers, sample counts or example headlines beyond what
D's pages already show. Lens names are never listed as a fixed set: write `{Lens}`. No prism imagery language.
