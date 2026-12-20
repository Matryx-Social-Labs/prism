# Plan card and paywall

## Purpose

One family of parts says what Plus is, what it costs and how the reader leaves it, everywhere money is involved: the
plan choice on `/plus`; the wall where a free allowance ends, in the place of the reading that stopped; the upgrade
sheet that wall opens; the plan's state on `/account` with the one action that state allows; and cancelling. The
reader's job is to know what is free, what Plus adds, what it costs in total with GST, when it renews and how to
stop it, and to decide without pressure; once paying, to see the plan's state and change it in one place. The
"plan card" is a name, not a box: a plan is a choice row in a ledger, a state is a state line, a price is a figure
in the text voice (DESIGN.md Shape, Numbers). Nothing here uses a hue, a badge, a strike-through, a countdown or a
decline smaller than its accept. Every legal question these parts touch is open in Jira; each is drawn in its
cautious default and decided nowhere here (Open 1).

## References

File: `~/prism-program/design-refs/components/plan-card-and-paywall.md` (13 mobile screens or flows from 13
products, 13 desktop from 12; `~/prism-program/design-refs/coverage.md` row `plan-card-and-paywall`, 13/13). Reused,
not re-run: `flows/reach-free-limit.md` and `board.md` group G.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | Brainly | https://mobbin.com/screens/ce0e5f24-2e8d-431e-8143-8eb94c3ac95d | the first-charge sentence above the one button; a decline of equal standing | the strike-through, the "Save up to 70%" arrow |
| mobile | Kit | https://mobbin.com/screens/d106d676-f01e-4213-8f11-81cea7a8af20 | plans as radio rows with their price lines | the "Best value" badge |
| mobile | Deezer | https://mobbin.com/screens/dbd03db7-6406-4715-8edc-0501121ea6fe | the renewal rule as one plain sentence | the -25% pill |
| mobile | Blackbird | https://mobbin.com/screens/c22c1a23-ba17-4901-8395-1b0919d979d3 | the current plan as label and value; cancel findable, last | red text |
| mobile | KOHO | https://mobbin.com/screens/fc1765bf-649a-4c42-ac0b-0f95ef5165e8 | what you have first, leaving apart at the foot | the backup-payment nudge, red |
| mobile | Prime Video | https://mobbin.com/flows/cbb16ace-9e85-4cfa-a148-b4b0128ce927 | the cancel confirm names the end date; the plan then reads "Ends on" | boxed buttons |
| desktop | Matter | https://mobbin.com/screens/dd7a0fe3-54b8-404c-b79b-8b022c094f6b | two plan rows; `Not now` beside the accept | strike-through, "Most Popular" |
| desktop | The New York Times | https://mobbin.com/screens/9dfca01c-9781-4931-a2e8-69ae1536de4a | the decline above the fold; complete terms | the upsell itself |
| desktop | Typeform | https://mobbin.com/screens/45b0ada2-f78b-4847-82e5-5ab716cd00d4 | every money term in one block beside the button, tax named | the five-plan matrix |
| desktop | TIDAL | https://mobbin.com/screens/38028871-6268-416e-9df5-be192294f4ac | the plan and the leave link at different weights | the profile column |
| desktop | Obvious, Grain | https://mobbin.com/screens/d1865167-22b3-46a4-b5a9-2f510eae880f , https://mobbin.com/screens/f2c1579c-4b50-43fe-9f11-3b0359e56606 | after cancel, the end date stated in the same place | the amber fill, seats |
| desktop | Coursera (anti) | https://mobbin.com/flows/762a8be3-1693-465a-96ab-213caee8d177 | the first line (date and amount beside the card) | the "50% OFF" retention modal |

Not from Mobbin: a founding price, a GST line of its own, and a wall that leaves the story readable. Those are this
product's.

**Phone and desktop.** On a phone the references put the plans in one column and the renewal sentence right above
the thumb's button; so does `/plus` (three plan rows, the sentence, one action). On desktop they set the choice
beside an order summary or the free plan (Typeform, Oku); `/plus` from 1024 puts paid beside Free in two columns
with a hairline between, no boxes and no comparison table (hybrid row 2). The upgrade and cancel sheets are task
sheets: from the foot under 1024, centred from 1024 ([`dialog.md`](dialog.md)). `/account` is one column on both.

## Anatomy

DOM: `d/ui-2d2.js` (`UI.plus`, `wall`, `upSheet`, `paidSheet`, `UI.account`, `cancelSheet`, `doneSheet`);
`d/components-2d2.css` (`.pl-*`, `.wl`, `.up-*`, `.ac-*`, `.cx-off`). Choice rows are `UI.choices` and 2c's `.ch`;
sheets are `UI.panel(…, {cls: 'panel--task'})`.

| part | token |
|---|---|
| `/plus` heading | `h1` in the record voice (decision 58), `primitive.fontSize.7` (`.8` from 1024) |
| lede, offer line | `.body` in `ink-2`; `Launch offer · Prices include GST` as `.facts` (`semantic.role.meta`, `ink-3`), a plain line, never a badge |
| column name | `Plus`, `Free`: the record voice at `primitive.fontSize.6`, weight mid |
| plan row | a single choice row (`.ch.pl-r`, decision 38): name (`.ch-l`) and price on one line (`.pl-rt`), the plan's own lines under it (`.ch-s`), each line its own element so one can go without re-layout. The first line of every row states the total with GST and the renewal (decision 75): founding `₹999 a year, including ₹152.39 GST (18%). Renews at ₹999 a year until you cancel. 7-day full refund.`, yearly `₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.`, monthly `₹149 a month, including ₹22.73 GST (18%). Renews until you cancel.` The chosen row's edge is a 2 px inset ink line; the radio itself is visually hidden |
| price | the text voice at `primitive.fontSize.5`, `ink`, weight 400; 600 on the chosen row and in Free; `a year` / `a month` / `forever` beside it at `semantic.role.meta`, `ink-2`; the figure and its unit are one left-to-right isolate (`span.pr dir="ltr"`), so Urdu reads `₹999 a year` (R3, hybrid row 1). No token names "price": it is `fontSize.5` |
| sold out | `.pl-sold`: the plan's name and a state line `All seats are taken. Thank you.` (DESIGN.md's one form), under a hairline; not a row, not faded |
| price sentence | `.pl-pl` / `.up-pl`: `semantic.role.small`, `ink-2`, directly above the main action, drawn in every state (decision 75); every buy action is `aria-describedby` it. The cancel sheet's switch has its own: `#cx-pl` (below) |
| main action | button.md's filled ink, full width on a phone, hug from 1024; its label follows the chosen row |
| payment line | `.pl-al` / `.up-al`, a `role="alert"` in the page from load, empty and out of the layout (`position: absolute`, never `display: none`) until it speaks; a declined payment lays out in one column, its title, then the sentence |
| paid line | `/plus`: `p.state.pl-ok`, a `role="status"` drawn empty at load (decision 83) |
| busy line | `p.vh.busy-st`, a visually hidden `role="status"` drawn empty in each page's `main` and each 2d-ii sheet's actions; `Opening…`, `Cancelling…` or `Refunding…` is written once on the press and cleared on the answer, or when `Keep Plus` drops the request |
| trust line | `.pl-trust`: four items joined by the facts dot, then `Refund policy` and `Terms` as links of the one underline set, each at least `primitive.size.target` tall and wide (the text centred) |
| gains | `.gl`: the check icon (`primitive.size.icon-small`) beside each line in `ink`; what Free leaves out (`.gl--no`) in `ink-2` with no mark, aligned with the checked words |
| questions | `Before you pay`: a section (2 px ink rule) of `details`, each `summary` 600 at `semantic.role.ui`, at least 44 px, a hairline between, the chevron turning |
| wall | `.wl` in the reading's place under its label: a state line with the count, the sentence (`.body`, `ink-2`), two outlined buttons of equal width (`.wl-pair`, `primitive.space.2` apart, each full width of its track) |
| upgrade sheet | task sheet, no Close (`Not now` dismisses), focus on the title; body: the gains, then one line of links (`.up-links`); foot: the alert line, the price sentence, the main action, `Not now` |
| paid sheet | the same dialog swapped: `You're on Plus.`, `The {Lens} reading is open.` with the reading's mark and short name (the one place a hue speaks here), the receipt line, `Back to the story` (main) |
| Free's state | signed in, Free's column ends in the state line `Your plan`; on Plus it reads `Included`; signed out, `Keep reading free` (a link) |
| `/account` | `h1` `Account`; section `Your plan`: the plan name (`h3.ac-name`, record voice, `primitive.fontSize.6`), its state line, the line under it where the state has one, the state's actions; section `Payments` |
| refund window | `.ac-win`: `Full refund open until {date}` with `Refund` (outlined) at its end |
| Cancel | `.ac-cancel`: outlined, alone, last, under a hairline, `primitive.space.6` above |
| in-place confirm | `.ac-cf`: the sentence (focused, `tabindex="-1"`), then the destructive verb and `Keep Plus`, both outlined |
| past-due line | `p.ac-al`, plain text under the state line (not an alert: it is the plan's state at load, not news): its title `b.ac-alt` on its own line, 600 in `ink`, then the sentence in `ink-2`, which wraps as prose with its figures inline |
| payments row | `.ac-pay li`: the plan, the amount (600, `dir="ltr"`), the date · `paid` as facts, `Invoice` with the leave-site arrow (new tab) |
| cancel sheet | task sheet with Close (its action does not dismiss it): the keep-until sentence; `Why are you leaving? (optional)` as single choice rows; what the reason earns in `.cx-off` (`aria-live="polite"`, in the sheet from load and never `display: none`); for `Too expensive`: `Switch to yearly · ₹1,199`, its sentence (`#cx-sw`), then the yearly row's own line `#cx-pl` (`₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.`, the line `/plus` prints) directly above `Switch to yearly`; foot: `One click, any time · no calls, no forms` and `Cancel anyway`, outlined, full width |
| done sheet | the same dialog swapped: the end date as its title, `No further charges. You keep Plus until then.`, the email line, `Close` (main) |

## Variants

- **`/plus`**: founding on sale (three rows, founding first, `plan=monthly` chosen first; `?plan=` wins); founding
  sold out (`founding=soldout`: two rows, yearly chosen first, the sold-out state line after them); checkout not
  ready (`checkout=soon`: the action `Opens soon` disabled with its reason; the sentence above it is the chosen row's own
  line, which drops only "today"; the question `Can I subscribe today?` first and open); signed out (`Sign in to
  continue`; Free shows `Keep reading free`); the plans failing to load (`plans=error`: `The plans could not be loaded`
  / `Nothing on this page can be bought until they do.` / `Try again`; the retry draws the plans and focuses `Plus`).
  From 1024 paid beside Free.
- **The wall** (`record.html?f=1&wall=1`): a free account's readings spent: `You have read 10 of 10 free closer
  readings today`, the sentence, `Get Plus` and `Back to the reader view`. Signed out (`wall=out`): `10 closer
  readings a day with a free account`, `You have read 3 without one. Read this story in the {short} reading:
  {plain}.`, `Sign in to keep reading` and `Every reading with Plus →` (which opens the sheet).
- **The upgrade sheet** (lens-limit): ready (`Get Plus · ₹149 a month`); signed out (`Sign in to get Plus`); busy;
  declined; soon (`Plus opens soon`, the monthly row's own line above it); paid.
- **`/account`**: `plan=active` (yearly, in the refund window: `Refund` on its line, `Cancel` under, both confirm in
  place); `plan=monthly` (`Cancel` opens the cancel sheet); `plan=ending` (`Ends {date} · no further charges`, no
  action; an ending plan keeps its own name, so a yearly plan cancelled in place reads `Plus · yearly`); `plan=pastdue` (the state line, the alert, `Check your email` as the main action); `plan=lapsed` (`Free`,
  `Your Plus ended on {date}.`, the free line, `Get Plus`); refunded (reached after a refund).
- **The cancel sheet** (monthly): no reason; `Too expensive` (`Switch to yearly · ₹1,199`, its sentence, the yearly
  row's own line with its GST and renewal, and an outlined hug-width `Switch to yearly`); every other reason earns the pause block, here its sentence `Pausing is not
  available on this plan yet. You can still cancel below.` (CancelSheet.tsx); `Missing something` adds a text field
  (`What's missing? One line is enough`, 140 characters, optional) above that sentence; done.

## States

The plan rows are [`form-inputs.md`](form-inputs.md)'s single choice rows and sit in place; the upgrade and cancel
sheets arrive and leave as [`sheet.md`](sheet.md) says. Hover answers only under `(hover: hover) and (pointer: fine)`;
press answers on touch. Reduced motion sets every duration to 0 and every scale to 1 and keeps `--t-hold` and
`--t-press-min` (README decision 126). A pin opens the reference prototype held in that state; `in D` names D's frames.

| state | rule | in D |
|---|---|---|
| default | as Anatomy; one plan row chosen; the price sentence matches it | drawn |
| hover | a plan row: `--flood-hover` over it, at once (form-inputs.md); a button takes [`button.md`](button.md)'s hover; a link takes the underline set's `currentColor` | frozen on the board; [hover](../interaction/prototype.html?pin=plan-row:hover) |
| pressed | a row takes `--flood-press`, at once, held at least `--t-press-min` (README decision 127); the action shrinks to `--press-scale` over `--t-squash` while held | drawn; [pressed](../interaction/prototype.html?pin=plan-row:pressed) |
| focus | the ring and halo on the row, the button or the link (`--ring`, `--ring-offset`, `--ring-halo`); a sheet opens with focus on its title (upgrade) or on Close (cancel: dialog.md allows either) | drawn; [focus](../interaction/prototype.html?pin=plan-row:focus) |
| disabled | only a button: `Opens soon` and `Plus opens soon`, `aria-disabled`, described by `Checkout opens soon; until then nothing on this page can be bought and nothing is charged.` beside it: its `--outline` edge in `--ink-3`, the word in `--ink-2`, no fill and no press. A plan that cannot be bought is a state line, never a faded or disabled row (R2) | drawn (`checkout=soon`, `up=soon`); [disabled](../interaction/prototype.html?pin=plan-row:disabled) |
| busy | the action keeps its fill and box and reads `Opening…` (`aria-busy`, `aria-disabled`), said once in the busy line; `Cancelling…`, `Refunding…` the same on the outlined verbs. While busy the plan rows are disabled, and the action's label and the sentence always come from the one chosen plan. On `/account` the other ask is `aria-disabled` while one is busy; `Keep Plus` stays live and drops the pending request. Escape during `Opening…` drops it: the sheet closes, the button returns to idle. The busy ring runs inside the action toward `--busy-reach` over `--t-busy`, once, and rests where it stopped | drawn; [busy](../interaction/prototype.html?pin=plan-row:busy) |
| selected | the chosen plan row: the lit seat (its `--seat-rim-c` ink rim, weakest at `--rim-lo`), travelling on `--t-seat` · `--ease-seat` (by keyboard and with reduced motion, at once); `--ink`, 600, and the price at 600; the label of the main action follows it at once | drawn; [selected](../interaction/prototype.html?pin=plan-row:selected) |
| empty | Payments with no charge: `No charges yet.` A plan block is never empty: Free is a state | drawn (`payments=empty`) |
| error | a declined payment: `The payment did not go through` then `That payment did not go through. Nothing was charged; Razorpay's sheet is still open — try UPI or another card.` written into the alert line above the action (the info icon, then the words in `--ink` at `--fs-2`), in one column, the action back to idle and the rows enabled again. The plans failing to load (`plans=error`). Payments: `Payments could not load` (`role="alert"`), its sentence, `Try again` (focus then goes to the `Payments` heading). A failed cancel or refund: no words in D (Open 3) | drawn (`pay=declined`, `up=declined`, `plans=error`, `payments=error`); [declined](../interaction/prototype.html?pin=plan-row:error) |
| limit reached | the wall itself, in the reading's place; the story stays readable | drawn (`wall=1`, `wall=out`) |
| paid | in the sheet: the paid swap; on `/plus`: `You're on Plus. Manage it from your account.` in the paid line (a status, not the alert), the price sentence hidden, the rows kept disabled, Free's `Your plan` becomes `Included`, and the action becomes the link `Your plan`, which takes focus. The action's ring closes over `--t-fade` first, and the paid line prints over `--t-fade` | drawn (`pay=paid`); [paid](../interaction/prototype.html?pin=plan-row:done) |
| ending, past due, lapsed, refunded | the plan block's state line and its one action (Variants) | drawn |
| sold out | the founding state line in the rows' place | drawn (`founding=soldout`) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 × 640 with 200% text the upgrade sheet's foot would take more than half the sheet, so the sheet scrolls as one (`panel--flow`) and `Not now` follows `Get Plus` 8 px below it: never the accept pinned alone (R19) |
| compact | `/plus` one column (paid, then Free under a hairline); the sheets from the foot; the price sentence, `Get Plus` and `Not now` in view at 390 × 844 (dialog 506, the sentence from y 658, `Not now` ending at 827: [phase-2d-ii.md](../measurements/phase-2d-ii.md)) |
| medium | the phone form (phase 3a kept it; `/plus` stays stacked under 1024) |
| expanded | `/plus` paid and Free in two columns (3 : 2, a hairline at Free's start edge), the action hugging its words; sheets centred |
| expanded-wide | as expanded |

## Content rules and limits

- **Every word is the product's** (brief §4.1, T-046 phase 2c-ii's new words where they exist: R12). Strings no source
  gives are working words marked `data-open-string` (R20; Open 2). `{date}`, `{graceUntil}` are filled from the
  fixture's day, never shown as braces (R20).
- **A price is a figure at a headline step in the text voice**, `primitive.fontSize.5`, never the hero and never the
  record voice (R3): the large figure means outlets.
- **The total, GST and renewal stated for every plan in every state** (decision 75): in each row's own line, and in one
  sentence above the main action. Checkout ready: `{price} today, then {price} every {month|year} until you cancel, each
  including {gst} GST (18%). Cancel in one click from your account; paid time is kept.` Checkout not ready, on `/plus`
  and in the sheet: the chosen row's own line, so only "today" goes. Once paid, the sentence is hidden. The cancel
  sheet's `Switch to yearly` (a new yearly plan, renewing) prints the yearly row's own line above it: the live
  CancelSheet.tsx states neither renewal nor GST beside that offer, so the row's line is reused, not a new string.
- **The removable lines stand alone**: `save ₹589` and `Founding membership is ₹200 a year less while seats last.` are
  each their own line, so either can go without re-layout (PRISM-88 default).
- **No comparison table** (hybrid row 3): each plan's gains list is the comparison. **No eyebrow, badge, dashed box,
  faded card or segmented switch** (R2). Founding first while sold, without a badge. **No hue** but `{Lens} reading`
  named in the paid sheet.
- **The wall prints its count once** (DESIGN.md Density): the sheet has no count line (hybrid row 5).
- **Destructive verbs are outlined or quiet, never filled** (`Cancel`, `Refund`, `Yes, cancel`, `Yes, refund`, `Cancel
  anyway`). `Cancel anyway` is pinned full width and is never lighter than an offer.
- **Past due says the grace sentence once**, in the alert; the state line is `The last charge did not go through`.
- **Devanagari, Kannada, Urdu**: the product has no Hindi, Kannada or Urdu strings for these parts, so they stay English
  with `lang="en"` (R9); prices and dates `dir="ltr"`, isolated in Urdu; the record voice on a name in Urdu takes the
  script's leading. Urdu mirrors the rows, the check and the chevron; the leave-site arrow does not turn.
- **Worst cases drawn**: 320 × 640 with 200% text (the sheet and `/plus`), Hindi and Urdu `/plus`, the wall in Hindi.

## Accessibility

- **Roles and names.** The plans are a `fieldset` of real radios named by the `Plus` heading (a name for the choice,
  such as `Choose a plan`, has no product string: Open 2). Each radio is `aria-labelledby` its plan's name and price and
  `aria-describedby` its lines, so the price is spoken once. The main action is a button (a link when signed out). A
  disabled action keeps its tab stop with `aria-disabled` and its reason as `aria-describedby`.
- **The renewal is tied to the action** (decision 75; 3.3.4). Every buy action is `aria-describedby` the sentence
  above it: on `/plus` `pl-pl` (ready, and `Sign in to continue`), `pl-pl pl-why` on `Opens soon`; in the sheet
  `up-pl` on `Get Plus · ₹149 a month`, `Opening…` and `Sign in to get Plus`, `up-pl up-why` on `Plus opens soon`;
  in the cancel sheet `cx-pl cx-sw` on `Switch to yearly`. Every one is drawn by one function (`payBtn` in
  `ui-2d2.js`), which takes the terms' ids and throws without them; the board's main action is drawn under its terms
  the same way.
  Choosing a row rewrites that sentence in place, so the description follows the chosen plan. The wall's `Get Plus` and `Every reading with Plus →` carry `aria-haspopup="dialog"`. A sheet is
  `showModal()`, labelled by its title. The cancel reasons are a radio group named by `Why are you leaving?
  (optional)`; the `Missing something` field is named by its words (the live placeholder text, here a label).
- **Announcements** (decision 83). Every live region is in the page from load and empty, kept out of the layout by
  `position: absolute`, never `display: none`: the payment line (`.pl-al`, `.up-al`, `role="alert"`), `/plus`'s paid
  line (`role="status"`: a success is never the alert), the busy line (`role="status"`, the busy word written once)
  and the cancel sheet's `.cx-off` (`aria-live="polite"`). The past-due line is drawn with the page, so it is plain
  text, not an alert. A sheet's body swap moves focus to its new title.
- **Focus.** Escape and a press that began on the scrim close a sheet; focus returns to its opener (`Get Plus` on the
  wall, `Cancel`, `Refund`). `Back to the reader view` focuses the Reader's label `The brief`; after the paid sheet
  closes, focus goes to the opened reading's label. On `/plus`, paid moves focus to the new `Your plan` link (focus never
  falls to the page's body, decision 84). In place on `/account`, `Refund` or the yearly `Cancel` focuses the
  confirm sentence; `Keep Plus` returns focus to the verb it confirmed; a done cancel or refund focuses the plan's name.
- **Targets.** 0 under 44 × 44 on `/plus`, `/account`, the wall and both sheets, at 320, 390 and 1440 and at 200% text,
  counting inline links too: `Terms` 44 × 44, `Refund policy` 74 × 44 (148 × 44 at 200% text) (critique fix 3;
  [phase-2d-ii.md](../measurements/phase-2d-ii.md)).
- **Reflow (1.4.10, 1.4.12).** 0 px sideways at 320 to 1440 and at 320 with 200% text.
- **Reduced motion.** The sheets' slide and fade and the questions' chevron use `primitive.duration.sheet` and
  `.fade`, both 0 under reduced motion; the emulation was not run in this phase (Open 7).

| pair | dark | light | source |
|---|---|---|---|
| price, name, chosen row: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md |
| lede, price sentence, Free's left-out lines: `ink-2` on `ground` | 8.37 | 6.85 | DESIGN.md |
| offer line: `ink-3` on `ground` | 5.83 | 5.27 | DESIGN.md |
| sheet text: `ink` / `ink-2` on `raised-2` | 14.28 / 7.19 | 18.25 / 7.66 | DESIGN.md |
| sheet facts: `ink-3` on `raised-2` (the cancel sheet's least, 5.01) | 5.01 | 5.90 | computed from the tokens; the sweep's 5.01 |
| least text on the wall frames: the closer reading's label `Markets` (`.bl`, `lens.markets.hue` #007A19) on the light ground #F3F2EF; pre-existing (2c) | | 4.94 | the sweep ([phase-2d-ii.md](../measurements/phase-2d-ii.md)) |
| non-text (3:1): the chosen row's 2 px edge, `ink` on `ground` / on `raised-2` | 16.63 / 14.28 | 16.30 / 18.25 | DESIGN.md |
| non-text (3:1): the focus ring on `raised-2` and on `glass.solid` | 14.28 | 18.25 | DESIGN.md |
| non-text (3:1): the `Missing something` field's edge, `ink-3` on its `raised` fill / on the sheet's `raised-2` | 5.33 / 5.01 | 5.65 / 5.90 | DESIGN.md / computed from the tokens |

## Right and wrong uses

Right:
- Three plan rows, founding first while sold, the renewal sentence, one filled action whose label follows the row.
- The wall in the reading's place with `Get Plus` and `Back to the reader view` outlined and equally wide, and Ask the
  one filled action on the screen.
- `Plus opens soon` disabled with its reason in words beside it, the monthly row's line (total, GST, renewal) above it.
- `Cancel anyway` pinned, full width, outlined; `Switch to yearly` a hug-width outlined button in the body.

Wrong:
- A `Recommended` badge, a strike-through, `save` in a coloured pill, the price at the hero size.
- Blur over grey bars where the reading was; a padlock alone.
- A filled `Cancel anyway`, or a decline in grey beside a filled accept.
- A toast for a failed payment; a `{date}` placeholder in a frame.
- A payment-method row with no datum behind it (R20).

## Native note

| web | native |
|---|---|
| `/plus`, the upgrade sheet's buy | **none in app v0.1** (D-14; PRISM-101 unanswered): the app shows no price and no buy; its wall says Plus is bought on the web (Open: string for T-046) and keeps `Back to the reader view` |
| the wall | the same state line, sentence and two outlined buttons in the reading's place |
| `/account` plan block | read-only state and the date; Cancel and Refund open the web account (store rules apply only if store billing comes: D-14 revisits after web conversion is measured) |
| task sheets | `.sheet` / `ModalBottomSheet` with the foot in the bottom safe area |

Re-measure on a device: the wall's two buttons at the largest Dynamic Type; that no price string reaches the app build.

## Open

1. **Legal, drawn defaults while each ticket is unanswered** (brief §8, R15; nothing decided here): renewal and the
   total with GST beside the price and above the action, no pre-ticked box, cancel one press away with the weight of
   any offer, `Refund policy` one tap away, while PRISM-94 is unanswered; no strike-through or "was" price, decline
   never greyed or smaller, the saving lines removable, while PRISM-88 is unanswered; GST as its own line, no GSTIN,
   while PRISM-93 is unanswered; no merchant name beyond the FAQ answer verbatim and checkout hidden, while PRISM-92 is
   unanswered; no price and no buy in the app, while PRISM-101 is unanswered.
2. **Open: string for T-046** (R20, critique §6): the `Plus opens soon` reason inside a sheet (D reuses the FAQ's
   sentence, which says "on this page"); the signed-out sheet's title (D reuses the lens-limit title); a failed cancel
   or refund; a `Resume` or other action on the ending state (`Resume` after cancelling); the app's wall line that Plus
   is bought on the web; a declined payment's default reason, which repeats its title; the plan group's name (`Choose a
   plan`, a11y review: the fieldset stays named by `Plus` until a string exists). The four leftovers sent by note (brief §7 item 12) are T-046's.
3. **A failed cancel or refund** has no words and is not drawn: gallery, phase 4a.
4. **States not drawn for lack of a product string or datum** (rulings F25): an unconfirmed payment (`We could not
   confirm the payment (ref {id})…`: D has no `{id}` and R20 forbids a placeholder); on `/account`, paused (pausing is
   not enabled), halted, and ending with a yearly plan queued (no product strings in brief §4). Each is `Open: string
   for T-046`, noted to T-046; gallery, phase 4a.
5. **An ending yearly plan still inside its 7 days**: the page drops `Refund` once the plan is cancelled in place; the
   product's PlanCard keeps `Refund` while the window is open. Which is right is T-083's to settle with PRISM-94.
6. **Seen and set aside**: pause choices inside the cancel sheet (only the pause sentence is drawn; the product's own
   `Pausing is not available on this plan yet.` is used); a payment-method row (no datum, R20); a comparison table; a
   time limit on `Opening…` (the declined line covers a checkout that fails; no limit is drawn).
7. **Reduced motion, forced colours and a screen reader** rely on the tokens and the source and were not run in a real
   browser in this phase: phase 4a.
8. ~~Medium widths~~: closed in phase 3a, the phone form.
