# Follow control

## Purpose

Follow is the one control that lets a reader keep a story: press it and the story is followed, and its changes
appear in Following. It is the same everywhere a story is named (spec 02 rule 1): an outlined button whose word
says the state, `Follow` or `Following`, never by a fill, a tone or a symbol. While a press is saved it says so
in its word (`Following…`, `Unfollowing…`) and stays the same width, so nothing beside it moves. Pressing
`Following` opens a small panel holding the story's alerts switch and `Unfollow`: a sheet that blocks the page on a
phone, a panel anchored under the control from medium. A follow is confirmed by the toast "Following"; an unfollow
says nothing, because the control in place, now reading `Follow`, is the undo.

## References

File: `~/prism-program/design-refs/components/follow-control.md` (8 mobile, 6 desktop), which reuses
`design-refs/follow.md` (board rows D1, D2, D4, D5). Caveat kept from the file: busy and signed-out states appear in
no reference.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Medium | the control under the title, beside printed counts | the dark filled pill |
| mobile | MLS | the state said by the word; alerts kept apart from the control | the check glyph as a second mark, the bell |
| mobile | Bloomberg | one outlined control per row | the Explore / Following tabs |
| mobile | Google | the control on a feed's header row | the chip form |
| mobile | komoot | pressing Following opens what follows; Cancel in the thumb's reach | Block; the action sheet's list form |
| mobile | Twitch | | a confirm before unfollowing, the red fill (spec 02 rule 4: Unfollow is not confirmed) |
| mobile | SHEIN | | the confirm dialog listing what stops |
| mobile | Garmin Connect | a panel from `Following` that holds Unfollow as a plain row | the favourites row, the menu role |
| desktop | X | the control at the end of a row | the black pill |
| desktop | Threads | a printed count of what is followed | the tabs |
| desktop | X (an account) | counts beside the control | the cover art |
| desktop | Spotify | an outlined Follow | the "···" menu that repeats it |
| desktop | Peerlist | | the centred confirm and "Yes, unfollow" |
| desktop | Instagram | a list opened from `Following` with Unfollow as its last row | favourites, mute, restrict; the menu role |

**Phone and desktop.** The control is the same on both. What opens from `Following` differs by size class, as spec
02 decides: at compact a modal sheet from the foot, named by the story, with Close; from medium a non-modal panel
anchored under the control, with no scrim and no Close, next in the tab order. The references' confirm dialogs are
left on both: Unfollow is plain and undoable, never confirmed.

## Anatomy

DOM (D's `ui.js`, `UI.follow`): `button.btn[data-follow]` > `span.fw` (four `span[data-w]`, one `.on`) +
`span.vh[lang=en]` " {story}". Following adds `data-on`, `aria-haspopup="dialog"`, `aria-expanded`.

| part | token |
|---|---|
| the control | [`button.md`](button.md)'s outlined button: target `primitive.size.target`, shape `primitive.radius.control`, side padding `primitive.space.5`, edge `primitive.stroke.outline` in `semantic.{theme}.ink`, no fill in either state |
| its words | the text voice, `semantic.role.ui`, `primitive.fontWeight.strong` (Urdu `text`); the four words (follow, following, following busy, unfollowing busy) share one grid cell and the hidden ones are `visibility: hidden`, so the control is as wide as its longest word in every language (M5) |
| the story's name | visually hidden after the word, `lang="en"` in D, completing the accessible name |
| compact panel | the modal sheet ([`sheet.md`](sheet.md)): `semantic.{theme}.raised-2`, edge `primitive.stroke.hairline` in `semantic.{theme}.ink-3`, top corners `primitive.radius.sheet`, at most `component.sheet.width`; head: the story's name as its `h2`, Close |
| anchored panel (from medium) | `semantic.{theme}.raised-2`, the same `ink-3` hairline edge, all corners `primitive.radius.sheet`, width `component.sheet.anchor-width` (at most the screen less two `component.shell.gutter`), `primitive.space.2` under the control, its start on the control's start (mirrored right to left), kept inside the gutters; no scrim, no Close, no slide; head: the story's name |
| the switch row | "Alerts for this story", its sentence under it, the state word and the capsule ([`form-inputs.md`](form-inputs.md)) |
| Unfollow | a plain row (`button.pf-row`): the text voice at `semantic.role.ui`, `ink`, a `primitive.stroke.hairline` in `hair` above, at least `primitive.size.target`, the 6% press tone; not drawn as destructive |
| the toast | [`toast.md`](toast.md): "Following", no control, 5 s |

## Variants

By where it stands (one control, the same everywhere):
- **A story's head**: at the end of the span line; it wraps under the line on a phone (pages/story.md).
- **A story line** (an edition item, a record's "Part of"): the story's name as a link, `{d} developments`, then
  Follow (pages/today.md, pages/record.md).
- **A row in Stories, the Following tab, a person, subject or company page**: not drawn in D (Open 9). On a person,
  subject or company the panel holds no switch (spec 02).

Panels it opens (spec 02):
- **What opens from Following**: the switch, then Unfollow. Modal at compact, anchored from medium.
- **The limit panel** (a sixth follow): modal, titled `You follow {k} of {n} stories`; the sentence; `Your {n}
  stories`, one line each with its own `Unfollow` (named `Unfollow {story}`); `Not now`. D draws the form for
  while Plus is not on sale.
- **The first-follow ask**: modal, named by its sentence (spec 02 gives it no title); `Remember` and `Don't
  remember`, offered equally side by side, stacked only where they cannot share a line.

## States

| state | what it looks like | in D |
|---|---|---|
| default | `Follow`, outlined | drawn (story, record, the sequence) |
| hover | the outlined hover flood ([`button.md`](button.md)), gated to a fine pointer | in CSS |
| pressed | the press scale and the 11% flood (button.md); under reduced motion colour only | in CSS |
| focus | the 2 px ink ring and its ground halo | drawn |
| disabled | does not apply on its own: the control is only `aria-disabled` while busy (README 20) | |
| busy | `Following…` or `Unfollowing…` in the same box, `aria-busy="true"` and `aria-disabled="true"`; focus stays; a second press is ignored. While the follow state has not loaded, `Follow`, busy (spec 02) | drawn (busy); not loaded: not drawn |
| selected | `Following`: the word alone says it; no fill and no tone (M5); `aria-haspopup="dialog"`, `aria-expanded="false"`. Open: `aria-expanded="true"` and the panel | drawn, both panel forms live from 600 |
| empty | does not apply: the control always carries its word | |
| error | could not save: the control returns to its earlier word, and a state line says so in place (`role="alert"`), never a toast (ruling C1): "That did not save. Try again." (spec 02's words), under it in a story's head, beside or under it in a row; the control is the retry (Open 3). Follow state failed to load: `Follow`, nothing said (spec 02) | drawn as static frames (A3): D has no request; the row's frame still draws the toast (Open 15) |

Pressing `Following` again while its anchored panel is open closes it.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; no wrap and 0 px overflow at 320 in four languages (phase-2c, Follow width) |
| compact | the control as wide as its longest word; the panel is the modal sheet |
| medium | the anchored panel from 600 (spec 02 "from medium up"; D's switch point); DESIGN.md defers the medium layout to phase 3 |
| expanded | as medium |
| expanded-wide | as medium |

Measured widths, the same in all five states (Follow, Following…, Following, Unfollowing…, Follow): en 129.6,
hi 160.8, kn 204.0, ur 167.1 px; 0.00 px change on story, record and sequence at 320, 390 and 1440, both themes
(phase-2c, Follow width). Before M5 the control grew by 19.8 (en) to 62.3 px (ur) when pressed.

## Content rules and limits

- **"Follow" is the only verb**; the destination is `Following` (spec 02). The four words are translated strings
  (D's Hindi, Kannada and Urdu are drafts, T-046).
- **The longest word sets the width** in every language, so a long busy word never moves a neighbour.
- **The accessible name** is the visible word plus the story: `Follow {story}`, `Following {story}`, busy
  `Following… {story}`. In Hindi, Kannada and Urdu that word order may not be the language's (A4; Open 8).
- **No second symbol** on the control: whether alerts are on is said in the panel, in words (spec 02 rule 2).
- **Devanagari and Kannada** keep their script's floor; Kannada's longest word gives the widest control (204 px).
- **Urdu.** The word at weight 400; the panel's start mirrors to the control's right edge.
- **Worst case.** At 200% text at 320 the page does not scroll sideways; the first-follow ask's two answers stack
  to one column; the panel's head wraps with Close kept at its end (phase-2c, Following panel).

## Accessibility

- **Role and name.** A `<button>`, named from its content (no `aria-label`), with no `aria-pressed`: the changing
  word is the state (button.md). Busy: `aria-busy` and `aria-disabled`, never `disabled`, so it keeps focus.
- **What opens.** `aria-haspopup="dialog"` and `aria-expanded` on `Following` at every size: it holds a switch and a
  button, never menu items. The panel is a dialog named by the story (`aria-labelledby` its `h2`). On open, focus
  moves to the switch (to `Unfollow` where there is no switch).
- **Modal (compact).** Focus is trapped; Escape, Close and a press on the scrim close it; focus returns to the control.
- **Anchored (from medium).** It follows the control in the DOM and the tab order; no trap. Escape, a press outside,
  focus leaving it and a second press of `Following` close it; Escape returns focus to the control. Measured on the
  story, record and Today at 390, 768 and 1440 in en and ur (18 runs, all pass): modal under 600, anchored from 600
  inside the screen, 8 px under the control; Space toggles the switch; the setting is kept on reopen; Tab out
  closes the anchored form and stays trapped in the modal one; `Unfollow` goes busy, then `Follow` (phase-2c,
  Following panel).
- **The switch** is `role="switch"` with `aria-checked`, its sentence its description (`aria-describedby`).
- **The toast** is `role="status"`, said on a follow; nothing is said on an unfollow, and a "Following" still
  showing is cleared ([`toast.md`](toast.md)).
- **Target and gap.** At least 44 high; 8 px to Share on a record at 320 (phase-2c, Follow).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps the control clear of the floating bar.

| pair | dark | light | source |
|---|---|---|---|
| word and edge: `ink` on `ground` | 16.63 | 16.30 | phase-2c, Follow |
| panel text: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |
| anchored panel edge: `ink-3` against the page (non-text) | 5.83 | 5.27 | phase-2c, Following panel |
| modal sheet edge: `ink-3` on the scrimmed page (non-text) | 6.07 | 3.45 | DESIGN.md (token check) |

- **Reduced motion.** The press is colour only; the modal sheet appears without sliding; the anchored panel never
  slides; the switch moves at once.

## Right and wrong uses

Right:
- Follow outlined at the end of a story's span line, and the same outlined control on a record's "Part of".
- `Following…` in the same box while the press is saved, then `Following` and the toast "Following".
- Pressing `Following` on a phone: the sheet named by the story, the switch, then Unfollow.
- From medium, the panel under the control, closed by Escape or a press outside.

Wrong:
- Follow filled on the story page, or a tone that says Following.
- Unfollow on the second press with no panel, or a confirm before unfollowing.
- A bell or check beside the word for alerts.
- An Undo or "Turn on alerts" inside the toast, or "That did not save. Try again." as a toast.
- The control growing when its word changes.

## Native note

| web | native |
|---|---|
| a button whose word changes, no `aria-pressed` | a button whose label changes; iOS `accessibilityLabel("Follow {story}")`, no `.isSelected` trait; Compose `contentDescription`, no `Role.Switch` or `toggleable` |
| busy word, `aria-busy` + `aria-disabled` | the busy word and an announcement of it where the label change is not re-read; the button ignores presses but keeps focus |
| the longest word's width | measure the four translated words and fix the control's width to the widest, at the current text size |
| modal sheet at compact | `presentationDetents` sheet; Material `ModalBottomSheet` |
| anchored panel from medium | SwiftUI `.popover` anchored to the control (it becomes a sheet at compact on its own); Compose `Popup` anchored to the control, given a pane title, never `DropdownMenu` (it is announced as a menu) |
| the toast | as [`toast.md`](toast.md) |

Re-measure on a device: the four words' widths at the largest Dynamic Type size; the popover's placement beside
the safe area; that VoiceOver and TalkBack read the busy and done words once.

## Open

Differences from `docs/design/specs/02-follow.md`, which is not edited (R3; a founder question is pending,
decisions §12 question 1). Each is carried by the founder request.

1. **After the press.** Spec 02 confirms with messages that carry actions: `Following. Changes to this story appear
   in Following.` with `Turn on alerts`; `Following on this device.` with `Turn on alerts` (signed out);
   `Following. Stories on {name} appear in Following.`; `Unfollowed.` with `Undo`. A message with an action stays
   until used, dismissed (`Dismiss`) or replaced; one without leaves after 6 s (rules 4 to 7). This system follows
   DESIGN.md: the toast "Following" with no control for 5 s, an unfollow says nothing, and `Turn on alerts` lives in
   the panel's switch and spec 03's offer in place.
2. **Undo restores the alert setting** (spec 02 rule 4). Here the control in place is the undo: an unfollow keeps
   the story's alert setting, so a re-follow restores it (ruling C2; decisions §3C default; T-036 keeps it). D's
   `unfollow()` still clears it at this commit (`delete el.dataset.alerts`, ui.js), so a re-follow in D starts with
   alerts off: the fix is in d/, not yet made.
3. **Could not save in a row.** Spec 02: a message `That did not save. Try again.` with the action `Try again`.
   Spec 02 keeps the row's sentence out of the row because it would move the row's neighbours. Here: the control
   returns to its earlier word and `That did not save. Try again.` stands beside or under it as a state line with
   `role="alert"`, moving what follows; the control is the retry. A failed save is never a toast (ruling C1, which
   settles the conflict with DESIGN.md's toast rule and [`toast.md`](toast.md)); what stays open is the difference
   from spec 02: no message, no `Try again` action, and the row grows.
4. **The limit panel's swap message** `Following. Unfollowed {story}.` with `Undo`, and its failure line, are spec
   02's; no form is ruled for them without a control. Not drawn.
5. **The message region.** Spec 02 names one region `Notifications` and keeps a message while it has focus or the
   pointer; here the toast is the one `role="status"` and never takes focus.
6. **The first follow on a story page** is an offer in place under the header in spec 02, and a panel elsewhere;
   D draws the panel only. Phase 3.

Other open items:

7. **The limit panel's other forms** (Plus on sale; over the limit, `You follow {k} stories`): no copy or price to
   print. Not yet drawn in D: gallery, phase 4a.
8. **The accessible name's word order** in Hindi, Kannada and Urdu (A4): T-046; an `aria-label` would lose the
   story's `lang`.
9. **Rows in Stories and the Following tab**, and person, subject and company pages: not drawn (phase 3).
10. **Follow state not loaded** (busy `Follow`) and **failed to load**: not yet drawn in D: gallery, phase 4a.
11. **Turning the switch on with no permission** should open spec 03's explanation; a sheet that opens another
    sheet is not ruled, so D does not wire it (phase 3).
12. **The anchored panel's layer** is a literal 6 in D (the toast's value); no token names it (phase 4a).
13. **The story page's Follow** was filled in D; it is outlined now (R3 3B), a note for the founder.
14. **Medium.** D switches to the anchored form at 600 while DESIGN.md defers the medium layout to phase 3, which
    places it.
15. **The row's could-not-save frame** on `d/components-2c.html` (`ui-2c.js`, section C) still draws the toast
    "That did not save."; ruling C1 moves it into a state line beside the control, in spec 02's words `That did not
    save. Try again.` (D's `notSavedRow` string). The fix round redraws it.
