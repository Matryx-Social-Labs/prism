"use client";

import Link from "next/link";
import { feedCoverage } from "@/lib/coverage";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChartRow, lensMarkers, rowSubject } from "@/components/ChartRow";
import { MonogramStack, languagesOf } from "@/components/Coverage";
import { FeedPhoto, feedPhoto } from "@/components/PhotoImg";
import { SectionHead } from "@/components/SectionHead";
import { StatusPill } from "@/components/StatusPill";
import { Ago } from "@/components/Ago";
import type { FeedItem, TrendingStory } from "@/lib/api";
import { headlineLang, textAttrs } from "@/lib/languages";
import { HeardOn } from "@/components/Clips";
import { followRel } from "@/lib/seo";
import type { TodayLayout, TodaySection } from "@/lib/today";
import { ShareButton } from "@/components/ShareButton";
import { arrivedByTraversal, rememberEntry } from "@/lib/nav";
import { resolveStory } from "@/lib/storyMembership";
import { ReaderSheet } from "@/components/story/Sheet";
import { ForwardArrow, ReaderIcon } from "@/components/icons";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A ranked line beside the lead: subject, headline, coverage; the report's photo small at the right. */
function RankedRow({ item, preferredLens, read, latest, sectionTitle }: { sectionTitle?: string; latest?: FeedItem | null; item: FeedItem; preferredLens?: string; read?: boolean }) {
  const outlets = item.outlets ?? [];
  const coverage = feedCoverage(outlets, item.source_count);
  const subject = rowSubject(item, null);
  const photo = feedPhoto(item);
  const [details, setDetails] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const languages = details ? languagesOf(outlets) : [];
  const published = item.latest_published_at ?? item.last_updated_at;
  return (
    <li className="today-runner-line border-b">
      <Link href={`/story/${item.id}`} rel={followRel(latest?.indexable === false ? false : item.indexable)} aria-current={read ? "true" : undefined} className="today-runner group grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3.5 active:opacity-65">
        <span className="grid min-w-0 gap-1">
          {subject && subject !== sectionTitle && <span className="p-meta__subject">{subject}</span>}
          <span {...textAttrs(headlineLang(item.title, item.headline_lang))} className="p-headline underline-offset-4 group-hover:underline" style={{ font: "var(--t-title-s)" }}>{item.title}</span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <MonogramStack outlets={outlets} size={20} />
            <span className="p-count !whitespace-normal">{coverage.label}{coverage.count === 1 && " · one source so far"}</span>
            {lensMarkers(item).map(m => <span key={m.key} className={`lensdot ${m.className}`}><i />{m.label}{preferredLens === m.key && " · preferred"}</span>)}
            <HeardOn shows={item.clip_shows} />
            {read && <span className="p-count">read</span>}
          </span>
        </span>
        {photo && <FeedPhoto photo={photo} kind="rank" />}
      </Link>
      <button type="button" className="today-details" aria-label={`Details for ${item.title}`}
        aria-haspopup="dialog" id={`today-details-${item.id}`} ref={trigger} onClick={event => {
          event.currentTarget.dataset.returnTop = String(event.currentTarget.getBoundingClientRect().top);
          setDetails(true);
        }}><ReaderIcon name="more" /></button>
      {details && <ReaderSheet title="Brief and reporting" returnTo={trigger} onClose={() => setDetails(false)}>
        <p className="today-preview-meta">{subject}{subject && published && " · "}{published && <>Updated <Ago iso={published} /></>}</p>
        <h3 className="today-preview-title" {...textAttrs(headlineLang(item.title, item.headline_lang))}>{item.title}</h3>
        {item.summary && <p className="today-preview-summary">{item.summary}</p>}
        <RecordShortcuts item={item} current={latest} includeOpen />
        <div className="today-preview-reporting">
          <p><MonogramStack outlets={outlets} size={20} /> {coverage.label}</p>
          {languages.length > 0 && <p>{languages.join(" · ").toUpperCase()}</p>}
          {photo && <p>Photo via <bdi>{photo.credit.name}</bdi></p>}
        </div>
      </ReaderSheet>}
    </li>
  );
}

/** A developing story as a card: its status in words, its own label, its counts. */
function StoryTile({ s }: { s: TrendingStory }) {
  const verified = s.boundary_status === "verified";
  return (
    <li>
      <Link
        href={`/trending/${s.slug}`}
        rel={followRel(verified)}
        className="group grid h-full content-start gap-2.5 border p-3.5 active:opacity-65"
        style={{ borderColor: "var(--line)", borderRadius: "var(--r-record)", background: "var(--surface)", color: "var(--ink)" }}
      >
        <span className="justify-self-start">
          <StatusPill status={verified ? "verified" : "provisional"} label={verified ? "Verified grouping" : "Provisional grouping"} />
        </span>
        {/* The story's own name, the one /trending prints: never its lead record's headline. */}
        <span {...textAttrs(headlineLang(s.label))} className="p-headline underline-offset-4 group-hover:underline" style={{ font: "var(--t-title-s)" }}>{s.label}</span>
        <span className="p-count mt-auto">
          {plural(s.developments, verified ? "development" : "story", verified ? undefined : "stories")} · {plural(s.source_count, "outlet")}
          {s.last_updated_at && <> · <Ago iso={s.last_updated_at} /></>}
        </span>
      </Link>
    </li>
  );
}

export const TODAY_BATCH = 4;

function Section({ s, lastOpened, returnHref, viewKey, updates }: { updates?: Map<string, FeedItem> | null; returnHref?: string; s: TodaySection; lastOpened: string | null; viewKey?: string }) {
  const restored = returnHref ? s.all.findIndex(item => returnHref === `/story/${item.id}`) + 1 : 0;
  const [limit, setLimit] = useState(TODAY_BATCH);
  const saved = returnHref && viewKey && typeof window !== "undefined" && arrivedByTraversal()
    ? history.state?.prismTodaySections : null;
  const returnedLimit = viewKey && saved?.view === viewKey ? saved.counts?.[s.key] : 0;
  const count = Math.min(s.all.length, Math.max(limit, Number.isSafeInteger(returnedLimit) ? returnedLimit : 0, Math.ceil(restored / TODAY_BATCH) * TODAY_BATCH));
  const list = useRef<HTMLOListElement>(null);
  const firstNew = useRef<number | null>(null);
  const [announcement, announce] = useState<{ rows: FeedItem[]; message: string }>();
  useLayoutEffect(() => {
    const index = firstNew.current;
    if (index === null) return;
    firstNew.current = null;
    const rows = list.current?.children;
    rows?.[index]?.querySelector("a")?.focus();
    // Only this append gets the print treatment. Restored rows mount without it.
    for (let i = index; rows && i < count; i++) {
      const row = rows[i] as HTMLElement;
      row.style.setProperty("--today-arrival-delay", `${(i - index) * 40}ms`);
      row.classList.add("today-arrival");
    }
    const range = index + 1 === count ? `record ${count}` : `records ${index + 1}–${count}`;
    announce({ rows: s.all, message: `Showing ${range} of ${s.total}.${count === s.total ? " End of section." : ""}` });
  }, [count, s.total, s.all]);
  const more = s.total - count;
  const visible = count === s.items.length ? s.items : s.all.slice(0, count);
  const id = `today-${s.key}`;
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <SectionHead id={id} title={s.title}
        right={s.href ? <Link href={s.href} className="p-link">All {s.title} <ForwardArrow /></Link> : undefined} />
      <ol ref={list} className="today-list">
        {visible.map(item => <RankedRow key={item.id} item={item} sectionTitle={s.title} latest={updates ? updates.get(item.id) ?? null : undefined} read={item.id === lastOpened} />)}
      </ol>
      {more > 0 && <button type="button" className="p-link justify-self-start" onClick={() => {
        firstNew.current = count;
        const next = Math.min(count + TODAY_BATCH, s.total);
        setLimit(next);
        if (viewKey) {
          const previous = history.state?.prismTodaySections;
          const counts = previous?.view === viewKey ? previous.counts : {};
          rememberEntry({ prismTodaySections: { view: viewKey, counts: { ...counts, [s.key]: next } } });
        }
      }}>{more >= TODAY_BATCH ? "Load four more" : `Show ${more} more`}</button>}
      <span role="status" className="sr-only">{announcement?.rows === s.all && announcement.message}</span>
    </section>
  );
}

function RecordShortcuts({ item, current = item, includeOpen = false }: { item: FeedItem; current?: FeedItem | null; includeOpen?: boolean }) {
  const [proof, setProof] = useState<{ item: FeedItem; verified: boolean } | null>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  const brief = !!current?.available_lenses?.includes("reader");
  const slug = current?.story_slug === item.story_slug ? current?.story_slug : null;
  const verified = !!slug && proof?.item === current && proof.verified;
  useEffect(() => {
    if (!slug || !current) return;
    const controller = new AbortController();
    void resolveStory(slug, controller.signal, item.id).then(group => {
      if (!controller.signal.aborted) setProof({ item: current, verified: group?.kind === "verified" && !!group.selected });
    }).catch(() => { if (!controller.signal.aborted) setProof({ item: current, verified: false }); });
    return () => controller.abort();
  }, [item.id, slug, current]);
  useLayoutEffect(() => {
    if (focused.current && !focused.current.isConnected && document.activeElement === document.body) {
      groupRef.current?.querySelector<HTMLElement>("a[href],button")?.focus({ preventScroll: true });
    }
  }, [brief, verified]);
  const href = `/story/${item.id}`;
  const rel = followRel(current?.indexable === false ? false : item.indexable);
  return <div className="today-shortcuts" ref={groupRef}
    onFocus={event => { focused.current = event.target; }}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) focused.current = null; }}
    data-today-origin={includeOpen ? `today-details-${item.id}` : undefined} data-today-verifying={slug && proof?.item !== current ? item.id : undefined} role="group" aria-label="Report actions" onKeyDown={event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const keys = ["ArrowUp", "ArrowDown", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const actions = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href],button"));
    const index = actions.indexOf(document.activeElement as HTMLElement);
    if (index === -1) return;
    event.preventDefault();
    if (event.key === "Home") actions[0].focus();
    else if (event.key === "End") actions[actions.length - 1].focus();
    else actions[(index + (event.key === "ArrowDown" ? 1 : -1) + actions.length) % actions.length].focus();
  }}>
    {includeOpen && <Link rel={rel} href={href} prefetch={false}>Open record</Link>}
    {brief && <Link className="today-brief" id={includeOpen ? undefined : `today-brief-${item.id}`} rel={rel} prefetch={false} href={href + "#lens-brief"}><ReaderIcon name="report" size={16} />Brief</Link>}
    {verified && <Link className="today-timeline" id={includeOpen ? undefined : `today-timeline-${item.id}`} rel={rel} prefetch={false} href={href + "#route"}><ReaderIcon name="timeline" size={16} />Story timeline</Link>}
    <ShareButton compact label={`Share ${item.title}`} title={item.title} url={href} />
  </div>;
}

export function TodayDesk({ layout, developing, primaryLang, lastOpened, returnHref, preferredLens, viewKey, updates }: { updates?: Map<string, FeedItem> | null; viewKey?: string; returnHref?: string; preferredLens?: string; layout: TodayLayout; developing: TrendingStory[]; primaryLang: string; lastOpened: string | null }) {
  const { lead, next, sections } = layout;
  if (!lead) return null;
  const latestLead = updates ? updates.get(lead.id) ?? null : undefined;
  return (
    <div className="grid gap-10">
      <section aria-label="Top news" className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className={`today-lead ${next.length ? "lg:col-span-7" : "lg:col-span-12"}`}>
          <ol className="p-print grid">
            <ChartRow item={lead} indexable={latestLead?.indexable === false ? false : lead.indexable} lead labelUpdated primaryLang={primaryLang} lastOpened={lead.id === lastOpened} />
          </ol>
          <RecordShortcuts key={lead.id} item={lead} current={latestLead} />
        </div>
        {next.length > 0 && (
          <div className="grid content-start lg:col-span-5">
            <h2 id="most-reported" className="sr-only">Most reported today</h2>
            <ol>
              {next.map((it) => <RankedRow key={it.id} item={it} latest={updates ? updates.get(it.id) ?? null : undefined} preferredLens={preferredLens} />)}
            </ol>
          </div>
        )}
      </section>

      {sections.map((s) => <Section key={s.key} s={s} updates={updates} viewKey={viewKey} returnHref={returnHref} lastOpened={lastOpened} />)}
      {developing.length > 0 && (
        <section aria-labelledby="developing" className="grid gap-2.5 pt-7">
          <h2 id="developing" className="p-eyebrow pb-2" style={{ borderBottom: "var(--rule-section) solid var(--ink)" }}>Developing over days</h2>
          <ol className="grid gap-2.5">
            {developing.slice(0, 3).map((st) => <StoryTile key={st.slug} s={st} />)}
          </ol>
          <Link href="/trending" className="p-link justify-self-start text-[13.5px]">All developing stories <ForwardArrow /></Link>
        </section>
      )}
    </div>
  );
}
