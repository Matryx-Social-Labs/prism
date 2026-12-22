# Today and the record page: how they behave

For the people who build these two pages, on the web and later in React Native. `notes.md` says what is on the pages and why. This file says what happens when a reader does something.

## 1. How to read this file

Three compositions of the same two pages exist as working prototypes: **One sheet** (`whole.html`), **One at a time** (`steps.html`) and **By the hour** (`hours.html`). One will be chosen. Section 2 holds for all three. Section 3 has a part for each, so two of its parts will be dropped.

**Today** is one day: up to seven stories in a fixed order, an end, then "Everything reported today". **The record page** is one of those stories with every report of it.

| Word here | What it means |
|---|---|
| **Rule** | The product must do this. It comes from `PRODUCT.md`, from `docs/design/specs/` (01 edition, 02 follow, 03 notifications, 04 language, 05 navigation), or from a decision on this design |
| **Prototype** | The preview does this now. The look and the movement are to be kept. The data and the storage are stand-ins |
| **Planned** | Decided and not built anywhere: the edition with an end, the daily notice, the follow screens, the Hindi interface, the apps |
| **Proposal** | An idea in this file that nobody has decided |

Where a prototype and a rule differ, build the rule, unless section 6 leaves the point open.

**To see a state on purpose**, put a switch before the `#` in the address: `?state=loading`, `error`, `offline`, `record-error` or `nophoto`; `?lang=ur`; `?theme=light`. `#/day/2026-12-15` is a day that never filled, and `#/day/2026-12-16` is a day with no news read.

**Motion tokens** (`directions/a/css/tokens.css`). The tables below use these names.

| Token | Value | Used for |
|---|---|---|
| `--press` | 120 ms | A surface going down under a finger |
| `--quick` | 180 ms | Small changes: a bar arriving, a hover, an arrow turning |
| `--move` | 585 ms | Something crossing the page |
| `--smooth` | A spring with no overshoot | Everything that travels and settles |
| `--flick` | A spring with a slight overshoot | Small marks: the drop in the bar, the disc in the index, a bead |
| `--snap` | `cubic-bezier(.23,1,.32,1)` | Presses and small arrivals |

**Glass** says how widely a story was reported: lit for 10 outlets or more, half lit for 3 to 9, unlit for 1 or 2. The number is always printed too. The glass takes the subject's colour, and the subject is always named. The light in the room behind stands where the hour of the first report puts it.

## 2. Shared by all three

### 2.1 States

| State | Rule | In the prototypes |
|---|---|---|
| Loading | Boxes of the size that is coming, with no words. The region is `aria-busy`, the boxes are hidden from a screen reader, and "Loading" is said once | Shown. One sheet waits 260 ms first, so a quick answer shows no boxes. A light passes over each box every 1.6 s, and not with reduced motion |
| Empty day | "No edition today.", then everything reported that day directly below | Shown only for a day Prism did not read: "Prism was not reading the news on {date}." with a way to the day before. **Not shown:** an empty edition with a list under it |
| Day still filling | The page says so and never looks complete | Shown: "7 stories so far" and "last read {time}". By the hour ends its axis at the last reading |
| Quiet day | Fewer than five stories print as they are, never padded | **Not shown** |
| Not ready yet | "Today's edition is not ready yet." with the hour it is written, and yesterday's below when there is one | **Not shown** |
| Could not load | The message stands in the block that failed, with "Try again". The rest of the page stays | Shown. The button turns to "Trying again" and is disabled, then the block loads again after 350 ms |
| A photograph fails, or there is none | The box keeps its size and becomes the subject's own glass. Nothing is said | Shown. A photograph that loads fades in over 0.4 s |
| Offline | App only: "You are offline." and "This is the edition saved at {time}." On the web, offline is "could not load" | Shown on the web as a strip, which is against the rule. The time in it is the present time, not a saved one |
| Changed since you read | Checked on load, never while the page is open: "{k} new since you read" and "Show", which moves focus to the first new story | **Not shown** |
| Finished earlier today | "You finished today's edition at {time}." and "Jump to everything reported today" | **Not shown.** A returning reader sees the read marks, and in One sheet the end as already reached |
| Partly read | The marks and "{k} of {n} read" come back from this device | Shown |
| A subject the reader muted | Its stories are left out, and the counts follow. No gap and no notice | **Not shown** |

### 2.2 The five places, at each width

Today, Stories, Search, Following, You: always in that order, always with their names.

| Window | On Today | On a record page |
|---|---|---|
| Under 600 px | One glass bar under the thumb, 64 px high, icon over name. A lit drop stands on the current place | The bar parts into three: the way back, the page's one action, and "Menu", which opens the five in a panel |
| 600 to 999 px | A rail down the left edge, 88 px wide, icon over name | The same rail with the five, and a small dock at the bottom with the way back and "Next". No Menu |
| From 1000 px | One sheet and By the hour: a bar across the top with the lockup and the search field. One at a time: a rail, 96 px wide | The same as on Today. The way back is in the page: in One sheet it is a pill on the photograph |

- The drop slides in 520 ms with `--flick`. A pressed place shrinks to 0.94, a pressed part of the dock to 0.96. The parts arrive from 0.86 and transparent in `--quick`. With reduced motion none of this moves.
- The current place is marked by a lit surface, dark letters and `aria-current="page"`. On a record page reached from Today it is `aria-current="true"`. A reader who arrives from outside Prism sees no place marked.
- Menu and You open a modal panel that grows from the button that opened it: 280 ms with `--smooth`, opacity in 160 ms. Reduced motion: it only fades. It closes on Escape, on a press outside and on a choice made in Menu. Focus returns to the button.
- **Prototype only:** You opens three choices (Look, Glass, "Headlines first in") that belong on the You page. Search and Following say "is not drawn yet".
- **Rule, planned:** Following carries a number when followed stories have moved.

### 2.3 The logo

**Decided: exactly one logo is on screen at every moment, top left.** It is the full lockup, readPrism.news, while the head of the page is in view, and the mark alone when it is not.

| Where | What the reader sees |
|---|---|
| Phone, Today at the top | The lockup, in the page |
| Phone, Today scrolled | The mark at the head of a slim glass bar, 44 px high, with the date and "{k} of 7 read". The count appears once something is read |
| Phone, record page | The mark on a round of glass from the start. It widens into the bar, with the headline as printed, once the h1 has left |
| Phone, By the hour | The composition has a stuck bar of its own (the clock and ruler, or the climbing count). The mark stands at the head of that bar. Where the bar has gone up with its section, the mark has its own round of glass again |
| 600 to 999 px, and the desktop rail | The mark at the head of the rail, hidden while the lockup is in view |
| Desktop top bar | The lockup, always |

The bar arrives in `--quick`: opacity, and 8 px of travel with `--snap`. When the lockup comes back the mark goes at once, so two logos never show together. Between two pages the bar stands still. The logo is never scaled, faded or recoloured. The bar's words are hidden from a screen reader, because the page already says them; the mark is a link named "readPrism.news".

### 2.4 Going to a record, on, and back

| Action | What happens | Reduced motion |
|---|---|---|
| Open a record | The photograph and the headline that were pressed grow into the record's own (timings in section 3). From the long list only the headline travels. Focus goes to the main region | The page changes at once |
| "Next, {k} of 7" | The next record **replaces** this one in the history, so the way back is still "Today". Same in all three. A press with Cmd, Ctrl or Shift opens it apart as usual | At once |
| Way back | Named for where it goes: the word "Today", with the accessible name "Back to Today". It is "Back" when the reader came from another record. With no history it opens Today | At once |
| Browser Back and Forward | The same as the way back. The scroll position is kept for each step | At once |
| Escape on a record | Goes back. When a panel is open it closes the panel and nothing else | At once |
| Returning to Today | The scroll is restored and focus goes to the link that was pressed. If a story is linked twice on the page, it is the same one of the two. After "Next", focus goes to the last record read. When that link would be off the screen, it is brought to the middle | At once |

**Rule:** when the width crosses a boundary (rotation, a resized window), the reader keeps their place.

### 2.5 Read marks, follow, tell me, share

| Thing | Rule | Prototype |
|---|---|---|
| Read | A story is read when its last line has gone above the middle of the window, or when it was opened. The mark is the word "Read", never a colour alone. What a reader has read never leaves the device | Marks are kept by date on this device. What sets one differs in each composition (section 3) |
| Finished | Half of the end block has been on screen for one second | Only One sheet waits for this |
| Time taken | Printed only for one sitting of under 15 minutes ("under 1 min" below one) | As the rule, and only when all seven were read |
| Follow | Follow, "Following…", Following. It is busy while it saves. If it fails: "That did not save. Try again." Pressing Following opens a panel with alerts and Unfollow | A switch that changes at once and never fails. `aria-pressed` holds the state, and every copy of the control changes together |
| "Tell me when tomorrow's edition is ready" | **Planned.** It opens the explanation of spec 03. Later the line is "You'll be told at {time}." with "Change" | A switch with Undo. Nothing is sent |
| Share | The system's share sheet where there is one. Otherwise the link is copied and the page says so | The sheet under 1000 px. Otherwise "Link copied" or "The link could not be copied". Closing the sheet says nothing |

A brief message rises 16 px in 0.4 s with `--smooth`, stays 2.6 s, and is also announced. Reduced motion: it fades. **Rule** (spec 02): a message with no action leaves after 6 s. One with an action stays until it is used, dismissed or replaced.

### 2.6 A report with no certain time

Some reports in this data carry no time, because Prism read one outlet's 12-hour clock without its "pm". A repair is filed. **Rule for the build, and it outlives the repair:** a report without a certain time is counted, linked and quoted like any other. It is listed last, marked "no certain time". It never sets which outlet was first, and it never stands at an hour.

### 2.7 Language and script

- **Which headline** (spec 01, first match wins): Prism's own headline once it has passed its check; the lead outlet's, if it is in the reader's language; another outlet's in that language; a translation, labelled, with the original one press away; the lead outlet's as printed. The first waits for that check and the fourth for translation. The prototypes print only an outlet's own.
- **Prototype:** the preferred language, then English, then the language most reports used. The line below reads "{Outlet}'s headline", with "in {Language}" when it is not the preferred one.
- Every headline, quote and language name carries its `lang`. Urdu also carries `dir="rtl"`, sits on the right, and has a line height of 2.4. Odia and Telugu have 1.44, other Indian scripts 1.34, with no letter spacing.
- The page itself stays left to right with an Urdu headline in it. Only the text turns, so the count, the tick and the arrows keep their side. A right-to-left interface is not planned here.
- A quote keeps its own script. Reported speech is marked "Reported, not a direct quote" and has no quotation marks.
- Counts are in Latin digits in every language. The hour and its "am" or "pm" stay on one line.

### 2.8 Keyboard, screen reader, touch, reduced settings

- **Focus order:** "Skip to the content", the mark when it is on screen, the five places or the dock, then the page from top to bottom. The dock comes before the page although it stands at the foot.
- **Rule:** a focused element is never left under a bar. The page keeps scroll padding for the bar at the top and for the dock.
- **Landmarks:** `nav` named "Primary", one `main`, one `h1` for each page. Each story's headline is an `h2`. A link to a publisher says that it opens the outlet's site, and it opens a new tab.
- **Announced once:** "Loading", the story that opened, "You're up to date", the number of results after a filter, and messages. "{k} of 7 read" is not announced. **Rule:** a failure is an alert.
- **Touch, rule:** every target is at least 44 by 44 px. Hover adds an underline or a light under the pointer and never holds information. A press answers on the way down, in `--press`.
- **Reduced motion:** nothing travels, scales or overshoots. Pages change at once, and what must be explained gets a short fade.
- **Reduced transparency,** no support for backdrop blur, or the reader's choice of Solid: every bar and pane becomes a solid surface. **More contrast:** edges and secondary text get stronger.

## 3. Each composition

### 3.1 One sheet

**Today.** The day is one pane. One line of it is open and holds the light.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| A line | Shut, open, read. On arrival the first unread one is open; on return, the one the reader left. A press opens it and shuts the other. The round button shuts it | The glass crosses to the new line in `--move` with `--smooth`, and the other lines make room. Old words go in 90 ms, new ones come in 240 ms. A second press turns it round in mid flight | It is placed at once and fades in 160 ms | Press. Enter or Space on the button (`aria-expanded`). Up and Down go to the line above or below. Opened by keyboard, focus goes to the closing button |
| The open line | Photograph, count, headline (the link), one quote on the desktop only, "Read all {n} reports", its longer story, Follow | It comes with the line | The same | The headline and the button both open the record |
| The foot | "{k} of 7 read", and a button to everything reported | A smooth scroll to the list; focus goes to its heading | The scroll is instant | Press, Enter |
| The end | It replaces the foot when half of it has been on screen for 1 s after the reader has scrolled, or 0.7 s after the seventh story is read. It is still there on return | It unrolls in `--move` with `--smooth`. Its parts rise 14 px, 60 ms apart. A reader already in the list keeps their place | A fade of 160 ms | None. Focus does not move |
| Everything reported today | Groups by subject. Under 1000 px a group is shut until pressed; from 1000 all are open. The first 8 rows (6 on the desktop), then "All {n} in {Subject}" and "Show fewer". Language buttons with counts, one at a time; the headlines then show in that language where an outlet wrote one | Groups slide in `--move`; new rows fade in 260 ms; a language change fades in 220 ms. The room dims while the list is up, over 0.7 s | At once, with a fade of 160 ms | Press. The language strip scrolls sideways. Focus stays on the button that was pressed |

A story is marked read when its line has been open and the reader opens it, leaves it or reaches the end, and when its record is opened. "Tell me" lasts for this visit only.

**To the record:** photograph, glass and headline travel in `--move` with `--smooth`. Old words leave in 100 ms and new ones arrive after 140 ms. The way back runs the same course.

**Record.** A spread. From 1000 px the left page stays still and the right page scrolls. Under that it is one column.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| The large headline | Shows one outlet's own. Choosing a language or a report below changes it, and the line under it names the outlet. It is sized to fit, from 4.25rem on the desktop or 2.5rem on a phone down to 1.5rem | The old one fades in 160 ms, the new one in 300 ms after 90. The height follows in 420 ms with `--smooth` | The words change at once with a short fade; the height is instant | None of its own |
| "How each outlet put it" | One row for each language, one open at a time. First open: the language of the headline. Three reports, then "All {n} reports in {Language}" when there are more than four | Rows slide in `--move`; the content fades in 260 ms | At once, with a fade | A press or Enter on the row (`aria-expanded`). After "All", focus goes to the first new link |
| A report | Its outlet links to the publisher. Its headline is a button (`aria-pressed`) that sets the large headline | As above | As above | Two stops for each report |
| Exact words | Five quotes, then "All {n} quotes". None: "No outlet printed anybody's exact words." | New quotes fade in 260 ms | A fade of 160 ms | Focus goes to the first new link |
| Its longer story, Corrections, Share | "Before this" and "After this"; "Not part of a longer story"; "No corrections." | None | The same | Links |
| The dock's action | "Next, {k} of 7". After the last one, "Back to the seven". Outside the seven, "Share" | As the dock | As the dock | Press |

### 3.2 One at a time

**Today.** One story fills the window. The day is seven pages and an end.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| The pager | Eight pages. It stops at each one, and a swipe never passes two | The browser's own scrolling, with snap points. Tied to the finger: the photograph lags by 42%, the figure by 24%, the words by 14% while they fade, and the neighbour's edge lights. A browser without scroll timelines gets a plain slide | The pages stand still and one fades into the other as the finger moves | Swipe or trackpad. Left and Right, except in a field, a panel or the filters, or when the pager has mostly scrolled away. Tab into another page brings that page |
| The index | 1 to 7 and End. The current one is under a lit disc (`aria-current`); a read one has a tick. On the desktop it is a column with headlines and counts | The disc moves in 520 ms with `--flick`. A jump of more than one page fades out in 110 ms and in over 260 ms | The disc is placed at once. Every change is that fade | A press, Enter. The new page is announced: "2 of 7. {headline}" |
| Next and Previous | A phone has "Next" only, 52 px, under the thumb. The desktop has both. Previous is disabled on the first page, Next is gone on the last | It shrinks to 0.95 | No change of size | Press, Enter |
| A story page | A press anywhere on it opens the record, unless text is selected. One quote of up to 74 characters, left out in a low window | The photograph and the headline travel to the record | At once | The headline and "Read all {n} reports" are the links; the rest of the surface is a shortcut for a finger |
| The end page | "You're up to date", the day in one sentence, the seven again with "Read" (under 1000 px; on the desktop the index beside it already lists them), your stories, Tell me, Share, and the door to the list | Its silver ground comes up in 0.6 s | At once | The door scrolls to the list and moves focus to its heading |
| Everything reported today | Subject and language filters with counts; a filter that would find nothing is disabled. 20 rows, then "Show all {n}". From 1000 px a still pane beside the list shows the row under the pointer or the focus | The pane fades in 280 ms | The same fade | Press a filter again to clear it. The number of results is announced |

A story is read when the reader goes **forward** from it after at least 0.8 s, or opens it. Pressing the logo or "Today" on Today returns to the first page. "Tell me" is kept on the device. Follow says "Following this story" or "No longer following this story".

**To the record:** 520 ms with `--smooth`; back in 420 ms. The rest of the page fades in 280 ms.

**Record.** A slab with the photograph and the counts, then a wall of headlines.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| Summary | Two or three sentences and "Written by software from {n} reports." A longer one opens under it; from 1000 px it is open | The arrow turns in 420 ms with `--flick` | At once | A press or Enter on the line |
| The wall, "What every outlet wrote" | Each outlet's first report is set large, and larger the fewer words it has. Its later reports are small | None | The same | Each one links to the publisher |
| Language buttons | They stick under the cap. A press lights that language's headlines and brings the first to the middle. A second press clears it | The light comes in 420 ms, the letters in 320 ms, with a smooth scroll | At once, with an instant scroll | `aria-pressed`. It announces "{n} headlines in {Language}" |
| Exact words | Four quotes, then "Show all {n} quotes". None: "No outlet quoted anyone." | None | The same | Focus goes to the first new one |
| "{n} reports, oldest first" | A plain list by day, with "No certain time" last | None | The same | Links |
| The reports fail alone | "The reports could not load." stands in the wall. The headline, photograph and counts stay | None | The same | "Try again" |
| The dock's action, and the large block at the foot | "Next, {k} of 7". After the last one, "You're up to date", which opens Today at its end | As the dock | As the dock | Press |

### 3.3 By the hour

**Today.** Seven bands on one line of time. The reader holds the hour.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| The clock and the two counts | They show the hour that is held, and the outlets and reports by then. On first arrival the day fills once | The fill takes 1.6 s and slows at its end. On scroll the clock shrinks into the sticky bar, tied to the scroll; the bar appears in `--quick` | No fill. The clock still follows the scroll | None |
| The ruler | A slider named "The hour". It holds any minute up to the last reading | It follows the finger with a glide of 28 ms, and a press elsewhere with 60 ms. Past an end it gives up to 26 px and returns in `--quick` with `--snap` | No glide and no give | Press or drag anywhere on it. Arrows 10 minutes, Page Up and Page Down one hour, Home and End. It says "{time}, {n} outlets and {n} reports by then" |
| "Play the day" | Becomes "Stop" while it plays. Any press, wheel or key stops it, except Tab and Shift | Midnight to midnight in 7 s at an even speed | It moves in whole hours | Press, Enter |
| A band, under 1000 px | Shut, open, read. The first press opens it in place, the second follows its headline. The others shut | It opens in 480 ms with the `--snap` curve and stays under the thumb | At once | Press. Sideways on the marks moves the hour, after 7 px; up and down scrolls the page. Keyboard focus on the headline opens it |
| A band, from 1000 px | A tab. The chosen one fills the pane at the left | The pane crossfades in 280 ms | At once | Up, Down, Home and End choose. Enter or Space goes to "Read all {n} reports" |
| The marks | One for each report, in its place in time. Filled: an outlet's first report. A ring: a later one. A report with no certain time is counted in words, not marked | Each arrives in 340 ms with `--flick` | At once | Hidden from a screen reader; the counts say it |
| The end | It arrives when it crosses the middle of the window, and the hour goes to midnight. On a day still filling: "You're up to date so far" | The title rises 20 px in 0.7 s with `--smooth` | Always in place | None |
| Everything reported today | By the hour of the first report, latest first. Quiet hours are named: "No new story from 3 am to 5 am". Subject and language filters with counts | Scrolling the list moves the hour, with a glide of 90 ms. Dragging the hour scrolls the list | No glide | A filter reached by keyboard comes to the middle of its strip. The number of results is a status |
| All seven files of times fail | "The times of these reports could not load." The bands stand with their totals | None | The same | "Try again" |

A story is read when another is opened after it, when the end is reached, or when its record is opened. "Tell me" is kept on the device.

**To the record:** 460 ms with `--smooth`; the rest of the page fades in 240 ms, and the navigation stands still. The way back goes home to the pane, the band or the row.

**Record.** Every report in the order it was published. The count climbs as the reader goes down.

| Component | States and what changes them | Movement | Reduced motion | Gestures and keys |
|---|---|---|---|---|
| The climbing count | The outlets up to the report being read, its time, and the languages in the order they joined. It sticks to the top | The number changes at once; the language marks light as they join | The same | None |
| Its ruler | Only with more than two timed reports over more than 30 minutes. Moving it scrolls the page to that report | A glide of 90 ms while the page scrolls | No glide | Arrows 30 minutes, Page Up and Page Down two hours. It says "{time}, {n} outlets by then" |
| A report | An outlet's first is a numbered slab, unlit until it is reached. A later one lies flat with a ring. Its quotes stand under it | It lights in 420 ms | Lit at once | The headline links to the publisher |
| Gaps and midnight | An hour or more without a report is named. A line marks midnight | None | The same | None |
| "No certain time" | A group of its own at the end, always lit | None | The same | Links |
| The dock's action, and the block at the foot | "Next, {k} of 7". After the last one, "Share this story", and "Everything reported on {date}" at the foot | As the dock | As the dock | Press |

## 4. How the pages differ by width and in the app

| | Phone web, under 600 | 600 to 999 | Desktop web, from 1000 | The app (planned) |
|---|---|---|---|---|
| Navigation | Bar under the thumb; it parts on a record | Rail; a small dock on a record | Top bar, or a rail in One at a time | The system's own tab bar with the same five; a record is pushed over it |
| Content | One column | One column up to about 760 px, beside the rail | Two parts side by side | One column. A tablet follows the 600 to 999 form |
| One sheet | The open line has no quote; groups in the list are shut | As the phone, with a taller photograph | A quote in the open line; the record is a spread with a still left page | As the phone |
| One at a time | The index is a row of numbers. "Next" only | As the phone. The story's glass runs on under the rail | The index is a column with headlines. Previous and Next. A still pane beside the list | As the phone, with the system's pager |
| By the hour | A band opens where it stands. The clock shrinks into a bar | As the phone | All seven share one axis, and a pane shows the chosen one | As the phone |
| Hover | None | Only with a mouse or trackpad | Underline, light under the pointer, the list's side pane | None. A press takes its place |
| Going back | The dock's way back, the browser, the edge swipe | The same | Escape, the browser, the way back in the page | The edge swipe on iOS, the back gesture on Android |
| Share | The system's sheet | The system's sheet | The link is copied | The system's sheet |
| Offline | Could not load | Could not load | Could not load | The saved edition |

## 5. For the mobile app

No app code exists. Library facts below were read in the current documentation on 22 December 2026 and tried on no device. Check each one again against the SDK the app starts on.

### 5.1 What each web technique becomes

| On the web | In React Native | What to know |
|---|---|---|
| Glass by `backdrop-filter`: bars, dock, panels | iOS 26 and later: [`expo-glass-effect`](https://docs.expo.dev/versions/latest/sdk/glass-effect/). Older iOS, and Android 12 and later: [`expo-blur`](https://docs.expo.dev/versions/latest/sdk/blur-view/). Otherwise a solid surface | `GlassView` is a plain `View` where the effect is missing, so ask `isGlassEffectAPIAvailable()`. It must not be faded, and neither may its parents: it arrives by moving or growing. On Android, blur needs a `BlurTargetView` around what is behind it |
| Glass panes in the page and in lists | A drawn surface: the subject's gradient, one light edge, one shadow | No live blur inside a list. The web's bent rim is Chromium only and is not carried over |
| View Transitions: a story grows into its record | [Shared element transitions in Reanimated](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview/), one tag for the photograph and one for the headline | [Both views must be mounted when the screen changes](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/limitations/), so the record must draw from what Today already holds. The [Expo Router zoom](https://docs.expo.dev/router/advanced/zoom-transition/) is iOS 18 and later, and alpha: not a base to build on |
| Scroll snap pager (One at a time) | [`react-native-pager-view`](https://docs.expo.dev/versions/latest/sdk/view-pager/), with the lag of photograph and words driven by its scroll position on the UI thread | On iOS the first page must leave the edge swipe free |
| The ruler and the bands (By the hour) | A [pan gesture](https://docs.swmansion.com/react-native-gesture-handler/docs/gestures/use-pan-gesture/) with `activeOffsetX` 7 and `failOffsetY`. One shared value holds the hour | The seven of 14 December have 148 marks. Draw a band's marks as one picture, not as a view for each |
| Sticky bars, and the clock that shrinks | A bar outside the list, moved by the scroll position on the UI thread | Scale and move it. Do not animate its height |
| `dialog` panels | The system's sheet for Menu and You; an alert only for a loss | Focus and the back gesture come with it |
| Hover | Pressed state on the way down, at 0.97 to 0.98 | The side pane of the desktop list is not carried over |
| IntersectionObserver for the end and for read | [`onViewableItemsChanged`](https://shopify.github.io/flash-list/docs/usage) with a time threshold, or the scroll position against a measured block | The rule is the same: half of the block for one second |
| `content-visibility` in the long list | [FlashList](https://shopify.github.io/flash-list/docs/usage), with sticky group heads and `getItemType` | [Version 2 needs the New Architecture](https://shopify.github.io/flash-list/docs/v2-migration). No entering animation on rows |
| CSS springs | Reanimated: `duration` 400 with `dampingRatio` 1 for `--smooth`, and 0.8 for `--flick` | A drag that is let go passes its speed to the spring |
| The room: a small blurred canvas of the photograph | [`expo-image`](https://docs.expo.dev/versions/latest/sdk/image/) with `blurRadius`, or a picture blurred on the server, crossfaded | Work out its colours once, on load. Never animate the strength of a blur |
| `lang` and `dir` | `accessibilityLanguage` and [`writingDirection`](https://reactnative.dev/docs/text-style-props), both iOS only, and `textAlign` | On Android, test how Urdu is laid out and read aloud |
| Live region | `announceForAccessibility`; `accessibilityLiveRegion` on Android ([accessibility](https://reactnative.dev/docs/accessibility)) | The hour is an `adjustable` control with steps up and down |
| Reduced motion and transparency | [`AccessibilityInfo`](https://reactnative.dev/docs/accessibilityinfo). Reduced transparency can be read on iOS only | On Android the reader's own choice of Solid stands in for it |

**Haptics, a proposal** ([`expo-haptics`](https://docs.expo.dev/versions/latest/sdk/haptics/)): one light tick when a page settles, when a line opens and when the hour passes a full hour under a finger. Nothing on scroll, while the day plays, or at the end. A tick never stands alone, because many phones have it off.

### 5.2 The floor phone

The floor is an Android phone of the Rs 12,000 to 15,000 class from 2023. Decision D-43: where that class stutters, **live blur gives way to a blurred picture**.

- **Proposal:** at most two live blurs on screen, the bar at the foot and one more. Everything else is drawn.
- Below Android 12, `expo-blur` has no efficient path, so those phones get solid glass from the start.
- A phone that drops frames in its first scroll changes to the blurred picture and keeps that choice. Direction A does this on the web in `js/smooth.js`; these prototypes do not use it yet.
- Photographs are asked for at the size they are drawn, and decoded before a screen change starts.

### 5.3 Offline

- **Rule:** the app keeps the edition it last loaded, and shows it with "You are offline." and the hour it was **saved**.
- **Proposal:** the seven records and their photographs are saved with it, so "Next" works to the end. "Everything reported today" is saved as a list only. Opening a record that is not saved says so in its own block.
- Links to publishers stay visible. Read marks work as usual, because they never leave the device. **Proposal:** a follow made offline is kept and sent when the connection returns.
- When the connection returns, nothing moves under the reader. The new edition waits for the next opening.

### 5.4 Additions only the app can have

Each of these is a **proposal**.

- Hold a story to see its photograph, count and headline without leaving the day.
- Pull down on Today to look for a newer edition. It answers with "{k} new since you read", or with the hour of the last reading.
- A swipe up from the last line of a record to the next one, with the same rule for the way back.
- A home screen widget with the date, the first headline and "{k} of 7 read".

### 5.5 What must be measured again on a device

| Measure | Why it is open |
|---|---|
| Frame time while the page scrolls, a line opens, the pager moves and the day plays | No valid frame time exists for these pages, on the web either |
| The change from Today to a record, there and back, with a slow photograph | On the web it waits for the picture |
| Text on glass in both themes, over bright photographs, in daylight | Contrast was measured on an earlier state of the web pages only |
| All 13 languages at the largest text size, Urdu above all | Line heights were set for web fonts. The names in the phone bar are 12 px |
| The sideways drag against the page's scroll and the edge swipe | It depends on the hand and on the system |
| VoiceOver and TalkBack on the pager and on the hour | There is no record of either being tried on these pages |
| Memory with seven large photographs, and battery with the room's light | Never measured |

## 6. Open questions, and where the prototypes differ from the specification

**To be decided**

1. **Readings and Ask.** Both are live on the record page now, and none of the three has a place for them. They must be drawn before the chosen composition is built (`notes.md` proposes places).
2. **The wide form starts at 1000 px here and at 1024 in spec 05.** 1000 was decided for this design. Should the specification follow?
3. **Photographs on all seven stories.** Spec 01 as amended for the earlier design gave one to the lead only. Does this design lift that, and what is the limit on their weight?
4. **"You're up to date" after one story of seven.** The rule allows it, and it reads oddly. Should the title wait, or should the count beside it be enough?
5. **Opening in place.** In One sheet and By the hour the first press on a headline opens its line, not the record. Spec 01 makes the headline a link to the record. Which holds?
6. **The hours of an edition.** The rule is 6 am to 6 am. The prototypes run from midnight to midnight, because no public field says when Prism first saw a story. By the hour's axis depends on the answer.

**Contradictions to put right in the build**

| # | The prototype | The specification |
|---|---|---|
| 7 | A story becomes read in three different ways | One rule: its last line is above the middle of the window, or it was opened |
| 8 | Finished: One at a time has no such moment, and By the hour takes it at once | Half of the end block for one second |
| 9 | "Headlines first in" changes the edition's headlines, and English comes before the lead outlet's own language | The edition does not vary by the languages a reader ticks. "Read Prism in" and "Read the news in" are two questions |
| 10 | "Tell me" switches on at once, and each composition keeps it differently | It opens the explanation, then shows the hour and "Change" |
| 11 | Your stories shows only the latest time. One sheet and By the hour tell a reader who does follow stories to follow one, when none of them moved that day | "{k} new since you read" or "Nothing new since {time}", and a link to Following |
| 12 | When the edition fails, "Everything reported today" goes with it. Failures are announced as a status | The list has its own request and still shows. A failure is an alert |
| 13 | All three say "Prism was not reading the news" on any empty day | The true reason |
| 14 | One at a time goes back to the top when the width crosses 1000 px | The reader keeps their place |
| 15 | By the hour's desktop bands are tabs, so the seven are not a list of headings there | An ordered list of articles, each with its heading |
| 16 | Counts say "23 outlets". One outlet reads "1 outlet". The summary has no link to its reports | "{k} of the {N} outlets Prism reads" where a figure leads, "One source so far", and "See the {k} reports" |
| 17 | The way back shows the word "Today" | "Back to Today". The accessible name is already right |
| 18 | Three share texts. By the hour's gives only the date | One text: the number of stories, the lead headline, its outlets and its languages |
