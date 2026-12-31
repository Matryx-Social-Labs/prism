"use client";

import type { ClipOut } from "@/lib/api";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ReaderAudio, clipKey, clock } from "@/lib/readerAudio";
import { useReadingOwner } from "@/lib/readingNavigation";
import { ArrowDown, ArrowUp, Close, Pause, Play, SkipNext } from "./icons";
import { ReaderSheet } from "./story/Sheet";

const AudioContext = createContext<ReaderAudio | null>(null);
const empty = () => null;
const noop = () => () => {};

export function usePublisher() {
  const audio = useContext(AudioContext);
  const player = useSyncExternalStore(audio?.subscribe ?? noop, audio?.playback ?? empty, empty);
  return { audio, player };
}

export function useReadingAudio() {
  const audio = useContext(AudioContext);
  const reading = useSyncExternalStore(audio?.subscribe ?? noop, audio?.narration ?? empty, empty);
  return { audio, reading };
}

export function ReaderAudioProvider({ children }: { children: ReactNode }) {
  const [audio] = useState(() => new ReaderAudio());
  const owner = useReadingOwner();
  const path = usePathname();
  const outside = /^\/(admin|label)(\/|$)/.test(path);
  useLayoutEffect(() => {
    window.addEventListener("pagehide", audio.reset);
    return () => {
      window.removeEventListener("pagehide", audio.reset);
      audio.reset();
    };
  }, [audio, owner, outside]);

  return (
    <AudioContext.Provider value={audio}>
      {children}
      {!outside && <Dock path={path} />}
    </AudioContext.Provider>
  );
}

export function Speed({ label, rate, change }: { label: string; rate: number; change: (rate: number) => void }) {
  return (
    <select aria-label={label} value={rate} onChange={event => change(Number(event.target.value))}>
      {[0.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
    </select>
  );
}

function useMediaSession(audio: ReaderAudio | null, clip: ClipOut | undefined) {
  useLayoutEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !clip || !audio) return;
    let current = true;
    const handlers: [MediaSessionAction, () => void][] = [
      ["play", audio.resume], ["pause", audio.pause], ["nexttrack", audio.next], ["stop", audio.close],
    ];
    try {
      session.metadata = new MediaMetadata({
        title: clip.episode_title, artist: `${clip.show.name} · ${clip.show.publisher}`,
        artwork: clip.show.art_url ? [{ src: clip.show.art_url }] : [],
      });
    } catch { /* Metadata support varies independently of the controls. */ }
    for (const [action, run] of handlers) {
      try { session.setActionHandler(action, () => { if (current) run(); }); } catch { /* optional action */ }
    }
    return () => {
      current = false;
      for (const [action] of handlers) {
        try { session.setActionHandler(action, null); } catch { /* optional action */ }
      }
      try { session.metadata = null; } catch { /* read-only metadata */ }
    };
  }, [audio, clip]);
}

// Only yield the fixed transport when a whole pause button fits between
// the sticky mast and the keyboard. A single intersecting pixel is not enough.
export function usePauseTarget(active: boolean) {
  const target = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = target.current;
    if (!active || !button) return;
    const view = window.visualViewport;
    const mast = button.closest(".record-page")?.querySelector(".record-mast");
    const measure = () => {
      const box = button.getBoundingClientRect();
      const top = view?.offsetTop ?? 0;
      const left = view?.offsetLeft ?? 0;
      const bottom = top + (view?.height ?? window.innerHeight);
      const visible = box.width >= 44 && box.height >= 44 &&
        box.top >= Math.max(top, mast?.getBoundingClientRect().bottom ?? 0) &&
        box.bottom <= bottom &&
        box.left >= left && box.right <= left + (view?.width ?? window.innerWidth);
      button.toggleAttribute("data-in-view", visible);
    };
    measure();
    const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(measure, { threshold: 1 }) : null;
    observer?.observe(button);
    // The section strip can fold over Pause after the last scroll event.
    // IntersectionObserver still considers the covered button fully visible.
    const mastSize = mast && new ResizeObserver(measure);
    if (mast) mastSize?.observe(mast);
    const controller = new AbortController();
    for (const source of [window, view]) {
      // Resolve the dock's visibility before the saved passage measures its space.
      source?.addEventListener("scroll", measure, { capture: true, passive: true, signal: controller.signal });
      source?.addEventListener("resize", measure, { signal: controller.signal });
    }
    return () => {
      observer?.disconnect();
      mastSize?.disconnect();
      controller.abort();
      button.removeAttribute("data-in-view");
    };
  }, [active]);
  return target;
}

// Shared by the open conversation and the narration dock.
export function ComposerAudio() {
  const { audio, player } = usePublisher();
  const { reading } = useReadingAudio();
  if (!audio || (!player && !reading)) return null;
  const playing = reading ? reading.status === "playing" : player?.playing;
  const toggle = reading ? audio.toggleReading : playing ? audio.pause : audio.resume;
  const clip = player?.queue[player.index];
  const elapsed = player && clip ? player.time - clip.start_s : 0;
  const duration = player && clip ? player.end - clip.start_s : 0;
  const failed = reading ? reading.status === "failed" : player?.error;
  const label = reading ? "narration" : "podcast";
  return (
    <div data-reader="" className="audio-controls audio-composer" role="group" aria-label={reading ? "Narration" : "Podcast"}>
      <button type="button" aria-label={`${playing ? "Pause" : "Play"} ${label}`} onClick={toggle}
        onMouseDown={e => e.preventDefault()}>{playing ? <Pause /> : <Play />}</button>
      <progress value={reading ? reading.active + 1 : elapsed} max={reading?.blocks.length ?? duration} aria-label={`${label} progress`} />
      <span dir="ltr">{failed ? "Unavailable" : reading ? `${reading.active + 1} / ${reading.blocks.length}` : clock(elapsed)}</span>
    </div>
  );
}

// Only an explicit return should move the rail. Playback and queue
// advancement must leave a reader browsing another card alone.
export function revealPlayingClip(section: HTMLElement) {
  const rail = section.querySelector<HTMLElement>(".pod-rail");
  const active = rail?.querySelector<HTMLElement>('[data-active="true"]');
  if (rail && active) rail.scrollTo({ left: active.offsetLeft, behavior: "instant" });
}

function Dock({ path }: { path: string }) {
  const { audio, player: p } = usePublisher();
  const { reading } = useReadingAudio();
  const [queue, setQueue] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const [announcement, announce] = useState("");
  const clip = p?.queue[p.index];
  useMediaSession(audio, reading || p?.error ? undefined : clip);

  const canQueue = !!p && !reading;
  useLayoutEffect(() => { setQueue(false); announce(""); }, [path, canQueue]);
  const visible = !!(reading || p);
  // The field and keyboard can outlive the last utterance or transport.
  const record = path.startsWith("/story/");
  useLayoutEffect(() => {
    if (!visible && !record) return;
    const root = document.documentElement.style;
    const view = window.visualViewport;
    // The visual viewport can shrink without a layout resize. Keep focus
    // above the keyboard and the fixed transport without moving a draft.
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement) || !el.closest("main") || el.closest('dialog, [role="dialog"]')) return;
        if (!visible || el.closest(".ask-inline")) return;
        const dock = document.querySelector(".audio-dock")?.getBoundingClientRect();
        const bounds = el.getBoundingClientRect();
        const bottom = dock?.height ? dock.top : view ? view.height + view.offsetTop : window.innerHeight;
        if (bounds.top >= 0 && bounds.top < window.innerHeight && bounds.bottom > bottom) {
          window.scrollBy(0, bounds.bottom - bottom + 12);
        }
      });
    };
    const resize = () => {
      const bottom = view?.scale === 1 ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
      root.setProperty("--audio-keyboard", bottom + "px");
      root.setProperty("--audio-height", (view?.height ?? window.innerHeight) + "px");
      // WebKit applies the extra keyboard clearance on the next frame.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    };
    // jumpTo focuses first, then announces the section before scrolling it.
    // A second scroll on the next frame would interrupt the native jump.
    const onSectionJump = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.contains(document.activeElement)) {
        cancelAnimationFrame(frame);
      }
    };
    resize();
    document.addEventListener("focusin", reveal);
    if (visible) document.addEventListener("prism-section-jump", onSectionJump);
    const viewport = view ?? window;
    viewport.addEventListener("resize", resize);
    view?.addEventListener("scroll", resize);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", reveal);
      document.removeEventListener("prism-section-jump", onSectionJump);
      viewport.removeEventListener("resize", resize);
      view?.removeEventListener("scroll", resize);
      root.removeProperty("--audio-keyboard");
      root.removeProperty("--audio-height");
    };
  }, [visible, record]);

  if (!audio || !visible) return null;
  if (reading) return (
    <div data-reader="" className="audio-dock audio-controls" role="region" aria-label="Read aloud">
      <ComposerAudio />
      <button type="button" aria-label="End reading" onClick={() => audio.stopReading()}><Close /></button>
    </div>
  );
  if (!p || !clip) return null;
  const sourcePath = `/story/${p.event}`;
  const elapsed = p.time - clip.start_s;
  const duration = p.end - clip.start_s;
  const toggle = p.playing ? audio.pause : audio.resume;
  const play = (
    <button type="button" className="audio-toggle" onClick={toggle} aria-label={p.playing ? "Pause" : p.error ? "Retry playback" : "Play"}>
      {p.playing ? <Pause /> : <Play />}
    </button>
  );
  const move = (from: number, to: number) => {
    audio.move(from, to);
    announce(`${p.queue[from].show.name} moved to ${to + 1} of ${p.queue.length}`);
  };
  return (
    <div data-reader="">
      <div data-reader="" className="audio-dock audio-controls" role="region" aria-label="Now playing">
        {play}
        <Link href={`${sourcePath}#heard`} prefetch={false} aria-label={`Return to ${clip.show.name} · ${clip.episode_title}`}
          onNavigate={event => {
            if (path !== sourcePath) return;
            const section = document.getElementById("heard");
            if (!section) return;
            revealPlayingClip(section);
            // A repeated fragment has no new destination. Reveal it now
            // without a second navigation that could undo manual scrolling.
            if (location.hash === "#heard" && !location.search) {
              event.preventDefault();
              section.scrollIntoView({ block: "start", behavior: "instant" });
            }
          }}>
          <strong className="truncate">{clip.show.name}</strong>
          <span dir="ltr">{clock(elapsed)} / {clock(duration)}</span>
        </Link>
        <button type="button" className="audio-next" aria-label="Next clip" disabled={p.index + 1 === p.queue.length} onClick={audio.next}><SkipNext /></button>
        <button type="button" ref={opener} aria-haspopup="dialog" aria-label="Playback queue" onClick={() => setQueue(true)}>Queue</button>
        <button type="button" aria-label="Close player" onClick={audio.close}><Close /></button>
        <progress value={elapsed} max={duration} aria-label="Clip progress" />
        {p.error && <span role="alert">{p.error}</span>}
      </div>
      {queue && (
        <ReaderSheet title="Playback queue" returnTo={opener} onClose={() => setQueue(false)}>
          <div className="audio-queue audio-controls">
            <div>
              {play}
              <span dir="ltr">{clock(elapsed)} / {clock(duration)}</span>
              <Speed label="Playback speed" rate={p.rate} change={value => audio.speed(value)} />
            </div>
            <input type="range" min={0} max={duration} step="any" value={elapsed} disabled={!!p.error}
              aria-label="Seek" aria-valuetext={`${clock(elapsed)} of ${clock(duration)}`}
              onChange={e => audio.seek(clip.start_s + Number(e.target.value))} />
            {p.error && <p role="alert">{p.error}</p>}
            <ol>
              {p.queue.map((item, i) => (
                <li key={clipKey(p.event, item)}>
                  <button type="button" aria-current={i === p.index ? "true" : undefined}
                    onClick={() => i === p.index ? toggle() : audio.select(p.event, p.queue, item)}>
                    <span className="sr-only">{i === p.index && p.playing ? "Pause" : "Play"}</span>
                    <strong className="truncate">{i + 1}. {item.show.name}</strong>
                    <span className="line-clamp-2">{item.episode_title}</span>
                    <span dir="ltr">{clock(item.start_s)}–{clock(item.end_s)}</span>
                  </button>
                  <button type="button" aria-label={`Move clip ${i + 1} up`} aria-disabled={!i} onClick={() => i && move(i, i - 1)}><ArrowUp /></button>
                  <button type="button" aria-label={`Move clip ${i + 1} down`} aria-disabled={i === p.queue.length - 1}
                    onClick={() => i + 1 < p.queue.length && move(i, i + 1)}><ArrowDown /></button>
                </li>
              ))}
            </ol>
            <span className="sr-only" role="status">{announcement}</span>
          </div>
        </ReaderSheet>
      )}
    </div>
  );
}
