# Dialog

## Purpose

This system has no dialog component of its own. A dialog is one of two forms of the sheet
([`sheet.md`](sheet.md)): the **task sheet**, modal, for one short job of a few inputs and at most one main action
(spec 03's explanation, spec 04's "Read the news in", spec 02's limit panel and first-follow ask), which rises from
the foot under 1024 and is centred over the dimmed page from 1024; and the **anchored panel**, non-modal, which is
only what opens from `Following` from 600 (spec 02). Both close the same ways, back to the control that opened them,
and both hold one close (ruling B6). A confirmation before an undoable action, an alert box and a dialog for a
message do not exist here.

## References

File: `~/prism-program/design-refs/components/dialog.md` (7 mobile, 7 desktop; its sheet rows are in sheet.md's
file and not re-run).

| platform | app | taken | left |
|---|---|---|---|
| mobile | ChatGPT (sign-in) | a task on a phone is a sheet from the foot, one sentence of why | the round X and four providers |
| mobile | Airbnb, Expedia (sign-in) | the same sheet with one field and the main action | the gradient and the blue skin |
| mobile | SHEIN | the dismissing action in words, as a real button ("Not now") | the confirm before unfollowing; the X beside it |
| mobile | Nike | one sentence of consequence | the system alert |
| mobile | Twitch, Meta AI | | a centred confirm before an undoable action (spec 02 rule 4) and its red fill |
| desktop | ChatGPT (sign-in) | a centred dialog over the dimmed page for a task | the providers and "OR" |
| desktop | Peerlist | the verb on the main button | the confirm itself and its warning glyph |
| desktop | Kit | the sentence says what can be undone | the icon |
| desktop | Klook | | tabs inside a dialog (DESIGN.md: no tabs) |
| desktop | Threads, SoundCloud, Vimeo | | "OK" as a label; consequence lists and checkboxes; the promo bar |

**Phone and desktop.** The references put a task on a phone in a foot sheet and on desktop in a centred dialog
over a dimmed page; so does this system, by size class: the foot sheet under 1024, centred from 1024 (ruling B4,
the board's three forms at 1440: foot, centred, anchored). Anchoring is kept for spec 02's non-modal panel only: an
anchored modal contradicts itself (a scrim says "modal", an anchor says "attached here").

## Anatomy

The task sheet is sheet.md's anatomy plus its actions (`.panel-acts`: full-width buttons, `primitive.space.2`
apart, `primitive.space.2` below the scrolling body, phase 2d-i; the main action filled). A task sheet's actions stand outside the scrolling body,
at the sheet's foot, always in view; only the body scrolls ([phase-2c.md](../measurements/phase-2c.md), Fix round
after the final review). From 1024: all corners `primitive.radius.sheet`, at most
`component.sheet.width` and `min(component.sheet.max-height-centred-cap, component.sheet.max-height-centred)`
(README decision 129). The lip is glass, the body opaque `raised-2` (DESIGN.md Material).

| anchored panel part | token |
|---|---|
| surface | glass whole: `glass.surface`, `on-glass` words (DESIGN.md Material); its static form `glass.solid` |
| edge | `primitive.stroke.hairline` in `glass.rim`, the top light `glass.top` |
| corners | `primitive.radius.sheet`, all four (README decision 124) |
| width | `component.sheet.anchor-width`, at most the screen less two `component.shell.gutter` |
| place | `primitive.space.2` under its control, its start on the control's start (mirrored right to left), kept inside the gutters |
| head | the story's name as its `h2`; no Close |
| layer | in the page after its control; a literal z-index 6 in D (no token; sheet.md Open 6) |
| scrim | none: it is not modal |
| motion | it fades and grows from `component.sheet.anchor-from`, moving `component.sheet.anchor-shift`, from its control (States) |

## Variants

- **Task sheet** (modal). One close: when its actions hold a dismissing one (Not now, Cancel) the head has no Close
  and focus starts on the title; Escape and a press on the scrim do what that action does (spec 03: Escape is
  Not now; spec 04: a press outside is Cancel). A sheet with no dismissing action keeps Close (Following's compact
  sheet, Menu, the lenses).
- **Anchored panel** (non-modal, from 600): what opens from `Following` ([`follow-control.md`](follow-control.md)).

## States

Glass: the task sheet's lip (`--lip-h`) is live glass in the full and lean tiers and its body opaque `--raised-2`,
as [`sheet.md`](sheet.md) says; the anchored panel is glass whole (`--surface-glass`, `--r-sheet`), live only in the
full tier and only while no modal is open. In the lean and solid tiers, under reduced transparency and when capped,
the panel is its static form, opaque: `--glass-solid`, a `--hairline` `--glass-rim`, `--glass-top`, `--glass-sheen`;
under more contrast `--ground` with an `--ink` hairline. A state looks the same in every tier.

| state | task sheet | anchored panel |
|---|---|---|
| default | open over the scrim, focus on the title (its ring and halo shown only when focus came from the keyboard, `:focus-visible`) or on Close | open under its control, focus on the switch (on Unfollow where there is no switch) |
| hover | the surface takes none; the controls inside take their own | the same |
| pressed | the surface takes none; the controls inside take their own | the same |
| focus | the ring (`--ring` in `--ink`, `--ring-offset`, `--r-ring`) and `--ring-halo` on the focused control [pin](../interaction/prototype.html?pin=task-dialog:focus); the title's ring and halo at `--ring-offset`, the title padded `primitive.space.2` inline and taken back by an equal negative margin, so the ring clears its glyphs | the ring and halo on the switch, the halo in the glass's solid colour [pin](../interaction/prototype.html?pin=anchored-panel:focus) |
| disabled | does not apply — to the sheet: one with nothing to do is not offered. Inside, only a button in its `aria-disabled` form (spec 03: Turn on with nothing chosen), its reason written into a `role="status"` line under it that is in the sheet from the start, empty and `position: absolute` until written (phase 2d-i; it was `display: none`, which a reader does not announce) | does not apply: a panel is never disabled |
| busy | the main action busy in place, its fill kept ("Turning on…", `aria-busy`, `aria-disabled`): its ring runs once toward `--busy-reach` over `--t-busy`, never loops [pin](../interaction/prototype.html?pin=task-dialog:busy) | on Unfollow the panel closes and the control reads `Unfollowing…`, its ring toward `--busy-reach` over `--t-busy` [pin](../interaction/prototype.html?pin=anchored-panel:busy) |
| selected | does not apply — to the sheet: its choice rows mark their own | the switch's "On": the track `--flood-hover` and a `--rule` ink edge, the knob travelling on `--t-seat` [pin](../interaction/prototype.html?pin=anchored-panel:selected) |
| done | the sheet leaves (`--t-fade-out` from 1024, `--t-sheet-out` under it) and a polite status says the result once ("Alerts are on." for spec 03's explanation) [pin](../interaction/prototype.html?pin=task-dialog:done) | the control reads `Follow`, and the toast says "Unfollowed." over `--t-toast-in`, staying `--t-toast` ([`toast.md`](toast.md)) [pin](../interaction/prototype.html?pin=anchored-panel:done) |
| empty | does not apply: a sheet is never opened empty | does not apply: the panel always holds the story's switch or Unfollow |
| error | "That did not save. Try again." above the actions (specs 03, 04), the alert line (`role="alert"`, `--ink` words with the info icon, `--fs-2`); a field's error under it; the sheet stays open and keeps what was set [pin](../interaction/prototype.html?pin=task-dialog:error) | "That did not save. Try again." under the switch, the same alert line; the switch returns to what it was and the panel stays open [pin](../interaction/prototype.html?pin=anchored-panel:error) |
| arrive | under 1024 it slides up from `--sheet-shift` over `--t-sheet` · `--ease-drawer` with its scrim, its lip live; from 1024 it fades in over `--t-fade`, no slide. Reduced motion: in place at once [pin](../interaction/prototype.html?pin=task-dialog:arrive) | it fades in over `--t-fade`, grows from `--anchor-from` and moves `--anchor-shift`, origin at its control; opened by keyboard, at once. Reduced motion: in place at once [pin](../interaction/prototype.html?pin=anchored-panel:arrive) |
| leave | under 1024 it slides down over `--t-sheet-out`; from 1024 it fades over `--t-fade-out`; focus returns to the opener [pin](../interaction/prototype.html?pin=task-dialog:leave) | it fades over `--t-fade-out` and reverses its grow and shift (`--anchor-from`, `--anchor-shift`); Escape returns focus to the control [pin](../interaction/prototype.html?pin=anchored-panel:leave) |

## Sizes per size class

| class | task sheet | anchored panel |
|---|---|---|
| compact-narrow | the foot sheet, the full width (320 at 320), top corners `primitive.radius.sheet`, bottom corners square ([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews) | none: the modal sheet with Close |
| compact | the foot sheet, the full width (390 at 390) | none: the modal sheet |
| medium | the foot sheet (phase 3a kept it) | anchored, from 600 |
| expanded | centred: a 520 × 416 box at x 252, y 176 in 1024 × 768 ([phase-2c.md](../measurements/phase-2c.md), Task sheet and centred modal) | anchored |
| expanded-wide | centred: at x 460, y 242 in 1440 × 900 | anchored |

## Content rules and limits

- **One short job.** A few inputs and at most one main action; never a long form or a reading (sheet.md).
- **One close.** Close in the head or a dismissing action at the foot, never both.
- **The main action says its verb** (Turn on, Save, Send by email); the dismissing one is a real button of equal
  ease ("Not now", spec 03; India's dark-pattern guidelines).
- **Two equal answers** (spec 02's first-follow ask) sit side by side and stack only where they cannot share a line.
- **No confirm before an undoable action** (spec 02 rule 4) and no dialog for a message or an error.
- Devanagari, Kannada, Urdu and right to left: as sheet.md; the anchored panel's start mirrors to its control's
  right edge.

## Accessibility

- **Modal.** `showModal()`: the page inert, focus trapped (12 Tab presses stayed in the sheet), on the title
  (`tabindex="-1"`; its ring and halo only when focus came from the keyboard) or on Close; Escape, and a press that
  begins and ends on the backdrop, close it and focus returns to the opener; a drag from inside released on the
  backdrop does not; no sheet on the page has two closes ([phase-2c.md](../measurements/phase-2c.md), Task sheet
  and centred modal, and Fix round after the reviews).
- **Anchored.** `show()`, after its control in the DOM and the tab order; no trap. Escape, a press outside, a second
  press of `Following`, a resize of the window, and focus leaving it for anything but the control close it; Escape
  returns focus to the control. Shift+Tab back to `Following` leaves it open, and Enter or a press on the control
  then closes it. `aria-expanded` is `true` while it is open and `false` once it closes. Measured on the story,
  record and Today at 390, 768 and 1440 in en and ur: 18 of 18 runs pass ([phase-2c.md](../measurements/phase-2c.md),
  Following panel); the second and third press by mouse and keyboard at 1024 (Fix round after the reviews).
- **Names.** `aria-labelledby` the title; the first-follow ask, which has no title in spec 02, by its sentence.
- **Targets.** 44 × 44 at least, the actions `primitive.space.2` apart.
- **Forced colours.** The edge is a border and the ring an outline, both kept; the focused title's ring too.

| pair | dark | light | source |
|---|---|---|---|
| task sheet face: `raised-2` on the scrim over the ground (non-text; required in light) | 1.21 | 3.08 | DESIGN.md (token check) |
| task sheet edge: `ink-3` on the scrim over the ground (non-text; required in dark) | 6.07 | 1.91 | DESIGN.md (token check) |
| anchored panel words: `on-glass` on its glass, over pure black and pure white | at least 4.5 | at least 4.5 | DESIGN.md Material (the token check fails a name under 4.5) |
| busy main action: `ground` on `ink-2` | 8.37 | 6.85 | DESIGN.md |

- **Reduced motion.** The foot sheet's slide, the centred sheet's fade and the anchored panel's fade and growth are
  0: each appears and leaves in place.

## Right and wrong uses

Right:
- Spec 04's "Read the news in" as a task sheet: the rows, Save and Cancel, no Close; centred from 1024.
- Spec 03's explanation as a task sheet with Turn on and Not now; Escape is Not now.
- What opens from `Following` from 600, anchored under it with no scrim.

Wrong:
- "Are you sure you want to unfollow?" before an Unfollow.
- An anchored panel with a scrim and a focus trap.
- Close in the head and Not now at the foot.
- A centred alert box for an error or a confirmation.

## Native note

| web | native |
|---|---|
| task sheet, foot under 1024 | iOS `.sheet` with detents; Android `ModalBottomSheet` |
| task sheet, centred from 1024 | iPad the form sheet presentation; Android a `Dialog` at `component.sheet.width` |
| anchored panel | SwiftUI `.popover` on the control (a sheet at compact on its own); Compose `Popup` with a pane title, never `DropdownMenu` |
| Escape, a press outside | the system swipe, a tap on the dimming and Android's back do the dismissing action |

Re-measure on a device: the popover's place beside the safe area; the form sheet's size on iPad; that VoiceOver
and TalkBack land on the title first.

## Open

Differences from specs 02 to 04, which are not edited:

1. **Spec 03's explanation** holds "two switches"; here multiple choice rows (ruling F1;
   [`form-inputs.md`](form-inputs.md) Open 1). A founder question.
2. **Spec 02's first-follow ask** is drawn in D with neither a title nor a Close, and with no dismissing action
   (both answers are answers); spec 02 makes closing without an answer "Not answered". The close rule needs a
   form for it. Open: phase 4a, with the gallery.
3. **Spec 02's first follow on a story page** is an offer in place, not a panel (follow-control.md Open 6).

Other open items:

4. **Closed in 3a:** the centred sheet is from 1024 (shell.md); medium keeps the foot sheet.
5. **The task sheet's save error** is drawn in the [prototype](../interaction/prototype.html) (`task-dialog`). The explanation's blocked body and its
   "Check {address} and confirm" body are drawn in phase 2d-i (`d/you.html?f=offer&sheet=blocked`, and after `Send
   by email` signed out).
6. **A sheet that opens another sheet** (the alerts switch with no permission opening the explanation): ruled R5
   (README decision 45), the panel closes first, then the sheet opens; not built (follow-control.md Open 11). Open: T-083.
   `Use email instead` closes the blocked sheet and opens `Get told by email`, never one over the other.
7. **Text metrics were measured with web fonts blocked** in the fix round and the accessibility review (fallback
   fonts); they need a re-measure with the fonts loaded in phase 4a.
8. **The explanation's choice group** is named by its sheet's title (ruling X11) and described by `Choose any that
   apply.` (PRODUCT.md V-40), built in phase 2d-i ([`notification-explanation.md`](notification-explanation.md)).
