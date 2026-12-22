# Product

<!-- impeccable:product-schema 1 -->

Tagline: **Follow the story, not the headlines.** (D-15). It is the only tagline.

Decision ids: D1, D2, D3, D5 and D-a to D-h are the founder's 2026-09 decisions recorded here; D-01 and up are the
programme's, in `~/prism-program/DECISIONS.md`. Where a programme decision changed an older one, the current
position is stated with its id. This file says what is built and what is planned in separate places; a plan is
never a fact about the product.

## Platform

**Built:** the web, at readPrism.news: the Next.js app in [`web/`](web/) and the API in [`api/`](api/). The
rules the web and a future app must print identically live in [`packages/core`](packages/core/), and the typed
API client in [`packages/api-client`](packages/api-client/).

**Planned:** an Android app first, then iOS from the same Expo codebase (D-05; `~/prism-program/PLAN.md` §6). No
app code exists yet. The go for the app is the founder's, given after the Wave 2 soft launch is read (D-19, open).
No date is set.

## Users

- **The general Indian reader**, on a phone, signed out, often arriving from a shared link or a search result.
  They want to know what happened and whether more than one outlet says so. Many read an Indian language as
  well as, or instead of, English, and should not be shown a language they did not choose. They lead the first
  screen (D1).
- **Professionals whose work depends on the news.** They read
  the same stories and pay for a reading of them made for their work. They are not a separate front door.
- **Internal:** the founders, who check the pipeline's facts on the live site and run [`/admin`](web/src/app/admin/);
  invited labellers, who label the sets the quality gates are measured on, in [`/label`](web/src/app/label/).

## Purpose

Tell an Indian reader, in their own language and in under two minutes, what happened today and how a story they
care about got here, with a count of who reported it and the exact words that were said (PLAN §2.2). The
first goal Prism can win: the best place to follow a developing Indian story across languages.

An aggregator groups today's articles about a topic. Prism keeps each story's reports, each dated by when its
outlet published it, across the languages it reads, so a reader can follow the story over days. Built: a story's
developments, newest first, each opening to its reports. Planned: the reports shown on the story's own timeline
(D-40, T-083) and what is new since the reader last read (spec 02).

**The reader loop** (PLAN §2.3), with what exists today:

| Step | What the reader gets | Today |
|---|---|---|
| Trigger | One notification a day at the reader's time, never written by a model; an alert when a followed story gains a development reported by 2 or more outlets | Planned (T-053). The follows API exists (T-035); a weekly email is built and off by default (`prism_digest_enabled` in [`common/config.py`](common/config.py)) |
| Open | Today's edition: 5 to 7 stories, the most-reported first | Planned (D-02; T-038, T-051). `/feed` is still the full list, most-reported first |
| Value in 30 seconds | What happened (an outlet's own headline), how many outlets in how many languages, one quote in its exact words with its speaker | Built on a story's own page: the headline, the count and its quotes |
| Finish | `You're up to date.`, then the reader's followed stories and whether they moved | Planned |
| Depth, one tap | The story that runs for days: developments by day, who reported it, who said what, every report, Ask, readings | Built, except "what is new since you last read" |
| Return | Tomorrow's notification; follow alerts capped at 3 a day, never for one-source stories | Planned |
| Spread | A share card with what happened and the count, in the sharer's language | Share images are built for pages and quotes; the sharer's language is planned (D-01) |

The measure is Weekly Informed Readers: readers who finish the edition or a followed story's update on 3 or more
days in a week (D-04). It is not measured yet.

**What Prism writes, today:** a headline and a summary for a happening, each labelled as Prism's (`Headline by
Prism · from {n} reports`, [`packages/core/src/headline.ts`](packages/core/src/headline.ts); `Written by software
from …` over the summary). Share images carry that headline and the count ([`web/src/lib/cards.tsx`](web/src/lib/cards.tsx)).

**Planned:** Prism writes only for a happening with 3 reports from 2 independent origins (D-06), and each clause is
supported by a cited excerpt (the fact ledger and the synthesis gate, T-017, T-018). The labelled Prism headline
stays for a happening with 2 or more origins once it passes the claim check; a one-origin happening shows the
outlet's own headline, translated and labelled when it is not in the reader's language. Notifications and share
images carry that same headline plus counts and no other generated text (D-18). Translations are labelled, with
the original one tap away.

**Not building:** an engagement-ranked endless feed, comments, video, outlet bias or tone ratings, model-written
articles, a chatbot home screen, a breaking-news race, iOS before Android.

## Capabilities

### Built

- **Reading the news.** Prism reads Indian outlets in 13 languages ([`common/languages.py`](common/languages.py)).
  The outlets are rows in the `sources` table ([`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md)); the live list is
  the `/sources` page. Point-in-time figures (feeds, stories, shares) are read there or in `/admin`, never copied
  into this file. The interface is in English; onboarding offers the launch languages (`LAUNCH_LANGUAGES` in
  [`common/languages.py`](common/languages.py)).
- **One page per happening.** Reports of one happening from many outlets are grouped; the page counts the outlets
  and languages, lists every report, and shows quotes verbatim or not at all. Reported speech in an
  Indian-language report is labelled as reported, never set as a quote. Prism's own headline and summary are
  labelled as written by software.
- **Stories that run for days.** A judge places each happening in a persistent story
  ([`docs/STORIES.md`](docs/STORIES.md)). The list is the Stories destination (`/trending`). A story grouped before
  the judge has no anchor and keeps the provisional status ([`common/stories.py`](common/stories.py)); the page
  says `Provisional grouping` ([`web/src/components/StatusPill.tsx`](web/src/components/StatusPill.tsx)).
- **Readings for work.** The set of readings is whatever `GET /api/v1/lenses` serves; never hard-code it. The
  general reading is free; the others are metered without and with an account, and every reading is open on Plus
  ([`common/quota.py`](common/quota.py)).
- **Ask.** Questions about one story, answered from its reports with citations, or the answer says it cannot.
  Metered in [`common/quota.py`](common/quota.py).
- **Finding things.** Search; subject pages for the groups in
  [`packages/core/src/sectors.ts`](packages/core/src/sectors.ts) (D3: "Other" is never a heading); state pages;
  person, organisation and place pages; a day-by-day archive. Tickers are shown only when a listed security
  carries them; the code stores no prices.
- **Follows on the server**, for an account or a signed-out browser ([`api/routes/me.py`](api/routes/me.py)). The
  follow-a-story screens are not built. The older Watchlist and Pulse pages still run; they are no longer
  destinations in the design ([`docs/design/specs/05-navigation.md`](docs/design/specs/05-navigation.md)).
- **Corrections.** Every replaced headline and summary is kept. A founder records a correction with
  [`tools/correct_record.py`](tools/correct_record.py) (the outlet corrected its report, or Prism corrected its own
  error); the page says so and `/corrections` lists them all. New reporting is not a correction.
- **Plus and billing.** Built and run in test mode; checkout stays hidden until live payment keys exist (D-g).
  Plans and prices are in [`common/billing.py`](common/billing.py).
- **Off by default:** posts from an allowlist of official accounts on X, and podcast clips. Each is behind a
  setting in [`common/config.py`](common/config.py). They never count as outlets.

### Planned (decided, not built)

- Today's edition with an end, the full list below it (D-02; T-038, T-051).
- Follow a story, the daily notification and follow alerts (T-050, T-053).
- A Hindi interface and edition first, under `/hi/`, labelled as translation, counts in Latin digits (D-01; T-054).
- Counts of independent origins, so a wire story reads `{Wire}, carried by {c} outlets` (D-22; T-014).
- The synthesis gate and the fact ledger (D-06; T-017, T-018).
- The Android app, then iOS (D-05, D-19).
- A monthly grounding error rate beside `/corrections` (D-04); an audio edition once the edition has data (D-03).

### Removed

The earlier story partition and its branch tree are deleted (T-004). The model-written "Perspectives" cards and
the tone label are not shown (D-a, D-07).

## Decisions that still bind

- **D1** The general reader leads the first screen; professional depth is one tap away.
- **D2** One front page everyone can check. Changed by D-02: the edition is the same stories in every language, so
  it holds per story, not per sentence. Nobody is forced through onboarding to read.
- **D3** Six subject groups in the navigation (see Capabilities). A reading is a way of reading, not a subject.
- **D5** `/` is the landing for a first visitor and sends a returning reader to `/feed`; `/about` is the landing's
  permanent address. Changed by D-02: once the edition ships, `/feed` opens on the edition, not always the full
  list.
- The most-reported stories lead; a one-source story never leads.
- **D-b** Every plan renews until the reader cancels, at the price they joined at.
- **D-c** India compliance is decided on [`docs/COMPLIANCE-INDIA.md`](docs/COMPLIANCE-INDIA.md).
- **D-d and D-f** (translation held, interface translation deferred) are lifted by D-01 for Hindi first (T-054).
- **D-e** More Indian news first, in the languages with the largest audiences.
- **D-g** Prices include GST and show its breakup; checkout waits for live keys.
- **D-h** The Grievance Officer is published on `/grievance` and in the footer.

## Brand

- **Name and wordmark.** The name in running text is Prism. The wordmark is the address, readPrism.news. Never
  "Prism" alone or "Prism.news" as the lockup; prism.news is not ours (D-25).
- **Look, type, colour and motion** are not restated here. The look is being redesigned completely (D-42):
  [`DESIGN.md`](DESIGN.md) and [`docs/design/v3/`](docs/design/v3/) describe v3, which never went live and no longer
  guides new work, and the live site keeps v2 ([`docs/archive/DESIGN-v2.md`](docs/archive/DESIGN-v2.md) and
  [`design/tokens.json`](design/tokens.json)) until the new system ships.
- **Positioning:** the exact words or nothing. A quote is shown only if its words are found in the report; a count
  is a count. Never "AI-powered" or "unbiased"; never a rating of an outlet or its tone. The evidence is never
  the paid feature: reports, quotes, counts and corrections stay free; Plus sells depth and allowance.
- **Voice:** plain, direct, factual. No marketing copy on reading surfaces. Generic copy never lists the readings,
  because the set grows.
- **Never invented:** no testimonials, customer names, user counts, market prices, benchmark claims or press. No
  sample numbers or examples ship.
- **Mobile is the product;** the desktop is the same product with room for evidence beside it.

## Accessibility

WCAG AA contrast; every animation has a reduced-motion form; touch targets at the size `DESIGN.md` sets; state is said in
words, never by colour alone; each of the 13 languages renders in its own script's face, Urdu right to left. The
values are in [`DESIGN.md`](DESIGN.md).

## Words

The reader's words. Specs and screens cite a row by its id (`PRODUCT.md V-07`). Where a spec in
[`docs/design/specs/`](docs/design/specs/) or [`DESIGN.md`](DESIGN.md) already gives a string, that string is
what ships and the row repeats it.

**Rules every row keeps.** Counts are printed as numbers, as `{k} of {n}` below 30, and every count carries its
noun with its singular (`1 outlet`). A quote is verbatim or absent. Whatever Prism writes is labelled as Prism's,
and no word presents it as checked fact; the check against the reports comes with T-017 and T-018. Examples use slots (`{k}`, `{n}`, `{l}`, `{d}`),
never sample figures. Words are plain, concrete nouns with no idiom or metaphor, so they survive translation into
Indian languages.

**Where an internal word may stay:** P = the professional surfaces: inside a professional reading, `/admin`,
`/label`, the API, code and docs. Everywhere else is a reader surface.

**Decisions made in T-046 (2026-12-12),** for the founder to confirm or overrule: V-04 and V-05 (one noun), V-16,
V-29, V-30, V-31.

| Id | Internal word | What the reader sees | Internal word may stay |
|---|---|---|---|
| V-01 | article; source (an article) | **report**: one article by one outlet | P |
| V-02 | masthead; publisher; source (a publisher) | **outlet** | P |
| V-03 | source, in any sense | Only inside `One source so far` | P |
| V-04 | record; event; happening; thread; running story (anything a reader opens or follows) | **story**, whatever its age: a day old or weeks running. Today counts its items as `{n} stories` (spec 01); the Stories destination's sub-heading is `Stories that run for days`. *Decided in T-046, 2026-12-12* (orchestrator, applying the audit's one word, `docs/design/v3/00-audit.md` §7). This answers DESIGN.md's open item on the edition's noun; DESIGN.md is not edited here | P |
| V-05 | record; event; happening, shown with the story it belongs to | **development**, never "story". **The rule:** wherever a screen names the story an item belongs to, that item is a development: the timeline (`{n} developments`, spec 06), notifications and alerts about a followed story, a story's own page. Where no parent story is named, the item is a story (V-04). On a Today item the parent is named by `Part of` and the story's name (spec 01 item 5) and no noun names the item, so spec 01's order (headline, whose headline, the count, one quote, the story it belongs to) reads one way. *Decided in T-046, 2026-12-12* | P |
| V-06 | record (as a name: the record, Today's record, Records) | "Today", `{date}`, "Results". The footer group now titled "The record" becomes `About Prism` | P |
| V-07 | coverage; coverage bar; coverage group | `Who reported it`. There is no bar | P |
| V-08 | monitored outlets; denominator | Where a figure leads: `{k} of the {N} outlets Prism reads`, the languages on their own line. Where none leads: `Reported by {k} outlets in {l} languages`. Next to a report count: `{r} reports from {k} outlets` | P |
| V-09 | single source; not yet corroborated; k = 1 | `One source so far`. A story's header at one outlet prints `1 outlet`, `1 language` and `One source so far` (spec 06, One outlet in total). A row, the hero count, the Latest block and a timeline entry print `One source so far` alone, with no "1" or "outlet" (DESIGN.md Numbers) | P |
| V-10 | wire | `{Wire}, carried by {c} outlets` (from T-014) | P |
| V-11 | language codes (EN·HI·OR) | `{l} languages`; on a story's page, each language by its own name | P |
| V-12 | not counted; not read | For a figure still to come: `Not counted yet`, never 0 (specs README, spec 06). For a day Prism was not reading, which no spec words: `Not counted: Prism was not reading the news that day.` | P |
| V-13 | most-reported first | `Reported by the most outlets first` | P |
| V-14 | verified; Verified record; boundary verified | No badge. The count sentence (V-08) is the fact | P |
| V-15 | brief | `Summary` | P |
| V-16 | provenance line ("from the {k} reports below") | `Written by software from {k} reports.`, then the link `See the {k} reports`. No "above" or "below": the reports are not always under the line. *Decided in T-046, 2026-12-12:* a direction word is false on the desktop cover and the open story, and a link says where the reports are in every layout and language | P |
| V-17 | Prism's reading; Headline by Prism; Headline as filed by | `Prism's headline, from {k} reports` · `{Outlet}'s headline` | P |
| V-18 | verified quote; claim | `Exact words`, with the note `Only words found exactly in the report are shown.` | P |
| V-19 | reported speech | `Reported, not a direct quote` | P |
| V-20 | translation | `Translated`, with the original one tap away | P |
| V-21 | provisional | `Provisional grouping`, always with `These reports may belong together. Prism has not confirmed an order of events.` | P |
| V-22 | facet; The event; Filter | A labelled control, `Show: {kind}`; the first kind is `What happened`. The word "Filter" is not used | P |
| V-23 | developments; All developments; How this story unfolded | Count noun `developments` (spec 06). The heading `How it unfolded` is kept because the timeline spec prints it (`components/timeline.md`), though it is a metaphor; plain words would be `Developments by day`, for the founder to choose. The button: `Older developments` (spec 02; `components/timeline.md`) | P |
| V-24 | What changed | `Latest reports`, inside `Who reported it` | P |
| V-25 | quiet since; gone quiet | `Last development` in place of `Latest`, and `Nothing new in {d} days.` | P |
| V-26 | main line; branches; cast | Not shown. Names on a story: `People and organisations named` | P |
| V-27 | "Each development was checked against this story before it joined." | Removed; the story header prints no sentence | P |
| V-28 | visited | `Read`, its one meaning on a row | P |
| V-29 | correction; revision | On the story's page, the state line `Corrected {date}` links to its section `Corrections`. The two reasons: `The outlet corrected its report.` · `Prism corrected its own error.` The site-wide footer link and page: `All corrections`. `{date}` is a calendar date (day and month, the year when it is not this year), never relative. *Decided in T-046, 2026-12-12:* the section keeps the word the state line promises; one added word tells the site-wide list from this story's | P |
| V-30 | lens; professional read; Read it as; Reads as | **reading**, always with its name: `{Lens} reading`, where `{Lens}` is the name the API serves (spec 01 rule 17). Generic copy says `a closer reading` (spec 02, `Plus adds`; spec 03, At the free limit) and lists no names. *Decided in T-046, 2026-12-12:* the control's name is `Reading` (DESIGN.md names it "Lens", left open there); the scope is `{Lens} reading on {k} of {n}` on Today and `{Lens} reading on {k} of the {n} shown here` in search, because spec 01 prints both `{Lens} reads {k} of {n}` (rule 17) and `{k} of {n} read` (Decided here, item 1) on the same screen, and "read" keeps one meaning (`components/README.md`, V-28). Where nothing is read: `No {Lens} reading today` · `No {Lens} reading here`, the second also on one item's own page | P |
| V-31 | record, lens, coverage (the words themselves) | Never on a reader surface, including control names and accessible names. `{Lens}` in a template is a reading's own name, so spec 01's rule 17 keeps the rule; the control named "Lens" becomes `Reading` (V-30). *Decided in T-046, 2026-12-12,* applying D-02 | P |
| V-32 | catalyst; ticker; KEV; CVSS; CVE; PoC; GRC; model scores; role labels such as `Finance / Trader` | Only inside a professional reading, never on a general row or chip. A model's score is never printed as a number | P |
| V-33 | Watchlist; signals; follows | Destination `Following`; the only verb is `Follow` (spec 02). Busy: `Following…` / `Unfollowing…`; on failure: `That did not save. Try again.` (spec 02, The control). Busy and done then differ only by the ellipsis; `aria-busy` carries the state (`components/follow-control.md`). The first-follow ask, which spec 02 gives no short name: `Remember what you read?` | P |
| V-34 | Pulse; Market Pulse | Not a destination. Its content: `Markets` · `Summary` | P |
| V-35 | Ask; Ask the record; Dig deeper; Not in sources; Limit | `Ask about this story` · `Not in the reports` · `Daily limit reached` | P |
| V-36 | X posts; signal; podcast clips | `Posts on X` · `Posts, not news reports` · `From podcasts` | P |
| V-37 | scope; National; State | `Where`: `All India` or the state's name | P |
| V-38 | hub; sector; subject; entity | `Subject`; a person, organisation or place by its name. Subject names are the groups in `packages/core/src/sectors.ts`; no length limit is set, a long name goes behind `{n} more` whole | P |
| V-39 | search strings | `{n} results for "{q}"` · `Showing {name}` · `Selected result` · `Nothing found for "{q}".` · `Search could not load.` The pane beside the list: `{n} reports on this story`. After a chip is chosen, the status: `Showing {k} of {n} results` | P |
| V-40 | switch; multiple choice | `On` · `Off`; over a group that takes several answers, `Choose any that apply.` | P |
| V-41 | abbreviations ("30 d", "free box rests") | Full words: `30 days` | P |

**Lines that answer the rest.**

- **Other languages.** Every row above fixes the English. The Indian-language forms, including the reading names,
  the two count forms, the accessible names' word order and each language's own quotation marks, stay drafts in
  [`docs/design/v3/directions/d/ui.js`](docs/design/v3/directions/d/ui.js) and
  [`docs/design/v3/directions/shared/lib.js`](docs/design/v3/directions/shared/lib.js) until T-054 builds the
  message catalogue (D-01). A translation keeps the rules above, Latin digits, and the clause order in
  [`DESIGN.md`](DESIGN.md) Numbers. Until then an English string on an Indian-language page carries `lang="en"`.
  For T-054: "reading" (V-30) and the visited mark `Read` (V-28) share a root in Hindi, Kannada and Urdu; the
  translations must still tell them apart.
- **Lengths.** No word in this table caps a button, chip or tab. Layouts carry the longest translated form.
- **Not words:** an outlet name's language is data (T-038); isolating a query in `bdi` is the build's; the weight a
  reading's name loses in Urdu is type (`DESIGN.md`).

**Open strings for T-046, and the row that answers each** (paths under `docs/design/v3/` unless named):

- `DESIGN.md` Open items: reading names translated → Other languages; the count's two forms and `{Lens} reading` →
  V-08, V-30; "reports below" → V-16; the edition's noun → V-05; "Record, lens and coverage" against "Lens" → V-31.
  Numbers (the count's final words) → V-08; Voice (the Indian-language drafts) → Other languages.
- `docs/design/specs/01-edition.md` item 4 → V-05; Copy (record, lens, coverage) → V-31; the count sentence → V-08.
- `components/chip.md`: length → V-38, Lengths; the status after a choice → V-39; "Filter" and `{n} more` → V-22,
  V-38.
- `components/count-and-meta.md`, `components/coverage-indicator.md`: both forms, `outlets`, `Not counted yet`,
  `One source so far` → V-08, V-09, V-12; "below" → V-16.
- `components/lead-item.md` → V-16. `components/edition-item.md`, `components/story-row.md` → V-05, V-31.
- `components/timeline.md`: final strings → V-08, V-09; `Older developments` → V-23.
- `components/state-marker.md`: its strings → V-09, V-21, V-25, V-28, V-29; the day's form → V-29; the
  "Corrections" name → V-29.
- `components/lens-switch.md`, `components/README.md`, `directions/d/concepts/colour-map.md`: names, `{Lens} reading`,
  the scope, `No {Lens} reading for …`, `Read it as` → V-30, Other languages; one-source strings → V-09.
- `components/quote.md`: `Reported, not a direct quote` and the exact-words note → V-18, V-19; quotation marks →
  Other languages; an outlet name's language → Not words.
- `components/search.md`, `pages/search.md`: the pane heading and the drafts → V-39.
- `components/empty-and-error.md`: the drafts → V-39, Other languages; `bdi` → Not words.
- `components/follow-control.md`, `components/button.md`, `components/navigation.md`: the four words, "Press Follow
  again." (not taken: spec 02's string stands), the first-follow ask, busy against done → V-33; lengths and a shorter Kannada `Following` → Lengths,
  Other languages.
- `components/form-inputs.md`, `components/dialog.md`: `On`, `Off` and the several-choices sentence → V-40.
- `components/report-list-item.md`, `components/text-styles.md`, `directions/d/review.md` (L7, L9) → Other
  languages, V-16.
- `directions/d/cold-read.md`: "Reports" unexplained → V-39; `{Lens} reads {k} of {n}` on a story → V-30 (a story
  prints no scope); scores and role jargon → V-32; "above" against "below" → V-16; reports beside outlets → V-08.
