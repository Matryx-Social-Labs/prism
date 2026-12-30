"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { ASK_QUESTIONS, LENS_READS } from "@/lib/billing";
import { loadSession } from "@/lib/session";
import { Chart, LAST_OPENED, rememberOpened } from "@/components/Chart";
import { lensMarkers } from "@/components/ChartRow";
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
import { dayStrip, istToday } from "@/lib/archive";
import { DayStrip } from "@/components/DayStrip";
import { staleSince } from "@/lib/staleness";
import { istTime, shortDate } from "@/lib/dateline";
import { loadProfile, syncProfileOnce, type Profile } from "@/lib/profile";
import { loadScope, saveScope, type Scope } from "@/lib/scope";
import { markReturning } from "@/lib/returning";
import { sectorGroup, sectorParam } from "@/lib/sectors";
import { RowListSkeleton } from "@/components/Skeletons";
import { FEED_WINDOW } from "@/lib/feedWindow";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { useStateName } from "@/lib/useStateName";
import { ForwardArrow } from "@/components/icons";

/**
 * Today: the day's records, the same list for everyone (D2). FOR YOU appears
 * once the reader has interests and is the only tab that sends them. Scope
 * (All / your state / National) is a client-side filter on rows the API already
 * tagged, so ALL is identical for every reader.
 *
 * A subject chip re-sorts the list in place; the URL follows (/sector/<slug>).
 * Pages v3 · Today: on the phone, the day's multi-outlet stories lead as a card
 * rail (All + Today only). Desktop uses its width for simultaneity: the subject
 * rail on the left, the list in two columns, the developing stories and the
 * legend on the right — never longer lines.
 *
 * "Has a professional read" (adopted in the design 25 Sep) keeps only the rows
 * that earn a lens — the same test that draws their lens mark — and says so
 * when none do.
 *
 * `initial` is the ALL list the server already fetched, so the rows are in the
 * HTML a crawler receives (Google renders JS late; OAI-SearchBot, Claude-SearchBot and
 * PerplexityBot never do — the day's record was invisible to all of them,
 * 2026-09-21). The first client fetch is skipped when the reader's slice IS
 * that default; a state, a language or FOR YOU re-fetches as before.
 *
 * `subtopics`, on a sector page, are its group's sub-topics as chips under the
 * H1: the subject pages under the six groups had no other link (audit A1).
 */
type Tab = "today" | "foryou";
const WINDOW = FEED_WINDOW;

export function FrontPage({ sector = null, initial = null, subtopics = [], days = null, archiveToday = null }: { sector?: string | null; initial?: FeedItem[] | null; subtopics?: SubjectNode[]; days?: ArchiveReading[] | null; archiveToday?: string | null }) {
  const group = sectorGroup(sector);
  const yesterday = days?.find((d) => d.read) ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const [tab, setTab] = useState<Tab>("today");
  const [filterByLens, setFilterByLens] = useState(false);
  const [items, setItems] = useState<FeedItem[] | null>(initial);
  const seeded = useRef(initial !== null);
  const [developing, setDeveloping] = useState<TrendingStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(true); // until read: never flash the account line at a signed-in reader

  useEffect(() => {
    let cancelled = false;
    const read = () => {
      const p = loadProfile();
      setProfile(p);
      setScope(loadScope(Boolean(p?.state)) ?? "all");
    };
    markReturning();
    setSignedIn(Boolean(loadSession()));
    read();
    setReady(true);
    // The account's profile may have replaced this browser's: read it again.
    void syncProfileOnce().then((changed) => { if (changed && !cancelled) read(); });
    return () => { cancelled = true; };
  }, []);

  const hasInterests = Boolean(profile?.interests?.length);
  // Today's desk is the whole day in sections (TodayDesk); a scope saved from the
  // old chips would filter it with no chip left to undo it. Subject pages keep theirs.
  const desk = !group && tab === "today";
  const scopeNow: Scope = desk ? "all" : scope;
  const [lastOpened, setLastOpened] = useState<string | null>(null);
  useEffect(() => {
    try {
      setLastOpened(window.localStorage.getItem(LAST_OPENED));
    } catch {
      /* storage blocked: no mark */
    }
  }, []);
  const stateName = useStateName(profile?.state ?? null);

  useEffect(() => {
    if (!ready) return;
    if (seeded.current) {
      seeded.current = false;
      const isDefault = !(tab === "foryou" && hasInterests) && !profile?.state && scopeNow === "all" && !profile?.languages?.length;
      if (isDefault) return;
    }
    setError(null);
    let cancelled = false;
    fetchFeed({
      sector: group ? sectorParam(group) : undefined,
      interests: tab === "foryou" && hasInterests ? profile?.interests : undefined,
      state: profile?.state ?? undefined,
      scope: scopeNow === "region" && !profile?.state ? "all" : scopeNow,
      languages: profile?.languages,
      sort: "latest",
      limit: WINDOW,
    })
      .then((list) => { if (!cancelled) setItems(list); })
      .catch(() => { if (!cancelled) setError("The Prism API is unreachable right now."); });
    return () => { cancelled = true; };
  }, [ready, tab, hasInterests, profile, group, scopeNow]);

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
  useScrollRestore(`feed:${sector ?? "all"}:${tab}:${scopeNow}:scrollY`, items !== null && items.length > 0);

  // The scope is a server-side slice (see /feed `scope`); the page IS the slice.
  const scoped = useMemo(() => items ?? [], [items]);
  // A cached page from before offers were exposed cannot answer the filter.
  const hasLensData = scoped.some((item) => item.available_lenses != null);
  const lensOnly = hasLensData && filterByLens;
  const shown = useMemo(() => (lensOnly ? scoped.filter((i) => lensMarkers(i).length > 0) : scoped), [scoped, lensOnly]);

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
    if (!quiet) return { l: day, s: shortDate(d.toISOString()) };
    const since = `quiet since ${shortDate(quiet)}`;
    return { l: `${day} · ${since} ${istTime(quiet)}`, m: since };
  }, [items]);

  // The counts under the head and at the end of the list. The list is ordered by
  // chartOrder (most outlets first, ties by recency), so the strip says that.
  const tally = useMemo(() => {
    if (!items) return null;
    // A full window means more exist than were loaded: "24+", and a filtered
    // count says which window it was taken from ("3 of 24+ stories").
    const capped = scoped.length >= WINDOW;
    const n = lensOnly ? `${shown.length} of ${capped ? `${WINDOW}+` : scoped.length}` : capped ? `${WINDOW}+` : String(shown.length);
    const outlets = new Set(shown.flatMap((i) => (i.outlets ?? []).map((o) => o.publisher)));
    const parts = [`${n} ${(lensOnly ? scoped.length : shown.length) === 1 ? "story" : "stories"}`];
    if (outlets.size) parts.push(`${outlets.size} ${outlets.size === 1 ? "outlet" : "outlets"}`);
    return parts.join(" · ");
  }, [items, scoped, shown, lensOnly]);

  const layout = useMemo(() => (desk ? todaySections(shown, { state: profile?.state ?? null, stateName }) : null), [desk, shown, profile, stateName]);

  const primaryLang = profile?.languages?.[0] ?? "en";
  const emptyLabel = group
    ? `No ${group.name} stories today`
    : scope === "national"
      ? "No India-wide stories yet today"
      : scope === "world"
        ? "No world stories yet today"
        : scope === "region" && profile?.state
          ? `Nothing from ${stateName ?? "your state"} yet today`
          : "No stories yet today";
  // The state pill needs a state; All, National and World do not.
  const scopes: [Scope, string][] = [
    ["all", "All"],
    ...(profile?.state ? ([["region", stateName ?? "Your state"]] as [Scope, string][]) : []),
    ["national", "National"],
    ["world", "World"],
  ];
  const pick = (s: Scope) => { setScope(s); saveScope(s); };

  const lensToggle = hasLensData && (
    <button type="button" onClick={() => setFilterByLens((v) => !v)} aria-pressed={lensOnly} className="p-chip min-h-8 justify-self-start px-3 text-[13px]">
                  <i aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: lensOnly ? "var(--paper)" : "var(--lens-markets)" }} />
                  Has a closer reading
                </button>
  );

  const list = error ? (
    <div className="p-alert p-alert--error" role="status">
      <div>
        <p className="p-alert__title">Today&rsquo;s stories cannot be loaded right now.</p>
        <p style={{ color: "var(--ink-2)" }}>{error}</p>
      </div>
    </div>
  ) : items === null ? (
    <RowListSkeleton n={7} label="Loading today's stories" />
  ) : lensOnly && shown.length === 0 && scoped.length > 0 ? (
    <EmptyState
      title={`No stories with a closer reading ${group ? `in ${group.name} ` : ""}today`}
      action={<button type="button" className="p-btn p-btn--text" onClick={() => setFilterByLens(false)}>Show every story</button>}
    />
  ) : desk && layout?.lead ? (
    <div
      onClickCapture={(e) => {
        const id = (e.target as HTMLElement).closest("a[href^='/story/']")?.getAttribute("href")?.split("/story/")[1];
        if (id) rememberOpened(id);
      }}
    >
      <ReadingKey codes />
      <TodayDesk layout={layout} developing={developing} primaryLang={primaryLang} lastOpened={lastOpened} />
    </div>
  ) : (
    <Chart items={shown} primaryLang={primaryLang} pageCode={group?.code ?? null} emptyLabel={emptyLabel} />
  );

  return (
    <div className="mx-auto max-w-[var(--shell)] px-[var(--gutter)] pb-[calc(var(--tabbar)+24px)] lg:pb-12">
      <Masthead dateline={dateline.l} datelineM={dateline.m} datelineS={dateline.s} />
      {/* Today's desk spends the width on the record (TodayDesk); the subject pages keep their rails. */}
      <div className={desk ? "lg:pt-6" : "lg:grid lg:grid-cols-[var(--rail)_minmax(0,1fr)] lg:gap-8 lg:pt-6 xl:grid-cols-[var(--rail)_minmax(0,1fr)_var(--evidence)]"}>
        {!desk && <SectorStrip active={group?.slug ?? null} responsiveRail counts={counts} />}

        <div className="min-w-0">
          <div className="grid gap-3 pt-5 lg:pt-0">
            <SectionHead
              id="chart-title"
              as="h1"
              title={group ? group.name : tab === "foryou" ? "For you" : "Today"}
              sub={tally ? `${tally} · latest first` : undefined}
              right={
                hasInterests && !group ? (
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
                ) : ready && !group ? (
                  // No interests yet: For you is an invitation, never a gate (04 P2-2).
                  // Subjects are picked on /you (/interests redirects there and drops ?next=).
                  <Link href="/you" className="p-chip min-h-8 px-3 text-[13px]">For you · pick subjects <ForwardArrow /></Link>
                ) : undefined
              }
            />
            {group && <SubtopicNav all={`/sector/${group.slug}`} nodes={subtopics} />}
            {!group && days && <DayStrip days={dayStrip(days, null, archiveToday ?? istToday())} />}
            {desk && (
              // Below xl the toggle takes its own row: beside the scrolling chips it covered them.
              <div className="grid min-w-0 gap-2 xl:flex xl:items-center">
                <div className="min-w-0 flex-1">
                  <SectorStrip active={null} counts={counts} />
                </div>
                {lensToggle}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!desk && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scope">
                {scopes.map(([s, l]) => (
                  <button key={s} onClick={() => pick(s)} aria-pressed={scope === s} className="p-chip min-h-8 px-3 text-[13px]">
                    {l}
                  </button>
                ))}
              </div>}
              {!desk && lensToggle}
            </div>
          </div>
          <section aria-labelledby="chart-title" className="pt-2 lg:pt-3.5">
            {list}
          </section>
          {tally && !error && shown.length > 0 && (
            <div className="mt-7 flex flex-wrap items-baseline gap-3 py-5" style={{ borderTop: "var(--rule-section) solid var(--ink)" }}>
              <p style={{ font: "var(--t-title)" }}>That&rsquo;s the end of today&rsquo;s list.</p>
              <span className="p-count">{tally}</span>
              {/* Where a reader goes next once today runs out: the day before. */}
              {!group && yesterday && (
                <Link href={`/feed/${yesterday.date}`} prefetch={false} className="p-link ml-auto">Yesterday&rsquo;s stories <ForwardArrow /></Link>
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
