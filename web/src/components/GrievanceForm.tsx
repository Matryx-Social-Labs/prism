"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, SelectField, TextField } from "@/components/ui";
import { GRIEVANCE_KINDS, fileGrievance, isKind, type FiledGrievance } from "@/lib/grievance";
import { reportUrl } from "@/lib/images";
import { istStamp } from "@/lib/dateline";
import { GRIEVANCE_OFFICER } from "@/lib/legal";

import type { SourceRef, RecordVersion } from "@/lib/api";
import { OutletIcon } from "@/components/Coverage";
import { fallbackCode } from "@/lib/sources";

export interface ReportContext {
  sources: SourceRef[];
  versions: RecordVersion[] | null;
  updated?: string | null;
}

const BODY_MIN = 10;
const BODY_MAX = 5000;

const istDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });

/**
 * One private edit/review flow for record reports and the grievance page.
 * The API accepts a page and free text. Include the reviewed attachment in
 * the body so the officer and the reader's receipt get the same context.
 */
export function GrievanceForm({ initialKind = "", initialRecord = "", context, onCancel }: { initialKind?: string; initialRecord?: string; context?: ReportContext; onCancel?: () => void }) {
  const [category, setCategory] = useState(isKind(initialKind) ? initialKind : "");
  const [page, setPage] = useState(initialRecord);
  const [body, setBody] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState(""); // the honeypot: people never see it
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filed, setFiled] = useState<(FiledGrievance & { email: string }) | null>(null);

  const [review, setReview] = useState(false);
  const [articleId, setArticleId] = useState("");
  const [revision, setRevision] = useState("");
  const source = context?.sources.find(s => s.article_id === articleId);
  const version = context?.versions?.find(v => v.replaced_at === revision);
  const reading = version ? `Earlier reading replaced: ${version.replaced_at}` : context?.updated && `Record updated: ${context.updated}`;
  const attachment = [
    source && `Report: ${source.source_name} · ${source.title} [${source.article_id}]`,
    reading,
  ].filter(Boolean).join("\n");
  const message = attachment ? `${body.trim()}\n\n${attachment}` : body.trim();
  const sending = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const focusPanel = useRef(Boolean(context));
  useEffect(() => {
    if (focusPanel.current) panel.current?.focus();
  }, [review, filed]);

  function cancel() {
    if (onCancel) return onCancel();
    setBody("");
    setEmail("");
    setName("");
    setWebsite("");
    setPage(initialRecord);
    setCategory(isKind(initialKind) ? initialKind : "");
    setReview(false);
    setError("");
  }

  if (filed) {
    return (
      <div ref={panel} tabIndex={-1} className="record-feedback"><Alert title={<>Received · <span className="p-mono">{filed.ref}</span></>}>
        <p>
          {filed.acknowledged
            ? `The acknowledgement, with a copy of your complaint, is on its way to ${filed.email}.`
            : `Your complaint is saved, but the acknowledgement could not be emailed to ${filed.email}. Keep this reference.`}{" "}
          {GRIEVANCE_OFFICER.name} will decide it by {istDate(filed.decide_by)} and write to you with the outcome. Quote {filed.ref} if you write to{" "}
          <a href={`mailto:${GRIEVANCE_OFFICER.email}`} className="p-link">{GRIEVANCE_OFFICER.email}</a>.
        </p>
      </Alert></div>
    );
  }

  const preview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isKind(category)) return setError("Choose what the complaint is about.");
    if (body.trim().length < BODY_MIN) return setError(`Say what is wrong in at least ${BODY_MIN} characters.`);
    if (message.length > BODY_MAX) return setError("Shorten your note or remove the attached report to fit 5,000 characters.");
    focusPanel.current = true;
    setError("");
    setReview(true);
  };

  const submit = async () => {
    if (!review || sending.current || !isKind(category)) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const done = await fileGrievance({ category, body: message, email, name, subject_url: page, website });
      setFiled({ ...done, email: email.trim() });
    } catch (err) {
      sending.current = false;
      setError(err instanceof Error ? err.message : "Your complaint could not be sent.");
    } finally {
      setBusy(false);
    }
  };

  const sourceLink = source && <div className="flex items-center gap-2">
    <OutletIcon publisher={source.publisher} domain={source.domain} code={source.code ?? fallbackCode(source.source_name)} name={source.source_name} size={20} />
    {reportUrl(source.url) ? <a className="p-link" href={source.url} target="_blank" rel="noopener noreferrer">{source.source_name} · {source.title}</a>
      : <span>{source.source_name} · {source.title} · Article link unavailable</span>}
  </div>;
  if (review) return (
    <div className="record-feedback grid gap-4" ref={panel} tabIndex={-1} aria-label="Review your complaint" role="region">
      <h3>Review your complaint</h3>
      <p>{category}</p>
      {page && <p>Page · {page}</p>}
      {sourceLink}
      {source && <p>Article reference · {source.article_id}</p>}
      {reading && <p>{reading}</p>}
      <p className="whitespace-pre-wrap">{body.trim()}</p>
      <p>{name && `${name} · `}{email}</p>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="p-btn" disabled={busy} onClick={() => { setReview(false); setError(""); }}>Edit</button>
        <button type="button" className="p-btn" disabled={busy} onClick={cancel}>Cancel</button>
        <button type="button" className="p-btn p-btn--primary" disabled={busy} onClick={submit}>
          {busy ? "Sending…" : error ? "Retry submission" : "Send the complaint"}
        </button>
      </div>
    </div>
  );
  return (
    <div className="record-feedback" ref={panel} tabIndex={-1}><form method="post" onSubmit={preview} className="grid max-w-[560px] gap-4" aria-label="Make a complaint">
      <SelectField label="What is it about?" placeholder="Choose one" value={category} onChange={setCategory} options={context ? GRIEVANCE_KINDS.slice(0, 4) : GRIEVANCE_KINDS} />
      {context ? <>
        <p>Record · {page}</p>
        <a className="p-link justify-self-start" href="/grievance#how" target="_blank" rel="noopener noreferrer">Grievance process and officer</a>
        {!context.updated && <p>Current revision time unknown.</p>}
        {context.sources.length > 0 && <SelectField label="Attach an outlet report" placeholder="Record only" value={articleId} onChange={setArticleId}
          options={context.sources.map(s => ({ value: s.article_id, label: s.source_name + " · " + s.title }))} />}
        {sourceLink}
        {context.versions?.length ? <SelectField label="Reading" placeholder="Current reading" value={revision} onChange={setRevision}
          options={context.versions.map(v => ({ value: v.replaced_at, label: Number.isFinite(Date.parse(v.replaced_at)) ? "Replaced " + istStamp(v.replaced_at) : "Replacement time unknown" }))} /> :
          <p>{context.versions ? "No earlier snapshots available." : "To attach an earlier snapshot, load the earlier readings above."}</p>}
      </> : <TextField
        label="Which page (optional)"
        hint="A Prism address, such as /story/…, or the full link. Leave it empty if the complaint is not about one page."
        value={page}
        onChange={setPage}
        name="subject_url"
        maxLength={500}
      />}
      <TextField
        label="What is wrong"
        hint={context ? "What you saw, where, and what it should say." : "What you saw, where, and what it should say. For a payment, the payment reference from your receipt."}
        multiline
        rows={6}
        value={body}
        onChange={setBody}
        name="body"
        required
        maxLength={BODY_MAX}
      />
      <TextField label="Your email" hint="The acknowledgement and the decision are sent here." type="email" autoComplete="email" required value={email} onChange={setEmail} name="email" maxLength={254} />
      <TextField label="Your name (optional)" autoComplete="name" value={name} onChange={setName} name="name" maxLength={120} />
      <div className="p-sr" aria-hidden="true">
        <TextField label="Leave this empty" value={website} onChange={setWebsite} name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        {onCancel && <button type="button" className="p-btn" onClick={cancel}>Cancel</button>}
        <button type="submit" className="p-btn p-btn--primary" disabled={busy}>
          Review complaint
        </button>
      </div>
    </form></div>
  );
}
