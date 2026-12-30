"use client";

import { headlineLang, textAttrs } from "@/lib/languages";
import Link from "next/link";
import { Ago } from "@/components/Ago";
import type { FeedItem } from "@/lib/api";
import { CoverageBar, coverageText, languagesOf, publishers } from "@/components/Coverage";
import { lensMarkers, rowSubject } from "@/components/ChartRow";
import { FeedPhoto, feedPhoto } from "@/components/PhotoImg";

/**
 * A story as a card, for rails and grids (Design System v2 · screens/Cards.jsx):
 * the report's credited photograph, the meta line, the headline, the coverage bar,
 * and the lens dot when the story earns a professional read. One source so far
 * draws the card dashed. A story without a photograph keeps the same card, no image.
 */
export function StoryCard({ item, width, big = false }: { item: FeedItem; width?: number | string; big?: boolean }) {
  const outlets = item.outlets ?? [];
  const single = (item.outlets?.length ? publishers(item.outlets).length : item.source_count) === 1;
  const photo = feedPhoto(item);
  const lens = lensMarkers(item)[0];
  const subject = rowSubject(item, null);
  const when = item.latest_published_at ?? item.last_updated_at;
  const langs = languagesOf(outlets);
  const meta = [subject && <span key="s" className="p-meta__subject">{subject}</span>, when && <Ago key="t" iso={when} className="p-meta__prov" />, langs.length > 1 && <span key="l" className="p-meta__prov">{langs.map((l) => l.toUpperCase()).join("·")}</span>].filter(Boolean);
  return (
    <Link
      href={`/story/${item.id}`}
      className="sc-card"
      style={{ width, borderStyle: single ? "dashed" : "solid", borderColor: single ? "var(--line-strong)" : undefined }}
    >
      {photo && <FeedPhoto photo={photo} kind={big ? "wide" : "card"} />}
      <div className="grid flex-1 content-start gap-2 px-3.5 pb-3.5 pt-3">
        <div className="p-meta">{meta.flatMap((m, i) => (i ? [<span key={`d${i}`} className="p-meta__sep" />, m] : [m]))}</div>
        <h3 {...textAttrs(headlineLang(item.title, item.headline_lang))} className="sc-h" style={big ? { font: "var(--t-display-m)" } : undefined}>{item.title}</h3>
        <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-1">
          <CoverageBar outlets={outlets} fallbackCount={item.source_count} width={big ? 200 : 96} />
          <span className="p-count">{coverageText(outlets, item.source_count)}{single && langs.length <= 1 && " · one source so far"}</span>
          {lens && <span className={`lensdot ${lens.className} ml-auto`}><i /> {lens.label}</span>}
        </div>
      </div>
    </Link>
  );
}
