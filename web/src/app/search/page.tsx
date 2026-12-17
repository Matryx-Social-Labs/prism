"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SectionHead } from "@/components/SectionHead";
import { ChartRow } from "@/components/ChartRow";
import { Masthead } from "@/components/Masthead";
import { SectorStrip } from "@/components/SectorStrip";
import { StatusPill } from "@/components/StatusPill";
import { StoryTimeline } from "@/components/StoryTimeline";
import { Alert, EmptyState, TextField } from "@/components/ui";
import { DayStrip } from "@/components/DayStrip";
import { dayStrip, istToday } from "@/lib/archive";
import { fetchTrending, searchEvents, TooManySearches, type EntityRef, type FeedItem, type SearchStory, fetchArchive, fetchFeed, type ArchiveReading } from "@/lib/api";
import { entityHref } from "@/lib/entities";
import { istTime, shortDate } from "@/lib/dateline";
import { followRel } from "@/lib/seo";
import { loadProfile } from "@/lib/profile";
import { navItem, underNav } from "@/lib/sectors";
import { useScrollRestore } from "@/lib/useScrollRestore";

/**
 * Search (Design System v2 · Reading board, flow 04): the query field first;
 * before typing, one line on what is searched and the names in the news now
 * (real names off the live stories — nothing when that list is empty, never a
 * canned query); then "Results", counted, on the story row grammar, in the
 * API's order, which the subject chips filter in place; a query
 * with nothing behind it says so. The board's "People and organisations" come
 * first, then the stories whose own name holds the phrase, both above the
 * Results head so the subject chips scope the records only (T-037 phase 5).
 * "More results" appends the next page. A failed request says so, in its own
 * line — never "no matches" for an error.
 *
 * Two or more matches in one story collapse under it, in the place of its best
 * match: the story's name, "k of n records", and the matches by day in the
 * order they were first reported. "pilot" listed 20 sibling records of one
 * story before this (2026-10-01).
 */
const FIELD_ID = "search-q";
/** What is searched, on the start screen: the API matches headline, summary and cast. */
const START = "Search every story by its headline, its summary and the people and organisations it names: a person, an organisation or a place.";
const UNREACHABLE = "Search is unreachable right now: check your connection and try again.";
const TOO_MANY = "Too many searches just now. Try again in a minute.";
/** Every page asks for the records holding most of the words, listed apart under PARTIAL (T-037 phase 3d):
 *  with exactly a page of every-word rows they come with More results. Once a partial row has arrived no
 *  further page is offered, so a cursor never runs past the partial rows asked for. */
const ASK_PARTIAL = true;
const PARTIAL = "Matching most of your words";

type Block = { item: FeedItem; story?: undefined } | { story: SearchStory; items: FeedItem[]; item?: undefined };

/** The results in the API's order, a story group standing where its best match
 *  stood. The subject strip can hide matches: a group left with one is a row again. */
function searchBlocks(shown: FeedItem[], stories: SearchStory[]): Block[] {
  const byId = new Map(shown.map((i) => [i.id, i]));
  const groupOf = new Map<string, { story: SearchStory; items: FeedItem[] }>();
  for (const story of stories) {
    // In the order first reported (the API's order for one page; a story merged across pages needs it again).
    const items = story.event_ids.map((id) => byId.get(id)).filter((i): i is FeedItem => Boolean(i))
      .sort((a, b) => (a.first_published_at ?? "").localeCompare(b.first_published_at ?? "") || a.id.localeCompare(b.id));
    if (items.length < 2) continue;
    for (const i of items) groupOf.set(i.id, { story, items });
  }
  const placed = new Set<string>();
  const out: Block[] = [];
  for (const item of shown) {
    const g = groupOf.get(item.id);
    if (!g) out.push({ item });
    else if (!placed.has(g.story.slug)) {
      placed.add(g.story.slug);
      out.push(g);
    }
  }
  return out;
}

/** The next page's groups folded into the ones held, by story. ponytail: a story with one match on each of
 *  two pages is never grouped (the API groups within a page); group across pages client-side if that bites. */
function mergeStories(held: SearchStory[], next: SearchStory[]): SearchStory[] {
  const bySlug = new Map(held.map((s) => [s.slug, s]));
  for (const s of next) {
    const had = bySlug.get(s.slug);
    bySlug.set(s.slug, had ? { ...s, event_ids: [...new Set([...had.event_ids, ...s.event_ids])] } : s);
  }
  return [...bySlug.values()];
}

/** What one search holds: every page so far. */
type Found = { items: FeedItem[]; stories: SearchStory[]; nextBefore: string | null; people: EntityRef[]; storyMatches: SearchStory[]; partialIds: string[] };
const NOTHING: Found = { items: [], stories: [], nextBefore: null, people: [], storyMatches: [], partialIds: [] };

const counted = (n: number, more: boolean) => `${n}${more ? "+" : ""} ${n === 1 && !more ? "result" : "results"}`;

function StoryGroup({ story, items }: { story: SearchStory; items: FeedItem[] }) {
  const verified = story.boundary_status === "verified";
  const unit = verified ? "developments" : "stories";
  const latest = story.latest_published_at;
  const developments = items.map((i) => ({
    id: i.id, title: i.title, sector: i.sector, occurred_at: null, first_published_at: i.first_published_at ?? null,
    image_url: null, is_current: false, why: null, source_count: i.source_count,
  }));
  return (
    <li className="grid gap-2 border px-4 pb-1 pt-3.5" style={{ borderStyle: verified ? "solid" : "dashed", borderColor: "var(--line-strong)", borderRadius: "var(--r-record)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={verified ? "verified" : "provisional"} label={verified ? "Verified" : undefined} />
        <span className="p-meta">
          <span className="p-meta__prov">{items.length ? `${items.length} of ` : ""}{story.developments} {unit}</span>
          {latest && <><span className="p-meta__sep" /><span className="p-meta__prov">latest {shortDate(latest)} {istTime(latest)}</span></>}
        </span>
      </div>
      <h3 className="text-balance" style={{ font: "var(--t-title)" }}>
        <Link href={`/trending/${story.slug}`} rel={followRel(verified)} className="underline-offset-4 hover:underline" style={{ color: "var(--ink)" }}>
          {story.label}
        </Link>
      </h3>
      {items.length > 0 && <StoryTimeline story={{ developments, cast: [] }} mode="related" />}
    </li>
  );
}

const TOP_N = 5;

function SearchInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [found, setFound] = useState<Found>(NOTHING);
  const { items: results, stories, nextBefore, people, partialIds } = found;
  // A page past the first: busy in place, or failed (or rate limited) and open to a retry.
  const [pageState, setPageState] = useState<"idle" | "busy" | "failed" | "limited">("idle");
  // Bumped on every change of the box, so a page that lands after the reader moved on is dropped.
  const asking = useRef(0);
  // Set when More results, pressed and still focused, brings the partial rows: the button unmounts with them.
  const focusPartial = useRef(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  // A rejected search is NOT the same as no results: without this flag every
  // render branch was false on a failed request and the page went blank. Holds the line that says why.
  const [failed, setFailed] = useState<string | null>(null);
  // Which term produced `results`, so a new query never restores the previous
  // query's scroll offset before its own results exist.
  const [resultsTerm, setResultsTerm] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [primaryLang, setPrimaryLang] = useState("en");
  // Real entities off the live trending cast: a hardcoded list would go stale
  // and, on a product that sells provenance, would be quietly dishonest.
  const [entities, setEntities] = useState<string[]>([]);
  // Before a query, the page offers ways in (LinkedIn's and Binance's search, Mobbin):
  // the most-reported records today and the days before it.
  const [top, setTop] = useState<FeedItem[]>([]);
  const [days, setDays] = useState<ArchiveReading[] | null>(null);
  useEffect(() => {
    fetchFeed({ sort: "latest", limit: 60 })
      .then((rows) => setTop([...rows].sort((a, b) => (b.source_count ?? 0) - (a.source_count ?? 0)).slice(0, TOP_N)))
      .catch(() => setTop([]));
    fetchArchive()
      .then((a) => setDays(a?.days ?? null))
      .catch(() => setDays(null));
  }, []);
  useEffect(() => {
    // Focus without the browser's scroll-into-view: autoFocus slid the query
    // and the masthead under the sticky header on load.
    document.getElementById(FIELD_ID)?.focus({ preventScroll: true });
    setPrimaryLang(loadProfile()?.languages?.[0] ?? "en");
    fetchTrending({ limit: 6 })
      .then((s) => setEntities([...new Set(s.flatMap((x) => x.cast ?? []))].slice(0, 6)))
      .catch(() => setEntities([]));
  }, []);

  useEffect(() => {
    const term = q.trim();
    asking.current += 1;
    setPageState("idle");
    if (term.length < 2) {
      setFound(NOTHING);
      setSearched(false);
      setFailed(null);
      // Clearing the box mid-flight used to strand `loading` at true: the
      // cleanup cancels, and the in-flight finally is guarded by !cancelled.
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(null);
    // clearTimeout cancels the timer, not an in-flight request: without the
    // flag a slow response for an abandoned query overwrites a newer one.
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const page = await searchEvents(term, undefined, ASK_PARTIAL);
        if (cancelled) return;
        setFound(page);
        setResultsTerm(term);
        setSearched(true);
        router.replace(`/search?q=${encodeURIComponent(term)}`, { scroll: false });
      } catch (e) {
        // A network failure, a 5xx or the API's rate limit REJECTS (searchEvents swallows any other !res.ok).
        if (!cancelled) {
          setFound(NOTHING);
          setFailed(e instanceof TooManySearches ? TOO_MANY : UNREACHABLE);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, router]);

  async function loadMore(e: React.MouseEvent<HTMLButtonElement>) {
    const button = e.currentTarget;
    const asked = asking.current;
    if (pageState === "busy" || !nextBefore) return;
    setPageState("busy");
    try {
      const page = await searchEvents(resultsTerm, nextBefore, ASK_PARTIAL);
      if (asking.current !== asked) return;
      focusPartial.current = page.partialIds.length > 0 && document.activeElement === button;
      setFound((held) => {
        const ids = new Set(held.items.map((i) => i.id));
        return {
          ...held,
          items: [...held.items, ...page.items.filter((i) => !ids.has(i.id))],
          stories: mergeStories(held.stories, page.stories),
          nextBefore: page.nextBefore,
          // Only rows this page added: a repeat of a held every-word row stays every-word.
          partialIds: [...held.partialIds, ...page.partialIds.filter((id) => !ids.has(id))],
        };
      });
      setPageState("idle");
    } catch (e) {
      if (asking.current === asked) setPageState(e instanceof TooManySearches ? "limited" : "failed");
    }
  }

  useEffect(() => {
    if (!focusPartial.current) return;
    focusPartial.current = false;
    document.getElementById("partial-title")?.focus();
  }, [partialIds]);

  const term = q.trim();
  // ponytail: after Back only the first page is fetched again, so an offset past it clamps.
  useScrollRestore(`search:${term}:scrollY`, resultsTerm === term && results.length > 0);

  // The strip filters what came back; the API searches everything. The API's
  // order stands: re-sorted most-outlets-first, the exact record for a query
  // sank below broad stories that merely mention it (audit 2026-09-27).
  const shown = useMemo(() => results.filter((r) => underNav(group, r)), [results, group]);
  // The partial rows are the tail of every page, so the two lists split cleanly; each is grouped on its own,
  // so a story never pulls a partial row above its label.
  const partial = useMemo(() => new Set(partialIds), [partialIds]);
  const every = useMemo(() => shown.filter((r) => !partial.has(r.id)), [shown, partial]);
  const some = useMemo(() => shown.filter((r) => partial.has(r.id)), [shown, partial]);
  const blocks = useMemo(() => searchBlocks(every, stories), [every, stories]);
  const someBlocks = useMemo(() => searchBlocks(some, stories), [some, stories]);
  // Unfiltered: the strip emptying the list is not "no story has every word".
  const everyAll = results.filter((r) => !partial.has(r.id)).length;
  const noEvery = results.length > 0 && everyAll === 0;
  // Stories found by their own name, as served: the API leaves out the first page's groups, and one a later
  // page groups stays here rather than move above the reader.
  const { storyMatches } = found;
  const anything = results.length > 0 || people.length > 0 || storyMatches.length > 0;
  const settled = searched && !loading && !failed;

  const more = !group && Boolean(nextBefore);
  // Once a partial row has arrived, every every-word row has and no further page is asked: no "+".
  const ended = partialIds.length > 0;
  // With no every-word row at all the line below the head says so; a "0 results" head would sit over results.
  const count = settled && !noEvery ? counted(every.length, more && !ended) : null;
  const outlets = new Set(every.flatMap((i) => (i.outlets ?? []).map((o) => o.publisher)));
  const statusText = loading ? "Searching…"
    : settled && results.length > 0
      ? `${every.length} ${every.length === 1 ? "result" : "results"} shown${some.length ? `, ${some.length} matching most of your words` : ""}`
      : "";
  const strip = count ? `${count}${outlets.size ? ` · ${outlets.size} ${outlets.size === 1 ? "outlet" : "outlets"}` : ""}` : null;

  return (
    <div className="mx-auto max-w-[720px] px-[var(--gutter)] pb-[calc(var(--tabbar)+24px)] lg:pb-12">
      <Masthead dateline="Search" />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 pt-4 lg:pt-8">
        {/* A text field in the searchbox role, so the browser adds no second clear control beside Clear. */}
        <TextField
          id={FIELD_ID}
          type="text"
          role="searchbox"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          label="Search stories"
          value={q}
          onChange={setQ}
          onKeyDown={(e) => e.key === "Escape" && setQ("")}
          placeholder="A story, a person, a place"
          trailing={q ? <button type="button" onClick={() => setQ("")} className="p-btn p-btn--ghost p-btn--sm" aria-label="Clear search">Clear</button> : undefined}
        />

        {term.length < 2 && !loading && (
          <div className="grid gap-3">
            <p style={{ font: "var(--t-body-s)", color: "var(--ink-3)" }}>{START}</p>
            {entities.length > 0 && (
              <div className="grid gap-2.5">
                <p className="p-eyebrow">In the news now</p>
                <div className="flex flex-wrap gap-1.5">
                  {entities.map((e) => (
                    <button key={e} type="button" onClick={() => setQ(e)} className="p-chip">{e}</button>
                  ))}
                </div>
              </div>
            )}
            {top.length > 0 && (
              <div className="grid gap-1 pt-3">
                <p className="p-eyebrow">Most reported today</p>
                <ol className="grid">
                  {top.map((it, i) => (
                    <li key={it.id} className="flex items-baseline gap-3 border-b py-2.5" style={{ borderColor: "var(--line)" }}>
                      <span className="p-count w-4 shrink-0">{i + 1}</span>
                      <Link href={`/story/${it.id}`} prefetch={false} className="min-w-0 flex-1 no-underline hover:underline" style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>{it.title}</Link>
                      <span className="p-count shrink-0">{it.source_count} outlets</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {days && (
              <div className="grid gap-1 pt-3">
                <p className="p-eyebrow">Browse by day</p>
                <DayStrip days={dayStrip(days, null, istToday())} />
              </div>
            )}
          </div>
        )}

        {settled && people.length > 0 && (
          <section aria-labelledby="people-title" className="grid gap-2.5">
            <SectionHead id="people-title" title="People and organisations" />
            <ul className="flex flex-wrap gap-1.5">
              {people.map((p) => (
                <li key={p.slug}><Link href={entityHref(p.slug)} prefetch={false} className="p-chip">{p.name}</Link></li>
              ))}
            </ul>
          </section>
        )}
        {settled && storyMatches.length > 0 && (
          <section aria-labelledby="stories-title" className="grid gap-2.5">
            <SectionHead id="stories-title" title="Stories" />
            <ol className="p-print grid gap-2.5">
              {storyMatches.map((s) => <StoryGroup key={s.slug} story={s} items={[]} />)}
            </ol>
          </section>
        )}
        <section aria-label="Results" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {/* Mounted from the start, its text changing: a live region that mounts already holding its text is often not read. */}
          <p role="status" className={loading ? "p-count py-6" : "sr-only"}>{statusText}</p>
          {!loading && failed && (
            <Alert tone="error">{failed}</Alert>
          )}
          {settled && !anything && (
            <EmptyState title={<>Nothing found for &ldquo;{term}&rdquo;.</>}>
              Search reads every story&rsquo;s headline, summary and the names in it. Try fewer words or a name.
            </EmptyState>
          )}
          {settled && results.length > 0 && (
            <>
              <SectionHead id="records-title" title="Results" sub={strip ?? undefined} />
              <SectorStrip active={group} onPick={setGroup} allHref="/search" allLabel="All stories" />
              {/* The strip hid every every-word row (partial rows may remain below them). */}
              {everyAll > 0 && every.length === 0 && (
                <EmptyState title={<>None of the {everyAll} matches for &ldquo;{term}&rdquo; are in {navItem(group)?.name}.</>} />
              )}
            </>
          )}
          {settled && noEvery && (
            <p style={{ font: "var(--t-body-s)", color: "var(--ink-3)" }}>
              No story has every word of &ldquo;{term}&rdquo;
              {shown.length === 0 && <>; none of the {results.length} matching most of them are in {navItem(group)?.name}</>}.
            </p>
          )}
          {every.length > 0 && (
            <ol className="p-print grid gap-2.5">
              {blocks.map((b) =>
                b.story ? <StoryGroup key={`story-${b.story.slug}`} story={b.story} items={b.items} /> : <ChartRow key={b.item.id} item={b.item} primaryLang={primaryLang} />,
              )}
            </ol>
          )}
          {settled && nextBefore && !ended && (
            <div className="grid justify-items-start gap-2.5 pt-2">
              {pageState === "failed" && <Alert tone="error">More results did not load: check your connection and try again.</Alert>}
              {pageState === "limited" && <Alert tone="error">{TOO_MANY}</Alert>}
              {/* aria-disabled, not disabled: a disabled button drops the focus the reader pressed it with. */}
              <button type="button" onClick={loadMore} className="p-btn p-btn--secondary" aria-disabled={pageState === "busy"} aria-busy={pageState === "busy"}>
                {pageState === "busy" ? "Loading…" : "More results"}
              </button>
            </div>
          )}
        </section>
        {/* Beside Results, not inside it, an h2 like Results' own but a labelled divider (section rule + eyebrow), never
            the full matches' display head. More results never shows with it; a cursor still means more partial rows (+). */}
        {some.length > 0 && (
          <section aria-labelledby="partial-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
            <div className="p-sechead">
              <h2 id="partial-title" tabIndex={-1} className="p-eyebrow">{PARTIAL}</h2>
              {settled && <span className="p-count">{counted(some.length, more)}</span>}
            </div>
            <ol className="p-print grid gap-2.5">
              {someBlocks.map((b) =>
                b.story ? <StoryGroup key={`story-${b.story.slug}`} story={b.story} items={b.items} /> : <ChartRow key={b.item.id} item={b.item} primaryLang={primaryLang} />,
              )}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchInner />
    </Suspense>
  );
}
