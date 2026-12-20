# Lens switch: the lens bar, its drop, and the lens reading

## Purpose

A reader chooses how to read the day. Reader is the plain reading; a lens is a professional reading the product
has written for some happenings. **Part A, the bar:** the one glass object, a radio group of Reader and each lens,
the chosen one under a drop of clear glass. **Part B, the lens reading:** how the page answers: the count in the
lens's hue with "{Lens} reading", the brief's reading, the scope line. Choosing changes no order and hides nothing, and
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
| desktop | Open | a row of capsules in the top bar; the content beneath re-renders | the inverted chosen capsule |
| desktop | Subframe | the chosen item a recessed lit glass tile, the glyph lit | its extra items |
| desktop | Revolut | a 2 px outline with a gap carries the choice: the model for the more-contrast ring | outline as the default chosen form |
| desktop | ClickUp / Amplitude | view tabs over the same data | tabs that change the data |
| desktop | Asana, ClickUp | colour and icon chosen together, so shape backs hue; word, icon and count in one unit | the filled capsule |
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
| glass | under 1024 the band's plate: `semantic.{theme}.glass.fill` (72%) over a backdrop blurred by `component.bar.blur`, saturated by `component.bar.saturate` and tone-mapped by `semantic.{theme}.glass-tone`, the five under it; from 1024 a well in the masthead, sheen and top light, no fill, no blur (README decision 118) | every name holds 4.5:1 over pure black and pure white in both themes, enforced by the token check (README decision 3) |
| solid form | `semantic.{theme}.glass.solid` | the default; glass only where `backdrop-filter` is supported; solid again under reduced transparency |
| rim, top light, sheen | `semantic.{theme}.glass.rim`, `.top`, `.sheen`, a `primitive.stroke.hairline` border | |
| shadow | `semantic.{theme}.drop` | the bar's own, the only shadow besides the drop's contact line |
| segment (a radio) | `component.lens-key.width` (narrow override under 375), `.height`, `.radius` | at least 112 wide (80 under 375), growing with its name; abuts its neighbours |
| pane | `component.pane.size`, fill `semantic.{theme}.lens.<slot>.hue` at `semantic.{theme}.alpha.pane`, rim `.rim` at `component.pane.rim-opacity`, highlight at `semantic.{theme}.alpha.highlight` | shape from `primitive.lens.shape.*`; `aria-hidden` |
| name | `semantic.role.ui`, `primitive.fontWeight.text`; resting `semantic.{theme}.on-glass-2`; hover `on-glass` | a translated string (D prints English: Open) |
| chosen name | `primitive.fontWeight.strong`; `semantic.{theme}.lens.<slot>.on`; Reader `on-glass` | |
| drop (seat) | `component.seat.radius`, `.rim-width`, light `semantic.{theme}.seat.shade`, `.contact`, `.base`, `.spec`; Reader's rim `semantic.{theme}.clear.rim` | lit from the top left in every theme and direction; rim hottest at the lower-right cap |
| pane under the drop | scale `component.pane.magnify`, fill plus `component.pane.chosen-fill-rise` | Reader's pane stays clear |
| locked word and lock | a word after the name in the name's style, then the lock, an interface icon at 16 in the text colour | the word carries the state; the icon repeats it and is `aria-hidden` |
| stacking | `primitive.z.dock`; the drop `primitive.z.seat` under the segments `primitive.z.lens-key` | |
| focus ring | `primitive.stroke.ring`, `semantic.{theme}.focus`, drawn inside the segment; a `primitive.stroke.ring-halo` line of `semantic.{theme}.ground` each side of the ring | the halo is a hard band of ground, not a shadow; the in-bar inset and corners have no token (Open) |

**Shapes.** Each lens has one shape (`primitive.lens.shape.*`), as DESIGN.md (Iconography) names them. Reader has
no shape and no hue: its segment carries its name alone. Slot 5 is a portrait rectangle and slot 6 a landscape
rectangle, each with 1.5 px corners (`rect-portrait`, `rect-landscape`), open for the founder. Shapes are never
mirrored. **A lens without a shape does not ship:** a lens past the slots that have shapes is not shown in the bar
until it has one.

**Compact form.** One full-width control, at least `primitive.size.target` high: the chosen lens's shape and name at
the start and a disclosure icon at the end. It has no drop, because nothing in it is chosen against a sibling. d.html
never draws it, so its place in the band or the docked masthead is decided by the screen layouts of T-082 phase 4, and T-041 builds the control as the prototype draws it; the prototype's `lens-bar-compact`
block rests it on the page ground with a 1.5 px `ink-3` outline and `ink` words (prototype.css `.c-lk1.solo`). It opens a sheet ([`sheet.md`](sheet.md), choice variant) of plain rows that is the same
radio group: no capsule inside the sheet, each row the shape's column then the name's column (Reader's shape column
empty, so every name starts on one line), the chosen row marked by the lit seat (decision 128), weight 600, the check and
`aria-checked` ([`sheet.md`](sheet.md), States).

### B. The lens reading

| part | token | note |
|---|---|---|
| the count in the hue | `semantic.{theme}.lens.<slot>.hue` on the count's figure and a row's figure | size and face unchanged (`semantic.role.fig`, `row-n`) |
| "{Lens} reading" | pane at `component.pane.size-small` plus the words in the hue, `primitive.fontWeight.strong`; `semantic.role.ui` under a count, `semantic.role.meta` in a row | under the count, never inside its sentence |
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
- **Compact form**, at any width: taken **when the lens names do not fit**, decided by fit, never by a breakpoint
  (a set too long for the width, a long translated name, 200% text). Nothing scrolls sideways: the bar never
  scrolls inside the glass.
- **Solid form:** no `backdrop-filter`, `prefers-reduced-transparency: reduce`, or the native app without system
  glass. The drop is drawn, not sampled, so it is unchanged.
- **More contrast:** the bar on `ground` with an ink rim, ink names, and a `primitive.stroke.outline` ink ring
  inside the chosen segment (the chosen mark, not a focus ring). **Forced colours:** Canvas with a CanvasText rim,
  panes as CanvasText outlines, no drop, the chosen segment Highlight with HighlightText.
- **Not pinned:** on a screen under 480 px high the bar sits in the page's flow at its foot.

**B. The reading.**

- **The lens reads it:** count in the hue, "{Lens} reading", and the lens's label, rule and reading in the brief.
  **It does not:** the count in Reader form; the brief says `No {Lens} reading for this happening.` and then shows
  the Reader brief. **Reader:** ink and photographs; "The brief". **No brief in the data:** nothing under Reader,
  the honest line under a lens. **Locked** and **busy:** see States.
- **Scope:** Today's cover and End print `{Lens} reads {k} of {n}` or `No {Lens} reading today`; search prints
  `{Lens} reads {k} of the {n} shown here` or `No {Lens} reading here`; a story with nothing read says
  `No {Lens} reading here`. A record, a story and the sequence print no scope.

## States

### A. A segment of the bar

The bar is glass where it floats: under 1024 the band's top row (live in the full and lean tiers; in solid, under
reduced transparency and when capped, the static form: `--glass-solid`, a `--hairline` `--glass-rim`, `--glass-top`,
`--glass-sheen`); from 1024 a well in the masthead (sheen and top light, no fill, no blur: README decision 118). The
drop is drawn, not sampled, so every state below looks the same in every tier.

| state | what it looks like | trigger |
|---|---|---|
| default | name in `--on-glass-2`, pane at rest (`--pane-rim-a`) | the bar is shown |
| hover | a segment not chosen: name to `--on-glass`, `--flood-hover` over the segment, the pane's fill rises by `--pane-hover-rise`, on `--t-fade` · `--ease-out` (reduced motion: at once) [pin](../interaction/prototype.html?pin=lens-segment:hover) | `(hover: hover) and (pointer: fine)` only |
| pressed | a segment not chosen: `--flood-press` at once and its pane to `--pane-press`; the chosen one: the drop squashes to `--seat-squash` and springs back (reduced motion: both scales 1) [pin](../interaction/prototype.html?pin=lens-segment:pressed) | pointer down, held at least `--t-press-min` |
| focus | the ring (`--ring`, `--ink`) inside the segment, clear of the drop's lit rim, with a `--ring-halo` line of the bar's solid colour each side [pin](../interaction/prototype.html?pin=lens-segment:focus) | keyboard focus |
| disabled | does not apply: a lens is never unavailable to choose. A lens whose readings are spent is locked, and still chosen to show why; a bar with only Reader is left out | |
| busy | the drop moves to the segment at once and its ring runs once toward `--busy-reach` over `--t-busy`, in the drop's hue; `aria-busy="true"` on that radio; the brief shows the busy state (B). Reduced motion: the ring stands at its reach [pin](../interaction/prototype.html?pin=lens-segment:busy) | a reading being written |
| selected | the drop over the segment (the lit seat's rim and travel, decision 128, with the lens's hue glow), the pane magnified to `--pane-mag` and its fill up by `--pane-rise`, the name in `--lo` at weight 600 from 35% of the travel (`--t-hue`); `aria-checked="true"`; a keyboard choice is instant [pin](../interaction/prototype.html?pin=lens-segment:selected) | a choice |
| done | the ring closes over `--t-fade`, rests `--t-hold` a third and goes; the scope line's words change on `--t-scope` [pin](../interaction/prototype.html?pin=lens-segment:done) | the reading is written |
| empty | the lenses endpoint returns nothing beyond Reader: the bar is left out and the page reads in Reader | |
| error | a choice that did not save: the drop drains and goes back to the last lens that saved, and one alert line under the bar (`role="alert"`, `--ink` words with the info icon, `--fs-2`) says so; the segment is the retry [pin](../interaction/prototype.html?pin=lens-segment:error). The lenses endpoint failing: the bar is left out, the page reads in Reader; a stored lens the API no longer returns falls back to Reader | the save fails; the endpoint fails |
| locked | a word after the name, then the lock icon; the radio is described "Free readings spent" (D's draft, without the name, which the radio already says); still choosable | free readings spent |

### A2. The compact form

| state | what it looks like | trigger |
|---|---|---|
| default | one full-width control: the chosen lens's shape and name at the start, the disclosure icon at the end, no drop; at rest on the page ground, a `--outline` `--ink-3` edge and `--ink` words (`.c-lk1.solo`, prototype.css) | the names do not fit |
| hover | `--flood-hover` over the control, on `--t-fade` [pin](../interaction/prototype.html?pin=lens-bar-compact:hover) | `(hover: hover) and (pointer: fine)` only |
| pressed | `--flood-press` and the control scales to `--press-scale` over `--t-squash`, held at least `--t-press-min` (reduced motion: scale 1) [pin](../interaction/prototype.html?pin=lens-bar-compact:pressed) | pointer down |
| focus | the ring (`--ring`, `--ring-offset`, `--ring-halo`, `--r-ring`, `--ink`) round the control [pin](../interaction/prototype.html?pin=lens-bar-compact:focus) | keyboard focus |
| disabled | does not apply — as the bar: a lens is never unavailable | |
| busy | after a choice in its sheet: the control's seat ring runs once toward `--busy-reach` over `--t-busy`, `aria-busy` on the control [pin](../interaction/prototype.html?pin=lens-bar-compact:busy) | a reading being written |
| selected | the chosen lens's shape (its pane at `--pane`) and its name in `--lo`; Reader's name alone [pin](../interaction/prototype.html?pin=lens-bar-compact:selected) | a lens chosen |
| done | the ring closes over `--t-fade`, rests `--t-hold` a third and goes; the scope line changes on `--t-scope` [pin](../interaction/prototype.html?pin=lens-bar-compact:done) | the reading is written |
| arrive | its sheet ([`sheet.md`](sheet.md), choice variant): under 1024 it slides up `--sheet-shift` over `--t-sheet` · `--ease-drawer`, its lip (`--lip-h`) live glass; from 1024 the centred dialog fades in over `--t-fade`. Reduced motion: in place at once [pin](../interaction/prototype.html?pin=lens-bar-compact:arrive) | the control is pressed |
| leave | under 1024 it slides down over `--t-sheet-out`; from 1024 it fades over `--t-fade-out`; focus returns to the control [pin](../interaction/prototype.html?pin=lens-bar-compact:leave) | a choice, Close, Escape, the scrim |
| error | a choice that did not save: the control goes back to the last lens that saved and one alert line beside the bar (`role="alert"`, `--ink` words with the info icon, `--fs-2`) [pin](../interaction/prototype.html?pin=lens-bar-compact:error) | the save fails |

### B. The reading

| state | what it looks like | trigger |
|---|---|---|
| default | the chosen lens's layer shows; the others are hidden from sight and from assistive technology | |
| hover | does not apply: the reading is text; links and buttons inside it take their own | |
| pressed | does not apply — as hover: nothing in the reading is pressed but its own links and buttons | |
| focus | does not apply — to the reading: Sign in (locked) takes the button's ring | |
| disabled | does not apply: nothing in a reading is unavailable | |
| busy | `Writing the {Lens} reading…` as a status (`role="status"`), then the skeleton (`--raised-2` blocks) | the reading is being written |
| selected | the count in the hue with "{Lens} reading" on each happening the lens reads | a lens chosen |
| empty | `No {Lens} reading for this happening.` then the Reader brief; no brief at all: nothing under Reader | the lens has no reading here |
| error | one line saying the reading could not load, with Try again (`role="alert"`, the alert line of [`empty-and-error.md`](empty-and-error.md)); nothing from the failed load is shown | the reading fails to load |
| locked | the free allowance in a note, what the lens would read, and Sign in as the main action | free readings spent |

## Sizes per size class

| class | bar | reading |
|---|---|---|
| compact-narrow | floats; segments at the narrow width; three segments fit at 320 (measured: track 277 of 277 after the 2a fixes); more take the compact form | marks at their roles; the scope may wrap, "reads {k} of {n}" never splits |
| compact | floats; segments at their width or wider; the compact form by fit | as above |
| medium | floats at the foot as on the phone; under 480 px high (any width under 1024) the compact form on the masthead's first line, nothing pinned ([`../layouts/shell.md`](../layouts/shell.md)) | as compact; the scope beside the wordmark in the masthead row |
| expanded | docked in the masthead, at most `component.bar.max-width-desktop`; the compact form by fit, which a six-lens set takes at 1024, 1280 and 1440 (phase 3a, R6) | the scope beside the wordmark, two lines at most |
| expanded-wide | as expanded | the scope on one line; marks also in the rail and detail pane |

Segments grow with text (rem); where the names no longer fit, the compact form. **The floating bar floats over
content at rest.** The page's end padding clears the last row, and focus is never under the bar: the page's
`scroll-padding-block-end` is the bar's height (`component.lens-key.height`, twice `component.bar.padding`, two
hairlines) plus its offset from the foot (16 px or the safe-area inset, the larger).

## Content rules and limits

- **Order.** A lens marks and never reorders: the order on the page is identical with or without a lens (spec 01
  rule 17). The bar's own order is Reader, then the API's order, following the page's direction.
- **Names.** Every lens is named beside its pane wherever its hue appears. Lens names are translated strings,
  translated with the interface, as is the group name "Lens" (DESIGN.md, Lens behaviour). D prints them in English
  (`lang="en" dir="ltr"`) only because the product has no translated strings yet (Open, T-046). Generic copy never
  lists the lenses: the set is whatever the lenses endpoint returns.
- **A name is never cut.** A segment grows with its name; then the compact form, where a long name wraps.
- **Hue.** One lens hue on a page at a time, the chosen one. A hue reaches only the panes, "{Lens} reading", the scope
  line's lens name, the count figure of a happening the lens reads, and the brief's label and rule. Never prose, a
  control, a state, a language, a timeline node or a section rule.
- **Devanagari and Kannada pages.** The lens names, "{Lens} reading" and the scope are the page's strings, set at the
  script's floor and leading (D drafts the last two for hi, kn and ur; the names wait for T-046).
- **Urdu.** The bar's order mirrors (Reader at the right), arrow keys mirror, the drop's light and specular stay
  top left, and shapes never mirror. Urdu text is 400 at every role; see Open for "{Lens} reading" in Urdu. English
  readings inside an Urdu page stay `lang="en" dir="ltr"` and left-aligned.
- **Worst cases.** A set wider than the screen, a long translated name, and any set at 200% text: compact form. A sixth unknown lens beyond slot 6:
  not shown. A happening read by every lens: one mark shows, the chosen lens's. A count of four or five digits in
  the hue: grouped, wraps whole.

## Accessibility

- **Role and name.** The bar is `role="radiogroup"` named "Lens". Each segment is `role="radio"` with
  `aria-checked`, named by its visible lens name; the pane (`aria-hidden="true" focusable="false"`), the drop and
  the lock icon are hidden from assistive technology. Busy is `aria-busy="true"` on the radio, and the status
  line of the reading (B) carries the words, since screen-reader support for `aria-busy` is weak. Locked is a
  description (`aria-describedby`, "Free readings spent"), never a changed name, so the name is not spoken twice.
- **Compact form.** A button with `aria-haspopup="dialog"` whose name holds the word "Lens" and the visible lens
  name whole (label in name). It carries the chosen radio's state too: its `aria-describedby` (locked) and its
  `aria-busy`. The sheet it opens holds the same radio group named "Lens"; focus returns to the control on close.
- **Keyboard.** One Tab stop (the chosen radio; the others `tabindex="-1"`). Arrow keys move and choose, in reading
  order, mirrored right to left; Up and Down step as previous and next; Home and End jump to the first and last;
  the ends wrap. A keyboard choice is instant, with no stretch. Enter or Space on a segment chooses it.
- **Order (decided).** The bar follows the masthead in the DOM and in focus order on every page, on a phone too,
  where it is drawn at the foot: the lens changes how everything below it reads, so it is reached before the
  content (measured after phase 2a: the first stop after the five, or after Share on a page that shows one thing).
- **Focus not obscured (2.4.11).** Focus is never under the floating bar: `scroll-padding-block-end` (Sizes)
  scrolls a focused control clear of it.
- **Focus ring** inside the segment, clear of the drop's rim, with a `primitive.stroke.ring-halo` ground line each
  side (README decision 4). **Targets:** each segment at least 44 × 44 (smallest measured 91 × 46); segments abut,
  being one control; the bar keeps `primitive.space.2` from separate controls.
- **Reflow and text (1.4.10, 1.4.12).** At 320 css px and at 200% text nothing scrolls sideways: the names that no
  longer fit take the compact form (measured after phase 2a: page scroll 0 at 195 css px and at root 200%). Text
  spacing overrides are not measured yet: the fit check must run again when spacing changes, not only on resize.
- **Announcing the choice.** A printed scope is one status message (`role="status"`), the words going out hidden
  from assistive technology. Elsewhere the checked radio is what is heard.

| pair (text unless marked) | dark | light | source |
|---|---|---|---|
| resting name `on-glass-2` on `glass.solid` | 10.00 | 9.26 | DESIGN.md contrast table |
| chosen Reader `on-glass` on `glass.solid` | 14.28 | 18.25 | DESIGN.md |
| chosen lens name (`lens.<slot>.on`) on the drop, solid bar, lowest slot | 8.83 | 7.89 | DESIGN.md |
| every name on glass over `ground`, over pure black and over pure white | at least 4.5 | at least 4.5 | DESIGN.md contrast table, generated by the token check, which fails under 4.5 |
| any name on glass over pure white / pure black, worst pixel | 5.31 | 5.05 | [phase-2a.md](../measurements/phase-2a.md) "Fix round", H1 glass (fill 72% with the tone map) |
| chosen name over a photograph, glass (worst measured) | 7.54 | 5.17 | system.md §3 |
| lens rim on `ground` (non-text), lowest slot · Reader's clear rim | 11.17 · 7.74 | 3.66 · 3.38 | DESIGN.md |
| focus ring with its halos over the drop, worst pixel (non-text) | 4.71 | 8.42 | [phase-2a.md](../measurements/phase-2a.md) "After" (without the halos 1.41 dark: fails) |
| lens hue on `ground` (count, "{Lens} reading", label), lowest slot | 6.75 | 4.94 | DESIGN.md |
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
| "{Lens} reading" appears | `primitive.duration.lens-read` · `primitive.easing.out` | instant |
| the brief's new reading: a mask reveal spreading from the chosen pane, inside the brief's cell | `primitive.duration.diffuse` · `primitive.easing.diffuse`, edge `component.brief.diffuse-edge` | instant swap |
| the compact form's sheet | `primitive.duration.sheet` · `primitive.easing.drawer` ([`sheet.md`](sheet.md)) | instant |

A keyboard choice is instant, with no stretch. Never a crossfade between two readings, never a scan line, nothing
loops. If a mid-range Android cannot carry the drop, its cheaper form crossfades two pre-painted rim layers by
opacity (DESIGN.md Open 1).

## Right and wrong uses

Right:
- One bar a screen, Reader first, then whatever the lenses endpoint returns, in its order.
- A lens with nothing today stays in the bar; choosing it prints `No {Lens} reading today`.
- The count of a happening the lens reads in its hue, with "{Lens} reading" under the count.
- The compact form when the names do not fit; the solid bar where there is no system glass.

Wrong:
- Sorting, filtering or hiding rows by lens, or moving read items to the top.
- A lens hue on prose, a chip, a section rule, a timeline node or a button.
- Scrolling the bar sideways, or cutting a lens name with an ellipsis.
- A compact control drawn as a bead with a drop, narrower than the bar: it no longer reads as the same control.
- A lock icon with no word.
- Glass on anything else, or a fade, band or scrim added behind the floating bar.

## Native note

| web | native |
|---|---|
| `backdrop-filter` glass on the capsule | iOS 26: one `GlassEffectContainer` holding a `.glassEffect(.regular.interactive())` capsule; `expo-glass-effect` (`GlassView`) in Expo. Android and iOS before 26: the solid bar (`glass.solid` with a 1 px rim), which is the design there |
| the drop and its travel | iOS 26: the chosen segment tinted (`.tint(hue)`, tint only on the chosen) and morphed between segments by `glassEffectID` in one `@Namespace`; the system tint fills the segment, which DESIGN.md's rule against washes may not allow, so judge it on a device and use the drawn drop where it reads as a wash; elsewhere recipe 2 of `design-refs/directions-d/lens-drop.md` drawn with `react-native-svg` or Skia, moved with Reanimated on the same spring |
| radio group | SwiftUI: a container labelled "Lens", each segment with `.isSelected` when chosen; React Native: `accessibilityRole="radiogroup"` and `"radio"` with `accessibilityState` `{checked, busy}`, locked as `accessibilityHint`; Compose: `Modifier.selectableGroup()` and `selectable(role = Role.RadioButton)`, locked as `stateDescription` |
| compact form's sheet | the native sheet ([`sheet.md`](sheet.md) Native note) |
| the brief's mask reveal | an animated radial-gradient mask (SwiftUI `.mask`, Skia or Reanimated) confined to the brief's view |
| `prefers-reduced-motion`, `-transparency` | `UIAccessibility.isReduceMotionEnabled`, `isReduceTransparencyEnabled`; `AccessibilityInfo.isReduceMotionEnabled()`; Android's animator duration scale at 0 |

Platform limits: iOS system glass is 26 and later only and its opacity is the system's, so the web's fill and
backdrop tokens do not carry over; Android has no system glass; native tint washes paler than the drawn rim. Re-measure on a device: the drop's cost on a mid-range Android (the founder's phone test); name contrast on the
system glass over photographs and over pure black and white; where the full form stops fitting at the largest
Dynamic Type and font scale; 44 pt targets; the drop's rim against OLED black.

## Open

1. **Slot shapes** (portrait and landscape rectangles) are ruled and open for the founder (DESIGN.md Open items).
   The hexagon is close to the circle at 12 to 14 px at 1x: keep a 1x render on the gallery's checklist (phase 4a).
2. **The compact form and its sheet** follow DESIGN.md (Material) and are drawn in D, with the locked word
   ([phase-2a.md](../measurements/phase-2a.md) "Fix round", H3), and in the
   [prototype](../interaction/prototype.html) (`lens-bar-compact`, every state); the chosen row is the seat with the check.
3. **Lens names** are drawn in English in D, against DESIGN.md's translated strings: T-046 (DESIGN.md Open items).
   "{Lens} reading" no longer breaks Urdu's 400: phase 2b put `.lread` in tokens.css's Urdu 400 list and let it wrap.
4. **D prints** `No {Lens} reading for this happening. The Reader brief:`; DESIGN.md has the sentence alone.
   DESIGN.md stands; the wording with T-046.
5. **No token** for the in-bar ring's inset and corners, the drop's specular geometry, the segment's inner padding,
   the name-to-pane gap, or the spring's own `linear()` timing beside `primitive.duration.seat`. Phase 4a. The
   specular has no rule beyond "one, top left" (phase 4b).
6. **Held from DESIGN.md:** two lens hues share a lightness (founder to rule; shape and name carry them); the live
   API's lens ranking must not reorder anything (T-084 blocker); the droplet on a mid-range Android (phone test);
   a set wider than the docked bar on desktop: closed in phase 3a (R6, the compact form by fit).
7. **Screen-reader checks:** the scope's single message when the words change (some readers miss a change made by
   toggling `aria-hidden`; one text node is safer), and the bar under `dir="rtl"` (drop and ring placement are not
   measured). Phase 4a.
