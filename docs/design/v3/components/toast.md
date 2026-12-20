# Toast

## Purpose

A toast says, in one short line, that an action the reader just took has worked: "Following" after Follow (D's
string), "Unfollowed." after Unfollow (spec 02's message without its `Undo`). It is allowed only when the same news also shows in place (the button now reads Following), so it is a
second, passing voice for a result the page already shows. It appears above the band (from 1024 at the bottom start), stays 5 s, and goes by
itself. It holds no control and never takes focus. It is never an error, a warning, a choice or news found nowhere
else. **Share does not toast:** it confirms with a status line in place and reports a failure with a
`role="alert"` line (DESIGN.md, Numbers, coverage and state).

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

**Phone and desktop.** Under 1024 the toast sits `primitive.space.3` above the band, centred, within the thumb's
reach. The references put it at the bottom centre or a bottom corner on desktop, clear of the content column; from
1024, where the bar is docked in the masthead, it sits at the bottom start, `primitive.space.6` up (DESIGN.md Material). Same on
both: one line naming what happened, no Undo, gone by itself.

**Why no Undo and no close.** Every action that confirms with a toast is undone by its own control in place
(Follow becomes Following; pressing Following opens its panel, whose Unfollow turns it back). An unfollow toasts
"Unfollowed." with no `Undo`, because the control in place, now reading Follow, is the undo; its words replace a
"Following" still showing ([`follow-control.md`](follow-control.md)). A toast with no control needs no close, and
stays out of the focus order.

**Why the toast repeats the control's word.** "Following" and "Unfollowed." say what the control in place already
shows. They earn their place as the status announcement: a focused button's changed name is not re-read by every
screen reader, and the toast's `role="status"` says it. They are not there to add news, so nobody adds words to
them.

## Anatomy

| part | token | note |
|---|---|---|
| surface | glass whole: `glass.surface` (DESIGN.md Material); its static form `glass.solid` | one of the seven glass surfaces (README decision 120); States says each tier's form |
| edge | `primitive.stroke.hairline` in `glass.rim`, the top light `glass.top` | |
| corners | `primitive.radius.toast` | |
| check icon | interface icon at 16 (small), stroke 1.75, in the text's colour | repeats the words, never replaces them: the check means "yes" and never stands alone (DESIGN.md Iconography) |
| words | the text voice, `semantic.role.small`, `primitive.fontWeight.text`, `semantic.{theme}.on-glass` | one line where it fits |
| padding, gap | `primitive.space.2` by `primitive.space.4`; gap `primitive.space.2` | |
| height | at least `primitive.size.target` | |
| width | its content, at most `component.toast.width`; `primitive.space.3` from each screen edge | |
| position | under 1024 fixed, centred, `primitive.space.3` above the band as it is drawn: the band's offset from the foot plus its own height, which grows with text (rem) and with the compact form; from 1024 at the bottom start, on the page's margin, `primitive.space.6` up | no single token (Open 3) |
| layer | `primitive.z.toast`, above `primitive.z.dock` | |
| live region | the toast's element is in the page from the start, empty, so its words are announced when they arrive; its words are cleared when it leaves | |

## Variants

One. The words change; nothing else does. There is no error toast, no toast with an action, no coloured toast and
no toast with a title.

## States

| state | what it looks like | trigger |
|---|---|---|
| default | shown: glass, check, words; above the band (from 1024 at the bottom start). Live glass (`--surface-glass` over the blurred backdrop) in the full tier only, and only while no modal is open and, under 1024, no menu; otherwise its static form, opaque: `--glass-solid`, a `--hairline` `--glass-rim`, `--glass-top`, `--glass-sheen`. Under more contrast `--ground` with an `--ink` hairline. Words and check in `--on-glass` in every tier | Follow or Unfollow succeeds |
| hover | does not apply: the toast holds no control and takes no pointer (`pointer-events: none`), so nothing under it is blocked | |
| pressed | does not apply — as hover: it takes no pointer | |
| focus | does not apply: the toast never takes focus; focus stays on the control that acted | |
| disabled | does not apply: it is not a control, so nothing in it can be used | |
| busy | does not apply: a toast reports a finished action; an action in progress is busy on its own control (Follow's "Following…", `aria-busy`) | |
| selected | does not apply: it is not a choice | |
| done | the toast itself is the done state of the action that fired it: on its glass, `--r-toast` corners, it stays `--t-toast` (the clock stops while the tab is hidden), then leaves [pin](../interaction/prototype.html?pin=toast:done) | the action's result |
| arrive | it fades in and rises `--toast-shift` to its place over `--t-toast-in` · `--ease-out`; one at a time. Reduced motion: in place at once, its time on screen unchanged [pin](../interaction/prototype.html?pin=toast:arrive) | the action succeeds |
| leave | it fades and moves `--toast-shift` over `--t-toast-out` · `--ease-out`, faster than it came; its words are then cleared. Reduced motion: gone at once [pin](../interaction/prototype.html?pin=toast:leave) | `--t-toast` has passed, or a new message replaces it |
| empty | at rest the live region is in the page, empty and invisible; its text is removed when a message leaves, so browse mode never reads stale words | before any message, and after one leaves |
| error | does not apply: an error is never a toast. It is one line in the page with Try again (`role="alert"`). A failed action shows no toast; it shows its alert line in place. A Follow that did not save returns to its earlier word and "That did not save. Try again." appears beside or under it as a `role="alert"` state line, in a story's head and in a row alike; the control is the retry (ruling C1) | |

Forced colours: `Canvas` with a 1 px `CanvasText` border, the check and the words in `CanvasText`; the message is said in words and the check, never by colour. Reduced transparency: the static form at once in every tier, opaque `--glass-solid` with no backdrop blur (DESIGN.md Material, reader settings).

## Sizes per size class

| class | form |
|---|---|
| compact-narrow | centred above the bar, at most the screen less `primitive.space.3` a side |
| compact | centred above the bar, at most `component.toast.width` |
| medium | the phone form (phase 3a kept it) |
| expanded | at the bottom start, on the page's margin, `primitive.space.6` up (the bar is docked in the masthead) |
| expanded-wide | as expanded |

On a screen under 480 px high, where the bar is not pinned, the toast keeps its place above the foot.

## Content rules and limits

- **One short line**: what happened, as the new state ("Following"). No sentence about anything else, no count, no
  lens hue, no link.
- **Only when the same news also shows in place** (the button's new word). A result the page does not otherwise
  show (a copied link) is a status line in place, not a toast.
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
  Adjustable) concerns time limits on content a reader needs; it has no exception for "nothing is lost", so the
  toast rests on the rule above instead: the same news is also shown in place, so the toast is a redundant,
  non-essential notification and no time limit is set on anything the reader needs. Its fixed 5 s is acceptable
  only because of that. A message that needs a control, or that says something not shown in place, is therefore
  not a toast.
- **Name.** The words are the whole message; the check is `aria-hidden`.
- **Keyboard.** None: it is not in the focus order.
- **Targets.** None of its own; it takes no pointer, so it never covers a target.
- **Gap.** At least `primitive.space.2` from the bar; D places it `primitive.space.3` above, as Anatomy says.
- **Focus not obscured (2.4.11).** It takes no pointer and no focus, and sits above the bar, never over a focused
  control's place in the page's end padding.
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px it is the screen less `primitive.space.3` a side and wraps;
  at 200% text and with text spacing overridden it grows taller (not measured yet with text spacing).

| pair | dark | light | source |
|---|---|---|---|
| words and check: `on-glass` on `glass.solid` (the static form) | 14.28 | 18.25 | DESIGN.md |
| words on live glass, over pure black and pure white | at least 4.5 | at least 4.5 | DESIGN.md Material (the token check fails a name under 4.5) |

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
- "Unfollowed." after Unfollow, while the button reads Follow again.
- One toast at a time, the newest words replacing the old.

Wrong:

- An error, a lost connection or a failed load as a toast; "That did not save. Try again." after a Follow in a row.
- An Undo in the toast after an unfollow, or a longer sentence than "Unfollowed.".
- "Link copied" as a toast: Share confirms in place, beside the control.
- An Undo, a link or a close button in a toast.
- A toast to explain a lens, announce a new edition, or advertise anything.
- A toast at the top of the screen, over the bar, or in the lens hue.
- The toast in a lens hue, or with a glass of its own beyond DESIGN.md Material's (a second blur, a tint).

## Native note

| web | native |
|---|---|
| a `role="status"` paragraph | iOS has no system toast: a custom overlay view above the bar, announced with `AccessibilityNotification.Announcement` (UIKit `UIAccessibility.post(notification: .announcement)`); Android: a Material `Snackbar` with no action, or a custom view with `accessibilityLiveRegion` polite; React Native: `AccessibilityInfo.announceForAccessibility` |
| 5 s on screen | iOS: the same 5 s. Android: honour `AccessibilityManager.getRecommendedTimeoutMillis` (the reader's "time to take action" setting), which may lengthen it. The system `Toast` is 2 or 3.5 s and is not used |
| above the bar | above the native lens bar and the safe area; never over the tab bar or the home indicator |
| motion | the same fade and shift; Reduce Motion makes it instant |

Platform limits: a system toast or banner cannot take the toast's glass or the text voice, so the toast is drawn
by the app. Re-measure on a device: its position above the native bar with the safe area; the wrap of the longest
drafted string with Dynamic Type at its largest; that VoiceOver and TalkBack read it once, without moving focus.

## Open

1. **Closed:** its time on screen is `primitive.duration.toast` (5 s, D's `TOAST_MS`), a reading time kept under
   reduced motion (README decision 126).
2. **Closed:** from 1024 the toast sits at the bottom start, `primitive.space.6` up (comp D, DESIGN.md Material).
3. **No single token for its offset** above the floating bar; D computes it from the bar's parts and a raw 16 px
   foot offset that is not the safe-area-aware offset the bar uses, and does not follow the bar's growth. Phase 4a.
4. **Under an open sheet** the toast is hidden by the modal's top layer ([`sheet.md`](sheet.md) Open 6). Open: T-040 (the stacking list).
5. D's toast is `role="status"` with an explicit `aria-live="polite"`; the explicit attribute is redundant and
   harmless.
