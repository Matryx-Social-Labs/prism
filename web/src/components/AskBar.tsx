"use client";

import { useEffect, useState, type RefObject } from "react";
import type { ThinkingOrb } from "thinking-orbs";
import { clearPassage, questionOf, type Draft } from "./AskContext";
import { ComposerAudio } from "./ReaderAudio";
import { ArrowUp, Close } from "./icons";

export const progress = {
  breathing: "",
  connecting: "Sending question…",
  searching: "Waiting for an answer…",
  composing: "Receiving answer…",
  weaving: "Finishing answer…",
};
export type Phase = keyof typeof progress;

export function Orb({ phase = "breathing", size = 20 }: { phase?: Phase; size?: 20 | 64 }) {
  const [Canvas, setCanvas] = useState<typeof ThinkingOrb>();
  useEffect(() => {
    let active = true;
    try {
      if (typeof CanvasRenderingContext2D !== "undefined" && document.createElement("canvas").getContext("2d")) {
        void import("thinking-orbs").then(({ ThinkingOrb }) => {
          if (active) setCanvas(() => ThinkingOrb);
        }).catch(() => {});
      }
    } catch { /* Canvas can be disabled by the browser. */ }
    return () => { active = false; };
  }, []);
  return <span className="shrink-0" aria-hidden="true" data-orb={phase}>
    {Canvas ? <Canvas state={phase} size={size} paused={phase === "breathing"} /> :
      <svg width={size} height={size} viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray=".1 3.04" strokeLinecap="round" />
      </svg>}
  </span>;
}

export function Composer({ draft, change, submit, busy, input, stop }: {
  draft: Draft; change: (next: Draft) => void; submit: () => void; busy: boolean;
  input: RefObject<HTMLInputElement | null>; stop: () => void;
}) {
  const length = Array.from(questionOf(draft)).length;
  const over = length > 500;
  const previous = draft.previous;
  const ready = !busy && !over && !!(draft.text.trim() ||
    (draft.passage && (draft.via === "quote" || draft.via === "entity")));
  // WebKit can blur the field on mousedown and move the floating action
  // below the keyboard before mouseup. Leave activation to click/submit.
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();
  return <div className="ask-foot">
    <ComposerAudio />
    {draft.passage && <div className="ask-passage flex items-center">
      <p dir="auto" tabIndex={0} className="min-w-0 flex-1 overflow-auto">{draft.passage}</p>
      <button type="button" aria-label="Clear passage" onMouseDown={keepFocus} onClick={() => {
        change(clearPassage(draft));
        input.current?.focus();
      }}><Close /></button>
    </div>}
    {over && <p role="alert" className="ask-length px-2">{length}/500 · Shorten your question.</p>}
    <form className="ask-field" onSubmit={e => { e.preventDefault(); if (ready) submit(); }}>
      <input ref={input} dir="auto" value={draft.text} readOnly={busy}
        placeholder={draft.passage ? "Ask about this passage" : "Ask about this record"}
        aria-label="Ask" autoComplete="off"
        aria-invalid={over || undefined}
        onChange={e => change({ ...draft, text: e.target.value })}
        onKeyDown={e => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229 && !e.repeat && ready) submit();
        }} />
      {!busy && previous && <button type="button" aria-label="Restore previous draft"
        onMouseDown={keepFocus} onClick={() => {
          change({ ...draft, text: previous, previous: undefined, via: "foot" });
          input.current?.focus();
        }}>Undo</button>}
      {busy ? <button type="button" aria-label="Stop answer" onMouseDown={keepFocus} onClick={e => { e.preventDefault(); stop(); }}>Stop</button> :
        <button type="submit" onMouseDown={keepFocus} aria-label="Send question" disabled={!ready}><ArrowUp /></button>}
    </form>
  </div>;
}
