"use client";

import { useScrollRestore } from "@/lib/useScrollRestore";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { FacetChips, StoryTimeline } from "@/components/StoryTimeline";
import { fetchStoryDevelopments, type StoryDevelopment, type StoryFacetCount } from "@/lib/api";
import { fmt, notHere } from "./figures";

/**
 * A story's developments, one page of the lean developments route at a time
 * (newest first): the facet chips count the whole story and refetch, "Older
 * developments" ("Older reports" while the grouping is provisional) appends
 * the next page by its cursor. A response that arrives after the reader chose
 * again is dropped. The count shown and any failure are announced from one
 * status line. The rows print through StoryTimeline with its own chips off.
 */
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

export function Developments({ slug, developments, nextBefore, facets, total, owner = slug, restoring = true, pending, mode }: {
  slug: string;
  developments: StoryDevelopment[];
  nextBefore: string | null;
  facets: StoryFacetCount[];
  /** counts.developments: the whole story. */
  total: number;
  owner?: string;
  pending?: RefObject<boolean>;
  restoring?: boolean;
  mode: "timeline" | "related";
}) {
  const key = `trending:${owner}:reports`;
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
    if (!settled) return;
    if (arrivedByTraversal() && (!pending?.current || history.state?.prismPlace?.key !== key)) {
      rememberEntry({ prismPlace: { key, y: 0 } });
    }
  }, [key, pending, settled]);
  useScrollRestore(key, restoring && settled && developments.length > 0);

  useEffect(() => {
    function capture(event: MouseEvent) {
      const link = navigationLink(event);
      if (!link || !list.current?.contains(link)) return;
      const before = origins.current.get(link.pathname.slice("/story/".length));
      rememberEntry({ prismReportPage: { key, before, facet: view.facet, href: link.pathname } });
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

  const noun = mode === "related" ? "reports" : "developments";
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
            {loading ? "Loading…" : failed ? "Try again" : `Older ${noun}`}
          </button>
        )}
        <p role="status" aria-live="polite" className="flex flex-wrap items-baseline gap-x-3">
          {loading && <span style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>Loading…</span>}
          {!loading && loaded && <span className="p-count"><span className="sr-only">Showing </span>{fmt(view.rows.length)} of {fmt(of)}</span>}
          {failed && <span style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>{failed.before ? `Older ${noun} could not load.` : `These ${noun} could not load.`}</span>}
        </p>
      </div>
    </>
  );
}
