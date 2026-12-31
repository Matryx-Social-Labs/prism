"use client";

import { RecordReports, ReportCitation } from "@/components/story/ReportEvidence";
import { reportUrl } from "@/lib/images";
import { Ago } from "@/components/Ago";
import { useContext, useEffect, useRef, useState } from "react";
import { useAsk } from "@/components/AskContext";
import type { ClaimOut, SpeakerClaims } from "@/lib/api";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown } from "@/components/icons";
import { OutletIcon } from "@/components/Coverage";
import { quoteLink } from "@/lib/quoteLink";
import { detectScript, langName, langNative, textAttrs } from "@/lib/languages";
import { loadProfile } from "@/lib/profile";
import { isReported, quoteAddress, quoteOutlets, saidCount, saidWords, unitsForReader } from "@/lib/quotes";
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
export function Words({ claim, font, color }: { claim: ClaimOut; font: string; color: string }) {
  // An untagged quote still needs a lang for the :lang() rules (upright Indic) and for dir=auto on Urdu.
  const lang = claim.lang ?? detectScript(claim.quote_text) ?? undefined;
  if (isReported(claim)) {
    return (
      <p {...textAttrs(lang)} className="border-l-2 border-dashed pl-3" style={{ font: "var(--t-body)", color, borderColor: "var(--line-strong)", textWrap: "pretty", overflowWrap: "anywhere" }}>
        {claim.quote_text}
      </p>
    );
  }
  return (
    <blockquote {...textAttrs(lang)} className="font-record" style={{ font, color, textWrap: "pretty", overflowWrap: "anywhere" }}>
      “{claim.quote_text}”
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
};

export function Said({ claims, ...props }: SaidProps) {
  const [prefer, setPrefer] = useState<readonly string[]>([]);
  const [filter, setFilter] = useState<number | "all" | null>(null);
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
      setEdges({ previous: offset > 1, next: offset + node.clientWidth < node.scrollWidth - 1 });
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
  const groups = claims.map((sp, si) => ({ sp, si })).filter(({ sp }) => sp.claims.length);
  if (!groups.length) return null;

  function open(from: HTMLElement, speaker: number | "all") {
    opener.current = from;
    setFilter(speaker);
  }
  function cards(full: boolean) {
    return groups.filter(({ si }) => !full || filter === "all" || filter === si).map(({ sp, si }) =>
      <SpeakerCard key={si} {...props} sp={sp} si={si} prefer={prefer} full={full}
        onMore={from => open(from, si)} onAsk={() => setFilter(null)} />);
  }
  return (
    <div className="grid min-w-0 gap-3">
      {props.eventId && <div className="flex items-center justify-end gap-1">
        {(edges.previous || edges.next) && <>
          <button type="button" className="reader-icon-button" aria-label="Previous speaker" disabled={!edges.previous} onClick={() => step(-1)}><ArrowLeft size={16} /></button>
          <button type="button" className="reader-icon-button" aria-label="Next speaker" disabled={!edges.next} onClick={() => step(1)}><ArrowRight size={16} /></button>
        </>}
        <button type="button" aria-haspopup="dialog" className="reader-action reader-chip"
          onClick={event => open(event.currentTarget, "all")}>View all statements</button>
      </div>}
      <div ref={rail} className={props.eventId ? "record-speakers" : "grid gap-3"}>{cards(false)}</div>
      {filter !== null && <ReaderSheet title="Who said what" onClose={() => setFilter(null)} returnTo={opener}>
        <SelectField label="Speaker" value={String(filter)}
          onChange={value => setFilter(value === "all" ? "all" : Number(value))}
          options={[{ value: "all", label: "All speakers" }, ...groups.map(({ sp, si }) => ({
            value: String(si), label: sp.role ? `${sp.speaker} · ${sp.role}` : sp.speaker,
          }))]} />
        <div className="mt-3 grid gap-3">{cards(true)}</div>
      </ReaderSheet>}
    </div>
  );
}

function SpeakerCard({ sp, si, prefer, sourceIndex, outletOf, eventId, full, onMore, onAsk }: Omit<SaidProps, "claims"> & {
  sp: SpeakerClaims; si: number; prefer: readonly string[]; full: boolean;
  onMore: (from: HTMLElement) => void; onAsk: () => void;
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
  const shown = full ? units : units.slice(0, limit);
  const outlets = quoteOutlets(sp.claims, (id) => outletOf?.(id)?.publisher); // by masthead, as the header counts
  const languages = sp.languages ?? [];
  const multilingual = languages.length > 1;
  function renderClaim({ claim: c, index }: { claim: ClaimOut; index: number }) {
    const n = sourceIndex.get(c.article_id);
    const href = original(c);
    const outlet = outletOf?.(c.article_id);
    const permalink = eventId && `/story/${eventId}/quote/${quoteAddress(c, si, index)}`;
    const credit = <>
      <OutletIcon publisher={outlet?.publisher} domain={outlet?.domain} code={outlet?.code ?? ""} name={c.source_name} size={16} />
      {c.source_name}
    </>;
    return (
      <div key={`${c.article_id}-${index}`} className="grid min-w-0">
        <div className={eventId && !full ? "line-clamp-3" : undefined}><Words claim={c} font="var(--t-quote)" color="var(--ink)" /></div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12.5px] font-medium leading-[1.3]" style={{ color: "var(--ink-3)" }}>
          {n != null && <ReportCitation articleId={c.article_id} claim={c} number={n} />}
          {(eventId || multilingual || c.translated) && <LangLabel claim={c} />}
          {isReported(c) && <ReportedLabel claim={c} />}
          {href && n != null ? (
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Source ${n}: ${c.source_name}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold" style={{ color: "var(--accent)" }}>
              {credit} <ArrowUpRight size={13} />
            </a>
          ) : <span className="inline-flex items-center gap-1.5">{credit}</span>}
          {c.published_at && (full ? <time dateTime={c.published_at}>{shortDate(c.published_at)} {istTime(c.published_at)} IST</time> : <Ago iso={c.published_at} className="font-mono text-[11px] font-normal" />)}
          {full && permalink && <a className="reader-action reader-text" href={permalink}>How it was checked</a>}
          {permalink && (
            <ShareButton url={permalink} label={isReported(c) ? "Share this statement" : undefined} title={`${saidWords(c)} — ${sp.speaker}`} compact />
          )}
          {ask && (
            <button
              type="button"
              onClick={() => {
                onAsk();
                ask({ prefill: `About ${isReported(c) ? "what the report says" : "the quote"} ${saidWords(c, 161)} by ${sp.speaker}: what else did they say on this story, and does any report contradict it?`, via: "quote" });
              }}
              className="min-h-[44px] font-semibold"
              style={{ color: "var(--ink-2)" }}
            >
              {isReported(c) ? "Ask about this" : "Ask about this quote"}
            </button>
          )}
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
      </div>
    );
  }
  return (
    <article className="p-card grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 p-4 sm:p-[18px]">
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
          {sp.role && <p dir="auto" className="text-[13px] leading-[1.35]" style={{ color: "var(--ink-2)" }}>{sp.role}</p>}
          <p className="text-[12.5px] leading-[1.3]" style={{ color: "var(--ink-3)" }}>
            {saidCount(sp.claims)} · {outlets} {outlets === 1 ? "outlet" : "outlets"}
            {/* Counted, the way the coverage bar counts languages. */}
            {multilingual && ` · ${languages.length} languages`}
          </p>
        </div>
      </header>
      {shown.map(({ lead, also }) => {
        const languages = new Set([lead, ...also].map(item => item.claim.lang).filter(Boolean));
        return <div key={lead.index} className="grid gap-3 border-t pt-3" style={{ borderColor: "var(--line)" }}>
          {renderClaim(lead)}
          {also.length > 0 && <div className="grid gap-3 border-l-2 pl-3" style={{ borderColor: "var(--line-strong)" }}>
            {languages.size > 1 && <p className="reader-meta">The same statement in {languages.size} languages. At most one is the words as spoken.</p>}
            {also.map(renderClaim)}
          </div>}
        </div>;
      })}
      {!full && units.length > limit && (
        <button type="button" onClick={() => setLimit(count => count + QUOTES_STEP)} className="p-btn p-btn--text p-btn--sm justify-self-start">
          Show {Math.min(QUOTES_STEP, units.length - limit)} more
        </button>
      )}
      {eventId && !full && (
        <button type="button" aria-haspopup="dialog" onClick={event => onMore(event.currentTarget)} className="p-btn p-btn--text p-btn--sm justify-self-start">
          All statements by {sp.speaker}
        </button>
      )}
    </article>
  );
}
