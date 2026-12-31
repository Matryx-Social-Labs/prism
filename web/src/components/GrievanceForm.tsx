"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert, Checkbox, SelectField, TextField } from "@/components/ui";
import { GRIEVANCE_KINDS, fileGrievance, isKind, type FiledGrievance, type GrievanceInput } from "@/lib/grievance";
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

interface ReviewedComplaint {
  payload: GrievanceInput;
  source?: SourceRef;
  reading?: string;
  note: string;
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

  const [review, setReview] = useState<ReviewedComplaint | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [invalid, setInvalid] = useState<{ field: string; message: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const [articleId, setArticleId] = useState("");
  const [revision, setRevision] = useState("");
  const selectedSource = context?.sources.find(s => s.article_id === articleId);
  const source = review ? review.source : selectedSource;
  const versions = context?.versions;
  const attachable = useMemo(() => {
    if (!versions) return [];
    const counts = new Map<string, number>();
    for (const { replaced_at } of versions) counts.set(replaced_at, (counts.get(replaced_at) ?? 0) + 1);
    return versions.filter(v => counts.get(v.replaced_at) === 1 && Number.isFinite(Date.parse(v.replaced_at)));
  }, [versions]);
  const version = attachable.find(v => v.replaced_at === revision);
  const reading = version ? `Earlier reading replaced: ${version.replaced_at}` : context?.updated && `Record updated: ${context.updated}`;
  const attachment = [
    selectedSource && `Report: ${selectedSource.source_name} · ${selectedSource.title} [${selectedSource.article_id}]`,
    reading,
  ].filter(Boolean).join("\n");
  const message = attachment ? `${body.trim()}\n\n${attachment}` : body.trim();
  const sending = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const focusPanel = useRef(Boolean(context));
  useLayoutEffect(() => {
    if (review && !filed) heading.current?.focus();
    else if (focusPanel.current) panel.current?.focus();
  }, [review, filed]);

  useLayoutEffect(() => {
    if (review && error && !busy) sendButton.current?.focus();
  }, [review, error, busy]);

  useLayoutEffect(() => {
    if (invalid) panel.current?.querySelector<HTMLElement>(`[name="${invalid.field}"]`)?.focus();
  }, [invalid]);

  function cancel() {
    if (onCancel) return onCancel();
    setBody("");
    setEmail("");
    setName("");
    setWebsite("");
    setPage(initialRecord);
    setCategory(isKind(initialKind) ? initialKind : "");
    setReview(null);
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

  const preview = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const reject = (field: string, message: string) => setInvalid({ field, message });
    if (!isKind(category)) return reject("category", "Choose what the complaint is about.");
    if (articleId && !selectedSource) return reject("article", "Choose an available report or Record only.");
    if (revision && !version) return reject("reading", "Choose an available reading or Current reading.");
    if (body.trim().length < BODY_MIN) return reject("body", `Say what is wrong in at least ${BODY_MIN} characters.`);
    if (message.length > BODY_MAX) return reject("body", "Shorten your note or remove the attached report to fit 5,000 characters.");
    const emailField = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
    if (!emailField.validity.valid) return reject("email", emailField.validationMessage);
    focusPanel.current = true;
    setInvalid(null);
    setError("");
    setConfirmed(false);
    setReview({
      payload: { category, body: message, email, name, subject_url: page, website },
      source: selectedSource && { ...selectedSource },
      reading: reading || undefined,
      note: body.trim(),
    });
  };

  const submit = async () => {
    if (!review || !confirmed || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const done = await fileGrievance(review.payload);
      setFiled({ ...done, email: review.payload.email.trim() });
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
      <h3 ref={heading} tabIndex={-1}>Review your complaint</h3>
      <p>{review.payload.category}</p>
      {review.payload.subject_url && <p>Page · {review.payload.subject_url}</p>}
      {sourceLink}
      {source && <p>Article reference · {source.article_id}</p>}
      {review.reading && <p>{review.reading}</p>}
      <p className="whitespace-pre-wrap">{review.note}</p>
      <p>{review.payload.name && `${review.payload.name} · `}{review.payload.email}</p>
      <Checkbox checked={confirmed} onChange={setConfirmed} disabled={busy}>I have reviewed this complaint.</Checkbox>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="p-btn" disabled={busy} onClick={() => { setReview(null); setError(""); }}>Edit</button>
        <button type="button" className="p-btn" disabled={busy} onClick={cancel}>Cancel</button>
        <button type="button" className="p-btn p-btn--primary" ref={sendButton} data-retry={error ? true : undefined} disabled={busy || !confirmed}
          onKeyDown={event => {
            if (event.key === "Enter" && event.repeat) event.preventDefault();
          }}
          onClick={event => {
            // Native keyboard and assistive activations have zero click count.
            // Only the first click in a pointer multi-click starts a request.
            if (event.detail <= 1) void submit();
            else if (error) event.currentTarget.focus();
          }}>
          {busy ? "Sending…" : error ? "Retry submission" : "Send the complaint"}
        </button>
      </div>
    </div>
  );
  return (
    <div className="record-feedback" ref={panel} tabIndex={-1}><form method="post" noValidate onChange={() => setInvalid(null)} onSubmit={preview} className="grid max-w-[560px] gap-4" aria-label="Make a complaint">
      <SelectField name="category" error={invalid?.field === "category" ? invalid.message : undefined} label="What is it about?" placeholder="Choose one" value={category} onChange={setCategory} options={context ? GRIEVANCE_KINDS.slice(0, 4) : GRIEVANCE_KINDS} />
      {context ? <>
        <p>Record · {page}</p>
        <a className="p-link justify-self-start" href="/grievance#how" target="_blank" rel="noopener noreferrer">Grievance process and officer</a>
        {!context.updated && <p>Current revision time unknown.</p>}
        {(context.sources.length > 0 || Boolean(articleId)) && <SelectField name="article" error={invalid?.field === "article" ? invalid.message : undefined} label="Attach an outlet report" placeholder="Record only" value={articleId} onChange={setArticleId}
          options={[
            ...(articleId && !selectedSource ? [{ value: articleId, label: "Previously selected report unavailable" }] : []),
            ...context.sources.map(s => ({ value: s.article_id, label: s.source_name + " · " + s.title })),
          ]} />}
        {sourceLink}
        {(attachable.length > 0 || revision) && <SelectField name="reading" label="Reading" placeholder="Current reading" value={revision} onChange={setRevision}
          error={invalid?.field === "reading" ? invalid.message : undefined}
          options={[
            ...(revision && !version ? [{ value: revision, label: "Previously selected reading unavailable" }] : []),
            ...attachable.map(v => ({ value: v.replaced_at, label: `${istStamp(v.replaced_at)} · ${v.title || "Headline unavailable"} (${v.replaced_at})` })),
          ]} />}
        {versions && versions.length > attachable.length && <p>Readings without a unique replacement time can be compared above. To report one, describe the earlier reading in your note.</p>}
        {!versions?.length && <p>{context.versions ? "No earlier snapshots available." : "To attach an earlier snapshot, load the earlier readings above."}</p>}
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
        rows={context ? 3 : 6}
        minLength={context ? BODY_MIN : undefined}
        validationMessage={context ? `Say what is wrong in at least ${BODY_MIN} characters.` : undefined}
        value={body}
        onChange={setBody}
        error={invalid?.field === "body" ? invalid.message : undefined}
        name="body"
        required
        maxLength={BODY_MAX}
      />
      <TextField error={invalid?.field === "email" ? invalid.message : undefined} label="Your email" hint="The acknowledgement and the decision are sent here." type="email" autoComplete="email" required value={email} onChange={setEmail} name="email" maxLength={254} />
      <TextField label="Your name (optional)" autoComplete="name" value={name} onChange={setName} name="name" maxLength={120} />
      <div className="p-sr" aria-hidden="true">
        <TextField label="Leave this empty" value={website} onChange={setWebsite} name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="flex flex-wrap gap-2">
        {onCancel && <button type="button" className="p-btn" onClick={cancel}>Cancel</button>}
        <button type="submit" className="p-btn p-btn--primary" disabled={busy}>
          Review complaint
        </button>
      </div>
    </form></div>
  );
}
