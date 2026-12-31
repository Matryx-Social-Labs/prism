"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";

// Restore window scroll on return-navigation to a list page. Save while the reader
// scrolls (guarded against the spurious 0 the router writes when they tap into a
// detail page), then restore once `ready` — the list's data is present. Restore
// only when this page was reached by back/forward (lib/nav arrivedByTraversal): a link,
// a typed URL or a reload starts at the top. Restoring on every mount landed a
// reader who tapped "Today" mid-page (CLS 0.587 against 0.017).
//
// Restoring is not a single scrollTo: images and lazy content land after the first
// paint and grow the document, so an early scrollTo clamps short and the reader
// ends up near, but not at, where they left. So we re-assert on every document
// resize until the position sticks — and bail out the instant the reader acts, so
// we never fight their input.
const SETTLE_MS = 3000; // hard stop: nothing should still be growing after this
const STOP_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
// Storage throws instead of returning null when it's blocked — in-app webviews
// (the WhatsApp/Instagram browsers this app is shared into) do exactly that.
// A throw inside an effect unwinds React and blanks the route, so never let one out.
function readY(key: string): number {
  try {
    const y = Number(sessionStorage.getItem(key) || 0);
    // A corrupt value yields NaN, which slips past a `y <= 0` guard and then
    // holds the restore open — suppressing every save — for the full settle.
    return Number.isFinite(y) ? y : 0;
  } catch {
    return 0;
  }
}
function clearY(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* storage blocked */
  }
}
function writeY(key: string, y: number) {
  try {
    sessionStorage.setItem(key, String(y));
  } catch {
    /* storage blocked — scroll restore is a nicety, not worth a crash */
  }
}

type Place = {
  key: string;
  y: number;
  href?: string;
  occurrence?: number;
  todayTarget?: string;
  top?: number;
  inner?: number;
  movement?: string;
};

// A traversal can interrupt the idle save. By popstate, history.state
// already belongs to the destination. Keep the last frame under the token
// written to the departing entry, even when session storage is unavailable.
// Bound abandoned entries (e.g. a Forward branch discarded by a new link).
const moving = new Map<string, Place>();

function entryPlace(key: string): Place {
  const saved: Place | undefined = history.state?.prismPlace;
  if (saved?.key !== key) return { key, y: readY(key) };
  if (!saved.movement) return saved;
  const latest = moving.get(saved.movement);
  if (!latest || latest.key !== key) return saved;
  // This is the original entry again. Finish the interrupted write here.
  rememberEntry({ prismPlace: latest });
  moving.delete(saved.movement);
  return latest;
}

// The clicked row's offset is relative to its own scrollport. On return,
// insertions above it move that scrollport, not the surrounding page.
function matchingLinks(root: HTMLElement | null, path: string) {
  return Array.from(root?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []).filter(link =>
    link.pathname === path && link.origin === location.origin);
}

function snapshot(key: string, pane: HTMLElement | null, row?: HTMLAnchorElement): Place {
  return {
    key, y: window.scrollY, href: row?.pathname, inner: pane?.scrollTop,
    occurrence: row && matchingLinks(pane ?? document.querySelector("main"), row.pathname).indexOf(row),
    top: row && row.getBoundingClientRect().top - (pane?.getBoundingClientRect().top ?? 0),
  };
}

/** Record the rendered control, including a Details sheet's persistent opener. */
export function todayRowPlace(key: string, row: HTMLAnchorElement): Place {
  const place = snapshot(key, null, row);
  const origin = row.closest<HTMLElement>("[data-today-origin]")?.dataset.todayOrigin;
  place.todayTarget = origin || row.id || "record";
  if (origin) {
    const top = document.getElementById(origin)?.dataset.returnTop;
    if (top && Number.isFinite(Number(top))) place.top = Number(top);
  }
  return place;
}

/** For a bounded timeline pass a ref to its scrolling element. Signal ready
 *  once the selected list is populated, using a distinct key for each list. */
export function useScrollRestore(key: string, ready: boolean, paneRef?: RefObject<HTMLElement | null>, pendingInput?: RefObject<boolean>) {
  const restored = useRef(false);
  const restoring = useRef(false);
  const [resume, setResume] = useState(0);
  useLayoutEffect(() => {
    if (pendingInput) pendingInput.current = false;
  }, [pendingInput, resume]);

  useLayoutEffect(() => {
    if (!pendingInput || ready || !arrivedByTraversal()) return;
    const interrupt = () => { pendingInput.current = true; };
    const focus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.closest(".today-front") || !target.matches("a, button, input, summary")) return;
      const saved: Place | undefined = history.state?.prismPlace;
      if (target.id && target.id === saved?.todayTarget) return;
      if (target instanceof HTMLAnchorElement && target.pathname === saved?.href && saved?.todayTarget === "record") return;
      interrupt();
    };
    for (const name of STOP_EVENTS) window.addEventListener(name, interrupt, { capture: true, passive: true });
    document.addEventListener("focusin", focus);
    return () => {
      for (const name of STOP_EVENTS) window.removeEventListener(name, interrupt, true);
      document.removeEventListener("focusin", focus);
    };
  }, [key, ready, pendingInput, resume]);

  useEffect(() => {
    // A captured link owns its snapshot until traversal, even while Next is loading.
    const pane = paneRef?.current ?? null;
    const returned = ready && arrivedByTraversal() && history.state?.prismPlace?.key === key;
    // A full document departure (address bar, external link) has no
    // local click to capture. Keep the live pane on its own history entry.
    let tracking = returned || (ready && !!pane);
    const href = location.href;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const stopTracking = () => {
      tracking = false;
      clearTimeout(idle);
    };
    let movement: string | undefined;
    const flush = () => {
      if (!movement || !tracking || history.state?.prismPlace?.movement !== movement) return;
      const latest = moving.get(movement);
      if (latest) rememberEntry({ prismPlace: latest });
      moving.delete(movement);
      movement = undefined;
    };
    const leave = () => {
      if (!returned && pane && tracking && href === location.href) {
        rememberEntry({ prismPlace: snapshot(key, pane) });
      } else flush();
    };
    const moved = () => {
      if (!tracking || restoring.current || !arrivedByTraversal()) return;
      const position: Place = { key, y: window.scrollY, inner: pane?.scrollTop };
      if (!movement) {
        const saved: Place | undefined = history.state?.prismPlace;
        if (saved?.key !== key || (saved.y === position.y && saved.inner === position.inner)) return;
        // Retire the row on the first movement, including Home. Do not
        // rewrite history on each frame (Safari rate limits replaceState).
        movement = crypto.randomUUID();
        rememberEntry({ prismPlace: { ...position, movement } });
        document.querySelector("[data-restored-row]")?.removeAttribute("data-restored-row");
        if (moving.size >= 32) moving.delete(moving.keys().next().value!);
      }
      moving.set(movement, position);
      clearTimeout(idle);
      idle = setTimeout(flush, 200);
    };
    // BFCache thaws the old document without mounting the hook again.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted && history.state?.prismPlace?.key === key) {
        restored.current = false;
        setResume(n => n + 1);
      }
    };
    const capture = (event: MouseEvent) => {
      const link = navigationLink(event);
      if (!link || (!ready && !pendingInput?.current)) return;
      stopTracking();
      if (movement) moving.delete(movement);
      const row = (pane ?? document.querySelector("main"))?.contains(link) &&
        /^\/(story|trending)\/[^/]+$/.test(link.pathname) ? link : undefined;
      // These records save their own entry in React's capture phase, including
      // the click that hydrates a Link before this document listener exists.
      if (row?.closest("[data-today-results]") && row.pathname.startsWith("/story/")) return;
      const place = row?.closest(".today-front") && key.startsWith("feed:")
        ? todayRowPlace(key, row) : snapshot(key, pane, row);
      rememberEntry({ prismPlace: place });
    };
    document.addEventListener("click", capture, true);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("popstate", stopTracking);
    if (tracking) window.addEventListener("pagehide", leave);
    if (returned) {
      window.addEventListener("scroll", moved, { passive: true });
      pane?.addEventListener("scroll", moved, { passive: true });
    }
    return () => {
      stopTracking();
      document.removeEventListener("click", capture, true);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("popstate", stopTracking);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("scroll", moved);
      pane?.removeEventListener("scroll", moved);
    };
  }, [key, ready, paneRef, resume, pendingInput]);

  // Latest `ready`, readable from the effect cleanup (which closes over the OLD
  // value). Refs update during render, before cleanup runs — so this tells the
  // cleanup WHY it fired. See the re-arm note below.
  const readyRef = useRef(ready);
  readyRef.current = ready;

  useEffect(() => {
    let raf = 0;
    let zeroTimer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      clearTimeout(zeroTimer);
      raf = requestAnimationFrame(() => {
        if (restoring.current) return;
        if (window.scrollY > 0) {
          writeY(key, window.scrollY);
          return;
        }
        // Two different zeros reach here: the reader deliberately scrolling back
        // to top, and the router yanking the still-mounted list to top as they
        // tap into a story. Persisting the second would clobber their place;
        // ignoring the first strands them at a stale offset on return. Tell them
        // apart by dwell — the router's zero is followed immediately by unmount,
        // which clears this timer, while a real scroll-to-top stays at 0.
        zeroTimer = setTimeout(() => clearY(key), 200);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      clearTimeout(zeroTimer);
    };
  }, [key]);

  // Next does not remount a client component when only a dynamic segment
  // changes, so /sector/a -> /sector/b keeps these refs. Without re-arming on
  // the key, sector B never restores its own offset (and, inside the settle
  // window, could restore it onto A's still-rendered list).
  const lastKey = useRef(key);
  if (lastKey.current !== key) {
    lastKey.current = key;
    restored.current = false;
  }

  useLayoutEffect(() => {
    if (restored.current || !ready) return;
    restored.current = true;
    if (!arrivedByTraversal()) return;
    if (pendingInput?.current) {
      pendingInput.current = false;
      return;
    }
    const place = entryPlace(key);
    if (!Number.isFinite(place.y) || (place.y <= 0 && !place.href && !place.inner)) return;

    const pane = paneRef?.current ?? null;
    const root = pane ?? document.querySelector("main");
    const todayTarget = key.startsWith("feed:") && typeof place.todayTarget === "string" ? place.todayTarget : null;
    let selected: HTMLElement | undefined;
    let settled = false;
    restoring.current = true;
    const assert = () => {
      if (settled) return;
      let y = place.y;
      let inner = place.inner ?? 0;
      if (root && place.href && place.top !== undefined) {
        const origin = todayTarget && todayTarget !== "record" ? document.getElementById(todayTarget) : null;
        const exact = root.contains(origin) ? origin : null;
        if (!selected?.isConnected || (exact && selected !== exact)) {
          const rows = matchingLinks(root, place.href);
          const next = todayTarget
            ? exact ?? rows[0] ?? root.querySelector<HTMLElement>(".today-front .p-row--lead") ?? root.querySelector<HTMLElement>(".today-front section[tabindex]")
            : rows[place.occurrence ?? 0] ?? rows[0];
          if (next && next !== selected) {
            selected?.removeAttribute("data-restored-row");
            selected = next;
            selected.dataset.restoredRow = "";
            selected.focus({ preventScroll: true });
          }
        }
        if (selected) {
          const delta = selected.getBoundingClientRect().top - (pane?.getBoundingClientRect().top ?? 0) - place.top;
          if (pane) inner = pane.scrollTop + delta;
          else y = window.scrollY + delta;
        }
      }
      if (pane && Math.abs(pane.scrollTop - inner) > 1) pane.scrollTop = inner;
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    };
    const teardown = () => {
      restoring.current = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", stop);
      window.removeEventListener("pagehide", stop);
      observer.disconnect();
      actionChanges?.disconnect();
      clearTimeout(timer);
      for (const ev of STOP_EVENTS) window.removeEventListener(ev, stop);
    };
    // The reader scrolled or tapped — they own the viewport now.
    const stop = () => {
      settled = true;
      teardown();
    };
    // <html> height is viewport-locked in some layouts; <body> tracks content.
    const observer = new ResizeObserver(assert);
    // A verified lead action can arrive without changing the card's dimensions.
    const timelineId = todayTarget?.startsWith("today-timeline-") ? todayTarget.slice("today-timeline-".length) : null;
    const checking = () => timelineId && root?.querySelector<HTMLElement>(".today-lead [data-today-verifying]")?.dataset.todayVerifying === timelineId;
    let waitingForProof = false;
    const actionChanges = timelineId ? new MutationObserver(() => {
      assert();
      if (waitingForProof && !checking()) stop();
    }) : null;
    const lead = actionChanges && root?.querySelector(".today-lead");
    if (actionChanges && lead) actionChanges.observe(lead, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["data-today-verifying"],
    });
    const timer = setTimeout(() => {
      if (checking()) {
        // Ordinary geometric restoration ends on time. Only the originating
        // action may still arrive; input and navigation cancel that wait too.
        waitingForProof = true;
        observer.disconnect();
      } else stop();
    }, SETTLE_MS);
    for (const ev of STOP_EVENTS) window.addEventListener(ev, stop, { passive: true });
    window.addEventListener("popstate", stop);
    window.addEventListener("pagehide", stop);
    if (pane) {
      observer.observe(pane);
      if (pane.firstElementChild) observer.observe(pane.firstElementChild);
    }
    observer.observe(document.documentElement);
    observer.observe(document.body);
    // Next and Safari can reset scroll/focus at the end of a traversal.
    const frame = requestAnimationFrame(() => {
      assert();
      if (selected && document.activeElement === document.body) selected.focus({ preventScroll: true });
    });
    assert();

    return () => {
      teardown();
      selected?.removeAttribute("data-restored-row");
      // Torn down before the restore settled — StrictMode's double-mount does
      // exactly this, so re-arm and let the remount finish the restore.
      // But `ready` ALSO flips true->false when the reader changes a filter
      // (trending/sector re-fetch), and re-arming there would yank the new,
      // differently-sized list back to the old list's offset. readyRef tells
      // the two apart: still true => remount/unmount, false => the list changed.
      if (!settled && readyRef.current) restored.current = false;
    };
  }, [key, ready, paneRef, resume, pendingInput]);
}
