---
name: Prism
description: "Follow the story, not the headlines."
world: "Design System v3 (2026-12-10): direction D, 'Night edition with glass lenses' (decision D-24). Source: docs/design/v3/directions/d/ (system.md, tokens.css, ui.js)"
tokens: design/tokens.v3.json
generated: "none yet: T-084 generates the web's CSS from the tokens. Until then node docs/design/v3/tokens-check.mjs checks the JSON against docs/design/v3/directions/d/tokens.css"
colors:
  # Dark is the primary theme, light the second. Lens rims and on-colours, glass, alphas and the drop's light live in design/tokens.v3.json.
  dark: { ground: "#0B0A09", raised: "#171614", raised-2: "#1E1C1A", ink: "#EEEBE5", ink-2: "#ADA8A0", ink-3: "#8F8B84" }
  light: { ground: "#F3F2EF", raised: "#FBFAF8", raised-2: "#FFFFFF", ink: "#161513", ink-2: "#56534D", ink-3: "#67645E" }
  lens-dark: { markets: "#67D98C", cyber: "#C7B1FA", health: "#FFC7DA", policy: "#DF8A3B" }
  lens-light: { markets: "#007A19", cyber: "#7444B8", health: "#BA2B71", policy: "#6F3B00" }
typography:
  record: { fontFamily: "Newsreader, Noto Serif Devanagari/Kannada/Tamil/Telugu/Bengali/Gujarati/Gurmukhi/Malayalam/Oriya, Noto Nastaliq Urdu, Georgia, serif", fontWeight: 500, figure: "300", quote: "italic 400, Latin only" }
  read: { fontFamily: "Anek Latin, Anek Devanagari/Kannada/Tamil/Telugu/Bangla/Gujarati/Gurmukhi/Malayalam/Odia, Noto Nastaliq Urdu, sans-serif", fontWeight: 400 }
  mono: { fontFamily: "Geist Mono, ui-monospace, Menlo, monospace", fontWeight: 500 }
rounded: { record: "2px", toast: "12px", sheet: "16px", control: "22px", seat: "23px", bar: "28px" }
spacing: { 1: "4px", 2: "8px", 3: "12px", 4: "16px", 5: "20px", 6: "28px", 7: "40px", 8: "48px", 9: "72px" }
---

# Design System: Prism, v3

> **This is Design System v3**: direction D, "Night edition with glass lenses", chosen by the founder as
> decision D-24 (2026-12-10). It binds all new design work. **The live site is v2 until T-084 switches it**;
> its rules are [`docs/archive/DESIGN-v2.md`](docs/archive/DESIGN-v2.md) with `design/tokens.json`, and
> fixes to the live site follow that file. A code comment citing "DESIGN.md §" written before 2026-12 means
> the v2 file. Values live in [`design/tokens.v3.json`](design/tokens.v3.json), named here by their JSON
> paths. `node docs/design/v3/tokens-check.mjs` checks three things: every token that names a custom property
> matches it in D's CSS (`docs/design/v3/directions/d/tokens.css`), in every block that declares it; every custom
> property in that file is claimed by a token or exempted by name; and the contrast table below, in both themes.
> Tokens with no custom property (it prints how many) are not checked against the CSS.

This file writes D down as it stands; D's own account and measurements are
[`docs/design/v3/directions/d/system.md`](docs/design/v3/directions/d/system.md), its pages sit beside it, and
the behaviour notes per page are in [`docs/design/v3/pages/`](docs/design/v3/pages/).

## Principles

1. **Black is the page and the type is the light.** The reader's eye goes to the words, the count and the
   photograph, and nothing else.
2. **A hue is a lens and nothing else.** Reader has no hue and no shape. The one exception is the band in the
   wordmark's mark, which is fixed (D-25).
3. **Subtract first.** The default answer to "should this element be here?" is no. An element, line or label
   stays only when a first-time reader can say what it does without a key.
4. **Words carry state.** A form may repeat what a word says; it never replaces the word, and one form never
   means two things.
5. **Dark and light are designed to the same standard**, and thirteen scripts are first-class.

**Fixed truths** (PLAYBOOK §5, audit §8). They hold on every surface and outrank every rule below.

- The wordmark is the address **readPrism.news**: the mark, then "read" and ".news" quiet (`ink-2`, weight
  400) around "Prism" (weight 600), in Newsreader; one link whose accessible name is the address. In running
  text the name is Prism. Never "Prism" alone or "Prism.news" as the lockup.
- Counts are counted and printed as numbers; below 30 a share is printed `{k} of {n}`.
- Quotes are verbatim or absent.
- Nothing the product writes is shown as fact unless checked, and what software wrote is labelled as such.
  No outlet or tone ratings, and nothing that can be read as one.
- One source versus many, moving versus gone quiet, and every other state are visible in words, never by hue
  alone.
- Thirteen scripts: the thirteen languages Prism reads, each in its own script's face, Urdu right to left.
- AA contrast in both themes, measured over photographs and glass too.
- Every target is at least 44 × 44 px.
- Under reduced motion nothing moves.
- No invented numbers, examples or sample data ship. D's fixture data and its `?stress=1` worst cases are
  test content.
- The promise is "Follow the story, not the headlines." `/` is the landing for a first visitor and sends a
  returning reader to `/feed`.

## Colour

**Roles.** Each key exists under `semantic.dark` and `semantic.light`. Elevation is lightness: a surface nearer
the reader is lighter in dark and whiter in light. Neutrals are warm (hue about 60°), so a lens hue is the only
cool or saturated colour on a screen.

| key | dark | light | role |
|---|---|---|---|
| `ground` | `#0B0A09` | `#F3F2EF` | the page |
| `raised` | `#171614` | `#FBFAF8` | a field |
| `raised-2` | `#1E1C1A` | `#FFFFFF` | a sheet, a toast, a skeleton |
| `ink` | `#EEEBE5` | `#161513` | headlines, figures, controls, the main action's fill, the focus ring |
| `ink-2` | `#ADA8A0` | `#56534D` | labels, the languages, secondary words |
| `ink-3` | `#8F8B84` | `#67645E` | facts, whose headline, times |
| `hair` | ink at 12% | ink at 12% | a hairline: separates rows that have no count column; carries no state |
| `scrim` | black at 66% | ink at 43% | behind an open sheet (light: the least that sets the sheet's white face at 3:1 against the dimmed page) |
| `glass.fill` | `#181614` at 72% | `#FBFAF8` at 72% | the lens bar, over its blurred, tone-mapped backdrop (Material) |
| `glass.solid` | `#1E1C1A` | `#FFFFFF` | the bar where there is no blur |
| `on-glass` · `on-glass-2` | `#EEEBE5` · `#CBC6BE` | `#161513` · `#4A4741` | a name on the bar: chosen Reader · resting |

**The lenses.** Three values per lens per theme (`semantic.dark.lens.markets.hue`, `.rim`, `.on`, and so on):
the **hue** (the pane's fill, the count, the name, the brief's rule; text-safe on the grounds), the **rim** (the
pane's 1 px edge and the drop's hot rim) and **on** (the chosen name under the drop). In dark, `on` is the rim;
in light it is a darker step, because the drop can sit over a photograph under the glass. On a P3 screen the
dark Markets and Cyber rims go a step more vivid (rims only, never text).

| lens | dark hue · rim · on | light hue · rim · on |
|---|---|---|
| markets | `#67D98C` · `#B4F3C8` · `#B4F3C8` | `#007A19` · `#00921C` · `#005F13` |
| cyber | `#C7B1FA` · `#E0D4FF` · `#E0D4FF` | `#7444B8` · `#7D4DBE` · `#643A9E` |
| health | `#FFC7DA` · `#FFE2EB` · `#FFE2EB` | `#BA2B71` · `#D63D85` · `#95225A` |
| policy | `#DF8A3B` · `#F3BB8E` · `#F3BB8E` | `#6F3B00` · `#914F01` · `#6F3B00` |
| slot-5 | `#36EDF7` · `#9DF9FF` · `#9DF9FF` | `#00565A` · `#006F75` · `#00565A` |
| slot-6 | `#389EE3` · `#8FC9F6` · `#8FC9F6` | `#016BA4` · `#0181C6` · `#015683` |

Slots 5 and 6 hold hues for lenses the registry does not know yet.

**Rules.**

- **Colour at rest is the photograph and the lit lens panes, nothing else** (founder, D-24). With Reader chosen
  the page is ink and photographs, and the bar's panes are the only colour. The band in the wordmark's mark is
  the one hue that is not a lens's: the mark is fixed (D-25).
- **A hue reaches only:** the lens's pane in the bar and beside its name; the words "{Lens} reading" and the scope
  line's lens name; the count figure of a happening the chosen lens reads (and of its row); the label and the
  2 px top rule of that lens's brief. Never prose, a control, a state, a language, a timeline node or a section
  rule. A page carries one lens hue at a time, the chosen one, so two hues never have to be told apart in content.
- There is no accent, primary or semantic hue. The main action is filled ink; an error is words with
  `role="alert"`.
- Markets and Cyber share a lightness (system.md §3b), so a lens is never told by hue alone: shape and name.
- **Light is the second theme, designed, not inverted** (`?theme=light`, `data-theme="light"`). Every rule in
  this file holds in both themes and is measured in both.
- **Photographs.** A publisher's photograph takes the theme's filter (`semantic.dark.img`, `semantic.light.img`)
  and dissolves into the ground through a mask (`component.cover.dissolve`, from 1024
  `component.cover.dissolve-desktop`, mirrored right to left; in search's detail pane `component.cover.dissolve-pane`).
  Its credit, "Photograph: {outlet}", sits on the ground beside or under the picture, never on it: on a phone and in
  the pane the mask is gone where the credit's line starts, so the credit and "1 of n" stand on flat ground. A photograph is content, not decoration: its `alt` is never
  empty. The `alt` is the publisher's caption verbatim, with its `lang`; where there is none, "Photograph:
  {outlet}"; never generated text. **Said once:** the `alt` carries it, and the visible credit beside or under the
  picture is `aria-hidden`, so a screen reader hears it once. With no photograph there is no plate, no placeholder and no gradient; a photograph that fails to load
  turns its block into the no-photograph form, and its credit goes with it (nothing credits a picture that is not shown).
  Sizes: the cover `component.cover.photo-height` (248), from 1024 `photo-height-desktop` (540), in search's
  detail pane `photo-height-pane` (280); a record's band `component.photo.band-height` (240), from 1024 a column
  of at least `component.photo.band-min-height-desktop` (360), its masks `component.photo.dissolve-band` and
  `dissolve-band-desktop`.
- **More contrast** (`prefers-contrast: more`): `ink-3` steps up to `ink-2`; the bar becomes the ground with an
  ink rim, ink names and a 1.5 px ink line inside the chosen segment: the chosen mark, not a focus ring. **Forced colours:** system colours only;
  the bar is Canvas with a CanvasText rim, panes are CanvasText outlines, no drop is drawn, and the chosen
  segment is Highlight with HighlightText, as a native radio; so is a chosen choice row, and a switch that is on
  is a Highlight track with a HighlightText knob (an off knob is CanvasText).

**Contrast** (WCAG 2.x; produced by `node docs/design/v3/tokens-check.mjs` from the tokens, both themes). Text
over the glass and over photographs is measured from pixels, worst pixel with the text hidden, in system.md §3;
every text pair there passes AA as well.

| pair | dark | light | required | pass |
|---|---|---|---|---|
| ink on ground | 16.63 | 16.30 | 4.5 | yes |
| ink on raised | 15.20 | 17.49 | 4.5 | yes |
| ink on raised-2 | 14.28 | 18.25 | 4.5 | yes |
| ink-2 on ground | 8.37 | 6.85 | 4.5 | yes |
| ink-2 on raised | 7.65 | 7.35 | 4.5 | yes |
| ink-2 on raised-2 | 7.19 | 7.66 | 4.5 | yes |
| ink-3 on ground | 5.83 | 5.27 | 4.5 | yes |
| ink-3 on raised | 5.33 | 5.65 | 4.5 | yes |
| ink-3 on raised-2 | 5.01 | 5.90 | 4.5 | yes |
| main button: ground on ink | 16.63 | 16.30 | 4.5 | yes |
| main button pressed: ground on ink-2 | 8.37 | 6.85 | 4.5 | yes |
| chosen name (Reader): on-glass on glass-solid | 14.28 | 18.25 | 4.5 | yes |
| resting name: on-glass-2 on glass-solid | 10.00 | 9.26 | 4.5 | yes |
| chosen name (Reader): on-glass on glass over ground | 15.63 | 17.16 | 4.5 | yes |
| resting name: on-glass-2 on glass over ground | 10.94 | 8.70 | 4.5 | yes |
| health hue on ground | 13.60 | 5.11 | 4.5 | yes |
| health hue on raised | 12.43 | 5.48 | 4.5 | yes |
| policy hue on ground | 7.38 | 8.15 | 4.5 | yes |
| policy hue on raised | 6.75 | 8.75 | 4.5 | yes |
| markets hue on ground | 11.19 | 4.94 | 4.5 | yes |
| markets hue on raised | 10.23 | 5.30 | 4.5 | yes |
| slot-5 hue on ground | 13.77 | 7.57 | 4.5 | yes |
| slot-5 hue on raised | 12.58 | 8.12 | 4.5 | yes |
| slot-6 hue on ground | 6.75 | 5.15 | 4.5 | yes |
| slot-6 hue on raised | 6.17 | 5.53 | 4.5 | yes |
| cyber hue on ground | 10.45 | 5.75 | 4.5 | yes |
| cyber hue on raised | 9.56 | 6.17 | 4.5 | yes |
| health chosen name on the drop, solid bar | 12.91 | 7.91 | 4.5 | yes |
| policy chosen name on the drop, solid bar | 9.17 | 9.12 | 4.5 | yes |
| markets chosen name on the drop, solid bar | 12.36 | 7.94 | 4.5 | yes |
| slot-5 chosen name on the drop, solid bar | 12.98 | 8.47 | 4.5 | yes |
| slot-6 chosen name on the drop, solid bar | 8.83 | 7.89 | 4.5 | yes |
| cyber chosen name on the drop, solid bar | 11.19 | 7.95 | 4.5 | yes |
| health chosen name on the drop, glass over ground | 14.32 | 7.44 | 4.5 | yes |
| policy chosen name on the drop, glass over ground | 10.17 | 8.58 | 4.5 | yes |
| markets chosen name on the drop, glass over ground | 13.71 | 7.46 | 4.5 | yes |
| slot-5 chosen name on the drop, glass over ground | 14.40 | 7.96 | 4.5 | yes |
| slot-6 chosen name on the drop, glass over ground | 9.79 | 7.42 | 4.5 | yes |
| cyber chosen name on the drop, glass over ground | 12.42 | 7.48 | 4.5 | yes |
| health rim on ground (non-text) | 16.32 | 3.86 | 3 | yes |
| policy rim on ground (non-text) | 11.60 | 5.65 | 3 | yes |
| markets rim on ground (non-text) | 15.63 | 3.66 | 3 | yes |
| slot-5 rim on ground (non-text) | 16.42 | 5.31 | 3 | yes |
| slot-6 rim on ground (non-text) | 11.17 | 3.78 | 3 | yes |
| cyber rim on ground (non-text) | 14.16 | 5.10 | 3 | yes |
| Reader clear rim on ground (non-text) | 7.74 | 3.38 | 3 | yes |
| resting name: on-glass-2 on glass over #000000 | 11.19 | 6.40 | 5.3 | yes |
| chosen name (Reader): on-glass on glass over #000000 | 14.98 | 12.62 | 5.3 | yes |
| health chosen name on the drop, glass over #000000 | 14.71 | 5.47 | 5.3 | yes |
| policy chosen name on the drop, glass over #000000 | 10.45 | 6.31 | 5.3 | yes |
| markets chosen name on the drop, glass over #000000 | 14.09 | 5.49 | 5.3 | yes |
| slot-5 chosen name on the drop, glass over #000000 | 14.80 | 5.86 | 5.3 | yes |
| slot-6 chosen name on the drop, glass over #000000 | 10.06 | 5.46 | 5.3 | yes |
| cyber chosen name on the drop, glass over #000000 | 12.76 | 5.50 | 5.3 | yes |
| resting name: on-glass-2 on glass over #ffffff | 6.99 | 8.98 | 5.3 | yes |
| chosen name (Reader): on-glass on glass over #ffffff | 9.07 | 17.70 | 5.3 | yes |
| health chosen name on the drop, glass over #ffffff | 8.91 | 7.67 | 5.3 | yes |
| policy chosen name on the drop, glass over #ffffff | 6.33 | 8.85 | 5.3 | yes |
| markets chosen name on the drop, glass over #ffffff | 8.53 | 7.70 | 5.3 | yes |
| slot-5 chosen name on the drop, glass over #ffffff | 8.96 | 8.22 | 5.3 | yes |
| slot-6 chosen name on the drop, glass over #ffffff | 6.09 | 7.66 | 5.3 | yes |
| cyber chosen name on the drop, glass over #ffffff | 7.73 | 7.71 | 5.3 | yes |
| search field edge: ink-3 on ground (non-text) | 5.83 | 5.27 | 3 | yes |
| search field edge: ink-3 on raised, its fill (non-text) | 5.33 | 5.65 | 3 | yes |
| sheet face: raised-2 on scrim over ground (non-text) | 1.21 | 3.08 | - / 3 | yes |
| sheet edge: ink-3 on scrim over ground (non-text) | 6.07 | 1.91 | 3 / - | yes |
| focus ring on ground (non-text) | 16.63 | 16.30 | 3 | yes |
| focus ring on raised (non-text) | 15.20 | 17.49 | 3 | yes |
| focus ring on raised-2 (non-text) | 14.28 | 18.25 | 3 | yes |
| focus ring on glass.solid (non-text) | 14.28 | 18.25 | 3 | yes |
| focus ring on glass.fill > toned #000000 (non-text) | 15.98 | 12.62 | 3 | yes |
| focus ring on glass.fill > toned #ffffff (non-text) | 9.99 | 17.70 | 3 | yes |

## Type

**Three voices.** Every family is a per-script stack (`primitive.fontFamily.record`, `.text`, `.mono`); a font
file loads only when its script is drawn.

- **The record** (Newsreader and the per-script Noto Serif): headlines, the count, quotes, the brief, a row's
  headline, the figures of a count.
- **The text voice** (Anek): everything read or tapped: body, labels, controls, facts, the languages, the
  count's sentence. A count inside a sentence (`{k} of {n}`, the outlets in `Reported by {k} outlets…`, a
  section's or a chip's count) takes the line's own voice and weight.
- **Mono** (Geist Mono 500, tabular figures): provenance only: times and `[n]`. Never prose, a heading, a label,
  or a count of any kind. In an Urdu page mono falls to `primitive.fontFamily.mono-urdu`, so a weekday keeps its
  joins.
- Urdu is Noto Nastaliq Urdu in both the record and the text voice. Italic is for Latin quotes only.

**The scale.** Twelve steps and no size outside them, in any file. Sizes are specified in **rem** at a 16 px
root (`primitive.fontSize.*`), so a reader's own text size applies; D's CSS states the same steps in px.
Weights: `primitive.fontWeight.light` 300, `.text` 400, `.mid` 500, `.strong` 600.

Steps, rem (px): `1` 0.8125 (13) · `2` 0.9375 (15) · `3` 1 (16) · `4` 1.1875 (19) · `5` 1.4375 (23) ·
`6` 1.75 (28) · `7` 2.1875 (35) · `8` 2.75 (44) · `9` 3.625 (58) · `hero` 7.5 (120) · `hero-d` 11 (176) ·
`hero-bare` 11.5 (184).

**Roles** (aliases in `semantic.role.*`, each pointing at a step).

| role | phone · desktop | face, weight / leading | token |
|---|---|---|---|
| the count | `hero` · `hero-d`; `hero-bare` with no photograph, under 1024 only | record 300, opsz 72, −0.045em / 0.8 | `semantic.role.fig`, `fig-d`, `fig-bare` |
| a headline | `7` · `9` | record 500, −0.014em / 1.08 (desktop −0.02em / 1.03) | `semantic.role.head`, `head-d` |
| a headline in another script | `6` · `8` | 500 / 1.42 (desktop 1.35); Urdu 400 / 2.2 (desktop 2) | `primitive.lineHeight.indic-head`, `indic-head-desktop`, `urdu-head`, `urdu-head-desktop` |
| a quote | `5` | record italic 400 / 1.36, the opening mark hung −0.38em; another script upright at `4` / 1.6, Urdu / 2.3 | `semantic.role.quote`; Urdu `primitive.lineHeight.urdu-quote` |
| the brief | `4` | record 400 / 1.55 | `semantic.role.brief` |
| a row's headline | `4`; another script `3` / 1.55, Urdu / 2.2 | record 500 / 1.26 | `semantic.role.row`; `primitive.lineHeight.indic-row`, `urdu-head` |
| a row's count · its unit "outlets" | `7` · `1` | record 300 / 0.9 · text 400 | `semantic.role.row-n`, `meta` |
| a section's name | `4` | text 600 / 1.3 | `semantic.role.brief` |
| the count's sentence, a lens name, controls | `2` | text 400; 600 a button and the chosen lens | `semantic.role.ui` |
| body | `3` | text 400 / 1.65 | `semantic.role.body` |
| the languages | `2` | text 400 / 1.8 | `semantic.role.small` |
| facts, labels, whose headline | `1` | text 400 · 600 / 1.45 | `semantic.role.meta` |
| provenance | `1` | mono 500, tabular | `semantic.role.mono` |

**Floors and leading per script.**

- Latin and mono: never under step `1` (13 px). There is no smaller mono floor.
- **Indian scripts** (hi, mr, kn, or, as, bn, ta, te, ml, gu, pa): never under 14 px. On any element in one of
  them step `1` and its aliases are re-declared to step `2` (15 px), and every text-voice line sets at
  `primitive.lineHeight.indic` (1.6).
- **Urdu**: never under 16 px. Steps `1` and `2` and their aliases become step `3`; weight 400 at every role
  (Nastaliq's joins break above it); text-voice leading `primitive.lineHeight.urdu` (1.9).
- A run in another script inside a line (a language's name, a quote's source) keeps its own script's floor.
- Latin leading: `primitive.lineHeight.latin-page` 1.55, `latin-body` 1.65, `latin-meta` 1.45.
- **Headline leading in another script** keeps at least 2 px of clear ink between lines at 320, 390, 768 and 1440
  (measured on the real faces, [`docs/design/v3/measurements/phase-2b.md`](docs/design/v3/measurements/phase-2b.md)
  §1 and §9): Indian scripts at 1.42 (desktop 1.35) on a cover or record and 1.55 on a row, least gap 5.0 px
  (Kannada, a row at 320); Urdu at 2.2 on a phone and on every row, 2 from 1024 on a cover or record, least gap
  2.0 px (a record at 1440; rows 2.33). An Urdu quote (19 px) sets at `primitive.lineHeight.urdu-quote` (2.3) and
  a report's headline on a record (16 px) at `urdu-report` (2.35): at 2.2 they cleared 0 and −0.5 px at 390, and
  these are the least values that keep 2 px. Nastaliq lines interleave by design; the gap is what is kept. No Urdu
  rule sets a literal leading: each is a `primitive.lineHeight.*` token, and the token check fails on a literal.
- **A control's leading** (a button, a chip, a destination, a top-bar control) is a token: the control leading
  (1.3) in Latin and, under `:lang()`, the script's own (`indic`, `urdu`), so a wrapped label never collides.
  Never a fixed 1 or 1.2; the control's `min-height` keeps its box at the target.
- Every run of text not in the interface language carries `lang`, and `dir` where it runs the other way:
  headlines, quotes, outlet names and each language's own name. A run in the other direction keeps its own `dir`
  but aligns to the page's start edge (`text-align: match-parent`, with its `-webkit-` form), so it stays with its
  row. No letter-spacing and no capitals on a non-Latin script. Figures and times stay left to right; Latin names,
  digits and `[n]` inside Urdu are isolated.
- The count never passes the screen's edge: its sentence wraps under the figure when the two do not fit, and the
  bare figure shrinks below its step on a narrow screen. Headlines set with `text-wrap: balance`, prose with
  `pretty`.

## Spacing

`primitive.space.1` to `.9`: **4 · 8 · 12 · 16 · 20 · 28 · 40 · 48 · 72**. The page's side margin is
`component.shell.gutter` (20) on a phone and `component.shell.page-x` (72) from 1024. Quotes stand 40 apart
(`primitive.space.7`), so one attribution never runs into the next opening mark. On `/you` a settings row's block
padding is `component.settings.row` (12) and each group stands `component.settings.group` (40) below the last.

**Targets.** Every target is at least 44 × 44 (`primitive.size.target`) at every width, on the pages and on the
component sheet. A link that is a headline (a row's, a timeline entry's, a report's) takes its 44 px from padding
that an equal negative margin takes back, so the row's spacing is unchanged. A button or chip shrinks to
`component.press.scale` only while it is held, so no frame holds a target under 44.

**Gaps.** Separate controls keep at least `primitive.space.2` (8) between their targets. This is a house rule,
stricter than WCAG 2.5.8, which a 24 px target meets with no gap. Segments of one control (the bar's lenses) may
abut when each segment is at least 44 px.

## Shape

Records are cut square: `primitive.radius.record` (2). A toast is `primitive.radius.toast` (12), a sheet
`primitive.radius.sheet` (16; top corners only where it rises from the foot, under 1024). Controls are capsules: `primitive.radius.control`
(22); a bar segment and the drop over it `primitive.radius.seat` (23); the bar `primitive.radius.bar` (28).

No cards: no fill behind a row, no box around a record. The capsule is a control's shape and nothing else's.

## Elevation and layering

Elevation is lightness: `ground`, then `raised` (a field), then `raised-2` (a sheet, a toast, a skeleton). The
only shadows are the band's own under the glass (`semantic.dark.drop`, `semantic.light.drop`), and the seat's inset
shade and contact line, the drop's included (Material). An open sheet has `scrim` behind it.

Stacking, low to high (`primitive.z.*`): `seat`, `lens-key` and `brief-layer`, `masthead`, `dock` (the floating
bar), `toast` (above the bar), `skip-link`.

## Lines

Every line is solid. The audit's count of kinds of line (audit limit 7: at most two) finds two: 1 px and 2 px.

| line | token | what it means |
|---|---|---|
| hairline, `hair` | `primitive.stroke.hairline` | separates rows without a count column (search's story results, a record's reports, the rows of `/you`'s settings ledger, where it meets the column's edges), a sheet's head, the footer, the detail pane; it also stands above the edition's list. Never between rows that share a count column (the edition, the chart, search's report results): there the column draws the row's start. It carries no state |
| section rule, 2 px ink | `primitive.stroke.rule` | a section starts here (a section's name, the End) |
| lens rule, 2 px in the lens hue | `primitive.stroke.rule` | the top of that lens's brief, and nothing else |
| the timeline, 1 px `ink-3` | `primitive.stroke.hairline` | one story's developments in order; its node is a ring for one source and filled for many, always beside the words |

- A section rule always has content under it. A way to more is a quiet link with its arrow, never a heading
  with nothing under it.
- **The current or chosen item** among controls (the current destination, the rail's current item, the chosen row
  of a sheet, a chosen chip) carries a 2 px ink edge in every language, besides its ink and weight: the seat's rim
  (Material), `component.seat.control-rim-width`, ink at no less than `rim-lo` at its weakest arc. Never tone or
  weight alone (Urdu holds every weight at 400), and never a side stripe: the 2 px rule keeps its one meaning.
  A selected result in a list of rows (search's, with the pane on) takes the pressed flood and the 2 px ink edge
  at its inline start (ink on ground 16.63 dark, 16.30 light), and `aria-current="true"` on its link, never on the
  `li`.
- The timeline line is drawn only under one story's developments. A list of unrelated items is rows.
- A control's edge is not a line: a button's 1.5 px outline (`primitive.stroke.outline`), a chip's and a
  field's hairline in `ink-3` (the search field's included: a control's boundary needs 3:1, and `ink-3` gives it
  on the ground and on the field's raised fill, rows of the contrast table), and the 2 px ink edge of a chosen or
  current item.
- **The 2 px ink edge means chosen or current, and nothing else: never an error.** A field in error keeps its
  `ink-3` hairline; the error is words under it, in a `role="alert"` element already in the page, with
  `aria-invalid="true"` and `aria-describedby` on the input.
- **A switch** is an ink capsule with its state word beside it ("On", "Off"; the word says the state, the knob and
  the fill repeat it), the whole row its target. It is used only where the press takes effect at once (the alerts
  in what opens from Following, `/you`); a choice that waits for a confirming action (Turn on, Save) is choice rows.
- **Choice rows**: one choice is a row, the row the input's label, the input never drawn by the platform (no native
  radio or checkbox: an empty ring and a filled dot already mean one source and many). Chosen in a single choice is
  the 2 px ink edge, ink and 600; in a multiple choice the check icon too, and a run of adjacent chosen rows draws one
  edge round the run, never stacked boxes. A multiple choice says in words that several may be chosen.
- **A sheet's edge** is a hairline in `ink-3`; its head's divider stays `hair`. The open sheet stands 3:1 against the
  scrimmed page by its face in light (the scrim is set to the least that gives it) and by that hairline in dark, where no
  scrim lifts `raised-2` to 3:1 over black (rows of the contrast table). A press that begins and ends on the scrim
  closes the sheet; a drag from inside the sheet released on the scrim does not.
- **Focus** is a 2 px ink ring (`primitive.stroke.ring`, `semantic.dark.focus`) offset 2 px
  (`primitive.stroke.ring-offset`), in both themes, at 3:1 or more against what is under it at its worst pixel.
  It carries a **halo** in the ground's colour, `primitive.stroke.ring-halo` wide, so whatever lies under the ring
  (a photograph, the drop, the wordmark) is never its neighbour: outside the element the halo fills the offset and
  borders the ring's outer edge; in the lens bar the ring is drawn inside the segment, clear of the drop's lit rim,
  with a halo line on each side of it.
- The ring is an `outline` (D: `var(--ring) solid var(--ink)`, offset `var(--ring-offset)`, corners
  `primitive.radius.ring`), so it survives forced colours; under forced colours it is `outline: 2px solid
  Highlight` and the halo is not drawn. The halo is a hard band of `ground` with no blur and no offset: a ground
  under the ring, not a shadow, so Elevation's rule on shadows does not reach it.
- **On a row** (a row, a timeline entry, a report, a search result) the ring and its halo are drawn on the row, not
  on the headline link inside it, so the ring never lands on the row's own words.
- **A task sheet's actions** stand at least `primitive.space.2` (8) below its scrolling body, so a row scrolled to
  the body's edge, ring and halo, never touches the first action.
- **The floating band floats over content at rest**, at every width (decision 118). The page's end padding clears the last row, and focus is never
  under the bar: the page's `scroll-padding-block-end` is the floating bar's height (`component.lens-key.height`
  plus twice `component.bar.padding` plus its two hairlines) plus its offset from the foot (16 px or the safe-area
  inset, whichever is larger), so a focused control scrolls clear of it (WCAG 2.4.11).
- **An underline means pressable words in a line**, whether they go somewhere or open something
  (`aria-haspopup` says which): a way on (`.more-link`), a count that opens (the story's figures), Clear, and a
  link inside prose, which is underlined at rest so it is never told by colour alone (WCAG 1.4.1). One set:
  `primitive.stroke.underline` (1 px), offset `primitive.stroke.underline-offset` (0.2em), `ink-3` at rest and
  `currentColor` on hover. A headline that is a link (a row, a report, a cover) is not underlined at rest and is
  on hover. There is no `:visited` style: "Read" does that job. `.linkish` is a button set as words (Clear), not a
  link (`components/button.md`).

## Material

> **Provisional** (T-082-i decision 120). The founder's answer to the glass question (request 20261220-171455) may
> extend glass to more surfaces. If it does, only the material tokens change (`primitive.blur.glass`,
> `component.bar.saturate`, `semantic.dark.glass.*` and `semantic.light.glass.*`, `glass-tone`, `on-glass`,
> `on-glass-2`, `drop`) and this section's list of glass surfaces. The seat below is not in that set.

**The one glass surface is the band** (comp C, `docs/design/v3/interaction/comps/c.html`; decision 120). The band is
the lens bar (`component.bar`) and, on a phone, the five destinations in the same band under it: one blurred
surface, never two. The lens bar is one capsule: Reader, then each lens in the order the API returns them
(`/api/v1/lenses`). Each segment is `component.lens-key.width` × `component.lens-key.height` (at least 112 wide,
growing with its name, by 46 high; at least 80 wide under 375 px), inside a `component.bar.padding` (5) glass rim;
the band's corners are `primitive.radius.bar`. The glass is `glass.fill` over a backdrop blurred by
`primitive.blur.glass` (12 px, the one blur radius, never animated: decision 119), saturated by
`component.bar.saturate` and tone-mapped by `semantic.dark.glass-tone` and `semantic.light.glass-tone`: darkened in
dark, lifted and flattened in light. It has a hairline rim (`glass.rim`), an inset top light (`glass.top`), a faint
sheen (`glass.sheen`) and the band's one shadow (`drop`). A screen has at most one blurred layer.

- **Names on glass hold 4.5:1.** Every name on the band, resting and chosen, in every slot, holds at least 4.5:1
  over a pure black and a pure white backdrop in both themes. The fill and the tone map are the tokens that achieve
  it: the tone map keeps a backdrop's shape and hue and clamps its extremes, so the glass still shows what is
  behind it. `tokens-check.mjs` applies the tone to black and white, composites the fill over the result, and fails
  when a name falls under 4.5 plus the margin the drop's lit rim takes off in pixels; the pixel measurement confirms
  it (phase 2a: worst 5.31 dark, 5.05 light). That margin holds only for the rim it was measured with
  (`component.seat.rim-width`, the lens rims, `clear.rim`): when one changes, the check prints a reminder and the
  pixels are measured again. The blur's change from 18 to 12 px (decision 119) leaves the fill and the tone map as
  they were, so the check's arithmetic is unchanged; the pixels are to be measured again in the prototype.
- **Where it sits** (decision 118).
  - **Under 1024** it floats at the foot over the content, at most the screen less 12 px a side, its offset from the
    foot `primitive.space.4` or the safe-area inset, whichever is larger (Lines). On a phone it holds the lens bar
    and, under it, the five. At medium the five stay in the masthead row (Size classes); C carries them in the band
    there too, and that is open (Open items).
  - **From 1024** it floats at the foot of the reading column, centred on that column, and never over the side
    column (the rail, the aside, the detail pane), at every width. It holds the lens bar alone, at most
    `component.bar.max-width-desktop` (404) wide; the five are in the masthead. The reading column's end padding clears
    its last row under the band, and focus is never under it (Lines). Measured in the prototype at 1024, 1100, 1255
    and 1440. This replaces the bar docked at the end of the masthead.
  - **On a screen under 480 px high** it is not pinned at all: under 1024 the lens bar takes its compact form on the
    masthead's first line, and the five, pinned nowhere, stay in the masthead (Size classes).
- **The solid form** is the same capsule with `glass.solid` for its fill, the `glass.rim` hairline, the `glass.top`
  light and `drop`, and no backdrop filter; the names on it hold 4.5:1 (rows of the contrast table). It is the
  default, and glass is added only where nothing below applies. The band is solid:
  1. where `backdrop-filter` (or `-webkit-backdrop-filter`) is not supported: glass sits inside that `@supports`;
  2. while a sheet or a modal panel is open (the page's root carries `.held`): the band lies under the scrim and
     inert, and the screen keeps one blurred layer;
  3. under `prefers-reduced-transparency: reduce`: `glass.solid`, no filter;
  4. under `prefers-contrast: more`: the fill is `ground`, the rim `ink`, no filter, and the seat's rim is ink all
     round (`rim-lo` becomes 100%);
  5. under forced colours: `Canvas` with a 1 px `CanvasText` border and no filter; the seat is a 2 px `Highlight`
     outline with no body, rim or light; a pane is a `CanvasText` outline with no fill;
  6. on a weak device. The gate, in code and not a token, sets `data-glass="solid"` on the root when
     `navigator.connection?.saveData || (navigator.deviceMemory <= 4 && navigator.hardwareConcurrency <= 4)`.
     Both memory and cores must be low, or Save-Data on. An iPhone keeps glass: Safari exposes no `deviceMemory`
     (undefined is never `<= 4`, so the second half is false) and reports 4 or 8 cores, so only Save-Data turns it
     solid, and iPhones are not the devices that struggle with blur (craft.md §4). The gate is coarse: memory and
     cores say nothing about the GPU (craft.md §4), and it has not been tried on a ₹8–10k Android phone (Open items).
- **Everything else is solid**: sheets, task sheets and the menu (`raised-2`, edged as Lines says), the toast
  (`raised-2`), fields (`raised`, the search field included), the masthead, rows, the photograph and its credit.
  Never decorative glass.
- **The compact form, by fit.** When the lens names do not fit the bar (a set too long for the width, a long
  translated name, 200% text), the bar becomes one full-width control in the same capsule: the chosen lens's shape
  and name, and a disclosure icon at the end, with no drop. It opens a sheet of plain rows that is the same radio
  group. Fit decides, never a breakpoint, and the bar never scrolls sideways.
- **What must be behind it is content**, rows or a photograph: over flat black, glass is grey mud. Content
  passing behind the floating band is the material working, not a defect, and no fade, band or scrim is added
  behind it. The band never hides the control that has focus (spec 05, rule 5).
- **The panes** are flat cut pieces of coloured glass in the lens's shape, `component.pane.size` (22): the hue
  at `semantic.dark.alpha.pane` (0.38; light 0.20), a 1 px rim at `component.pane.rim-opacity`, one soft
  diagonal highlight. No sphere, no specular and no glow on a pane.

**The seat is how the controls are one family** (comp C; decision 116). Every chosen, current, on and done state is
the seat: one element per group of controls (the lens bar, the five, a row of chips, the choice rows of a sheet,
Follow, a switch's knob) that travels to the chosen item. It is built the way the drop is, at control scale, with no
hue: a hue is a lens (Principles).

- **Body:** a lit clear seat, ink at `flood-hover` over the control, with a light pooled at the lower right.
- **Shade and contact:** an inset shade (`semantic.dark.seat.shade`, `semantic.light.seat.shade`) inside the top
  left, an inset light inside the lower right, and a contact line (`seat.contact`) round it.
- **Rim:** a ring `component.seat.control-rim-width` (2 px) wide in ink, hottest (full ink) at the lower right and
  weakest at `rim-lo` (55% dark, 5.0:1 on the ground; 62% light, 4.0:1), never a uniform stroke. This rim is the
  2 px edge that Lines asks of a chosen or current item.
- **Top light:** one specular (`seat.spec`) near the top left, which stays top left right to left.
- **Arrival:** the seat starts at `component.seat.entry-scale` and opacity 0 and grows to 1 (Motion).
- **The main button and a field** keep only the seat's busy fill (Motion): their own fill or edge already says
  what they are, so they take no body, rim or light.
- **The lens drop is the same seat in the lens hue** (D's construction C; the founder kept it, D-24): one seat the
  size of the segment, clear glass lying on the bar, lit from the top left in every theme and direction
  (`semantic.dark.seat`, `semantic.light.seat`). Its rim (`component.seat.rim-width`, 1.25 px) is in the lens's hue
  and rim colour, hottest at the lower-right cap and weakest at `drop-lo` (at least 3:1 on the glass; measured 3.15
  to 3.33 light, 3.55 dark); its one specular stays top left right to left. Under it the pane magnifies to
  `component.pane.magnify` and its fill rises by `component.pane.chosen-fill-rise`. Reader's drop is clear with an
  ink rim (`clear.rim`).
- The seat's gradients are written CSS in D's `tokens.css` (the "SEAM (chosen state)" block and system.md §6), not
  one token per stop. It is drawn, not sampled, so it is the same over glass and over the solid form.
- In the app the band is iOS 26's glass effect; where there is no system glass it is the solid band, which is the
  design there and not a fallback ([`docs/design/v3/interaction/native.md`](docs/design/v3/interaction/native.md)).

## Iconography

**Lens shapes** (`primitive.lens.shape.*`). A lens's hue, shape and name always appear together: in the bar,
the scope line, the "{Lens} reading" marker and the brief's label.

**Markets a circle · Cyber a square · Health a diamond · Policy a hexagon · Reader none.** The triangle is
retired so that no lens echoes the mark (founder, D-24). Reader's segment carries its name and no shape.

- **Slot 5 a portrait rectangle · slot 6 a landscape rectangle**, each with 1.5 px corners
  (`primitive.lens.shape.slot-5` `rect-portrait`, `.slot-6` `rect-landscape`): ruled in phase 2a and open for the
  founder. A curved or capsule shape is not used for a slot: the capsule is a control's shape, and a curved
  section reads as optics.
- **A lens without a shape does not ship.** A lens past the slots that have shapes is not shown until it has one.
- Shapes are never mirrored. Sizes: 22 in the bar, `component.pane.size-small` (14) inline,
  `component.pane.size-brief` (18) beside a brief's label.

**Interface icons** are line drawings at `primitive.size.icon` (20; `icon-small` 16), stroke
`primitive.stroke.icon` (1.75), round caps and joins, in the text's
colour; a directional icon mirrors in a right-to-left page. An icon never stands in for a word a reader needs.
The check means "yes" and never stands alone: it sits beside the word or the edge that says what is affirmed
("Read"; a chosen row's label and edge; a toast's sentence). One icon, one meaning.
The mark (its triangle and its band) belongs to the wordmark alone.

## Motion

Transitions wherever a second input can arrive, so it retargets the first. **Every duration is a token and is 0 under
`prefers-reduced-motion: reduce`**, which makes every change instant; nothing in the product transitions on an
untokened duration. The one duration that is not motion, `primitive.duration.hold` (how long a changed word stays to
be read), keeps its value. The reference frames are [`docs/design/v3/interaction/prototype.html`](docs/design/v3/interaction/prototype.html)
(every control in every state, built from comp C) and `docs/design/v3/interaction/comps/c.html`.

### The six states

Every control answers all six, or `docs/design/v3/interaction/states.md` says in one line why a state does not apply.

| state | what changes | duration · easing · strength | reduced motion | gate |
|---|---|---|---|---|
| **hover** | an ink flood behind an outlined button, a quiet control, a chip not chosen, a destination not current and a choice row not chosen; the main button lightens (ink at 86% over the ground, written CSS, no token yet); a text control's underline goes from `ink-3` to `currentColor`; a headline link gains its underline (no flood on a row); a field's edge goes from `ink-3` to `ink-2`; a switch's track edge to `ink`; a lens name to `on-glass` and its pane's fill rises by `component.pane.hover-fill-rise` | `primitive.duration.fade` · CSS `ease`; flood `flood-hover` (11% dark, 7% light) | instant | only under `(hover: hover) and (pointer: fine)`; a tap never leaves a hover behind, and nothing means something only on hover |
| **pressed** | a compact control (buttons, quiet controls, text controls, chips, destinations, choice rows) gives to `component.press.scale`; outlined, quiet, chip and destination also take the pressed flood, a destination not current turns `ink-2`, and a chip's words turn `ink` (decision 117); the main button scales only. A wide row (story row, search result) takes a tone of ink at 6% (written CSS, no token yet) and no scale. On a chosen item the seat squashes to `component.seat.squash`; on a lens not chosen the pane shrinks to `component.lens-key.pressed-pane-scale`; a switch's knob squashes (written CSS) | in `primitive.duration.squash`, back in `primitive.duration.press` · `primitive.easing.out`; flood `flood-press` (18% dark, 12% light) | no scale (`component.press.scale` is 1), the tone alone, instant | every pointer. Answered on pointer-down, so the first changed pixel comes within 100 ms on touch (unit 1 measured comp C at about 63 ms at most). The pressed frame stays at least 100 ms after pointer-down even when the tap is shorter. No platform tap highlight (`-webkit-tap-highlight-color: transparent`), `touch-action: manipulation`. A control with `aria-disabled="true"` takes no press |
| **focus** | the ring and its ground halo (Lines); in the lens bar the ring is drawn inside the segment; on a row the ring is on the row; a field takes the ring round the whole field and its edge does not thicken, because the 2 px ink edge means chosen or current (Lines; comp C's 2 px edge on a focused or invalid field is not carried) | instant | the same | `:focus-visible`; under forced colours `outline: 2px solid Highlight` |
| **selected · current · on** | the seat travels to the chosen item and lights (Material), with the item's words in `ink` and weight 600 (Urdu keeps 400: the seat and the ink carry it there). In the lens bar the drop's hue and rim arrive and the chosen name lights from 35% of the travel, and the pane magnifies. A switch's knob travels, its track takes the flood and a 2 px ink edge, and the word beside it says On or Off. Follow on is the seat, the check and the word Following (decision 116); a chosen choice row is the seat, 600 and the check | travel `primitive.duration.seat` (346 ms on the spring, 380 fallback) · `primitive.easing.seat`; first lighting from `component.seat.entry-scale` over `primitive.duration.fade`; hue and name `primitive.duration.hue` · CSS `ease-out`; pane `primitive.duration.magnify` · `primitive.easing.magnify` | placed at once | none. A keyboard choice (arrows, Home, End, Enter) is instant, with no travel or stretch |
| **busy** | the seat's fill: a ring round the control's edge that runs once from 0 toward `component.seat.busy-reach`, while the rim dims to `component.seat.busy-rim-opacity`. The word changes in the same place without moving anything ("Saving…", "Following…"). The control carries `aria-busy="true"` and `aria-disabled="true"`, and a second press is ignored. On the main button the fill is in `ground`, inside its edge; on a field it runs round the field's edge | `primitive.duration.busy` · `primitive.easing.out`, one shot | the fill stands at its reach at once | none |
| **done · changed** | the fill closes to the whole ring and rests, then goes; a changed word (Share's "Link copied") stays `primitive.duration.hold`; a state that persists (Following, On) stays, because the changed state is the done. The result is said once in a polite status region that is in the page from load. A failure drains the fill, puts the control back as it was and says so in a `role="alert"` line ("That did not save. Try again.") | close `primitive.duration.fade` · `primitive.easing.out`; rest `primitive.duration.fade` plus a third of `primitive.duration.hold` | instant; the hold is unchanged (a reading time) | none |

- **Busy never loops.** It is one fill that eases toward its reach and completes on done; if the work outlasts
  `primitive.duration.busy`, the fill rests where it stopped. No sweep, no ray, no shimmer, no spinner (D-28).
- The seat moves by `transform` and `opacity` only, never by width or height.
- Hover is gated to `(hover: hover) and (pointer: fine)`; a tap never leaves a hover state behind.
- Nothing loops, nothing shimmers, nothing advances by itself.

### Arrive and leave

| surface | arrives | leaves | duration · easing | reduced motion |
|---|---|---|---|---|
| a sheet, under 1024 (the menu is a sheet) | slides in from the foot by `component.sheet.shift`; the scrim fades in with it | the same way; the sheet closes after `primitive.duration.sheet` | `primitive.duration.sheet` · `primitive.easing.drawer` | instant (`component.sheet.shift` is 0) |
| a modal sheet or task sheet from 1024 (the dialog) | centred, fades in; no slide | fades out | `primitive.duration.fade` · `primitive.easing.out` | instant |
| the panel from Following, from 600 (anchored, not modal) | fades in and grows from 0.97 (written CSS) at its trigger's edge (`transform-origin` on the trigger's side) | the same way | `primitive.duration.fade` · `primitive.easing.out` | instant |
| a choice in a sheet | the seat travels to the chosen row | the sheet closes after `primitive.duration.seat` | as selected | the seat is placed and the sheet closes at once |
| a toast | fades and rises `component.toast.shift`; one at a time, replaced in place; it takes no pointer and no focus, and its clock stops while the tab is hidden | fades out, faster than it came | in `primitive.duration.toast-in`, out `primitive.duration.toast-out` · `primitive.easing.out` | instant (`component.toast.shift` is 0) |

While a sheet or a modal panel is open the band is solid (Material).

### The lens bar and the reading

| motion | purpose | duration · easing | reduced motion |
|---|---|---|---|
| the drop travels to the chosen lens | continuity: the choice moves, a second tap retargets it | `primitive.duration.seat` (346 ms on the spring, 380 fallback) · `primitive.easing.seat`, no overshoot | placed at once |
| the drop stretches on its way, volume kept | the travel reads as liquid | `primitive.duration.seat` | none |
| its hue and rim arrive, from 30% of the travel | the colour lands with the drop | `primitive.duration.hue` · CSS `ease-out` (the keyword, not `primitive.easing.out`) | instant |
| the chosen name lights, from 35% of the travel | | `primitive.duration.hue` · CSS `ease-out` | instant |
| the pane under it magnifies | | `primitive.duration.magnify` · `primitive.easing.magnify` | instant |
| the scope line's words change | a crossfade of words in one place | `primitive.duration.scope` · `primitive.easing.out` | instant |
| the count re-inks in the lens hue | | `primitive.duration.ink` · `primitive.easing.out` | instant |
| "{Lens} reading" appears | | `primitive.duration.lens-read` · `primitive.easing.out` | instant |
| the brief's new reading | a mask reveal spreading from the chosen pane, confined to the brief's cell, so the layout never moves | `primitive.duration.diffuse` · `primitive.easing.diffuse`, edge `component.brief.diffuse-edge` | instant swap |
| a step in the edition's sequence | the next happening slides `primitive.space.6` (28 px) in from its side and fades up | `primitive.duration.step` · `primitive.easing.out` | instant |
| the End; search's detail pane printing a result; a page's panel printing after a change of destination | fade | `primitive.duration.fade` · `primitive.easing.out` | instant |

- A keyboard choice in the bar (arrows, Home, End, Enter) and an arrow-key step are instant, with no stretch:
  a repeated key wants an answer.

## Lens behaviour

- **A reading mode for the day.** A lens, once chosen, sets the whole page and stays chosen for the rest of the
  day's visit: in the address (`?lens=`) and in session storage keyed by the edition's day, so a new edition's
  day finds nothing stored and opens in Reader. Every way back keeps it.
- **It marks, never rearranges.** A happening the lens reads shows its count in the lens hue and "{Lens} reading"
  in words with the pane, under the count and never inside the count's sentence. One it does not read stays in
  Reader form. A lens never reorders, filters or hides anything: **the reader sees the same order with or
  without a lens** (spec 01, rule 17; founder, D-24).
- **The scope is printed only where a list is on screen.** Today's cover and End: the day at rest; under a lens
  `{Lens} reads {k} of {n}`, counted from the edition, or `No {Lens} reading today`. Search results:
  `{Lens} reads {k} of the {n} shown here` or `No {Lens} reading here`. A record, a story and the sequence print
  no scope: there the count says "{Lens} reading", the brief says `No {Lens} reading for this happening.` and then
  shows the Reader brief, and a story with nothing read says `No {Lens} reading here`. One scope is on a page at
  a time; it is one status message, and the words going out are hidden from assistive technology.
- **The brief under a lens** is that lens's reading: its pane and name as the label, the 2 px rule in its hue,
  the prose in ink.
- **Names.** A lens's name is always printed beside its pane, and lens names are translated strings, translated
  with the interface. Generic and marketing copy never lists the lenses: the set grows. (D prints them in English
  in every language only because the product has no translated strings yet: Open items.)
- **Keyboard and direction.** The bar is a radio group named "Lens" with one stop in the tab order; arrows move
  and choose in reading order (mirrored right to left); Home and End jump. The bar's order follows the page's
  direction.
- **Focus order.** The bar follows the masthead in the DOM and in focus order on every page, though on a phone it
  is drawn at the foot: the lens changes how everything below it reads, so it is reached before the content.
- **Locked and busy.** A lens whose free readings are spent shows a word after its name, beside the lock icon (the
  icon repeats the word and never replaces it), and, chosen, its brief says what is missing and offers sign-in.
  A reading being written says so and shows the skeleton.

## Size classes and the shell

Five size classes, on `@container page`; width alone decides (spec 05). The whole system, with the tracks, margins,
the phone on its side, right to left and 200% text, is [`docs/design/v3/layouts/shell.md`](docs/design/v3/layouts/shell.md);
what each kind of page does with it is [`docs/design/v3/layouts/templates.md`](docs/design/v3/layouts/templates.md).
Measured in [`docs/design/v3/measurements/phase-3a.md`](docs/design/v3/measurements/phase-3a.md): from 320 to 1920 no
page scrolls sideways, the components sheet included (sweep after3: 1,224 loads, 0 sideways, 0 targets under 44).

| class | width | margin | the shell |
|---|---|---|---|
| compact | under 600 | `component.shell.gutter` (20) | the phone; under 375 the five sit closer and the bar's segments narrow |
| medium | 600 to 1023 | `component.shell.margin-medium` (40) | one masthead row, the bar floating at the foot; every column at the masthead's start edge |
| expanded | 1024 to 1279 | `component.shell.page-x` (72) | the 88 masthead with the five; the bar floating at the foot of the reading column; the rail |
| large | 1280 to 1535 | 72 | as expanded; the detail pane; the scope on one line |
| xlarge | from 1536 | `max(72, (w − 1600) / 2 + 72)` | as large inside `component.shell.max-width` (1600) |

The edges are `component.shell.breakpoint.*` (600, 1024, 1280, 1536, and `two-track` 47.5rem), held in the JSON only:
a custom property cannot sit in a query.

- **Compact.** A masthead row of at least `component.shell.masthead-height` (48; `min-height`, never a fixed height).
  On a page that lists the day: the wordmark, the day or the lens's scope (it may wrap to two lines; "reads {k} of
  {n}" never splits), and the five, which never break inside the group and never scroll: destinations that do not fit at their target and gap move
  behind **Menu**, and any that fits is shown; when Following is behind Menu, its count moves onto Menu. On a page
  that shows one thing (a record, a story, one happening of the edition, the End): the wordmark and **Menu**, which
  opens the five in a sheet, then the top bar (back · `{k} of {n}` · Share). Decision 120 moves the five on a phone
  into the band at the foot, under the lens bar (Material); `layouts/shell.md` is not yet brought to it (Open items).
- **Medium.** One masthead row on every page, at least `component.shell.masthead-height-medium` (3.5rem): the
  wordmark, the day or the scope, and the five as words; no Menu, no navigation rail, no bottom tab bar. The five
  never break inside the group; the whole group may move to a second line (fit decides; at 600 wide with 200% text in Kannada the group takes two rows on today, record, search and you: Open: phase 4b). A record or a story carries
  the five and keeps the top bar (a `div`: the masthead is the page's one banner). The lens bar floats at the foot;
  its Tab stop is the phone's, after the five, by design. Prose at most `component.shell.column`, lists and grids
  across the margins, and every column at the masthead's start edge, never centred; from two-track (47.5rem) a record's
  reading stands beside "Who reported it" at 1.6 : 1, a story's now beside then, and Today's photograph beside the
  lead (Today keeps one track). Under two-track a record carries a plain "Who reported it" link with no number, and
  Today's photograph is a 16:9 strip at most 360 high above the lead. 1023 to 1024 changes the composition on purpose.
- **Under 480 px high, at any width under 1024,** nothing pins: the dock is gone, the compact bar sits on the masthead's
  first line (the five take the second line before it does) and Today's headline comes before its photograph.
- **From 1024:** a `component.shell.masthead-height-desktop` (88) masthead holding the wordmark with the day or the
  scope and the five; the lens bar floats at the foot of the reading column, centred on it (Material, decision 118). A rail of `component.shell.rail` (264) where a page has a list of its
  own; "rail" alone always means that list rail. To 1535 Today's photograph fades to a quarter under the masthead
  (`component.photo.dissolve-under-masthead`), so the five over it hold 4.5:1; on Today's single-story view the
  photograph starts below the top bar, so Share is never under it.
- **From 1024, a modal sheet is centred** over the dimmed page (a task sheet, or any other sheet that opens there), all
  corners `primitive.radius.sheet`, at most `component.sheet.width` wide and `min(85vh,
  component.sheet.max-height-centred)` (720) tall; under 1024 it rises from the foot. The size class is a media
  query, not the page's container: a modal is in the top layer. A task sheet whose actions dismiss it (Not now,
  Cancel) has no Close of its own; focus starts on its title. Spec 02's panel from Following stays anchored and
  non-modal from 600.
- **From 1280:** a detail pane of `component.shell.detail` (400) where a screen puts something in it; the scope
  takes one line.
- **From 1536:** the shell holds 1600, centred, and only the margins grow; nothing new fills the sides. A photograph
  may still reach the screen's edge; its credit and every line of text stay inside the cap.
- **Right to left by logical properties.** Every padding, margin and inset that has a side is set as
  `inline-start` or `inline-end` (or `block-`), so an Urdu page mirrors; the rail, the detail pane, a record's ledger
  and a bleeding photograph keep the page margin at the screen's edge in both directions. A physical pair is allowed
  only with its `[dir="rtl"]` or `:dir(rtl)` twin beside it (the languages' gaps, the timeline node, the masks).
- **Every page** has one `h1`, which is its first heading (a rail's title is a label, not a heading); one
  `main`; a skip link first; and an accessible name on every `nav`. A field's placeholder text is never its label.

## Reading measure

Prose never runs wider than `component.shell.column` (680) at any size class: body copy, the brief and its points
(phase 3a kept 680; an earlier plan's 640 / 68ch is superseded). Width never buys longer lines: at medium prose is
`min(680, w − 80)` while lists, rows and grids span the margins (`w − 80`), and from two-track a record's reading is narrower still (396 px at 768, 563 at 1023, beside a
ledger of at least `component.shell.rail`). On a cover from 1024 the text column is `component.cover.text-width` (620). The count's sentence holds at most 15 characters
a line beside its figure (22 in another script or right to left).

## Density

The audit's limits (§6.1) bind every screen:

- the first headline starts in the top 40% of the screen (Today, a record, search);
- one count is printed once in a screenful, unless a spec prints it again;
- one line of facts per row, with at most two items; a state is separate from it and never cut short;
- at most two kinds of line in the whole system (Lines);
- at most one chip row on a screen, on one line (it may wrap only at 200% text or 320 px wide);
- no control covers another, and no separator is stranded at the end or start of a wrapped line;
- at most two pinned bars at once, together at most 128 px of a 360 × 640 screen, and nothing pinned under
  480 px high at any width (under 1024 the compact lens bar sits on the masthead's first line there). A side track that stays
  sticky in its own track and covers nothing (the story's rail) is not a pinned bar. A pinned bar that would pass 128 px sheds what it can: the language step's actions at 200% text keep
  only the main action pinned and `Skip for now` ends the list; a bar still past 128 px is unpinned and ends its
  list. While audio plays on a phone's story page, Now playing takes the action bar's place (Ask returns when it
  stops), so it is never a third bar (`components/audio-player.md`). The audit asked for opaque bars; the lens bar is glass by the founder's ruling (D-24), and text
  over it is measured (system.md §3).

The aims (audit §6.2) and the orchestrator's ruling 7 (at most 6 sizes and 9 styles on a first screen; Today at
390 at 38 pieces of text or fewer) are scored for every screen. Where D stands (scores.md, 390 × 844): Today 37
pieces of text (aim 24: missed; ruling 7: met), 12 controls (aim 12: met), 9 type styles (aim 8: missed on Today
and the story), 6 sizes (aim 5: missed on Today and the record), one pinned bar of 58 px (met); the first
headline at 35.4% (met), but at 46.7% on Today at 360 × 640 (missed). The whole scale has twelve steps against
the audit's aim of eight. The misses were given to phase 3; 3a left the phone unchanged, so each is carried to 4b
with its number (Open items).

## Numbers, coverage and state

- **Counts.** Counted, printed as numbers; below 30 a share is `{k} of {n}`. Four- and five-digit figures are
  grouped and wrap whole. A figure not counted yet prints the words "Not counted yet" in its place, keeps its
  label and is not a control; no dash stands beside the words (a dash says nothing they do not).
- **The large figure means outlets, everywhere** (Today's cover and rows, a record, search's reports). A story
  leads with where it stands, not a figure; its days and developments are figures at the line's own size. A price
  is the text voice at `primitive.fontSize.5`, never the record voice and never the hero
  (`components/plan-card-and-paywall.md`).
- **A count says what it counts, in one of two forms.** Where a figure leads (the cover, a record, a row), the
  share: `{k} of the {N} outlets Prism reads`, the languages on their own line (`{l} languages`, then each name in
  its script); a row prints the figure with "outlets" under it and the same sentence as its label. Where no figure
  leads (a timeline entry), the sentence: `Reported by {k} outlets in {l} languages`. At k = 1 both give way to
  the words: a row, the hero count, a story's Latest block and a timeline entry print "One source so far" once,
  with its ring mark, and no "1", no "outlet" and no second label repeats it; its accessible name says it once. A
  one-outlet row leaves its count column empty, so its headline keeps the list's start. To a screen reader the
  figure and its sentence are one image with one label. The final words in every language are T-046's.
- **A row's count leads on screen and follows its headline in reading order:** the DOM is headline, whose
  headline, facts, then the count, and the grid draws the count in the leading column. The rows of one list share
  one count column, as wide as its widest figure plus `primitive.space.3` and never narrower than
  `component.row.figure-column`, so no figure touches a headline. One exception: from 1280 Today's chart runs in
  two columns and each of its rows sizes its own count column by the same formula.
- **Coverage** is a count and a sentence. There is no coverage bar. Inside a record, "Who reported it" gives the
  split by kind of outlet in words and counts, then every report.
- **One source versus many** is told without colour: "One source so far" in words with its ring mark (an
  unfilled 1.5 px ring), said once on a record; on the timeline a ring node for one source and a filled node
  for many, always beside the words.
- **Moving versus gone quiet.** Moving is the fact `Latest {time}` and needs no word of its own. Gone quiet is
  the exception (spec 06: no development in 7 days or more): `Last development` replaces `Latest`, and `Nothing new
  in {d} days.` is a state line of its own, apart from the line of facts, never one of its items.
- **Corrected** is said on a record only, never on a row: a state line in the record's head, `Corrected {day}`,
  a link to the "Corrections" section at the record's end, where each correction gives its day (mono), its reason
  in words (the outlet corrected its report, or Prism corrected its own error) and its note verbatim.
- **One form for a state line everywhere:** the text voice at `semantic.role.small`, weight 600, `ink` (Urdu 400),
  the timeline entry included; the one-source ring is `component.state.ring` (10), and on the timeline the node is
  the ring. **Provisional**: "Provisional grouping" with its sentence. Every state is words; a mark may repeat a
  word and never replaces it.
- **Read**: the word "Read" with its check (`semantic.role.meta`, 400, `ink-2`) on an item opened in this visit: a
  mark on the row, not a state line ("{Lens} reading" is the lens's mark, never "read").
- **Only a button is ever disabled**, in its `aria-disabled` form (still focusable, its reason in words beside
  it; `components/button.md`). Nothing a reader reads is disabled: what is unavailable is left out, or said in words
  that are not a control.
- **Each area that loads has one status element**, present and empty from first paint (`role="status"`); the
  product writes into it, so the change is announced. **Loading** is the skeleton (`raised-2` blocks, cut
  square, three rows, never a screenful): the region carries `aria-busy="true"`, its blocks are `aria-hidden`, and
  "Loading" is written into the status; a status never sits inside another. **Empty** is one honest sentence in
  the text voice (`semantic.role.body`, `ink`), the same form on every page, a plain element whose words are also
  written to the area's status, and
  nothing from the empty list is drawn: Today's empty edition prints "No edition today." and no edition list; the
  chart beneath has its own request and shows when that succeeded. **Error** is one line written into a
  pre-existing, empty `role="alert"` element, with Try again beside it, and nothing from the failed load is drawn
  as if it were true. Try again stays in place: pressed, it turns `aria-busy` and `aria-disabled`; on success focus
  goes to the region's first visible heading (`tabindex="-1"`, the focus ring shown; on Today the lead's headline,
  never the hidden `h1`), on failure the line stays and so does focus.
- **A toast** is `role="status"`, shows for 5 s, holds no control and never takes focus. It is allowed only when
  the same news is also shown in place (Follow's button now reads Following), so its going away takes nothing from
  the reader. Follow may toast: "Following", and Unfollow "Unfollowed." (spec 02's words), each with no control,
  because the control in place, now reading Follow, is the undo, and "Turn on alerts" lives in the panel Following opens (spec 02's
  messages with actions are a founder question, listed under Open there). Follow is outlined on every surface,
  keeps the width of its longest word in every language, and is busy in place with its word, `aria-busy` and
  `aria-disabled`. **Share does not toast:** it confirms with a status line in place, beside the
  control (`role="status"`), and reports a failure with one `role="alert"` line. Share is on a page once, in the
  top bar; its line hangs under the bar and moves nothing (`components/share-card.md`). Since phase 3a every
  top bar in D draws it (the record, the story, Today's single-story view and End).
- **Quotes** are verbatim or absent: Latin in the record's italic, every other script upright; the opening mark
  hung in the margin. One attribution form for a quote and for reported speech: the speaker in ink, the role,
  then the language's own name when it is not the interface language, the outlet and the time. Reported speech
  is labelled "reported" and never set as a quote. A quote is printed in the language the article printed it:
  there is no translated quote (translation is held).
- **On a phone, Today's cover drops the lead's quote when the lead has a photograph**, so the second story stays
  on the first screen; the quote is one tap away in the sequence and shows on desktop (founder, D-24; spec 01,
  Decided #2). The edition's rows 2 to n carry no quote; an item's quote is on the lead and on its step in the
  sequence.
- **A share card** (the image a shared link becomes) is dark, the night edition, with no photograph: the headline
  and its label, `Reported by {k} outlets in {l} languages` (or "One source so far" with its ring) and the
  wordmark; no coverage bar, slot colour, `[n]` or badge; a quote whole or not at all (`components/share-card.md`).
- **What software wrote is labelled:** "Written by software from the {k} reports below" over a brief, and the way
  to those reports follows it.

## Voice and the reader vocabulary

Only what D and the page notes already fix. The full vocabulary comes with the component specs (phase 2) and
T-046's words.

- The nouns: a **report** is one article by one outlet; an **outlet** is a publisher; a **story** runs over
  days; a **development** is one dated entry in a story. "Record" is retired from reader labels.
- Strings D prints, as templates: `{Outlet}'s headline` · `{k} of the {N} outlets Prism reads` ·
  `Reported by {k} outlets in {l} languages` · "outlets"
  under a row's figure · "Photograph: {outlet}" · "Written by software from the {k} reports below" ·
  "Who reported it" · "One source so far" · "Provisional grouping" · "Latest" · "Began" · "Part of" ·
  "Follow" · "Stories that run for days" · "Reports" · "You're up to date" · "Menu"; the state strings and the
  lens strings are under their sections above.
- The count's sentence follows its language's order: where the sentence ends on the figure (Hindi, Kannada,
  Urdu), the clause comes first. The Indian-language strings are drafts until T-046.
- Professional terms stay inside a professional reading, never on a general row or chip.

## What the system deliberately does not contain

- **Literal prism imagery:** beams, rays, split lines, spectrum bands, a drawn prism, or any shape echoing the
  logo (hence Policy's hexagon).
- **Decorative dashed, dotted or hatched devices**, and any line used as decoration.
- **Gradients other than D's own:** the mark's band, the photograph's dissolve, the glass's sheen, the drop's
  light and the seat's (with its busy fill), the pane's highlight and the brief's reveal mask. Nothing else.
- **Side stripes.**
- **A crossfade between two readings or two headlines.** The brief changes by a mask reveal; the scope line's
  words, in one place, are the only crossfade. Never two headlines at once, never a scan line.
- Lens-coloured fog or washes; glossy beads; a glowing, spherical or specular pane; a lens hue on prose; an
  accent, primary or semantic hue; one colour for "a reading" as such.
- Cards, a fill behind a row, shadows other than the band's and the seat's (the focus ring's ground halo is not a
  shadow: Lines), and glass anywhere but the band (Material, provisional on the founder).
- A row that scrolls sideways: the lens bar and the five never scroll; what does not fit takes the compact form
  or moves behind Menu.
- Eyebrows, hero-metric tiles, a mono costume on prose, a dash used as decoration.
- A placeholder, plate or gradient where a photograph is missing.
- Tabs, and a segmented control other than the lens bar: destinations are navigation, filters are chips, a two-
  to four-way setting is choice rows.
- An icon-only control: every icon sits beside its word (a quiet control with an icon is `components/button.md`'s).
- A badge for the normal state, a coverage bar, outlet logos without names, language codes, anything that
  loops or shimmers, anything that means something only on hover.

## Open items

1. **The founder's phone test of the droplet** on a mid-range Android: its cost there is unmeasured (system.md
   §7). If a phone needs it, the cheaper form crossfades two pre-painted rim layers by opacity.
2. **Still to come, by phase** (T-082): 2c partly built components; 2d new components; 3 layouts and templates
   (`docs/design/v3/layouts/`: 3a wrote the shell and the templates for the kinds D draws; 3b adds the hub, marketing
   and sign-in templates); 4a the gallery (`docs/design/v3/gallery/`); 4b the reviews and the reshoot. Phase
   2a's frame components and phase 2b's reading components are in `docs/design/v3/components/`; their measurements
   are in `docs/design/v3/measurements/` (`phase-2a.md`, `phase-2b.md`).
3. **For the founder:**
   - the shapes of slots 5 and 6 (portrait and landscape rectangles, ruled in phase 2a; Iconography);
   - Markets and Cyber share a lightness (system.md §12, question 5); shape and name carry them meanwhile.
4. **Deferred, by phase:**
   - (T-046) lens names are translated strings (Lens behaviour); D prints them in English in every language
     because the product has no translated strings yet. Translated into Urdu, a chosen name loses weight 600
     (Urdu is 400 at every role);
   - (T-046) the final words of the count's two forms (Numbers) and of "{Lens} reading" in every language; and
     "Written by software from the {k} reports below", where "below" names a link to the reports, not a list under
     it (review L9);
   - (T-046) the edition's noun for its items: it counts its happenings as "stories" (`{n} stories`, the list
     `Today's edition, stories 2 to {n}`), while a story is what runs over days (Voice);
   - (T-038) an outlet name's language (Type: every outlet name carries `lang`): the data does not carry it, so
     D marks a name in Latin letters `lang="en"` and leaves whose lines unmarked (a11y M3);
   - (3) ~~the medium size class~~: closed in 3a ([`layouts/shell.md`](docs/design/v3/layouts/shell.md));
   - (3) ~~the wordmark overflows at 200% text on a 320 px screen~~ (a11y M5): closed; measured in 3a's baseline at 0 px
     in English and Urdu on Today, the record, the story and search (`measurements/phase-3a.md`);
   - (T-084) a photograph's `alt` is its credit alone ("Photograph: {outlet}"), because the API carries no caption:
     it says who, not what, so 1.1.1 is not met until the caption arrives (photograph.md Open 3; a11y M7);
   - (3) ~~review M9 and L8~~: closed as built in 3a, no change (`directions/d/review.md`). M9: 176 px is the chosen
     comp's and §Type's `hero-d`, and the day already sits 28 px after the wordmark. L8: the edition line stays after
     the rows (`pages/today.md`); above the cover it would push the headline and row 2 down on every phone;
   - (3) ~~the light photograph at desktop bleaches (review M13)~~: closed in 3a. From 1280, in light, Today's cover
     takes the record band's shorter ramps: over the 21 photographs at 1440 the share shown at its own tone went 0.26 →
     0.41 and the headline stays at least 5.14. From 1024 the same ramps put the headline at p5 2.04, so 1024 to 1279
     keeps the cover's mask: with the masthead fade it reads at least p5 4.78 (least 3.55: large type, 3:1 holds);
   - (3) ~~H2, six lenses break the desktop masthead~~ (QA): holds as built. At 1024, 1280 and 1440 the five stay one
     312 × 44 row in the 88 masthead, nothing scrolls sideways, and six lenses take the compact form, 139 wide;
   - (3) ~~whether desktop gives the bar more room~~: closed in 3a, it does not (R6). A lens set wider than
     `component.bar.max-width-desktop` takes the compact form on desktop, by fit; six lenses do at 1024, 1280 and 1440;
   - (4a) values in D's CSS with no token yet: the timeline node, the in-bar ring's inset and
     corners, the sheet's maximum height, the toast's offset above the bar;
   - (4a) every state a component spec marks "not yet drawn in D" (in `docs/design/v3/components/`): the gallery
     draws them;
   - (4b) the drop's specular highlight has no rule beyond "one specular, top left": its size and strength are
     measured (it reads as a stray dash in dark, review L2) but not ruled;
   - (T-046) spec 01's Copy line says "Record, lens and coverage do not appear" in reader copy, while the bar is
     named "Lens": the reader vocabulary is T-046's to settle;
   - (T-084) the live API's lens ranking must not reorder anything once a lens is chosen: a T-084 blocker.
   - (3) ~~Share's status line on the story page only~~: closed in 3a. It hangs under the top bar on the record, the
     story and Today's views; pressing Share moved the `h1` 0 px in 50 of 50 loads, and the line clears the heading
     by at least 5 px at every width measured (320 at 200% text, 390, 768) (`components/share-card.md`; its Open 8, the alert inside the status,
     stays open for the 4a screen-reader pass);
   - (4b) the scores' misses that phase 3 was given, each unchanged by 3a (the phone is untouched): Today's pieces of
     text 37 (aim 24); type styles 9 on Today and the story (aim 8); sizes 6 on Today and the record (aim 5); the first
     headline on Today at 360 × 640 at 46.7% (limit 40%). Open: carried to 4b;
   - (4b) the phone on its side: the first headline in Hindi and Urdu at 41 to 42% (a story, 667 × 375; Urdu 41% at
     844 × 390) and in Kannada at 50 to 52% (a record and a story, 667 × 375, the five on a second line), and 640 × 360 a record and a story at 52 to 53%, 568 × 320
     a record 44%, a story 46%, Today 42%; limit 40%.
     Open: carried to 4b (`layouts/shell.md`);
   - (4b) Today's first headline at 600 to 759: 43% at 600 × 900 and 42% at 759 × 900 (limit 40%), the cost of the
     16:9 photograph strip that keeps heads in frame. Open: carried to 4b;
   - (T-083) spec 05 still allows `9+` on Following; v3 forbids it (`components/navigation.md`; ruling P9), and its
     "height is not consulted" meets F2's under-480-high form (spec 05 is not edited);
   - (4b) an Urdu headline inside an English page aligns to the page's start edge, as the tokens.css rule builds it
     (critic L2); the empty band beside Today's hero figure at 1440 (critic L6);
   - (T-040) margin tokens per class: only `margin-medium` exists (`layouts/shell.md`).
5. **From T-082-i unit 2a** (`docs/design/v3/interaction/`):
   - the founder's answer to the glass question (request 20261220-171455); an answer for more glass changes only the
     material tokens and Material's list of glass surfaces (decision 120);
   - the weak-device gate and the 12 px blur on a real ₹8–10k Android phone and an iPhone: unmeasured; the blur cost so
     far comes from a software-rendering proxy (`interaction/README.md`, Not measured);
   - the five in the band at medium: comp C carries them there, Size classes keeps them in the masthead row; settled
     with `layouts/shell.md`, which is not yet brought to decisions 118 and 120 (the band from 1024, the five on a
     phone);
   - the press tone of a wide row (6%), the main button's hover (86%), the switch knob's squash and the anchored
     panel's 0.97 are written CSS with no token: the prototype's second token sweep settles them.
