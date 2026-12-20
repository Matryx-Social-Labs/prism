# The story page: purpose, hero and meaning — the brief for T-083 (T-083-a, D-40)

Written 2026-12-20 from the three research files beside this one (findings.md: seven products read 15:08 to 15:22
UTC; patterns.md: Mobbin and 21st.dev, read the same afternoon; data.md: production counts read 15:10 to 15:11 UTC)
and the current design (`docs/design/v3/pages/story.md`, specs 02 and 06, read on dev at 86c61b54). No comp is drawn
here: T-083 draws. Where this brief leans one way it says so; the choice is the advisor's (PLAYBOOK 5.5 step 6).

## What the page is for

**One sentence.** A story page lets a reader see where a story stands now, and read how it got here as the reports
that made each development, in the order they were published, so they can follow it over days.

**What changes from the current design.** The v3 page (story.md) already leads with where the story stands, and its
timeline lists the developments newest first. But a timeline entry prints a headline and a count, and the reports
themselves are one tap away on the development's own page. D-40 asks for the reports to be visible on the line.

**Why it matters, from the research.** On the seven pages read (findings.md), many outlets' reports appear as a
ranked or newest-first list of one cluster, or a timeline appears as one outlet's updates, one day to a page. None of
them put the reports on one line across a story's life. That is the part of the page the reader cannot get from the
pages read, so it is the part that earns the space.

## The hero

What earns the top, at every size:
1. **The story's name**, then its span in one line (days running, developments, outlets, languages) with Follow at the
   end of it. Kept from story.md: it is the reader's first answer to "what is this and how big".
2. **Where it stands now**: `Latest`, its time, its headline and whose headline it is, then **its reports**: the first
   rows of the development that made it (outlet, the outlet's own headline in its script, time first published), or
   "One source so far" with its one report. `Began` stays quiet beside or under it.
3. **For a returning reader who follows it**: "{k} new since you read" with the time of the last read, in words
   (spec 02, spec 06 item 4).

Left out of the hero: a large figure (story.md's ruling stands: the big number means outlets elsewhere, and the
latest development's count is often 1); any machine-written summary of the story (spec 06, "Nothing generated");
a photograph (none in the data for a story).

Evidence. For: data.md shows 72% of the developments with a report on a multi-development story hold one report, so
showing the latest development's reports costs one row in the common case. Shipment and order tracking leads with the
current state as the one loud line (story.md's own references, Shopee and Klarna). Against: a development with many
reports (p99 13, largest 177) would push the line off the first screen at 390 unless the hero shows a few and
counts the rest.

## Meaning before metaphor (PLAYBOOK 5.5 step 3)

What carries each thing the page shows. The carriers are the ones DESIGN.md (v3) already gives each meaning; this
table applies them to the reports on the line. Nothing here is drawn as a diagram, and no prism imagery carries
anything (the founder's rulings of 2026-12-10).

| Thing shown | Carried by | Not by |
|---|---|---|
| A story over days | the line itself: the order of the entries, a day heading where the day changes, a time on each entry | a drawn arc, a chart of activity, a gradient or a beam |
| How big the story is | the span line's counts in words, at the line's own size (days, developments, outlets, languages) | a large figure (the large figure means outlets, everywhere) |
| A development | its headline in the record's serif and whose headline it is | a card, a box or a photograph |
| A report | a row: the outlet in the text voice, the outlet's own headline in its script and the record's serif, the time it was published in mono, a link out | the outlet's logo or colour |
| Who reported first | the order of the reports (published order, binding) and their times | a badge or a "first" ribbon |
| How many reported it | the count sentence on the entry ("Reported by {k} outlets in {l} languages"), and "All {k} reports" where the list is cut | a bar, dots or the entry's height |
| One source so far | the words, with the ring node on the line | colour |
| Languages | each headline in its own script; the reader's languages first; the others counted in words | flags, or a translation forced into the line |
| A quote | its exact words in the record's serif, the speaker in ink, at its development | a pull-quote graphic or quotation-mark art |
| New since you read | the word `New` on each unseen development and the divider with its day and time, in words | a dot, a tint or a hue alone |
| Quiet, provisional, corrected | state lines in words (DESIGN.md, Numbers, coverage and state) | hue alone |
| A lens reading | the lens's hue and shape, only where it reads (story.md, ruling 2) | anything on the line under the Reader |

## The seven things a reader must be able to do (T-083's order)

### 1. See where the story stands now, and when and how it began
- **Current design:** Where it stands, `Latest` loud and `Began` quiet; Follow on the span line (story.md).
- **For it:** of the pages read, only Ground News names when the story first broke and by which outlet, and when the
  page was updated; none sets where the story stands now beside how it began (findings.md). The order-tracking
  references lead with the current state (story.md). Spec 06 puts both in the header.
- **Against / open:** `Latest` prints a headline and a count, not its reports. 97% of served stories are quiet 7 days
  or more (data.md; the figure is high partly because nothing newer than 2026-12-15 was in the data, but even in
  the last 30 days only 36% of stories moved), so the quiet form ("Nothing new in {d} days", `Last development`) is what a reader from search
  sees most; it must be designed as the main case, not an edge.

### 2. Read the developments in time order, each with the reports that made it
- **Current design:** the timeline lists developments newest first, each a headline, whose headline it is, and a
  count sentence; the reports are on the development's own page.
- **For a change:** D-40. Two products list many outlets' reports with their own headlines, times and links
  (findings.md: Google News, Ground News), so a reader knows the row: outlet, own headline, time, link out. The
  "entry opens in place" references (patterns.md row 2) show a parent line with its children indented under it while
  the rail runs on, and the closed entry carrying its count.
- **Order of the reports inside a development (binding, T-083 §D-40 item 2):** in the order they were published,
  so the reader sees who reported first and how it spread; the developments on the line stay newest first (spec 02).
  Of the products read, most show newest first, a ranked order or no stated order (findings.md). It matters for the
  28% of developments with two or more reports (data.md). The data supports it: 267 of 339,225 reports have no
  publication time, and in 942 of 44,622 developments (2.1%) the first two reports share the same minute, so a tie
  and an undated first report each need a designed form. Open for the comps: whether the order is said in words.
- **Against:** a line of 6,149 developments with every report printed is unreadable; the line must show a few
  reports per development and count the rest (open choice B).

### 3. See what is new since they last read
- **Current design:** spec 02 defines it (the word `New` on each unseen development, a divider at the last read with
  its time, the count in the header) for a reader who follows the story and agreed to be remembered. story.md does
  not draw it.
- **For:** the patterns say it in words, with the count anchored to the last read (patterns.md row 5); the chat
  products' last-read divider is already collected (`layouts/long-story.md`).
- **Against / open:** no product read showed any "new since" marker, and none could be tested on a second visit
  (findings.md, Not read). The signed-out form is open: spec 02 shows nothing on a story that is not followed. A
  signed-out reader can follow on the device ("Following on this device", spec 02) and is then asked whether to have
  what they read remembered; with `Remember` the signed-out form is the same marker kept on the device, with `Don't
  remember` there is none, and a reader who has not followed sees none. Changing that rule would change spec 02,
  and is not proposed here.

### 4. Follow the story from the top, and know what following sends
- **Current design:** Follow ends the span line (story.md); what opens says alerts are for a development reported by
  2 or more outlets (spec 02).
- **For:** on the pages read, following a story signed out was not offered (findings.md, column 3); where it exists
  it needs an account or the app, or follows a topic or a publisher. Keeping Follow at the name, and the alert rule
  in words, is supported.
- **Data:** 72% of the developments with a report on a multi-development story have one report (data.md), so a follower will hear only
  about the developments that reach two outlets. The words on Follow should not promise more than that.

### 5. Find what was said
- **Current design:** quotes are on the development's own page ("The exact words", record.md), not on the story page.
- **For a change:** T-083 asks for a quote at the development it belongs to, in its exact words, with its speaker.
- **Not measured here:** how many developments carry a quote (the count passed the 5 s limit, data.md). T-083 should
  count it, with a longer limit or from a smaller sample, before deciding how often a
  quote appears on the line (a quote on every entry would crowd it; on none, the reader must open each development).

### 6. Move through a long story
- **Current design:** the three newest entries stand without a date, the rest of the three most recent days sit
  under day headings, and "Older developments" loads the rest (story.md; pages of 30, T-007). There is no jump by date.
- **Data:** most stories are short (all served stories: median 1 development on 1 day; the stories with a timeline:
  median 2 developments over 5 days, 90% hold 6 or fewer), but 65 hold 100 or more, the largest 6,149 over 87 days, and the busiest day of any story held 425 (data.md; whether the
  largest are one story or a topic grouped as one was not checked). One page of 30 shows the whole of more than
  99% of all served stories (p99 is 7), and of between 90% and 99% of the stories with a timeline (p90 6, p99 44;
  the exact share over 30 was not counted).
- **For a jump:** the patterns that jump and keep the neighbours in view are the chat products'; every other date
  picker filters (patterns.md row 4). The sticky day or month label as both position and jump (patterns.md row 4) and
  named ways back after a jump (row 6) fit.
- **Against:** a jump on a two-entry story is a control with nothing to do; it should appear only when the story
  needs it (open choice E).
- **Where a reader lands from an alert or a shared link:** spec 02 opens an alert at the top, newest first; a shared
  link to one development should open the story at that development with the way to the latest named (patterns.md
  row 6). Open for the advisor.

### 7. Keep their languages
- **Current design:** the span line counts the languages; the timeline does not order reports by the reader's
  languages.
- **For:** on the pages read, languages are separate editions (Inshorts, Dailyhunt), one edition per view (Google
  News), English only (Particle, Perplexity, the live blog), or listed with a machine-translated headline (Ground
  News) (findings.md). The reader's languages first and the rest counted and one tap away matches PRODUCT.md (a
  language the reader did not choose is not shown). Where a report's headline is not in the reader's language,
  PRODUCT.md's plan applies (translated and labelled, the original one tap away); T-083 §D-40 forbids only forcing an
  unchosen language into the line.
- **Data:** a development holds 1 language at the median and 2 at p90; a story with a timeline holds 2 (median) to 4
  (p90), and the largest 12 to 13 (data.md). So the rule costs nothing in the common case and decides the large
  stories.

## Open choices for the advisor

A. **Where a development's reports open: in place, beside, or both by size.** In place keeps the reader on the line
   and needs no width (patterns.md row 2). Beside, from 1024, keeps the line's scroll while the pane changes
   (patterns.md row 3); story.md turned a detail pane down because at rest it repeats `Latest`. The lean: in place
   under 1024; from 1024 beside, with the pane holding `Latest`'s development at rest so it repeats nothing that the
   line does not already open. The advisor weighs whether two behaviours by width cost the reader more than they give.

B. **How many reports before "All {k} reports".** On a multi-development story a development holds 1 report at the
   median, 3 at p90, 13 at p99, 177 at most (data.md). Showing up to 3 shows every report of 90% of developments in
   full; the rest show 3 and a counted way to all. Which 3: the first published (D-40's "who reported first") or the
   first in the reader's languages (thing 7), when these differ.

C. **One development with 177 reports beside one with 1.** The line must keep the same rhythm: the closed or
   cut-off entry is the same height whatever it holds, and the count, not the height, says the size. The busiest
   single development in the data has 177 reports from 36 outlets in 13 languages.

D. **The first screen at 390.** Today: the name, the span, Follow and `Latest`'s headline (story.md). With D-40: the
   same plus `Latest`'s first report row(s). Whether `Began` and the first line entry still reach the first screen at
   390 and 320, with a long Indic headline, is for the comps to measure.

E. **When the jump by date appears.** Only when the story is longer than one page (30 developments) or spans more
   than a month; under that, the day headings are enough. The data bounds it but does not count it: under about 2% of all
   served stories, and up to about 15% of the stories with a timeline (each condition was measured alone; T-083
   counts the union). Which stories readers follow was not measured.

F. **Signed-out "new since".** Keep spec 02 (only for a followed story, kept on the device when signed out), or a
   lighter form for a reader who has not followed. The second changes spec 02 and is the founder's call.

## Not in this brief
The states T-083 lists (one source so far; provisional; quiet 7 days or more; one language only; a report corrected
or withdrawn; loading older entries; offline; absorbed into another story) and every size class are T-083's to
design. What this brief adds to them: quiet is the common state of the archive (97%), and one report is the common
development (72%), so both are main cases, not edge states; a served story with no report attached (26 in the
data) and a tie or an undated first report inside a development need a form too.
