# Audio player

## Purpose

The product has two kinds of audio and this component draws only those. **Podcast clips** (`From podcasts`, V-36):
news podcasts that discussed a story, played in the page from the clip's start to its end in the publisher's own
audio, with the transcript of that stretch lit word by word, then the next clip. **Read-aloud**: the browser's own
speech reading the brief's sentences. The reader's job is to hear what a show's hosts said about this story, in their
own voices, knowing who said it and where the full episode is; or to have the brief read while doing something else.
The first screen gives the show and its publisher, the clip's length, one press to play, and the hosts' words in
place. While anything plays, a **Now playing** bar holds the controls where the reader's thumb is. There is no
waveform, no artwork as decoration, no skip, no speed, no autoplay and no player that follows the reader to another
page. Clips are live for readers and first-class (the founder's answer to request 20261212-175152, 2026-12-14): at
every width the section comes right after the brief, before the quotes, Follow and Ask, and the story's top lines say
`Heard on {n} shows` as a link down to it (decision 76).

## References

File: `~/prism-program/design-refs/components/audio-player.md` (14 mobile screens or flows from 13 products, 10
desktop from 9; `~/prism-program/design-refs/coverage.md` row `audio-player`, 14/10). Reused, not re-run: `board.md`
group I.

| platform | app | mobbin_url | taken | left |
|---|---|---|---|---|
| mobile | South China Morning Post | https://mobbin.com/screens/b765d5d5-2632-4912-adc3-2c4f0e0ca8b4 | a bar docked at the foot, started from the article | the floating share button, the speed |
| mobile | Noom | https://mobbin.com/screens/21f57f4c-71da-4689-8d02-eedb0a533b9b | one row over the bottom bar, the page readable above | skip ±10, the coloured strip |
| mobile | Brink | https://mobbin.com/screens/f0c53021-bd47-4fca-a03e-f6f300b3c04e | loading in words with the transport kept in place | the spinner alone |
| mobile | Apple News | https://mobbin.com/screens/69de5406-ff2a-451f-b155-4f33490bb60a | a row that shows progress and time | the glass tab bar |
| mobile | Perplexity | https://mobbin.com/flows/3e66a73e-6870-402a-a29e-5e4fd0734852 | a labelled `Listen` text button beside the story's actions | thumbs up and down |
| mobile | ElevenReader | https://mobbin.com/screens/53fb143c-dd79-471c-b100-94955bf60a6c | the word lit as it is spoken | the voice chip, speed |
| desktop | The New York Times (article) | https://mobbin.com/flows/be2e65b4-6a21-4a8e-84f1-d588a38b84be | a small control in the byline row that becomes the transport in place | the gift and comment cluster |
| desktop | Matter | https://mobbin.com/screens/7171a691-cea6-4dc8-aca4-48a300907a8e | the bar docked inside the reading column; the sentence read highlighted | speed, the toolbar |
| desktop | Voicenotes | https://mobbin.com/screens/b51e3768-be67-4799-914f-d8d206f33a7e | one small control first, the bar when used | skip, speed |
| desktop | Spotify | https://mobbin.com/screens/ee11ec88-6b02-45a3-995e-b9fd7bdf501a | a transcript beside the player | a bar across page changes |
| desktop | Patreon | https://mobbin.com/screens/aca20b21-bf13-46f8-a060-629555bad94e | an inline row with art and the play control | the big round play |

Not from Mobbin: a failed clip with Try again, right-to-left transport, what happens when the reader leaves the page.

**Phone and desktop.** The references dock a bar over the phone's bottom bar and, on desktop, either dock it inside
the reading column (Matter) or run it across the foot of every page (Spotify, TIDAL). Here, on a phone, Now playing
takes the action bar's place while audio plays (R6) and `Ask · {n} reports` returns when it stops; from 1024 it is
docked at the foot of the reading column, at the column's width, and Ask stays in the page. The web has no bar across
pages: audio stops when the page goes.

## Anatomy

DOM: `d/ui-2d2-audio.js` (`pods`, `clipRow`, `transcript`, `failed`, `npBar`, `raCtl`); `d/components-2d2.css`
(`.cl-*`, `.pbar`, `.np*`, `.ra*`). Comp page `record.html?f=1` (the live `/story/{id}` is D's record page).

| part | token |
|---|---|
| section | 2b's section: the 2 px ink rule, `From podcasts` with `{n} shows` / `1 show` in its head, the hint (`.sec-l`, `ink-2`); right after the brief at every width (from 1024 in the reading column's row 3, before the exact words, the story and Ask). It holds the audio's one status and one alert (below) |
| `Heard on {n} shows` | in the record's head line after `Latest {time}`: ` · ` then the headphones icon (icons.tsx `Headphones`) and ChartRow's `Heard on {n} shows` / `Heard on 1 show`, a link to `#pods` in ink with the underline set, 44 px high; the press scrolls the section to the top. Only when the story has clips |
| clip list | `ul` named `Podcast clips`; a hairline between clips; each clip `primitive.space.3` block padding |
| clip row | a grid of art, text, play: art `primitive.size.target` square (44), corners `primitive.radius.record`; the show (`semantic.role.ui`, 600, `ink`); the facts line: publisher · published time (mono, the one provenance time) · length `m:ss` (text voice); the episode title (`semantic.role.meta`, `ink-2`, at most two lines) |
| monogram | every show in D: the show's initials at the art's size, a hairline square, `ink-2`, 600. D loads no image from an outside server (decision 81); the product keeps `ClipShow.art_url` |
| play | button.md's outlined control with the play or pause icon and its word, no `aria-pressed` (decision 77); playing, its outline becomes the lit rim (States); at the row's end, vertically centred |
| transcript | the active clip, open in place under its row: `Transcript {from}–{to}` (`.facts`); the words in the text voice at `semantic.role.body`: not yet said `ink-3`, said `ink-2`, the word now `ink` (an ink step only: no weight, no hue, no box), changed instantly with no fade (decision 79); at most `component.clip.transcript-max` (150) tall, then it scrolls itself to keep the word a third down; while it overflows it is a `region` named `Transcript` with `tabindex="0"`, and it stops following the word once the reader scrolls it (wheel, touch or keys), following again on the next play. An open row shows the episode title whole |
| progress | a `primitive.stroke.rule` line in `hair` filled with `ink` (`aria-hidden`), then `{m:ss} of {m:ss}` (`.facts`, tabular figures); both `dir="ltr"` |
| ways on | `Keep listening` (quiet `.linkish`) while playing before the clip's end, `Playing on` past it; `Full episode` with the leave-site arrow, new tab |
| failed | `This clip did not load.` as a state line in the row (no role), then `Try again` (outlined) and `Full episode`; the same words go to the section's alert |
| ended line | `p.state.cl-end`, in the section from load, empty, no role: `The last clip has ended.` (the status says it) |
| status and alert | `p.vh.au-st` `role="status"` and `p.vh.au-al` `role="alert"`, visually hidden, in the section from load, empty; the only places audio speaks (decision 78) |
| the foot bar | `.pbar`: `glass-solid` (an opaque surface, not glass), the `glass-rim` hairline, `primitive.radius.sheet`, the bar's drop; `primitive.space.2` padding; sticky `primitive.space.2` above the lens bar on a phone, `primitive.space.4` above the screen's foot from 1024 |
| Ask | inside the bar on a phone: `Ask · {n} reports`, filled, full width |
| Now playing | `role="region"` named `Now playing`, in the bar from load, hidden until audio plays: line 1 the show's name alone (600, `on-glass`, `lang="en" dir="ltr"`, wrapping, never an ellipsis; the publisher stays on the clip row, decision 80); line 2 `{m:ss} of {m:ss}` (`on-glass-2`, `dir="ltr"`); three controls drawn once and shown by mode (`[data-np="toggle"|"next"|"stop"]`), quiet controls with icon (`.tb`), `dir="ltr"`: a clip shows `Pause`/`Play` and `Next clip`, narration `Pause`/`Resume` and `Stop`. No episode title (critique fix 20) |
| read-aloud | on the brief's `Written by software from {k} reports.` line, at its end: `Listen` (quiet control with icon) and `{n} sentences · read aloud` (`semantic.role.meta`, `ink-2`); speaking: `Pause` / `Resume`, `Stop` and `{i} / {n}` (plain text, no role); the controls are drawn once and updated in place; the summary's sentences become spans: the one read stays `ink`, the rest step to `ink-2`, instantly |

## Variants

- **Clip, idle**: at rest the first clip is open in place with its transcript (no word lit) and `Full episode`; the
  other rows are closed; play reads `Play`. Playing another clip moves the open part to it (critique row 8: the hosts'
  words on the first screen).
- **Clip, playing**: the row plus its transcript; play reads `Pause`; Now playing shows. At the clip's end it pauses,
  400 ms, the next clip plays; after the last it stops and the ended line speaks (the live behaviour).
- **Clip, buffering** (`clip=buffer`): the play control reads `Loading…`, with the word in its name (`Loading… Pause
  the clip from {show}`) and `aria-busy`; the bar keeps `Pause`.
- **Clip, failed** (`clip=fail`): the failed block in the transcript's place; the bar goes.
- **Read-aloud, idle and speaking** (`read=1&ri=<n>`): as Anatomy. Narration's controls are in one place at a time: on
  the note line while it is on screen; once it scrolls off, Now playing carries `The brief`, `{i} / {n}`,
  `Pause`/`Resume` and `Stop` (critic M7), and the bar is Ask again while the line is in view.
- **One thing plays at a time** (decision 82): playing a clip stops narration; `Listen` pauses a clip, quietly.
  Choosing a reading stops narration.

## States

Drawn in the reference prototype ([`../interaction/prototype.html`](../interaction/prototype.html), block
`audio-player`: the play control's states only, because the public data holds no clip; the rows, transcript and bar
are D's `record.html?f=1`). Play is an outlined control; the bar's controls are quiet controls with icon
([`button.md`](button.md)). Tones run on `--t-fade` · `--ease-out`; a press gives in `--t-squash` and is held at
least `--t-press-min`. Reduced motion: every duration 0 and every scale 1, so the lit rim is placed at once and the
busy ring stands at its reach; the lit word changes instantly in every mode (decision 79).

| state | rule | prototype |
|---|---|---|
| default | the first clip open in place with its transcript (none lit) and `Full episode`, the other rows closed; play reads `Play`; no bar; Ask in the action bar on a phone | the `audio-player` block; D's `record.html?f=1` |
| hover | gated to `(hover: hover) and (pointer: fine)`: play and the bar's controls take `--flood-hover`; `Full episode` and `Keep listening` take the underline set's `currentColor` (`--underline`, `--underline-offset`). Playing, play takes no flood: its rim stays | [hover](../interaction/prototype.html?pin=audio-player:hover) |
| pressed | play and the bar's controls: `--flood-press` and `--press-scale` over `--t-squash` | [pressed](../interaction/prototype.html?pin=audio-player:pressed) |
| focus | the `--ring` ink ring and its `--ring-halo` halo on the control, on the ground and on the bar | [focus](../interaction/prototype.html?pin=audio-player:focus) |
| disabled | does not exist: `Next clip` is left out on the last clip, never disabled; where the browser cannot speak, `Listen` is left out | D's board cells say why |
| busy | buffering: `Loading…` on the play control and in its name, `aria-busy`, the ring out to `--busy-reach` over `--t-busy` (Open: string for T-046). A buffering that never ends becomes the failed state after a time limit: a spec rule for the product; D draws no limit and fixes no value | [busy](../interaction/prototype.html?pin=audio-player:busy); D's `clip=buffer` |
| selected | playing: the outline becomes the lit rim (`--seat-rim-c`, weakest arc `--rim-lo`, lighting from `--seat-from` over `--t-magnify`, on `--t-seat` · `--ease-seat`), the icon and word `Pause` and the name with it, no fill; the transcript open with the word lit; never `aria-pressed` (decision 77) | [selected](../interaction/prototype.html?pin=audio-player:selected); D's `play=0&at=41` |
| empty | no clips: the section is left out (live StoryView); no brief: no `Listen` | stated |
| error | `This clip did not load.` in the row and in the section's `role="alert"` (`--ink` words with the info icon, `--fs-2`), `Try again`, `Full episode` (Open: string for T-046); the control returns to `Play`; speech that stops returns to `Listen` | [error](../interaction/prototype.html?pin=audio-player:error); D's `clip=fail` |
| ended (done) | the last clip played: the row closes, the bar goes and Ask returns, `The last clip has ended.` prints in the ended line (`--t-fade`) and the status says it (Open: string for T-046); focus moves to the clip's play control | [done](../interaction/prototype.html?pin=audio-player:done); D's `clip=ended` (without `play`: `play` wins and plays) |

Arrive and leave do not apply to play: it sits in its row. Now playing shows and goes with the audio, in place.

## Sizes per size class

| class | rule |
|---|---|
| compact-narrow | as compact; at 320 the bar is 280 × 62 and stays pinned (128 px with the lens bar). Under 300 px of bar width (a container query) `Next clip` is not drawn in the bar (it stays on the clip rows) and `Pause` keeps its word, 78 × 44: no control is ever icon-only (decision 80) |
| compact | the bar pinned above the lens bar: bar 62 + gap 8 + lens bar 58 = 128 px (re-measured, [phase-2d-ii.md](../measurements/phase-2d-ii.md)); at 200% text or under 480 px high the bar is unpinned and sits at the reading column's end (R6) |
| medium | the phone form (phase 3a kept it); on a record from 47.5rem it sits in the reading track |
| expanded | Ask in the page; Now playing docked at the reading column's foot, at the column's width (753 at x 72 at 1440), only while audio plays |
| expanded-wide | as expanded |

## Content rules and limits

- **Real shows, test content** (R7): show and publisher names are real (`podcasts/shows.py`: The Hindu "In Focus", ET
  "The Morning Brief"); every episode title, time and transcript says it is test content (`Test content, not a real
  episode: …`, `Test transcript: these words are not from any episode.`). No publisher audio is fetched: a timer
  stands in (`TICK_MS` 250, `NEXT_MS` 400). D draws the monogram for every show and requests nothing from an outside
  server (decision 81).
- **The episode title** stops at two lines in a closed row (a line clamp) and shows whole in the open row. It is never
  in the bar.
- **Read-aloud's sentences** are found with `Intl.Segmenter` in the brief's language (sentence granularity), so a
  Hindi `।`, an Urdu `۔` and a decimal such as `6.00%` split correctly; no end mark gives one sentence; no Segmenter
  reads the whole text as one; no text, no `Listen`. Speech takes the brief's nearest `lang` as its language, and
  `Listen` is left out when the device has no voice for it (product rules: D has no speech, a timer stands in).
- **The transcript is the hosts' words, in the text voice**, not the record voice (that voice is for checked quotes).
  Every show is English; the transcript carries `lang="en"`.
- **Times**: the published time is mono (provenance); lengths, `{m:ss} of {m:ss}` and `{i} / {n}` are the text voice
  with tabular figures (decision 46's reasoning).
- **`read aloud` in the count line is the label of a synthetic voice** (R13); no further string.
- **Right to left** (R14): in Urdu the row mirrors (art at the right, play at the left); play, next, the times and the
  progress line stay left to right (`dir="ltr"`); the bar's show name is an English run, `dir="ltr"`.
- **Devanagari and Kannada pages**: the section's strings stay English with `lang="en"` (R9).

## Accessibility

- **Roles and names.** Play is a button whose name changes with its word (decision 77): `Play the clip from {show}` /
  `Pause the clip from {show}`, buffering `Loading… Pause the clip from {show}` (the visible word first, 2.5.3); never
  `aria-pressed` as well. The bar is a region named `Now playing`; its controls are named by their words
  (narration's by `Pause narration`, `Resume narration`, `Stop narration`). `Listen` is named `Listen to this read
  aloud`. The progress line is `aria-hidden`; the time beside it is text.
- **Announcements** (decisions 78 and 83). One status and one alert, in the section from load, are written only on a
  change the reader made or must know: start (`Now playing · {show}`, `Now playing · The brief`), pause (`Paused`),
  resume, stop (`Stopped`), the next clip starting on its own (`Now playing · {next show}`), the end (`The last clip
  has ended.`; narration's end says `Stopped`); a failure goes to the alert (`This clip did not load.`). Never per
  sentence and never per second: `{i} / {n}` and `{m:ss} of {m:ss}` are plain text outside any live region, and Now
  playing's lines are rewritten only when they change.
- **Keyboard.** Space or Enter plays and pauses; Tab reaches every control (there is no arrow-key move between clips).
- **Focus never falls to the page's body** (decision 84). Controls are updated in place, so the focused one keeps
  focus. A control hidden under focus hands it to the toggle: `Next clip` onto the last clip goes to the bar's
  `Pause`. `Try again` goes to the row's play control. When the bar goes while focus is in it, focus moves to the
  clip's play control. `Stop` moves focus to `Listen`. `Keep listening` keeps focus.
- **Reading order.** Now playing is last in the page's order (after the story, Follow and Ask); a reader who needs to
  stop a clip over their screen reader's voice reaches the clip row's own Pause first. Whether the bar needs a skip
  target is phase 4a's screen-reader pass.
- **Focus not obscured (2.4.11).** `scroll-padding-block-end` clears the lens bar and Now playing together.
- **Targets.** 0 under 44 × 44; the controls `primitive.space.2` apart.
- **Reflow.** 0 px sideways at 320 to 1440 and at 320 with 200% text.
- **Reduced motion.** The lit word and sentence change instantly in every mode, with no transition (decision 79;
  brief §3.8, critique fix 10). Nothing loops; a clip advances to the next only after the reader started it.
- **Colour alone.** The lit sentence and word are carried by the ink step only (rulings F24); whether a second,
  non-colour cue is needed is Open 4.

| pair | dark | light | source |
|---|---|---|---|
| the word now, the show: `ink` on `ground` | 16.63 | 16.30 | DESIGN.md |
| said words, title, hint: `ink-2` on `ground` | 8.37 | 6.85 | DESIGN.md |
| words not yet said, facts: `ink-3` on `ground` | 5.83 | 5.27 | DESIGN.md |
| bar line 1: `on-glass` on `glass-solid` | 14.28 | 18.25 | DESIGN.md |
| bar line 2: `on-glass-2` on `glass-solid` | 10.00 | 9.26 | DESIGN.md |
| non-text (3:1): the focus ring on `glass.solid` and on `ground` | 14.28 / 16.63 | 18.25 / 16.30 | DESIGN.md |

## Right and wrong uses

Right:
- Both shows listed; the playing one open in place with its transcript on the first screen.
- Now playing in the action bar's place on a phone, Ask back when it stops.
- `Listen` on the `Written by software…` line, in view where the brief starts.
- A failed clip said in its row with `Try again` and the way to the full episode.

Wrong:
- A waveform, an equaliser, a spinning ring, a lit word in a hue or in bold (bold reflows the line).
- A third pinned bar on a phone; a bar that follows the reader to another page.
- One clip at a time with the second show hidden behind `Next clip`.
- The transcript moved into a sheet or into `Who reported it`'s place.
- Skip ±15 or a speed control (none is in the product; the orchestrator's choice in rulings.md: "No skip, no speed").

## Native note

| web | native |
|---|---|
| one `<audio preload="none">` | iOS `AVPlayer` with an `AVAudioSession` of category playback; Android Media3 `ExoPlayer` in a `MediaSessionService` |
| the lock screen from the Media Session API | `MPNowPlayingInfoCenter` and `MPRemoteCommandCenter` (play, pause, next; no skip, no scrubbing unless ruled); Android's media notification from the `MediaSession`. Title `{episode_title}`, artist `{show} · {publisher}`, the show's art |
| audio stops with the page | the app may keep playing in the background and on another screen; whether Now playing persists across screens is T-073's to propose (not drawn) |
| `speechSynthesis` | `AVSpeechSynthesizer` / Android `TextToSpeech`; the voice is still labelled `read aloud` |
| Now playing in the action bar's place | the same bar above the tab bar and the lens bar, in the bottom safe area; headphones unplugged pause (system rule) |

Re-measure on a device: the two bars against 128 px at the largest Dynamic Type; the lit word's ink step on OLED; that
VoiceOver reads `Play the clip from {show}` once.

## Open

1. **Legal: replaying a publisher's podcast audio in our page**, with its transcript and `Keep listening`, is
   PRISM-198 (LEGAL-29), unanswered. It gates the product's build of clips (T-083), not this spec. Drawn default
   meanwhile: the publisher's own audio from the clip's start to its end only, attributed by show and publisher,
   `Full episode` to the publisher's page, nothing re-hosted.
2. **Open: string for T-046** (R20): `Loading…`, `This clip did not load.`, `The last clip has ended.` (critique §6
   lists the other designers' words); the status words `Now playing · {what}`, `Paused` and `Stopped` (visually
   hidden); a clip's published-time format (`{ago}`: the mono time has no day); the read-aloud title inside Now
   playing (D uses `The brief`).
3. **A time limit on buffering**: a spec rule (busy row); its value is T-083's.
4. **A non-colour cue on the lit sentence** (a11y M16) is not added: the lit sentence is carried by the ink step
   (rulings F24). Whether low-vision and forced-colours readers need a second cue is decided with the real low-vision
   and screen-reader pass in phase 4a.
5. **Not built**: real audio and real speech (timers stand in, so the speech language and the no-voice rule are not
   drawn); a clip's loading and failure on a real network; playback after leaving the page; reduced motion, forced
   colours and a screen reader in a real browser (tokens and source only). Gallery, phase 4a.
6. ~~Medium widths~~: closed in phase 3a, the phone form.
