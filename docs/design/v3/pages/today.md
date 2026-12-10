# Today (Direction D, night edition)

Comp: `docs/design/v3/directions/d/today.html` (`ui-today.js`, `today.css`), comp frames 1, 2, 3, 5 to 9.
Views: the cover (`today.html`), one happening open (`?view=seq&i=k`), the End (`?view=end`); the states
`?state=loading|empty|error`; `?photo=0` withholds the lead's photograph (the kit's `photo=1` changes nothing
here: the comp shows the photograph by default).

## What the page is for, and its hero

The reader's job: learn what happened today, in the order the edition sets, and know when they are done. The hero
is the lead's count (120 px phone, 176 desktop, 184 with no photograph) with its sentence ("of the 41 outlets
Prism reads"), because how many outlets carried a happening is the edition's one claim. Above it the lead's
photograph dissolves into the ground, "1 of 6", the headline and whose headline it is; below it the languages in
their own scripts. Left out: subjects on the cover, the brief on the phone cover, any summary card. Next the reader
opens the lead (the cover's headline, the sequence's first step) or any row.

## Components

**Masthead and bar (cover only).** Wordmark, the day or the chosen lens's scope (computed from the edition, "reads
k of 6", or "nothing here today"), the five; the bar docks at the foot on a phone and in the mast from 1024. The
sequence and the End swap the mast for the record top bar: "← Today · k of n · Share" ("End" on the End).

**Cover (`.td-front`).** ui.js's `UI.cover` with the lead's quote. On the phone the quote is hidden when there is a
photograph, so row 2 starts on the first screen; it shows on desktop and on the no-photograph cover. Desktop adds
the lead's Reader brief, three lines, after "Written by software from the 25 reports below".

**Rows (`ol.rest`, rows 2 to n).** ui.js's row: count, headline, two facts (languages, time), "Read" once opened in
this visit, and "<Lens> read" in the lens hue when the chosen lens reads it (the count takes the hue too). The
whole row is the link (a stretched `::after`), so a one-line headline keeps its meta close. Then the edition line
("6 stories · updated 14:21").

**Everything reported today.** Heading with its count (14), subject chips, the chart's rows; two columns from 1280.

**One happening open (`article.td-seq`).** The cover form for item k (photograph, k of n, headline, whose, count,
languages, one verbatim quote), then the brief: Reader with "Written by software…" over it, or the chosen lens's
reading with its label and 2 px rule. A happening with no brief in the data draws nothing under Reader and, under a
lens, the honest line "No Cyber reading for this happening." Then the way to the record ("Who reported it · 25
reports", a section head link to `record.html#f-who`), then the story it belongs to with Follow (outlined).

**Foot (`.seqfoot`).** Previous · k of n · Next; at k = 1 the left control is "Today" (back to the cover); after the
last, Next becomes End. Next and End are the only filled controls.

**The End (`.td-end`).** "You're up to date" (38 px phone, 58 desktop), then the date, "6 of 6", "updated 14:21";
the follow prompt and its two buttons; then a recap of all six rows (counts, Read marks, lens marks), then the
chart. Desktop: the closing words stay left (sticky), the six sit right.

**States.** Loading: the day's heading in place and three skeleton rows (ui.js). Empty and error: the heading, the
one sentence ("Today's edition could not load." with Try again), then the chart, which is still true.

## Motion

- Lens flip: ui.js's (scan and re-ink, 560 ms diffusion from the pane; scope line 260 ms). This page adds none.
- A step: the new happening slides in from its side, 24 px and opacity 0 to rest, 240 ms `--ease-out`, on a tap
  of Previous/Next or a swipe. An arrow key steps instantly. Reduced motion: no slide.
- Photographs fade in (ui.js, 320 ms). Nothing else moves.

## Gestures, keyboard and focus

- Swipe left/right on a happening steps (60 px, or a flick over 0.11 px/ms; mostly horizontal so a scroll never
  steps). Mirrored in a right-to-left page.
- ← and → step through the sequence (ignored in a field or an open dialog). Links into the sequence redraw in
  place with `pushState`; Back walks the steps.
- Focus order: mast (cover) or top bar, the lead's headline link, rows in edition order, chips, chart rows, foot,
  bar. After a step focus moves to `main` without scrolling the page.
- Every target 44 px or more at 390, measured (rows, story name, foot, chips).

## Right to left and scripts

Urdu sets `dir=rtl`: the photograph's dissolve, the foot, the arrows and the swipe mirror; figures stay LTR
(`dir=ltr` on the count). Headlines in Hindi, Kannada, Urdu and the other scripts take their own Noto serif at the
script's line height; English strings in a translated page stay `lang=en`. Shot in Hindi, Kannada and Urdu at 390.
The scope line may wrap to two lines at 320 (it would run off the screen otherwise).

## Loading, empty, error, offline

Covered above for the edition. Offline (not drawn): the edition last loaded stays readable with "updated <time>"
true to it; Try again in place of the chart's refresh. A happening with no photograph takes the no-photograph form
(`?photo=0` draws it): type on the ground, the count at 184 px on desktop.

## Phone web, desktop web, the app

- Phone web: one column; cover, then rows, then the chart; the bar floats at the foot (sticky, never covering the
  last row). The sequence is the record top bar plus the foot.
- Desktop web (from 1280): two parts. Left: k of n, headline, whose, the count, languages, the quote, the brief's
  first lines. Right: the photograph lights the top right under the mast and dissolves left and down; the rest of
  the day's rows sit under it, then the edition line. The sequence keeps the photograph right and puts the brief
  under it, the way to the record and the story on the left. 1024 to 1279 keeps one column with the bar in the mast.
- Native app: the same three views as one stack with a paged sequence (below).

## For the mobile app

- **Glass:** only the lens bar. iOS 26+: a `GlassEffectContainer` with one `.glassEffect(.regular.interactive())`
  capsule; the chosen lens tinted (`.tint(hue)`), labels outside the glass. iOS < 26 and Android: a solid bar in
  the ground's lighter step with a 1 px rim, not a blur (blur on a long list is the cost to avoid).
- **The droplet** (per `~/prism-program/design-refs/directions-d/lens-drop.md`): recipe 2 as the cross-platform
  artwork (`react-native-svg`, same paths, inner shadows as clipped blurred paths); on iOS 26 `glassEffectID` in one
  `@Namespace` morphs it between lenses. Reduced Motion: cross-place, no stretch. Native tint washes paler: re-grade.
- **Photo dissolve:** a mask over the image (iOS `mask` with a `LinearGradient`; Compose `drawWithContent` +
  `BlendMode.DstIn` gradient). Two masks (left and down) on desktop/tablet only; the phone is one vertical fade.
- **Transitions:** the sequence is a horizontal pager (`TabView(.page)` / `HorizontalPager`): swipe is native, the
  slide is the pager's own, a hardware-key step jumps. The End is the pager's last page.
- **Hover → long-press:** desktop hover on a row has no meaning beyond the link; a long press offers Share and
  Follow (context menu), never anything hover-only.
- **Swipe:** the pager owns horizontal swipes; the row list is vertical only, so no swipe actions on rows (they
  would fight the pager and the chart).
- **Platform limits:** iOS glass is 26+ only; Android has no system glass; masks on a scrolling image cost a layer
  each, keep one per photograph. Dynamic Type grows the count's sentence, not the 120 px figure.
- **Re-measure on a device:** the dissolve stops against real photographs on OLED black; glass contrast over a
  photograph; a 120 px Newsreader figure at 3x; flick threshold (0.11 px/ms) and pager feel; Indic marks clipped
  by a fading layer (the iOS layer-clip issue seen before); 44 pt targets with Dynamic Type at its largest.
