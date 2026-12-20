# Photograph

## Purpose

A photograph is the publisher's picture of a happening, shown as content, not decoration. It appears in three
places: the edition's **cover** (Today's lead, one happening of the sequence), a record's **band**, and search's
**detail pane**. In each it takes the theme's filter and dissolves into the ground through a mask, so the page's
type stands on flat ground beside or under it, never on the picture. Its credit, "Photograph: {outlet}", is printed
on the ground and said once: the `alt` carries it, and the printed credit is hidden from assistive technology. With
no photograph there is nothing in its place: no plate, no placeholder, no gradient. A photograph that fails to load
turns its block into that no-photograph form, and its credit goes with it.

## References

File: `~/prism-program/design-refs/components/photograph.md` (6 mobile, 6 desktop). Caveat kept from the file: a
failed image appears in no reference.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Apple News | the credit printed with the picture, never on it | the floating search and menu buttons |
| mobile | The New Yorker | the credit on its own smaller line | the drop cap, the italic caption |
| mobile | Pocket | the position in words and digits ("1 of 4") above the text | the caption's video credit |
| mobile | Yahoo News | a digit counter, not dots | the arrows on the picture's edges; the heart row |
| mobile | South China Morning Post | counts as numbers | the counter badge on the picture (here nothing sits on it) |
| mobile | Skyscanner | | the full-screen viewer and its dots (no gallery here) |
| desktop | The New York Times | the credit after the picture, in the same block | the sticky navigation |
| desktop | Quartz | a wide lead picture under the masthead | the rounded corners |
| desktop | Klook | | the grey placeholder tiles and the spinner (DESIGN.md: no placeholder) |
| desktop | Navan, Turo, GetYourGuide | | the lightbox, its thumbnails and its counter bar (no gallery here) |

**Phone and desktop.** On a phone the cover's photograph runs the full width at the top and dissolves downward; the
record's band runs the full width after the brief and dissolves at its top and foot. From 1024 the cover's
photograph lights the top right under the masthead and dissolves to the left and down; the record's photograph
becomes a right-hand column dissolving to the left and down; from 1280 search's pane prints the phone's cover form.
The references' grey placeholder and their failure box ("Photo unavailable") are both left: DESIGN.md allows no
plate. Same on both: the credit on the ground, said once, and nothing over the picture.

## Anatomy

DOM: the cover `figure.cv-img > img` (no figcaption) with the credit `span.cr[aria-hidden]` in the position line
`p.pos` ([`lead-item.md`](lead-item.md)); the band `figure.rc-ph > img` + `p.facts[aria-hidden]` (not a
figcaption: an `aria-hidden` figcaption still named the figure in Chromium); the pane `.detail .cv-img > img`.

| part | token |
|---|---|
| filter | `semantic.dark.img`, `semantic.light.img` |
| cover, phone | height `component.cover.photo-height`; mask `component.cover.dissolve`, transparent by 76% of its height, where the credit's line starts |
| cover, from 1024 | height `component.cover.photo-height-desktop`, a side and a foot ramp, mask `component.cover.dissolve-desktop`, mirrored right to left |
| pane, from 1280 | height `component.cover.photo-height-pane`; mask `component.cover.dissolve-pane`, transparent by 79%, where the credit's line starts |
| band, under 1024 | height `component.photo.band-height`; mask `component.photo.dissolve-band` (top and foot) |
| band, from 1024 | a column at least `component.photo.band-min-height-desktop` tall; mask `component.photo.dissolve-band-desktop`, mirrored right to left |
| crop | `object-fit: cover`, the box's height set by the token, not by the picture (Open 4) |
| credit | "Photograph: {outlet}", the outlet isolated; on the cover beside "{k} of {n}" in `ink-2`; on the band under it in the facts style, `ink-2`, at the inline end, `primitive.space.1` under the picture |
| alt | the publisher's caption verbatim with its `lang`, else "Photograph: {outlet}"; never empty, never generated |

## Variants

- **Cover.** The lead and one happening of the sequence; its placement, its text over the dissolve and its
  no-photograph form are [`lead-item.md`](lead-item.md)'s.
- **Record band.** After the brief on a phone; the right column from 1024 (pages/record.md).
- **Search's pane.** The cover form at `component.cover.photo-height-pane` with its own mask (search.md).
- **None.** No photograph on a row, a story page, a timeline entry or a search result row (spec 01, Decided #2).

## States

| state | what it looks like | in D |
|---|---|---|
| default | the picture, filtered, dissolving into the ground; the credit on the ground | drawn |
| hover | does not apply: a photograph is not a control (the cover's headline link is: it underlines, `--underline`, and the picture does not change) | the headline: [pin](../interaction/prototype.html?pin=lead-headline:hover) |
| pressed | does not apply: a photograph is not a control. A press on the cover's headline floods the headline's block, `--flood-row`, at once, never the picture | the headline: [pin](../interaction/prototype.html?pin=lead-headline:pressed) |
| focus | does not apply: never focusable. The headline link's ring beside it carries a ground halo (`--ring-halo`), so the picture is never the ring's neighbour | the headline: [pin](../interaction/prototype.html?pin=lead-headline:focus) |
| disabled | does not apply: a photograph is content, never disabled | |
| busy | the box keeps its height on the bare ground, transparent: no tone, no blur, not a placeholder. The picture appears when it has loaded, with no fade (decision 21); nothing moves (layout shift 0), so reduced motion has nothing to change | measured with the file held back 2.5 s |
| selected | does not apply: a photograph is never chosen | |
| empty | no photograph: the no-photograph form, with no plate, placeholder or gradient, no credit | drawn (`?photo=0`) |
| error | a failed load: the no-photograph form, the same as never having had one; the credit goes, "{k} of {n}" stays (ruling A1). The cover's headline moves up once: 144 px at 390, 0 at 1440; a record removes the figure and its credit | drawn (`UI.photoFailed`; `d/components-2c.html`, section F) |

## Sizes per size class

Measured boxes ([phase-2c.md](../measurements/phase-2c.md), Photograph and masks):

| class | cover | band | pane |
|---|---|---|---|
| compact-narrow | 320 × 248 | 320 × 240 | none |
| compact | 390 × 248 | 390 × 240 | none |
| medium (phase 3a) | under 47.5rem the photograph's own 16:9, at most `component.cover.photo-height-medium` (337 at 600, 360 from 640); from 47.5rem beside the lead, 62% wide × 360 (`../layouts/templates.md`) | under 47.5rem as compact; from 47.5rem it heads the ledger beside the headline, `--mask-cover-d` and its right-to-left twin | none |
| expanded | top right, at most 880 px or 68% wide, `photo-height-desktop` tall | the right column, at least `band-min-height-desktop` | none |
| expanded-wide | 880 × 540 at 1440 | 542.8 × 482.1 at 1440 (Urdu 542.8 × 576.8) | `photo-height-pane`, the pane's width |

## Content rules and limits

- **Said once.** The `alt` carries the caption or the credit; the printed credit beside or under the picture is
  `aria-hidden` (ruling R5 5B). Measured: once on the cover and the record at every width, en and ur, both themes
  (the record said it twice before).
- **The credit on the ground.** On a phone and in the pane the mask is gone where the credit's line starts, so the
  credit (and on the cover "{k} of {n}"; the pane prints the credit alone) stands on flat ground (ruling B5); from 1024 they sit beside each other on the ground.
- **Nothing on the picture.** No text, no counter, no badge, no control over the photograph.
- **The crop is set by the box.** A 16:9 picture shows 57% of its height in the 390 × 248 cover and 91.7% of its
  width in the 1440 cover; a 3:2 record picture 75% of its width at 1440 (62.7% in Urdu).
- **Right to left.** Every side ramp mirrors (`to left`); the band's credit sits at the inline end; a Latin outlet
  in an Urdu credit is isolated, so the colon stays where it belongs.
- **No fade** (README decision 21): a photograph appears when it has loaded.

## Accessibility

- **Role and name.** An `img` with its `alt`; the printed credit is `aria-hidden`, so the accessibility tree names
  the picture once (ariaSnapshot: only the `img`). With no caption in the data the `alt` is the credit,
  "Photograph: {outlet}", which says who took it and not what it shows: a known gap against 1.1.1, not a pass
  (Open 3).
- **Text beside the picture (1.4.3).** Measured ink over the real pixels with the text hidden, the least pixel
  under each text box. After the phone and pane masks moved, the phone cover's headline, credit and "{k} of {n}" and
  the pane's headline and credit sit on flat ground, no picture pixel under them ([phase-2c.md](../measurements/phase-2c.md), Fix round;
  the pane rows on `search.html` itself, over a black-and-white checker, Fix round after the final review):

| text | dark | light | before the masks moved (least) |
|---|---|---|---|
| phone cover: credit, "{k} of {n}" | 8.37 | 6.85 | dark 6.68, 8.16 · light 5.39, 5.37 |
| phone cover: headline | 16.63 | 16.30 | dark 15.95 · light 15.32 |
| pane: credit (no "{k} of {n}" is printed there) | 8.37 | 6.85 | dark 6.96 · light 5.43 |
| pane: headline | 16.63 | 16.30 | dark 16.09 · light 15.45 |
| cover at 1440: credit, "{k} of {n}" (on the ground) | 8.37 | 6.85 | the same |
| cover at 1440: headline, least | 12.09 | 11.81 | the same; the picture's side ramp under its start |

- **Reduced motion.** Nothing moves: there is no fade and no motion to reduce.
- **Forced colours.** The photograph is content and is not recoloured; the credit and the position line are text
  on Canvas; the accessibility review saw no issue under emulated forced colours, with no figure taken.
- **Reflow (1.4.10).** No sideways scroll at 320, 390, 768 and 1440 in four languages; a photograph bleeding to the
  screen's edge keeps the page margin in both directions.

## Right and wrong uses

Right:
- The lead's photograph dissolving into the ground, the credit and "1 of {n}" on the ground under it.
- A record's band after the brief, its credit under it, said once through the `alt`.
- A failed photograph leaving the bare cover, with "1 of {n}" and without a credit.
- The publisher's caption as the `alt`, verbatim, when the data carries one.

Wrong:
- A grey plate, a blur, a spinner or "Photo unavailable" where a picture is missing or loading.
- The credit or a counter printed on the picture.
- A credit printed and also read after the `alt`.
- A photograph that fades in, or a photograph on a row.
- A generated description as the `alt`.

## Native note

| web | native |
|---|---|
| `mask-image` gradient | iOS `.mask` with a `LinearGradient` of the same stops; Compose `drawWithContent` with a `BlendMode.DstIn` gradient; mirror the side ramp in a right-to-left layout |
| the theme's filter | iOS `.brightness` and `.saturation`; Compose a `ColorMatrix` with the same values |
| `alt`, the credit `aria-hidden` | `accessibilityLabel` on the image; `.accessibilityHidden(true)` on the credit; Compose `contentDescription`, the credit `clearAndSetSemantics {}` |
| no fade | turn the image loader's crossfade off (Coil `crossfade(false)`; AsyncImage with no transition) |
| failure | the loader's error callback switches to the no-photograph layout; no error image |

Re-measure on a device: the masks' stops on OLED black; text beside a real bright photograph in light; that the
loader's placeholder is none; that a failed load leaves no empty box.

## Open

No difference from specs 02 to 04: none of them places a photograph.

1. **Review M13 at desktop, light.** The side and foot ramps still turn the picture's reading side and lower third
   to milk in light at 1440; no form on the phase 2c board fixed it (the critic, Board 4). A fourth form (the
   record band's shorter side ramp, light only) is to be drawn and measured on five photographs or more, a bright
   one among them, before it is ruled. Every figure here is from one photograph. Closed in 3a for Today: the light band applies from 1280 only (F1; `directions/d/review.md` M13).
2. **The pane mask's 0.6 stop at 56%** is the coder's own, scaled from the phone's; the critic gave the 68% and 79%
   stops. Open: phase 4a.
3. **No caption in the data**, so every `alt` in D is the credit (who, not what: 1.1.1 is not met); the caption
   comes from T-038's document (T-084). A record's
   detail carries an image but no image outlet, so its credit has no source in the live data (T-084).
4. **No token** for the crop's focus (50% 30% on the cover, 50% 35% on the band) or the desktop cover's width (at most
   880 px or 68%). Phase 4a.
5. **The failure's one move** (144 px at 390) stands by ruling M6 as the price of having no plate; it is a layout
   shift the reader sees once. Kept as it is (the critic's option b, no code): Chromium's scroll anchoring hides
   the move when the cover fails after the reader has scrolled, and WebKit's support has been missing, so measure
   on iOS Safari whether the page jumps when the cover fails after a scroll (phase 4a, on a device).
6. **A story's photographs** exist in the API; D draws none on a story. Open: T-083.
7. Forced colours for the photograph's blocks: no figure taken (seen without issue in the accessibility review);
   gallery, phase 4a.
