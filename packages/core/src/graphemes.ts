// One character as a reader counts them: a base with its marks and joiners,
// and the letter a conjunct-forming virama ties on ("प्र", "ಪ್ರ", "स्क"). A
// cut anywhere else leaves a consonant with its virama hanging, or a vowel
// sign with nothing to sit on.
//
// Not Intl.Segmenter: Hermes (the app) has none, and where there is one it
// still cuts Kannada and Gurmukhi at the virama ("ಪ್ರಜಾವಾಣಿ" → "ಪ್", ICU 78),
// so one rule of our own gives the web and the app the same cut. The viramas
// are named: Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Telugu, Kannada,
// Malayalam. Tamil's pulli is not among them — "ழ்" is a whole letter (so
// its two ligatures, "க்ஷ" and "ஸ்ரீ", can be cut: each half still is one). A
// non-joiner after a virama asks for the virama to show, so the cut after it
// is a real one; a joiner asks for the half form and keeps the next letter.
// A literal, so the app's compiler checks it at build time.
// An emoji keeps its skin tone.
// ponytail: a flag or an emoji family may be cut between its emoji (never
// inside one); add those sequences if quotes start to carry them.
const CLUSTER = /\P{M}(?:[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0C4D\u0CCD\u0D4D]\u200D?\p{L}|[\p{M}\u200C\u200D\u{1F3FB}-\u{1F3FF}])*|\p{M}+/gu;

/** The text as whole characters; joined, they are the text again. */
export function clusters(text: string): string[] {
  return text.match(CLUSTER) ?? [];
}

/** The whole characters from the start that fit in `max` UTF-16 units. */
export function clip(text: string, max: number): string {
  let end = 0;
  for (const c of clusters(text)) {
    if (end + c.length > max) break;
    end += c.length;
  }
  return text.slice(0, end);
}
