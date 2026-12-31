"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { arrivedByTraversal, withModifier } from "@/lib/nav";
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
const SECTION_JUMP = "prism-section-jump";
const editing = () => document.activeElement?.closest("input, textarea, select, [contenteditable]");
const INPUT = ["keydown", "pointerdown", "touchstart", "wheel"];

function stopOnInput(stop: (event: Event) => void, signal: AbortSignal, arrivingHash?: string) {
  // A fragment push can deliver its matching hashchange after popstate,
  // on either side of the first layout frame.
  const interrupt = (event: Event) => {
    if (event.type !== "hashchange" || location.hash !== arrivingHash) stop(event);
  };
  for (const type of [...INPUT, "hashchange", "popstate", "pagehide", "prism-session", "storage"]) {
    window.addEventListener(type, interrupt, { signal, passive: true, capture: true });
  }
}

function reduced(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll a section's head under the chrome; its scroll-margin does the offset. */
export function jumpTo(id: string, heading = false, entry?: "instant" | "ask"): void {
  const target = document.getElementById(id);
  if (!target) return;
  const focus = heading ? target.querySelector<HTMLElement>("h2, summary") ?? target : target;
  if (focus === target || focus.tagName === "H2") focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  const behavior = entry || reduced() || target.closest(".p-reduce") ? "instant" : "smooth";
  target.dispatchEvent(new CustomEvent(SECTION_JUMP, { bubbles: true, detail: entry ?? behavior }));
  target.scrollIntoView({ behavior, block: "start" });
}

// Native fragment placement can precede verification. Track the original
// request above the keyed reader so an identity change cannot replay it.
export function useSectionEntry(eventId: string) {
  const pending = useRef<((items: NavItem[]) => void) | null>(null);
  const queue = useCallback((intent: "initial" | "link" | "return" | "native", currentVisit?: () => boolean) => {
    const fromAsk = intent === "link" || intent === "return";
    const hash = location.hash;
    const valid = () => location.pathname === `/story/${eventId}` && location.hash === hash &&
      (intent !== "initial" || !arrivedByTraversal()) && !history.state?.prismRecordRow &&
      (!currentVisit || (currentVisit() && !editing()));
    if (!hash || hash === "#ask" || !valid()) return;

    const controller = new AbortController();
    let frame = 0;
    const stop = () => {
      if (pending.current === accept) pending.current = null;
      controller.abort();
      cancelAnimationFrame(frame);
    };
    stopOnInput(stop, controller.signal, fromAsk ? hash : undefined);
    const accept = (items: NavItem[]) => {
      pending.current = null;
      const item = items.find(item => "#" + item.id === hash);
      if (!item) return stop();
      // Allow the newly inserted timeline and the reading fonts to lay out.
      const place = () => {
        if (controller.signal.aborted) return;
        frame = requestAnimationFrame(() => {
          stop();
          if (valid()) jumpTo(item.id, intent !== "return", fromAsk ? "ask" : "instant");
        });
      };
      if (document.fonts?.status === "loading") void document.fonts.ready.then(place);
      else place();
    };
    pending.current = accept;
    return stop;
  }, [eventId]);
  useLayoutEffect(() => queue("initial"), [queue]);
  return { pending, queue };
}

// A native fragment push also emits popstate. Only a fresh destination
// owns focus. Traversals may have a saved offset anywhere in the record.
export function useCorrectionLink(
  { pending, queue }: ReturnType<typeof useSectionEntry>, enabled: boolean,
  items: NavItem[] | undefined, currentVisit: () => boolean,
) {
  const verified = useRef(items);
  useLayoutEffect(() => { verified.current = items; });
  useEffect(() => {
    if (!enabled) return;
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    let length = history.length;
    let pushed = false;
    let cancel: (() => void) | undefined;
    const changed = (event: Event & { navigationType?: string }) => {
      pushed = event.navigationType === "push" && !editing();
    };
    const follow = (event: HashChangeEvent) => {
      // A previous hashchange can arrive after a newer push. Only the
      // event for the current URL may consume that push or length change.
      if (event.newURL && event.newURL !== location.href) return;
      const fresh = navigation ? pushed : history.length > length;
      length = history.length;
      pushed = false;
      if (!fresh) return;
      // A link leaving Correction can share its final scroll position.
      // Resolve that edge too, or the previous heading stays selected.
      if (location.hash !== "#history" && !event.oldURL?.endsWith("#history")) return;
      cancel = queue("native", currentVisit);
      if (cancel && verified.current) pending.current?.(verified.current);
    };
    navigation?.addEventListener("currententrychange", changed);
    window.addEventListener("hashchange", follow);
    return () => {
      cancel?.();
      navigation?.removeEventListener("currententrychange", changed);
      window.removeEventListener("hashchange", follow);
    };
  }, [enabled, pending, queue, currentVisit]);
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
    // A correction near the end can move twice as the clip changes height
    // and the dock adds bottom padding. Its heading may not move at all
    // in document coordinates when the last reachable pixel changes.
    const destination = (target: HTMLElement) => {
      const top = target.getBoundingClientRect().top + window.scrollY;
      if (target.id !== "history") return top;
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const end = article.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      return Math.max(0, Math.min(top - margin, end));
    };
    let jump: { target: HTMLElement; top: number; fromAsk: boolean; controller: AbortController } | undefined;
    let scrolling = false;
    const cancel = () => {
      jump?.controller.abort();
      jump = undefined;
    };
    const settle = () => {
      // Ask restores instantly. Its native hash scroll may have no scrollend.
      if (!jump || (scrolling && !jump.fromAsk)) return;
      const { target, top } = jump;
      if (!target.isConnected || !target.contains(document.activeElement) ||
          (jump.fromAsk && location.hash !== "#" + target.id)) return cancel();
      const next = destination(target);
      if (Math.abs(next - top) <= 1) return;
      if (jump.fromAsk || target.id === "history") jump.top = next;
      else cancel();
      target.scrollIntoView({ behavior: "instant", block: "start" });
    };
    const anchor = (event: Event) => {
      cancel();
      const target = event.target;
      const focus = document.activeElement;
      if (!(target instanceof HTMLElement) || !targets.includes(target) || !focus || !target.contains(focus)) return;
      const controller = new AbortController();
      const fromAsk = event instanceof CustomEvent && event.detail === "ask";
      jump = { target, top: destination(target), fromAsk, controller };
      focus.addEventListener("blur", cancel, { signal: controller.signal });
      window.addEventListener("resize", cancel, { signal: controller.signal });
      const smooth = event instanceof CustomEvent && event.detail === "smooth";
      // Instant jumps move focus before the browser delivers scroll.
      if (!smooth && target.id === "history") setActive(target.id);
      stopOnInput(input => {
        cancel();
        // A native smooth scroll can otherwise continue after a wheel or
        // touch takes over. Stop it at the live offset before default input.
        if (smooth && scrolling && INPUT.includes(input.type)) window.scrollTo({ top: window.scrollY, behavior: "instant" });
      }, controller.signal, fromAsk ? "#" + target.id : undefined);
    };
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
      // Without a trailing Ask section, About can land at the last scroll
      // pixel while the measured article still extends a fraction past it.
      if (fraction === 1 || (range > 0 && box.bottom - window.innerHeight < 1)) {
        current = chosen && chosen.getBoundingClientRect().bottom > 0 ? chosen : targets[targets.length - 1];
      } else if (jump?.target.id === "history" && Math.abs(window.scrollY - jump.top) <= 1) {
        // The dock can extend the page one frame before the observer
        // adjusts the jump. The previous end still belongs to Correction.
        current = jump.target;
      }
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
    // A final native smooth-scroll frame in WebKit can overwrite an
    // adjustment made mid-scroll. ResizeObserver handles stationary jumps.
    const supportsScrollEnd = "onscrollend" in document;
    const onScroll = () => {
      scrolling = supportsScrollEnd;
      schedule();
    };
    const onEnd = () => {
      scrolling = false;
      settle();
    };
    const onFocus = (event: FocusEvent) => {
      const el = event.target;
      if (!(el instanceof HTMLElement)) return;
      // A tap can transfer focus to the link (or main in WebKit) before
      // click. Keep it stationary, but recenter on leaving for More.
      const rail = strip.current?.querySelector("nav");
      if (rail && mast.dataset.folded === "true") {
        const fromRail = event.relatedTarget instanceof Node && rail.contains(event.relatedTarget);
        const follow = rail.contains(el) ? el.matches(":focus-visible") : fromRail && !el.contains(rail);
        if (follow) centerLink(rail);
      }
      const target = targets.find(section => section === el || section.contains(el));
      if (target) {
        chosen = target;
        cancelAnimationFrame(raf);
        read();
      }
    };
    const observer = new ResizeObserver(() => {
      settle();
      schedule();
    });
    article.addEventListener(SECTION_JUMP, anchor);
    observer.observe(article, { box: "border-box" });
    if (hero) observer.observe(hero);
    document.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scrollend", onEnd);
    window.addEventListener("resize", schedule);
    read();
    return () => {
      cancel();
      article.removeEventListener(SECTION_JUMP, anchor);
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scrollend", onEnd);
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
export function SectionMenu({ children, storyLink, onAsk }: {
  children: React.ReactNode;
  storyLink: React.ReactNode;
  onAsk: () => void;
}) {
  const { root, trigger, open, setOpen, dismiss } = useDisclosure();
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
        {open && <a href="#ask" aria-haspopup="dialog" onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || withModifier(event)) return;
          event.preventDefault();
          // Give Ask a persistent return target before the shortcut unmounts.
          dismiss();
          onAsk();
        }}>Ask</a>}
      </div>
    </div>
  );
}
