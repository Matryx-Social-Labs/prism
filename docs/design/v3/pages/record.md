# A record (Direction D, night edition)

Comp: `docs/design/v3/directions/d/record.html` (`ui-record.js`, `record.css`; it also loads `today.css` for the
brief's no-data form and the story block), comp frame 4. Addresses: `record.html` (the edition's lead, with a
Reader brief and 18 quotes), `?reading=1` (item 2, which carries a lens reading), `?one=1` (a one-outlet
happening from the chart), `?photo=0` (no photograph), `?lang=hi|kn|ur`.

## What the page is for, and its hero

The reader's job: check a happening. Who carried it, in which languages, what exactly was said and by whom, and,
when they want it, the software's reading through their lens. The hero is the count (120 px phone, 176 desktop)
with its sentence, under the headline and whose headline it is, because "how many of the outlets Prism reads
carried this" is the claim every other part of the page backs up. Left out: subjects, related happenings, any
outlet rating. Next the reader follows the story it belongs to, asks, shares, or goes back to Today.

## Components

**Masthead and top bar.** The wordmark and **Menu** (the five destinations in a sheet) on a phone; the full
masthead with the five from 1024. No scope line on a record (it counts a day's list, which is not on screen); a lens
says what it does here by the count ("{Lens} reading") and in the brief. Under it: "← Back to Today · k of n · Share"
(k of n only for a happening in the edition; the one-source record is from the chart, so the middle is empty; from
1024, where that bar spans the page, k of n stands above the headline instead, as on the cover). The
back link keeps theme, language and lens.

**Header (`header.rc-top`).** Headline (`h1`), whose headline it is (outlet; "in Hindi" when the headline is not in
the page's language) tight under it and apart from the count, the count and its sentence (one image to a screen
reader; in Hindi, Kannada and Urdu the figure follows the clause), the languages in their own scripts, "Latest 14:01". One outlet:
"One source so far" in words and its ring mark in the count's place, said once here and nowhere else on the page;
no figure repeats it.

**The brief.** Under Reader: "The brief", "Written by software from the 25 reports below", the summary. Under a
lens that reads this happening: the lens's pane and short name, "Written by software from the 6 reports below"
(the reports are below it, in Who reported it), the reading, with the label and the 2 px rule in the lens hue and the prose in ink. A lens with no reading
here: "No {Lens} reading for this happening." No brief in the data: nothing under Reader, the honest line under
a lens. The flip between them is ui.js's mask reveal.

**The photograph (`figure.rc-ph`).** After the brief on the phone (never before the headline): a 240 px band
that dissolves into the ground at top and bottom. Its credit ("Photograph: The Indian Express") sits under the band
on the ground, at the end of the line, never on the picture (worst pixel 8.37 dark, 6.85 light). On desktop it sits
top right beside the headline, dissolves left and down, and the credit sits under it on the ground.

**Who reported it (`#f-who`).** Section head with the report count; "21 of the 41 outlets Prism reads"; the split
in words and counts ("13 Indian-language · 8 English national"); then every report in the data's order: time,
outlet in ink (a Latin name marked `lang="en"`; no citation number is printed until a brief prints matching citations, an Open item for T-084, [`report-list-item.md`](../components/report-list-item.md)), the outlet's own headline in its script.
One visually hidden sentence before the list says the headlines open the publishers' sites, and every headline link
is described by it (`aria-describedby`), so it is heard when tabbing link to link.
One source: the single report. A
report's time never runs into its outlet's name: the time's gutter grows with the widest time, so it holds under
the reader's own text spacing (in Hindi and Urdu the fixed gutter did not, phase-2b §9).

**The exact words (`#f-words`, when there are quotes).** The rule line, then every quote verbatim, 40 px between
quotes, each with one attribution form: the speaker in ink, their role, then the outlet and time; reported speech is
labelled "reported" and never set as a quote. A quote is printed in the language the article printed it; there is
no translated quote.

**The story it belongs to (`#f-story`).** "Part of" as the section head, the story's name (a 44 px link to the
story), its developments in words and counts, and Follow (outlined; its word says the state, Follow or Following).

**Actions.** Ask (the filled control) and Share. Share confirms with a status line in place, beside it, and a
failed copy is one `role="alert"` line; it never toasts.

## Motion

A lens change: DESIGN.md's motions (the count re-inks in the hue, `primitive.duration.ink`; the brief's mask
reveal, `primitive.duration.diffuse`; reduced motion swaps instantly). No scan line. The page adds no motion of
its own; a photograph appears when it has loaded.

## Gestures, keyboard and focus

No swipe on the record (it scrolls; stepping is Today's sequence). Focus order: the skip link, the wordmark, Menu,
the top bar (back, Share), then the lens bar (it follows the masthead on every page, though a phone draws it at the
foot), then the headline, the brief, the sections in order (each report link, each quote's source), story, Follow,
Ask, Share. Focus is never under the floating bar (`scroll-padding-block-end`).
Section anchors (`#f-who`) are real targets: Today's "Who reported it" link lands on them. Every target 44 px or
more at 390 and 1440, measured (each report's headline link has a 44 px hit area). Menu opens the five as a dialog;
Escape, or a press that begins and ends on the scrim, closes it and returns focus to Menu.

## Right to left and scripts

Urdu mirrors the bar, the header and the section heads; the dissolve flips its left fade; figures and times stay
LTR. English summaries, readings, headlines and quotes inside an Urdu page keep `lang=en dir=ltr` and align to the
page's start edge (right), so each stays with its section (DESIGN.md Type; phase-2b §9). Headlines and
quotes keep their own script's serif and line height. Shot in Hindi, Kannada and Urdu at 390.

## Loading, empty, error, offline

README: a record has no loading or error drawing in this kit. In the product: loading keeps the top bar and the
headline from the edition and holds the sections' places; an error says the record could not load with Try again;
offline shows the record last loaded with "Latest <time>" true to it. Empty parts are left out, never drawn empty:
no quotes, no section; one outlet, "One source so far"; no photograph, no band.

## Phone web, desktop web, the app

- Phone web: one column: wordmark and Menu, the top bar, header, brief, photograph band, who reported it, the
  exact words, the story, actions. The bar is not pinned on a screen under 480 px high.
- Desktop web (from 1024): two columns, 1.6 : 1. Left: header, the brief, the exact words, the story, actions,
  read top to bottom. Right: the photograph beside the headline, then who reported it as a ledger running the
  page's length. Why: the record pages in the references (Perplexity's sources strip beside the answer; Linear's
  and Jira's issue page, content left, properties right) keep the reading in one measured column and the evidence
  beside it, so checking a source never loses the reader's place. One stretched column would put the 25 reports
  between the brief and the quotes.
- Native app: one column on a phone, the two-column split on a tablet in landscape.

## For the mobile app

- **Glass:** only the lens bar (as Today): iOS 26 `GlassEffectContainer` + `.glassEffect`; elsewhere a solid bar.
- **The droplet:** recipe 2 from `~/prism-program/design-refs/directions-d/lens-drop.md`, the same artwork in
  `react-native-svg`; `glassEffectID` morph on iOS 26; Reduced Motion cross-places.
- **Photo dissolve:** a vertical gradient mask on the band (iOS `mask(LinearGradient)`, Compose `DstIn`); the
  tablet form adds the side fade.
- **Transitions:** opening a record from Today is a push (system back gesture returns to the same scroll place);
  the lens flip is the one authored motion.
- **Hover → long-press:** a report row's long press offers Open the report and Copy link; a quote's long press
  offers Copy quote with its attribution (verbatim, never trimmed).
- **Swipe:** none of our own; the system edge-swipe is Back.
- **Platform limits:** glass is iOS 26+; masks on a scrolling band cost a layer; a long reports list needs a
  lazy list (`List` / `LazyColumn`) with the header as its first item.
- **Re-measure on a device:** the band's fade stops on OLED black; the 2 px lens rule and the lens hue on the
  label at the platform's contrast; Indic headlines in the ledger at Dynamic Type sizes; the one-source ring mark
  at 3x; 44 pt targets on the report rows.
