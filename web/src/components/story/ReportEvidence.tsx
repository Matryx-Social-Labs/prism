"use client";

import { createContext, useContext, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { reportUrl } from "@/lib/images";
import { ReportCard, SourceList } from "@/components/SourceList";
import { ReaderButton } from "@/components/reader/Actions";
import { useDisclosure } from "@/components/reader/useDisclosure";
import type { ClaimOut, SourceRef } from "@/lib/api";
import { OutletIcon } from "@/components/Coverage";
import { ArrowRight, ReaderIcon } from "@/components/icons";
import { LANG_NAME, langName, langNative, textAttrs } from "@/lib/languages";

const OUTLET_PREVIEW_LIMIT = 6;

type ReportSet = {
  reports: Map<string, SourceRef>;
  openSheet: (from: HTMLElement) => void;
};

export const RecordReports = createContext<ReportSet | null>(null);

/** A claim points to its own report. Other uses of Said retain their plain marker. */
export function ReportCitation({ articleId, claim, number }: { articleId: string; claim?: ClaimOut; number: number }) {
  const set = useContext(RecordReports);
  const report = set?.reports.get(articleId);
  const marker = <span className="font-mono text-[11px] font-normal">[{number}]</span>;
  if (!set || !report) return marker;
  return <InlineReport report={report} claim={claim} number={number} openSheet={set.openSheet}>{marker}</InlineReport>;
}

function InlineReport({ report, claim, number, openSheet, children }: {
  report: SourceRef; claim?: ClaimOut; number: number; openSheet: ReportSet["openSheet"]; children: React.ReactNode;
}) {
  const { root, trigger, open, setOpen } = useDisclosure();
  const id = useId();
  // WebKit can focus a pointer target's ancestor before click. Anchor both the
  // trigger and its preview inside the disclosure without adding a Tab stop.
  return (
    <div ref={root} tabIndex={-1} className={open ? "w-full min-w-0" : undefined}>
      <button type="button" ref={trigger} aria-label={`Inspect report ${number} from ${report.source_name}`}
        className="reader-action reader-chip" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(!open);
        }}>{children}</button>
      {open && <section id={id} aria-label={`Original report ${number}`} className="record-report-preview p-card my-2 grid min-w-0 gap-2 p-3">
        <p className="reader-meta">Original report</p>
        <ReportCard source={report} compact />
        {claim && (claim.context_before || claim.context_after) && <p {...textAttrs(claim.lang)} className="reader-meta">
          {claim.context_before} <strong>{claim.quote_text}</strong> {claim.context_after}
        </p>}
        <ReaderButton label="All reports" variant="text" aria-haspopup="dialog" onClick={() => {
          setOpen(false);
          if (trigger.current) openSheet(trigger.current);
        }} />
      </section>}
    </div>
  );
}

export function groupOutlets(sources: SourceRef[]) {
  const groups = new Map<string, SourceRef[]>();
  for (const source of sources) {
    const key = source.publisher || source.source_slug;
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.push(source);
    else groups.set(key, [source]);
  }
  return Array.from(groups.values());
}

function Publisher({ report, detail = false }: { report: SourceRef; detail?: boolean }) {
  const name = report.source_name?.trim() || "Outlet unavailable";
  const language = report.language || (report.publisher ? "en" : null);
  const url = reportUrl(report.url) ? report.url : null;
  const content = <>
    <OutletIcon publisher={report.publisher} domain={report.domain} code={report.code ?? ""} name={name} size={34} />
    <span><bdi>{name}</bdi>{language && (detail || language !== "en") && <small>{langName(language)}</small>}
      {!url && <small>Original link unavailable</small>}</span>
    {url && <ReaderIcon name="open-original" size={16} />}
  </>;
  return url ? <a className="record-publisher" href={url} target="_blank" rel="noopener noreferrer"
    aria-label={[name, language && langName(language), "Open original in a new tab"].filter(Boolean).join(" · ")}
    title={report.title ?? undefined}>{content}</a> : <span className="record-publisher">{content}</span>;
}

const lead = (group: SourceRef[]) => group.find(report => reportUrl(report.url)) ?? group[0];
const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");

export function OutletReports({ groups, open }: { groups: SourceRef[][]; open: (from: HTMLElement) => void }) {
  if (!groups.length) return null;
  return <section id="sources" aria-label="Coverage">
    {groups.length === 1 ? <span className="reader-meta">Reported by</span> :
      <header className="record-coverage-heading"><h2>Coverage</h2><span>{groups.length} outlets</span></header>}
    <div className="record-publishers">{groups.slice(0, OUTLET_PREVIEW_LIMIT).map(group =>
      <Publisher key={group[0].article_id} report={lead(group)} detail={groups.length === 1} />)}</div>
    {groups.length > 4 && <button type="button" aria-haspopup="dialog"
      className={groups.length <= OUTLET_PREVIEW_LIMIT ? "directory-trigger narrow-only" : "directory-trigger"}
      onClick={e => open(e.currentTarget)}>View all {groups.length} outlets <ArrowRight size={16} /></button>}
  </section>;
}

const languageCodes = new Map(Object.keys(LANG_NAME).flatMap(code =>
  [code, langName(code), langNative(code)].map(label => [normalize(label), code] as const)));

export function OutletDirectory({ groups }: { groups: SourceRef[][] }) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const directory = useMemo(() => groups.map(group => {
    const primary = lead(group);
    return {
      primary,
      masthead: [primary.source_name, primary.publisher].map(value => normalize(value ?? "")),
      editions: group.map(report => ({
        report, names: [report.source_name, report.code].map(value => normalize(value ?? "")),
        language: report.language || (report.publisher ? "en" : null),
      })),
    };
  }).sort((a, b) => (a.primary.source_name ?? "").localeCompare(b.primary.source_name ?? "")), [groups]);

  const words = query.trim().split(/\s+/u);
  const suffix = normalize(words.at(-1) ?? "");
  const language = languageCodes.get(suffix);
  const wholeName = normalize(query);
  const prefix = normalize(words.slice(0, -1).join(" "));
  const partialLanguages = new Set<string>();
  if (suffix && !language) {
    for (const [label, code] of languageCodes) {
      if (label.startsWith(suffix)) partialLanguages.add(code);
    }
  }
  const matches = directory.flatMap(({ primary, masthead, editions }) => {
    if (!wholeName) return [primary];
    const nameMatches = (key: string, names: string[]) =>
      masthead.some(label => label.includes(key)) || names.some(label => label.includes(key));
    let unavailable: SourceRef | undefined;
    for (const edition of editions) {
      const languageMatch = edition.language && (language ? edition.language === language : partialLanguages.has(edition.language));
      const matchesQuery = (languageMatch && nameMatches(prefix, edition.names))
        || (!language && nameMatches(wholeName, edition.names));
      if (!matchesQuery) continue;
      if (reportUrl(edition.report.url)) return [edition.report];
      unavailable ??= edition.report;
    }
    return unavailable ? [unavailable] : [];
  });
  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [query]);
  return <div className="record-directory">
    <div className="directory-tools"><input ref={input} type="search" aria-label="Search by outlet or language"
      placeholder="Search by outlet or language" value={query} onChange={e => setQuery(e.target.value)} />
      {query && <button type="button" onClick={() => { setQuery(""); input.current?.focus(); }}>Clear search</button>}</div>
    <div className="directory-meta reader-meta"><span role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? "outlet" : "outlets"}` : "No matching outlets"}</span>
      {matches.some(report => reportUrl(report.url)) && <span>Opens in a new tab</span>}
    </div>
    <div ref={results} className="directory-results" onFocus={e => {
      if (e.target === e.currentTarget) return;
      const list = e.currentTarget;
      const view = list.getBoundingClientRect();
      const row = e.target.getBoundingClientRect();
      if (row.top < view.top || row.height > view.height) list.scrollTop += Math.floor(row.top - view.top);
      else if (row.bottom > view.bottom) list.scrollTop += Math.ceil(row.bottom - view.bottom);
    }}>
      {matches.map(report => <Publisher key={report.article_id} report={report} detail />)}
    </div>
  </div>;
}

export function ReportLanguages({ sources, languages, count, index }: {
  sources: SourceRef[]; languages: string[]; count: number | null; index: Map<string, number>;
}) {
  const [selected, setSelected] = useState<string>();
  if (!languages.length) return null;
  const matches = selected ? sources.filter(source => (source.language ?? (source.publisher ? "en" : null)) === selected) : [];
  const report = matches.length ? lead(matches) : undefined;
  return <details className="record-languages">
    <summary>{count == null ? "Report languages" : `${count} ${count === 1 ? "language" : "languages"}`}</summary>
    <ul>{languages.map(language => <li key={language}>
      <button type="button" aria-expanded={selected === language}
        onClick={() => setSelected(selected === language ? undefined : language)}>{langName(language)}</button>
      {selected === language && report && <ReportCard source={report} n={index.get(report.article_id)} compact />}
    </li>)}</ul>
  </details>;
}

/** Citation numbers retain their supplied positions in either reading order. */
export function OriginalReports({ sources, index }: { sources: SourceRef[]; index: Map<string, number> }) {
  const [order, setOrder] = useState("record");
  const reports = useMemo(() => order === "record" ? sources : [...sources].sort((a, b) =>
    (Date.parse(b.published_at ?? "") || 0) - (Date.parse(a.published_at ?? "") || 0)), [sources, order]);
  return <div className="record-originals">
    <div className="originals-tools">
      <span className="reader-meta">{sources.length} {sources.length === 1 ? "report" : "reports"}</span>
      {sources.length > 1 && <select aria-label="Report order" value={order} onChange={e => setOrder(e.target.value)}>
        <option value="record">Record order</option>
        <option value="latest">Latest first</option>
      </select>}
    </div>
    <SourceList sources={reports} sourceIndex={index} compact />
  </div>;
}
