# Search results (Direction D, night edition)

Comp: `docs/design/v3/directions/d/search.html` (`ui-search.js`, `search.css`). No spec yet; the contract is
README "Search results" and the fixed rules under it. Ruling 7 cuts the empty-field story list.

## What the page is for, and its hero

A reader comes with a name or a phrase and wants to know whether Prism has it: a story that runs for days, or
single reports. The hero is the field: it holds the query that was run, in the record's serif (Newsreader 500,
28 px phone, 35 px desktop: steps 6 and 7), on a solid raised capsule with an `ink-3` edge, a control's boundary at 3:1 (64 px tall, 76 px desktop; the
input inside it 56). It is not glass; only the
lens bar is. Its label is the page's `h1`, read but not shown, because the query itself says what the page is.

## Components

**The field (`search.qbox`).** Input with a search icon and a Clear control (14 px, ink-2). The caret is ink.
Empty, it takes focus so the phone's keyboard is already up; on a phone the placeholder steps down to 19 px (step 4) so it reads whole. States: holding the query run; empty; focused
(the base focus ring).

**The filter.** One row of chips: `All` · `Stories 5` · `Reports 8`, each kind's count computed from the results
(a number in the chip's text voice beside the word, never mono; All carries none, it is both). On a phone the first screen holds the field, the
chips and the first stories; the chips' counts announce the reports below before any scroll (one cold reader in
three told the kinds apart in the first build, none on a phone). Choosing one shows that group alone; All shows
both, and one polite status says how many results are now shown. The base's chip handler hides whole groups when a
page has them (`data-group`).

**Page scope line.** Under a lens, from the reports found: "{Lens} reads {k} of the {n} shown here", or "No
{Lens} reading here" (the fixture's case: no report found is read by a lens). Hidden under Reader. A result list
is one of the two places a "k of n" belongs (ruling 3); the masthead keeps the day, not the edition's scope, so
the page never prints two scopes at once.

**Two kinds, told apart in words and structure.** No hue tells them apart, and no figure that would mean
something else: the large figure means outlets everywhere in D.
- **Stories that run for days (`section.sg`).** Heading over the 2 px rule ("Stories that run for days"), its
  count at the far end. A story reads as a story: a row with no figure leading, its name full width at row scale,
  then one line, "{d} developments · Latest {time}" (the time in mono), or "{d} developments · Nothing new in {d}
  days." when quiet. A hairline between rows. (The first build drew these on the story timeline's line and node;
  that implied a sequence among unrelated stories and was dropped.)
- **Reports (`section.sg`).** Heading "Reports" over the rule, its count at the far end. A report reads as a
  happening: Today's row, unchanged (the count of outlets leading with its word, the headline, whose it is,
  languages and time), with no hairline between rows: the count column draws each row's start. A report a lens
  reads gets its count in the lens's hue and "{Lens} reading" in words. The lens marks; it never reorders or filters.

**The pane (from 1280).** The selected result, printed in: for a story, its name, its developments and latest
in words (no figure), and the found reports that belong to it, as rows; for a report, the base cover (the
photograph dissolving into the ground, the count, the languages in their own scripts). The first story is
selected on arrival. Clicking a result selects it instead of navigating; the selected row is pressed, as a
chosen chip is: the ink flood behind it, reaching 12 px into the page's margin, square-cut, and the 2 px ink edge
of a current item at its inline start, inside the flood, so it is never tone alone; `aria-current="true"` is on the
row's link, not its `li`. That edge is the chosen item's, not a side stripe: the first build's 2 px bar hung 28 px
outside the left margin and gave the section rule a second meaning. The pane is an `aside` named "Selected result".
Below 1280 the pane is gone and a result opens its page.

**What is announced.** One polite status, present from first paint and visually hidden, right after the field:
`{n} results for "{q}"` (the query in a `bdi`); choosing a result with the pane on rewrites it to `Showing {name}`.
The strings are D's drafts in en, hi, kn and ur (T-046).

## States (`state=`)

| State | What shows |
|---|---|
| results (none) | field, chips with counts, scope line, Stories, Reports; pane from 1280 |
| `empty` | the field holding the query, and one sentence in the text voice and ink, Today's form: "Nothing found for "{q}"." No chips, no groups, no pane |
| `loading` | the field, then the base skeleton (three rows, `aria-busy`; "Loading" in the area's status) |
| `error` | the field, then the base error line in a pre-existing alert and Try again; Try again goes busy in place and on success focus moves to the first group's heading |
| `field=empty` | the empty field, focused, and nothing below it (ruling 7) |
| `stress=1` | worst-case rows in place of the reports found |

Offline: no offline state in the base; a failed search shows `error`. Open question for the app.

## Motion

| Change | Duration, easing | Reduced motion |
|---|---|---|
| Pane prints a new result | fade-in `--t-fade` 160 ms, `--ease-out`; none on first paint or from the keyboard | instant |
| Lens marks a report | count colour `primitive.duration.ink`; "{Lens} reading" `primitive.duration.lens-read`; scope line's words `primitive.duration.scope` | instant |
| Row press | the ink tone over the row, at once (DESIGN.md, Motion); no scale | same |
| Clear hover | ink colour, gated to `(hover: hover) and (pointer: fine)` | same |

## Keyboard and focus

Focus order: skip link, wordmark, destinations, lens bar (one stop, arrows choose, mirrored right to left; it
follows the masthead on every page though a phone draws it at the foot), the field, Clear, the chips (All,
Stories, Reports), each story, each report. Focus is never under the floating bar (`scroll-padding-block-end`);
a report's ring is drawn on its row; D draws a story result's ring on its link ([`search.md`](../components/search.md) Open 3). Enter on a result with the pane
on selects it without a fade and the status says what the pane shows; with the pane off it opens the page.
Targets are 44 px; result headlines take their height from 11 px padding with an equal negative margin (10 px
left a one-line headline at 43.9).

## Right to left and scripts

A result whose headline runs the other way carries that direction on the headline alone and aligns to the page's
start edge (`text-align: match-parent`); its meta keeps the page's direction and edge (a moved meta left a hole
beside the page's own lines; [phase-2b.md](../measurements/phase-2b.md) §9). The selected row's flood and its 2 px edge mirror (`inset` on both
sides, `border-inline-start`). The input takes the interface's `lang` and `dir="auto"`, so a query in another
script runs its own way. Urdu: the input at 23 px (step 5) at `primitive.lineHeight.urdu` (1.9); mono falls back to
Noto Nastaliq Urdu. Tested in Hindi, Kannada and Urdu at 390 dark.

## Phone web, desktop web, the app

- **Phone (390).** The mast, the bar, then the field directly under them, the chips with their counts, the scope
  line, and the first four stories; the reports follow, announced by their chip. No pane; a result opens its page.
- **Desktop (1440).** The field at 35 px over a 760 px column, the chips, the stories, then the reports; the pane
  at right with the first story printed in, its row pressed. No rail: search has no list of its own to hop between.
- **Medium (600 to 1023, phase 3a).** The five in the masthead row, the bar floating at the foot (under 480 px high
  compact in the masthead, nothing pinned); the field and results start at the masthead's start edge on the 40
  margin, not centred (fix F3), and widen with the window (943 at 1023). No pane.
- **Xlarge (from 1536).** As 1440 inside the 1600 cap; the pane's photograph runs to the screen's edge.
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
- **Tablet.** One column at medium; the pane only as the detail column of a split view at the expanded width.
- **Re-measure on a device.** The keyboard over the first result at 375; Nastaliq input height; the chips'
  44 px targets with Dynamic Type on; the bar's glass cost while results scroll.
