# Direction D · The beam — the system on one page

Task T-081-d · 2026-12-10 · fills in [`../README.md`](../README.md) §2 in its order, for the concept chosen in
[`concepts/README.md`](concepts/README.md). Contrast is computed (WCAG 2.x relative luminance) and colour-blind
distance is simulated (Machado 2009, severity 1.0; distance in OKLab × 100), both by
`.context/t081d/verify.mjs` on 2026-12-10. Font sizes are from [`../font-facts.md`](../font-facts.md). The
component sheet is [`components.html`](components.html); every value below is a custom property in
[`tokens.css`](tokens.css) (§14).

## 1. In five lines

1. One beam in, four faces out. A happening is ink (the white light); what Prism knows about it splits into at
   most four faces, the four hues of the mark's band: **who reported it**, **the exact words**, **a reading**,
   **the story over days**.
2. A hue means one face and nothing else, anywhere in the product. Language is never a hue; controls are ink.
3. Hue lives in solid bands that carry their own name and number, 4 px edges and figures. Never a tinted card.
4. Three voices: Newsreader and the Noto Serifs for the record, Anek for everything read or tapped, Geist Mono
   for provenance. Hierarchy is size: the count is the biggest figure on a happening, 56 px.
5. One motion, the split: when a happening opens, the line enters the prism and each face prints out of it in
   order. Reduced motion: the faces are simply there.

**What each hue means, in one sentence each**
- **Cyan — who reported it:** the outlets, one block each, and the count of them.
- **Amber — the exact words:** quotes, verbatim, with who said them.
- **Red — a reading:** a professional reading of the happening; when there is none there is no red, and that
  absence is information.
- **Violet — the story over days:** the happenings before and after this one, and a story you follow.

## 2. Palette, light and dark, with computed contrast

Built in OKLCH on the mark's own hue angles (red 25°, amber 70°, cyan 215°, violet 293°, from
`web/src/lib/mark.ts` `SPECTRUM`), chroma capped at 0.16 so no band glows, lightness spread apart so the four
stay four in grey. Each face has three values per theme: the **band** (a solid fill that carries its own
words), **-text** (the hue as text, a 4 px edge or a figure; at least 4.5:1 on ground and raised) and **on-**
(the text on the band). Neutrals are near-achromatic, so the only colour on a screen is a face.

| token | light | dark | role |
|---|---|---|---|
| `--ground` | `#F8F8F6` | `#0E0E12` | the page |
| `--raised` | `#FFFFFF` | `#1A1A20` | a sheet, a field |
| `--ink` | `#111114` | `#F1F1EE` | the happening, every control |
| `--ink-2` | `#55555C` | `#A3A3AB` | facts, labels |
| `--edge` | `#76767D` | `#7A7A83` | a chip's outline, a disabled control |
| `--hair` | `#DCDCD7` | `#2E2E36` | a hairline, an unread progress segment |
| `--who` / `--who-text` / `--on-who` | `#0193AC` / `#006F82` / `#111114` | `#02AAC6` / `#03A3BE` / `#0E0E12` | cyan |
| `--words` / `--words-text` / `--on-words` | `#F29F22` / `#8D5800` / `#111114` | `#FFAE40` / `#CF8402` / `#0E0E12` | amber |
| `--reading` / `--reading-text` / `--on-reading` | `#9B2023` / `#B33937` / `#FFFFFF` | `#D95D57` / `#EC6D66` / `#0E0E12` | red |
| `--story` / `--story-text` / `--on-story` | `#3E177E` / `#6E51B9` / `#FFFFFF` | `#7155BD` / `#9D83F0` / `#FFFFFF` | violet |

**Text on ground (ground / raised)**

| pair | light | dark |
|---|---|---|
| ink | 17.73 / 18.85 | 17.02 / 15.30 |
| ink-2 | 6.95 / 7.39 | 7.69 / 6.91 |
| edge (non-text) | 4.24 / 4.51 | 4.53 / 4.07 |
| hair (decorative only) | 1.29 | 1.43 |
| ground on ink (the main button) | 17.73 | 17.02 |
| who-text | 5.49 / 5.84 | 6.41 / 5.76 |
| words-text | 5.60 / 5.95 | 6.38 / 5.74 |
| reading-text | 5.55 / 5.90 | 6.37 / 5.73 |
| story-text | 5.58 / 5.93 | 6.36 / 5.72 |

**Text on band, and the band against the page (ground / raised)**

| face | light: on-band text | light: band vs page | dark: on-band text | dark: band vs page |
|---|---|---|---|---|
| who | ink 5.18 | 3.42 / 3.64 | ground-ink 6.94 | 6.94 / 6.24 |
| words | ink 8.76 | **2.02 / 2.15** | ground-ink 10.44 | 10.44 / 9.39 |
| reading | white 8.00 | 7.52 / 8.00 | ground-ink 5.19 | 5.19 / 4.66 |
| story | white 12.89 | 12.13 / 12.89 | white 5.62 | 3.43 / 3.08 |

Worst text pair: **5.18** (ink on the light cyan band). Every text pair passes AA for small text; ink, ink-2
and the band texts with ink on them pass AAA. The one pair under 3:1 is the light amber band against the page
(2.02). It is allowed because the band's boundary is not what tells you anything: the band carries its name
and number in ink at 8.76 and its shape, so nothing is lost if its edge blurs into the ground. The focus ring is
ink on the ground, offset 2 px (17.73 / 17.02). A pressed band is an inset 3 px ring in its own on-colour.

## 2b. Colour-blind check

The four bands must stay four under each deficiency. Minimum distance between any two (OKLab ΔE × 100; about
10 is "clearly different"):

| | light: min pair | light: red / amber | dark: min pair | dark: red / amber |
|---|---|---|---|---|
| protan | 18.7 (story / reading) | 36.4 | 19.1 (who / reading) | 22.8 |
| deutan | 20.3 (who / reading) | 32.4 | 15.9 (who / reading) | 19.1 |
| tritan | 25.5 (story / reading); cyan / violet 31.5 | 29.7 | 17.1 (words / reading); cyan / violet 20.4 | 17.1 |
| grey (ΔL) | 11.8 (story / reading) | 31.5 | **4.6 (who / reading)** | 17.8 |

All four stay apart under every simulated deficiency, in both themes. The weak point is dark in pure grey:
cyan and red are 4.6 apart in lightness. Hue is never the only signal, so that holds: every face is also told
by **position** (one fixed order: who · words · reading · story), **name** (printed on every band and tag) and
**shape** (who a square, words two bars, reading a triangle, story a circle). Red and amber are told apart by
all four: hue, position (amber second, red third), name, and shape (two bars against a triangle).

## 3. Typefaces per script

| voice | Latin | Indian scripts | Urdu | licence |
|---|---|---|---|---|
| the record (headlines, quotes, the count figure) | Newsreader | Noto Serif Devanagari, Kannada, Tamil, Telugu, Bengali, Gujarati, Gurmukhi, Malayalam, Oriya | Noto Nastaliq Urdu | SIL OFL 1.1 |
| everything read or tapped | Anek Latin | Anek Devanagari, Kannada, Tamil, Telugu, Bangla, Gujarati, Gurmukhi, Malayalam, Odia | Noto Nastaliq Urdu | SIL OFL 1.1 |
| provenance (times, codes, k of n, figures in a sentence) | Geist Mono | (Latin digits) | (Latin digits) | SIL OFL 1.1 |

The mark, the wordmark (readPrism.news, "Prism" heavy), the name and these typefaces are kept. A file loads only
when its script is drawn. What a reader downloads (woff2, wght 400..700, from font-facts):

| reader | files | KB | + Geist Mono |
|---|---|---|---|
| Hindi | Newsreader 58.2 · Noto Serif Devanagari 127.3 · Anek Latin 44.9 · Anek Devanagari 257.3 | 487.6 | 510.7 |
| Kannada | Newsreader 58.2 · Noto Serif Kannada 121.8 · Anek Latin 44.9 · Anek Kannada 113.4 | 338.2 | 361.3 |
| Urdu | Newsreader 58.2 · Anek Latin 44.9 · Noto Nastaliq Urdu 239.2 | 342.3 | 365.4 |

## 4. The type scale and its per-script adjustments

Eight sizes, whole pixels: **12 · 14 · 16 · 18 · 22 · 28 · 36 · 56**. Weights 400, 500, 600.

| role | size | voice | line height |
|---|---|---|---|
| the count figure | 56 (36 small) | record, 500 | 1 |
| a happening's headline (desktop) | 36 | record, 600 | 1.15 |
| a happening's headline (phone), End | 28 | record, 600 | 1.15 |
| a compact beam's headline | 22 | record, 500 | 1.15 |
| a row's headline, a quote, a section label | 18 | record 500 / text 600 | 1.35 |
| body | 16 | text, 400 | 1.5 |
| facts, labels, band names | 14 | text, 400 / 600 | 1.5 |
| provenance (mono floor) | 12 | mono, 500 | 1 |

Per script: Indian scripts set headlines at 500 (not 600) and every line at 1.6. Urdu (Nastaliq) is 400 at every
role, because its joins break above it, and one step up below 16 (facts 16, body 18), set at 1.9. Figures in an
Urdu sentence are isolated Latin digits at 16.

## 5. Space, shape and the kinds of line

Space: **4 · 8 · 12 · 16 · 24 · 32 · 48 · 72**. Page gutter 16 on a phone. Reading column 680, rail 264, detail
pane 400. Targets 44 × 44; a band is 44 tall.

Shape: records and sheets are square; controls only are rounded, by 4 px. No shadow anywhere.

Two kinds of line, each with one meaning:
1. **The band line, solid 4 px: the counted one.** Its colour says what it marks: in ink it is *the current one*
   (the destination you are on, the selected chip, the current progress segment, the top of End); in a hue it is
   *that face* (a face's edge, a strip tag's underline, the story's timeline).
2. **The hairline, 1 px `--hair`: the next one.** Between rows, under the top bar, around a sheet.

No dashed, dotted or hatched line, and no gradient except the mark's own band.

## 6. A count, how widely, one source, moving or quiet

- **A count** is the biggest figure on a happening: `21 outlets  11 languages` at 56 in the record voice, the
  unit beside it at 14. A screen reader hears the count sentence once. Below it, in a compact beam, the face
  strip prints each face's figure with its name.
- **How widely** is the count, never the split. More faces does not mean wider coverage, and band widths say
  nothing (they are all full width). Inside "who reported it": one cyan block per outlet, then `21 of 41 outlets`
  printed.
- **One source**: one block, and the words `One source so far` behind a ring. On the timeline, a ring node is one
  source and a filled node is many.
- **Moving or quiet**: in words (spec 06's status lines), ink, behind the ring mark. No hue.
- **Not counted yet**: `—` and the words, never a 0.

## 7. What says "this can be tapped"

Five forms, each with one result: a **headline** (opens the happening; underlines on hover), a **band** with its
name (opens that face), **underlined text** (goes there), a **4 px rounded ink outline** (a control; filled ink is
the main action and nothing else), a **destination word** in the navigation. Chips are rounded `--edge` outlines;
the selected one is ink with the 4 px ink bar. Every target is 44 px tall or more (measured on the sheet; the one
exception is a link inside a sentence, which WCAG 2.5.8 allows).

## 8. Navigation at each width, for both kinds of page

- **Phone, an app page:** the wordmark, then the five destinations as words along the top (Today, Stories,
  Search, Following, You); the current one in ink with a 4 px ink bar under it. No tab bar, no Menu: nothing is
  hidden. The five fit one 390 px line in all four sheet languages (measured).
- **Phone, a record or story page:** the same top, then the way back as words with an arrow.
- **Inside the edition:** a progress rail (`1 … 6 · End`, k of n) at the top, and a foot pinned at the bottom:
  `Previous · k of n · Next`. End is a real screen.
- **From 1024:** a left rail (the five, then the edition's contents and followed stories); the current one has the
  4 px ink bar at its inline start. **From 1280:** a detail pane on the far side (who reported it, by language).
- **Urdu:** the whole shell mirrors: rail on the right, the order of the five right to left, the fan of the split
  flipped, arrows turned.

## 9. A professional reading, present and absent

Present: a red band named by the reading (`Finance / Trader`) opens a red-edged section: its text, then its points
behind small red squares. Absent: no red band and no placeholder; the split simply has three faces. A reading has
no number on its band, because the count of its points means nothing.

## 10. The one motion, and reduced motion

**The split.** When a happening opens: the ink line draws into the prism (160 ms) while the out-lines draw toward
their bands (320 ms); from 160 ms each band is uncovered from its start, in face order, 60 ms apart (320 ms
each, `cubic-bezier(0.2, 0, 0, 1)`). The whole split ends by 660 ms with four faces. Clip, not scale: the band's words never squash. The only other change is a toast's
160 ms fade. **Reduced motion:** every duration is 0; the split is drawn, the faces are there.

## 11. Dark as its own design

Not an inversion. The ground is near-black with a slight cool cast, raised surfaces are lighter, ink stops short of
white (17:1, not 21). The bands are re-tuned for the dark ground: cyan, amber and red go lighter and carry
ground-ink text; violet goes lighter but keeps white text (5.62). Each value is measured above.

## 12. What it deliberately does not have

Language hues (13 hues would mean nothing); per-story hues; size that encodes a count; a day band; a horizontal
desktop strip; a Menu that hides destinations; tinted or pastel cards; shadows; dashed, dotted or hatched lines;
any gradient but the mark's; a semantic red for errors (red is a face, so errors are ink, words and `role=alert`).

## 13. The thirteen questions

Screen positions are measured when the screens are drawn (steps b and c); this answers them at the system level.

| Question (audit §8) | D's answer |
|---|---|
| The count sentence on a row, once | The 56 px count figure on a lead beam, the strip's figures on a compact beam; the sentence is said once to a screen reader |
| One source from many, moving from quiet, in greyscale | One block and `One source so far` behind a ring; ring vs filled node on the timeline; moving or quiet in words |
| Today's first screen, and where the first headline starts | The cover: the top, `Today · date`, the progress rail, the lead beam with its split drawn. Position measured in step b |
| The lead item with and without a photograph | The same item; the photograph sits after the count, 3:2, square; the headline does not move |
| A story's name, four figures, `Latest` and `Began` | The violet face opened: the name, the four figures as linked labelled numbers (2 × 2), `Latest`, `Began`. Measured in step c |
| A record's first screen on a phone, and what is pinned | Headline, whose headline, the count, the split. Pinned: nothing on a record; in the edition, the Previous · k of n · Next foot |
| A professional reading, present and absent | A red band and section, or no red at all (§9) |
| What can be tapped, and what a tap does | Five forms (§7) |
| What separates sections, and the kinds of line | A face's band and its 4 px edge; between rows a hairline. Two kinds of line (§5) |
| A fact line that does not fit; chips that continue | A ` · ` stands only between parts on one line. Chips: one line of whole chips, then `{n} more`, which wraps the row in place |
| Loading, empty, error, not counted yet | Loading: hair blocks the size of the lines; empty: the sentence where the content starts; error: the sentence behind the ring, then `Try again`, announced (`role=alert`); `—` with `Not counted yet` |
| One whole screen in Urdu, mirrored | `dir="rtl"`: shell, rail, fan and arrows mirrored; Nastaliq 400, one step up, 1.9; a Latin row in an Urdu page takes the left edge |
| Dark as its own design | §11 |

## 14. Tokens

All in [`tokens.css`](tokens.css) `:root` and `[data-theme="dark"]`: `--ground --raised --ink --ink-2 --edge --hair
--scrim`; per face `--who --who-text --on-who`, and the same for `words`, `story`, `reading`; `--f-record --f-text
--f-mono`; `--t-1`…`--t-8`; `--w-text --w-mid --w-strong`; `--lh-figure --lh-head --lh-row --lh-text --lh-indic
--lh-urdu`; `--s-1`…`--s-8`; `--r-control --r-sheet`; `--band --hairline --outline --ring --ring-offset`;
`--target --band-h --block --block-gap --mark`; `--column --rail --detail --gutter`; `--split --split-step
--split-ease --fade`. Render functions for the screens are in [`ui.js`](ui.js) (`UI.page`, `UI.beam`, `UI.split`,
`UI.face`, …) and the sheet's in [`ui-sheet.js`](ui-sheet.js).

## 15. Risks

- **Four hues on one screen can still read as decoration.** Held by: a hue appears only where a face is, always
  with its name and number. If a reviewer cannot say what violet means after one screen, the system failed.
- **The light amber band is 2.02 against the page.** Its words carry it (8.76); a reader with low vision sees an
  ink label on a pale field rather than a strong bar.
- **Dark cyan and dark red are close in pure grey (ΔL 4.6).** Position, name and shape carry them.
- **The split can be mistaken for a chart of coverage.** Bands are full width, and the count figure says how wide.
- **Hindi downloads about half a megabyte of type** (510.7 KB with mono), mostly Anek Devanagari.
- **Looking like Particle:** Particle tints cards and colours by story. D never fills a card and has no per-story
  colour; its colour is the same four meanings on every screen.

## Skills run and what each changed

- **design-consultation** (gstack): ran non-interactively, product context pre-filled from the task file;
  research skipped (the references were already gathered in step 1) and outside voices skipped (critic and advisor
  already spent); took the recommended path at its one question ("looks great"). Its preview is this component
  sheet; it did not write DESIGN.md, which the task forbids. It fixed the memorable thing: one happening split into
  four faces.
- **design-palette-construction:** built in OKLCH at the mark's hue angles; replaced a 10-step scale per hue with
  three roles per face per theme (band, -text, on-), because nothing else is used; no separate error or success
  hue, because red is a face; near-achromatic neutrals so the faces are the only colour.
- **design-color-harmony:** named the scheme (tetradic, taken from the mark); ink dominates and hue stays under
  about a tenth of a screen; chroma capped at 0.16 to coordinate the four; a 4 px ground gap between bands so
  neighbours do not vibrate; lightness spread so the grey test holds in light.
- **design-color-accessibility:** ran Machado simulations for protan, deutan and tritan plus grey (§2b); the dark
  grey weakness (cyan / red ΔL 4.6) led to the per-face shapes (square, two bars, triangle, circle) and to printing
  the name on every band and tag.
- **design-contrast-ratio:** measured every text / ground and text / band pair, light and dark (§2); retuned dark
  red (on-band 4.53 to 5.19) and dark violet (against raised 2.76 to 3.08); the light amber band under 3:1 is
  recorded as a risk rather than darkened into brown.

### Story and search (step c)

- **design-html** (gstack): plan-driven mode (the task's decision and spec 06 are the source; no mockup). Pretext and
  its CDN were not added: README §3 allows only the fonts and a photograph from the network, and the kit's own
  ResizeObserver (`UI.fit`) already reflows. It set the checks run: semantic regions (`search`, `header`, one `h1`),
  reduced motion through the tokens, and shots at 390, 1100, 1440 and 320 before calling a screen done.
- **design-taste-frontend**: read as product UI, mostly out of its scope; what applied: no card fills, one radius
  rule, a hairline (not a 4 px rule) under the Reports heading so ink bars keep one meaning, no visible dashes of our
  own (the `—` for a figure not counted is spec 06's and stays).
- **mobile-app-ui-design**: values over labels (the four figures at 36, their labels at 14); the search field moved
  into the navigation under the five so it sits where the thumb already is; "never a blank search": with the field
  empty (`field=empty`, not in the contract) the page lists the stories that run for days instead of nothing.

### Today and the record (screen coder b)

- **design-taste-frontend:** read as an editorial product page in a fixed system, so its stack and font rules were
  skipped; its "the hero fits the first viewport" check moved the lead's photograph after the split (cover and
  sequence), so the split stays on the first screen with or without it, at 390 and 1440. No change of palette or type.
- **design-html:** its generator (Pretext, a new finalized page) was skipped, since the kit is static and fixed; its
  checks were kept: one h1 a page (the rail's labels stopped being h2s that came before the h1, now labelled
  landmarks), and no sideways scroll at 320, 375, 768, 1024, 1180, 1280 and 1440 on every view (`.context/t081d/tr/widths.mjs`).
- **mobile-app-ui-design:** thumb zone, targets and the peak-end check: Next is the filled control at the foot's
  reading end, the End is a real ending; the dead `Previous` on the first happening became `Today`, the way back to
  the cover within the thumb's reach. Targets measured at 44 px or more on the record (`.context/t081d/tr/flow.mjs`).
