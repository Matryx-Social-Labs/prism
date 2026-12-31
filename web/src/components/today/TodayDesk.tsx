"use client";

import Link from "next/link";
import { feedCoverage } from "@/lib/coverage";
import { useState } from "react";
import { ChartRow, lensMarkers, rowSubject } from "@/components/ChartRow";
import { MonogramStack } from "@/components/Coverage";
import { FeedPhoto, feedPhoto } from "@/components/PhotoImg";
import { SectionHead } from "@/components/SectionHead";
import { StatusPill } from "@/components/StatusPill";
import { Ago } from "@/components/Ago";
import type { FeedItem, TrendingStory } from "@/lib/api";
import { headlineLang, textAttrs } from "@/lib/languages";
import { HeardOn } from "@/components/Clips";
import { followRel } from "@/lib/seo";
import type { TodayLayout, TodaySection } from "@/lib/today";
import { ForwardArrow } from "@/components/icons";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A ranked line beside the lead: subject, headline, coverage; the report's photo small at the right. */
function RankedRow({ item, preferredLens }: { item: FeedItem; preferredLens?: string }) {
  const outlets = item.outlets ?? [];
  const coverage = feedCoverage(outlets, item.source_count);
  const photo = feedPhoto(item);
  return (
    <li className="border-b" style={{ borderColor: "var(--line)" }}>
      <Link href={`/story/${item.id}`} rel={followRel(item.indexable)} className="today-runner group grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3.5 active:opacity-65" style={{ color: "var(--ink)" }}>
        <span className="grid min-w-0 gap-1.5">
          <span className="p-meta__subject">{rowSubject(item, null)}</span>
          <span {...textAttrs(headlineLang(item.title, item.headline_lang))} className="p-headline underline-offset-4 group-hover:underline" style={{ font: "var(--t-title-s)" }}>{item.title}</span>
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <MonogramStack outlets={outlets} size={20} />
            <span className="p-count !whitespace-normal">{coverage.label}{coverage.count === 1 && " · one source so far"}</span>
            {lensMarkers(item).map(m => <span key={m.key} className={`lensdot ${m.className}`}><i />{m.label}{preferredLens === m.key && " · preferred"}</span>)}
            <HeardOn shows={item.clip_shows} />
          </span>
        </span>
        {photo && <FeedPhoto photo={photo} kind="rank" />}
      </Link>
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

/** One section: up to six rows; the rest counted, and reached by its page or opened in place. */
function Section({ s, primaryLang, lastOpened, returnHref }: { returnHref?: string; s: TodaySection; primaryLang: string; lastOpened: string | null }) {
  const [open, setOpen] = useState(false);
  const expanded = open || s.all.slice(s.items.length).some(item => returnHref === `/story/${item.id}`);
  const id = `today-${s.key}`;
  const shown = expanded ? s.all : s.items;
  const more = s.total - s.items.length;
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <SectionHead
        id={id}
        title={s.title}
        count={s.total}
        sub={more > 0 && !expanded ? `most reported first · ${s.items.length} of ${s.total}` : "most reported first"}
        right={s.href ? <Link href={s.href} className="p-link whitespace-nowrap text-[13.5px]">All {s.title} <ForwardArrow /></Link> : undefined}
      />
      <ol className="p-print grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((it) => (
          <ChartRow key={it.id} item={it} primaryLang={primaryLang} lastOpened={it.id === lastOpened} />
        ))}
      </ol>
      {more > 0 && !expanded && (
        <button type="button" onClick={() => setOpen(true)} className="p-link justify-self-start text-[13.5px]">
          Show the other {more}
        </button>
      )}
    </section>
  );
}

export function TodayDesk({ layout, developing, primaryLang, lastOpened, returnHref, preferredLens }: { returnHref?: string; preferredLens?: string; layout: TodayLayout; developing: TrendingStory[]; primaryLang: string; lastOpened: string | null }) {
  const { lead, next, sections } = layout;
  if (!lead) return null;
  return (
    <div className="grid gap-10">
      <section aria-label="Top news" className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <ol className={next.length ? "p-print grid lg:col-span-7" : "p-print grid lg:col-span-12"}>
          <ChartRow item={lead} lead labelUpdated primaryLang={primaryLang} lastOpened={lead.id === lastOpened} />
        </ol>
        {next.length > 0 && (
          <div className="grid content-start lg:col-span-5">
            <h2 id="most-reported" className="sr-only">Most reported today</h2>
            <ol>
              {next.map((it) => <RankedRow key={it.id} item={it} preferredLens={preferredLens} />)}
            </ol>
          </div>
        )}
      </section>

      {sections.map((s) => <Section key={s.key} s={s} returnHref={returnHref} primaryLang={primaryLang} lastOpened={lastOpened} />)}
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
