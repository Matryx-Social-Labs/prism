"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { noteOpened, TimelinePane } from "./reading/TimelinePane";
import { ReaderButton } from "@/components/reader/Actions";
import { jumpTo } from "@/components/story/StoryNav";
import { StoryTimeline, type ReadingLink } from "@/components/StoryTimeline";
import { canonicalUuid, isStorySlug } from "@/lib/arc";
import { resolveStory, type ResolvedStory } from "@/lib/storyMembership";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { followRel } from "@/lib/seo";
import { ForwardArrow } from "@/components/icons";

// A record may appear more than once in a tab. Only its departing history
// entry owns the fold and the clicked member's viewport position.
type RecordRow = { event: string; story: string; target: string; expanded: boolean; top: number; innerTop?: number };
type RecordStory = ResolvedStory & { returnRow?: RecordRow };
const interruptions = ["pointerdown", "keydown", "touchstart", "wheel", "popstate", "pagehide"];

/** One result drives the record's nav, counts, status, links and rows. Match
 * this render's selection even before the previous effect has cleaned up. */
export function useStoryRoute(slug: string | null | undefined, currentId: string) {
  const selection = useMemo(() => {
    const id = canonicalUuid(currentId);
    if (!isStorySlug(slug) || !id) return null;
    return { slug, currentId: id };
  }, [slug, currentId]);
  const [result, setResult] = useState<{ selection: typeof selection; story: RecordStory | null }>();

  useEffect(() => {
    const saved: RecordRow | undefined = history.state?.prismRecordRow;
    let returning = saved && selection && arrivedByTraversal() && saved.event === selection.currentId &&
      Number.isFinite(saved.top) && typeof saved.expanded === "boolean";
    if (saved && !returning) rememberEntry({ prismRecordRow: null });
    if (!selection) return;
    const controller = new AbortController();
    const { signal } = controller;
    // A slow membership check must not take the page back from the reader.
    const cancel = () => { returning = false; };
    const stopWatching = () => {
      for (const type of interruptions) window.removeEventListener(type, cancel);
    };
    if (returning) {
      for (const type of interruptions) window.addEventListener(type, cancel, { passive: true });
    }
    resolveStory(selection.slug, signal, selection.currentId).catch(() => null).then((story) => {
      if (signal.aborted) return;
      stopWatching();
      if (returning && saved && arrivedByTraversal() && story?.kind === "verified" &&
          story.id === saved.story && story.members.some((m) => !m.is_current && m.id === saved.target)) {
        setResult({ selection, story: { ...story, returnRow: saved } });
        return;
      }
      if (saved && history.state?.prismRecordRow === saved) rememberEntry({ prismRecordRow: null });
      setResult({ selection, story });
    });
    return () => {
      stopWatching();
      controller.abort();
    };
  }, [selection]);

  if (!selection) return null;
  return result?.selection === selection ? result.story : undefined;
}

export function StoryRoute({ story, carry }: { story: RecordStory; carry?: ReadingLink }) {
  const { returnRow } = story;
  const [expanded, setExpanded] = useState(returnRow?.expanded ?? false);
  const timeline = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (story.kind !== "verified" || !story.selected) return;
    const { id: storyId, members } = story;
    const eventId = story.selected.id;
    noteOpened(storyId, eventId);
    function capture(event: MouseEvent) {
      const link = navigationLink(event);
      if (!link) return;
      const target = timeline.current?.contains(link) &&
        members.find((m) => !m.is_current && link.pathname === `/story/${m.id}`);
      if (!target) {
        // A later exit through an unrelated link supersedes the old row.
        if (history.state?.prismRecordRow) rememberEntry({ prismRecordRow: null });
        return;
      }
      const pane = link.closest(".story-scroll");
      const row: RecordRow = {
        event: eventId, story: storyId, target: target.id, expanded,
        top: link.getBoundingClientRect().top,
        innerTop: pane ? link.getBoundingClientRect().top - pane.getBoundingClientRect().top : undefined,
      };
      rememberEntry({ prismRecordRow: row });
    }
    document.addEventListener("click", capture, true);
    return () => document.removeEventListener("click", capture, true);
  }, [story, expanded]);

  useLayoutEffect(() => {
    if (!returnRow) return;
    const row = timeline.current?.querySelector<HTMLAnchorElement>(`a[href="/story/${returnRow.target}"]`);
    if (!row) return;
    // Restore against the newly laid out row, not the old document height.
    // Safari can finish its native scroll after React commits the new list.
    const restore = () => {
      const pane = row.closest<HTMLElement>(".story-scroll");
      if (pane && returnRow.innerTop != null) {
        pane.scrollTop += row.getBoundingClientRect().top - pane.getBoundingClientRect().top - returnRow.innerTop;
      }
      const delta = row.getBoundingClientRect().top - returnRow.top;
      if (Math.abs(delta) > 1) window.scrollTo(0, window.scrollY + delta);
    };
    row.dataset.restoredRow = "";
    row.focus({ preventScroll: true });
    restore();
    const frame = requestAnimationFrame(restore);
    const observer = new ResizeObserver(restore);
    observer.observe(document.body);
    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimeout(timer);
      for (const type of interruptions) window.removeEventListener(type, stop);
    };
    const timer = setTimeout(stop, 3000);
    for (const type of interruptions) window.addEventListener(type, stop, { passive: true });
    return () => {
      stop();
      delete row.dataset.restoredRow;
    };
  }, [returnRow]);

  if (story.kind === "link") return null;
  // Bound the overview around the selected development. Facet totals and
  // filters only make sense once the complete verified list is visible.
  const members = story.kind === "verified" ? story.members : [];
  const current = members.findIndex((member) => member.is_current);
  const start = Math.max(0, Math.min(current - 1, members.length - 3));
  const preview = members.slice(start, start + 3);
  // Newly confirmed developments can push a previously visible neighbour
  // outside the preview. Mount its row before restoring the offset.
  const folded = !expanded && current >= 0 && members.length > 3 &&
    (!returnRow || preview.some((member) => member.id === returnRow.target));
  return (
    <div ref={timeline}>
      {story.kind === "verified" && (folded
        ? <StoryTimeline carry={carry} chips={false} story={{ developments: preview, cast: story.cast }} />
        : <TimelinePane key={story.selected?.id} story={story} carry={carry} />)}
      {folded && (
        <ReaderButton variant="text" icon="timeline" label={`View all ${members.length} developments`}
          onClick={() => {
            setExpanded(true);
            jumpTo("route");
          }} />
      )}
      <a href={`/trending/${story.slug}`} rel={followRel(story.indexable)} className="p-link mt-2.5 inline-flex min-h-[44px] items-center gap-1 text-[14.5px]">
        {story.kind === "verified" ? "Open this story" : "Open this grouping"} <ForwardArrow />
      </a>
    </div>
  );
}
