"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { IconButton } from "@/components/reader/Actions";
import { SingleChoice } from "@/components/reader/Choices";
import { ReaderIcon } from "@/components/icons";
import { FacetChips, StoryTimeline } from "@/components/StoryTimeline";
import { billingDay, shortDate } from "@/lib/dateline";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { loadSession } from "@/lib/session";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { directEntry, memberLink, panePlace, type VerifiedStory } from "./storySelection";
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

type Anchor = { event: string; day: string; top: number };

function visibleAnchor(list: HTMLElement): Anchor | undefined {
  const box = list.getBoundingClientRect();
  const focused = list.querySelector<HTMLElement>("li:focus-within");
  const rect = focused?.getBoundingClientRect();
  const row = rect && rect.bottom > box.top && rect.top < box.bottom ? focused :
    Array.from(list.querySelectorAll("li")).find(el => el.getBoundingClientRect().bottom > box.top + 1);
  if (row?.dataset.event && row.dataset.day) {
    return { event: row.dataset.event, day: row.dataset.day, top: row.getBoundingClientRect().top - box.top };
  }
}

function align(list: HTMLElement, anchor: Anchor) {
  const rows = Array.from(list.querySelectorAll("li"));
  const member = rows.find(el => el.dataset.event === anchor.event && el.dataset.day === anchor.day);
  const row = member ?? rows.find(el => el.dataset.day === anchor.day);
  if (row) {
    const rect = row.getBoundingClientRect();
    const offset = member ? Math.max(1 - rect.height, Math.min(anchor.top, Math.max(0, list.clientHeight - 44))) : 0;
    list.scrollTop += rect.top - list.getBoundingClientRect().top - offset;
  }
}

type Place = {
  oldest: boolean;
  filters: boolean;
  facet: string | null;
  expanded: string[];
  anchor?: Anchor;
};
// Per-day offsets belong only to this mounted explorer. Never spread
// them into the history view used by the existing Back restoration.
export type Places = Map<string, { view: Place; positions: Map<string, Anchor> }>;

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
  const row = last && story.members.find(m => m.id === last);
  if (!row || row === story.latest) return null;
  // Membership is ordered, but a UUID tie-break is not a later report.
  // Withhold the count when two distinct stamps round to the same ms.
  const at = Date.parse(row.first_published_at!);
  let later = 0;
  for (const member of story.members) {
    const time = Date.parse(member.first_published_at!);
    if (time === at && member.first_published_at !== row.first_published_at) {
      later = 0;
      break;
    }
    if (time > at) later++;
  }
  const count = later ? ` · ${later} later` : "";
  const label = count ? count + (later === 1 ? " development" : " developments") : "";
  return <Link data-story-action="resume" href={`/story/${row.id}`} prefetch={false}
    className="story-action" aria-label={`Resume${label} · ${row.title}`}>
    <ReaderIcon name="timeline" /> Resume{count}
  </Link>;
}

type Props = {
  story: VerifiedStory;
  places?: RefObject<Places>;
  pending?: RefObject<boolean>;
  details?: React.ReactNode;
};

export function TimelinePane({ story, places, pending, details }: Props) {
  const { members, id } = story;
  const onIndex = !!details;
  const key = onIndex ? `trending:${id}:list` : directEntry(id);
  const anchor = useRef<Anchor | undefined>(undefined);
  const pane = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Place>({ oldest: false, filters: false, facet: null, expanded: [] });
  const [ready, setReady] = useState(false);

  const [day, setDay] = useState("");
  // Keep the continuous list scrollable across midnight. Explicit switches
  // return to a member, so wrapping or opening a preceding row is harmless.
  const positions = useRef(new Map<string, Anchor>());
  const slide = useRef<Animation | undefined>(undefined);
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
    const observer = new ResizeObserver(() => {
      size();
      if (anchor.current) align(list, anchor.current);
    });
    observer.observe(list);
    observer.observe(items);
    return () => observer.disconnect();
  }, [view, members]);

  useLayoutEffect(() => {
    const saved = history.state?.prismTimeline;
    const report = history.state?.prismReportPage;
    const marker = history.state?.prismPlace;
    const traversal = arrivedByTraversal() && pending?.current;
    const fromReport = traversal && !onIndex && report?.key === key &&
      marker?.key === key && marker.href === report.href && Number.isFinite(report.top);
    // A retry must still own the clicked row in this exact visible set.
    // A reclassified member can survive verification but leave the facet.
    const returning = traversal && saved?.key === key && saved.slug === story.slug &&
      (!saved.href || members.some(m => saved.href === `/story/${m.id}` &&
        saved.stamp === m.first_published_at && (!onIndex || m.id !== story.latest.id) &&
        (!saved.view?.facet || saved.view.facet === m.facet)));
    const local = places?.current.get(id);
    const previous: Place | undefined = returning ? saved.view : local?.view;
    if (!ready && previous && Array.isArray(previous.expanded) && (!previous.facet || members.some(m => (!onIndex || m.id !== story.latest.id) && m.facet === previous.facet))) {
      positions.current = local?.positions ?? new Map();
      setView({ ...previous, expanded: previous.expanded.filter(event => members.some(m => m.id === event)) });
    }
    if (!ready && fromReport && pane.current) {
      const link = memberLink(pane.current, report.href);
      const place = link ? panePlace(key, pane.current, link, report.top) : { key, y: 0 };
      rememberEntry({ prismPlace: place, prismReportPage: null, prismTimeline: { key, slug: story.slug, view } });
    } else if (!ready && returning && saved.retryPlace?.key === key && saved.retryPlace.href === saved.href) {
      const { retryPlace, ...timeline } = saved;
      rememberEntry({ prismPlace: retryPlace, prismTimeline: timeline });
    } else if (!ready && arrivedByTraversal() && !returning) {
      // A different owner, or input before the fetch finished. Do not let
      // R11 fall back to an unrelated session offset for the same URL.
      rememberEntry({ prismPlace: { key, y: 0 } });
    }
    if (ready && returning && saved.action && marker?.key === key) {
      const target = Array.from(document.querySelectorAll<HTMLElement>("[data-story-action]"))
        .find(el => el.dataset.storyAction === saved.action);
      target?.focus({ preventScroll: true });
    }
    setReady(true);
  }, [id, key, members, pending, places, onIndex, story.latest.id, story.slug, ready, view]);

  useLayoutEffect(() => {
    if (!ready || !pane.current) return;
    const list = pane.current;
    const remembered = places?.current;
    const byDate = positions.current;
    if (!arrivedByTraversal() || !pending?.current) {
      if (view.anchor) align(list, view.anchor);
      else list.scrollTop = 0;
      rememberEntry({ prismTimeline: { key, slug: story.slug, view } });
    }
    anchor.current = visibleAnchor(list);
    if (anchor.current) setDay(anchor.current.day);
    const capture = (event: MouseEvent) => {
      const link = navigationLink(event);
      if (!link) return;
      const row = list.contains(link) && members.find(m => link.pathname === `/story/${m.id}`);
      rememberEntry({
        prismTimeline: {
          key, slug: story.slug, view: { ...view, anchor: anchor.current }, action: link.dataset.storyAction,
          stamp: row ? row.first_published_at : undefined,
          href: row ? link.pathname : undefined, top: row ? link.getBoundingClientRect().top : undefined,
        },
        prismReportPage: null,
      });
    };
    document.addEventListener("click", capture, true);
    return () => {
      remembered?.set(id, { view: { ...view, anchor: anchor.current }, positions: byDate });
      document.removeEventListener("click", capture, true);
    };
  }, [ready, view, places, id, key, pending, members, story.slug]);

  function jump(index: number, focus = false) {
    const list = pane.current;
    const date = days[index];
    if (!list || !date) return;
    const chip = strip.current?.children[index];
    if (chip instanceof HTMLElement && (focus || list.contains(document.activeElement) || strip.current?.contains(document.activeElement))) {
      chip.focus({ preventScroll: true });
    }
    slide.current?.cancel();
    const origin = visibleAnchor(list);
    if (origin && origin.day !== date) positions.current.set(origin.day, origin);
    const saved = date !== active ? positions.current.get(date) : undefined;
    align(list, saved ?? { day: date, event: "", top: 0 });
    anchor.current = visibleAnchor(list);
    setDay(date);
    const direction = Math.sign(index - days.indexOf(active));
    if (direction && !focus && !list.closest(".p-reduce") &&
        !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      const dx = direction * (list.matches(":dir(rtl)") ? -1 : 1);
      slide.current = list.firstElementChild?.animate?.(
        [{ transform: `translateX(${dx * 24}px)` }, { transform: "translateX(0)" }],
        { duration: 200, easing: "ease-out" });
    }
  }
  const swipe = useSwipe(dir => jump(days.indexOf(active) + (pane.current?.matches(":dir(rtl)") ? -dir : dir)));
  useLayoutEffect(() => {
    const bar = strip.current;
    const item = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (bar && item) reveal(bar, item);
  }, [active, view.oldest]);
  function updateDay() {
    if (!pane.current) return;
    anchor.current = visibleAnchor(pane.current);
    if (anchor.current) setDay(anchor.current.day);
  }

  function expand(event: string) {
    const expanded = view.expanded.includes(event)
      ? view.expanded.filter(id => id !== event) : [...view.expanded, event];
    setView({ ...view, expanded, anchor: anchor.current });
  }
  const canFilter = onIndex && counts.size > 1;
  return <div className="story-timeline">
    {ready && <Restore entry={key} pane={pane} />}
    <div className="story-actions">
      {details}<Resume story={story} />
      {canFilter && <IconButton icon="filters" label={view.facet ? "Filter earlier developments · Filter active" : "Filter earlier developments"} aria-expanded={view.filters}
        onClick={() => setView({ ...view, filters: !view.filters, anchor: anchor.current })} />}
    </div>
    {(!canFilter || view.filters) && <FacetChips counts={counts} total={total} chosen={view.facet}
      choose={facet => { positions.current.clear(); setDay(""); setView({ ...view, facet, anchor: undefined }); }} />}
    <div className="story-controls">
      <div className="story-dates hide-scroll" role="group" aria-label="Dates in IST" ref={strip}
        onKeyDown={e => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          const current = Array.from(e.currentTarget.children).indexOf(e.target as Element);
          const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: days.length - 1 }[e.key];
          if (next !== undefined) { e.preventDefault(); jump(next, true); }
        }}>
        {days.map((d, i) => <button key={d} aria-label={d} aria-pressed={d === active} onClick={event => jump(i, event.detail === 0)}>
          {days[0].slice(-4) !== days.at(-1)?.slice(-4) ? d : shortDate(dates.get(d)!)}
        </button>)}
      </div>
      <SingleChoice label="Timeline order"
        options={[{ value: "latest", label: "Latest first" }, { value: "oldest", label: "Oldest first" }]}
        value={view.oldest ? "oldest" : "latest"}
        onChange={order => {
          positions.current.clear();
          setView({ ...view, oldest: order === "oldest", anchor: anchor.current });
        }} />
    </div>
    <div ref={pane} className="story-scroll" role="region" aria-label={details ? "Earlier developments in IST" : "Developments in IST"} tabIndex={0}
      {...swipe} onScroll={updateDay} onFocus={updateDay}>
      <StoryTimeline story={{ developments: rows, cast: [] }} chips={false}
        expanded={view.expanded} expand={expand} />
    </div>
  </div>;
}

// Mount after the history view (facet, order and disclosures) has rendered.
function Restore({ entry, pane }: { entry: string; pane: RefObject<HTMLDivElement | null> }) {
  useScrollRestore(entry, true, pane);
  return null;
}
