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
| a two- to four-way setting (spec 03's `Daily · Weekly · Off`) | choice rows ([`form-inputs.md`](form-inputs.md)): the chosen row's 2 px ink edge and weight |
| choose a lens | [`lens-switch.md`](lens-switch.md): the only segmented object, a radio group |

## States

| state | what it looks like | in D |
|---|---|---|
| default | does not apply: no tab exists; each need's component carries its own states | |
| hover | does not apply, as default | |
| pressed | does not apply, as default | |
| focus | does not apply, as default | |
| disabled | does not apply, as default | |
| busy | does not apply, as default | |
| selected | does not apply, as default; the chosen or current item in each component carries the 2 px ink edge (README 9) | |
| empty | does not apply, as default | |
| error | does not apply, as default | |

## Sizes per size class

Does not apply. The lens bar never scrolls and takes its compact form by fit (README 1); the five never scroll and
move behind Menu when they do not fit (README 2); a chip row stays on one line and "{n} more" opens the rest.

## Content rules and limits

- No `role="tab"`, `tablist` or `tabpanel` anywhere (none in D: phase-2c, Lens bar and chips).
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
