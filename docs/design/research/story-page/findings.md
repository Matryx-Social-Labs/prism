# What a signed-out reader gets on a story page elsewhere (T-083-a, D-40)

Seven products, one story or topic page each, read on 2026-12-20 between 15:08 and 15:22 UTC, signed out, as a
single fresh visit, at phone width (390) and desktop width (1440). Text was read with a plain headless fetch; layout
with a headless browser (Perplexity's text too, as the plain fetch returned only a cookie notice; Ground News as
text only, see Not read). Nothing was signed into, no form was sent, no paywall was crossed. The descriptions are ours;
no screenshot or text from these pages is in this repository (the raw notes and images stay on the programme's
machine, `~/prism-program/design-refs/story-page/products.md`).

Where possible the same running Indian story was read everywhere: a mine explosion in West Bengal on
2026-12-13, with rescue and its consequences still reported a week later. Two products had no page for it that we
could reach in a few loads, so another running story was read there (marked below).

**Why these seven.** The founder named Particle. Google News is widely used by Indian readers, and its
one-story page is the nearest thing to a story page in it. Ground News is a product built around
showing every outlet's report on one story, and it reads Indian and non-English outlets. Inshorts and Dailyhunt are
the large Indian news apps, English and Hindi, and fourteen Indian languages. A live blog from The Hindu is a big
Indian outlet's own form for a running story, and a timeline by design. Perplexity's news page is where a reader
comparing machine-written story summaries would look.

**How to read the table.** Every "no" means "not on the page read, signed out, on that day". It is not a statement
about the product's app, its signed-in features or its other pages.

## The table

| Product | Read (UTC) and page | 1. A timeline | 2. The reports on it, and their order | 3. Follow it | 4. New since the last visit | 5. A long story | 6. Languages |
|---|---|---|---|---|---|---|---|
| Particle | 15:08 to 15:10 · story page (a cluster of articles) on a running US and Iran story, plus one topic page | partly: none on the story page; the topic page lists the topic's story clusters newest first, and it is compiled by a person | yes: outlet, its own headline, a relative age, a link out; order not stated (a small story ran oldest first) | no: the web page points to the app | no | a few on the page, the rest in a drawer | English only on the pages read |
| Google News | 15:11 to 15:13 · its one-story page, India English edition | partly: no timeline; a sort by date | yes: outlet, own headline, relative age, link out; ranked by relevance by default, newest first when sorted by date | no, signed out | no | cut off: about 50 rows a view; sorted by date, the list reached only about three hours back on a week-old story | one language per edition |
| Ground News | 15:12 to 15:16 · story page (text only) | partly: the first outlet and its date are named, and related story pages are dated; the running story was split over at least four separate story pages | yes: outlet, own headline, relative age, link out; newest first; can be filtered by the outlets' political lean | no: signing up is needed, and it follows topics, not the story | no: only when the page itself was updated | a control loads more rows (what it loads was not read; see "Not read") | other-language reports are listed with a machine-translated headline |
| Inshorts | 15:16 · a single short news card | no | no: one source per card | no on the web | no | a deck of cards; unrelated items below | separate English and Hindi editions; no link between them |
| The Hindu | 15:17 to 15:18 · live blog, one day of the same story | yes, within one day: timestamped entries, newest first | no: the outlet's own updates, not other outlets' reports | no | no | one page per day; no index of the days on the page read | English, one outlet |
| Dailyhunt | 15:19 · a single article page, on a running Bangladesh story | no | no: one publisher's article | the publisher, not the story | no | not applicable | separate editions for each language; no link between them |
| Perplexity | 15:20 to 15:22 · machine-written story page | no | partly: outlet, own headline, a link; no time on any source; order not stated | no | no | the list of sources scrolls | English only on the page read |

## Not read

- Any app. Particle, Inshorts and Dailyhunt send the web reader to their apps for following and personalising; what
  the apps show was not read.
- Anything signed in or paid: follows, "for you", saved items, premium panels.
- "New since the last visit" could not be truly tested: each read was a single fresh visit with no cookies, so a
  marker that appears only on a second visit would not have been seen.
- Ground News did not serve the headless browser; only its plain-fetch text is used here, so there is no layout read
  of it and what its "more" control loads was not read.
- The Hindu's earlier daily blogs; Google News in an Indian-language edition; Particle on an Indian story (none was
  reachable).
- Apple News, SmartNews and Semafor were not attempted.

## On the founder's claim

The claim tested: no platform gives a story as its reports along a timeline that a reader can follow. On the seven
pages read, signed out, on 2026-12-20:

- **Holds on what was read:** no page put one story's reports from many outlets on one line in time, across the
  story's whole life, that a signed-out reader could follow. No page showed what was new since a reader's last visit.
- **Holds in part:** each piece exists somewhere. Google News and Ground News list many outlets' reports, each with
  its own headline, time and link, and both can put them newest first; but on the pages read the time-ordered list
  stopped hours back on a week-old story (Google News), or the running story was spread over separate pages with
  nothing joining them (Ground News). Particle's topic page orders a topic's story clusters over weeks, but it is
  compiled by a person and lists clusters, not reports. The Hindu's live blog is a real timeline, but of one outlet's
  updates, one day to a page. Following, where it exists, needs an account or the app.
- **Does not hold as a difference on languages:** Ground News does list reports in other languages, with translated
  headlines. Inshorts and Dailyhunt keep languages in separate editions.
- **Not shown either way:** apps, signed-in features, a second visit, and the products not read.

Whether any of this may be said in public or marketing copy is a legal question and is not decided here; it went to
the orchestrator for Jira on 2026-12-20.
