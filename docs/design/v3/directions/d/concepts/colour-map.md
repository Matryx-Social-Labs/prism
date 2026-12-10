# Direction D · What a hue means — the map, three options, one decision

T-081-d · 2026-12-10 · answers the founder: "the finance trader in the concept mockup has a colour red, but the
colour aspect we used before for a professional lens version of the brief being read, and it had a UX of its
own; now that makes no sense." Read for it: `PRODUCT.md`, `DESIGN.md` (Colour, Motion, the lens flip),
`docs/design/specs/01`–`06`, `../../00-audit.md` §3.2, §3.5 and ledger rows 5, 8, 13, 18, `../../README.md` (how
A–C treat a reading), `../../shared/data.js`, `web/src/lib/lenses.ts`, `components/story/LensBrief.tsx`,
`components/ChartRow.tsx` `lensMarkers`, `common/lenses.py`, and `design-refs/directions-d/colour-with-meaning.md`.

## 1. What the product does with lenses today

- **A lens is a way of reading one record for a profession.** `common/lenses.py` registers five: Reader (free,
  the default), Markets ("Finance / Trader") and Cyber ("Cybersecurity / GRC"), both served; Health and Policy
  drafted. The set grows: `web/src/lib/lenses.ts` renders any slug the API returns, and DESIGN.md reserves
  `--lens-slot-5…8`. A record carries `available_lenses`, `lens_briefs` and `lens_points` keyed by slug, so one
  record can hold several readings (the audit captured one with Reader, Cyber and Markets:
  `/story/5cbb9bd5-9077-4917-8a2b-0efd0f30ed86`).
- **Each lens has its own hue and its own shape** (DESIGN.md: Markets green circle, Cyber violet square, Health
  magenta diamond, Policy ochre triangle; Reader has no hue). PRODUCT.md still lists an older assignment
  ("reader amber, cyber cyan, markets violet"); DESIGN.md is the current one.
- **It has a UX of its own:** "Read it as", a segmented picker with each lens's dot and a lock once free readings
  are spent (`LensSwitch`); choosing one re-reads the brief with **the lens flip**, a scan line in the lens hue
  that re-inks the block, paced by its height, never a crossfade, layout never moves (`LensBrief`). A locked
  lens still flips and shows what is missing (`LensLocked`). On the feed, a row that earns a reading carries a
  lens dot and "Markets read" (`lensMarkers`, from tickers, a catalyst or a CVE).
- **PRODUCT.md calls the flip "the memorable thing and the brand"**, and says "colour only ever means a lens is
  speaking".
- **What the audit called clutter was not the lens hue.** It was five names for one feature (§3.5), a picker
  offering one choice, "Reader" (row 18: show it only when a second reading exists), the "Has a professional
  read" toggle on Today (row 13: remove), and the coverage bar whose colours no cold reader could name (§3.2,
  row 5). A–C answered with: A, text tabs and no hue; B, a tinted block; C, the lens's own hue and shape beside
  its name, with the flip kept.
- **The kit's data holds at most one reading per record.** `DATA.recordReading.readings` has one (`markets`,
  "Finance / Trader": `text`, `points`, `facts` {sector, tickers, catalyst, price_impact}); `DATA.record` and
  `DATA.recordKn` have `[]` (the API withholds lens text from anonymous readers); edition, chart and search
  items carry no lens field at all. A picker with two professional lenses cannot be drawn from the kit as it is.

**So D's red "a reading" broke three things:** every lens became the same red (Markets and Cyber can no longer
be told apart); red for a trader reads as loss or danger; and the flip, the brand's one motion, became a red
section that simply sits on the page.

## 2. The map: where the product really splits one thing into many

"Glance" = must a reader tell the values apart without reading? Carrier is the recommendation (option 1, §4).

| Dimension | Values | Grows? | Glance? | Carrier | Light/prism metaphor: honest verdict |
|---|---|---|---|---|---|
| **Lens / reading** | Reader + 2 served + 2 drafted, 8 slots | yes | yes: which reading is speaking; which items earn *my* reading | **Hue + shape + name.** Reader = ink (white light) | **Fits exactly.** White light is the record everyone reads; a lens refracts it into one colour. Refraction is the flip |
| Who reported it (count) | 1 … ~41 of 41 monitored | yes | yes, one vs many | The **count figure** (56 px), one **ink** block per outlet, `k of N` | Beam width or number of rays: **forced.** A drawn quantity beside its number is what failed cold (§3.2), and D already rules "more lines ≠ wider" |
| One source vs many; provisional | 2–3 states | no | yes | Words (`One source so far`) + ring (one) vs filled node (many) | A single thin ray for one source is apt, but only beside the words; never alone |
| Kind of outlet (national, international, Indian-language, wire) | 4 | no | no (audit removed the bar) | Words with counts, inside the record | None. A hue here was guessed as a party split |
| Languages / scripts | 13 read | yes | yes, by the script itself | **The script is its own carrier**, and the language's own name | Dispersion into languages: **forced**, and 13 hues are noise (Spectrum lost on this) |
| Speakers and exact quotes | 0 … 18+ speakers a record | yes | quote vs Prism's prose: yes; speaker vs speaker: by name | **Typography:** the record voice, quotation marks, speaker · role · outlet · time | Facets of the glass per speaker: **forced** past three facets; no |
| Reported vs direct speech | 2 | no | yes | Upright body text + the word `reported` (DESIGN 2026-09-28) | None |
| Story over days | 1 story; 1 … n developments | yes (n) | order, yes | **The line itself:** a time axis with ring / filled nodes, ink; spec 06's figures | Dispersion *along a line* is honest here only because a timeline already is a line; it needs no hue |
| Followed vs not | 2 | no | on Today's end and the rail | The word `Following` + the control's own state | None |
| Read vs unread | 2 | no | in the edition | Check + `Read`; progress segments ink vs hair | None |
| Moving vs quiet; freshness | continuous | — | yes | Words (spec 06 status lines) + the time in mono | Brightness for freshness: **forced** (and faded = stale was a v2 line form D dropped) |
| Not counted yet | 1 | no | yes | `—` + `Not counted yet` | "Shadow / absence" is right as a *rule* (no ray where no reading exists), wrong as a drawn shadow |
| Locked vs open reading | 2 | no | in the picker | Lock icon + words; the hue stays (a locked lens still refracts) | None |
| Subjects / sectors | 6 + sub-sectors | slowly | no | Words (one chip row) | Per-subject hues were cut with Spectrum; keep cut |
| Places / states | 36 | no | no | Words | None |
| Agreement between outlets | — | — | — | **Not shown.** Prism rates no outlet and measures no stance (D4, D-a) | Transparency/overlap would invent a measure. Never |
| Current destination / selection | 1 | no | yes | Ink 4 px bar (as built) | None |
| The mark's triangle as layout | — | — | — | The pivot of the split and of the picker, nowhere else | One use earns it; as a grid or frame it is decoration |
| Aperture / focus | — | — | — | — | Nothing in the product narrows or widens. **Forced; do not use** |

**What the map says:** only one dimension both splits one beam into named parts *and* needs telling apart at a
glance across screens: the lens. Who, words and story are always the same three sections, in a fixed order,
each with its name: a hue on them is a key a reader has to learn (the coverage bar's failure in new paint).
Everything else is a number, a word, a script or a line.

## 3. Three options for what hue means in D

### Option 1 — Hue belongs to the lens; the other faces are carried by prism devices in ink

- **Hue:** each lens its own hue and shape, always beside its name; Reader is ink, the white light. Nothing
  else on a reading surface has a hue (the mark's band stays the one gradient).
- **The lens UX:** the record's split *is* the picker. One ink line enters the prism; one ray leaves per
  reading the record has: `Reader` in ink, then each lens ray in its hue with its shape and name (`Read it as`
  stays as the label; one name everywhere, T-046). The picker appears only when a second reading exists (audit
  row 18). Choosing a ray is the **refraction**: the out-ray swings to the chosen lens (160 ms), then the brief
  re-inks top to bottom behind a scan line in that hue, paced by its height (the v2 flip, kept); layout never
  moves; reduced motion = instant swap. The re-read brief carries a 4 px edge in the lens hue, its points
  behind the lens shape, tickers and CVE ids in mono. Locked: the ray is still drawn and still refracts into
  `LensLocked` (what the reading covers, how to open it). Who, words and story do not change with the lens: the
  evidence is the same for everyone.
- **Today's first screen, first-time reader (Reader lens):** ink headlines, the count figures, the mark in the
  header. An item that earns a reading carries one line, `Also read as` + its lens mark and name in hue; a
  reader who chose a lens at onboarding sees *their* lens there first. On a day with no such item the cover is
  ink. That is the cost, stated: colour becomes rarer, and every instance of it is nameable.
- **Other dimensions:** as the map's carrier column (count figure and ink blocks; typography for quotes; the
  timeline line and nodes for the story; words for state).
- **Growing set:** hue + shape + name per lens; a record shows only its own readings (≤ 3 today); the picker
  always prints names. Cap hued lenses at six (`colour-with-meaning.md`: past about six, hues stop being
  tellable); a seventh lens takes ink and its shape until the set is revisited.
- **Colour-blind and AA:** fewer hues meet on one screen (Reader ink + at most two). Each lens: `-text` ≥ 4.5:1
  on ground and raised, the ray and edge ≥ 3:1, in both themes; any two lenses that can share a picker ≥ 10 ΔE
  under protan, deutan and tritan (rerun the colour check, a working script not in the repository). Removes two recorded risks: the light
  amber band at 2.02:1 and dark cyan vs red at ΔL 4.6.

### Option 2 — Hue is the face, and the reading face takes its lens's hue

- **Hue:** cyan, amber, violet stay for who, words, story; the fourth face has no fixed red but the hue of the
  lens speaking. **Lens UX:** a band per reading in its own hue opens the brief; the flip runs inside the
  section. **First screen:** as built (three face hues on every item) plus lens hues where earned.
- **Fails on count and collision:** 3 face hues + 4–8 lens hues = 7–11 hues, past the tellable limit; v2's
  Cyber violet collides with the story's violet; "a hue means one thing" no longer holds. Rejected.

### Option 3 — Hue is the face, red is removed; a lens is a refraction, not a colour

- **Hue:** cyan, amber, violet for who, words, story, as built; no fourth hue. **Lens UX:** an ink picker
  (`Read it as`, names + shapes), the refraction motion in ink; the reading is an ink-edged section.
- **First screen:** most colourful of the three (three hues on every item). **Growing set:** trivial (names).
  **CB/AA:** as measured in `system.md` §2b, minus red; the light amber band stays at 2.02:1.
- **Cheapest** (delete the reading tokens, recolour one section). **But** it answers the founder by taking the
  colour away from the lens, the thing he named, reverses PRODUCT.md's "colour only ever means a lens is
  speaking", and keeps an arbitrary key (cyan = who reported it) that the cold read has to learn.

## 4. Recommendation: Option 1, hue belongs to the lens

1. **It is what the founder asked for, and what the product already promised:** the lens had a hue, a shape
   and a UX; this keeps all three and rebuilds the UX inside D's split.
2. **It is the truest prism.** A prism turns white light into its colours; Prism turns the record everyone
   reads into readings for a profession. "Refraction is the one motion" now has a job: it is the lens flip.
3. **Who, words and story never needed hue.** They are always there, in one order, each named. Their colour was
   a legend to learn; the map gives each a carrier that explains itself (a figure, quotation marks, a line).
4. **It survives the growing set** with the slot system the code already has, and it puts fewer hues on any one
   screen, which is what every working example in `colour-with-meaning.md` does.

**The cost.** Rework: the palette, the face functions in `ui.js`, the sheet and `system.md` §1, §2, §2b, §5,
§9, §10, §12, §15 — about one pass of build step 4a; the layout (cover, sequence, record columns, navigation,
timeline) is untouched. The screens in flight (`today`, `record`, `story`, `search`) must stop colouring
who/words/story **now**, before more is drawn on it. And the advisor's "colour on the first screen" is met only
where a reading exists; the cold read must test whether ink plus the mark and the split still say "prism".

**Two founder questions it raises:** (a) spec 01 lists an edition item's lines and has no line for a reading,
and says `lens` does not appear on Today; `Also read as Markets` needs spec 01 amended (PRODUCT.md principle 4
already asks for it). (b) Policy's drafted triangle is the mark's own shape; give Policy another shape before it
ships. Markets green carries a faint "price up" sense; red carried "loss", which is worse.

## 5. The change list (option 1)

**`d/tokens.css`**
- `:root` and `[data-theme="dark"]`: delete `--who --who-text --on-who`, `--words…`, `--story…`, `--reading…`.
- Add per lens, light and dark: `--lens-markets --lens-markets-text --on-lens-markets`, the same for `cyber`,
  `health`, `policy`, `--lens-slot-5`, `--lens-slot-6`; `--lens-reader: var(--ink)`. Start from DESIGN.md's lens
  hues re-tuned in OKLCH to D's grounds; measure as §2 does.
- Rename `--split --split-step --split-ease` to `--refract*` and add `--flip` (the scan's pace per px, as
  `web/src/lib/motion.ts` `flipDuration`).
- Rules keyed `[data-face=…]` for colour become `[data-lens=…]`; who/words/story sections take a heading and a
  hairline, not a 4 px hued edge (a 4 px ink edge already means "the current one", §5).

**`d/ui.js`**
- `MARK` / `UI.faceMark` → `UI.lensMark(slug)`: circle, square, diamond, (Policy: new shape), Reader none. Faces
  lose their glyphs (the square and circle now belong to lenses).
- `UI.facesOf` → `UI.sectionsOf(it)` (who, words, story; ink) and new `UI.readingsOf(it)` (Reader first, then
  each reading: slug, name, short, locked).
- `UI.band` → ink section heading with its figure; `UI.strip` → the count facts in ink plus `Also read as` tags
  for readings only.
- `UI.fan` / `UI.split` → one ray per reading, not per face; drawn only when `readingsOf(it).length > 1`.
- New `UI.readAs(readings, current)` (the picker: rays with name, shape, lock; `role=tablist`, 44 px) and
  `UI.brief(reading)` replacing `UI.reading` (lens edge, points behind the lens shape, `readingNote` kept).
- `UI.outlets`: blocks in ink. `UI.face` → `UI.section`. `UI.beam`: pass readings to the split.

**`d/ui-sheet.js` and `d/components.html`**: `FACES` → `LENSES`; replace the "Four bands" and "Four faces"
specimens with Reader · Markets · Cyber, one locked; the absent case (Reader only: no picker); rewrite the note
at line 238; regenerate `components.html` shots at 390/1440, light/dark.

**`d/system.md`**: §1 and "What each hue means" (one hue per lens); §2 and §2b (measure the lens set; delete the
face table); §5 (a hued 4 px line = that lens speaking); §9 (a reading's picker, flip, locked, absent); §10
(refraction = the flip); §12 (add "no hue on who, words, story"); §15 (risk: a colourless cover).

**`d/concepts/README.md`**: amend "The concept chosen" (hue = lens), and point here. (The task file's decision
bullet lives in the programme's task file for T-081-d, outside this repository; the orchestrator amends it.)

**Screens in flight** (`today.html`, `record.html`, `story.html`, `search.html` and their `ui-*.js`): Today's
cover — the lead's split only when it has readings; record — the picker and brief open the split, desktop
columns stay but uncoloured; story — the violet face becomes the ink timeline; search — beams without face hues.

**Data**: the kit cannot draw two professional readings. Add `d/data-readings.js` (not `shared/`) from the API:
the audit's three-reading record `5cbb9bd5-…` via `/api/v1/events/{id}/brief?lens=cyber` and `?lens=markets`,
fetched as an anonymous session the way `recordReading` was, unedited, with the endpoint and time in a header.
