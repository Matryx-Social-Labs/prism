# Open-licensed webfont facts for 11 scripts

Measured 2026-11-25. Sizes = `Content-Length` bytes of the woff2 that `https://fonts.googleapis.com/css2?family=<F>:wght@400..700&display=swap` serves to a Chrome 130 User-Agent, for the `@font-face` block of the named subset; KB = bytes/1000. Static families were requested with `wght@400;700` (or `400` only when no 700 exists) and are shown per weight. Only `wght` was requested, so other axes (wdth, opsz, SOFT, WONK) were not requested and their cost is not measured. Licence, designer, axes and weights are from `fonts.google.com/metadata/fonts` and `github.com/google/fonts` METADATA.pb / OFL.txt (every OFL.txt checked says Version 1.1). Glyph checks were made on the served woff2 with fontTools.

The 11 scripts: Latin (English) · Devanagari (Hindi, Marathi) · Kannada · Tamil · Telugu · Bengali (+Assamese ৰ U+09F0, ৱ U+09F1) · Gujarati · Gurmukhi (Punjabi) · Arabic (Urdu) · Malayalam · Odia.

Verified on the served files: the Bengali subset of Noto Sans Bengali, Noto Serif Bengali, Anek Bangla, Baloo Da 2, Hind Siliguri and Tiro Bangla all contain U+09F0 and U+09F1. The Arabic subset of Noto Nastaliq Urdu, Noto Naskh Arabic, Noto Sans Arabic, Gulzar, IBM Plex Sans Arabic and Baloo Bhaijaan 2 all contain the Urdu letters ٹ ڈ ڑ ں ھ ہ ے ۓ ک ی ۱. Odia (ୱ, କ, ଡ଼) and Gurmukhi checks passed for every Odia/Gurmukhi family listed. Noto Sans' own `devanagari` subset has all 128 U+0900-097F code points and GSUB.

## Sans

| family | scripts covered (of 11) | scripts missing | licence; designer/foundry | variable/static + weights (Google Fonts metadata, first member shown) | woff2 KB per script subset (wght 400..700 variable; static: weight:KB) | source URL |
|---|---|---|---|---|---|---|
| Noto Sans + siblings (Noto Sans Devanagari/Bengali/Gujarati/Gurmukhi/Kannada/Malayalam/Oriya/Tamil/Telugu/Arabic) | all 11 scripts (Urdu only as Noto Sans Arabic, not Nastaliq) | none; Nastaliq style not in this family | SIL OFL 1.1; Google (Noto) | Noto Sans: variable (wdth 62.5..100, wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Noto Sans: Latin 35.9 | Noto Sans: Devanagari 99.3 | Noto Sans Devanagari: Devanagari 120.2 | Noto Sans Bengali: Bengali 107.9 | Noto Sans Gujarati: Gujarati 112.5 | Noto Sans Gurmukhi: Gurmukhi 33.8 | Noto Sans Kannada: Kannada 90.6 | Noto Sans Malayalam: Malayalam 89.4 | Noto Sans Oriya: Odia 98.8 | Noto Sans Tamil: Tamil 50.4 | Noto Sans Telugu: Telugu 123.8 | Noto Sans Arabic: Arabic 166.2 | https://fonts.google.com/specimen/Noto+Sans |
| Anek (Latin, Devanagari, Bangla, Gujarati, Gurmukhi, Kannada, Malayalam, Odia, Tamil, Telugu) | Latin, Devanagari, Bengali(+Assamese), Gujarati, Gurmukhi, Kannada, Malayalam, Odia, Tamil, Telugu (10) | Urdu / Arabic | SIL OFL 1.1; Ek Type | Anek Latin: variable (wdth 75..125, wght 100..800); weights 100,200,300,400,500,600,700,800 | Anek Latin: Latin 44.9 | Anek Devanagari: Devanagari 257.3 | Anek Bangla: Bengali 155.9 | Anek Gujarati: Gujarati 158.9 | Anek Gurmukhi: Gurmukhi 32.2 | Anek Kannada: Kannada 113.4 | Anek Malayalam: Malayalam 66.4 | Anek Odia: Odia 88.9 | Anek Tamil: Tamil 50.9 | Anek Telugu: Telugu 139.7 | https://fonts.google.com/specimen/Anek+Latin |
| Mukta (Mukta, Malar, Vaani, Mahee) | Latin, Devanagari (Mukta), Tamil (Malar), Gujarati (Vaani), Gurmukhi (Mahee) | Kannada, Telugu, Bengali/Assamese, Malayalam, Odia, Urdu | SIL OFL 1.1; Ek Type | Mukta: static; weights 200,300,400,500,600,700,800 | Mukta: Latin 400:13.5/700:14.1; Devanagari 400:61.9/700:68.2 | Mukta Malar: Tamil 400:17.4/700:18.2 | Mukta Vaani: Gujarati 400:55.8/700:62.3 | Mukta Mahee: Gurmukhi 400:12.5/700:12.8 | https://fonts.google.com/specimen/Mukta |
| Hind (Hind, Siliguri, Madurai, Vadodara, Guntur, Mysuru) | Latin, Devanagari, Bengali(+Assamese), Tamil, Gujarati, Telugu, Kannada (7) via the Google Fonts API | Gurmukhi, Malayalam, Odia, Urdu. Hind Jalandhar (Gurmukhi) and Hind Kochi (Malayalam): TTFs + OFL.txt are in github.com/google/fonts (ofl/hindjalandhar, ofl/hindkochi) and the repos itfoundry/hind-jalandhar, hind-kochi exist, but the Google Fonts CSS API returns HTTP 400, the specimen page 404, and neither is in fonts.google.com/metadata/fonts: woff2 size not measured | SIL OFL 1.1; Indian Type Foundry | Hind: static; weights 300,400,500,600,700 | Hind: Latin 400:8.6/700:8.4; Devanagari 400:38.1/700:35.7 | Hind Siliguri: Bengali 400:40.2/700:35.8 | Hind Madurai: Tamil 400:12.6/700:11.9 | Hind Vadodara: Gujarati 400:30.5/700:28.5 | Hind Guntur: Telugu 400:32.3/700:27.8 | Hind Mysuru: Kannada 400:24.0/700:20.2 | https://fonts.google.com/specimen/Hind |
| Baloo 2 (Baloo 2, Bhai 2, Bhaina 2, Chettan 2, Da 2, Paaji 2, Tamma 2, Tammudu 2, Thambi 2, Bhaijaan 2); category Display | all 11 (Urdu only as Baloo Bhaijaan 2 Arabic, not Nastaliq) | none; Nastaliq style not in this family | SIL OFL 1.1; Ek Type | Baloo 2: variable (wght 400..800); weights 400,500,600,700,800 | Baloo 2: Latin 33.1; Devanagari 115.3 | Baloo Bhai 2: Gujarati 127.2 | Baloo Bhaina 2: Odia 80.5 | Baloo Chettan 2: Malayalam 45.5 | Baloo Da 2: Bengali 89.9 | Baloo Paaji 2: Gurmukhi 25.3 | Baloo Tamma 2: Kannada 76.4 | Baloo Tammudu 2: Telugu 87.5 | Baloo Thambi 2: Tamil 38.2 | Baloo Bhaijaan 2: Arabic 38.6 | https://fonts.google.com/specimen/Baloo+2 |
| Inter | Latin | 10 others | SIL OFL 1.1; Rasmus Andersson | Inter: variable (opsz 14..32, wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Inter: Latin 48.4 | https://fonts.google.com/specimen/Inter |
| IBM Plex Sans (+ Devanagari, Arabic) | Latin, Devanagari, Arabic (Urdu letters present, not Nastaliq) | Kannada, Tamil, Telugu, Bengali/Assamese, Gujarati, Gurmukhi, Malayalam, Odia | SIL OFL 1.1; Mike Abbink, Bold Monday | IBM Plex Sans: variable (wdth 75..100, wght 100..700); weights 100,200,300,400,500,600,700 | IBM Plex Sans: Latin 40.2 | IBM Plex Sans Devanagari: Devanagari 400:51.9/700:51.4 | IBM Plex Sans Arabic: Arabic 400:33.5/700:33.6 | https://fonts.google.com/specimen/IBM+Plex+Sans |
| Geist | Latin | 10 others | SIL OFL 1.1; Vercel / Basement Studio (Andrés Briganti, Mateo Zaragoza, Guillermo Rauch, Evil Rabbit, José Rago, Facundo Santana) | Geist: variable (wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Geist: Latin 29.3 | https://fonts.google.com/specimen/Geist |

Note: Noto Sans wdth axis 62.5..100 exists in the family but only wght was requested. Anek has wdth 75..125, not requested. Inter has opsz 14..32, not requested.

## Serif

| family | scripts covered (of 11) | scripts missing | licence; designer/foundry | variable/static + weights (Google Fonts metadata, first member shown) | woff2 KB per script subset (wght 400..700 variable; static: weight:KB) | source URL |
|---|---|---|---|---|---|---|
| Newsreader | Latin | 10 others | SIL OFL 1.1; Production Type | Newsreader: variable (opsz 6..72, wght 200..800); weights 200,300,400,500,600,700,800 | Newsreader: Latin 58.2 | https://fonts.google.com/specimen/Newsreader |
| Noto Serif + siblings (Devanagari, Bengali, Gujarati, Gurmukhi, Kannada, Malayalam, Oriya, Tamil, Telugu) | Latin, Devanagari, Bengali(+Assamese), Gujarati, Gurmukhi, Kannada, Malayalam, Odia (Noto Serif Oriya), Tamil, Telugu (10). Noto Serif Oriya, Gurmukhi and Malayalam all exist on Google Fonts | Urdu / Arabic (use Noto Nastaliq Urdu, see Urdu table) | SIL OFL 1.1; Google (Noto) | Noto Serif: variable (wdth 62.5..100, wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Noto Serif: Latin 36.7 | Noto Serif Devanagari: Devanagari 127.3 | Noto Serif Bengali: Bengali 191.6 | Noto Serif Gujarati: Gujarati 117.9 | Noto Serif Gurmukhi: Gurmukhi 28.3 | Noto Serif Kannada: Kannada 121.8 | Noto Serif Malayalam: Malayalam 57.6 | Noto Serif Oriya: Odia 66.6 | Noto Serif Tamil: Tamil 52.8 | Noto Serif Telugu: Telugu 99.3 | https://fonts.google.com/specimen/Noto+Serif |
| Tiro (Devanagari Hindi, Devanagari Marathi, Bangla, Gurmukhi, Kannada, Tamil, Telugu) | Latin, Devanagari, Bengali(+Assamese), Gurmukhi, Kannada, Tamil, Telugu (7) | Gujarati, Malayalam, Odia, Urdu (no Tiro Gujarati/Malayalam/Odia on Google Fonts) | SIL OFL 1.1; Tiro Typeworks (John Hudson, Fiona Ross, et al.) | Tiro Devanagari Hindi: static; weights 400 | Tiro Devanagari Hindi: Latin 400:19.8; Devanagari 400:63.6 | Tiro Devanagari Marathi: Devanagari 400:62.0 | Tiro Bangla: Bengali 400:54.7 | Tiro Gurmukhi: Gurmukhi 400:12.9 | Tiro Kannada: Kannada 400:44.4 | Tiro Tamil: Tamil 400:15.9 | Tiro Telugu: Telugu 400:57.6 | https://fonts.google.com/specimen/Tiro+Devanagari+Hindi |
| Source Serif 4 | Latin | 10 others | SIL OFL 1.1; Frank Grießhammer (Adobe) | Source Serif 4: variable (opsz 8..60, wght 200..900); weights 200,300,400,500,600,700,800,900 | Source Serif 4: Latin 51.0 | https://fonts.google.com/specimen/Source+Serif+4 |
| Literata | Latin | 10 others | SIL OFL 1.1; TypeTogether | Literata: variable (opsz 7..72, wght 200..900); weights 200,300,400,500,600,700,800,900 | Literata: Latin 39.3 | https://fonts.google.com/specimen/Literata |
| Fraunces | Latin | 10 others | SIL OFL 1.1; Undercase Type, Phaedra Charles, Flavia Zimbardi | Fraunces: variable (SOFT 0..100, WONK 0..1, opsz 9..144, wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Fraunces: Latin 36.6 | https://fonts.google.com/specimen/Fraunces |
| Lora | Latin | 10 others | SIL OFL 1.1; Cyreal | Lora: variable (wght 400..700); weights 400,500,600,700 | Lora: Latin 37.8 | https://fonts.google.com/specimen/Lora |
| Martel | Latin, Devanagari | 9 others | SIL OFL 1.1; Dan Reynolds | Martel: static; weights 200,300,400,600,700,800,900 | Martel: Latin 400:11.7/700:11.9; Devanagari 400:31.2/700:31.6 | https://fonts.google.com/specimen/Martel |
| Eczar | Latin, Devanagari | 9 others | SIL OFL 1.1; Rosetta, Vaibhav Singh | Eczar: variable (wght 400..800); weights 400,500,600,700,800 | Eczar: Latin 26.3; Devanagari 88.2 | https://fonts.google.com/specimen/Eczar |
| Rasa | Latin, Gujarati | 9 others (Rasa is the Gujarati+Latin member; Devanagari is not in it) | SIL OFL 1.1; Rosetta, Anna Giedryś, David Březina | Rasa: variable (wght 300..700); weights 300,400,500,600,700 | Rasa: Latin 47.9; Gujarati 91.2 | https://fonts.google.com/specimen/Rasa |
| Yrsa | Latin | 10 others | SIL OFL 1.1; Rosetta, Anna Giedryś, David Březina | Yrsa: variable (wght 300..700); weights 300,400,500,600,700 | Yrsa: Latin 45.7 | https://fonts.google.com/specimen/Yrsa |

Note: Newsreader has opsz 6..72, Literata opsz 7..72, Source Serif 4 opsz 8..60, Fraunces opsz/SOFT/WONK; none were requested. Tiro has regular + italic only, no bold.

## Urdu

| family | scripts covered (of 11) | scripts missing | licence; designer/foundry | variable/static + weights (Google Fonts metadata, first member shown) | woff2 KB per script subset (wght 400..700 variable; static: weight:KB) | source URL |
|---|---|---|---|---|---|---|
| Noto Nastaliq Urdu | Arabic (Urdu, Nastaliq), Latin | the other 9 | SIL OFL 1.1; Google (Noto) | Noto Nastaliq Urdu: variable (wght 400..700); weights 400,500,600,700 | Noto Nastaliq Urdu: Arabic 239.2; Latin 20.5 | https://fonts.google.com/specimen/Noto+Nastaliq+Urdu |
| Gulzar (Nastaliq + original Latin) | Arabic (Urdu, Nastaliq), Latin | the other 9 | SIL OFL 1.1; Borna Izadpanah, Fiona Ross, Alice Savoie, Simon Cozens | Gulzar: static; weights 400 | Gulzar: Arabic 400:191.8; Latin 400:16.0 | https://fonts.google.com/specimen/Gulzar |
| Noto Naskh Arabic | Arabic (Urdu letters present; Naskh, not Nastaliq), Latin | the other 9 | SIL OFL 1.1; Google (Noto) | Noto Naskh Arabic: variable (wght 400..700); weights 400,500,600,700 | Noto Naskh Arabic: Arabic 94.0; Latin 19.7 | https://fonts.google.com/specimen/Noto+Naskh+Arabic |
| Noto Sans Arabic | Arabic (Urdu letters present; sans, not Nastaliq), Latin | the other 9 | SIL OFL 1.1; Google (Noto) | Noto Sans Arabic: variable (wdth 62.5..100, wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Noto Sans Arabic: Arabic 166.2; Latin 31.4 | https://fonts.google.com/specimen/Noto+Sans+Arabic |

## Mono

| family | scripts covered (of 11) | scripts missing | licence; designer/foundry | variable/static + weights (Google Fonts metadata, first member shown) | woff2 KB per script subset (wght 400..700 variable; static: weight:KB) | source URL |
|---|---|---|---|---|---|---|
| Geist Mono (Latin subset only) | Latin | 10 others | SIL OFL 1.1; Vercel / Basement Studio | Geist Mono: variable (wght 100..900); weights 100,200,300,400,500,600,700,800,900 | Geist Mono: Latin 23.1 | https://fonts.google.com/specimen/Geist+Mono |

## Android system fonts (AOSP)

Source: `platform/frameworks/base/data/fonts/fonts.xml` on android.googlesource.com, branch `android10-release`, tag `android-14.0.0_r1` and `main` (https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml). The file's own header says it is DEPRECATED as the source of installed fonts (device vendors use data/font_fallback.xml, which could not be fetched at that path), so treat it as the AOSP reference, not a guarantee of what an OEM ships. Same script list in all three refs checked.

| family | scripts covered | scripts missing | licence | variable/static + weights | woff2 KB | source URL |
|---|---|---|---|---|---|---|
| Roboto (`sans-serif`) | Latin | Indic and Arabic scripts (fall to the rows below) | Apache 2.0 per AOSP (not verified in this pass) | android10: static files; 14/main: variable Roboto with wght/wdth axes | 0 (system, no download) | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Noto Serif (`serif`) | Latin | Indic scripts via per-script `fallbackFor="serif"` entries below | not verified | static 400/700 + italics | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| DroidSansMono (`monospace`) | Latin | all others | not verified | static 400 | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Devanagari (Hindi, Marathi) | Noto Sans Devanagari 400/500/700 (android10) + Noto Serif Devanagari 400/700 as serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Bengali (Bengali, Assamese) | Noto Sans Bengali 400/500/700 + Noto Serif Bengali 400/700 serif fallback. Assamese ৰ ৱ coverage of the AOSP file itself not measured |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Gujarati | Noto Sans Gujarati 400/700 + Noto Serif Gujarati serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Gurmukhi (Punjabi) | Noto Sans Gurmukhi 400/700 + Noto Serif Gurmukhi serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Kannada | Noto Sans Kannada 400/700 + Noto Serif Kannada serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Malayalam | Noto Sans Malayalam 400/500/700 + Noto Serif Malayalam serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Tamil | Noto Sans Tamil 400/500/700 + Noto Serif Tamil serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Telugu | Noto Sans Telugu 400/700 + Noto Serif Telugu serif fallback |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Odia | Noto Sans Oriya 400/700 only; NO serif fallback entry for Oriya in android10-release or android-14.0.0_r1 (checked) |  | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |
| Urdu (Arabic script) | Noto Naskh Arabic 400/700 (`und-Arab`; UI variant for compact). NO Nastaliq: the string "nastaliq" appears 0 times in fonts.xml of android10-release, android-14.0.0_r1 and main | Nastaliq | Noto = SIL OFL 1.1 | static | 0 | https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android10-release/data/fonts/fonts.xml |

## Complete sets (all 11 scripts)

Totals are for one wght 400..700 variable file per face (no italics, no extra axes). 'Hindi reader' = Latin + Devanagari; 'Kannada reader' = Latin + Kannada. Static-weight families would add one file per weight and are not summed.

### (1) Sans-only systems

**1a. Noto Sans + script siblings + Noto Nastaliq Urdu for Urdu** (every one of the 11 covered; Urdu as Nastaliq):
- Hindi/Marathi: Noto Sans latin 35.9 + Noto Sans devanagari 99.3 = **135.1 KB**  (Noto Sans' own devanagari subset; the sibling Noto Sans Devanagari is 120.2 KB, larger)
- Kannada: Noto Sans latin 35.9 + Noto Sans Kannada kannada 90.6 = **126.4 KB**
- Urdu (Nastaliq): Noto Sans latin 35.9 + Noto Nastaliq Urdu arabic 239.2 = **275.1 KB**  (Noto Sans Arabic instead: 166.2 KB but not Nastaliq)

**1b. Anek (10 scripts) + Noto Nastaliq Urdu for Urdu** (Anek has no Arabic):
- Hindi/Marathi: Anek Latin latin 44.9 + Anek Devanagari devanagari 257.3 = **302.2 KB**
- Kannada: Anek Latin latin 44.9 + Anek Kannada kannada 113.4 = **158.3 KB**

**1c. Baloo 2 family (Display category) + Noto Nastaliq Urdu** (Baloo Bhaijaan 2 Arabic is not Nastaliq):
- Hindi/Marathi: Baloo 2 latin 33.1 + Baloo 2 devanagari 115.3 = **148.3 KB**
- Kannada: Baloo 2 latin 33.1 + Baloo Tamma 2 kannada 76.4 = **109.5 KB**

Not complete on their own: Mukta (5 scripts), Hind (7 via API; Gurmukhi and Malayalam only as repo TTFs), IBM Plex Sans (3), Inter (1), Geist (1).

### (2) Serif headline + sans text

**2a. Noto Serif + Noto Sans (+ Noto Nastaliq Urdu for both voices)** — both faces complete:
- Hindi/Marathi serif: Noto Serif latin 36.7 + Noto Serif Devanagari devanagari 127.3 = **164.0 KB**
- Hindi/Marathi sans: Noto Sans latin 35.9 + Noto Sans devanagari 99.3 = **135.1 KB**
  Hindi reader total = **299.1 KB**
- Kannada serif: Noto Serif latin 36.7 + Noto Serif Kannada kannada 121.8 = **158.5 KB**
- Kannada sans: Noto Sans latin 35.9 + Noto Sans Kannada kannada 90.6 = **126.4 KB**
  Kannada reader total = **284.9 KB**

**2b. Newsreader (Latin headlines) + Noto Serif script siblings (Indic headlines) + Anek (text) + Noto Nastaliq Urdu; Geist Mono for provenance** (Anek has no Arabic, Newsreader no Indic):
- Hindi/Marathi: Newsreader latin 58.2 + Noto Serif Devanagari devanagari 127.3 + Anek Latin latin 44.9 + Anek Devanagari devanagari 257.3 = **487.6 KB**; with Geist Mono latin 23.1 KB = **510.7 KB**
- Kannada: Newsreader latin 58.2 + Noto Serif Kannada kannada 121.8 + Anek Latin latin 44.9 + Anek Kannada kannada 113.4 = **338.2 KB**; with Geist Mono latin = **361.3 KB**

**2c. Mixed: Tiro (static 400, serif headline, 7 scripts) + Noto Serif for Gujarati/Malayalam/Odia + Noto Sans text + Noto Nastaliq Urdu** (Tiro has no bold, no Gujarati/Malayalam/Odia):
- Hindi/Marathi: Tiro Devanagari Hindi latin 19.8 + Tiro Devanagari Hindi devanagari 63.6 + Noto Sans latin 35.9 + Noto Sans devanagari 99.3 = **218.5 KB**
- Kannada: Tiro Kannada latin 17.5 + Tiro Kannada kannada 44.4 + Noto Sans latin 35.9 + Noto Sans Kannada kannada 90.6 = **188.4 KB**

(Tiro rows use the Latin subset of that Tiro sibling, 400 only.)

## Surprises

- Every family checked is SIL OFL 1.1; no non-OFL licence found.
- Anek Devanagari is 257.3 KB and Anek Telugu 139.7 KB, versus Noto Sans Devanagari 120.2 and Noto Sans Telugu 123.8 KB.
- Noto Nastaliq Urdu arabic subset is 239.2 KB and Gulzar 191.8 KB (static 400 only); the smallest Urdu file is Noto Naskh Arabic 94.0 KB, but it is Naskh.
- Hind Jalandhar/Kochi are in the google/fonts repo but not served by the API (CSS 400, specimen 404, absent from the metadata list).
- Tiro has no Gujarati, Malayalam or Odia; Mukta lacks Kannada, Telugu, Bengali, Malayalam, Odia.
- Android: Odia has no serif fallback; Urdu has Naskh only, no Nastaliq, so a Nastaliq readership needs a web font.
