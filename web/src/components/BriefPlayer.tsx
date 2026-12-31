"use client";

import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LensMeta } from "@/lib/lenses";
import type { EntityOut, SpeakerClaims } from "@/lib/api";
import { flushSync } from "react-dom";
import { SelectionAsk } from "./SelectionAsk";
import { EntityText } from "@/components/EntityText";
import { clusters } from "@/lib/graphemes";
import { sentences } from "@/lib/sentences";
import { ChevronRight, Headphones, Pause, Play } from "@/components/icons";
import { markBlocks, type Segment } from "@/lib/entities";
import { useSwipe } from "./reading/TimelinePane";
import { ReaderSheet } from "./story/Sheet";
import { Speed, usePauseTarget, useReadingAudio } from "./ReaderAudio";

export function useNarration(parts: Part[], resetKey: string, currentVisit: () => boolean) {
  const { audio, reading } = useReadingAudio();
  const owner = useMemo(() => Symbol(resetKey), [resetKey]);
  const [supported, setSupported] = useState(false);
  const [rate, setRate] = useState(1);
  const queue = useRef(parts);
  const plan = useRef<{ blocks: string[]; cuts: SpeechCut[] } | null>(null);
  const [playing, setPlaying] = useState<SpeechCut[]>([]);
  const mine = reading?.owner === owner ? reading : null;

  useLayoutEffect(() => {
    setSupported(!!audio && typeof window.speechSynthesis?.speak === "function" &&
      typeof window.speechSynthesis.cancel === "function" && typeof window.SpeechSynthesisUtterance === "function");
    const leave = () => { if (!currentVisit()) audio?.stopReading(owner); };
    window.addEventListener("popstate", leave);
    return () => {
      window.removeEventListener("popstate", leave);
      plan.current = null;
      audio?.stopReading(owner);
    };
  }, [audio, currentVisit, owner]);

  // ReaderAudio takes the next string from our queue on utterance end.
  // Keep the current (possibly paused) utterance and replace only the
  // unspoken suffix. Never restart speech or rely on optional word events.
  const reflow = useCallback((next: Part[]) => {
    queue.current = next;
    const current = audio?.narration();
    const run = plan.current;
    if (!current || current.owner !== owner || current.status === "failed" || !run) return;
    const { index, end } = run.cuts[current.active];
    const rest: Part[] = [];
    for (const part of next) {
      if (part.index < index) continue;
      const skip = part.index === index ? Math.max(0, end - part.start) : 0;
      if (skip < part.text.length) rest.push({ ...part, start: part.start + skip, text: part.text.slice(skip) });
    }
    const resume = current.active + 1;
    run.blocks.length = resume;
    for (const part of rest) run.blocks.push(part.text);
    run.cuts = run.cuts.slice(0, resume).concat(rest.map(speechCut));
    setPlaying(run.cuts);
  }, [audio, owner]);

  return {
    supported,
    status: mine?.status ?? "idle",
    active: mine && mine.status !== "failed" ? mine.active : -1,
    reflow,
    voice: mine && mine.status !== "failed" ? playing : undefined,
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
        const blocks = queue.current.map(p => p.text);
        const cuts = queue.current.map(speechCut);
        plan.current = { blocks, cuts };
        setPlaying(cuts);
        audio.read({ owner, blocks, active: 0, rate, status: "playing" });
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

// A name can make its line taller than the font's normal leading.
// Merge adjacent inline fragments on the same line before deciding
// which complete lines can share a page. No layout writes in this pass.
function markedBreaks(node: HTMLElement, space: number, line: number) {
  const rows: { top: number; bottom: number }[] = [];
  const range = document.createRange();
  for (const child of node.childNodes) {
    range.selectNodeContents(child);
    const boxes = child instanceof HTMLElement ? child.getClientRects() : range.getClientRects();
    for (const rect of boxes) {
      if (!rect.width) continue;
      const last = rows.at(-1);
      if (last && rect.top < last.bottom && rect.bottom > last.top) {
        last.top = Math.min(last.top, rect.top);
        last.bottom = Math.max(last.bottom, rect.bottom);
      } else rows.push({ top: rect.top, bottom: rect.bottom });
    }
  }
  const breaks: number[] = [];
  let used = 0;
  for (const row of rows) {
    const height = Math.max(line, row.bottom - row.top);
    if (used && used + height > space + .5) {
      breaks.push(row.top);
      used = 0;
    }
    used += height;
  }
  return breaks;
}

// Read the browser's line breaks from one stable text run. A Range read
// does not invalidate layout. Segment the run once, never its shrinking tail.
function splitRun(node: HTMLElement, part: Part, space: number): Part[] {
  const { text } = part;
  const style = getComputedStyle(node);
  const line = parseFloat(style.lineHeight);
  const available = space - parseFloat(style.paddingBottom);
  const lines = Math.max(1, Math.floor((available + .5) / line));
  const breaks = node.childElementCount ? markedBreaks(node, available, line) : null;
  const starts: number[] = [];
  if (typeof Intl.Segmenter === "function") {
    for (const chunk of new Intl.Segmenter().segment(text)) starts.push(chunk.index);
  } else {
    let offset = 0;
    for (const glyph of clusters(text)) {
      if (!offset || text[offset - 1] !== "\u200d") starts.push(offset);
      offset += glyph.length;
    }
  }
  // Entity boxes are indivisible. Map offsets to the inert runs, so a
  // page never cuts a name in half or treats its extra height as plain text.
  const range = document.createRange();
  let offset = 0;
  const runs = Array.from(node.childNodes, source => {
    const start = offset;
    offset += source.textContent!.length;
    return { source, start, end: offset };
  });
  const box = (i: number) => {
    const at = starts[i];
    const run = runs.find(r => at < r.end)!;
    if (run.source instanceof HTMLElement) return run.source.getBoundingClientRect();
    range.setStart(run.source, at - run.start);
    range.setEnd(run.source, Math.min(run.end, starts[i + 1] ?? text.length) - run.start);
    return range.getBoundingClientRect();
  };
  function center(i: number) {
    const rect = box(i);
    return rect.top + rect.height / 2;
  }
  const chunks: Part[] = [];
  for (let i = 0; i < starts.length;) {
    if (breaks && chunks.length === breaks.length) {
      chunks.push({ ...part, start: starts[i], text: text.slice(starts[i]) });
      break;
    }
    const edge = breaks ? breaks[chunks.length] : center(i) + (lines - .5) * line;
    let lo = i + 1, hi = starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (center(mid) < edge) lo = mid + 1;
      else hi = mid;
    }
    const start = starts[i];
    chunks.push({ ...part, start, text: text.slice(start, starts[lo]) });
    i = lo;
  }
  return chunks;
}

// Batch the probes. Read layout once for all paragraphs, and once more
// for individual sentences only if a paragraph overflows the page.
function paginate(probe: HTMLElement, parts: Part[], marked: Segment[][], general: Segment[][], heading: string) {
  const sample = document.createElement("div");
  function add(tag: string, text: string, className = "", parent: HTMLElement = sample) {
    const node = document.createElement(tag);
    node.className = className;
    node.dir = "auto";
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function fill(node: HTMLElement, segments: Segment[]) {
    for (const segment of segments) {
      if (segment.entity) add("span", segment.text, "brief-name", node);
      else node.append(segment.text);
    }
  }

  // Measure real entity geometry without rendering links, cards or actions.
  function paragraph(group: Part[]) {
    const point = group[0].point;
    const node = add(point ? "div" : "p", "", point ? "brief-point" : "");
    for (const part of group) {
      if (node.hasChildNodes() && part.gap) node.append(part.gap);
      fill(node, marked[part.index]);
    }
    return { group, node };
  }

  const baseline = add("div", "");
  for (const segments of general) fill(add("p", "", "", baseline), segments);
  const title = parts.some(p => p.point) ? add("h3", heading, "p-eyebrow") : null;
  const paragraphs = groups(parts).map(paragraph);
  probe.append(sample);
  const limit = probe.getBoundingClientRect().height;
  const natural = baseline.getBoundingClientRect().height;
  const style = getComputedStyle(probe);
  const lineHeight = parseFloat(style.lineHeight) || 0;
  const paragraphGap = parseFloat(style.fontSize) || 0;
  const height = Math.min(limit, natural ? natural + lineHeight : limit);
  const titleHeight = title?.getBoundingClientRect().height ?? 0;
  const split = paragraphs.map(({ group, node }) =>
    group.length > 1 && node.getBoundingClientRect().height > height + .5);
  const runs = paragraphs.flatMap(({ group, node }, i) => split[i]
    ? group.map(part => paragraph([part]))
    : [{ group, node }]);

  const pages: Part[][] = [];
  let page: Part[] = [];
  let used = 0;
  for (const { group, node } of runs) {
    const first = group[0];
    const last = page.at(-1);
    const gap = first.point ? (last?.point ? 0 : titleHeight)
      : last && last.paragraph !== first.paragraph ? paragraphGap : 0;
    const size = node.getBoundingClientRect().height;
    if (page.length && used + gap + size > height + .5) {
      pages.push(page);
      page = [];
      used = 0;
    }
    const inset = page.length ? gap : first.point ? titleHeight : 0;
    if (size + inset > height + .5 && group.length === 1) {
      // The last fragment also finishes a page. Reusing the already laid
      // out run avoids a write/read cycle for every remaining prefix.
      const fragments = splitRun(node, first, height - inset);
      for (const fragment of fragments) pages.push([fragment]);
      continue;
    }
    page.push(...group);
    used += inset + size;
  }
  if (page.length) pages.push(page);
  sample.remove();
  return { parts, pages, height };
}

type SpeechCut = { index: number; start: number; end: number };
function speechCut({ index, start, text }: Part): SpeechCut {
  return { index, start, end: start + text.length };
}

// A browser voice need not emit word boundaries. Keep its utterances intact
// during reflow. A new page starts at the first *whole* utterance on it.
// This remaps the display only, never cancelling or replaying the voice.
function spokenPages(pages: Part[][], voice: SpeechCut[], source: Part[]) {
  const result: Part[][] = [];
  let cursor = 0;
  for (const page of pages) {
    const last = page[page.length - 1];
    const group: Part[] = [];
    while (cursor < voice.length) {
      const { index, start, end } = voice[cursor];
      if (index > last.index || (index === last.index && start >= last.start + last.text.length)) break;
      const original = source[index];
      group.push({ ...original, start, text: original.text.slice(start, end) });
      cursor++;
    }
    if (group.length) result.push(group);
  }
  return result;
}

export function BriefText({
  parts, narration, pointsHeading, entities, claims, general, multiple, meta, positions, full, setExpanded,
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
  full: boolean;
  setExpanded: (lens?: string) => void;
}) {
  const marked = useMemo(() => markBlocks(parts.map(p => p.text), entities), [parts, entities]);
  const baseline = useMemo(() => markBlocks(general.split(/[\r\n\u2028\u2029]+/).filter(line => line.trim()), entities), [general, entities]);
  const probe = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [measured, setMeasured] = useState<ReturnType<typeof paginate>>();
  const layout = measured?.parts === parts ? measured : undefined;
  const [cursor, setCursor] = useState(0);
  const leaf = useRef<HTMLDivElement>(null);
  const voice = narration?.voice;
  const pages = useMemo(() => {
    if (!layout?.pages.length) return [parts];
    return voice ? spokenPages(layout.pages, voice, parts) : layout.pages;
  }, [layout, voice, parts]);
  const count = pages.length;
  const page = Math.min(cursor, count - 1);
  const active = narration && voice?.[narration.active];
  const resumeAt = useRef<SpeechCut | null>(null);
  const reflow = narration?.reflow;

  useLayoutEffect(() => {
    if (reflow) setCursor(positions.current.get(meta.slug) ?? 0);
  }, [meta.slug, positions, reflow]);

  useLayoutEffect(() => {
    const el = probe.current!;
    let size = "";
    const measure = () => {
      const key = `${el.clientWidth}:${el.clientHeight}`;
      if (!el.clientWidth || !el.clientHeight || size === key) return;
      size = key;
      setMeasured(paginate(el, parts, marked, baseline, pointsHeading));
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
  }, [parts, marked, baseline, pointsHeading]);

  useLayoutEffect(() => {
    if (reflow) reflow(layout?.pages.flat() ?? parts);
  }, [layout, parts, reflow]);

  useLayoutEffect(() => {
    const position = active ?? resumeAt.current;
    resumeAt.current = active ?? null;
    if (!position) return;
    const offset = active ? position.start : position.end - 1;
    const next = pages.findIndex(group => group.some(part =>
      part.index === position.index && part.start <= offset && offset < part.start + part.text.length));
    if (next >= 0) setCursor(next);
  }, [pages, active]);

  function turn(delta: number) {
    const next = page + delta;
    if (next < 0 || next >= count) return;
    resumeAt.current = null;
    if (reflow) positions.current.set(meta.slug, next);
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
    const highlighted = active?.index === index && (start === active.start || text === parts[index].text);
    return <span data-spoken={highlighted || undefined}>
      <EntityText text={text} entities={entities} claims={claims} segments={segments} />
    </span>;
  }

  function transcript(visible: Part[]) {
    const points = visible.filter(p => p.point);
    return <>
      {groups(visible.filter(p => !p.point)).map(group => (
        <p key={group[0].index} dir="auto">
          {group.map((part, i) => <Fragment key={part.index + ":" + part.start}>{i > 0 && !part.start && part.gap}{block(part)}</Fragment>)}
        </p>
      ))}
      {points.length > 0 && <>
        <h3 className="p-eyebrow">{pointsHeading}</h3>
        <ul>
          {points.map(part => <li className="brief-point" key={part.index + ":" + part.start} dir="auto">{block(part)}</li>)}
        </ul>
      </>}
    </>;
  }

  const note = meta.slug === "reader" && parts.some(p => p.point) && (
    <p className="reader-meta">The points restate the reports; where one says why it matters, that is Prism&apos;s reading, not a reported fact.</p>
  );
  return <div className="brief-book" onPointerDown={event => {
    // Match the opening's first-tap preview. Focus before click would
    // otherwise make the very first touch follow the link in Chromium.
    if (event.pointerType === "touch" && (event.target as Element).matches(".p-ent")) event.preventDefault();
  }} onKeyDown={event => {
    if (event.key === "Escape") {
      const card = (event.target as Element).closest('[role="tooltip"]');
      const mark = card?.previousElementSibling;
      if (mark instanceof HTMLElement) mark.focus({ preventScroll: true });
      // The entity handles Escape at window. Don't also close its parent.
      if (full && event.currentTarget.querySelector('dialog [role="tooltip"]')) event.preventDefault();
      return;
    }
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
      <button type="button" ref={opener} aria-haspopup="dialog" onClick={() => setExpanded(meta.slug)}>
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
    {full && <ReaderSheet title={`${meta.short} reading`} returnTo={opener} onClose={() => setExpanded()}>
      <div className="brief-prose" onClick={event => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href="#said"]');
        const quotes = anchor && document.getElementById("said");
        if (!quotes) return;
        event.preventDefault();
        // Restore the document before following the real in-record link.
        flushSync(() => setExpanded());
        quotes.tabIndex = -1;
        quotes.focus({ preventScroll: true });
        if (location.hash === anchor.hash) quotes.scrollIntoView();
        else location.hash = anchor.hash;
      }}>{transcript(parts)}</div>
      <SelectionAsk inReading />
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
