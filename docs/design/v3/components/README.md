# Component specifications, Design System v3

Direction D, "Night edition with glass lenses" (D-24). Task T-082. [`DESIGN.md`](../../../../DESIGN.md) is the law:
a spec here may add detail and may not contradict it. Where D's pages (`../directions/d/`) and DESIGN.md disagree,
DESIGN.md wins and the spec lists the difference under **Open**. Values are named by their path in
[`design/tokens.v3.json`](../../../../design/tokens.v3.json); `{theme}` in a path means `dark` or `light`, and a rule
names both themes' figures. Measured figures come from the token check (`node docs/design/v3/tokens-check.mjs`, the
contrast table in DESIGN.md), from `system.md` §3, or from the phase 2a measurements (`.context/t082-2a/measure.md`).
The page behaviour notes in [`../pages/`](../pages/) are reused, never restated differently.

## Index

| file | what it covers | phase | state |
|---|---|---|---|
| [`text-styles.md`](text-styles.md) | the three voices and every type role, per script | 2a | written |
| [`button.md`](button.md) | the main action, the outlined action, the quiet text control | 2a | written |
| [`chip.md`](chip.md) | the filter chip row and its "{n} more" control | 2a | written |
| [`navigation.md`](navigation.md) | the masthead, the five destinations, Menu, the top bar, the rail, the skip link | 2a | written |
| `lens-switch.md` | the lens bar, its panes and the drop | 2a | another writer |
| `sheet.md` | the sheet (Menu, Who reported it) | 2a | another writer |
| `toast.md` | the toast | 2a | another writer |

Later batches (2b reading components, 2c partly built, 2d new) add rows here and follow the template below.

## Decisions every spec carries (orchestrator, phase 2a)

These are rules, not proposals. Each spec repeats the ones that touch it.

1. **Glass fill alpha is 0.82 in both themes** (`semantic.{theme}.glass.fill`). At 0.72 the names on the bar fell
   under 4.5 over pure black and pure white backdrops (worst 3.31 dark, 3.53 light); at 0.82 the worst pixel is 4.57
   dark and 4.54 light (measure.md §1).
2. **The focus ring carries a ground-coloured halo**: two 1 px halos (one each side of the ring) inside the lens bar,
   a 5 px halo outside the ring elsewhere (2 offset + 2 ring + 1). It keeps the ring at 3:1 or more over the drop,
   a photograph and the wordmark (measure.md §2).
3. **A chosen chip is marked by a 2 px border against 1 px, weight 600 against 400, and `aria-pressed="true"`**,
   never by its fill alone (the fill is 1.25 dark, 1.16 light against the ground).
4. **Sizes that hold text are rem; bars use `min-height`**, never a fixed `height`, so a reader's text size and
   200% zoom grow them instead of clipping them.
5. **Separate controls keep at least 8 px (`primitive.space.2`) between their targets.** Segments of one control
   may abut when each segment is at least 44 px.
6. **Navigation never clips.** Destinations that do not fit move behind Menu; none is scrolled out of sight.
7. **Focus order is DOM order.** No `tabindex` above 0; the visual order follows the DOM.
8. **Lens names stay English** until the product has translated strings (T-046), marked `lang="en"`.

## Size classes

DESIGN.md names the classes (spec 05: width alone decides) and what D has built inside them. Every spec uses these
five names:

| class | width | what DESIGN.md fixes |
|---|---|---|
| compact-narrow | under 375 | the five sit closer, the bar's segments narrow (`component.lens-key.width` narrow override) |
| compact | 375 to 599 | the phone form |
| medium | 600 to 1023 | **phase 3** designs it; until then D uses the phone form, which spec 05 rule 8 does not allow |
| expanded | 1024 to 1279 | the 88 px masthead, the bar docked, the rail |
| expanded-wide | from 1280 | the detail pane; the scope on one line |

## The template

Every spec has exactly these sections, in this order. Aim for 120 to 200 lines.

1. **Purpose.** One paragraph: the job the component does, in words a first-time reader understands.
2. **References.** Link the design-refs file (`~/prism-program/design-refs/components/<name>.md`). Name three or
   more mobile and three or more desktop references by app, each with what is taken and what is left. State how
   the component differs between phone and desktop.
3. **Anatomy.** Each part, mapped to token names (not raw values). Where no token exists, say so here and list it
   under Open.
4. **Variants.** Each variant, when it is used, what differs.
5. **States.** A table with a row for each of: default, hover, pressed, focus, disabled, busy, selected, empty,
   error. Every row is filled, or reads "does not apply" with the reason.
6. **Sizes per size class.** The five classes above. Medium may say "phase 3" only where DESIGN.md defers it.
7. **Content rules and limits.** Maximum lengths (only those DESIGN.md or D fix; never an invented number),
   truncation or wrap, Devanagari, Kannada, Urdu and right to left, the worst cases.
8. **Accessibility.** Role, accessible name, keyboard, focus ring, target size and gap, contrast pairs by token
   with the measured ratio and its source, reduced motion.
9. **Right and wrong uses.** Three to five of each, concrete.
10. **Native note.** What differs in the mobile app: the native equivalent of each web technique, platform limits,
    what must be re-measured on a device.
11. **Open.** Anything undecided, with the phase that settles it. A state not drawn in D reads "not yet drawn in
    D: gallery, phase 4a". A difference between D and DESIGN.md is listed here.

## Rules of writing

Plain declarative sentences. No marketing voice. No invented numbers, sample counts or example headlines beyond what
D's pages already show. Lens names are never listed as a fixed set: write `{Lens}`. No prism imagery language.
