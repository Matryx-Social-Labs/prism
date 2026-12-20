# Link

## Purpose

A link is words a reader presses to go somewhere. In this system an underline means one thing: pressable words in
a line, whether they go somewhere or open something (`aria-haspopup` says which, R7 7A). Words in a line that can be
pressed are underlined at rest, so they are never told by colour alone; a headline that is a link is told by its
place and is underlined on hover only. One underline is used everywhere: 1 px, one offset, `ink-3` at rest and the
text's own colour on hover. There is no visited style, because "Read" does that job. Clear looks like a link and is a
button ([`button.md`](button.md)).

## References

File: `~/prism-program/design-refs/components/link.md` (7 mobile, 6 desktop). Caveat kept from the file: no
reference shows a visited state (Hacker News's grey after opening is described, not counted).

| platform | app | taken | left |
|---|---|---|---|
| mobile | NFL | an inline link underlined in body ink | the bold "READ:" labels |
| mobile | TradingView | a way on as a line of its own at the end | blue as the only cue |
| mobile | NBA | | promotional links in an article |
| mobile | Reddit | the place named in words | the box-arrow on a thumbnail (M3) |
| mobile | Digg | | the box-arrow on the image corner |
| mobile | Particle News | a way to more with its arrow | the author circles |
| mobile | Perplexity | a short link in body ink after its line | the Listen row |
| desktop | The New York Times | a thin underline | blue as hue |
| desktop | X | an inline underlined link | the tabs |
| desktop | Codecademy | an underlined way on under a list; a back link with its arrow | the course cards |
| desktop | Quartz | a way to more as a short link with its arrow | its place in the section title |
| desktop | Semrush | | the box-arrow after the text |
| desktop | mymind | a quiet underlined link out | the tags panel |

**Phone and desktop.** The same on both: the underline, the colour, the 44 px target. On desktop a fine pointer turns
the underline to the text's colour and underlines a headline; a phone has no hover, so nothing means something only
on hover. The references' new tab and box-arrow for links that leave the site are left on both (M3): every report
link leaves, so its list says so once ([`report-list-item.md`](report-list-item.md)).

## Anatomy

| part | token |
|---|---|
| underline | `primitive.stroke.underline` (1 px), offset `primitive.stroke.underline-offset` (0.2em) |
| underline colour | `semantic.{theme}.ink-3` at rest; `currentColor` on hover, gated to `(hover: hover) and (pointer: fine)` |
| words | the colour of the text they sit in (`color: inherit`): ink, or ink-2 in the footer |
| target | at least `primitive.size.target` high: a block's padding, or a 44 px line box |
| arrow (a way on) | the back arrow at `primitive.size.icon-small`, turned to point on; it follows the page's direction |
| focus | the ring and its halo; on a row, round the row |

## Variants

D draws five forms (decisions §7; every underline now the one set, phase-2c, Links):

1. **A headline link** (`a.open` on a row, a cover, a timeline entry; `a.t` on a report): no underline at rest; on
   hover the headline underlines in `currentColor`. The ring is drawn on the row, and the target is the row
   ([`story-row.md`](story-row.md), [`report-list-item.md`](report-list-item.md)). A headline in a row is told by
   the row's layout, a block of its own, not by an underline at rest; it is never in a line of other text, so it
   needs no underline to be found (1.4.1).
2. **A way on** (`.more-link`, `UI.moreLink`): words and the arrow, underlined at rest; D's one use is the cover's
   "Who reported it · {k} outlets", after the brief, to the record's `#f-who`. A way to more is never a heading with
   nothing under it. ("Older developments" is a button, [`timeline.md`](timeline.md).)
3. **A count that opens** (`.figure .fu`, the story's span counts `.sp-u`): the unit is underlined at rest. Most are
   buttons that open the "Who reported it" sheet (`aria-haspopup="dialog"`); some are links (`a.sp-i`, `a.figure`).
4. **A list of links** (the footer, the story's rail, a section head that is a link): standalone, told by their place;
   no underline at rest, underlined on hover. The rail's current item takes the ink seat
   ([`navigation.md`](navigation.md)).
5. **`.linkish`, a button set as words** (Clear): underlined at rest as the others, but it is a `<button>`; its rules
   are button.md's "quiet text control".

**A link in prose** (`.body`, `.bt`, `.pts`, `.bnote`, `.sec-l`, `.said`, `.state`, any `a` with no class): underlined
at rest (M4). D's data has none in prose; the one used is the record's `Corrected {day}`, which takes a 44 px line box
([`state-marker.md`](state-marker.md)).

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block `link`: the
footer's links; a headline link is drawn with the story row and the lead). Tones run on `--t-fade` · `--ease-out`;
a press is instant and held at least `--t-press-min`. Reduced motion changes nothing here: a link does not move.

| state | what it looks like | prototype |
|---|---|---|
| default | as Variants: the underline (`--underline`, `--underline-offset`) in `--ink-3` at rest on forms 2, 3, 5 and prose; none on forms 1 and 4 | the `link` block |
| hover | gated to `(hover: hover) and (pointer: fine)`: the underline turns `currentColor`; a headline or list link gains it; the footer's words turn ink | [hover](../interaction/prototype.html?pin=link:hover) |
| pressed | the ink tone at `--flood-press`, instant, over the link's own box (a span count, a way on, the footer, a prose link); a headline link on a row takes the row's `--flood-row` instead ([`story-row.md`](story-row.md)) | [pressed](../interaction/prototype.html?pin=link:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` ground halo, never clipped; on a row, round the row | [focus](../interaction/prototype.html?pin=link:focus) |
| disabled | does not apply: a link that cannot go anywhere is set as plain words, never as a link; "Not counted yet" is words, not a control (DESIGN.md Numbers) | |
| busy | does not apply: a link navigates; the page it opens shows its own loading. A count that opens a sheet opens it at once | |
| selected | the current page in a list of links: `aria-current="page"` and the ink seat (`--seat-rim-c` rim, weakest arc `--rim-lo`, moving on `--t-seat` · `--ease-seat`), no hue; in search's pane the selected result's link takes `aria-current="true"` | [selected](../interaction/prototype.html?pin=link:selected) |
| done | does not apply: a link that navigates has no done; the next page is the result | |
| empty | does not apply: a link always has words | |
| error | does not apply: a failed navigation is the page's error, not the link's | |

Arrive and leave do not apply: a link sits in the page.

There is no `:visited` style (R7): "Read" marks an item opened in this visit, and a link's colour never changes.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; the span line wraps by item, each a 44 px line box |
| compact | every link at least 44 high; standalone links take their own line |
| medium | as compact, on the 40 px margin (phase 3a decided no form of its own: [`../layouts/shell.md`](../layouts/shell.md)) |
| expanded | as compact; hover applies under a fine pointer |
| expanded-wide | as expanded |

The offset is in em, so the underline keeps its distance from the words at every text size.

## Content rules and limits

- **The words name the place** ("Who reported it · {k} outlets", "Back to Today"), never "here" or "more".
- **Underline only for pressable words.** No underline for emphasis, a heading or a label.
- **A headline is never underlined at rest**: a list of underlined headlines would be a page of underlines.
- **Wraps, never cut.** A long way on wraps; its arrow stays with its last word.
- **Devanagari and Kannada.** The underline sits under the script's lowest marks at 0.2em; re-measure with matras
  (Open 4).
- **Urdu.** The underline offset is the same; Nastaliq's descenders may cross it (Open 4).
- **Right to left.** The way on's arrow points the way the page reads (`:dir(rtl)` removes the turn).

## Accessibility

- **Role and name.** `<a href>` for a link, `<button>` for words that open a sheet (with `aria-haspopup="dialog"`) or
  act (Clear). The name is the visible words.
- **Use of colour (1.4.1).** A link's words are the colour of the text around them (1.00:1), so the underline is what
  tells a link in a line from its words. After M4, 0 inline links without an underline on Today, the record, the
  story and search at 390 and 1440 (phase-2c, Links).
- **Leaving the site.** Report links open in the same tab with no icon; their list says once that they open the
  publishers' sites (M3).
- **Keyboard.** Enter follows a link; Enter and Space press a button set as words.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, with its ground halo; 0
  clipped at 320, 390, 768 and 1440 on the span counts and the rail (phase-2c, Links).
- **Target and gap.** At least 44 high: `a.open` 216 × 44, `.more-link` 192.9 × 44, `a.t` 224 × 44, `a.sp-i` 72 × 44,
  `button.sp-i` 46.3 × 44, `button.linkish` 63.3 × 44. Separate links keep 8 px; rows of one list abut, each at least
  44 (README 19, M1).

| pair | dark | light | source |
|---|---|---|---|
| link words: `ink` on `ground` | 16.63 | 16.30 | phase-2c, Links |
| footer link: `ink-2` on `ground` | 8.37 | 6.85 | phase-2c, Links |
| underline at rest: `ink-3` on `ground` (non-text) | 5.83 | 5.27 | DESIGN.md |

- **Reduced motion.** Nothing moves; the press tone is instant at every setting.

## Right and wrong uses

Right:
- "Who reported it · {k} outlets" underlined, with its arrow, after the cover's brief.
- A row's headline with no underline at rest and the ring round the row.
- The span's outlet count with its unit underlined, opening the sheet.
- `Corrected {day}` underlined in a record's head.

Wrong:
- A link told by colour alone, or a blue link.
- A second underline style: a thicker one, another offset, a dotted one.
- A grey visited link.
- An out-arrow or a new tab on report links.
- Clear drawn as an `a`.

## Native note

| web | native |
|---|---|
| underline at rest | an underlined text style (`AttributedString` `.underlineStyle`; `TextDecoration.Underline`), the underline in `ink-3` where the platform allows a colour |
| hover | none |
| a headline link | the whole row is the button; no underline |
| `aria-haspopup` | the accessibility hint says a panel opens; iOS `.accessibilityAddTraits(.isButton)` |
| a link in prose | a tappable span in a text view (`Text` with a `link` attribute; `LinkAnnotation`), its target padded to 44 pt |

Re-measure on a device: the underline under Kannada and Urdu at the largest Dynamic Type size; 44 pt targets on
links inside prose.

## Open

1. **A link inside prose** has no example in D's data beyond the corrected line; the first real one is measured then
   (gallery, phase 4a).
2. The footer's links are standalone and not underlined at rest; whether a footer counts as "a line" is phase 4a's.
3. **Press tone** on a way on, a prose link and the footer is `--flood-press`, drawn in the reference prototype (the
   footer); D's pages do not draw it.
4. **The underline under Indian scripts and Nastaliq** (0.2em against matras and descenders) is not measured
   (phase 4a).
5. Forced colours: links take `LinkText`; not measured (phase 4a).
