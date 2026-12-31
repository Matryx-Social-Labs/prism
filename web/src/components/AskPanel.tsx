"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { askQuestion, type AskLimit, type SourceRef } from "@/lib/api";
import { canonicalUuid } from "@/lib/arc";
import { track } from "@/lib/analytics";
import { loadSession } from "@/lib/session";
import { isReadingVisit, useReadingOwner } from "@/lib/readingNavigation";
import { emptyDraft, questionOf, useAsk, type AskOpen, type Draft } from "./AskContext";
import { Composer, type Phase } from "./AskBar";
import { AskShell, type Turn, type UpgradeAsk } from "./AskShell";
import { UpgradeSheet } from "./UpgradeSheet";

interface Props {
  eventId: string;
  sourceCount: number;
  suggestedQuestions: string[];
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  launcher?: boolean;
  request?: (AskOpen & { nonce: number }) | null;
  sources?: SourceRef[];
}

// StoryView remounts the whole visit when the reader signs in. Transfer only
// during that same commit, never via history, browser storage or another visit.
let adoption: { eventId: string; owner: string; sid: string | null; turns: Turn[]; draft: Draft; open: boolean } | undefined;

export function AskPanel(props: Props) {
  const owner = useReadingOwner();
  const consumed = useRef<number | undefined>(undefined);
  const [visit, reset] = useState(0);
  return <Conversation key={JSON.stringify([props.eventId, owner, visit])} {...props}
    owner={owner} consumed={consumed} reset={() => reset(n => n + 1)} />;
}

function Conversation({ eventId, owner, consumed, reset, open: controlled, onOpenChange, request,
  sourceCount, suggestedQuestions, sources = [], launcher = true }: Props & {
    owner?: string; consumed: React.RefObject<number | undefined>; reset: () => void;
  }) {
  const ask = useAsk();
  // The floating field belongs to the record for audio clearance and
  // focus order, but shares the panel's draft and request lifecycle.
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => {
    if (ask) setHost(document.querySelector(".record-page .ask-prompts"));
  }, [ask]);
  const [shown, show] = useState(false);
  const open = controlled ?? shown;
  const setOpen = onOpenChange ?? show;
  const [upgrade, setUpgrade] = useState<UpgradeAsk | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, change] = useState<Draft>(emptyDraft);
  const [phase, progress] = useState<Phase>("breathing");
  const busy = phase !== "breathing";
  const session = useRef<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const floating = useRef<HTMLInputElement>(null);
  const latest = useRef({ turns, draft, open, setOpen, reset });
  useLayoutEffect(() => { latest.current = { turns, draft, open, setOpen, reset }; });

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
    const traverse = () => { if (!isReadingVisit(eventId, owner)) leave(); };
    window.addEventListener("popstate", traverse);
    window.addEventListener("pagehide", leave);
    return () => {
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
  }, [eventId, owner]);

  useEffect(() => {
    if (!request || request.nonce === consumed.current) return;
    consumed.current = request.nonce;
    if (request.prefill) {
      const { via, prefill } = request;
      const attached = via === "selection" || via === "quote" || via === "entity";
      const next = attached ? { ...draft, via, passage: prefill.trim() } : { via, text: prefill };
      if (active.current) {
        if (request.submit) return;
        stop();
      }
      change(next);
      if (request.submit) void submit(next);
    }
    field.current?.focus({ preventScroll: true });
    // Only a new entry action can send. Lens and suggestion changes cannot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  function stop() {
    active.current?.abort();
    active.current = null;
    progress("breathing");
    setTurns(previous => previous.filter(t => !t.streaming));
  }

  async function submit(next: Draft) {
    if (active.current || (ask && !isReadingVisit(eventId, owner))) return;
    const question = questionOf(next);
    if (!question) {
      if (!open) setOpen(true);
      return;
    }
    if (Array.from(question).length > 500 ||
      (!next.text.trim() && next.passage && next.via !== "quote" && next.via !== "entity")) {
      setOpen(true);
      field.current?.focus();
      return;
    }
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

  const close = () => {
    if (busy) stop();
    setOpen(false);
  };
  return <>
    <style>{styles}</style>
    {host && !open && createPortal(<Composer inline draft={draft} change={change} busy={false} input={floating}
      submit={() => void submit(draft.via === "foot" ? { ...draft, via: "bar" } : draft)} />, host)}
    {launcher && !open && <button type="button" onClick={() => setOpen(true)}
      className="p-btn p-btn--primary fixed bottom-5 right-5 z-[45] hidden lg:inline-flex">
      Ask about this story <span>{sourceCount} report{sourceCount === 1 ? "" : "s"}</span>
    </button>}
    {open && <AskShell turns={turns} phase={phase} sources={sources} suggestions={suggestedQuestions}
      onClose={close} onUpgrade={setUpgrade} upgrading={!!upgrade} draft={draft} change={change}
      input={field} fallback={floating} stop={stop} submit={submit} />}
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
:is(.ask-conversation, .ask-inline, .ask-prompts) :is(button, input, a, summary) {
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
:is(.ask-conversation, .ask-inline, .ask-prompts) :focus {
  outline: var(--reader-stroke-focus) solid var(--reader-focus);
  outline-offset: var(--reader-stroke-offset);
}
:root .ask-inline[data-reader] {
  position: fixed;
  inset-inline: max(var(--reader-unit), env(safe-area-inset-left), env(safe-area-inset-right));
  bottom: calc(env(safe-area-inset-bottom) + var(--reader-unit) + var(--reader-player-height, 0px));
  z-index: 24;
  max-width: 36rem;
  margin: auto;
  border-radius: var(--reader-panel-corner);
  background: var(--reader-raised);
  box-shadow: var(--reader-elevation-raised);
}
:root .ask-inline[data-reader]:focus-within {
  bottom: calc(max(env(safe-area-inset-bottom), var(--audio-keyboard, 0px)) + var(--reader-unit));
  z-index: 26;
}
.ask-inline:not(:focus-within) > .audio-composer { position: absolute; visibility: hidden; }
.ask-inline .ask-passage { padding-inline: var(--reader-space-3); }
.record-page:has(.ask-inline) { margin-bottom: 5rem; }
.record-page:has(.ask-inline) :focus { scroll-margin-bottom: calc(5rem + var(--reader-player-height, 0px)); }
.ask-field {
  display: flex;
  align-items: center;
  gap: var(--reader-unit);
  border: var(--reader-panel-edge) solid var(--reader-hair);
  border-radius: 26px;
  padding: var(--reader-space-1) var(--reader-space-1) var(--reader-space-1) var(--reader-space-4);
  background: var(--reader-raised);
  position: relative;
}
.ask-field input { border-radius: var(--reader-field-radius); padding-inline: var(--reader-space-1); font: 400 1rem/1.4 var(--reader-font-ui); flex: 1; width: 0; background: transparent; }
.ask-field input::placeholder { color: var(--reader-ink-2); }
.ask-field button { flex: none; border-radius: 50%; color: var(--reader-raised); background: var(--reader-ink); }
.ask-field button:disabled { opacity: .5; }
.ask-field:focus-within { border-color: var(--reader-focus); }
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
body:has(.ask-conversation) .audio-dock { display: none; }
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
  padding-bottom: max(var(--reader-unit), env(safe-area-inset-bottom));
}
.ask-conversation header { padding-inline: var(--reader-space-4) var(--reader-unit); }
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
.ask-conversation .ask-suggestion { justify-content: start; color: var(--reader-action); }
.ask-question { justify-self: end; max-width: 92%; background: var(--reader-lens-reader-surface); }
.ask-mark { padding: 0; color: var(--reader-action); font-family: var(--reader-font-mono); }
.ask-preview { font-size: var(--reader-role-meta); margin-block: var(--reader-space-2); }
.ask-preview strong { font-size: var(--reader-role-body); }
.ask-note { font: 400 var(--reader-role-meta)/1.4 var(--reader-font-ui); color: var(--reader-ink-2); }
.ask-conversation > .ask-note { margin: var(--reader-unit) var(--reader-space-4); }
.ask-foot { padding-inline: var(--reader-unit); }
.ask-foot [role=alert], .ask-inline [role=alert] { font-size: var(--reader-role-meta); }
:is(.ask-inline, .ask-foot) > .audio-composer { margin-bottom: var(--reader-unit); }
.ask-passage { padding: var(--reader-space-1); font-size: var(--reader-role-meta); }
.ask-passage p { min-height: var(--reader-size-target); max-height: min(5rem, calc(var(--audio-height, 100dvh) * .16)); }
/* On a short phone sheet keep room for a complete thread control even
   while the audio row, passage and length warning are all present. */
@container ask-panel (height < 22rem) and (width >= 18rem) {
  .ask-conversation > .ask-note:has([data-orb=breathing]) {
    position: absolute;
    inset: 0 var(--reader-size-row) auto auto;
    min-height: var(--reader-size-target);
    margin: 0;
  }
  .ask-thread [data-orb=breathing] { display: none; }
  .ask-thread > :first-child { margin-top: var(--reader-unit); }
  .ask-foot > .audio-composer { margin-bottom: var(--reader-space-1); }
}
@media (min-width: 520px) {
  .record-page:has(~ .ask-conversation) { margin-right: max(42%, 240px); }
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
@media (min-width: 520px) and (max-width: 760px) {
  .record-page:has(~ .ask-conversation) .record-mast .record-wrap { gap: 0; }
  .record-page:has(~ .ask-conversation) .record-mast :is(.record-brand span, .reader-chip svg, .p-btn svg) { display: none; }
  .record-page:has(~ .ask-conversation) .record-mast :is(.reader-chip, .p-btn) { padding-inline: var(--reader-space-1); }
  .ask-thread { padding-inline: var(--reader-unit); }
  .ask-thread :is(th, td) { padding-inline: var(--reader-space-1); }
}
`;
