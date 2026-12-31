"use client";

import { useEffect, useRef, useState } from "react";
import { useAsk } from "@/components/AskContext";
import { Speech } from "@/components/icons";

const MIN_CHARS = 8;
const MAX_CHARS = 240;

function capture(inReading: boolean) {
  const selection = document.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const node = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
  const scope = node?.closest(inReading ? "dialog[open] .brief-prose" : "[data-askable], #sources .p-row");
  if (!scope?.contains(selection.focusNode)) return null;
  const text = selection.toString().replace(/\s+/g, " ").trim();
  if (text.length < MIN_CHARS) return null;
  return { selection, text: Array.from(text).slice(0, MAX_CHARS).join("") };
}

// Select a line of the brief or a quote and a small "Ask about this" chip
// appears over the selection; it opens Ask with the line quoted into the
// question, so "is this number confirmed elsewhere?" needs no retyping. Only
// text inside the same brief, quote section or report counts. Chrome is not a
// question. Fixed to the viewport, so it follows the selection on scroll.
export function SelectionAsk({ inReading = false }: { inReading?: boolean }) {
  const action = useRef<HTMLButtonElement>(null);
  const ask = useAsk();
  const [hit, setHit] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!ask) return;
    let raf = 0;
    const read = () => {
      const passage = capture(inReading);
      const r = passage?.selection.getRangeAt(0).getBoundingClientRect();
      if (!passage || !r || r.top < 0 || r.top > window.innerHeight) {
        // Clearing or scrolling past a focused action must not strand
        // keyboard focus on the inert document behind the reading.
        if (inReading && action.current === document.activeElement) {
          action.current?.closest("dialog")?.querySelector<HTMLButtonElement>("header button")?.focus({ preventScroll: true });
        }
        return setHit(null);
      }
      setHit({ text: passage.text, x: r.left + r.width / 2, y: r.top });
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(read); };
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("selectionchange", schedule); window.removeEventListener("scroll", schedule, true); };
  }, [ask, inReading]);

  const visible = !!ask && !!hit;

  // In WebKit, moving focus from the selected prose to a button clears
  // the native selection. Restore just that range during deliberate Tab
  // navigation. Subsequent selection changes remain the source of truth.
  useEffect(() => {
    if (!inReading || !visible || !action.current) return;
    const button = action.current;
    const dialog = button.closest<HTMLDialogElement>("dialog[open]");
    const transfer = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const passage = capture(true);
      if (!passage || !dialog?.contains(passage.selection.anchorNode)) return;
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
  }, [inReading, visible]);

  if (!visible) return null;
  const left = Math.min(Math.max(hit.x, 90), window.innerWidth - 90);
  const above = hit.y > 110;
  return (
    <button
      ref={action}
      type="button"
      // mousedown would collapse the selection before click fires.
      onMouseDown={(e) => e.preventDefault()}
      onClick={event => {
        // A keyboard activation can precede the next selectionchange frame.
        const text = inReading && event.detail === 0 ? capture(true)?.text : hit.text;
        if (text) ask({ prefill: `About this line: “${text}” — `, via: "selection" });
        setHit(null);
        document.getSelection()?.removeAllRanges();
      }}
      className="fixed z-[44] inline-flex min-h-[44px] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--focus-ring)] -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"
      style={{ whiteSpace: inReading ? "nowrap" : undefined, left, top: above ? hit.y - 52 : Math.max(8, hit.y + 28), background: "var(--ink)", color: "var(--bg)", boxShadow: "var(--shadow-2)" }}
    >
      <Speech /> Ask about this
    </button>
  );
}
