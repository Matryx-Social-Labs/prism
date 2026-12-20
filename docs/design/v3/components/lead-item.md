# Lead item

## Purpose

The lead item is the cover of the edition: the day's first happening, drawn large. It carries the publisher's
photograph when there is one, dissolving into the ground, then where it stands in the edition ("1 of {n}"), the
headline, whose headline it is, the count of outlets as the page's one large figure, and the languages in their own
scripts. With no photograph it is type on the ground and the figure grows. The same block opens one happening in
the edition's sequence and fills search's detail pane. Its one claim is how many outlets carried the happening; every
other part sits around that figure.

## References

File: `~/prism-program/design-refs/components/lead-item.md` (7 mobile, 7 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | MLS | the photograph dims into black under the headline, the body on black | the centred long headline |
| mobile | Spotify | the picture fades to near-black under the title | the colour wash sampled from it |
| mobile | Apple Weather | one large light figure with what it means beneath is the screen | the icons |
| mobile | Lloyds Mobile Banking | a type-only cover when there is no picture | the bank chrome |
| mobile | WHOOP | a hero figure on black | the ring |
| desktop | Julienne | a serif display title on a warm dark ground | the orange call to action |
| desktop | Matter | a text column never stretched to the window | nothing |
| desktop | Perplexity Discover | the lead bigger than the rest, a count on it | the side rail |
| desktop | Kraken | a hero figure with one line under it | the order panel |

**Phone and desktop.** On a phone the photograph fills the top and dissolves downward into the ground; the text
starts over its lower part; the quote is dropped when there is a photograph, so row 2 starts on the first screen
(DESIGN.md Numbers; spec 01, Decided #2). From 1024 the photograph lights the top right under the masthead and
dissolves left and down; the text column is `component.cover.text-width`; the quote shows; from 1280 the lead's Reader
brief adds its first whole sentence and the way to its reports. No web reference dissolves a news photograph into
black (the design-refs file says so); the web dissolve is taken from the mobile pattern.

## Anatomy

DOM order (ui.js `UI.cover`): `article.cv` > `figure.cv-img` (`img`, no figcaption) > `div.cv-t` (`p.pos`,
`a.open > h2.head`, `p.whose`, `div.cnt` (`div.fig-c[role=img]` > `.fig-n` + `.fig-t`; `.lreads`), `p.langs`,
`p.state` one source, `figure.qt`, desktop `.td-lb`).

| part | token |
|---|---|
| photograph | [`photograph.md`](photograph.md) holds its rules; here its placement: height `component.cover.photo-height`, from 1024 `component.cover.photo-height-desktop`; filter `semantic.{theme}.img`; mask `component.cover.dissolve` (gone where the position line starts), from 1024 `component.cover.dissolve-desktop`, mirrored right to left |
| no photograph (`.cv--bare`) | no plate, no placeholder, no gradient; the text starts 36 px under the top (system.md §9; no token, Open) |
| position line (`p.pos`) | `{k} of {n}` and the credit "Photograph: {outlet}" on one line, on the ground, `semantic.role.mono` size, `primitive.fontFamily.text`, `ink-2`; from 1024 gap `primitive.space.6`. The credit is `aria-hidden`: the `alt` says it once |
| headline | `semantic.role.head` (phone), `semantic.role.head-d` (from 1024); record 500; another script steps `6` · `8` at `primitive.lineHeight.indic-head` · `indic-head-desktop`; Urdu 400 at `urdu-head` · `urdu-head-desktop` |
| whose headline | `semantic.role.meta`, `ink-3`, tight under the headline and apart from the count |
| count | [`count-and-meta.md`](count-and-meta.md): `.fig-n` at `semantic.role.fig` (phone), `fig-d` (from 1024, with or without a photograph), `fig-bare` (no photograph, under 1024 only); `.fig-t` at `semantic.role.ui`; `primitive.space.6` above |
| lens mark | under the count, never inside its sentence: the pane and `{Lens} reading` at `semantic.role.ui`, `primitive.space.2` above |
| languages | `p.langs`: `{l} languages` in ink, then each name in its own script in `ink-2`, `semantic.role.small` (from 1024 `semantic.role.ui`) |
| one source | k = 1: "One source so far" with its ring mark in the count's place, said once; no figure and no sentence repeat it (DESIGN.md Numbers) |
| quote | `figure.qt` (the quote spec); hidden on a phone when there is a photograph |
| lead brief, from 1280 | `.td-lb`: `.bnote` "Written by software from the {k} reports below", `.td-lbt` its first whole sentence, `.more-link` "Who reported it · {k} outlets" |

## Variants

- **With a photograph** (`.cv`): the dissolve, the credit on the ground beside "{k} of {n}", never on the picture
  (the phone mask ends where their line starts, [`photograph.md`](photograph.md)).
- **No photograph** (`.cv--bare`, `?photo=0`): type on the ground; the figure at `semantic.role.fig-bare` under
  1024, shrinking below its step where a three-digit figure would pass the edge (`min(…, 52cqi)`); from 1024 it
  stays `fig-d` (measured 184 px at 390, 176 at 1440, phase-2b §9). A photograph that fails to load turns its
  block into this form (`UI.photoFailed`): its credit goes, "{k} of {n}" stays (ruling A1), and the headline moves
  up once, 144 px at 390 and 0 at 1440 ([phase-2c.md](../measurements/phase-2c.md), Photograph and masks).
- **The lead on Today** (`.td-front`): `h2.head` links to step 1 of the sequence; "1 of {n}".
- **One happening open** (`article.td-seq`, named by its headline, described by `{k} of {n}`): the same block for
  item k, always with its quote, then the brief, the way to the record and the story with Follow (pages/today.md).
  The headline links to the record.
- **Search's detail pane** (from 1280, `.detail .cv`): headline at step `7`, figure at `hero`, photograph
  `component.cover.photo-height-pane`, mask `component.cover.dissolve-pane`.
- **Under a lens**: the figure re-inks in the lens hue and "{Lens} reading" appears under it, only when the chosen
  lens reads the happening.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`lead-headline`: the lead's headline link and its whose line, the story row's family at the cover's size). Its press
is the row's tone, instant, with no scale, held at least `--t-press-min`. Reduced motion changes nothing here: the
headline does not move.

| state | what it looks like | prototype |
|---|---|---|
| default | as Anatomy | the `lead-headline` block; D's `today.html`, `?photo=0`, `?view=seq` |
| hover | gated to `(hover: hover) and (pointer: fine)`: the headline underlines (`--underline`, offset `--underline-offset`, `currentColor`); nothing else changes | [hover](../interaction/prototype.html?pin=lead-headline:hover) |
| pressed | the ink tone at `--flood-row` over the headline block, instant, no scale, held at least `--t-press-min` (as a story row, decision 127) | [pressed](../interaction/prototype.html?pin=lead-headline:pressed) |
| focus | the `--ring` ink ring round the headline block (`.cv-t a.open` is a block), offset `--ring-offset`, with its `--ring-halo` ground halo, so whatever lies under it (the photograph) is never the ring's neighbour | [focus](../interaction/prototype.html?pin=lead-headline:focus) |
| disabled | does not apply: no reading component is ever disabled (README 20); what is missing is left out | |
| busy | does not apply: the cover arrives with the edition; a photograph still loading shows the ground, then appears with no fade | |
| selected | does not apply: a headline is opened, never chosen; in search's pane the chosen result is marked on its row | |
| done | does not apply: the headline navigates; the page it opens is the result | |
| empty | no lead is drawn when the edition is empty ("No edition today.", see [`edition-item.md`](edition-item.md)); each missing part is left out: no photograph, the bare form; no quote, nothing | D's `?state=empty`, `?photo=0` |
| error | does not apply — on its own: the headline fails with its edition. A failed edition draws no cover, only its error line and Try again; a failed photograph becomes the bare form, without its credit | D's `?state=error`; the failed photograph on `d/components-2c.html`, section F |

Arrive and leave do not apply: the cover sits in the page.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; the bare figure shrinks below its step (measured target 280 × 151 at 320, phase-2b §2) |
| compact | one column; photograph at `component.cover.photo-height`; no quote with a photograph; target 350 × 113 at 390 |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) (728 × 76 at 768) |
| expanded | the photograph top right at `photo-height-desktop`, dissolving left and down; text column `component.cover.text-width`; the quote shows |
| expanded-wide | the cover's two parts: text left, the photograph and the rows right; the lead brief shows (target 620 × 179 at 1440) |

## Content rules and limits

- The headline wraps and is never cut; `text-wrap: balance`.
- The count's sentence holds at most 15 characters a line beside its figure, 22 in another script or right to left
  (DESIGN.md Reading measure); it wraps under the figure when the two do not fit.
- The `alt` is the publisher's caption verbatim with its `lang`, else "Photograph: {outlet}"; never generated, never
  empty. The credit sits on the ground and is said once ([`photograph.md`](photograph.md)).
- The brief's sentence is whole, never cut mid-word.
- Devanagari and Kannada headlines: 1.42 on a phone, 1.35 from 1024; least clear ink gap 6 px over the Indian
  scripts on a cover or record (Telugu at 768, phase-2b §1).
- Urdu headline: 2.2 under 1024, 2 from 1024; least clear gap 10.74 / 9.01 / 3.8 px at 320 / 390 / 768, 4.89 at 1440
  (phase-2b §1, after the phase's own fixes).
- In Hindi, Kannada and Urdu the count's clause comes first and the figure last, on screen, in the DOM and in its
  accessible name (the DOM puts the clause first: D's `UI.count`).
- Right to left: the dissolve and its mask mirror (phase-2b §5); the photograph keeps the page margin at the
  screen's edge; figures stay left to right.
- A headline or quote in the other direction keeps its `dir` and aligns to the page's start edge (`text-align:
  match-parent`), so it stays with the cover's text column (phase-2b §9).

## Accessibility

- **Role and name.** `article`; the headline is the one link (`h2.head` on Today, the sequence's `h2`; search's in
  its pane). The count is one `role="img"` named `{k} of the {N} outlets Prism reads`; at k = 1 there is no image
  and "One source so far" is read once. The languages carry their `lang` and `dir`. On Today the lead stands
  before the list `Today's edition, stories 2 to {n}` (spec 01, item 4 as amended).
- **Keyboard.** The headline link is the cover's first Tab stop after the lens bar; the quote has none.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`).
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` keeps the headline clear of the floating bar.
- **Target and gap.** The headline link is at least 44 px high (smallest 113 px); 135 px to the first row
  (phase-2b §2).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320, 195 css px or 200% text; the languages line wraps
  to 5 lines at 320 with 200% text (phase-2b §4). Under the 1.4.12 text spacing at 390 in en, hi and ur, Today
  shows no sideways scroll, no clipped and no overlapping text (phase-2b §9).
- **Contrast** (dark · light): the headline, the credit and "{k} of {n}" on a phone now stand on flat ground, no
  picture pixel under them: headline 16.63 · 16.30, credit and "{k} of {n}" 8.37 · 6.85 (before the phone mask
  moved: headline 15.95 · 15.32 min, credit 6.68 · 5.39 min, [phase-2c.md](../measurements/phase-2c.md), Fix
  round); desktop credit 8.37 · 6.85 (system.md §3); figure and
  sentence, ink on ground 16.63 · 16.30; whose, ink-3 on ground 5.83 · 5.27; language names, ink-2 on ground 8.37 ·
  6.85 (DESIGN.md contrast table).
- **Reduced motion.** The re-ink and the lens mark are instant. No photograph fades in (phase-2b §7).

## Right and wrong uses

Right:
- The day's first happening as the cover, its photograph dissolving into the ground, "1 of {n}" and the credit beside.
- The no-photograph cover: type on the ground, the figure grown.
- The same block for item k in the sequence, with its quote and brief under it.
- "{Lens} reading" under the figure when the chosen lens reads the lead.

Wrong:
- A placeholder, plate or gradient where the photograph is missing.
- The credit or "{k} of {n}" printed on the photograph on desktop.
- A photograph that fades in, or a cover drawn as a card with a box round it.
- A second large figure (days, developments) beside the count.
- The lens mark inside the count's sentence.

## Native note

- **Dissolve.** A mask over the image (iOS `mask` with a `LinearGradient`; Compose `drawWithContent` with a
  `BlendMode.DstIn` gradient); one vertical fade on a phone, both on a tablet (pages/today.md).
- **Figure.** Dynamic Type grows the sentence, not the large figure (pages/today.md); the figure is drawn with
  lining figures in the record's light weight.
- **One image.** The figure and its sentence are one accessibility element with the sentence as its label.
- **Re-measure on a device:** the dissolve's stops on OLED black; text over a real photograph; a 120 pt Newsreader
  figure at 3x; Indic marks clipped by a layer that is fading (seen before on iOS).

## Open

- No token: the bare cover's 36 px top, the phone's −58 px overlap of text on the photograph and `.pos`'s 10 px gap
  (phase 4a).
- "Written by software from the {k} reports below" prints with no reports below it on desktop (review L9; T-046).
- D's data carries no publisher captions, so every `alt` in D is the credit; the caption comes from T-038's document.
- The lead's story line (`Part of · {story} · {d} developments`) is on spec 01's items; the cover prints it only
  in the sequence (T-051).
- The light photograph at desktop still bleaches (review M13): closed in 3a from 1280 (F1), see [`photograph.md`](photograph.md).
