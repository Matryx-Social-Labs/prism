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
| reason for a disabled action | `p.sec-l[role="status"]` under `Turn on`, its `aria-describedby`, in the sheet from the start: while empty it is `position: absolute` (kept in the tree, out of the layout; it was `display: none`), and the reason is written into it when both kinds are off, so it is announced (ruling F3) |
| blocked body | the sentence `.body`; actions `Use email instead` (main) and `Not now` under it (see "Differs from spec 03") |
| email body | cannot notify: the sentence, the two kinds, form-inputs.md's email field (filled and `readonly` when signed in), `Send by email` (main), `Not now` |
| offer | `.offer-at` after the story's header: `Get told when this story moves.` (`.body`, the text voice) and two outlined buttons `Turn on alerts`, `Not now` in a `.btn-row` (side by side, wrapping when they cannot share a line), `primitive.space.3` apart from the sentence; no hairline (fix 15). From 1024 it is `max-content` wide and ends under `Following` (x 1127 to 1368 at 1440, `Following` 1238 to 1368; critic M8) |
| granted | `p.state.yo-said` with `role="status"`, in the page from load, empty (in `.offer-at` on a story, first in `/you` · Notifications), the words written into it: `Alerts are on.` / `You'll be told at {HH:MM}.` / `These will come to {address}.` (R7, decision 47, ruling F3) |
| on `/you` | the state line `On this device: …` (settings-row.md); blocked, `How to allow them`; `Alerts are off on this device.` above `Per story`, a plain state line (no status role); the switches that need the permission gated (settings-row.md, decision 55) |

## Variants

- **From the offer** (a story page after the first follow): title `Get told when this story moves`, `Stories you
  follow` first and chosen. `?perm=cannot` opens the email form directly.
- **From `/you`**: the daily switch opens `Get told when the edition is ready` (`The daily edition` first); the
  `Stories you follow` switch and a `Per story` switch stored Off open `Get told when your stories move`. When
  blocked, each of them and `How to allow them` open the blocked sheet. These are gated switches: buttons with
  `aria-haspopup="dialog"` and the stored value in their description, which do not move (R5, decisions 45 and 55).
  A grant from a story's switch with `Stories you follow` ticked turns that story on; the group is redrawn and focus
  returns to the switch that opened the sheet (ruling F1).
- **Blocked** (`perm=denied`, or blocked earlier): the same sheet, its title, body and actions replaced; focus moves
  to the new title.
- **Cannot notify** (an in-app browser, iOS Safari outside the Home Screen): `Get told by email`.
- **Email sent, signed out**: the body becomes `Check {address} and confirm. Nothing else is sent until you do.`
  with `Done`, focus on `Done`. Signed in: the sheet closes and `These will come to {address}.` is said in place,
  focus back on the opener. The email route never changes the device's state: blocked stays `On this device:
  blocked by the browser` before and after (ruling F2).

## States

The kinds and the actions sit in place; the task sheet's arrival and leave are [`sheet.md`](sheet.md)'s and
[`dialog.md`](dialog.md)'s. Hover answers only under `(hover: hover) and (pointer: fine)`; press answers on touch.
Reduced motion sets every duration to 0 and every scale to 1 and keeps `--t-hold` and `--t-press-min` (README
decision 126). A pin opens the reference prototype held in that state.

| state | rule | prototype |
|---|---|---|
| default | as above | the block `explanation-actions` |
| hover | `--flood-hover` over a kind's row or a button, at once (form-inputs.md, button.md) | [hover](../interaction/prototype.html?pin=explanation-actions:hover) |
| pressed | `--flood-press` over a row or a button, at once, held at least `--t-press-min`; a button also shrinks to `--press-scale` over `--t-squash` while held | [pressed](../interaction/prototype.html?pin=explanation-actions:pressed) |
| focus | on the title when the sheet opens (its ring only from the keyboard); the ring and halo (`--ring`, `--ring-offset`, `--ring-halo`) on a row or a button | [focus](../interaction/prototype.html?pin=explanation-actions:focus) |
| disabled | `Turn on` with both kinds off: `aria-disabled`, its `--outline` edge in `--ink-3`, the word in `--ink-2`, no fill and no press, described by `Choose at least one, or Not now.` under it; nothing else is ever disabled | [disabled](../interaction/prototype.html?pin=explanation-actions:disabled) |
| busy | `Turn on` reads `Turning on…`, `Send by email` reads `Sending…`, `aria-busy` and `aria-disabled`, the fill kept; its busy ring runs toward `--busy-reach` over `--t-busy`, once; closing the sheet (Escape) cancels it: nothing is granted, the action reads as before | [busy](../interaction/prototype.html?pin=explanation-actions:busy) |
| done | the ring closes over `--t-fade` and goes; the status line says `Alerts are on.`, printed over `--t-fade` (the granted row below) | [done](../interaction/prototype.html?pin=explanation-actions:done) |
| selected | a chosen kind: the lit seat (decision 128), `--ink`, 600 and the check; a seat per chosen kind | [selected](../interaction/prototype.html?pin=explanation-actions:selected) |
| empty | does not exist: the sheet always holds the two kinds | the table has no empty column; the reason is here |
| error | the email field: `Enter a valid email address.` under it, `aria-invalid`, focus to the field, nothing sent (form-inputs.md); could not save: `That did not save. Try again.` above the actions, the info icon then the words in `--ink` at `--fs-2`, the kinds kept (spec 03) | [could not save](../interaction/prototype.html?pin=explanation-actions:error), [the email field](../interaction/prototype.html?pin=text-field:error) |
| granted | the sheet closes; the offer's place (or `/you` · Notifications) says `Alerts are on.` in its status line; focus to the story's Follow, or on `/you` to the opener | [done](../interaction/prototype.html?pin=explanation-actions:done) |
| dismissed at the system prompt | the sheet returns to its default with the kinds as set; nothing is said (spec 03). No pin, because the browser draws that prompt, not Prism; the result is the default block | the default block |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the foot sheet at the full width; the offer's two buttons stack when they cannot share a line |
| compact | the foot sheet at the full width; the title, the kinds, the fact line and both actions without scrolling at 390 × 844 (brief §1) |
| medium | the foot sheet (phase 3a kept it; the centred sheet is from 1024) |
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
  `Not now`; focus returns to the opener, or to the story's Follow when the offer has gone (spec 03). On `/you` the
  group is redrawn after a grant or an email send, then the opener is found again by its key and focused, never
  `body` (ruling F1; measured 7 of 7 openers: off, `daily`, `stories`, a story; blocked, the same and `How to allow
  them`). A replaced body moves focus to the new title (blocked) or to `Done` (email sent).
- **The group.** A `fieldset` named by the title, described by `Choose any that apply.`; real checkboxes.
- **Disabled with a reason.** `Turn on` stays in the tab order with `aria-disabled` and its reason as its
  description; the reason is written into a status line present from the start, so unticking the last kind is
  announced (a11y M2).
- **Announcements.** The confirmation is written into a `role="status"` line that is in the page from load, empty;
  no toast with a control (R7).
- **Gated switches.** A switch that opens this sheet is a button with `aria-haspopup="dialog"`, never
  `role="switch"`, its stored `On` or `Off` the end of its description (a11y M3, M5; decision 55).
- **Targets.** 0 under 44 in the sheets and the offer; a row scrolled to the body's edge stays 8 px from `Turn on`.
- **Reflow.** 0 px sideways at every width and at 320 with 200% text.
- **Focus ring.** No ring clipped but one: `Get told when the edition is ready` at 320 × 640 with 200% text, where
  the sheet's head and foot take about half the height (305 of 640 px) and a choice row is taller than the body:
  its ring is cut by 17 to 18 px (Open 7).
- **Reduced motion.** The sheet's slide and fade are 0; the blocked swap and the granted line are instant in every
  mode (Chromium's emulation; a real device is Open 8).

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
2. **Blocked's actions**: see "Differs from spec 03" below.
3. **R5 from Following's panel** (the panel closes, then the sheet opens) is not built here: the story page's
   panel is phase 2c's; T-083 wires it (Open: T-083).
4. **What the prototype draws** (`explanation-actions`): the done line `Alerts are on.`
   ([done](../interaction/prototype.html?pin=explanation-actions:done)) and the save error above the actions
   ([error](../interaction/prototype.html?pin=explanation-actions:error)). `Alerts are on for this story.` (permission
   already granted) and the end block's opener (spec 01) are not in it (Open: T-083).
5. **Open: string for T-046**: `/you`'s cannot-notify lines (`… by email`; spec 03 gives fragments only), `{zone}`
   (R12), the app's button to system settings; the status line when a story turned On also turns `Stories you
   follow` On (spec 03 rule 8 gives none; D reuses `Alerts are on.`).
6. **Granted from `/you`**: see "Differs from spec 03" below.
7. **The clipped ring at 320 × 640 with 200% text** in the daily edition's sheet (a11y L5): the head and foot take
   about half the sheet's height. Owner: phase 4a.
8. **Forced colours and reduced motion on a real device** (emulation only so far): phase 4a on the web, T-073 in
   the app.
9. **Left from the reviews**: the sheet body's region, the dialog and the fieldset read the same name three times
   (a11y L5); the signed-out email sheet keeps its `Check {address} and confirm.` body if reopened; the busy label
   rewritten without its `lang` in a Hindi page (code L9: not a fault today, both labels share a language). Owner:
   phase 4a.

### Differs from spec 03

Spec 03 is not edited in this phase (ruling D1). Where D differs on purpose, it is said here and the founder is
asked.

- **After a grant, per-story values stay as stored.** Spec 03 rule 7 turns every followed story's alerts on when
  `Turn on` has `Stories you follow` chosen. On `/you`, where the reader has stored a value per story, that would
  overwrite a story they turned Off; D keeps the stored values (decision 50), and a grant from one story's switch
  turns that story on. The critic proposes rule 7 read "on for every story with no stored value". Founder asked
  (request 20261212-172837-T-082); T-053 builds whichever he rules.
- **Blocked: `Use email instead` is the main action.** Spec 03 calls it "a second action". In the blocked state it
  is the only way to be told, and "second" reads as order, not weight; D draws it as the main action with `Not now`
  under it (hybrid row 11). Founder asked (request 20261212-172837-T-082).
