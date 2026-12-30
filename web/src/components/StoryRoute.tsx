"use client";

import { useEffect, useMemo, useState } from "react";
import { StoryTimeline } from "@/components/StoryTimeline";
import { canonicalUuid, isStorySlug } from "@/lib/arc";
import { resolveStory, type ResolvedStory } from "@/lib/storyMembership";
import { followRel } from "@/lib/seo";
import { ForwardArrow } from "@/components/icons";

/** One result drives the record's nav, counts, status, links and rows. Match
 * this render's selection even before the previous effect has cleaned up. */
export function useStoryRoute(slug: string | null | undefined, currentId: string) {
  const selection = useMemo(() => {
    if (!isStorySlug(slug) || !canonicalUuid(currentId)) return null;
    return { slug, currentId };
  }, [slug, currentId]);
  const [result, setResult] = useState<{ selection: typeof selection; story: ResolvedStory | null }>();

  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    const { signal } = controller;
    resolveStory(selection.slug, signal, selection.currentId).catch(() => null).then((story) => {
      if (!signal.aborted) setResult({ selection, story });
    });
    return () => controller.abort();
  }, [selection]);

  if (!selection) return null;
  return result?.selection === selection ? result.story : undefined;
}

export function StoryRoute({ story }: { story: ResolvedStory }) {
  if (story.kind === "link") return null;
  return (
    <div>
      {story.kind === "verified" && <StoryTimeline story={{ developments: story.members, cast: story.cast }} />}
      <a href={`/trending/${story.slug}`} rel={followRel(story.indexable)} className="p-link mt-2.5 inline-flex min-h-[44px] items-center gap-1 text-[14.5px]">
        {story.kind === "verified" ? "Open this story" : "Open this grouping"} <ForwardArrow />
      </a>
    </div>
  );
}
