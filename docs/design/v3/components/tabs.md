# Tabs and segmented controls (not in this system)

## Purpose

This system has no tabs, and no segmented control other than the lens bar (R8; DESIGN.md, does not contain).
Elsewhere tabs do three jobs: they move between places, they narrow a list, and they set a small choice. Here each
job has its own component: places are navigation, narrowing a list is chips, a two- to four-way setting is choice
rows. The lens bar is the only segmented object, because a lens changes how everything below it reads, and a second
capsule of segments would give its form a second meaning. This spec says where each need goes and why the
references' tabs are left.

## References

File: `~/prism-program/design-refs/components/tabs.md` (7 mobile, 6 desktop). The file finds three families:
underlined text tabs (a view swap), filled chips (a filter) and a segmented control (a setting).

| platform | app | taken | left |
|---|---|---|---|
| mobile | YouTube | | the strip clipped at the edge as a scroll cue (nothing here scrolls sideways) |
| mobile | FotMob | | four underlined tabs (an underline means pressable words here) |
| mobile | South China Morning Post | | upper-case tabs and the "+" |
| mobile | Digg | | tabs over chips: two levels |
| mobile | MLS | pill chips for a filter (chip.md) | the fill as the only mark of the chosen one |
| mobile | Bloomberg | | Explore / Following as tabs (Following is a destination) |
| mobile | Otter AI | a three-way setting inside a settings row (choice rows) | the raised segment |
| desktop | Threads | | equal underlined tabs |
| desktop | Substack | a filter directly over the list it narrows (chips) | the five-word segmented strip |
| desktop | X | | a coloured underline as the only cue |
| desktop | Tines | a two- or three-way setting set apart in a panel (choice rows) | the segmented form |
| desktop | Binance | chips for filters, "All" first | the side widgets |
| desktop | The New York Times | | a single boxed tab |

**Phone and desktop.** The references swap views with tabs on both. Here a phone and a desktop use the same
components: the five destinations (in the masthead, behind Menu, or on the rail from 1024), one chip row over its
list, choice rows in a sheet or a settings page, and the lens bar (floating at the foot on a phone, docked in the
masthead from 1024).

## Anatomy

None of its own.

## Variants

None. Where each need goes:

| need | where it goes |
|---|---|
| move between places (spec 01's "tab", spec 02's "Following tab") | [`navigation.md`](navigation.md): the five destinations, `aria-current="page"` |
| narrow a list (search's kinds, Today's subjects) | [`chip.md`](chip.md): one row, "All" first, `aria-pressed`; search.md: "a tab row: here a chip row" |
| a two- to four-way setting (spec 03's `Daily · Weekly · Off`) | choice rows ([`form-inputs.md`](form-inputs.md)): the lit seat on the chosen row and weight 600 |
| choose a lens | [`lens-switch.md`](lens-switch.md): the only segmented object, a radio group |

## States

No tabs exist in the product (Purpose). The reference prototype
([`../interaction/prototype.html`](../interaction/prototype.html), block `tabs`) draws a tab row from the family rules
(decision 130: text and one travelling seat, weight 600), so its states are settled should a need ever take one. As
drawn: tones run on `--t-fade` · `--ease-out`; a press is a tone with no scale, held at least `--t-press-min`; the seat
travels on `--t-seat` · `--ease-seat`, and a choice by arrow key, or any choice under reduced motion, is placed at once.

| state | what it looks like | prototype |
|---|---|---|
| default | words `--ink-2` at `--fs-2`, no edge and no fill, each tab 44 px high (`--target`), shape `--r-control` | the `tabs` block |
| hover | gated to `(hover: hover) and (pointer: fine)`: the ink flood at `--flood-hover` on a tab not chosen | [hover](../interaction/prototype.html?pin=tabs:hover) |
| pressed | the ink flood at `--flood-press`, the words `--ink`, no scale | [pressed](../interaction/prototype.html?pin=tabs:pressed) |
| focus | the `--ring` ink ring, offset `--ring-offset`, with its `--ring-halo` ground halo | [focus](../interaction/prototype.html?pin=tabs:focus) |
| disabled | does not apply: a tab is never unavailable | |
| busy | does not apply: the panel is already loaded | |
| selected | the one seat travels to the chosen tab (`--seat-rim-c` rim, weakest arc `--rim-lo`, lighting from `--seat-from` over `--t-magnify`), no hue; the word `--ink` at 600; `aria-selected="true"` | [selected](../interaction/prototype.html?pin=tabs:selected) |
| done | the chosen tab's panel prints (`--t-fade`) | [done](../interaction/prototype.html?pin=tabs:done) |
| empty | does not apply: a tab always carries its word | |
| error | does not apply: its panel comes with the page, so a failed load is the page's error | |

Arrive and leave do not apply: the row sits in the page.

## Sizes per size class

Does not apply. The lens bar never scrolls and takes its compact form by fit (README 1); the five never scroll and
move behind Menu when they do not fit (README 2); a chip row stays on one line and "{n} more" opens the rest.

## Content rules and limits

- No `role="tab"`, `tablist` or `tabpanel` anywhere in the product (none in D: phase-2c, Lens bar and chips). The
  reference prototype's tab row (decision 130) is the one place they are drawn, to settle the states.
- An underline never marks a chosen item: it means pressable words in a line ([`link.md`](link.md)).
- Nothing scrolls sideways to reveal more options.

## Accessibility

Each need's component has its own role: the lens bar is `role="radiogroup"` with `role="radio"` segments and a
roving `tabindex`, arrow keys move and choose (mirrored right to left), Home returns to the first; its segments are
112 × 46 (80 × 46 under 375 px) and abut, one composite control (README 11). Chips are buttons with `aria-pressed`, 44
high, 8 px apart. Destinations are links with `aria-current` (phase-2c, Lens bar and chips).

## Right and wrong uses

Right:
- Search's Stories and Reports as chips over the results.
- `Daily · Weekly · Off` as three choice rows.
- Following as the fourth destination.

Wrong:
- An underlined tab strip.
- A segmented capsule for a setting or a filter.
- Tabs inside a sheet.
- A tab strip clipped at the edge to show there is more.

## Native note

The app keeps the rule: no `Picker` with `.segmented` style and no Material `TabRow` or `SegmentedButton` for these
needs. The app's form of the five (a system tab bar or the web's form) is undecided ([`navigation.md`](navigation.md)
Open: T-083, app lane).

## Open

1. Whether exclusive chips are a radio group rather than `aria-pressed` buttons (chip.md Open): phase 4a.
2. The app's form of the five destinations: Open: T-083, app lane.
