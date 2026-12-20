# Patterns that solve the story page's problem elsewhere (T-083-a, D-40)

The problem a story page shares with other products: many dated items, from many sources, that one person follows
over time. Read on Mobbin on 2026-12-20 (15 new searches: 13 for screens, 2 for flows, iPhone and web, deep mode),
after the references already collected for the story page (`layouts/long-story.md`, `components/timeline.md`,
`story-timeline.md` in the programme's design references), which were not searched again. 21st.dev was searched the
same day by generic words (9 searches, search only, no code copied).

Every reference below is described in our own words. The screens, their links and their images stay on the
programme's machine (`~/prism-program/design-refs/story-page/patterns-refs.md`, `images/story-page/`, and the Mobbin
collections "News redesign · story page · mobile" and "· desktop"); none is in this repository. Counts: 19 iPhone
references from 18 products (one screen serves two rows) and 22 web references from 21 products (Notion's mail app
and its documents counted as one); at least three a row on each platform, from at
least two products. Where Mobbin had nothing, the source is said to be memory.

Rules applied to every "does not fit": a state is never carried by hue alone; times are provenance and a record
prints its date; no avatar, emoji or brand colour; counts are counted; nothing hides part of a story without saying
so; no drawn beams or rays (the founder's ruling of 2026-12-10).

## 1. The line itself

**References.** iPhone: Shop and Bolt Food (parcel and order tracking), Squarespace (an activity log). Web: WRITER and
Canva (version histories), Basecamp (a team's activity).

**What it teaches.**
- Two type levels per entry: a small stamp line (when, from where) and the event in a stronger face. The eye reads
  events and drops to the stamp when it needs it.
- Time in a gutter at the left of a thin rail, and a day heading only where the day changes.
- An entry whose state differs (the open step of a delivery) differs by shape, not only by colour.
- The window in force is named at the top of the list ("the last 30 days"), so the reader knows the list is a
  window and not everything.
- A quiet day can be stated instead of skipped, so "nothing happened" is told apart from "missing".
- Relative time only while it is near (minutes); an exact time and date after that.
- The list says where it ends.

**What does not fit a news story.**
- A parcel has about ten events and a story can have thousands (data.md: 6,149 in the largest), so "the whole line
  in one sheet" cannot hold; it needs paging and a jump (row 4).
- Oldest first, as delivery tracking does: a returning reader wants the newest first (spec 02).
- Ticks and completion marks: a story is not finished, and a development is not a step.
- Listing every empty day of a months-long story: a run of quiet days collapses to one line that says so.

## 2. An entry that opens to its items in place

**References.** iPhone: Fiverr (an order's history), LinkedIn (a dated history), Grab (activity split into ongoing and past).
Web: ClickUp (a grouped team feed), Superhuman (version groups), Literal (a collapsed group with "show all"),
Workable (a child entry indented under its parent).

**What it teaches.**
- One entry opens under its own title, indented, while the rail runs on past it and the neighbours stay closed: the
  reader does not leave the line.
- The closed entry carries the size of what it holds, so the reader knows before opening whether it is one item or
  forty.
- A group shows its first item or few, then a counted way to all of them.
- Recent groups open by default and older ones fold under rows that open in place (folding by month is our extension;
  the reference folds ongoing and past).

**What does not fit a news story.**
- A chevron alone, with no count: Prism prints the number of reports on the closed entry.
- Opening every item of a large group at once: a development can hold 177 reports (data.md), so the open entry shows
  a few and "All {k} reports".
- Avatars, type icons and a card border around each group: a hairline and the indent are enough.
- Which report shows first is set by T-083's D-40 section: a development's reports in the order they were published,
  so the reader sees who reported first. Of the products read, most show the newest first or a ranked order
  (findings.md); one small Particle story ran oldest first.

## 3. A pane beside the line (from 1024)

**References.** iPhone (as the phone form of the same idea): talabat and Keeta (a tall sheet over a list that leaves
the list's edge in view), Revolut Business (a sheet whose header states what it holds). Web: Notion Mail and Zillow
(a list at left, the chosen item at right), Airwallex (a side panel holding its own dated steps), Notion's version
history flow (a narrow dated column beside a wide reading pane). A tablet split view is not on Mobbin (its iOS set
is iPhone only); from memory: the system mail app on a tablet keeps the list and the message side by side in
landscape and pushes the message to the full screen in portrait.

**What it teaches.**
- From desktop width the line is a narrow column and the chosen entry opens in a wide pane; the column keeps its
  scroll position while the pane changes, so the reader never loses their place on the line.
- The chosen entry is marked by more than a tint (a bar, a weight).
- On a phone the same content is a sheet that leaves the line's edge in view, closed from the top.
- The pane can hold the entry's own small timeline (its reports from first to latest).

**What does not fit a news story.**
- Tabs inside the pane: one development needs one view.
- The line on the right of the pane: the line stays at the start edge, in reading order (and mirrors right to left).
- An empty pane at rest. The current v3 page turned the detail pane down because at rest it repeats `Latest`; the
  choice of what the pane holds before anything is chosen is open (brief.md, open choices).

## 4. The jump by date

**References.** iPhone: WhatsApp (go to a date in a conversation), The New Yorker (a year and month wheel limited to
what exists), Tonal (a sticky month header that names where the reader is), Tesla (stepping month by month). Web:
Slack (the sticky day label is the jump control), Bonsai and Zapier (named ranges above a calendar), Laravel Cloud
(read from a starting date). Not on Mobbin, from memory: the photo libraries' edge scrubber, which shows the month
while it is dragged.

**What it teaches.**
- The sticky day or month label is both the reader's position and the way to jump.
- Two tiers: coarse (by month) and fine (a day).
- Only the months that hold something are offered.
- A jump acts when chosen, without an Apply step.

**What does not fit a news story.**
- Almost every date picker outside chat FILTERS the list to the chosen range. Only the chat products jump and keep
  the items around the date in view. A story needs the jump: the reader keeps the context before and after.
- A calendar that offers empty days.
- An edge scrubber on a story of 2 developments (the median, data.md): the jump appears only when the line is long
  enough to need it, and that threshold is a choice for the advisor.

## 5. The "new since" marker

**References.** iPhone: an unnamed app on Mobbin with "new" and "seen" headings, Mindtrip (a count of updates under
the title), BFF (a count of new items with the time of the last visit). Web: komoot (a new and an earlier heading),
Digg (a count beside the heading), Meetup (a dot at the end of the row). Reused from earlier: the chat products'
last-read divider (`layouts/long-story.md`).

**What it teaches.**
- Say it in words: a heading over the new entries, or a divider at the last-read point that says when the reader
  last read.
- Anchor the count to the last visit ("{k} new since {time}"), so the number means something.
- A dot is at most a second mark beside the words.

**What does not fit a news story.**
- A dot or a tinted row as the only cue (colour and size only).
- A "mark all as read" control: on a story the read mark moves by reading (spec 02: when the divider scrolls into
  view or the reader leaves the page).
- Wrong plurals ("1 new messages"): Prism counts and inflects.
- A signed-out form: none of the products read shows "new since" to a signed-out reader. Spec 02 keeps read marks
  only for a reader who follows the story and agreed to be remembered; the signed-out form is a design question
  (brief.md).

## 6. Restoring the reader's place

**References.** iPhone: BFF (a "back to latest" pill when scrolled away), Discord (after a jump, a bar back to where
the reader was), LinkedIn (a pill that takes the reader to the first unseen item), Disney+ (on return, a named choice
between continuing and starting from the latest). Web: Coursera and Uxcel (a return line that names where the reader
was), Tines (a quiet bar while an older period is shown, with a way back to the latest), Chatbase (the way back
appears only when the reader is away from the latest). No iPhone flow on Mobbin shows returning to a thread and
landing on the first unread item: the flow search returned only "mark as unread".

**What it teaches.**
- Never move the reader silently: offer named ways back (the latest; where you were; the first new item).
- The way back appears only when the reader is away from it.
- Name the place in the return line: the date and the development's headline.

**What does not fit a news story.**
- A progress bar: a running story has no end to measure against.
- Auto-scrolling to the divider on arrival: spec 02 opens a notification at the top, newest first, so the unseen
  developments are already the first rows.

## 21st.dev (searched the same day; nothing copied)

Plenty of timeline parts, nearly all short marketing blocks of four to six entries. None shows a list of hundreds of
entries, a sticky day header over a long list, or a working jump to a date; master and detail is almost absent. The
most installed timeline is a scroll-filled gradient beam, which the no-beams ruling excludes. Structural parts worth
studying on a later day, when a code copy is left on the free plan: a timeline with day headings, a count per day
and a row that opens in place; a family of list dividers (a day heading, a last-read line, a count of new items). The long-list behaviour (paging, sticky day, jump) is ours to design. The ledger and the search notes are on
the programme's machine (`design-refs/21st-usage.md`, `design-refs/story-page/21st.md`).
