import Link from "next/link";

import { ShareButton } from "@/components/ShareButton";
import { StatusPill } from "@/components/StatusPill";
import { OutletIcon } from "@/components/Coverage";
import { PhotoImg } from "@/components/PhotoImg";
import { framesFromStory } from "@/lib/photos";
import type { StoryDevelopment, StoryPhoto, StoryEdge, TrendingStoryDetail } from "@/lib/api";
import { istTime, reportedAt, shortDate } from "@/lib/dateline";
import { detectScript, headlineLang, langName, textAttrs } from "@/lib/languages";
import { sectorGroup } from "@/lib/sectors";
import { FIGURE_BOX, Figure, counted, plural, reach } from "./figures";
import { WhoReported } from "./WhoReported";

/**
 * The head of a story's page: its subject (and, while provisional, its
 * status), its name, where it stands in four whole-story counts, and its
 * featured record, identified as latest only after the membership check.
 * Every count is the story's (s.counts), never the page of developments it
 * came with.
 */
const DAY_MS = 86_400_000;
const QUIET_AFTER_DAYS = 7;

/** "Name — 5,690 developments, 41 outlets, 6 languages.": what Share sends. */
function shareText(s: TrendingStoryDetail, verified: boolean): string {
  const c = s.counts;
  const parts = [
    counted(c.developments) && (verified ? plural(c.developments, "development", "developments") : plural(c.developments, "story", "stories")),
    counted(c.outlets) && plural(c.outlets, "outlet", "outlets"),
    counted(c.languages) && plural(c.languages, "language", "languages"),
  ].filter(Boolean);
  return parts.length ? `${s.label} — ${parts.join(", ")}.` : s.label;
}

// Story photos are pooled. Never present an unrelated development’s credit.
export function LatestRecord({ row, photos }: { row: StoryDevelopment; photos: StoryPhoto[] }) {
  const frame = framesFromStory(photos ?? []).find(photo => photo.image_url === row.image_url);
  const at = row.first_published_at!;
  return <div className="story-latest">
    {frame && <a href={frame.url} aria-label={`Original report · ${frame.source_name}`} className="story-photo" target="_blank" rel="noopener noreferrer">
      <PhotoImg src={frame.image_url} alt={`Photo: ${frame.source_name}`} />
      <span><OutletIcon publisher={frame.publisher} domain={frame.domain} code={frame.code ?? ""}
        name={frame.source_name} size={20} /><bdi>{frame.source_name}</bdi></span>
    </a>}
    <Link data-story-action="latest" href={`/story/${row.id}`} prefetch={false}>
      <span className="story-counts"><strong>Latest</strong> <time dateTime={at}>{shortDate(at)} · {istTime(at)} IST</time></span>
      <span {...textAttrs(headlineLang(row.title))}>{row.title}</span>
    </Link>
  </div>;
}

function Latest({ d, quiet, storyOutlets, complete }: { d: StoryEdge; quiet: boolean; storyOutlets: number; complete: boolean }) {
  const at = reportedAt(d);
  const when = at && (quiet || !d.first_published_at ? shortDate(at) : `${shortDate(at)} · ${istTime(at)} IST`);
  const lang = d.headline_lang && d.headline_lang !== "en" ? d.headline_lang : null;
  const prism = counted(d.reports) ? `Prism's headline, from ${plural(d.reports, "report", "reports")}` : "Prism's headline";
  const by = d.headline_by === "prism" ? prism : d.lead_outlet && `${d.lead_outlet}'s headline`;
  const single = d.outlets === 1;
  const spread = single ? null : reach(d.outlets, d.languages);
  return (
    <section aria-labelledby="latest-title" className="grid gap-1">
      <div className="flex items-baseline gap-2">
        <h2 id="latest-title" className="p-eyebrow">{!complete ? "From the reporting" : quiet ? "Last development" : "Latest"}</h2>
        {when && <time dateTime={at ?? undefined} className="p-count">{when}</time>}
      </div>
      <Link data-story-action="latest" prefetch={false} href={`/story/${d.id}`} {...textAttrs(headlineLang(d.title, d.headline_lang))} className="p-headline min-h-11 underline-offset-4 hover:underline" style={{ font: "var(--t-title)", color: "var(--ink)" }}>{d.title}</Link>
      {by && <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>{lang ? `${by} in ${langName(lang)}` : by}</p>}
      {single && storyOutlets > 1 && <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>One source so far</p>}
      {spread && <p className="p-count">{spread}</p>}
    </section>
  );
}

function Figures({ s, verified }: { s: TrendingStoryDetail; verified: boolean }) {
  const c = s.counts;
  const [one, many] = verified ? ["development", "developments"] : ["story", "stories"];
  return (
    // role="list": VoiceOver drops list semantics under list-style: none.
    <ul role="list" aria-labelledby="stands-title" className="flex justify-between gap-x-3">
      <li>
        {counted(c.days) && s.first
          ? <Link data-story-action="first" prefetch={false} href={`/story/${s.first.id}`} className={FIGURE_BOX}><Figure n={c.days} one="day running" many="days running" /></Link>
          : <span className={FIGURE_BOX}><Figure n={c.days} one="day running" many="days running" /></span>}
      </li>
      <li>
        {counted(c.developments)
          ? <a href="#developments" className={FIGURE_BOX}><Figure n={c.developments} one={one} many={many} /></a>
          : <span className={FIGURE_BOX}><Figure n={null} one={one} many={many} /></span>}
      </li>
      <WhoReported outlets={s.outlets ?? []} counts={c} />
    </ul>
  );
}

export function WhereItStands({ s, complete }: { s: TrendingStoryDetail; complete: boolean }) {
  const verified = s.boundary_status === "verified";
  const group = sectorGroup(s.sector);
  const at = s.latest ? reportedAt(s.latest) : null;
  const idle = at ? Math.floor((Date.now() - Date.parse(at)) / DAY_MS) : NaN;
  const quiet = complete && idle >= QUIET_AFTER_DAYS;
  return (
    <header className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {group && <span className="p-meta"><span className="p-meta__subject">{group.name}</span></span>}
          {!verified && <StatusPill status="provisional" label="Provisional grouping" />}
        </div>
        <ShareButton url={`/trending/${s.canonical_slug}`} title={shareText(s, verified)} />
      </div>
      <h1 {...textAttrs(detectScript(s.label))} className="text-balance [font:var(--t-display-m)] lg:[font:var(--t-display-l)]" style={{ letterSpacing: "var(--track-display)" }}>{s.label}</h1>
      {!verified && <p className="max-w-[60ch]" style={{ font: "var(--t-body)", color: "var(--ink-2)" }}>These reports may belong together. Prism has not confirmed an order of events.</p>}
      <div className="grid gap-1.5">
        <h2 id="stands-title" className="sr-only">Where it stands</h2>
        <Figures s={s} verified={verified} />
        {s.counts.outlets === 1 && <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>One source so far</p>}
        {quiet && <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>Nothing new in {idle} days.</p>}
      </div>
      {s.latest && <Latest complete={complete} d={s.latest} quiet={quiet} storyOutlets={s.counts.outlets} />}
    </header>
  );
}
