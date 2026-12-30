import { canonicalUuid, publication, verifiedMembers, type ReadingStory } from "./arc";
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

/** The served EventDetail after redirects. A route parameter is never an identity. */
interface ReadingEvent {
  id: string;
  first_published_at?: string | null;
  story_slug?: string | null;
  sources?: readonly ReadingSource[] | null;
  last_updated_at: string;
  projection?: { latest_published_at?: string | null; source_count?: number } | null;
}

function verifiedStory(event: ReadingEvent, first: string | null, story?: ReadingStory | null) {
  if (!event.story_slug || !story || (event.story_slug !== story.slug && event.story_slug !== story.canonical_slug)) return null;
  const group = verifiedMembers(story, event.id, first);
  if (!group) return null;
  const members = group.members.map((d) => ({ id: d.id, firstReportedAt: d.first_published_at }));
  return { id: group.id, slug: group.slug, members };
}

/** The caller owns lens selection and gates. Only the event contributes evidence. */
export function readingContext(
  event: ReadingEvent,
  { perspective, reportId, story }: { perspective: string; reportId?: string | null; story?: ReadingStory | null },
) {
  if (!canonicalUuid(event.id)) return null;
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
