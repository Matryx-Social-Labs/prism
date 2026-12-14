# T-082 phase 2d-ii: measurements of the plan card and paywall, the audio player and the share card

> Copied into the repo on 2026-12-14. After the fix round (rulings F1 to F25) every figure in Results and The cards
> was read again: by the code fixer with browse on a static server (`.context/t082-2d2/for-docs-fix.md`, "Re-measured
> numbers"), and, where marked **docs fixer**, by the docs fixer with browse (Chromium, `file://` pages, 2026-12-14).
> Figures from before the fix round survive only in "Before the build: the comps". Screenshots stay outside the repo
> (`.context/t082-2d2/shots-build/`, the fix round's in `shots-build/fix/`).

## Method

The gstack browse daemon (Chromium) on `docs/design/v3/directions/d/plus.html`, `account.html`, `record.html?f=1` (the
wall, the sheet, the clips, read-aloud, the share line) and `components-2d2.html`. Widths 320, 390, 768, 1024 and
1440; 320 and 390 with 200% text (`?text=200`); dark and light; English, Hindi and Urdu. Rules as phase 2d-i: a target
44 × 44; 8 px between separate targets; text 4.5:1; reflow at 320 and at 200% text; DESIGN.md Density's 128 px for
pinned bars and nothing pinned under 480 px high. In the fix round the target check also counted inline links. The
code fixer served the pages, origin/dev and HEAD side by side on a static server for before-and-after; the docs fixer
used `file://`. DESIGN.md's contrast table was not regenerated.

## Results

| # | check | result |
|---|---|---|
| 1 | sweep: plus, account, record?f=1 playing, record?f=1 wall × 320/390/768/1024/1440 × dark/light × en/hi/ur (120 loads) | console errors 0; sideways scroll 0; targets under 44 px 0; close pairs 92, all the lens bar's abutting segments (as before this phase) |
| 2 | 200% text: plus, account, the cancel sheet, record playing, the wall, the upgrade sheet × 320/390 × en/hi/ur (36 loads) | errors 0; sideways 0; targets under 44 px 0 |
| 3 | targets, counting inline links (every visible link, button, summary and input, no exemption) on plus, account, record?f=1 playing, the upgrade sheet and the cancel sheet at 320/390/1440 | 0 under 44. `Terms` 44 × 44 (34, 39 and 41 wide before the fix, in en, hi and ur), `Refund policy` 74 × 44 (148 × 44 at 200% text; re-measured in the last fix round at 320/en, 390/hi, 1440/ur) |
| 4 | least text contrast | 4.94: the closer reading's label `Markets` (`.bl`, `lens.markets.hue` #007A19) on the light ground #F3F2EF, `record.html?f=1&wall=1&theme=light`; it predates this phase (2c). Per page: plus 5.27, account 5.27, record playing 5.27, the wall 4.94; at 200% text 5.83, the cancel sheet 5.01 (`ink-3` on `raised-2`), the upgrade sheet 7.19 |
| 5 | the upgrade sheet at 320 × 640, 200% text | the sheet flows (dialog 542 tall, scrolls 1,306): `Get Plus` 1,255–1,335 then `Not now` 1,343–1,387; soon 1,047–1,091 / 1,320–1,364; Urdu 1,614–1,737 / 1,745–1,808. Never the accept pinned alone |
| 5b | the upgrade sheet at 390 × 844 | **docs fixer**: dialog 506 tall (y 338–844); the sentence 658–723, `Get Plus` 731–775, `Not now` 783–827: all in view; focus on the title |
| 6 | pinned bars, phone | 128 px at most (Now playing 62 + gap 8 + lens bar 58), 320 included, with `Pause` kept |
| 7 | pinned bars at 200% text | 104 px at most: Now playing flows into the page, the lens bar alone is pinned |
| 8 | Now playing at 320 | 280 × 62, sticky; `Pause` 78 × 44 with its word; `Next clip` not drawn. **Docs fixer**: the same (bar at x 20, y 496) |
| 9 | Now playing at 1440 | **docs fixer**: x 72, 753 wide, 62 tall, the reading column's |
| 10 | Now playing's first line (the show's name alone) | 62 px tall pinned at 320 and 390 in en, hi and ur, both clips; with `{show} · {publisher}` wrapping it was 74 to 80 px and unpinned |
| 11 | From podcasts and `Heard on {n} shows` (page y) | 390: the brief ends 1,585, From podcasts 1,633, Who reported it 2,598, the exact words 5,545, Follow 10,141, Ask in the bar; the link's top 495 of 844. 1024: brief 1,499, From podcasts 1,547, Who reported it 809 (column 2), words 2,100, Follow 5,857, Ask 5,949; link 717 of 768. 1440: brief 1,265, From podcasts 1,313, Who 722 (column 2), words 1,822, Follow 5,137, Ask 5,229; link 630 of 900 (before the fix, From podcasts at 1440 was at 4,938, the page's foot). The link scrolls the section to 16 px from the top |
| 12 | the share line on `record.html?f=1` | 0 px page movement: the line at y 104–124 (390) and 144–164 (1440), Share and the `h1` unmoved before and after a press. **Docs fixer** at 320, en: the `h1` at 132 (228 at 200% text) before and after `Link copied` and `Could not copy the link` |
| 13 | `record.html` without `f`, `story.html`, `today.html` | viewport screenshots byte-identical to origin/dev at 390 and 1440; the share row behaves as on dev (Share moves 89 px toward the start when `Link copied` appears) |
| 14 | the lit word and sentence | no transition (0.16 s before the fix) |
| 15 | focus | after Next clip onto the last clip: the bar's `Pause`; after Try again: the row's play control; after paid on `/plus`: `Your plan`; Keep listening keeps it (before the fix: the page's body three times, then `Full episode`). **Docs fixer**: the same for Next clip and Try again; the last clip ending moves focus to its play control; `Stop` narration to `Listen` |
| 16 | announcements, logged in the page | `Now playing · The brief`, `Paused`, `Stopped`, `Now playing · In Focus`; the toggle kept focus through 4 s of narration. **Docs fixer**: `Now playing · In Focus`, `Paused`, `Now playing · The Morning Brief` (Next clip), `The last clip has ended.`, alert `This clip did not load.` |
| 17 | renewal tied to the action | every row in ready, soon, sold out, signed out, Hindi and Urdu, and the sheet ready, busy, declined, soon and signed out: the described text holds "until you cancel" and "GST". **Docs fixer**: `checkout=soon` describes `Opens soon` by `pl-pl pl-why`, the line `₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.` for yearly |
| 18 | parameters | `plan=constructor`, `plan=__proto__&founding=soldout`, `plan=toString&why=constructor`, `ri=99`, `ri=-3`, `play=99&at=abc`, `play=-1&clip=bogus&up=nope`: each renders, 0 console errors |
| 19 | outside requests on `record.html?f=1` | 0 to spotifycdn (10 a session before the fix) |
| 20 | read-aloud sentences | Hindi `…। …।` 2, Urdu `…۔ …۔` 2, `Rates rose 6.00% today. Then fell.` 2, no end mark 1 |
| 21 | last fix round (browse, `file://`, 2026-12-14): the cancel sheet's `Switch to yearly` (`account.html?plan=monthly&sheet=cancel&why=price`) | the yearly row's line `₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.` drawn above the button; `aria-describedby="cx-pl cx-sw"`, both ids resolve. The board: 13 described buttons, 0 with a missing id, the main action under its terms |
| 22 | last fix round: address values | `play=0&at=99999`: `1:42 of 1:42` (was `1666:39 of 1:42`); `at=99999` alone the same, paused; `play=1.5`: clip 0 plays (`0:00 of 1:42`); `play=1`: The Morning Brief, clip 0's open part closed (rows open `[0, 1]`); 0 console errors |
| 23 | last fix round: `Keep Plus` during `Refunding…` | the hidden busy line read `Refunding…`, then `` after `Keep Plus`; the block `Plus · yearly` |
| 24 | last fix round sweep: plus, account, the cancel sheet (Too expensive), record?f=1, components-2d2 × 390/1440 × dark/light (20 loads) | 0 px sideways, 0 targets under 44 (inline links counted). Console errors 0 on the pages; the board logs Chromium's `Blocked autofocusing on a <h2> element in a cross-origin subframe` (its `file://` frames with a sheet open), the same on HEAD before this round |
| 21 | earlier pages after the shared helpers moved to `ui.js` | you.html (4 states), components-2c.html, components-2d.html: viewport screenshots identical at 390 and 1440; you.html's Turn on flows unchanged; 0 errors |
| 22 | file size | ui.js 1,011 lines and tokens.css 808 (both over 800 before this phase; split in phase 4a); ui-2d.js 564; ui-2d2.js 390; ui-2d2-audio.js 310; ui-2d2-board.js 228; components-2d2.css 204 |

`node docs/design/v3/tokens-check.mjs` after the fix round: "Failing ratios: 0", exit 0. No token was added or changed
in the fix round.

## The cards

| check | result |
|---|---|
| overflow | 0 of 54 cards on the board |
| headline after the fit, 1200 × 630 | **docs fixer**: a, q and brand 88 px; b and s 80; c (Marathi) 66; d (Urdu) 52; the tall shapes 123.2 (88 × 1.4) |
| the long quote (qx) | does not fit whole at 40 px: replaced by card a in the same shape, marked `data-fell-back`, then fitted; the four fallbacks fit at 88 px |
| 1080 × 1920 | the foot follows the headline group (base 423–1,042, foot 1,042–1,320), no band between |
| smallest line | 44 px at 1200 = 11 px at a 300 px thumbnail; the tall shapes 61.6 = 17.1 px (the tokens: `component.card.label` × `.tall`) |
| contrast | least 8.37 dark, 6.85 light (`ink-2` on `ground`, DESIGN.md) |

## Before the build: the comps (critique.md)

| figure | measured |
|---|---|
| the upgrade sheet at 320 × 640, 200% text | `Get Plus` in view (543–623), `Not now` not (965–1121), in all three comps |
| comp B's plan and period choice rows | 38 px tall at 390 and 1440 |
| comp C's trust links | `Refund policy` 74 × 15, `Terms` 34 × 15 |
| comps A and C's quiet `Cancel` | 40 px wide |
| comp B's share line | the `h1` from 132 to 156/157 px (comp A: 132 in every state) |
| comp C's Hindi lens bar | the lock icon clipped by 9 px |
| card labels at 300 px wide | about 10.5 px (A), 7 px (B), 11 px (C) |

The build answers each: Results row 5 (`Not now` scrolling with the accept), row 3 (no target under 44, `Terms`
included), row 12 (0 px), the cards' 11 px.

## Mutation checks (each restored by the inverse edit)

By the builder, before the fix round:
- M1: `fitBar`'s unpinning removed. At 320 × 640 with 200% text the bars pinned 247 px (over 128); restored, unpinned.
- M2: `.tbar .share-st` set to `static`. The failure line moved the `h1` 23.5 px (390), 34.4 px (390, Urdu) and 23.5
  px (320); restored, 0. (The rule has since moved out of tokens.css, scoped to the story page.)

In the last fix round:
- H1: the yearly row's line removed from the cancel sheet's switch: the check (the switch's `aria-describedby` text holds
  `GST` and `Renews until you cancel`) FAILS, its description only `Save ₹589 …`; restored by the inverse edit, PASS.

By the code fixer:
- F6: `clearTimeout(AC.t)` removed from `drawPlan`: `Keep Plus` during `Refunding…` ends `Free / Refunded ₹1,199…`
  (fails); restored, `Plus · yearly` (passes).
- F9: the hidden-control focus hand-off in `drawNp` removed: focus on the page's body after `Next clip` (fails);
  restored, `Pause` (passes).

## Tokens added

`component.clip.transcript-max` 150 px (`--transcript-max`); `component.card.pad` 64, `.label` 44, `.head` 88,
`.head-min` 40, `.mark` 36 (px), `.tall` 1.4, `.ig-top` 250, `.ig-foot` 340 (px) (`--card-*`). The hanging share
line's three `.tbar` rules left tokens.css in the fix round (811 → 808 lines) for `components-2d2.css`, under
`.shell:has(.pbar)`, so they reach only `record.html?f=1`. `ui.js`: the copy-failed span carries
`data-open-string="T-046"`.

## Not measured

Medium widths are measured for overflow only (R16). Reduced motion, forced colours and a screen reader were not run
in a real browser (the browse daemon refuses `Emulation.setEmulatedMedia`): phase 4a. Real audio, real speech and a
real payment are simulated on timers. A real device: [`../pages/plus.md`](../pages/plus.md), [`../pages/account.md`](../pages/account.md)
and [`../pages/record.md`](../pages/record.md), "For the mobile app". Gallery, phase 4a.
