# Quote

## Purpose

A quote prints the exact words someone said, as one outlet printed them, with who said them and where they were
printed. It is verbatim or absent (DESIGN.md, Fixed truths): the speaker and the outlet travel with every quote, in one
attribution form, with the time when the data has one, and a quote that cannot carry its speaker and outlet is not
shown. A quote is printed in the language the article printed it; there is no translated quote in the system.
Reported speech (what an article says someone said, without their words in quotation marks) uses the same attribution
but is labelled and never set as a quote.

**Where a quote appears, and nowhere else:** the edition's lead (on desktop, and on a phone's cover without a
photograph), each happening of the edition's sequence (`?view=seq`, one quote, the item's own), and a record's "Exact
words" (every quote), and an entity hub's "What {name} said" (phase 3b-i, README 111: the same form, no card). Rows 2
to n of the edition carry no quote: their quote is in the sequence, as the lead's is (spec 01, amended 2026-12-11).
Never on a chart row, a timeline item, a search result or search's pane, and never between a hub's rows.

## References

File: `~/prism-program/design-refs/components/quote.md` (5 mobile, 5 desktop, and a second pass). Caveat kept from the
file: no reference shows an outlet or a time on a quote. Both are this product's rules, not borrowed patterns.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Particle News | the speaker named with every quote; the count of quotes in the section's heading | the generated context sentence under each quote (not verbatim) |
| mobile | Tolan | quotation marks around the words; the attribution small and under them | the full-screen treatment |
| mobile | Blinkist | the source on its own line, apart from the words | the card and its buttons |
| mobile | Life Reset | a quote inside the reading flow, with little ceremony | the dash before the name (a dash used as decoration) |
| desktop | The New York Times | verbatim words with the speaker named beside them | the quote run inside prose: ours stands as its own block |
| desktop | Hims | the words, then the name, then the role | the dash |
| desktop | Tripadvisor | the attribution closes the same block as the words | the coloured band and the handle |
| desktop | Superhuman Docs | the quote marked as quoted without colour | the side rule: a line carries one meaning here, and the hung opening mark marks the quote |

**Phone and desktop.** On a phone the quote takes the column's width at its step and the attribution wraps under it
(two lines, more in Kannada). On desktop it stays in the reading column (`component.shell.column`; on a cover
`component.cover.text-width`) at the same step (`semantic.role.quote-d` is step 5, as on the phone), so it never
becomes a display piece. On a phone, Today's cover drops the lead's quote when the lead has a photograph; the quote is
one tap away in the sequence and shows on desktop (DESIGN.md, Numbers; spec 01 Decided #2). The same attribution form
holds on both.

## Anatomy

DOM: `figure.qt` > `blockquote[lang]` > `figcaption` (`b` speaker, the role, `bdi` language · outlet, `span.mono`
time). Reported speech: `div.said` > `p.label` > `p[lang]` > `p.cap` (the same attribution; the label first, Open 2).

| part | token |
|---|---|
| space above | `primitive.space.6` on a cover or a happening; in a record's "Exact words" `primitive.space.7` between quotes, `primitive.space.4` before the first (DESIGN.md Spacing: one attribution never runs into the next opening mark) |
| the words, Latin | `primitive.fontFamily.record`, italic, `primitive.fontWeight.text`, `semantic.role.quote` (`quote-d` from 1024); leading 1.36 and the hung opening mark (−0.38em) have no token (Open 1); `text-wrap: pretty`; colour `semantic.{theme}.ink` |
| the words, another script | upright, `primitive.fontSize.4`, leading 1.6 (the value of `primitive.lineHeight.indic`, written raw in D, Open 1); no hung mark |
| the words, Urdu | upright, `primitive.fontSize.4`, `primitive.lineHeight.urdu-quote`, weight 400 |
| marks | the opening and closing quotation marks are part of the words' text |
| attribution | `figcaption`: the text voice, `semantic.role.meta`, `semantic.{theme}.ink-2`; 10 px above it and leading 1.5 have no token (Open 1) |
| speaker | `b` in `semantic.{theme}.ink` at `primitive.fontWeight.text`: the speaker is told by ink, not weight, so Urdu (400 everywhere) keeps the cue; then ", " and the role |
| source line | after a line break: `bdi` holding the language's own name (with its `lang`, only when it is not the interface language) · the outlet's name in its own `bdi` (`lang="en"` when it is in Latin letters); then the time, `semantic.role.mono` in `semantic.{theme}.ink-3`, `dir="ltr"` |
| reported speech | `p.label` "Reported, not a direct quote"; `p[lang]` in the text voice at `semantic.role.body`, `primitive.lineHeight.latin-body`; `p.cap` the attribution |

## Variants

- **Direct, Latin.** The record's italic with the hung mark.
- **Direct, another script.** Upright (italic is for Latin quotes only), at step 4, in its script's leading, with
  its `lang` and `dir`.
- **Reported speech** (a record only). Body text with its label and the same attribution; no quotation marks, no
  italic, no hung mark. The lead and the sequence carry direct speech only (spec 01, rule 6).

There is no translated variant. A quote is printed in the language the article printed it, whatever the interface
language; the attribution names that language in its own script when it is not the interface's.

Where it sits (Purpose): the lead and each sequence happening carry the item's one direct quote, with air above and
below it; a record's "Exact words" carries every quote in the data's order under the sentence "Only words found
exactly in the article are shown."; an entity hub's "What {name} said" carries the quotes of page one, newest first,
40 apart (`primitive.space.7`, `primitive.space.4` before the first), with `{k} of {n}` and "from the latest {w}
stories" in its sub-line when they apply. On the hub the attribution starts at the outlet: the section's heading
names the speaker, so no quote repeats him, and the hub still carries one speaker per quote. Under each quote "From
{event}" links to the record it came from. Reported speech keeps its label there too. From 47.5rem the section sits in
the hub's second track ([`../pages/hub.md`](../pages/hub.md)).

## States

| state | what it looks like | in D |
|---|---|---|
| default | the words, then the attribution, as Anatomy | drawn (record, sequence, the lead on desktop, the entity hub, component sheet: Quote) |
| hover | does not apply: the quote and its attribution are text, with no link ([phase-2b.md](../measurements/phase-2b.md) §2) | |
| pressed | does not apply: nothing in it is a control | |
| focus | does not apply: nothing in it takes focus; it is read in DOM order | |
| disabled | does not apply: no reading component is ever disabled (DESIGN.md, Numbers); a quote that cannot be shown verbatim is left out | |
| busy | does not apply: it arrives with its record; the record's loading holds its section's place | |
| selected | does not apply: a quote is never chosen | |
| empty | no quote in the data: nothing is drawn, no section head and no placeholder (spec 01, rule 6; record.md) | drawn: records without quotes have no "Exact words" |
| error | does not apply: a quote fails with its record and nothing partial is drawn | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the column less the gutters; the attribution wraps (Kannada at 320: 3 lines, [phase-2b.md](../measurements/phase-2b.md) §4) |
| compact | as compact-narrow; Today's cover with a photograph carries no quote (D-24) |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | inside the record's left column or the cover's text column; the same step as the phone |
| expanded-wide | as expanded; the cover in search's pane carries no quote |

At 200% text the words and the attribution grow (rem) and wrap; nothing clips ([phase-2b.md](../measurements/phase-2b.md) §4: 0 px sideways scroll on
the record in every mode).

## Content rules and limits

- **Verbatim or absent**, to the article that printed it: never trimmed, never joined, no ellipsis inside, no "more".
  DESIGN.md and D fix no length limit; a long quote wraps.
- **Speaker and outlet are required.** A quote without a speaker or without its outlet is left out. The role is
  printed when the data has one; the time when the data has one. On an entity hub the speaker is the section's
  heading ("What {name} said") and is not repeated in each attribution.
- **The article's language.** The words are printed as the article printed them; Prism never translates a quote. The
  language's own name is printed only when it is not the interface language, in its own script with its `lang`.
- **Reported speech** is labelled before its words and never set as a quote.
- **Devanagari and Kannada.** Upright at step 4, leading 1.6; the attribution in the text voice keeps the 15 px floor.
- **Other direction.** Words that run the other way from the page keep their own `dir` but align to the page's start
  edge, with their attribution (`text-align: match-parent`; [phase-2b.md](../measurements/phase-2b.md) §9).
- **Urdu and right to left.** The words carry `dir="rtl"` at `primitive.lineHeight.urdu-quote`, the least leading
  that keeps 2 px of clear ink at 320, 390, 768 and 1440 (least 2.0 px, at 390; `urdu-head` left 0 px there; [phase-2b.md](../measurements/phase-2b.md) §9). The
  attribution keeps the page's direction; a Latin outlet name inside an Urdu line is isolated by `bdi` with
  `lang="en"`; the time stays left to right. Urdu sets at 400 throughout, so the speaker is ink.
- **Worst case.** A Kannada attribution of 100 characters: 3 lines at 320, 7 at 200% text ([phase-2b.md](../measurements/phase-2b.md) §4),
  wrapping whole words, never cut.

## Accessibility

- **Structure.** `figure` holding `blockquote` and `figcaption`: the words and their attribution are read together.
  Reported speech is a paragraph, never a `blockquote`, so assistive technology does not announce it as a quotation;
  its label comes first, so the reader hears that it is reported before the words.
- **Language.** The words carry `lang` (and `dir`); so does the language's name in the attribution, and an outlet's
  name in Latin letters carries `lang="en"`. A name in another script keeps the line's `lang` (Open 4).
- **Keyboard, focus, targets.** None: a quote holds no control ([phase-2b.md](../measurements/phase-2b.md) §2), so it adds no Tab stop.
- **Contrast** (dark · light): the words, ink on ground 16.63 · 16.30 (DESIGN.md); the attribution, ink-2 on ground
  8.37 · 6.85 ([phase-2b.md](../measurements/phase-2b.md) §3); the speaker, ink on ground 16.63 · 16.30; the time, ink-3 on ground 5.83 · 5.27
  (DESIGN.md).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320 or 200% text ([phase-2b.md](../measurements/phase-2b.md) §4). With text spacing
  overridden at 390 (en, hi, ur), the record has no sideways scroll, no clipped text and no overlapping text
  ([phase-2b.md](../measurements/phase-2b.md) §9).
- **Reduced motion.** Nothing in a quote moves.
- **Forced colours.** The words and the attribution become CanvasText; the italic and the hung mark survive, and the
  speaker's ink cue is lost (the speaker still comes first, before the comma).

## Right and wrong uses

Right:
- A record's "Exact words": every quote in the data's order, 40 px apart, each with its own attribution.
- One direct quote on a happening in the sequence, in the language it was printed in.
- A Hindi quote upright at step 4 with the language named in its own script in the attribution, on an English page.
- Reported speech as body text under "Reported, not a direct quote".
- An entity hub's "What {name} said": every quote of page one in this form, each with "From {event}" under it.

Wrong:
- A quote cut to fit, or with words added or joined.
- A quote on rows 2 to n of the edition, or a quote Prism translated.
- A quote with no speaker, or with the speaker but no outlet.
- Reported speech in quotation marks or in italic.
- An italic Devanagari, Kannada or Urdu quote; a side rule, a tinted band or a lens hue on a quote.

## Native note

- **Type.** Latin italic only (`.italic()`; Compose `FontStyle.Italic`); other scripts upright. The hung mark: iOS a
  paragraph style whose head indent is the mark's width with the first line at 0 and the text view shifted back by
  that width; Android `LeadingMarginSpan` with a negative first-line margin. Words in the other direction take the
  layout direction's natural alignment (`.natural` on iOS, `TextAlign.Start` in Compose), not their own.
- **Semantics.** Neither platform has a quotation role: the words and the attribution are two text elements read in
  order, with the quote's language set (`accessibilityLanguage`, Compose `LocaleSpan`).
- **Gestures.** A long press offers Copy quote with its attribution, verbatim and never trimmed (record.md).
- **Re-measure on a device:** Nastaliq at `urdu-quote` in a native text view; the Kannada attribution's wrap at the
  largest Dynamic Type size; the hung mark against the column edge at 3x.

## Open

1. **No token** for the quote's leading (1.36), the hung mark (−0.38em), the attribution's 10 px gap and 1.5 leading,
   or the other-script leading (1.6, raw). Phase 4a, with T-084.
2. **D differs from this spec:** D draws a quote with no speaker (the attribution starts at the outlet), where here
   such a quote is left out; and D prints reported speech's label after the words, where here it comes first.
   Phase 4a.
3. **Words.** The quotation marks are the same curly pair in every language in D; each language's own marks, and the
   final words of "Reported, not a direct quote" and "Only words found exactly in the article are shown.", are
   T-046's.
4. **An outlet name's language.** D marks a name in Latin letters `lang="en"`; the data does not know a name's
   language, so a name in another script keeps the line's. Real name languages come from the API. T-046 and phase 4a.
5. A quote in forced colours: not yet drawn in D: gallery, phase 4a.
6. **A Marathi candra A** typed as U+0905 U+0945 draws a dotted circle in every shaper. The entity hub draws it as
   U+0972 at display only (README 115). Selecting and copying the displayed text copies that rendering. The
   stored quote keeps the outlet's original sequence. The record, sequence and app need the same display treatment
   before quotes ship on hubs (phase 4a, T-083).
