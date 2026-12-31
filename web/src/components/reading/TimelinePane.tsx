"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { IconButton } from "@/components/reader/Actions";
import { ArrowDown, ArrowUp, ReaderIcon } from "@/components/icons";
import { FacetChips, StoryTimeline, type ReadingLink } from "@/components/StoryTimeline";
import { billingDay, shortDate } from "@/lib/dateline";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { loadSession } from "@/lib/session";
import { useScrollRestore } from "@/lib/useScrollRestore";
import type { VerifiedStory } from "./storySelection";
import "./stories.css";

export function useSwipe(change: (direction: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: React.TouchEvent) {
      if ((e.target as HTMLElement).closest(".story-dates, [aria-label='Kinds of development']")) {
        start.current = null;
        return;
      }
      const t = e.touches[0];
      start.current = e.touches.length === 1 && t.clientX > 24 && t.clientX < innerWidth - 24
        ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchCancel() { start.current = null; },
    onTouchEnd(e: React.TouchEvent) {
      const origin = start.current;
      start.current = null;
      if (!origin || e.touches.length) return;
      const t = e.changedTouches[0];
      const dx = origin.x - t.clientX;
      if (Math.abs(dx) > Math.max(48, 1.5 * Math.abs(origin.y - t.clientY))) {
        e.stopPropagation();
        change(Math.sign(dx));
      }
    },
  };
}

// Scroll just this strip. scrollIntoView would also move the outer page.
export function reveal(strip: HTMLElement, item: HTMLElement) {
  const box = strip.getBoundingClientRect();
  const row = item.getBoundingClientRect();
  strip.scrollLeft += Math.min(0, row.left - box.left) + Math.max(0, row.right - box.right);
  strip.scrollTop += Math.min(0, row.top - box.top) + Math.max(0, row.bottom - box.bottom);
}

type Place = {
  oldest: boolean;
  filters: boolean;
  facet: string | null;
  expanded: string[];
  inner: number;
};
export type Places = Map<string, Place>;

// A local shortcut for this tab, never a read receipt or an unread count.
const opened = new Map<string, string>();
let reader: string | undefined;
function syncReader() {
  const owner = loadSession()?.userId;
  if (reader !== owner) opened.clear();
  reader = owner;
}

// Only a mounted record with confirmed ownership can set the shortcut.
// Opening a link can fail or be interrupted before the record arrives.
export function noteOpened(storyId: string, eventId: string) {
  syncReader();
  if (opened.size >= 32) opened.delete(opened.keys().next().value!);
  opened.set(storyId, eventId);
}

function Resume({ story }: { story: VerifiedStory }) {
  const [last, setLast] = useState<string>();
  useLayoutEffect(() => {
    const refresh = () => {
      syncReader();
      setLast(opened.get(story.id));
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("prism-session", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("prism-session", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [story.id]);
  const row = story.members.find(m => m.id === last);
  if (!row) return null;
  return <Link data-story-action="resume" href={`/story/${row.id}`} prefetch={false}
    className="story-action" aria-label={`Return to last opened record · ${row.title}`}>
    <ReaderIcon name="timeline" /> Resume
  </Link>;
}

type Props = {
  story: VerifiedStory;
  carry?: ReadingLink;
  places?: RefObject<Places>;
  pending?: RefObject<boolean>;
  details?: React.ReactNode;
};

export function TimelinePane({ story, carry, places, pending, details }: Props) {
  const { members, selected, id } = story;
  const onIndex = !!details;
  const key = `trending:${id}:${selected?.id ?? (places ? "list" : "direct")}`;
  const pane = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Place>({ oldest: !!selected, filters: false, facet: null, expanded: [], inner: 0 });
  const [ready, setReady] = useState(false);

  const [day, setDay] = useState("");
  // The index has a separate latest link. Keep the date calculations
  // stable while scrolling through or expanding a long list.
  const { counts, rows, dates, days, total } = useMemo(() => {
    const available = onIndex ? members.slice(0, -1) : members;
    const counts = new Map<string, number>();
    for (const m of available) if (m.facet) counts.set(m.facet, (counts.get(m.facet) ?? 0) + 1);
    const rows = available.filter(m => !view.facet || m.facet === view.facet);
    if (!view.oldest) rows.reverse();
    const dates = new Map<string, string>();
    for (const row of rows) {
      const at = row.first_published_at!;
      dates.set(billingDay(at, { tag: false }), at);
    }
    return { counts, rows, dates, days: [...dates.keys()], total: available.length };
  }, [members, onIndex, view.facet, view.oldest]);
  const active = days.includes(day) ? day : days[0];

  // Leave just enough room to put even a one-row final day at the
  // top. Recompute after text wraps, expansion and viewport changes.
  useLayoutEffect(() => {
    const list = pane.current!;
    const items = list.querySelector("ol");
    if (!items) return;
    const size = () => {
      const last = items.querySelector("li:last-child")?.getAttribute("data-day");
      const first = Array.from(items.querySelectorAll("li")).find(el => el.dataset.day === last);
      const space = first && first.previousElementSibling
        ? list.clientHeight - (items.getBoundingClientRect().bottom - first.getBoundingClientRect().top) : 0;
      list.style.setProperty("--story-end", Math.max(0, space) + "px");
    };
    size();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(size);
    observer.observe(list);
    observer.observe(items);
    return () => observer.disconnect();
  }, [view, members]);

  useLayoutEffect(() => {
    const saved = history.state?.prismTimeline;
    const returning = arrivedByTraversal() && saved?.key === key &&
      (selected ? !!history.state?.prismRecordRow : pending?.current);
    const previous: Place | undefined = returning ? saved.view : places?.current.get(id);
    if (!ready && previous && Array.isArray(previous.expanded) && (!previous.facet || members.some(m => (!onIndex || m.id !== story.latest.id) && m.facet === previous.facet))) {
      setView({ ...previous, expanded: previous.expanded.filter(event => members.some(m => m.id === event)) });
    }
    if (!ready && !selected && arrivedByTraversal() && !returning) {
      // A different owner, or input before the fetch finished. Do not let
      // R11 fall back to an unrelated session offset for the same URL.
      rememberEntry({ prismPlace: { key, y: 0 } });
    }
    if (ready && returning && saved.action && history.state?.prismPlace?.key === key) {
      const target = Array.from(document.querySelectorAll<HTMLElement>("[data-story-action]"))
        .find(el => el.dataset.storyAction === saved.action);
      target?.focus({ preventScroll: true });
    }
    setReady(true);
  }, [id, key, members, pending, places, selected, onIndex, story.latest.id, ready]);

  useLayoutEffect(() => {
    if (!ready || !pane.current) return;
    const list = pane.current;
    const remembered = places?.current;
    if (selected || !arrivedByTraversal() || !pending?.current) {
      list.scrollTop = view.inner;
      if (!selected) rememberEntry({ prismTimeline: { key, view } });
    }
    const capture = (event: MouseEvent) => {
      const link = navigationLink(event);
      if (!link) return;
      rememberEntry({ prismTimeline: { key, view: { ...view, inner: list.scrollTop }, action: link.dataset.storyAction } });
    };
    document.addEventListener("click", capture, true);
    return () => {
      remembered?.set(id, { ...view, inner: list.scrollTop });
      document.removeEventListener("click", capture, true);
    };
  }, [ready, view, places, id, key, selected, pending]);

  function jump(index: number, focus = false) {
    const list = pane.current;
    const date = days[index];
    if (!list || !date) return;
    const row = Array.from(list.querySelectorAll<HTMLElement>("li")).find(el => el.dataset.day === date);
    if (!row) return;
    list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    setDay(date);
    if (focus) (strip.current?.children[index] as HTMLElement)?.focus({ preventScroll: true });
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      list.firstElementChild?.animate?.([{ opacity: .55 }, { opacity: 1 }], { duration: 160 });
    }
  }
  const swipe = useSwipe(dir => jump(days.indexOf(active) + dir));
  useLayoutEffect(() => {
    const bar = strip.current;
    const item = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (bar && item) reveal(bar, item);
  }, [active, view.oldest]);
  function updateDay() {
    const list = pane.current;
    if (!list) return;
    const top = list.getBoundingClientRect().top;
    const first = Array.from(list.querySelectorAll<HTMLElement>("li")).find(el => el.getBoundingClientRect().bottom > top + 1);
    const focus = list.querySelector<HTMLElement>("li:focus-within");
    const rect = focus?.getBoundingClientRect();
    const current = rect && rect.bottom > top && rect.top < top + list.clientHeight ? focus : first;
    if (current?.dataset.day) setDay(current.dataset.day);
  }

  function expand(event: string) {
    const expanded = view.expanded.includes(event)
      ? view.expanded.filter(id => id !== event) : [...view.expanded, event];
    setView({ ...view, expanded, inner: pane.current!.scrollTop });
  }
  const canFilter = onIndex && counts.size > 1;
  return <div className="story-timeline">
    {ready && !selected && <Restore entry={key} pane={pane} />}
    {!selected && <div className="story-actions">
      {details}<Resume story={story} />
      {canFilter && <IconButton icon="filters" label={view.facet ? "Filter earlier developments · Filter active" : "Filter earlier developments"} aria-expanded={view.filters}
        onClick={() => setView({ ...view, filters: !view.filters, inner: pane.current!.scrollTop })} />}
    </div>}
    {selected && !!story.cast?.length && <p className="reader-meta mb-3">People and organisations named · {story.cast.join(", ")}</p>}
    {(!canFilter || view.filters) && <FacetChips counts={counts} total={total} chosen={view.facet}
      choose={facet => { setDay(""); setView({ ...view, facet, inner: 0 }); }} />}
    <div className="story-controls">
      <div className="story-dates hide-scroll" role="group" aria-label="Dates in IST" ref={strip}
        onKeyDown={e => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          const current = Array.from(e.currentTarget.children).indexOf(e.target as Element);
          const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: days.length - 1 }[e.key];
          if (next !== undefined) { e.preventDefault(); jump(next, true); }
        }}>
        {days.map((d, i) => <button key={d} aria-label={d} aria-pressed={d === active} onClick={() => jump(i)}>
          {days[0].slice(-4) !== days.at(-1)?.slice(-4) ? d : shortDate(dates.get(d)!)}
        </button>)}
      </div>
      <button onClick={() => { setDay(""); setView({ ...view, oldest: !view.oldest, inner: 0 }); }}>
        {view.oldest ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
        {view.oldest ? "Oldest first" : "Latest first"}
      </button>
    </div>
    <div ref={pane} className="story-scroll" role="region" aria-label={details ? "Earlier developments in IST" : "Developments in IST"} tabIndex={0}
      {...swipe} onScroll={updateDay} onFocus={updateDay}>
      <StoryTimeline story={{ developments: rows, cast: [] }} carry={carry} chips={false}
        expanded={view.expanded} expand={expand} />
    </div>
  </div>;
}

// Records already own an R13 anchor for their folded or expanded row.
function Restore({ entry, pane }: { entry: string; pane: RefObject<HTMLDivElement | null> }) {
  useScrollRestore(entry, true, pane);
  return null;
}
