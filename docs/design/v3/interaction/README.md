# Interaction states: the controls family (T-082-i, units 1 and 2a)

Unit 1 drew three comps (A, B, C) of the same controls, the same composition and the same real copy, with a critic's measured report, and picked C. Unit 2a (D-39) replaces that pick with a synthesis, D; see "D — the synthesis" below. Open `index.html` (one link, phone and desktop). The comps are in `comps/`; the inventory of what the specs lack is `states.md`.

## The three directions

**A — D as it is, with full feedback.** Glass stays on the lens bar alone; every other control is solid ink on the near-black ground. Each control answers in one vocabulary: an ink flood that grows in, a small give on press, a 2 px ring, a marker that travels, busy as a one-shot fill that completes on done.

**B — the lens bar's material carried to the controls.** Glass wherever a control floats over content (phone navigation, toast, a cluster over a photograph, the desktop masthead), solid on flat ground. Every chosen or current state is the lens bar's drop travelling to the choice. It overrides DESIGN.md's "glass forbidden elsewhere" for this comp only.

**C — one family through the seat, glass only where something floats.** The family is made one by the lens bar's construction, not by blur: rim, top light and a lit clear seat that moves like the drop, at control scale, with no hue. One blurred band on the phone; fields, sheets, toast and masthead stay solid with the rim. Busy and done are drawn in the seat.

## The critic's measurements (Chromium, headless; phone 390×844 touch, desktop 1440×900 mouse)

| | A | B | C |
|---|---|---|---|
| Slowest first answer (ms; phone 1×, phone 6× CPU, desktop) | 38 (lens bar, desktop) | 48 (lens bar, desktop) | 61 (lens bar, desktop) |
| Missing answer | none | masthead destination, 1440: no pressed frame | masthead destination, 1440: no pressed frame |
| Contrast failures (non-text, under 3:1) | chosen-lens drop edge, light, done: 2.27 (390), 2.93 (1440) | drop edge, light: 2.63, 2.53; in travel, dark: 2.25 (390), 1.98 (1440); Follow edge over the photo cluster, dark 1440: 2.95 pressed | none; drop edge in light 4.64 (390), 4.11 (1440), but the rim reads as a uniform stroke |
| Text contrast | none under 4.5 (lowest 5.33) | none under 4.5 (glass worst 6.10) | none under 4.5 (lowest 5.93; chip pressed at 1× DPR measured 3.35 light, 3.72 dark) |
| Live blur layers, 390 | 1 (18 px) | 3 (18, 12, 12 px); 4 with the toast | 1 (12 px) |
| Live blur layers, 1440 | 1 | 2 steady (masthead 12 px, photo cluster 12 px), 3 with the Follow panel or the toast | 0 |
| Software draw cost vs solid (proxy) | 2.4× | 4.4× | 3.0× |
| Reduced motion | 0 running animations | 0 | 0 (full motion animates `width`/`height` on the seat) |
| Urdu | weight 400; one 1.20 leading | weight above 400 on 3 elements; headline leading 1.35 (rule 2.2) | weight 500 on Menu and a count; controls leading 1.3; seat sits over "Off" in an LTR switch on an Urdu page; header paragraph not bidi-isolated |
| Hindi | no text under 14 px | none under 14 px | none under 14 px |
| Console | 0 errors | 1 (favicon 404) | 0 |

Every action answered within 100 ms in all three (slowest 61 ms). All three are safe against query-parameter injection and honour `prefers-reduced-transparency`.

## Ranking

1. **C**: it is the only comp whose chosen drop holds 3:1 in light, spends one blur on the phone and none on the desktop, and shows the family through construction. Its faults are local.
2. **B**: the strongest "one family" read, but 3–4 blur layers against a budget of 1, glass shown over a gradient stand-in, glass on the toast and masthead against the Material rules, and a light drop edge under 3:1.
3. **A**: the cleanest system and the cheapest glass, but flat ink controls under one glass bar repeat the "only the lens bar is new" picture D-33 objected to.

## The choice in unit 1: C is the base (replaced by D, below)

An independent advisor's reason: the weak-device gate turns blur off on many cheap phones, and only C's seat still holds the family when everything is solid.

- **From A:** the floating glass lens bar at 1440 (C docks it solid in the masthead); the D-24 drop rim, hottest at the lower right; the masthead press tone; Urdu at weight 400 and leading 1.9.
- **From B:** only the coarse weak-device gate (deviceMemory ≤ 4, cores ≤ 4, Save-Data).
- **Stay solid:** toast, sheets, masthead.
- **Rejected from the critic's hybrid:** three glass tiers (with one blur layer, lean equals full, so two tiers suffice); glass over a photograph, even later (a second glass surface, and only a stand-in photograph exists); the frame probe and an on-page blur readout now (build work the founder cannot click).

Fixes to C before the founder sees it, in order:

1. Masthead destinations get a pressed frame at 1440.
2. The seat moves by translate and scale, never width or height.
3. The lens drop's rim is hottest at the lower right; its weakest arc is at least 3:1 in light.
4. The lens bar floats as glass at 1440.
5. The switch seat is placed with `:dir(rtl)`; Urdu weight 400.
6. `aria-busy` on Follow while busy.

C revision (2026-12-20, after the advisor): `comps/c.html` is now "C — unit 1's pick", with the six fixes above. Measured
after the revision: masthead destinations show a pressed frame at 1440 within about 63 ms (text on it 5.40 dark,
5.32 light, scale 0.97); the seat animates `transform` and `opacity` only; the drop rim is hottest at the lower
right, its weakest arc 3.15–3.33 in light and 3.55 in dark; one blur layer at 1440 (the floating lens bar), 0 in
solid; Urdu has no element above weight 400 and no leading under 1.9; Follow carries `aria-busy` while busy; a
device with 4 cores or fewer starts solid. Left for unit 2: the chip press text at 1x pixel density, and a lit
"Following" seat that contradicts `components/follow-control.md` ("no fill"), which unit 2 settles in the spec. Also for unit 2: between 1024 and 1255 px wide the floating band can sit over the
side column's own controls part-way down the scroll (the page's end padding and "focus is never under the bar"
must hold at every width). The weak-device gate goes solid only on Save-Data, or when `deviceMemory` ≤ 4 and
cores ≤ 4 together (Safari reports no `deviceMemory` and 4 or 8 cores, so an iPhone opens with glass).

The moving marker technique (one measured element that travels to the current item and follows keyboard focus)
was studied from https://21st.dev/@themeocean/components/floating-glassmorphic-navbar-with-morphing-pill-indicator
and rebuilt here in plain CSS and JavaScript; no code from it is in this folder.

Notes:

- The `glass` query parameter takes different values per comp: A `on` or `off`, B `full`, `lean` or `solid`, C `on` or `solid` (each comp's `ALLOW` list; anything else is ignored).
- The comps load Google Fonts, as every direction-D page does; unit 2's prototype self-hosts them or keeps the link by decision.
- The 21st.dev page URL above stays: the design-lane rule (TOOLS.md §0 rule 5) requires naming the page a rebuilt technique came from, and no code from it is here.

Unit 1's question for the founder (answered by D-39, below): "With the glass band switched on, then off, do these controls read as one family with the lens bar, or do you want glass itself on more surfaces, as in B?"

## D — the synthesis (unit 2a, 2026-12-20)

Open `comps/d.html`; `index.html` lists it first and shows C and D side by side. D is the pick; C was unit 1's.

### Why

The founder (D-39), on unit 1's three comps, asked for more glass surfaces as in B, the best of all three adapted, and a well-informed advisor's call on performance and appearance (decision D-39 has the words). "Glass on one band only" (C's rule) stopped being the rule. A Fable advisor decided per surface, with B's two faults to be solved, not accepted.

The rule of D: glass goes on every surface that floats over content that moves or lies behind it. A control in the reading flow on flat ground is never glass; it carries the lit seat (glass drawn, not sampled, 0 blur layers). A surface that can pass 25% of the viewport is glass only at its lip. Solid is the default CSS; glass is added on top. The advisor counts 14 surface kinds: 7 glass (lens bar, five destinations, desktop masthead, sheet, dialog, toast, menu; under 1024 the lens bar and the destinations share the one band plate) and 7 solid with the lit seat (chips, buttons, Follow, tabs, text field, switch, story rows). The table below merges rows that share a treatment. Tabs are not drawn in `d.html`: v3 has none, and the subject chips do that job. C had 1 glass surface, B had 6.

### Per surface (advisor)

| Surface | Glass or solid | Live layers full / lean | Static form |
|---|---|---|---|
| Band (under 1024): lens bar row + five destinations | Glass, one plate (13.2% of the phone) | 1 / 1 | Opaque `--glass-solid` plate with rim, top light, sheen, drop shadow |
| Lens bar | No surface of its own: in the band; from 1024 a well in the masthead | 0 | The band's or masthead's |
| Five destinations | No surface of their own: in the band or masthead; ink seat on the current one | 0 | Same seat on the static plate |
| Masthead | Under 1024: none, not sticky. From 1024: sticky glass (7.1% strip) | 1 / 1 (from 1024) | `--ground` fill and a bottom hairline |
| Sheet (under 1024) | Glass lip (top 64 px, 7.6%), opaque body | 1 / 1 | Opaque lip |
| Dialog (1024 and up) | Same two layers, centred, lip 2.6% | 1 / 1 | As the sheet |
| Toast | Glass, whole (5.3%) | 1 / 0 | Static form, same pill |
| Menu / anchored panel (600 and up) | Glass, whole | 1 / 0 | Static form |
| Chips, buttons, Follow, tabs (not drawn), switch | Solid with the lit seat | 0 | Unchanged |
| Text field | Solid `--raised`, opaque even inside glass | 0 | Unchanged |
| Story rows | No surface; underline on hover, 6% tone on press | 0 | Unchanged |

### Blur budget and tier gate

One radius, 12 px, never animated. Live layers: under 1024 at most 2 (full), 1 (lean); from 1024 at most 3 (full), 1 (lean). Live blurred area at most 25% of the viewport at any moment; no single live surface above 15%. When a surface would break the cap, priority is: modal lip, then band or masthead, then popover, then toast; the loser is drawn in its static form from its first frame. The static form is always opaque (a fill below alpha 1 with no blur shows sharp text behind it).

Tier is `data-glass="full|lean|solid"` on `<html>`, set by an inline script before first paint:

```js
const ua = navigator.userAgent, apple = /\b(iPhone|iPad|iPod|Macintosh)\b/.test(ua);
const mem = navigator.deviceMemory ?? (/Android/.test(ua) ? 4 : 8);
const weak = !apple && (navigator.connection?.saveData === true || mem <= 4);
tier = allowlisted(?glass) || stored('prism.glass') || (weak ? 'lean' : 'full');
```

Cores are out of the rule: with AND (the comps) it misses 4 GB, 8-core budget Android phones; with OR it would put every iPhone (4 cores reported) on solid. Apple devices are exempt (iPadOS reports "Macintosh", so Macs too). In the product build a frame probe steps down one tier if the median frame in the first second of scrolling is above 24 ms (not on Apple); `d.html` simulates this with the Full, Lean and Solid chips. Reader settings sit above every tier: reduced transparency makes every surface static (0 layers); more contrast gives `--ground` plus a 1 px `--ink` border, 0 layers; forced colours gives `Canvas` plus a 1 px `CanvasText` outline, 0 layers.

### B's two faults

- (a) Blur cost on a cheap Android phone: a 4 GB / 8-core Android now opens in lean (1 live layer, C's measured state); full itself is 1 steady layer on the phone, not 3 (one band plate, 12 px not 18, the tall sheet blurs 7.6% instead of up to 86%); the probe steps a wrong guess down.
- (b) Chosen-lens edge under 3:1 in light: rim stops were mixed with `transparent`, so their colour followed the backdrop and the drop faded in travel. Now every stop is an opaque mix of the hue and the surface's own solid colour, with luminance limits on glass (light theme every stop at most 0.19, dark theme at least 0.26), and a seat that marks a state is never below opacity 1.

### The critic's measurements (Chromium headless, own harness, real screenshot pixels)

- Worst text contrast: 4.98 (chosen lens name in hue, light, full tier, black backdrop, 1440), across 1,448 cells; 0 below 4.5.
- Weakest rim arc of 12 (30° each): dark 3.44 (Cyber, in travel, white backdrop, 1440); light 3.48 (Markets, busy or in travel, black backdrop, 1440, DPR 3). 414 cells, all at least 3.0.
- Slowest answer at 4× CPU throttle: 58 ms (the 52-cell run peaked at 59 ms, menu row hover); 0 over 100 ms.
- Frames at 4× throttle, 390 scroll with the band up: p50 16.7, p95 16.8 ms, 0 frames over 33 ms. Draw proxy (`--disable-gpu`, 6× CPU): full 1.72 / 1.82 ms p50 / p95, lean 1.73, solid 0.58.
- Blur layers per scene match the advisor's table in all 39 scenes: phone reading 1 (13.2%); toast up 2 (full) or 1 (lean); sheet open 1 (7.6%); desktop reading 1 (7.1%); desktop popover plus toast 3 (15.6%); dialog open 1 (2.6%); 0 under reduced transparency, more contrast and forced colours.
- 0 console errors across about 400 page loads. Verdict before the fix round: fix first, 3 blocking, 5 should, 6 nice; 33 of 40 on the heuristics.
- On the phone at rest D is pixel for pixel C's band. The extra glass shows when a sheet, the menu or a toast is open, or at 1440.

### Fix round

Fixed: B1 the Urdu and Hindi sheet title clipping ("کس نے رپورٹ کیا" read as "لس نے…"); B2 lens bar hover and press (it changed 0.34 and 0.9 of 255); B3 forced-colours outlines for chips, outlined buttons, fields and the switch track; S1 hover on an On switch; S2 hover on a chosen or current item; S3 the "✓ Read" reflow at 390; S4 the two outlined buttons' ink. The light sheet lip is more transparent at its top (0.6 white, opaque at its foot). Four NICE items were also taken: N1 the band's bottom-row focus ring, N2 the panel's corner radius, N5 the Menu button's open state, N6 the report rows' build cost. The numbers above are the critic's, from before the fix round; the designer re-checked each fixed item and the blur counts (unchanged in every scene) in headless Chromium.

Review round (code review, ponytail review, unslop audit): Unfollow still works after the row is filtered away; `?glass=` is written only after the reader picks a tier, so a copied link never pins one; the sheet and the panel keep separate openers, so no trigger stays "expanded"; the readout is debounced; the two daily-edition switches have unique ids and stay in sync; the error line drops its diamond marker (the Health lens's shape); the dialog's shadow fades with its content; Follow's accessible name is localized; the seat's easing fallback no longer overshoots; transitions use the page's easing token; the switch's On and Off are 13 px (`--fs-1`).

Left open:

- S5: draw cost sits at the advisor's bar, not under it (full 1.72, lean 1.73 against at most 1.7). No code change; it is a device test.
- The real-device test of lean: on a real budget Android phone, lean's median frame while scrolling under the band must be at most 24 ms. If not, the default for `mem <= 4` becomes `solid` and nothing else in D changes.
- Two NICE items stay open: N3 (the chip's 1 px hairline antialiases at DPR 1; the advisor specifies a hairline) and N4 (Nastaliq sits high in a chip; needs a look in a real browser).

### Open questions

- Does the founder, seeing D on his phone at rest, judge it "C again"? Show D with the note that sheets, menu, toast and desktop width carry the extra glass.
- Glass over a lead photograph is not in D (no real photograph can ship in the public repo; it would be a publisher's picture; glass that scrolls re-blurs every frame). Rule for the photo unit: from 600 only, static glass from a pre-blurred copy, judged over a real photograph.
- Unit 2 still owes the tokens (`primitive.blur.glass` 18 to 12), DESIGN.md's material section (it forbids glass elsewhere) and the component specs.

## Not measured

- No real low-end Android or iPhone yet. Blur cost comes from a software-rendering proxy (compositor draw time with the GPU off), and CPU throttling does not slow a GPU.
- The toast pausing on hover or focus, 200% text zoom with the compact lens bar, and Kannada.
- Chip press text at 1× DPR needs a look on a 1× screen.

## Unit 2b — the write-back on D

Written back, in one pass from D:

- **Tokens:** the seat, rim, press, flood, busy and glass-tier tokens (`design/tokens.v3.json` and
  `../directions/d/tokens.css`); decisions 116–130 in [`../components/README.md`](../components/README.md).
- **DESIGN.md:** the Material and Motion sections now describe D (seven glass surfaces, the tier gate and caps, the six
  states, arrive and leave).
- **native.md:** the app's notes for the seat, the tiers and the frame probe.
- **`prototype.html`** (with `prototype.css`, `prototype.js`, `prototype-rows.js`, `prototype-table.js`,
  `prototype-checks.js`): every element row of `states.md` (44) with every state it draws, live and pinned, on D's tokens.
  Parameters: `theme` (dark, light), `glass` (full, lean, solid), `under` (rows, black, white), `script` (en, hi, ur,
  kn), `motion` (reduce) and `pin=<id>:<state>`, which draws that state statically on the element's control. Anything
  else in the address is ignored. It prints seven self-checks, each one PASS or FAIL line on the page and in the
  console: (a) every `states.md` element has a block and its heading; (b) every pin has a block, a target and a
  painter; (c) the tier gate on spoofed devices; (d) `backdrop-filter` only on the glass surfaces; (e) live blur within
  the caps for the tier and width; (f) `?motion=reduce` restates tokens.css's reduced-motion values exactly; (g) every
  token the control × state table names resolves. Its token table is drawn from the same structure.

Open:

- S5 on a real phone at ₹8–10k: draw cost sat at the advisor's bar (1.72 and 1.73 against at most 1.7) on a proxy.
- The frame probe's threshold (median frame over 24 ms in the first second of scrolling) on a device.
- Unit 2c: the States tables of the 31 component specs (every M and W cell in `states.md`).

## Unit 2c — the States tables of the 32 component specs

Every spec's States table now says what the prototype draws: tokens, motion, reduced-motion and forced-colours forms,
a `?pin=` link per drawn state, and a reason for each state not drawn. `states.md` is regenerated from the prototype's
table with an `id` column. The prototype changed where it disagreed with a spec: a copied link confirms in place, the
Following press answers under reduced motion and forced colours, the copy matches the specs, the audio clip's Try
again is its own button, and the drop highlight is one rule in `d/tokens.css`.

Check: `node docs/design/v3/interaction/specs-check.mjs` (every table row against the prototype's table by id, every
pin, every reason). Its self-test is `node docs/design/v3/interaction/specs-check.selftest.mjs`. Both run in
`npm run check:tokens` in CI.

Rulings a reader of the specs needs:

- R1: a copied link confirms in place, never in a toast. R2: tabs' done prints the panel. R3: every press is answered,
  also under reduced motion. R4: prototype strings with no spec copy are marked "prototype copy, no spec string yet".
- R6: where spec and prototype differ, DESIGN.md decides; if it is silent, the prototype wins. R7: a selected search
  row takes `--flood-hover` (measured), and DESIGN.md changed to say so.
- S1–S2: the coverage count's hover pill and the chosen chip, tab and link's seat body are named. S3: the compact lens
  bar's resting look is stated as drawn. S4: DESIGN.md's tabs and icon-only rows are "drawn only to settle states
  (decision 130)". S5–S6: the "Link copied" row is centred; a copy is done, not selected.
- A1–A3: Following's press has a forced-colours answer; navigation, toast, search, share-card and follow-control state
  their forced-colours form; the toast has a solid reduced-transparency fallback.

Reviews run on the unit (the unit's review files): critic 0 blocking, 6 should-fix, all fixed; code review 0 high, 2
medium, fixed; ponytail review 3 fixed; accessibility 0 high, 2 medium, fixed; 21st check 0 errors, 0 warnings;
unslop 0 high or medium.

Open: language-picker's loading row and Saving… placement, and the sheet's skeleton tone, stay as Open items in their
specs.
