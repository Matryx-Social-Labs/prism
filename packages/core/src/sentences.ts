// The brief, one sentence per point. Intl.Segmenter (and the regex fallback)
// break after "N." in "N. Chandrasekaran" and after "Rs." — an initial or an
// abbreviation is not the end of a sentence, and a point that ends "…of N."
// with the next beginning "Chandrasekaran as…" read as a bug on the record
// (founder, 2026-09-21). Segments that end on one are glued to the next.
const NOT_AN_END = /(?:^|[\s(“"'])(?:[A-Z]|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|Nos|Rs|Re|vs|Lt|Col|Gen|Maj|Capt|Sgt|Hon|Rev|Fr|Smt|Shri|Md|Adv|Justice|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Inc|Ltd|Pvt|Co|Corp|Govt|Dept|Univ|approx|est)\.$/;

// Where there is no Intl.Segmenter: Hermes (the app) and Firefox before 125.
// A sentence ends at . ! ? । ॥ ۔ ؟ and any closing quote or bracket, and only
// before white space or the end of the text, so "2.5 per cent", "81,234.56",
// "U.S." and "example.com" stay whole (the regex this replaces cut at every
// full stop: "rose 2." / "5 per cent"). A full stop before a lower-case word
// is not an end either ("i.e. the repo rate"), which is the segmenter's rule.
// No lookbehind: Safari before 16.4 cannot parse one and the module would not load.
const WITHOUT_SEGMENTER = /\S[\s\S]*?(?:(?:[!?।॥۔؟]|\.(?!["'’”)\]]*\s+[a-z]))+["'’”)\]]*(?=\s|$)|$)/g;

export function sentences(text: string): string[] {
  let raw: string[];
  try {
    const seg = new Intl.Segmenter("en", { granularity: "sentence" });
    raw = [...seg.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  } catch {
    raw = (text.match(WITHOUT_SEGMENTER) ?? []).map((s) => s.trim()).filter(Boolean);
  }
  const out: string[] = [];
  for (const s of raw) {
    const prev = out[out.length - 1];
    if (prev !== undefined && NOT_AN_END.test(prev)) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}
