"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Masthead } from "@/components/Masthead";
import { SectorStrip } from "@/components/SectorStrip";
import { StatusPill } from "@/components/StatusPill";
import { Alert, EmptyState } from "@/components/ui";
import { fetchTrending, type TrendingStory } from "@/lib/api";
import { arcHref, canonicalUuid, isStale, spanDays } from "@/lib/arc";
import { Ago } from "@/components/Ago";
import { istToday, longDay } from "@/lib/archive";
import { headlineLang, textAttrs } from "@/lib/languages";
import { loadProfile } from "@/lib/profile";
import { loadScope, saveScope, type Scope as SharedScope } from "@/lib/scope";
import { navFilter, navItem, sectorGroup } from "@/lib/sectors";
import { followRel } from "@/lib/seo";
import { arrivedByTraversal, rememberEntry, withModifier } from "@/lib/nav";
import { usePendingReturn, useSelection } from "./reading/storySelection";
import { reveal, TimelinePane, useSwipe, type Places } from "./reading/TimelinePane";
import { LatestRecord } from "./reading/WhereItStands";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { useStateName } from "@/lib/useStateName";
import { ForwardArrow, ReaderIcon } from "@/components/icons";

type Scope = Extract<SharedScope, "region" | "national">;

/** The API serves a ranked page, not the whole set: a full page prints "24+". */
const LIMIT = 24;

const unavailable = "Stories are unreachable right now.";
export function StoriesPage({ initial = null, initialFailed = false }: {
  initial?: TrendingStory[] | null;
  initialFailed?: boolean;
}) {
  const pending = usePendingReturn();
  const [slug, select] = useState<string>();
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("national");
  const [group, setGroup] = useState<string | null>(null);
  const [stories, setStories] = useState<TrendingStory[] | null>(initial);
  const seeded = useRef(initial !== null || initialFailed);
  const [error, setError] = useState<string | null>(initialFailed ? unavailable : null);
  // The profile is a client-only read: wait for it rather than fetch national
  // and then again scoped.
  const [ready, setReady] = useState(false);
  // Read the IST day after hydration, independently of the cached national list.
  const [date, setDate] = useState<string | null>(null);
  const stateName = useStateName(state);

  useLayoutEffect(() => {
    const saved = arrivedByTraversal() && history.state?.prismStoriesList;
    if (saved) {
      select(saved.slug);
      if (navItem(saved.group)) setGroup(saved.group);
    }
    const p = loadProfile();
    if (p?.state) setState(p.state);
    const scopeValue = loadScope(Boolean(p?.state));
    if (saved?.scope === "national" || (saved?.scope === "region" && p?.state)) setScope(saved.scope);
    else if (scopeValue) setScope(scopeValue === "region" ? "region" : "national");
    else if (p?.state) setScope("region");
    if (saved?.group || (p?.state && (saved?.scope ?? scopeValue ?? "region") === "region")) setStories(null);
    setReady(true);
    setDate(longDay(istToday()));
  }, []);

  const pickScope = (next: Scope) => {
    setScope(next);
    saveScope(next === "national" && loadScope() === "all" ? "all" : next);
  };

  useEffect(() => {
    if (!ready) return;
    if (seeded.current) {
      seeded.current = false;
      if (scope === "national" && !group) return;
    }
    setStories(null);
    setError(null);
    let cancelled = false;
    fetchTrending({ state: scope === "region" ? state : null, ...navFilter(group), limit: LIMIT, throwOnError: true })
      .then((s) => { if (!cancelled) setStories(s); })
      .catch(() => { if (!cancelled) setError(unavailable); });
    return () => { cancelled = true; };
  }, [scope, state, group, ready, attempt]);

  const picked = stories?.find(s => s.slug === slug) ?? stories?.[0];
  useLayoutEffect(() => {
    if (ready && picked) rememberEntry({ prismStoriesList: { slug: picked.slug, group, scope } });
  }, [picked, group, scope, ready]);

  // Only what the API gives: how many came back (a full page is "24+", the
  // list is capped), how many gained a new outlet in the last six hours, and
  // the order the API ranks them in.
  const subline = useMemo(() => {
    if (!stories?.length) return undefined;
    const n = stories.length >= LIMIT ? `${LIMIT}+` : String(stories.length);
    // Ranked by new reporting, so the moving ones come first: fewer than a full
    // page is the exact count; a full page of them may hide more ("24+").
    const movingN = stories.filter((s) => s.velocity > 0).length;
    const moving = movingN >= LIMIT ? `${LIMIT}+` : movingN ? String(movingN) : null;
    return `${n} developing ${stories.length === 1 ? "story" : "stories"}${moving ? ` · ${moving} moving now` : ""} · ranked by new reporting`;
  }, [stories]);

  const scopes: [Scope, string][] = [["region", stateName ?? "Your state"], ["national", "National"]];
  const subject = navItem(group)?.name ?? null;
  return (
    <div data-reader className="today-front stories-page mx-auto max-w-[1240px] px-[var(--gutter)] pb-[calc(var(--tabbar)+24px)] lg:pb-16">
      <Masthead dateline={null} />
      <div className="today-heading pt-3 lg:pt-6">
        <div className="today-titlebar">
          <h1 id="stories-title">Stories</h1>
          {date && <Link href="/archive" className="today-calendar"><ReaderIcon name="today" />{date}</Link>}
        </div>
        {state && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scope">
            {scopes.map(([s, l]) => (
              <button key={s} onClick={() => pickScope(s)} aria-pressed={scope === s} className="p-chip">{l}</button>
            ))}
          </div>
        )}
        <div className="today-subjects">
          <SectorStrip active={group} onPick={setGroup} allHref="/trending" allLabel="All stories" />
        </div>
        <section aria-labelledby="stories-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {error ? (
            <div><Alert tone="error">{error}</Alert><button className="story-action" onClick={() => retry(n => n + 1)}>Try again</button></div>
          ) : stories === null ? (
            <ArcListSkeleton />
          ) : stories.length === 0 ? (
            <EmptyState
              title={subject ? `No developing ${subject} stories right now` : "No developing stories right now"}
              action={subject ? <button type="button" onClick={() => setGroup(null)} className="p-link inline-flex min-h-11 items-center gap-1">All subjects <ForwardArrow /></button> : <button className="story-action" onClick={() => retry(n => n + 1)}>Try again</button>}
            >
              Check back later for new reporting.
            </EmptyState>
          ) : (
            picked && <Explorer stories={stories} picked={picked} select={select} ready={ready} pending={pending} />
          )}
        </section>
        {subline && <p className="reader-meta">{subline}</p>}
      </div>
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Counts({ story }: { story: TrendingStory }) {
  const span = spanDays(story);
  return <span className="story-counts">
    <span>{story.boundary_status === "verified" ? plural(story.developments, "development", "developments") : plural(story.developments, "story", "stories")} · {plural(story.source_count, "outlet", "outlets")}</span>
    {span ? ` · ${plural(span, "day", "days")}` : null}
  </span>;
}

type Selection = {
  picked: TrendingStory;
  pending: React.RefObject<boolean>;
  ready: boolean;
};

function Explorer({ stories, picked, select, ready, pending }: Selection & {
  stories: TrendingStory[]; select: (slug: string) => void;
}) {
  const rail = useRef<HTMLOListElement>(null);
  const places = useRef<Places>(new Map());
  const index = stories.indexOf(picked);
  const choose = (i: number, focus = false) => {
    if (!stories[i]) return;
    select(stories[i].slug);
    if (focus) rail.current?.children[i].querySelector("a")?.focus({ preventScroll: true });
  };
  const swipe = useSwipe(dir => choose(index + dir));
  useLayoutEffect(() => {
    if (rail.current) reveal(rail.current, rail.current.children[index] as HTMLElement);
  }, [index, ready]);
  return <div className="story-explorer">
    <ol ref={rail} aria-label="Choose a story" className="story-index" onKeyDown={e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const current = Array.from(e.currentTarget.children).indexOf((e.target as HTMLElement).closest("li")!);
      const next = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1,
        ArrowUp: current - 1, Home: 0, End: stories.length - 1, " ": current }[e.key];
      if (next !== undefined) { e.preventDefault(); choose(next, true); }
    }}>
      {stories.map((story, i) => {
        const verified = story.boundary_status === "verified";
        const title = story.label ?? story.hero_title;
        return <li key={story.slug}>
          <Link href={arcHref(story)} prefetch={false} rel={followRel(story.indexable ?? verified)} data-no-progress
            aria-current={story === picked ? "true" : undefined} aria-controls="story-focus" tabIndex={!ready || story === picked ? 0 : -1}
            className={`${story.source_count <= 1 ? "p-row--single" : ""} ${isStale(story) ? "p-row--stale" : ""}`}
            onClick={e => {
              if (withModifier(e) || e.button !== 0) return;
              e.preventDefault();
              choose(i);
            }}>
            {story.pinned && <span className="p-eyebrow">Pinned</span>}
            <span className="story-name" {...textAttrs(headlineLang(title))}>{title}</span>
            <span className="story-index-meta">
              <Counts story={story} />
              <span className="sr-only"> {verified && "Verified"} {sectorGroup(story.sector)?.name}
                {story.last_updated_at && <> updated <Ago iso={story.last_updated_at} /></>}
              </span>
            </span>
          </Link>
        </li>;
      })}
    </ol>
    <section id="story-focus" aria-labelledby="story-label" {...swipe}>
      {picked.boundary_status !== "verified" && <p className="reader-meta mb-2">
        <StatusPill status="provisional" /> Grouped automatically and under review. No order of events is implied.
      </p>}
      <h2 id="story-label" aria-live="polite" {...textAttrs(headlineLang(picked.label ?? picked.hero_title))}>{picked.label ?? picked.hero_title}</h2>
      <Counts story={picked} />
      <StoryFocus key={picked.slug} picked={picked} pending={pending} ready={ready} places={places} />
    </section>
  </div>;
}

function StoryFocus({ picked, pending, ready, places }: Selection & { places: React.RefObject<Places> }) {
  const verified = picked.boundary_status === "verified";
  const { verified: group, failed, retry, canonical, indexable, loading } =
    useSelection(ready && verified ? picked.slug : null, picked.developments);
  // The ranked page carries no owner UUID. A named hero outside the
  // canonical group is a positive sign this ranked snapshot is stale.
  const hero = canonicalUuid(picked.hero_event_id);
  const story = group && (picked.hero_event_id == null || group.members.some(m => m.id === hero)) ? group : null;
  const slug = canonical ?? picked.slug;
  // A merged survivor does not inherit the old URL's indexing policy.
  const follow = indexable ?? (slug === picked.slug ? picked.indexable ?? verified : undefined);
  const details = <Link className="story-action" data-story-action="details" prefetch={false} rel={followRel(follow)}
    href={arcHref({ slug })}>
    <ReaderIcon name={story ? "timeline" : "outlet"} />
    {story ? <span>All {story.members.length}<span className="story-noun"> developments</span></span> : "Open related reporting"} <ForwardArrow />
  </Link>;
  if (story) return <>
    <LatestRecord row={story.latest} photos={picked.photos} />
    <TimelinePane story={story} pending={pending} places={places} details={details} />
  </>;
  return <>
    {ready && !loading && <RelatedReturn slug={picked.slug} />}
    {details}
    <div role="status" className="reader-meta">
      {loading ? "Checking developments…" : verified && ready && <>
        {failed ? "The timeline could not load." : "A complete timeline isn’t available."}
        {picked.developments <= 100 && <button className="story-action" data-timeline-retry onClick={retry}>Try again</button>}
      </>}
    </div>
  </>;
}

function RelatedReturn({ slug }: { slug: string }) {
  useScrollRestore(`trending:related:${slug}`, true);
  return null;
}

/** The list's own shape while it loads: pill and meta, a title line. */
function ArcListSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading stories">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid gap-2.5 border-b py-4" style={{ borderColor: "var(--line)" }}>
          <span className="p-skel h-5 w-40" />
          <span className="p-skel h-5 w-[80%]" />
        </div>
      ))}
    </div>
  );
}
