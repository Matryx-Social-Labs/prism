# Notification explanation

## Purpose

Before the browser or the phone asks for permission, the notification explanation says in plain words what will
arrive, how often and what it carries, lets the reader choose which of the two kinds they want, and lets them say
`Not now` without spending the one system prompt (spec 03). Prism never opens it: the reader does, from an offer
under a story's header after a first follow, from a switch on `/you`, or from the edition's end block. It is one
task sheet: a title by where it was opened, the two kinds as multiple choice rows, the fact line, `Turn on` and
`Not now` of equal ease. Its other forms are the same sheet with its body replaced: blocked by the browser, and by
email where the browser cannot notify. The offer that opens it and the state line on `/you` are part of this spec.

## References

File: `~/prism-program/design-refs/components/notification-explanation.md` (15 mobile screens from 15 products, 13
desktop from 13; `~/prism-program/design-refs/coverage.md` row `notification-explanation`, 15/13). Reused, not
re-run: `notifications.md`, `flows/follow-alert-return.md`.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | NBA | https://mobbin.com/screens/edd92030-18ff-42c4-9601-14ea1135c172 | the kinds chosen before the prompt, each with one line of what it sends, `Not now` | the display type |
| mobile | Claude | https://mobbin.com/screens/c5cbd6f5-1c04-4111-acee-c0080b68e97f | a sheet, one sentence, two full buttons of equal ease | the invented sample cards |
| mobile | KOHO | https://mobbin.com/screens/2589b1f0-bba1-4f6d-b6f7-c1983d073f21 | the kinds named in words | the purple ground |
| mobile | Spotify | https://mobbin.com/screens/f3affd56-448d-495d-9bbf-73a4b7ee6e6c | the device's state said at the top of the settings, the kinds below keeping their own state | the green button |
| mobile | Strava | https://mobbin.com/screens/c43f3937-d7e3-4af8-9a56-1bb85e63a06d | | the line coaching the system prompt |
| desktop | X | https://mobbin.com/screens/75edeed5-69fc-4ccc-b817-4accc843b112 | a centred dialog over the dimmed page, two equal answers | the bell glyph |
| desktop | hilos | https://mobbin.com/screens/8e09c2a5-98e3-444f-bcf2-f88ba533ca1f | asking from a button the reader pressed | the card and the bird |
| desktop | Pi | https://mobbin.com/screens/a77067c6-109e-44a6-89fe-ddc11411cb88 | asking at the moment of need, a fallback said | the green |
| desktop | Instagram | https://mobbin.com/screens/b714fbe6-a8a1-4f18-a2ce-a8f3e12fcfd7 | the main action and `Not now` stacked | the logo |
| desktop | ClickUp | https://mobbin.com/flows/64537581-0623-4536-84d3-c07dd1f50b19 | the blocked state said in the settings row | the crossed icon and the selects |

No Mobbin reference shows a browser-blocked help text; Chrome, Safari and iOS web push are described from public
products, not Mobbin (the file's "Not from Mobbin").

**Phone and desktop.** The references prime on a phone with a sheet from the foot and on desktop with a centred
dialog or an anchored popover. Here the explanation is a task sheet: from the foot under 1024, centred from 1024
([`dialog.md`](dialog.md)). The offer is in the page on both, under the story's header. On desktop the browser's
prompt follows only a press (the platform's rule), which `Turn on` is.

## Anatomy

DOM (`d/ui-2d.js` `explSheet`, `kinds`, `explActs`, `blockedSheet`, `emailSheet`, `offer`). The sheet is
`UI.panel(…, {cls: 'panel--task'})`; the kinds are `UI.choices` with `multi`.

| part | token |
|---|---|
| sheet | dialog.md's task sheet: `raised-2`, `ink-3` edge, `primitive.radius.sheet`; no Close (its `Not now` dismisses), focus on the title |
| title | `h2.sec-h`, one of spec 03's four: `Get told when this story moves` · `Get told when your stories move` · `Get told when the edition is ready` · `Get told by email`; blocked, `Notifications are blocked for this site` |
| group sentence | `Choose any that apply.` (PRODUCT.md V-40), `.sec-l` (`semantic.role.small`, `ink-2`), the group's description; the group is named by the title |
| kinds | two multiple choice rows (R1, decision 49): `Stories you follow` and `The daily edition`, each with spec 03's sentence as its second line; the one the reader came for first and chosen |
| fact line | `.sec-l`: `Nothing between 22:00 and 07:00. An alert carries …` (times in the text voice, R6) |
| actions | `.panel-acts` at the foot, outside the scrolling body, `primitive.space.2` below it: `Turn on` (main) then `Not now` (outlined), full width, `primitive.space.2` apart |
| reason for a disabled action | `p.sec-l` under `Turn on`, its `aria-describedby`, empty and out of the layout until both kinds are off |
| blocked body | the sentence `.body`; actions `Use email instead` (main) and `Not now` under it |
| email body | cannot notify: the sentence, the two kinds, form-inputs.md's email field (filled and `readonly` when signed in), `Send by email` (main), `Not now` |
| offer | `.offer-at` after the story's header: `Get told when this story moves.` (`.body`, the text voice) and two outlined buttons `Turn on alerts`, `Not now` in a `.btn-row` (side by side, wrapping when they cannot share a line), `primitive.space.3` apart from the sentence; no hairline (fix 15) |
| granted | `p.state` with `role="status"` in place: `Alerts are on.` / `You'll be told at {HH:MM}.` / `These will come to {address}.` (R7, decision 47) |
| on `/you` | the state line `On this device: …` (settings-row.md); blocked, `How to allow them`; `Alerts are off on this device.` above `Per story` |

## Variants

- **From the offer** (a story page after the first follow): title `Get told when this story moves`, `Stories you
  follow` first and chosen. `?perm=cannot` opens the email form directly.
- **From `/you`**: the daily switch opens `Get told when the edition is ready` (`The daily edition` first); the
  `Stories you follow` switch opens `Get told when your stories move`. When blocked, either switch and `How to allow
  them` open the blocked sheet. The switch does not move until permission is granted (R5, decision 45).
- **Blocked** (`perm=denied`, or blocked earlier): the same sheet, its title, body and actions replaced; focus moves
  to the new title.
- **Cannot notify** (an in-app browser, iOS Safari outside the Home Screen): `Get told by email`.
- **Email sent, signed out**: the body becomes `Check {address} and confirm. Nothing else is sent until you do.`
  with `Done`, focus on `Done`. Signed in: the sheet closes and `These will come to {address}.` is said in place.

## States

| state | rule | in D |
|---|---|---|
| default | as above | drawn |
| hover | the kinds' rows and the buttons take their own (form-inputs.md, button.md) | in CSS |
| pressed | the same; a button shrinks to `component.press.scale` while held | drawn |
| focus | on the title when the sheet opens (its ring only from the keyboard); the ring and halo on a row or a button | drawn |
| disabled | `Turn on` with both kinds off: `aria-disabled`, described by `Choose at least one, or Not now.` under it; nothing else is ever disabled | drawn (`sheet=bothoff`) |
| busy | `Turn on` reads `Turning on…`, `Send by email` reads `Sending…`, `aria-busy` and `aria-disabled`, the fill kept | drawn (`sheet=busy`) |
| selected | a chosen kind: the 2 px edge, `ink`, 600 and the check; both chosen share one edge | drawn |
| empty | does not exist: the sheet always holds the two kinds | |
| error | the email field: `Enter a valid email address.` under it, `aria-invalid`, focus to the field, nothing sent; could not save: `That did not save. Try again.` above the actions, the kinds kept (spec 03) | the field drawn (`err=1`); the save error not yet drawn in D: gallery, phase 4a |
| granted | the sheet closes; the offer's place says `Alerts are on.` in a status line; focus to the story's Follow | drawn (`offer=done`, and after `Turn on`) |
| dismissed at the system prompt | the sheet returns to its default with the kinds as set; nothing is said (spec 03) | not drawn (D has no system prompt) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the foot sheet at the full width; the offer's two buttons stack when they cannot share a line |
| compact | the foot sheet at the full width; the title, the kinds, the fact line and both actions without scrolling at 390 × 844 (brief §1) |
| medium | the foot sheet until phase 3 |
| expanded | centred, at most `component.sheet.width` and `min(85vh, component.sheet.max-height-centred)` |
| expanded-wide | as expanded; the offer under the story's header in the story's column |

## Content rules and limits

- **Spec 03's words, verbatim**, and no others: titles, sentences, the fact line, the actions. "Alerts" for follow
  notifications, "the daily edition" for the daily one, never "push". `development` in the sentences is V-05's noun.
- **No illustration, no bell, no sample notification**, no line coaching the system prompt, no browser-specific
  steps in the blocked sentence (none is given).
- **`Not now` is a real button of equal ease** and is never followed by another ask (spec 03 rule 5).
- **The kinds are choice rows, not switches**: nothing says `On` before `Turn on` and the browser allow it (R1).
- **Times in the text voice** (R6); `{HH:MM}` is the reader's chosen time, `IST` printed.
- **Devanagari, Kannada, Urdu**: strings the product does not have stay English with `lang="en"` (R9); right to
  left the check and the run's edge mirror, the actions keep their order.

## Accessibility

- **Modal.** `showModal()`, labelled by its title, focus on the title, trapped; Escape and a press on the scrim are
  `Not now`; focus returns to the opener, or to the story's Follow when the offer has gone (spec 03). A replaced body
  moves focus to the new title (blocked) or to `Done` (email sent).
- **The group.** A `fieldset` named by the title, described by `Choose any that apply.`; real checkboxes.
- **Disabled with a reason.** `Turn on` stays in the tab order with `aria-disabled` and its reason as its
  description.
- **Announcements.** The confirmation is a `role="status"` line in the page; no toast with a control (R7).
- **Targets.** 0 under 44 in the sheets and the offer; a row scrolled to the body's edge stays 8 px from `Turn on`.
- **Reflow.** 0 px sideways at every width and at 320 with 200% text.
- **Reduced motion.** The sheet's slide and fade are 0; the blocked swap and the granted line are instant in every
  mode.

| pair | dark | light | source |
|---|---|---|---|
| title, chosen kind: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |
| sentences, a kind at rest: `ink-2` on `raised-2` | 7.19 | 7.66 | DESIGN.md |
| sheet edge: `ink-3` on the scrim (non-text; required in dark) | 6.07 | 1.91 | DESIGN.md |
| sheet face: `raised-2` on the scrim (non-text; required in light) | 1.21 | 3.08 | DESIGN.md |
| field edge in error, least of both themes (non-text) | 5.01 | | [phase-2d-i.md](../measurements/phase-2d-i.md) |

## Right and wrong uses

Right:
- The offer under the story's header, two outlined answers, opened only by the reader's press.
- `Stories you follow` first and chosen when opened from a follow; `The daily edition` first from the daily switch.
- Blocked: `Use email instead` as the main action, `Not now` under it, the sheet otherwise the same.
- On `/you` blocked, the per-story switches shown as stored, under `Alerts are off on this device.`

Wrong:
- Opening the explanation on arrival, on sign-in or on a timer.
- Two switches in the sheet saying `On` before anything is on.
- A toast with `Turn on` in it, or a toast for a failure.
- Blocked or off rewriting the reader's per-story values (fix 1, decision 50).
- A "Go to settings" button on the web, which cannot open the browser's site settings.

## Native note

| web | native |
|---|---|
| `Notification.requestPermission()` after `Turn on` | iOS `UNUserNotificationCenter.requestAuthorization`, shown once per install; Android 13+ the `POST_NOTIFICATIONS` runtime prompt |
| blocked: the sentence only | iOS and Android can open the app's notification settings, so the blocked form adds a button that opens them (its words: Open, string for T-046) |
| cannot notify (iOS Safari outside the Home Screen) | does not occur: the app can always ask |
| task sheet | `.sheet` / `ModalBottomSheet` |

The full platform behaviour is in [`../pages/settings.md`](../pages/settings.md), "For the mobile app". Re-measure on
a device: the sheet with both actions in view at the largest text size; that the system prompt follows `Turn on`
with no second screen.

## Open

1. **Two switches in spec 03, choice rows here** (R1): founder request 20261212-030259 stands; spec 03 is not
   edited.
2. **Blocked's actions.** Spec 03 calls `Use email instead` "a second action"; the hybrid (row 11) makes it the main
   action with `Not now` under it. For the founder with request 20261212-030259.
3. **R5 from Following's panel** (the panel closes, then the sheet opens) is not built here: the story page's
   panel is phase 2c's; phase 3 wires it, the gallery (phase 4a) draws it.
4. **Not drawn**: `Alerts are on for this story.` (permission already granted), the save error above the actions,
   the end block's opener (spec 01): gallery, phase 4a.
5. **Open: string for T-046**: `/you`'s cannot-notify lines (`… by email`; spec 03 gives fragments only), `{zone}`
   (R12), the app's button to system settings.
6. **Granted from `/you`.** Spec 03 rule 7 turns every followed story's alerts on when `Turn on` has `Stories you
   follow` chosen; D keeps the stored per-story values after a grant. T-053 follows the spec; the gallery (phase 4a)
   draws it.
