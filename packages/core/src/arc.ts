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
export const STALE_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

export function spanDays(s: { days: number | null }): number | null {
  return s.days ?? null; // an API from before `days` sends none: uncounted, not 0
}

export function isStale(s: { last_updated_at: string | null }, now = Date.now()): boolean {
  if (!s.last_updated_at) return false;
  const t = Date.parse(s.last_updated_at);
  return Number.isFinite(t) && now - t > STALE_AFTER_MS;
}

/** A story opens on its own page: its developments by day, their kinds, the
 * latest. A provisional group's page says it implies no chronology. */
export function arcHref(s: { slug: string }): string {
  return `/trending/${s.slug}`;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function canonicalUuid(id: unknown): string | null {
  return typeof id === "string" && UUID.test(id) ? id.toLowerCase() : null;
}

// Story slugs have ASCII prefixes, unlike the Unicode names of entities.
export function isStorySlug(slug: unknown): slug is string {
  return typeof slug === "string" && /^[a-z0-9_-]+$/i.test(slug);
}

type Development = { id: string; first_published_at?: string | null };

export interface ReadingStory<T extends Development = Development> {
  id: string;
  slug: string;
  canonical_slug: string;
  status?: string;
  boundary_status?: string;
  counts: { developments: number };
  next_before: string | null;
  developments: readonly T[];
}

export const publication = (stamp?: string | null) =>
  typeof stamp === "string" && Number.isFinite(Date.parse(stamp)) ? stamp : null;

// Postgres can distinguish two reports in the same millisecond. Date.parse
// drops the last three digits of the API's microsecond timestamps.
function reportTime(stamp: string | null): number {
  if (!stamp) return Infinity;
  const micros = stamp.match(/\.\d{3}(\d{1,3})/)?.[1] ?? "";
  return Date.parse(stamp) * 1000 + Number(micros.padEnd(3, "0"));
}

/** Unfiltered, terminal membership, oldest first. A story selection needs no
 * open record. Record entry must supply the served event UUID, never the seed. */
export function verifiedMembers<T extends Development>(story: ReadingStory<T>, openId?: string, openFirst?: string | null) {
  const id = canonicalUuid(story.id);
  const current = canonicalUuid(openId);
  if (!id || (openId !== undefined && !current) || story.status === "shadow" || story.boundary_status !== "verified") return null;
  const { canonical_slug: slug, developments } = story;
  if (!isStorySlug(slug) || story.next_before !== null || !Array.isArray(developments)) return null;
  if (developments.length < 2 || developments.length !== story.counts?.developments) return null;

  const ids = new Set<string>();
  const members: (Omit<T, "id" | "first_published_at"> & { id: string; first_published_at: string | null })[] = [];
  for (const row of developments) {
    const memberId = canonicalUuid(row?.id);
    if (!memberId || ids.has(memberId)) return null;
    ids.add(memberId);
    const first = publication(row.first_published_at) ?? (memberId === current ? publication(openFirst) : null);
    members.push({ ...row, id: memberId, first_published_at: first });
  }
  if (current && !ids.has(current)) return null;
  // Ordinal order on normalized UUIDs matches PostgreSQL in every locale.
  members.sort((a, b) =>
    reportTime(a.first_published_at) - reportTime(b.first_published_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { id, slug, members };
}
