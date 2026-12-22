# Real data for the story page

[`data/stories.js`](data/stories.js) holds four real stories, read from the public API (`api.readprism.news`) on
2026-12-20 at 19:52 UTC. Tracking parameters (`utm_*`, `at_medium`, `at_campaign`) are removed from the links; nothing
else is changed.

## The four stories (counts from the API; per-development figures computed from `stories.js`)

| | Story (its label, shortened) | Developments | Reports | Outlets | Languages | Days | Note |
|---|---|---|---|---|---|---|---|
| long | Russia–Ukraine war | 878 | 1,751 | 33 | 13 | 90 | 601 developments hold 1 report; the biggest holds 27; 549 carry a quote |
| short | UAE delegation meets the Prime Minister | 2 | 2 | 2 | 2 | 2 | the median case: 2 developments, 1 report each, in Malayalam and Hindi |
| one | Gokak taluk Kannada literary conference | 5 | 5 | 1 | 1 | 12 | one source so far, Kannada; not indexed |
| quiet | SC split over the Chief Election Commissioner appointment law | 12 | 42 | 20 | 6 | 18 | nothing new since 2026-10-11 |

Every development headline in these four stories is written by Prism from its reports (`by: "prism"`); the
outlets' own headlines are on the report rows. "Now" for this data is the read time. A reader's state (signed in,
following, a last read, chosen languages) is not in it.
