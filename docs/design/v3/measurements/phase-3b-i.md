# T-082 phase 3b-i: measurements of the hub page

The 14 December build is the baseline (original build `c96f9d61`, before the review fixes). Its evidence is in
`.context/t082-p3b/` (`build.md`, `medium.md`, `mut1.md`, `mut1r.md`, `compare.txt`, `critique.md`).
The 21 December fix round is in `before.md`, `fixfinal.md` and the day rerun `fixday.md` in the same folder.
The later four-language figures below come from the local review-fix sweep (`.context/tmp/hub-fix/sweep.json` and
`sweep.txt`), before the final pager naming and focus-ring changes. The later focused checks are recorded separately.

## Method

- **The page.** `docs/design/v3/directions/d/hub.html`, served from this checkout. The tracked `hub-data.js` is a
  static snapshot of API replies captured 2026-12-14. `hub-data.mjs` needs the untracked payloads in
  `.context/t082-p3b/payloads/`. A checkout can open the tracked snapshot directly.
- **The sweep.** Local Chromium, 18 cases (six kinds plus one record, long name, thin state, empty, loading, error,
  followed and lens cases), 13 viewports, both themes and English, Hindi, Kannada and Urdu. Widths ran from 320 to
  1920, including 844 × 390 and root text forced to 200% at 320 × 640 and 768 × 1024. The script waits for fonts
  and checks the rendered language, theme and root size. It reads the first headline before scrolling and the
  pinned height after scrolling. Gaps are between measured controls in the hub and top bar.
- **Contrast.** Local Chromium, 144 pages across both themes, four languages and the phone and desktop sizes
  (`contrast.log`). The text sample reports the 5th percentile by theme.
- **Shared pages.** The local `compare.mjs` sweep compares the other d/ pages with the saved `origin/dev` copy,
  using measured rectangles and pixel diffs.

## Results

| check | review-fix sweep (1,872 loads) |
|---|---|
| loads with console errors or sideways scroll | 0 |
| loads with a measured target under 44 px or gap under 8 px | 0 |
| loads with the fixture "41" in page text or an accessible name | 0 |
| largest pinned sum | 104 px (limit 128) |
| loads with a sticky element under 480 px high | 0 |

Contrast had 0 text runs below AA. The dimmest 5th-percentile values were 5.83:1 in dark and 5.27:1 in light.
The later entity facts-link focus check reported 48 rings measured and 0 clipped (`rings-green.log`).
The separate adverse-content run checked 64 cases with no clipping failures or console errors (`adverse-final.log`).

## First row's headline, % of the screen

Dark, in the order English / Hindi / Kannada / Urdu. Bold is past 40%. The state index, empty cases, loading
and error have no story headline. The followed and lens cases match the entity's first headline.

| kind | 390 × 844 | 768 × 1024 | 1024 × 768 | 1440 × 900 | 320 × 640 | 844 × 390 |
|---|---|---|---|---|---|---|
| entity | 35.3 / 39.4 / **40.6** / **41.6** | 28.5 / 29.2 / 29.2 / 31.2 | **42.4** / **43.4** / **43.4** / **45.8** | 36.2 / 37.0 / 37.0 / 39.1 | **52.8** / **53.6** / **57.9** / **56.3** | **75.2** / **77.2** / **77.2** / **82.5** |
| entity, one record | 30.0 / 30.7 / 35.6 / 32.1 | 25.5 / 26.0 / 26.0 / 26.9 | 38.5 / 39.2 / 39.2 / 40.0 | 32.9 / 33.4 / 33.4 / 34.2 | **46.1** / **47.0** / **47.0** / **48.3** | **67.6** / **68.9** / **68.9** / **71.1** |
| entity, long name | 38.8 / 38.8 / **42.6** / 39.7 | 30.7 / 30.7 / 30.7 / 31.5 | **42.3** / **45.1** / **45.1** / **46.1** | 36.1 / 38.5 / 38.5 / 39.4 | **60.4** / **61.2** / **61.2** / **63.4** | **75.7** / **77.1** / **81.2** / **83.2** |
| sector | 39.7 / 39.7 / 39.7 / **42.5** | 29.9 / 29.9 / 29.9 / 31.7 | **44.3** / **46.0** / **46.0** / **49.8** | 37.8 / 39.3 / 39.3 / **42.5** | **60.4** / **60.5** / **70.3** / **64.2** | **79.0** / **79.0** / **79.0** / **83.7** |
| subject | 36.2 / 36.8 / 36.8 / 38.5 | 30.6 / 31.2 / 31.2 / 32.5 | **45.3** / **46.0** / **46.0** / **47.5** | 38.6 / 39.2 / 39.2 / **40.6** | **47.7** / **48.6** / **67.0** / **64.8** | **80.9** / **82.3** / **82.3** / **85.9** |
| state | 39.2 / **40.6** / **47.3** / **47.5** | 28.1 / 28.8 / 28.8 / 30.3 | 38.5 / 39.2 / 39.2 / **40.8** | 32.9 / 33.5 / 33.5 / 34.8 | **63.4** / **66.1** / **66.1** / **83.6** | **74.2** / **76.1** / **76.1** / **80.0** |
| state, thin | 39.2 / **40.6** / **40.6** / **43.9** | 28.1 / 28.8 / 28.8 / 30.3 | 38.5 / 39.2 / 39.2 / **40.8** | 32.9 / 33.5 / 33.5 / 34.8 | **55.1** / **69.8** / **69.8** / **83.6** | **74.2** / **76.1** / **76.1** / **80.0** |
| day | 35.9 / 40.0 / 40.0 / **42.9** | 28.6 / 29.2 / 29.2 / 30.3 | 38.2 / 38.9 / 38.9 / **40.5** | 32.6 / 33.2 / 33.2 / 34.5 | **58.4** / **64.6** / **68.9** / **76.9** | **75.7** / **77.1** / **77.1** / **80.1** |

The English figures at 390 and 1440 are within 40%, including the one-record and long-name cases. The 390
English baseline for entity, sector, subject, state and day was 38.7%, 42.2%, 42.0%, 42.5% and 38.9%.

## Misses over 40%, and their rulings

The ruling judges the limit at 390 × 844 in English. Phase 4b carries these remaining misses.

| frame | what exceeds 40% |
|---|---|
| 390 × 844 | Hindi state and thin state (40.6%). Kannada entity, long entity, state and thin state (40.6–47.3%). Urdu entity, sector, state, thin state and day (41.6–47.5%). |
| 1024 × 768 | Entity, long entity, sector and subject in all four languages (42.3–49.8%). Urdu state and thin state (40.8%) and day (40.5%). |
| 1440 × 900 | Urdu sector (42.5%) and subject (40.6%). |
| 320 × 640 and 844 × 390 | Every measured story-bearing case (46.1–83.6% and 67.6–85.9% respectively). The shell and heading take a larger share of short screens. |

The short-medium baseline below is carried to 4b for a fresh measure. It predates the fix round.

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

## Follow

`hub-follow.mjs` passes every check:
- hub: the panel has no switch; focus goes to `Unfollow`; `Unfollow` returns the control to `Follow` and focus to it;
- story.html: the switch is kept and takes focus;
- the toast reads "Following".

## Security

No handler ran, no element was injected, the hostile text printed literally, and the class fell back to
`hub--entity`. `kind` and `case` are checked against fixed lists; `follow` is only compared; `lang`, `theme`, `state`
and `lens` are allowlisted by the kit; every payload string reaching markup is escaped.

The review-fix state check also saw a lit Following rim while the shared panel was open, and the kit's 1 px
Unfollow edge (`states.log`). The Hub's regression test covers the lit rim on retry and focus on a late font
refit. An empty entity can still put Follow on its own line at 390.

## Day, scope and language

The day reveal opened the largest group from 5 to 135 rows and focused row 6. Try again on the state's error
focused "Reported by two or more outlets". The regression tests cover both pager landmarks, the dated link
names, the unread and counted-empty forms, and the Kannada fallback with a visible language label. The local
Kannada scope check recorded 60 rows on All and 4 for Karnataka, with "4 of the latest 60" in the status line.

## Type styles (MEDIUM 16)

The entity hub counted 10 styles at 768 and 1440: the tenth was the Devanagari quote, upright at 19 against the italic
Latin quote at 23. Ruled: a quote in its script's own face is the same style (README 109), so the entity is 9 styles,
inside ruling 7.

## The Marathi quote

The dotted circle under अॅ (U+0905 U+0945) is gone: drawn as ॲ (U+0972) at display only, the data verbatim. Frame:
`.context/t082-p3b/shots-build/marathi-quote-768-light.png`.

## Other direction D pages

The Hub uses a generated, scoped subset of the controls stylesheet. The other 154 frames kept their measured
rectangles in the local review-fix comparison. Small raster differences also appeared in repeated baseline
captures. The detailed pixel results are in `compare.log` and `recheck.log`.

## How to re-run

From the repository root, with the npm workspaces installed:

```sh
npm run check:tokens -w prism-web
node --test docs/design/v3/directions/d/hub.test.mjs
node docs/design/v3/directions/d/hub-controls.mjs --check
```

The token script checks the v3 tokens, the interaction specs and the generated Hub stylesheet. After changing
`interaction/prototype.css`, run `node docs/design/v3/directions/d/hub-controls.mjs` to refresh the Hub stylesheet,
then run the check again. The local sweep and contrast scripts use a checkout-local server and live only in
the workspace evidence folder. The data generator is a separate command, `node docs/design/v3/directions/d/hub-data.mjs`.
Regenerating from the captured payloads in a scratch copy matched the tracked `hub-data.js` byte for byte.

Phase 4a carries the floating bar on a short empty page and real web accessibility checks. Phase 4b carries
the density misses, cold read and design review. Device checks and the live API conditions are in the
[Hub page notes](../pages/hub.md).
