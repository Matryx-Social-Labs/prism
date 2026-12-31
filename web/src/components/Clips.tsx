"use client";

import { Ago } from "@/components/Ago";
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePublisher } from "./ReaderAudio";
import { clock as mmss, PODCAST_CLIPS, clipKey } from "@/lib/readerAudio";
export { clipShift, PODCAST_CLIPS } from "@/lib/readerAudio";
import type { ClipOut } from "@/lib/api";
import { clipTranscript } from "./clipTranscript";
import { detectScript, textAttrs } from "@/lib/languages";
import { ReaderSheet } from "./story/Sheet";
import { SectionHead } from "./SectionHead";
import { ArrowLeft, ArrowRight, ArrowUpRight, Headphones, Pause, Play } from "@/components/icons";
import "./clips.css";

/** The record only projects the shared transport onto its own clips. */
export function Clips({ eventId, clips }: { eventId: string; clips: ClipOut[] }) {
  const { audio, player } = usePublisher();
  const rail = useRef<HTMLOListElement>(null);
  // On return Next resolves the fragment before the record's client-only
  // rows above it have settled. Yield immediately to the reader.
  useEffect(() => {
    if (location.hash !== "#heard" || audio?.playback()?.event !== eventId) return;
    const target = document.getElementById("heard");
    const record = target?.closest("article");
    if (!target || !record) return;
    // Reveal the playing card once on return. Queue advance must never
    // move a reader who has since browsed elsewhere on the rail.
    const current = rail.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (current && rail.current) rail.current.scrollTo({ left: current.offsetLeft, behavior: "instant" });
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
  const [edges, setEdges] = useState({ first: true, last: false });
  useEffect(() => {
    const list = rail.current;
    if (!list || clips.length < 2) return;
    const update = () => setEdges({
      first: list.scrollLeft < 1,
      last: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
    });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [clips.length, eventId]);
  const queue = useMemo(() => clips.filter(canPlay), [clips]);
  if (!PODCAST_CLIPS || !clips.length) return null;
  const playing = player?.event === eventId ? player.queue[player.index] : null;
  const active = playing ? clips.findIndex(c => clipKey(eventId, c) === clipKey(eventId, playing)) : -1;
  const shows = new Set(clips.map(c => c.show.slug)).size;
  function browse(step: number) {
    const list = rail.current;
    if (!list) return;
    const stops = Array.from(list.children, card => Math.min((card as HTMLElement).offsetLeft, list.scrollWidth - list.clientWidth));
    const left = step > 0 ? stops.find(x => x > list.scrollLeft + 1) : stops.reverse().find(x => x < list.scrollLeft - 1);
    if (left != null) list.scrollTo({ left });
  }
  return (
    <div className="podcasts">
      <SectionHead id="heard-title" title="From podcasts" right={clips.length > 1 && !(edges.first && edges.last) && (
        <div className="pod-nav">
          <button type="button" aria-label="Previous podcast card" aria-disabled={edges.first} onClick={() => browse(-1)}><ArrowLeft /></button>
          <button type="button" aria-label="Next podcast card" aria-disabled={edges.last} onClick={() => browse(1)}><ArrowRight /></button>
        </div>
      )} />
      <div className="pod-info">
        <span>{shows} {shows === 1 ? "show" : "shows"} · Original episodes</span>
        {active >= 0 && clips.length > 1 && (
          <button type="button" title="Return to active clip" onClick={() => rail.current?.children[active].scrollIntoView({ block: "nearest", inline: "start" })}>
            {player?.error ? "Unavailable" : player?.playing ? "Playing" : "Paused"} · {active + 1} of {clips.length}
          </button>
        )}
      </div>
      <ol className="pod-rail" aria-label="Podcast clips" key={eventId} ref={rail}
        onKeyDown={event => {
          const target = event.target as HTMLElement;
          if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
            !target.matches("button, a") || target.closest("dialog, .pod-text")) return;
          const card = target.closest("li");
          const next = event.key === "ArrowRight" ? card?.nextElementSibling
            : event.key === "ArrowLeft" ? card?.previousElementSibling
            : event.key === "Home" ? event.currentTarget.firstElementChild
            : event.key === "End" ? event.currentTarget.lastElementChild : null;
          if (!next) return;
          event.preventDefault();
          next.querySelector<HTMLElement>("button, a, [tabindex]")?.focus();
        }}>
        {clips.map((clip, i) => (
          <ClipCard key={canPlay(clip) ? clipKey(eventId, clip) : i}
            eventId={eventId} clip={clip} queue={queue} audio={audio} current={i === active ? player : null}
            time={audio?.position(eventId, clip) ?? clip.start_s} />
        ))}
      </ol>
    </div>
  );
}

function canPlay(clip: ClipOut) {
  return !!clip.audio_url?.trim() && clip.start_s >= 0 && clip.end_s > clip.start_s && Number.isFinite(clip.end_s);
}

type Publisher = ReturnType<typeof usePublisher>;
const ClipCard = memo(function ClipCard({ clip, eventId, audio, queue, current, time }: {
  clip: ClipOut; eventId: string; queue: ClipOut[]; audio: Publisher["audio"]; current: Publisher["player"]; time: number;
}) {
  const [expanded, setExpanded] = useState(false);
  // Scrubbing an inactive card previews a starting point. Only Play or
  // choosing an actual word can replace the publisher in the shared player.
  const [preview, setPreview] = useState<number>();
  const opener = useRef<HTMLButtonElement>(null);
  const transcript = useMemo(() => clipTranscript(clip), [clip]);
  if (current && preview !== undefined) setPreview(undefined);
  const playable = canPlay(clip);
  const { show, episode_title: title, start_s: start, end_s: end } = clip;
  const play = (at?: number) => audio?.select(eventId, queue, clip, at);
  const position = Math.min(preview ?? time, end);
  const seek = (at: number) => current && !current.error ? audio?.seek(at) : setPreview(at);
  const toggle = playable && (
    <button type="button" className="pod-play" onClick={() => current?.playing ? audio?.pause() : play(preview)}
      aria-label={`${current?.playing ? "Pause" : current?.error ? "Retry" : "Play"} the clip from ${show.name} · ${title}`}>
      {current?.error ? "Retry" : current?.playing ? <Pause /> : <Play />}
    </button>
  );
  const transcriptProps = {
    transcript, title, time: current || preview != null || time > start ? position : null,
    playing: !!current?.playing && time < end, onPlay: playable ? play : undefined,
  };
  return (
    <li className="pod-card" data-active={!!current} aria-label={title}>
      <div className="pod-head">
        <ShowArt key={show.art_url} show={show} />
        <div>
          <strong {...textAttrs(detectScript(show.name))}>{show.name}</strong>
          <h3 {...textAttrs(detectScript(title))}>{title}</h3>
        </div>
        {toggle}
      </div>
      <p className="pod-credit">
        {show.publisher && <><bdi {...textAttrs(detectScript(show.publisher))}>{show.publisher}</bdi> · </>}
        <Ago iso={clip.published_at} />
      </p>
      <div className="pod-info">
        <span className="pod-clock" dir="ltr"><span className="sr-only">Transcript </span>{mmss(start)}–{mmss(end)}</span>
        {clip.episode_url && (
          <a href={clip.episode_url} target="_blank" rel="noopener noreferrer">Full episode <ArrowUpRight size={14} /></a>
        )}
      </div>
      {transcript.text ? (
        <Transcript {...transcriptProps} onExpand={() => setExpanded(true)} opener={opener} />
      ) : <p>Transcript unavailable</p>}
      {playable ? (
        <div className="pod-timeline" dir="ltr">
          <div>
            <input type="range" min={start} max={end} step="any" value={position}
              disabled={!!current?.error}
              title={transcript.markers.length ? "Shift + Left or Right to seek by sentence" : undefined}
              aria-label={`Seek in ${title}`} aria-valuetext={`${mmss(position)} of ${mmss(end)}`}
              onChange={event => seek(event.target.valueAsNumber)}
              onKeyDown={event => {
                if (!transcript.markers.length || !event.shiftKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
                event.preventDefault();
                const marks = transcript.markers;
                seek(event.key === "ArrowLeft"
                  ? marks.filter(t => t < position).at(-1) ?? start
                  : marks.find(t => t > position) ?? end);
              }} />
            <span aria-hidden>
              {transcript.markers.map(mark => <i key={mark} style={{ left: `${100 * (mark - start) / (end - start)}%` }} />)}
            </span>
          </div>
          <span className="pod-clock">{mmss(position)}</span>
        </div>
      ) : <p>Audio unavailable</p>}
      {current?.error && <p>{current.error}</p>}
      {current?.freeRun ? <p>Full episode mode</p> : current?.playing && (
        <button type="button" onClick={() => audio?.keepListening()}>Keep listening</button>
      )}
      {expanded && (
        <ReaderSheet title="Full transcript" returnTo={opener} onClose={() => setExpanded(false)}>
          <div className="pod-head"><h3 {...textAttrs(detectScript(title))}>{title}</h3>{toggle}</div>
          <Transcript {...transcriptProps} error={current?.error} />
        </ReaderSheet>
      )}
    </li>
  );
});

function ShowArt({ show }: { show: ClipOut["show"] }) {
  const [broken, setBroken] = useState(false);
  if (!show.art_url || broken) return <span className="pod-art" aria-hidden><Headphones /></span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={show.art_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="pod-art" onError={() => setBroken(true)} />
  );
}

function Transcript({ transcript, time, title, playing, onPlay, onExpand, opener, error }: {
  transcript: ReturnType<typeof clipTranscript>; time: number | null; title: string; playing: boolean; error?: string;
  onPlay?: (at: number) => void; onExpand?: () => void; opener?: React.RefObject<HTMLButtonElement | null>;
}) {
  const { cues, tail, text } = transcript;
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [held, hold] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const choosing = selected !== null;
  const said = time === null ? -1 : cues.reduce((last, cue, i) => cue.start <= time ? i : last, -1);

  // Only direct keyboard or pointer selection can move word focus.
  useLayoutEffect(() => {
    if (selected !== null) box.current?.querySelectorAll("button")[selected]?.focus();
  }, [selected]);

  // ReaderSheet opens the native dialog in its parent layout effect. Wait
  // for that before measuring, even when a paused clock never ticks again.
  useEffect(() => {
    const el = box.current;
    if (!el || choosing || held) return;
    if (said < 0) {
      el.scrollTop = 0;
      return;
    }
    const word = el.querySelector<HTMLElement>('[data-said="true"]');
    if (word) {
      const offset = word.getBoundingClientRect().top - el.getBoundingClientRect().top;
      el.scrollTop += offset + (word.offsetHeight - el.clientHeight) / 2;
    }
  }, [said, held, choosing, error]);

  function choose() {
    const el = box.current;
    if (held && el) {
      const top = el.getBoundingClientRect().top;
      const visible = Array.from(el.querySelectorAll("[data-said]")).findIndex(word => word.getBoundingClientRect().top >= top);
      if (visible >= 0) return select(visible);
    }
    select(Math.max(0, said));
  }

  function done() {
    select(null);
    toggle.current?.focus();
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="pod-tools">
        {onPlay && !!cues.length && (
          <button type="button" ref={toggle} aria-pressed={choosing}
            onClick={() => choosing ? done() : choose()}>
            {choosing ? "Done" : "Seek by word"}
          </button>
        )}
        {playing && !!cues.length && !choosing && (
          <button type="button" className="pod-follow" onClick={() => hold(!held)}>
            {held ? "Follow audio" : "Stop following audio"}
          </button>
        )}
        {onExpand && <button type="button" ref={opener} aria-haspopup="dialog" onClick={onExpand}>Full text</button>}
      </div>
      <div className="pod-text" ref={box} tabIndex={choosing ? undefined : 0} data-choosing={choosing}
        role="region" aria-label={`Transcript · ${title}`} {...textAttrs(detectScript(text))}
        onWheel={() => hold(true)} onTouchMove={() => hold(true)} onPointerDown={() => !choosing && hold(true)}
        onKeyDown={event => {
          if (!choosing) {
            if (["ArrowDown", "ArrowUp", "Home", "End", "PageUp", "PageDown", " "].includes(event.key)) hold(true);
            return;
          }
          const next: Record<string, number> = {
            Home: 0, End: cues.length - 1, ArrowLeft: selected - 1, ArrowRight: selected + 1,
            ArrowUp: selected - 1, ArrowDown: selected + 1,
          };
          if (event.key === "Escape") {
            event.preventDefault();
            done();
          } else if (event.key in next) {
            event.preventDefault();
            select(Math.max(0, Math.min(next[event.key], cues.length - 1)));
          }
        }}>
        {cues.map(({ before, word, start, end }, i) => (
          <Fragment key={i}>
            {before}
            {choosing ? (
              <button type="button" tabIndex={selected === i ? 0 : -1} onFocus={() => select(i)}
                aria-label={`Play from ${word} at ${mmss(start)}`}
                onClick={() => { done(); hold(false); onPlay?.(start); }}>{word}</button>
            ) : (
              <span className={i <= said ? "clip-word-said" : "clip-word"} data-said={i === said}
                aria-current={i === said && time !== null && time < end ? "time" : undefined}>{word}</span>
            )}
          </Fragment>
        ))}
        {tail}
      </div>
    </>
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
