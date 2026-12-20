# Interaction states: the controls family (T-082-i, unit 1)

Three comps of the same controls, the same composition and the same real copy, a critic's measured report, and the choice. Open `index.html` (one link, phone and desktop). The comps are in `comps/`; the inventory of what the specs lack is `states.md`.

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

## The choice: C is the base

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

C revision (2026-12-20, after the advisor): `comps/c.html` is now "C — the pick", with the six fixes above. Measured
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

The question for the founder: "With the glass band switched on, then off, do these controls read as one family with the lens bar, or do you want glass itself on more surfaces, as in B?"

## Not measured

- No real low-end Android or iPhone yet. Blur cost comes from a software-rendering proxy (compositor draw time with the GPU off), and CPU throttling does not slow a GPU.
- The toast pausing on hover or focus, 200% text zoom with the compact lens bar, and Kannada.
- Chip press text at 1× DPR needs a look on a 1× screen.

## Next: unit 2

Tokens for the seat, rim and press; DESIGN.md motion and material sections; the States tables of the 31 component specs (every M and W cell in `states.md`); native (app) notes; and `prototype.html`.

## Unit 2a: the base the specs cite

Written back from comp C (decisions 116 to 121 in [`../components/README.md`](../components/README.md)):

- **Tokens**: the state and material tokens in `design/tokens.v3.json`, mirrored in `../directions/d/tokens.css` and
  generated into `packages/tokens` (the busy and hold durations, the hover and press floods, the seat's weakest rim
  arcs, its control rim, entry scale and busy fill; the blur at 12 px, decision 119).
- **DESIGN.md**: Material (the one glass surface is the band, where it sits at each width, the solid form and each
  reason for it, the weak-device gate, the seat as the family's construction; provisional, decision 120) and Motion
  (the six states, arrive and leave).
- **[`native.md`](native.md)**: how the app builds each state (Expo and React Native), glass on the band only, haptics
  per state, reduced motion, and what is measured on a device.
- **[`prototype.html`](prototype.html)**: the chosen family, every control in states.md in every state, as the
  reference T-041 builds from; it links `../directions/d/tokens.css` (decision 121).

Decisions: 116 Following wears the seat; 117 a pressed chip's words turn ink; 118 from 1024 the band sits at the foot
of the reading column; 119 one blur token; 120 glass is one band, provisional; 121 the prototype keeps the fonts link
and links the tokens.

**Unit 2b** writes the 31 component specs' States tables from the prototype and the tokens (no "not drawn", "phase
4a" or unaccepted "does not apply"), settles `follow-control.md` per decision 116, and fills every M and W cell of
`states.md`, recomputing its count table.
