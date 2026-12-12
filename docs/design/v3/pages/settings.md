# Settings: `/you`, the language step and the notification offer (Direction D, phase 2d-i)

Comp: `docs/design/v3/directions/d/you.html` (`ui-2d.js`, `components-2d.css`; the board `components-2d.html`).
Three flows by `?f=`: `you` (default, `/you`), `step` (onboarding step 1, the languages), `offer` (a story page with
the offer under its header). States are address parameters: `signed=out`, `state=loading|error|empty`,
`device=off|blocked`, `kinds=off`, `tick=all|en,hi`, `link=confirmed|expired`, `sheet=<id>` (`news`, `expl`, `busy`,
`bothoff`, `blocked`, `email`, `cannot`), `perm=denied|cannot`, `offer=done`, `err=1`, `text=200`, `theme=light`,
`lang=hi|kn|ur`. Components: [`settings-row.md`](../components/settings-row.md),
[`language-picker.md`](../components/language-picker.md),
[`notification-explanation.md`](../components/notification-explanation.md). Figures:
[`phase-2d-i.md`](../measurements/phase-2d-i.md).

## What the pages are for, and their hero

**`/you`.** The reader's job: see what Prism is set to do for them and change one thing without hunting. There is
no hero: the first screen is `You` (the one `h1`, the only serif), the address or `Not signed in`, then the first
group's rows, each with its current value in words. Groups in order: Your profile · Languages · Notifications ·
Privacy · Account, then `Sign out`. Left out: a lens bar (R3), a rail (R11), icons per row, cards, a Plus pitch,
the deletion sentence (it stays on `/account`).

**The language step.** Say once which language Prism speaks and which languages the news may appear in. The first
phone screen shows both questions, different in kind, and the main action with its count.

**The offer and the explanation.** Know exactly what will arrive before the browser asks, and say no for free.

## Components and their states

**Masthead.** An `app` page: the wordmark, the day (`.scope`), the five with `You` current (`aria-current="page"`,
the 2 px edge); no lens bar. The step is `bare`: the wordmark only.

**Settings rows** (settings-row.md). What changes each:
- a switch (daily, stories, a story, Privacy): the press turns it and saves at once (R4); with no permission the
  press opens the explanation and the switch does not move (R5); granted, it is redrawn on;
- `Time`: a change writes `Saving…` in place of the daily switch's sentence, then the sentence returns with the new
  time (spec 03);
- `Email` (`Daily · Weekly · Off`): a choice writes `Saving…` into the group's status line, then clears it;
- `Theme`: applies at once, with no status line (local, nothing to save);
- `Read Prism in`: the page reloads in the chosen language at once;
- `Read the news in` · `Change`: opens the task sheet; only `Save` stores and rewrites the row's names; `Cancel`,
  Escape and the scrim restore the ticks;
- `Account and payments`: goes to `/account`. `Subjects` · `Change` opens nothing (R2).

**Notifications group.** The state line `On this device: on` / `off` / `blocked by the browser` (`How to allow them`
at its end when blocked, opening the blocked sheet). Never asked (`device=off`): both switches off, each opens the
explanation for its kind. Blocked: both switches off, each opens the blocked sheet; `Email` still works. `Stories you
follow` off, never asked or blocked: `Alerts are off on this device.` above `Per story`, and the per-story switches
shown as stored (decision 50). `link=confirmed`: `Email confirmed.` as the group's first line; `link=expired`:
`That link has expired.` and `Send another`. Signed out: an `Email` field above the choices, `Sign in to use the same
settings on every device.` under the group, and `Sign in` (main) where `Sign out` stood; Theme stays.

**The language step** (language-picker.md). Question 1 re-renders the step at once and keeps focus on the chosen
row; ticking question 2 rewrites the main action's count. `Skip for now` leaves. On the Urdu frame question 1 is not
drawn.

**The offer.** `Get told when this story moves.` with `Turn on alerts` and `Not now` under the story's header.
`Not now` removes it and moves focus to Follow. `Turn on alerts` opens the explanation (`perm=cannot`: the email
form).

**The explanation** (notification-explanation.md). `Turn on` → `Turning on…` → granted: the sheet closes and the
offer's place, or the top of `/you` · Notifications, says `Alerts are on.` (or `You'll be told at {HH:MM}.` for the
daily one alone), focus to Follow on a story. `perm=denied`: the same sheet swaps to the blocked form, focus on its
new title; `Use email instead` closes it and opens `Get told by email`. `Send by email`: an invalid address writes
`Enter a valid email address.` and focuses the field; signed in, `Sending…` then the sheet closes with `These will
come to {address}.` in place; signed out, `Sending…` then `Check {address} and confirm. …` with `Done`. Both kinds
off: `Turn on` is `aria-disabled` with `Choose at least one, or Not now.` under it.

## Motion

Only DESIGN.md's motions; this page adds none.
- A task sheet: slides in from the foot and leaves the same way under 1024 (`primitive.duration.sheet`,
  `primitive.easing.drawer`); from 1024 fades in (`primitive.duration.fade`, `primitive.easing.out`). Reduced motion:
  instant.
- A switch's knob: `primitive.duration.press`. Reduced motion: it jumps and the track changes at once.
- A press on a button: `component.press.scale` on `primitive.duration.press`, `primitive.easing.out`; on a row, the
  6% ink tone at once. Reduced motion: colour only.
- Question 1's re-render, the blocked swap, `Saving…`, the granted line and the offer's removal: instant in every
  mode; never a crossfade.

## Gestures, keyboard and focus

- No swipe on these pages. The foot sheet closes by a press on the scrim (a press that began there) and by its
  dismissing action; no drag-to-close is built.
- Focus order on `/you`: the skip link, the wordmark, the five, then `main`: `You`, each group's rows in order, one
  Tab stop per row, then `Sign out` or `Sign in`, then the footer. On the step: the wordmark, question 1, question 2's
  rows, then `Continue …` and `Skip for now`. On the story: as the story page, the offer's two buttons after Follow.
- Space or Enter turns a switch or a row; arrows move and choose within a single choice. Escape closes a sheet as its
  dismissing action. Focus returns to the opener (`Change`, the switch, `Turn on alerts`); when the opener has gone,
  to Follow. After `Try again`, focus goes to the Notifications heading.
- Focus never lands under the step's pinned foot (opaque, full-width).

## Right to left and scripts

Urdu sets `dir="rtl"`: the capsule, the select's chevron, `Change`, the check and a run's edge mirror; the onward
arrow points left; every weight is 400; Urdu names sit at 1.9 in a row, a value and the sheet. Figures and times stay
left to right. Hindi and Kannada take the script's floor and 1.6; language names and the day are in script, other
row strings English with `lang="en"` where the product has none (R9). The step's Urdu frame drops question 1. Shot
in Hindi, Kannada and Urdu at 390 and on the board.

## Loading, empty, error, offline

- Loading (`state=loading`): the Notifications group draws three row-shaped blocks, `aria-busy`, "Loading" in its
  status; no text.
- Empty: `Per story` with no follows prints `You are not following a story yet.`; a profile value not chosen is
  `Not set`; `Read the news in` with none is `Every language`.
- Error: `Your notification settings could not load.` in a `role="alert"` with `Try again`, which goes busy in place,
  then redraws the group and moves focus to its heading. A failed save: `That did not save. Try again.` under the
  row, the control as it was (on the board only).
- Offline: not drawn. Every row's value stays as last loaded; a change that cannot save takes the failed-save form.
  The step's and the sheet's busy, error and loading states: gallery, phase 4a.

## Phone web, desktop web, the app

- Phone web: one column; every sheet from the foot; the step's actions pinned at the foot (69 px at 390), unpinned
  when they would pass 128 px (200% text at 320) or under 480 px high. Under 375 every value goes under its name.
- Desktop web: `/you` is one `component.shell.column` column, centred, no rail (the rail is put to the founder,
  request 20261212-150156-T-082); sheets centred. The step splits from 1024: question 1 and the actions at the
  start, the list beside them, `Continue` in view at 1440 × 900. Medium (600 to 1023) is phase 3's (R10); D uses
  the phone form there.
- iOS Safari outside the Home Screen and in-app browsers cannot notify: the offer opens `Get told by email`.
- The app: the same rows and sheets; the system's prompt and settings in place of the browser's (below).

## For the mobile app

- **One system prompt.** iOS shows `requestAuthorization` once per install; after a denial only the Settings app can
  turn it on, so `Turn on` must follow the explanation and never come on launch (spec 03 rules 1 and 2). Android 13+
  asks for `POST_NOTIFICATIONS` at run time; after the reader denies it twice the system stops showing the prompt.
  Below Android 13 notifications are on at install, so the explanation is the place to choose kinds, and `Turn on`
  needs no prompt.
- **Provisional authorisation** (iOS 12+): notifications delivered quietly to Notification Center with no prompt. It
  would spend no prompt but send before the reader chose; whether Prism uses it is T-073's to propose and the
  founder's to rule. Not drawn.
- **Blocked.** The app can open its own notification settings (iOS `UIApplication.openNotificationSettingsURLString`,
  16+; Android `Settings.ACTION_APP_NOTIFICATION_SETTINGS`), so the blocked form gains a button that opens them; its
  words are Open: string for T-046. Returning to the app re-reads the permission and redraws the state line.
- **Per-app language.** iOS 13+ and Android 13+ (`LocaleManager`, `locales_config`) keep a per-app language in the
  system's settings. `Read Prism in` in the app either sets it in place or opens that page: T-074's choice.
  `Read the news in` is Prism's own setting on every platform.
- **Web push on iPhone** needs the site added to the Home Screen (iOS 16.4+); in the app the cannot-notify form does
  not occur.
- **Native parts.** The ledger as an iOS `List` (plain) or a Compose `LazyColumn` with dividers; switches, selects and
  choice rows as form-inputs.md's native note; sheets as `.sheet` / `ModalBottomSheet`; the step's foot in the
  bottom safe-area bar.
- **Re-measure on a device**: the step's foot against 128 px at the largest Dynamic Type and font scale; rows and the
  sheet with both actions in view at that size; Urdu and Malayalam names at 3x; that the OS prompt follows `Turn on`
  with nothing between; VoiceOver and TalkBack names (`Change Read the news in`, `Alerts for {story}`).
