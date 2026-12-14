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

**Masthead and top bar.** The wordmark and **Menu** (the five destinations in a sheet) on a phone; from 600 the five
in the masthead row (medium, phase 3a), and the full masthead from 1024. No scope line on a record (it counts a day's list, which is not on screen); a lens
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

**Actions.** Ask (the filled control) alone; Share is on the page once, in the top bar (phase 3a). Share confirms
with a status line hanging under the top bar, which moves the page 0 px, and a failed copy is one `role="alert"` line
in it; it never toasts.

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
- Medium web (600 to 1023, phase 3a): the five in the masthead row, the top bar under it, the 40 margin. Under
  47.5rem one column, and under the header a plain link "Who reported it" to the section, with no number (R5). From
  47.5rem two tracks at 1.6 : 1 (R4): the reading beside the ledger (at least `component.shell.rail`, 264); the
  photograph heads the ledger beside the headline and bleeds to the screen's edge, and Who reported it runs under
  it, level with the brief's rule; with no photograph the header spans both tracks. The reading is 396 px at 768 and
  563 at 1023 (arithmetic on `layout.css`). Each count is printed once on the first screen: from 47.5rem the ledger's
  "{k} of the {n} outlets" line and the brief note's figure are hidden, so the hero keeps "{k} of {n}" and the list's
  heading keeps "{n} reports" (fix F6; at 768 × 1024 each count once). Under 480 px high (a phone on its side) nothing
  pins and the first headline starts at 38% at 667 × 375 and 36% at 844 × 390 in English; in Kannada at 667 × 375 at
  50 to 52% (Open, carried to 4b). Open for the founder: beside, or one column with the link ([`../layouts/shell.md`](../layouts/shell.md)).
- Xlarge web (from 1536): as from 1024 inside the 1600 cap; the photograph runs to the screen's edge, its credit
  inside the cap.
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
- **Tablet upright:** the web splits from 47.5rem, so an upright iPad wide enough takes the two tracks too; whether
  the app follows the web or keeps the landscape-only split is open (the founder's question, R4).
- **Re-measure on a device:** the band's fade stops on OLED black; the 2 px lens rule and the lens hue on the
  label at the platform's contrast; Indic headlines in the ledger at Dynamic Type sizes; the one-source ring mark
  at 3x; 44 pt targets on the report rows.

## Phase 2d-ii on the story's page: the wall, the clips, read-aloud, the share line

Comp: `record.html?f=1` (`UI.story2` in `ui-2d2-audio.js`, with `ui-2d2.js` and `components-2d2.css`), because the
live `/story/{id}` is this record page; `record.html` without `f` is unchanged. Address parameters: `wall=1|out`,
`sheet=up`, `up=busy|declined|soon`, `checkout=soon`, `pay=declined|paid`, `play=<i>`, `at=<seconds>`, `still`,
`clip=buffer|fail|ended`, `read=1`, `ri=<n>`, `share=copied|fail`, with `lang`, `theme`, `text=200`. A value out of
its list or range, or not a whole number (`ri=99`, `play=-1`, `play=1.5`, `at=abc`), falls back to the first or the
default; `at` is held to the clip's own length; `play` wins over `clip=ended`; nothing throws. Components:
[`plan-card-and-paywall.md`](../components/plan-card-and-paywall.md),
[`audio-player.md`](../components/audio-player.md), [`share-card.md`](../components/share-card.md). Figures:
[`phase-2d-ii.md`](../measurements/phase-2d-ii.md).

### What changes on the page

- **Share is on the page once, in the top bar** (spec 06 rule 10). The actions row loses its Share; the status line
  hangs under the top bar at its end, so `Link copied` or the failure moves the page 0 px (it used to push the
  headline down). Since phase 3a the same line hangs on `record.html`, `story.html` and Today's single-story view and
  End (`components/share-card.md`, Open 7 closed). On a phone the foot bar holds `Ask · {n} reports` alone, filled.
- **The wall** (`wall=1`): a closer reading chosen and its free allowance spent. In the reading's place, under its
  label: `You have read 10 of 10 free closer readings today` (a state line), `Plus opens every reading on every story.
  The reader view of this story stays open, with its reports and quotes.`, then `Get Plus` and `Back to the reader
  view`, outlined and equally wide. The count above takes no hue while the reading is locked. Ask stays the one filled
  action. Signed out (`wall=out`): `10 closer readings a day with a free account`, `You have read 3 without one. …`,
  `Sign in to keep reading` and `Every reading with Plus →`.
- **The upgrade sheet** (`Get Plus`): `Every closer reading on this story`, the three checked gains, `Or become a founding
  member · ₹999 a year · All plans`; the foot: the alert line, the renewal sentence (the action's description), `Get
  Plus · ₹149 a month`, `Not now`. `Opening…` → declined (the reason in the alert, the action idle) or paid (`You're on Plus.`, `The {Lens}
  reading is open.`, the receipt line, `Back to the story`). After paid the reading opens: `Writing the {Lens}
  reading…` in its status, the loading blocks, and the bar's lens loses `Locked`. `up=soon`: `Plus opens soon` disabled
  with its reason, the monthly row's line (total, GST, renewal) above it.
- **From podcasts**, first-class (the founder's answer to request 20261212-175152): at every width right after the
  brief, before the exact words, the story, Follow and Ask (from 1024 in the reading column, beside `Who reported it`):
  `{n} shows`, the hint, the clip list. The head line carries ` · Heard on {n} shows` after `Latest {time}`, with the
  headphones icon, a link down to the section (on the first screen at 390, 1024 and 1440). At rest the first clip
  is open in place with its transcript (none lit) and `Full episode`; Play opens the played clip's transcript in place
  (the open part moves to it) and lights the words; Now playing replaces Ask in the foot bar until the audio stops; its first
  line is the show's name alone.
- **Read-aloud** on the brief's `Written by software from {k} reports.` line: `Listen` and `{n} sentences · read
  aloud`; speaking, `Pause`, `Stop`, `{i} / {n}` on that line. Once the line scrolls off screen, Now playing carries
  `The brief` and the same controls; while the line is in view the bar stays Ask. One thing plays at a time: a clip
  stops narration, `Listen` pauses a clip.

### States and what triggers them

| part | state | trigger |
|---|---|---|
| wall | limit reached | choosing a reading whose free allowance is spent |
| wall | gone | `Back to the reader view` (the Reader lens, by the lens bar's own flip), or paid |
| sheet | open / busy / declined / paid / soon | `Get Plus`; its action; Razorpay's answer; checkout's state |
| clip | idle / buffering / playing / paused / failed / ended | Play; the audio's own events (D: 700 ms, then a 250 ms tick); Pause; a failed load; the last clip's end |
| foot bar | Ask / Now playing (clip) / Now playing (narration) | nothing playing; a clip playing, buffering or paused part-way; narration started and its note line off screen |
| status (hidden) | `Now playing · {what}` / `Paused` / `Stopped` / `The last clip has ended.`; alert `This clip did not load.` | start, resume or the next clip starting; pause; stop; the end; a failed load. Never per sentence or second |
| read-aloud | idle / speaking / paused | `Listen`; `Pause`; `Resume`; `Stop`, a clip starting, or choosing a reading |
| share line | empty / copied / failed | the next press anywhere clears it; the copy succeeding; the copy refused |

### Motion (with the reduced-motion form)

- The sheet: from the foot under 1024 (`primitive.duration.sheet`, `primitive.easing.drawer`), a fade from 1024;
  reduced motion: instant.
- A lit word or sentence: an instant change of ink, no transition, in every mode (brief §3.8).
- The transcript box scrolls itself to keep the word a third down: a jump, not a smooth scroll; it stops following
  once the reader scrolls it, until the next play.
- `Heard on {n} shows` scrolls the page to the section (16 px from the top).
- The wall's arrival and going, the foot bar's swap between Ask and Now playing, the share line, the paid reading's
  opening: instant, never a crossfade. The lens flip back to the Reader is DESIGN.md's own.
- Nothing loops; a clip advances to the next only after the reader started it (400 ms after the end).

### Gestures, keyboard and focus

- No swipe of our own. The sheet closes by `Not now`, Escape or a press that began on the scrim.
- Focus order, added to the record's: the top bar's Share after Back; `Heard on {n} shows` in the head line; `Listen`
  on the brief's line; From podcasts after the brief (each clip's play, then the open clip's `Keep listening`, `Full
  episode` and, while it overflows, the transcript box); the foot bar last (Ask, or Now playing's controls).
- Space or Enter plays and pauses; Tab reaches every control (no arrow keys between clips). Focus never falls to the
  page's body: `Next clip` onto the last clip moves focus to the bar's `Pause`; `Try again` to the row's play control;
  when the bar goes while focus is in it (the last clip ends), to the clip's play control; `Stop` to `Listen`; `Keep
  listening` keeps it. `Back to the reader view` focuses `The brief`. The sheet opens on its title; Escape returns focus to `Get Plus`; after paid, focus goes to the
  opened reading's label.
- `scroll-padding-block-end` clears the lens bar and the foot bar together, so focus is never under them.

### Right to left and scripts

Urdu mirrors the wall, the sheet and the clip row (art at the right, play at the left); play, next, the times, the
progress line and Now playing's controls stay left to right (R14). The wall's and the section's strings stay English
with `lang="en"` in Hindi, Kannada and Urdu (R9); the Hindi wall is drawn.

### Loading, empty, error, offline

- No clips: the section is left out. No brief: no `Listen`. A browser without speech: no `Listen`.
- Buffering: `Loading…` on the clip's play control and in its name. A clip that fails: `This clip did not load.` in
  the row and the section's alert, `Try again`, `Full episode`, and the bar goes. Ended: `The last clip has ended.` in
  the section's line and status. (Strings: Open for T-046.) A buffering with no end becomes the failed state after a
  time limit: a product rule, not drawn ([`audio-player.md`](../components/audio-player.md) Open 3).
- A declined payment: the sheet's alert line. The plans failing to load inside the sheet: not drawn (gallery, 4a).
- Offline: a clip cannot load and takes the failed form; Share copies the link (no network needed).

### Phone web, desktop web, the app

- Phone web: the foot bar sits `primitive.space.2` above the lens bar: 62 + 8 + 58 = 128 px. At 200% text, or on a
  screen under 480 px high, it is unpinned and sits at the reading column's end. At 320 the bar is 280 × 62, still
  pinned (128 px with the lens bar): `Pause` keeps its word and `Next clip` stays on the clip rows only. The show's
  name alone keeps the bar at 62 px in English, Hindi and Urdu at 320 and 390.
- Desktop web (from 1024): Ask in the actions row; Now playing docked at the reading column's foot (x 72, 753 wide at
  1440) only while audio plays; the sheet centred.
- The app: below.

### Evaluation (phase 2d-ii)

- **Run.** The independent critic's review of three comps (`impeccable`, `design-taste-frontend`), an accessibility
  review, a code review and a final review; every high fixed.
- **Comps chosen without the advisor.** The choice between comps was made by the orchestrator on the critic's ranking;
  the Fable advisor (page process step 6) was not used (rulings R21: the order was clear, the close calls were detail).
- **Not run in this phase.** The cold read by fresh readers from screenshots, `plan-design-review` and a `break-ui`
  pass of the story page (`record.html?f=1`) (page process step 9): owner T-082 phase 4b, as for phase 2d-i's pages.

### For the mobile app

- **Audio.** `AVPlayer` with a playback `AVAudioSession` / Media3 `ExoPlayer` in a `MediaSessionService`; the lock
  screen and Control Centre through `MPNowPlayingInfoCenter` and `MPRemoteCommandCenter` / the media notification:
  `{episode_title}`, `{show} · {publisher}`, the art, play, pause and next. Whether a clip keeps playing on another
  screen (a bar across screens) is T-073's to propose; the web has none.
- **Read-aloud.** `AVSpeechSynthesizer` / `TextToSpeech`, sentence by sentence, the lit sentence by ink step; the
  label `read aloud` stays.
- **Pinned bars.** Now playing replaces the action bar above the tab bar and the lens bar, inside the bottom safe area;
  the 128 px rule holds at the largest Dynamic Type or the bar joins the content.
- **The wall.** The same words and two outlined buttons, but no price and no buy (D-14; PRISM-101 unanswered): `Get
  Plus` becomes a line that Plus is bought on the web (Open: string for T-046).
- **Share.** `ShareLink` / `ACTION_SEND` chooser; the system confirms a copy, so no status line is needed unless the app
  copies itself. The link's card is the server's PNG.
- **Hover**: nothing in these parts means something only on hover, so nothing moves to a long press.
- **Re-measure on a device**: the two bars at the largest text size; the lit word on OLED black; VoiceOver's name for
  play (`Play the clip from {show}`, no pressed state); lock-screen controls after the page is left.
