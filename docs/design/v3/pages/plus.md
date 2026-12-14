# Plus: `/plus` (Direction D, phase 2d-ii)

Comp: `docs/design/v3/directions/d/plus.html` (`UI.plus` in `ui-2d2.js`, `components-2d2.css`; the board
`components-2d2.html`, group J). States are address parameters: `founding=soldout`, `checkout=soon`, `signed=out`,
`plan=founding|yearly|monthly`, `pay=declined|paid`, `plans=error`, `text=200`, `theme=light`, `lang=hi|kn|ur`. An
unknown `plan` (including names such as `constructor`) falls back to the default (monthly while founding is sold, else
yearly; `plan=founding` is ignored when sold out).
Component: [`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md). Figures:
[`phase-2d-ii.md`](../measurements/phase-2d-ii.md).

## What the page is for, and its hero

The reader's job: know what is free, what Plus adds and what it costs in total with GST, when it renews and how to
stop it, and decide without pressure. The hero is the promise, `Every closer reading on every story.` (the one `h1`,
the record voice), then the lede and `Launch offer · Prices include GST` as a plain line. The first phone screen then
shows the plan rows with their prices and GST lines, so the reader sees every plan and its cost before any pitch.
Left out: an eyebrow, badges, a countdown, a strike-through, testimonials, reader counts, a comparison table, a lens
bar (nothing here is read by a lens), Share. Next: the main action (Razorpay's own checkout, not ours to draw), `Keep
reading free`, or the questions under `Before you pay`.

## Components and their states

**Shell.** spec 05's `own` shell: the wordmark and Menu, `← Back to Today` in the top bar, one column; no current
destination is marked.

**Paid (`Plus`).** The plan rows (single choice rows): `Founding member` `₹999 a year`, `Plus · yearly` `₹1,199 a year`,
`Plus · monthly` `₹149 a month`, each with its own line of total, GST and renewal (founding: `… Renews at ₹999 a year
until you cancel. 7-day full refund.`; yearly and monthly: `… Renews until you cancel.`) and, where the product has
one, its note (`save ₹589`, `Founding membership is ₹200 a year less while seats last.`, `Limited to 500 members`).
Choosing a row changes, at once and with no motion, the renewal sentence and the main action's label (`Become a founding member · ₹999 a year`,
`Get Plus yearly`, `Get Plus monthly`). Then the trust line (`Payments by Razorpay · UPI Autopay, cards, net banking ·
GST included · cancel any time`, `Refund policy`, `Terms`), then what Plus adds as a checked list.
- Sold out (`founding=soldout`): two rows (yearly chosen first), then `Founding member` with the state line `All seats
  are taken. Thank you.`; the closing line becomes `₹1,199 a year, or ₹149 a month.`
- Checkout not ready (`checkout=soon`, today's state): the sentence above the action is the chosen row's own line
  (total, GST, renewal; only "today" goes); the action reads `Opens soon`, `aria-disabled`, described by that line and
  by `Checkout opens soon; until then nothing on this page can be bought and nothing is charged.` under it; `Can I
  subscribe today?` is the first question, open.
- Signed out: the action is `Sign in to continue` (a link), described by the renewal sentence.
- The plans failing to load (`plans=error`): in the rows' place `The plans could not be loaded`, `Nothing on this page
  can be bought until they do.` and `Try again`; the retry draws the plans and focuses `Plus`.
- A press on the action: `Opening…` (busy, fill kept, 700 ms in D, said once in a hidden status), the rows disabled
  until the answer, then what Razorpay answers: `pay=declined` writes `The payment did not go through` and the reason,
  in one column, into the alert line above the action, the rows come back and the action returns to the chosen plan's
  label; `pay=paid` writes `You're on Plus. Manage it from your account.` into the page's status line (not the alert),
  hides the price sentence, keeps the rows disabled, turns Free's `Your plan` into `Included`, and the action becomes
  `Your plan` (to `/account`), which takes focus. A dismissed checkout shows nothing.

**Free.** `Free`, `₹0 forever`, `No card, no trial clock.`, its checked list, what it leaves out (no mark, `ink-2`),
and signed out `Keep reading free` (to Today). Signed in it ends in the state line `Your plan`; on Plus, `Included`.

**Before you pay.** A section of the product's questions (`lib/plusFaq.ts`, verbatim); the first open. Each question
opens and closes in place.

**Closing line.** `₹999 a year as a founding member, while seats last.` while founding is sold.

## Motion

Only DESIGN.md's motions. A press: `component.press.scale` on `primitive.duration.press`. A question's chevron turns
on `primitive.duration.fade`. Choosing a row and every state change (busy, the alert, paid) is instant, never a
crossfade. Reduced motion: the chevron turns at once and the press shows by colour (the tokens go to 0; not emulated
in this phase).

## Gestures, keyboard and focus

- No swipe. Focus order: the skip link, the wordmark, Menu, `← Back to Today`, then `main`: the heading, the plan
  rows (one Tab stop for the group; arrow keys move and choose), the action, `Refund policy`, `Terms`, then Free's
  action, each question, the footer.
- Space or Enter presses the action or opens a question. Focus stays on the action while it is busy and after a
  decline; after `paid` focus moves to the new `Your plan` link (never to the page's body).
- Every target at least 44 × 44, the trust links included (`Terms` 44 × 44); focus never under a bar (nothing is
  pinned here).

## Right to left and scripts

The product has no Hindi, Kannada or Urdu strings for this page: every string stays English with `lang="en"` (R9);
each price, figure and unit, is one left-to-right isolate, so Urdu reads `₹999 a year`. Urdu mirrors the columns, the rows' edge, the check and the chevron; English runs align to the
page's start edge (`match-parent`, decision 27). Shot in Hindi and Urdu at 390.

## Loading, empty, error, offline

- Loading: the product shows `Loading…` on the action while the plans load; not drawn in D (gallery, phase 4a).
- The plans could not load: drawn (`plans=error`), the title in a pre-existing alert.
- A declined payment: drawn (`pay=declined`). An unconfirmed payment (`We could not confirm the payment (ref {id}). …`):
  not drawn, because D has no `{id}` and R20 forbids a placeholder (gallery, phase 4a). `You're on Plus.` for a reader
  already on Plus: not drawn (gallery, phase 4a).
- Offline: not drawn. Nothing can be bought offline; the page's form for it, and its words (Open: string for T-046),
  are the gallery's (phase 4a).

## Phone web, desktop web, the app

- Phone web: one column: heading, lede, offer line, `Plus` (rows, sentence, action, trust, gains), then `Free` under a
  hairline, then the questions. At 320 with 200% text nothing scrolls sideways; the heading hyphenates.
- Desktop web (from 1024): the heading `primitive.fontSize.8`; paid (3) beside Free (2) with a hairline at Free's start
  edge; the action hugs its words. One filled action on the screen.
- Medium (600 to 1023, phase 3a): the phone's order in one 680 column at the masthead's start edge on the 40 margin,
  not centred (fix F3); paid and Free
  stay stacked; the upgrade sheet rises from the foot.
- Xlarge (from 1536): as 1440 inside the 1600 cap.
- The app: no `/plus` in v0.1 (below).

## For the mobile app

- **No price and no buy** in app v0.1 (D-14; PRISM-101, LEGAL-20, unanswered: drawn default). The app never shows this
  page. Where a wall would sell Plus, the app says Plus is bought on the web (Open: string for T-046) and may open
  `/plus` in the system browser (`SFSafariViewController` / Custom Tabs); store rules on linking out are T-075's.
- **If store billing comes** (D-14 revisits): StoreKit 2 subscription views or Play Billing replace Razorpay; `Restore
  purchases` and the store's manage link become required rows; prices come from the store, localised.
- **Native parts.** Choice rows as `Picker(.inline)` / a radio `Column`; the questions as `DisclosureGroup` /
  expandable rows; the trust links open in the in-app browser.
- **Tablet:** nothing to place; the app never shows this page in v0.1.
- **Re-measure on a device**: nothing until the app sells.

## Evaluation (phase 2d-ii)

- **Run.** The independent critic's review of three comps (`impeccable`, `design-taste-frontend`), an accessibility
  review, a code review and a final review; every high fixed.
- **Comps chosen without the advisor.** The choice between comps was made by the orchestrator on the critic's ranking;
  the Fable advisor (page process step 6) was not used (rulings R21: the order was clear, the close calls were detail).
- **Not run in this phase.** The cold read by fresh readers from screenshots, `plan-design-review` and a `break-ui`
  pass of this page (page process step 9): owner T-082 phase 4b, as for phase 2d-i's pages.

## Open

- The choice's own name (`Choose a plan`): no product string, so the plans stay named by `Plus` (Open: string for
  T-046; [`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md) Open 2).
- An unconfirmed payment: not drawn (above); gallery, phase 4a.
- Legal defaults: [`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md) Open 1.
