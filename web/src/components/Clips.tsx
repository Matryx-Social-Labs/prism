"use client";

import { Ago } from "@/components/Ago";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePublisher } from "./ReaderAudio";
import { clock as mmss, PODCAST_CLIPS, clipKey } from "@/lib/readerAudio";
export { clipShift, PODCAST_CLIPS } from "@/lib/readerAudio";
import type { ClipOut } from "@/lib/api";
import { ArrowUpRight, Headphones, Pause, Play } from "@/components/icons";

/** The record only projects the shared transport onto its own clips. */
export function Clips({ eventId, clips }: { eventId: string; clips: ClipOut[] }) {
  const { audio, player } = usePublisher();
  // On return Next resolves the fragment before the record's client-only
  // rows above it have settled. Yield immediately to the reader.
  useEffect(() => {
    if (location.hash !== "#heard" || audio?.playback()?.event !== eventId) return;
    const target = document.getElementById("heard");
    const record = target?.closest("article");
    if (!target || !record) return;
    const controller = new AbortController();
    const observer = new ResizeObserver(() => {
      if (!controller.signal.aborted && location.hash === "#heard") target.scrollIntoView({ block: "start" });
    });
    const stop = () => {
      controller.abort();
      observer.disconnect();
      window.clearTimeout(timer);
    };
    const timer = window.setTimeout(stop, 1200);
    for (const event of ["wheel", "pointerdown", "touchstart", "keydown", "popstate"]) {
      window.addEventListener(event, stop, { signal: controller.signal, capture: true });
    }
    observer.observe(record);
    return stop;
  }, [audio, eventId]);
  if (!PODCAST_CLIPS || !clips.length) return null;
  const playing = player?.event === eventId ? player.queue[player.index] : null;
  const active = playing ? clips.findIndex(c => clipKey(eventId, c) === clipKey(eventId, playing)) : -1;
  const current = clips[active] ?? clips[0];
  return (
    <div>
      <ol className="sc-rail lg:mx-0 lg:px-0" aria-label="Podcast clips">
        {clips.map((c, i) => {
          const on = active === i && !!player?.playing;
          const elapsed = (audio?.position(eventId, c) ?? c.start_s) - c.start_s;
          return (
            <ClipCard
              key={clipKey(eventId, c)}
              clip={c}
              active={current === c}
              playing={on}
              progress={Math.min(1, Math.max(0, elapsed / (c.end_s - c.start_s)))}
              onToggle={() => on ? audio?.pause() : audio?.select(eventId, clips, c)}
            />
          );
        })}
      </ol>
      <Transcript
        clip={current}
        time={active >= 0 && player ? player.time : null}
        playing={active >= 0 && !!player?.playing}
        freeRun={active >= 0 && !!player?.freeRun}
        onKeepListening={() => audio?.keepListening()}
      />
    </div>
  );
}

function ClipCard({ clip, active, playing, progress, onToggle }: { clip: ClipOut; active: boolean; playing: boolean; progress: number; onToggle: () => void }) {
  const label = `${playing ? "Pause" : "Play"} the clip from ${clip.show.name}`;
  const secs = Math.max(0, Math.round(clip.end_s - clip.start_s));
  return (
    <li className="clip p-card flex w-[272px] flex-none snap-start flex-col gap-3 sm:w-[296px]" data-active={active || undefined} style={active ? { borderColor: "var(--line-strong)" } : undefined}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onToggle} aria-label={label} aria-pressed={playing} className="clip-play">
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14.5px] font-semibold leading-[1.3]">
            <ShowArt show={clip.show} size={18} />
            <span className="truncate">{clip.show.name}</span>
          </p>
          <p className="truncate text-[13px] leading-[1.3]" style={{ color: "var(--ink-3)" }}>{clip.show.publisher} · <Ago iso={clip.published_at} /></p>
        </div>
        <span className="p-count">{mmss(secs)}</span>
      </div>
      <p className="line-clamp-2 text-[14px] leading-[1.45]" style={{ color: "var(--ink-2)" }}>{clip.episode_title}</p>
      <div className="clip-progress mt-auto" aria-hidden><span style={{ width: `${progress * 100}%` }} /></div>
    </li>
  );
}

/** How long the reader's own scroll keeps the window from following the voice. */
const HANDS_OFF_MS = 4000;

/**
 * The transcript window: the words of the clip in view, a few lines tall,
 * scrolling on its own to keep the word being spoken in the middle — the
 * whole transcript stands in ink and the words already said step back. A
 * reader who scrolls it takes the wheel for a few seconds. Never the whole
 * transcript spilled down the page (founder, 2026-09-21; Particle does this
 * well).
 */
function Transcript({ clip, time, playing, freeRun, onKeepListening }: { clip: ClipOut; time: number | null; playing: boolean; freeRun: boolean; onKeepListening: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const handsOff = useRef(0);
  const words = clip.words?.length ? clip.words : null;
  const said = time == null || !words ? -1 : words.reduce((k, [, s], i) => (time >= s ? i : k), -1);

  useEffect(() => {
    const el = box.current;
    if (!el || said < 0 || Date.now() < handsOff.current) return;
    const w = el.querySelector<HTMLElement>(`[data-i="${said}"]`);
    if (!w) return;
    // Measured against the window itself, not offsetTop (whose parent is the
    // card, so it overshot to the end on a phone, 2026-09-21).
    const wr = w.getBoundingClientRect();
    const br = el.getBoundingClientRect();
    const target = el.scrollTop + (wr.top - br.top) - el.clientHeight / 2 + wr.height / 2;
    if (Math.abs(el.scrollTop - target) > 8) el.scrollTo({ top: target, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [said]);

  return (
    <div className="p-card mt-3 !p-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2.5 text-[12.5px]" style={{ borderColor: "var(--line)", color: "var(--ink-3)" }}>
        <span className="font-semibold" style={{ color: "var(--ink-2)" }}>{clip.show.name}</span>
        <span className="font-mono text-[11px]">Transcript {mmss(clip.start_s)}–{mmss(clip.end_s)}</span>
        <span className="clip-links ml-auto flex flex-wrap items-center gap-3">
          {clip.episode_url && (
            <a href={clip.episode_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap font-semibold underline-offset-4 hover:underline" style={{ color: "var(--ink-2)" }}>Full episode <ArrowUpRight size={12} /></a>
          )}
          {playing && !freeRun && (
            <button type="button" onClick={onKeepListening} className="whitespace-nowrap font-semibold underline-offset-4 hover:underline" style={{ color: "var(--accent)" }}>Keep listening</button>
          )}
          {freeRun && <span className="whitespace-nowrap">Playing on</span>}
        </span>
      </div>
      <div
        ref={box}
        onWheel={() => { handsOff.current = Date.now() + HANDS_OFF_MS; }}
        onTouchMove={() => { handsOff.current = Date.now() + HANDS_OFF_MS; }}
        className="clip-window relative max-h-[150px] overflow-y-auto px-4 py-3 text-[15px] leading-[1.55]"
        style={{ color: time != null ? "var(--ink)" : "var(--ink-2)" }}
        aria-live="off"
      >
        {words
          ? words.map(([w], i) => (
              <span key={i} data-i={i} className={i <= said ? "clip-word-said" : "clip-word"}>
                {w}{i < words.length - 1 ? " " : ""}
              </span>
            ))
          : clip.text}
      </div>
    </div>
  );
}

function ShowArt({ show, size }: { show: ClipOut["show"]; size: number }) {
  const [broken, setBroken] = useState(false);
  if (!show.art_url || broken) {
    return (
      <span className="monogram inline-flex items-center justify-center" style={{ width: size, height: size }} aria-hidden>
        <Headphones size={Math.round(size * 0.55)} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={show.art_url} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" className="rounded-[6px] object-cover" style={{ width: size, height: size }} onError={() => setBroken(true)} />
  );
}

/** "Heard on N shows" for a feed row: shows with a clip on the story. */
export function HeardOn({ shows }: { shows?: string[] }) {
  const n = shows?.length ?? 0;
  const label = useMemo(() => (n === 1 ? "Heard on 1 show" : `Heard on ${n} shows`), [n]);
  if (!PODCAST_CLIPS || n === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] tracking-[0.02em]" style={{ color: "var(--ink-3)" }}>
      <Headphones size={13} /> {label}
    </span>
  );
}
