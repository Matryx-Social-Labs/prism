"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { Lock, ForwardArrow, ReaderIcon } from "@/components/icons";
import { LENS_READS } from "@/lib/billing";
import type { LensMeta } from "@/lib/lenses";

/** A lens's own hue, as the variables the flip and the dots read. Any lens, known or not. */
export function lensVars(meta: LensMeta): React.CSSProperties {
  const known = ["reader", "markets", "cyber"].includes(meta.slug);
  return {
    ["--lens" as string]: known ? `var(--reader-lens-${meta.slug}-ink)` : meta.color,
    ["--lens-soft" as string]: known ? `var(--reader-lens-${meta.slug}-surface)` : meta.bg,
  };
}

// Display order also drives numeric shortcuts and comparison choices.
// Never add an option that wasn't offered for this record.
export function recordLenses(lenses: LensMeta[]) {
  const rank = (slug: string) => slug === "reader" ? 0 : slug === "markets" ? 1 : slug === "cyber" ? 2 : 3;
  return lenses.map(m => m.slug === "cyber" ? { ...m, short: "Cybersecurity" } : m)
    .sort((a, b) => rank(a.slug) - rank(b.slug));
}

// Scroll only this strip. Centering an obscured tab keeps the full focus
// outline visible even when WebKit rounds the scroll offset to a pixel.
function revealTab(strip: HTMLElement, tab: HTMLElement) {
  const box = strip.getBoundingClientRect();
  const item = tab.getBoundingClientRect();
  if (item.left < box.left || item.right > box.right) {
    strip.scrollLeft += item.left - box.left + (item.width - box.width) / 2;
  }
}

/** Visible choices use manual activation. Only the server can mark a reading locked. */
export function LensSwitch({
  lenses,
  value,
  busy,
  isLocked,
  onPick,
}: {
  lenses: LensMeta[];
  value: string;
  busy?: string;
  isLocked: (slug: string) => boolean;
  onPick: (slug: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = list.current!;
    const selected = root.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!selected) return;
    const position = () => {
      root.style.setProperty("--tab-x", `${selected.offsetLeft}px`);
      root.style.setProperty("--tab-y", `${selected.offsetTop}px`);
      root.style.setProperty("--tab-width", `${selected.offsetWidth}px`);
      root.style.setProperty("--tab-height", `${selected.offsetHeight}px`);
      const focused = root.querySelector<HTMLElement>("button:focus");
      revealTab(root, focused ?? selected);
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(root);
    for (const child of root.children) observer.observe(child);
    return () => observer.disconnect();
  }, [value, lenses.length]);

  return (
    <div ref={list} className="p-seg" role="tablist" aria-label="Reading" onKeyDown={event => {
      // Arrow keys move focus only. Opening a metered reading takes Enter or Space.
      const tabs = Array.from(event.currentTarget.querySelectorAll("button"));
      const i = tabs.indexOf(event.target as HTMLButtonElement);
      const step = event.currentTarget.matches(":dir(rtl)") ? -1 : 1;
      const next = event.key === "ArrowRight" ? i + step : event.key === "ArrowLeft" ? i - step :
        event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
      if (next === null) return;
      event.preventDefault();
      const tab = tabs[(next + tabs.length) % tabs.length];
      tab.focus({ preventScroll: true });
      revealTab(event.currentTarget, tab);
    }}>
      {lenses.map((m, i) => {
        const on = m.slug === value;
        const locked = isLocked(m.slug);
        const icon = m.slug === "reader" ? "general" : m.slug === "cyber" ? "cybersecurity" : m.slug === "markets" ? "markets" : null;
        return (
          <button
            key={m.slug}
            type="button"
            role="tab"
            aria-selected={on}
            aria-busy={busy === m.slug}
            tabIndex={on ? 0 : -1}
            aria-controls="record-reading"
            onClick={() => onPick(m.slug)}
            aria-label={locked ? `${m.short} reading, free readings spent` : undefined}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
          >
            {icon && <ReaderIcon name={icon} size={18} />}
            {m.short}
            {locked && <Lock size={12} />}
          </button>
        );
      })}
    </div>
  );
}

/** Keep any readable line in place. When the switch lands beyond the
 * fold, reveal just the nearest line outside the fixed controls. */
export function revealReading(article: HTMLElement) {
  const leaf = article.querySelector<HTMLElement>("#record-reading .brief-leaf");
  if (!leaf) return;
  const view = window.visualViewport;
  const offset = view?.offsetTop ?? 0;
  const top = Math.max(offset, article.querySelector(".record-mast")?.getBoundingClientRect().bottom ?? 0);
  let bottom = offset + (view?.height ?? window.innerHeight);
  const column = leaf.getBoundingClientRect();
  for (const bar of document.querySelectorAll(".ask-inline, .audio-dock")) {
    const box = bar.getBoundingClientRect();
    if (box.width && box.right > column.left && box.left < column.right && box.bottom > top) {
      bottom = Math.min(bottom, box.top);
    }
  }
  let delta = Infinity;
  for (const paragraph of leaf.querySelectorAll("p, li")) {
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    if (!range.getClientRects) return;
    for (const line of range.getClientRects()) {
      if (!line.width || !line.height) continue;
      if (line.top >= top && line.bottom <= bottom) return;
      const distance = line.top < top ? Math.floor(line.top - top) : Math.ceil(line.bottom - bottom);
      if (Math.abs(distance) < Math.abs(delta)) delta = distance;
    }
  }
  if (Number.isFinite(delta)) {
    const reduced = article.closest(".p-reduce") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: delta, behavior: reduced ? "instant" : "smooth" });
  }
}

export function LensBrief({
  meta,
  flip,
  paired,
  children,
}: {
  meta: LensMeta;
  flip: boolean;
  paired: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={`${meta.short} reading`}
      className={`p-flip relative grid gap-3 ${flip ? "is-flipping" : ""}`}
      style={lensVars(meta)}
    >
      <span className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden><span className="p-flip__scan" /></span>
      {paired && <h3 className="reader-meta" style={{ color: "var(--lens)" }}>{meta.short} reading</h3>}
      {children}
    </section>
  );
}

/** Writing: counted skeleton lines while the reading is generated. */
export function LensWriting({ meta }: { meta: LensMeta }) {
  return (
    <div className="grid gap-2" aria-label="Generating reading">
      <span className="p-count">Writing the {meta.short} reading of this story…</span>
      <span className="p-skel h-3.5 w-[92%]" />
      <span className="p-skel h-3.5 w-[80%]" />
      <span className="p-skel h-3.5 w-[86%]" />
    </div>
  );
}

/** Locked: out of the reads open without an account. What the lens reads,
 *  blurred placeholder lines, what an account gives, and Plus — whose page
 *  brings the reader back to `back`, the story they were on. */
export function LensLocked({ meta, used, back, onSignIn }: { meta: LensMeta; used: number | null; back: string; onSignIn: () => void }) {
  return (
    <div className="grid gap-3">
      <div aria-hidden className="grid select-none gap-2 opacity-55 blur-[4px]">
        {["90%", "76%", "84%"].map((w) => <span key={w} className="block h-3 rounded-[2px]" style={{ width: w, background: "var(--lens)", opacity: 0.25 }} />)}
      </div>
      <p className="text-[15px] font-semibold leading-[1.4]">{LENS_READS.free} closer readings a day with a free account</p>
      <p className="-mt-2 text-[14.5px] leading-[1.55]" style={{ color: "var(--ink-2)" }}>
        {used != null && `You have read ${used} without one. `}
        Read this story in the <span className="font-semibold" style={{ color: "var(--lens)" }}>{meta.short} reading</span>: {meta.plain ?? meta.tagline}.
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={onSignIn} className="p-btn p-btn--primary p-btn--sm">Sign in to keep reading</button>
        <Link href={`/plus?from=lens-signin&next=${encodeURIComponent(back)}`} className="text-[14px] font-semibold" style={{ color: "var(--accent)" }}>Every reading with Plus <ForwardArrow /></Link>
      </div>
    </div>
  );
}

/** Used: a free account's readings for the day are spent — a different wall
 *  from not signed in, and the one Plus answers: in place, over the story
 *  (the upgrade sheet), never a trip away from the lens they wanted. */
export function LensUsed({ used, limit, onPlus, onReader }: { used: number | null; limit: number | null; onPlus: () => void; onReader: () => void }) {
  const cap = limit ?? LENS_READS.free;
  return (
    <div className="grid gap-2.5">
      <p className="text-[15px] font-semibold leading-[1.4]">You have read {used ?? cap} of {cap} free closer readings today</p>
      <p className="text-[14.5px] leading-[1.55]" style={{ color: "var(--ink-2)" }}>
        Plus opens every reading on every story. The reader view of this story stays open, with its reports and quotes.
      </p>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={onPlus} className="p-btn p-btn--primary p-btn--sm">Get Plus</button>
        <button type="button" onClick={onReader} className="p-btn p-btn--secondary p-btn--sm">Back to the reader view</button>
      </div>
    </div>
  );
}
