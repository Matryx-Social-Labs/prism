# Sheet

## Purpose

A sheet holds a short list, one choice or one short task that belongs to the page under it, without leaving the
page: the five destinations behind **Menu** on a record page, **Who reported it** from a story's figures, the lenses
when the bar is in its compact form, the chips behind a chip row's "{n} more", and a task of a few inputs and at most
one main action (spec 03's explanation, spec 04's "Read the news in", spec 02's limit panel and first-follow ask). It
rises from the foot over a scrim (from 1024 a modal sheet is centred over the dimmed page), is a solid surface lighter
than the ground, and closes back to the control that opened it. The page stays where it was. The task variant and
the non-modal panel anchored to Follow are this system's dialog ([`dialog.md`](dialog.md)).

## References

File: `~/prism-program/design-refs/components/sheet.md` (9 mobile, 6 desktop; coverage row `sheet`).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Particle News ("Summary History", "19 Articles") | a partial-height sheet with a title and one close; the page stays visible above | the "+" on each row; the grabber |
| mobile | theScore | one short list in one sheet | the bookmark and report actions |
| mobile | Instagram ("About this post") | an item that matters is a word with its icon, never an icon alone | the ask field; the red label |
| mobile | X (share) | the close within the thumb's reach | a second, full-width Cancel: one close is enough |
| mobile | Atoms | | stacked buttons and a card carousel in one sheet (clutter) |
| desktop | The New York Times (comments) | a long list in a side panel does not cover the page; the headline stays visible | the comment thread |
| desktop | Matter ("Report an issue") | the smallest dialog for one job | the text area |
| desktop | NYT Cooking | a popover anchored to its control for a tiny choice | the recipe menu |
| desktop | Reddit | a centred dialog over the dimmed page, with one close | the back arrow inside the dialog |
| desktop | Hers, Nextdoor | | a half-width panel; a lightbox |

**Phone and desktop.** The references move a sheet on desktop into a side panel (a long list), a small centred
dialog (one job) or a popover (a tiny choice); the grabber and drag go, Escape and a focus trap stay. Under 1024 the
sheet rises from the foot, top corners rounded, at most `component.sheet.width`. From 1024 a modal sheet is centred
over the dimmed page with all four corners rounded (ruling B4, DESIGN.md Size classes); it fades in and does not
slide. Spec 02's panel from Following is the one non-modal form: anchored under its control from 600, no scrim
([`follow-control.md`](follow-control.md)). Same on both: one close, the page visible behind, a title that says
what the sheet is.

## Anatomy

| part | token | note |
|---|---|---|
| surface | `semantic.{theme}.raised-2` | solid; never glass |
| edge | `primitive.stroke.hairline` in `semantic.{theme}.ink-3` | carries no state. In dark it is what sets the sheet apart, 6.07:1 against the scrimmed page; in light the white face does that, 3.08:1, and the edge is 1.91:1 (ruling X8) |
| corners | `primitive.radius.sheet`: the top corners only under 1024; all four from 1024 and on the anchored panel | |
| width | at most `component.sheet.width`; the full width below it; the anchored panel `component.sheet.anchor-width` | |
| height | partial: as tall as its content up to a maximum, then the body scrolls (a task sheet's actions stay in view); from 1024 at most `min(85vh, component.sheet.max-height-centred)` | the foot sheet's maximum has no token (Open 2) |
| scrim | `semantic.{theme}.scrim` (dark black at 66%; light ink at 43%, the least that sets the face at 3:1, where 40% gives 2.83 and 42% 2.98) | behind a modal sheet, over the whole page and the bar; the anchored panel has none |
| head | padding `primitive.space.3` by `primitive.space.4`, gap `primitive.space.3`, a hairline in `hair` under it | it wraps: the title first, Close under it only at 200% text |
| title | the text voice, `semantic.role.brief`, `primitive.fontWeight.strong` (a section's name), `semantic.{theme}.ink` | an `h2`; names the sheet |
| Close | the button ([`button.md`](button.md)): the close icon and the word | at the head's inline end; absent where an action dismisses the sheet (one close, ruling B6) and on the anchored panel |
| body | padding `primitive.space.4`; scrolls inside the sheet, never the dialog round it; the only part that scrolls | a focusable region named by the title only while it scrolls (not on the anchored panel) |
| actions (task) | `.panel-acts`: full-width buttons, `primitive.space.2` apart, `primitive.space.2` below the scrolling body (a row scrolled to the body's edge stays 8 px from the first action, where it was 4; at the end of the scroll the gap is 24 px: [phase-2d-i.md](../measurements/phase-2d-i.md)), `primitive.space.4` at the sides and foot | A task sheet's actions stand outside the scrolling body, at the sheet's foot, always in view; only the body scrolls. The main action filled, the dismissing one outlined. Measured: "Read the news in" (13 rows) shows Save and Cancel in 13 of 13 runs, 320 to 1440, both themes and Urdu ([phase-2c.md](../measurements/phase-2c.md), Fix round after the final review); with the 8 px gap, the actions inside their sheet in 28 of 28 static sheets and in view in every live one (phase-2c.md §18) |
| layer | the browser's top layer (a modal `<dialog>`) | above every `primitive.z.*`; the anchored panel is in the page (Open 6) |

**The bodies.** Menu: the five destinations, one a line (see [`navigation.md`](navigation.md)). Who reported it:
the count line, the split by kind of outlet in words and counts (DESIGN.md, Numbers), then the outlets, one group a
language, its label the language's own name in its script with the group's count, each outlet (in ink) with its
count of reports in the facts style, a hairline between outlets; when the text is large the count goes under the
name (ruling M7); a breakdown not counted yet prints "Not counted yet" alone. The lens choice: the radio group of
[`lens-switch.md`](lens-switch.md) as plain rows, no capsule, each row the shape's column then the name's column
(Reader's shape column empty, so the names align). A chip row's rest: the chips behind "{n} more" as plain rows, the
same group ([`chip.md`](chip.md)). A task: its inputs ([`form-inputs.md`](form-inputs.md)), then its actions.

## Variants

- **List sheet** (Who reported it): opened from a figure on the story's span line (`aria-haspopup="dialog"`). Rows
  are text, not controls.
- **Navigation sheet** (Menu): on a record page in the compact classes, holding the five as a `nav`.
- **Choice sheet** (the lens bar's compact form, a chip row's rest): the same group as on the page, named as it is
  there ("Lens" for the lenses). A tap, Enter or Space chooses and closes; arrow keys move and choose without
  closing; Escape or Close closes. The chosen row is marked by a 2 px ink edge, ink and weight 600 in every
  language (DESIGN.md, Lines), and by `aria-checked` (lenses) or `aria-pressed` (chips); never tone alone, never a
  side stripe.
- **Task sheet** (spec 03's explanation, spec 04's "Read the news in", spec 02's limit panel and first-follow ask):
  one short job, a few inputs and at most one main action, then the actions. When an action dismisses it (Not now,
  Cancel) the head has no Close and focus starts on the title; Escape and a press on the scrim do what the
  dismissing action does. A busy main action keeps its fill ([`button.md`](button.md)). See [`dialog.md`](dialog.md).
- **Anchored panel** (what opens from `Following`, from 600): non-modal, in the page after its control, no scrim,
  no Close, no trap, no slide. Its rules are [`follow-control.md`](follow-control.md)'s and [`dialog.md`](dialog.md)'s.

## States

| state | what it looks like | trigger |
|---|---|---|
| default | open over the scrim; focus on Close (in the choice sheet the chosen row is the group's one Tab stop, one Tab away); in a task sheet with no Close, focus on its title, its ring and halo shown only when focus came from the keyboard (`:focus-visible`) | the reader opens it |
| hover | does not apply to the surface; Close and links inside take their own | |
| pressed | does not apply to the surface; Close takes the button's press | |
| focus | the 2 px ink ring on the focused control, with its ground halo (`primitive.stroke.ring-halo`); the body region's ring sits inside its edge; a focused title takes the ring and halo at `primitive.stroke.ring-offset`, clear of its glyphs by `primitive.space.2` of inline padding taken back by an equal negative margin | keyboard |
| disabled | does not apply: a sheet with nothing to do is not offered; its opener is not drawn. Inside a task sheet only a button may be disabled, in its `aria-disabled` form, its reason in a status line under it, present and empty (`position: absolute`) until written ([`dialog.md`](dialog.md)) | |
| busy | the body holds the skeleton (`raised-2` blocks on `raised-2`; see Open), announced; the head and Close stay. A task's main action busy in place ("Turning on…", `aria-busy`, `aria-disabled`, its fill kept) | its content is loading, or a task is being saved. The task's busy action is drawn on `d/components-2c.html`; a loading body: not yet drawn in D: gallery, phase 4a |
| selected | choice sheet only: the chosen row with a 2 px ink edge, in ink and weight 600, `aria-checked="true"` (or `aria-pressed` for chips) | the current lens or chip. Drawn in the sheet of lenses (2 px inset edge); a chip's sheet is not drawn (chip.md Open) |
| empty | does not apply: a sheet is never opened empty; a part with no data is left out; a count not made yet prints "Not counted yet" alone (drawn) | |
| error | one line saying what could not load, with Try again (`role="alert"`); nothing from the failed load drawn. In a task sheet, "That did not save. Try again." above the actions (specs 03, 04); a field's error under the field | the field's error is drawn; the others: not yet drawn in D: gallery, phase 4a |

Closing: Close, Escape, a press on the scrim (one that begins and ends outside the sheet's box), choosing in the
choice sheet, or a task's dismissing action. A press inside the sheet keeps it open, and so does a drag that begins
inside and ends on the scrim. Focus returns to the control that opened it.

## Sizes per size class

| class | form |
|---|---|
| compact-narrow | the full width, top corners `primitive.radius.sheet`, bottom corners square on the screen's edge, from the foot; the body scrolls past the maximum height. Measured 320 wide at 320 |
| compact | as compact-narrow up to `component.sheet.width` (390 wide at 390), then centred at that width at the foot ([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews) |
| medium | the foot sheet (phase 3a kept it); spec 02's anchored panel from 600 |
| expanded | a modal sheet centred over the dimmed page, all corners `primitive.radius.sheet`, at most `component.sheet.width` and `min(85vh, component.sheet.max-height-centred)`; measured a 520 × 416 box at x 460, y 242 in a 1440 × 900 window and at x 252, y 176 in 1024 × 768, exactly centred ([phase-2c.md](../measurements/phase-2c.md), Task sheet and centred modal) |
| expanded-wide | as expanded |

The size class is a media query, not the page's container: a modal dialog is in the top layer.

## Content rules and limits

- **The title** is the sheet's name ("Menu", "Who reported it", "Lens", a task's own title): a noun phrase, or a
  spec's title sentence for a task. It wraps before Close shrinks; Close never goes below 44 × 44.
- **The body** is a list, a choice or one short task, never a long form or a reading. Prose belongs in the page.
- **A task** holds a few inputs and at most one main action, and one close: either Close in the head or a
  dismissing action at the foot, never both.
- **Counts** are counted and printed as numbers; in Who reported it each group's count and each outlet's count of
  reports are figures, grouped at four digits, laid out left to right.
- **One sheet at a time.** A sheet never opens another sheet.
- **Devanagari and Kannada.** The title and Close take the script's floor (15 px) and leading
  (`primitive.lineHeight.indic`); Kannada's longer words wrap the title, never cut it.
- **Urdu.** The head mirrors (Close at the inline end, which is the left); the title is Noto Nastaliq Urdu at 400
  with `primitive.lineHeight.urdu`; figures stay left to right; an outlet name in Latin inside an Urdu sheet keeps
  `lang="en"` and is isolated.
- **Height.** The body's maximum height never assumes a fixed head height: at 200% text the head grows and the body
  shrinks, so the dialog never scrolls inside itself twice.
- **Worst cases.** A long outlet name in Malayalam wraps inside its row; its count keeps the row's end, or goes under
  the name when the two do not fit. Hundreds of outlets: the body scrolls, the sheet does not grow past its maximum.
  A language's group with one outlet: the same row, the count `1`.

## Accessibility

- **Role.** A native `<dialog>` opened with `showModal()`: role `dialog`, modal, the page behind made inert.
  `aria-labelledby` points at the title. The opener carries `aria-haspopup="dialog"`. The anchored panel is opened
  with `show()` and is not modal ([`dialog.md`](dialog.md)).
- **Keyboard.** Tab cycles inside the sheet. Escape closes it. Focus moves to Close on open (to the title, with
  `tabindex="-1"`, in a task sheet with no Close) and returns to the opener on close. Only while the body scrolls
  (its content taller than its box) is it a focusable region (`tabindex="0"`, `role="region"`, named by the title),
  so a long list can be scrolled from the keyboard; a body that fits is no Tab stop (measured: the Following sheet
  at 390 none, Who reported it at 320 kept).
- **Pointer.** A press that begins and ends on the scrim closes a modal sheet; a press inside does not, nor a drag
  from inside released on the scrim (open in 4 of 4 runs, where before it closed in 4 of 4). Measured: a press on
  the scrim closes in every run (Who reported it at 320, 390, 1440; Menu at 320, 390; both themes) and focus returns
  to the opener, where before it closed 0 of 28 ([phase-2c.md](../measurements/phase-2c.md), Task sheet and centred
  modal, and Fix round after the reviews).
- **The page behind** is inert (`showModal`) and does not scroll while the sheet is open: the root takes
  `overflow: hidden` and the body `overscroll-behavior: contain`.
- **Focus ring.** 2 px ink, offset 2 px, with its ground halo (README decision 4); inside the body's edge for the
  region.
- **Focus not obscured (2.4.11).** The sheet is in the top layer, above the floating bar, so nothing covers its
  focused control.
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px the sheet is the full width and the title wraps before Close
  shrinks. Who reported it at 200% text at 320 in four languages, and in Kannada at 390: 0 px overflow and no
  sideways scroll, the count going under the name (before: rows +39 to +92 px, the body +23 to +76 px)
  ([phase-2c.md](../measurements/phase-2c.md), Task sheet and centred modal). The body scrolls and the dialog does
  not: at 320 × 800 the dialog's scroll height equals its height (678 of 678), at 200% text too (788 of 678 before).
  Text spacing overridden (the 1.4.12 values): 0 px sideways and no clipped ink on five pages at 320
  ([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews); with a sheet open: not measured.
- **Targets.** Close and every control inside at least 44 × 44 (measured: every Menu sheet control at 320 and
  390; 240 controls on `d/components-2c.html`, 0 under 44); separate controls at least `primitive.space.2` apart (the
  head's gap is `primitive.space.3`, the actions' `primitive.space.2`, and the first action `primitive.space.2` below
  the scrolling body, phase 2d-i).
- **Forced colours.** The edge and the ring are a border and an outline, so they survive; the scrim is the system's
  backdrop.

| pair | dark | light | source |
|---|---|---|---|
| title, outlets: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |
| `ink-2` on `raised-2` | 7.19 | 7.66 | DESIGN.md |
| facts: `ink-3` on `raised-2` | 5.01 | 5.90 | DESIGN.md |
| the sheet's face: `raised-2` on the scrim over the ground (non-text; required in light) | 1.21 | 3.08 | DESIGN.md (token check) |
| edge: `ink-3` on the scrim over the ground (non-text; required in dark) | 6.07 | 1.91 | DESIGN.md (token check) |
| focus ring on Close, on `raised-2` (non-text) | 14.28 | 18.25 | [phase-2a.md](../measurements/phase-2a.md) §2 (pixel) |
| focus ring on the body region (non-text) | 10.28 | 14.21 | [phase-2a.md](../measurements/phase-2a.md) §2 (pixel) |

- **Reduced motion.** The sheet appears and leaves at once (`component.sheet.shift` and every duration are 0).

## Motion

| motion | token | reduced motion |
|---|---|---|
| under 1024 the sheet slides in from the foot, leaves the same way | `primitive.duration.sheet` · `primitive.easing.drawer`, from `component.sheet.shift` | instant |
| from 1024 a modal sheet fades in, no slide | `primitive.duration.fade` · `primitive.easing.out` | instant |
| the scrim comes and goes with it | `primitive.duration.sheet` · `primitive.easing.out` | instant |
| the anchored panel | none: it appears and goes at once | |

Under 1024 the sheet slides and does not fade (DESIGN.md, Motion): D's opacity fade is gone (measured opacity 1 at
40 ms into the slide, [phase-2c.md](../measurements/phase-2c.md), Task sheet and centred modal). Nothing inside the
sheet moves on its own.

## Right and wrong uses

Right:

- Menu on a record page in the compact classes, holding the five.
- Who reported it from a story's outlets or languages figure: the split by kind, then the outlets by language.
- The lenses as a radio group when the bar takes its compact form.
- "Read the news in" from `/you`: the choice rows, then Save and Cancel, no Close in the head.
- One close, at the head or at the foot; the page visible above a partial-height sheet.

Wrong:

- Glass, a blur or a tint on the sheet: it is `raised-2`, solid.
- A sheet for an error, a confirmation or a message: an error is one line in the page with `role="alert"`; a
  confirmation is a status line in place, or the toast where the news also shows in place.
- A sheet that opens itself, or opens over another sheet.
- A reading, a long form or a long article in a sheet.
- Close in the head and Not now at the foot of the same sheet.
- A side stripe or a lens hue marking the chosen row; an edge in `hair` that the scrim swallows.

## Native note

| web | native |
|---|---|
| `<dialog>` rising from the foot | iOS: `.sheet` with `presentationDetents([.medium, .large])` and the system drag indicator; Android: Material 3 `ModalBottomSheet`; Expo Router: `presentation: 'formSheet'` with its allowed detents |
| centred from 1024 | iPad: the form sheet presentation; Android tablets: a `Dialog` at `component.sheet.width`; Open: T-083 |
| solid `raised-2` surface | set it explicitly: iOS 26 gives a sheet a glass background by default, so `.presentationBackground` takes `raised-2`; Android `containerColor` `raised-2`. Glass is forbidden on a sheet |
| `primitive.radius.sheet` | `.presentationCornerRadius`; the bottom sheet's top-corner shape |
| scrim | the system dimming; Android `scrimColor` from `semantic.{theme}.scrim` |
| Close, Escape, a press on the scrim | Close stays where there is no dismissing action; the system swipe down, a tap on the dimming and Android's back gesture also close. The web has no drag |
| motion | the system's curve and timing; Reduced Motion follows the system |

Platform limits: a native sheet's detents are fixed heights, so a short list may sit in a sheet taller than it.

Re-measure on a device: detent heights against the content with Dynamic Type at its largest; the scrim and
`raised-2` on OLED black; the `ink-3` edge against the system dimming; the safe-area inset under the last row; that
VoiceOver and TalkBack read the title first on open and land back on the opener on close; 44 pt targets.

## Open

1. **The desktop form, placed.** From 1024 a modal sheet is centred (ruling B4, picked from three forms drawn at
   1440: the foot sheet, centred, anchored); phase 3a kept it (shell.md: the centred sheet stays on `@media`). Open:
   T-083, whether a long list (Who reported it) takes a side panel as the references do.
2. **No token** for the foot sheet's maximum height (D: 85% of the viewport). The head's 72 px allowance in the
   body's height is gone from D: the body takes what the head leaves (the Height rule above). Phase 4a.
3. **Closed:** a press on the scrim closes a modal sheet (ruling R9, measured in phase 2c).
4. The loading body and the load error: not yet drawn in D: gallery, phase 4a. The skeleton is `raised-2`, the same
   as the sheet's surface, so it would not show inside a sheet: phase 4a picks its tone.
5. **Closed:** D's opacity fade under 1024 is gone; the sheet slides only. From 1024 the centred sheet fades in, as
   DESIGN.md's motion row now says.
6. **A toast under a sheet.** The modal `<dialog>` is in the top layer, above `primitive.z.toast`, so a toast fired
   while a sheet is open is hidden behind it. DESIGN.md's stacking list does not name the sheet, nor the anchored
   panel's layer (a literal 6 in D). Open: T-040.
7. **Medium: closed in 3a.** The foot sheet runs to 1023: shell.md ("a sheet rises from the foot") chose it, and spec 05 allows any medium form.
8. **Text metrics were measured with web fonts blocked** in the fix round and the accessibility review (fallback
   fonts); they need a re-measure with the fonts loaded in phase 4a.
