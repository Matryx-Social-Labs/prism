import type { MetadataRoute } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { fetchArchive, fetchFeed, fetchStateHubs, fetchStorySitemap, fetchSubjects } from "@/lib/api";
import { SECTOR_GROUPS, sectorPageFor } from "@/lib/sectors";
import { SITE_URL } from "@/lib/site";
import { newsTime } from "@/lib/dateline";

export const revalidate = 3600;
// Every fetch below is asked for the same hour: a shorter one would set the
// sitemap's clock instead (scripts/check-cache-windows.mjs).

// Every public address: the static pages, the six subjects, every story that
// asks to be indexed and the day's records. Search engines discover the records here;
// the news sitemap (news-sitemap.xml) carries the last two days for Google
// News.
//
// At request time an outage throws, so Next keeps serving the last good sitemap
// instead of caching a story-less one for the hour, as the state hubs do.
// At build only a refused connection is "no API" (CI's test build points at
// localhost:8000 with nothing there): the static pages ship and the rest is added
// at the first hourly refresh. Any other failure at build is the production build
// meeting a live API that answered badly or not at all: it fails the build, so the
// previous deployment and its good sitemap stay, since a deploy would discard them.
// A slow API is not a failure: these fetches have no timeout of their own, and a
// hung one fails the build at Next's 60 s page limit.
const building = () => process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
const refused = (e: unknown) => {
  const cause = e instanceof Error ? e.cause : undefined;
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "ECONNREFUSED";
};
const nullAtBuild = (e: unknown) => {
  if (building() && refused(e)) return null;
  throw e;
};
// Every list below is one the API always has: a null (a 404, or the subject
// tree's failed reply) is a failure too, never an empty list.
const listAtBuild = <T>(reply: Promise<T | null>, path: string): Promise<T | null> =>
  reply.then((list) => list ?? Promise.reject(new Error(`${path} failed`))).catch(nullAtBuild);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tree = await listAtBuild(fetchSubjects(revalidate), "/api/v1/subjects");
  const subjectNodes = (tree?.nodes ?? []).filter((n) => (n.story_count ?? 0) > 0);
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/feed`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/trending`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/sources`, changeFrequency: "daily", priority: 0.4 },
    { url: `${SITE_URL}/corrections`, changeFrequency: "daily", priority: 0.4 },
    { url: `${SITE_URL}/plus`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/refunds`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/delivery`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/grievance`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/press`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/for-publishers`, changeFrequency: "monthly", priority: 0.3 },
    ...SECTOR_GROUPS.map((g) => ({ url: `${SITE_URL}/sector/${g.slug}`, changeFrequency: "hourly" as const, priority: 0.7 })),
    // Every node of the subject tree that has stories under it. A node with
    // none is left out rather than offered to a crawler as an empty room, and
    // so is a node whose records its /sector page already lists (sectorPageFor).
    // /pulse is not here either: it renders in the browser, 26 words to a crawler.
    ...subjectNodes.filter((n) => !sectorPageFor(n.path)).map((n) => ({
      url: `${SITE_URL}/subject/${n.path.split(".").join("/")}`,
      changeFrequency: "hourly" as const,
      priority: n.depth === 1 ? 0.7 : 0.6,
    })),
  ];

  // ponytail: one feed page — the API caps a page at 100, so this is the
  // freshest hundred records; the news sitemap carries the same window.
  // Page through with an offset if older records need listing.
  const feed = (await fetchFeed({ limit: 100 }, revalidate).catch(nullAtBuild)) ?? [];
  // Only what asks to be indexed: two outlets or more, a verified story (lib/seo NOT_INDEXED).
  const stories: MetadataRoute.Sitemap = feed.filter((e) => e.indexable !== false).map((e) => ({
    url: `${SITE_URL}/story/${e.id}`,
    // The newest report, as records-sitemap.xml has it: not the rebuild clock (audit 01 P2-11).
    // Never later than the record's own rebuild: a feed can stamp a report in
    // the future, and the API's sitemaps clamp the same way (review 2026-09-29).
    lastModified: Date.parse(newsTime(e)) > Date.parse(e.last_updated_at) ? e.last_updated_at : newsTime(e),
    changeFrequency: "hourly" as const,
    priority: 0.7,
  }));
  let arcs: MetadataRoute.Sitemap = [];
  try {
    // The API has applied the story page's index rule already.
    const sitemap = await fetchStorySitemap(revalidate);
    if (!sitemap) throw new Error("/api/v1/sitemap/stories failed"); // as listAtBuild, with the build's log below
    arcs = sitemap.stories.map((s) => ({
      url: `${SITE_URL}/trending/${s.slug}`,
      // No changefreq or priority: most of these are stories that stopped moving, and
      // "hourly" would be false for them. Google and Bing read lastmod and ignore both.
      lastModified: s.lastmod ?? undefined,
    }));
  } catch (e) {
    nullAtBuild(e); // rethrows anything but a build with no API
    // Said out loud: the built sitemap offers no story at all. One line with
    // the reason, not a stack that reads as a failure.
    const reason = `${e instanceof Error ? e.message : e}: ECONNREFUSED`.replace(/\s+/g, " ");
    console.log(`sitemap: no API at build time (${reason}) — stories are added at the first hourly refresh`);
  }

  // The state hubs and the day archive (audit 02, P1): their indexes always,
  // and a hub or a day only when it asks to be indexed (the API's floors). An
  // API that cannot answer at build leaves both out rather than guessing.
  const hubs = await listAtBuild(fetchStateHubs(revalidate), "/api/v1/regions/hubs");
  const archive = await listAtBuild(fetchArchive(revalidate), "/api/v1/archive");
  const places: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/state`, changeFrequency: "daily", priority: 0.6 },
    ...(hubs?.states ?? []).filter((s) => s.indexable).map((s) => ({ url: `${SITE_URL}/state/${s.slug}`, changeFrequency: "hourly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/archive`, changeFrequency: "daily", priority: 0.5 },
    ...(archive?.days ?? []).filter((d) => d.indexable).map((d) => ({ url: `${SITE_URL}/feed/${d.date}`, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];

  return [...staticPages, ...places, ...arcs, ...stories];
}
