// The brief, one sentence per point. Intl.Segmenter (and the regex fallback)
// break after "N." in "N. Chandrasekaran" and after "Rs." — an initial or an
// abbreviation is not the end of a sentence, and a point that ends "…of N."
// with the next beginning "Chandrasekaran as…" read as a bug on the record
// (founder, 2026-09-21). Segments that end on one are glued to the next.
const NOT_AN_END = /(?:^|[\s(“"'])(?:[A-Z]|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|Nos|Rs|Re|vs|Lt|Col|Gen|Maj|Capt|Sgt|Hon|Rev|Fr|Smt|Shri|Md|Adv|Justice|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Inc|Ltd|Pvt|Co|Corp|Govt|Dept|Univ|approx|est)\.$/;

// Where there is no Intl.Segmenter: Hermes (the app) and Firefox before 125.
// These follow the segmenter's rules, so both engines cut news prose into the
// same points:
// - ! ? । ॥ ۔ ؟ end a sentence wherever they stand, with any closing quote or
//   bracket, unless more punctuation follows ("(why?).", "“Is it?”, he asked").
// - A full stop ends one only before white space or the end of the line, so
//   "2.5", "81,234.56", "U.S." and "example.com" stay whole; and not when the
//   next word, across any figures, is lower-case ("i.e. the repo rate",
//   "Sec. 144 in the district"). That also joins "Five died. 12 were hurt."
//   on both engines.
// - A line break ends one (sentences() cuts the lines first).
// Where they knowingly differ: the segmenter also cuts at a full stop with no
// space after it when a letter outside Latin follows ("पी.वी. सिंधु").
// No lookbehind (Safari before 16.4 cannot parse one and the module would not
// load) and no \p{L} (not yet tried on Hermes): letters are named by range.
const STOP = "!?।॥۔؟";
const CLOSE = `["'’”‘“)\\]]*`; // ‘ and “ close a quote in Urdu
const CARRIES_ON = `${CLOSE}\\s[^A-Za-z\\u00C0-\\u1FFF\\u2C00-\\uFFFF.${STOP}]*[a-z]`;
const WITHOUT_SEGMENTER = new RegExp(
  `\\S.*?(?:[${STOP}]+(?!${CLOSE}[.,;:${STOP}])${CLOSE}|\\.(?!${CARRIES_ON})${CLOSE}(?=\\s|$)|$)`,
  "g",
);

export function sentences(text: string): string[] {
  let raw: string[];
  try {
    const seg = new Intl.Segmenter("en", { granularity: "sentence" });
    raw = [...seg.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  } catch {
    raw = text.split(/[\n\r\u2028\u2029]+/).flatMap((line) => line.match(WITHOUT_SEGMENTER) ?? []).map((s) => s.trim()).filter(Boolean);
  }
  const out: string[] = [];
  for (const s of raw) {
    const prev = out[out.length - 1];
    if (prev !== undefined && NOT_AN_END.test(prev)) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}
