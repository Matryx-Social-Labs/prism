# Direction D · Night edition with glass lenses — the system on one page

Task T-081-d · 2026-12-10 · fills in [`../README.md`](../README.md) §2 for the look chosen in
[`concepts/README.md`](concepts/README.md): the comp [`concepts/v2/4-night-glass.html`](concepts/v2/4-night-glass.html).
Every value below is a custom property in [`tokens.css`](tokens.css); every piece of markup is a function in
[`ui.js`](ui.js); every component, in every state, in dark and light and in Latin, Devanagari, Kannada and Urdu, is on
[`components.html`](components.html). Contrast is WCAG 2.x relative luminance: solid pairs computed from the tokens
(the sheet prints them), text over glass and over the photograph measured from pixels (a working script, not in the repository:
hide the text, shoot what is behind it, take the worst pixel). Colour-blind distance is simulated (Machado 2009,
severity 1.0; OKLab ΔE × 100) by a working script, not in the repository.

## 1. The idea, in the founder's terms

Prism is light. The page is black and the type is the light; the reader's eye goes to the words, the count and the
photograph, nothing else. A lens is a piece of coloured glass the reader holds up to the day: Markets, Cyber, and the
lenses that come. Nothing on screen draws a prism, a beam, a ray or a split; the name already says why there is
colour. The one glass object is the lens bar, floating at the foot of the phone and at the end of the desktop
masthead. Choosing a lens sends a drop of clear glass along the bar to settle over it, its rim lit in that lens's hue,
and the lens's hue then appears only where that
lens has something to say: the count of a happening it reads, the words "Markets reading", and the label and rule of its
brief. With Reader chosen the page is ink and photographs, and the bar's panes are the only colour.

## 2. What a hue means

**A hue is a lens and nothing else.** Each lens has one hue, one shape and its name, always together: Markets a
circle, Cyber a square, Health a diamond, Policy a hexagon (founder), the fifth and sixth lenses a portrait and a landscape
rectangle (slots `slot-5`, `slot-6`, for lenses the registry does not know yet; ui.js SHAPE). Reader is clear glass and ink. A hue reaches:

- the lens panes in the bar, the scope line and the "<Lens> reading" marker;
- the **count figure** of a happening the chosen lens reads (and of its row), always with "<Lens> reading" in words;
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
name, the rule; text-safe on the grounds), the **rim** (the pane's 1 px edge, and the drop's hot rim) and **on-** (the
chosen name under the drop in the bar). Dark hues alternate in lightness so neighbours part in grey; light hues sit at the text-safe floor.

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

**Measured over glass and over the photograph (worst pixel, dark / light)**

| text | dark | light |
|---|---|---|
| a resting lens name on the bar, over rows | 10.64 | 8.56 |
| the chosen name over the drop, on the ground, every shape (Reader … slot-6) | 8.48 (slot-6) to 12.87 | 6.70 (health) to 15.88 |
| the chosen name over the drop, the bar on the ground (Markets) | 11.36 | 6.74 |
| the chosen name over the drop, over the photograph: glass / solid (Markets) | 7.54 / 10.13 | 5.17 / 7.16 |
| the bar over the photograph, desktop: resting / chosen (before the drop) | 10.64 / 9.64 | 8.52 / 5.85 |
| "1 of 6" over the dissolving photograph, phone | 7.97 | 5.37 |
| the photograph's credit, phone / desktop (Today's cover and sequence, the record) | 6.68 / 8.37 | 5.39 / 6.85 |
| the headline where the photograph dissolves | 15.95 | 15.32 |
| the scope line, desktop masthead (under a lens) | 8.37 | 6.85 |

**Worst measured:** dark, solid 5.01 (ink-3 on raised-2); the chosen name over the drop 7.54 (over the photograph,
glass); the photograph's credit 6.68. Light, solid 4.94 (the Markets hue on the ground, used for the count and names: 4.5
holds); the chosen name over the drop 5.17 (Markets, over the photograph, glass); the credit 5.39 (Today's cover, phone,
where the photograph dissolves). Every text pair passes AA. The credit figures are the worst pixel under the credit with
the text hidden, re-measured in the fix round (2026-12-10, a working script not in the repository, every Today view and the record
at 390 and 1440, dark and light, 32 page loads). That run flagged one item, and it is the method, not the page: the
desktop record's 176 px Markets figure read 1.48 because a 176 px Newsreader text box is 440 px tall and takes in the
green "Markets reading" mark below the glyphs; the earlier table printed 6.61 / 5.39 for the phone
and 8.32 / 6.49 for a desktop credit that has since moved. The drop figures are the worst pixel behind the name with the name hidden (2026-12-10,
the lens bar's working shoot script in its contrast mode, the sheet's drop section). The light names keep the base's darker
`--on-lens-*` step, not the study's hue-coloured ones (the study measured 4.70 for Markets on its own caustic in
daylight). Two fixes came from measuring: the light chosen
names were the hue itself on a hue flood (4.07 Markets, 4.72 Cyber) and now take the darker `--on-lens-*` step; the
desktop photo credit sat on the photograph (2.6); it now sits on the ground beside "1 of 6" on Today's cover and under
the photograph's band on the record.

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

**One scale, twelve steps, no size outside it in any file:** `--fs-1` 13 · `--fs-2` 15 · `--fs-3` 16 · `--fs-4` 19 ·
`--fs-5` 23 · `--fs-6` 28 · `--fs-7` 35 · `--fs-8` 44 · `--fs-9` 58 · `--fs-hero` 120 · `--fs-hero-d` 176 ·
`--fs-hero-bare` 184 (px). The role names the screens use (`--fs-meta`, `--fs-ui`, `--fs-head` and the rest) are aliases
onto these steps, listed in `tokens.css`.

| role | phone | desktop | weight / leading | class |
|---|---|---|---|---|
| the count (hero) | 120 (184 with no photograph) | 176 | Newsreader 300, opsz 72, −0.045em / 0.8 | `.fig-n` |
| a happening's headline | 35 (35 with no photograph) | 58 | Newsreader 500, −0.014em / 1.08 | `.head` |
| … in an Indian script · in Urdu | 28 · 28 | 44 · 44 | 500 / 1.42 · 400 / 2 | |
| a quote | 23 | 23 | Newsreader italic 400 / 1.36, the opening mark hung −0.38em; another script upright at 19 | `.qt blockquote` |
| the brief · a row's headline | 19 · 19 | 19 · 19 | Newsreader 400 / 1.55 · 500 / 1.26 (16 in another script) | `.bt`, `.row-h` |
| a row's count, and its unit "outlets" | 35 · 13 | 35 · 13 | Newsreader 300 / 0.9 · Anek 400 | `.ri-n`, `.ri-u` |
| the count's sentence · a lens name in the bar · controls | 15 | 15 | Anek 400 (600 a button, 600 the chosen lens) | `.fig-t`, `.lk`, `.btn` |
| body | 16 | 16 | Anek 400 / 1.65 | `.body` |
| languages | 15 | 15 | Anek 400 / 1.8 | `.langs` |
| facts, labels, whose headline | 13 | 13 | Anek 400 · 600 | `.facts`, `.label`, `.whose` |
| provenance | 13 | 13 | Geist Mono 500, tabular | `.mono`, `.fig` |

**Script floors:** an Indian script is never under 14 px: on any element in Devanagari, Kannada, Tamil, Telugu,
Bengali-Assamese, Gujarati, Gurmukhi, Malayalam or Odia the 13 px steps (`--fs-1` and its aliases) are re-declared to
15, and every Anek line sets at 1.6. **Urdu is never under 16 px:** in Urdu the 13 and 15 px steps (`--fs-1`, `--fs-2`
and their aliases) are 16, at 400 for every role (Nastaliq's joins break above it) and 1.9 leading; a time's weekday
falls to the Urdu face (`--f-mono-ur`), never letter by letter in mono. A run in another script inside a line (a
language's name, a quote's source) keeps its own floor (`max(1em, 15 px)`, `max(1em, 16 px)`). Measured in the fix
round on every page, every view, hi, kn and ur, at 390: no text under its script's floor (`textUnderScriptMin` 0).
Italic is for Latin quotes only.

## 5. Space and shape

Space: **4 · 8 · 12 · 16 · 20 · 28 · 40 · 48 · 72**. Gutter 20 on a phone, 72 on desktop. Column 680, rail 264,
detail pane 400, the cover's text column 620. Every target 44 × 44 or more, on the pages and on the component sheet
(measured in the fix round at 390 and 1440: 0 under 44, the sheet's 800 controls included). A link that is a row's
headline, a timeline entry's or a report's has a 44 px hit area from padding that a negative margin takes back, so the
row's spacing is unchanged. A pressed button shrinks 3% only while it is held; the sheet shows the pressed colour.

Shape: records square (2 px), a toast 12, a sheet 16 (top corners on a phone), controls and the bar's segments
capsules (22–28). Lines: a 2 px ink rule heads a section; a 2 px lens rule heads that lens's brief; a 1 px hairline
separates rows and reports. No card, no fill behind a row, no shadow except the bar's own under the glass and the
drop's contact line on the bar.

## 6. Material: one glass object

- **The lens bar is the only glass.** One row, a capsule, Reader then each lens in the API's order
  (`/api/v1/lenses`), each segment 112 × 46 or wider (80 under 375 px wide, so three lenses fit at 320), inside a
  5 px glass rim (58 px tall). On a phone it floats at the foot (sticky, so it never covers the last thing on the page),
  at most the screen less 12 px a side; on a screen under 480 px high it is not pinned at all and sits at the foot of
  the page. From 1024 it docks at the end of the masthead, over the cover photograph, at most 404 px wide
  (`--bar-max-d`): a longer set scrolls inside the glass, and the five destinations never wrap (measured with six
  lenses at 1024, 1280, 1440 and 1920, left to right and right to left: one row, no sideways scroll; under 1280 the
  scope line takes two lines beside them). One blurred surface per screen (the other copy is `display: none`). Six
  lenses at 390: the row scrolls inside the glass (the segments keep 112 px and their names), a 20 px fade at an edge
  that hides more, and choosing a lens scrolls it toward the centre.
- **What must be behind it:** content (rows, a photograph). Over flat black, glass is grey mud, which is why it
  floats over the page instead of sitting in a band of its own.
- **The panes inside it** are flat cut pieces of coloured glass in the lens's shape, 22 px: the hue at 38% (dark) /
  20% (light), a 1 px rim in the brighter rim colour (85% at rest), one soft diagonal highlight. No sphere, no
  specular, no glow on a pane. Reader's pane is clear.
- **The chosen lens is a drop** (construction C of [`concepts/v2/5-lens-drop.html`](concepts/v2/5-lens-drop.html)):
  one `.seat`, the size of the segment, clear glass lying on the bar and lit from the top left in every theme and
  direction. Layer by layer (the "SEAM (chosen state)" block in `tokens.css`):
  1. **Body:** `--seat-base` (white 3% dark, clear light) under `radial-gradient(46% 70% at 80% 92%)` of the rim
     colour at 16% fading out by 72%: the glass under it, faintly lit at the far end.
  2. **Flank:** `inset 5px 6px 9px -5px var(--seat-shade)` (black 42% dark; warm `rgb(40 34 28 / .09)` light).
  3. **Caustic:** `inset -3px -4px 5px -3px`, the rim colour at 75%.
  4. **Rim:** a 1.25 px ring (`::after`, mask-composite exclude) painted with a conic gradient: hue 18% at 0°, 50% at
     70°, the full rim tone at 118° (the lower-right cap), 70% at 160°, then 26%, 10% and 18% back round the lit side.
     Never a uniform stroke.
  5. **Contact and cast:** `0 0 0 .6px var(--seat-contact)` (black 60% dark; ink 30% light), `0 4px 6px -4px` hue 45%
     (the light landing below it), `0 0 2px` hue 22% (the only bloom).
  6. **Specular:** `::before`, a 6 × 2 px ellipse 15 px in and 7 px down, rotated −16°, at 70%, white falling to 40%
     then clear. It stays top left right to left: the light does not mirror.
  Under it the pane magnifies 12% and its fill rises 12 points, rim full. Reader's drop is clear: its rim is ink and
  its pane stays clear. The hue and rim reach the drop as two registered colours (`--seat-h`, `--seat-r`), so they can
  tween.
- **Fallbacks, in order:** solid by default (`--glass-solid`); glass only under `@supports (backdrop-filter)`;
  solid again under `prefers-reduced-transparency: reduce` (the drop is unchanged in both: it is drawn, not sampled);
  under `prefers-contrast: more` the ground with an ink rim and ink names, and a 1.5 px ink ring inside the chosen
  segment so the choice never rests on hue (the drop stays as drawn); under `forced-colors` the bar is Canvas with a
  CanvasText rim, no drop is drawn, panes are CanvasText outlines and the chosen segment is Highlight with
  HighlightText, as a native radio. `.bar--solid` forces the solid form (the sheet shows both).
- Sheets, toasts and fields are solid surfaces, lighter than the ground. Never glass.

## 7. Motion

Transitions (not keyframes), so a second input retargets the first. Every duration is a token; under
`prefers-reduced-motion: reduce` every one is 0 and every change is instant.

| what | how (in animation-vocabulary's terms) | duration · easing | token |
|---|---|---|---|
| the drop travels to the chosen lens | `translate`, a continuity transition on a critically damped spring (k 420, c 36, mass 1) written as CSS `linear()`, no overshoot; a second tap retargets it from where it is | 346 ms · `linear(…)` (fallback 380 ms `cubic-bezier(.3,1.1,.4,1)`) | `--t-seat`, `--ease-seat` |
| the drop stretches as it goes | WAAPI on `scale`, from its scale now: 1 + s by 30% (height 1 / (1 + s), volume kept), 1 − .18 s by 68%, then rest; s = .10 + .06 a segment travelled, at most .26 | 346 ms | `--t-seat` (ui.js `stretch`) |
| its hue and rim arrive | colour tween of `--seat-h`/`--seat-r`, from 30% of the travel | 200 ms · ease-out | `--t-hue` |
| the chosen name lights | colour and weight (Anek is variable), from 35% of the travel | 200 ms · ease-out | `--t-hue` |
| the pane under it magnifies 12% | scale on a spring (k 760, c 36): 5.5% overshoot, from 35% of the travel | 408 ms · `linear(…)` (fallback 300 ms) | `--t-magnify`, `--ease-magnify` |
| a press on the chosen segment | the drop squashes to scale(1.04, .90) and springs back on release (the magnify spring) | 90 ms · `cubic-bezier(.23,1,.32,1)` | `--t-squash` |
| a press on another segment | its pane to scale .9 | 90 ms | `--t-squash` |
| a press on a button, a chip | press feedback, scale .97 | 120 ms · `cubic-bezier(.23,1,.32,1)` | `--t-press`, `--press-scale` |
| a press on a link, a destination, a row | the buttons' tone over the target (a row's whole area), on the press | instant | — |
| the scope line (the day → "Markets reads 1 of 6") | crossfade of words in one place | 260 ms · ease-out | `--t-scope` |
| the count re-inks in the lens hue | colour tween | 420 ms · ease-out | `--t-ink` |
| "Markets reading" appears | fade in | 300 ms · ease-out | `--t-lread` |
| the brief's new reading | origin-aware reveal by a soft radial **mask** spreading from the chosen pane ("dye through water"), confined to the brief's own cell, so the layout never moves and no line is drawn | 560 ms · `cubic-bezier(.25,.6,.2,1)` | `--t-diffuse`, `--diffuse-edge` |
| a sheet | slide in from the foot | 320 ms · drawer | `--t-sheet` |
| a toast | fade and 12 px translate; leaves faster than it comes | 400 / 200 ms | `--t-toast-in`, `--t-toast-out` |
| a step in the sequence | the next happening slides in 28 px from the side it comes from and fades up; a key steps instantly | 240 ms · ease-out | `--t-step` |
| the End | fade in | 160 ms | `--t-fade` |

A keyboard choice (arrows, Home, End, or Enter on a segment) is instant, with no stretch: the bar is used often and a
key wants an answer. Never a scan line, never two headlines at once, nothing loops (the drop has no shimmer).
**Unproven: the drop's cost on a real mid-range Android — a phone test.** The study measured 3 long frames for ten choices in
SwiftShader at 6× CPU throttle (the hue tween repaints the drop for 200 ms; the travel and stretch are composited); the
cheaper form, if a phone needs it, crossfades two pre-painted rim layers by opacity.

## 8. Lens behaviour

- **A reading mode for the day.** Choosing a lens sets it on the whole page and keeps it for the rest of the day's
  visit: in the address (`?lens=markets`, the kit's way of holding page state) and in session storage keyed by the
  edition's day (`prism.d.lens:2026-12-04`). A new day opens in Reader. Nothing reorders and nothing jumps: "k of n"
  stays true.
- **Marks only.** A happening the lens reads shows its count in the lens hue and "<Lens> reading" in words; one it does
  not read stays in Reader form. On the record the brief shows that lens's reading; with none, it says "No Markets
  reading for this happening. The Reader brief:" and shows the Reader brief.
- **The scope is printed, only where a day's list is on screen** (Today's cover and End, search): at rest the
  masthead says the day; under a lens it says "Markets reads 1 of 6", counted from the edition. A lens with nothing
  today says "No Cyber reading today". On a record and in the sequence the masthead carries the wordmark and Menu, and
  the page says "Markets reading" by the count, or "No Markets reading for this happening" in the brief.
- **Keyboard and direction:** the bar is a radio group; arrows move and choose in reading order (mirrored right to
  left), Home and End jump; one segment is in the tab order. The bar's order follows the page's direction; shapes are
  never mirrored.
- **Locked and busy:** a lens whose free readings are spent shows a lock beside its name and, chosen, its brief says
  what is missing and offers sign-in; a reading being written says so and shows the skeleton.

## 9. The cover with no photograph

Half the happenings have no photograph. Then there is no plate, no placeholder and no gradient: the text starts
36 px under the top, the headline keeps its 35 px, and the count grows to 184 px into the space the photograph would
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
2. **"<Lens> reading" on edition items, and a lens as a sticky mode for the day,** are changes to spec 01 (it has
   neither). The base builds both; the spec needs his yes.
3. **The amount of colour at rest:** in Reader the bar's panes are the only colour. More, or right?
4. **The chosen lens as a drop of glass** (his fifth note): construction C is in the base (§6, §7). Open: how it
   feels on his phone (the cost above).
5. Markets and Cyber share a lightness (§3b). Accept, with shape and name carrying them, or move one?

## 13. Tokens and functions

All tokens are in [`tokens.css`](tokens.css): grounds and ink, the lens triplets and their short forms on any
`[data-lens]` (`--lh` hue, `--lr` rim, `--lo` the chosen name), glass, the drop's light `--seat-*`, type sizes `--fs-*`, weights `--w-*`, space `--s-*`,
radii `--r-*`, the pane sizes, motion `--t-*` and `--ease-*`. Every piece of markup is a function on `UI` in
[`ui.js`](ui.js):

- **Frame:** `page` (the shell: masthead, the two bars, the menu), `mast`, `wordmark` (one link whose name is the
  address; "read", "Prism" and ".news" are drawn from its attributes), `dests` and `menu` (the five destinations: in
  the masthead on Today, and behind **Menu** on a record, the sequence and the End), `tbar`, `back` (keeps theme,
  language and lens), `keep` (the page's own parameters, for any address), `footLine`, `footer`.
- **The day and a lens:** `scope` (the day, or "Markets reads k of n"; Today, the End and search only), `scopeK`,
  `lensSet`, `lensMark`, `lensBar`, `lensNow`, `lensRead`, `readsOf`, `slotOf`, `setLens`.
- **A happening:** `cover`, `credit` (the "Photograph: outlet" line, the outlet isolated), `headline`,
  `whose`, `count` (the figure and its sentence as one image with one label), `langs`, `quote`, `said`,
  `progress`, `row` (the figure, "outlets" under it, the headline, whose, one line of facts), `reportRow`, `reports`,
  `outlets`, `brief`, `readingsOf`, `node`, `figures`, `seqFoot`, `endBlock`, `oneSource`, `readMark`.
- **Sections and controls:** `section`, `sectionHead`, `sectionsOf`, `strip`, `moreLink` (a quiet link with its
  arrow), `button`, `follow`, `chips`, `subjects`, `field`, `panel`, `whoBody`, `toast`.
- **States:** `state`, `loading`, `empty`, `error`, `test`.
- **Plumbing:** `util`, `dt`, `mark`, `quietDays`, `fitChips`, `fit`, `wire`, `faces`, `done`.

A page file adds one entry point: `UI.today` (ui-today.js), `UI.record` (ui-record.js), `UI.components`
(ui-sheet.js); story and search add theirs. The chips filter rows, or `[data-group]` blocks where a page has them.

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
- **design-consultation** was not run in this rebuild. Its round-one output (the four faces) was discarded with round
  one; what replaced it is the round-two comps (`concepts/v2/`), their critique ([`concepts/v2/critique.md`](concepts/v2/critique.md))
  and the orchestrator's choice of comp 4 with glass lenses. Only its product context stands.
- **design-html** was not run in this rebuild. Its round-one screens were discarded with round one; the round-two pages
  were written directly on the base (`ui.js`, `tokens.css`, one script and one sheet a page) from the chosen comp
  [`concepts/v2/4-night-glass.html`](concepts/v2/4-night-glass.html) and the droplet study
  [`concepts/v2/5-lens-drop.html`](concepts/v2/5-lens-drop.html), and checked by the skills under the two reskins below.

Round one, kept where still true:

- **design-consultation** (gstack, round one): set the product context and the memorable thing. Its outcome, the
  four faces, is discarded; the product context stands.
- **design-palette-construction, design-color-harmony, design-color-accessibility, design-contrast-ratio** (round
  one): their outputs were the four-face palette, **discarded** with it.
- **design-html, design-taste-frontend, mobile-app-ui-design** (screens, round one): the checks they set stand for
  the reskin: one `h1` a page, no sideways scroll from 320 to 1440, targets 44 px or more, Next as the filled control
  at the foot, the End as a real ending. Their notes about bands and faces are discarded.

### Reskin: a running story and search results (story.html, search.html)

- **impeccable** (critique and craft floor): no eyebrow, hero-metric template, coloured side stripe, decorative glass
  or mono costume on either page (the subject line over the story name is spec 06 content, not an eyebrow). Browser
  surfaces themed: the search caret in ink, the rail's and the pane's scrollbars thin and quiet.
- **design-taste-frontend** (audit only, product UI so its landing rules were not applied): no dash used as
  decoration, one middle dot a line at most, the timeline's nodes carry state (one source or many), not decoration.
  Nothing changed.
- **emil-design-eng**: the figures' press transition moved to their rest state so release eases back; every hover
  gated to `(hover: hover) and (pointer: fine)` so a tap leaves no stuck underline; the search pane's fade (160 ms)
  is dropped on first paint and when a result is chosen from the keyboard.
- **mobile-app-ui-design**: values outweigh labels on both pages (the figures over their words, the count before
  each report). Its "never a blank search" pattern is overruled by ruling 7; instead the empty field takes focus so
  the phone's keyboard is already up.

### Reskin: Today and a record (today.html, record.html)

- **impeccable** (critique, single context, and craft floor; the detector found only `#000` in the photo masks,
  which are alpha and carry no colour): the End's dateline sat over its heading as an eyebrow, so it went; the
  edition's date now leads the End's facts line and the page's `h1` stays the hidden edition head, as on the cover.
- **design-taste-frontend** (audit; product UI, so its landing rules were not applied): rows carried three facts
  ("k of n" added to ui.js's two), against README's two at most and its one-dot rule; the position came out of the
  rows (the cover's "1 of 6", the bar and the foot print it). No visible dash in either page's own strings.
- **emil-design-eng**: the sequence's slide is 240 ms ease-out instead of 320 ms drawer (an entrance, under the
  300 ms ceiling); an arrow key steps instantly, since a repeated keyboard action should not animate; a quick flick
  (over 0.11 px/ms) steps as well as a 60 px swipe.
- **mobile-app-ui-design**: Next and End sit at the foot in the thumb zone and the End is designed as the ending
  (peak-end). Tap targets measured at 390 on all five views; the story's name was 27 px tall and is now 44 px.

### Fix round (review.md, qa.md and the orchestrator's rulings; base, Today and the record)

- **ponytail** was the only skill loaded. What it changed: overrides the screens had written were folded into the
  base once rather than patched per page (the 44 px row hit area, the scope wrapping, `.state.to-edge` right to left,
  the Urdu mono face, the chips' group filter, the photograph in a detail pane, the field's placeholder, the sequence
  foot), and the type tokens became twelve steps with the old role names kept as aliases, not renamed.
- No other skill was run in this round. Every figure it changed was measured with the repo's own scripts
  (`docs/design/v3/audit-data/measure.js`, `a11y.js`) and the QA harness described in [`qa.md`](qa.md); the counts are in
  [`scores.md`](scores.md).

### Final fixes (the final review's short list)

- **apple-design** (touch targets, press feedback, the bar and the sheet): targets were already 44 px (QA measured
  them). It changed one thing: the back and Share controls, the five destinations, the story's figures and every row
  or entry whose stretched link opens it had no pressed state, so a tap showed only the browser's grey flash or
  nothing; they now take the buttons' tone on the press, at once, and the grey flash is off. The bar (one glass, a
  solid form under reduced transparency and more contrast) and the sheet (in and out along the same path from the
  foot, a scrim behind) already did what it asks; nothing else changed.
- **improve-animations** (audit only; it writes plans, never code, and no plan was needed): the drop's travel is a
  transition on a critically damped `linear()` spring, so a second tap retargets from where it is (346 ms, no
  overshoot); the brief's reveal animates a registered `--r` with WAAPI and a new choice cancels the running one; the
  step is a 240 ms ease-out entrance that a key skips; the sheet is a 320 ms drawer curve with `@starting-style`, the
  same path out. All under reduced motion are 0 ms. Nothing plainly wrong, so nothing changed.
- **break-ui** (recommended options): QA already ran it with worst-case data through the data boundary (`?stress=1`
  and patched headlines; see [`qa.md`](qa.md), its method list and findings, which went to the fix round). Re-run on today's
  changes (a headline alone takes its own direction, the five scroll in their row, the record's position above its
  headline) in en, hi, kn and ur, 320 to 1920, normal and stress: one new break. With the cover now in the page's
  direction, an Urdu page with a three-digit count and no photograph at 320 put the 184 px figure 6 px past the left
  edge (in left to right it had hidden in the gutter). The bare figure is now `min(step, 52cqi)`: the step from about
  354 px up, 166 px below it. Held: Kannada's five in one row with the fade, the stress counts and "9+", one-source
  records, a long Urdu headline in an English page's Latest and rows.
