"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef } from "react";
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
      root.style.setProperty("--tab-fill", selected.style.getPropertyValue("--lens-soft"));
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
      const next = event.key === "ArrowRight" ? i + 1 : event.key === "ArrowLeft" ? i - 1 :
        event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
      if (next === null) return;
      event.preventDefault();
      tabs[(next + tabs.length) % tabs.length].focus();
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
            className="min-w-0"
            style={{ ...lensVars(m), color: on ? "var(--ink)" : "var(--ink-2)" }}
          >
            {icon && <ReaderIcon name={icon} size={18} />}
            {m.short}
            {locked && <Lock size={12} />}
            {i < 9 && <kbd className="p-kbd ml-0.5 hidden lg:inline" aria-hidden>{i + 1}</kbd>}
          </button>
        );
      })}
    </div>
  );
}

/** Keep the tallest observed reading at this width. Only the live, authorized
 * content is measured. No extra copies of the readings or their actions. */
export function ReadingArea({ label, paired, children }: {
  label: string; paired: boolean; children: React.ReactNode;
}) {
  const area = useRef<HTMLDivElement>(null);
  const heights = useRef([{ width: 0, height: 0 }, { width: 0, height: 0 }]);
  useLayoutEffect(() => {
    const root = area.current!;
    const content = root.firstElementChild as HTMLElement;
    const size = heights.current[paired ? 1 : 0];
    const reserve = () => {
      if (size.width !== content.offsetWidth) {
        size.width = content.offsetWidth;
        size.height = 0;
      }
      size.height = Math.max(size.height, content.offsetHeight);
      root.style.minHeight = `${size.height}px`;
    };
    reserve();
    const observer = new ResizeObserver(reserve);
    observer.observe(content);
    return () => observer.disconnect();
  }, [paired]);

  return (
    <div ref={area} id="record-reading" role="tabpanel" aria-label={label}>
      <div className={paired ? "reading-pair" : undefined}>{children}</div>
    </div>
  );
}

export function LensBrief({
  meta,
  flip,
  paired,
  intro,
  children,
}: {
  meta: LensMeta;
  flip: boolean;
  paired: boolean;
  intro: string;
  children: React.ReactNode;
}) {
  const title = useId();
  const pro = meta.slug !== "reader";
  return (
    <section
      aria-labelledby={title}
      className={`p-flip relative grid gap-3 pb-[18px] pt-3.5 ${flip ? "is-flipping" : ""}`}
      style={{
        ...lensVars(meta),
        borderTop: `3px solid ${pro ? "var(--lens)" : "var(--ink)"}`,
        background: pro ? "color-mix(in srgb, var(--lens-soft) 55%, var(--surface))" : "var(--surface)",
        borderRadius: "0 0 var(--r-lg) var(--r-lg)",
        color: "var(--ink)",
      }}
    >
      <span className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden><span className="p-flip__scan" /></span>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {pro && <i aria-hidden className="inline-block h-2 w-2 self-center rounded-full" style={{ background: "var(--lens)" }} />}
        <h2 id={title} className="text-[13px] font-semibold leading-none" style={{ color: pro ? "var(--lens)" : "var(--ink)" }}>
          {pro || paired ? `${meta.short} reading` : "Summary"}
        </h2>
        <p className="min-w-0 text-[13px] leading-[1.35] sm:ml-auto sm:text-right" style={{ color: "var(--ink-3)" }}>{intro}</p>
      </div>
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
