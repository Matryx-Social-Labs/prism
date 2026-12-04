/**
 * How a row on the chart of arcs reads a story's clock.
 *
 * SPAN is the API's day count: calendar days the story covers, inclusive (1
 * for a story that began today), the same query the story page prints, so the
 * row and the page never disagree; null when the API did not count it. A story
 * is STALE when it has not moved in three days: the row keeps its place but
 * prints on a half-weight rule, the way the chart marks a train that has not
 * been updated; a story without a last movement is never stale.
 */
/** The fields of a story the row reads; the API's TrendingStory carries more. */
export interface ArcOf {
  slug: string;
  last_updated_at: string | null;
  days: number | null;
}

export const STALE_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

export function spanDays(s: Pick<ArcOf, "days">): number | null {
  return s.days ?? null; // an API from before `days` sends none: uncounted, not 0
}

export function isStale(s: Pick<ArcOf, "last_updated_at">, now = Date.now()): boolean {
  if (!s.last_updated_at) return false;
  const t = Date.parse(s.last_updated_at);
  return Number.isFinite(t) && now - t > STALE_AFTER_MS;
}

/** A story opens on its own page: its developments by day, their kinds, the
 * latest. A provisional group's page says it implies no chronology. */
export function arcHref(s: Pick<ArcOf, "slug">): string {
  return `/trending/${s.slug}`;
}
