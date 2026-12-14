# T-021 — the Breaking shadow read (2026-12-12)

Read-only, from production through the read-only role. No code was changed. No tests were run.

**Outcome (2026-12-14):** the founder answered D-10 with "delete". The loop, its flag and its judge call were removed in the same pull request as this read; sections 1 and 8 describe code that no longer exists. The four `events.breaking_*` columns stay until T-028 drops them after a confirmed backup.

## Verdict

**Fail on both bars.** These figures describe the loop as it runs today.

| Bar | Measured | n | Result |
|---|---|---|---|
| ≤ 1 false alarm a week | 49 false alarms in 8 full live weeks after the judge (W42–W49): **6.1 a week, range 1–12**. Only 1 of those 8 weeks was at ≤ 1. Under the kindest reading (statements only; scheduled results, duplicates and every borderline call forgiven) it is still 19 in 8 weeks: 2.4 a week, range 0–5, with 4 of 8 weeks at ≤ 1 | 177 firings after the judge | fail |
| must-hit recall ≥ 0.8 | **29 of 49** fired = 0.59 | 49 must-hits (constructed by me, see §5) | fail |

## 1. What the loop is (code)

- `correlation/heat.py::mark_breaking` runs every 10 minutes in the worker's trending reconciler (`worker/__main__.py`, inside `RECONCILER_STATEMENT_TIMEOUT`). The flag is `PRISM_BREAKING` (`off | shadow | live`, default `off`). `shadow` and `live` take **the identical code path**: the flag only checks `in ("shadow", "live")`. Nothing reads the columns, so in practice shadow and live are the same thing.
- **The columns sit on `events` (records) only.** They are `breaking_at`, `breaking_outlets`, `breaking_languages` and `breaking_sudden`. Nothing is stamped on stories. There is no shadow log table, so the record row is the log. Firings and refusals also go to the worker log as `breaking` / `breaking_refused`; I did not read those logs.
- **Entry rule.** A record is a candidate when all of these hold:
  - it is unmerged and never judged;
  - its `coalesce(first_published_at, first_seen_at)` (t0) is within the last 3 h;
  - at least 6 distinct outlets reported it within 120 min of t0, each outlet timed at its first article's own pubDate when that falls in [first_seen − 7 d, first_seen + 1 h], otherwise at the attach time;
  - those outlets span at least 2 languages;
  - it is **not anticipated**, meaning its story did not already have ≥ 3 outlets on records first reported 1–72 h before t0.

  Each candidate then gets **one** LLM call (`common/decisions.decide`, `prism_model_decide`, trace `breaking-sudden`) that asks for the probability it reports a sudden happening. The record fires at p ≥ 0.6 (`SUDDEN_MIN`). The reading is stored either way, so a refused record is never asked again. A failed call is retried on the next pass.
- **A "firing" in the data** is `events.breaking_at IS NOT NULL`. A refusal is `breaking_sudden IS NOT NULL AND breaking_at IS NULL`. The 11 earliest firings predate the judge and have `breaking_sudden` NULL.
- **There is no exit rule.** `breaking_at` is set once and never cleared. No "until" or decay exists, and nothing marks a story as "developing". A strip would need its exit rule and hysteresis built from scratch.
- **The judge shipped in 0.0.133.0 on 2026-10-05.** The last unjudged firing was 2026-10-05 10:30 UTC and the first judged one 2026-10-06 06:02 UTC. ARCHITECTURE §13 mentions a "10-08 fresh breaking shadow read". No record of it exists in the repo or the programme folder.
- **No must-hit gold set exists.** The earlier breaking plan (stories-breaking-segments, D2) planned `tools/replay_heat.py` with 30 must-hit and 30 must-not entries, model-labelled. Neither the tool nor the lists were ever made.

## 2. Was ingestion live? (per ISO week)

Every week since 2026-10-05 has records on every day (unmerged records by `first_seen_at`). W40 runs from 09-28, but its firings only start on 10-02. W50 is partial: 12-07 to 12-11, read on 12-12. I checked gaps at day granularity only, not by the hour.

| ISO week | from | records | days with records | firings | of which pre-judge | refused by judge |
|---|---|---|---|---|---|---|
| W40 | 09-28 | 12,478 | 5 | 7 | 7 | 0 |
| W41 | 10-05 | 18,580 | 7 | 23 | 4 | 12 |
| W42 | 10-12 | 19,252 | 7 | 29 | 0 | 8 |
| W43 | 10-19 | 17,071 | 7 | 13 | 0 | 11 |
| W44 | 10-26 | 19,421 | 7 | 20 | 0 | 10 |
| W45 | 11-02 | 18,614 | 7 | 20 | 0 | 7 |
| W46 | 11-09 | 18,056 | 7 | 12 | 0 | 9 |
| W47 | 11-16 | 19,473 | 7 | 23 | 0 | 5 |
| W48 | 11-23 | 20,128 | 7 | 16 | 0 | 8 |
| W49 | 11-30 | 22,631 | 7 | 17 | 0 | 10 |
| W50 | 12-07 | 16,136 | 5 (partial) | 8 | 0 | 7 |

The totals are 188 firings (11 pre-judge and 177 judged) and 87 refusals. 264 candidates were judged, which means at least 264 judge calls. "Refused" is bucketed by the record's created week.

## 3. False alarms

The labels are mine, one model's reading of headline and summary:
- **happening**: death, accident, crash, collapse, fire, disaster, attack, crime, arrest, detention, extradition, resignation, retirement, or a court's final decision (upholds, rejects, convicts, stays, grants or refuses bail).
- **statement**: speech, claim, pledge, launch, or a government, regulatory or party decision such as an approval, deal, appointment, ban extension or suspension. It also covers procedural court steps (notice, warrant, cognizance, charges framed, intervention allowed) and routine sports roster news.
- **statement (scheduled result)**: Nobel announcements, medals, in-match events, series results, Miss Universe and an election result.
- **junk**: a second or third record of an incident that had already fired.

22 judged firings are flagged borderline.

| ISO week (judged firings only) | firings | false alarms (strict: statement + scheduled + duplicate) | statements only | statements, not borderline |
|---|---|---|---|---|
| W41 (from 10-05, partial) | 19 | 8 | 3 | 2 |
| W42 | 29 | 12 | 6 | 4 |
| W43 | 13 | 5 | 1 | 1 |
| W44 | 20 | 9 | 6 | 4 |
| W45 | 20 | 3 | 2 | 1 |
| W46 | 12 | 5 | 3 | 1 |
| W47 | 23 | 8 | 7 | 5 |
| W48 | 16 | 6 | 4 | 3 |
| W49 | 17 | 1 | 1 | 0 |
| W50 (partial) | 8 | 4 | 4 | 3 |
| **W42–W49 (8 full weeks)** | **166** | **49 (6.1/wk, 1–12)** | **30 (3.75/wk, 1–7)** | **19 (2.4/wk, 0–5)** |

**Before and after the judge.**
- Before (11 firings, 10-02 to 10-05): 3 happenings, 7 statements, 1 scheduled result. That is 8 of 11 false (strict).
- After (177 firings): 116 happenings, 37 statements, 17 scheduled results, 7 duplicates. That is 61 of 177 false (strict), or 37 of 177 counting statements only.
- The judge clearly helps. It is not enough.

**The judge's refusals are nearly all right.** Of the 87 refused, by headline, none is a clear sudden happening. The highest-scoring refusals were trades, coach appointments and cabinet approvals at 0.51–0.59. So the judge's errors are in what it lets through, not in what it blocks.

**What the judge lets through.**
- The judge's p for my statements has a median of 0.78 (min 0.60). For scheduled results the median is 0.92, because the judge prompt counts "result of a contest or award" as sudden.
- Of the 7 duplicates, 5 incidents fired more than once: the Seemapuri collapse ×2, Dhruv Rathee custody ×2, the Kolkata pandal ×3, Tiger Shroff ×2 and the Uttarakhand helicopter ×3. A strip needs story-level dedupe.

**A hindsight observation, not a tested option.** On these same 177 firings, a bar of p ≥ 0.9 would keep 124: 99 happenings, 8 statements, 10 scheduled and 7 duplicates. That is still about 3 false alarms a week (strict) and would lose 3 more must-hits. Raising the outlet bar to ≥ 7 keeps only 37 firings.

**Who reports first.**
- First report by language: hi 87, en 79, and 22 in the other languages.
- Outlets at firing: 6 for 149 of 188 firings, 7 for 28, and 8–10 for 11.
- Outlets now: median 15 (range 6–28).

## 4. Latency

- **All judged firings (n = 177):** firing minus Prism's first observation of the record (`min(raw_items.observed_at)`) has a median of **70 min** and a p90 of **106 min**. Measured from `first_seen_at` it is median 69 and p90 106.
- **Fired must-hits (n = 29):** median **24 min**, p90 61, range 9–94. The loop's 10-minute cadence is the floor.
- **"Firing minus the record's current first_published_at" is not a usable latency.** 42 of 188 records show more than 5 h, up to 919 min. The cause is a data fault, described next.

**Data fault found: Amar Ujala's feed times are off by 12 h.**
- The feed publishes a 12-hour clock with no PM. The raw `published` string reads, for example, `Thu, 10 Dec 2026 06:37:54 +0530` for an item Prism observed at 19:47 IST.
- Over the last 14 days, Amar Ujala `published_at` hours fall only in 19:00–07:00 UTC (00:30–12:30 IST). About half the items sit 12–13 h before they were observed.
- Those times fall inside the chronology window, so a record's `first_published_at` is dragged back about 12 h whenever an Amar Ujala article joins.
- Prism's parsing is correct; the feed itself is wrong.
- The fault also bears on every timeline and "first reported" figure that uses `first_published_at`, not only on Breaking.

## 5. Must-hit recall

**This list is constructed by me. It is not a founder-ratified gold set.**

The rule is mechanical:
- every unmerged record first seen 2026-10-05 to 2026-12-13;
- with **≥ 14 distinct outlets within 3 h of Prism's first observation of it** (by `observed_at`, which publisher clocks cannot distort);
- that I label a sudden happening by the §3 definition.

This gives 49 records across 10 weeks. Coverage was ranked independently of the firing columns. 9fcc3da3 and 1f29e613 may be the same detention incident. Both missed.

**Recall: 29 of 49 fired (0.59). None of the 20 misses was refused by the judge; none ever became a candidate.** The miss reasons below were recomputed on today's data.

| Reason | Misses |
|---|---|
| First-report clock dragged back more than 3 h, so the record was never inside the 3 h lookback or the 2 h window: Amar Ujala 12, Dainik Bhaskar 1 | 13 |
| ↳ of these, clock only | 7 |
| ↳ of these, also anticipated | 6 |
| Anticipated only: its story had ≥ 3 outlets 1–72 h earlier. These were the CJP detentions and bail ×3, a seafarer killed off Oman, two SPOs' bodies found, Rahul Gandhi's asset-case relief, and Rohit Pawar's resignation | 7 |

- Fixing the Amar Ujala clock alone would lift recall to at most **36 of 49 (0.73)**, still under 0.8. That is an upper bound I have not tested.
- Getting past 0.8 also needs the anticipated rule to stop suppressing story developments. That rule exists by design to keep match results and medals out, so it trades directly against the false-alarm bar.
- For the 13 clock-affected records, the anticipated count used a wrong t0, so their "anticipated" flags are unreliable.

## 6. Cost

- One judge call per candidate. At least 264 calls since 10-05 (177 fired plus 87 refused), about 3.8 a day, plus retries I cannot see.
- The dollar cost is **not measurable from here**: the spend ledger lives in Redis (`common/spend.py`), which the read-only role cannot read. The model is `prism_model_decide` through the Decisions API; its production value is not checked in.
- The counting query runs every 10 minutes on the reconciler. I did not measure its database cost.

## 7. Limits of this read

- **Labels.** Every label is a single model's judgement from headline and summary. 22 judged firings are borderline. The largest open choice is whether a scheduled result (a Nobel, a medal, an election result) is a "happening". The bar's wording lists "result" as a happening but "scheduled" as a statement. §3 shows the figure both ways. The bar fails either way.
- **Must-hit list.** It is mine, rule-built (≥ 14 outlets in 3 h) and not ratified. Coverage uses current memberships, so later attaches and merges shape it. A different threshold gives a different list: at ≥ 12 outlets it would be about 83 records, and I did not score that list.
- **Recomputed diagnostics.** Heat counts and the anticipated check for misses were recomputed on today's data and today's `first_published_at`, not on what the loop saw at the time.
- **Outlet counts.** "At firing" is the loop's own stored `breaking_outlets`; "now" is the count of distinct publishers today.
- **Wrong merges.** I did not check them; that needs reading member articles.
- **Logs.** No worker logs were read.
- **Shadow equals live.** Shadow is the same code path as live. What a strip would add (exit rule, dedupe, display) was never built, so it is not measured.
- **Ingestion.** Ingestion was live every day, but I did not check hourly gaps or budget pauses. W40 and W50 are partial weeks and are left out of the per-week rate.

## 8. Files

- `firings.json`: all 275 judged or fired records with counts. `latency.json`, `diag.json`, `top.json`, `weeks.json` and `fires_week.json` hold the raw query results.
- `labels.py`: my labels, by index into the 188 firings ordered by `breaking_at`.
- `musthit_ids.txt` and `musthit_full.json`: the 49 must-hits.
- `q.py` and `top_week.py`: the read-only query runners. `*.sql` holds the queries.

## Appendix A — every firing (188)

| # | fired (UTC) | ISO wk | headline | lang (first report) | outlets at firing / langs | outlets now | judge p | label |
|---|---|---|---|---|---|---|---|---|
| 0 | 2026-10-02 09:38 | W40 | Yuzvendra Chahal retires from first-class cricket | en | 6 / 4 | 14 | — | happening |
| 1 | 2026-10-03 06:42 | W40 | India secures narco-trafficking kingpin Navpreet Singh's deportation from Turkey | en | 6 / 2 | 16 | — | happening |
| 2 | 2026-10-03 08:32 | W40 | Rahul Gandhi launches Satyagraha initiative to support victims of injustice | hi | 6 / 3 | 19 | — | statement |
| 3 | 2026-10-03 11:53 | W40 | FSSAI declares Nestle dairy whitener sample from The Lalit unsafe | hi | 6 / 2 | 11 | — | statement · borderline |
| 4 | 2026-10-03 16:14 | W40 | Social media influencer shot dead in broad daylight in Amritsar | hi | 6 / 3 | 17 | — | happening |
| 5 | 2026-10-04 07:06 | W40 | Supreme Court takes suo motu cognizance of Central Vista Library concerns | en | 6 / 3 | 12 | — | statement |
| 6 | 2026-10-04 11:37 | W40 | Adhikari to implement UCC and anti-jihad laws in West Bengal | hi | 6 / 3 | 9 | — | statement |
| 7 | 2026-10-05 08:10 | W41 | Need to Create Fear in Minds of Goons Committing Crimes against Women | en | 7 / 3 | 13 | — | statement |
| 8 | 2026-10-05 08:10 | W41 | IndiGo hikes fuel charges for all flights | en | 7 / 4 | 17 | — | statement |
| 9 | 2026-10-05 10:20 | W41 | BJP releases list of 8 Rajya Sabha candidates for Uttar Pradesh | hi | 6 / 2 | 16 | — | statement |
| 10 | 2026-10-05 10:30 | W41 | 2026 Nobel Prize in Medicine awarded to Deisseroth, Hegemann and Nagel | hi | 6 / 4 | 19 | — | statement (scheduled result) |
| 11 | 2026-10-06 06:02 | W41 | Harmanpreet Kaur steps down as India captain | en | 6 / 3 | 22 | 0.94 | happening |
| 12 | 2026-10-06 10:43 | W41 | Francis Halzen wins 2026 Nobel Prize in Physics for neutrino research | en | 6 / 5 | 16 | 0.93 | statement (scheduled result) |
| 13 | 2026-10-06 11:33 | W41 | Attacks must end: MEA says 11 Indian crew members injured | en | 6 / 2 | 21 | 0.92 | happening · borderline |
| 14 | 2026-10-06 13:34 | W41 | Ashutosh Dixit appointed as new Air Force Chief | hi | 6 / 2 | 20 | 0.81 | statement |
| 15 | 2026-10-06 17:25 | W41 | Earthquake tremors felt in Delhi-NCR and North India | hi | 6 / 2 | 16 | 0.93 | happening |
| 16 | 2026-10-07 10:38 | W41 | France's Henri Kagan, Japan's Kenso Soai win 2026 Nobel Chemistry Prize | en | 6 / 5 | 17 | 0.94 | statement (scheduled result) |
| 17 | 2026-10-07 11:48 | W41 | Three-story building collapses in Delhi Seemapuri | hi | 6 / 2 | 12 | 0.97 | happening |
| 18 | 2026-10-07 12:29 | W41 | Five-story building collapses in Delhi's Seemapuri area | hi | 6 / 4 | 15 | 0.97 | junk (duplicate) |
| 19 | 2026-10-08 02:22 | W41 | Actor Nana Patekar passes away at age 75 | en | 9 / 6 | 28 | 0.97 | happening |
| 20 | 2026-10-09 06:07 | W41 | Kerala High Court orders FIR against former Chief Minister Pinarayi Vijayan | hi | 7 / 3 | 14 | 0.95 | happening · borderline |
| 21 | 2026-10-09 08:28 | W41 | Noida Airport Renamed Narendra Modi International Airport | hi | 6 / 3 | 21 | 0.64 | statement |
| 22 | 2026-10-09 09:38 | W41 | Navanethem Pillay awarded 2026 Nobel Peace Prize | ml | 6 / 4 | 12 | 0.94 | statement (scheduled result) |
| 23 | 2026-10-09 11:59 | W41 | JNU terminates professor accused of sexual harassment | en | 6 / 3 | 13 | 0.90 | statement · borderline |
| 24 | 2026-10-10 04:52 | W41 | Dhruv Rathee taken into custody in Gurugram | hi | 6 / 4 | 11 | 0.93 | happening |
| 25 | 2026-10-10 05:12 | W41 | YouTuber Dhruv Rathee detained as police block Cockroach Janta Party protest | or | 6 / 3 | 11 | 0.93 | junk (duplicate) |
| 26 | 2026-10-10 09:33 | W41 | Abhijit Dipke's grandmother passes away | mr | 6 / 4 | 10 | 0.91 | happening · borderline |
| 27 | 2026-10-10 11:44 | W41 | Court Convicts Ex-AAP Councillor Tahir Hussain of Rioting Abetment | hi | 6 / 2 | 12 | 0.94 | happening |
| 28 | 2026-10-11 05:49 | W41 | Flash flood in Nepal’s Bhudi Gandaki River washes away dozens of houses | hi | 6 / 3 | 19 | 0.96 | happening |
| 29 | 2026-10-11 12:21 | W41 | IndiGo Flight Makes Emergency Landing After Power Bank Catches Fire | hi | 9 / 3 | 25 | 0.95 | happening |
| 30 | 2026-10-12 10:29 | W42 | Robert E. Hall, Michael Woodford Win Nobel Memorial Prize in Economics | en | 7 / 4 | 23 | 0.93 | statement (scheduled result) |
| 31 | 2026-10-12 15:32 | W42 | Powerful blast rocks forward areas in Jammu and Kashmir's Poonch | en | 6 / 2 | 8 | 0.96 | happening |
| 32 | 2026-10-12 15:52 | W42 | Rishabh Pant ruled out of first two India A matches against New Zealand A | hi | 6 / 3 | 10 | 0.68 | statement |
| 33 | 2026-10-12 16:22 | W42 | President appoints Sudha Yadav as Karnataka Governor, five other new governors | hi | 8 / 4 | 18 | 0.75 | statement |
| 34 | 2026-10-13 06:38 | W42 | Madras High Court upholds Speaker's acceptance of six MLA resignations | ta | 6 / 3 | 12 | 0.93 | happening |
| 35 | 2026-10-13 06:38 | W42 | SC stays defamation proceedings against Rahul Gandhi over 2019 remarks | en | 6 / 3 | 15 | 0.89 | happening |
| 36 | 2026-10-13 07:49 | W42 | Shubman Gill creates history as the cricketer with most ICC awards | te | 6 / 4 | 10 | 0.89 | statement (scheduled result) |
| 37 | 2026-10-13 12:51 | W42 | L. Murugan resigns from Union Minister post | ta | 6 / 3 | 22 | 0.95 | happening |
| 38 | 2026-10-13 17:23 | W42 | Boat capsizes in Ganges river in Hajipur leaving eight potentially drowned | hi | 6 / 4 | 10 | 0.97 | happening |
| 39 | 2026-10-14 06:18 | W42 | Air India Flight Makes Emergency Landing in Jaipur Following Hijack Alert | hi | 6 / 3 | 20 | 0.92 | happening |
| 40 | 2026-10-14 13:00 | W42 | Canada's Fairfax to acquire stake in IDBI Bank after cabinet approval | hi | 6 / 4 | 19 | 0.71 | statement |
| 41 | 2026-10-15 02:55 | W42 | US teen held with rifle and ammunition over Hindu temple attack plot | en | 6 / 3 | 21 | 0.96 | happening |
| 42 | 2026-10-15 06:56 | W42 | Supreme Court Upholds Quashing of Tamil Nadu Reservation for Muslim Converts | en | 6 / 3 | 25 | 0.93 | happening |
| 43 | 2026-10-15 07:26 | W42 | 17 children and teacher killed as school roof collapses in Peshawar | hi | 6 / 4 | 18 | 0.97 | happening |
| 44 | 2026-10-17 05:03 | W42 | Eight die after bus falls into canal in Rajasthan | hi | 7 / 4 | 15 | 0.97 | happening |
| 45 | 2026-10-17 06:43 | W42 | Five members of a family die in Greater Noida | hi | 7 / 4 | 17 | 0.95 | happening |
| 46 | 2026-10-17 06:53 | W42 | Music composer Deva passes away | hi | 6 / 4 | 18 | 0.95 | happening |
| 47 | 2026-10-17 07:13 | W42 | Delhi court issues bailable warrants against Dhruv Rathee in defamation case | en | 7 / 3 | 16 | 0.93 | statement · borderline |
| 48 | 2026-10-17 07:53 | W42 | Mumbai Indians and Mahela Jayawardene agree to part ways | en | 6 / 4 | 15 | 0.79 | statement |
| 49 | 2026-10-17 08:03 | W42 | Supreme Court Declares Internet Access a Fundamental Right | en | 8 / 3 | 19 | 0.94 | happening |
| 50 | 2026-10-17 08:54 | W42 | FSSAI initiates legal action against three companies for food safety violations | hi | 6 / 2 | 13 | 0.75 | statement · borderline |
| 51 | 2026-10-17 16:47 | W42 | Stampede at Kolkata Durga Puja Pandal Leaves 15 Injured | hi | 7 / 2 | 12 | 0.97 | happening |
| 52 | 2026-10-17 17:17 | W42 | Seventeen Die After Durga Puja Pandal Collapses In Kolkata | as | 7 / 6 | 9 | 0.97 | junk (duplicate) |
| 53 | 2026-10-17 18:07 | W42 | Stampede at Kolkata Durga Puja pandal results in seventeen deaths | hi | 6 / 4 | 26 | 0.96 | junk (duplicate) |
| 54 | 2026-10-18 04:40 | W42 | Fire at military base in Alberta results in fatalities and injuries | en | 6 / 4 | 16 | 0.96 | happening |
| 55 | 2026-10-18 13:23 | W42 | Salman Ali Agha scores century as Pakistan sets 306-run target | ur | 6 / 4 | 6 | 0.64 | statement (scheduled result) |
| 56 | 2026-10-18 14:34 | W42 | High speed car kills eight MGNREGA workers in Punjab | hi | 6 / 3 | 17 | 0.97 | happening |
| 57 | 2026-10-18 14:54 | W42 | Tiger Shroff and driver injured in shooting incident in Mumbai | mr | 6 / 5 | 11 | 0.96 | happening |
| 58 | 2026-10-18 15:04 | W42 | Gunmen open fire near actor Tiger Shroff in Mumbai | en | 8 / 3 | 18 | 0.96 | junk (duplicate) |
| 59 | 2026-10-19 07:19 | W43 | Mona beats Avani to win 10m air rifle gold at Para Games | hi | 6 / 4 | 10 | 0.96 | statement (scheduled result) |
| 60 | 2026-10-19 10:40 | W43 | Body left outside Manipur CM's bungalow after two killed in violence | en | 7 / 5 | 8 | 0.94 | happening |
| 61 | 2026-10-20 01:14 | W43 | 14 dead 7 injured in Colombia illegal gold mine collapse | en | 6 / 2 | 8 | 0.97 | happening |
| 62 | 2026-10-20 03:05 | W43 | Deepthi Jeevanji Wins Women’s 400m T20 Gold at Asian Para Games | en | 6 / 3 | 11 | 0.95 | statement (scheduled result) |
| 63 | 2026-10-20 12:28 | W43 | India wins two more medals at Asian Para Games | en | 6 / 3 | 6 | 0.92 | statement (scheduled result) |
| 64 | 2026-10-21 18:48 | W43 | Meta ordered to pay $25 billion fine in New Mexico | en | 6 / 2 | 12 | 0.95 | happening |
| 65 | 2026-10-22 09:34 | W43 | India wins toss and chooses to bowl against New Zealand | te | 8 / 7 | 8 | 0.69 | statement (scheduled result) |
| 66 | 2026-10-22 16:37 | W43 | Earthquake of magnitude 7.0 hits Tibet | en | 6 / 4 | 7 | 0.96 | happening |
| 67 | 2026-10-24 05:41 | W43 | Mumbai Indians Appoint Kieron Pollard as New Head Coach | en | 6 / 3 | 17 | 0.60 | statement |
| 68 | 2026-10-24 09:23 | W43 | Two Philippine air force trainer aircraft collide mid-air; 4 pilots killed | en | 6 / 4 | 15 | 0.96 | happening |
| 69 | 2026-10-24 10:23 | W43 | Student dies by suicide at a school in Shahdara | hi | 6 / 3 | 15 | 0.96 | happening |
| 70 | 2026-10-25 06:51 | W43 | Celebrity Chef Dhamu Passes Away | ta | 6 / 3 | 11 | 0.93 | happening |
| 71 | 2026-10-25 07:01 | W43 | 12 injured in Florida campus-area shooting | en | 6 / 2 | 9 | 0.97 | happening |
| 72 | 2026-10-26 06:49 | W44 | Smoke seen near North Block in Delhi, 6 fire engines rushed | en | 6 / 3 | 13 | 0.86 | happening |
| 73 | 2026-10-26 11:51 | W44 | Former Minister Anbil Mahesh Arrested for Rs. 100 Crore Fraud | hi | 6 / 2 | 20 | 0.96 | happening |
| 74 | 2026-10-26 12:52 | W44 | Government approves Rs 2.12 lakh crore defence procurement for armed forces | en | 6 / 2 | 16 | 0.79 | statement |
| 75 | 2026-10-26 17:34 | W44 | Four killed in shooting at Hotel Bilash in Guwahati | as | 6 / 4 | 8 | 0.97 | happening |
| 76 | 2026-10-27 05:58 | W44 | Encounter of accused in rape of 17 year old girl in Bengal | hi | 6 / 4 | 14 | 0.94 | happening |
| 77 | 2026-10-28 06:58 | W44 | Three-time Asian Para Games gold medallist Neeraj Yadav dies by suicide | hi | 6 / 3 | 17 | 0.96 | happening |
| 78 | 2026-10-28 10:10 | W44 | Cabinet approves 3% DA increase for Central govt employees | en | 6 / 3 | 24 | 0.68 | statement |
| 79 | 2026-10-28 10:10 | W44 | Two high-speed trains collide in Spain causing 39 deaths | hi | 6 / 3 | 17 | 0.96 | happening |
| 80 | 2026-10-28 13:21 | W44 | India sweeps one-day series | te | 6 / 3 | 15 | 0.90 | statement (scheduled result) |
| 81 | 2026-10-29 10:50 | W44 | Mumbai Indians Part Ways With Malinga, Mhambrey And Hopkinson | en | 7 / 2 | 8 | 0.78 | statement |
| 82 | 2026-10-30 08:59 | W44 | Madras HC issues notice on petition targeting Saurav Das's identity | hi | 6 / 4 | 11 | 0.87 | statement |
| 83 | 2026-10-30 09:50 | W44 | Helicopter disappears near Joshimath in Uttarakhand amidst bad weather | hi | 7 / 4 | 8 | 0.94 | happening |
| 84 | 2026-10-30 10:10 | W44 | Helicopter crashes in Uttarakhand with six people on board | hi | 7 / 4 | 14 | 0.97 | junk (duplicate) |
| 85 | 2026-10-30 10:30 | W44 | Helicopter crashes in Uttarakhand killing all passengers | hi | 6 / 4 | 22 | 0.97 | junk (duplicate) |
| 86 | 2026-10-30 13:02 | W44 | Rafale Marine completes first landing on INS Vikrant | hi | 7 / 4 | 10 | 0.74 | statement · borderline |
| 87 | 2026-10-31 06:20 | W44 | Two foreigners die from electric shock in Bengaluru hotel pool | en | 6 / 3 | 19 | 0.97 | happening |
| 88 | 2026-10-31 07:20 | W44 | Filmmaker Sanjay Gupta dies at 57 after bathroom fall | hi | 6 / 3 | 17 | 0.96 | happening |
| 89 | 2026-10-31 11:22 | W44 | Omar Abdullah marries journalist Nidhi Razdan | hi | 6 / 2 | 19 | 0.63 | statement · borderline |
| 90 | 2026-11-01 05:20 | W44 | Six Indian Tourists Go Missing While Trekking in Nepal | en | 6 / 3 | 13 | 0.91 | happening |
| 91 | 2026-11-01 14:35 | W44 | Mahadev betting app promoter extradited from Oman to India | hi | 6 / 2 | 18 | 0.89 | happening |
| 92 | 2026-11-02 08:12 | W45 | Govt seals ₹53,866-cr deal for 8 Navy corvettes | en | 6 / 2 | 15 | 0.66 | statement |
| 93 | 2026-11-02 08:43 | W45 | Supreme Court Disposes of Petitions in Ayodhya Ram Temple Donation Theft Case | hi | 7 / 2 | 14 | 0.92 | happening · borderline |
| 94 | 2026-11-02 09:53 | W45 | Supreme Court Rejects PIL Challenging Airline Fare Hikes | hi | 6 / 3 | 16 | 0.74 | happening |
| 95 | 2026-11-02 18:01 | W45 | Massive explosion in Visakhapatnam sparks fire | hi | 7 / 3 | 15 | 0.96 | happening |
| 96 | 2026-11-03 04:41 | W45 | One killed two injured as helicopters collide near Mount Everest | en | 8 / 5 | 26 | 0.97 | happening |
| 97 | 2026-11-03 05:42 | W45 | Actor Tusshar Kapoor receives extortion call demanding five crore rupees | hi | 7 / 4 | 11 | 0.88 | happening |
| 98 | 2026-11-03 10:55 | W45 | Spanish Footballer Jesus De Miguel Dies After Collision With Goalkeeper | hi | 6 / 2 | 15 | 0.96 | happening |
| 99 | 2026-11-04 03:23 | W45 | Accused murderer Ghunakanta Gogoi killed in police encounter in Sivasagar | as | 6 / 3 | 14 | 0.95 | happening |
| 100 | 2026-11-04 05:24 | W45 | Vivek Ramaswamy loses to Amy Acton in Ohio governor race | en | 6 / 3 | 9 | 0.92 | statement (scheduled result) |
| 101 | 2026-11-05 06:17 | W45 | Three-story building under construction collapses in Delhi's Chawri Bazaar | hi | 7 / 2 | 20 | 0.96 | happening |
| 102 | 2026-11-05 07:28 | W45 | 24-hour arrest clock starts from detention, not formal arrest: Supreme Court | en | 6 / 2 | 18 | 0.92 | happening |
| 103 | 2026-11-05 11:10 | W45 | Cristiano Ronaldo Announces Retirement From International Football | hi | 10 / 6 | 19 | 0.89 | happening |
| 104 | 2026-11-05 11:30 | W45 | Kriti Sanon gets Delhi HC protection against AI-generated explicit images | en | 6 / 3 | 6 | 0.94 | happening · borderline |
| 105 | 2026-11-06 02:47 | W45 | Fire breaks out in shop at Gaffar Market in Delhi | hi | 6 / 2 | 10 | 0.96 | happening |
| 106 | 2026-11-06 08:10 | W45 | Jharkhand High Court quashes state government order to cancel CGL recruitments | en | 6 / 2 | 9 | 0.95 | happening |
| 107 | 2026-11-06 09:21 | W45 | Supreme Court refuses to suspend Tarun Tejpal's ten-year prison sentence | en | 6 / 4 | 13 | 0.95 | happening |
| 108 | 2026-11-06 09:41 | W45 | Supreme Court issues contempt notice over remarks against Chief Justice | en | 6 / 3 | 15 | 0.84 | statement · borderline |
| 109 | 2026-11-07 03:39 | W45 | Clashes erupt outside Abhishek Banerjee residence amid accusations of attack | hi | 6 / 3 | 14 | 0.87 | happening |
| 110 | 2026-11-07 06:00 | W45 | Gangster Harry Boxer detained in US over Lawrence Bishnoi gang ties | en | 6 / 3 | 19 | 0.93 | happening |
| 111 | 2026-11-07 18:06 | W45 | IndiGo Flight Returns to Bengaluru After Hijack Threat Note | hi | 6 / 3 | 14 | 0.91 | happening |
| 112 | 2026-11-09 11:34 | W46 | Mumbai bans rockets, aerial firecrackers in BMC limits till November 25 | hi | 6 / 3 | 14 | 0.85 | statement · borderline |
| 113 | 2026-11-11 03:14 | W46 | Six coaches of Kolkata-Sairang Express derail in Assam | en | 6 / 3 | 25 | 0.96 | happening |
| 114 | 2026-11-11 05:25 | W46 | IPL 2027: MI and PBKS complete Hardik Pandya-Arshdeep Singh swap | en | 6 / 5 | 11 | 0.64 | statement |
| 115 | 2026-11-11 07:16 | W46 | Air India Kolkata to Mumbai flight receives hijack threat | kn | 6 / 4 | 17 | 0.89 | happening |
| 116 | 2026-11-12 11:58 | W46 | Trainer aircraft skids off runway at Solapur airport | en | 6 / 4 | 7 | 0.95 | happening |
| 117 | 2026-11-12 12:08 | W46 | Woman shot dead, man injured in gunfight between suspected militants in Manipur | hi | 6 / 3 | 8 | 0.97 | happening |
| 118 | 2026-11-13 05:58 | W46 | Ministry of Home Affairs extends ban on Zakir Naik's IRF | en | 6 / 3 | 16 | 0.88 | statement · borderline |
| 119 | 2026-11-13 07:29 | W46 | IND vs NZ: Rohit, Virat, Shreyas out for zero | hi | 8 / 6 | 11 | 0.80 | statement (scheduled result) |
| 120 | 2026-11-13 10:41 | W46 | Amritsar court grants interim bail to jailed MP Amritpal Singh | en | 6 / 5 | 10 | 0.95 | happening |
| 121 | 2026-11-13 11:51 | W46 | Serious road accident in Rangajan, Kaziranga | as | 6 / 4 | 8 | 0.96 | happening |
| 122 | 2026-11-14 07:22 | W46 | Sooryavanshi becomes youngest captain in men's T20 history | hi | 6 / 4 | 18 | 0.60 | statement (scheduled result) |
| 123 | 2026-11-15 07:24 | W46 | Indigo Flight Returns to Pune Following Landing Gear Failure | hi | 6 / 2 | 11 | 0.89 | happening |
| 124 | 2026-11-16 05:15 | W47 | 11 Dead, Over A Dozen Injured As Fire Rips Through Buildings In Thailand | en | 6 / 4 | 16 | 0.97 | happening |
| 125 | 2026-11-16 05:46 | W47 | Jay Shah reappointed unopposed as ICC Chair for second term | en | 7 / 3 | 20 | 0.75 | statement |
| 126 | 2026-11-17 02:18 | W47 | New Zealand suffer major injury blow ahead of India Test series | en | 6 / 4 | 12 | 0.79 | statement |
| 127 | 2026-11-17 03:18 | W47 | Bus plunges into 100-metre-deep gorge in Uttarakhand, 20 passengers rescued | hi | 7 / 5 | 21 | 0.97 | happening |
| 128 | 2026-11-17 06:31 | W47 | Supreme Court dismisses UP government appeal in Azam Khan birth certificate case | hi | 6 / 2 | 11 | 0.96 | happening |
| 129 | 2026-11-17 06:51 | W47 | House collapses in Shahdara district of Delhi | hi | 8 / 3 | 19 | 0.97 | happening |
| 130 | 2026-11-17 07:11 | W47 | Kerala High Court rejects plea against trial judge in actress assault case | ml | 6 / 2 | 7 | 0.93 | happening |
| 131 | 2026-11-17 09:53 | W47 | Mahendra Singh Dhoni retires from IPL as player becomes CSK mentor | en | 9 / 6 | 22 | 0.89 | happening |
| 132 | 2026-11-17 12:25 | W47 | Brar handed demerit point for aggressive celebration of Seifert wicket | te | 6 / 3 | 8 | 0.78 | statement |
| 133 | 2026-11-18 01:42 | W47 | Security forces and terrorists clash in Kulgam | hi | 6 / 2 | 13 | 0.82 | happening |
| 134 | 2026-11-18 08:37 | W47 | Rouse Avenue Court orders charges against 14 in NEET UG case | ur | 6 / 4 | 14 | 0.94 | statement · borderline |
| 135 | 2026-11-18 14:51 | W47 | India inks nearly Rs 2,000-cr pact with Israel to upgrade Barak system | en | 6 / 2 | 14 | 0.65 | statement |
| 136 | 2026-11-19 07:40 | W47 | Stones, Eggs Hurled At My Car By BJP Supporters In Nadia | hi | 6 / 3 | 10 | 0.83 | happening · borderline |
| 137 | 2026-11-19 09:10 | W47 | Padmaja Venugopal quits BJP, expresses intent to return to Congress | ml | 6 / 2 | 13 | 0.86 | happening |
| 138 | 2026-11-20 07:33 | W47 | Yogi Adityanath's mother passes away at age 91 | hi | 6 / 2 | 20 | 0.96 | happening |
| 139 | 2026-11-20 08:24 | W47 | Supreme Court declines separate hearing on recall of split election commissioner verdict | en | 6 / 2 | 8 | 0.94 | statement |
| 140 | 2026-11-21 01:53 | W47 | Magnitude 6.8 earthquake strikes central Peru, tremors felt in Lima | en | 6 / 2 | 11 | 0.96 | happening |
| 141 | 2026-11-21 02:24 | W47 | KL Rahul joins elite list with century in New Zealand | en | 7 / 4 | 15 | 0.68 | statement (scheduled result) |
| 142 | 2026-11-21 04:25 | W47 | FBI investigates suspected breach of criminal information database | en | 6 / 2 | 9 | 0.61 | happening · borderline |
| 143 | 2026-11-22 02:37 | W47 | Nine members of a family die in a road accident in Rajasthan | hi | 7 / 4 | 15 | 0.97 | happening |
| 144 | 2026-11-22 04:18 | W47 | Seven people die in a car-truck collision in Kutch Gujarat | hi | 6 / 3 | 15 | 0.97 | happening |
| 145 | 2026-11-22 15:54 | W47 | FSSAI approves prosecution against Bisleri after water samples test unsafe | en | 7 / 3 | 22 | 0.90 | statement · borderline |
| 146 | 2026-11-22 16:54 | W47 | Eight persons killed in van accident on Tiruchi State Highway | hi | 6 / 4 | 11 | 0.97 | happening |
| 147 | 2026-11-23 09:33 | W48 | Delhi court issues non-bailable warrant against Dhruv Rathee | en | 6 / 2 | 18 | 0.93 | statement · borderline |
| 148 | 2026-11-23 10:14 | W48 | Supreme Court rebukes Bihar judge for convicting police officer | en | 6 / 3 | 14 | 0.60 | statement |
| 149 | 2026-11-24 02:53 | W48 | Magnitude 5.3 earthquake strikes Nepal's Koshi province | en | 6 / 3 | 21 | 0.96 | happening |
| 150 | 2026-11-24 03:23 | W48 | Blair Tickner ruled out of Test series against India | hi | 6 / 3 | 11 | 0.71 | statement |
| 151 | 2026-11-24 06:35 | W48 | Priyansh Arya scores 181 runs in Syed Mushtaq Ali Trophy match | hi | 6 / 3 | 17 | 0.71 | statement (scheduled result) |
| 152 | 2026-11-25 06:30 | W48 | Jennifer Barreto of Puerto Rico wins Miss Universe 2026 crown | ml | 6 / 4 | 12 | 0.95 | statement (scheduled result) |
| 153 | 2026-11-25 09:53 | W48 | Individual injured in armed attack near Pune court | hi | 6 / 3 | 17 | 0.97 | happening |
| 154 | 2026-11-26 02:02 | W48 | Fuel tanker accident on Cairo ring road kills 31 people | hi | 6 / 5 | 13 | 0.98 | happening |
| 155 | 2026-11-26 07:27 | W48 | Supreme Court overturns Bihar decision to free Anand Mohan | hi | 6 / 3 | 10 | 0.95 | happening |
| 156 | 2026-11-26 07:37 | W48 | Supreme Court mandates red warning labels for high-sugar and salt food | hi | 6 / 3 | 23 | 0.92 | happening |
| 157 | 2026-11-26 08:48 | W48 | Sharad Pawar hospitalized in Mumbai after health deteriorates | hi | 7 / 3 | 12 | 0.82 | happening |
| 158 | 2026-11-26 09:59 | W48 | Amitabh Bachchan residence mentioned in threat email to Mumbai officials | en | 7 / 5 | 8 | 0.66 | happening · borderline |
| 159 | 2026-11-27 10:27 | W48 | Cabinet Clears Women's Reservation and 50 Percent Seat Increase | en | 6 / 4 | 19 | 0.80 | statement |
| 160 | 2026-11-28 09:11 | W48 | SC Rejects Plea to Lower Minimum Age for Contesting Elections | en | 6 / 2 | 9 | 0.93 | happening |
| 161 | 2026-11-28 09:31 | W48 | Explosion at a middle school in Afghanistan kills or wounds students | hi | 6 / 2 | 18 | 0.97 | happening |
| 162 | 2026-11-29 02:41 | W48 | Four die in Vishwas Nagar house fire caused by e-rickshaw charger | hi | 6 / 3 | 14 | 0.97 | happening |
| 163 | 2026-11-30 04:07 | W49 | DSP Kamaljeet shot in Jind Haryana | hi | 6 / 4 | 7 | 0.96 | happening |
| 164 | 2026-11-30 05:08 | W49 | 5.5-magnitude earthquake strikes Leh in Ladakh | en | 6 / 2 | 6 | 0.97 | happening |
| 165 | 2026-11-30 05:38 | W49 | Earthquake of magnitude 7.5 strikes near Alaska, tsunami warning issued | en | 6 / 3 | 9 | 0.97 | happening |
| 166 | 2026-11-30 07:30 | W49 | SC refuses to stay Centre’s notification on singing all six stanzas of Vande Mataram | en | 6 / 3 | 17 | 0.92 | happening |
| 167 | 2026-12-01 02:32 | W49 | BJP MP Abhijit Gangopadhyay dies at Delhi hospital | hi | 6 / 4 | 23 | 0.96 | happening |
| 168 | 2026-12-01 05:04 | W49 | Congress MP Prashant Padole injured in road accident in Maharashtra | hi | 7 / 4 | 19 | 0.97 | happening |
| 169 | 2026-12-01 15:52 | W49 | Zakir Naik declared fugitive economic offender by Mumbai court | en | 6 / 3 | 12 | 0.95 | happening |
| 170 | 2026-12-01 18:34 | W49 | Legendary Hollywood Actor Michael Caine Dies At 93 | hi | 6 / 2 | 16 | 0.95 | happening |
| 171 | 2026-12-02 00:37 | W49 | Warren Buffett passes away at 96 | en | 6 / 2 | 20 | 0.95 | happening |
| 172 | 2026-12-02 04:40 | W49 | Congress Leader Shot Dead While Having Tea in Haryana | hi | 6 / 5 | 17 | 0.96 | happening |
| 173 | 2026-12-02 11:08 | W49 | Person writes 'traitor' outside Kanimozhi's house in Delhi | hi | 7 / 2 | 11 | 0.81 | happening · borderline |
| 174 | 2026-12-02 18:36 | W49 | Former gram panchayat president murdered in Aurad shooting | kn | 6 / 3 | 17 | 0.97 | happening |
| 175 | 2026-12-04 06:42 | W49 | Amarinder Singh returns to Congress party after five years | hi | 6 / 5 | 25 | 0.62 | statement · borderline |
| 176 | 2026-12-04 07:22 | W49 | Supreme Court upholds Adani's Dharavi project win, dismisses Seclink challenge | en | 6 / 3 | 9 | 0.94 | happening |
| 177 | 2026-12-05 03:10 | W49 | 22 Dead After Truck Catches Fire In Tunnel In China | en | 6 / 4 | 17 | 0.96 | happening |
| 178 | 2026-12-05 08:35 | W49 | Tiger escapes from Vandalur Zoological Park | hi | 6 / 3 | 19 | 0.90 | happening |
| 179 | 2026-12-06 09:26 | W49 | Israel kills Hamas military chief Nafez Sabih in Gaza strike | hi | 6 / 4 | 12 | 0.96 | happening |
| 180 | 2026-12-07 07:15 | W50 | Supreme Court Allows Bilkis Bano To Intervene In Convicts Appeals | en | 6 / 2 | 14 | 0.94 | statement |
| 181 | 2026-12-08 07:07 | W50 | Lawrence Bishnoi seeks parole after father’s death | en | 6 / 4 | 10 | 0.80 | statement |
| 182 | 2026-12-09 04:37 | W50 | Man Enters Janhvi Kapoor Home And Steals Clothes Worth Rs 50,000 | en | 6 / 4 | 16 | 0.90 | happening |
| 183 | 2026-12-10 05:09 | W50 | Former Punjab minister Laljit Bhullar dies by suicide | en | 7 / 5 | 22 | 0.96 | happening |
| 184 | 2026-12-10 07:32 | W50 | Khan Sir Injured in Car Accident Near Arrah | en | 6 / 2 | 18 | 0.96 | happening |
| 185 | 2026-12-10 11:04 | W50 | Bengal Assembly Passes Resolution To Rename State As Paschimbanga | hi | 6 / 2 | 19 | 0.60 | statement |
| 186 | 2026-12-10 12:51 | W50 | WFI suspends Vinesh Phogat for six months over disciplinary violations | hi | 6 / 5 | 15 | 0.90 | statement · borderline |
| 187 | 2026-12-11 10:36 | W50 | Beloved viral monkey Punch passes away in Japan | en | 6 / 2 | 12 | 0.95 | happening |

## Appendix B — the 49 must-hits (constructed, not ratified)

| # | first observed (UTC) | headline | outlets / langs in 3 h | fired? | minutes from first observed to firing | why it did not fire (from current data) |
|---|---|---|---|---|---|---|
| 1 | 2026-10-08 02:10 | Actor Nana Patekar passes away at age 75 | 26 / 13 | yes | 11 |  |
| 2 | 2026-10-11 11:45 | IndiGo Flight Makes Emergency Landing After Power Bank Catches Fire | 20 / 6 | yes | 36 |  |
| 3 | 2026-10-06 05:40 | Harmanpreet Kaur steps down as India captain | 18 / 10 | yes | 22 |  |
| 4 | 2026-10-06 10:55 | Attacks must end: MEA says 11 Indian crew members injured | 17 / 6 | yes | 38 |  |
| 5 | 2026-10-06 17:05 | Earthquake tremors felt in Delhi-NCR and North India | 14 / 5 | yes | 19 |  |
| 6 | 2026-10-13 12:30 | L. Murugan resigns from Union Minister post | 22 / 7 | yes | 21 |  |
| 7 | 2026-10-15 05:45 | Supreme Court Upholds Quashing of Tamil Nadu Reservation for Muslim Converts | 21 / 8 | yes | 71 |  |
| 8 | 2026-10-14 10:55 | Meerut Court Sentences Muskan and Sahil to Death in Murder Case | 20 / 9 | no | — | first report clock 11.7 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 9 | 2026-10-14 04:50 | Air India Flight Makes Emergency Landing in Jaipur Following Hijack Alert | 17 / 7 | yes | 87 |  |
| 10 | 2026-10-17 11:13 | Abhijeet Dipke of Cockroach Janta Party gets bail | 16 / 9 | no | — | anticipated: its story had 30 outlets 1–72 h earlier |
| 11 | 2026-10-15 02:05 | US teen held with rifle and ammunition over Hindu temple attack plot | 15 / 6 | yes | 50 |  |
| 12 | 2026-10-13 04:20 | Cockroach Janta Party members detained at Jantar Mantar | 15 / 6 | no | — | anticipated: its story had 30 outlets 1–72 h earlier |
| 13 | 2026-10-16 11:35 | Delhi Police detains Abhijit Dipke ahead of Cockroach Janta Party march | 15 / 7 | no | — | anticipated: its story had 30 outlets 1–72 h earlier |
| 14 | 2026-10-17 17:43 | Stampede at Kolkata Durga Puja pandal results in seventeen deaths | 14 / 7 | yes | 24 |  |
| 15 | 2026-10-18 14:48 | Gunmen open fire near actor Tiger Shroff in Mumbai | 14 / 8 | yes | 16 |  |
| 16 | 2026-10-19 06:23 | Three suspects arrested for firing at actor Tiger Shroff in Mumbai | 14 / 10 | no | — | first report clock 3.8 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 27 outlets 1–72 h earlier |
| 17 | 2026-10-23 13:53 | Delhi High Court Dismisses Neha Bora Plea Regarding Police Peace Bond | 14 / 4 | no | — | first report clock 12.1 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 29 outlets 1–72 h earlier |
| 18 | 2026-10-26 06:18 | Sultanpur Court Acquits Rahul Gandhi in Defamation Case | 23 / 9 | no | — | first report clock 5.4 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 8 outlets 1–72 h earlier |
| 19 | 2026-10-26 05:18 | Rahul Gandhi safe after his motorcade vehicles collide on expressway | 21 / 8 | no | — | first report clock 4.3 h before Prism first saw it (dainikbhaskar pubDate), so never inside the 3 h lookback / 2 h window |
| 20 | 2026-10-28 09:48 | Two high-speed trains collide in Spain causing 39 deaths | 17 / 8 | yes | 22 |  |
| 21 | 2026-10-26 10:58 | Former Minister Anbil Mahesh Arrested for Rs. 100 Crore Fraud | 16 / 5 | yes | 53 |  |
| 22 | 2026-11-03 04:22 | One killed two injured as helicopters collide near Mount Everest | 21 / 9 | yes | 19 |  |
| 23 | 2026-11-02 09:48 | Supreme Court permits green crackers in Delhi-NCR with restrictions | 18 / 6 | no | — | first report clock 12.1 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 11 outlets 1–72 h earlier |
| 24 | 2026-11-05 05:57 | Three-story building under construction collapses in Delhi's Chawri Bazaar | 17 / 8 | yes | 20 |  |
| 25 | 2026-11-05 10:52 | Cristiano Ronaldo Announces Retirement From International Football | 16 / 8 | yes | 18 |  |
| 26 | 2026-11-03 04:57 | Seafarer killed in attack on Indian-flagged cargo vessel off Oman coast | 15 / 5 | no | — | anticipated: its story had 24 outlets 1–72 h earlier |
| 27 | 2026-11-06 09:02 | Fire breaks out in four coaches of Karmabhoomi Express in Patiala | 14 / 7 | no | — | first report clock 12.0 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 28 | 2026-11-02 17:04 | Massive explosion in Visakhapatnam sparks fire | 14 / 4 | yes | 57 |  |
| 29 | 2026-11-11 02:57 | Six coaches of Kolkata-Sairang Express derail in Assam | 24 / 9 | yes | 17 |  |
| 30 | 2026-11-11 09:22 | Terrorists attack CRPF patrol in Kulgam Jammu and Kashmir | 22 / 8 | no | — | first report clock 12.0 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 31 | 2026-11-12 03:52 | Bodies of two missing SPOs found in Kishtwar forest | 21 / 8 | no | — | anticipated: its story had 12 outlets 1–72 h earlier |
| 32 | 2026-11-11 06:57 | Air India Kolkata to Mumbai flight receives hijack threat | 14 / 5 | yes | 19 |  |
| 33 | 2026-11-17 09:33 | Mahendra Singh Dhoni retires from IPL as player becomes CSK mentor | 21 / 10 | yes | 21 |  |
| 34 | 2026-11-16 08:13 | Supreme Court grants bail to two convicts in Bilkis Bano case | 20 / 7 | no | — | first report clock 12.1 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 35 | 2026-11-19 10:03 | TVK MLA V.S. Babu dies at 75 | 20 / 8 | no | — | first report clock 11.0 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 3 outlets 1–72 h earlier |
| 36 | 2026-11-17 02:43 | Bus plunges into 100-metre-deep gorge in Uttarakhand, 20 passengers rescued | 18 / 8 | yes | 36 |  |
| 37 | 2026-11-20 06:43 | Yogi Adityanath's mother passes away at age 91 | 16 / 8 | yes | 50 |  |
| 38 | 2026-11-20 08:28 | Supreme Court stays lamp lighting in Thiruparankundram except on Karthigai Deepam | 15 / 5 | no | — | first report clock 11.8 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window; anticipated: its story had 7 outlets 1–72 h earlier |
| 39 | 2026-11-24 02:03 | Magnitude 5.3 earthquake strikes Nepal's Koshi province | 19 / 7 | yes | 50 |  |
| 40 | 2026-11-25 07:53 | Supreme Court grants relief to Rahul Gandhi regarding asset investigation | 15 / 5 | no | — | anticipated: its story had 24 outlets 1–72 h earlier |
| 41 | 2026-11-26 06:03 | Supreme Court mandates red warning labels for high-sugar and salt food | 14 / 4 | yes | 94 |  |
| 42 | 2026-12-01 02:23 | BJP MP Abhijit Gangopadhyay dies at Delhi hospital | 21 / 8 | yes | 9 |  |
| 43 | 2026-12-02 11:48 | Rohit Pawar Resigns from Party Posts Over Stand on Delimitation Bill | 18 / 7 | no | — | anticipated: its story had 29 outlets 1–72 h earlier |
| 44 | 2026-12-01 23:38 | Warren Buffett passes away at 96 | 16 / 7 | yes | 60 |  |
| 45 | 2026-11-30 08:08 | Marco Jansen retires from IPL with immediate effect | 16 / 8 | no | — | first report clock 11.7 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 46 | 2026-11-30 06:58 | Dumper overturns on bus in Satna killing eight people | 15 / 8 | no | — | first report clock 11.0 h before Prism first saw it (amarujala pubDate), so never inside the 3 h lookback / 2 h window |
| 47 | 2026-12-01 04:03 | Congress MP Prashant Padole injured in road accident in Maharashtra | 15 / 7 | yes | 61 |  |
| 48 | 2026-12-10 04:33 | Former Punjab minister Laljit Bhullar dies by suicide | 19 / 10 | yes | 37 |  |
| 49 | 2026-12-10 07:18 | Khan Sir Injured in Car Accident Near Arrah | 16 / 7 | yes | 14 |  |
