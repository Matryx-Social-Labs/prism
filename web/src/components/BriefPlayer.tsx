"use client";

import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LensMeta } from "@/lib/lenses";
import type { EntityOut, SpeakerClaims } from "@/lib/api";
import { EntityText } from "@/components/EntityText";
import { sentences } from "@/lib/sentences";
import { ChevronRight, Headphones, Pause, Play } from "@/components/icons";
import { markBlocks } from "@/lib/entities";
import { useSwipe } from "./reading/TimelinePane";
import { ReaderSheet } from "./story/Sheet";
import { Speed, usePauseTarget, useReadingAudio } from "./ReaderAudio";

export function useNarration(parts: Part[], resetKey: string, currentVisit: () => boolean) {
  const { audio, reading } = useReadingAudio();
  const owner = useMemo(() => Symbol(resetKey), [resetKey]);
  const [supported, setSupported] = useState(false);
  const [rate, setRate] = useState(1);
  const queue = useRef(parts);
  const [playing, setPlaying] = useState<Pick<Part, "index" | "start">[]>([]);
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
    queue,
    spoken: mine && mine.status !== "failed" ? playing[mine.active] : undefined,
    total: mine ? playing.length : parts.length,
    rate,
    change: (value: number) => {
      setRate(value);
      if (mine) audio?.readingSpeed(value);
    },
    toggle: () => {
      if (!supported || !currentVisit() || !audio) return;
      if (audio.narration()?.owner === owner) audio.toggleReading();
      else {
        // Keep the running voice bound to its original text across reflow.
        setPlaying(queue.current.map(({ index, start }) => ({ index, start })));
        audio.read({ owner, blocks: queue.current.map(p => p.text), active: 0, rate, status: "playing" });
      }
    },
    stop: () => audio?.stopReading(owner),
  };
}

// The speech splitter can join abbreviations across lines. Keep the author's
// breaks, and give each sentence (including supplied points) a stable address.
type Part = { index: number; paragraph: number; text: string; start: number; point: boolean; gap?: string };

export function briefParts(text: string, points: string[] = []) {
  const parts: Part[] = [];
  const paragraphs = text.split(/[\r\n\u2028\u2029]+/);
  paragraphs.forEach((line, paragraph) => {
    let end = 0;
    for (const text of sentences(line)) {
      const at = line.indexOf(text, end);
      const gap = at === end ? "" : " ";
      parts.push({ index: parts.length, paragraph, text, start: 0, point: false, gap });
      end = (at < 0 ? end : at) + text.length;
    }
  });
  points.forEach((text, i) => parts.push({ index: parts.length, paragraph: paragraphs.length + i, text, start: 0, point: true }));
  return parts;
}

function groups(parts: Part[]) {
  const result: Part[][] = [];
  for (const part of parts) {
    const last = result.at(-1);
    if (last?.[0].paragraph === part.paragraph) last.push(part);
    else result.push([part]);
  }
  return result;
}

// Only an oversized sentence needs finer breaks. Search word ends first.
// For unspaced scripts and long identifiers, never divide a grapheme.
function fittingPrefix(text: string, fits: (prefix: string) => boolean) {
  function search(ends: number[]) {
    let lo = 0, hi = ends.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (fits(text.slice(0, ends[mid]))) lo = mid + 1;
      else hi = mid;
    }
    return ends[lo - 1];
  }

  const words = Array.from(text.matchAll(/\S+\s*/gu), m => m.index + m[0].length);
  const end = search(words);
  if (end || typeof Intl.Segmenter !== "function") return end ?? words[0];
  const token = text.slice(0, words[0]);
  const glyphs = Array.from(new Intl.Segmenter().segment(token), g => g.index + g.segment.length);
  return search(glyphs) ?? glyphs[0];
}

// Measure plain text only, at the actual column width and font size. No
// off-page actions, duplicate entity cards or clipping of the visible page.
function paginate(probe: HTMLElement, parts: Part[], general: string, heading: string) {
  const pages: Part[][] = [];
  const limit = probe.getBoundingClientRect().height;
  const sample = document.createElement("div");
  probe.append(sample);
  function add(tag: string, text: string, className = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.dir = "auto";
    node.textContent = text;
    sample.append(node);
    return node;
  }
  // Size from public prose alone. Never reserve the tallest specialist seen.
  for (const line of general.split(/[\r\n\u2028\u2029]+/)) if (line.trim()) add("p", line);
  const natural = sample.getBoundingClientRect().height;
  // Allow at most one more line for a different sentence break. A point
  // needs room for its heading too, even when General was only a line.
  const lineHeight = parseFloat(getComputedStyle(probe).lineHeight) || 0;
  const floor = parts.some(p => p.point) ? 4 * lineHeight : 0;
  const height = Math.min(limit, Math.max(floor, natural ? natural + lineHeight : limit));
  sample.replaceChildren();
  let page: Part[] = [];
  const next = () => {
    if (page.length) pages.push(page);
    page = [];
    sample.replaceChildren();
  };
  const fits = () => sample.getBoundingClientRect().height <= height + 0.5;
  for (const group of groups(parts)) {
    const point = group[0].point;
    function paragraph() {
      if (point && !page.at(-1)?.point) add("h3", heading, "p-eyebrow");
      return add(point ? "div" : "p", "", point ? "brief-point" : "");
    }
    let node = paragraph();
    const text = group.map(p => (p.gap ?? "") + p.text).join("");
    node.textContent = text;
    if (page.length && !fits()) {
      next();
      node = paragraph();
      node.textContent = text;
    }
    if (fits()) {
      page.push(...group);
      continue;
    }
    // An entire paragraph may exceed one page. Prefer sentence boundaries.
    node.textContent = "";
    for (let part of group) {
      node.textContent += (node.textContent ? part.gap ?? "" : "") + part.text;
      if (page.length && !fits()) {
        next();
        node = paragraph();
        node.textContent = part.text;
      }
      while (!fits() && part.text.length > 1) {
        const { text, start } = part;
        const n = fittingPrefix(text, prefix => {
          node.textContent = prefix;
          return fits();
        });
        if (!n || n === text.length) break;
        page.push({ ...part, text: text.slice(0, n) });
        next();
        node = paragraph();
        part = { ...part, text: text.slice(n), start: start + n };
        node.textContent = part.text;
      }
      page.push(part);
    }
  }
  next();
  sample.remove();
  return { parts, pages, height };
}

export function BriefText({
  parts, narration, pointsHeading, entities, claims, general, multiple, meta, positions,
}: {
  parts: Part[];
  narration?: ReturnType<typeof useNarration>;
  pointsHeading: string;
  entities: EntityOut[];
  claims: SpeakerClaims[];
  general: string;
  multiple: boolean;
  meta: LensMeta;
  positions: React.RefObject<Map<string, number>>;
}) {
  const probe = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [full, setFull] = useState(false);
  const [measured, setMeasured] = useState<ReturnType<typeof paginate>>();
  const layout = measured?.parts === parts ? measured : undefined;
  const [cursor, setCursor] = useState(0);
  const leaf = useRef<HTMLDivElement>(null);
  const pages = layout?.pages.length ? layout.pages : [parts];
  const count = pages.length;
  const page = Math.min(cursor, count - 1);
  const active = narration?.spoken;
  const queue = narration?.queue;

  useLayoutEffect(() => {
    if (queue) setCursor(positions.current.get(meta.slug) ?? 0);
  }, [meta.slug, positions, queue]);

  useLayoutEffect(() => {
    const el = probe.current!;
    let size = "";
    const measure = () => {
      const key = `${el.clientWidth}:${el.clientHeight}`;
      if (!el.clientWidth || !el.clientHeight || size === key) return;
      size = key;
      setMeasured(paginate(el, parts, general, pointsHeading));
    };
    const fonts = () => { size = ""; measure(); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts?.addEventListener("loadingdone", fonts);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", fonts);
    };
  }, [parts, general, pointsHeading]);

  useLayoutEffect(() => {
    if (queue) queue.current = layout?.pages.flat() ?? parts;
  }, [layout, parts, queue]);

  useLayoutEffect(() => {
    if (!active || !layout) return;
    const next = layout.pages.findIndex(group => group.some(part =>
      part.index === active.index && part.start <= active.start && active.start < part.start + part.text.length));
    if (next >= 0) setCursor(next);
  }, [layout, active]);

  function turn(delta: number) {
    const next = page + delta;
    if (next < 0 || next >= count) return;
    if (queue) positions.current.set(meta.slug, next);
    setCursor(next);
    const el = leaf.current;
    if (el?.animate && !el.matches(":focus-visible") && !el.closest(".p-reduce") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.getAnimations().forEach(a => a.cancel());
      el.animate([{ transform: `translateX(${delta * 12}px)`, opacity: .66 }, { transform: "none", opacity: 1 }],
        { duration: 200, easing: "cubic-bezier(.18,.8,.24,1)" });
    }
  }
  const swipe = useSwipe(delta => {
    if (window.getSelection()?.isCollapsed) turn(leaf.current?.matches(":dir(rtl)") ? -delta : delta);
  });

  const marked = useMemo(() => markBlocks(parts.map(p => p.text), entities), [parts, entities]);
  function block({ index, start, text }: Part) {
    let segments = marked[index];
    if (text !== parts[index].text) {
      let offset = 0;
      segments = segments.map(segment => {
        const from = offset;
        offset += segment.text.length;
        return { ...segment, text: segment.text.slice(Math.max(0, start - from), Math.max(0, start + text.length - from)) };
      }).filter(segment => segment.text);
    }
    return <span data-spoken={active?.index === index || undefined}>
      <EntityText text={text} entities={entities} claims={claims} segments={segments} />
    </span>;
  }

  function transcript(visible: Part[]) {
    const points = visible.filter(p => p.point);
    return <>
      {groups(visible.filter(p => !p.point)).map(group => (
        <p key={group[0].index} dir="auto">
          {group.map((part, i) => <Fragment key={part.index}>{i > 0 && part.gap}{block(part)}</Fragment>)}
        </p>
      ))}
      {points.length > 0 && <>
        <h3 className="p-eyebrow">{pointsHeading}</h3>
        <ul>
          {points.map(part => <li className="brief-point" key={part.index} dir="auto">{block(part)}</li>)}
        </ul>
      </>}
    </>;
  }

  const note = meta.slug === "reader" && parts.some(p => p.point) && (
    <p className="reader-meta">The points restate the reports; where one says why it matters, that is Prism&apos;s reading, not a reported fact.</p>
  );
  return <div className="brief-book" onKeyDown={event => {
    if (count < 2 || full || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const forward = event.currentTarget.matches(":dir(rtl)") ? "ArrowLeft" : "ArrowRight";
    turn(event.key === forward ? 1 : -1);
  }}>
    <div className="brief-stage">
      <div ref={probe} aria-hidden inert className="brief-prose brief-probe" />
      <div className="brief-prose brief-leaf" ref={leaf} style={{ minHeight: (multiple && general) || count > 1 ? layout?.height : undefined }}
        role={count > 1 ? "group" : undefined} tabIndex={count > 1 ? 0 : undefined}
        aria-label={count > 1 ? "Brief pages" : undefined}
        {...swipe}
        onTouchStart={event => {
          if ((event.target as Element).closest("a,button")) swipe.onTouchCancel();
          else swipe.onTouchStart(event);
        }}
      >{transcript(pages[page])}</div>
    </div>
    {(multiple || count > 1) && <div className="brief-pages">
      <button type="button" ref={opener} aria-haspopup="dialog" onClick={() => setFull(true)}>
        <svg aria-hidden width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round">
          <path d="M2.5 6V2.5H6M10 2.5h3.5V6m0 4v3.5H10M6 13.5H2.5V10" />
        </svg>
        {count > 1 ? "Read full brief" : "Reading view"}
      </button>
      {count > 1 && <div>
        <button type="button" aria-label="Previous brief page" aria-disabled={page === 0} onClick={() => turn(-1)}><ChevronRight size={18} className="rotate-180" /></button>
        <span aria-live="polite" aria-atomic="true">{page + 1} / {count}</span>
        <button type="button" aria-label="Next brief page" aria-disabled={page === count - 1} onClick={() => turn(1)}><ChevronRight size={18} /></button>
      </div>}
    </div>}
    {note}
    {full && <ReaderSheet title={`${meta.short} reading`} returnTo={opener} onClose={() => setFull(false)}>
      <div className="brief-prose">{transcript(parts)}</div>
      {note}
    </ReaderSheet>}
  </div>;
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
