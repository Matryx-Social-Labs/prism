"use client";

import { useEffect, useState } from "react";
import { StoryTimeline } from "@/components/StoryTimeline";
import { fetchTrendingStory, type TrendingStoryDetail } from "@/lib/api";
import { followRel } from "@/lib/seo";
import { ForwardArrow } from "@/components/icons";

/**
 * The route on the ticket: this development's place on its story, as the
 * story's developments, dated, with their kinds, this record marked.
 *
 * The event payload carries no arc; /trending/{slug} owns it, built from the
 * story's frozen member set, so the ticket and the route page can never
 * disagree about which developments exist. No slug, no section: a story with
 * one development has no route to show. It shows the story's latest page of
 * developments (newest first, as the API pages them), counted from counts.
 */
export function StoryRoute({ slug, currentId, onLoad }: { slug: string; currentId: string; onLoad?: (s: TrendingStoryDetail | null) => void }) {
  const [story, setStory] = useState<TrendingStoryDetail | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetchTrendingStory(slug).catch(() => null).then((s) => {
      if (cancelled) return;
      setStory(s);
      onLoad?.(s);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (story === undefined) {
    return (
      <div className="grid gap-2" aria-busy="true">
        <span className="p-count">Loading the story…</span>
        <span className="p-skel h-3 w-[70%]" />
        <span className="p-skel h-3 w-[55%]" />
      </div>
    );
  }
  if (!story || story.counts.developments < 2) return null;
  // Its own chips count the rows given: on one page of a paged story they would
  // print "All 30" and page-only counts, so they show only on the whole story.
  const whole = story.developments.length >= story.counts.developments;

  if (story.boundary_status !== "verified") {
    return (
      <div>
        <StoryTimeline story={{ developments: story.developments, cast: [] }} mode="related" chips={whole} />
        <a href={`/trending/${story.canonical_slug ?? slug}`} rel={followRel(false)} className="p-link mt-2.5 inline-flex min-h-[44px] items-center gap-1 text-[14.5px]">
          Open this grouping <ForwardArrow />
        </a>
      </div>
    );
  }

  const developments = story.developments.map((d) => ({ ...d, is_current: d.id === currentId }));
  return (
    <div>
      <StoryTimeline story={{ developments, cast: story.timeline_cast }} chips={whole} />
      <a href={`/trending/${story.canonical_slug ?? slug}`} rel={followRel(true)} className="p-link mt-2.5 inline-flex min-h-[44px] items-center gap-1 text-[14.5px]">
        Open this story <ForwardArrow />
      </a>
    </div>
  );
}
