# Navigation: masthead, the five destinations, Menu, top bar, rail

## Purpose

Navigation tells a reader where they are and gets them to the five places Prism has: Today, Stories, Search,
Following and You. It is words, never icons alone. On a page that lists the day the five sit in the masthead; on a
page that shows one thing (a record, a story, one happening of the edition, the End) they wait behind **Menu** on a
phone, and a top bar gives the way back, where the reader is (`{k} of {n}`) and Share. From 1024 one masthead holds
the wordmark, the day, the five and the lens bar, and a page with a list of its own adds a rail. The lens bar is not
navigation: it is specified in `lens-switch.md`, and this spec only says where it sits.

## References

File: `~/prism-program/design-refs/components/navigation.md` (9 mobile, 7 desktop).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Bloomberg | the word is always present for each destination | the icon over it (D's five are words) and the per-row actions |
| mobile | Yahoo News | a small fixed set of destinations | the topic strip |
| mobile | The New York Times | four destinations in words | the underline on the current one: a 2 px line keeps its one meaning |
| mobile | Apple News | Following as its own place; a page with a named way back and its title | the separate Search button |
| mobile | Medium | nothing: icon-only tabs are rejected | the icon-only tab bar, the floating button |
| desktop | The New York Times | the destinations as one line of words | the date and ticker row, the drop-down carets |
| desktop | Quartz | a sparse top bar; its menu control needs a word, not an icon alone | the centred wordmark |
| desktop | Substack | a labelled rail with the current item marked | the Create button, the right-hand cards |
| desktop | Wise newsroom | a menu control that opens a labelled panel (here, Menu's sheet) | the descriptions under each item |
| desktop | Digg | nothing: an icon-only rail is rejected | the avatar rail, the widget rail |

**Phone and desktop.** Neither web form has a bottom tab bar: the foot of a phone belongs to the lens bar, and
DESIGN.md allows at most two pinned bars. On a phone the five are a second masthead row (pages that list the day) or
sit behind Menu (pages that show one thing), with the top bar under the masthead. From 1024 they join the wordmark,
the day and the docked lens bar in one 88 px row; a rail appears at the left where a page has a list of its own.

## Anatomy

| part | what it is | tokens |
|---|---|---|
| skip link | first in the DOM: "Skip to the content", to `main` | fill `semantic.{theme}.raised-2`, padding `primitive.space.3`, stacking `primitive.z.skip-link` |
| masthead | not pinned; scrolls with the page | `primitive.z.masthead`; side margin `component.shell.gutter` (phone), `component.shell.page-x` (from 1024); row `min-height` `component.shell.masthead-height`, from 1024 `component.shell.masthead-height-desktop` |
| wordmark | one link, named by the address, "readPrism.news" | Newsreader (`primitive.fontFamily.record`), `semantic.role.row`; "Prism" `fontWeight.strong` in `ink`, "read" and ".news" `fontWeight.text` in `ink-2`; the mark at 20 px (no token) |
| the day, or the scope | a status line, Today, the End and search only | `semantic.role.small`, `ink-2`; the lens name in its hue (see `lens-switch.md`) |
| the five | a `nav` of five links | `semantic.role.ui`, `fontWeight.text`, `ink-2`; current: `fontWeight.strong`, `ink`; target `primitive.size.target`; gap at least `primitive.space.2`; side padding 10 px, 4 px under 375 (no token) |
| Following's count | how many followed stories moved, beside the word | `primitive.fontFamily.mono`, `semantic.role.mono-min`, `ink` |
| Menu | a button with the menu icon and the word "Menu" | `semantic.role.ui`, `ink`; target `primitive.size.target` |
| top bar | the way back · `{k} of {n}` · Share | row `min-height` `component.shell.masthead-height`; controls as Menu; `{k} of {n}` in `semantic.role.meta`, its digits mono |
| press tone | the buttons' tone over a pressed target | ink mixed at 11% (no token), shape `primitive.radius.control` |
| rail | a `nav` named by its label, from 1024, only where a page has one | width `component.shell.rail`; sticky |

## Variants

- **Masthead, a page that lists the day** (Today's cover and End, search): the wordmark and the day (or, under a
  lens, its scope) on the first row; the five on the second row on a phone, in the same row from 1024.
- **Masthead, a page that shows one thing** (a record, a story, one happening of the edition, the End): the wordmark
  and Menu up to 1023, no scope; the five in the row from 1024.
- **Menu**: opens a sheet holding the five, one a line (`sheet.md`). Escape closes it and returns focus to Menu.
- **Top bar**: on a page that shows one thing. The way back is named for where it goes ("Back to Today", "Back to
  the story") and keeps the theme, the language and the lens. `{k} of {n}` only for a happening in the edition
  ("End" on the End); empty otherwise. Share copies the address and confirms with a toast. From 1024 `{k} of {n}`
  stands above the headline instead.
- **Rail** (from 1024): a `nav` named by its title, e.g. "Stories that run for days" on a story; its title is a
  label, not a heading. Not drawn when it would be empty.
- **Bottom tab bar**: not used on the web (Purpose). The app's form is open.

## States

| state | what it looks like | in D |
|---|---|---|
| default | the five in ink-2 at 400; Menu, back and Share in ink with their icons | drawn (sheet: The page shell) |
| hover | does not apply: D gives navigation no hover; the press tone answers a pointer as it does a finger | |
| pressed | the 11% ink tone over the whole target, capsule-shaped, at once (no transition); the platform's tap flash is off | in CSS; not drawn |
| focus | the 2 px ink ring, offset 2 px, with a 5 px ground halo outside it; the five's row pads its scroll box so no ring is cut | ring drawn; halo not drawn |
| disabled | does not apply: no destination, Menu or Share is ever unavailable in D | |
| busy | does not apply: a destination navigates and the page it opens shows its own loading; Menu opens at once | |
| selected | the current destination: `aria-current="page"`, ink, weight 600; the same in Menu's sheet; the rail's current item likewise, never a side stripe | drawn |
| empty | the top bar's middle is empty for a record outside the edition; a rail with nothing in it is not drawn | drawn (`record.html?one=1`) |
| error | does not apply: the frame is not loaded data; a page's error sits in `main` while the frame stays usable | |

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact, the five set closer; any destination that does not fit at its target and gap moves behind Menu |
| compact | masthead row (wordmark, the day) and the five's row; or wordmark and Menu, then the top bar; the lens bar floats at the foot |
| medium | phase 3 (DESIGN.md defers the medium class); until then as compact |
| expanded | one row of `component.shell.masthead-height-desktop`: wordmark, the day or scope (may take two lines), the five, the lens bar docked at the end (at most `component.bar.max-width-desktop`); the rail where a page has one |
| expanded-wide | as expanded; the scope on one line; the detail pane (`component.shell.detail`) where a screen fills it |

Rows use `min-height`, never `height`, and text sizes are rem, so 200% text grows the masthead and the top bar.

## Content rules and limits

- **Never clip, never wrap.** The five keep one line. Destinations that do not fit move behind Menu, in order; none
  is scrolled out of sight. Menu's sheet always holds all five.
- The wordmark is never cut, never "Prism" alone. The scope may take two lines; "reads {k} of {n}" never splits.
- The way back names its destination in full; it wraps inside its control rather than shrink below the target.
- Following's count is printed as a number.
- **Scripts.** Kannada's five are the longest D carries (one went past the row at 320 and 390 in D). In Urdu every
  destination sets at 400, so the current one is ink against ink-2 and `aria-current`.
- **Right to left.** The masthead and the top bar follow the page's direction; the back arrow mirrors, Share's icon
  does not; figures in `{k} of {n}` stay left to right.

## Accessibility

- **Landmarks.** One `header` for the masthead, the five in a `nav` named "Primary" (translated), the rail a `nav`
  named by its label, the top bar a `header`; every `nav` named. One `h1` per page, never in the frame.
- **Names.** The wordmark's name is the address. A destination's name is its word; Following with a count is named
  "Following, {k} stories moved", the count hidden. Menu is `aria-haspopup="dialog"`.
- **Keyboard and order.** Focus order is DOM order: the skip link, the wordmark, Menu or the five, then what the DOM
  puts next. Menu opens a modal dialog; Escape closes it and focus returns to Menu.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, with a 5 px `semantic.{theme}.ground` halo. Measured without the halo (measure.md §2):
  on the skip link 1.99 · 2.38 (fails: it sits on the wordmark), with it 16.63 · 16.16; on the five over the
  photograph the sampled placements pass (lowest 8.57 · 10.69), the photograph's worst pixel is 1.22 · 1.11.
- **Targets and gaps.** At least 44 × 44 (measured: `a.wm` 151.7 × 44, `a.dest` 44 × 44, Menu 69 × 44, back
  83.3 × 44, Share 82.1 × 44). Separate targets keep at least 8 px apart.
- **Contrast** (token check, dark · light): a destination, ink-2 on ground 8.37 · 6.85; the current one, ink on
  ground 16.63 · 16.30; in Menu's sheet on raised-2, ink-2 7.19 · 7.66 and ink 14.28 · 18.25; the scope in the
  desktop masthead 8.37 · 6.85 (system.md §3).
- **Reduced motion.** Nothing in the frame moves; Menu's sheet appears at once (`sheet.md`).

## Right and wrong uses

Right:
- Today on a phone: the wordmark and the day, then Today · Stories · Search · Following · You, Today in ink at 600.
- A record on a phone: the wordmark and Menu, then "Back to Today · 3 of 6 · Share".
- A story from 1024: the rail "Stories that run for days" with this story in ink and weight.
- The skip link as the first Tab stop on every page.

Wrong:
- Icons without words for any destination.
- A sixth destination squeezed into the row, or the five scrolled sideways with one out of sight.
- An underline or a side stripe for the current item.
- A pinned masthead on a phone as well as the floating lens bar.

## Native note

- **Top bar.** The platform's navigation bar: the way back is the system back (iOS edge swipe, Android back), and
  returning keeps the scroll place (record.md). Share opens the system share sheet.
- **Menu** becomes the platform's sheet (`sheet.md`). The skip link has no native equivalent; on a screen change
  accessibility focus moves to the first heading.
- **Search** puts its field in the navigation bar (search.md: `.searchable`, `SearchBar`).
- **Re-measure on a device:** the top bar's back word in Kannada at the largest Dynamic Type size; the masthead
  under the status bar and the safe area; 44 pt and 48 dp targets with their gaps.

## Open

- **The app's form of the five** (a system tab bar beside the lens bar, or the web's form) is undecided; a tab bar
  is a second pinned bar under DESIGN.md's density limit (phase 3, app lane).
- **This phase's decision contradicts DESIGN.md:** DESIGN.md (Size classes) says a longer set of the five "scrolls
  inside its row with the bar's edge fade"; the decision is that they never clip and move behind Menu. Amend
  DESIGN.md (phase 2a). In D the row scrolls: Kannada hides 1 at 320 and 390, 2 under stress at 320; at 200% zoom
  (195 css px) 2 of 5 are cut.
- **D contradicts the gap rule** (DESIGN.md open item 4, now decided): destinations 2 px apart (0 under 375), the
  wordmark 2 px from the first, Back and Menu and Menu and Share 4 px. D's English five fill the 320 row exactly with
  no gap, so with 8 px some move behind Menu there: measure when D is fixed (phase 2a).
- **D uses fixed heights:** `.mast-row` and `.tbar` set `height: 48px`; at 200% zoom the masthead's content is
  62 px in a 48 px row and a record page scrolls sideways 69 px. `min-height` and rem (phase 2a). How the wordmark
  and Menu share a 195 css px row is to be settled with that fix (phase 2a).
- **Page notes contradict D's DOM order:** story.md and search.md list the lens bar right after the five; on a
  phone D puts it after `main` and the footer (Today at 390: stop 32 of 38). Focus order is DOM order: either the
  notes or the DOM changes (phase 2a, with `lens-switch.md`).
- In Urdu the current destination differs from the others by ink tone and `aria-current` alone (weight is held at
  400): it needs a second visible cue (phase 2a).
- Following's count prints "9+" past nine and sets in mono; DESIGN.md prints counts as numbers and keeps mono for
  provenance (phase 2b).
- No token for the press tone (11%), the destinations' side padding (10 px, 4 px), the top bar's control gap
  (6 px), the wordmark's gap (7 px) and mark (20 px), the focus halo (5 px) (phase 2a, with T-084).
- The five's words over the photograph from 1024 are not measured; only the ring is (phase 2a).
- The footer's links on wrapped lines are 0 px apart; that belongs to the footer's spec (a later batch).
- Pressed and the focus halo: not yet drawn in D: gallery, phase 4a.
