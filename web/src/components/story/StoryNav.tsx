"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { arrivedByTraversal } from "@/lib/nav";
import { HeaderNav } from "@/components/HeaderNav";
import { IconButton } from "@/components/reader/Actions";
import { useDisclosure } from "@/components/reader/useDisclosure";

export interface NavItem {
  id: string;
  label: string;
  count?: number;
}

/** Where a section's head lands under the sticky chrome when jumped to. */
const SPY_LINE = 160;

function reduced(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll a section's head under the chrome; its scroll-margin does the offset. */
export function jumpTo(id: string, heading = false, instant = false): void {
  const target = document.getElementById(id);
  if (!target) return;
  const focus = heading ? target.querySelector<HTMLElement>("h2, summary") ?? target : target;
  if (focus === target || focus.tagName === "H2") focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: instant || reduced() || target.closest(".p-reduce") ? "instant" : "smooth", block: "start" });
}

// Native fragment placement can precede verification. Track the original
// request above the keyed reader so an identity change cannot replay it.
export function useSectionEntry(eventId: string) {
  const pending = useRef<((items: NavItem[]) => void) | null>(null);
  useLayoutEffect(() => {
    const hash = location.hash;
    if (!hash || hash === "#ask" || location.pathname !== `/story/${eventId}` ||
        arrivedByTraversal() || history.state?.prismRecordRow) return;

    const controller = new AbortController();
    let frame = 0;
    const stop = () => {
      pending.current = null;
      controller.abort();
      cancelAnimationFrame(frame);
    };
    for (const type of ["keydown", "pointerdown", "touchstart", "wheel", "hashchange", "popstate", "pagehide", "prism-session", "storage"]) {
      window.addEventListener(type, stop, { signal: controller.signal, passive: true, capture: true });
    }
    pending.current = items => {
      pending.current = null;
      const item = items.find(item => "#" + item.id === hash);
      if (!item) return stop();
      // Allow the newly inserted timeline and the reading fonts to lay out.
      const place = () => {
        if (controller.signal.aborted) return;
        frame = requestAnimationFrame(() => {
          stop();
          if (location.pathname === `/story/${eventId}` && location.hash === hash &&
              !arrivedByTraversal() && !history.state?.prismRecordRow) jumpTo(item.id, true, true);
        });
      };
      if (document.fonts?.status === "loading") void document.fonts.ready.then(place);
      else place();
    };
    return stop;
  }, [eventId]);
  return pending;
}

// Keep a keyboard reader's chosen link visible even when a different
// section becomes current. Never scroll the surrounding document.
function centerLink(rail: HTMLElement) {
  if (rail.matches(":active")) return;
  const focused = document.activeElement;
  const link = focused instanceof HTMLAnchorElement && rail.contains(focused)
    ? focused : rail.querySelector<HTMLElement>("[aria-current]");
  if (!link) return;
  if (rail.scrollWidth > rail.clientWidth) rail.scrollLeft = link.offsetLeft - (rail.clientWidth - link.offsetWidth) / 2;
  if (rail.scrollHeight > rail.clientHeight) rail.scrollTop = link.offsetTop - (rail.clientHeight - link.offsetHeight) / 2;
}

/** One frame measures the article, excluding the site's legal footer.
 * Only a section or fold change needs React to paint again. */
export function useRecordNavigation(items: NavItem[]) {
  const progress = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement>(null);
  const [folded, setFolded] = useState(false);
  const [active, setActive] = useState(items[0]?.id);
  const key = items.map(item => item.id).join(" ");
  useLayoutEffect(() => {
    const bar = progress.current!;
    const mast = bar.parentElement!;
    const article = bar.closest("article")!;
    const hero = article.querySelector("#record-top");
    const targets = key.split(" ").map(id => article.querySelector<HTMLElement>(`#${id}`)).filter(el => el !== null);
    let chosen: HTMLElement | undefined;
    let raf = 0;
    let percent = -1;
    const read = () => {
      raf = 0;
      const box = article.getBoundingClientRect();
      const range = box.height - window.innerHeight;
      const fraction = range > 0 ? Math.max(0, Math.min(1, -box.top / range)) : Number(box.height > 0);
      let inReading = false;
      let current = targets[0];
      let nearest = -Infinity;
      for (const target of targets) {
        const top = target.getBoundingClientRect().top;
        if (target === targets[0]) inReading = top < SPY_LINE;
        if (top < SPY_LINE && (top > nearest || (top === nearest && target === chosen))) {
          nearest = top;
          current = target;
        }
      }
      // At the foot, several destinations can share one scroll position.
      if (fraction === 1) current = chosen && chosen.getBoundingClientRect().bottom > 0 ? chosen : targets[targets.length - 1];
      setActive(current?.id);
      const fold = box.height > 0 && inReading;
      // One landmark changes host between More and the persistent strip.
      // Return focus before React removes a focused link from the old host.
      if (mast.dataset.folded !== String(fold) && strip.current?.contains(document.activeElement)) {
        mast.querySelector<HTMLButtonElement>(".record-menu > button")?.focus({ preventScroll: true });
      }
      setFolded(fold);
      bar.style.transform = `scaleX(${fraction})`;
      const value = Math.round(fraction * 100);
      if (value !== percent) {
        bar.setAttribute("aria-valuenow", String(value));
        percent = value;
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(read); };
    const onFocus = (event: FocusEvent) => {
      const el = event.target;
      if (!(el instanceof HTMLElement)) return;
      // A tap can focus the link between pointerup and click. Moving it
      // then changes the hit target. Only follow keyboard focus here.
      const rail = strip.current?.querySelector("nav");
      if (rail && mast.dataset.folded === "true" && el.matches(":focus-visible") &&
          (rail.contains(el) || (event.relatedTarget instanceof Node && rail.contains(event.relatedTarget)))) {
        centerLink(rail);
      }
      const target = targets.find(section => section === el || section.contains(el));
      if (target) {
        chosen = target;
        cancelAnimationFrame(raf);
        read();
      }
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(article);
    if (hero) observer.observe(hero);
    document.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    read();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key]);

  useLayoutEffect(() => {
    const rail = strip.current?.querySelector("nav");
    if (!folded || !rail) return;
    const center = () => centerLink(rail);
    const observer = new ResizeObserver(center);
    observer.observe(rail);
    // Text zoom can resize the labels without resizing the rail.
    for (const link of rail.children) observer.observe(link);
    return () => observer.disconnect();
  }, [folded, key]);
  useLayoutEffect(() => {
    if (!folded) return;
    const rail = strip.current?.querySelector("nav");
    if (rail && !rail.contains(document.activeElement)) centerLink(rail);
  }, [active, folded, key]);
  const sections = (
    <aside ref={strip} aria-label="On this story">
      <nav aria-label="Sections">
        {items.map(({ id, label, count }) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              jumpTo(id, true);
            }}>
            {label}
            {count != null && <span>{count}</span>}
          </a>
        ))}
      </nav>
    </aside>
  );
  return { folded, progress, sections };
}

/** The same section links move out of More once the hero scrolls away. */
export function SectionMenu({ children, storyLink }: { children: React.ReactNode; storyLink: React.ReactNode }) {
  const { root, trigger, open, setOpen } = useDisclosure();
  const searchRequested = useRef(false);
  const focused = useRef<HTMLElement | null>(null);
  const hasStory = !!storyLink;
  useLayoutEffect(() => {
    // A failed membership check can retract the pending grouping link.
    if (open && !hasStory && focused.current && !focused.current.isConnected && document.activeElement === document.body) {
      trigger.current?.focus({ preventScroll: true });
    }
  }, [open, hasStory, trigger]);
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
      <div id="record-sections" hidden={!open} onFocus={event => { focused.current = event.target; }}>
        {open && <div className="record-site"><HeaderNav /></div>}
        {storyLink}
        {children}
      </div>
    </div>
  );
}
