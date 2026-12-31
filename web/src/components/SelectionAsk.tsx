"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAsk } from "@/components/AskContext";
import { reportUrl } from "@/lib/images";
import type { SourceRef } from "@/lib/api";
import { Speech } from "@/components/icons";

const MIN_CHARS = 8;
const MAX_CHARS = 240;

function capture(inReading: boolean, sources?: SourceRef[]) {
  const selection = document.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const node = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
  const sheet = node?.closest<HTMLDialogElement>("dialog[open]");
  const scope = node?.closest(inReading ? "dialog[open] .brief-prose" :
    sheet ? ".p-row__title" : ".p-row__title, [data-askable]");
  if (!scope?.contains(selection.focusNode)) return null;
  let outlet: string | undefined;
  if (scope.matches(".p-row__title")) {
    // The printed [n] is the original API position even in Latest order.
    // Identical titles and duplicate editions must never pick the first match.
    const row = scope.closest(".record-originals .p-row, .record-languages .p-row");
    const number = row?.querySelector("span.p-count")?.textContent?.match(/^\[(\d+)\]$/);
    const report = number && sources?.[Number(number[1]) - 1];
    if (!report?.article_id || !report.title?.trim() || report.title.trim() !== scope.textContent?.trim() ||
      row?.getAttribute("href") !== (reportUrl(report.url) ? report.url : null)) return null;
    outlet = report.source_name?.trim();
  }
  const text = selection.toString().replace(/\s+/g, " ").trim();
  if (text.length < MIN_CHARS) return null;
  const excerpt = Array.from(text).slice(0, MAX_CHARS).join("");
  return { selection, sheet, text: `About this line${outlet ? " from " + outlet : ""}: “${excerpt}” — ` };
}

// Select a line of the brief or a quote and a small "Ask about this" chip
// appears over the selection; it opens Ask with the line quoted into the
// question, so "is this number confirmed elsewhere?" needs no retyping. Only
// text inside the same brief, quote section or report counts. Chrome is not a
// question. Fixed to the viewport, so it follows the selection on scroll.
export function SelectionAsk({ inReading = false, sources }: { inReading?: boolean; sources?: SourceRef[] }) {
  const action = useRef<HTMLButtonElement>(null);
  const ask = useAsk();
  const [hit, setHit] = useState<{ text: string; x: number; y: number; sheet?: HTMLDialogElement | null } | null>(null);

  useEffect(() => {
    if (!ask) return;
    let raf = 0;
    const read = () => {
      const passage = capture(inReading, sources);
      const r = passage?.selection.getRangeAt(0).getBoundingClientRect();
      const sheet = passage?.sheet;
      const bounds = sheet?.getBoundingClientRect();
      const top = bounds?.top ?? 0;
      if (!passage || !r || r.bottom < top || r.top > window.innerHeight) {
        // Clearing or scrolling past a focused action must not strand
        // keyboard focus on the inert document behind the reading.
        if (action.current === document.activeElement) {
          action.current?.closest("dialog")?.querySelector<HTMLButtonElement>('header button[aria-label="Close"]')?.focus({ preventScroll: true });
        }
        return setHit(null);
      }
      // Stay in the backdrop above the reading or beside a desktop drawer.
      // The first line can sit directly under the heading.
      const side = bounds && bounds.left >= 200 && sheet?.hasAttribute("data-resizable");
      const y = side ? r.top : sheet ? top - 52 : r.top > 110 ? r.top - 52 : r.bottom + 8;
      setHit({ text: passage.text, sheet, x: side ? bounds.left / 2 : sheet ? window.innerWidth / 2 : r.left + r.width / 2,
        y: Math.max(4, Math.min(y, window.innerHeight - 48)) });
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(read); };
    // Selection can start during the sheet entrance transform.
    const settled = (e: AnimationEvent) => { if (e.target instanceof HTMLDialogElement) schedule(); };
    document.addEventListener("animationend", settled);
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("animationend", settled);
      document.removeEventListener("selectionchange", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [ask, inReading, sources]);

  const visible = !!ask && !!hit;

  // In WebKit, moving focus from the selected prose to a button clears
  // the native selection. Restore just that range during deliberate Tab
  // navigation. Subsequent selection changes remain the source of truth.
  useEffect(() => {
    if (!visible || !action.current) return;
    const button = action.current;
    const dialog = button.closest<HTMLDialogElement>("dialog[open]");
    if (!dialog) return;
    const transfer = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const passage = capture(inReading, sources);
      if (!passage || !dialog.contains(passage.selection.anchorNode)) return;
      const { selection } = passage;
      if (document.activeElement === button) {
        // The next Tab belongs to the sheet's normal focus order.
        selection.removeAllRanges();
        return;
      }
      event.preventDefault();
      const range = selection.getRangeAt(0).cloneRange();
      button.focus({ preventScroll: true });
      if (selection.isCollapsed && range.commonAncestorContainer.isConnected) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
    };
    document.addEventListener("keydown", transfer, true);
    return () => document.removeEventListener("keydown", transfer, true);
  }, [inReading, visible, hit?.sheet, sources]);

  if (!visible) return null;
  const left = Math.min(Math.max(hit.x, 90), window.innerWidth - 90);
  const button = (
    <button
      ref={action}
      type="button"
      // mousedown would collapse the selection before click fires.
      onMouseDown={(e) => e.preventDefault()}
      onClick={event => {
        // A keyboard activation can precede the next selectionchange frame.
        const text = event.detail === 0 ? capture(inReading, sources)?.text : hit.text;
        if (text) ask({ prefill: text, via: "selection" });
        setHit(null);
        document.getSelection()?.removeAllRanges();
      }}
      className="fixed z-[44] inline-flex min-h-[44px] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--focus-ring)] -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"
      style={{ whiteSpace: "nowrap", left, top: hit.y, background: "var(--ink)", color: "var(--bg)", boxShadow: "var(--shadow-2)" }}
    >
      <Speech /> Ask about this
    </button>
  );
  // Report inspection can be in a native modal. Keep its action in the
  // same top layer and Tab order, just like the full reading.
  return hit.sheet && !inReading ? createPortal(button, hit.sheet) : button;
}
