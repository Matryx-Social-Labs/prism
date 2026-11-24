"use client";

import { useEffect, useRef, useState } from "react";

import { FacetChips, StoryTimeline } from "@/components/StoryTimeline";
import { fetchStoryDevelopments, type StoryDevelopment, type StoryFacetCount } from "@/lib/api";
import { fmt } from "./figures";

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

/** No development is "here" on the story's own page: that mark belongs to a record. */
export const notHere = (d: StoryDevelopment): StoryDevelopment => (d.is_current ? { ...d, is_current: false } : d);

/** The rows shown, then the new page's rows not already among them: a record's
 *  published time can move between two page requests, and a repeated React key
 *  would break the list. */
function append(rows: StoryDevelopment[], more: StoryDevelopment[]): StoryDevelopment[] {
  const seen = new Set(rows.map((d) => d.id));
  return [...rows, ...more.filter((d) => !seen.has(d.id))];
}

export function Developments({ slug, developments, nextBefore, facets, total, cast, mode }: {
  slug: string;
  developments: StoryDevelopment[];
  nextBefore: string | null;
  facets: StoryFacetCount[];
  /** counts.developments: the whole story. */
  total: number;
  cast: string[];
  mode: "timeline" | "related";
}) {
  const first: View = { facet: null, rows: developments, cursor: nextBefore };
  const [view, setView] = useState<View>(first);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<Failed>(null);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(0); // the request whose answer still counts
  const list = useRef<HTMLDivElement>(null);
  const focusOn = useRef<string | null>(null); // the first new row after an append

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
      const more = page.developments.map(notHere);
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
    setView(first);
    setLoading(false);
    setFailed(null);
    setLoaded(true);
  }

  const noun = mode === "related" ? "reports" : "developments";
  return (
    <>
      <FacetChips counts={counts} total={total} chosen={view.facet} choose={choose} />
      <div ref={list} aria-busy={loading}>
        <StoryTimeline story={{ developments: view.rows, cast }} mode={mode} chips={false} />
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
