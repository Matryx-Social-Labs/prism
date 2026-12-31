"use client";

import { useState } from "react";
import { fetchVersions, type RecordCorrection, type RecordVersion } from "@/lib/api";
import { ArrowUp, InfoIcon } from "@/components/icons";
import { jumpTo } from "@/components/story/StoryNav";
import { Alert, SelectField } from "@/components/ui";
import { istStamp, shortDate } from "@/lib/dateline";

/** Why a record was corrected, in a reader's words. */
export const REASON_WORDS: Record<RecordCorrection["reason"], string> = {
  source_correction: "The outlet corrected its report.",
  prism_error: "Prism corrected its own error.",
};

/** The most versions the API serves for one record (api/routes/corrections.py, LIMIT 50). */
const VERSIONS_SERVED = 50;

/** The public log has no correction ID. Only identical entries can be coalesced. */
export function correctionNotes(current?: RecordCorrection[] | null, historical?: RecordCorrection[] | null, eventId?: string) {
  const seen = new Set<string>();
  return [...(current ?? []), ...(historical ?? [])].filter(entry => {
    if (!entry.note?.trim() || (eventId && entry.event_id && entry.event_id !== eventId)) return false;
    const key = JSON.stringify([entry.created_at, entry.reason, entry.note]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function RecordHistory({ eventId, corrections: notes = [], current, onVersions, children, feedback }: {
  children?: React.ReactNode;
  feedback?: React.ReactNode;
  eventId: string;
  corrections?: RecordCorrection[];
  current: { title: string; summary?: string | null; brief?: string | null; updated?: string | null };
  onVersions: (versions: RecordVersion[], corrections?: RecordCorrection[]) => void;
}) {
  const [versions, setVersions] = useState<RecordVersion[] | null>(null);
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
      onVersions(result.versions, result.corrections);
      setExpanded(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const earlier = versions?.[selected];
  const date = (iso: string) => Number.isFinite(Date.parse(iso)) ? istStamp(iso) : "time unknown";
  return (
    <>
      {notes.map((note, index) => <section key={note.created_at + index} id={index === 0 ? "history" : undefined} className="record-correction">
        <h2>Correction</h2>
        <div className="reader-meta">
          {Number.isFinite(Date.parse(note.created_at)) && <><time dateTime={note.created_at}>{shortDate(note.created_at)}</time> · </>}
          {REASON_WORDS[note.reason] ?? note.reason}
        </div>
        <p>{note.note}</p>
      </section>)}
      <div className="record-context" id="record-about">
        <details id={notes.length ? undefined : "history"}><summary><InfoIcon size={16} />About this record</summary>
          <div className="record-feedback grid gap-4">
            {children}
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
            {feedback}
          </div>
        </details>
        <button type="button" onClick={() => jumpTo("record-top")}>Back to top <ArrowUp size={16} /></button>
      </div>
    </>
  );
}
