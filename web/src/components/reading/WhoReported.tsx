"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { OutletIcon } from "@/components/Coverage";
import { Sheet } from "@/components/story/Sheet";
import type { StoryCounts, StoryOutlet } from "@/lib/api";
import { ORIGINS, ORIGIN_LABEL, coverageCounts } from "@/lib/coverage";
import { LANG_NATIVE, langName } from "@/lib/languages";
import { FIGURE_BOX, Figure, counted, plural } from "./figures";

/**
 * The outlets and languages figures of "Where it stands", and the panel both
 * open: who reported the story, split by kind of outlet and grouped by
 * language. A bottom sheet on the phone, a drawer at lg. The sheet is portalled
 * to <body>, since these figures are list items. Escape, the scrim and Close
 * shut it; focus starts on Close, stays inside, and returns to the figure.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Figures = Pick<StoryCounts, "outlets" | "languages">;
type Group = { lang: string; outlets: StoryOutlet[] };

/** Outlets by language (null is English): most outlets first, ties by name; inside, most reports first. */
function byLanguage(outlets: StoryOutlet[]): Group[] {
  const groups = new Map<string, StoryOutlet[]>();
  for (const o of outlets) {
    const lang = o.outlet.language ?? "en";
    groups.set(lang, [...(groups.get(lang) ?? []), o]);
  }
  const byReports = (a: StoryOutlet, b: StoryOutlet) => b.reports - a.reports || a.outlet.name.localeCompare(b.outlet.name);
  return [...groups]
    .map(([lang, list]) => ({ lang, outlets: [...list].sort(byReports) }))
    .sort((a, b) => b.outlets.length - a.outlets.length || langName(a.lang).localeCompare(langName(b.lang)));
}

/** The language in its own script where the registry has it; English and the rest by name. */
const ownName = (lang: string) => (lang !== "en" && LANG_NATIVE[lang]) || langName(lang);

function splitLine(outlets: StoryOutlet[]): string {
  const c = coverageCounts(outlets.map((o) => o.outlet));
  return ORIGINS.filter((k) => c[k] > 0).map((k) => `${ORIGIN_LABEL[k]} ${c[k]}`).join(" · ");
}

function Panel({ outlets, counts }: { outlets: StoryOutlet[]; counts: Figures }) {
  const summary = [counted(counts.outlets) && plural(counts.outlets, "outlet", "outlets"), counted(counts.languages) && plural(counts.languages, "language", "languages")].filter(Boolean).join(" · ");
  return (
    <div tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
      {summary && <p className="p-count">{summary}</p>}
      <p className="mt-1" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>{splitLine(outlets)}</p>
      {byLanguage(outlets).map((g) => (
        <section key={g.lang} className="mt-5">
          <h3 className="flex items-baseline justify-between gap-2 border-b pb-1.5" style={{ font: "var(--t-label)", borderColor: "var(--line)" }}>
            <span lang={g.lang}>{ownName(g.lang)}</span>
            <span className="p-count">{plural(g.outlets.length, "outlet", "outlets")}</span>
          </h3>
          <ul>
            {g.outlets.map(({ outlet, reports }) => (
              <li key={outlet.slug} className="flex items-center gap-2.5 border-b py-2" style={{ borderColor: "var(--line)" }}>
                <OutletIcon domain={outlet.domain} code={outlet.code} name={outlet.name} size={24} />
                <span className="min-w-0 flex-1" style={{ font: "var(--t-ui)" }}>{outlet.name}</span>
                <span className="p-count">{plural(reports, "report", "reports")}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Tab and Shift-Tab wrap inside the open dialog. */
function trapTab(e: KeyboardEvent, box: HTMLElement | null | undefined) {
  const all = box ? [...box.querySelectorAll<HTMLElement>(FOCUSABLE)] : [];
  if (!all.length) return;
  const first = all[0], last = all[all.length - 1];
  const edge = e.shiftKey ? first : last;
  if (document.activeElement === edge || !box?.contains(document.activeElement)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

export function WhoReported({ outlets, counts }: { outlets: StoryOutlet[]; counts: Figures }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab") trapTab(e, closeRef.current?.closest<HTMLElement>('[role="dialog"]'));
    };
    document.addEventListener("keydown", onKey);
    const from = opener.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      from?.focus({ preventScroll: true });
    };
  }, [open]);

  const figure = (n: number, one: string, many: string) =>
    counted(n) ? (
      <li>
        <button type="button" aria-haspopup="dialog" className={FIGURE_BOX} onClick={(e) => { opener.current = e.currentTarget; setOpen(true); }}>
          <Figure n={n} one={one} many={many} />
        </button>
      </li>
    ) : (
      <li className={FIGURE_BOX}><Figure n={null} one={one} many={many} /></li>
    );

  return (
    <>
      {figure(counts.outlets, "outlet", "outlets")}
      {figure(counts.languages, "language", "languages")}
      {open && createPortal(
        <Sheet variant="drawer" labelledBy="who-reported-title" onClose={() => setOpen(false)} closeRef={closeRef}
          title={<h2 id="who-reported-title" style={{ font: "var(--t-title)" }}>Who reported it</h2>}>
          <Panel outlets={outlets} counts={counts} />
        </Sheet>,
        document.body,
      )}
    </>
  );
}
