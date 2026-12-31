import { languagesOf, publishers } from "./coverage";
import { clusters } from "./graphemes";

/** Pure helpers on the reports: an outlet's fallback code, the [n] index, the languages not yet read. */
export function fallbackCode(name: string | null | undefined): string {
  const words = (name ?? "").replace(/[—–]/g, " ").split(/\s+/).filter((w) => w && !/^(the|of|news|&|and)$/i.test(w));
  if (words.length === 0) return "?";
  // Whole characters: two UTF-16 units of "ಪ್ರಜಾವಾಣಿ" are a consonant and a hanging virama.
  const letters = words.length === 1 ? clusters(words[0]).slice(0, 2) : words.slice(0, 3).map((w) => clusters(w)[0]);
  return letters.join("").toUpperCase();
}

/** Keep the first API position for [n], even if a report is repeated. */
export function indexSources(sources: readonly { article_id: string }[]): Map<string, number> {
  const index = new Map<string, number>();
  sources.forEach(({ article_id }, i) => {
    if (article_id?.trim() && !index.has(article_id)) index.set(article_id, i + 1);
  });
  return index;
}

/** Fields of a SourceRef used for counting and publication times. */
export interface ReadingSource {
  article_id: string;
  source_slug: string;
  publisher?: string | null;
  language?: string | null;
  published_at: string | null;
}

/** The same mastheads as common/outlets.publishers_of, before any display limit.
 * Language totals still use every news report, including unregistered editions.
 */
export function coverageSources<T extends Pick<ReadingSource, "publisher" | "source_slug">>(reports: readonly T[]) {
  const news = reports.filter((s) => s.source_slug !== "nvd" && s.source_slug !== "cisa_kev");
  const registered = news.filter((s) => s.publisher);
  const hasPublisher = registered.length > 0;
  return { news, feeds: hasPublisher ? registered : news, hasPublisher };
}

/** One row per article, before any display sorting or grouping by masthead. */
export function reportEvidence(sources: readonly ReadingSource[] | null | undefined) {
  const index = indexSources(sources ?? []);
  const reports = sources?.filter((s, i) => index.get(s.article_id) === i + 1) ?? [];
  const { news, feeds, hasPublisher } = coverageSources(reports);
  const outlets = feeds.map((s) => ({ publisher: s.publisher || s.source_slug }));
  // An explicit language survives missing publisher metadata. Only registered
  // feeds get the server's English fallback when no language is supplied.
  const tagged = news.filter((s) => s.publisher || s.language).map((s) => ({ language: s.language ?? null }));
  const times = reports.map((s) => s.published_at)
    .filter((t): t is string => !!t && Number.isFinite(Date.parse(t)))
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    index,
    reports: sources ? reports.length : null,
    outlets: sources && outlets.every((s) => s.publisher) ? publishers(outlets).length : null,
    languages: sources && (hasPublisher || tagged.length === news.length) ? languagesOf(tagged).length : null,
    first: times[0] ?? null,
    latest: times.at(-1) ?? null,
  };
}

// The most-read Indian languages, largest first: a language here with no
// outlet yet is a gap in the record, and the page says so.
export const INDIAN_LANGUAGES = ["hi", "bn", "mr", "te", "ta", "gu", "ur", "kn", "or", "ml", "pa", "as"];

export function missingLanguages(feeds: readonly { language?: string | null }[]): string[] {
  const read = new Set(feeds.map((f) => f.language));
  return INDIAN_LANGUAGES.filter((code) => !read.has(code));
}
