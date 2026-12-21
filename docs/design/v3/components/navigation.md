# Navigation: masthead, the five destinations, Menu, top bar, rail

## Purpose

Navigation tells a reader where they are and gets them to the five places Prism has: Today, Stories, Search,
Following and You. It is words, never icons alone. Under 1024 the five ride in **the band** on every page: one glass
plate floating at the foot, the lens bar its first row and the five its second (README decision 118, DESIGN.md
Material). The masthead above holds the wordmark and the day (a page that lists the day) or the wordmark and **Menu**
(a page that shows one thing: a record, a story, one happening of the edition, the End; Menu under 600 only), and on
a page that shows one thing a top bar gives the way back, where the reader is (`{k} of {n}`) and Share. From 1024
one sticky glass masthead holds the wordmark, the day, the five and the lens bar docked as a well, and a page with a list of its own adds a rail (the list rail;
there is no navigation rail at any width). The lens bar is not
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

**Phone and desktop.** Neither web form has a bottom tab bar of its own: under 1024 the foot belongs to the band,
the lens bar over the five in one plate, which is one pinned surface (DESIGN.md allows at most two pinned bars). The
phone's masthead is ground and does not stick; the top bar sits under it on a page that shows one thing. From 1024
the five join the wordmark, the day and the docked lens bar in one 88 px sticky glass row; a rail appears at the left
where a page has a list of its own.

## Anatomy

| part | what it is | tokens |
|---|---|---|
| skip link | first in the DOM: "Skip to the content", to `main` | fill `semantic.{theme}.raised-2`, padding `primitive.space.3`, stacking `primitive.z.skip-link` |
| masthead | not pinned; scrolls with the page | `primitive.z.masthead`; side margin `component.shell.gutter` (compact), `component.shell.margin-medium` (medium), `component.shell.page-x` (from 1024); row `min-height` `component.shell.masthead-height`, at medium `component.shell.masthead-height-medium`, from 1024 `component.shell.masthead-height-desktop` |
| wordmark | one link, named by the address, "readPrism.news" | Newsreader (`primitive.fontFamily.record`), `semantic.role.row`; "Prism" `fontWeight.strong` in `ink`, "read" and ".news" `fontWeight.text` in `ink-2`; the mark at `primitive.size.icon` |
| the day, or the scope | a status line, Today, the End and search only | `semantic.role.small`, `ink-2`; the lens name in its hue (see `lens-switch.md`) |
| the five | a `nav` of five links | `semantic.role.ui`, `fontWeight.text`, `ink-2`; current: `fontWeight.strong`, `on-glass` and the ink seat (its 2 px rim, no hue; DESIGN.md Material); target `primitive.size.target`; gap at least `primitive.space.2`; side padding 10 px, 4 px under 375 (no token) |
| Following's count | how many followed stories moved, beside the word | a number in the text voice, `semantic.role.ui`, `ink` (never mono: it is a count, not provenance) |
| Menu | a button with the menu icon and the word "Menu" ([`button.md`](button.md)'s quiet control with icon); it carries Following's count when Following is behind it | `semantic.role.ui`, `ink`; target `primitive.size.target` |
| top bar | the way back · `{k} of {n}` · Share | row `min-height` `component.shell.masthead-height`, side padding `component.shell.topbar-padding`; the way back and Share are [`button.md`](button.md)'s quiet control with icon (gap and padding `primitive.space.2`); `{k} of {n}` in `semantic.role.meta`, its digits mono |
| press tone | the buttons' tone over a pressed target | `--flood-press` (README decision 127), shape `primitive.radius.control` |
| rail | a `nav` named by its label, from 1024, only where a page has one | width `component.shell.rail`; sticky |

## Variants

- **Masthead, a page that lists the day** (Today's cover and End, search): the wordmark and the day (or, under a
  lens, its scope); under 1024 the five are in the band, from 1024 in the masthead row.
- **Masthead, a page that shows one thing** (a record, a story, one happening of the edition, the End): the wordmark
  and Menu under 600, no scope; the top bar under the masthead up to 1023; the five in the band under 1024, in the
  masthead row from 1024.
- **Menu**: opens a sheet holding the five, one a line (`sheet.md`). Escape closes it and returns focus to Menu.
- **Top bar**: on a page that shows one thing. The way back is named for where it goes ("Back to Today", "Back to
  the story") and keeps the theme, the language and the lens. `{k} of {n}` only for a happening in the edition
  ("End" on the End); empty otherwise. Share copies the address and confirms with a status line in place, beside
  it; a failed copy is one `role="alert"` line. Share never toasts. From 1024 `{k} of {n}` stands above the
  headline instead.
- **Rail** (from 1024): a `nav` named by its title, e.g. "Stories that run for days" on a story; its title is a
  label, not a heading. Not drawn when it would be empty.
- **Bottom tab bar**: not used on the web (Purpose). The app's form is open.

## States

The five, the rail's items and the skip link are one family with the controls (DESIGN.md Motion, "destinations").
Menu, the way back and Share are [`button.md`](button.md)'s quiet control with icon and take its states.

| state | what it looks like | in D |
|---|---|---|
| default | the five resting in `--on-glass-2` at 400; Menu, back and Share in ink with their icons. Under 1024 the five are the band's second row (live glass in the full and lean tiers; in solid, under reduced transparency and when capped, the static form: `--glass-solid`, a `--hairline` `--glass-rim`, `--glass-top`); from 1024 they sit in the sticky glass masthead (`--glass`; its static form `--ground` and its hairline). The words look the same in every tier | drawn (sheet: The page shell) |
| hover | under a fine pointer only (`@media (hover: hover) and (pointer: fine)`): a resting destination or rail item takes `--flood-hover` over its target and its word turns `--on-glass`, on `--t-fade` · `--ease-out` (reduced motion: at once); the current one takes none, its seat is there. The skip link's underline (`--underline`, `--underline-offset`) turns from `--ink-3` to currentColor. A tap leaves no hover behind | [destination-phone:hover](../interaction/prototype.html?pin=destination-phone:hover) · [destination-desktop:hover](../interaction/prototype.html?pin=destination-desktop:hover) · [rail-item:hover](../interaction/prototype.html?pin=rail-item:hover) · [skip-link:hover](../interaction/prototype.html?pin=skip-link:hover) |
| pressed | `--flood-press` over the whole target, capsule-shaped, painted at once on pointerdown and held at least `--t-press-min`; on the current one the seat gives to `--seat-squash` and springs back; the platform's tap flash is off | [destination-phone:pressed](../interaction/prototype.html?pin=destination-phone:pressed) · [destination-desktop:pressed](../interaction/prototype.html?pin=destination-desktop:pressed) · [rail-item:pressed](../interaction/prototype.html?pin=rail-item:pressed) · [skip-link:pressed](../interaction/prototype.html?pin=skip-link:pressed) |
| focus | the ring (`--ring` in `--ink`, `--ring-offset`, corners `--r-ring`) with its `--ring-halo`; in the band it is drawn inset, the halo in the glass's solid colour; the skip link's halo is its own `--raised-2`, so the ring never sits on the wordmark; nothing clips the ring | [destination-phone:focus](../interaction/prototype.html?pin=destination-phone:focus) · [destination-desktop:focus](../interaction/prototype.html?pin=destination-desktop:focus) · [rail-item:focus](../interaction/prototype.html?pin=rail-item:focus) · [skip-link:focus](../interaction/prototype.html?pin=skip-link:focus) |
| disabled | does not apply: no destination, rail item, skip link, Menu or Share is ever unavailable | |
| busy | the destination or rail item just pressed becomes current at once (the seat travels to it), and the seat's ring runs once toward `--busy-reach` over `--t-busy` while the next page loads (`aria-busy` on the `nav`); it never loops. Reduced motion: the seat is placed at once and the ring stands at its reach. The skip link has none: it jumps at once | [destination-phone:busy](../interaction/prototype.html?pin=destination-phone:busy) · [destination-desktop:busy](../interaction/prototype.html?pin=destination-desktop:busy) · [rail-item:busy](../interaction/prototype.html?pin=rail-item:busy) |
| selected | the current destination: `aria-current="page"`, `--on-glass`, weight 600, and the lit seat (decision 128) under it: body `--flood-hover`, no hue. One seat per group travels to the current item. The same in Menu's sheet and on the rail's current item; in every language; never tone alone, never a side stripe | [destination-phone:selected](../interaction/prototype.html?pin=destination-phone:selected) · [destination-desktop:selected](../interaction/prototype.html?pin=destination-desktop:selected) · [rail-item:selected](../interaction/prototype.html?pin=rail-item:selected) |
| done | the ring closes over `--t-fade`, rests `--t-hold` a third, and goes; the next page's title prints (`--t-fade`). The skip link's result is focus on `main` | [destination-phone:done](../interaction/prototype.html?pin=destination-phone:done) · [destination-desktop:done](../interaction/prototype.html?pin=destination-desktop:done) · [rail-item:done](../interaction/prototype.html?pin=rail-item:done) |
| empty | the top bar's middle is empty for a record outside the edition; a rail with nothing in it is left out | drawn (`record.html?one=1`) |
| error | does not apply: the frame is not loaded data; a page's error sits in `main` while the frame stays usable | |

Forced colours: the band and the masthead are `Canvas` with a 1 px `CanvasText` border and no glass; the current destination's seat is a 2 px `Highlight` outline, its word still at 600 with `aria-current`; the ring is `CanvasText`, so no state rests on a tone.

## Sizes per size class

| class | rule |
|---|---|
| compact (under 600) | a masthead row (wordmark, the day; or wordmark and Menu, then the top bar); the band floats at the foot, the lens bar over the five. Under 375 the five set closer; a destination that does not fit the band at its target and gap moves behind Menu, and any that fits is shown |
| medium (600 to 1023) | one masthead row on every page, at least `component.shell.masthead-height-medium` (3.5rem), on `component.shell.margin-medium` (40): the wordmark and the day or scope; no Menu. The band floats at the foot as on the phone, the five its second row. A record or a story keeps the top bar under the masthead. The five's fit in the band at 600 with 200% text (Kannada was the widest in the masthead row) is not measured (Open) |
| under 480 px high (any width under 1024) | nothing pins: the band leaves the foot and sits in the page's flow under the masthead, the lens bar (compact by fit) over the five. Measured before the band: 0 px pinned at 844 × 390, 667 × 375 and 568 × 320 |
| expanded (1024 to 1279) | one row of `component.shell.masthead-height-desktop`: wordmark, the day or scope (may take two lines), the five, the lens bar docked at the end (at most `component.bar.max-width-desktop`); the rail where a page has one |
| large (1280 to 1535) | as expanded; the scope on one line; the detail pane (`component.shell.detail`) where a screen fills it |
| xlarge (from 1536) | as large, inside `component.shell.max-width` (1600) |

Rows use `min-height`, never `height`, and text sizes are rem, so 200% text grows the masthead and the top bar.

## Content rules and limits

- **Never clip, never break inside the group, never scroll.** The five keep the band's one row (from 1024 the
  masthead's). Under 600, destinations that do not fit move behind Menu. Any that fits is shown, so a short word later in the row is not hidden behind a long one. None is scrolled out of
  sight. Menu's sheet always holds all five. When Following is behind Menu, its count moves onto Menu.
- The wordmark is never cut, never "Prism" alone. The scope may take two lines; "reads {k} of {n}" never splits.
- The way back names its destination in full; it wraps inside its control rather than shrink below the target.
- Following's count is printed as a number in the text voice, never capped ("9+") and never in mono.
- **Scripts.** Kannada's five are the longest D carries (after phase 2a: Today, Stories, Search and You shown, Following behind Menu, at 320 to 390). In
  Urdu every destination sets at 400, so the current one is told by its seat (the 2 px rim) as well as ink and
  `aria-current`. Every label takes the script's leading under `:lang()` (README decision 12).
- **Right to left.** The masthead and the top bar follow the page's direction; the back arrow mirrors, Share's icon
  does not; figures in `{k} of {n}` stay left to right.

## Accessibility

- **Landmarks.** One `header` for the masthead, the five in a `nav` named "Primary" (translated), the rail a `nav`
  named by its label, the top bar a plain `div` (phase 3a fix F11: the masthead is the page's one banner; measured at
  768, one banner on each of the seven pages, where the record, story, `/plus` and `/account` had two); every `nav` named. One `h1` per page, never in the frame.
- **Names.** The wordmark's name is the address. A destination's name is its word; Following with a count is named
  "Following, {k} stories moved", the count hidden; Menu carrying that count says the same words in its name. Menu
  is `aria-haspopup="dialog"`.
- **Keyboard and order.** Focus order is DOM order: the skip link, the wordmark, Menu or the five (and on a page
  that shows one thing, the top bar), then the lens bar, then `main`. Measured at 768: skip, wordmark, the five,
  (on a record: Back, Share), the lens bar, `main`, the phone's order. The lens bar follows the masthead on every
  page, though on a phone and at medium it is drawn at the foot (README decision 5): its Tab position is the phone's
  by design, not its seat (a11y M2, kept; decision 86). Menu opens a modal dialog; Escape closes it
  and focus returns to Menu.
- **Focus ring.** 2 px `semantic.{theme}.focus`, offset `primitive.stroke.ring-offset`, corners
  `primitive.radius.ring`, with its `semantic.{theme}.ground` halo (`primitive.stroke.ring-halo`). Measured
  without the halo ([phase-2a.md](../measurements/phase-2a.md) §2): on the skip link 1.99 · 2.38 (fails: it sits on the wordmark), with it
  16.63 · 16.16; the photograph's worst pixel is 1.22 · 1.11, which is why the halo borders the ring. With the halo,
  the five over the photograph measure at least 6.68 · 8.56 ([phase-2a.md](../measurements/phase-2a.md) "After").
- **Focus not obscured (2.4.11).** The phone masthead is not pinned; the floating band never covers a focused control
  (`scroll-padding-block-end`, DESIGN.md Lines).
- **Targets and gaps.** At least 44 × 44 (measured: `a.wm` 151.7 × 44, `a.dest` 44 × 44, Menu 69 × 44, back
  83.3 × 44, Share 82.1 × 44). Separate targets keep at least `primitive.space.2` apart (measured after phase 2a:
  at least 8.0 px in all 77 page, width and language cases).
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px and at 200% text nothing scrolls sideways and nothing is cut:
  the rows grow (`min-height`), and what does not fit moves behind Menu (measured after phase 2a at 195 css px and
  root 200%: page scroll 0, 0 cut). Text spacing overrides are not measured: the fit check must run again when
  spacing changes.
- **Contrast** (token check, dark · light): a destination, ink-2 on ground 8.37 · 6.85; the current one, ink on
  ground 16.63 · 16.30; in Menu's sheet on raised-2, ink-2 7.19 · 7.66 and ink 14.28 · 18.25; the scope in the
  desktop masthead 8.37 · 6.85 (system.md §3).
- **Reduced motion.** Nothing in the frame moves: the seat is placed at once and a busy ring stands at its reach;
  Menu's sheet appears at once (`sheet.md`).

## Right and wrong uses

Right:
- Today on a phone: the wordmark and the day in the masthead; in the band, Today · Stories · Search · Following ·
  You, Today on the seat at 600.
- A record on a phone: the wordmark and Menu, then "Back to Today · 3 of 6 · Share".
- A story from 1024: the rail "Stories that run for days" with this story in ink and weight.
- A record at 768: the wordmark in the masthead row, then "Back to Today · 3 of 6 · Share"; the five in the band.
- The skip link as the first Tab stop on every page.

Wrong:
- Icons without words for any destination.
- A sixth destination squeezed into the row, or the five scrolled sideways with one out of sight.
- Hiding a destination that fits because one before it does not.
- Following's count as "9+", or in mono.
- An underline or a side stripe for the current item.
- A pinned masthead on a phone as well as the floating lens bar.
- A navigation rail, icons or Menu at medium (ruling R1).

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
  is a second pinned bar under DESIGN.md's density limit (app lane, T-083; [`../layouts/shell.md`](../layouts/shell.md)
  For the mobile app).
- **Spec 05 still allows `9+`** on Following; this spec forbids it and wins (ruling P9). Spec 05 is not edited in
  phase 3a: for T-083.
- **When the current destination is behind Menu** (under 375, a long translation), the band's row shows no current
  item. Its form is not decided (with the founder).
- **A shorter Kannada "Following"** would keep it on the first screen at 320 (T-046).
- No token for the destinations' side padding (7 px) or the wordmark's gap (with T-084); the press tone is
  `--flood-press` (README decision 127). The top bar's controls are on the space scale now (button.md, quiet control with icon).
- The five's words over the photograph from 1024 are not measured; only the ring is (phase 4a).
- Pressed and the focus halo on every placement are drawn in the [prototype](../interaction/prototype.html)
  (States).
