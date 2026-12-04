import { clusters } from "./graphemes";

/** Pure helpers on the reports: an outlet's fallback code, the [n] index, the languages not yet read. */
export function fallbackCode(name: string | null | undefined): string {
  const words = (name ?? "").replace(/[—–]/g, " ").split(/\s+/).filter((w) => w && !/^(the|of|news|&|and)$/i.test(w));
  if (words.length === 0) return "?";
  // Whole characters: two UTF-16 units of "ಪ್ರಜಾವಾಣಿ" are a consonant and a hanging virama.
  const letters = words.length === 1 ? clusters(words[0]).slice(0, 2) : words.slice(0, 3).map((w) => clusters(w)[0]);
  return letters.join("").toUpperCase();
}

/** One index for [n], shared by the quotes and the report cards. */
export function indexSources(sources: readonly { article_id: string }[]): Map<string, number> {
  return new Map(sources.map((s, i) => [s.article_id, i + 1]));
}

// The most-read Indian languages, largest first: a language here with no
// outlet yet is a gap in the record, and the page says so.
export const INDIAN_LANGUAGES = ["hi", "bn", "mr", "te", "ta", "gu", "ur", "kn", "or", "ml", "pa", "as"];

export function missingLanguages(feeds: readonly { language?: string | null }[]): string[] {
  const read = new Set(feeds.map((f) => f.language));
  return INDIAN_LANGUAGES.filter((code) => !read.has(code));
}
