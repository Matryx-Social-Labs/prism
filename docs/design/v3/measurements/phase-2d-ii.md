# T-082 phase 2d-ii: measurements of the plan card and paywall, the audio player and the share card

> Copied into the repo on 2026-12-14 from the build's hand-over (`.context/t082-2d2/for-docs.md`, "Measured") and the
> critic's measured notes on the comps (`critique.md`, "m:"). Figures marked **re-measured** were read again by the
> spec writer with browse (Chromium, `file://` pages, 2026-12-14); the rest are restated. Screenshots stay outside the
> repo (`.context/t082-2d2/shots-build/`, 42 files).

## Method

The gstack browse daemon (Chromium) on `docs/design/v3/directions/d/plus.html`, `account.html`, `record.html?f=1` (the
wall, the sheet, the clips, read-aloud, the share line) and `components-2d2.html`. Widths 320, 390, 768, 1024 and
1440; 320 and 390 with 200% text (`?text=200`); dark and light; English, Hindi and Urdu. Rules as phase 2d-i: a target
44 × 44; 8 px between separate targets; text 4.5:1; reflow at 320 and at 200% text; DESIGN.md Density's 128 px for
pinned bars and nothing pinned under 480 px high. `node docs/design/v3/tokens-check.mjs` after the build: "Failing
ratios: 0", exit 0. DESIGN.md's contrast table was not regenerated.

## Results

| # | check | result |
|---|---|---|
| 1 | sweep: plus, account, wall, playing × 320/390/768/1024/1440 × dark/light × en/hi/ur (120 runs) | console errors 0; sideways scroll 0; targets under 44 px 0; least text contrast 4.94 (a wall frame; the pair is not named in the hand-over), 5.27 elsewhere |
| 2 | 200% text at 320 and 390 × en/hi/ur (30 runs) | sideways 0; small targets 0; least contrast 5.01 |
| 3 | separate targets closer than 8 px | 0, apart from abutting ledger rows (each at least 44 px, the 2d convention) and D's lens-bar `.lk` pairs, which predate this phase |
| 4 | the upgrade sheet at 390 × 844: price sentence, main action and `Not now` in view | in view; dialog 504, foot 193 (hand-over). **Re-measured**: dialog 506, foot 193; the sentence's top at y 658, `Get Plus` ending at 775, `Not now` at 827 of 844; focus on the title |
| 5 | the same at 1440 × 900 | in view; dialog 394, foot 172 |
| 6 | the same at 320 × 640 with 200% text (en, hi) | `panel--flow` on, the sheet scrolls as one, `Not now` 8 px after the accept. **Re-measured** (en): flow on; `Get Plus` 1255–1335, `Not now` 1343–1387 within the sheet's scroll |
| 7 | pinned bars, phone | 128 px together at 390 and 320 (Now playing 62 + gap 8 + lens bar 58). **Re-measured** at 390 × 844 playing: the bar from y 700, the lens bar ending at 828 (128), 16 px above the screen's foot; Ask hidden; not unpinned |
| 8 | pinned bars at 200% text and under 480 px high | unpinned (`pbar--flow`; the media query) |
| 9 | Now playing at 1440 | 753 px wide at x 72, the reading column's. **Re-measured**: x 72, 753.2 wide |
| 10 | Now playing at 320 | **re-measured** (new): the bar 280 wide; `Pause` and `Next clip` visually hidden (1 px), icons alone; at 390 the bar is 350 wide and the words show (38 and 54 px) |
| 11 | the share line moves the page | 0 px for copied and failed at 390, 320 and 1440 × en, ur, 200%; also 0 on story, record and today. **Re-measured** at 390 on `record.html?f=1`: the `h1` at y 132 before and after the line spoke |
| 12 | focus after each sheet closes | returns to the opener in every case (`Get Plus`, `Cancel`, `Refund`); **re-measured**: the cancel sheet opens with focus on Close |
| 13 | clipped ink | none (the flags were `.vh` text and the intended two-line clamp of an episode title) |
| 14 | Urdu clip row (R14) | **re-measured** (new) at 390: the row `rtl`; art at x 326, play at x 20; the transport `dir="ltr"` |
| 15 | the lit word's change | **re-measured** (new): `transition-duration` 0.16 s on each transcript word (`primitive.duration.fade`); 0 under reduced motion by the tokens (`--t-fade: 0ms` in tokens.css's media query); emulation not run (the browse daemon refuses `Emulation.setEmulatedMedia`) |
| 16 | `/plus?checkout=soon` | **re-measured** (new): no renewal sentence; the three rows keep their prices and GST lines; the action `Opens soon` with its reason; `Can I subscribe today?` first and open |
| 17 | `/plus?pay=paid` after the press | **re-measured** (new): `You're on Plus. Manage it from your account.` written into `p.state.pl-al[role="alert"]`; the action replaced by the link `Your plan` |
| 18 | the wall's two buttons at 390 | **re-measured**: both outlined, both 350 px wide |
| 19 | board at 390 and 1440, dark and light | errors 0; sideways 0; 106 state cells (42 marked "does not exist", each with its reason); 38 frames, each clean when loaded alone (Kannada too) |
| 20 | earlier pages: components-2c/2d, you, story, record, today | errors 0; sideways 0 |
| 21 | file size | every new file under 800 lines; no function reaches 45 lines; `ui.js` 1001 lines (it was over 800 before this phase) |

## The cards

| check | result |
|---|---|
| overflow | 0 on every card |
| headline at 1200 × 630 after the fit | a, q and brand 88 px; b and s 80; c (Marathi) 66; d (Urdu) 52; the tall shapes 123.2 (88 × 1.4) |
| smallest line | 44 px at 1200 = 11 px at a 300 px thumbnail; the tall shapes 61.6 = 17.1 px |
| contrast | least 8.37 dark, 6.85 light (`ink-2` on `ground`) |
| the long quote (qx) | does not fit whole at 40 px: replaced by card a, marked `data-fell-back` (R10) |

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

The build answers each: rows 4 to 6 (`Not now` in view or scrolling with the accept), row 1 (no target under 44),
row 11 (0 px), the cards' 11 px.

## Mutation checks (by the builder; both restored by the inverse replace, 0 MUT tokens left)

- M1: `fitBar`'s unpinning removed. At 320 × 640 with 200% text the bars pinned 247 px (over 128); restored, unpinned.
- M2: `.tbar .share-st` set to `static`. The failure line moved the `h1` 23.5 px (390), 34.4 px (390, Urdu) and 23.5
  px (320); restored, 0.

## Tokens added

`component.clip.transcript-max` 150 px (`--transcript-max`); `component.card.pad` 64, `.label` 44, `.head` 88,
`.head-min` 40, `.mark` 36 (px), `.tall` 1.4, `.ig-top` 250, `.ig-foot` 340 (px) (`--card-*`). Changed in
tokens.css: `.tbar { position: relative }`, `.tbar .share-st` absolute under the bar with its alert in `ink` at 600
(story, record and today now move 0 px). `ui.js`: the copy-failed span carries `data-open-string="T-046"`.

## Not measured

Medium widths are measured for overflow only (R16). Reduced motion and forced colours were not emulated (the tokens
cover motion; row 15). Real audio, real speech and a real payment are simulated on timers. The 4.94 pair on the wall
frames is not named. A real device: [`../pages/plus.md`](../pages/plus.md), [`../pages/account.md`](../pages/account.md)
and [`../pages/record.md`](../pages/record.md), "For the mobile app". Gallery, phase 4a.
