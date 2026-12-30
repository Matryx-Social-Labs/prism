import { newsTime } from "./dateline";
import { reportEvidence, type ReadingSource } from "./sources";

// A model's confidence is its own number, not a measurement; printed as "0.6"
// or "60%" it reads as precision Prism does not have (DESIGN.md: no invented
// numbers). A reader gets it in words.
const LOW_BELOW = 0.5;
const HIGH_FROM = 0.75;

/** 0.4 → "low confidence", 0.6 → "moderate confidence", 0.8 → "high confidence". */
export function confidenceWords(confidence: number): string {
  if (confidence < LOW_BELOW) return "low confidence";
  if (confidence < HIGH_FROM) return "moderate confidence";
  return "high confidence";
}

type Development = { id: string; first_published_at?: string | null };

/** The served EventDetail after redirects. A route parameter is never an identity. */
interface ReadingEvent extends Development {
  story_slug?: string | null;
  sources?: readonly ReadingSource[] | null;
  last_updated_at: string;
  projection?: { latest_published_at?: string | null; source_count?: number } | null;
}

/** The story owner supplies the unfiltered rows and whole-story count. */
interface ReadingStory {
  id: string;
  slug: string;
  canonical_slug: string;
  boundary_status?: string;
  counts: { developments: number };
  next_before: string | null;
  developments: readonly Development[];
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isUuid = (id: string) => typeof id === "string" && UUID.test(id);
const publication = (stamp?: string | null) => stamp && Number.isFinite(Date.parse(stamp)) ? stamp : null;

/** Resolve the current event by UUID, never by the story seed's is_current flag. */
function verifiedStory(event: ReadingEvent, first: string | null, story?: ReadingStory | null) {
  if (!event.story_slug || story?.boundary_status !== "verified" || !isUuid(story.id)) return null;
  const { canonical_slug, developments } = story;
  if (!canonical_slug?.trim() || (event.story_slug !== story.slug && event.story_slug !== canonical_slug)) return null;
  if (story.next_before !== null || !Array.isArray(developments)) return null;
  if (developments.length < 2 || developments.length !== story.counts?.developments) return null;

  const ids = new Set<string>();
  for (const row of developments) {
    if (!isUuid(row?.id)) return null;
    ids.add(row.id.toLowerCase());
  }
  const currentId = event.id.toLowerCase();
  if (ids.size !== developments.length || !ids.has(currentId)) return null;

  // Only the open member can draw on this event's publication evidence.
  const members = developments.map((d: Development) => ({
    id: d.id,
    firstReportedAt: publication(d.first_published_at) ?? (d.id.toLowerCase() === currentId ? first : null),
  }));
  // Oldest first, undated last, with the API's UUID tie-break.
  const time = (stamp: string | null) => stamp ? Date.parse(stamp) : Infinity;
  members.sort((a, b) => time(a.firstReportedAt) - time(b.firstReportedAt) || a.id.localeCompare(b.id));
  return { id: story.id, slug: canonical_slug, members };
}

/** The caller owns lens selection and gates. Only the event contributes evidence. */
export function readingContext(
  event: ReadingEvent,
  { perspective, reportId, story }: { perspective: string; reportId?: string | null; story?: ReadingStory | null },
) {
  if (!isUuid(event.id)) return null;
  const evidence = reportEvidence(event.sources);
  const first = publication(event.first_published_at) ?? evidence.first;
  const latest = publication(event.projection?.latest_published_at) ?? evidence.latest;
  const verified = verifiedStory(event, first, story);
  return {
    eventId: event.id,
    reportId: reportId && evidence.index.has(reportId) ? reportId : null,
    story: verified,
    revision: event.last_updated_at ?? null, // Snapshot time, independent of publication.
    perspective,
    counts: {
      reports: evidence.reports,
      outlets: evidence.outlets ?? event.projection?.source_count ?? null,
      languages: evidence.languages,
      developments: verified?.members.length ?? null,
    },
    firstReportedAt: first,
    updatedAt: newsTime({ latest_published_at: latest, last_updated_at: event.last_updated_at }) ?? null,
  };
}
