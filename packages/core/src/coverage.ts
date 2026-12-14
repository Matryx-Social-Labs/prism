/**
 * The coverage arithmetic: the "k outlets", "k of n monitored outlets" and the
 * split by kind of outlet that every surface prints. Plain TypeScript with no
 * React, Next or browser global in it, so a server component, the web and the
 * app all count the same way. web/src/lib/coverage.ts re-exports it.
 */
export const ORIGINS = ["national", "intl", "regional", "wire"] as const;
export type Origin = (typeof ORIGINS)[number];
export const ORIGIN_LABEL: Record<Origin, string> = {
  national: "English national",
  intl: "International",
  regional: "Indian-language",
  wire: "Wire / agency",
};

/** The fields of an outlet the counting reads; the API's OutletRef carries more. */
export interface Masthead {
  publisher: string;
  origin: string;
  language: string | null;
}

/** Outlets per slot, by masthead: the bar and its legend add up to the "k outlets" beside them. */
export function coverageCounts(outlets: readonly Masthead[]): Record<Origin, number> {
  const c: Record<Origin, number> = { national: 0, intl: 0, regional: 0, wire: 0 };
  for (const o of publishers(outlets)) if (o.origin in c) c[o.origin as Origin] += 1;
  return c;
}

/** Distinct mastheads behind the story: The Hindu's six state feeds count once. */
export function publishers<T extends Pick<Masthead, "publisher">>(outlets: readonly T[]): T[] {
  const seen = new Set<string>();
  return outlets.filter((o) => (seen.has(o.publisher) ? false : (seen.add(o.publisher), true)));
}

export function languagesOf(outlets: readonly Pick<Masthead, "language">[]): string[] {
  const seen: string[] = [];
  for (const o of outlets) {
    const l = o.language ?? "en";
    if (!seen.includes(l)) seen.push(l);
  }
  return seen;
}

/** "9 outlets · 2 languages" — counts, never adjectives. */
export function coverageText(outlets: readonly Masthead[], fallbackCount?: number): string {
  const n = outlets.length ? publishers(outlets).length : (fallbackCount ?? 0);
  const langs = languagesOf(outlets);
  const parts = [`${n} ${n === 1 ? "outlet" : "outlets"}`];
  if (langs.length > 1) parts.push(`${langs.length} languages`);
  return parts.join(" · ");
}

/**
 * "2 of 27 monitored outlets": a story's count is out of the outlets Prism
 * reads, never out of everyone who covered it (the denominator made visible).
 * Without the set's size — an older payload — it stays the bare count, and a
 * total smaller than the count (a feed retired since) is not printed as a
 * fraction that reads as a mistake.
 */
export function monitoredText(count: number, monitored: number | null | undefined): string {
  if (!monitored || monitored < count) return `${count} ${count === 1 ? "outlet" : "outlets"}`;
  return `${count} of the ${monitored} outlets Prism reads`;
}
