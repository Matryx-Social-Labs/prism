# Sheet

## Purpose

A sheet holds a short list or one choice that belongs to the page under it, without leaving the page: the five
destinations behind **Menu** on a record page, **Who reported it** from a story's figures, the lenses when the
bar is in its compact form, and the chips behind a chip row's "{n} more". It rises from the foot over a scrim, is a solid surface lighter than the ground, and
closes back to the control that opened it. The page stays where it was.

## References

File: `~/prism-program/design-refs/components/sheet.md` (9 mobile, 6 desktop; coverage row `sheet`).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Particle News ("Summary History", "19 Articles") | a partial-height sheet with a title and one close; the page stays visible above | the "+" on each row; the grabber |
| mobile | theScore | one short list in one sheet | the bookmark and report actions |
| mobile | Instagram ("About this post") | an item that matters is a word with its icon, never an icon alone | the ask field; the red label |
| mobile | X (share) | the close within the thumb's reach | a second, full-width Cancel: one close is enough |
| mobile | Atoms | | stacked buttons and a card carousel in one sheet (clutter) |
| desktop | The New York Times (comments) | a long list in a side panel does not cover the page; the headline stays visible | the comment thread |
| desktop | Matter ("Report an issue") | the smallest dialog for one job | the text area |
| desktop | NYT Cooking | a popover anchored to its control for a tiny choice | the recipe menu |
| desktop | Reddit | a centred dialog over the dimmed page, with one close | the back arrow inside the dialog |
| desktop | Hers, Nextdoor | | a half-width panel; a lightbox |

**Phone and desktop.** The references move a sheet on desktop into a side panel (a long list), a small centred
dialog (one job) or a popover (a tiny choice); the grabber and drag go, Escape and a focus trap stay. D draws one
form at every width: the sheet rises from the foot, centred, at most `component.sheet.width`. DESIGN.md asks for
top corners only on a phone, so the desktop form is undecided (Open 1). Same on both: one close, the page visible
behind, a title that says what the sheet is.

## Anatomy

| part | token | note |
|---|---|---|
| surface | `semantic.{theme}.raised-2` | solid; never glass |
| edge | `primitive.stroke.hairline` in `semantic.{theme}.hair` | carries no state |
| corners | `primitive.radius.sheet`, top corners only on a phone | |
| width | at most `component.sheet.width`; the full width below it | |
| height | partial: as tall as its content up to a maximum, then the body scrolls | the maximum has no token (Open 2) |
| scrim | `semantic.{theme}.scrim` | behind the sheet, over the whole page and the bar |
| head | padding `primitive.space.3` by `primitive.space.4`, gap `primitive.space.3`, a hairline under it | |
| title | the text voice, `semantic.role.brief`, `primitive.fontWeight.strong` (a section's name), `semantic.{theme}.ink` | an `h2`; names the sheet |
| Close | the button ([`button.md`](button.md)): the close icon and the word | at the head's inline end |
| body | padding `primitive.space.4`; scrolls inside the sheet | a focusable region named by the title |
| layer | the browser's top layer (a modal `<dialog>`) | above every `primitive.z.*` |

**The bodies.** Menu: the five destinations, one a line (see [`navigation.md`](navigation.md)). Who reported it:
the count line, the split by kind of outlet in words and counts (DESIGN.md, Numbers), then the outlets, one group a
language, its label the language's own name in its script with the group's count, each outlet (in ink) with its
count of reports in the facts style, a hairline between outlets; a breakdown not counted yet prints `—` with "Not
counted yet". The lens choice: the radio group of [`lens-switch.md`](lens-switch.md) as plain rows, no capsule,
each row the shape's column then the name's column (Reader's shape column empty, so the names align). A chip row's
rest: the chips behind "{n} more" as plain rows, the same group ([`chip.md`](chip.md)).

## Variants

- **List sheet** (Who reported it): opened from a figure on the story's span line (`aria-haspopup="dialog"`). Rows
  are text, not controls.
- **Navigation sheet** (Menu): on a record page in the compact classes, holding the five as a `nav`.
- **Choice sheet** (the lens bar's compact form, a chip row's rest): the same group as on the page, named as it is
  there ("Lens" for the lenses). A tap, Enter or Space chooses and closes; arrow keys move and choose without
  closing; Escape or Close closes. The chosen row is marked by a 2 px ink edge, ink and weight 600 in every
  language (DESIGN.md, Lines), and by `aria-checked` (lenses) or `aria-pressed` (chips); never tone alone, never a
  side stripe.

## States

| state | what it looks like | trigger |
|---|---|---|
| default | open over the scrim; focus on Close, in every variant (in the choice sheet the chosen row is the group's one Tab stop, one Tab away) | the reader opens it |
| hover | does not apply to the surface; Close and links inside take their own | |
| pressed | does not apply to the surface; Close takes the button's press | |
| focus | the 2 px ink ring on the focused control, with its ground halo (`primitive.stroke.ring-halo`); the body region's ring sits inside its edge | keyboard |
| disabled | does not apply: a sheet with nothing to do is not offered; its opener is not drawn | |
| busy | the body holds the skeleton (`raised-2` blocks on `raised-2`; see Open), announced; the head and Close stay | its content is loading. Not yet drawn in D: gallery, phase 4a |
| selected | choice sheet only: the chosen row with a 2 px ink edge, in ink and weight 600, `aria-checked="true"` (or `aria-pressed` for chips) | the current lens or chip. Drawn in the sheet of lenses (2 px inset edge); a chip's sheet is not drawn (chip.md Open) |
| empty | does not apply: a sheet is never opened empty; a part with no data is left out; a count not made yet prints `—` with "Not counted yet" (drawn) | |
| error | one line saying what could not load, with Try again (`role="alert"`); nothing from the failed load drawn | not yet drawn in D: gallery, phase 4a |

Closing: Close, Escape, or choosing in the choice sheet. Focus returns to the control that opened it.

## Sizes per size class

| class | form |
|---|---|
| compact-narrow | the full width, top corners rounded, from the foot; the body scrolls past the maximum height |
| compact | as compact-narrow up to `component.sheet.width`, then centred at that width |
| medium | the phone form until phase 3 designs medium |
| expanded | D: the same foot sheet, centred, at `component.sheet.width`; the desktop form is open (Open 1) |
| expanded-wide | as expanded |

## Content rules and limits

- **The title** is the sheet's name ("Menu", "Who reported it", "Lens"): a noun phrase, no sentence. It wraps
  before Close shrinks; Close never goes below 44 × 44.
- **The body** is a list or a choice, never a reading or a form. Prose belongs in the page.
- **Counts** are counted and printed as numbers; in Who reported it each group's count and each outlet's count of
  reports are figures, grouped at four digits, laid out left to right.
- **One sheet at a time.** A sheet never opens another sheet.
- **Devanagari and Kannada.** The title and Close take the script's floor (15 px) and leading
  (`primitive.lineHeight.indic`); Kannada's longer words wrap the title, never cut it.
- **Urdu.** The head mirrors (Close at the inline end, which is the left); the title is Noto Nastaliq Urdu at 400
  with `primitive.lineHeight.urdu`; figures stay left to right; an outlet name in Latin inside an Urdu sheet keeps
  `lang="en"` and is isolated.
- **Height.** The body's maximum height never assumes a fixed head height: at 200% text the head grows and the body
  shrinks, so the dialog never scrolls inside itself twice.
- **Worst cases.** A long outlet name in Malayalam wraps inside its row; its count keeps the row's end. Hundreds of
  outlets: the body scrolls, the sheet does not grow past its maximum. A language's group with one outlet: the
  same row, the count `1`.

## Accessibility

- **Role.** A native `<dialog>` opened with `showModal()`: role `dialog`, modal, the page behind made inert.
  `aria-labelledby` points at the title. The opener carries `aria-haspopup="dialog"`.
- **Keyboard.** Tab cycles inside the sheet. Escape closes it. Focus moves to Close on open and returns to the
  opener on close. The body is a focusable region (`tabindex="0"`, `role="region"`, named by the title) so a long
  list can be scrolled from the keyboard.
- **The page behind** is inert (`showModal`) and does not scroll while the sheet is open: the root takes
  `overflow: hidden` and the body `overscroll-behavior: contain`.
- **Focus ring.** 2 px ink, offset 2 px, with its ground halo (README decision 4); inside the body's edge for the
  region.
- **Focus not obscured (2.4.11).** The sheet is in the top layer, above the floating bar, so nothing covers its
  focused control.
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px the sheet is the full width and the title wraps before Close
  shrinks; at 200% text and with text spacing overridden, the head grows and the body scrolls (not measured yet
  with text spacing).
- **Targets.** Close and every control inside at least 44 × 44 (measured: every Menu sheet control at 320 and
  390); separate controls at least `primitive.space.2` apart (the head's gap is `primitive.space.3`).

| pair | dark | light | source |
|---|---|---|---|
| title, outlets: `ink` on `raised-2` | 14.28 | 18.25 | DESIGN.md |
| `ink-2` on `raised-2` | 7.19 | 7.66 | DESIGN.md |
| facts: `ink-3` on `raised-2` | 5.01 | 5.90 | DESIGN.md |
| focus ring on Close, on `raised-2` (non-text) | 14.28 | 18.25 | [phase-2a.md](../measurements/phase-2a.md) §2 (pixel) |
| focus ring on the body region (non-text) | 10.28 | 14.21 | [phase-2a.md](../measurements/phase-2a.md) §2 (pixel) |

- **Reduced motion.** The sheet appears and leaves at once (`component.sheet.shift` and the duration are 0).

## Motion

| motion | token | reduced motion |
|---|---|---|
| the sheet slides in from the foot, leaves the same way | `primitive.duration.sheet` · `primitive.easing.drawer`, from `component.sheet.shift` | instant |
| the scrim comes and goes with it | `primitive.duration.sheet` · `primitive.easing.out` | instant |

The sheet slides and does not fade (DESIGN.md, Motion); D's opacity fade is a difference (Open 5). Nothing inside
the sheet moves on its own.

## Right and wrong uses

Right:

- Menu on a record page in the compact classes, holding the five.
- Who reported it from a story's outlets or languages figure: the split by kind, then the outlets by language.
- The lenses as a radio group when the bar takes its compact form.
- One close, at the head; the page visible above a partial-height sheet.

Wrong:

- Glass, a blur or a tint on the sheet: it is `raised-2`, solid.
- A sheet for an error, a confirmation or a message: an error is one line in the page with `role="alert"`; a
  confirmation is a status line in place, or the toast where the news also shows in place.
- A sheet that opens itself, or opens over another sheet.
- A reading, a form or a long article in a sheet.
- A side stripe or a lens hue marking the chosen row.

## Native note

| web | native |
|---|---|
| `<dialog>` rising from the foot | iOS: `.sheet` with `presentationDetents([.medium, .large])` and the system drag indicator; Android: Material 3 `ModalBottomSheet`; Expo Router: `presentation: 'formSheet'` with its allowed detents |
| solid `raised-2` surface | set it explicitly: iOS 26 gives a sheet a glass background by default, so `.presentationBackground` takes `raised-2`; Android `containerColor` `raised-2`. Glass is forbidden on a sheet |
| `primitive.radius.sheet` | `.presentationCornerRadius`; the bottom sheet's top-corner shape |
| scrim | the system dimming; Android `scrimColor` from `semantic.{theme}.scrim` |
| Close and Escape | Close stays; the system swipe down and Android's back gesture also close. The web has no drag |
| motion | the system's curve and timing; Reduced Motion follows the system |

Platform limits: a native sheet's detents are fixed heights, so a short list may sit in a sheet taller than it.
On iPad a sheet becomes a form sheet: its form is phase 3.

Re-measure on a device: detent heights against the content with Dynamic Type at its largest; the scrim and
`raised-2` on OLED black; the safe-area inset under the last row; that VoiceOver and TalkBack read the title first
on open and land back on the opener on close; 44 pt targets.

## Open

1. **The desktop form.** DESIGN.md (Shape) rounds only the top corners "on a phone", which implies another form
   on desktop; D draws the same foot sheet at every width. The references point to a side panel for a long list
   (Who reported it), a small centred dialog for one job and a popover for a tiny choice. Phase 3.
2. **No token** for the sheet's maximum height (D: 85% of the viewport) or the head's allowance in the body's
   height (D: 72 px, which the Height rule above replaces). Phase 4a.
3. **Closing on a tap on the scrim** is not in D. Phase 4a.
4. The busy and error rows: not yet drawn in D: gallery, phase 4a. The skeleton is `raised-2`, the same
   as the sheet's surface, so it would not show inside a sheet: phase 4a picks its tone.
5. **D fades the sheet's opacity** as it slides; DESIGN.md's motion row says it slides in and leaves the same way.
   DESIGN.md stands and D's fade goes (gallery, phase 4a).
6. **A toast under a sheet.** The modal `<dialog>` is in the top layer, above `primitive.z.toast`, so a toast fired
   while a sheet is open is hidden behind it. DESIGN.md's stacking list does not name the sheet. Phase 3.
