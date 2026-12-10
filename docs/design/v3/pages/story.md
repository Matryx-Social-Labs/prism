# A running story (Direction D, night edition)

Comp: `docs/design/v3/directions/d/story.html` (`ui-story.js`, `story.css`). Spec 06 (the header), spec 02
(Follow, newest first), README §4.

## What the page is for, and its hero

A reader comes here to learn where a story stands now and how it got there, then decide whether to follow it.
The hero is the story's shape: its name, then two figures in the record's serif (how many days it has run, how
many developments), set as large as Today's count, then where it stands now (`Latest`, loud; `Began`, quiet)
with Follow beside it. There is no photograph in the data, so the header is the no-photo form: type on the
ground, nothing standing in for a picture. The timeline under it is the page's body, not its hero.

## Components

**Masthead and lens bar.** The wordmark shows on every page (ruling 4), so the phone keeps the mast on this
record page; the destinations nav hides below 1024. The bar is the base's; this page only reads its lens.

**Header (`.st-head`).**
- Subject line, provisional state in words ("Provisional grouping"), the name (`h1`, 38 px phone, 58 px
  desktop), the provisional sentence, and "One source so far" when one outlet carries the story.
- Figures (`ul.st-figs`): days running and developments at 120 px (176 px desktop), outlets and languages one
  step down at 34 px. A figure of four or more characters spans the row. "Not counted yet" in words when absent.
  Days opens the first record; developments jumps to "How it unfolded"; outlets and languages open the Who
  reported it sheet (`aria-haspopup="dialog"`).
- Where it stands now: `Latest` (headline 23 px, its time, outlets and languages) and `Began` when it differs.
  A story quiet for days shows "Last development" with its date instead of `Latest`.
- Follow (`aria-pressed`). Share lives in the top bar only (spec 06 rule 10).
- States: moving, quiet, provisional, one source. Each in words and line form, never hue.

**How it unfolded (`section.unf`).** Newest first (spec 02: new is at the top). The three newest entries
stand without a date; the rest of the three most recent days sit under a date heading. Each entry: a node
(ring for one source, filled for many), the count of outlets as a figure, the time in mono, the headline
(opens its record), a count sentence for screen readers, whose line, and "One source so far" in words. "Older
developments" loads the rest.

**Page scope line.** Under a lens: "Markets reads 1 of the 16 shown here", or "No Cyber reading here". Counted
from what is drawn, so "k of n" stays true. Hidden under Reader.

**Lens marking.** A lens never reorders or hides entries. An entry the lens reads gets its count in the lens's
hue and "Markets read" in words; every other entry is unchanged.

**Rail (from 1024).** "Stories that run for days": each running story's name and developments; this story
carries `aria-current` and a 2 px ink bar.

**Who reported it (sheet).** The base's sheet: outlets split by kind, each with its count.

## Motion

| Change | Duration, easing | Reduced motion |
|---|---|---|
| Figure press | `--t-press` 120 ms, `--ease-out`, scale 0.97; set on the rest state so release eases back | no scale |
| Lens marks an entry | count colour over `--t-ink` 420 ms, `--ease-out`; scope line opacity `--t-scope` 260 ms | instant |
| Who reported it opens | base sheet, `--t-sheet` 320 ms, `--ease-drawer` | instant |
| Hover (underline, ink) | none, a state change | same |

Hovers are gated to `(hover: hover) and (pointer: fine)`, so a tap never leaves an underline behind.

## Keyboard and focus

Focus order: skip link, wordmark, lens bar (one stop; arrows move and choose, mirrored right to left; Home,
End), back, Share, the figures (days, developments, outlets, languages), `Latest`, `Began`, Follow, each
timeline headline in order, Older developments, then the rail (desktop). The sheet returns focus to what
opened it. Every target is 44 px tall; the timeline headlines get their height from padding with an equal
negative margin, so one-line headlines leave no gap.

## Right to left and scripts

An entry whose headline runs the other way carries `dir` and `data-edge`; its time, state and meta lines move
to that edge (`.to-edge`, flex lines aligned with `justify-content`). Urdu: headlines at line-height 2 and
weight 400; mono falls back to Noto Nastaliq Urdu so weekdays keep their joins; a figure inside an Urdu line
has a third of an em either side. Tested in Hindi, Kannada and Urdu at 390 dark, Urdu at 1440.

## Loading, empty, error, offline

The contract names no `state=` for this page; its states are in the data. `stress=1` is the shot for the
worst case: the languages figure is the contract's `—` with "Not counted yet", the name runs long, a figure
of four digits spans the row.
- Loading (for the build, not drawn in the comp): the base skeleton (`UI.loading`) in the timeline's place,
  announced; the header draws as soon as the story itself arrives.
- Empty: a story always has one development; "Not counted yet" covers a missing figure.
- Error (for the build): the base error line with Try again in the timeline's place.
- Offline: no offline state exists in the base. The page keeps what it last drew; a failed load shows the
  error. Open question for the app.

## Phone web, desktop web, the app

- **Phone (390).** One column: mast and bar, header, the figures in two columns, where it stands, Follow, then
  the timeline. The first screen shows the name, both big figures and the start of `Latest`.
- **Desktop (1440).** Rail at left; the header splits, the shape at 7fr and where it stands now at 5fr; the
  timeline gets a 136 px date gutter. The first screen shows all of the header and Follow.
- **No detail pane.** At rest it would repeat `Latest`, which the header already prints; the contract does not
  let Who reported it be drawn open; the width earns more as header-beside-state and the date gutter.
- **App.** As the phone, with the native top bar and the bar as the native control below.

## For the mobile app

- **Glass.** Only the lens bar. iOS 26: `.glassEffect()` on the bar's capsule (`GlassEffectContainer` for the
  lenses). Older iOS and Android: an opaque raised surface; `expo-glass-effect` falls back to a plain View.
- **The droplet** (`design-refs/directions-d/lens-drop.md`): on iOS 26, `.glassEffect(.regular.tint(hue))`
  on the chosen lens only ("tint only to convey meaning"); elsewhere a crisp 2 px hue rim and specular dot drawn
  with Skia or layered views. No SVG displacement exists natively; do not try to port it.
- **Photo dissolve.** Not used here (no photograph). If a story gains one: a gradient mask on the image view
  (`LinearGradient` as mask), never a drawn overlay.
- **Transitions.** Record opens push on the native stack. The sheet is the native sheet (iOS `presentationDetents`,
  Android bottom sheet) with the system curve; the lens mark is a colour change, no movement.
- **Hover to long-press.** Long-press on a timeline entry gives the context menu (Open, Share); there is no
  hover state in the app.
- **Swipe.** Back is the system edge swipe. No swipe on entries: a swipe that hides or reorders would break
  "a lens never reorders".
- **Platform limits.** Dynamic Type: the 120 px figures do not scale with text size; the labels under them do.
  Android has no system glass; the opaque bar is the design there, not a fallback.
- **Re-measure on a device.** Figure sizes against the safe area at 375 and 430; Nastaliq line height in a
  native text view; the press scale on a real finger; the bar's glass cost while the timeline scrolls.
