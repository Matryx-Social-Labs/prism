"use client";

import { useEffect, useRef, useState } from "react";
import { HeaderNav } from "@/components/HeaderNav";
import { IconButton } from "@/components/reader/Actions";
import { useDisclosure } from "@/components/reader/useDisclosure";

export interface NavItem {
  id: string;
  label: string;
  count?: number;
  onActivate?: () => void;
}

/** Where a section's head lands under the sticky chrome when jumped to. */
const SPY_LINE = 160;

function reduced(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll a section's head under the chrome; its scroll-margin does the offset. */
export function jumpTo(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
}

/** The last section whose head has passed the spy line. */
function useScrollSpy(ids: string[]): string {
  const [active, setActive] = useState(ids[0] ?? "");
  const key = ids.join(" ");
  useEffect(() => {
    let raf = 0;
    let chosen = "";
    const read = () => {
      let cur = ids[0] ?? "";
      let nearest = -Infinity;
      for (const id of ids) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        // In the two-column overview a deliberate jump breaks a tie.
        if (top != null && top < SPY_LINE && (top > nearest || (top === nearest && id === chosen))) {
          nearest = top;
          cur = id;
        }
      }
      // At the foot of the page the last sections can never reach the line.
      const h = document.documentElement;
      if (ids.length && window.innerHeight + window.scrollY >= h.scrollHeight - 4 && h.scrollHeight > window.innerHeight) cur = ids[ids.length - 1];
      setActive(cur);
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(read); };
    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement) || !ids.includes(event.target.id)) return;
      chosen = event.target.id;
      read();
    };
    document.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    read();
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

/** The 2px ink hairline across the top of the viewport: how far down the record you are. */
export function ReadProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      const h = document.documentElement;
      const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(read); };
    window.addEventListener("scroll", onScroll, { passive: true });
    read();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, []);
  return <div ref={bar} className="sc-progress" aria-hidden="true" style={{ width: "100%", transform: "scaleX(0)" }} />;
}

/** One contents menu in the record bar, including at phone widths. */
export function SectionMenu({ items }: { items: NavItem[] }) {
  const active = useScrollSpy(items.filter(n => !n.onActivate).map((n) => n.id));
  const { root, trigger, open, setOpen } = useDisclosure();
  const searchRequested = useRef(false);
  // The normal desktop search lives in this disclosure on the record.
  // Once open, HeaderNav handles the shortcut itself.
  useEffect(() => {
    if (open) {
      if (searchRequested.current) root.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
      searchRequested.current = false;
      return;
    }
    function search(event: KeyboardEvent) {
      if (event.defaultPrevented || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest('input, textarea, select, dialog, [role="dialog"]'))) return;
      event.preventDefault();
      searchRequested.current = true;
      setOpen(true);
    }
    document.addEventListener("keydown", search);
    return () => document.removeEventListener("keydown", search);
  }, [open, root, setOpen]);

  return (
    // WebKit can focus a button's nearest focusable ancestor on press.
    // Keep the trigger and every panel control inside until click.
    <div ref={root} className="record-menu" tabIndex={-1}>
      <IconButton ref={trigger} icon="more" label="Sections and navigation" aria-expanded={open}
        aria-controls="record-sections" onClick={() => setOpen(!open)} />
      <div id="record-sections" hidden={!open}>
        {open && <div className="record-site"><HeaderNav /></div>}
        <aside aria-label="On this story">
          <nav aria-label="Sections">
            {items.map(({ id, label, count, onActivate }) => (
              <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                  event.preventDefault();
                  setOpen(false);
                  if (onActivate) onActivate();
                  else jumpTo(id);
                }}>
                {label}
                {count != null && <span>{count}</span>}
              </a>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}
