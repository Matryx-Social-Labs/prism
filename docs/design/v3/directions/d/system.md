# Direction D · Night edition with glass lenses — the system on one page

Task T-081-d · 2026-12-10 · fills in [`../README.md`](../README.md) §2 for the look chosen in
[`concepts/README.md`](concepts/README.md): the comp [`concepts/v2/4-night-glass.html`](concepts/v2/4-night-glass.html).
Every value below is a custom property in [`tokens.css`](tokens.css); every piece of markup is a function in
[`ui.js`](ui.js); every component, in every state, in dark and light and in Latin, Devanagari, Kannada and Urdu, is on
[`components.html`](components.html). Contrast is WCAG 2.x relative luminance: solid pairs computed from the tokens
(the sheet prints them), text over glass and over the photograph measured from pixels (`.context/t081d/shots2/contrast.mjs`:
hide the text, shoot what is behind it, take the worst pixel). Colour-blind distance is simulated (Machado 2009,
severity 1.0; OKLab ΔE × 100) by `.context/t081d/cvd-final.mjs`.

## 1. The idea, in the founder's terms

Prism is light. The page is black and the type is the light; the reader's eye goes to the words, the count and the
photograph, nothing else. A lens is a piece of coloured glass the reader holds up to the day: Markets, Cyber, and the
lenses that come. Nothing on screen draws a prism, a beam, a ray or a split; the name already says why there is
colour. The one glass object is the lens bar, floating at the foot of the phone and at the end of the desktop
masthead. Choosing a lens floods its segment with that glass's tint, and the lens's hue then appears only where that
lens has something to say: the count of a happening it reads, the words "Markets read", and the label and rule of its
brief. With Reader chosen the page is ink and photographs, and the bar's panes are the only colour.

## 2. What a hue means

**A hue is a lens and nothing else.** Each lens has one hue, one shape and its name, always together: Markets a
circle, Cyber a square, Health a diamond, Policy a triangle, the fifth and sixth lenses a hexagon and a wide bar (slots
`slot-5`, `slot-6`, for lenses the registry does not know yet). Reader is clear glass and ink. A hue reaches:

- the lens panes in the bar, the scope line and the "<Lens> read" marker;
- the **count figure** of a happening the chosen lens reads (and of its row), always with "<Lens> read" in words;
- the **label and the 2 px top rule** of that lens's brief.

Never prose, never a control, never a state, never language. Who reported it is a count and a sentence; the exact
words are the record voice and quotation marks; the story over days is a timeline; state is words.

## 3. Palette, dark and light, with measured contrast

Dark is the primary theme (a page opens dark); light is the second (`?theme=light`), taken from the comp's daylight
frame. Elevation is lightness: a surface nearer the reader is lighter in dark and whiter in light. Neutrals are warm
(hue about 60°), so the lens hues are the only cool or saturated colour on a screen.

| token | dark | light | role |
|---|---|---|---|
| `--ground` | `#0B0A09` | `#F3F2EF` | the page |
| `--raised` | `#171614` | `#FBFAF8` | a field |
| `--raised-2` | `#1E1C1A` | `#FFFFFF` | a sheet, a toast, a skeleton |
| `--ink` | `#EEEBE5` | `#161513` | headlines, figures, controls |
| `--ink-2` | `#ADA8A0` | `#56534D` | labels, the languages, secondary words |
| `--ink-3` | `#8F8B84` | `#67645E` | facts, whose headline, times |
| `--hair` | ink at 12% | ink at 12% | a hairline (decorative) |
| `--glass` | `rgb(24 22 20 / .72)` | `rgb(251 250 248 / .72)` | the bar, blurred 18 px, saturate 1.5 |
| `--glass-solid` | `#1E1C1A` | `#FFFFFF` | the bar where there is no blur |
| `--on-glass` / `-2` | `#EEEBE5` / `#CBC6BE` | `#161513` / `#4A4741` | the bar's chosen / resting names |

**The lenses.** Three values each per theme: the **hue** (the pane's fill at 38% dark / 20% light, the count, the
name, the rule; text-safe on the grounds), the **rim** (the pane's 1 px edge) and **on-** (the name on its own flood
in the bar). Dark hues alternate in lightness so neighbours part in grey; light hues sit at the text-safe floor.

| lens | dark hue / rim / on | light hue / rim / on |
|---|---|---|
| health | `#FFC7DA` / `#FFE2EB` / `#FFE2EB` | `#BA2B71` / `#D63D85` / `#95225A` |
| policy | `#DF8A3B` / `#F3BB8E` / `#F3BB8E` | `#6F3B00` / `#914F01` / `#6F3B00` |
| markets | `#67D98C` / `#B4F3C8` / `#B4F3C8` | `#007A19` / `#00921C` / `#005F13` |
| slot-5 | `#36EDF7` / `#9DF9FF` / `#9DF9FF` | `#00565A` / `#006F75` / `#00565A` |
| slot-6 | `#389EE3` / `#8FC9F6` / `#8FC9F6` | `#016BA4` / `#0181C6` / `#015683` |
| cyber | `#C7B1FA` / `#E0D4FF` / `#E0D4FF` | `#7444B8` / `#7D4DBE` / `#643A9E` |

Markets and Cyber dark and light are the comp's; Health, Policy and the two slots are generated in OKLCH at the
same chroma band, on hue angles spread round the wheel. On a P3 screen the dark Markets and Cyber rims go a step
more vivid (rims only, never text).

**Solid pairs (computed from the tokens; ratio on ground / raised / raised-2)**

| pair | dark | light |
|---|---|---|
| ink | 16.63 / 15.20 / 14.28 | 16.30 / 17.49 / 18.25 |
| ink-2 | 8.37 / 7.65 / 7.19 | 6.85 / 7.35 / 7.66 |
| ink-3 | 5.83 / 5.33 / 5.01 | 5.27 / 5.65 / 5.90 |
| on-glass-2 on glass-solid | 10.00 | 9.26 |
| health hue | 13.60 / 12.43 | 5.11 / 5.48 |
| policy hue | 7.38 / 6.75 | 8.15 / 8.75 |
| markets hue | 11.19 / 10.23 | 4.94 / 5.30 |
| slot-5 hue | 13.77 / 12.58 | 7.57 / 8.12 |
| slot-6 hue | 6.75 / 6.17 | 5.15 / 5.53 |
| cyber hue | 10.45 / 9.56 | 5.75 / 6.17 |
| rims on ground (non-text, ≥ 3) | 11.17 to 16.42 | 3.66 (markets) to 5.65 |
| lens name on its flood, over white (light, computed) | | 6.16 to 6.98 |

**Measured over glass and over the photograph (worst pixel, dark / light)**

| text | dark | light |
|---|---|---|
| a resting lens name on the bar, over rows | 10.64 | 8.56 |
| the chosen name on its flood, over rows (Reader / Markets / Cyber) | 8.30 / 9.64 / 8.90 | 11.74 / 5.84 / 5.82 |
| the bar over the photograph, desktop: resting / chosen | 10.64 / 9.64 | 8.52 / 5.85 |
| "1 of 6" over the dissolving photograph, phone | 7.97 | 5.37 |
| the photograph's credit, phone / desktop | 6.61 / 8.32 | 5.39 / 6.49 |
| the headline where the photograph dissolves | 15.95 | 15.32 |
| the scope line, desktop masthead (under a lens) | 8.37 | 6.85 |

**Worst measured:** dark, solid 5.01 (ink-3 on raised-2); over glass 8.30; over the photograph 6.61. Light, solid
4.94 (the Markets hue on the ground, used for the count and names: 4.5 holds); over glass 5.82 (the chosen Cyber name
on its flood); over the photograph 5.37. Every text pair passes AA. Two fixes came from measuring: the light chosen
names were the hue itself on a hue flood (4.07 Markets, 4.72 Cyber) and now take the darker `--on-lens-*` step; the
desktop photo credit sat on the photograph (2.6) and now sits where the photograph has dissolved into the ground.

## 3b. Colour-blind check of the lens hues

Closest pair (ΔE × 100; about 10 is "clearly different"):

| | dark: the four named | dark: all six | light: the four named | light: all six |
|---|---|---|---|---|
| none | 12.0 (health / cyber) | 12.0 | 17.7 (health / cyber) | 12.6 (slot-5 / slot-6) |
| protan | 10.0 (health / cyber) | 5.8 (health / slot-5) | 12.3 (health / cyber) | 4.0 (health / slot-5) |
| deutan | 10.2 (policy / markets) | 6.6 (slot-5 / cyber) | 8.7 (policy / markets) | 4.3 (slot-6 / cyber) |
| tritan | 10.0 (health / cyber) | 8.9 (markets / slot-5) | 11.7 (markets / cyber) | 3.7 (markets / slot-6) |
| grey (ΔL) | **0.6 (markets / cyber)** | 0.6 | **0.0 (markets / cyber)** | 0.0 |

The two lenses that exist today, Markets and Cyber, are far apart under every deficiency (12.9 to 32.9) but share a
lightness in both themes, so in pure grey they are one colour. That is held, not fixed: hue is never the only signal.
Every lens is also its **shape** (circle against square, in the bar, the scope, the marker and the brief's label) and
its **name**, printed beside every pane; and the page carries one lens hue at a time (the chosen one), so two hues
never have to be told apart in content. The slots are weaker (3.7 to 6.6) and get the same two carriers. Raising
the grey distance would mean moving Markets or Cyber away from the comp; open if the founder wants it.

## 4. Type

Three voices, kept: **Newsreader** and the per-script **Noto Serif** for the record (headlines, the count, quotes,
the brief), **Anek** for everything read or tapped, **Geist Mono** for provenance only (times, [n], k of n's digits).
Urdu is **Noto Nastaliq Urdu** in both the record and the text voice. A file loads only when its script is drawn.

| role | phone | desktop | weight / leading | class |
|---|---|---|---|---|
| the count (hero) | 120 (184 with no photograph) | 176 | Newsreader 300, opsz 72, −0.045em / 0.8 | `.fig-n` |
| a happening's headline | 35 (38 with no photograph) | 58 | Newsreader 500, −0.014em / 1.08 | `.head` |
| … in an Indian script · in Urdu | 27 · 25 | 44 · 40 | 500 / 1.42 (1.35) · 400 / 2 (1.9) | |
| a quote | 21 | 24 | Newsreader italic 400 / 1.36, the opening mark hung −0.38em | `.qt blockquote` |
| the brief | 18 | 18 | Newsreader 400 / 1.55 | `.bt` |
| a row's headline | 19 | 19 | Newsreader 500 / 1.26 | `.row-h` |
| a row's count | 34 | 34 | Newsreader 300 / 0.9 | `.ri-n` |
| the count's sentence | 15 | 17 | Anek 400 / 1.3 | `.fig-t` |
| body · a lens name in the bar | 16 · 15 | 16 · 15 | Anek 400 · 500 (600 chosen) | `.body`, `.lk` |
| languages | 14 | 15 | Anek 400 / 1.8; Urdu never under 16 | `.langs` |
| facts, labels, whose headline | 13 | 13 | Anek 400 · 600 | `.facts`, `.label`, `.whose` |
| provenance | 12 (11 floor) | 12 | Geist Mono 500, tabular | `.mono`, `.fig` |

Per script: Indian scripts set every Anek line at 1.6; Urdu at 1.9, 400 at every role (Nastaliq's joins break above
it), and never under 16 px, figures in an Urdu line included. Italic is for Latin quotes only; a quote in another
script is upright.

## 5. Space and shape

Space: **4 · 8 · 12 · 16 · 20 · 28 · 40 · 48 · 72**. Gutter 20 on a phone, 72 on desktop. Column 680, rail 264,
detail pane 400, the cover's text column 620. Every target 44 × 44 or more (measured: the smallest is 44).

Shape: records square (2 px), a toast 12, a sheet 16 (top corners on a phone), controls and the bar's segments
capsules (22–28). Lines: a 2 px ink rule heads a section; a 2 px lens rule heads that lens's brief; a 1 px hairline
separates rows and reports. No card, no fill behind a row, no shadow except the bar's own drop under the glass.

## 6. Material: one glass object

- **The lens bar is the only glass.** One row, a capsule, Reader then each lens in the API's order
  (`/api/v1/lenses`), each segment 104 px or wider. On a phone it floats at the foot (sticky, so it never covers the
  last thing on the page); from 1024 it docks at the end of the masthead, over the cover photograph. One blurred
  surface per screen (the other copy is `display: none`).
- **What must be behind it:** content (rows, a photograph). Over flat black, glass is grey mud, which is why it
  floats over the page instead of sitting in a band of its own.
- **The panes inside it** are flat cut pieces of coloured glass in the lens's shape, 22 px: the hue at 38% (dark) /
  20% (light), a 1 px rim in the brighter rim colour, one soft diagonal highlight. No sphere, no specular, no glow.
  Reader's pane is clear.
- **Fallbacks, in order:** solid by default (`--glass-solid`); glass only under `@supports (backdrop-filter)`;
  solid again under `prefers-reduced-transparency: reduce`; under `prefers-contrast: more` the ground with an ink
  rim and ink names. `.bar--solid` forces the solid form (the sheet shows both).
- Sheets, toasts and fields are solid surfaces, lighter than the ground. Never glass.

## 7. Motion

Transitions (not keyframes), so a second input retargets the first. Every duration is a token; under
`prefers-reduced-motion: reduce` every one is 0 and every change is instant.

| what | how (in animation-vocabulary's terms) | duration · easing | token |
|---|---|---|---|
| the seat under the chosen segment | translate, a continuity transition (the same seat moves; its tint changes as it goes) | 300 ms · `cubic-bezier(.32,.72,0,1)` | `--t-seat`, `--ease-drawer` |
| the chosen name and the seat's tint | colour tween | 240 ms · ease | `--t-tint` |
| a press on a segment, a button, a chip | press feedback, scale .97 | 120 ms · `cubic-bezier(.23,1,.32,1)` | `--t-press`, `--press-scale` |
| the scope line (the day → "Markets reads 1 of 6") | crossfade of words in one place | 260 ms · ease-out | `--t-scope` |
| the count re-inks in the lens hue | colour tween | 420 ms · ease-out | `--t-ink` |
| "Markets read" appears | fade in | 300 ms · ease-out | `--t-lread` |
| the brief's new reading | origin-aware reveal by a soft radial **mask** spreading from the chosen pane ("dye through water"), confined to the brief's own cell, so the layout never moves and no line is drawn | 560 ms · `cubic-bezier(.25,.6,.2,1)` | `--t-diffuse`, `--diffuse-edge` |
| a sheet | slide in from the foot | 320 ms · drawer | `--t-sheet` |
| a toast | fade and 12 px translate; leaves faster than it comes | 400 / 200 ms | `--t-toast-in`, `--t-toast-out` |
| the End | fade in | 160 ms | `--t-fade` |

A keyboard choice (arrows, or Enter on a segment) is instant: the bar is used often and a key wants an answer. Never a
scan line, never two headlines at once, nothing loops.

## 8. Lens behaviour

- **A reading mode for the day.** Choosing a lens sets it on the whole page and keeps it for the rest of the day's
  visit: in the address (`?lens=markets`, the kit's way of holding page state) and in session storage keyed by the
  edition's day (`prism.d.lens:2026-12-04`). A new day opens in Reader. Nothing reorders and nothing jumps: "k of n"
  stays true.
- **Marks only.** A happening the lens reads shows its count in the lens hue and "<Lens> read" in words; one it does
  not read stays in Reader form. On the record the brief shows that lens's reading; with none, it says "No Markets
  reading for this happening. The Reader brief:" and shows the Reader brief.
- **The scope is printed:** at rest the masthead says the day; under a lens it says "Markets reads 1 of 6", counted
  from the edition. A lens with nothing today says "No Cyber reading today".
- **Keyboard and direction:** the bar is a radio group; arrows move and choose in reading order (mirrored right to
  left), Home and End jump; one segment is in the tab order. The bar's order follows the page's direction; shapes are
  never mirrored.
- **Locked and busy:** a lens whose free readings are spent shows a lock beside its name and, chosen, its brief says
  what is missing and offers sign-in; a reading being written says so and shows the skeleton.

## 9. The cover with no photograph

Half the happenings have no photograph. Then there is no plate, no placeholder and no gradient: the text starts
36 px under the top, the headline goes to 38 px, and the count grows to 184 px into the space the photograph would
have taken. If a photograph fails to load, the cover turns into this form.

## 10. Kept, and new

**Kept:** the mark and its band (the only gradient), the wordmark readPrism.news, the name Prism, the three
typefaces. **New:** everything else: the warm black ground and its light second theme, the lens hues and panes, the
glass bar, the cover, the type scale, the motion.

## 11. What was tried and rejected

- **Round one: the beam** ([`concepts/1-beam.html`](concepts/1-beam.html), with
  [`2-spectrum.html`](concepts/2-spectrum.html) and [`3-threads.html`](concepts/3-threads.html)). A drawn prism
  splitting a happening into four coloured faces. The founder: the logo-like shapes and the splitting beam "look
  trash … robotic". Every drawn prism device went.
- **Round two:** three dark comps ([`concepts/v2/`](concepts/v2/), critique in
  [`concepts/v2/critique.md`](concepts/v2/critique.md)). Rejected from them: comp 1's lens-coloured **fog** and
  washes; comp 2's glossy **beads** and glowing pane; comp 3's **scan line**, its overprinted half-swapped headlines
  and its green prose paragraph. Kept and combined into the hybrid this system builds: comp 3's ground, cover and
  single bar, comp 2's type manners and diffusion, lit panes from the advisor.

## 12. Open for the founder

1. **Policy's triangle** is the mark's own shape. Keep it for Policy, or give Policy another shape?
2. **"<Lens> read" on edition items, and a lens as a sticky mode for the day,** are changes to spec 01 (it has
   neither). The base builds both; the spec needs his yes.
3. **The amount of colour at rest:** in Reader the bar's panes are the only colour. More, or right?
4. **The chosen lens as a drop of glass** (his fifth note) is being built separately and goes in at the seam: the
   pane is drawn by `UI.lensMark` in `ui.js`, the chosen segment by the "SEAM (chosen state)" block in `tokens.css`.
5. Markets and Cyber share a lightness (§3b). Accept, with shape and name carrying them, or move one?

## 13. Tokens and functions

All tokens are in [`tokens.css`](tokens.css): grounds and ink, the lens triplets and their short forms on any
`[data-lens]` (`--lh` hue, `--lr` rim, `--lo` on its flood), glass, type sizes `--fs-*`, weights `--w-*`, space `--s-*`,
radii `--r-*`, the pane sizes, motion `--t-*` and `--ease-*`. The screens' list of functions, classes and data
attributes is in `.context/t081d/base-for-screens.md`.

## Skills run and what each changed

Round two (this rebuild):

- **design-palette-construction:** checked the palette's five categories and recorded why two are absent: no
  primary or semantic hues, because a hue is a lens and errors are words with `role=alert`; three roles per lens
  (hue, rim, on-flood) instead of a ten-step scale, because nothing else is used. Neutrals warm, as the skill says to
  match the ground. It changed one thing: the light "on a flood" names became their own darker step rather than the
  hue reused.
- **design-color-harmony:** named the scheme: one hue per lens spread round the wheel (356°, 60°, 152°, 201°, 243°,
  298°) at one chroma band, on warm neutrals; the 10% budget holds because the page carries one lens hue at a time
  and the bar's panes are 22 px. Hues never share a boundary (the glass sits between segments), so no vibration.
  No value changed.
- **design-color-accessibility:** ran the grey test it asks for, which found Markets and Cyber at one lightness
  (§3b). Recorded, with shape and name as the redundant carriers, and checked in the code that no lens hue appears
  without its pane shape and its name.
- **design-contrast-ratio:** measured every state over glass and the photograph, not just the swatches; that found the
  light chosen names (4.07 → 5.84) and the desktop photo credit (2.6 → 6.5), both fixed. Non-text 3:1 checked for the
  rims (light Markets rim 3.66 is the lowest).
- **ecc:liquid-glass-design:** one glass container for all segments (the panes are not glass of their own, as a
  `GlassEffectContainer` holds its children); glass only on the interactive element; tested in dark, light and the
  solid form; contrast on glass measured. It also names the native target for the app: the chosen segment is what
  `glassEffectID` morphs on iOS 26.
- **animation-vocabulary:** gave each motion its name in §7 (continuity transition, crossfade, origin-aware mask
  reveal, press feedback); the brief is named a mask reveal, not a crossfade. It flagged one cost: the brief's mask
  animates a registered custom property, which repaints (not composited); held by its 560 ms length and confinement
  to one block.
- **design-consultation** was not run in this rebuild (it set the product context in round one; the look was chosen
  by the round-two critique and the orchestrator).

Round one, kept where still true:

- **design-consultation** (gstack, round one): set the product context and the memorable thing. Its outcome, the
  four faces, is discarded; the product context stands.
- **design-palette-construction, design-color-harmony, design-color-accessibility, design-contrast-ratio** (round
  one): their outputs were the four-face palette, **discarded** with it.
- **design-html, design-taste-frontend, mobile-app-ui-design** (screens, round one): the checks they set stand for
  the reskin: one `h1` a page, no sideways scroll from 320 to 1440, targets 44 px or more, Next as the filled control
  at the foot, the End as a real ending. Their notes about bands and faces are discarded.
