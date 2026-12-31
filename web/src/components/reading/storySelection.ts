import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TrendingStoryDetail } from "@/lib/api";
import { canonicalUuid } from "@/lib/arc";
import { arrivedByTraversal } from "@/lib/nav";
import { resolveStory, type ResolvedStory } from "@/lib/storyMembership";

export type VerifiedStory = Extract<ResolvedStory, { kind: "verified" }>;

// The public page is cached. Never mix its header or edges with a different
// owner, an older count, or a replacement inside the first page.
export function matchesPage(s: TrendingStoryDetail, story: VerifiedStory) {
  const { members } = story;
  const same = (a: typeof s.latest, b: typeof story.latest) =>
    !a || (canonicalUuid(a.id) === b.id && a.first_published_at === b.first_published_at);
  return canonicalUuid(s.id) === story.id && s.canonical_slug === story.slug &&
    s.slug === story.slug && (s.status === "active" || s.status === "dormant") &&
    s.boundary_status === "verified" && s.counts.developments === members.length &&
    same(s.latest, story.latest) && same(s.first, members[0]) &&
    s.developments.length > 0 && s.developments.length <= members.length &&
    (s.developments.length === members.length ? s.next_before === null : !!s.next_before) &&
    s.developments.every((d, i) => {
      const member = members[members.length - i - 1];
      return canonicalUuid(d.id) === member.id && d.first_published_at === member.first_published_at;
    });
}

export function useSelection(slug: string | null, total: number, page?: TrendingStoryDetail) {
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{
    slug: string; attempt: number; story: ResolvedStory | null; failed?: boolean;
  }>();
  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const { signal } = controller;
    resolveStory(slug, signal).then(story => {
      if (!signal.aborted) setResult({ slug, attempt, story });
    }).catch(() => {
      if (!signal.aborted) setResult({ slug, attempt, story: null, failed: true });
    });
    return () => controller.abort();
  }, [slug, attempt]);
  const active = slug && result?.slug === slug && result.attempt === attempt ? result : null;
  const story = active?.story;
  return {
    loading: !!slug && !active,
    retry: () => retry(n => n + 1),
    failed: active?.failed,
    canonical: story?.slug ?? slug,
    verified: story?.kind === "verified" && story.slug === slug && story.members.length === total &&
      (!page || matchesPage(page, story)) ? story : null,
  };
}

// R11 takes over once the rows mount. While a scope or membership request
// is outstanding, a reader interaction cancels the pending return too.
export function usePendingReturn() {
  const pending = useRef(false);
  useLayoutEffect(() => {
    pending.current = arrivedByTraversal();
    const stop = () => { pending.current = false; };
    const events = ["wheel", "pointerdown", "keydown", "touchstart", "popstate", "pagehide"];
    for (const event of events) window.addEventListener(event, stop, { passive: true });
    return () => { for (const event of events) window.removeEventListener(event, stop); };
  }, []);
  return pending;
}
