"use client";

import Link from "next/link";

import { CoverageBar, CoverageLegend, OutletIcon } from "@/components/Coverage";
import { PhotoDeck } from "@/components/PhotoDeck";
import { Rail } from "@/components/Rail";
import { RelatedRoutes } from "@/components/RelatedRoutes";
import { SectionHead } from "@/components/SectionHead";
import { BackBar } from "@/components/ui";
import type { StoryOutlet, TrendingStoryDetail } from "@/lib/api";
import { publishers } from "@/lib/coverage";
import { canonicalUuid } from "@/lib/arc";
import { TimelinePane } from "./TimelinePane";
import { arrivedByTraversal, rememberEntry } from "@/lib/nav";
import { directEntry, usePendingReturn, useSelection } from "./storySelection";
import { entityRel } from "@/lib/entities";
import { framesFromStory } from "@/lib/photos";
import { Developments } from "./Developments";
import { MarkRead } from "./MarkRead";
import { notHere, plural, reach } from "./figures";
import { LatestRecord, WhereItStands } from "./WhereItStands";

function RailHead({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="p-eyebrow mb-1 pb-2" style={{ borderBottom: "var(--rule-section) solid var(--ink)" }}>{children}</h2>;
}

/** One row per masthead: a publisher's language editions (separate entries in the API's list)
 *  summed under its busiest one, most reports first — so the rows count what the heading counts. */
function byMasthead(outlets: StoryOutlet[]): StoryOutlet[] {
  const rows = new Map<string, StoryOutlet>();
  for (const o of outlets) {
    const seen = rows.get(o.outlet.publisher);
    rows.set(o.outlet.publisher, seen ? { ...seen, reports: seen.reports + o.reports } : o);
  }
  return [...rows.values()].sort((a, b) => b.reports - a.reports || a.outlet.name.localeCompare(b.outlet.name));
}

// Only whole-story report counts are supplied per outlet. A member's
// source_count counts publishers and cannot establish reports per day.
function StoryRail({ s }: { s: TrendingStoryDetail }) {
  // Distinct mastheads (The Hindu's English and Tamil editions count once), so
  // the bar, its count and the legend print the same number.
  const outlets = publishers((s.outlets ?? []).map((o) => o.outlet));
  const mastheads = byMasthead(s.outlets ?? []);
  return (
  <Rail className="grid min-w-0 content-start gap-6" label="About this story">
    <section aria-labelledby="coverage-title" className="hidden gap-2 lg:grid">
      <RailHead id="coverage-title">Coverage</RailHead>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <CoverageBar outlets={outlets} fallbackCount={s.source_count} size="lg" width={300} draw className="max-w-full" />
        <span className="p-count" style={{ fontSize: 12.5, color: "var(--ink-2)" }}>{reach(s.counts.outlets, s.counts.languages)}</span>
      </span>
      {outlets.length > 0 && <CoverageLegend outlets={outlets} />}
    </section>
    {mastheads.length > 0 && (
      <section aria-labelledby="outlets-title" className="hidden lg:block">
        <RailHead id="outlets-title">Who reported it · <span className="font-mono">{s.counts.outlets}</span></RailHead>
        <ol>
          {mastheads.slice(0, 12).map(({ outlet, reports }) => (
            <li key={outlet.slug} className="flex items-center gap-2.5 border-b py-2" style={{ borderColor: "var(--line)" }}>
              <OutletIcon publisher={outlet.publisher} domain={outlet.domain} code={outlet.code} name={outlet.name} size={24} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]" style={{ font: "var(--t-ui)" }}><bdi>{outlet.name}</bdi></span>
              <span className="p-count">{plural(reports, "report", "reports")}</span>
            </li>
          ))}
        </ol>
        {mastheads.length > 12 && <p className="p-count mt-2">+{mastheads.length - 12} more</p>}
      </section>
    )}
    {s.cast.length > 0 && (
      <section aria-labelledby="cast-title">
        <RailHead id="cast-title">People and organisations named · <span className="font-mono">{s.cast.length}</span></RailHead>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(s.cast_refs?.length ? s.cast_refs : s.cast.map((name) => ({ name, slug: null }))).slice(0, 12).map((c) =>
            c.slug ? <Link key={c.name} href={`/entity/${c.slug}`} rel={entityRel(c)} className="p-chip">{c.name}</Link> : <span key={c.name} className="p-chip">{c.name}</span>,
          )}
        </div>
      </section>
    )}
  </Rail>
  );
}

export function StoryArc({ s }: { s: TrendingStoryDetail }) {
  const verified = s.boundary_status === "verified";
  const pending = usePendingReturn();
  const selection = useSelection(verified && canonicalUuid(s.id) && s.counts.developments > 1 && s.counts.developments <= 100
    ? s.canonical_slug : null, s.counts.developments, s);
  const story = selection.verified;

  function retry() {
    // Clicking retry follows an explicit request to reopen this timeline.
    // Reuse the original pane coordinates only for a confirmed return row.
    const report = history.state?.prismReportPage;
    if (arrivedByTraversal() && report?.key === directEntry(s.id) && report.timelinePlace?.href === report.href) {
      pending.current = true;
      rememberEntry({ prismPlace: report.timelinePlace, prismReportPage: null });
    }
    selection.retry();
  }
  const photos = framesFromStory(s.photos ?? []);
  const route = (
    <section id="developments" aria-labelledby="developments-title" className="scroll-mt-20">
      <SectionHead id="developments-title" title={story ? "All developments" : "Related records"} />
      {story ? <TimelinePane key={story.id} story={story} pending={pending} /> : <>
        {verified && <div role="status" className="reader-meta">
          {selection.loading ? (selection.started && "Checking developments…") : "Showing records without a confirmed timeline."}
          {!selection.loading && s.counts.developments <= 100 && s.counts.developments > 1 &&
            <button className="story-action" onClick={retry}>Try again</button>}
        </div>}
        <Developments key={s.id + s.developments[0]?.id} slug={s.canonical_slug}
          developments={s.developments.map(notHere)} nextBefore={s.next_before} facets={s.facets ?? []}
          total={s.counts.developments} owner={s.id} pending={pending} restoring={!selection.loading} />
      </>}
    </section>
  );

  return (
    <div data-reader className="story-shell">
      <MarkRead storyId={s.id} />
      <div className="contents lg:hidden"><BackBar label="Stories" href="/trending" /></div>
      <div className="story-direct mx-auto grid grid-cols-[minmax(0,1fr)] max-w-[1020px] gap-8 px-[var(--gutter)] pb-[calc(var(--tabbar)+32px)] pt-4 lg:grid-cols-[minmax(0,640px)_340px] lg:justify-center lg:gap-10 lg:pb-16 lg:pt-8">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
          <WhereItStands s={s} complete={!!story} />
          {story && !s.latest && <LatestRecord row={story.latest} photos={s.photos} />}
          {route}
          {photos.length > 0 && (
            <section aria-labelledby="photos-title">
              <SectionHead id="photos-title" title="From the reports" sub={plural(photos.length, "photograph", "photographs")} />
              <div className="mt-3"><PhotoDeck key={s.id} frames={photos} /></div>
            </section>
          )}
          {(s.related?.length ?? 0) > 0 && (
            <section aria-labelledby="related-title">
              <SectionHead id="related-title" title="Related stories" hint="Different stories that touch this one, by the people and organisations they share or a causal note across the boundary. Not part of this story." />
              <div className="mt-2"><RelatedRoutes related={s.related} indexable={verified} /></div>
            </section>
          )}
        </div>
        <StoryRail s={s} />
      </div>
    </div>
  );
}
