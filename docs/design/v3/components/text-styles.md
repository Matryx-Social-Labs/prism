# Text styles

## Purpose

Text styles set every word on a screen in one of three voices, so a reader can tell what kind of thing they are
reading before they read it: the record (Newsreader and the per-script Noto Serif) for what was reported and counted,
the text voice (Anek) for everything read or tapped, and mono (Geist Mono) for provenance only. A text style is a
role (a headline, the count, a fact line), never a free choice of size: twelve steps, four weights, three leadings a
script, and nothing outside them. The same role sets correctly in each of the thirteen scripts Prism reads.

## References

File: `~/prism-program/design-refs/components/text-styles.md` (7 mobile, 7 desktop; no Indic or Arabic-script news
page exists in Mobbin, so non-Latin type follows DESIGN.md and D's own specimens, not a reference).

| platform | app | taken | left |
|---|---|---|---|
| mobile | The New York Times | three steps by size and tone: headline, then smaller words, then the quietest facts | the light ground; the deck |
| mobile | Matter | everything about a piece in one muted line under the headline | the caps eyebrow over the headline (DESIGN.md has no eyebrows) |
| mobile | South China Morning Post | body copy lighter and looser than the headline, readable at length on black | raw links in text |
| mobile | Bloomberg | scale does the ranking; the fact line holds a time and a count only | the ticker strip, red chips |
| desktop | Quartz | the full ladder on a dark ground with one fact row | the centred headline, the category tag |
| desktop | The New York Times | few sizes, a narrow column | the italic headline (italic is for Latin quotes only) |
| desktop | Matter | the measure held near 60 to 70 characters | the video pane |
| desktop | Perplexity | a count of sources inside the fact line | the widget column |

**Phone and desktop.** The roles are the same; three of them step up from 1024: the count (`hero` to `hero-d`), a
headline (`7` to `9`, another script `6` to `8`) and the cover's text column (`component.cover.text-width`). Every
other role keeps its step. Prose never runs wider than `component.shell.column` on either.

## Anatomy

A text style is four values. Each role below names them by token.

- **Family:** `primitive.fontFamily.record`, `.text`, `.mono`; in an Urdu page mono falls to `.mono-urdu`.
- **Size:** a step of `primitive.fontSize` (`1` to `9`, `hero`, `hero-d`, `hero-bare`) through its role alias in
  `semantic.role.*`.
- **Weight:** `primitive.fontWeight.light` (300), `.text` (400), `.mid` (500), `.strong` (600).
- **Leading:** `primitive.lineHeight.latin-page`, `.latin-body`, `.latin-meta`; `.indic` and `.urdu` replace them in
  those scripts. A control's label (a button, a chip, a destination, a top-bar control) takes the control leading
  (1.3) in Latin and the script's own under `:lang()`, never a fixed 1 or 1.2. The headline leadings in the other scripts have tokens: Indian scripts `primitive.lineHeight.indic-head` (1.42),
  `.indic-head-desktop` (1.35 from 1024), `.indic-row` (1.55, a row); Urdu `.urdu-head` (2.2 under 1024 and on every
  row), `.urdu-head-desktop` (2 from 1024), `.urdu-quote` (2.3, a quote) and `.urdu-report` (2.35, a report's
  headline on a record); each is the least that keeps 2 px of clear ink between lines, measured gaps in
  [phase-2b.md](../measurements/phase-2b.md) (§9 for the fix round). The record's other leadings have no token: see
  Open.
- **Colour:** `semantic.{theme}.ink` (headlines, figures, controls), `.ink-2` (labels, the languages, secondary
  words), `.ink-3` (facts, whose headline, times). A lens hue (`semantic.{theme}.lens.<slot>.hue`) reaches text only
  where DESIGN.md's Colour rules allow: "{Lens} reading", the scope's lens name, the count of a happening the chosen
  lens reads, and that lens's brief label.

## Variants

The roles, as DESIGN.md's Type table fixes them. Size is phone · desktop where it differs.

| role | size alias | face, weight / leading | colour |
|---|---|---|---|
| the count | `semantic.role.fig` · `fig-d`; `fig-bare` with no photograph | record 300, opsz 72, −0.045em / 0.8 | ink, or the lens hue |
| a headline | `semantic.role.head` · `head-d` | record 500, −0.014em / 1.08 (desktop −0.02em / 1.03) | ink |
| a headline in another script | step `6` · `8` | record 500 / 1.42 (desktop 1.35); Urdu 400 / 2 (desktop 1.9); no letter-spacing | ink |
| a quote | `semantic.role.quote` | record italic 400 / 1.36, opening mark hung −0.38em; another script upright at step `4` / 1.6, Urdu / 2.15 | ink |
| the brief | `semantic.role.brief` | record 400 / 1.55, `text-wrap: pretty` | ink |
| a row's headline | `semantic.role.row`; another script step `3` / 1.55, Urdu / 2 | record 500 / 1.26, `text-wrap: balance` | ink |
| a row's count · "outlets" | `semantic.role.row-n` · `semantic.role.meta` | record 300 / 0.9 · text 400 | ink or the lens hue · ink-3 |
| a section's name | `semantic.role.brief` | text 600 / 1.3, over the 2 px ink rule | ink |
| the count's sentence, controls | `semantic.role.ui` | text 400; 600 a button, the chosen lens, a chosen chip, the current destination | ink, ink-2 |
| body | `semantic.role.body` | text 400 / `latin-body` | ink |
| the languages | `semantic.role.small` | text 400 / 1.8, each name in its own script | ink-2 |
| facts, labels, whose headline | `semantic.role.meta` | text 400 (facts) · 600 (labels) / `latin-meta` | ink-3 · ink-2 |
| provenance | `semantic.role.mono` | mono 500, tabular figures | ink-3 or ink |

Only these. A new role is a change to DESIGN.md, not to a page.

## States

| state | what it looks like | where it exists |
|---|---|---|
| default | the role as the table sets it | every page |
| hover | a headline that is a link underlines (`--underline`, offset `--underline-offset`, `currentColor`); a footer link turns ink and underlines; gated to `(hover: hover) and (pointer: fine)` | `a.open:hover`, `.foot-links a:hover`; [pin](../interaction/prototype.html?pin=link:hover) |
| pressed | text that is a link takes the press tone over its whole target, at once: `--flood-press` on a link, `--flood-row` on a row | rows, timeline entries, `.tb`, `.dest`; [pin](../interaction/prototype.html?pin=link:pressed) · [row](../interaction/prototype.html?pin=story-row:pressed) |
| focus | the ring goes round the link's target, not the glyphs; on a row it is drawn on the row; see Accessibility | every link; [pin](../interaction/prototype.html?pin=link:focus) |
| disabled | does not apply: text is never disabled; an unavailable control's text is in `button.md` | |
| busy | the skeleton: `--raised-2` blocks cut square (`primitive.radius.record`), one line high, announced | `UI.loading`; [pin](../interaction/prototype.html?pin=search-result-row:busy) |
| selected | a reader's own selection is `semantic.{theme}.ground` on `.ink`; the current item in a list is ink and weight 600, with the lit seat where the prototype draws one | `::selection`; the rail, search's selected row (on `--flood-hover`); [pin](../interaction/prototype.html?pin=link:selected) |
| empty | one honest sentence; a figure not counted yet prints "Not counted yet" alone, in its place, and keeps its label | `UI.empty`, `UI.figures` |
| error | one line in the text voice with Try again, `role="alert"`; nothing from the failed load is drawn as if it were true | `UI.error`; [pin](../interaction/prototype.html?pin=outlined-button:error) |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the phone steps; the bare count shrinks below `hero-bare` so it never passes the screen's edge (D: `min(step, 52cqi)`); the count's sentence wraps under the figure when the two do not fit |
| compact | the phone steps: `fig`, `head`, a headline in another script at step `6` |
| medium | the phone steps, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | `fig-d`, `head-d`, a headline in another script at step `8`; the cover's text column `component.cover.text-width` |
| expanded-wide | as expanded |

All sizes are rem at a 16 px root, so a reader's text size applies. D's CSS states them in px: see Open.

## Content rules and limits

- **Measure.** Prose (body, the brief, its points) never runs wider than `component.shell.column`. The count's
  sentence holds at most 15 characters a line beside its figure, 22 in another script or right to left.
- **Wrap, never cut.** Headlines set `text-wrap: balance`, prose `pretty`. No text style uses an ellipsis or a line
  clamp (D uses none). A brief shown in part ends on a whole sentence, never mid-word. A state beside a fact line is
  never cut short.
- **Figures.** Four- and five-digit figures are grouped and wrap whole. Figures and times stay left to right in every
  script (`dir="ltr"` on the figure).
- **Floors.** Latin and mono never under step `1`. Indian scripts (hi, mr, kn, or, as, bn, ta, te, ml, gu, pa) never
  under 14 px: step `1` and its aliases become step `2`, and text-voice lines set at `primitive.lineHeight.indic`.
  Urdu never under 16 px: steps `1` and `2` become step `3`, weight 400 at every role, text-voice leading
  `primitive.lineHeight.urdu`. A run in another script inside a line keeps its own floor.
- **Marking.** Every run not in the interface language carries `lang`, and `dir` where it runs the other way. Latin
  names and digits inside Urdu are isolated (`bdi`). No letter-spacing and no capitals on a non-Latin script.
  Italic is for Latin quotes only.
- **Worst cases** (D's `?stress=1`): a long Malayalam outlet name in a fact line; a five-digit count; a long Urdu
  headline among Latin rows; a three-digit bare count in Urdu at 320 (fixed in D by the shrinking figure).

## Accessibility

- **Structure.** One `h1` per page, its first heading; a rail's title is a label, not a heading. The count and its
  sentence are one image with one label to a screen reader.
- **Contrast** (token check, dark · light): ink on ground 16.63 · 16.30; ink-2 on ground 8.37 · 6.85; ink-3 on
  ground 5.83 · 5.27, on raised-2 5.01 · 5.90 (the lowest solid text pair). Lens hues on ground: lowest is the light
  Markets hue at 4.94. Text over the photograph (system.md §3): the credit 6.68 · 5.39, the headline where the
  photograph dissolves 15.95 · 15.32. Under `prefers-contrast: more` ink-3 steps up to ink-2.
- **Text size.** Every size is rem, so 200% text grows every role; nothing that holds text has a fixed height.
- **Focus ring** on a text link: 2 px `semantic.{theme}.focus` (`primitive.stroke.ring`), offset
  `primitive.stroke.ring-offset`, corners `primitive.radius.ring`, with its ground halo
  (`primitive.stroke.ring-halo`). A headline link inside a row draws its ring on the row, so the ring never lands
  on the row's own meta words (measured at 1440 on the link: 2.85 · 3.09 against the meta glyphs, [phase-2a.md](../measurements/phase-2a.md)
  "After"). A headline link is a block, so its ring is always drawn.
- **Focus not obscured (2.4.11).** The floating bar never covers a focused link (`scroll-padding-block-end`).
- **Reflow and text (1.4.10, 1.4.12).** Nothing scrolls sideways at 320 css px; no style uses an ellipsis or a line
  clamp, and no box that holds text has a fixed height, so text spacing overrides wrap text rather than cut it
  (measured after phase 2a at 195 css px and root 200%: page scroll 0; text spacing not measured yet).
- **Reduced motion.** Text never moves on its own. The scope line's words (`primitive.duration.scope`) and the
  count's re-ink (`.ink`) become instant.

## Right and wrong uses

Right:
- A row's headline in the record voice with its outlet in `meta` under it, tight, and the count apart.
- A time in mono (`09:12`), and the figure of an outlet count in the record's light weight.
- A Hindi headline at step `6` with leading 1.42 and no letter-spacing.
- An English summary inside an Urdu page set `lang="en" dir="ltr"`, left-aligned.
- The current destination in ink at weight 600 beside the others in ink-2 at 400.

Wrong:
- A label in mono, or a count of outlets in mono: mono is provenance only.
- A caps eyebrow over a headline, or a deck under it: DESIGN.md has neither.
- A lens hue on prose or a control's word.
- A 14 px size because a line is tight: step `1` or `2`, nothing between.
- A headline cut with an ellipsis to keep rows even.

## Native note

- **Text size.** rem becomes Dynamic Type (iOS) and the font scale (Android). Map each role to a custom size that
  scales with the system setting; the `hero` figures scale less than the sentence beside them (today.md: Dynamic
  Type grows the count's sentence, not the 120 px figure).
- **Fonts.** Bundle the per-script files; the system's fallback is not the same face. The record's opsz axis needs
  a variable font that the platform renders with optical size.
- **Language.** `lang` becomes the run's locale or accessibility language, so the screen reader speaks each script
  in its voice; isolation of Latin runs in Urdu becomes the platform's bidi isolates.
- **Wrap.** `text-wrap: balance` and `pretty` have no exact native equivalent: headline breaks must be checked by eye.
- **Re-measure on a device:** Indic marks clipped by a fading or transitioning layer (seen on a real iPhone, not in
  the simulator); Nastaliq leading and its tallest marks at the largest Dynamic Type size; the 120 px figure at 3x;
  ink-3 on OLED black.

## Open

- The record's leadings (0.8, 0.9, 1.03, 1.08, 1.26, 1.36, 2.15) and the letter-spacings
  (−0.045em, −0.03em, −0.02em, −0.014em) have no token; DESIGN.md states them in the Type table. Tokenise (phase 4a,
  with T-084).
- **D differs from DESIGN.md:** text-voice lines that are not controls fix their own leading in D (`.whose` 1.4;
  `.read`, `.more-link`, `.scope` 1.3), so they do not take `primitive.lineHeight.indic` in Hindi or Kannada
  (gallery, phase 4a).
- The wordmark's family is written as `"Newsreader", Georgia, serif` in D, not the `record` token; it is Latin only,
  so it is the same face (phase 4a: name it by token).
- Indian-script headline leading (1.42, desktop 1.35) to be checked in Kannada, Malayalam and Telugu (DESIGN.md Open
  items, phase 2b).
- Indian-language interface strings are drafts until T-046.
