"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Corner } from "@/components/icons";
import type { StoryDevelopment, StoryTimelineData } from "@/lib/api";
import { billingDay, istTime, reportedAt, shortDate } from "@/lib/dateline";
import { headlineLang, textAttrs } from "@/lib/languages";

/** day prints on the first row of a day; spoken is the same day, read aloud on the rows after it. */
type Gutter = { at: string | null; day: string; spoken: string; time: string };

/** The gutter of each row: the IST day where it changes, and the first report's time. */
function gutters(developments: StoryDevelopment[]): Gutter[] {
  let prev = "";
  return developments.map((n) => {
    const at = reportedAt(n);
    const spokenDay = at ? shortDate(at) : ""; // "30 Sept": capitals can be spelled out letter by letter
    const day = spokenDay.toUpperCase();
    const first = day !== prev;
    prev = day;
    // occurred_at alone is a bare date (an older payload): no time to print.
    return { at, day: first ? day : "", spoken: first ? "" : spokenDay, time: n.first_published_at ? istTime(n.first_published_at) : "" };
  });
}

function When({ g, className = "" }: { g: Gutter; className?: string }) {
  return (
    <time dateTime={g.at ?? undefined} className={`grid font-mono text-[11px] leading-[1.4] ${className}`} style={{ color: "var(--ink-3)" }}>
      {g.day && <span>{g.day}</span>}
      {g.spoken && <span className="sr-only">{g.spoken} </span>}
      {g.time && <span>{g.time}</span>}
    </time>
  );
}

function sources(n: number | undefined): string | null {
  return n == null ? null : `${n} ${n === 1 ? "outlet" : "outlets"}`;
}

// What kind of development each record is in its story — the judge's fixed list
// (correlation/verify.FACETS), in this order on every story.
const FACETS: [string, string][] = [
  ["event", "What happened"], ["investigation", "Investigation"], ["response", "Response"], ["diplomacy", "Diplomacy"],
  ["people", "People"], ["reactions", "Reactions"], ["politics", "Politics"], ["impact", "Impact"],
  ["explainer", "Explainers"],
];

/** Chips that narrow the list to one kind of development, counted; absent below two kinds. */
export function FacetChips({ counts, total, chosen, choose }: {
  counts: Map<string, number>; total: number; chosen: string | null; choose: (facet: string | null) => void;
}) {
  const present = FACETS.filter(([key]) => (counts.get(key) ?? 0) > 0);
  if (present.length < 2) return null;
  return (
    <div role="group" aria-label="Kinds of development" className="mb-4 flex flex-wrap gap-1.5">
      <button type="button" className="p-chip" aria-pressed={chosen === null} onClick={() => choose(null)}>
        All <span className="p-chip__count">{total.toLocaleString("en-IN")}</span>
      </button>
      {present.map(([key, label]) => (
        <button key={key} type="button" className="p-chip" aria-pressed={chosen === key} onClick={() => choose(key)}>
          {label} <span className="p-chip__count">{counts.get(key)?.toLocaleString("en-IN")}</span>
        </button>
      ))}
    </div>
  );
}

export type ReadingLink = { label: string; navigate: (id: string) => void };

export function StoryTimeline({ story, mode = "timeline", chips: withChips = true, carry, expanded, expand }: {
  expanded?: string[];
  expand?: (id: string) => void;
  carry?: ReadingLink;
  story?: StoryTimelineData;
  mode?: "timeline" | "related";
  chips?: boolean;
}) {
  const [facet, setFacet] = useState<string | null>(null);
  const all = story?.developments ?? [];
  const cast = story?.cast ?? [];
  // A timeline only exists when there's more than just this event.
  if (!expand && !all.some(d => !d.is_current)) return null;

  const developments = facet ? all.filter((d) => d.facet === facet) : all;
  const when = gutters(developments);
  const counts = new Map<string, number>();
  for (const d of all) if (d.facet) counts.set(d.facet, (counts.get(d.facet) ?? 0) + 1);
  const chips = withChips && <FacetChips counts={counts} total={all.length} chosen={facet} choose={setFacet} />;

  if (mode === "related") {
    return (
      <>
      {chips}
      <ol className="p-print">
        {developments.map((n, i) => (
          <li
            key={n.id}
            className="grid grid-cols-[56px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-t py-3 sm:grid-cols-[64px_minmax(0,1fr)_auto]"
            style={{ borderTopStyle: "dashed", borderColor: "var(--line-strong)" }}
          >
            <When g={when[i]} />
            {n.is_current ? (
              <span style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>
                <span {...textAttrs(headlineLang(n.title))} className="p-headline">{n.title}</span> <span className="p-eyebrow ml-1 whitespace-nowrap">You are here</span>
              </span>
            ) : (
              <Link prefetch={false} href={`/story/${n.id}`} {...textAttrs(headlineLang(n.title))} className="p-headline inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline" style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>
                {n.title}
              </Link>
            )}
            {sources(n.source_count) && <span className="p-count col-start-2 sm:col-start-auto">{sources(n.source_count)}</span>}
          </li>
        ))}
      </ol>
      </>
    );
  }

  return (
    <div>
      {chips}
      {cast.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1" style={{ font: "var(--t-label)", color: "var(--ink-3)" }}>People and organisations named</span>
          {cast.map((name) => (
            <span key={name} className="p-chip">{name}</span>
          ))}
        </div>
      )}

      <ol className="story-rows">
        {developments.map((n, i) => (
          <li key={n.id} data-event={n.id} data-day={expand && n.first_published_at ? billingDay(n.first_published_at, { tag: false }) : undefined}
            data-current={n.is_current || undefined}>
            <When g={when[i]} />
            {n.is_current ? (
              <div><span {...textAttrs(headlineLang(n.title))}>{n.title}</span>
                <span className="p-eyebrow block">You are here</span>
              </div>
            ) : (
              <Link prefetch={false} href={`/story/${n.id}`} onNavigate={carry && (() => carry.navigate(n.id))}
                {...textAttrs(headlineLang(n.title))}>
                {n.title}
                {carry && <span dir="ltr" className="reader-meta block mt-1">Continue in {carry.label} if available · May count as a reading</span>}
              </Link>
            )}
            {expand && <button type="button" aria-expanded={expanded?.includes(n.id)}
              aria-label={`Reporting · ${n.title}`} onClick={() => expand(n.id)}><ChevronDown size={18} /></button>}
            {(!expand || expanded?.includes(n.id)) && <div className="story-reporting">
              {n.why && <p><Corner className="inline" /> {n.why}</p>}
              {sources(n.source_count) && <span>{sources(n.source_count)}{expand && " · "}</span>}
              {expand && (n.is_current ? "See Who reported it below." : "Open the record for the original reporting.")}
            </div>}
          </li>
        ))}
      </ol>
    </div>
  );
}
