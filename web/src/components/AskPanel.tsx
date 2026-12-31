"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { askQuestion, type AskLimit, type SourceRef } from "@/lib/api";
import { canonicalUuid } from "@/lib/arc";
import { track } from "@/lib/analytics";
import { loadSession } from "@/lib/session";
import { isReadingVisit, useReadingOwner } from "@/lib/readingNavigation";
import { clearPassage, emptyDraft, questionOf, suggest, useAsk, type AskOpen, type Draft } from "./AskContext";
import type { Phase } from "./AskBar";
import { Close } from "./icons";
import { AskShell, type Turn, type UpgradeAsk } from "./AskShell";
import { UpgradeSheet } from "./UpgradeSheet";

interface Props {
  eventId: string;
  sourceCount: number;
  onSectionEntry?: (intent: "link" | "return") => (() => void) | undefined;
  suggestedQuestions: string[];
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  launcher?: boolean;
  onPhaseChange?: (phase: Phase) => void;
  lensStyle?: React.CSSProperties;
  request?: (AskOpen & { nonce: number }) | null;
  sources?: SourceRef[];
}

// StoryView remounts the whole visit when the reader signs in. Transfer only
// during that same commit, never via history, browser storage or another visit.
let adoption: { eventId: string; owner: string; sid: string | null; turns: Turn[]; draft: Draft; open: boolean } | undefined;

// A history entry is still anchored only if the reader left the focused
// section at its jump position (which can be clamped by the document end).
function stillAnchored(id: string) {
  const section = document.getElementById(id);
  if (!section || (document.activeElement !== section && document.activeElement !== section.querySelector("h2, summary"))) {
    return false;
  }
  const margin = parseFloat(getComputedStyle(section).scrollMarginTop);
  const delta = section.getBoundingClientRect().top - margin;
  const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  return Math.abs(delta) <= 1 || (delta > 0 && Math.abs(remaining) <= 1);
}

export function AskPanel(props: Props) {
  const owner = useReadingOwner();
  const consumed = useRef<number | undefined>(undefined);
  const [visit, reset] = useState(0);
  return <Conversation key={JSON.stringify([props.eventId, owner, visit])} {...props}
    owner={owner} consumed={consumed} reset={() => reset(n => n + 1)} />;
}

// Walk the controls from bottom to top, keeping the normal gap if it fits.
function passageSlot(rows: DOMRect[], floor: number, bottom: number, height: number) {
  for (const gap of [8, 1]) {
    let y = bottom - height;
    for (const row of rows) {
      if (row.bottom + gap > y && row.top - gap < y + height) y = row.top - gap - height;
    }
    if (y >= floor) return y;
  }
}

// On short screens the individual actions can leave usable space inside a
// wrapped row. Try the bottom edge and the space immediately above each
// obstacle. Include the other floating control in the same collision test.
function compactSlots(blocked: DOMRect[], floor: number, bottom: number, width: number, size: number, pair: boolean) {
  function* slots(boxes: DOMRect[], gap: number) {
    const edges = [bottom, ...boxes.filter(b => b.top < bottom).map(b => b.top - gap)].sort((a, b) => b - a);
    for (const edge of edges) {
      const y = Math.floor(edge - size);
      if (y < floor) break;
      let x = gap;
      for (const box of boxes) {
        if (box.bottom + gap <= y || box.top >= y + size + gap) continue;
        if (box.left - gap >= x + 2 * size) yield new DOMRect(x, y, 2 * size, size);
        x = Math.max(x, Math.ceil(box.right + gap));
      }
      if (x + 2 * size <= width - gap) yield new DOMRect(x, y, 2 * size, size);
    }
  }
  blocked.sort((a, b) => a.left - b.left);
  for (const gap of [8, 1]) {
    for (const passage of slots(blocked, gap)) {
      if (!pair) return { passage };
      const both = [...blocked, passage].sort((a, b) => a.left - b.left);
      for (const dock of slots(both, gap)) return { passage, dock };
    }
  }
}

function position(el: HTMLElement, delta: number, slot?: DOMRect) {
  const value = delta ? `translateY(${Math.round(delta)}px)` : "";
  if (el.style.transform !== value) el.style.transform = value;
  el.toggleAttribute("data-compact", !!slot);
  const left = slot ? `${slot.left}px` : "";
  if (el.style.left !== left) el.style.left = left;
}

function inFlow(el: HTMLElement) {
  position(el, 0);
  el.setAttribute("data-flow", "");
}

// Only the saved state needs to follow the reading controls. Translate the
// floating elements without changing layout, scroll, or keyboard focus.
function usePassagePosition(visible: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    const article = bar?.parentElement?.querySelector(".record-page");
    const brief = article?.querySelector("#lens-brief");
    const mast = article?.querySelector(".record-mast");
    if (!visible || !bar || !article || !brief || !mast) return;

    let rows: NodeListOf<Element>;
    let targets: NodeListOf<Element>;
    let labels: NodeListOf<Element>;
    let fullDockHeight = 0;
    let narration = false;
    let transport: HTMLElement | null;
    let playbackAlert: HTMLElement | null;
    const place = () => {
      bar.removeAttribute("data-flow");
      transport?.removeAttribute("data-flow");
      const height = bar.offsetHeight;
      if (!height) {
        // More reserves the normal bottom dock and supplies its own Ask action.
        if (transport) position(transport, 0);
        return;
      }
      const floor = mast.getBoundingClientRect().bottom + 1;
      // offsetTop stays at the CSS position even when translated.
      const home = bar.offsetTop;
      const bottom = home + height;
      const bounds = Array.from(rows, el => el.getBoundingClientRect())
        .filter(box => box.height && box.bottom >= floor && box.top < bottom)
        .sort((a, b) => b.top - a.top);

      // Keep the companion transport clear when the inline Pause leaves view.
      // A playback error sits directly above the dock, outside its border box.
      const warning = playbackAlert?.offsetHeight ?? 0;
      const dockHeight = transport?.offsetHeight ?? 0;
      const player = dockHeight ? transport : null;
      if (player && !player.hasAttribute("data-compact")) fullDockHeight = dockHeight;
      const dockBottom = player ? player.offsetTop + dockHeight : bottom;
      const dockTop = player ? passageSlot(bounds, floor, dockBottom, fullDockHeight + warning) : bottom;
      const top = dockTop == null ? undefined : passageSlot(bounds, floor, player ? dockTop - 8 : bottom, height);
      if (dockTop != null && top != null) {
        if (player) position(player, dockTop + warning + fullDockHeight - dockBottom);
        position(bar, top - home);
        return;
      }

      const visibleBoxes = (elements: NodeListOf<Element>) =>
        Array.from(elements, el => el.getBoundingClientRect()).filter(box => box.height && box.bottom >= floor && box.top < bottom);
      const blocked = visibleBoxes(targets);
      const limit = Math.min(bottom, dockBottom);
      const width = document.documentElement.clientWidth;
      // The podcast player has its own queue and attribution. Keep it at
      // full size. Only a narration dock can collapse to Pause and End.
      if (player && !narration) {
        if (dockTop == null) inFlow(player);
        else {
          blocked.push(new DOMRect(0, dockTop, width, dockHeight + warning));
          position(player, dockTop + warning + dockHeight - dockBottom);
        }
      }
      const pair = !!player && narration;
      const fit = (boxes: DOMRect[]) => compactSlots(boxes, floor, limit, width, height, pair);
      const preferred = [...blocked, ...visibleBoxes(labels)];
      const slots = fit(preferred) ?? fit(blocked);
      if (slots) {
        position(bar, slots.passage.top - home, slots.passage);
        if (player && slots.dock) position(player, slots.dock.bottom - dockBottom, slots.dock);
      } else {
        // If even one target row cannot fit, keep the controls in document
        // order instead of painting over another action. Prioritize Pause.
        inFlow(bar);
        if (player && narration) {
          const single = compactSlots(blocked, floor, limit, width, height, false)?.passage;
          if (single) position(player, single.bottom - dockBottom, single);
          else inFlow(player);
        }
      }
    };
    const refresh = () => {
      rows = article.querySelectorAll(
        ".record-counts, .record-art > figure > figcaption, .record-photo-frame button, #lens-brief :is(.brief-head, .p-seg, .brief-pages), " +
        "#lens-brief > [role=group], #lens-brief > [role=group] + p",
      );
      targets = article.querySelectorAll(
        ".record-counts :is(a,button), .record-art > figure :is(a,button), #lens-brief .p-seg, " +
        "#lens-brief :is(.brief-head, .brief-pages, [role=group]) :is(button,select), #lens-brief > [role=group] + p",
      );
      labels = article.querySelectorAll(
        ".brief-head h2, .audio-reading > span:not(.sr-only), #lens-brief > [role=group] > span",
      );
      transport = document.querySelector<HTMLElement>(".audio-dock");
      narration = !!transport?.querySelector(".audio-composer");
      playbackAlert = transport?.querySelector<HTMLElement>("[role=alert]") ?? null;
      place();
    };
    refresh();
    let frame = 0;
    const observer = new ResizeObserver(entries => {
      refresh();
      // The mast can fold after the last scroll event. Let the independent
      // Pause observer resolve visibility before checking the dock once more.
      if (narration && entries.some(entry => entry.target === mast)) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(place);
      }
    });
    // The fixed-size Clear button tracks visibility without observing our own width changes.
    for (const node of [bar.lastElementChild, mast, article, brief, article.querySelector(".record-hero"), brief.querySelector(".brief-head")]) {
      if (node) observer.observe(node, { box: "border-box" });
    }
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      if (transport) {
        position(transport, 0);
        transport.removeAttribute("data-flow");
      }
    };
  }, [visible]);
  return ref;
}

function Conversation({ eventId, owner, consumed, reset, onSectionEntry, open: controlled, onOpenChange, request,
  onPhaseChange, lensStyle, sourceCount, suggestedQuestions, sources = [], launcher = true }: Props & {
    owner?: string; consumed: React.RefObject<number | undefined>; reset: () => void;
  }) {
  const ask = useAsk();
  const [shown, show] = useState(false);
  const open = controlled ?? shown;
  const setOpen = onOpenChange ?? show;
  const [upgrade, setUpgrade] = useState<UpgradeAsk | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, change] = useState<Draft>(emptyDraft);
  const passageBar = usePassagePosition(!open && !!draft.passage);
  const [phase, progress] = useState<Phase>("breathing");
  const session = useRef<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { onPhaseChange?.(phase); }, [onPhaseChange, phase]);
  const latest = useRef({ turns, draft, open, setOpen, reset, close });
  useLayoutEffect(() => { latest.current = { turns, draft, open, setOpen, reset, close }; });

  useLayoutEffect(() => {
    if (adoption && adoption.eventId === eventId && adoption.owner === owner && isReadingVisit(eventId, owner)) {
      session.current = adoption.sid;
      sequence.current = adoption.turns.at(-1)?.id ?? 0;
      setTurns(adoption.turns);
      change(adoption.draft);
      if (adoption.open) latest.current.setOpen(true);
      adoption = undefined;
    }
    const leave = () => {
      active.current?.abort();
      session.current = null;
      latest.current.setOpen(false);
      latest.current.reset();
    };
    // A fragment traversal can emit both events. Handle each edge once,
    // keeping the visit and draft alive when only the fragment changes.
    let linked = location.hash === "#ask";
    // popstate also fires for a newly pushed fragment. Keep the distinction
    // without writing into Next's history state or changing scrollRestoration.
    const navigation = (window as Window & { navigation?: EventTarget & { currentEntry?: { key: string } } }).navigation;
    let historyLength = history.length;
    let pushed = false;
    let anchor: { key: string; id: string } | undefined;
    let cancelEntry: (() => void) | undefined;
    const entryChanged = (event: Event & { navigationType?: string; from?: { key: string; url?: string } }) => {
      pushed = event.navigationType === "push";
      if (location.hash !== "#ask" || event.navigationType === "replace") return;
      // Capture the entry we are leaving before opening Ask changes the width.
      const id = event.from?.url?.split("#")[1];
      anchor = id && event.from && stillAnchored(id) ? { key: event.from.key, id } : undefined;
    };
    navigation?.addEventListener("currententrychange", entryChanged);
    const traverse = (event: Event) => {
      if (!isReadingVisit(eventId, owner)) return leave();
      const arriving = location.hash === "#ask";
      // Abort immediately on departure. Chromium can still focus the
      // fragment after popstate, so transfer on arrival at hashchange.
      if (linked === arriving || (arriving && event.type === "popstate")) return;
      const fresh = navigation ? pushed : history.length > historyLength;
      historyLength = history.length;
      pushed = false;
      linked = arriving;
      if (arriving) ask?.({ via: "bar" });
      else if (latest.current.open) {
        latest.current.close();
        const key = navigation?.currentEntry?.key;
        // Restore only that exact anchor. A manual offset belongs to the
        // browser, and a saved timeline row has its own restoration path.
        const returning = anchor && anchor.key === key && "#" + anchor.id === location.hash;
        if ((fresh || returning) && onSectionEntry && location.hash) {
          cancelEntry = onSectionEntry(fresh ? "link" : "return");
          if (cancelEntry) return;
        }
        const destination = document.getElementById(location.hash.slice(1));
        if (destination?.closest(".record-page")) requestAnimationFrame(() => {
          if (!destination.isConnected || !isReadingVisit(eventId, owner) || location.hash !== "#" + destination.id) return;
          if (destination.tabIndex < 0) destination.tabIndex = -1;
          destination.focus({ preventScroll: true });
        });
      }
    };
    window.addEventListener("hashchange", traverse);
    window.addEventListener("popstate", traverse);
    window.addEventListener("pagehide", leave);
    return () => {
      cancelEntry?.();
      navigation?.removeEventListener("currententrychange", entryChanged);
      window.removeEventListener("hashchange", traverse);
      window.removeEventListener("popstate", traverse);
      window.removeEventListener("pagehide", leave);
      active.current?.abort();
      const next = loadSession()?.userId;
      if (!owner && next && isReadingVisit(eventId, next)) {
        const state = latest.current;
        const transfer = { eventId, owner: next, sid: session.current, open: state.open,
          turns: state.turns.filter(t => !t.streaming && !t.limit && !t.error), draft: state.draft };
        adoption = transfer;
        queueMicrotask(() => { if (adoption === transfer) adoption = undefined; });
      }
    };
  }, [ask, eventId, owner, onSectionEntry]);

  useEffect(() => {
    if (!request || request.nonce === consumed.current) return;
    consumed.current = request.nonce;
    if (request.prefill) {
      const { via, prefill } = request;
      const attached = via === "selection" || via === "quote" || via === "entity";
      if (active.current) stop();
      change(current => attached ? { ...current, via, passage: prefill.trim() } : suggest(current, prefill));
    }
    field.current?.focus({ preventScroll: true });
  }, [request, consumed]);

  function stop() {
    active.current?.abort();
    active.current = null;
    progress("breathing");
    setTurns(previous => previous.filter(t => !t.streaming));
  }

  async function submit(next: Draft) {
    if (active.current || (ask && !isReadingVisit(eventId, owner))) return;
    const question = questionOf(next);
    if (!question || Array.from(question).length > 500) return;
    const controller = new AbortController();
    active.current = controller;
    const current = () => active.current === controller && !controller.signal.aborted &&
      (!ask || isReadingVisit(eventId, owner));
    const id = ++sequence.current;
    const turn: Turn = { id, question, text: "", citations: [], streaming: true };
    const update = (patch: Partial<Turn>) => {
      if (current()) setTurns(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t));
    };
    const finish = (message?: string, limit?: AskLimit) => {
      if (!current()) return;
      if (message || limit) update({ streaming: false, error: message, limit, text: "", citations: [], structure: undefined });
      else {
        update({ streaming: false, text: answer });
        change(emptyDraft);
      }
      active.current = null;
      progress("breathing");
    };
    let answer = "";
    let displayed = "";
    progress("connecting");
    change(next);
    setOpen(true);
    track("Ask", { via: next.via });
    setTurns(prev => [...prev.filter(t => !t.error && !t.limit), turn]);
    try {
      await askQuestion(eventId, question, session.current, {
        onSession: value => {
          const sid = canonicalUuid(value);
          if (sid && current()) {
            session.current = sid;
            progress("searching");
          }
        },
        onToken: text => {
          if (!current()) return;
          progress("composing");
          answer += text;
          // Wait for a boundary beyond punctuation, including split decimals.
          const complete = answer.match(/^[\s\S]*[.!?।。！？]["”’)]*(?=\s)/)?.[0];
          if (complete && complete !== displayed) {
            displayed = complete;
            update({ text: complete });
          }
        },
        onStructure: structure => update({ structure }),
        onCitations: citations => {
          if (!current()) return;
          progress("weaving");
          update({ citations: citations.map(c => ({ ...c,
            report: sources.find(s => !!c.article_id && s.article_id === c.article_id) })) });
        },
        onDone: () => finish(answer.trim() ? undefined : "No answer arrived."),
        onError: (message, limit) => finish(message || "Answer unavailable.", limit),
      }, controller.signal, loadSession()?.token);
    } catch {
      finish("Connection failed.");
    }
  }

  function close() {
    if (active.current) stop();
    setUpgrade(null);
    setOpen(false);
  }
  return <>
    <style>{styles}</style>
    {!open && draft.passage && <div ref={passageBar} data-reader="" className="ask-inline flex items-center">
      <button type="button" aria-label={`Resume Ask Prism · ${draft.passage}`} className="min-w-0 flex-1 px-2" onClick={() => setOpen(true)}>
        <span dir="auto" className="truncate">{draft.passage}</span>
        <span className="ask-resume" aria-hidden="true">Ask</span>
      </button>
      <button type="button" aria-label="Clear passage" onClick={() => {
        change(clearPassage(draft));
        document.getElementById("ask")?.focus({ preventScroll: true });
      }}><Close /></button>
    </div>}
    {launcher && !open && <button type="button" onClick={() => setOpen(true)}
      className="p-btn p-btn--primary fixed bottom-5 right-5 z-[45] hidden lg:inline-flex">
      Ask about this story <span>{sourceCount} report{sourceCount === 1 ? "" : "s"}</span>
    </button>}
    {open && <AskShell turns={turns} phase={phase} sources={sources} suggestions={suggestedQuestions}
      onClose={close} onUpgrade={setUpgrade} upgrading={!!upgrade} draft={draft} change={change}
      input={field} lensStyle={lensStyle} stop={stop} submit={submit} />}
    <UpgradeSheet open={!!upgrade} onClose={() => {
      setUpgrade(null);
      field.current?.focus({ preventScroll: true });
    }} reason={upgrade?.reason}
      used={upgrade?.used} limit={upgrade?.limit} back={`/story/${eventId}`} />
  </>;
}

// Local to the mounted record. The neighboring article stays interactive
// beside the conversation, including its perspective and evidence controls.
const styles = `
.record-page .p-ent + [role=tooltip] > button,
:is(.ask-conversation, .ask-inline) :is(button, input, a, summary) {
  min-width: var(--reader-size-target);
  min-height: var(--reader-size-target);
  white-space: normal;
  overflow-wrap: anywhere;
}
:is(.ask-conversation, .ask-inline) :is(button, a, summary) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--reader-space-1);
  cursor: pointer;
}
/* WebKit can restore the Ask chip after touch without :focus-visible. */
.record-mast .reader-chip:focus,
.record-page .p-ent + [role=tooltip] > button:focus,
:is(.ask-conversation, .ask-inline) :focus {
  outline: var(--reader-stroke-focus) solid var(--reader-focus);
  outline-offset: var(--reader-stroke-offset);
}
:root .ask-inline[data-reader] {
  position: fixed;
  inset-inline: max(var(--reader-unit), env(safe-area-inset-left), env(safe-area-inset-right));
  bottom: max(calc(env(safe-area-inset-bottom) + var(--reader-unit)), var(--audio-keyboard, 0px), env(keyboard-inset-height, 0px));
  z-index: 24;
  max-width: 36rem;
  margin: auto;
  border-radius: var(--reader-panel-corner);
  background: var(--reader-raised);
  box-shadow: var(--reader-elevation-raised);
}
:root [data-reader]:is(.ask-inline,.audio-dock)[data-flow] { position: static; }
.ask-inline .ask-resume, .ask-inline[data-compact] .truncate { display: none; }
.ask-inline[data-compact] .ask-resume { display: inline; font: 600 var(--reader-role-meta)/1 var(--reader-font-ui); }
:root [data-reader]:is(.ask-inline,.audio-dock)[data-compact] {
  right: auto;
  width: calc(2 * var(--reader-size-target));
  box-shadow: inset 0 0 0 var(--reader-panel-edge) var(--reader-hair), var(--reader-elevation-raised);
  padding: 0;
  border: 0;
  gap: 0;
}
:root .ask-inline[data-compact] button, :root .audio-dock[data-compact] .audio-composer {
  padding: 0;
  gap: 0;
}
.audio-dock[data-compact] .audio-composer span { position: absolute; clip-path: inset(50%); }
.audio-dock[data-compact] .audio-composer progress { position: absolute; bottom: 2px; left: 10%; width: 80%; }
.ask-inline, body:has(.ask-inline) .audio-dock { transition-property: none; }
body:has(dialog[open], [role=dialog][aria-modal=true], #record-sections:not([hidden])) .ask-inline { display: none; }
.record-page:has(~ .ask-inline) { margin-bottom: 4rem; }
.record-page:has(~ .ask-inline) :focus { scroll-margin-bottom: calc(4rem + var(--reader-player-height, 0px)); }
.record-mast #ask { font-weight: 600; border: 0; }
.record-mast #ask [data-orb] > svg { display: block; }
/* Keep the shortcut's trailing edge outside WebKit's overlay scrollbar. */
#record-sections > a[href="#ask"] { margin-inline-end: var(--reader-unit); }
@container record-bar (width < 355px) {
  .record-mast #ask { padding-inline: 0; width: var(--reader-size-target); flex: none; }
  .record-mast #ask .reader-label { display: none; }
}
.ask-field {
  display: flex;
  align-items: center;
  gap: var(--reader-unit);
  border: var(--reader-panel-edge) solid var(--reader-hair);
  border-radius: 26px;
  padding: 3px var(--reader-space-1) 3px var(--reader-space-4);
  background: var(--reader-ground);
  position: relative;
}
.ask-field input { border-radius: var(--reader-field-radius); padding-inline: var(--reader-space-1); font: 400 1rem/1.4 var(--reader-font-ui); flex: 1; width: 0; background: transparent; }
.ask-field input::placeholder { color: var(--reader-ink-2); }
.ask-field button { flex: none; color: var(--reader-action); font-weight: 600; }
.ask-field button[type=submit] { border-radius: 50%; color: var(--reader-raised); background: var(--reader-action); }
.ask-field button:disabled { background: var(--lens-soft, var(--reader-lens-reader-surface)); color: var(--reader-action); cursor: default; }
.ask-field:has(input:focus) { outline: var(--reader-stroke-focus) solid var(--reader-action); outline-offset: 1px; }
.ask-conversation .ask-field input:focus { outline: none; }
.ask-conversation .ask-field button[type=button] { font-size: var(--reader-role-meta); }
.ask-thread:focus-visible { outline-offset: calc(-1 * var(--reader-stroke-focus)); }
.ask-conversation .audio-composer { --reader-action: var(--lens, var(--reader-lens-reader-ink)); }
.p-reduce .ask-conversation, .p-reduce .ask-field:focus-within::after { animation: none !important; }

@media (prefers-reduced-motion: no-preference) {
  .ask-field:focus-within::after {
    pointer-events: none;
    content: "";
    position: absolute;
    offset-path: inset(0 round 26px);
    width: var(--reader-size-icon);
    height: var(--reader-stroke-focus);
    background: var(--reader-action);
    animation: ask-edge 1.86s ease-in-out both;
  }
  @keyframes ask-edge { from { offset-distance: 0%; } 90% { opacity: 1; } to { offset-distance: 100%; opacity: 0; } }
}
.ask-conversation ~ .upgrade-sheet :focus { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
html:has(.ask-conversation[aria-modal=true]) { overflow: hidden; }
/* The dock has a :root [data-reader] display rule. Remove its focus
   targets as well as its paint while the composer owns transport. */
:root body:has(.ask-conversation) [data-reader].audio-dock { display: none; }
.record-page:has(~ .ask-conversation .audio-composer) .audio-reading:has(select) { visibility: hidden; }
:root main[data-record] .ask-conversation.ask-sheet, .ask-conversation {
  position: fixed;
  container: ask-panel / size;
  display: flex;
  flex-direction: column;
  z-index: 61;
  inset-inline: 0;
  top: auto;
  bottom: max(var(--audio-keyboard, 0px), env(keyboard-inset-height, 0px));
  height: calc(var(--audio-height, 100dvh) * .94);
  max-height: calc(var(--audio-height, 100dvh) - env(safe-area-inset-top));
  border-radius: var(--reader-panel-corner) var(--reader-panel-corner) 0 0;
  background: var(--reader-raised);
  box-shadow: var(--reader-elevation-raised);
  overflow-wrap: anywhere;
  padding-bottom: max(var(--reader-space-3), calc(env(safe-area-inset-bottom) - var(--audio-keyboard, 0px)));
  --reader-action: var(--lens, var(--reader-lens-reader-ink));
  --accent: var(--reader-action);
  font: 500 .9375rem/1.48 var(--reader-font-ui);
}
.ask-conversation header {
  padding: var(--reader-unit) var(--reader-space-4);
  border-bottom: var(--reader-stroke-hairline) solid var(--reader-hair);
}
.ask-conversation header button { color: var(--reader-action); font: 600 .875rem/1.32 var(--reader-font-ui); }
.ask-conversation header button svg { display: none; }
@container ask-panel (width < 9rem) {
  .ask-conversation header { padding-inline: var(--reader-unit); gap: var(--reader-space-1); }
  .ask-conversation header button svg { display: block; }
  .ask-conversation header button span { display: none; }
}
.ask-conversation .ask-latest {
  margin: var(--reader-space-1) auto;
  background: var(--reader-ink);
  color: var(--reader-raised);
  border-radius: var(--reader-control-radius);
  padding-inline: var(--reader-space-4);
}
.ask-thread h3 { font: 500 1.8125rem/1.12 var(--reader-font-record); margin-block: .625rem 1.375rem; }

/* Keep vertical spacing inside the scroll area. With the keyboard up the
   thread must be able to yield its full height to the editable controls. */
.ask-thread { overflow-y: auto; overscroll-behavior: contain; flex: 1; min-height: 0; padding-inline: var(--reader-space-4); }
.ask-thread > * { margin-top: var(--reader-space-4); }
.ask-thread > :last-child { margin-bottom: var(--reader-space-4); }
.ask-conversation a, .ask-conversation summary { color: var(--reader-action); font-weight: 600; }
.ask-conversation summary { font-size: var(--reader-role-meta); }
.ask-conversation .ask-suggestion, .ask-mark, .ask-question, .ask-preview {
  background: var(--reader-ground);
  border-radius: var(--reader-radius-field);
  padding: var(--reader-unit) var(--reader-space-3);
  font-size: var(--reader-role-row);
  text-align: start;
}
.ask-conversation .ask-suggestion {
  justify-content: space-between;
  font: 500 .875rem/1.32 var(--reader-font-ui);
  padding: .625rem .875rem;
  border-radius: .875rem;
  color: var(--reader-ink);
}
.ask-conversation .ask-suggestion svg { flex: none; }
.ask-question { justify-self: end; max-width: 92%; background: var(--lens-soft, var(--reader-lens-reader-surface)); }
.ask-mark { padding: 0; color: var(--reader-action); font-family: var(--reader-font-mono); }
.ask-preview { font-size: var(--reader-role-meta); margin-block: var(--reader-space-2); }
.ask-preview strong { font-size: var(--reader-role-body); }
.ask-note { font: 400 var(--reader-role-meta)/1.4 var(--reader-font-ui); color: var(--reader-ink-2); }
.ask-foot { border-top: var(--reader-stroke-hairline) solid var(--reader-hair); padding: .625rem var(--reader-space-3) 0; }
.ask-length { font: 500 var(--reader-role-meta)/1.25 var(--reader-font-ui); }
.ask-foot > .audio-composer { margin-bottom: var(--reader-unit); }
.ask-passage { padding: var(--reader-space-1); font-size: var(--reader-role-meta); }
.ask-passage p { min-height: var(--reader-size-target); max-height: min(5rem, calc(var(--audio-height, 100dvh) * .16)); }
/* On a short phone sheet keep room for a complete thread control even
   while the audio row, passage and length warning are all present. */
@container ask-panel (height < 22rem) {
  .ask-conversation header { padding-block: 0; }
  .ask-conversation .ask-foot { padding-top: var(--reader-space-1); }
  .ask-thread > :first-child { margin-top: var(--reader-unit); }
  .ask-foot > .audio-composer { margin-bottom: var(--reader-space-1); }
}
@container ask-panel (height < 320px) {
  .ask-foot:has(.audio-composer + .ask-passage) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    /* Leave the last hit pixel clear of WebKit’s rounded field edge. */
    row-gap: var(--reader-space-1);
    align-items: center;
  }
  .ask-foot > :is(.ask-field, [role=alert]) { grid-column: 1 / -1; }
  :root .ask-foot [data-reader].audio-composer { margin: 0; padding: 0; }
  .ask-foot .audio-composer:has(+ .ask-passage) span { display: none; }
  .ask-foot .ask-passage { padding-block: 0; }
  .ask-conversation:has(.ask-latest) header h2 { visibility: hidden; }
  .ask-conversation .ask-latest {
    position: absolute;
    top: 0;
    left: var(--reader-size-target);
    margin: 0;
    font-size: var(--reader-role-meta);
  }
}
/* The field, transport and a thread action must still fit above a
   landscape keyboard. Use the title slot for the live length warning. */
@container ask-panel (height < 260px) {
  .ask-conversation:has(.ask-length) header { padding-inline: var(--reader-unit); }
  .ask-conversation:has(.ask-length) header h2 { visibility: hidden; }
  .ask-conversation:has(.ask-length) header button span { display: none; }
  .ask-conversation:has(.ask-length) header button svg { display: block; }
  .ask-conversation .ask-length {
    position: absolute;
    inset: 0 calc(var(--reader-size-target) + var(--reader-space-3)) auto;
    min-height: var(--reader-size-target);
    display: grid;
    align-items: center;
    padding: 0;
    line-height: 1;
  }
  .ask-conversation:has(.ask-length) .ask-latest {
    left: var(--reader-space-1);
    padding-inline: 0;
  }
  .ask-conversation:has(.ask-length) .ask-latest span { display: none; }
}
@media (min-width: 520px) and (prefers-reduced-motion: no-preference) {
  .ask-conversation.ask-sheet { animation-name: askIn; }
}
@media (min-width: 520px) {
  .record-page:has(~ .ask-conversation) { margin-right: max(42%, 240px); }
  .record-page:has(~ .ask-conversation) .record-mast :is(.record-back, #ask) { flex: none; }
  .record-page:has(~ .ask-conversation) .record-menu #record-sections { max-width: 96cqw; }
  :root main[data-record] .ask-conversation.ask-sheet, .ask-conversation {
    left: auto;
    width: max(42%, 240px);
    height: var(--audio-height, 100dvh);
    border-radius: 0;
  }
  .record-page:has(~ .ask-conversation) .record-overview { grid-template-columns: minmax(0, 1fr); }
  .record-page:has(~ .ask-conversation) .record-overview > section:nth-child(2) { border: 0; padding-inline-start: 0; }
  .record-page:has(~ .ask-conversation) .record-hero { grid-template-columns: minmax(0, 1fr); }
}
/* The desktop rail needs the full article gutter. With the conversation
   alongside, keep the same folded strip and jump clearance as on tablet. */
@media (min-width: 1580px) {
  .record-page:has(~ .ask-conversation) .record-mast > aside { position: static; width: auto; }
  .record-page:has(~ .ask-conversation) .record-mast > aside nav { flex-direction: row; max-height: none; }
  .record-page:has(~ .ask-conversation) .record-mast > aside a { padding-block: 0; }
  .record-page:has(~ .ask-conversation) .record-body :is([id], a, button, summary, input):not(dialog *, .p-seg *) {
    scroll-margin-top: calc(var(--record-top) + 128px);
  }
}
@media (min-width: 520px) and (max-width: 760px) {
  .record-page:has(~ .ask-conversation) .record-mast .record-wrap { gap: 0; }
  .record-page:has(~ .ask-conversation) .record-mast :is(.record-brand span, .p-btn svg) { display: none; }
  .record-page:has(~ .ask-conversation) .record-mast :is(.reader-chip, .p-btn) { padding-inline: var(--reader-space-1); }
  .ask-thread { padding-inline: var(--reader-unit); }
  .ask-thread :is(th, td) { padding-inline: var(--reader-space-1); }
}
`;
