// The brief, one sentence per point, by one rule on every engine: no
// Intl.Segmenter, because Hermes (the app) has none and ICU's rule cuts a name
// at an inner full stop when a letter outside Latin follows ("पी.वी. सिंधु").
//
// An initial, a dotted abbreviation or a title is not the end of a sentence:
// a point that ends "…of N." with the next beginning "Chandrasekaran as…" read
// as a bug on the record (founder, 2026-09-21). Segments that end on one are
// glued to the next. A dotted abbreviation is two or more single letters, each
// with its stop, in any script ("U.S.", "V.M.", "पी.वी.", "மு.க."); it never
// ends a point, so "…in the U.S. India replied." stays one (T-064-d: 16 of 579
// briefs had a name cut at its initials, none ended on one).
// \p{L} and \p{M}: compiles on the Hermes compiler; not yet run on a device (T-070/T-072).
const NOT_AN_END = /(?:^|[\s(“"'])(?:[A-Z]|(?:\p{L}\p{M}*\.)+\p{L}\p{M}*|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|Nos|Rs|Re|vs|Lt|Col|Gen|Maj|Capt|Sgt|Hon|Rev|Fr|Smt|Shri|Md|Adv|Justice|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Inc|Ltd|Pvt|Co|Corp|Govt|Dept|Univ|approx|est)\.$/u;

// A full stop before a figure ends a point ("Five died. 12 were hurt."), unless
// the word before it numbers what follows ("Sec. 144", "Art. 370"). "No." and
// "Rs." are in NOT_AN_END, capitalised only: "He said no. 12 were hurt." is two.
// ponytail: a fixed list, so an abbreviation not on it cuts before its figure;
// add the word here when a real brief shows one.
const NUMBERS_THE_NEXT = /(?:^|[\s(“"'])(?:Sec|Art|Cl|Ch|Vol|Para|Fig|Pg|pp)\.$/i;

// - ! ? । ॥ ۔ ؟ end a sentence wherever they stand, with any closing quote or
//   bracket, unless more punctuation follows ("(why?).", "“Is it?”, he asked").
// - A full stop ends one only before white space or the end of the line, so
//   "2.5", "81,234.56" and "example.com" stay whole; and not when the next
//   word is lower-case ("i.e. the repo rate", "Wait... what happened?").
// - A line break ends one (sentences() cuts the lines first).
// No lookbehind (Safari before 16.4 cannot parse one and the module would not
// load).
const STOP = "!?।॥۔؟";
const CLOSE = `["'’”‘“)\\]]*`; // ‘ and “ close a quote in Urdu
const CARRIES_ON = `${CLOSE}\\s[^A-Za-z0-9\\u00C0-\\u1FFF\\u2C00-\\uFFFF.${STOP}]*[a-z]`;
const SENTENCE = new RegExp(
  `\\S.*?(?:[${STOP}]+(?!${CLOSE}[.,;:${STOP}])${CLOSE}|\\.(?!${CARRIES_ON})${CLOSE}(?=\\s|$)|$)`,
  "g",
);

export function sentences(text: string): string[] {
  const raw = text.split(/[\n\r\u2028\u2029]+/).flatMap((line) => line.match(SENTENCE) ?? []).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const s of raw) {
    const prev = out[out.length - 1];
    // Only the tail: testing the whole of a growing point is quadratic (50k "A. " took 18 s).
    // 40 covers "Justice." and a dotted run of a dozen letters with their marks.
    const tail = prev?.slice(-40);
    if (tail !== undefined && (NOT_AN_END.test(tail) || (NUMBERS_THE_NEXT.test(tail) && /^\d/.test(s)))) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}
