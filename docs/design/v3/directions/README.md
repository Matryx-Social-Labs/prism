# Three design directions — the brief and the screen contract

Task T-081 · decision D-24 (the founder chooses) · written 2026-12-04 · built from
[`../00-audit.md`](../00-audit.md) §8 and the behaviour specs in [`../../specs/`](../../specs/).

Three answers to "what should the product look and feel like", each drawn on the same four screens from the
same real records, so they can be compared in five minutes. This file says what the three are, and fixes
everything that must be **identical** across them. Each direction's own page is `a/system.md`, `b/system.md`,
`c/system.md`.

Nothing here changes the app. These are documents and static pages.

## 1. The three directions

They differ in what separates one thing from the next — **space, surface or line** — and each choice carries
a voice, a ground and a way of setting a number with it. Each is designed to meet every limit in audit §6.1,
every fixed rule and every accessibility constraint in audit §8; phase 3 measures whether it does. It does not,
everywhere: as measured (`shared/scores.js`), Today's first screen holds 38, 40 and 44 pieces of text against an aim
of 24; A's Today (11) and all four of C's first screens (10, 9, 13, 11) have more type styles than the aim of 8; and
on B's search at 360×640 the first headline starts at 40.2%, over the limit of 40%. Each direction's page lists its own.

| | **A · Space** (clean slate) | **B · Surface** (in between) | **C · Line** (evolution) |
|---|---|---|---|
| Starts from | The reader's task: a ₹8–10k Android phone, three minutes, any of 13 languages. Owes nothing to today's look | What audit §5 says works today, rebuilt as a new system | Today's identity, with everything audit §4 marks *remove* or *merge* gone |
| What separates | Space. No line on a reading surface | Surface. Each thing a reader can open is its own lighter sheet on a tinted ground. No rules | Line. Rows under one hairline; one heavy rule a page |
| Voice | One sans per script: Noto Sans and its script siblings. Hierarchy by size and weight. No serif, no monospace | Serif headlines (Literata for Latin, Noto Serif's siblings for the Indian scripts) over Noto Sans text. No monospace | Newsreader and Noto Serif's siblings for headlines, Anek for text, Geist Mono for figures, times and `[n]` only — never under 12 px, never a sentence |
| Ground and action colour | White, and a true dark. **No accent hue:** the action colour is ink. A link is underlined; a button is filled | A cool tinted ground, lighter sheets. Dark is dim, with sheets lighter than the ground. One accent hue, not today's cobalt | Warm paper, carbon ink, cobalt. Dark repaired |
| The count | The sentence, its figures set heavier | The sentence, plain | The sentence, its figures in monospace |
| Navigation (spec 05 fixes what; this is how) | bottom bar · rail · left sidebar | bottom bar · rail · top bar with the search field, labelled `Search` | bottom bar · rail · top bar |
| A professional reading | Text tabs under its name. No hue, no shape. An instant swap | One labelled block that opens, tinted | Its own hue and shape, always beside its name. The flip is kept (described, not built) |
| Shape | Rounded | Soft sheets | Square records, pressed controls |

Rules that came out of the advisor check of this table:

- **B: a sheet means "you can open this", and nothing else.** An edition item, a story row, a search result.
  The page a reader lands on is the sheet, opened: it fills the width at compact and is a centred column on
  the ground from medium up. Sections inside it are separated by space and a heading, never by sheets
  inside the sheet (audit limit 8: one shape, one meaning). What can be opened from that page — a story's
  developments, the story a record belongs to — lies below it as sheets of its own on the ground.
- **C: a reading's hue and shape are a category's colour, shown only beside the reading's name** (audit limit
  14). C has no dashed line: its two kinds of line are the hairline and the heavy rule.
- **Urdu is set in Noto Nastaliq Urdu in every direction**, loaded only where there is Urdu text. Readers of
  Urdu expect Nastaliq; that outranks a direction's rule about families.
- **No direction rests on the product's name.** When these were drawn a rename was being considered; it is
  closed (D-25, 2026-12-04: the name stays Prism and the wordmark stays `readPrism.news`). The pages print
  the name and address from one place (`shared/lib.js`). No direction uses a spectrum, split light, a
  gradient band or a mark drawn from a prism, and the wordmark in every direction is the address, set in
  the direction's own type: the three are compared without a mark. The mark's drawing is open (audit §8)
  and is T-082's, for whichever direction is chosen.
- **The focus ring is not counted as a kind of line** (limit 7): it is an outline that exists only on focus,
  and accessibility constraint 7 requires it.
- **How audit §5.1 is read:** what survives is that the headline dominates and exactly one colour marks
  actions. The typefaces and the hue are open (audit §8, "Open"). That is why A may be all sans and may
  use ink as its action colour. The cold read tests whether A's headline still wins.

### Rulings for all three, from the review of the pages

A fresh critic read the three pages cold before anything was drawn. These settle what it found in more than
one of them; each page carries its own fixes.

1. **B and C must not be cousins.** B's headline is its serif at weight 400, one step larger than C's; C's
   stays at 600 in Latin and is 500 in the Indian scripts (ruling 11). The difference from B survives in
   Hindi and Kannada, where the two share a headline face. B's
   ground is a field a reader can see between and beside the sheets, not a hairline's worth of gap. C keeps
   Anek for text and monospace for figures; its trimmed font set is a fallback, not what is drawn.
2. **What counts as a line** (limits 7 and 8). Counted: a rule or a border that divides or marks. Not
   counted: a link's underline, which is text decoration; a control's own closed outline, which is its
   shape; the focus ring. Each page still says what each of those means, and none of them means two things.
   A motion draws no line of a third width.
3. **A shape or fill that marks a control marks nothing else.** A count on `Following`, a toast, a
   photograph and a state do not borrow a button's fill, corners or capsule.
4. **The wordmark is on every page** (spec 05), a compact `record` page included. Where is the direction's.
5. **At 320 px wide and at 200% text** nothing scrolls sideways and nothing is cut: the five destinations
   still fit (a target may narrow to 44 px), a bar grows for a name on two lines, and a chip row wraps.
   A name that is one long word and wider than its target (the draft Kannada for `Following`) is never
   broken or shrunk: the five then leave the bar and sit as a wrapped list at the top of the page.
   Above that a chip row stays on one line; if it continues sideways, a control of 44 px reaches the rest.
6. **An item's position is always shown** (spec 01). Read is said by a mark and the word `Read`, beside the
   position, not in its place — and not by the same means that says "this can be tapped".
7. **No direction adds content.** A page may say what it would do with something outside the four screens;
   it marks it "not on these screens", and nothing beyond README §4 is drawn.
8. **Icons come from one file**, `shared/icons.js`: the same twelve stroke drawings in every direction, so
   the icons are not a variable. A direction chooses their size and the weight of their stroke. There are no
   filled forms: the current destination differs by stroke weight and by something that is not the icon.
9. **Downloads are stated the same way:** what the font host serves, for a Hindi, a Kannada and an Urdu
   reader. What a phone's own faces might save is unmeasured and is said once, under risks.
10. **A page describes; it does not argue.** No comparison with the other two, no "passes on paper".
11. **A and C must not be cousins either.** The look-alike gate (2026-12-04: a cold reader given the three
    Today pages at 390, in English and in Hindi, and nothing else) found B different in kind from both, and
    A "C without its rule, its serif and its blue" — most of all in Hindi, where both headlines are heavy
    Devanagari of one size. C is today's identity, so A moves first. A's separator is space, so A is drawn
    at a scale where space and size do the separating: an edition item's headline is 28 and the first
    item's 34 at compact, one step up from expanded (34 and 44); 64 between edition items at compact and
    96 from medium, 96 between sections; an item's position is a figure at its headline's size in weight
    400, on a line of its own — the landmark an item starts at, where C has a hairline. A's scale drops 20
    and adds 44 and is still eight sizes. **Indian scripts keep the Latin sizes at these roles.** Four
    further cold readers of the redrawn pages all found the three different in kind in English, and A and
    C still cousins in Hindi: in Devanagari a sans and a serif of the same weight read alike, so size and
    space are what is left to tell them apart, and A does not give them up in the scripts most readers
    use. Three more readers of that drawing said the same of Hindi, and that the likeness is in C's
    headline: Noto Serif Devanagari at 600 reads as a heavy sans at a phone's size. So **C's headline in
    the Indian scripts is weight 500**, where the serif's thick and thin strokes show; Latin stays 600. That
    did not settle it: of three readers of the last drawing, two still called A and C cousins in Hindi
    and one called B and C cousins there. All eleven readings agree on English, and on B against A.
    Phase 3 tests the lever the readers named that does not depend on script — a paper for C that reads
    as paper, not as white — and the board says plainly what a Hindi reader sees.

## 2. What each direction's page contains

`<dir>/system.md`, one page, in this order so the three can be read side by side: in five lines · palette,
light and dark, with computed contrast · typefaces per script, with licence, file size and what a Hindi, a
Kannada and an Urdu reader downloads · the type scale (8 sizes or fewer, whole pixels) and its per-script
adjustments · space and shape, and the direction's kinds of line (two at most), each with its one meaning ·
how a count, how widely something was reported, one source versus many, and moving versus gone quiet are
shown · what says "this can be tapped" · navigation at each width, for both kinds of page · a professional
reading, present and absent · its one or two motions and what reduced motion does · dark as its own design ·
what it deliberately does not have · one line for each of the thirteen questions in audit §8 · the tokens,
as custom properties · its risks.

## 3. Files

```
directions/
  README.md                 this file
  index.html                the comparison board (phase 4)
  shared/data.js            real records, pulled once, dated         window.DATA
  shared/lib.js             strings, counts, times, headline states   window.P    (no markup, no styles)
  shared/icons.js           the one set of icon drawings              window.ICONS
  a/ b/ c/
    system.md               the direction on one page
    tokens.css              its custom properties, light and dark
    ui.js                   its own markup (the direction owns every tag and class)
    components.html         the component sheet
    today.html  record.html  story.html  search.html
```

- Pages are self-contained: no build step, no framework, nothing from `web/`. They open from `file://`, so
  scripts are classic scripts (`<script src>`), never modules.
- Two things come from the network: the typefaces (the font host's stylesheet; `system.md` reports the file
  sizes) and a credited photograph where a page shows one. A page that cannot reach either still renders:
  a face that did not load prints a visible warning at the foot of the page, and a photograph that did
  not load leaves the layout the page has without one.
- `shared/lib.js` holds every sentence a spec gives, once. A direction never types a spec string itself.
- `node docs/design/v3/directions/shared/lib.js` runs the library's own checks (plurals, times, headline
  states). There is no other test harness.

## 4. The same content, by construction

Every page renders from `window.DATA` through `window.P`. A direction decides how things look and how they
are grouped and spaced. It does not reorder, add to or leave out what a spec lists (specs README, "Content,
in order").

### Parameters, the same on every page

| Parameter | Values | Effect |
|---|---|---|
| `theme` | `light` (default) · `dark` | `data-theme` on `<html>` |
| `lang` | `en` (default) · `hi` · `kn` · `ur` | the interface language: `lang` and `dir` on `<html>`, strings from `P.t` |
| `photo` | `1` | Today only: the lead item carries its credited photograph. Without it, no photograph (spec 01) |
| `stress` | `1` | worst-case content from `DATA.stress` in place of the day's |
| `state` | `loading` · `empty` · `error` | Today and Search: that state in place of the content |
| `reading` | `1` | A record only: the page draws `DATA.recordReading`, the record that has a professional reading |

When a page has rendered and its faces have loaded it sets `data-ready="1"` on `<html>`. No screenshot and
no measurement is taken before that.

### The data

`shared/data.js` is pulled once from the public API and committed; its first lines say when, and from which
addresses. Nothing in it is edited or invented. Where a state has no real example on the day (a story gone
quiet, a provisional grouping), the component sheet shows the state on a real story and says beside it
**"state shown for the drawing; this story is not in it"**. `DATA.stress` is test content and is labelled
as such wherever it appears.

**What the pull of 2026-12-04 (14:21 IST) holds, and what it could not:**

- Six edition items (21 to 12 outlets), fourteen more records of the day, one record in full (25 reports,
  18 quotes), one with Kannada reports, ten running stories, one story in full (98 developments, 27
  outlets, 70 days), the largest story (5,958 developments), one search (`Amarinder`) and one that found
  nothing.
- `DATA.recordReading` is a real record with a real professional reading (Markets), read as an anonymous
  reader's one free reading. The record page draws the reading from it. It is the record `DATA.recordKn`
  holds in full (19 outlets, 32 reports, 18 quotes), as the reading's own address returned it: 6 of its
  reports and 2 of its quotes. With `reading=1` the page draws those, under the count of 19.
- **No story was provisional that day, and no quote was a translation.** Those two states appear on the
  component sheet only, on real items, labelled as README says above. **None of the ten running stories
  was quiet; two of the five stories the search found were** — their latest developments were 40 and 68
  days before the pull, and spec 06 calls a story quiet after seven. The component sheet draws "gone quiet"
  on the 68-day story in all three directions, with the days counted from the data, so it carries no such label.
- **Search returns no people or organisations:** the public API has no such search. A direction draws that
  group on the component sheet from the names a story lists, and leaves it off `search.html`.
- **No record was in Urdu alone.** The Urdu row is a real Urdu headline from a record reported in several
  languages.
- The split by kind of outlet has two kinds that day (13 Indian-language, 8 English national). A kind with
  no outlets is not printed.
- Counted here from the API's own fields, because it does not return them yet: days running, the split,
  the outlets grouped by language, and the lead outlet (the first to publish). T-007 makes these one query.
- Some sentences come from no spec, because no spec covers the surface yet. Each is marked `not from a
  spec` in `lib.js`, which is the full list. T-046 owns the words.

Every page ends with one line, after its footer: *Real records from the public API, pulled {date and time}.
Interface text in Hindi, Kannada and Urdu is a draft for testing type, not a reviewed translation.* It sits
at the foot so that it does not change what a first screen holds.

### Today — `today.html` · an `app` page · spec 01

1. Navigation for the width (spec 05).
2. The edition head: `Today · {Fri 4 Dec}`; one line `{n} stories · updated {HH:MM}`, the time being when
   the records were pulled (`DATA.pulledAt`). No reading time: no
   edition document exists yet (T-038), and spec 01 leaves the fact out sooner than estimate it.
3. The items, 1 to n — the day's five to seven most widely reported, most outlets first. Each: the headline ·
   whose headline it is · `Reported by {k} outlets in {l} languages` and the time of the latest report · one
   exact quote with its line (speaker · role · language when it is not the interface's · outlet · time), when
   the record has one · `Part of` the story, its `{d} developments` and `Follow`, when it belongs to one.
   The headline is the outlet's own (spec 01's states 2, 3 and 5; Prism's own waits for T-018).
4. The end block: `You're up to date` · `{n} of {n} · updated {HH:MM}` · `Follow a story and its changes
   appear here.` (the reader is signed out and follows nothing) · `Tell me when tomorrow's edition is ready` ·
   `Share today's edition`.
5. `Everything reported today`: the fourteen records of `DATA.chart`, in its order, as rows. Above them the
   one filter: a row of subject chips — `All`, then the subjects those rows have, the one with most rows
   first (`P.subject`). A row is its headline, one line of facts with two items at most, and its state in
   words where it has one.
6. The footer: Help · Grievance contact · Corrections · Sources · Privacy · Terms — the same on all pages.

`photo=1` adds the lead item's photograph, with its credit, and changes nothing else.

### A record — `record.html` · a `record` page · no spec yet, so audit §6.1 and §8 decide

1. Navigation: at compact the way back, named (`Back to Today`), and `Menu`; from medium up, the five.
2. The headline, then whose headline it is. The headline starts in the top 40% of the screen.
3. The count, once: `Reported by {k} outlets in {l} languages`, and the time.
4. `Summary`, when the record has one, with `Written by software from the {k} reports below`.
5. One credited photograph, when the record has one — after the headline, never before it.
6. `Who reported it`: `{k} of the {N} outlets Prism reads`; the split by kind of outlet in words and counts;
   then one row a report — outlet, time, the headline in the language it was printed in, its `[n]`.
7. Quotes: `Exact words`, the rule `Only words found exactly in the article are shown.`, each quote with
   its line. Reported speech is labelled `Reported, not a direct quote` and is never styled as a quote.
8. A professional reading, when the record has one; nothing in its place when it has none. `DATA.record`
   has none, so the page as it opens shows the absent case; `reading=1` shows the present one. With
   `lang=kn` the page draws `DATA.recordKn`, the record with Kannada reports.
9. The story it belongs to, with `Follow`, when it belongs to one.
10. The page's actions — `Ask about this story`, `Share` — in one place. The footer.

### A running story — `story.html` · a `record` page · spec 06

1. Navigation: `Back to Stories` and `Menu` at compact.
2. The header, exactly as spec 06 orders it: the subject · the story's name, never cut · `Where it stands`
   with its four figures, each a link with its label · `Latest` · `Began` · `Follow` and `Share`.
3. `How it unfolded`: the latest developments first, then by day, with `Older developments` as a button.
   An entry is a time and a headline, with whose headline it is and `One source so far` where true.
4. The footer.

The default story is a verified one of middling size. `stress=1` puts the largest real story in its place.

### Search results — `search.html` · an `app` page · no spec yet

1. Navigation. Where a direction makes `Search` the field itself, the page has no second field.
2. The field, holding the query that was run, with a control that clears it.
3. The one filter: a row of chips for the kind of result — `All` · `Stories` · `Reports`.
4. Results, first: stories that run for days · people and organisations named · reports. Each group has a
   heading and its count. A result row follows the same rule as a row on Today.
5. The footer.

`state=empty` is a real query that found nothing. `stress=1` puts the worst-case rows in place of the
reports found.

### Fixed on these three screens, so the content is the same in each direction

- **Nothing is held back behind a control except older developments.** A record draws every report as a
  row and every quote, in the data's order. A report's headline links to the report itself.
- **A record's photograph is drawn whenever the record has one**, in the place the list above gives it:
  after `Summary`. `photo=1` belongs to Today alone. If it does not load, the layout is the one without it.
- **A professional reading** is its name, its text and its points, as the data has them. Its machine
  fields (`facts`) have no reader's words yet and are not drawn. With `reading=1` the whole page is
  `DATA.recordReading`; with `lang=kn`, `DATA.recordKn`; `reading=1` wins when both are given.
- **A story's timeline** is drawn from the timeline the data holds: the three newest entries first; then
  what remains of the three most recent days in it, each day under its date (`P.day`), newest first; then
  `Older developments`, a button that does nothing here. An entry is its time (under a date, the clock time alone), its headline (`P.headline`),
  whose headline it is, and `One source so far` when one outlet reported it. An entry links to a record.
- **A story's header** follows spec 06 to the letter, the quiet and not-counted cases included. Under
  `stress=1` the story's languages are not counted: that figure is `—` with `Not counted yet`.
  `outlets` and `languages` open `Who reported it` as the direction's panel. The panel is never drawn
  open on the page at any width: what a screen shows before a tap is the same in all three.
- **Search**: the field holds the query that was run. The chips are `All` · `Stories` · `Reports`, and
  choosing one shows that group alone. A group's heading carries its count as a figure. A story found is its
  name, its `{d} developments` and the time of its latest — or `Nothing new in {d} days.` when it has gone
  quiet by spec 06's rule (seven days or more before the pull; two of the five found). The people group is
  left off (no data). `state=empty` is the field holding the query that found nothing and the one sentence:
  no chips, no groups. `state=loading` and `state=error` keep the field and draw the direction's own
  loading and error forms.
- **Inside a row the order is the direction's.** The contract lists what a row holds; a direction may lead
  with the headline or with the outlet, as it does on Today.
- `Older developments` is drawn only when the story has more developments than the page shows. A group's
  count in search is set apart from its heading, so the two are not read as one phrase.
- **Ways back**: a record's is `Back to Today`, a story's `Back to Stories`. Where a page that would be
  linked to is not one of the four, the link goes nowhere (`#`).
- **`state` is for Today and Search only.** A record and a story have no loading or error drawing here.

### Fixed after the tests (phase 3), the same in all three

The cold read, the worst cases and the three design reviews found these in every direction, or found the
three doing different things where the contract was silent. Each is now part of the contract. The cold read's
totals (A 28 of 34, B 24 of 36, C 25 of 35) were read on 2026-12-04, before two fix rounds that changed the very
devices that failed, and have not been re-read: they are not a score of the current drawings.

- **Who wrote it comes before what it says.** `Written by software from the {k} reports below` stands
  directly under the `Summary` label, before the text. A professional reading is, in order: its name, as a
  section heading of the direction; `Written by software from the reports above` (`P.t('readingNote')`);
  its text; its points, as a list. No reader of twelve could say who wrote the reading without it.
- **A row is one block, and its lines share one edge**: the edge its headline or its quote starts at. An
  Urdu headline on an English page starts at the right and its line of facts sits under it at the right;
  an English quote on an Urdu page starts at the left and so does its line. Each string keeps its own
  `dir` for the order of its words. An arrow that says "this opens" points the way the page reads, and
  sits where the page's lines end — also on a row whose own text runs the other way.
- **In a quote's line, the outlet and its time stay together**, with the language when there is one, as
  the line's last part; the speaker and the role wrap above them.
- **`Test content, not news` stands before the headline it labels.**
- **A chip row never draws a cut chip.** It shows the whole chips that fit, then one control, set after
  the last chip at the row's own gap, that says how many it holds: `{n} more` (`P.t('more')`). Activating it
  opens the row to show every chip, wrapped. At 200% text and at 320 px the row wraps and has no control.
- **In search, a moving story's time carries its word**: `Latest` (`P.t('latest')`) before the time.
- **Focus is never under a pinned bar** (the page's scroll padding is the bar and the ring); a panel's
  list can be scrolled from the keyboard; closing a panel returns focus to what opened it.
- **A page loaded at 200% text loses nothing**: a bar grows or its names wrap, and nothing is cut at 1440.
- **One `h1` a page, and no level skipped.** A target is 44 px in both directions, the search field and
  its clear control included. Urdu is never under 16 px, a figure inside an Urdu line included, and a
  figure does not touch the word after it.

What the tests found that is the contract's or the words', and that no direction can cure — the board
says each: `developments`, `Stories` against `Reports`, and `outlets Prism reads` were not understood (12,
11 and 10 readers of 12; T-046 owns the words). No reader could say where a story's four figures lead, or
what a report's `[n]` is for. Three developments stand above a story's first date, so one day reads as
two (T-052). A professional reading's record draws 6 reports under a count of 19 (the data as fetched).
A record page with one outlet is drawn in no direction (`stress=1` is a 21-outlet record with a test headline), and
the contract does not say whether such a record prints the split or `One source so far` in its place.
Today does not say that a quote is exact; a record does. Names of outlets and people carry no `lang`
(proper names are exempt under WCAG 3.1.2; a role in English on a Hindi page is not, and the data has no
language for it). `Follow`, `Ask about this story`, `Try again` and `Older developments` do nothing here.
In the data: one English quote is tagged Kannada, its article's language; one quote is filed under the
wrong speaker; one speaker is spelt two ways.

### The component sheet — `components.html`

One page, both themes by parameter, every item in Latin, Devanagari, Kannada and Urdu where it holds text:

the wordmark · the palette with its contrast figures · the type scale · the direction's kinds of line, each
with its meaning · **button** (primary, secondary; pressed, focus, busy, unavailable) · **chip row** (one line,
one selected) · **row** (default, read, one source, another language as printed, an Urdu row among Latin rows)
· **how widely reported** (the count sentence; `Who reported it` with the split in words and counts; one
outlet; a figure not counted yet, `—` and `Not counted yet`) · **the whose-headline line** in its five states ·
**quote** (direct; reported; translated, labelled as a state shown for the drawing, since no translation
exists yet; a line of five parts) · **status in words** (`One source so far`,
`Provisional grouping` with its sentence, `Last development`, `Nothing new in {d} days.`) · **the story
header's four figures** · **a professional reading** (present, absent) · **panel** (`Who reported it`, open,
grouped by language, with Close) · **toast** (`Link copied`) · **input** (the search field: empty, filled with
its clear control, focus, error) · **navigation** at compact (the five; a `record` page's way back and
`Menu`; `Menu` open), at medium (its own form) and from expanded up · **loading, empty and error** · the focus
ring on each kind of control.

Each component names the reference it learns from: `~/prism-program/design-refs/directions.md`.

## 5. How the directions are judged

| Check | How | Phase |
|---|---|---|
| The fixed shots | Per direction: the four screens at 390×844 and 1440×900, light and dark · the component sheet at 1440, light and dark · Today with `photo=1` at 390 and 1440 · Today in Hindi, a record in Kannada, Today in Urdu, at 390 · the four screens with `stress=1` at 390 · the four at 360×640 · Today and a record at 768×1024. Named `<dir>-<screen>-<width>-<theme>[-<variant>].png` | 2, 3 |
| Scores | `../audit-data/measure.js` and `a11y.js`, run on the rendered page after `data-ready`, labelled by the page **and its parameters** (the scripts report the path without them). Limits 6.1 and scores 6.2 as the audit marks them, *script* or *by eye* | 3 |
| Pieces of text, twice | `textElements` counts every element that holds text, so a sentence set in parts (a heavier figure, an isolated name) is several. `textBlocks` counts each line or paragraph once. The board prints both; the audit's baseline has only the first | 3 |
| One counting rule | The count sentence is one piece of text. Where a direction sets its figures in another weight or face, the script counts the pieces; the board prints the script's number and, beside it, how many of those are one sentence in parts | 3 |
| Font cost | What a Hindi, a Kannada and an Urdu reader downloads, per direction, printed on the board | 3 |
| Worst cases | `stress=1`; reduced motion; 200% text; 320 px wide | 3 |
| The cold read | Four fresh reviewers a direction (two on each of two models, so one reader's habits are not the result), given screenshots of the four screens scrolled at 390 and nothing else, write what each device and word means. A device passes when three of the four are sure, and right. One grader marks all twelve against each direction's own page | 3 |
| Design review | `plan-design-review` on the drawn screens of each direction; `ecc:a11y-architect` on the recommended one | 3, 4 |
| The survivors | A checklist on the board: where each of audit §5's eleven lives in each direction | 4 |

**No direction is recommended before the cold read.**
