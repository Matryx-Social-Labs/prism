"use client";

import Link from "next/link";
import { feedCoverage } from "@/lib/coverage";
import { Ago } from "@/components/Ago";
import type { FeedItem } from "@/lib/api";
import { CoverageBar, MonogramStack, languagesOf } from "@/components/Coverage";
import { HeardOn } from "@/components/Clips";
import { FeedPhoto, feedPhoto } from "@/components/PhotoImg";
import { detectScript, headlineLang, langNative, textAttrs } from "@/lib/languages";
import { regionLabel } from "@/lib/regions";
import { sectorGroup } from "@/lib/sectors";
import { followRel } from "@/lib/seo";

/**
 * The story row — the unit of the product, identical on Today, Stories, Search,
 * Watchlist and the landing (DESIGN.md § Story row). Top to bottom: meta
 * (subject or region · time since the last report · languages), the title in
 * the record voice, what changed, then the foot: outlet monograms, the coverage
 * bar with its count, and the lens dot when the story earns a professional read.
 *
 * A single-source row has a dashed border — the reader sees the thinness of
 * the evidence before the headline.
 *
 * The photograph (founder, 2026-09-20 — a picture is what makes a reader tap
 * one story rather than read every line): the report's own lead image, as a
 * CREDITED thumbnail — the outlet's icon sits on it and the alt says whose it
 * is — on the right of the row, and full bleed on the lead.
 * Hotlinked, never proxied; `NEXT_PUBLIC_REPORT_IMAGES=0` removes every one
 * (DESIGN.md § Images). A row without a picture keeps the same shape.
 */

export type LensMarker = { key: "markets" | "cyber"; className: string; label: string };

/** Only the server's offered keys can establish a reading on a feed row. */
export function lensMarkers(it: FeedItem): LensMarker[] {
  const out: LensMarker[] = [];
  if (it.available_lenses?.includes("markets")) out.push({ key: "markets", className: "l-markets", label: "Markets reading" });
  if (it.available_lenses?.includes("cyber")) out.push({ key: "cyber", className: "l-cyber", label: "Cyber reading" });
  return out;
}

/** The subject when it has one; the place when it does not. Never "Other". */
export function rowSubject(it: FeedItem, pageCode: string | null): string | null {
  const g = sectorGroup(it.sector);
  if (g && g.code !== pageCode) return g.name;
  if (g) return null;
  return regionLabel(it.regions);
}

export function ChartRow({
  item,
  lead = false,
  indexable = item.indexable,
  lastOpened = false,
  primaryLang = "en",
  pageCode = null,
  draw = false,
  labelUpdated = false,
}: {
  item: FeedItem;
  lead?: boolean;
  indexable?: boolean;
  /** The row the reader last opened carries a small mark on return. */
  lastOpened?: boolean;
  primaryLang?: string;
  /** The sector code the whole page is filtered to, omitted from every row's meta. */
  pageCode?: string | null;
  /** Draw the coverage bar in once (a page's hero row only — Design System v2 · Motion). */
  draw?: boolean;
  labelUpdated?: boolean;
}) {
  const markers = lensMarkers(item);
  const outlets = item.outlets ?? [];
  const coverage = feedCoverage(outlets, item.source_count);
  const single = coverage.count === 1;
  const subject = rowSubject(item, pageCode);
  const when = item.latest_published_at ?? item.last_updated_at;
  const langs = languagesOf(outlets);
  const langTag = !labelUpdated && langs.length > 1 ? langs.map((l) => l.toUpperCase()).join("·") : item.headline_lang && item.headline_lang !== primaryLang ? langNative(item.headline_lang) : null;
  const photo = feedPhoto(item);
  const thumb = photo && <FeedPhoto photo={photo} kind={lead ? "lead" : "row"} />;
  const meta: React.ReactNode[] = [];
  if (subject) meta.push(<span key="s" className="p-meta__subject">{subject}</span>);
  if (when) meta.push(<span key="t" className="p-meta__prov">{labelUpdated && "Updated "}<Ago iso={when} /></span>);
  if (langTag) meta.push(<span key="l" className="p-meta__prov">{langTag}</span>);
  if (lastOpened) meta.push(<span key="r" className="p-meta__prov" aria-label="Read">read</span>);

  const caption = <>
    <div className="editorial-copy flex items-start gap-3.5">
      <div className="grid min-w-0 flex-1 gap-1.5">
        <div className="p-meta">{meta.flatMap((m, i) => (i ? [<span key={`d${i}`} className="p-meta__sep" />, m] : [m]))}</div>
        <h2 className="p-row__title" {...textAttrs(headlineLang(item.title, item.headline_lang))}>{item.title}</h2>
        {item.summary && <p className="p-row__sum" {...textAttrs(detectScript(item.summary))}>{item.summary}</p>}
      </div>
      {!lead && thumb}
    </div>
    {/* The foot wraps rather than truncates: the count is the legend for the
        bar and must never be cut to "3 out…"; the lens dot drops to its own
        line on a narrow phone. */}
    <div className="p-row__foot">
      <MonogramStack outlets={outlets} size={24} />
      <span className="inline-flex flex-wrap items-center gap-2.5">
        <CoverageBar outlets={outlets} fallbackCount={item.source_count} draw={draw} />
        <span className="p-count">{coverage.label}{single && langs.length <= 1 && " · one source so far"}</span>
      </span>
      <HeardOn shows={item.clip_shows} />
      {markers.map((m) => (
        <span key={m.key} className={`lensdot ${m.className} ml-auto`}>
          <i /> {m.label}
        </span>
      ))}
    </div>
  </>;

  return (
    <li className={lead ? "sm:col-span-2" : undefined}>
      <Link
        href={`/story/${item.id}`}
        rel={followRel(indexable)}
        aria-current={lastOpened ? "true" : undefined}
        className={`p-row editorial-row ${lead && photo ? "editorial-bleed" : ""} ${lead ? "p-row--lead" : ""} ${single ? "p-row--single" : ""} h-full`}
        style={{ padding: lead ? "18px 20px 16px" : "14px 16px 12px", gap: 10 }}
      >
        {lead && thumb}
        {labelUpdated && lead && photo ? <div className="today-caption">{caption}</div> : caption}
      </Link>
    </li>
  );
}
