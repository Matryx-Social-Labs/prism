// The labeller workspace's internal routes (api/routes/label.py). They are not in
// the generated OpenAPI schema, so these types and calls are hand-written on
// purpose and stay on raw fetch (T-032).

import { API_URL } from "./api";

// ── Labelling (gold-set collection) ─────────────────────────────────────────
// Mirrors api/routes/label.py. The gold set is what every story-layer decision
// is measured against; these types are the contract that lets non-developers
// grow it.

export interface LabelEvent {
  id: string;
  title: string;
  at: string | null; // ISO-8601; the client decides how to show it
  source_count: number;
  actors: string[];
  signals: string[]; // which proposer suggested it — provenance, not a verdict
  native_title?: string; // the founding outlet's own headline, in its language
  language?: string;
}

/** A quote and the speaker the extractor attributed it to. The judgement is
 *  whether the ARTICLE really attributes it that way — the one thing the
 *  verbatim check cannot decide, since a real sentence can be put in the wrong
 *  mouth and still match the source text exactly. */
export interface LabelClaim {
  article_id: string;
  title: string;
  source: string;
  speaker: string;
  quote_text: string;
  context_before: string;
  context_after: string;
  target: string | null;
  stance: string | null;
  /** The article's opening sentences. Indian news names an official ONCE, in the
   *  first line, then calls them by role for the rest of the piece — so without
   *  this "the Collector said" cannot be tied to the claimed speaker. Empty when
   *  the quote is near the top and the context already covers it. */
  lead?: string;
  /** The whole article. Measured on a uniform sample: at ANY window width the
   *  speaker is named near the quote only ~75% of the time, because Indian news
   *  names an official once and then uses their role. Behind a disclosure, so the
   *  common case stays a ten-second read and the hard case is still answerable. */
  article_text?: string;
}

/** One quote as a quote_rendering task shows it. */
export interface LabelRenderedQuote {
  speaker: string;
  quote: string;
  /** The language's English name ("Kannada"), and its code for the lang attribute. */
  language: string;
  code: string;
  outlet: string;
}

/** "Same statement in two languages?" or "spoken in the language printed?"
 *  (tools/gold_renderings --push; labeller workspace phase 4). */
export interface LabelRendering {
  kind: "quote_rendering";
  question: "same" | "spoken";
  speaker: string;
  story: string;
  a: LabelRenderedQuote;
  b: LabelRenderedQuote | null;
}

/** "Does the report say this?" — one line of Prism's brief and the report it
 *  was written from (tools/gold_brief_cites; the Phase 2 gate). */
export interface LabelBriefLine {
  kind: "brief_support";
  line: string;
  story: string;
  report: {
    title: string;
    outlet: string;
    /** The language's English name, and its code for the lang attribute. */
    language: string;
    code: string;
    url: string | null;
    /** The passage closest to the line; the whole report sits behind a disclosure. */
    excerpt: string;
    text: string;
  };
}

/** "Is this report about the record's happening?" — one report against the
 *  record Prism put it in (tools/gold_attaches --push). Times are "YYYY-MM-DD HH:MM". */
export interface LabelAttachPair {
  record: { headline: string; summary: string; first_reported: string };
  article: {
    outlet: string;
    published: string;
    /** A code ("hi", "kn", "en"), for the lang attribute of the title as printed. */
    language: string;
    /** The report's own headline, as printed. */
    title: string;
    /** Prism's English rendering. */
    headline_english: string;
    summary_english: string;
  };
}

/** The attach check's three definite answers. No other kind sends one. */
export type AttachChoice = "same" | "follow_up" | "different";

export interface LabelTask {
  id: string;
  position: number;
  sector?: string | null;
  /** Absent on story tasks, which predate the second kind. */
  kind?: "claim_attribution" | "quote_rendering" | "brief_support" | "attach_identity";
  seed?: LabelEvent;
  candidates?: LabelEvent[];
  claim?: LabelClaim;
  rendering?: LabelRendering;
  line?: LabelBriefLine;
  pair?: LabelAttachPair;
}

export interface LabelBatch {
  name: string;
  notes: string | null;
  open: boolean;
  self_join: boolean;
  labeller: string; // display name on the invite; may be shared with someone else
  /** Which task shape this batch serves; the page renders one or the other. */
  kind?: string;
  total: number;
  done: number; // THIS invite's count, not everyone's
  /** work, or a practice round / a qualification test (labeller workspace, phase 3). */
  purpose?: "work" | "practice" | "qualify";
}

/** A PRACTICE answer's feedback. A test never returns one until it is over. */
export interface LabelFeedback {
  correct: boolean;
  /** The ids that should have been selected: candidates, or the task's own id for "yes". */
  expected: string[];
  explanation: string;
}

/** A practice round's or a test's result, once every question in it is answered. */
export interface LabelResult {
  right: number;
  total: number;
  score: number;
  passed: boolean;
  pass_mark: number;
  purpose: "practice" | "qualify";
  /** Only the ones missed, and only now that nothing can be changed. */
  missed: { position: number; about: string; explanation: string }[];
}

/**
 * Mint this visitor their own write credential.
 *
 * Called once on first visit, which is what lets a single link be shared with a
 * group while every person still gets a distinct identity. The token is kept in
 * localStorage and sent in the X-Label-Token header (or a POST body) — never in a
 * URL, path or query string alike, since both are recorded in browser history,
 * Referer headers and server access logs.
 */
export async function joinLabelBatch(key: string, name: string): Promise<string> {
  const r = await fetch(`${API_URL}/api/v1/label/${encodeURIComponent(key)}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).token as string;
}

/** A task's guide (common/label_guides.py). Served by the API only — to an
 *  applicant's account or to a batch's own invite — so none of it ships in the
 *  site's JavaScript (founder, 2026-09-23). Text carries **strong**, *em* and
 *  ==highlight== markup; see components/label/GuideView.Rich. */
export interface GuideExample {
  mark?: "yes" | "no";
  head: string;
  body: string;
  illustration?: boolean;
}
export interface GuideBlock {
  mark?: "yes" | "no";
  label: string;
  lines: string[];
  body: string;
}
export interface LabelGuide {
  kind: string;
  question: string;
  minutes: number;
  in_short: string;
  lede: string[];
  do: string[];
  dont: string[];
  examples_label: string | null;
  examples: GuideExample[];
  decide?: { blocks: GuideBlock[]; closing: string };
  start: string;
  after: string | null;
}

export async function fetchLabelGuide(key: string, token: string): Promise<LabelGuide> {
  const r = await fetch(`${API_URL}/api/v1/label/${encodeURIComponent(key)}/guide`, {
    cache: "no-store",
    headers: { "X-Label-Token": token },
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function fetchLabelBatch(key: string, token: string): Promise<LabelBatch> {
  const r = await fetch(`${API_URL}/api/v1/label/${encodeURIComponent(key)}`, {
    cache: "no-store",
    headers: { "X-Label-Token": token },
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function fetchLabelTask(
  key: string,
  token: string
): Promise<{ task: LabelTask | null; closed: boolean; result?: LabelResult }> {
  const r = await fetch(`${API_URL}/api/v1/label/${encodeURIComponent(key)}/next`, {
    cache: "no-store",
    headers: { "X-Label-Token": token },
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function postLabelAnswer(
  key: string,
  body: {
    task_id: string;
    token: string;
    selected: string[];
    unsure: boolean;
    /** "I cannot read this language" — about the labeller, not about the story. */
    skipped?: boolean;
    ms_spent: number;
    /** The attach check's definite answer — required there, refused (422) on every other kind. */
    choice?: AttachChoice;
  }
): Promise<{ feedback?: LabelFeedback; requalify?: boolean }> {
  const r = await fetch(`${API_URL}/api/v1/label/${encodeURIComponent(key)}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
