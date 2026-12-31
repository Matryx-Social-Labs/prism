"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LensMeta } from "@/lib/lenses";
import type { EntityOut, SpeakerClaims } from "@/lib/api";
import { EntityText } from "@/components/EntityText";
import { Headphones, Pause, Play } from "@/components/icons";
import { markBlocks } from "@/lib/entities";
import { Speed, usePauseTarget, useReadingAudio } from "./ReaderAudio";

export function useNarration(blocks: string[], resetKey: string, currentVisit: () => boolean) {
  const { audio, reading } = useReadingAudio();
  const owner = useMemo(() => Symbol(resetKey), [resetKey]);
  const [supported, setSupported] = useState(false);
  const [rate, setRate] = useState(1);
  const mine = reading?.owner === owner ? reading : null;

  useLayoutEffect(() => {
    setSupported(!!audio && typeof window.speechSynthesis?.speak === "function" &&
      typeof window.speechSynthesis.cancel === "function" && typeof window.SpeechSynthesisUtterance === "function");
    const leave = () => { if (!currentVisit()) audio?.stopReading(owner); };
    window.addEventListener("popstate", leave);
    return () => {
      window.removeEventListener("popstate", leave);
      audio?.stopReading(owner);
    };
  }, [audio, currentVisit, owner]);

  return {
    supported,
    status: mine?.status ?? "idle",
    active: mine && mine.status !== "failed" ? mine.active : -1,
    total: blocks.length,
    rate,
    change: (value: number) => {
      setRate(value);
      if (mine) audio?.readingSpeed(value);
    },
    toggle: () => {
      if (!supported || !currentVisit() || !audio) return;
      if (audio.narration()?.owner === owner) audio.toggleReading();
      else audio.read({ owner, blocks, active: 0, rate, status: "playing" });
    },
    stop: () => audio?.stopReading(owner),
  };
}

/**
 * The brief's text inside the lens block. Three or more sentences print as
 * points, one fact per line (founder, 2026-09-18; NN/G "How Users Read on the
 * Web": readers scan); one or two stay a sentence. Every line is marked for
 * entities and lit while it is read aloud.
 */
export function BriefText({
  sentences: briefSentences,
  points,
  active,
  meta,
  pointsHeading,
  entities = [],
  claims = [],
}: {
  sentences: string[];
  points: string[];
  active: number;
  meta: LensMeta;
  pointsHeading: string;
  entities?: EntityOut[];
  claims?: SpeakerClaims[];
}) {
  // One entity mark per passage — sentences first, then the points — computed
  // once, purely, so the server and the client mark the same words.
  const marked = useMemo(() => markBlocks([...briefSentences, ...points], entities), [briefSentences, points, entities]);
  const pro = meta.slug !== "reader";
  const spoken = { background: "var(--reader-lens-reader-surface)", boxDecorationBreak: "clone" as const, WebkitBoxDecorationBreak: "clone" as const };
  const square = (top: number) => <span aria-hidden className="h-1.5 w-1.5 shrink-0" style={{ marginTop: top, background: pro ? "var(--lens)" : "var(--ink)" }} />;

  return (
    <div className="grid gap-3">
      {briefSentences.length >= 3 ? (
        <ul className="grid gap-2" style={{ font: "var(--t-body-l)", color: "var(--ink)" }}>
          {briefSentences.map((s, i) => (
            <li key={i} className="flex gap-3">
              {square(12)}
              <span className="min-w-0" style={active === i ? spoken : undefined}>
                <EntityText text={s} entities={entities} claims={claims} segments={marked[i]} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ font: "var(--t-body-l)", color: "var(--ink)" }}>
          {briefSentences.map((s, i) => (
            <span key={i} style={active === i ? spoken : undefined}>
              <EntityText text={s} entities={entities} claims={claims} segments={marked[i]} />
              {i < briefSentences.length - 1 ? " " : ""}
            </span>
          ))}
        </p>
      )}

      {points.length > 0 && (
        <div>
          <h3 className="p-eyebrow mb-1.5" style={pro ? { color: "var(--lens)" } : undefined}>{pointsHeading}</h3>
          <ul className="grid gap-1.5">
            {points.map((pt, i) => {
              const k = briefSentences.length + i;
              return (
                <li key={pt} className="flex gap-2.5" style={{ font: "var(--t-body-s)", color: active === k ? "var(--ink)" : "var(--ink-2)" }}>
                  {square(9)}
                  <span className="min-w-0" style={active === k ? spoken : undefined}><EntityText text={pt} entities={entities} claims={claims} segments={marked[k]} /></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ListenBox({ narration: n }: { narration: ReturnType<typeof useNarration> }) {
  const target = usePauseTarget(n.status !== "idle");
  const transportFocus = useRef(false);
  useLayoutEffect(() => {
    if (n.status !== "idle") return;
    // Removing Speed or Stop can leave focus on the document body.
    if (transportFocus.current && document.activeElement === document.body) target.current?.focus();
    transportFocus.current = false;
  }, [n.status, target]);
  if (!n.total) return null;
  const playing = n.status === "playing";
  const label = playing ? "Pause" : n.status === "paused" ? "Resume" : n.status === "failed" ? "Retry" : "Listen";
  return (
    <div className="audio-controls audio-reading" role="group" aria-label="Brief narration"
      onFocus={event => { transportFocus.current = !target.current?.contains(event.target); }}
      onBlur={event => { if (event.target.isConnected) transportFocus.current = false; }}>
      {n.supported && <>
        <button ref={target} type="button" onClick={n.toggle} aria-label={label === "Listen" ? "Listen to this read aloud" : `${label} narration`}>
          {playing ? <Pause size={16} /> : n.status === "idle" ? <Headphones size={17} /> : <Play size={16} />}{label}
        </button>
        {n.status !== "idle" && <>
          <Speed label="Narration speed" rate={n.rate} change={n.change} />
          <button type="button" onClick={n.stop} aria-label="Stop narration">Stop</button>
        </>}
      </>}
      <span className={n.supported && n.status === "idle" ? "sr-only" : undefined} aria-live={n.status === "failed" ? "polite" : "off"}>
        {!n.supported ? "Read aloud isn’t supported in this browser." : n.status === "failed" ? "Couldn’t read aloud." :
          n.active < 0 ? `${n.total} ${n.total === 1 ? "sentence" : "sentences"}` : `${n.active + 1} / ${n.total}`}
      </span>
    </div>
  );
}
