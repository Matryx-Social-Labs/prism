# Share card

## Purpose

When a reader shares a page, two things happen. The **share control** sends the link (the system share sheet where
there is one, else the link is copied) and says in a line beside itself that it did, or that it could not. The
**share card** is the image the link becomes in a chat or a feed: a 1200 × 630 preview, and for the founders' own
posts 1080 × 1350 and 1080 × 1920. The sharer's job is to send a story with what happened and how many outlets
reported it; the receiver's, at a chat thumbnail about 300 px wide, is to read the headline, whose headline it is, the
count and the address. The card prints the headline, its label, the count in one of DESIGN.md's forms and the wordmark
`readPrism.news`. It never prints a photograph, a coverage bar, a slot colour, a lens hue, `[n]`, `Verified`, a
summary or a QR code. Cards ship in one theme, dark (R17; the founder's answer to request 20261212-182324: dark).

## References

File: `~/prism-program/design-refs/components/share-card.md` (16 mobile screens or flows from 15 products, 9 desktop
from 8; `~/prism-program/design-refs/coverage.md` row `share-card`, 16/9). Reused, not re-run:
`flows/arrive-from-shared-link.md`.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | Yahoo News (flow) | https://mobbin.com/flows/a9e8a098-62ff-4e38-a639-f21e77e28c53 | a card that prints outlet, headline and one count | the photograph, a read count |
| mobile | Medium | https://mobbin.com/screens/f496feef-cc0a-426a-97df-dda000eff50f | the address printed on the card | the blurred photo ground |
| mobile | Matter (flow) | https://mobbin.com/flows/eccde57f-dd30-42ed-8a5e-866b6eafe967 | a quote card verbatim with its source line | colour chips |
| mobile | Apple News | https://mobbin.com/screens/fc1195be-28d0-43e3-9911-2322d8cb6348 | the system share sheet as the whole flow | glass |
| mobile | stoic. (anti) | https://mobbin.com/screens/c8eef34a-5693-42cc-975e-b2f087b32484 | | a quote with no source; a switch to hide the mark |
| mobile | South China Morning Post (anti) | https://mobbin.com/screens/c1171ae3-50d2-48a0-ba37-13c0356299be | | "Limited time only" |
| desktop | The New York Times | https://mobbin.com/screens/5ec9e290-658d-41f3-8694-f45c1dcfdf51 | copy first; the confirmation in place, not a banner | eight share targets |
| desktop | Perplexity (page) | https://mobbin.com/screens/626cd530-7a9d-4b33-8e12-70b356083244 | one control that copies and says so | the popover |
| desktop | Substack | https://mobbin.com/screens/4d492a5a-bd02-41c8-ad76-9bd9abda285c | a card of headline and address | the image dialog, Download |
| desktop | Codecademy (flow) | https://mobbin.com/flows/f97a34b9-77be-4d5f-a0f8-517a77bb0eee | a text Share beside the byline; a confirmation line | the green banner |

Not from Mobbin: counts on a card, thirteen scripts and Urdu on a card, the wordmark's place.

**Phone and desktop.** Most mobile references open a sheet that previews the card before sending; the product keeps
the system share sheet with no preview (R8). On desktop the references copy first and confirm in place; so does Share
here. The card is the same image on both: the receiver's device, not the sharer's, decides its size. Share is on a
page once, in the top bar, on a phone and on desktop (spec 06 rule 10); the phone's action bar holds Ask alone.

## Anatomy

DOM: the control is `ui.js` `share()` with `UI.shareSt` (the hanging line: `tokens.css` `.tbar .share-st`, on every
top bar since phase 3a: the record, the story and Today's single-story view and End); the cards are
`d/ui-2d2-board.js` `UI.card`, `UI.fitCards` and `.cd` in `d/components-2d2.css`, drawn as HTML at their pixel size on
`components-2d2.html` (the product renders them as PNG in `lib/ogCard.tsx`).

| part | token |
|---|---|
| Share | button.md's quiet control with icon in the top bar (`.tb`): the share icon (never mirrored) and `Share` |
| status line | `span.share-st` `role="status"`, in the bar from load, empty; on every page with a top bar (record, story, Today's single-story view and End) it hangs under the bar at its inline end (`position: absolute; top: 100%`), so it moves the page 0 px; `semantic.role.small`, `ink-2`; `Link copied` in the page's language. It clears the first heading: at 320 with 200% text by 20 / 16 / 9 px (en / hi / ur; `.rc-top`'s top padding is at least 1.75rem), at 390 and 768 by 11 / 8 / 5 |
| failure | a `role="alert"` line of its own under Share, from load, empty (Open 8), `ink`, weight 500 (`primitive.fontWeight.mid`), with the info icon: `Could not copy the link` (Open: string for T-046) |
| card | `.cd`: `component.card.pad` (64) margin, the theme's `ground`, `ink`; no rule, no frame, no photograph |
| headline | the record voice, `component.card.head` (88) at 1200 × 630, fitted down by 2 px to `component.card.head-min` (40); leading 1.06 in Latin, the script's headline leading otherwise (`--lh-head-in`, `--lh-head-ur`), `text-wrap: balance`; Urdu 400, aligned by `match-parent` |
| quote | the headline's place: the words verbatim in curly marks, italic in Latin only, the opening mark hung |
| label | under the headline, tight: `component.card.label` (44) in the text voice, `ink-2`: `Prism's headline, from {k} reports` / `{Outlet}'s headline` (V-17); a quote's `{speaker}, {role} · {outlet}`, then `Word for word, checked against the article` |
| foot row | the count sentence at the start (`component.card.label`, `ink`; a no-break space inside `{k} outlets` and `{l} languages`, `text-wrap: pretty`, so a figure never leaves its noun), the wordmark at the end: the mark at `component.card.mark` (36), `read` and `.news` in `ink-2` 400, `Prism` 600 (DESIGN.md Fixed truths, D-25) |
| one source | `One source so far` with its ring mark (an unfilled ring in `currentColor`) in the count's place |
| tall shapes | `.cd--tall`: every step × `component.card.tall` (1.4); `.cd--ig` (1080 × 1920) keeps `component.card.ig-top` (250) and `component.card.ig-foot` (340) clear; the foot follows the headline group directly (no band between them) and the spacer comes after the foot |

## Variants

Cards in this phase (R9): record, quote, story and brand. Entity, state and day cards are phase 4a.

- **a, a record, many outlets** (Amarinder Singh): Prism's headline and its label, `Reported by {k} outlets in {l}
  languages`. Also at 1080 × 1350 and 1080 × 1920.
- **b, one source** (Hindi, D's stress record): the outlet's headline, `{Outlet}'s headline`, `One source so far` with
  the ring.
- **c, the longest real headline** (Maharashtra Times, Marathi): fitted down to 66 px at 1200.
- **d, Urdu** (Qaumi Awaz): fitted to 52 px; on the card's left-to-right frame the Urdu line sits at the start (left).
- **q, a quote** (Scroll.in): the quote whole, the attribution, the check line, the count.
- **qx, a quote that does not fit whole** at 40 px: left off; the card is the record's card a in the same shape
  (R10), marked `data-fell-back`, and fitted like any card (on the board the four fall back and fit at 88 px).
- **s, a story** (Deepam): the story's name, then two lines no source gives (Open 2), `Reported by 24 outlets in 7
  languages`.
- **brand**: `Follow the story, not the headlines.`, the product line, the wordmark.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`share-quiet`: Share, a quiet control with icon, its status line beside it and its alert line under it). Tones run on
`--t-fade` · `--ease-out`; a press gives in `--t-squash` and is held at least `--t-press-min`. Reduced motion: every
scale 1; `--t-hold` is a reading time and keeps its value.

| state | rule | prototype |
|---|---|---|
| default | Share idle; the line empty | the `share-quiet` block |
| hover | the quiet control's own, gated to `(hover: hover) and (pointer: fine)`: `--flood-hover` | [hover](../interaction/prototype.html?pin=share-quiet:hover) |
| pressed | the quiet control's own: `--flood-press` and `--press-scale` over `--t-squash` | [pressed](../interaction/prototype.html?pin=share-quiet:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` halo on Share | [focus](../interaction/prototype.html?pin=share-quiet:focus) |
| disabled | does not exist: Share is always available | |
| busy | does not exist: the copy is instant; the system sheet is the platform's (R8) | |
| selected | does not apply: a copy is done, not chosen — see done | |
| done | after a copy: the check and `Link copied` in the status line beside Share, held `--t-hold`, then the line empties; Share's own word never changes; the line is the copy's whole result, and with a system sheet the sheet is | [done](../interaction/prototype.html?pin=share-quiet:done) |
| empty | does not exist for the control; a card with no headline is not made | stated |
| error | the copy refused or no clipboard: `Could not copy the link` in the `role="alert"` line under Share (`--ink` words with the info icon, `--fs-2`; Open 2); dismissing the system sheet shows nothing | [error](../interaction/prototype.html?pin=share-quiet:error) |
| card fitted | the headline steps down to fit; a quote that cannot fit whole falls back to card a | D's `qx` |

Forced colours: Share's ring is `CanvasText`; done is the check and `Link copied`, error the info icon and its words, all in system colours: words carry every state, never a tone.

Arrive and leave do not apply: Share sits in the top bar.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | Share keeps its word in the top bar; the line hangs under it, 0 px moved at 320 (also at 200% text) |
| compact | as compact-narrow, at 390 |
| medium | as compact: Share in the top bar under the masthead, the line hanging under it; 0 px moved at 768 |
| expanded | Share in the top bar; the line under it at the bar's end, 0 px moved at 1440 |
| expanded-wide | as expanded |

The card's own sizes do not follow the reader's screen: 1200 × 630 for every card; 1080 × 1350 and 1080 × 1920 for
the founders' posts (`/card/…`, `noindex`). At a 300 px thumbnail the label and foot are 11 px (44 at 1200); in the
tall shapes 17.1 px (61.6).

## Content rules and limits

- **v3 reader words only** (R9): no coverage bar, no slot colours, no `[n]`, no `Verified`, no "record", no capitals
  as labels, no translation pill, no dashed frame, no mono path.
- **Every headline carries its label** (D-18; PRISM-103 default): `Prism's headline, from {k} reports` or
  `{Outlet}'s headline`. A story's name is Prism's label too (Open 2).
- **The count in DESIGN.md's sentence form**, `Reported by {k} outlets in {l} languages` (critique fix 6), never `{k}
  outlets · {l} languages`; at k = 1, `One source so far` with its ring, no figure.
- **A quote is verbatim, whole, in the language the article printed it, or absent** (R10; PRISM-98 default): never
  cut, never `…`, never translated; if it does not fit at 40 px the card is the record's.
- **A headline is never cut**: the fit steps it from 88 to 40 px; no line is ended with `…`.
- **No photograph on any card** (R5).
- **Scripts**: the headline in its script's serif and leading; Urdu right to left inside a left-to-right card,
  aligned to the card's start; the label, count and wordmark stay English (`lang="en"`).
- **Worst cases drawn**: the longest real headline (Marathi), Urdu, one source, a quote too long to fit, all at 300 px.

## Accessibility

- **The control.** Share is a button named `Share`; the status line is present from load (decision 29), and a failure
  is a `role="alert"` span written into it (Open 8). On every page the line hangs outside the flow, so it never
  moves the page or the focus.
- **The card.** In the product it is an image whose `og:image:alt` is its words, in the card's language: the headline
  (or the quote in marks), its label, `readPrism.news`. In D the card element takes the headline's `lang` and is
  `role="img"` `aria-labelledby` the headline, the label and the wordmark; the label, the line and the foot carry
  `lang="en"`, so each part is read in its own language.
- **Contrast.** Least text on a card: 8.37 dark, 6.85 light (`ink-2` on `ground`), measured on the board
  ([phase-2d-ii.md](../measurements/phase-2d-ii.md)); the headline `ink` on `ground` 16.63 / 16.30 (DESIGN.md).
- **Legibility at a thumbnail.** The label is 11 px at 300 px wide: the floor critique fix 7 set (44 px at 1200),
  met; the headline's least size is 40 px at 1200 (10 px at 300).
- **Targets.** Share at least 44 × 44.
- **Reduced motion.** Nothing moves.

## Right and wrong uses

Right:
- The headline filling the card from the top, its label tight under it, the count sentence and the wordmark in one
  foot row.
- `One source so far` with its ring on a one-outlet card.
- A long quote left off and the record's card made instead.
- `Link copied` under Share with nothing on the page moving.

Wrong:
- A coverage bar or slot colours on a card; `[n]`; `Verified`; a dashed frame round one source.
- A quote cut at 240 characters with `…`.
- A publisher's photograph on the card.
- `Share` changing its own label to `Link copied`, or a toast.
- A second Share in the action bar.

## Native note

| web | native |
|---|---|
| `navigator.share({ title, text, url })`, else copy | iOS `ShareLink` / `UIActivityViewController`; Android `Intent.ACTION_SEND` through `Intent.createChooser`. The app always has a system sheet |
| the status line after a copy | the system sheet's own "Copied" confirms; no line is needed unless the app copies itself |
| the card | the same PNG from the server is the link's preview; the app does not draw it |
| Instagram shapes | founders only, on the web (`/card/…`); not in the app |

Re-measure on a device: the 300 px thumbnail in WhatsApp and iMessage (their crop of 1200 × 630); the Urdu card in a
right-to-left chat.

## Open

1. **Theme**: dark ships (R17). The light card stays drawn on the board, "not shipped (R17)"; request
   20261212-182324 put it to the founder and was answered `dark`.
2. **Open: string for T-046** (R20): `Could not copy the link`; the story card's label `Prism's name for this story`
   and its line `13 days running · 100 developments` (no source gives either).
3. **Seen and set aside: a card preview sheet** before sending (designer C's proposal, R8, R18): not built and not
   specified; the founder did not ask for it (request 20261212-182324).
4. **Entity, state and day cards**: phase 4a, with the same rules (R9).
5. **Legal, drawn defaults while each ticket is unanswered**: a quote verbatim in its own language or no quote, never
   cut, while PRISM-98 is unanswered; every headline labelled, while PRISM-103 is unanswered.
6. **The quote fallback** is a whole-or-nothing fit at 40 px; LEGAL-17's eventual answer may change it (brief §7
   item 10).
7. ~~The hanging line is on the story page only~~: closed in phase 3a. The line hangs under the top bar on the record,
   `record.html?f=1`, the story and Today's single-story view and End; the row's second Share is gone (the record's
   actions row holds Ask alone; the End's "Share edition" is removed). Pressing Share (copied and failed) at 320 with
   200% text, 390, 768, 1440 and Urdu at 390 moved the `h1` and the document 0 px in 50 of 50 loads
   (`measurements/phase-3a.md`).
8. **Open: the failure was an alert inside the status** (a11y L18: a live region inside a live region may be read
   twice or not at all). Phase 3a moved the line but kept one line with the alert written into it. The reference
   prototype draws the fix, two persistent lines (the status beside Share, the alert under it); D's pages are not
   rebuilt with it. Checked in the phase 4a screen-reader pass.
9. ~~The status line's language~~: closed by the build. The line's words are translated (`shared/lib.js`
   `linkCopied`, `ui.js` `copyFailed`, in English, Hindi, Kannada and Urdu), so the line is in the page's own language
   and needs no `lang` of its own.
