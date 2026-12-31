"use client";

import { createContext, useContext, useId } from "react";
import { reportUrl } from "@/lib/images";
import { ReportCard, SourceList } from "@/components/SourceList";
import { ReaderButton } from "@/components/reader/Actions";
import { useDisclosure } from "@/components/reader/useDisclosure";
import type { ClaimOut, SourceRef } from "@/lib/api";
import { textAttrs } from "@/lib/languages";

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
  return (
    <div ref={root} className={open ? "w-full min-w-0" : undefined}>
      <button type="button" ref={trigger} aria-label={`Inspect report ${number} from ${report.source_name}`}
        className="reader-action reader-chip" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(!open);
        }}>{children}</button>
      {/* WebKit moves pointer focus to the nearest focusable ancestor before click.
          Keep that focus inside the disclosure while its link or sheet button activates. */}
      {open && <section tabIndex={-1} id={id} aria-label={`Original report ${number}`} className="record-report-preview p-card my-2 grid min-w-0 gap-2 p-3">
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

export function OutletReports({ sources, index }: { sources: SourceRef[]; index: Map<string, number> }) {
  const groups = new Map<string, SourceRef[]>();
  for (const source of sources) {
    const key = source.publisher || source.source_slug;
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.push(source);
    else groups.set(key, [source]);
  }
  return <ul className="grid gap-2">
    {Array.from(groups).slice(0, OUTLET_PREVIEW_LIMIT).map(([key, group]) => {
      const lead = group.find(report => reportUrl(report.url)) ?? group[0];
      return <li key={key}>
        <ReportCard source={lead} n={index.get(lead.article_id)} compact />
        {group.length > 1 && <details>
          <summary className="reader-meta cursor-pointer px-3 py-3">
            Other reports ({group.length - 1})
          </summary>
          <SourceList sources={group.filter(report => report !== lead)} sourceIndex={index} compact />
        </details>}
      </li>;
    })}
  </ul>;
}
