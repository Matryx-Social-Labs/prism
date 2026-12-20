# Icon button (not in this system)

## Purpose

This system has no icon-only control (R6; DESIGN.md, does not contain). Every icon sits beside the word it stands
for, because an icon never stands in for a word a reader needs (DESIGN.md Iconography). This spec exists so the need
has a home: it says where each job an icon button does elsewhere goes here, which references were read and why
their form is left, and what would have to be true before one is added. The control that covers the top bar's
Back, Share and Menu is [`button.md`](button.md)'s **quiet control with icon**.

## References

File: `~/prism-program/design-refs/components/icon-button.md` (7 mobile, 6 desktop). Caveat kept from the file: no
reference shows a pressed state or a stated 44 px target.

| platform | app | taken | left |
|---|---|---|---|
| mobile | Bloomberg | a word beside the main icon (LISTEN) | the bare share and bookmark |
| mobile | Yahoo News | a save confirmed in words | the bare back, bookmark and more; state by fill |
| mobile | LinkedIn | back and next at the bar's ends | the page dots |
| mobile | Crouton | | the glass pill; a lighter glyph for "unavailable" |
| mobile | South China Morning Post | share in the bar | the floating share button; bare comment and more |
| mobile | SCMP (count badge) | | a count on an icon (counts are words here) |
| mobile | Finimize | | three bare icons |
| desktop | The New York Times | a word beside the key icon ("Share full article") | the bare save and comment |
| desktop | Substack | | a tooltip as the name (meaning only on hover) |
| desktop | Codecademy | the icon, the word and the panel it opens | the social targets |
| desktop | Quartz | | 32 px circled icons, under the target |
| desktop | OKX | | the square share box, scroll to top |
| desktop | Semrush | a result said in words beside the control | the tooltip form |

**Phone and desktop.** The references put bare glyphs in a phone's top bar and add tooltips on desktop. Both are
left: a tooltip means something only on hover (DESIGN.md, does not contain), and a bare glyph asks a first-time
reader to guess. Here the word is beside the icon at every width.

## Anatomy

None of its own. Where an icon is used: an interface icon at `primitive.size.icon` (or `icon-small`), stroke
`primitive.stroke.icon`, `aria-hidden`, before its word, inside a control at least `primitive.size.target`.

## Variants

None. Where each need goes:

| need | where it goes |
|---|---|
| Back, Share, Menu in the top bar | button.md's quiet control with icon (`.tb`) |
| Close a sheet; Previous; Share today's edition | button.md's outlined button with an icon |
| a destination | [`navigation.md`](navigation.md): words, never icons alone |
| the lens bar's compact form | [`lens-switch.md`](lens-switch.md): the chosen lens's shape and name, a disclosure icon |
| save, bookmark | Follow ([`follow-control.md`](follow-control.md)): "Follow" is the only verb |
| more, a menu of actions | not in the web; a long press in the app (pages/record.md) |
| a count on an icon | the count in words ([`count-and-meta.md`](count-and-meta.md)) |
| the wordmark | a link with its words, the mark `aria-hidden`, named "readPrism.news" |

## States

No icon-only control exists in the product (Purpose). The reference prototype
([`../interaction/prototype.html`](../interaction/prototype.html), block `icon-button`) draws one from the family
rules (decision 130: a 44 px target, a flood disc, the press tone and scale), so its states are settled before any
need meets Open 1. As drawn, on a Share icon: tones run on `--t-fade` · `--ease-out`; a press gives in `--t-squash`,
returns in `--t-press` and is held at least `--t-press-min`; under reduced motion `--press-scale` is 1 and the press is
the tone alone.

| state | what it looks like | prototype |
|---|---|---|
| default | a round 44 px target (`--target`), the icon at `--icon` in `--ink`, no edge, no fill; its name is the word it stands for (`aria-label`) | the `icon-button` block |
| hover | gated to `(hover: hover) and (pointer: fine)`: the ink flood at `--flood-hover`, as a disc | [hover](../interaction/prototype.html?pin=icon-button:hover) |
| pressed | the ink flood at `--flood-press` and the scale to `--press-scale` | [pressed](../interaction/prototype.html?pin=icon-button:pressed) |
| focus | the `--ring` ink ring, round, offset `--ring-offset`, with its `--ring-halo` ground halo | [focus](../interaction/prototype.html?pin=icon-button:focus) |
| disabled | does not apply: Share is always available | |
| busy | does not apply: the copy is instant | |
| selected | does not apply: a copy is done, not chosen — see done | |
| done | with no word to change, its status line beside it (`role="status"`, present from load, empty) says "Link copied" with the check for `--t-hold`, then empties: in place, never a toast ([`toast.md`](toast.md), [`share-card.md`](share-card.md)) | [done](../interaction/prototype.html?pin=icon-button:done) |
| empty | does not apply: the control always carries its icon and its name | |
| error | a refused copy: one line under it, "Could not copy the link", `--ink` words with the info icon at `--fs-2`, `role="alert"`, in place, never a toast | [error](../interaction/prototype.html?pin=icon-button:error) |

Arrive and leave do not apply: the control sits in the page.

## Sizes per size class

Does not apply. The quiet control with icon keeps its word at every class, and a word that does not fit wraps inside
its control (Kannada and Urdu at 320 take two lines; phase-2c, Icon and word controls).

## Content rules and limits

- An icon never replaces a word; it may repeat one.
- Icons come from the product's line set (`web/src/components/icons.tsx`), never text glyphs.
- A directional icon mirrors in a right-to-left page; Share's does not.

## Accessibility

Every control that holds an icon is named by its visible word, the icon `aria-hidden`. Measured: no icon-only button
in 164 loads; every icon-and-word control at least 44 × 44, after `.tb`'s gap and padding moved onto
`primitive.space.2`; gaps at least 8 px; icons 20 px at stroke 1.75 in ink, 16.63:1 (phase-2c, Icon and word
controls).

## Right and wrong uses

Right:
- "Back to Today" with its arrow, "Share" with its icon, "Menu" with its icon.
- Close with its icon and the word in a sheet's head.
- The lens bar's compact form: shape, name and a disclosure icon.

Wrong:
- A bare share, bookmark, close or "···" glyph.
- A tooltip as an icon's only name.
- A count printed on an icon.
- An icon in a 32 px circle.

## Native note

The app keeps the rule: the system navigation bar's back shows its title or "Back", and every bar item carries a
word. Where a platform shows a bare glyph by default (an iOS toolbar item, an Android top app bar action), the app
sets the item's title visible. Re-measure on a device: the top bar's words in Kannada at the largest Dynamic Type
size.

## Open

1. **What would have to be true to add one.** The founder lifts DESIGN.md's "does not contain" line, and the
   control's meaning holds without its word for a first-time reader in every interface language; it keeps an
   accessible name, a 44 px target and an 8 px gap, and its name never depends on hover. No need in D meets this
   (phase 4a, with the founder).
2. **The app's bar items** (whether the platform's glyph-only defaults are overridden everywhere) are the app lane's
   (Open: T-083).
