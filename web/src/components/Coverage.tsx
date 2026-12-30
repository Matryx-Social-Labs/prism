"use client";

import { useEffect, useRef, useState } from "react";
import type { OutletRef } from "@/lib/api";
import { ORIGINS, ORIGIN_LABEL, coverageCounts, coverageText, languageNames, languagesOf, publishers, type Origin } from "@/lib/coverage";
import publisherDomains from "@/lib/publisherDomains.json";
import { fallbackCode } from "@/lib/sources";
import { clusters } from "@/lib/graphemes";

export { ORIGINS, ORIGIN_LABEL, coverageCounts, coverageText, languageNames, languagesOf, publishers, type Origin };

/**
 * The prism's work on one story (DESIGN.md § Coverage): the reporting split by
 * outlet origin — English national · international · Indian-language · wire —
 * in that fixed slot order, so no two adjacent segments collide for a
 * colour-blind reader. The count printed beside the bar is the legend; the bar
 * is never colour alone.
 */
export function CoverageBar({
  outlets,
  fallbackCount,
  size = "sm",
  width,
  draw = false,
  className = "",
}: {
  outlets: OutletRef[];
  /** Rows written before outlets were served: draw the count as one national segment. */
  fallbackCount?: number;
  size?: "sm" | "lg";
  width?: number;
  /** Animate the segments in on first paint (once per page, never on re-sort). */
  draw?: boolean;
  className?: string;
}) {
  const counts = outlets.length ? coverageCounts(outlets) : { national: fallbackCount ?? 0, intl: 0, regional: 0, wire: 0 };
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const w = width ?? (size === "lg" ? 120 : 72);
  return (
    <span className={`covbar ${size === "lg" ? "lg" : ""} ${draw ? "draw" : ""} ${className}`} aria-hidden="true">
      {ORIGINS.filter((k) => counts[k] > 0).map((k) => (
        <i key={k} className={`cov-${k}`} style={{ width: Math.max(4, Math.round((w * counts[k]) / total)) }} />
      ))}
    </span>
  );
}

export function CoverageLegend({ outlets, withCounts = true }: { outlets: OutletRef[]; withCounts?: boolean }) {
  const counts = coverageCounts(outlets);
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px]" style={{ color: "var(--ink-2)" }}>
      {ORIGINS.filter((k) => counts[k] > 0).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <i className={`cov-${k} inline-block h-2.5 w-2.5 rounded-[2px]`} />
          {ORIGIN_LABEL[k]}
          {withCounts && <span className="font-mono text-[11px]" style={{ color: "var(--ink-3)" }}>{counts[k]}</span>}
        </span>
      ))}
    </div>
  );
}

/** Outlet marks, distinct mastheads, at most `limit` then "+N". */
export function MonogramStack({ outlets, limit = 3, size = 26 }: { outlets: OutletRef[]; limit?: number; size?: number }) {
  const list = publishers(outlets);
  if (!list.length) return null;
  const shown = list.slice(0, limit);
  const more = list.length - shown.length;
  return (
    <span className="monogram-stack" aria-label={list.map((o) => o.name).join(", ")} role="img">
      {shown.map((o) => (
        <OutletIcon key={o.publisher} publisher={o.publisher} domain={o.domain} code={o.code} name={o.name} size={size} />
      ))}
      {more > 0 && (
        <span className="monogram" style={{ width: size, height: size, fontFamily: "var(--font-mono)", fontWeight: 500 }} aria-hidden>
          +{more}
        </span>
      )}
    </span>
  );
}

export function Monogram({ code, name, size = 26 }: { code: string; name: string; size?: number }) {
  return (
    <span className={`monogram ${clusters(code).length >= 4 ? "n4" : ""}`} style={{ width: size, height: size }} title={name} aria-hidden>
      {code}
    </span>
  );
}

/** The outlet's favicon (its own site, via Google's cache) — an identifier of the source, the way a byline names a paper. */
export function faviconUrl(domain: string, size = 64): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
}

// common/outlets.py also returns *feed* hosts for unlisted publishers.
// Only an explicit publisher/site pair can identify the masthead here.
type Identity = { publisher?: string | null; domain?: string | null; code: string; name: string; size?: number };

export function OutletIcon({ publisher, domain, code, name, size = 26 }: Identity) {
  const site = publisher && Object.hasOwn(publisherDomains, publisher)
    ? publisherDomains[publisher as keyof typeof publisherDomains] : null;
  const initials = code?.trim() || fallbackCode(name);
  if (!site || site !== domain) return <Monogram code={initials} name={name} size={size} />;
  return <SiteIcon key={site} domain={site} code={initials} name={name} size={size} />;
}

function SiteIcon({ domain, code, name, size }: Required<Omit<Identity, "publisher" | "domain">> & { domain: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (ref.current?.complete && !ref.current.naturalWidth) setFailed(true);
  }, []);
  if (failed) return <Monogram code={code} name={name} size={size} />;
  return (
    <span className="monogram outlet-mark" style={{ width: size, height: size }} title={name} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={faviconUrl(domain)} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}
