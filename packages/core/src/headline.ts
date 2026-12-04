/** The fields of a record the byline reads; the API's EventDetail carries more. */
export interface BylineOf {
  headline_by?: string | null;
  sources: { source_name: string }[];
}

/**
 * The byline under a ticket's headline (founder decision 1b, 2026-09-17):
 * whose words the title is. Prism's headline is written from the reports
 * and says so; otherwise the title is the first report's own headline, and
 * the byline names that outlet so the reader knows they are reading one
 * outlet's words. Every outlet's own headline is under Sources either way.
 */
export function headlineByline(e: BylineOf): string {
  const n = e.sources.length;
  const reports = `${n} ${n === 1 ? "report" : "reports"}`;
  if (e.headline_by === "prism") return `Headline by Prism · from ${reports}`;
  const first = e.sources[0]?.source_name;
  return first ? `Headline as filed by ${first} · ${reports}` : `Headline as filed · ${reports}`;
}
