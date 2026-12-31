"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { ASK_QUESTIONS, LENS_READS } from "@/lib/billing";
import { loadSession } from "@/lib/session";
import { Chart, LAST_OPENED, rememberOpened } from "@/components/Chart";
import { PODCAST_CLIPS } from "@/components/Clips";
import { lensMarkers } from "@/components/ChartRow";
import { ReaderButton } from "@/components/reader/Actions";
import { EmptyState } from "@/components/ui";
import { SubtopicNav } from "@/components/reading/parts";
import { ReadingKey } from "@/components/ReadingKey";
import { Masthead } from "@/components/Masthead";
import { SectionHead } from "@/components/SectionHead";
import { SectorStrip } from "@/components/SectorStrip";
import { TodayAside } from "@/components/today/TodayAside";
import { TodayDesk } from "@/components/today/TodayDesk";
import { todaySections } from "@/lib/today";
import { fetchFeed, fetchTrending, type ArchiveReading, type FeedItem, type SubjectNode, type TrendingStory } from "@/lib/api";
import { dayStrip, istToday, longDay } from "@/lib/archive";
import { DayStrip } from "@/components/DayStrip";
import { staleSince } from "@/lib/staleness";
import { istTime, shortDate } from "@/lib/dateline";
import { loadProfile, syncProfileOnce, type Profile } from "@/lib/profile";
import { loadScope, saveScope, type Scope } from "@/lib/scope";
import { arrivedByTraversal, rememberEntry } from "@/lib/nav";
import { markReturning } from "@/lib/returning";
import { sectorGroup, sectorParam } from "@/lib/sectors";
import { RowListSkeleton } from "@/components/Skeletons";
import { FEED_WINDOW } from "@/lib/feedWindow";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { useStateName } from "@/lib/useStateName";
import { ForwardArrow, ReaderIcon } from "@/components/icons";

/** Public candidates seed the HTML. Only a reader who has picked interests
 * can request For you. Edition filters never open a specialist reading. */
type Tab = "today" | "foryou";
type ReadingFilter = "any" | "markets" | "cyber" | null;
const readingLabels = { any: "Has a closer reading", markets: "Markets reading", cyber: "Cyber reading" } as const;
const WINDOW = FEED_WINDOW;

export function FrontPage({ sector = null, initial = null, subtopics = [], days = null, archiveToday = null }: { sector?: string | null; initial?: FeedItem[] | null; subtopics?: SubjectNode[]; days?: ArchiveReading[] | null; archiveToday?: string | null }) {
  const group = sectorGroup(sector);
  const yesterday = days?.find((d) => d.read) ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const [tab, setTab] = useState<Tab>("today");
  const [filterByLens, setFilterByLens] = useState<ReadingFilter>(null);
  const [returnHref, setReturnHref] = useState<string>();
  const [datesOpen, setDatesOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [deskScope, setDeskScope] = useState<Scope>("all");
  const [podcasts, setPodcasts] = useState(false);
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ key: string; items: FeedItem[] } | null>(null);
  const seeded = useRef(initial !== null);
  const [developing, setDeveloping] = useState<TrendingStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(true); // until read: never flash the account line at a signed-in reader

  useEffect(() => {
    let cancelled = false;
    const read = () => {
      const p = loadProfile();
      setProfile(p);
      if (!p?.interests?.length) setTab("today");
      setScope(loadScope(Boolean(p?.state)) ?? "all");
    };
    markReturning();
    setSignedIn(Boolean(loadSession()));
    read();
    const saved = arrivedByTraversal() && history.state?.prismToday;
    if (saved && saved.sector === sector) {
      if (saved.tab === "foryou" && loadProfile()?.interests?.length) setTab("foryou");
      if (["national", "world", "region"].includes(saved.scope)) setDeskScope(saved.scope);
      setReturnHref(history.state?.prismPlace?.href);
      if (saved.lens === true) setFilterByLens("any");
      else if (Object.hasOwn(readingLabels, saved.lens)) setFilterByLens(saved.lens);
      setPodcasts(PODCAST_CLIPS && saved.podcasts === true);
    }
    setReady(true);
    // The account's profile may have replaced this browser's: read it again.
    void syncProfileOnce().then((changed) => { if (changed && !cancelled) read(); });
    return () => { cancelled = true; };
  }, [sector]);

  const hasInterests = Boolean(profile?.interests?.length);
  const desk = !group && tab === "today";
  const scopeNow: Scope = desk ? deskScope : scope;
  useEffect(() => {
    if (ready) rememberEntry({ prismToday: { sector, tab, scope: deskScope, lens: filterByLens, podcasts } });
  }, [ready, sector, tab, deskScope, filterByLens, podcasts]);
  const [lastOpened, setLastOpened] = useState<string | null>(null);
  useEffect(() => {
    try {
      setLastOpened(window.localStorage.getItem(LAST_OPENED));
    } catch {
      /* storage blocked: no mark */
    }
  }, []);
  const stateName = useStateName(profile?.state ?? null);

  const query = useMemo(() => ({
    sector: group ? sectorParam(group) : undefined,
    interests: tab === "foryou" && hasInterests ? profile?.interests : undefined,
    state: profile?.state ?? undefined,
    scope: scopeNow === "region" && !profile?.state ? "all" as const : scopeNow,
    languages: profile?.languages,
    sort: "latest" as const,
    limit: WINDOW,
  }), [group, tab, hasInterests, profile, scopeNow]);
  // A restored scope can mount with public HTML while its own request is pending.
  // Only matching rows may arm the scroll hook.
  const sliceKey = JSON.stringify(query);
  const publicSlice = !query.interests && !query.state && query.scope === "all" && !query.languages?.length;
  const items = result?.key === sliceKey ? result.items : publicSlice ? initial : null;

  useEffect(() => {
    if (!ready) return;
    if (seeded.current) {
      seeded.current = false;
      if (publicSlice) return;
    }
    setError(null);
    setLoading(true);
    let cancelled = false;
    fetchFeed(query)
      .then((items) => { if (!cancelled) setResult({ key: sliceKey, items }); })
      .catch(() => { if (!cancelled) setError("The Prism API is unreachable right now."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ready, query, sliceKey, publicSlice, attempt]);

  // The right rail: stories developing over days — a different cut from the
  // list, not the same rows twice. Best effort; the list never waits for it.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    fetchTrending({ state: profile?.state ?? null, limit: 5 })
      .then((s) => { if (!cancelled) setDeveloping(s); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [ready, profile]);

  // Coming back from a story lands where the reader left the chart, not at the
  // top (founder, 2026-09-20). Keyed by the slice, so Karnataka's offset never
  // restores onto National's list. Search and Stories already do this.
  useScrollRestore(`feed:${sector ?? "all"}:${tab}:${scopeNow}:scrollY`, ready && items !== null && items.length > 0);

  // The scope is a server-side slice (see /feed `scope`); the page IS the slice.
  const scoped = useMemo(() => items ?? [], [items]);
  // A cached page from before offers were exposed cannot answer the filter.
  const hasLensData = scoped.some((item) => item.available_lenses != null);
  const lensOnly = filterByLens !== null && (hasLensData || desk);
  const hasPodcastData = PODCAST_CLIPS && scoped.some((item) => Array.isArray(item.clip_shows));
  const podcastOnly = desk && PODCAST_CLIPS && podcasts;
  const shown = useMemo(() => scoped.filter((item) =>
    (!lensOnly || lensMarkers(item).some(m => filterByLens === "any" || m.key === filterByLens)) && (!podcastOnly || item.clip_shows?.length)
  ), [scoped, lensOnly, filterByLens, podcastOnly]);

  const counts = useMemo(() => {
    // On a subject page the list IS that subject, so "All stories" gets no count.
    const c: Record<string, number> = group ? {} : { all: scoped.length };
    for (const i of scoped) {
      const g = sectorGroup(i.sector);
      if (g) c[g.slug] = (c[g.slug] ?? 0) + 1;
    }
    return c;
  }, [scoped, group]);

  const dateline = useMemo(() => {
    const d = new Date();
    const day = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
    const quiet = items ? staleSince(items) : null;
    // Narrower phones drop the weekday, and when quiet the time, never the "quiet".
    if (!quiet) return desk ? { l: null } : { l: day, s: shortDate(d.toISOString()) };
    const since = `quiet since ${shortDate(quiet)}`;
    return { l: desk ? `${since} ${istTime(quiet)}` : `${day} · ${since} ${istTime(quiet)}`, m: since };
  }, [items, desk]);

  // The counts under the head and at the end of the list. The list is ordered by
  // chartOrder (most outlets first, ties by recency), so the strip says that.
  const tally = useMemo(() => {
    if (!items) return null;
    // A full window means more exist than were loaded: "24+", and a filtered
    // count says which window it was taken from ("3 of 24+ stories").
    const capped = scoped.length >= WINDOW;
    const n = (lensOnly || podcastOnly) ? `${shown.length} of ${capped ? `${WINDOW}+` : scoped.length}` : capped ? `${WINDOW}+` : String(shown.length);
    const outlets = new Set(shown.flatMap((i) => (i.outlets ?? []).map((o) => o.publisher)));
    const parts = [`${n} ${((lensOnly || podcastOnly) ? scoped.length : shown.length) === 1 ? "story" : "stories"}`];
    const partial = shown.some(i => new Set(i.outlets?.map(o => o.publisher)).size < i.source_count);
    if (outlets.size && !partial) parts.push(`${outlets.size} ${outlets.size === 1 ? "outlet" : "outlets"}`);
    return parts.join(" · ");
  }, [items, scoped, shown, lensOnly, podcastOnly]);

  const layout = useMemo(() => (desk ? todaySections(shown, { state: profile?.state ?? null, stateName }) : null), [desk, shown, profile, stateName]);

  const editionDate = archiveToday ?? istToday();
  const calendarLabel = longDay(editionDate);
  const primaryLang = profile?.languages?.[0] ?? "en";
  const emptyLabel = group
    ? `No ${group.name} stories today`
    : scopeNow === "national"
      ? "No India-wide stories yet today"
      : scopeNow === "world"
        ? "No world stories yet today"
        : scopeNow === "region" && profile?.state
          ? `Nothing from ${stateName ?? "your state"} yet today`
          : "No stories yet today";
  // The state pill needs a state; All, National and World do not.
  const scopes: [Scope, string][] = [
    ["all", "All"],
    ...(profile?.state ? ([["region", stateName ?? "Your state"]] as [Scope, string][]) : []),
    ["national", "National"],
    ["world", "World"],
  ];
  const pick = (s: Scope) => {
    if (desk) setDeskScope(s);
    else {
      setScope(s);
      saveScope(s);
    }
  };

  const readings = (Object.keys(readingLabels) as Array<keyof typeof readingLabels>).filter(key =>
    key === "any" ? !desk && hasLensData :
    (filterByLens === key && desk) || scoped.some(item => lensMarkers(item).some(marker => marker.key === key))
  );
  const activeFilters = [
    ...(scopeNow !== "all" ? [{ label: scopes.find(([s]) => s === scopeNow)?.[1] ?? "Your state", clear: () => pick("all") }] : []),
    ...(lensOnly && filterByLens ? [{ label: readingLabels[filterByLens], clear: () => setFilterByLens(null) }] : []),
    ...(podcastOnly ? [{ label: "Podcast coverage", clear: () => setPodcasts(false) }] : []),
  ];

  const notice = error && (
    <div className="p-alert p-alert--error" role="status">
      <div>
        <p className="p-alert__title">{items ? "The refresh failed. Showing the last loaded list." : "Today’s stories cannot be loaded right now."}</p>
        <p style={{ color: "var(--ink-2)" }}>{error}</p>
        <ReaderButton variant="text" label="Retry" onClick={() => retry((n) => n + 1)} />
      </div>
    </div>
  );
  const list = items === null ? (error ? null : (
    <RowListSkeleton n={7} label="Loading today's stories" />
  )) : podcastOnly && !shown.length ? (
    <EmptyState title={!hasPodcastData && scoped.length ? "Podcast coverage information is unavailable" : "No records match these filters"} action={<button className="p-btn" onClick={() => { setPodcasts(false); setFilterByLens(null); }}>Clear reading filters</button>} />
  ) : lensOnly && shown.length === 0 && scoped.length > 0 ? (
    <EmptyState
      title={`No stories with a closer reading ${group ? `in ${group.name} ` : ""}today`}
      action={<button type="button" className="p-btn p-btn--text" onClick={() => setFilterByLens(null)}>Show every story</button>}
    />
  ) : desk && layout?.lead ? (
    <div
      onClickCapture={(e) => {
        const id = (e.target as HTMLElement).closest("a[href^='/story/']")?.getAttribute("href")?.split("/story/")[1];
        if (id) rememberOpened(id);
      }}
    >
      <TodayDesk layout={layout} developing={developing} primaryLang={primaryLang} lastOpened={lastOpened} returnHref={returnHref} preferredLens={profile?.lens} />
      <ReadingKey codes />
    </div>
  ) : (
    <Chart items={shown} primaryLang={primaryLang} pageCode={group?.code ?? null} emptyLabel={emptyLabel} />
  );

  const audienceTabs = hasInterests && !group ? (
    <div role="tablist" aria-label="Which stories" className="p-seg">
      {(["today", "foryou"] as Tab[]).map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={tab === t}
          onClick={() => {
            if (t === "foryou" && tab !== t) track("Tab", { tab: t });
            setTab(t);
          }}
        >
          {t === "today" ? "Today" : "For you"}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div data-reader className="today-front mx-auto max-w-[var(--shell)] px-[var(--gutter)] pb-[calc(var(--tabbar)+24px)] lg:pb-12">
      <Masthead dateline={dateline.l} datelineM={dateline.m} datelineS={dateline.s} />
      {/* Today's desk spends the width on the record (TodayDesk); the subject pages keep their rails. */}
      <div className={desk ? "lg:pt-6" : "lg:grid lg:grid-cols-[var(--rail)_minmax(0,1fr)] lg:gap-8 lg:pt-6 xl:grid-cols-[var(--rail)_minmax(0,1fr)_var(--evidence)]"}>
        {!desk && <SectorStrip active={group?.slug ?? null} responsiveRail counts={counts} />}

        <div className="min-w-0">
          <div className={desk ? "today-heading pt-3" : "grid gap-3 pt-5 lg:pt-0"}>
            <div className={desk ? "today-titlebar" : undefined}>
              <SectionHead
                id="chart-title"
                as="h1"
                title={group ? group.name : tab === "foryou" ? "For you" : "Today"}
                sub={!desk && tally ? `${tally} · most reported first` : undefined}
                right={!desk && audienceTabs}
              />
              {desk && (days ? (
                <ReaderButton label={calendarLabel} icon="today" variant="text" aria-label={`Browse dates · ${calendarLabel}`}
                  aria-expanded={datesOpen} aria-controls="today-days" onClick={() => setDatesOpen(!datesOpen)} />
              ) : (
                <Link href="/archive" className="today-calendar"><ReaderIcon name="today" />{calendarLabel}</Link>
              ))}
              {desk && audienceTabs}
            </div>
            {group && <SubtopicNav all={`/sector/${group.slug}`} nodes={subtopics} />}
            {!group && days && <div id="today-days" hidden={desk && !datesOpen}>
              <DayStrip days={dayStrip(days, null, editionDate)} />
            </div>}
            {desk && <div className="today-subjects">
              <SectorStrip active={null} allLabel="All" />
              <ReaderButton variant="text" label="Filters" icon="filters" aria-expanded={filtersOpen} aria-controls="today-filters"
                onClick={() => setFiltersOpen(!filtersOpen)} />
            </div>}
            {desk && !filtersOpen && activeFilters.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Active filters">
              {activeFilters.map(({ label, clear }) => <button type="button" className="p-chip px-3" key={label}
                aria-label={`Clear ${label}`} onClick={clear}>{label} ×</button>)}
            </div>}
            <div id="today-filters" hidden={desk && !filtersOpen}>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Scope">
                {scopes.map(([s, l]) => (
                  <button key={s} onClick={() => pick(s)} aria-pressed={scopeNow === s} className="p-chip px-3">
                    {l}
                  </button>
                ))}
                {ready && !group && !hasInterests && <Link href="/you" className="p-chip px-3">Pick subjects <ForwardArrow /></Link>}
                {readings.map(key => <button type="button" key={key} className="p-chip px-3"
                  aria-pressed={filterByLens === key} onClick={() => setFilterByLens(filterByLens === key ? null : key)}>
                  {readingLabels[key]}{key === profile?.lens && " · preferred"}
                </button>)}
                <ReaderButton variant="text" label="Refresh" state={loading ? "pending" : "ready"} pendingLabel="Refreshing" onClick={() => retry((n) => n + 1)} />
                {desk && (hasPodcastData || podcastOnly) && <button className="p-chip px-3" aria-pressed={podcastOnly} onClick={() => setPodcasts(!podcasts)}>Podcast coverage</button>}
              </div>
            </div>
          </div>
          <section aria-labelledby="chart-title" className="pt-2 lg:pt-3.5">
            {notice}
            {list}
          </section>
          {tally && !error && shown.length > 0 && (
            <div className="mt-7 flex flex-wrap items-baseline gap-3 py-5" style={{ borderTop: "var(--rule-section) solid var(--ink)" }}>
              <p style={{ font: "var(--t-title)" }}>That&rsquo;s the end of today&rsquo;s list.</p>
              <span className="p-count">{tally}</span>
              {/* Where a reader goes next once today runs out: the day before. */}
              {!group && yesterday && (
                <Link href={`/feed/${yesterday.date}`} prefetch={false} className="p-link ml-auto">Stories from {shortDate(yesterday.date + "T12:00:00Z")} <ForwardArrow /></Link>
              )}
              {/* Peak-end, inline (04 P2-7); the numbers are common/quota.py's, via lib/billing. */}
              {!signedIn && (
                <p className="basis-full" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>
                  Back tomorrow? A free account keeps {LENS_READS.free} closer readings and {ASK_QUESTIONS.free} questions a day.{" "}
                  <Link href="/signin?next=/feed" className="p-link">Continue free</Link>
                </p>
              )}
            </div>
          )}
        </div>

        {!desk && <TodayAside developing={developing} />}
      </div>
    </div>
  );
}
