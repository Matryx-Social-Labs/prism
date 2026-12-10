# Search results (Direction D, night edition)

Comp: `docs/design/v3/directions/d/search.html` (`ui-search.js`, `search.css`). No spec yet; the contract is
README "Search results" and the fixed rules under it. Ruling 7 cuts the empty-field story list.

## What the page is for, and its hero

A reader comes with a name or a phrase and wants to know whether Prism has it: a story that runs for days, or
single reports. The hero is the field: it holds the query that was run, in the record's serif (Newsreader 500,
26 px phone, 34 px desktop), on a solid raised capsule (64 px tall, 76 px desktop). It is not glass; only the
lens bar is. Its label is the page's `h1`, read but not shown, because the query itself says what the page is.

## Components

**The field (`search.qbox`).** Input with a search icon and a Clear control (14 px, ink-2). The caret is ink.
Empty, it takes focus so the phone's keyboard is already up; on a phone the placeholder steps down to 19 px so it reads whole. States: holding the query run; empty; focused
(the base focus ring).

**The filter.** One row of chips: All, Stories, Reports. Choosing one shows that group alone; All shows both.
The base's chip handler hides rows by subject; this page undoes that and hides whole groups instead.

**Page scope line.** Under a lens, from the reports found: "Markets reads k of the n shown here", or "No
Markets reading here" (the fixture's case: no report found is read by a lens). Hidden under Reader.

**Stories that run for days (`section.sg`).** Heading over the 2 px rule, its count as a figure. Each story
sits on its own line: a hairline down the start edge with a filled node, the same mark the story page's
timeline uses for "many". Then its name (21 px), "{d} developments", and "Latest" with the time in mono, or
"Nothing new in {d} days." when quiet. Words and structure tell a story from a report; no hue does.

**Reports (`section.sg`).** Today's row, unchanged: the count first, then the headline, outlet and time, a
hairline between rows. A report a lens reads gets its count in the lens's hue and "Markets read" in words.
The lens marks; it never reorders or filters.

**The pane (from 1280).** The selected result, printed in: for a story, its name, the developments figure, its
latest, and the found reports that belong to it; for a report, the base cover (the photograph dissolving into
the ground, the count, the languages in their own scripts). The first story is selected on arrival. Clicking a
result selects it instead of navigating; the selected row gets a 2 px ink bar and `aria-current`. Below 1280
the pane is gone and a result opens its page.

## States (`state=`)

| State | What shows |
|---|---|
| results (none) | field, chips, scope line, Stories, Reports; pane from 1280 |
| `empty` | the field holding the query, and one serif sentence: "Nothing found for "{q}"." No chips, no groups, no pane |
| `loading` | the field, then the base skeleton (three rows, announced) |
| `error` | the field, then the base error line and Try again (`role="alert"`) |
| `field=empty` | the empty field, focused, and nothing below it (ruling 7) |
| `stress=1` | worst-case rows in place of the reports found |

Offline: no offline state in the base; a failed search shows `error`. Open question for the app.

## Motion

| Change | Duration, easing | Reduced motion |
|---|---|---|
| Pane prints a new result | fade-in `--t-fade` 160 ms, `--ease-out`; none on first paint or from the keyboard | instant |
| Lens marks a report | count colour `--t-ink` 420 ms; scope line opacity `--t-scope` 260 ms | instant |
| Row press | base press, `--t-press` 120 ms, scale 0.97 | no scale |
| Clear hover | ink colour, gated to `(hover: hover) and (pointer: fine)` | same |

## Keyboard and focus

Focus order: skip link, wordmark, destinations, lens bar (one stop, arrows choose, mirrored right to left),
the field, Clear, the chips (All, Stories, Reports), each story, each report. Enter on a result with the pane
on selects it without a fade; with the pane off it opens the page.
Targets are 44 px; result headlines take their height from padding with an equal negative margin.

## Right to left and scripts

A result whose headline runs the other way carries `dir` and `data-edge`, and its meta moves to that edge.
The story line and node mirror (`border-inline-start`, `inset-inline-start`). Urdu: the input at 22 px with
line-height 1.9; mono falls back to Noto Nastaliq Urdu. Tested in Hindi, Kannada and Urdu at 390 dark.

## Phone web, desktop web, the app

- **Phone (390).** The mast, the bar, then the field directly under them, the chips, the scope line, and the
  first story. No pane; a result opens its page.
- **Desktop (1440).** The field at 34 px over a 760 px column, results under it, the pane at right with the
  first story printed in. No rail: search has no list of its own to hop between.
- **Why the pane earns its place.** Search is a choosing page: reading a result's shape before leaving the
  list saves a round trip, and the width is otherwise empty beside a 760 px column.
- **App.** The field in the native navigation bar (iOS `.searchable`, Android `SearchBar`), results below;
  no pane on a phone; on an iPad, the pane as the detail column of a split view.

## For the mobile app

- **Glass.** Only the lens bar (iOS 26 `.glassEffect()`; elsewhere an opaque raised surface). The field is a
  solid surface on every platform.
- **The droplet** (`design-refs/directions-d/lens-drop.md`): `.glassEffect(.regular.tint(hue))` on the chosen
  lens on iOS 26; a crisp 2 px rim and specular dot drawn with Skia or layered views elsewhere. No SVG
  displacement natively.
- **Photo dissolve** (the report cover in the pane, iPad only): a gradient mask on the image view, bottom
  edge only; if the photograph fails to load, the layout without it.
- **Transitions.** A result pushes its page on the native stack; on iPad the detail column swaps its content
  by fading the new result in over 160 ms (opacity only, the old one goes at once).
- **Hover to long-press.** Long-press on a result gives a preview (iOS context menu with preview) and Open,
  Share; this replaces both hover and the desktop pane on a phone.
- **Swipe.** None on results. Back is the system edge swipe; pull-to-refresh is not offered (a search is
  run, not refreshed).
- **Platform limits.** `.searchable` owns the field's look on iOS: the serif query size may not be allowed
  there; if not, keep the serif in the results and let the system field be the system's.
- **Re-measure on a device.** The keyboard over the first result at 375; Nastaliq input height; the chips'
  44 px targets with Dynamic Type on; the bar's glass cost while results scroll.
