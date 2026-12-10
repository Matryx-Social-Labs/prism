# Lens switch: the lens bar, its drop, and the lens reading

## Purpose

A reader chooses how to read the day. Reader is the plain reading; a lens is a professional reading the product
has written for some happenings. **Part A, the bar:** the one glass object, a radio group of Reader and each lens,
the chosen one under a drop of clear glass. **Part B, the lens reading:** how the page answers: the count in the
lens's hue with "{Lens} read", the brief's reading, the scope line. Choosing changes no order and hides nothing, and
holds for the rest of the day's visit (DESIGN.md, Lens behaviour). Sections split A and B where they differ.

## References

File: `~/prism-program/design-refs/components/lens-switch.md` (a consolidation of the rows `d-lens-bar`,
`d-lens-droplet`, `d-lens-pane`, `d-lens-switch`, `d-lens-read-mark`; 20 mobile, 18 desktop distinct screens).

| platform | app | taken | left |
|---|---|---|---|
| mobile | Instagram | one capsule floating over content, the chosen item a lighter seat inside it | the icon-only tabs |
| mobile | Tide Guide | rows run under the floating bar; the bar needs a solid form | the scroll-edge fade band (DESIGN.md adds none behind the bar) |
| mobile | Meta AI, Roku, Liven | a clear centre with a lit gradient rim, brighter on one side: the drop's rim | the orb, the filled glowing body |
| mobile | Tiimo, Linear Mobile | shape first, then the word, so a state survives greyscale | the status shapes as such (dashed rings are not in DESIGN.md) |
| mobile | Ubank, Craft | one list, several renderings chosen by labelled segments | regrouping the list (a lens never reorders) |
| mobile | WHOOP, Otter AI | the figure stays white, the hue reaches only the mark; disc and name in one hue, text in ink | the hue on prose |
| mobile | Givingli, Calm / Asana | | a detail background tinted by the item's hue (no washes); chips used as scopes (a lens is not a filter) |
| desktop | Open | a pill row in the top bar; the content beneath re-renders | the inverted chosen pill |
| desktop | Subframe | the chosen item a recessed lit glass tile, the glyph lit | its extra items |
| desktop | Revolut | a 2 px outline with a gap carries the choice: the model for the more-contrast ring | outline as the default chosen form |
| desktop | ClickUp / Amplitude | view tabs over the same data | tabs that change the data |
| desktop | Asana, ClickUp | colour and icon chosen together, so shape backs hue; word, icon and count in one unit | the pill fill |
| desktop | YouTube Music, Dribbble, hilos | | filter chips over one list; a tint per card or group (no cards, no tints) |

Not from Mobbin (caveats kept verbatim from the file):

- lens-droplet: STILLS ONLY. Mobbin shows no motion, no refraction and no drop that travels or stretches on either
  platform (no dispersion/droplet-selection example found). The travel, stretch and magnify are NOT FROM MOBBIN:
  described from Apple iOS 26 Liquid Glass (the selected segment morphs via glassEffectID inside one
  GlassEffectContainer) and from lens-drop.md Part B web findings; not counted as Mobbin references.
- lens-switch: Mobbin shows screens, not the transition; the origin-aware brief reveal ("dye through water") is NOT
  FROM MOBBIN (Apple Weather-style radial reveals and the animation-vocabulary skill describe it).

**Phone and desktop.** On a phone the bar floats at the foot over the content; from 1024 it docks at the end of
the masthead, over the cover photograph, so the solid form and contrast over a photograph matter more there. The
drop, panes, marks and brief are the same on both; on desktop the marks also reach the rail and the detail pane.

## Anatomy

### A. The bar

| part | token | note |
|---|---|---|
| capsule | `component.bar.radius` (`primitive.radius.bar`), `component.bar.padding` | one capsule, Reader first, then each lens in the order `/api/v1/lenses` returns |
| glass | `semantic.{theme}.glass.fill` blurred by `component.bar.blur`, saturated by `component.bar.saturate` | fill alpha **0.82 in both themes** (orchestrator, phase 2a; README decision 1) |
| solid form | `semantic.{theme}.glass.solid` | the default; glass only where `backdrop-filter` is supported; solid again under reduced transparency |
| rim, top light, sheen | `semantic.{theme}.glass.rim`, `.top`, `.sheen`, a `primitive.stroke.hairline` border | |
| shadow | `semantic.{theme}.drop` | the bar's own, the only shadow besides the drop's contact line |
| segment (a radio) | `component.lens-key.width` (narrow override under 375), `.height`, `.radius` | at least 112 wide (80 under 375), growing with its name; abuts its neighbours |
| pane | `component.pane.size`, fill `semantic.{theme}.lens.<slot>.hue` at `semantic.{theme}.alpha.pane`, rim `.rim` at `component.pane.rim-opacity`, highlight at `semantic.{theme}.alpha.highlight` | shape from `primitive.lens.shape.*`; `aria-hidden` |
| name | `semantic.role.ui`, `primitive.fontWeight.text`; resting `semantic.{theme}.on-glass-2`; hover `on-glass` | `lang="en"` until T-046 |
| chosen name | `primitive.fontWeight.strong`; `semantic.{theme}.lens.<slot>.on`; Reader `on-glass` | |
| drop (seat) | `component.seat.radius`, `.rim-width`, light `semantic.{theme}.seat.shade`, `.contact`, `.base`, `.spec`; Reader's rim `semantic.{theme}.clear.rim` | lit from the top left in every theme and direction; rim hottest at the lower-right cap |
| pane under the drop | scale `component.pane.magnify`, fill plus `component.pane.chosen-fill-rise` | Reader's pane stays clear |
| lock | interface icon at 16, text colour | after the name, `aria-hidden` |
| stacking | `primitive.z.dock`; the drop `primitive.z.seat` under the segments `primitive.z.lens-key` | |
| focus ring | `primitive.stroke.ring`, `semantic.{theme}.focus`, drawn inside the segment; a `primitive.stroke.ring-halo` line of `semantic.{theme}.ground` each side of the ring | inset 6 px and corners 18 px have no token (Open) |

**Shapes.** Each lens has one shape (`primitive.lens.shape.*`). Policy's is a hexagon. Reader has no shape and no
hue: its segment carries its name alone. Slot 5 is a half disc; slot 6 is open (see Open). Shapes are never
mirrored. **A lens without a shape does not ship:** a lens past the slots that have shapes is not shown in the bar
until it has one.

**Compact form.** One control, at least `primitive.size.target` high, inside the same capsule: the chosen lens's
pane and name under the drop. It opens a sheet ([`sheet.md`](sheet.md), choice variant) listing every lens as the
same radio group. Its parts take the tokens above.

### B. The lens reading

| part | token | note |
|---|---|---|
| the count in the hue | `semantic.{theme}.lens.<slot>.hue` on the count's figure and a row's figure | size and face unchanged (`semantic.role.fig`, `row-n`) |
| "{Lens} read" | pane at `component.pane.size-small` plus the words in the hue, `primitive.fontWeight.strong`; `semantic.role.ui` under a count, `semantic.role.meta` in a row | under the count, never inside its sentence |
| the brief's rule | `primitive.stroke.rule` in the hue (Reader: ink) | the only 2 px line in a hue |
| the brief's label | pane at `component.pane.size-brief` plus the short name, `semantic.role.ui`, strong, in the hue; Reader: "The brief", no pane | |
| "Written by software from the {k} reports below" | `semantic.role.meta`, `semantic.{theme}.ink-3` | always before what it says |
| the reading | record voice, `semantic.role.brief`, 400, `primitive.lineHeight.latin-page`, `semantic.{theme}.ink`; points `semantic.role.ui`, `ink-2` | never wider than `component.shell.column` |
| the layers | one per lens in one grid cell, each on `semantic.{theme}.ground`; the incoming one at `primitive.z.brief-layer` | a change never moves the layout |
| the scope line | the masthead's status line (see [`navigation.md`](navigation.md)); pane at `component.pane.size-small` | one scope a page |

## Variants

**A. The bar.**

- **Full form, floating** (a phone): at the foot, at most the screen less `primitive.space.3` a side.
- **Full form, docked** (from 1024): at the end of the masthead, at most `component.bar.max-width-desktop`.
- **Compact form**, at any width: taken **when the full form does not fit**, decided by fit, not by a breakpoint
  (five lenses at 320, 200% text, a long name). Nothing scrolls sideways: the track never scrolls inside the glass.
- **Solid form:** no `backdrop-filter`, `prefers-reduced-transparency: reduce`, or the native app without system
  glass. The drop is drawn, not sampled, so it is unchanged.
- **More contrast:** the bar on `ground` with an ink rim, ink names, and a `primitive.stroke.outline` ink ring
  inside the chosen segment (the chosen mark, not a focus ring). **Forced colours:** Canvas with a CanvasText rim,
  panes as CanvasText outlines, no drop, the chosen segment Highlight with HighlightText.
- **Not pinned:** on a screen under 480 px high the bar sits in the page's flow at its foot.

**B. The reading.**

- **The lens reads it:** count in the hue, "{Lens} read", and the lens's label, rule and reading in the brief.
  **It does not:** the count in Reader form; the brief says `No {Lens} reading for this happening.` and then shows
  the Reader brief. **Reader:** ink and photographs; "The brief". **No brief in the data:** nothing under Reader,
  the honest line under a lens. **Locked** and **busy:** see States.
- **Scope:** Today's cover and End print `{Lens} reads {k} of {n}` or `No {Lens} reading today`; search prints
  `{Lens} reads {k} of the {n} shown here` or `No {Lens} reading here`; a story with nothing read says
  `No {Lens} reading here`. A record, a story and the sequence print no scope.

## States

### A. A segment of the bar

| state | what it looks like | trigger |
|---|---|---|
| default | name in `on-glass-2`, pane at rest (`component.pane.rim-opacity`) | |
| hover | name to `on-glass`; pane fill rises by `component.pane.hover-fill-rise`, rim full | `(hover: hover) and (pointer: fine)` only |
| pressed | chosen: the drop squashes to `component.seat.squash`; another: its pane to `component.lens-key.pressed-pane-scale` | pointer down |
| focus | 2 px ink ring inside the segment, clear of the drop's lit rim, with two 1 px ground halos | keyboard focus |
| disabled | does not apply: a lens is never unavailable to choose. A lens whose readings are spent is locked, and still chosen to show why; a bar with only Reader is not drawn | |
| busy | `aria-busy="true"` on that radio; the bar looks unchanged; the brief shows the busy state (B) | a reading being written |
| selected | the drop over the segment, the pane magnified, the name in `lens.<slot>.on` at weight 600; `aria-checked="true"` | a choice |
| empty | the lenses endpoint returns nothing beyond Reader: the bar is not drawn and the page reads in Reader | |
| error | the lenses endpoint fails: the bar is not drawn, the page reads in Reader; a stored lens the API no longer returns falls back to Reader | not yet drawn in D: gallery, phase 4a |
| locked | a lock beside the name; the radio is described "{Lens} lens, free readings spent" (D's string); still choosable | free readings spent |

### B. The reading

| state | what it looks like | trigger |
|---|---|---|
| default | the chosen lens's layer shows; the others are hidden from sight and from assistive technology | |
| hover | does not apply: the reading is text; links and buttons inside it take their own | |
| pressed | does not apply, as hover | |
| focus | does not apply to the reading; Sign in (locked) takes the button's ring | |
| disabled | does not apply: nothing in a reading is unavailable | |
| busy | `Writing the {Lens} read…` as a status (`role="status"`), then the skeleton (`raised-2` blocks) | the reading is being written |
| selected | the count in the hue with "{Lens} read" on each happening the lens reads | a lens chosen |
| empty | `No {Lens} reading for this happening.` then the Reader brief; no brief at all: nothing under Reader | the lens has no reading here |
| error | one line saying the reading could not load, with Try again (`role="alert"`); nothing from the failed load drawn | not yet drawn in D: gallery, phase 4a |
| locked | the free allowance in a note, what the lens would read, and Sign in as the main action | free readings spent |

## Sizes per size class

| class | bar | reading |
|---|---|---|
| compact-narrow | floats; segments at the narrow width; three lenses fit at 320 (measured: track 284 of 284, no clipping); more take the compact form | marks at their roles; the scope may wrap, "reads {k} of {n}" never splits |
| compact | floats; segments at 112 or wider; the compact form by fit | as above |
| medium | the phone form until phase 3 designs medium | as compact |
| expanded | docked in the masthead, at most `component.bar.max-width-desktop`; the compact form by fit | the scope beside the wordmark, two lines at most |
| expanded-wide | as expanded; six or more lenses on desktop is phase 3 (qa H2) | the scope on one line; marks also in the rail and detail pane |

Segments grow with text (README decision 4); where they no longer fit, the compact form. The full bar is 58 px tall
(`component.lens-key.height`, twice `component.bar.padding`, two hairlines); the page's bottom padding and
`scroll-padding-block-end` are that plus its offset from the foot (16 px or the safe-area inset, the larger), so
the last row clears it. At rest it may overlap a row: accepted (qa L4; at 390, 57 of the first row's 140 px).

## Content rules and limits

- **Order.** A lens marks and never reorders: the order on the page is identical with or without a lens (spec 01
  rule 17). The bar's own order is Reader, then the API's order, following the page's direction.
- **Names.** Every lens is named beside its pane wherever its hue appears; English (`lang="en" dir="ltr"`) until
  the product has translated strings (T-046). The group name "Lens" is translated with the interface. Generic copy
  never lists the lenses: the set is whatever the lenses endpoint returns.
- **A name is never cut.** A segment grows with its name; then the compact form, where a long name wraps.
- **Hue.** One lens hue on a page at a time, the chosen one. A hue reaches only the panes, "{Lens} read", the scope
  line's lens name, the count figure of a happening the lens reads, and the brief's label and rule. Never prose, a
  control, a state, a language, a timeline node or a section rule.
- **Devanagari and Kannada pages.** The lens names stay Latin inside the page; "{Lens} read" and the scope take the
  page's drafted strings (D drafts them for hi, kn and ur), set at the script's floor and leading.
- **Urdu.** The bar's order mirrors (Reader at the right), arrow keys mirror, the drop's light and specular stay
  top left, and shapes never mirror. Urdu text is 400 at every role; see Open for "{Lens} read" in Urdu. English
  readings inside an Urdu page stay `lang="en" dir="ltr"` and left-aligned.
- **Worst cases.** Five lenses at 320 and any set at 200% text: compact form. A sixth unknown lens beyond slot 6:
  not shown. A happening read by every lens: one mark shows, the chosen lens's. A count of four or five digits in
  the hue: grouped, wraps whole.

## Accessibility

- **Role and name.** The bar is `role="radiogroup"` named "Lens". Each segment is `role="radio"` with
  `aria-checked`, named by its visible lens name; the pane (`aria-hidden="true" focusable="false"`), the drop and
  the lock are hidden from assistive technology. Busy is `aria-busy="true"` on the radio; locked is exposed as a
  description (`aria-describedby`), never as a changed name.
- **Compact form.** A button with `aria-haspopup="dialog"` whose name holds the word "Lens" and the visible lens
  name whole (label in name); the sheet it opens holds the same radio group named "Lens".
- **Keyboard.** One Tab stop (the chosen radio; the others `tabindex="-1"`). Arrow keys move and choose, in reading
  order, mirrored right to left; Up and Down step as previous and next; Home and End jump to the first and last;
  the ends wrap. A keyboard choice is instant, with no stretch. Enter or Space on a segment chooses it.
- **Order.** The bar follows the masthead in the DOM and in focus order, on a phone too, where it is drawn at the
  foot. Focus is never hidden under the bar (`scroll-padding-block-end`, above).
- **Focus ring** inside the segment, clear of the drop's rim, with two 1 px ground halos (README decision 2).
  **Targets:** each segment at least 44 × 44 (smallest measured 91 × 46); segments abut, being one control; the bar
  keeps `primitive.space.2` from separate controls, except the accepted overlap of rows at rest.
- **Announcing the choice.** A printed scope is one status message (`role="status"`), the words going out hidden
  from assistive technology. Elsewhere the checked radio is what is heard.

| pair (text unless marked) | dark | light | source |
|---|---|---|---|
| resting name `on-glass-2` on `glass.solid` | 10.00 | 9.26 | DESIGN.md contrast table |
| resting name on glass over `ground` | 10.94 | 8.70 | DESIGN.md (at alpha 0.72) |
| chosen Reader `on-glass` on `glass.solid` · glass over ground | 14.28 · 15.63 | 18.25 · 17.16 | DESIGN.md |
| chosen lens name (`lens.<slot>.on`) on the drop, solid bar, lowest slot | 8.83 | 7.89 | DESIGN.md |
| chosen lens name on the drop, glass over ground, lowest slot | 9.79 | 7.42 | DESIGN.md |
| any name on glass over pure white / pure black, alpha 0.82, worst pixel | 4.57 | 4.54 | measure.md §1 |
| chosen name over a photograph, glass (worst measured) | 7.54 | 5.17 | system.md §3 |
| lens rim on `ground` (non-text), lowest slot · Reader's clear rim | 11.17 · 7.74 | 3.66 · 3.38 | DESIGN.md |
| focus ring with its halos over the drop, worst (non-text) | 4.53 | 8.01 | measure.md §2 (without halos 1.41 dark: fails) |
| lens hue on `ground` (count, "{Lens} read", label), lowest slot | 6.75 | 4.94 | DESIGN.md |
| lens hue on `raised`, lowest slot | 6.17 | 5.30 | DESIGN.md |
| the reading, `ink` on `ground` · the note, `ink-3` on `ground` | 16.63 · 5.83 | 16.30 · 5.27 | DESIGN.md |

- **Reduced motion.** Every lens duration is 0: the drop is placed at once, the hue and name change at once, the
  brief swaps instantly. **Reduced transparency:** the solid form. **More contrast** and **forced colours:** as in
  Variants.

## Motion

Only the motions DESIGN.md defines. Transitions, so a second tap retargets the first.

| motion | token | reduced motion |
|---|---|---|
| the drop travels to the chosen lens, no overshoot | `primitive.duration.seat` · `primitive.easing.seat` (`component.seat.travel`) | placed at once |
| the drop stretches on its way, volume kept | `primitive.duration.seat` | none |
| its hue and rim arrive, from 30% of the travel | `primitive.duration.hue` · CSS `ease-out` | instant |
| the chosen name lights, from 35% of the travel | `primitive.duration.hue` · CSS `ease-out` | instant |
| the pane under it magnifies | `primitive.duration.magnify` · `primitive.easing.magnify` (`component.seat.magnify`) | instant |
| a press: the drop squashes, or another pane shrinks | `primitive.duration.squash` · `primitive.easing.out` | none |
| names and panes on hover | `primitive.duration.fade` · CSS `ease` | instant |
| the scope line's words change (the only crossfade) | `primitive.duration.scope` · `primitive.easing.out` | instant |
| the count re-inks in the hue | `primitive.duration.ink` · `primitive.easing.out` | instant |
| "{Lens} read" appears | `primitive.duration.lens-read` · `primitive.easing.out` | instant |
| the brief's new reading: a mask reveal spreading from the chosen pane, inside the brief's cell | `primitive.duration.diffuse` · `primitive.easing.diffuse`, edge `component.brief.diffuse-edge` | instant swap |
| the compact form's sheet | `primitive.duration.sheet` · `primitive.easing.drawer` ([`sheet.md`](sheet.md)) | instant |

A keyboard choice is instant, with no stretch. Never a crossfade between two readings, never a scan line, nothing
loops. If a mid-range Android cannot carry the drop, its cheaper form crossfades two pre-painted rim layers by
opacity (DESIGN.md Open 1).

## Right and wrong uses

Right:
- One bar a screen, Reader first, then whatever the lenses endpoint returns, in its order.
- A lens with nothing today stays in the bar; choosing it prints `No {Lens} reading today`.
- The count of a happening the lens reads in its hue, with "{Lens} read" under the count.
- The compact form when the names do not fit; the solid bar where there is no system glass.

Wrong:
- Sorting, filtering or hiding rows by lens, or moving read items to the top.
- A lens hue on prose, a chip, a section rule, a timeline node or a button.
- Scrolling the bar sideways, or cutting a lens name with an ellipsis.
- Glass on anything else, or a fade, band or scrim added behind the floating bar.

## Native note

| web | native |
|---|---|
| `backdrop-filter` glass on the capsule | iOS 26: one `GlassEffectContainer` holding a `.glassEffect(.regular.interactive())` capsule; `expo-glass-effect` (`GlassView`) in Expo. Android and iOS before 26: the solid bar (`glass.solid` with a 1 px rim), which is the design there |
| the drop and its travel | iOS 26: the chosen segment tinted (`.tint(hue)`, tint only on the chosen) and morphed between segments by `glassEffectID` in one `@Namespace`; elsewhere recipe 2 of `design-refs/directions-d/lens-drop.md` drawn with `react-native-svg` or Skia, moved with Reanimated on the same spring |
| radio group | SwiftUI: a container labelled "Lens", each segment with `.isSelected` when chosen; React Native: `accessibilityRole="radiogroup"` and `"radio"` with `accessibilityState` `{checked, busy}`, locked as `accessibilityHint`; Compose: `Modifier.selectableGroup()` and `selectable(role = Role.RadioButton)`, locked as `stateDescription` |
| compact form's sheet | the native sheet ([`sheet.md`](sheet.md) Native note) |
| the brief's mask reveal | an animated radial-gradient mask (SwiftUI `.mask`, Skia or Reanimated) confined to the brief's view |
| `prefers-reduced-motion`, `-transparency` | `UIAccessibility.isReduceMotionEnabled`, `isReduceTransparencyEnabled`; `AccessibilityInfo.isReduceMotionEnabled()`; Android's animator duration scale at 0 |

Platform limits: iOS system glass is 26 and later only and its opacity is the system's, so the 0.82 fill does not
carry over; Android has no system glass; native tint washes paler than the drawn rim. Re-measure on a device: the drop's cost on a mid-range Android (the founder's phone test); name contrast on the
system glass over photographs and over pure black and white; where the full form stops fitting at the largest
Dynamic Type and font scale; 44 pt targets; the drop's rim against OLED black.

## Open

1. **Slot 6's shape** is open for the founder. This phase's ruling names a horizontal pill, and
   `primitive.lens.shape.slot-6` is being changed to `pill`; DESIGN.md (Iconography) and D's `ui.js` at this
   writing still name and draw a vesica. DESIGN.md to follow (phase 2a close). Slot 5's half disc is also open.
2. **The compact form contradicts DESIGN.md Material** (a wider set scrolls inside the glass with a fade, centred
   by smooth scroll). This spec follows the phase 2a ruling; DESIGN.md, system.md §6 and that motion row to be
   updated. `component.bar.max-width-desktop` holds three and a half segments, so four or more take the compact
   form on desktop until phase 3 (qa H2).
3. The compact form, its sheet and the chosen row in it: not yet drawn in D: gallery, phase 4a. Whether the
   compact control carries a disclosure icon: phase 4a.
4. **`glass.fill` alpha 0.82** is ruled and is going into the tokens and D's CSS this phase; DESIGN.md's colour
   table still says 72%, and its glass contrast rows were measured at 0.72. Re-run the contrast table (phase 2a).
5. **Placement.** DESIGN.md calls the floating bar sticky "so it never covers the last thing on the page"; after
   the masthead in the DOM, the bottom padding does that job: DESIGN.md to be reworded (phase 2a). The notes
   [`today.md`](../pages/today.md) and [`record.md`](../pages/record.md) put the bar last in focus order, unlike
   [`story.md`](../pages/story.md) and [`search.md`](../pages/search.md) and this spec: to be updated.
6. **Lens names in English** against DESIGN.md's "translated with the interface": held until T-046. Translated
   into Urdu, a chosen name loses weight 600 (Urdu is 400 at every role), and "{Lens} read" already breaks that
   rule in D (`.lread` at 600); D also sets it `white-space: nowrap`, which can overflow a row at 200%. Phase 2b.
7. **Page notes and D against DESIGN.md:** today.md and record.md call the lens change "scan and re-ink"
   (DESIGN.md forbids a scan line); story.md times "{Lens} read" with `--t-scope`, where DESIGN.md and D's CSS use
   `primitive.duration.lens-read`; D prints `No {Lens} reading for this happening. The Reader brief:`, DESIGN.md
   the sentence alone. DESIGN.md stands; notes corrected now, the wording with T-046 (phase 2b).
8. **"Read" means two things on one row** (the visited mark and "{Lens} read"); `{k} of {n} read` against
   `{Lens} reads {k} of {n}`. Phase 2b with T-046 (DESIGN.md Open 5).
9. **No token** for the in-bar ring's inset (6 px) and corners (18 px), the drop's specular geometry, the
   segment's inner padding and the name-to-pane gap. Phase 2a tokens or 4a.
10. **Held from DESIGN.md:** two lens hues share a lightness (founder to rule; shape and name carry them); the live
    API's lens ranking must not reorder anything (T-084 blocker); the droplet on a mid-range Android (phone test).
