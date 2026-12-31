"use client";

import { Ago } from "@/components/Ago";
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePublisher } from "./ReaderAudio";
import { clock as mmss, PODCAST_CLIPS, clipKey } from "@/lib/readerAudio";
export { clipShift, PODCAST_CLIPS } from "@/lib/readerAudio";
import type { ClipOut } from "@/lib/api";
import { clipTranscript } from "./clipTranscript";
import { detectScript, textAttrs } from "@/lib/languages";
import { ReaderSheet } from "./story/Sheet";
import { ArrowLeft, ArrowRight, ArrowUpRight, Headphones, Pause, Play, ReaderIcon } from "@/components/icons";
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
    const update = () => {
      const first = list.scrollLeft < 1;
      const last = list.scrollLeft + list.clientWidth >= list.scrollWidth - 1;
      setEdges(prev => prev.first === first && prev.last === last ? prev : { first, last });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [clips.length, eventId]);
  // ReaderAudio owns a single queue entry per source and interval. Preserve
  // every supplied card, even when a second credit uses the same recording.
  const { cards, queue } = useMemo(() => {
    if (!PODCAST_CLIPS) return { cards: [], queue: [] };
    const queue = clips.filter(canPlay);
    const seen = new Map<string, number>();
    const cards = clips.map(clip => {
      const source = clipKey(eventId, clip);
      const key = creditKey(source, clip);
      const occurrence = seen.get(key) ?? 0;
      seen.set(key, occurrence + 1);
      return { clip, source, credit: key, key: key + occurrence, transcript: clipTranscript(clip) };
    });
    return { cards, queue };
  }, [clips, eventId]);
  const [held, setHeld] = useState(() => new Set<string>());
  const setHold = useCallback((key: string, pause: boolean) => {
    setHeld(prev => {
      if (prev.has(key) === pause) return prev;
      const next = new Set(prev);
      if (pause) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  if (!PODCAST_CLIPS || !clips.length) return null;
  const playing = player?.event === eventId ? player.queue[player.index] : null;
  const source = playing && clipKey(eventId, playing);
  const credit = playing && source && creditKey(source, playing);
  const exact = credit ? cards.findIndex(card => card.credit === credit) : -1;
  const active = source && exact < 0 ? cards.findIndex(card => card.source === source) : exact;
  const current = cards[active];

  function browse(step: number) {
    const list = rail.current;
    if (!list) return;
    const stops = Array.from(list.children, card => Math.min((card as HTMLElement).offsetLeft, list.scrollWidth - list.clientWidth));
    const left = step > 0 ? stops.find(x => x > list.scrollLeft + 1) : stops.reverse().find(x => x < list.scrollLeft - 1);
    if (left != null) list.scrollTo({ left });
  }
  return (
    <div className="podcasts">
      <div className="pod-heading">
        <h2 id="heard-title">Podcasts <span>{clips.length}</span></h2>
        {clips.length > 1 && !(edges.first && edges.last) && (
          <div className="pod-nav">
            <button type="button" aria-label="Previous podcast card" aria-disabled={edges.first} onClick={() => browse(-1)}><ArrowLeft /></button>
            <button type="button" aria-label="Next podcast card" aria-disabled={edges.last} onClick={() => browse(1)}><ArrowRight /></button>
          </div>
        )}
      </div>
      <div className="pod-info">
        {(!current || !player?.playing) && (
          <span>{clips.length === 1 ? "From the original episode" : "From the original episodes"}</span>
        )}
        {current && player && (
          <>
            {clips.length > 1 && (
              <button type="button" title="Return to active clip" onClick={() => rail.current?.children[active].scrollIntoView({ block: "nearest", inline: "start" })}>
                {player.error ? "Unavailable" : player.playing ? "Playing" : "Paused"} · {active + 1} of {clips.length}
              </button>
            )}
            {player.playing && player.time < current.clip.end_s && !!current.transcript.cues.length && (
              <FollowAudio held={held.has(current.key)} hold={value => setHold(current.key, value)} />
            )}
            {player.freeRun ? <span>Full episode mode</span> : player.playing && (
              <button type="button" onClick={() => audio?.keepListening()}>Keep listening</button>
            )}
          </>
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
          next.querySelector<HTMLElement>(".pod-play, .pod-text")?.focus();
        }}>
        {cards.map((card, i) => (
          <ClipCard key={card.key} card={card} held={held.has(card.key)} setHold={setHold}
            eventId={eventId} queue={queue} audio={audio} current={i === active ? player : null}
            time={audio?.position(eventId, card.clip) ?? card.clip.start_s} />
        ))}
      </ol>
    </div>
  );
}

// Several real cues can fall within one displayed second.
function cueTime(start: number) {
  const [, fraction] = String(start).split(".");
  return mmss(Math.floor(start)) + (fraction ? "." + fraction : "");
}

function creditKey(source: string, clip: ClipOut) {
  return JSON.stringify([source, clip.show.slug, clip.episode_url, clip.episode_title]);
}

function canPlay(clip: ClipOut) {
  return !!clip.audio_url?.trim() && clip.start_s >= 0 && clip.end_s > clip.start_s && Number.isFinite(clip.end_s);
}

type Publisher = ReturnType<typeof usePublisher>;
const ClipCard = memo(function ClipCard({ card, held, setHold, eventId, audio, queue, current, time }: {
  card: { key: string; source: string; clip: ClipOut; transcript: ReturnType<typeof clipTranscript> };
  held: boolean; setHold: (key: string, pause: boolean) => void;
  eventId: string; queue: ClipOut[]; audio: Publisher["audio"]; current: Publisher["player"]; time: number;
}) {
  const [expanded, setExpanded] = useState(false);
  // Scrubbing an inactive card previews a starting point. Only Play or
  // choosing an actual word can replace the publisher in the shared player.
  const [preview, setPreview] = useState<number>();
  const opener = useRef<HTMLButtonElement>(null);
  const { clip, transcript } = card;
  if (current && preview !== undefined) setPreview(undefined);
  const playable = canPlay(clip);
  const { show, episode_title: title, start_s: start, end_s: end } = clip;
  const play = (at?: number) => {
    // Keep the chosen credit if the transport collapses duplicate identities.
    const selected = queue.map(item => clipKey(eventId, item) === card.source ? clip : item);
    audio?.select(eventId, selected, clip, at);
  };
  const position = Math.min(preview ?? time, end);
  const seek = (at: number) => current && !current.error ? audio?.seek(at) : setPreview(at);
  const toggle = playable && (
    <button type="button" className="pod-play" onClick={() => current?.playing ? audio?.pause() : play(preview)}
      aria-label={`${current?.playing ? "Pause" : current?.error ? "Retry" : "Play"} the clip from ${show.name} · ${title}`}>
      {current?.error ? "Retry" : current?.playing ? <Pause /> : <Play />}
    </button>
  );
  const range = (
    <span className="pod-clock" dir="ltr"><span className="sr-only">Transcript </span>{mmss(start)}–{mmss(end)}</span>
  );
  const timeline = playable ? (
    <div className="pod-timeline" dir="ltr">
      {position === start ? range : <span className="pod-clock">{mmss(position)}/{mmss(end)}</span>}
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
        <b style={{ width: `${100 * (position - start) / (end - start)}%` }} />
        {transcript.markers.map(mark => <i key={mark} style={{ left: `${100 * (mark - start) / (end - start)}%` }} />)}
      </span>
    </div>
  ) : range;
  const transcriptProps = {
    transcript, title, time: current || preview != null || time > start ? position : null,
    playing: !!current?.playing && time < end, onPlay: playable ? play : undefined,
  };
  const episode = clip.episode_url && (
    <a className={playable ? "pod-link" : "pod-play"} href={clip.episode_url} target="_blank"
      rel="noopener noreferrer" aria-label={`Full episode · ${title}`}>
      {playable && title}<ArrowUpRight size={playable ? 14 : 20} />
    </a>
  );
  return (
    <li className="pod-card" data-active={!!current} aria-label={title}>
      <div className="pod-head">
        <ShowArt key={show.art_url} show={show} />
        <div>
          <strong {...textAttrs(detectScript(show.name))}>{show.name}</strong>
          {show.publisher && <> · <bdi {...textAttrs(detectScript(show.publisher))}>{show.publisher}</bdi></>}
          {clip.published_at && <> · <Ago iso={clip.published_at} /></>}
          <h3 {...textAttrs(detectScript(title))}>{playable && episode ? episode : title}</h3>
        </div>
        {toggle || episode}
      </div>
      {transcript.text ? (
        <Transcript {...transcriptProps} onExpand={() => setExpanded(true)} opener={opener} clock={timeline}
          follow={{ held, hold: value => setHold(card.key, value) }} />
      ) : <><p>Transcript unavailable</p>{timeline}</>}
      {!playable && !episode && <p>Audio unavailable</p>}
      {current?.error && <p>{current.error}</p>}
      {expanded && (
        <ReaderSheet title="Full transcript" returnTo={opener} onClose={() => setExpanded(false)}>
          <div className="pod-head"><h3 {...textAttrs(detectScript(title))}>{title}</h3>{toggle}</div>
          <Transcript {...transcriptProps} error={current?.error} clock={range} />
        </ReaderSheet>
      )}
    </li>
  );
});

function ShowArt({ show }: { show: ClipOut["show"] }) {
  const art = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    // A cached error can precede hydration.
    if (art.current?.complete && !art.current.naturalWidth) setBroken(true);
  }, []);
  if (!show.art_url || broken) return <span className="pod-art" aria-hidden><Headphones /></span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={art} src={show.art_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="pod-art" onError={() => setBroken(true)} />
  );
}

type Follow = { held: boolean; hold: (held: boolean) => void };

function FollowAudio({ held, hold }: Follow) {
  return (
    <button type="button" onClick={() => hold(!held)}>
      {held ? "Follow audio" : "Stop following audio"}
    </button>
  );
}

function Transcript({ transcript, time, title, playing, onPlay, onExpand, opener, error, clock, follow }: {
  clock: React.ReactNode; follow?: Follow;
  transcript: ReturnType<typeof clipTranscript>; time: number | null; title: string; playing: boolean; error?: string;
  onPlay?: (at: number) => void; onExpand?: () => void; opener?: React.RefObject<HTMLButtonElement | null>;
}) {
  const { cues, tail, text } = transcript;
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [paused, pause] = useState(false);
  const { held, hold } = follow ?? { held: paused, hold: pause };
  const [selected, select] = useState<number | null>(null);
  const choosing = selected !== null;
  const contact = useRef<{ x: number; y: number; target: EventTarget } | null>(null);
  const frame = useRef<{ id: number; end: number } | null>(null);
  function stopSlide() {
    if (frame.current) cancelAnimationFrame(frame.current.id);
    frame.current = null;
  }
  function suspend() {
    stopSlide();
    hold(true);
  }
  const said = time === null ? -1 : cues.findLastIndex(cue => cue.start <= time);

  // Only direct keyboard or pointer selection can move word focus.
  useLayoutEffect(() => {
    if (selected !== null) box.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, [selected]);

  useEffect(() => stopSlide, []);

  // Measure after ReaderSheet opens. Only the transcript moves. A new cue on
  // the same line must not restart a slide already headed for that line.
  useEffect(() => {
    const el = box.current;
    if (!el || choosing || held) return stopSlide();
    const word = el.querySelector<HTMLElement>('[data-said="true"]');
    if (!word) {
      stopSlide();
      el.scrollTop = 0;
      return;
    }
    const start = el.scrollTop;
    const rect = word.getBoundingClientRect();
    const y = rect.top - el.getBoundingClientRect().top;
    const end = Math.max(0, Math.min(start + y - 30, el.scrollHeight - el.clientHeight));
    if (playing && frame.current && Math.abs(frame.current.end - end) < 1) return;
    if (y >= 0 && y < el.clientHeight - Math.max(32, rect.height)) return stopSlide();
    stopSlide();
    if (!playing || Math.abs(end - start) < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.scrollTop = end;
      return;
    }
    const began = performance.now();
    const slide = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / 190));
      el.scrollTop = start + (end - start) * (1 - (1 - t) ** 3);
      frame.current = t < 1 ? { id: requestAnimationFrame(slide), end } : null;
    };
    frame.current = { id: requestAnimationFrame(slide), end };
  }, [said, held, choosing, playing, error]);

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
      <div className="pod-text" ref={box} tabIndex={choosing ? undefined : 0} data-choosing={choosing}
        role="region" aria-label={`Transcript · ${title}`} {...textAttrs(detectScript(text))}
        onWheel={event => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) suspend(); }}
        onPointerDown={event => {
          if (choosing) return;
          stopSlide();
          const selection = window.getSelection();
          if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) {
            contact.current = null;
            return suspend();
          }
          contact.current = { x: event.clientX, y: event.clientY, target: event.target };
        }}
        onPointerMove={event => {
          const from = contact.current;
          if (!from || !event.buttons) return;
          const dx = event.clientX - from.x, dy = event.clientY - from.y;
          if (Math.hypot(dx, dy) > 8) {
            contact.current = null;
            if (Math.abs(dy) > Math.abs(dx) || event.pointerType === "mouse") suspend();
          }
        }}
        onPointerCancel={() => { contact.current = null; suspend(); }}
        onPointerUp={() => { if (!window.getSelection()?.isCollapsed) suspend(); }}
        // A tap on continuous text is a shortcut to the same large word
        // buttons below. Never expand inline hit areas into adjacent words.
        onClick={event => {
          if (choosing || !onPlay) return;
          const from = contact.current;
          contact.current = null;
          const target = event.target as HTMLElement;
          if (!from || from.target !== target || target.dataset.at === undefined ||
              Math.hypot(event.clientX - from.x, event.clientY - from.y) > 9 || !window.getSelection()?.isCollapsed) return;
          hold(false);
          onPlay(Number(target.dataset.at));
        }}
        onKeyDown={event => {
          if (!choosing) {
            if (["ArrowDown", "ArrowUp", "Home", "End", "PageUp", "PageDown", " "].includes(event.key)) suspend();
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
                aria-label={`Play from ${word} at ${cueTime(start)}`}
                onClick={() => { done(); hold(false); onPlay?.(start); }}>{word}</button>
            ) : (
              <span className={i <= said ? "clip-word-said" : "clip-word"} data-said={i === said} data-at={onPlay && start}
                aria-current={i === said && time !== null && time < end ? "time" : undefined}>{word}</span>
            )}
          </Fragment>
        ))}
        {tail}
      </div>
      <div className="pod-tools">
        {clock}
        {onPlay && !!cues.length && (
          <button type="button" ref={toggle} aria-pressed={choosing}
            onClick={() => choosing ? done() : choose()}>
            {choosing ? "Done" : "Seek by word"}
          </button>
        )}
        {onExpand && <button type="button" ref={opener} aria-haspopup="dialog" aria-label={`Transcript · ${title}`} onClick={onExpand}>
          Transcript <ReaderIcon name="transcript" size={14} />
        </button>}
      </div>
      {!follow && playing && !!cues.length && !choosing && <FollowAudio held={held} hold={hold} />}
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
