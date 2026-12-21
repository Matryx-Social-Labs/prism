# Follow control

## Purpose

Follow is the one control that lets a reader keep a story: press it and the story is followed, and its changes
appear in Following. It is the same everywhere a story is named (spec 02 rule 1): an outlined button whose word
says the state, `Follow` or `Following`, never by a fill or a tone: on `Following` the outline becomes the lit rim
and the check sits beside the word (decision 116). While a press is saved it says so
in its word (`Following…`, `Unfollowing…`) and stays the same width, so nothing beside it moves. Pressing
`Following` opens a small panel holding the story's alerts switch and `Unfollow`: a sheet that blocks the page on a
phone, a panel anchored under the control from medium. A follow is confirmed by the toast "Following", an unfollow by
the toast "Unfollowed.", neither with a control: the control in place, now reading `Follow`, is the undo.

## References

File: `~/prism-program/design-refs/components/follow-control.md` (8 mobile, 6 desktop), which reuses
`design-refs/follow.md` (board rows D1, D2, D4, D5). Caveat kept from the file: busy and signed-out states appear in
no reference.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Medium | the control under the title, beside printed counts | the dark filled pill |
| mobile | MLS | the state said by the word; alerts kept apart from the control | the bell (the check here sits beside the word, never alone) |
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
| the control | [`button.md`](button.md)'s outlined button: target `primitive.size.target`, shape `primitive.radius.control`, side padding `primitive.space.5`, edge `primitive.stroke.outline` in `semantic.{theme}.ink` for `Follow`; for `Following` the outline becomes the lit rim, `component.seat.control-rim-width` (2 px), hottest at the lower right, its weakest arc `rim-lo` (decision 116); no fill in either state |
| its words | the text voice, `semantic.role.ui`, `primitive.fontWeight.strong` (Urdu `text`); the four words (follow, following, following busy, unfollowing busy) share one grid cell and the hidden ones are `visibility: hidden`, so the control is as wide as its longest word in every language (M5); `Following` carries the check icon (`primitive.size.icon-small`, `aria-hidden`) beside its word, inside the same cell |
| the story's name | visually hidden after the word, `lang="en"` in D, completing the accessible name |
| compact panel | the modal sheet ([`sheet.md`](sheet.md)); head: the story's name as its `h2`, Close |
| anchored panel (from medium) | [`dialog.md`](dialog.md)'s anchored panel (its anatomy is written there only); head: the story's name |
| the switch row | "Alerts for this story", its sentence under it, the state word and the capsule ([`form-inputs.md`](form-inputs.md)) |
| Unfollow | [`button.md`](button.md)'s outlined button (`button.btn[data-unfollow]`, edge `primitive.stroke.outline` in `ink`), the same form in this panel and in the limit panel: it is an action, not a choice (ruling X10); not drawn as destructive |
| the toast | [`toast.md`](toast.md): "Following" on a follow, "Unfollowed." on an unfollow, no control, 5 s |

## Variants

By where it stands (one control, the same everywhere):
- **A story's head**: at the end of the span line; it wraps under the line on a phone (pages/story.md).
- **A story line** (an edition item, a record's "Part of"): the story's name as a link, `{d} developments`, then
  Follow (pages/today.md, pages/record.md).
- **A hub's header** (phase 3b-i, [`../pages/hub.md`](../pages/hub.md)): on a person or organisation, a sector, a
  subject and a place (a state is drawn). At every width it goes on the `h1` line when the name keeps its lines,
  then at the facts line's end if needed. It can take its own line at 200% text or on an empty entity at 390.
  A font or width refit restores focus to Follow when it had focus (README 112). Built with
  `UI.follow(name, state, plain)`, which adds `data-plain`.
- **A row in Stories or the Following tab**: not drawn in D (Open 9).

Kinds it follows: a story; a person, subject or company (spec 02); a place, a state or a country (the founder,
2026-12-14, request 20261214-194605; README 103). Spec 02 is not yet amended for place: outside this task, its
amendment goes in a note to T-035, T-050 and T-083. Hot topics under a place, followable on their own, come later.

Panels it opens (spec 02):
- **What opens from Following**: the switch, then Unfollow. Modal at compact, anchored from medium.
- **The hub panel** (a person, organisation, sector, subject or place): `Unfollow` alone, no switch (alerts are per
  story; spec 02). `UI.followBody(null)` drops the switch. Focus goes to `Unfollow` on open; `Unfollow` returns the
  control to `Follow` and focus to it (README 104). The head's lit Following rim stays on while the shared
  panel is open. The shared panel still draws the kit's 1 px Unfollow edge until T-041 and T-083 carry over the chrome.
- **The limit panel** (a sixth follow): modal, titled `You follow {k} of {n} stories`; the sentence; `Your {n}
  stories`, one line each with its own `Unfollow` (named `Unfollow {story}`); `Not now`. D draws the form for
  while Plus is not on sale.
- **The first-follow ask**: modal, named by its sentence (spec 02 gives it no title); `Remember` and `Don't
  remember`, offered equally side by side, stacked only where they cannot share a line.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), blocks `follow`,
`follow-panel`, `anchored-panel`). Decision 116 holds in every state: `Following` is the outline become the lit rim,
with the check beside the word, and its body stays clear: no fill and no flood, at rest, on hover or on press. Tones run
on `--t-fade` · `--ease-out`; a press gives in `--t-squash`, returns in `--t-press`, held at least `--t-press-min`.

| state | what it looks like | prototype |
|---|---|---|
| default | `Follow`, outlined: the edge `--outline` in `--ink`, no fill | the `follow` block |
| hover | gated to `(hover: hover) and (pointer: fine)`. `Follow`: the ink flood at `--flood-hover`. `Following`: no flood; the rim's weakest arc rises from `--rim-lo` to `--rim-hover` (full) | [hover](../interaction/prototype.html?pin=follow:hover) |
| pressed | `Follow`: the ink flood at `--flood-press` and the scale to `--press-scale`. `Following`: the scale only, no flood; the press opens its panel. Under reduced motion `--press-scale` is 1: `Follow`'s press is the tone alone; `Following`'s is the static rim change, the weakest arc to `--rim-hover` at once (colour, not motion), so the press is still answered | [pressed](../interaction/prototype.html?pin=follow:pressed) |
| focus | the `--ring` ink ring, offset `--ring-offset`, corners `--r-ring`, with its `--ring-halo` ground halo | [focus](../interaction/prototype.html?pin=follow:focus) |
| disabled | does not apply — on its own: the control is only `aria-disabled` while busy (README 20) | |
| busy | `Following…` or `Unfollowing…` in the same box, `aria-busy="true"` and `aria-disabled="true"`; focus stays; a second press is ignored. The seat's ring runs once toward `--busy-reach` over `--t-busy` and rests where it stopped; under reduced motion it stands at its reach. While the follow state has not loaded, `Follow`, busy (spec 02; drawn under the control in the block) | [busy](../interaction/prototype.html?pin=follow:busy) |
| selected | `Following`: the outline becomes the lit rim (decision 128); the check icon (`icon-small`, `aria-hidden`) sits beside the word, which says the state; the body clear (decision 116). `aria-haspopup="dialog"`, `aria-expanded="false"`; open, `aria-expanded="true"` and the panel | [selected](../interaction/prototype.html?pin=follow:selected) |
| done | the ring closes over `--t-fade` and goes (`--t-hold`); `Following` stays lit, and the toast "Following" says it once, for `--t-toast` ([`toast.md`](toast.md)) | [done](../interaction/prototype.html?pin=follow:done) |
| empty | does not apply: the control always carries its word | |
| error | could not save: the control returns to its earlier word, and a state line says so in place, never a toast (ruling C1): "That did not save. Try again." (spec 02's words), `--ink` words with the info icon at `--fs-2`, `role="alert"`, under it in a story's head, beside or under it in a row; the control is the retry (Open 3). Follow state failed to load: `Follow` at rest, nothing said (spec 02) | [error](../interaction/prototype.html?pin=follow:error) |

Forced colours: `Follow`'s edge is a 1 px `CanvasText` outline and `Following`'s lit rim a 2 px `Highlight` outline (`--seat-rim-c`); `Following`'s press doubles that outline at once, so the press is answered without the rim tone or the scale.

The panel `Following` opens: a modal sheet under 600, the anchored glass panel from 600 ([`dialog.md`](dialog.md),
[`sheet.md`](sheet.md)). One row each for the two forms where they differ.

| state | what it looks like | prototype |
|---|---|---|
| hover, pressed | does not apply — to the surface: the switch, Close and `Unfollow` inside take their own | |
| arrive | under 600: the sheet slides up `--sheet-shift` over `--t-sheet` · `--ease-drawer`, the scrim on the same clock, its lip (`--lip-h`) live while it rises. From 600: the panel fades, grows from `--anchor-from` and moves `--anchor-shift` from the control over `--t-fade`; opened by keyboard, at once. Under reduced motion both appear in place | [sheet](../interaction/prototype.html?pin=follow-panel:arrive) · [anchored](../interaction/prototype.html?pin=anchored-panel:arrive) |
| leave | under 600: the sheet slides down over `--t-sheet-out`, never a fade. From 600: the panel fades over `--t-fade-out` and reverses its grow and shift (`--anchor-from`, `--anchor-shift`). Under reduced motion both go at once | [sheet](../interaction/prototype.html?pin=follow-panel:leave) · [anchored](../interaction/prototype.html?pin=anchored-panel:leave) |
| focus | on open, focus moves to the switch: the ring round it | [sheet](../interaction/prototype.html?pin=follow-panel:focus) · [anchored](../interaction/prototype.html?pin=anchored-panel:focus) |
| selected | the alerts switch On: its track `--flood-hover` with a `--rule` ink edge, the knob travelling on `--t-seat`, the word On | [sheet](../interaction/prototype.html?pin=follow-panel:selected) · [anchored](../interaction/prototype.html?pin=anchored-panel:selected) |
| busy | `Unfollow` pressed: the panel closes and the control reads `Unfollowing…`, its ring as busy above | [sheet](../interaction/prototype.html?pin=follow-panel:busy) · [anchored](../interaction/prototype.html?pin=anchored-panel:busy) |
| done | the control reads `Follow`; the toast "Unfollowed." arrives over `--t-toast-in` and stays `--t-toast` | [sheet](../interaction/prototype.html?pin=follow-panel:done) · [anchored](../interaction/prototype.html?pin=anchored-panel:done) |
| disabled | does not apply: a panel is never disabled (dialog.md) | |
| error | the switch could not save: it returns, and the alert line ("That did not save. Try again.", `--fs-2`, `role="alert"`) stands under it | [sheet](../interaction/prototype.html?pin=follow-panel:error) · [anchored](../interaction/prototype.html?pin=anchored-panel:error) |

Pressing `Following` again while its anchored panel is open closes it; a third press opens it again
([phase-2c.md](../measurements/phase-2c.md), Fix round after the reviews).

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; no wrap and 0 px overflow at 320 in four languages (phase-2c, Follow width) |
| compact | the control as wide as its longest word; the panel is the modal sheet |
| medium | the anchored panel from 600 (spec 02 "from medium up"; D's switch point); phase 3a left it (shell.md) |
| expanded | as medium |
| expanded-wide | as medium |

Measured widths, the same in all five states (Follow, Following…, Following, Unfollowing…, Follow): en 129.6,
hi 160.8, kn 204.0, ur 167.1 px; 0.00 px change on story, record and sequence at 320, 390 and 1440, both themes
(phase-2c, Follow width). Before M5 the control grew by 19.8 (en) to 62.3 px (ur) when pressed. These were measured
before the check joined `Following` (decision 116); the widths are re-measured with it (Open 16).

## Content rules and limits

- **"Follow" is the only verb**; the destination is `Following` (spec 02). The four words are translated strings
  (D's Hindi, Kannada and Urdu are drafts, T-046).
- **The longest word sets the width** in every language, so a long busy word never moves a neighbour.
- **The accessible name** is the visible word plus the story: `Follow {story}`, `Following {story}`, busy
  `Following… {story}`. In Hindi, Kannada and Urdu that word order may not be the language's (A4; Open 8).
- **No symbol for alerts** on the control: whether alerts are on is said in the panel, in words (spec 02 rule 2).
  The check beside `Following` affirms the follow, never the alerts (DESIGN.md Iconography).
- **Devanagari and Kannada** keep their script's floor; Kannada's longest word gives the widest control (204 px).
- **Urdu.** The word at weight 400; the panel's start mirrors to the control's right edge.
- **Worst case.** At 200% text at 320 nothing of Follow or its panels scrolls sideways (the masthead's wordmark
  does, before phase 2c too: DESIGN.md Open items); the first-follow ask's two answers stack
  to one column; the panel's head wraps with Close kept at its end (phase-2c, Following panel).

## Accessibility

- **Role and name.** A `<button>`, named from its content (no `aria-label`), with no `aria-pressed`: the changing
  word is the state (button.md). Busy: `aria-busy` and `aria-disabled`, never `disabled`, so it keeps focus.
- **What opens.** `aria-haspopup="dialog"` and `aria-expanded` on `Following` at every size: it holds a switch and a
  button, never menu items. The panel is a dialog named by the story (`aria-labelledby` its `h2`). On open, focus
  moves to the switch (to `Unfollow` where there is no switch).
- **Modal (compact).** Focus is trapped; Escape, Close and a press that begins and ends on the scrim close it; focus
  returns to the control.
- **Anchored (from medium).** It follows the control in the DOM and the tab order; no trap. Escape, a press outside,
  a second press of `Following`, a resize of the window, and focus leaving it for anything but the control close
  it; Escape returns focus to the control. Shift+Tab from the switch back to `Following` leaves the panel open, and
  Enter or a press on the control then closes it. `aria-expanded` follows the panel: `true` while it is open,
  `false` once it closes. Measured on the story, record and Today at 390, 768 and 1440 in en and ur (18 runs, all
  pass): modal under 600, anchored from 600 inside the screen, 8 px under the control; Space toggles the switch;
  the setting is kept on reopen; Tab out closes the anchored form and stays trapped in the modal one; `Unfollow`
  goes busy, then `Follow` (phase-2c, Following panel). The 18 runs held no mouse press on the control; the second
  and third press, by mouse and by keyboard, were measured at 1024 on the story and the record (phase-2c, Fix
  round after the reviews).
- **The switch** is `role="switch"` with `aria-checked`, its sentence its description (`aria-describedby`).
- **The toast** is `role="status"`: "Following" is said on a follow and "Unfollowed." on an unfollow, which
  replaces a "Following" still showing ([`toast.md`](toast.md)). While a press is saved, `aria-busy` carries the
  state (Open 15).
- **Target and gap.** At least 44 high; 8 px to Share on a record at 320 (phase-2c, Follow).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps the control clear of the floating bar.

| pair | dark | light | source |
|---|---|---|---|
| word and edge: `ink` on `ground` | 16.63 | 16.30 | phase-2c, Follow |
| panel text: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |
| anchored panel edge: `ink-3` against the page (non-text) | 5.83 | 5.27 | phase-2c, Following panel |
| modal sheet face: `raised-2` on the scrimmed page (non-text; required in light) | 1.21 | 3.08 | DESIGN.md (token check) |
| modal sheet edge: `ink-3` on the scrimmed page (non-text; required in dark) | 6.07 | 1.91 | DESIGN.md (token check) |

- **Reduced motion.** `Follow`'s press is the tone only; `Following`'s shows no scale, so its weakest arc lifts to
  `component.seat.rim-hover` at once instead (colour, not motion; every press is answered); the lit rim lights at once;
  the modal sheet appears without sliding; the anchored panel appears in place; the switch moves at once.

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
   DESIGN.md: the toast "Following" with no control for 5 s, an unfollow toasts "Unfollowed." with no control (no
   `Undo`), and `Turn on alerts` lives in the panel's switch and spec 03's offer in place.
2. **Undo restores the alert setting** (spec 02 rule 4). Here the control in place is the undo: an unfollow keeps
   the story's alert setting, so a re-follow restores it (ruling C2; decisions §3C default; T-036 keeps it). D keeps
   it (measured: alerts turned on, Unfollow, re-follow, the switch is on). What stays open is only the difference
   from spec 02: no `Undo` in the message.
3. **Could not save in a row.** Spec 02: a message `That did not save. Try again.` with the action `Try again`.
   Spec 02 keeps the row's sentence out of the row because it would move the row's neighbours. Here: the control
   returns to its earlier word and `That did not save. Try again.` stands beside or under it as a state line with
   `role="alert"`, moving what follows; the control is the retry. A failed save is never a toast (ruling C1, which
   settles the conflict with DESIGN.md's toast rule and [`toast.md`](toast.md)); what stays open is the difference
   from spec 02: no message, no `Try again` action, and the row grows. The sentence names an action whose control
   is labelled `Follow`; T-046 may prefer "Press Follow again." (the critic).
4. **The limit panel's swap message** `Following. Unfollowed {story}.` with `Undo`, and its failure line, are spec
   02's; no form is ruled for them without a control. Not drawn.
5. **The message region.** Spec 02 names one region `Notifications` and keeps a message while it has focus or the
   pointer; here the toast is the one `role="status"` and never takes focus.
6. **The first follow on a story page** is an offer in place under the header in spec 02, and a panel elsewhere;
   D draws the panel only. Open: T-083.

Other open items:

7. **The limit panel's other forms** (Plus on sale; over the limit, `You follow {k} stories`): no copy or price to
   print. Not yet drawn in D: gallery, phase 4a.
8. **The first-follow ask is named by its whole sentence**, which is then read again as content;
   a short name and the sentence as its description need a string spec 02 does not give (T-046). And **the
   accessible name's word order** in Hindi, Kannada and Urdu (A4): T-046; an `aria-label` would lose the
   story's `lang`.
9. **Rows in Stories and the Following tab**: not drawn (Open: T-083). Person, subject, sector and place pages are
   drawn in phase 3b-i (`hub.html`); a company hub has no payload and is drawn as an organisation.
10. **Follow state not loaded** (busy `Follow`) and **failed to load** (`Follow` at rest, nothing said) are drawn in
    the reference prototype (`follow` block); D's pages do not draw them.
11. **Turning the switch on with no permission** should open spec 03's explanation; a sheet that opens another
    sheet is not ruled, so D does not wire it (Open: T-083).
12. **The anchored panel's layer**: one Open item, [`sheet.md`](sheet.md) Open 6.
13. **The story page's Follow** was filled in D; it is outlined now (R3 3B), a note for the founder.
14. **Medium.** D switches to the anchored form at 600 and phase 3a kept it (shell.md: a component at medium takes its phone form unless shell.md
    or templates.md says otherwise; the panel is spec 02's "from medium up").
15. **The busy and done words differ by punctuation alone**: `Following…` and `Following` in English, and in the
    Hindi and Urdu drafts the follow-busy and Following words differ only by the ellipsis, so the spoken name does
    not tell busy from done. They must differ by more than punctuation in every language; the strings are
    `shared/lib.js`'s: T-046. Meanwhile `aria-busy` carries the state (ruling X16).
16. **Text metrics were measured with web fonts blocked** in the fix round and the accessibility review (fallback
    fonts); they need a re-measure with the fonts loaded in phase 4a, with the check beside `Following` (decision 116).
17. **Place as a followable kind** is drawn on the state hub and decided by the founder (2026-12-14), but the API has
    no follow for a person, subject, sector or place yet and spec 02 is not amended: notes to T-035, T-050 and T-083
    ([`../pages/hub.md`](../pages/hub.md), Before this ships in the product).
18. **The signed-out message on a hub** (critique MEDIUM 19): D's toast "Following" is kept; spec 02's person form
    ("Following. Stories on {name} appear in Following.") is Open 1's question.
