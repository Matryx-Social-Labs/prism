"use client";

import { useScrollRestore } from "@/lib/useScrollRestore";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { FacetChips, StoryTimeline } from "@/components/StoryTimeline";
import { fetchStoryDevelopments, type StoryDevelopment, type StoryFacetCount } from "@/lib/api";
import { directEntry, memberLink, windowPlace } from "./storySelection";
import { fmt, notHere } from "./figures";

// A page of related records remains usable before and without verification.
// Facets count the group. Only the latest chosen page can replace the list.
type View = { facet: string | null; rows: StoryDevelopment[]; cursor: string | null };
type Failed = { facet: string | null; before: string | null } | null;


/** The rows shown, then the new page's rows not already among them: a record's
 *  published time can move between two page requests, and a repeated React key
 *  would break the list. */
function append(rows: StoryDevelopment[], more: StoryDevelopment[]): StoryDevelopment[] {
  const seen = new Set(rows.map((d) => d.id));
  const result = [...rows];
  for (const d of more) {
    if (!seen.has(d.id)) result.push(d);
    seen.add(d.id);
  }
  return result;
}

export function Developments({ slug, developments, nextBefore, facets, total, owner = slug, restoring = true, pending }: {
  slug: string;
  developments: StoryDevelopment[];
  nextBefore: string | null;
  facets: StoryFacetCount[];
  /** counts.developments: the whole story. */
  total: number;
  owner?: string;
  pending?: RefObject<boolean>;
  restoring?: boolean;
}) {
  const key = directEntry(owner);
  const first: View = { facet: null, rows: append([], developments), cursor: nextBefore };
  const [view, setView] = useState<View>(first);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<Failed>(null);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(0); // the request whose answer still counts
  const list = useRef<HTMLDivElement>(null);
  const focusOn = useRef<string | null>(null); // the first new row after an append

  const origins = useRef(new Map<string, string | null>(developments.map(d => [d.id, null])));
  const [settled, setSettled] = useState(false);
  const [jumped, setJumped] = useState(false);

  // A large group can have thousands of pages. On traversal re-fetch
  // just the page containing the clicked record, never replay the walk.
  useEffect(() => {
    if (!restoring) return;
    const saved = history.state?.prismReportPage;
    const marker = history.state?.prismPlace;
    if (!arrivedByTraversal() || !pending?.current || marker?.key !== key ||
        saved?.key !== key || marker.href !== saved.href || (!saved.before && !saved.facet)) {
      setSettled(true);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const { before, facet, href } = saved;
    Promise.resolve().then(async () => {
      if (signal.aborted) return;
      const page = await fetchStoryDevelopments(slug, { before, facet, signal });
      if (signal.aborted || !pending.current || !page.developments.some(d => href === `/story/${d.id}`)) return;
      const rows = append([], page.developments.map(notHere));
      for (const d of rows) origins.current.set(d.id, before);
      setView({ facet, rows, cursor: page.next_before });
      setJumped(!!before);
    }).catch(() => {
      // The original SSR page and manual pagination remain usable.
    }).finally(() => { if (!signal.aborted) setSettled(true); });
    return () => controller.abort();
  }, [key, pending, restoring, slug]);

  useLayoutEffect(() => {
    if (!restoring || !settled || !arrivedByTraversal()) return;
    const marker = history.state?.prismPlace;
    const timeline = history.state?.prismTimeline;
    if (!pending?.current || marker?.key !== key) {
      rememberEntry({ prismPlace: { key, y: 0 } });
    } else if (marker.href && list.current) {
      const link = memberLink(list.current, marker.href);
      if (timeline?.key === key && timeline.href === marker.href && Number.isFinite(timeline.top)) {
        // The fallback may have only the first page. It may restore an
        // available link, but must leave the verified pane's anchor intact.
        rememberEntry({
          prismPlace: link ? windowPlace(key, link, timeline.top) : { key, y: 0 },
          prismTimeline: { ...timeline, retryPlace: timeline.retryPlace ?? marker },
        });
      } else if (!link && (timeline?.href || history.state?.prismReportPage?.href === marker.href)) {
        rememberEntry({ prismPlace: { key, y: 0 } });
      }
    }
  }, [key, pending, restoring, settled]);
  useScrollRestore(key, restoring && settled && developments.length > 0);

  useLayoutEffect(() => {
    function capture(event: MouseEvent) {
      const link = navigationLink(event);
      if (!link || !list.current?.contains(link)) return;
      const before = origins.current.get(link.pathname.slice("/story/".length));
      // SSR links are usable during the walk, before R11 may restore.
      const top = link.getBoundingClientRect().top;
      rememberEntry({
        prismPlace: windowPlace(key, link, top),
        prismReportPage: { key, before, facet: view.facet, href: link.pathname, top },
        prismTimeline: null,
      });
    }
    document.addEventListener("click", capture, true);
    return () => document.removeEventListener("click", capture, true);
  }, [key, view.facet]);

  // After an append the reader goes on from the first new row, and focus is not
  // dropped to <body> when the button unmounts on the last page.
  useEffect(() => {
    const id = focusOn.current;
    if (!id) return;
    focusOn.current = null;
    [...(list.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])].find((a) => a.getAttribute("href") === `/story/${id}`)?.focus();
  }, [view]);

  const counts = new Map(facets.map((f) => [f.facet, f.n]));
  const of = view.facet ? counts.get(view.facet) ?? 0 : total;

  async function load(facet: string | null, before: string | null) {
    const id = ++latest.current;
    setLoading(true);
    setFailed(null);
    try {
      const page = await fetchStoryDevelopments(slug, { ...(before ? { before } : {}), ...(facet ? { facet } : {}) });
      if (id !== latest.current) return;
      const more = append([], page.developments.map(notHere));
      if (!before) {
        origins.current.clear();
        setJumped(false);
      }
      for (const d of more) if (!origins.current.has(d.id)) origins.current.set(d.id, before);
      setView((v) => {
        if (!before) return { facet, rows: more, cursor: page.next_before };
        const rows = append(v.rows, more);
        // The first new row; with none new, the last row, so focus has somewhere to stay.
        focusOn.current = (rows[v.rows.length] ?? rows[rows.length - 1])?.id ?? null;
        return { facet, rows, cursor: page.next_before };
      });
      setLoaded(true);
    } catch {
      if (id === latest.current) setFailed({ facet, before });
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }

  function choose(facet: string | null) {
    if (facet) return void load(facet, null);
    latest.current += 1; // drop whatever is in flight
    origins.current = new Map(developments.map(d => [d.id, null]));
    setJumped(false);
    setView(first);
    setLoading(false);
    setFailed(null);
    setLoaded(true);
  }

  return (
    <>
      {jumped && <button className="story-action" onClick={() => choose(null)}>Back to first page</button>}
      <FacetChips counts={counts} total={total} chosen={view.facet} choose={choose} />
      <div ref={list} aria-busy={loading}>
        {view.rows.length ? <StoryTimeline story={{ developments: view.rows, cast: [] }} mode="related" chips={false} />
          : <p>No records available.</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        {(view.cursor || failed) && (
          <button type="button" className="p-btn p-btn--secondary" disabled={loading}
            onClick={() => (failed ? load(failed.facet, failed.before) : load(view.facet, view.cursor))}>
            {loading ? "Loading…" : failed ? "Try again" : "More records"}
          </button>
        )}
        <p role="status" aria-live="polite" className="flex flex-wrap items-baseline gap-x-3">
          {loading && <span style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>Loading…</span>}
          {!loading && loaded && <span className="p-count"><span className="sr-only">Showing </span>{fmt(view.rows.length)} of {fmt(of)}</span>}
          {failed && <span style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>{failed.before ? "More records could not load." : "These records could not load."}</span>}
        </p>
      </div>
    </>
  );
}
