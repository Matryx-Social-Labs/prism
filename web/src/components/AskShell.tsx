"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Composer, Orb, progress, type Phase } from "./AskBar";
import { suggest, type Draft } from "./AskContext";
import { OutletIcon } from "./Coverage";
import { reportUrl } from "@/lib/images";
import { istStamp } from "@/lib/dateline";
import { coverageSources, fallbackCode, indexSources } from "@/lib/sources";
import Link from "next/link";
import { ArrowDown, ChevronRight, Close, ForwardArrow } from "@/components/icons";
import type { AskCitation, AskLimit, AskStructure, SourceRef } from "@/lib/api";

type Citation = AskCitation & { report?: SourceRef };

export interface Turn {
  id: number;
  question: string;
  text: string;
  citations: Citation[];
  error?: string;
  limit?: AskLimit;
  structure?: AskStructure;
  streaming: boolean;
}

/** The answer's anatomy after the prose: table · what the reports don't say. (Its follow-ups take the question row.) */
function AnswerStructure({ s, citations }: { s: AskStructure; citations: Citation[] }) {
  const [left, right] = s.columns.length === 2 ? s.columns : ["", ""];
  const numeric = s.kind === "timeline" || s.kind === "numbers";
  return (
    <div className="grid gap-3">
      {s.rows.length > 0 && (
        <div className="p-hide-scroll overflow-x-auto">
          <table className="p-table table-fixed" aria-label={s.kind ?? "table"}>
            {(left || right) && (
              <thead>
                <tr>
                  <th scope="col">{left}</th>
                  <th scope="col">{right}</th>
                </tr>
              </thead>
            )}
            <tbody>
              {s.rows.map((r, i) => (
                <tr key={i}>
                  <td className={`${s.kind === "who_said" ? "font-semibold" : ""} ${numeric ? "font-mono text-[12px]" : ""}`}>{r.a}</td>
                  <td className={s.kind === "who_said" ? "font-record italic" : ""}>
                    {s.kind === "who_said" ? <>“{r.b}”</> : r.b} {r.n && <AnswerText text={r.n} citations={citations} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {s.gaps && (
        <p className="border-l-2 pl-2.5 text-[13.5px] leading-[1.45]" style={{ borderColor: "var(--line-strong)", color: "var(--ink-3)" }}>
          <span>Not in the reports:</span> <span>{s.gaps}</span>
        </p>
      )}
    </div>
  );
}

function Outlet({ name, report }: { name: string; report?: SourceRef }) {
  return <span className="flex min-w-0 items-center gap-2">
    <OutletIcon size={20} name={name} code={report?.code || fallbackCode(name)}
      publisher={report?.publisher} domain={report?.domain} />
    <bdi>{name}</bdi>
  </span>;
}

// Ask numbers are passage numbers local to ONE answer, independent of the
// record's report index. Only the exact article can supply extra metadata.
function CitationMark({ c, n }: { c: Citation; n: number }) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    root.current?.scrollIntoView?.({ block: "nearest" });
    // Collapsing inline content on pointerdown moves the next citation
    // out from under the pointer before click, especially on a phone.
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
      if (root.current?.contains(document.activeElement)) trigger.current?.focus();
    };
    document.addEventListener("click", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const id = useId();
  const date = c.report?.published_at;
  return <div ref={root} tabIndex={-1} className={open ? "block" : "inline-block align-middle"}>
    <button type="button" ref={trigger} className="ask-mark" aria-expanded={open}
      aria-controls={open ? id : undefined} aria-label={`Inspect report ${n} from ${c.source_name}`}
      onClick={e => {
        e.currentTarget.focus({ preventScroll: true });
        setOpen(!open);
      }}>[{n}]</button>
    {open && <section id={id} aria-label={`Original report ${n}`} className="ask-preview grid gap-1">
      {c.report?.title && <strong dir="auto">{c.report.title}</strong>}
      <Outlet name={c.source_name} report={c.report} />
      {date && Number.isFinite(Date.parse(date)) && <time dateTime={date}>{istStamp(date)}</time>}
      {reportUrl(c.url) ? <a href={c.url} target="_blank" rel="noopener noreferrer">Open original <ForwardArrow /></a>
        : <span>Original link unavailable</span>}
    </section>}
  </div>;
}

function AnswerText({ text, citations }: { text: string; citations: Citation[] }) {
  return text.replace(/\*\*/g, "").split(/(\[\d{1,2}\])/g).map((part, i) => {
    const n = Number(/^\[(\d+)\]$/.exec(part)?.[1]);
    const matches = n && citations.filter(c => c.number === n || c.numbers?.includes(n));
    return matches && matches.length === 1 ? <CitationMark key={i} c={matches[0]} n={n} /> : part;
  });
}

export type UpgradeAsk = { reason: "ask-limit" | "ask-rest"; used?: number; limit?: number };

/** What a refused question tells the reader, and the one action that helps. */
export function LimitNote({ limit, next, onUpgrade }: { limit: AskLimit; next: string; onUpgrade?: (o: UpgradeAsk) => void }) {
  const action = "font-semibold";
  const plusLink = (label: string, o: UpgradeAsk) =>
    onUpgrade ? (
      <button type="button" onClick={() => onUpgrade(o)} className={action} style={{ color: "var(--accent)" }}>{label} <ForwardArrow /></button>
    ) : (
      <Link href="/plus" className={action} style={{ color: "var(--accent)" }}>{label} <ForwardArrow /></Link>
    );
  let body: React.ReactNode;
  if (limit.retry_after_s) body = <span>One question at a time — try again in a minute.</span>;
  else if (limit.status === 503) {
    body = (
      <>
        <span>The day’s budget for free questions is spent. Back at 5:30 am IST{limit.plus_helps ? " —" : "."}</span>
        {limit.plus_helps && plusLink("Plus stays on", { reason: "ask-rest" })}
      </>
    );
  } else if (limit.signin_helps) {
    body = (
      <>
        <span>You’ve reached the signed-out limit.</span>
        <Link href={`/signin?next=${encodeURIComponent(next)}`} target="_blank" rel="noopener noreferrer" className={action} style={{ color: "var(--accent)" }}>Sign in for 10 a day (new tab) <ForwardArrow /></Link>
      </>
    );
  } else {
    body = (
      <>
        <span>{limit.limit == null ? "Question limit reached" :
          `You have asked ${limit.used ?? limit.limit} of ${limit.limit} questions today`}{limit.plus_helps ? " —" : "."}</span>
        {limit.plus_helps && plusLink("Plus is 100 a day", { reason: "ask-limit", used: limit.used, limit: limit.limit })}
      </>
    );
  }
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-[var(--r-md)] px-3 py-2.5 text-[13.5px] leading-[1.45]" style={{ background: "var(--sunken)", color: "var(--ink-2)" }}>
      {body}
    </div>
  );
}

function Answer({ turn, onUpgrade }: { turn: Turn; onUpgrade: (value: UpgradeAsk) => void }) {
  const { text, streaming, citations, structure, error, limit } = turn;
  if (limit) return <div role="status" className="grid gap-2">
    <strong>Limit</strong>
    <LimitNote limit={limit} next={location.pathname} onUpgrade={onUpgrade} />
    <p>Your draft is here to send later.</p>
  </div>;
  if (error) return <div role="alert"><strong>{error}</strong> Edit your question or send it again.</div>;
  return <>
    <div dir="auto" className="whitespace-pre-wrap"><AnswerText text={text} citations={streaming ? [] : citations} /></div>
    {!streaming && structure && <AnswerStructure s={structure} citations={citations} />}
    {!streaming && (citations.length ? <ol aria-label="Sources" className="grid gap-1 text-sm">
      {citations.map(c => <li key={c.number} className="flex items-center gap-2">
        <span>[{c.number}]</span>
        {reportUrl(c.url) ? <a href={c.url} target="_blank" rel="noopener noreferrer">
          <Outlet name={c.source_name} report={c.report} />
        </a> : <Outlet name={c.source_name} report={c.report} />}
      </li>)}
    </ol> : <p className="ask-note">No supporting reports were cited. Check the available reports or try another question.</p>)}
  </>;
}

export function AskShell({ turns, phase, suggestions, sources, input, lensStyle, onClose, onUpgrade,
  upgrading, change, draft, submit, stop }: {
  turns: Turn[]; phase: Phase; suggestions: string[]; sources: SourceRef[];
  input: RefObject<HTMLInputElement | null>; lensStyle?: React.CSSProperties;
  onClose: () => void; onUpgrade: (value: UpgradeAsk) => void; upgrading: boolean;
  change: (next: Draft) => void; draft: Draft; submit: (next: Draft) => void; stop: () => void;
}) {
  const opener = useRef<Element | null>(null);
  const panel = useRef<HTMLElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const [showReports, setShowReports] = useState(false);
  const [away, setAway] = useState(false);
  const [phone, setPhone] = useState(true);
  const last = turns.at(-1);
  const busy = phase !== "breathing";
  const missing = last && !busy && !last.error && !last.limit && !last.citations.length;
  const related = last?.structure?.followups;
  const prompts = !last || (missing && !related?.length) ? suggestions : related ?? [];
  const chips = Array.from(new Set(prompts)).filter(q => q.trim() && q !== last?.question);
  const reports = useMemo(() => {
    const index = indexSources(sources);
    return coverageSources(sources.filter((s, i) =>
      index.get(s.article_id) === i + 1 && s.title?.trim())).news;
  }, [sources]);

  useLayoutEffect(() => {
    const media = window.matchMedia("(min-width: 520px)");
    const sync = () => setPhone(!media.matches);
    sync();
    media.addEventListener("change", sync);
    opener.current ??= document.activeElement;
    const origin = opener.current;
    const mast = document.getElementById("ask");
    // Transient entry actions (selection, quote, menu) can disappear on open.
    const restore = () => {
      const main = document.getElementById("main-content");
      if (document.activeElement !== document.body && document.activeElement !== main) return;
      const target = origin instanceof HTMLElement && origin.isConnected && origin !== document.body && origin !== main
        && !origin.closest("[hidden], [inert]") ? origin : mast;
      target?.focus({ preventScroll: true });
    };
    input.current?.focus({ preventScroll: true });
    return () => {
      media.removeEventListener("change", sync);
      requestAnimationFrame(restore);
    };
  }, [input]);

  useLayoutEffect(() => {
    if (!phone) return;
    const record = panel.current?.parentElement?.querySelector<HTMLElement>(".record-page");
    if (record) record.inert = true;
    return () => { if (record) record.inert = false; };
  }, [phone]);

  useEffect(() => {
    if (upgrading) {
      // Help closes on document. React can restore the window listener
      // during that very event, so reserve Escape for help in capture.
      const reserve = (e: KeyboardEvent) => { if (e.key === "Escape") e.preventDefault(); };
      window.addEventListener("keydown", reserve, true);
      return () => window.removeEventListener("keydown", reserve, true);
    }
    const keyboard = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector("dialog[open], .upgrade-sheet")) return;
      if (e.key === "Escape" && (phone || panel.current?.contains(document.activeElement))) onClose();
      if (phone && e.key === "Tab") {
        const stops = panel.current?.querySelectorAll<HTMLElement>("button:enabled, input, a[href], summary, [tabindex='0']");
        const visible = Array.from(stops ?? []).filter(el => el.getClientRects().length &&
          (el.tagName === "SUMMARY" || !el.closest("details:not([open])")));
        const first = visible[0], end = visible.at(-1);
        if (e.target === (e.shiftKey ? first : end)) {
          e.preventDefault();
          (e.shiftKey ? end : first)?.focus();
        }
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [phone, upgrading, onClose]);

  useLayoutEffect(() => {
    const el = thread.current!;
    if (last && !away) el.scrollTop = el.scrollHeight;
  }, [last, away]);

  return <>
    {phone && <div aria-hidden="true" className="p-scrim" onClick={onClose} />}
    <section role="dialog" ref={panel} id="ask-conversation" aria-label="Ask Prism" aria-modal={phone}
      data-reader="" className="ask-sheet ask-conversation" style={lensStyle}>
      <header className="flex items-center gap-2">
        <Orb />
        <h2 className="flex-1 font-bold">Ask Prism</h2>
        <button type="button" aria-label="Done · Close conversation" onClick={onClose}>
          <span>Done</span><Close />
        </button>
      </header>
      <div ref={thread} className="ask-thread" role="region" aria-label="Conversation" tabIndex={0}
        onScroll={e => {
          const el = e.currentTarget;
          if (last) setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 40);
        }}>
        <p className="ask-note">Ask about this record. Plus can also search reports from related developments in the story.</p>
        {!last && <h3>{draft.passage ? "Ask about this passage" : "What would you like to know?"}</h3>}
        {turns.map(t => <div key={t.id} className="grid min-w-0 gap-3">
          <p dir="auto" className="ask-question">{t.question}</p>
          {t.streaming && <div role="status" className="flex items-center gap-3">
            <Orb phase={phase} size={t.text ? 20 : 64} />{progress[phase]}
          </div>}
          <Answer turn={t} onUpgrade={onUpgrade} />
        </div>)}
        {!busy && !!chips.length && <div aria-label={last ? "Follow-up questions" : "Suggested questions"} className="grid gap-1.5">
          {missing && <strong>Related questions</strong>}
          {chips.map(q => <button key={q} type="button" className="ask-suggestion" dir="auto"
            onMouseDown={e => e.preventDefault()} onClick={() => {
              change(suggest(draft, q));
              input.current?.focus({ preventScroll: true });
            }}>{q}<ChevronRight size={15} /></button>)}
        </div>}
        {!busy && reports.length > 0 && <details onToggle={e => setShowReports(e.currentTarget.open)}>
          <summary>Add a report headline</summary>
          <p className="ask-note">The headline is part of your question. Ask still searches across reports.</p>
          {showReports && reports.map(s => <div key={s.article_id} className="ask-preview grid gap-1">
            <strong dir="auto">{s.title}</strong>
            <Outlet name={s.source_name} report={s} />
            {reportUrl(s.url) && <a href={s.url} target="_blank" rel="noopener noreferrer">Open original <ForwardArrow /></a>}
            <button type="button" className="ask-suggestion" onClick={e => {
              change({ ...draft, passage: s.source_name + " — " + s.title, via: "selection" });
              e.currentTarget.closest("details")!.open = false;
              input.current?.focus();
            }}>Use headline</button>
          </div>)}
        </details>}
      </div>
      {last && away && <button type="button" aria-label="Latest" className="ask-latest" onClick={() => {
        thread.current?.focus({ preventScroll: true });
        setAway(false);
      }}><span>Latest</span> <ArrowDown /></button>}
      <Composer draft={busy ? { text: "", via: "foot" } : draft} change={change} busy={busy}
        input={input} stop={stop} submit={() => { setAway(false); setShowReports(false); submit(draft); }} />
    </section>
  </>;
}
