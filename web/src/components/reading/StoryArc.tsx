import Link from "next/link";

import { Attention } from "@/components/Attention";
import { BranchTree } from "@/components/BranchTree";
import { CoverageBar, CoverageLegend, OutletIcon } from "@/components/Coverage";
import { PhotoDeck } from "@/components/PhotoDeck";
import { Rail } from "@/components/Rail";
import { RelatedRoutes } from "@/components/RelatedRoutes";
import { RouteMap } from "@/components/RouteMap";
import { SectionHead } from "@/components/SectionHead";
import { BackBar } from "@/components/ui";
import type { StoryDevelopment, StoryOutlet, TrendingStoryDetail } from "@/lib/api";
import { publishers } from "@/lib/coverage";
import { reportedAt } from "@/lib/dateline";
import { entityRel } from "@/lib/entities";
import { framesFromStory } from "@/lib/photos";
import { spineLength } from "@/lib/spine";
import { Developments } from "./Developments";
import { notHere, plural, reach } from "./figures";
import { WhereItStands } from "./WhereItStands";

/**
 * The whole story (Design System v2 · Reading board, flow 02): where it stands
 * (WhereItStands: subject, name, the whole story's counts, its latest
 * development, Share), then its developments a page at a time, newest first
 * (Developments); a provisional grouping lists its related reporting on dashed
 * rules and says no order is implied. Beside it at lg: sources per day (only
 * when the page holds every development), the coverage split and who reported
 * it — on a phone those two live in the Who reported it panel the header's
 * figures open. Who is in it follows.
 *
 * A server component: the parts that move (the figures' panel, the paged list,
 * the map, the tree, the chart's table toggle, Share) are client components.
 */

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

/** Beside the story at lg; below lg only sources per day and who is in it (the header's panel holds the rest). */
function StoryRail({ s, developments }: { s: TrendingStoryDetail; developments: StoryDevelopment[] }) {
  // Distinct mastheads (The Hindu's English and Tamil editions count once), so
  // the bar, its count and the legend print the same number.
  const outlets = publishers((s.outlets ?? []).map((o) => o.outlet));
  // ponytail: Sources per day cannot be drawn from one page of developments; it
  // shows only when the page holds them all (T-052 decides whether a per-day aggregate earns its place).
  const dated = s.developments.length >= s.counts.developments && s.developments.some((d) => reportedAt(d));
  const mastheads = byMasthead(s.outlets ?? []);
  return (
  <Rail className="grid min-w-0 content-start gap-6" label="About this story">
    {dated && (
      <section aria-labelledby="attention-title">
        <RailHead id="attention-title">Sources per day</RailHead>
        <Attention developments={developments} />
      </section>
    )}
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
              <OutletIcon domain={outlet.domain} code={outlet.code} name={outlet.name} size={24} />
              <span dir="auto" className="min-w-0 flex-1 truncate" style={{ font: "var(--t-ui)" }}>{outlet.name}</span>
              <span className="p-count">{plural(reports, "report", "reports")}</span>
            </li>
          ))}
        </ol>
        {mastheads.length > 12 && <p className="p-count mt-2">+{mastheads.length - 12} more</p>}
      </section>
    )}
    {s.cast.length > 0 && (
      <section aria-labelledby="cast-title">
        <RailHead id="cast-title">Who is in it · <span className="font-mono">{s.cast.length}</span></RailHead>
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
  // The tree, like the rail's chart, only when the page holds the whole story.
  const whole = s.developments.length >= s.counts.developments;
  const tree = verified && whole && s.branches && s.branches.nodes.length > 0 ? s.branches : null;
  // No development is "here" on the story's own page: that mark belongs to a record.
  const developments = s.developments.map(notHere);
  // A main line of one or two stations has nothing to fold: open the list on everything.
  const openAll = !tree || spineLength(tree) < 3;
  const photos = s.photos ?? [];
  const list = (mode: "timeline" | "related") => (
    // Keyed on the newest row: a revalidated page with a new latest starts the list over.
    <Developments key={s.developments[0]?.id ?? "none"} slug={s.canonical_slug} developments={developments} nextBefore={s.next_before} facets={s.facets ?? []}
      total={s.counts.developments} cast={mode === "timeline" ? s.timeline_cast : []} mode={mode} />
  );

  const route = verified ? (
    <>
      {tree && (
        <section aria-labelledby="route-title">
          <SectionHead
            id="route-title"
            title="How it unfolded"
            sub={[plural(tree.shape.developments, "development", "developments"), plural(tree.shape.branches, "branch", "branches"), ...(tree.shape.satellites ? [`${tree.shape.satellites} also reported`] : [])].join(" · ")}
          />
          <div className="mt-2"><RouteMap tree={tree} developments={developments} /></div>
        </section>
      )}
      {tree ? (
        <section aria-labelledby="developments">
          <SectionHead id="developments" title="All developments" sub="main line and branches" />
          <div className="mt-2"><BranchTree tree={tree} developments={developments} defaultAll={openAll} readout={false} /></div>
        </section>
      ) : (
        <section aria-labelledby="developments">
          <SectionHead id="developments" title="All developments" sub={plural(s.counts.developments, "development", "developments")} />
          <div className="mt-2">{list("timeline")}</div>
        </section>
      )}
    </>
  ) : (
    <section aria-labelledby="developments">
      <h2 id="developments" className="sr-only">Related reporting</h2>
      <p className="mb-2" style={{ font: "var(--t-body-s)", color: "var(--ink-3)" }}>Related reporting, grouped automatically and under review. No chronology implied.</p>
      {list("related")}
    </section>
  );

  return (
    <>
      {/* display:contents, so the bar sticks to the page and not to a wrapper its own height. */}
      <div className="contents lg:hidden"><BackBar label="Stories" href="/trending" /></div>
      <div className="mx-auto grid max-w-[1020px] gap-8 px-[var(--gutter)] pb-[calc(var(--tabbar)+32px)] pt-4 lg:grid-cols-[minmax(0,640px)_340px] lg:justify-center lg:gap-10 lg:pb-16 lg:pt-8">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
          <WhereItStands s={s} />
          {route}
          {photos.length > 0 && (
            <section aria-labelledby="photos-title">
              <SectionHead id="photos-title" title="From the reports" sub={plural(photos.length, "photograph", "photographs")} />
              <div className="mt-3"><PhotoDeck frames={framesFromStory(photos)} /></div>
            </section>
          )}
          {(s.related?.length ?? 0) > 0 && (
            <section aria-labelledby="related-title">
              <SectionHead id="related-title" title="Related stories" hint="Different stories that touch this one, by the cast they share or a causal note across the boundary. Not part of this story." />
              <div className="mt-2"><RelatedRoutes related={s.related} indexable={verified} /></div>
            </section>
          )}
        </div>
        <StoryRail s={s} developments={developments} />
      </div>
    </>
  );
}
