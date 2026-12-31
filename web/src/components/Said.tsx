"use client";

import { RecordReports, ReportCitation } from "@/components/story/ReportEvidence";
import { reportUrl } from "@/lib/images";
import { Ago } from "@/components/Ago";
import { useContext, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAsk } from "@/components/AskContext";
import type { ClaimOut, SpeakerClaims } from "@/lib/api";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ChevronRight } from "@/components/icons";
import { OutletIcon } from "@/components/Coverage";
import { quoteLink } from "@/lib/quoteLink";
import { detectScript, langName, langNative, textAttrs } from "@/lib/languages";
import { loadProfile } from "@/lib/profile";
import { isReported, quoteAddress, quoteOutlets, saidCount, saidTally, saidWords, unitsForReader } from "@/lib/quotes";
import { ShareButton } from "@/components/ShareButton";
import { SelectField } from "@/components/ui";
import { ReaderSheet } from "@/components/story/Sheet";
import { istTime, shortDate } from "@/lib/dateline";

// Speaker groups and roles come from the record. Display order may change with
// language preferences, but quote addresses always use the original positions.
function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const QUOTES_FOLD = 2;
const QUOTES_STEP = 4;

/**
 * The language a quote was PRINTED in, in the provenance voice. When the
 * outlet's words are shown to be its own translation, the label says so —
 * the one case where a quote is printed knowing it is not the speaker's words
 * (founder D-quote-3), so it is never printed without saying it.
 */
export function LangLabel({ claim }: { claim: ClaimOut }) {
  if (!claim.lang) return claim.translated ? <span className="p-meta__prov">translation</span> : null;
  const title = claim.translated
    ? `${claim.source_name}'s ${langName(claim.lang)} translation — not the words as spoken`
    : `Printed in ${langName(claim.lang)} by ${claim.source_name}`;
  return (
    <span className="text-[12.5px] font-medium" style={{ color: "var(--ink-2)" }} title={title}>
      {langNative(claim.lang)}
      {claim.translated && " translation"}
    </span>
  );
}

/**
 * The other outlets that printed the same words, each once, in the provenance
 * voice with the `[n]` the Coverage list uses. The quote itself cites the
 * earliest report; four outlets carrying one sentence are one quote, not four.
 */
function AlsoIn({ claim, sourceIndex, outletOf, full }: Pick<SaidProps, "sourceIndex" | "outletOf"> & { claim: ClaimOut; full: boolean }) {
  const record = useContext(RecordReports);
  // By masthead, as the card's count: The Times of India and its Delhi desk are one outlet.
  const masthead = (r: { article_id: string; source_name: string }) => outletOf?.(r.article_id)?.publisher ?? r.source_name;
  const others = (claim.also_in ?? []).filter(
    (a, i, all) => full
      ? a.article_id !== claim.article_id && all.findIndex(b => b.article_id === a.article_id) === i
      : masthead(a) !== masthead(claim) && all.findIndex(b => masthead(b) === masthead(a)) === i,
  );
  if (others.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 text-[12.5px] font-medium leading-[1.4]" style={{ color: "var(--ink-3)" }}>
      Also in{" "}
      {others.map((a, i) => {
        const n = sourceIndex.get(a.article_id);
        const outlet = outletOf?.(a.article_id);
        const url = record ? record.reports.get(a.article_id)?.url : a.url;
        // The server also groups near-matches. Only a matching words ID
        // establishes that the lead's text fragment belongs to this edition.
        const href = reportUrl(url) && (a.id && a.id === claim.id ? quoteLink(url, claim.quote_text) : url);
        return (
          <div key={a.article_id} className="flex flex-wrap items-center gap-1">
            {i > 0 && " · "}
            {n != null && <ReportCitation articleId={a.article_id} number={n} />}{" "}
            {outlet && <OutletIcon {...outlet} code={outlet.code ?? ""} name={a.source_name} size={16} />}
            {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center underline">{a.source_name}</a> : <span>{a.source_name}</span>}
            {full && a.published_at && <time dateTime={a.published_at}>{shortDate(a.published_at)} {istTime(a.published_at)} IST</time>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The words themselves. A quote is set in the record voice inside quotation
 * marks. Words an Indian-language article only REPORTED ("X said that…",
 * founder decision 28 Sep) are the article's words for what was said, not the
 * speaker's: never inside quotation marks, set upright in the reading voice on
 * a dashed rule — the line form the system gives what is not verified in full.
 */
export function Words({ claim, font, color, excerpt, inspect }: {
  claim: ClaimOut; excerpt?: string; font: string; color: string;
  inspect?: { label: string; open: (from: HTMLElement) => void };
}) {
  // An untagged quote still needs a lang for the :lang() rules (upright Indic) and for dir=auto on Urdu.
  const lang = claim.lang ?? detectScript(claim.quote_text) ?? undefined;
  const reported = isReported(claim);
  const text = reported ? claim.quote_text : `“${excerpt ?? claim.quote_text}”`;
  const words = inspect ? (
    // WebKit suppresses drag selection in native buttons. Keep the text selectable
    // while exposing the same focus, Enter and Space actions as the expand control.
    <span role="button" tabIndex={0} className="quote-excerpt" aria-label={inspect.label} aria-haspopup="dialog"
      onKeyDown={event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) inspect.open(event.currentTarget);
      }}
      onClick={event => {
        const selection = window.getSelection();
        if (event.detail && selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true)) return;
        inspect.open(event.currentTarget);
      }}>
      <span>{text}</span>
    </span>
  ) : text;
  if (reported) {
    return (
      <p {...textAttrs(lang)} className="border-l-2 border-dashed pl-3" style={{ font: "var(--t-body)", color, borderColor: "var(--line-strong)", textWrap: "pretty", overflowWrap: "anywhere" }}>
        {words}
      </p>
    );
  }
  return (
    <blockquote {...textAttrs(lang)} className="font-record" style={{ font, color, textWrap: "pretty", overflowWrap: "anywhere" }}>
      {words}
    </blockquote>
  );
}

/** "reported", in the provenance line: the article's report of what was said, not a quote. */
export function ReportedLabel({ claim }: { claim: ClaimOut }) {
  return (
    <span className="text-[12.5px] font-medium" style={{ color: "var(--ink-2)" }} title={`${claim.source_name}'s report of what was said — its words, not a quote`}>
      reported
    </span>
  );
}

type SaidProps = {
  claims: SpeakerClaims[];
  sourceIndex: Map<string, number>;
  outletOf?: (articleId: string) => { domain?: string | null; code?: string | null; publisher?: string | null } | undefined;
  eventId?: string;
  totalQuotes?: number;
};

export function Said({ claims, totalQuotes, ...props }: SaidProps) {
  const [prefer, setPrefer] = useState<readonly string[]>([]);
  const [filter, setFilter] = useState<number | "all" | null>(null);
  const [selected, setSelected] = useState<number>();
  const rail = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement>(null);
  useEffect(() => setPrefer(loadProfile()?.languages ?? []), []);
  const [edges, setEdges] = useState({ previous: false, next: false });
  useEffect(() => {
    const node = rail.current;
    if (!props.eventId || !node || typeof ResizeObserver === "undefined") return;
    function measure() {
      if (!node) return;
      const offset = Math.abs(node.scrollLeft);
      const previous = offset > 1, next = offset + node.clientWidth < node.scrollWidth - 1;
      setEdges(old => old.previous === previous && old.next === next ? old : { previous, next });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => { observer.disconnect(); node.removeEventListener("scroll", measure); };
  }, [props.eventId, claims]);

  function step(direction: number) {
    const node = rail.current;
    const card = node?.firstElementChild;
    if (!node || !card) return;
    const style = getComputedStyle(node);
    const stride = card.getBoundingClientRect().width + parseFloat(style.columnGap);
    node.scrollBy({ left: direction * stride * (style.direction === "rtl" ? -1 : 1) });
  }
  function navigateShelf(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key, currentTarget: shelf, target } = event;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key) || !(target instanceof Element)) return;
    if (target.closest("input, select, textarea, [contenteditable=true]") || window.getSelection()?.toString()) return;
    const cards = Array.from(shelf.children);
    const current = cards.findIndex(card => card.contains(target));
    if (current < 0) return;
    event.preventDefault();
    const forward = getComputedStyle(shelf).direction === "rtl" ? -1 : 1;
    let next = current + (key === "ArrowRight" ? forward : -forward);
    if (key === "Home") next = 0;
    if (key === "End") next = cards.length - 1;
    const card = cards[Math.max(0, Math.min(next, cards.length - 1))];
    const bounds = card.getBoundingClientRect();
    const viewport = shelf.getBoundingClientRect();
    if (bounds.left < viewport.left - 1 || bounds.right > viewport.right + 1) {
      // Align the card's logical start with its snap position. Only the shelf scrolls.
      const offset = forward === 1 ? bounds.left - viewport.left : bounds.right - viewport.right;
      shelf.scrollBy({ left: offset, behavior: "instant" });
    }
    card.querySelector<HTMLElement>("button, a[href], [tabindex='0']")?.focus({ preventScroll: true });
  }

  const groups = claims.map((sp, si) => ({ sp, si })).filter(({ sp }) => sp.claims.length);
  if (!groups.length) return null;

  const count = totalQuotes ?? claims.reduce((n, sp) => n + sp.claims.filter(c => !isReported(c)).length, 0);
  const statements = groups.reduce((n, { sp }) => n + sp.claims.length, 0);
  const title = count ? "Quotes" : "Reported speech";
  const hasCollection = groups.length > 1 || groups[0].sp.claims.length > 1;
  const selectedClaim = typeof filter === "number" && selected !== undefined ? claims[filter]?.claims[selected] : null;

  function sheetTitle() {
    if (selectedClaim) return isReported(selectedClaim) ? "Reported speech" : "Quoted in this record";
    const hasQuotes = typeof filter === "number" ? claims[filter]?.claims.some(c => !isReported(c)) : count > 0;
    return hasQuotes ? "All quotes" : "Reported speech";
  }

  function speakerOptions() {
    // Roles disambiguate identical printed names without lengthening every option.
    const names = new Set<string>();
    const repeated = new Set<string>();
    for (const { sp } of groups) {
      if (names.has(sp.speaker)) repeated.add(sp.speaker);
      names.add(sp.speaker);
    }
    return [{ value: "all", label: `All speakers · ${saidTally(count, statements - count)}` }, ...groups.map(({ sp, si }) => {
      const name = sp.role && repeated.has(sp.speaker) ? `${sp.speaker} · ${sp.role}` : sp.speaker;
      const reported = sp.claims.filter(isReported).length;
      const tally = reported ? saidTally(sp.claims.length - reported, reported) : sp.claims.length;
      return { value: String(si), label: `${name} · ${tally}` };
    })];
  }
  function open(from: HTMLElement, speaker: number | "all", index?: number) {
    opener.current = from;
    setSelected(index);
    setFilter(speaker);
  }
  function cards(full: boolean) {
    return groups.filter(({ si }) => !full || filter === "all" || filter === si).map(({ sp, si }) =>
      <SpeakerCard key={si} {...props} sp={sp} si={si} prefer={prefer} full={full}
        selected={full ? selected : undefined} onMore={(from, index) => open(from, si, index)} onAsk={() => setFilter(null)} />);
  }
  return (
    <div className={props.eventId ? "quote-section" : "grid min-w-0 gap-3"}>
      {props.eventId && <div className="quote-heading">
        <h2 id="said-title">{title} <span>{count || statements}</span></h2>
        {hasCollection && <button type="button" aria-haspopup="dialog" className="quote-all"
          onClick={event => open(event.currentTarget, "all")}>View all <ChevronRight size={14} /></button>}
        {(edges.previous || edges.next) && <>
          <button type="button" className="reader-icon-button" aria-label="Previous speaker" disabled={!edges.previous} onClick={() => step(-1)}><ArrowLeft size={16} /></button>
          <button type="button" className="reader-icon-button" aria-label="Next speaker" disabled={!edges.next} onClick={() => step(1)}><ArrowRight size={16} /></button>
        </>}
      </div>}
      <div ref={rail} onKeyDown={props.eventId ? navigateShelf : undefined} className={props.eventId ? "record-speakers" : "grid gap-3"}>{cards(false)}</div>
      {filter !== null && <ReaderSheet title={sheetTitle()} onClose={() => setFilter(null)} returnTo={opener}>
        {selected === undefined && <SelectField label="Speaker" value={String(filter)}
          onChange={value => setFilter(value === "all" ? "all" : Number(value))}
          options={speakerOptions()} />}
        <div key={filter} className={selected === undefined ? "quote-pages" : "mt-3"}>{cards(true)}</div>
      </ReaderSheet>}
    </div>
  );
}

function SpeakerCard({ sp, si, prefer, sourceIndex, outletOf, eventId, full, selected, onMore, onAsk }: Omit<SaidProps, "claims"> & {
  sp: SpeakerClaims; si: number; prefer: readonly string[]; full: boolean;
  selected?: number; onMore: (from: HTMLElement, index?: number) => void; onAsk: () => void;
}) {
  const [limit, setLimit] = useState(QUOTES_FOLD);
  const ask = useAsk();
  const record = useContext(RecordReports);
  function original(claim: ClaimOut) {
    const url = record ? record.reports.get(claim.article_id)?.url : claim.url;
    return reportUrl(url) ? quoteLink(url, claim.quote_text) : null;
  }
  // The API already rotates the languages so none can be pushed out of the fold;
  // this lifts the reader's own to the front of that rotation, and makes one
  // unit per STATEMENT — a statement printed in two languages is one unit with
  // the other rendering nested under it, so the fold counts things said. Each
  // entry keeps its position in the API's array: the share address on an older
  // payload that carries no quote ids.
  const units = unitsForReader(sp.claims, prefer);
  const compact = Boolean(eventId) && !full;
  const inspecting = selected !== undefined;
  const shown = inspecting ? units.filter(unit => unit.lead.index === selected) : full ? units : units.slice(0, limit);
  const outlets = eventId ? 0 : quoteOutlets(sp.claims, id => outletOf?.(id)?.publisher);
  const speakerCount = full ? "" : saidCount(sp.claims);
  const languages = sp.languages ?? [];
  const multilingual = languages.length > 1;
  function renderClaim({ claim: c, index }: { claim: ClaimOut; index: number }) {
    const n = sourceIndex.get(c.article_id);
    const href = original(c);
    const outlet = outletOf?.(c.article_id);
    const permalink = !compact && eventId && `/story/${eventId}/quote/${quoteAddress(c, si, index)}`;
    const credit = <>
      <OutletIcon publisher={outlet?.publisher} domain={outlet?.domain} code={outlet?.code ?? ""} name={c.source_name} size={eventId ? 24 : 16} />
      {c.source_name}
    </>;
    const source = href && n != null ? (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Source ${n}: ${c.source_name}`}
        className="quote-source inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--accent)]">
        {credit} <ArrowUpRight size={13} />
      </a>
    ) : <span className="inline-flex items-center gap-1.5">{credit}</span>;
    if (compact) {
      // Paired panels lead with a complete first sentence when one is available.
      const sentence = shown.length > 1 && c.lang === "en" && c.quote_text.match(/^(.{39,}?[.!?])(?:\s|$)/u);
      return <div className="quote-statement" key={index}>
        <Words claim={c} excerpt={sentence ? sentence[1] : undefined} font="var(--preview-quote)" color="var(--reader-ink)"
          inspect={{ label: `Read full ${isReported(c) ? "statement" : "quote"} by ${sp.speaker} from ${c.source_name}: ${sentence ? sentence[1] : c.quote_text}`,
            open: from => onMore(from, index) }} />
        {c.translated && <LangLabel claim={c} />}
        {isReported(c) && <ReportedLabel claim={c} />}
        <div className="quote-foot">{source}
          <button type="button" aria-haspopup="dialog" aria-label={`Expand statement ${index + 1} by ${sp.speaker} from ${c.source_name}`}
            onClick={event => onMore(event.currentTarget, index)}>
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6" />
            </svg>
          </button>
        </div>
      </div>;
    }
    const timestamp = c.published_at && (full
      ? <time dateTime={c.published_at}>{shortDate(c.published_at)} {istTime(c.published_at)} IST</time>
      : <Ago iso={c.published_at} className="font-mono text-[11px] font-normal" />);
    const askAction = ask && (
      <button
        type="button"
        onClick={() => {
          onAsk();
          ask({ prefill: `About ${isReported(c) ? "what the report says" : "the quote"} ${saidWords(c, 161)} by ${sp.speaker}: what else did they say on this story, and does any report contradict it?`, via: "quote" });
        }}
        className={inspecting ? "quote-ask" : "min-h-[44px] font-semibold"}
        style={inspecting ? undefined : { color: "var(--ink-2)" }}
      >
        {isReported(c) ? "Ask about this" : "Ask about this quote"}
      </button>
    );
    const evidence = <>
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12.5px] font-medium leading-[1.3]" style={{ color: "var(--ink-3)" }}>
        {n != null && <ReportCitation articleId={c.article_id} claim={c} number={n} />}
        {(!full || !c.translated) && (eventId || multilingual || c.translated) && <LangLabel claim={c} />}
        {!full && isReported(c) && <ReportedLabel claim={c} />}
        {!full && source}
        {!full && timestamp}
        {full && permalink && <a className="reader-action reader-text" href={permalink}>How it was checked</a>}
        {permalink && (
          <ShareButton url={permalink} label={isReported(c) ? "Share this statement" : undefined} title={`${saidWords(c)} — ${sp.speaker}`} compact />
        )}
        {!inspecting && askAction}
      </div>
      <AlsoIn full={full} claim={c} sourceIndex={sourceIndex} outletOf={outletOf} />
      {/* The quote in place: the article's own words either side, the
          quote itself marked. The reader checks us without leaving; the
          link opens the article on the quote. */}
      {(c.context_before || c.context_after) && (
        <details className="group mt-1.5">
          <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-[13px] font-semibold" style={{ color: "var(--accent)" }}>
            In the report
            <ChevronDown className="transition-transform group-open:rotate-180" />
          </summary>
          <p {...textAttrs(c.lang ?? detectScript(c.quote_text))} className="mt-1.5 border-l-2 pl-3" style={{ borderColor: "var(--line-strong)", color: "var(--ink-2)", font: "var(--t-body-s)" }}>
            {c.context_before && <>…{c.context_before} </>}
            <mark className="rounded-[2px] px-0.5" style={{ background: "var(--accent-soft)", color: "var(--ink)" }}>{c.quote_text}</mark>
            {c.context_after && <> {c.context_after}…</>}
          </p>
        </details>
      )}
    </>;
    return (
      <div key={`${c.article_id}-${index}`} className="grid min-w-0">
        <Words claim={c} font={full ? "var(--inspection-quote)" : "var(--t-quote)"} color="var(--ink)" />
        {full ? <>
          {c.translated && <LangLabel claim={c} />}
          {isReported(c) && <ReportedLabel claim={c} />}
          <div className="quote-origin">{source}{timestamp}</div>
          <details className="quote-inspect">
            <summary>Inspect report <ChevronRight size={14} /></summary>
            {evidence}
          </details>
          {inspecting && askAction}
        </> : evidence}
      </div>
    );
  }
  return (
    <article className={compact ? "quote-stack" : full ? (inspecting ? "quote-detail" : "quote-group") : "p-card grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 p-4 sm:p-[18px]"}>
      <header className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          {initials(sp.speaker)}
        </span>
        <div className="min-w-0">
          <h3 dir="auto" className="text-[15px] font-semibold leading-[1.25]" style={{ overflowWrap: "anywhere" }}>{sp.speaker}</h3>
          {/* Who they are, as the articles put it — never a title we supplied. */}
          {sp.role && sp.role !== sp.speaker && <p dir="auto" className="text-[13px] leading-[1.35]" style={{ color: "var(--ink-2)" }}>{sp.role}</p>}
          {!eventId && <p className="text-[12.5px] leading-[1.3]" style={{ color: "var(--ink-3)" }}>
            {speakerCount} · {outlets} {outlets === 1 ? "outlet" : "outlets"}
            {/* Counted, the way the coverage bar counts languages. */}
            {multilingual && ` · ${languages.length} languages`}
          </p>}
        </div>
        {compact && units.length > 1 && <button type="button" aria-haspopup="dialog" className="quote-count"
          aria-label={`All ${speakerCount} by ${sp.speaker}`} onClick={event => onMore(event.currentTarget)}>
          {speakerCount} <ChevronRight size={14} />
        </button>}
      </header>
      {compact ? <div className="quote-panels">{shown.map(({ lead }) => renderClaim(lead))}</div> : shown.map(({ lead, also }) => {
        const languages = new Set([lead, ...also].map(item => item.claim.lang).filter(Boolean));
        return <div key={lead.index} className={full ? (inspecting ? "min-w-0" : "quote-entry") : "grid gap-3 border-t pt-3"} style={{ borderColor: "var(--line)" }}>
          {renderClaim(lead)}
          {also.length > 0 && (inspecting
            ? <details className="quote-inspect"><summary>Other versions ({also.length})</summary>{also.map(renderClaim)}</details>
            : <div className="grid gap-3 border-l-2 pl-3" style={{ borderColor: "var(--line-strong)" }}>
              {languages.size > 1 && <p className="reader-meta">The same statement in {languages.size} languages. At most one is the words as spoken.</p>}
              {also.map(renderClaim)}
            </div>)}
        </div>;
      })}
      {!compact && !full && units.length > limit && (
        <button type="button" onClick={() => setLimit(count => count + QUOTES_STEP)} className="p-btn p-btn--text p-btn--sm justify-self-start">
          Show {Math.min(QUOTES_STEP, units.length - limit)} more
        </button>
      )}
    </article>
  );
}
