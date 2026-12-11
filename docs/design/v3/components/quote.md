# Quote

## Purpose

A quote prints the exact words someone said, as one outlet printed them, with who said them and where they were
printed. It is verbatim or absent (DESIGN.md, Fixed truths): the speaker, the outlet that printed the words and the
time travel with every quote, in one attribution form, and a quote that cannot carry its speaker and outlet is not
shown. Reported speech (what an article says someone said, without their words in quotation marks) uses the same
attribution but is labelled and never set as a quote. A quote appears on a record's "Exact words", on one happening of
the edition's sequence, and on the edition's lead where the cover has room for it.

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

DOM: `figure.qt` > [`p.label`] > `blockquote[lang]` > `figcaption` (`b` speaker, the role, `bdi` language · outlet,
`span.mono` time). Reported speech: `div.said` > `p[lang]` > `p.label` > `p.cap` (the same attribution).

| part | token |
|---|---|
| space above | `primitive.space.6` on a cover or a happening; in a record's "Exact words" `primitive.space.7` between quotes, `primitive.space.4` before the first (DESIGN.md Spacing: one attribution never runs into the next opening mark) |
| label, translated only | `p.label` "Translated": the text voice, `semantic.role.meta`, `primitive.fontWeight.strong`, `semantic.{theme}.ink-2` |
| the words, Latin | `primitive.fontFamily.record`, italic, `primitive.fontWeight.text`, `semantic.role.quote` (`quote-d` from 1024); leading 1.36 and the hung opening mark (−0.38em) have no token (Open 1); `text-wrap: pretty`; colour `semantic.{theme}.ink` |
| the words, another script | upright, `primitive.fontSize.4`, leading 1.6 (the value of `primitive.lineHeight.indic`, written raw in D); Urdu leading 2.15, no token (Open 1); no hung mark |
| marks | the opening and closing quotation marks are part of the words' text |
| attribution | `figcaption`: the text voice, `semantic.role.meta`, `semantic.{theme}.ink-2`; 10 px above it and leading 1.5 have no token (Open 1) |
| speaker | `b` in `semantic.{theme}.ink` at `primitive.fontWeight.text`: the speaker is told by ink, not weight, so Urdu (400 everywhere) keeps the cue; then ", " and the role |
| source line | after a line break: `bdi` holding the language's own name (with its `lang`, only when it is not the interface language) · the outlet; then the time, `semantic.role.mono` in `semantic.{theme}.ink-3`, `dir="ltr"` |
| reported speech | `p[lang]` in the text voice at `semantic.role.body`, `primitive.lineHeight.latin-body`; `p.label` "Reported, not a direct quote"; `p.cap` the attribution |

## Variants

- **Direct, Latin.** The record's italic with the hung mark. The edition's lead and the sequence carry only this or
  the next form (spec 01, rule 6: direct speech, in the language it was printed in).
- **Direct, another script.** Upright (italic is for Latin quotes only), at step 4, in its script's leading, with
  its `lang` and `dir`.
- **Translated** (a record only). The label "Translated" over the words. The edition never shows a translated quote
  (spec 01, rule 6).
- **Reported speech** (a record only). Body text with its label and the same attribution; no quotation marks, no
  italic, no hung mark.

Where it sits: a record's "Exact words", every quote in the data's order under the sentence "Only words found exactly
in the article are shown."; one happening in the sequence (one quote, with air above and below it); the lead on desktop
and on the no-photograph cover. Never on a row, never in search's pane.

## States

| state | what it looks like | in D |
|---|---|---|
| default | the words, then the attribution, as Anatomy | drawn (record, sequence, component sheet: Quote) |
| hover | does not apply: the quote and its attribution are text, with no link (measure.md §2) | |
| pressed | does not apply: nothing in it is a control | |
| focus | does not apply: nothing in it takes focus; it is read in DOM order | |
| disabled | does not apply: no reading component is ever disabled (DESIGN.md, Numbers); a quote that cannot be shown verbatim is left out | |
| busy | does not apply: it arrives with its record; the record's loading holds its section's place | |
| selected | does not apply | |
| empty | no quote in the data: nothing is drawn, no section head and no placeholder (spec 01, rule 6; record.md) | drawn: records without quotes have no "Exact words" |
| error | does not apply: a quote fails with its record and nothing partial is drawn | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | the column less the gutters; the attribution wraps (Kannada at 320: 3 lines, measure.md §4) |
| compact | as compact-narrow; Today's cover with a photograph carries no quote (D-24) |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | inside the record's left column or the cover's text column; the same step as the phone |
| expanded-wide | as expanded; the cover in search's pane carries no quote |

At 200% text the words and the attribution grow (rem) and wrap; nothing clips (measure.md §4: 0 px sideways scroll on
the record in every mode).

## Content rules and limits

- **Verbatim or absent**, to the article that printed it: never trimmed, never joined, no ellipsis inside, no "more".
  DESIGN.md and D fix no length limit; a long quote wraps.
- **Speaker and outlet are required.** A quote without a speaker or without its outlet is left out. The role is
  printed when the data has one; the time when the data has one.
- **The language's own name** is printed only when the quote is not in the interface language, in its own script with
  its `lang`.
- **Reported speech** is labelled and never set as a quote; a translation says so (DESIGN.md, Numbers).
- **Devanagari and Kannada.** Upright at step 4, leading 1.6; the attribution in the text voice keeps the 15 px floor.
- **Urdu and right to left.** The words carry `dir="rtl"` and start at the right; leading 2.15 (not measured on the
  quote, for-docs §4 lists it as not ruled). The attribution keeps the page's direction; a Latin outlet name inside an
  Urdu line is isolated by `bdi`; the time stays left to right. Urdu sets at 400 throughout, so the speaker is ink.
- **Worst case.** A Kannada attribution of 100 characters: 3 lines at 320, 7 at 200% text (measure.md §4), wrapping
  whole words, never cut.

## Accessibility

- **Structure.** `figure` holding `blockquote` and `figcaption`: the words and their attribution are read together.
  Reported speech is a paragraph, never a `blockquote`, so assistive technology does not announce it as a quotation.
- **Language.** The words carry `lang` (and `dir`); so does the language's name in the attribution.
- **Keyboard, focus, targets.** None: a quote holds no control (measure.md §2), so it adds no Tab stop.
- **Contrast** (dark · light): the words, ink on ground 16.63 · 16.30 (DESIGN.md); the attribution, ink-2 on ground
  8.37 · 6.85 (measure.md §3); the speaker, ink on ground 16.63 · 16.30; the time, ink-3 on ground 5.83 · 5.27
  (DESIGN.md).
- **Reflow and text (1.4.10, 1.4.12).** No sideways scroll at 320 or 200% text (measure.md §4). Text spacing
  overridden: not measured yet.
- **Reduced motion.** Nothing in a quote moves.
- **Forced colours.** The words and the attribution become CanvasText; the italic and the hung mark survive, and the
  speaker's ink cue is lost (the speaker still comes first, before the comma).

## Right and wrong uses

Right:
- A record's "Exact words": every quote in the data's order, 40 px apart, each with its own attribution.
- One direct quote on a happening in the sequence, in the language it was printed in.
- A Hindi quote upright at step 4 with the language named in its own script in the attribution, on an English page.
- Reported speech as body text under "Reported, not a direct quote".

Wrong:
- A quote cut to fit, or with words added or joined.
- A quote with no speaker, or with the speaker but no outlet.
- Reported speech in quotation marks or in italic.
- An italic Devanagari, Kannada or Urdu quote.
- A side rule, a tinted band or a lens hue on a quote.

## Native note

- **Type.** Latin italic only (`.italic()`; Compose `FontStyle.Italic`); other scripts upright. The hung mark: iOS a
  paragraph style whose head indent is the mark's width with the first line at 0 and the text view shifted back by
  that width; Android `LeadingMarginSpan` with a negative first-line margin.
- **Semantics.** Neither platform has a quotation role: the words and the attribution are two text elements read in
  order, with the quote's language set (`accessibilityLanguage`, Compose `LocaleSpan`).
- **Gestures.** A long press offers Copy quote with its attribution, verbatim and never trimmed (record.md).
- **Re-measure on a device:** Nastaliq at 2.15 in a native text view; the Kannada attribution's wrap at the largest
  Dynamic Type size; the hung mark against the column edge at 3x.

## Open

1. **No token** for the quote's leading (1.36), the hung mark (−0.38em), the attribution's 10 px gap and 1.5 leading,
   the other-script leading (1.6, raw) or the Urdu leading (2.15, not measured on the quote). Phase 4a, with T-084.
2. **D differs from this spec:** D draws a quote with no speaker (the attribution starts at the outlet). Here such a
   quote is left out. Phase 4a.
3. **Spec 01 differs from D:** spec 01 gives each item of the edition one exact quote; D's rows carry none
   (for-docs §7). The spec stands for the product; not yet drawn in D: gallery, phase 4a.
4. **A translated quote:** which language its attribution names, and whether the original is one press away (as
   `See the original` is for a headline, spec 01), is undecided. T-046 and phase 4a.
5. **Words.** The quotation marks are the same curly pair in every language in D; each language's own marks, and the
   final words of "Translated", "Reported, not a direct quote" and "Only words found exactly in the article are
   shown.", are T-046's.
6. A quote in forced colours and at 1.4.12 text spacing: not yet drawn in D: gallery, phase 4a.
