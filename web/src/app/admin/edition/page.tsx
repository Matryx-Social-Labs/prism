"use client";

/**
 * The day's edition before readers get it (T-038). The preview is what the
 * next write would store, whatever PRISM_EDITION says. A founder pins a record
 * (it leads, in the rule's order among the pins) or removes it; Clear undoes
 * either. Only a record the day's window can hold may be pinned: a pin never
 * lets in a one-outlet record. Every change is in the audit log, and a stored
 * edition of that day is rewritten at once.
 */

import Link from "next/link";
import { useEffect, useState } from "react";

import { AdminHead, AdminSection, Quiet, useAdmin } from "@/components/admin/AdminShell";
import { istClock } from "@/components/admin/AuditItem";
import { dayLabel } from "@/components/admin/charts/format";
import { Alert } from "@/components/ui";
import {
  AdminError,
  clearEditionOverride,
  fetchAdminEdition,
  setEditionOverride,
  type AdminEdition,
  type EditionAction,
} from "@/lib/admin";
import { istToday } from "@/lib/archive";
import { LANG_NATIVE, langName, textAttrs } from "@/lib/languages";

type Item = AdminEdition["items"][number];

const counts = (outlets: number, languages: number) =>
  `${outlets} ${outlets === 1 ? "outlet" : "outlets"} · ${languages} ${languages === 1 ? "language" : "languages"}`;
const at = (iso: string) => `${dayLabel(iso)} ${istClock(iso)} IST`;
const hour = (h: number) => `${String(h).padStart(2, "0")}:00 IST`;

function headLine(d: AdminEdition): string {
  const stored = d.stored ? `STORED VERSION ${d.stored.version}, ${at(d.stored.updated_at).toUpperCase()}` : "NOT WRITTEN YET";
  return `${d.date} · ${langName(d.lang).toUpperCase()} · ${d.items.length} ${d.items.length === 1 ? "RECORD" : "RECORDS"} · SWITCH ${d.switch.toUpperCase()} · WRITTEN FROM ${hour(d.edition_hour)} · ${stored}`;
}

function EditionItem({ item, busy, onSet, onClear }: {
  item: Item; busy: boolean; onSet: (a: EditionAction) => void; onClear: () => void;
}) {
  return (
    <li className="grid gap-2 border-b py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start" style={{ borderColor: "var(--line)" }}>
      <div className="grid min-w-0 gap-1">
        {item.headline ? (
          <Link href={`/story/${item.id}`} {...textAttrs(item.headline.lang)} className="underline-offset-4 hover:underline" style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>
            {item.headline.text}
          </Link>
        ) : (
          <Quiet>No outlet headline in this language</Quiet>
        )}
        <span className="p-count whitespace-normal">
          {item.pinned && <strong>Pinned</strong>}
          {item.pinned && " · "}
          {counts(item.outlets, item.languages)}
          {item.headline && ` · ${item.headline.outlet}`}
          {item.subject && ` · ${item.subject}`}
        </span>
        {item.story && <span className="text-[15px]">Story: {item.story.name}</span>}
        {item.quote && (
          <blockquote className="text-[15px]" style={{ color: "var(--ink-2)" }}>
            <span {...textAttrs(item.quote.lang)}>“{item.quote.text}”</span> — {item.quote.speaker}
          </blockquote>
        )}
      </div>
      <div className="flex gap-2">
        {item.pinned ? (
          <button type="button" className="p-btn p-btn--secondary p-btn--sm" disabled={busy} onClick={onClear}>Unpin</button>
        ) : (
          <button type="button" className="p-btn p-btn--secondary p-btn--sm" disabled={busy} onClick={() => onSet("pin")}>Pin</button>
        )}
        <button type="button" className="p-btn p-btn--destructive p-btn--sm" disabled={busy} onClick={() => onSet("remove")}>Remove</button>
      </div>
    </li>
  );
}

export default function EditionAdminPage() {
  const { session } = useAdmin();
  const [date, setDate] = useState(istToday);
  const [lang, setLang] = useState("en");
  const [doc, setDoc] = useState<AdminEdition | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [reads, setReads] = useState(0); // bumped after a change, to read the day again

  // `live`: a slower answer for a day or language no longer picked is dropped, so the list
  // shown (and the day a Pin is made on) is always the picker's.
  useEffect(() => {
    let live = true;
    fetchAdminEdition(session, date, lang)
      .then((d) => live && setDoc(d))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Could not load the edition"))
      .finally(() => live && setBusy(""));
    return () => {
      live = false;
    };
  }, [session, date, lang, reads]);

  const pick = (next: { date?: string; lang?: string }) => {
    setDoc(null);
    setError("");
    if (next.date) setDate(next.date);
    if (next.lang) setLang(next.lang);
  };

  // An override is per day (the same records in every language): made on the day shown, which
  // is always the picker's. `goneIsDone`: DELETE answers 404 when the override is already gone,
  // which is what Clear wanted.
  const act = async (id: string, call: () => Promise<unknown>, goneIsDone = false) => {
    setBusy(id);
    setError("");
    try {
      await call();
    } catch (e) {
      if (!(goneIsDone && e instanceof AdminError && e.status === 404)) {
        setError(e instanceof Error ? e.message : "The change was refused");
      }
    } finally {
      setReads((n) => n + 1); // the read clears `busy`
    }
  };
  const set = (id: string, action: EditionAction) => void act(id, () => setEditionOverride(session, date, id, action));
  const clear = (id: string) => void act(id, () => clearEditionOverride(session, date, id), true);

  return (
    <>
      <AdminHead title="Edition" line={doc ? headLine(doc) : null}>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="edition-day">Day</label>
          <input id="edition-day" type="date" className="p-input w-auto" value={date} required onChange={(e) => e.target.value && pick({ date: e.target.value })} />
          <label className="sr-only" htmlFor="edition-lang">Language</label>
          <select id="edition-lang" className="p-input w-auto" value={lang} onChange={(e) => pick({ lang: e.target.value })}>
            {Object.keys(LANG_NATIVE).map((code) => (
              <option key={code} value={code}>{langName(code)}</option>
            ))}
          </select>
        </div>
      </AdminHead>
      {error && <Alert tone="error">{error}</Alert>}
      {doc && (
        <>
          <AdminSection
            title="The edition"
            sub={`${doc.outlets_read} OUTLETS READ`}
            hint="What the next write stores, whatever the switch says. A pinned record leads; a removed one is left out. Recorded in the audit log."
          >
            {doc.items.length === 0 && <Quiet>No record of this day&apos;s window is eligible: it needs two outlets.</Quiet>}
            <ol aria-label="The edition">
              {doc.items.map((i) => (
                <EditionItem key={i.id} item={i} busy={busy === i.id} onSet={(a) => set(i.id, a)} onClear={() => clear(i.id)} />
              ))}
            </ol>
          </AdminSection>
          <AdminSection title="Runners-up" hint="The next eligible records the rule did not choose.">
            {doc.runners_up.length === 0 && <Quiet>No other record is eligible.</Quiet>}
            <ul aria-label="Runners-up">
              {doc.runners_up.map((r) => (
                <li key={r.id} className="grid gap-2 border-b py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" style={{ borderColor: "var(--line)" }}>
                  <div className="grid min-w-0 gap-1">
                    <Link href={`/story/${r.id}`} className="underline-offset-4 hover:underline" style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>
                      {r.title ?? r.id}
                    </Link>
                    <span className="p-count whitespace-normal">{counts(r.outlets, r.languages)}{r.subject && ` · ${r.subject}`}</span>
                  </div>
                  <button type="button" className="p-btn p-btn--secondary p-btn--sm justify-self-start" disabled={busy === r.id} onClick={() => set(r.id, "pin")}>Pin</button>
                </li>
              ))}
            </ul>
          </AdminSection>
          <AdminSection title="Pins and removes" hint="One per record for the day, in every language.">
            {doc.overrides.length === 0 && <Quiet>Nothing pinned or removed on this day.</Quiet>}
            <ul aria-label="Pins and removes">
              {doc.overrides.map((o) => (
                <li key={o.event_id} className="grid gap-2 border-b py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" style={{ borderColor: "var(--line)" }}>
                  <div className="grid min-w-0 gap-1">
                    <span style={{ font: "var(--t-title-s)", color: "var(--ink)" }}>{o.title ?? o.event_id}</span>
                    <span className="p-count whitespace-normal">{o.action === "pin" ? "Pinned" : "Removed"} by {o.actor} · {at(o.created_at)}</span>
                  </div>
                  <button type="button" className="p-btn p-btn--secondary p-btn--sm justify-self-start" disabled={busy === o.event_id} onClick={() => clear(o.event_id)}>Clear</button>
                </li>
              ))}
            </ul>
          </AdminSection>
        </>
      )}
    </>
  );
}
