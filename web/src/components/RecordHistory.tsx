"use client";

import { useState } from "react";
import { fetchVersions, type RecordCorrection, type RecordVersion } from "@/lib/api";
import { StatusPill } from "@/components/StatusPill";
import { Alert, SelectField } from "@/components/ui";
import { istStamp, shortDate } from "@/lib/dateline";

/** Why a record was corrected, in a reader's words. */
export const REASON_WORDS: Record<RecordCorrection["reason"], string> = {
  source_correction: "The outlet corrected its report.",
  prism_error: "Prism corrected its own error.",
};

/** The most versions the API serves for one record (api/routes/corrections.py, LIMIT 50). */
const VERSIONS_SERVED = 50;

export function RecordHistory({ eventId, corrections, current, onVersions }: {
  eventId: string;
  corrections?: RecordCorrection[];
  current: { title: string; summary?: string | null; brief?: string | null; updated?: string | null };
  onVersions: (versions: RecordVersion[]) => void;
}) {
  const [versions, setVersions] = useState<RecordVersion[] | null>(null);
  const [loadedCorrections, setLoadedCorrections] = useState<RecordCorrection[]>();
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const toggle = async () => {
    if (loading) return;
    if (versions !== null) {
      setExpanded(!expanded);
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const result = await fetchVersions(eventId);
      if (!Array.isArray(result.versions)) throw new Error("Versions unavailable");
      setVersions(result.versions);
      setLoadedCorrections(result.corrections);
      onVersions(result.versions);
      setExpanded(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const notes = loadedCorrections ?? corrections;
  const earlier = versions?.[selected];
  const date = (iso: string) => Number.isFinite(Date.parse(iso)) ? istStamp(iso) : "time unknown";
  return (
    <div className="record-feedback grid gap-4">
      {notes?.length ? (
        <ul aria-label="Corrections">
          {notes.map((c) => (
            <li key={c.created_at + c.note} className="grid gap-1.5 border-t py-3 first:border-t-0" style={{ borderColor: "var(--line)" }}>
              <p className="flex flex-wrap items-center gap-2">
                <StatusPill status="corrected" />
                <span className="p-meta">
                  <time dateTime={c.created_at} className="p-meta__prov">{shortDate(c.created_at) || "Date unknown"}</time>
                  <span className="p-meta__sep" />
                  <span style={{ font: "500 13px/1.3 var(--font-read)", color: "var(--ink-2)" }}>{REASON_WORDS[c.reason] ?? c.reason}</span>
                </span>
              </p>
              <p style={{ font: "var(--t-body-s)" }}>{c.note}</p>
            </li>
          ))}
        </ul>
      ) : <p>{notes ? "No corrections listed." : "Correction information is unavailable."}</p>}
      <button type="button" onClick={toggle} aria-expanded={expanded} aria-disabled={loading} className="p-btn justify-self-start">
        {loading ? "Loading earlier versions…" : failed ? "Retry earlier versions" : expanded ? "Hide earlier readings" : "Compare earlier readings"}
      </button>
      {expanded && versions && (versions.length === 0 ? (
        <p role="status">No earlier snapshots are available.</p>
      ) : earlier && (
        <>
          {versions.length >= VERSIONS_SERVED && <p>Showing the latest {VERSIONS_SERVED} earlier snapshots.</p>}
          {versions.length > 1 && <SelectField label="Earlier snapshot" value={String(selected)} onChange={v => setSelected(Number(v))}
            options={versions.map((v, i) => ({ value: String(i), label: `${i + 1}. ${date(v.replaced_at)} · ${v.title || "Headline unavailable"}` }))} />}
          <section className="grid gap-1 border-t pt-3" aria-label="Earlier reading">
            <h3>Earlier reading · replaced <time dateTime={earlier.replaced_at}>{date(earlier.replaced_at)}</time></h3>
            <strong>{earlier.title ?? "Earlier headline unavailable"}</strong>
            <p>{earlier.summary ?? "Earlier summary unavailable"}</p>
            {earlier.brief && <p>{earlier.brief}</p>}
          </section>
          <section className="grid gap-1 border-t pt-3" aria-label="Current reading">
            <h3>Current reading · {current.updated ? <time dateTime={current.updated}>{date(current.updated)}</time> : "update time unknown"}</h3>
            <strong>{current.title}</strong>
            <p>{current.summary ?? "Current summary unavailable"}</p>
            {current.brief && <p>{current.brief}</p>}
          </section>
        </>
      ))}
      {failed && <Alert tone="error">The earlier versions could not be loaded. Try again.</Alert>}
    </div>
  );
}
