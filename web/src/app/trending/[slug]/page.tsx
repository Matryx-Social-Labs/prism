import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { fetchTrendingStory, type TrendingStoryDetail } from "@/lib/api";
import { StoryArc } from "@/components/reading/StoryArc";
import { jsonLd, robotsUnless, storyLd } from "@/lib/seo";

// Rendered once a minute, not per request: nothing server-rendered here varies
// by reader (the lens unlock is client-side), so a crawler hitting thousands of
// records and a reader opening one share the cached shell (audit: force-dynamic
// dated from the scaffold and cost a Railway round trip per view).
export const revalidate = 60;

// null only for a page that does not exist; an outage throws (a 5xx, not a 404).
const load = (slug: string): Promise<TrendingStoryDetail | null> => fetchTrendingStory(slug);

function blurb(s: TrendingStoryDetail): string {
  // developments is one page, newest first: count the whole story from counts.
  // Outlets from source_count: the API's masthead count, with the stored count
  // behind it, where counts.outlets is 0 when no masthead resolved.
  const lead = s.latest ?? s.developments[0];
  const base = lead?.title ?? s.label;
  // The page's own words: developments of a verified story, stories of a provisional grouping.
  const n = s.counts.developments;
  const [one, many] = s.boundary_status === "verified" ? ["development", "developments"] : ["story", "stories"];
  return `${s.source_count} ${s.source_count === 1 ? "outlet" : "outlets"} · ${n} ${n === 1 ? one : many} — ${base}`.slice(0, 200);
}

// The OG image comes from opengraph-image.tsx in this route (branded card) — we
// deliberately do NOT set openGraph.images here so that file convention wins.
// The root template appends "| Prism". A story is labelled with its lead
// record's headline, so the label alone would title two pages the same (25 of
// 25 duplicate titles, crawl of 2026-11-02); the share card keeps the label.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) return { title: "Story not found" };
  const description = blurb(s);
  return {
    title: `${s.label}: the story so far`,
    description,
    alternates: { canonical: `/trending/${s.canonical_slug}` },
    // A provisional grouping drifts, and a one-record or one-outlet story is thin:
    // the API's rule says which (common/stories.story_indexable).
    ...robotsUnless(s.indexable),
    openGraph: { type: "article", title: s.label, description, url: `/trending/${s.canonical_slug}` },
    twitter: { card: "summary_large_image", title: s.label, description },
  };
}

export default async function TrendingStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) notFound();
  // Merged story → the request slug resolved to a canonical one; move the URL there.
  // A search engine following an old story address is told the move is permanent (308).
  if (s.canonical_slug !== slug) permanentRedirect(`/trending/${s.canonical_slug}`);

  return (
    <>
      {/* The arc as an article whose parts are its developments (lib/seo). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(storyLd(s)) }} />
      <StoryArc s={s} />
    </>
  );
}
