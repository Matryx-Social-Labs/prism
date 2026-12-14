# T-082 phase 3b-i: measurements of the hub page

> Copied into the repo on 2026-12-14 from the workspace's `.context/t082-p3b/` (`for-docs.md`, `build.md`, `build.json`,
> `medium.md`, `medium.json`, `mut1.md`, `mut1r.md`, `compare.txt`, `critique.md`, `rulings.md`). Scripts and
> screenshots stay there: `hub-sweep.mjs`, `hub-contrast.mjs`, `hub-follow.mjs`, `hub-xss.mjs`, `shoot.mjs`,
> `compare.mjs`, `shots-build/`. Nothing here was measured by the spec writer; every figure is from those files. The
> figures are the build at `c96f9d61`, before the review fix round.

## Method

- **The page.** `docs/design/v3/directions/d/hub.html` with `hub.css` and `ui-hub.js`. Its content is `hub-data.js`,
  which `hub-data.mjs` writes from the API's public replies pulled on 2026-12-14 into `.context/t082-p3b/payloads/`.
  Those payloads are **not tracked** (`.context` is git-excluded), so the generator runs only in that workspace; the
  tracked `hub-data.js` is the page's source of content.
- **The sweep** (`hub-sweep.mjs`, adapted from phase 3a's `sweep.mjs`): Playwright Chromium on the directions folder
  served over http by node. 18 cases × 13 viewports × dark and light × English, Hindi and Urdu: 1,404 loads. Cases:
  entity (and `case=one`, `case=long`, `state=empty`, `follow=on`, `lens=markets`), sector (and empty), subject, state
  (and `case=thin`, empty), states, day (and empty), entity loading, day error, state error. Viewports: 320 × 640,
  360 × 640, 390 × 844, 600 × 900, 768 × 1024, 1024 × 768, 1024 × 900, 1280 × 900, 1440 × 900, 1920 × 900, 844 × 390,
  and 320 × 640 and 768 × 1024 at 200% text. Each load measures console errors, sideways scroll, targets under 44,
  targets under 8 px apart (main and the top bar), pinned height, any "41" (the kit's fixture outlet total) in the
  page's text or an accessible name, sticky elements under 480 px high, and the first row's headline as a share of
  the screen's height.
- **Short medium** (`medium.json`): 6 cases × 600 × 800, 800 × 800, 1000 × 800 × English and Urdu, dark: 36 loads.
- **Contrast** (`hub-contrast.mjs`): 9 cases × 2 themes × English and Urdu × 390 and 1440: 72 pages, every text run.
- **Follow** (`hub-follow.mjs`): the hub's panel and story.html's, the toast.
- **Security** (`hub-xss.mjs`): hub-data.js served with an `<img onerror>` in place of the entity's name and role
  and the state's name; seven more cases send hostile `kind`, `case`, `lang`, `theme` and `lens` values.
- **Other d/ pages** (`compare.mjs`): origin/dev against the tree on 11 pages at 390 and 1440, both themes, element
  rectangles and a pixel diff.

## Results: the sweep

| check | result (1,404 loads) |
|---|---|
| loads with console errors | 0 |
| loads with sideways scroll | 0 (200% text at 320 and 768 included) |
| loads with a target under 44 | 0 |
| loads with targets under 8 px apart | 0 |
| loads with "41" in text or an accessible name | 0 |
| largest pinned sum | 104 at 360 × 640 (limit 128); 0 on loading and error |
| sticky elements under 480 px high | 0 |

Every one of the 18 cases had 78 loads, 0 errors, 0 sideways, 0 small and 0 close targets (`build.md`). Short
medium (36 loads): the same zeros, pinned at most 58.

`node docs/design/v3/tokens-check.mjs`: exit 0. No token was added; `hub.css` defines no custom property.

## Results: contrast

0 text runs under 4.5:1 in 72 pages. The dimmest 5th percentile: 5.83 dark, 5.27 light.

## First row's headline, % of the screen

Dark; English / Hindi / Urdu; limit 40%; bold is a miss. At 1440 × 900 the heading is at the page-heading size,
`fs-8` (the advisor's condition). The states index, the empty cases, loading and error have no row.

| kind | 390 × 844 | 768 × 1024 | 1024 × 768 | 1440 × 900 | 320 × 640 | 844 × 390 |
|---|---|---|---|---|---|---|
| entity | 38.7 / **45.1** / **46.5** | 32.6 / 32.9 / 34 | **48.8 / 49.1 / 50.6** | **41.6 / 41.9 / 43.2** | **59.1 / 59.5 / 61.3** | **86.2 / 86.9 / 89.9** |
| entity, one record | 31.9 / 32.5 / 33.3 | 29 / 29 / 29 | **43.9 / 43.9 / 43.9** | 37.4 / 37.4 / 37.4 | **49.3 / 50.1 / 51.1** | **76.5 / 76.5 / 76.5** |
| entity, long name | **41.2 / 41.2 / 41.8** | 32.7 / 32.7 / 33.2 | **47.7 / 47.7 / 48.4** | **40.7 / 40.7 / 41.3** | **63.5 / 64.3 / 66.2** | **86.2 / 86.3 / 87.7** |
| sector | **42.2 / 42.2 / 44.9** | 35.5 / 35.5 / 37.8 | **51.8 / 53.6 / 58** | **44.2 / 45.7 / 49.5** | **63.7 / 63.8 / 67.3** | **93.8 / 93.8 / 99.7** |
| subject | **42 / 42.1 / 42.7** | 34.8 / 34.8 / 35.4 | **51.7 / 51.7 / 52.4** | **44.1 / 44.1 / 44.7** | **55.4 / 55.5 / 56.3** | **91.9 / 92 / 93.4** |
| state | **42.5 / 43.9 / 50.5** | 31.5 / 31.7 / 32.3 | **43.9 / 43.9 / 44.6** | 37.4 / 37.5 / 38.1 | **66.2 / 68.8 / 86.1** | **83.1 / 83.7 / 85.4** |
| state, thin | **42.5 / 43.9 / 46.9** | 31.5 / 31.7 / 32.3 | **43.9 / 43.9 / 44.6** | 37.4 / 37.5 / 38.1 | **59.5 / 65.4 / 86.1** | **83.1 / 83.7 / 85.4** |
| day | 38.9 / **43** / **45.9** | 30.2 / 30.7 / 31.9 | **40.3 / 41 / 42.5** | 34.4 / 35 / 36.3 | **67.4 / 73.7 / 86** | **71.7 / 73.1 / 84.2** |

`follow=on` and `lens=markets` read the same as the entity row (`build.md`).

Short medium (dark; English / Urdu):

| kind | 600 × 800 | 800 × 800 | 1000 × 800 |
|---|---|---|---|
| entity | **42.6 / 44.3** | **41.8 / 43.6** | **41.8 / 43.6** |
| entity, long name | **40.4 / 41.1** | **41.8 / 42.5** | **41.8 / 42.5** |
| sector | **45.5 / 48.4** | **45.5 / 48.4** | **45.5 / 48.4** |
| subject | **45.3 / 46** | **44.6 / 45.3** | **44.6 / 45.3** |
| state | **42.6 / 46.9** | **40.3 / 41.4** | 37.1 / 37.8 |
| day | 39.7 / **45.7** | 38.6 / **40.8** | 34.7 / 36.8 |

For comparison, the critic's measures of the three comps at 390 in English: entity A 37.7, B 33.9, C 83.2; state A
45.3, B 39.2, C 42.2; day A 39.6, B 37.7, C 46.2 (`critique.md` §2).

## Misses over 40%, and their rulings

The ruling (orchestrator, after the build): the limit is judged at 390 × 844 in English. The fix round tries the cheap
cuts on sector, subject and state; what remains is written here and in DESIGN.md's Open items and carried to 4b, as
Today's misses were.

| miss | numbers | why | ruling |
|---|---|---|---|
| sector, subject, state at 390 (en) | 42.2, 42.0, 42.5 | the h1, the facts line and the section head before row 1; sector and subject also carry the sub-topic line and the chips | fix round: the cheap cuts; the reviewers say which |
| a long name at 390 (en) | 41.2 | the name wraps to more lines even one step down | carried to 4b |
| Hindi and Urdu at 390, every kind | 41.2 to 50.5 (Urdu state 50.5: the desks sentence wraps to four lines) | the sans is taller in hi and ur, so every line grows | carried to 4b; possible fix: fold the desks line into a link |
| 1024 × 768, every kind | 40.3 (day) to 58 (sector, Urdu) | the h1 at `fs-8`, the facts line and the section head; sector and subject add the sub-topics and chips. `fs-7` at 1024 × 768 would save about 9 px | carried to 4b: the cost is the header lines that HIGH 10 keeps on the first screen |
| 1440 × 900: entity, sector, subject | 40.7 to 49.5 | as 1024 × 768 | carried to 4b |
| 320 × 640 and 844 × 390, every kind | 49.3 to 99.7 | the top bar and masthead take 104 px before the h1, so the limit cannot be met without cutting the header | carried to 4b: needs a rule for short screens |
| short medium (600 to 1000 × 800) | entity 41.8 to 44.3, long name 40.4 to 42.5, sector 45.5 to 48.4, subject 44.6 to 46, state 40.3 to 46.9, day 40.8 to 45.7 | as 1024 × 768 (critique MEDIUM 20) | carried to 4b |

## Follow

`hub-follow.mjs` passes every check:
- hub: the panel has no switch; focus goes to `Unfollow`; `Unfollow` returns the control to `Follow` and focus to it;
- story.html: the switch is kept and takes focus;
- the toast reads "Following".

## Security

No handler ran, no element was injected, the hostile text printed literally, and the class fell back to
`hub--entity`. `kind` and `case` are checked against fixed lists; `follow` is only compared; `lang`, `theme`, `state`
and `lens` are allowlisted by the kit; every payload string reaching markup is escaped.

## The day's reveal and the error's retry

- "Show the other {n}" on the largest group: 5 → 135 rows visible, focus on row 6.
- Try again on the state's error: 80 rows drawn, focus on "Reported by two or more outlets".

## Type styles (MEDIUM 16)

The entity hub counted 10 styles at 768 and 1440: the tenth was the Devanagari quote, upright at 19 against the italic
Latin quote at 23. Ruled: a quote in its script's own face is the same style (README 109), so the entity is 9 styles,
inside ruling 7.

## The Marathi quote

The dotted circle under अॅ (U+0905 U+0945) is gone: drawn as ॲ (U+0972) at display only, the data verbatim. Frame:
`.context/t082-p3b/shots-build/marathi-quote-768-light.png`.

## Mutations

Each bug was put back, measured, and restored.
1. The row's accessible-name rewrite broken: "41" in 1 load ("7 of the 41 outlets Prism reads"); restored: 0
   (`mut1.md`, `mut1r.md`).
2. ui.js's Follow opener focusing `[role="switch"]` only: `hub-follow.mjs` 4 FAIL (`null.focus`); restored: all pass.

## What differs from dev

The hub is new: `hub.html`, `hub.css`, `ui-hub.js`, `hub-data.js`, `hub-data.mjs`. One tracked change elsewhere:
`ui.js`, `UI.follow(name, state, plain)` and `UI.followBody(null)` (Unfollow alone) and the opener's focus. Every
other d/ page is unchanged: `compare.mjs` on 11 pages at 390 and 1440, both themes, found the same rectangles and 0
differing pixels, except one record at 1440 light, 8,945 px once and 0 on the rerun (dev against dev is 0: image
timing).

## Carried to 4b

The misses above, outside the fix round's cheap cuts: Hindi and Urdu at 390; the long name at 390; 1024 × 768 and
short medium for every kind; 1440 entity, sector and subject; 320 × 640 and 844 × 390 for every kind. And MEDIUM 21:
D's floating bar on a short page sits mid-screen above the footer, a shell fix.

## How to re-run

From the workspace root (`.context/t082-p3b/` must hold the payloads and the scripts):

```
node docs/design/v3/directions/d/hub-data.mjs      # rewrites hub-data.js from the untracked payloads
node .context/t082-p3b/hub-sweep.mjs build         # 1,404 loads -> build.json, build.md
node .context/t082-p3b/hub-contrast.mjs
node .context/t082-p3b/hub-follow.mjs
node .context/t082-p3b/hub-xss.mjs
node docs/design/v3/tokens-check.mjs               # exit 0
```

`hub-sweep.mjs` takes its label as the first argument and `CASES`, `VPS`, `THEMES` and `LANGS` from the environment
(the short medium is a run labelled `medium` over its own viewports). The scripts load Playwright from the gstack
skill's install (`~/.claude/skills/gstack/node_modules/playwright`). Without the payloads `hub-data.mjs` cannot run;
the tracked `hub-data.js` still opens the page and the other scripts run on it.
