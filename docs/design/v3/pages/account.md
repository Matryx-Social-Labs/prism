# Account: `/account` (Direction D, phase 2d-ii)

Comp: `docs/design/v3/directions/d/account.html` (`UI.account` in `ui-2d2.js`, `components-2d2.css`; the board
`components-2d2.html`, group J). States are address parameters: `plan=active|monthly|ending|pastdue|lapsed` (unknown:
`active`), `payments=empty|error`, `sheet=cancel`, `why=price|use|missing|else` (unknown: none), `done=1`, `theme=light`,
`lang=hi|kn|ur`. Dates are filled from the fixture's day (R20). Component:
[`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md). Reached from `/you`'s onward row `Account and
payments` ([`settings.md`](settings.md)). Figures: [`phase-2d-ii.md`](../measurements/phase-2d-ii.md).

## What the page is for, and its hero

The reader's job: see the plan's state and change it in one place. The hero is the plan's name and its state
sentence (`Plus · yearly`, `Renews {date}`), then the one action the state allows. Under it, `Payments`. Left out: a
Plus pitch, a payment-method row (no datum: R20), a comparison of plans, any red, any retention offer before the
reader chose to cancel. Next: `Refund` or `Cancel` (each confirmed), `Check your email`, `Get Plus`, or back.

## Components and their states

**Shell.** spec 05's `own` shell, the `h1` `Account` in the record voice (decision 58).

**Your plan** (a section). The plan name (`h3`, record voice), a state line, the line under it where the state has one,
then that state's actions:
- `active` (yearly, inside the 7-day refund window): `Renews {date}`; `Full refund open until {date}` with `Refund`
  (outlined) at its end; `Cancel` last, outlined, alone under a hairline.
- `monthly`: `Renews {date}`; `Cancel` (opens the cancel sheet).
- `ending`: `Ends {date} · no further charges`; no action (whether `Resume` belongs here: Open). The plan keeps its own
  name: a yearly plan cancelled in place reads `Plus · yearly`.
- `pastdue`: `The last charge did not go through`; under it, as plain text (drawn with the page, so not an alert), the
  title `A charge did not go through` on its own line, then `Razorpay could not take ₹149. Plus stays on until {date}
  while it tries again. Razorpay has emailed you a link to update the payment method.` as one wrapping sentence with
  its figures inline; `Check your email` (main). The grace sentence is said once (critique fix 13).
- `lapsed`: `Free`, `Your Plus ended on {date}.`, the free line, `Get Plus` (main, to `/plus`).
- refunded (after a refund): `Free`, `Refunded ₹1,199 · reaches your bank in 5–7 working days`, `Get Plus`.

**Confirm in place** (yearly). `Refund` replaces itself with `Refund ₹1,199 in full to the method you paid with? Plus
ends now; the money shows in 5–7 working days.`, `Yes, refund` and `Keep Plus`, all outlined; `Cancel` with `Stop the
next charge? You keep Plus until {date}.`, `Yes, cancel`, `Keep Plus`. `Yes, …` goes busy (`Refunding…`,
`Cancelling…`, 700 ms in D, said once in a hidden status), then the block redraws in its new state (refunded, or
ending). While one is busy the other ask (`Cancel` under the refund window) is `aria-disabled` and does nothing;
`Keep Plus` stays live, puts the verb back and drops the pending request, so nothing changes.

**The cancel sheet** (monthly). Title `Before you go`; `You keep Plus until {date}. Paid time is never taken back.`;
`Why are you leaving? (optional)` as four single choice rows. The choice writes, in a polite live region under the
rows (in the sheet from load, never `display: none`), what CancelSheet.tsx gives: `Too expensive` → `Switch to yearly ·
₹1,199`, `Save ₹589 a year against monthly. Starts {date}, nothing charged twice; 7-day full refund.`, the yearly
row's own line `₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.` and `Switch to
yearly` (outlined, hug width, `aria-describedby` that line and the sentence: a new plan is bought, so its renewal and
GST are stated at the button, decision 75); every other reason → the pause block, here `Pausing is not available on this plan yet.
You can still cancel below.`; `Missing something` → the field `What's missing? One line is enough` (140 characters)
first, then that sentence. The foot, always in view: `One click, any time · no calls, no forms` and `Cancel anyway`
(outlined, full width). `Cancel anyway` → `Cancelling…` → the done sheet: `Plus will end on {date}`, `No further
charges. You keep Plus until then.`, `An email confirming this is on its way`, `Close` (main). `Switch to yearly` →
`Opening…` → `Yearly starts {date}`. Closing the done sheet redraws the block (ending, still `Plus · monthly`, its end
a month on; or monthly) and resets the sheet.

**Payments** (a section). One row per charge: the plan, the amount, `{date} · paid`, `Invoice` (new tab, the
leave-site arrow). Empty: `No charges yet.` Error: `Payments could not load` (`role="alert"`), `Razorpay did not answer.
Your plan is not affected; try again in a minute.`, `Try again`.

## Motion

Only DESIGN.md's motions. The cancel sheet slides from the foot under 1024 (`primitive.duration.sheet`,
`primitive.easing.drawer`) and fades in from 1024; a press scales on `primitive.duration.press`. A confirm in place,
the offer under the reasons, the sheet's swap to done and every redraw of the block are instant, never a crossfade.
Reduced motion: all instant (tokens; not emulated in this phase).

## Gestures, keyboard and focus

- No swipe. The sheet closes by Close, Escape or a press that began on the scrim. No drag-to-close.
- Focus order: the skip link, the wordmark, Menu, `← Back to Today`, `Account`, the plan block's actions in order
  (`Refund`, then `Cancel`), `Payments`' links, the footer.
- `Refund` or the yearly `Cancel`: focus to the confirm sentence (`tabindex="-1"`). `Keep Plus`: focus back to the verb
  it confirmed. `Yes, …` done: focus to the plan's name (`tabindex="-1"`).
- The cancel sheet opens with focus on Close (its actions do not dismiss it, so it has a Close; dialog.md allows focus
  there). Escape returns focus to `Cancel`. The done sheet's title takes focus on the swap; `Close` then focuses the
  plan's name, because the `Cancel` that opened the sheet is gone.
- Payments' `Try again` goes busy in place, then focus goes to the `Payments` heading.

## Right to left and scripts

Every string stays English with `lang="en"` in the Hindi, Kannada and Urdu frames (R9); amounts and dates `dir="ltr"`.
Urdu mirrors the block, the refund line (`Refund` at the left end), the choice rows and the leave-site arrow's place
(not its direction). The record-voice plan name takes the script's leading.

## Loading, empty, error, offline

- Loading: the product's `Loading your plan` skeleton (three blocks, `aria-busy`); not drawn in D (gallery, phase 4a).
- Empty: Payments `No charges yet.` (drawn). The plan is never empty: Free is a state.
- Error: Payments (drawn). A failed cancel or refund: the product's `Couldn't {verb}: Razorpay did not answer and
  nothing changed. Try again in a minute.` exists for the in-place confirm and is not drawn; the cancel sheet's failure
  has no words (Open: string for T-046). Gallery, phase 4a.
- Offline: not drawn; the state as last loaded, the actions unable to complete (gallery, phase 4a).

## Phone web, desktop web, the app

- Phone web: one column; the cancel sheet from the foot, its foot pinned.
- Desktop web: one `component.shell.column` column at the page's start edge (as `/you`, decision 56); the cancel sheet
  centred.
- Medium (600 to 1023, phase 3a): one 680 column at the masthead's start edge on the 40 margin, not centred (fix F3);
  the cancel sheet from the foot.
- Xlarge (from 1536): as 1440 inside the 1600 cap.
- The app: read-only (below).

## For the mobile app

- **No payments in app v0.1** (D-14; PRISM-101 unanswered). The app's account shows the plan's name and state sentence
  read-only; `Refund`, `Cancel` and `Get Plus` open `/account` or `/plus` on the web in the system browser (words:
  Open for T-046). If store billing comes, the store's own manage-subscription sheet replaces Cancel (iOS
  `showManageSubscriptions`, Play's subscription centre) and the store's refund flow replaces Refund.
- **Native parts.** The block as a `List` section; the confirm in place as an inline confirmation, not an alert
  dialog; the cancel sheet as `.sheet` / `ModalBottomSheet` with its foot in the bottom safe area.
- **Tablet:** the same read-only block in one column, as the web's medium.
- **Re-measure on a device**: the cancel sheet's foot with `Cancel anyway` in view at the largest Dynamic Type.

## Evaluation (phase 2d-ii)

- **Run.** The independent critic's review of three comps (`impeccable`, `design-taste-frontend`), an accessibility
  review, a code review and a final review; every high fixed.
- **Comps chosen without the advisor.** The choice between comps was made by the orchestrator on the critic's ranking;
  the Fable advisor (page process step 6) was not used (rulings R21: the order was clear, the close calls were detail).
- **Not run in this phase.** The cold read by fresh readers from screenshots, `plan-design-review` and a `break-ui`
  pass of this page (page process step 9): owner T-082 phase 4b, as for phase 2d-i's pages.

## Open

- Pause choices inside the cancel sheet (`1 month` … `Pause for {n} months`) are seen and set aside: only the
  not-available sentence is drawn.
- Open, strings for T-046: `Resume` after cancelling (or any action on the ending state); the cancel failure's words;
  the paused, halted and ending-with-yearly-queued states, which have no product strings and are not drawn.
- An ending yearly plan inside its 7 days: the page drops `Refund`; the product's PlanCard keeps it while the window is
  open ([`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md) Open 5, T-083).
- Legal defaults (cancel one press away and never lighter than an offer while PRISM-94 is unanswered; decline never
  smaller while PRISM-88 is unanswered): [`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md) Open 1.
