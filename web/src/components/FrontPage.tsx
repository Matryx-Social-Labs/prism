"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { ASK_QUESTIONS, LENS_READS } from "@/lib/billing";
import { loadSession } from "@/lib/session";
import { ReaderSheet } from "@/components/story/Sheet";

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
import { TODAY_BATCH, TodayDesk } from "@/components/today/TodayDesk";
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
import { ReaderSkeleton, RowListSkeleton } from "@/components/Skeletons";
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
  const yesterday = days?.find((d) => d.read && d.date < (archiveToday ?? istToday())) ?? null;
  const [signedIn, setSignedIn] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const [tab, setTab] = useState<Tab>("today");
  const [filterByLens, setFilterByLens] = useState<ReadingFilter>(null);
  const [returnHref, setReturnHref] = useState<string>();
  const [datesOpen, setDatesOpen] = useState(false);
  const [draft, setDraft] = useState<{ scope: Scope; lens: ReadingFilter; podcasts: boolean } | null>(null);
  const returnInterrupted = useRef(false);
  const [publicLinkFocused, setPublicLinkFocused] = useState(false);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const listRoot = useRef<HTMLElement>(null);
  const [held, setHeld] = useState<{ key: string; items: FeedItem[] } | null>(null);
  const pullStart = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const [pull, setPull] = useState(0);
  const [deskScope, setDeskScope] = useState<Scope>("all");
  const [podcasts, setPodcasts] = useState(false);
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ key: string; items: FeedItem[] } | null>(null);
  const appliedUpdate = useRef(false);
  const restoreTabFocus = useRef(false);
  const tabList = useRef<HTMLDivElement>(null);
  const seeded = useRef(initial !== null);
  const [developing, setDeveloping] = useState<TrendingStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const retryTrigger = useRef<HTMLButtonElement>(null);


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
    setPublicLinkFocused(!!listRoot.current?.contains(document.activeElement));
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
  const matchingItems = result?.key === sliceKey ? result.items : publicSlice ? initial : null;

  // The public edition remains readable during the first profile request.
  // Restoration still requires the exact requested slice.
  const seedVisible = !result && desk && scopeNow === "all";
  const items = matchingItems ?? (seedVisible ? initial : null);

  useEffect(() => {
    if (!ready) return;
    if (seeded.current) {
      seeded.current = false;
      if (publicSlice) return;
    }

    if (!retryTrigger.current || document.activeElement !== retryTrigger.current) setError(null);
    setHeld(previous => previous?.key === sliceKey ? previous : null);
    setLoading(true);
    let cancelled = false;
    fetchFeed(query)
      .then((items) => {
        if (cancelled) return;
        const next = { key: sliceKey, items };
        const root = listRoot.current;
        const records = root?.querySelector("[data-today-results]");
        const retryFocused = retryTrigger.current && retryTrigger.current === document.activeElement;
        const reading = root?.dataset.restoringSeed === "true"
          ? returnInterrupted.current
          : records?.contains(document.activeElement) || document.activeElement?.closest(".today-front dialog[open]") || window.scrollY > 0;
        setError(null);
        if (desk && records && reading && !retryFocused) setHeld(next);
        else {
          if (retryFocused) appliedUpdate.current = true;
          setResult(next);
          setHeld(null);
        }
      })
      .catch(() => { if (!cancelled) setError("The Prism API is unreachable right now."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ready, query, sliceKey, publicSlice, attempt, desk]);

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
  const capturePublic = publicLinkFocused && seedVisible && !arrivedByTraversal();
  useScrollRestore(`feed:${sector ?? "all"}:${tab}:${scopeNow}:scrollY`, ready && ((matchingItems !== null && (matchingItems.length > 0 || !!returnHref)) || capturePublic), undefined, desk ? returnInterrupted : undefined);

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

  const layout = useMemo(() => (desk ? todaySections(shown, { state: profile?.state ?? null, stateName, perSection: TODAY_BATCH }) : null), [desk, shown, profile, stateName]);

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

  const updates = useMemo(() => held?.key === sliceKey ? new Map(held.items.map(item => [item.id, item])) : null, [held, sliceKey]);
  useLayoutEffect(() => {
    if (!restoreTabFocus.current) return;
    restoreTabFocus.current = false;
    tabList.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }, [tab]);

  useLayoutEffect(() => {
    if (!appliedUpdate.current) return;
    appliedUpdate.current = false;
    const root = listRoot.current;
    (root?.querySelector<HTMLElement>(".p-row--lead, a[href], button") ?? root)?.focus();
  }, [result]);

  const refresh = () => { if (!loading) retry(n => n + 1); };
  const refreshButton = <ReaderButton variant="text" label="Refresh" state={loading ? "pending" : "ready"}
    pendingLabel="Refreshing" onClick={refresh} />;
  const notice = error && (
    <div className="p-alert p-alert--error" role="status">
      <div>
        <p className="p-alert__title">{items ? "The refresh failed. Showing the last loaded list." : "Today’s stories cannot be loaded right now."}</p>
        <p style={{ color: "var(--ink-2)" }}>{!matchingItems && items ? "Showing the public edition. Your requested list is unavailable." : error}</p>
        <ReaderButton ref={retryTrigger} variant="text" label="Retry" state={loading ? "pending" : "ready"} pendingLabel="Retrying" onClick={refresh} />
      </div>
    </div>
  );
  const filterLabel = activeFilters.length ? `Filters (${activeFilters.length})` : "Filters";
  const emptyFilters = activeFilters.map(f => f.label).join(" · ");
  const clearFilters = () => { pick("all"); setFilterByLens(null); setPodcasts(false); };
  const list = items === null ? (error ? null : (
    desk ? <div className="today-loading" aria-busy="true"><span aria-hidden><i /><i /><i /></span><ReaderSkeleton rows={4} label="Loading today's stories" /></div>
      : <RowListSkeleton n={7} label="Loading today's stories" />
  )) : desk && activeFilters.length > 0 && !shown.length ? (
    <EmptyState
      title={podcastOnly && !hasPodcastData && scoped.length ? "Podcast coverage information is unavailable" : "No records match these filters"}
      action={<button className="p-btn" onClick={clearFilters}>Clear filters</button>}>
      {emptyFilters}
    </EmptyState>
  ) : group && !scoped.length ? (
    <EmptyState title={emptyLabel} action={<Link className="p-link" href="/feed">Back to Today</Link>} />
  ) : lensOnly && shown.length === 0 && scoped.length > 0 ? (
    <EmptyState
      title={`No stories with a closer reading ${group ? `in ${group.name} ` : ""}today`}
      action={<button type="button" className="p-btn p-btn--text" onClick={() => setFilterByLens(null)}>Show every story</button>}
    />
  ) : desk && layout?.lead ? (
    <div data-today-results
      onClickCapture={(e) => {
        const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='/story/']");
        const id = link?.pathname.split("/story/")[1];
        if (id) rememberOpened(id);
      }}
    >
      <TodayDesk updates={updates} viewKey={JSON.stringify([sliceKey, filterByLens, podcasts])} key={JSON.stringify([sector, tab, scopeNow, filterByLens, podcasts])} layout={layout} developing={developing} primaryLang={primaryLang} lastOpened={lastOpened} returnHref={returnHref} preferredLens={profile?.lens} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <ReadingKey codes />
        {tally && <span className="p-count">{tally} · most reported first</span>}
      </div>
    </div>
  ) : (
    <Chart items={shown} primaryLang={primaryLang} pageCode={group?.code ?? null} emptyLabel={emptyLabel} />
  );

  const audienceTabs = hasInterests && !group ? (
    <div ref={tabList} role="tablist" aria-label="Which stories" className="p-seg">
      {(["today", "foryou"] as Tab[]).map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={tab === t}
          onClick={() => {
            if (t === "foryou" && tab !== t) track("Tab", { tab: t });
            restoreTabFocus.current = tab !== t;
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
          <div className={desk ? "today-heading pt-3 lg:pt-0" : "grid gap-3 pt-5 lg:pt-0"}>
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
            {desk && <div className="today-refresh">
              <button type="button" aria-label="Refresh" aria-disabled={loading} aria-busy={loading}
                onPointerDown={e => {
                  suppressClick.current = false;
                  if (loading || e.button !== 0 || window.scrollY > 1) return;
                  pullStart.current = e.clientY; e.currentTarget.setPointerCapture?.(e.pointerId);
                }}
                onPointerMove={e => { if (pullStart.current !== null) setPull(Math.min(70, Math.max(0, e.clientY - pullStart.current))); }}
                onPointerCancel={() => { pullStart.current = null; setPull(0); }}
                onPointerUp={e => {
                  const start = pullStart.current;
                  pullStart.current = null; setPull(0);
                  if (start !== null && Math.abs(e.clientY - start) > 5) {
                    suppressClick.current = true;
                    if (e.clientY - start >= 46) refresh();
                  }
                }}
                onClick={e => { if (!e.detail || !suppressClick.current) refresh(); }}>
                {loading ? "Refreshing…" : pull >= 46 ? "Release to refresh" : pull ? "Pull to refresh" : "Refresh"}
              </button>
              {held?.key === sliceKey && <ReaderButton label="Show updated list" onClick={() => { appliedUpdate.current = true; setResult(held); setHeld(null); }} />}
            </div>}
              {desk && audienceTabs}
            </div>
            {group && <SubtopicNav all={`/sector/${group.slug}`} nodes={subtopics} />}
            {!group && days && <div id="today-days" hidden={desk && !datesOpen}>
              <DayStrip days={dayStrip(days, null, editionDate)} />
            </div>}
            {desk && <div className="today-subjects">
              <SectorStrip paging active={null} allLabel="All" />
              <ReaderButton ref={filterTrigger} variant="text" label={filterLabel} icon="filters"
                data-count={activeFilters.length || undefined} aria-label={filterLabel}
                aria-haspopup="dialog" onClick={() => setDraft({ scope: scopeNow, lens: filterByLens, podcasts })} />
            </div>}
            {desk && activeFilters.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Active filters">
              {activeFilters.map(({ label, clear }) => <button type="button" className="p-chip px-3" key={label}
                aria-label={`Clear ${label}`} onClick={clear}>{label} ×</button>)}
            </div>}
            {desk && draft && <ReaderSheet title="Filters" returnTo={filterTrigger} onClose={() => setDraft(null)} footer={<>
              <ReaderButton variant="text" label="Reset" onClick={() => setDraft({ scope: "all", lens: null, podcasts: false })} />
              <ReaderButton label="Apply" onClick={() => {
                if (held?.key === sliceKey && draft.scope === scopeNow) setResult(held);
                setHeld(null);
                pick(draft.scope);
                setFilterByLens(draft.lens);
                setPodcasts(draft.podcasts);
                setDraft(null);
              }} />
            </>}>
              <fieldset><legend>Location</legend><div className="flex flex-wrap gap-2">
                {scopes.map(([scope, label]) => <ReaderButton key={scope} variant="chip" label={label} aria-pressed={scope === draft.scope}
                  onClick={() => setDraft({ ...draft, scope })} />)}
              </div></fieldset>
              {(readings.length > 0 || hasPodcastData || podcastOnly) && <fieldset><legend>Available on the record</legend>
                <div className="flex flex-wrap gap-2">{readings.map(key => <ReaderButton key={key} variant="chip"
                  label={readingLabels[key] + (key === profile?.lens ? " · preferred" : "")} aria-pressed={draft.lens === key}
                  onClick={() => setDraft({ ...draft, lens: draft.lens === key ? null : key })} />)}
                {(hasPodcastData || podcastOnly) && <ReaderButton variant="chip" label="Podcast coverage" aria-pressed={draft.podcasts}
                  onClick={() => setDraft({ ...draft, podcasts: !draft.podcasts })} />}</div>
              </fieldset>}
              {ready && !hasInterests && <Link href="/you" className="p-link">Pick subjects <ForwardArrow /></Link>}
            </ReaderSheet>}
            {!desk && <div>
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
                {refreshButton}
              </div>
            </div>}
          </div>
          <section ref={listRoot} tabIndex={-1} data-restoring-seed={ready && !matchingItems && !!returnHref || undefined}
            onFocusCapture={e => { if (e.target.closest('a[href^="/story/"]')) setPublicLinkFocused(true); }} aria-labelledby="chart-title" className="pt-2 lg:pt-3.5">
            {notice}
            {list}
          </section>
          {tally && !error && shown.length > 0 && (!desk || yesterday) && (
            <div className={`mt-7 flex flex-wrap items-baseline gap-3 ${desk ? "today-ending" : "py-5"}`} style={{ borderTop: "var(--rule-section) solid var(--ink)" }}>
              {desk ? <h2 style={{ font: "var(--t-title)" }}>Earlier edition</h2> : <p style={{ font: "var(--t-title)" }}>That’s the end of today’s list.</p>}
              {!desk && <span className="p-count">{tally}</span>}
              {!desk && !signedIn && <p className="basis-full" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>
                Back tomorrow? A free account keeps {LENS_READS.free} closer readings and {ASK_QUESTIONS.free} questions a day.{" "}
                <Link href="/signin?next=/feed" className="p-link">Continue free</Link>
              </p>}
              {/* Where a reader goes next once today runs out: the day before. */}
              {!group && yesterday && (
                <Link href={`/feed/${yesterday.date}`} prefetch={false} className="p-link ml-auto">Stories from {shortDate(yesterday.date + "T12:00:00Z")} <ForwardArrow /></Link>
              )}
            </div>
          )}
        </div>

        {!desk && <TodayAside developing={developing} />}
      </div>
    </div>
  );
}
