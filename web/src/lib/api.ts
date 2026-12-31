// Typed client for the Prism API (mirrors api/main.py response models).
// The React Native app will reuse these types via packages/api-client later.

// typeof guard: Next inlines NEXT_PUBLIC_* at build time, but this module
// is also bundled outside Next (design-system sync) where `process` is gone.
export const API_URL =
  (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_URL : undefined)?.replace(
    /\/$/,
    ""
  ) ?? "http://localhost:8000";

import { createApiClient, type Schema } from "@prism/api-client";

import { canonicalUuid } from "./arc";
import { lensSession } from "./lensSession";

// The arrow looks fetch up per call, so Next's patched fetch and a test's stub both apply.
// Exported so the route handlers read through the same client (T-032 phase 4).
export const api = createApiClient(API_URL, (r) => fetch(r));

/** One registered source behind a story: `code` is the monogram; `domain` the outlet's site, for its favicon. */
export type OutletRef = Schema<"OutletRef">;

/** - `indexable`: false for a one-outlet record, readable and linked, but it asks not to be indexed.
 *  - `headline_lang`: the language of `title`; the UI tags it when not the reader's primary.
 *  - `subject_path`, `first_published_at`: only search sends them (its Education and Civic chips, its story groups).
 *  - `image_outlet`: whose photograph `image_url` is, credited on the thumbnail.
 *  - `clip_shows`: podcast shows with a clip on this story (slugs), at most three.
 *  - `outlets`: every registered source behind the story; the coverage bar and monograms are drawn from it. */
export type FeedItem = Schema<"FeedItem">;

// These types are the API's contract as of the committed schema (packages/api-client,
// generated from api/openapi.json). The web can be deployed before the API, so a field
// typed as required may still be absent at runtime on an older API: the existing
// `??` and optional guards on such fields stay.
export type LensInfo = Schema<"LensOut">;

/** `image_url`: the report's own lead image, shown only as a credited link preview to that article.
 *  `image_phash`: 64-bit perceptual hash of the photo (hex); two uploads of one picture sit a few bits apart. */
export type SourceRef = Schema<"SourceRef">;

export type CoverageOut = Schema<"CoverageOut">;

/** `slug`: the actor's page, where the server has one (identity is the server's).
 *  `indexable` false: that page is a stub asking not to be indexed, so link it nofollow. */
export type EntityOut = Schema<"EntityOut">;

export type PerspectiveOut = Schema<"PerspectiveOut">;

/** One thing somebody said, as the article said it. VERIFIED fields only —
 *  the quote is checked verbatim at write time, the offsets are repaired from
 *  it, source and date come from raw_items. No stance, no said_at: those are
 *  model opinions and a guess must not sit beside a verified quote. */
/** Another report that printed the same words as a quote row. */
export type QuoteSource = Schema<"QuoteSource">;

/** - `id`: the quote's address, /story/<event>/quote/<id> (its words, never its position);
 *    an older payload (two deploy pipelines) has none.
 *  - `context_before`/`context_after`: the article's own words either side; empty when the span could not be re-verified.
 *  - `lang`: the language the ARTICLE printed these words in, never the language they were SPOKEN in
 *    (an outlet's own translation passes the verbatim check, which asks only whether the words are in this article).
 *  - `utterance`: quotes sharing one are ONE statement printed in two languages, at most one as spoken; null when alone or unjudged.
 *  - `translated`: a confident "not spoken in the printed language"; false means not SHOWN to be one, never "the original".
 *  - `also_in`: the other reports that printed these words, earliest first; this row's own report is the earliest.
 *  - `speech`: "direct" (inside the article's quotation marks) or "reported" (an Indian-language article's
 *    "X said that…", never printed as a quote); absent on an older payload, which held only direct quotes. */
export type ClaimOut = Schema<"ClaimOut">;

/** `role`: who they are as the articles put it; null when no article said. `languages`: every language the
 *  speaker is quoted in, in the order `claims` is interleaved; more than one is the case the card must label. */
export type SpeakerClaims = Schema<"SpeakerClaims">;

export type ImpactOut = Schema<"ImpactOut">;

/** projection.cyber and the cyber brief's facts. A key is absent or a value, never null; the leaves a model wrote can be null. */
export type CyberLens = Schema<"CyberFacts">;

/** projection.finance and the markets brief's facts: as CyberLens, absent or a value; price_impact's leaves can be null. */
export type FinanceLens = Schema<"FinanceFacts">;

/** `first_published_at`: when it was first reported; developments come in this order. `source_count`: how many
 *  outlets filed it. `facet`: what kind of development it is in its story (event, investigation, …); null until
 *  the record joins one. Older payloads omit the first two. */
export type StoryDevelopment = Schema<"StoryDevelopmentOut">;
export interface StoryTimelineData {
  developments: StoryDevelopment[];
  cast: string[];
}

/** - `indexable`: false for a one-outlet record, readable and linked, but it asks not to be indexed.
 *  - `headline_by`: "prism" when the headline was written from the reports; null when it is the first report's own.
 *  - `quote_aliases`: quote links shared before 27 Sep 2026 addressed a position, `<speaker>-<quote>`; each maps to
 *    the id of the quote now holding its words. A withdrawn quote has no entry.
 *  - No `story` here: /trending/[slug] owns the timeline; `story_slug` is the way to that owner.
 *  - `monitored_outlets`: the denominator, outlets Prism monitors. The collector's last poll is `checked_at` on
 *    /sources (fetchSources), kept off the record so its ETag holds between polls (T-033-b).
 *  - `follow_ups`: records a verifier judged earlier or later developments of this one, oldest first, at most 5 a side.
 *  - `claims`, `clips`, `x_posts`: reader-tier evidence (x_posts never in `sources`, never counted).
 *  The web and the API deploy from two pipelines and /events is cached 60s, so the guards on keys an older
 *  payload lacked (claims, quote_aliases, story_slug, corrections, follow_ups, clips, x_posts) stay. */
export type EventDetail = Schema<"EventDetail">;

/** Another record linked to this one as an earlier or later development; `source_count` null when not counted. */
export type FollowUpRef = Schema<"FollowUpRef">;

/** A post from an official account on X about this story, as written. */
/** `url` is the permalink on X. `method`: "url" (the post links a report we hold) or "judge" (a model read both). */
export type XPostOut = Schema<"XPostOut">;

export type ClipShow = Schema<"ClipShow">;

/** A stretch of a podcast episode about this story; the audio is the publisher's own file.
 *  `audio_duration_s`: the duration WE transcribed. `words`: [word, start_s, end_s] for read-along. */
export type ClipOut = Schema<"ClipOut">;

export interface FeedQuery {
  lens?: string;
  sector?: string;
  interests?: string[];
  region?: string | null;
  state?: string | null;
  /** all = everything newest first · region = the reader's state · national = India-wide, no state · world = not India. */
  scope?: "all" | "region" | "national" | "world";
  languages?: string[];
  sort?: "latest" | "top";
  limit?: number;
}

export type RegionState = Schema<"RegionOut">;

/** One monitored feed on the public source list (GET /api/v1/sources). */
export type MonitoredFeed = Schema<"FeedOut">;

/** `outlets`: distinct publishers, what a story's "k of N monitored outlets" is out of. */
export type MonitoredSet = Schema<"SourcesResponse">;

/** A correction a founder recorded on a record (tools/correct_record.py). */
export type RecordCorrection = Schema<"CorrectionOut">;

/** One replaced version of a record: its headline, summary and free brief. */
export type RecordVersion = Schema<"RecordVersion">;

export async function fetchVersions(eventId: string): Promise<{ versions: RecordVersion[]; corrections: RecordCorrection[] }> {
  const { data, response } = await api.GET("/api/v1/events/{event_id}/versions", { params: { path: { event_id: eventId } } });
  if (!response.ok || !data) throw new Error(`versions ${response.status}`);
  return data;
}

export async function fetchCorrections(): Promise<RecordCorrection[] | null> {
  try {
    const { data, response } = await api.GET("/api/v1/corrections", { next: { revalidate: 300 } });
    return response.ok && data ? data.corrections : null;
  } catch {
    return null;
  }
}

export async function fetchSources(): Promise<MonitoredSet | null> {
  try {
    const { data, response } = await api.GET("/api/v1/sources", { next: { revalidate: 300 } });
    return (response.ok && data) || null;
  } catch {
    return null;
  }
}

export async function fetchRegions(): Promise<RegionState[]> {
  const { data, response } = await api.GET("/api/v1/regions", { next: { revalidate: 3600 } });
  return (response.ok && data?.states) || [];
}

/** Every state hub with its records from two or more outlets in the window (GET /api/v1/regions/hubs).
 *  `indexable`: at or over `floor`, the hub asks to be indexed. */
export type StateHubCount = Schema<"StateHubCount">;
export type StateHubs = Schema<"StateHubs">;

/** One state hub's counts (GET /api/v1/regions/{code}); its rows come from the feed's region scope. */
export interface StateHubPage extends StateHubCount {
  qid: string | null;
  window_days: number;
  floor: number;
  /** Records placed in the state in the window, one outlet or more. */
  records: number;
  /** Records from two or more outlets, per subject root (common/subjects ROOTS order). */
  subjects: { root: string; count: number }[];
  /** Languages of the reports on those records, most records first. */
  languages: string[];
  /** The outlets with a desk in the state: the denominator for its volume. */
  desks: { publisher: string; name: string; language: string | null }[];
  /** Entities quoted word for word in `speakers_window` of the newest such records, from two up. */
  speakers: { slug: string; name: string; records: number; indexable: boolean }[];
  speakers_window: number;
  /** The newest records from two or more outlets placed here, most outlets first. */
  items: FeedItem[];
}

/** The API said there is no such thing. Any other failure is an outage, which a
 *  page answers with a 5xx (try again), never a 404 (gone): read as "missing",
 *  the October outages told Google twelve live records were gone (2026-11-02). */
export class NotFound extends Error {}

/** null when the thing does not exist; an outage still throws. */
export async function unlessMissing<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof NotFound) return null;
    throw e;
  }
}

/** A settled answer or null; a failure throws, so a page never prints a guess as a count.
 *  404 is null; any other failure, an empty 2xx included, throws `${label} failed: <status>`. */
function orMissing<T>({ data, response }: { data?: T; response: Response }, label: string): T | null {
  if (response.status === 404) return null;
  if (!response.ok || !data) throw new Error(`${label} failed: ${response.status}`);
  return data;
}

export const fetchStateHubs = async (revalidate = 600) =>
  orMissing(await api.GET("/api/v1/regions/hubs", { next: { revalidate } }), "/api/v1/regions/hubs");
export const fetchStateHub = async (code: string, revalidate = 600) =>
  orMissing(
    await api.GET("/api/v1/regions/{code}", { params: { path: { code } }, next: { revalidate } }),
    `/api/v1/regions/${encodeURIComponent(code)}`,
  );

/** What Prism read on one IST day (GET /api/v1/archive): nothing, a window, or all of it.
 *  `settled`: Prism has read since the day ended; an unsettled day can still gain records.
 *  `records`: null when the day was not read (not counted, never 0). */
export type ArchiveReading = Schema<"ArchiveReading">;
/** `days`: yesterday back to the first day read, newest first. */
export type ArchiveIndex = Schema<"ArchiveIndex">;

export interface ArchiveDay extends ArchiveReading {
  floor: number;
  /** The read days either side; `next_is_today` when the next is today's record (/feed). */
  prev: string | null;
  next: string | null;
  next_is_today: boolean;
  single_source: number | null;
  languages: number | null;
  /** The records from two or more outlets, most outlets first. */
  items: FeedItem[];
}

/** Every story whose page asks to be indexed, newest first (the API applies the rule). */
export const fetchStorySitemap = async (revalidate: number) =>
  orMissing(await api.GET("/api/v1/sitemap/stories", { next: { revalidate } }), "/api/v1/sitemap/stories");

export const fetchArchive = async (revalidate = 3600) =>
  orMissing(await api.GET("/api/v1/archive", { next: { revalidate } }), "/api/v1/archive");
/** Null for a date outside the archive (404); throws when the API cannot answer. */
export const fetchArchiveDay = async (date: string, revalidate: number) =>
  orMissing(
    await api.GET("/api/v1/archive/{day}", { params: { path: { day: date } }, next: { revalidate } }),
    `/api/v1/archive/${encodeURIComponent(date)}`,
  );

/** `revalidate` is the caller's clock: a route re-renders at its shortest fetch (scripts/check-cache-windows.mjs). */
export async function fetchFeed(query: FeedQuery = {}, revalidate = 60): Promise<FeedItem[]> {
  // Every falsy param (empty string, 0, empty list) stays off the URL, as it always has.
  const { data, response } = await api.GET("/api/v1/feed", {
    params: {
      query: {
        lens: query.lens || undefined,
        sector: query.sector || undefined,
        interests: query.interests?.join(",") || undefined,
        region: query.region || undefined,
        state: query.state || undefined,
        scope: query.scope || undefined,
        languages: query.languages?.join(",") || undefined,
        sort: query.sort || undefined,
        limit: query.limit || undefined,
      },
    },
    next: { revalidate },
  });
  if (!response.ok || !data) throw new Error(`feed failed: ${response.status}`);
  return data.items;
}

export interface StoryPhoto {
  url: string;
  article_url: string | null;
  outlet: OutletRef | null;
}

export interface TrendingStory {
  slug: string;
  label: string;
  /** Up to four distinct photographs across the story's developments, credited. */
  photos: StoryPhoto[];
  cast: string[];
  source_count: number;
  velocity: number; // distinct new outlets in the last 6h
  developments: number;
  sector: string | null;
  hero_title: string | null;
  hero_image: string | null;
  hero_event_id: string | null; // the ticket a row opens
  first_seen_at: string | null;
  last_updated_at: string | null; // LAST MOVED
  /** SPAN: calendar days the story covers, inclusive (a one-day story is 1); null when not counted. Same query as the detail's counts.days. */
  days: number | null;
  route: RouteData | null; // always null: no route is served
  boundary_status?: "provisional" | "verified";
  /** The story's page asks to be indexed (the API's rule, common/stories.story_indexable). */
  indexable?: boolean;
  pinned?: boolean; // a founder's pin (/admin/stories): it leads the list while the pin holds
}

export type RouteNode = Schema<"RouteNodeOut">;
export type RouteData = Schema<"RouteOut">;

export async function fetchTrending(
  opts: { state?: string | null; sector?: string | null; subject?: string | null; limit?: number; throwOnError?: boolean } = {},
  revalidate = 120,
): Promise<TrendingStory[]> {
  const { data, response } = await api.GET("/api/v1/trending", {
    params: {
      query: {
        state: opts.state || undefined,
        sector: opts.sector || undefined,
        subject: opts.subject || undefined,
        limit: opts.limit || undefined,
      },
    },
    next: { revalidate },
  });
  // Optional rails can disappear on failure. The ranked Stories page must
  // distinguish a failed request from a successful, empty ranking.
  if (opts.throwOnError && (!response.ok || !Array.isArray(data?.stories))) {
    throw new Error(`trending failed: ${response.status}`);
  }
  if (!response.ok || !data) return [];
  // The schema marks StoryPhoto's article_url/outlet and other always-sent trending keys optional (not T-032-c's types).
  return (data as { stories?: TrendingStory[] }).stories ?? [];
}

/** One node of a branch tree. The API serves `branches` as null, so none is drawn. */
export type BranchNode = Schema<"BranchNodeOut">;
/** `shape` is counted, never inferred — the readout prints it verbatim. */
export type BranchTreeData = Schema<"BranchTreeOut">;

export interface StoryOutlet {
  outlet: OutletRef;
  reports: number;
}

/** The whole story's counts, whatever page of developments came with them. days is inclusive (a one-day story is 1), null when not counted. */
export type StoryCounts = Schema<"StoryCountsOut">;
export type StoryFacetCount = Schema<"FacetCountOut">;
/** The story's first or latest development, with who carried it. */
export type StoryEdge = Schema<"StoryEndOut">;

export interface TrendingStoryDetail {
  /** The served story's id (a merged slug gives the survivor's); read marks take it. */
  id: string;
  slug: string;
  /** The story's photographs (up to eight, credited) and who reported it, most reports first: one entry per masthead and language (a publisher's English and Hindi editions are two), so count outlets from `counts.outlets`, never from this list's length. */
  photos: StoryPhoto[];
  outlets: StoryOutlet[];
  canonical_slug: string;
  label: string;
  cast: string[];
  cast_refs?: { name: string; slug: string | null; indexable?: boolean }[];
  sector: string | null;
  source_count: number;
  velocity: number;
  status: string;
  /** ONE PAGE, newest first (at most `limit`); count with `counts`, never with its length. */
  developments: StoryDevelopment[];
  /** Cursor for the next (older) page; null at the end. */
  next_before: string | null;
  counts: StoryCounts;
  facets: StoryFacetCount[];
  latest: StoryEdge | null;
  first: StoryEdge | null;
  timeline_cast: string[];
  /** Always null: no branch tree is served. */
  branches: BranchTreeData | null;
  /** Different stories that touch this one; never drawn on the route. */
  related: RelatedStory[];
  /** Provisional groups are related coverage, never a chronology. */
  boundary_status?: "provisional" | "verified";
  /** The page asks to be indexed: the API's rule (common/stories.story_indexable). */
  indexable: boolean;
}

export type RelatedStory = Schema<"RelatedStoryOut">;

// Cancellable membership walks bypass the browser cache on both endpoints.
// The direct story page retains its normal Next revalidation window.
export async function fetchTrendingStory(
  slug: string,
  opts: { signal?: AbortSignal; limit?: number } = {},
): Promise<TrendingStoryDetail | null> {
  const { data, response } = await api.GET("/api/v1/trending/{slug}", {
    params: { path: { slug }, query: { limit: opts.limit } },
    ...(opts.signal ? { signal: opts.signal, cache: "no-store" } : { next: { revalidate: 120 } }),
  });
  if (response.status === 404) return null;
  if (!response.ok || !data) throw new Error(`trending story failed: ${response.status}`);
  // The schema marks StoryPhoto's article_url/outlet and other always-sent trending keys optional (not T-032-c's types).
  return data as TrendingStoryDetail;
}

/** One page of a story's developments, newest first, without the story around it. */
export interface StoryDevelopmentsPage {
  developments: StoryDevelopment[];
  /** Cursor for the next (older) page; null at the end. */
  next_before: string | null;
}

/** An older page or one kind of development (the story page's "Older" and its chips).
 *  Any failure throws, a 404 included: the reader is told the page did not load. */
export async function fetchStoryDevelopments(
  slug: string,
  opts: { before?: string; facet?: string; signal?: AbortSignal } = {},
): Promise<StoryDevelopmentsPage> {
  const { data, response } = await api.GET("/api/v1/trending/{slug}/developments", {
    params: { path: { slug }, query: { before: opts.before || undefined, facet: opts.facet || undefined } },
    ...(opts.signal ? { signal: opts.signal, cache: "no-store" } : { next: { revalidate: 120 } }),
  });
  if (!response.ok || !data) throw new Error(`${slug} developments failed: ${response.status}`);
  // T-032-c: the schema marks next_before optional; the story page's cursor is string | null.
  return data as StoryDevelopmentsPage;
}

export type SubjectNode = Schema<"SubjectNode">;

export interface SubjectPage {
  node: SubjectNode;
  ancestors: SubjectNode[];
  children: SubjectNode[];
  story_count: number;
  stories: FeedItem[];
}

export async function fetchSubject(path: string): Promise<SubjectPage | null> {
  const clean = path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const { data, response } = await api.GET("/api/v1/subject/{path}", {
    params: { path: { path: clean } },
    // The default serializer would encode the slashes (%2F), changing the URL and its cache key.
    pathSerializer: (u) => u.replace("{path}", clean),
    next: { revalidate: 120 },
  });
  if (response.status === 404) return null;
  if (!response.ok || !data) throw new Error(`subject failed: ${response.status}`);
  return data;
}

export type SubjectTree = Schema<"SubjectTree">;

export async function fetchSubjects(revalidate = 900): Promise<SubjectTree | null> {
  const { data, response } = await api.GET("/api/v1/subjects", { next: { revalidate } });
  return response.ok && data ? data : null;
}

/** `schema_type`: the schema.org type the extractor's loose vocabulary maps to; "Thing" when unrecognised. */
export type EntityRef = Schema<"EntityRef">;

export interface EntityPage {
  entity: EntityRef;
  record_count: number;
  /** False for a stub: the page renders, but asks not to be indexed. */
  indexable: boolean;
  records: FeedItem[];
  /** Cursor for the next (older) page, `?before=`; null or absent at the end. */
  next_before?: Schema<"EntityPage">["next_before"];
  /** Who they are, as the articles put it: the role their quoted records repeat most; null when none. */
  role?: string | null;
  /** "What <name> said": every quote (direct) and report (reported) that passed the
   *  story page's checks in the `quotes_window` newest records, the records they are
   *  in, and the newest `quotes`. Absent on an older payload. */
  quote_count?: number;
  reported_count?: number;
  quoted_records?: number;
  quotes_window?: number;
  quotes?: EntityQuote[];
}

/** A quote on an actor's page: the story page's row for it, the record it is on, and its [n] there. */
export type EntityQuote = Schema<"EntityQuote">;

/** An actor's page; `before` (a `next_before`) reads the older records after it.
 *  A malformed cursor is the API's 422: null, as a page that does not exist. */
export async function fetchEntity(slug: string, before?: string): Promise<EntityPage | null> {
  const reply = await api.GET("/api/v1/entity/{slug}", {
    params: { path: { slug }, query: before ? { before } : undefined },
    next: { revalidate: 300 },
  });
  if (before && reply.response.status === 422) return null;
  return orMissing(reply, "entity");
}

/** A record on Market Pulse. `reading` is Prism's reading of it (a word, positive · negative · mixed,
 *  and the model's confidence), never a price; `outlets` counts mastheads. */
export type PulseRow = Schema<"PulseRow">;
export type PulseCompany = Schema<"PulseCompany">;

/** Market Pulse: the last 24 hours of business and finance reporting as a
 *  ticker board, most-corroborated first, and at most three lines read from it. */
export type MarketDigest = Schema<"DigestResponse">;

export async function fetchDigest(): Promise<MarketDigest | null> {
  try {
    const { data, response } = await api.GET("/api/v1/digest/markets", { next: { revalidate: 900 } });
    return (response.ok && data) || null;
  } catch {
    // A cross-origin 5xx is blocked as a CORS error and rejects the fetch. Return
    // null instead of throwing so /pulse says it could not load rather than
    // hanging on its skeleton.
    return null;
  }
}

/** Two or more matches that belong to one story, collapsed under it (api/schemas.SearchStoryOut). */
export type SearchStory = Schema<"SearchStoryOut">;

export interface SearchResult {
  /** Every match, in the search's own order; the ungrouped ones are those no story names. */
  items: FeedItem[];
  stories: SearchStory[];
  /** The cursor for the page after this one; null on the last. */
  nextBefore: string | null;
  /** First page only: the people and organisations, and the stories, whose own name holds the phrase. */
  people: EntityRef[];
  storyMatches: SearchStory[];
  /** The matches holding only some of the words (asked with `partial`): always the tail of `items`. */
  partialIds: string[];
}

/** The API's per-address search limit (HTTP 429): the reader is told, never shown "Nothing found". */
export class TooManySearches extends Error {}

/** One page of matches; `before` is the previous page's `nextBefore`. A page past a partial
 *  match needs `partial` again (the API refuses that cursor without it). */
export async function searchEvents(q: string, before?: string, partial = false): Promise<SearchResult> {
  const { data, response } = await api.GET("/api/v1/search", { params: { query: { q, before, partial: partial || undefined } }, cache: "no-store" });
  if (!response.ok || !data) {
    if (response.status === 429) throw new TooManySearches();
    // A later page that fails, or any 5xx, is an error the reader can retry, never "no more results" or "Nothing found".
    if (before || response.status >= 500) throw new Error(`search page: HTTP ${response.status}`);
    return { items: [], stories: [], nextBefore: null, people: [], storyMatches: [], partialIds: [] };
  }
  // An older payload may have none of the lists.
  return {
    items: data.items, stories: data.stories ?? [], nextBefore: data.next_before ?? null,
    people: data.people ?? [], storyMatches: data.story_matches ?? [], partialIds: data.partial_ids ?? [],
  };
}

export type TaxonomySector = Schema<"SectorOut">;

export async function fetchTaxonomy(): Promise<TaxonomySector[]> {
  const { data, response } = await api.GET("/api/v1/taxonomy", { next: { revalidate: 3600 } });
  return (response.ok && data?.sectors) || [];
}

export interface ProfessionOption {
  slug: string;
  label: string;
  lens: string; // one of general | cyber | markets
  interests: string[]; // default interest sector slugs
}

export interface ProfessionGroup {
  group: string;
  options: ProfessionOption[];
}

// Mirror of common/professions.py lens + interest mapping. /api/v1/professions
// currently returns only {slug,label}, so onboarding's lens/interest auto-map
// lives here. ponytail: duplicated table — delete once grouped() emits
// lens+interests (fetchProfessions already prefers API-provided values).
const PROFESSION_META: Record<string, { lens: string; interests: string[] }> = {
  trader: { lens: "markets", interests: ["finance"] },
  investor: { lens: "markets", interests: ["finance", "business"] },
  financial_analyst: { lens: "markets", interests: ["finance", "business"] },
  banker: { lens: "markets", interests: ["finance"] },
  wealth_advisor: { lens: "markets", interests: ["finance"] },
  accountant: { lens: "markets", interests: ["finance", "business"] },
  security_analyst: { lens: "cyber", interests: ["cybersecurity"] },
  ciso: { lens: "cyber", interests: ["cybersecurity"] },
  grc: { lens: "cyber", interests: ["cybersecurity"] },
  it_admin: { lens: "cyber", interests: ["cybersecurity", "technology"] },
  pentester: { lens: "cyber", interests: ["cybersecurity"] },
  devsecops: { lens: "cyber", interests: ["cybersecurity", "technology"] },
  software_engineer: { lens: "reader", interests: ["technology"] },
  product_manager: { lens: "reader", interests: ["technology", "business"] },
  data_scientist: { lens: "reader", interests: ["technology"] },
  designer: { lens: "reader", interests: ["technology"] },
  tech_founder: { lens: "reader", interests: ["technology", "business", "finance"] },
  policy_analyst: { lens: "reader", interests: ["politics"] },
  civil_servant: { lens: "reader", interests: ["politics"] },
  lawyer: { lens: "reader", interests: ["politics", "business"] },
  journalist: { lens: "reader", interests: ["politics", "business"] },
  diplomat: { lens: "reader", interests: ["politics"] },
  executive: { lens: "markets", interests: ["business", "finance"] },
  consultant: { lens: "reader", interests: ["business", "finance"] },
  entrepreneur: { lens: "reader", interests: ["business", "finance"] },
  marketer: { lens: "reader", interests: ["business"] },
  operations: { lens: "reader", interests: ["business"] },
  healthcare: { lens: "reader", interests: ["health"] },
  researcher: { lens: "reader", interests: ["science"] },
  pharma_biotech: { lens: "reader", interests: ["health", "science", "business"] },
  student: { lens: "reader", interests: [] },
  educator: { lens: "reader", interests: [] },
  other: { lens: "reader", interests: [] },
};

/** Grouped profession vocabulary for onboarding, enriched with lens + interests. */
export async function fetchProfessions(): Promise<ProfessionGroup[]> {
  const { data, response } = await api.GET("/api/v1/professions", { next: { revalidate: 3600 } });
  if (!response.ok || !data) return [];
  // T-032-c: the schema has no lens or interests yet; an API that sends them wins over PROFESSION_META.
  const body = data as {
    groups: { group: string; options: { slug: string; label: string; lens?: string; interests?: string[] }[] }[];
  };
  return body.groups.map((g) => ({
    group: g.group,
    options: g.options.map((o) => ({
      slug: o.slug,
      label: o.label,
      lens: o.lens ?? PROFESSION_META[o.slug]?.lens ?? "reader",
      interests: o.interests ?? PROFESSION_META[o.slug]?.interests ?? [],
    })),
  }));
}

export async function fetchLenses(): Promise<LensInfo[]> {
  const { data, response } = await api.GET("/api/v1/lenses", { next: { revalidate: 3600 } });
  return (response.ok && data?.lenses) || [];
}

/** What a brief request can come back as.
 *
 *  A discriminated union rather than `T | null`, because the paywall has three
 *  distinct "no brief" outcomes and the reader needs a different affordance for
 *  each: sign in, Plus, or come back later. Collapsing them to null is what
 *  made the first version render an empty panel for all three. `used`/`limit`
 *  are the meter the server counted (common/quota.py), null when it gave none.
 */
export type BriefResult =
  /** `facts`: the lens's facts (projection.finance / .cyber), which the record strips. */
  | ({ state: "ok" } & Schema<"BriefResponse">)
  | { state: "signin_required"; used: number | null; limit: number | null }
  | { state: "limit"; used: number | null; limit: number | null }
  | { state: "unavailable" }
  | { state: "failed" };

/** Bearer header, or nothing. Kept in one place so no caller invents its own. */
export function authHeaders(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** A record's id as the API types it (uuid.UUID): anything else it answers 422. */
export const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchEvent(id: string, revalidate = 60): Promise<EventDetail> {
  // Not a uuid is no such record (a 404), not an outage: the API's 422 made /story/<slug> a 500.
  if (!EVENT_ID.test(id)) throw new NotFound(`event ${id}`);
  const { data, response } = await api.GET("/api/v1/events/{event_id}", {
    params: { path: { event_id: id } },
    // The record is public and the same for every reader (T-033); paid lenses come from fetchBrief.
    next: { revalidate },
  });
  if (response.status === 404) throw new NotFound(`event ${id}`);
  // An empty 2xx is an outage too: never hand a page `undefined` as a record.
  if (!response.ok || !data) throw new Error(`event failed: ${response.status}`);
  // openapi-fetch's reply type (Readable<T>) maps every array, so it widens a clip's `words`
  // tuple to (string | number)[][]; the schema's own type is the true one. Only clips is cast.
  return { ...data, clips: data.clips as EventDetail["clips"] };
}

export async function fetchQuestions(
  id: string,
  lens?: string,
  token?: string | null,
  revalidate = 300,
  signal?: AbortSignal,
): Promise<string[]> {
  const { data, response } = await api.GET("/api/v1/events/{event_id}/questions", {
    params: { path: { event_id: id }, query: { lens: lens || undefined } },
    // The one data-derived question (cyber KEV) is served only to a reader who
    // unlocked that lens, so the token has to come along or the paying reader
    // gets the free copy. Specialist questions can also be cookie-authorized.
    // Only public questions (for example on /about) may use a shared cache.
    ...(token || (lens && lens !== "reader") ? { cache: "no-store" as const } : { next: { revalidate } }),
    headers: authHeaders(token),
    credentials: "include",
    signal,
    redirect: lens ? "error" : "follow",
  });
  return (response.ok && data?.questions) || [];
}

/** `generate: false` answers at once from what is written (with the facts) and
 *  never waits on the model; the page asks again only when that was nothing. */
export async function fetchBrief(
  eventId: string,
  lens: string,
  token?: string | null,
  generate = true,
  signal?: AbortSignal,
): Promise<BriefResult> {
  try {
    const { data, error, response } = await api.GET("/api/v1/events/{event_id}/brief", {
      params: {
        path: { event_id: eventId },
        query: { lens, generate, anon_session: token ? undefined : lensSession() },
      },
      cache: "no-store",
      headers: authHeaders(token),
      credentials: "include",
      signal,
      // A merge between rendering and selection needs a fresh record.
      // Never meter a redirect target or attach its words to this evidence.
      redirect: "error",
    });
    // 401 and 402 ARE THE PRODUCT, not failures. The previous `if (!res.ok)
    // return null` collapsed them into "no brief", so a reader who needed to
    // sign in, and one who had run out of reads, both saw an empty panel with
    // no way forward. The paywall would have been invisible.
    if (response.status === 401) return { state: "signin_required", used: null, limit: null };
    if (response.status === 402) {
      // The client already read the body: `error` is it, parsed (raw text when not JSON).
      const d = (error as { detail?: { used?: unknown; limit?: unknown; signin_helps?: unknown } } | undefined)?.detail ?? {};
      const used = typeof d.used === "number" ? d.used : null;
      const limit = typeof d.limit === "number" ? d.limit : null;
      return d.signin_helps ? { state: "signin_required", used, limit } : { state: "limit", used, limit };
    }
    if (response.status === 404 || response.status === 422) return { state: "unavailable" };
    if (!response.ok || !data || data.lens !== lens) return { state: "failed" };
    return { state: "ok", ...data };
  } catch {
    return { state: "failed" };
  }
}

export interface AskCitation {
  number: number;
  /** Every chunk number the answer used from this article; `number` is the first. */
  numbers?: number[];
  article_id: string;
  source_name: string;
  url: string | null;
}

/** Why a question was refused before any retrieval (api/routes/events.py ask). */
export interface AskLimit {
  status: number;
  error?: string;
  used?: number;
  limit?: number;
  signin_helps?: boolean;
  plus_helps?: boolean;
  retry_after_s?: number;
}

/** The shape after the prose (agent/structure.py): one table at most, the
 * honesty line, follow-ups the sources can answer. Row cells are text; `n`
 * is the row's citation marks, rendered with the prose's chip. */
export interface AskStructure {
  kind: "timeline" | "who_said" | "compare" | "numbers" | null;
  columns: string[];
  rows: { a: string; b: string; n: string }[];
  gaps: string | null;
  followups: string[];
}

export interface AskCallbacks {
  onSession?: (sessionId: string) => void;
  onToken: (text: string) => void;
  onStructure?: (structure: AskStructure) => void;
  onCitations: (citations: AskCitation[]) => void;
  onDone: () => void;
  /** `limit` is set when the server said no (429/503) and says what would help. */
  onError: (message: string, limit?: AskLimit) => void;
}

/** POST /ask and consume the SSE stream. */
export async function askQuestion(
  eventId: string,
  question: string,
  sessionId: string | null,
  callbacks: AskCallbacks,
  // Without this, navigating away mid-answer leaves the read loop consuming the
  // stream: connection held open on metered mobile data, setState on a dead
  // component, and the server generating tokens nobody will ever read.
  signal?: AbortSignal,
  token?: string | null,
): Promise<void> {
  const res = await fetch(`${API_URL}/api/v1/events/${encodeURIComponent(eventId)}/ask`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ question, session_id: sessionId } satisfies Schema<"AskRequest">),
    signal,
  });
  if (!res.ok || !res.body) {
    // A 429/503 carries a JSON `detail` naming the way forward (sign in, Plus,
    // wait a minute). Surface it; a bare status code reads as an outage.
    let detail: Record<string, unknown> | null = null;
    try {
      const body = await res.json();
      detail = body && typeof body.detail === "object" ? (body.detail as Record<string, unknown>) : null;
    } catch {
      detail = null;
    }
    if (detail && (res.status === 429 || res.status === 503)) {
      callbacks.onError(String(detail.error ?? "question limit reached"), { status: res.status, ...detail } as AskLimit);
    } else {
      callbacks.onError(`Request failed (${res.status})`);
    }
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (!signal?.aborted) {
      const { done, value } = await reader.read();
      if (signal?.aborted) return;
      if (done) {
        callbacks.onError("The answer ended early.");
        return;
      }
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, "\n");
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) !== -1 && !signal?.aborted) {
        const raw = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = raw.split("\n").find(line => line.startsWith("data:"));
        if (!data) continue;
        let payload;
        try {
          payload = JSON.parse(data.slice(5));
        } catch {
          continue;
        }
        const id = canonicalUuid(payload?.session_id);
        if (id) callbacks.onSession?.(id);
        else if (payload?.type === "token" && typeof payload.text === "string") callbacks.onToken(payload.text);
        else if (payload?.type === "structure" && validStructure(payload)) callbacks.onStructure?.(payload);
        else if (payload?.type === "citations" && Array.isArray(payload.citations)) {
          callbacks.onCitations(payload.citations.filter(validCitation));
        } else if (payload?.type === "done") {
          callbacks.onDone();
          return;
        } else if (payload?.type === "error") {
          callbacks.onError(typeof payload.message === "string" ? payload.message : "Answer unavailable.");
          return;
        }
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

function validCitation(c: AskCitation) {
  return Number.isInteger(c?.number) && c.number > 0 && typeof c.article_id === "string" &&
    !!c.article_id.trim() && typeof c.source_name === "string" && (c.url == null || typeof c.url === "string") &&
    (c.numbers === undefined || (Array.isArray(c.numbers) && c.numbers.every(Number.isInteger)));
}

function validStructure(s: AskStructure) {
  const strings = (items: unknown) => Array.isArray(items) && items.every(x => typeof x === "string");
  return [null, "timeline", "who_said", "compare", "numbers"].includes(s.kind) &&
    strings(s.columns) && strings(s.followups) && (s.gaps == null || typeof s.gaps === "string") &&
    Array.isArray(s.rows) && s.rows.every(row => row && strings([row.a, row.b, row.n]));
}
