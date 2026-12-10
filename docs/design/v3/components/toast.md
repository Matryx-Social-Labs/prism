# Toast

## Purpose

A toast says, in one short line, that an action the reader just took has worked, when the page would not otherwise
say it in place: "Following" after Follow, "Link copied" after Share (D's strings). It appears above the lens bar,
stays a few seconds, and goes by itself. It holds no control and never takes focus. It is never an error, a
warning, a choice or anything the reader would lose by missing it.

## References

File: `~/prism-program/design-refs/components/toast.md` (7 mobile, 9 desktop; coverage row `toast`). Caveat kept
from the file: no news app showed a toast; these are other products.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Google Photos | it sits above the nearest bar, so it never covers it | the Undo |
| mobile | Starbucks | the same: right above the bottom bar | the full-width bar; the Undo |
| mobile | Notion Mail | a compact rounded shape, one short phrase | the Undo |
| mobile | Meta AI | it names the thing acted on | the deleted item's text |
| mobile | CVS Health | a plain sentence | the Undo and the close button |
| mobile | Avec | | the top of the screen (it collides with the status area) |
| desktop | Pinterest | bottom-centre, small, one short phrase | the Undo |
| desktop | Coda | it names the action and where its result went | the Undo link, the close |
| desktop | Todoist | it echoes the new state | the Undo, the close |
| desktop | Curater | a check beside the words, the words carrying the meaning | the top-right placement |
| desktop | Asana, Quicken | | the bottom-left corner card; the close |

**Phone and desktop.** On a phone the toast sits just above the floating lens bar, centred, within the thumb's
reach. The references put it at the bottom centre or a bottom corner on desktop, clear of the content column. D
keeps the phone's position at every width, though the bar is docked in the masthead from 1024 (Open 2). Same on
both: one line naming what happened, no Undo, gone by itself.

**Why no Undo and no close.** Every action that confirms with a toast is undone by its own control in place
(Follow becomes Following and back); a toast with no control needs no close, and stays out of the focus order.

## Anatomy

| part | token | note |
|---|---|---|
| surface | `semantic.{theme}.raised-2` | solid; never glass |
| edge | `primitive.stroke.hairline` in `semantic.{theme}.hair` | |
| corners | `primitive.radius.toast` | |
| check icon | interface icon at 16 (small), stroke 1.75, in the text's colour | repeats the words, never replaces them |
| words | the text voice, `semantic.role.small`, `primitive.fontWeight.text`, `semantic.{theme}.ink` | one line where it fits |
| padding, gap | `primitive.space.2` by `primitive.space.4`; gap `primitive.space.2` | |
| height | at least `primitive.size.target` | |
| width | its content, at most `component.toast.width`; `primitive.space.3` from each screen edge | |
| position | fixed, centred, `primitive.space.3` above the floating bar (the bar's offset from the foot plus `component.lens-key.height` plus twice `component.bar.padding`) | no single token (Open 3) |
| layer | `primitive.z.toast`, above `primitive.z.dock` | |
| live region | the toast's element is in the page from the start, empty, so its words are announced when they arrive | |

## Variants

One. The words change; nothing else does. There is no error toast, no toast with an action, no coloured toast and
no toast with a title.

## States

| state | what it looks like | trigger |
|---|---|---|
| default | shown: surface, check, words; above the bar | an action that confirms with a toast succeeds |
| hover | does not apply: the toast holds no control and takes no pointer (`pointer-events: none`), so nothing under it is blocked | |
| pressed | does not apply, as hover | |
| focus | does not apply: the toast never takes focus; focus stays on the control that acted | |
| disabled | does not apply: nothing in it can be used | |
| busy | does not apply: a toast reports a finished action; an action in progress is busy on its own control (Follow's "Following…", `aria-busy`) | |
| selected | does not apply | |
| empty | at rest the live region is in the page, empty and invisible | before any message, and after one leaves |
| error | does not apply: an error is never a toast. It is one line in the page with Try again (`role="alert"`). A failed action shows no toast (D's Share shows none when the copy fails) | |

A second message while one shows replaces its words and starts its time again; toasts never stack.

## Sizes per size class

| class | form |
|---|---|
| compact-narrow | centred above the bar, at most the screen less `primitive.space.3` a side |
| compact | centred above the bar, at most `component.toast.width` |
| medium | the phone form until phase 3 designs medium |
| expanded | D: the same place, centred, though the bar is docked in the masthead (Open 2) |
| expanded-wide | as expanded |

On a screen under 480 px high, where the bar is not pinned, the toast keeps its place above the foot.

## Content rules and limits

- **One short line**: what happened, in the past or as the new state ("Link copied", "Following"). No sentence
  about anything else, no count, no lens hue, no link.
- **Only for news the reader loses nothing by missing**: the result is already true and either shows in place
  (the button's new state) or can be checked again. Anything else goes in the page.
- **Wraps, never cut.** A long translation wraps inside `component.toast.width`; the toast grows taller.
- **Devanagari and Kannada.** `semantic.role.small` holds the 15 px step, above the Indian-script floor; leading
  `primitive.lineHeight.indic`.
- **Urdu.** The role steps up to 16 px (`primitive.fontSize.3`), weight 400, leading `primitive.lineHeight.urdu`;
  the check sits at the inline start, which is the right.
- **Worst case.** The longest drafted string at 320 px in Kannada or Urdu wraps to two lines and stays clear of the
  bar.

## Accessibility

- **Role and timing (decided).** The toast is `role="status"` (implicitly `aria-live="polite"`, `aria-atomic`),
  shown for 5 s (D's `TOAST_MS`), with no control. Why: WCAG 4.1.3 (Status Messages) asks that a message reporting
  the result of an action be announced without moving focus, which a status region does; polite, because a
  confirmation must not interrupt what is being read, and `alert` is kept for errors. WCAG 2.2.1 (Timing
  Adjustable) does not bind it, because its going away takes nothing from the reader: it holds no control, and its
  news is already true in place or can be checked again. A message that needs a control, or that says something
  found nowhere else, is therefore not a toast.
- **Name.** The words are the whole message; the check is `aria-hidden`.
- **Keyboard.** None: it is not in the focus order.
- **Targets.** None of its own; it takes no pointer, so it never covers a target.
- **Gap.** At least `primitive.space.2` from the bar (measured 10 px at 320 and 390).

| pair | dark | light | source |
|---|---|---|---|
| words and check: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |

- **Reduced motion.** It appears and leaves at once (`component.toast.shift` and both durations are 0); its time on
  screen is unchanged.

## Motion

| motion | token | reduced motion |
|---|---|---|
| it comes: fades in and moves `component.toast.shift` up to its place | `primitive.duration.toast-in` · `primitive.easing.out` | instant |
| it leaves, faster than it came | `primitive.duration.toast-out` · `primitive.easing.out` | instant |

## Right and wrong uses

Right:

- "Following" after Follow is pressed, while the button itself now reads Following.
- "Link copied" after Share copies the address, only when the copy worked.
- One toast at a time, the newest words replacing the old.

Wrong:

- An error, a lost connection or a failed load as a toast.
- An Undo, a link or a close button in a toast.
- A toast to explain a lens, announce a new edition, or advertise anything.
- A toast at the top of the screen, over the bar, or in the lens hue.
- Glass on the toast.

## Native note

| web | native |
|---|---|
| a `role="status"` paragraph | iOS has no system toast: a custom overlay view above the bar, announced with `AccessibilityNotification.Announcement` (UIKit `UIAccessibility.post(notification: .announcement)`); Android: a Material `Snackbar` with no action, or a custom view with `accessibilityLiveRegion` polite; React Native: `AccessibilityInfo.announceForAccessibility` |
| 5 s on screen | iOS: the same 5 s. Android: honour `AccessibilityManager.getRecommendedTimeoutMillis` (the reader's "time to take action" setting), which may lengthen it. The system `Toast` is 2 or 3.5 s and is not used |
| above the bar | above the native lens bar and the safe area; never over the tab bar or the home indicator |
| motion | the same fade and shift; Reduce Motion makes it instant |

Platform limits: a system toast or banner cannot take `raised-2` or the text voice, so the toast is drawn by the
app. Re-measure on a device: its position above the native bar with the safe area; the wrap of the longest
drafted string with Dynamic Type at its largest; that VoiceOver and TalkBack read it once, without moving focus.

## Open

1. **No token for its time on screen** (5 s, `TOAST_MS` in D's `ui.js`). Phase 2a tokens.
2. **Desktop placement.** From 1024 the bar is docked in the masthead, yet D keeps the toast where the floating
   bar would be. The references put it bottom centre or in a bottom corner. Phase 3.
3. **No single token for its offset** above the floating bar; D computes it from the bar's parts and a raw 16 px
   foot offset that is not the safe-area-aware offset the bar uses. Phase 2a tokens.
4. **Under an open sheet** the toast is hidden by the modal's top layer ([`sheet.md`](sheet.md) Open 5). Phase 3.
5. D's toast is `role="status"` with an explicit `aria-live="polite"`; the explicit attribute is redundant and
   harmless. DESIGN.md (Open 5) left the role and timing to phase 2b; this spec decides them now (above).
