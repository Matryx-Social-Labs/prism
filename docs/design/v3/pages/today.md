# Today (Direction D, night edition)

Comp: `docs/design/v3/directions/d/today.html` (`ui-today.js`, `today.css`), comp frames 1, 2, 3, 5 to 9.
Views: the cover (`today.html`), one happening open (`?view=seq&i=k`), the End (`?view=end`); the states
`?state=loading|empty|error`; `?photo=0` withholds the lead's photograph (the kit's `photo=1` changes nothing
here: the comp shows the photograph by default).

## What the page is for, and its hero

The reader's job: learn what happened today, in the order the edition sets, and know when they are done. The hero
is the lead's count (120 px phone, 184 on a phone with no photograph, 176 from 1024 with or without one;
phase-2b §9) with its sentence ("of the 41 outlets
Prism reads"), because how many outlets carried a happening is the edition's one claim. Above it the lead's
photograph dissolves into the ground, "1 of 6", the headline and whose headline it is; below it the languages in
their own scripts. Left out: subjects on the cover, the brief on the phone cover, any summary card. Next the reader
opens the lead (the cover's headline, the sequence's first step) or any row.

## Components

**Masthead and bar.** The cover: the wordmark, the day or the chosen lens's scope (computed from the edition,
"{Lens} reads 1 of 6", or "No {Lens} reading today"), the five; the bar floats at the foot on a phone and docks in the
mast from 1024. The sequence and the End keep the wordmark and put the five behind **Menu** (a sheet; from 600 the
five stay in the masthead row instead, [`../layouts/shell.md`](../layouts/shell.md)), with the
record top bar under them: "← Today · k of n · Share" ("End" on the End). The scope line is printed only where the
day's list is on screen: the cover and the End (from 375 px wide; under that the End's own line carries the day),
never in the sequence. "← Today" keeps the theme, language and lens.

**Cover (`.td-front`).** ui.js's `UI.cover` with the lead's quote. "1 of 6" and the photograph's credit share one
line under the photograph (on desktop the credit sits beside "1 of 6" on the ground, never on the picture). The
"<Outlet>'s headline" line sits tight under the headline, apart from the count. The count is one image to a screen
reader ("21 of the 41 outlets Prism reads"); in Hindi, Kannada and Urdu the figure follows the clause, as the
sentence reads. On the phone the quote is hidden when there is a photograph, so row 2 starts on the first screen; it
shows on desktop and on the no-photograph cover. Desktop adds the lead's Reader brief: its first whole sentence (never
cut mid-word), after "Written by software from the 25 reports below", then "Who reported it · 21 outlets", a quiet
link to the record's list, so the reports the note points to are one tap away.

**Rows (`ol.rest`, rows 2 to n).** ui.js's row: the count with "outlets" under it (the number says what it counts;
the whole is read as "19 of the 41 outlets Prism reads"), the headline, whose headline it is, one line of facts
(languages, time), "Read" once opened in this visit, and "{Lens} reading" in the lens hue when the chosen lens reads
it (the count takes the hue too). A one-outlet row prints "One source so far" with its ring once, and nothing in
the count column. The headline is the link, with a 44 px hit area on phone and desktop. In reading
order (the DOM) the headline comes first and the count after it; the grid draws the count in the leading column,
so the look is count first. The rows of one list share one count column, as wide as the widest figure (never
narrower than `component.row.figure-column`), so a four-digit figure never reaches the headline. No hairline
between them: the count column draws each row's start. Then the edition line ("6 stories · updated 14:21").

**Everything reported today.** Heading with its count (14), subject chips, the chart's rows; two columns from 1280.

**One happening open (`article.td-seq`).** The cover form for item k (photograph, k of n, headline, whose, count,
languages, one verbatim quote), then the brief: Reader with "Written by software…" over it, or the chosen lens's
reading with its label and 2 px rule; its note says "from the 25 reports below", and the way to them follows it. A
happening with no brief in the data draws nothing under Reader and, under a lens, the honest line "No {Lens}
reading for this happening." Then the way to the record ("Who reported it · 25 outlets", a quiet link with its arrow to
`record.html#f-who`), then the story it belongs to with Follow (outlined). The quote keeps air above and below it and
its attribution is one form: the speaker, their role, then the outlet and time.

**Foot (`.seqfoot`).** Previous · k of n · Next; at k = 1 the left control is "Today" (back to the cover); after the
last, Next becomes End. Next and End are the only filled controls.

**The End (`.td-end`).** "You're up to date" (35 px phone, 58 desktop; 28 / 44 in another script), then the date, "6 of 6", "updated 14:21";
the follow prompt and its two buttons (no "Share edition": Share is in the top bar, its status line hanging under it); then a recap of all six rows (counts, Read marks, lens marks), then the
chart. Desktop: the closing words stay left, held in view, the six sit right.

**States.** One status element per area, present from first paint; the product writes each state's words into
it. Loading: the day's heading in place and three skeleton rows (ui.js), the region `aria-busy`, "Loading" in the
status. Empty: the heading and its one sentence ("No edition today.", text voice, ink), and no edition list; the chart follows under its own heading when its own request
succeeded (spec 01, Empty). Error: the heading and
"Today's edition could not load." in a pre-existing `role="alert"` line, with Try again, which stays in place and
turns busy while it retries; on success the cover redraws and focus goes to the lead's headline (`tabindex="-1"`, the focus ring shown), never the hidden `h1`. Nothing from the failed edition load is drawn; the chart below
has its own request (spec 01, rule 16) and shows when that request succeeded, with its own error otherwise. D's
error frame draws the case where both requests failed, so it shows no chart.

## Motion

- A lens change: DESIGN.md's motions (the drop travels; the count re-inks, `primitive.duration.ink`; the brief's
  mask reveal from the chosen pane, `primitive.duration.diffuse`; the scope's words, `primitive.duration.scope`).
  No scan line. This page adds none.
- A step: the new happening slides in from its side, 28 px and opacity 0 to rest, 240 ms (`--t-step`,
  `--ease-out`), on a tap of Previous/Next or a swipe. An arrow key steps instantly. Reduced motion: no slide.
- Nothing else moves; a photograph appears when it has loaded.

## Gestures, keyboard and focus

- Swipe left/right on a happening steps (60 px, or a flick over 0.11 px/ms; mostly horizontal so a scroll never
  steps). Mirrored in a right-to-left page.
- ← and → step through the sequence (ignored in a field or an open dialog). Links into the sequence redraw in
  place with `pushState`; Back walks the steps.
- Focus order: the skip link, the wordmark, the five (cover and End) or Menu and the top bar (the sequence), then
  the lens bar, which follows the masthead on every page though a phone draws it at the foot (the lens changes how
  everything below reads); then the lead's headline link, rows in edition order, chips, chart rows, foot. After a
  step focus moves to the step's `article` (named by its headline, described by "k of n") without scrolling the
  page. Focus is never under the floating bar
  (`scroll-padding-block-end`).
- Every target 44 px or more at 390 and 1440, measured (rows, story name, foot, chips, Menu, the row links on
  desktop).

## Right to left and scripts

Urdu sets `dir=rtl`: the photograph's dissolve, the foot, the arrows and the swipe mirror; figures stay LTR
(`dir=ltr` on the count). Headlines in Hindi, Kannada, Urdu and the other scripts take their own Noto serif at the
script's line height; English strings in a translated page stay `lang=en`. A headline or quote in the other
direction keeps its `dir` and aligns to the page's start edge, so it stays with its row (phase-2b §9). Shot in
Hindi, Kannada and Urdu at 390.
The scope line may wrap to two lines at 320 ("reads 1 of 6" never splits). The five destinations never wrap and never
scroll: where a language's words are longer than the row (Kannada at 320 to 390), the destinations that do not fit
move behind Menu, any that fits is shown, and Following's count moves onto Menu with it. No sideways scroll from 320 to 1920
under `stress=1` in English, Hindi, Kannada and Urdu (measured on the cover, the sequence and the End).

## Loading, empty, error, offline

Covered above for the edition. Offline (not drawn): the edition last loaded stays readable with "updated <time>"
true to it; Try again in place of the chart's refresh. A happening with no photograph takes the no-photograph form
(`?photo=0` draws it): type on the ground, the count at 184 px under 1024 (`fig-bare`) and 176 from 1024, as with
a photograph (phase-2b §9).

## Phone web, desktop web, the app

- Phone web: one column; cover, then rows, then the chart; the bar floats over the content at the foot (the page's
  end padding clears the last row, and focus is never under it; not pinned at all on a screen under 480 px high). The sequence is the wordmark and Menu, the record top
  bar, and the foot.
- Desktop web (from 1280): two parts. Left: k of n, headline, whose, the count, languages, the quote, the brief's
  first lines. Right: the photograph lights the top right under the mast and dissolves left and down; the rest of
  the day's rows sit under it, then the edition line. The sequence keeps the photograph right and puts the brief
  under it, the way to the record and the story on the left. 1024 to 1279 keeps one column with the bar in the mast.
- Medium web (600 to 1023, phase 3a): one masthead row (the wordmark, the day or scope, the five; no Menu) on the
  40 margin; the bar floats at the foot. Under 480 px high, at any width under 1024, nothing pins: the compact bar
  sits on the masthead's first line and the headline comes before the photograph (first headline at 34% at 667 ×
  375, 29% at 844 × 390). One track at every medium width (R3). Under 47.5rem the phone's cover, the photograph
  above it at its own 16:9 up to 360 high (fix F7: heads kept on all 21 photographs at 759, cut on 6 before; the
  cost, the first headline at 43% at 600 × 900 and 42% at 759 × 900, is Open, carried to 4b). From 47.5rem the lead's
  text at the start (58% of the column, the whose line at 72%), the photograph beside it at the end, 62% wide and
  `component.cover.photo-height-medium` (360) tall, dissolving through `component.cover.dissolve-desktop` and bleeding
  to the screen's edge; the rows under the lead, as at 1024; the count at the phone's size. A cover with no
  photograph and the sequence keep the phone form. Over the photograph at medium the headline is large type (35
  px): least 9.41 at 1023 over the 21 photographs, measured on its glyph lines (the phase 3a critic, L3). The whose
  line ends on the ground 5 to 14 px before the photograph's box (760 to 1023; en, hi, ur, kn), at 5.27 light and
  5.83 dark ([phase-3a.md](../measurements/phase-3a.md)). From 1024 to 1535 the photograph fades to a quarter
  under the masthead, so the five over it hold 4.5:1 (least p5 4.87 over the 21); the light record-band ramps apply
  from 1280 only. On the single-story view from 1024 the photograph starts below the top bar, so Share is never
  under it. The change of composition at 1023 → 1024 is deliberate: medium is its own tier.
- Xlarge web (from 1536): as from 1280, inside the 1600 cap; the photograph runs past the cap to the screen's edge,
  the text and the credit stay inside.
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
- **Tablet:** the web's medium form (one track, the photograph beside the lead where the width allows); which native
  size class takes it is open ([`../layouts/shell.md`](../layouts/shell.md) For the mobile app).
- **Re-measure on a device:** the dissolve stops against real photographs on OLED black; glass contrast over a
  photograph; a 120 px Newsreader figure at 3x; flick threshold (0.11 px/ms) and pager feel; Indic marks clipped
  by a fading layer (the iOS layer-clip issue seen before); 44 pt targets with Dynamic Type at its largest.
