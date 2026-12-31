"use client";

import { useEffect, useState, type RefObject } from "react";
import type { ThinkingOrb } from "thinking-orbs";
import { useAsk, questionOf, type Draft } from "./AskContext";
import { ComposerAudio } from "./ReaderAudio";
import { ArrowRight, Close } from "./icons";

export const progress = {
  breathing: "Ready to ask",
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

// The same local draft moves between the floating field and the conversation.
export function Composer({ draft, change, submit, busy, input, inline = false, stop }: {
  draft: Draft; change: (next: Draft) => void; submit: () => void; busy: boolean;
  input: RefObject<HTMLInputElement | null>; inline?: boolean; stop?: () => void;
}) {
  const length = Array.from(questionOf(draft)).length;
  const over = length > 500;
  // WebKit can blur the field on mousedown and move the floating action
  // below the keyboard before mouseup. Leave activation to click/submit.
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();
  return <div data-reader="" className={inline ? "ask-inline" : "ask-foot"}>
    <ComposerAudio inline={inline} />
    {draft.passage && <div className="ask-passage flex items-center">
      <p dir="auto" tabIndex={0} className="min-w-0 flex-1 overflow-auto">{draft.passage}</p>
      <button type="button" aria-label="Clear passage" onMouseDown={keepFocus} onClick={() => {
        change({ text: draft.text, via: "foot" });
        input.current?.focus();
      }}><Close /></button>
    </div>}
    {over && <p role="alert" className="px-2 text-sm">{length}/500 · Shorten your question.</p>}
    <form className="ask-field" onSubmit={e => { e.preventDefault(); if (!over && !busy) submit(); }}>
      {inline && <Orb />}
      <input ref={input} dir="auto" value={draft.text} readOnly={busy}
        placeholder={inline ? "Ask Prism" : "Ask anything"}
        aria-label={inline ? "Ask about this story" : "Ask"}
        aria-invalid={over || undefined}
        onChange={e => change({ ...draft, text: e.target.value })}
        onKeyDown={e => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!e.nativeEvent.isComposing && !busy && !over) submit();
        }} />
      {busy ? <button type="button" aria-label="Stop answer" onMouseDown={keepFocus} onClick={e => { e.preventDefault(); stop?.(); }}><Close /></button> :
        <button type="submit" onMouseDown={keepFocus} aria-label={inline ? "Ask" : "Ask (send)"} disabled={over}><ArrowRight /></button>}
    </form>
  </div>;
}

// The record footer remains a destination for the section menu.
export function AskBar({ suggestions }: { suggestions: string[]; sourceCount: number }) {
  const ask = useAsk();
  if (!ask) return null;
  return <div className="ask-prompts flex flex-wrap gap-2">
    <button type="button" className="reader-action reader-chip" onClick={() => ask({ via: "bar" })}>Open conversation</button>
    {suggestions.slice(0, 3).map(s =>
      <button key={s} type="button" className="reader-action reader-chip" onClick={() => ask({ prefill: s, submit: true, via: "chip" })}>{s}</button>)}
  </div>;
}
