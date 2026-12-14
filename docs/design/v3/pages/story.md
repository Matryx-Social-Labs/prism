# A running story (Direction D, night edition)

Comp: `docs/design/v3/directions/d/story.html` (`ui-story.js`, `story.css`). Spec 06 (the header), spec 02
(Follow, newest first), README §4.

## What the page is for, and its hero

A reader comes here to learn where a story stands now and how it got there, then decide whether to follow it.
The page opens on the story's name in the record's serif at headline scale (35 px phone, 58 px desktop). Under it,
the story's span is one line in the interface face: `70 days running · 98 developments · 27 outlets · 9
languages`, the figures in the line's own voice and size (counts in a sentence are never mono or serif
insertions), never monuments. Follow ends that line. Then
the hero, under the section rule: **Where it stands**, `Latest` loud (its headline at headline scale, whose it is,
its count in words) and `Began` quiet (row scale, ink-2). There is no photograph in the data, so the header is type
on the ground.

**Why no large figure (decided in the fix round).** Everywhere else in D the large figure means outlets: Today's
count, the record's count, a row's count. The fix round refused the first build's 2×2 of days, developments,
outlets and languages ("big-number hero tiles", and its biggest figure meant days). One outlet count could have
stood large, but neither earns it: the story's (27) is already in the span line, and the latest development's is
often a giant "1" (it is here: Qaumi Awaz alone). The references agree that a running story leads with where it is
now, not a metric (Shopee and Klarna tracking: the current state is the one loud line; Urban Outfitters: state
beside the dated log). So the big number keeps one meaning across the product by not appearing here.

**Follow with the name, not after Began.** Spec 06 lists the actions last. Here Follow ends the span line, so it is
on the phone's first screen and sits where the references put it (Spotify, X topics, MLS: follow at the title).
The reading order is unchanged otherwise.

## Components

**Masthead and lens bar.** The base's: on a phone the wordmark and Menu above the record's top bar (ruling 9),
from 600 the five in the masthead row (medium, phase 3a), from 1024 the full masthead. The base prints no lens scope on a record page: a story is not the day's
edition, so the edition's "{Lens} reads {k} of {n}" is not printed here (ruling 3).

**Header (`.st-head`).**
- Identity (`.st-id`): the subject, the provisional state in words ("Provisional grouping"), the name (`h1`), the
  provisional sentence, "One source so far" when one outlet carries the story.
- The span (`.st-span`, a list in one line, ` · ` between items on a line): days running (opens the first record,
  as Began), developments (`reports` while provisional; jumps to How it unfolded), outlets and languages (open the
  Who reported it sheet, `aria-haspopup="dialog"`). Each item's name is its figure and label. A figure not counted
  yet prints "Not counted yet" alone in the figure's place (no dash), keeps its label and is not a control. Four- and five-digit figures are
  grouped (`5,695`) and wrap whole.
- Follow at the end of the line, its word saying the state (Follow, Following); it wraps under the line on a
  phone. Share is in the top bar only
  (spec 06 rule 10).
- Quiet (7 days or more): "Nothing new in {d} days." under the line, and `Latest` becomes `Last development` with
  its date.
- Where it stands (`section.st-now`, the 2 px section rule and its name): `Latest` and its time, the headline
  (`.head`, 28 px phone in English, a step under the name; 35 px desktop), whose headline it is tight under it, `{k} outlets · {l}
  languages`; at one outlet the count gives way to the words: the line is `{l} languages` alone, then "One source
  so far" once, with its ring mark, and no "1 outlet" figure (DESIGN.md, Numbers; [phase-2b.md](../measurements/phase-2b.md) §9). `Began` and its date when it differs, at row scale in ink-2, a
  hairline above it on a phone. From 1024 they stand side by side, now (7fr) | then (5fr).
- States: moving, quiet, provisional, one source, not counted. Each in words (one source with its ring mark), never hue ([`state-marker.md`](../components/state-marker.md)).

**How it unfolded (`section.unf`).** Newest first (spec 02). The three newest entries stand without a date; the rest
of the three most recent days sit under a date heading (`h3`), their headlines `h4` and each day's list named by
its heading; the newest three's headlines are `h3`. Each entry is the base's timeline node (`UI.node`): the
node on the line in ink (ring for one source, filled for many), the time in mono, the headline (opens its record),
whose line, then the count sentence in words ("Reported by 21 outlets in 3 languages", or the outlets alone where
the data has no languages) or "One source so far". No figure leads an entry. "Older developments" loads the rest.

**Lens marking (ruling 2).** Nodes stay ink under every lens. A development the chosen lens reads (in the header or
on the line) carries "{Lens} reading" with the lens's mark, as a row does on Today; nothing else changes, nothing
reorders. Ruling 3: no "k of n" on a story. If the lens reads nothing drawn here, one line says so under How it
unfolded ("No {Lens} reading here"); otherwise the marked entries speak and the line is absent. Hidden under Reader.

**Rail (from 1024).** A `nav` named "Stories that run for days": each running story's name and developments (serif
figures in the line's voice, grouped: `1,452`); this story carries `aria-current` and is set in ink and weight. No side stripe: the 2 px rule
keeps its one meaning. Its title is a label, not a heading, so the page's first heading is the `h1`.

**Who reported it (sheet).** The base's sheet: the count line, the split by kind in words and counts, then outlets
grouped by language.

## Motion

| Change | Duration, easing | Reduced motion |
|---|---|---|
| Follow press | the base button press | no scale |
| Lens marks an entry | "{Lens} reading" appears (`primitive.duration.lens-read` · `primitive.easing.out`, opacity); the node stays ink | instant |
| Who reported it opens | base sheet: under 1024 it slides from the foot (`primitive.duration.sheet` · `primitive.easing.drawer`); from 1024 it is centred and fades in, no slide (`primitive.duration.fade` · `primitive.easing.out`) | instant |
| Hover (underline, ink) | none, a state change | same |

Hovers are gated to `(hover: hover) and (pointer: fine)`, so a tap never leaves an underline behind.

## Keyboard and focus

Focus order: skip link, wordmark, Menu (phone) or the five (desktop), back, Share, then the lens bar (one stop;
arrows move and choose, mirrored right to left; Home, End), which follows the masthead on every page though a
phone draws it at the foot; then the span (days, developments, outlets, languages), Follow,
`Latest`, `Began`, each timeline headline in order, Older developments, then the rail (desktop). The sheet returns
focus to what opened it. Focus is never under the floating bar (`scroll-padding-block-end`). Every target is 44 px tall: the span's items are 44 px line boxes; the headlines get
their height from 11 px padding with an equal negative margin (10 px left a one-line headline at 43.9).

## Right to left and scripts

An entry, `Latest` or `Began` whose headline runs the other way carries that direction on the headline alone and
aligns to the page's start edge (`text-align: match-parent`); its time, label, whose line, counts and state keep the
page's direction and edge (an Urdu `Latest` that took the whole block right left a hole at the left and met `Began`
at 1440; on the English story at 1440 an Urdu headline now starts at its whose line's x 493, where it started at 822,
[phase-2b.md](../measurements/phase-2b.md) §9). Urdu: headlines at `primitive.lineHeight.urdu-head` (2.2; the 44 px headline from 1024 at
`urdu-head-desktop`, 2; `Latest` stays at `urdu-head` there, being 28 px) and weight 400; mono falls back to Noto Nastaliq Urdu so weekdays keep their joins; a figure inside an Urdu line
has a third of an em either side. Tested in Hindi, Kannada and Urdu at 390 dark, Urdu at 1440.

## Loading, empty, error, offline

The contract names no `state=` for this page; its states are in the data. `stress=1` is the shot for the
worst case: the languages figure is "Not counted yet", printed alone, the name runs long, a figure
of four digits (`5,695 developments`) wraps whole in the span line.
- Loading (for the build, not drawn in the comp): the base skeleton (`UI.loading`, three rows, `aria-busy`) in the
  timeline's place, with "Loading" in the area's one status; the header draws as soon as the story itself arrives.
- Empty: a story always has one development; "Not counted yet" covers a missing figure.
- Error (for the build): the base error line, in a pre-existing alert, with Try again in the timeline's place; Try
  again goes busy in place and on success focus moves to How it unfolded's heading.
- Offline: no offline state exists in the base. The page keeps what it last drew; a failed load shows the
  error. Open question for the app.

## Phone web, desktop web, the app

- **Phone (390).** One column: mast and bar, the name, the span line, Follow, Where it stands (Latest, then
  Began), then the timeline. The first screen shows the name, the span, Follow and `Latest`'s headline.
- **Desktop (1440).** Rail at left; the name across the column at 58 px with the span and Follow on one line
  under it; under the rule, Latest and Began side by side (now | then); the timeline gets a 136 px date gutter.
  The first screen holds the whole header. Not a grid of figures.
- **No detail pane.** At rest it would repeat `Latest`, which the header already prints; the contract does not
  let Who reported it be drawn open; the width earns more as now-beside-then and the date gutter.
- **Medium (600 to 1023, phase 3a).** The five in the masthead row, the top bar under it, the 40 margin. Under
  47.5rem one column as the phone. From 47.5rem now | then at 7 : 5 and the days in their gutter
  (`component.timeline.day-gutter`, 136) beside the line. No list rail under 1024. Under 480 px high nothing pins;
  the first headline starts at 39% at 667 × 375 and 38% at 844 × 390 in English (Hindi and Urdu 41 to 42% at 667 × 375, Urdu
  41% at 844 × 390, Kannada 50 to 52% at 667 × 375: Open, carried to 4b; `layouts/shell.md`). Share's status line hangs under the top bar and
  moves the page 0 px (`components/share-card.md`).
- **Xlarge (from 1536).** As 1440, inside the 1600 cap; nothing fills the sides.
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
- **Platform limits.** Dynamic Type: the span line and both headlines scale with text size; the span wraps by item.
  Android has no system glass; the opaque bar is the design there, not a fallback.
- **Tablet.** Now beside then where the width allows, as the web's medium; the rail only at the expanded width.
- **Re-measure on a device.** The span line's wrap at 375 and 430; Nastaliq line height in a
  native text view; the press scale on a real finger; the bar's glass cost while the timeline scrolls.
