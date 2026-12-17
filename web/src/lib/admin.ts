"use client";

// The /admin dashboard's client (api/routes/admin*.py). Every call carries the
// founder's Bearer session; the server decides who is an admin
// (PRISM_ADMIN_EMAILS), so nothing here is trusted to hide anything.

import type { Schema } from "@prism/api-client";

import { API_URL } from "@/lib/api";
import { authHeader, type Session } from "@/lib/session";

/** A failed admin call, keeping the status so the shell can tell "sign in"
 *  (401) from "not for this account" (403) from a real error. */
export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function adminCall<T>(session: Session, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...authHeader(session), ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    let message = "Something went wrong";
    try {
      // FastAPI's own validation answers a list of {loc, msg}; our routes a string.
      const detail = ((await res.json()) as { detail?: string | Array<{ msg?: string }> }).detail;
      message = (Array.isArray(detail) ? detail.map((d) => d.msg).filter(Boolean).join(" · ") : detail) || message;
    } catch {
      /* keep the generic message */
    }
    throw new AdminError(res.status, message);
  }
  return (await res.json()) as T;
}

export interface AuditEntry {
  actor: string;
  action: string;
  target: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export const fetchAdminMe = (s: Session) => adminCall<{ email: string }>(s, "/api/v1/admin/me");

export const fetchAudit = (s: Session, limit = 100) =>
  adminCall<{ entries: AuditEntry[] }>(s, `/api/v1/admin/audit?limit=${limit}`);

/** An IST date and time, the product's one clock (DESIGN.md, billing dates). */
export function istTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── Labellers and batches (api/routes/admin_labellers.py) ─────────────────────

export type LabellerStatusAdmin = "applied" | "active" | "paused" | "removed";

export interface AdminLabeller {
  email: string;
  name: string | null;
  status: LabellerStatusAdmin;
  languages_read: string[];
  note: string | null;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
  answers: number;
  last_answer_at: string | null;
}

export interface Standing {
  email: string;
  status: LabellerStatusAdmin;
  kind: string;
  passed: boolean;
  best_score: number | null;
  attempts: number;
  granted_by: string | null;
  checks_right: number;
  checks_total: number;
}

export interface AdminBatch {
  key: string;
  name: string;
  kind: string;
  purpose: "work" | "practice" | "qualify";
  open: boolean;
  listed: boolean;
  self_join: boolean;
  created_at: string;
  tasks: number;
  gated: number;
  answered_tasks: number;
  responses: number;
  people: number;
}

export interface RoundItem {
  position: number;
  speaker: string | null;
  quote: string | null;
  answer: string;
  explanation: string;
}

export interface RoundCheck {
  name: string;
  purpose: string;
  items: number;
  missing: number;
  scores: Record<string, number>;
  ok: boolean;
  reasons: string[];
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });
const batchPath = (key: string, rest: string) => `/api/v1/admin/batches/${encodeURIComponent(key)}/${rest}`;

export const fetchLabellers = (s: Session) =>
  adminCall<{ labellers: AdminLabeller[]; board: Standing[]; languages: string[] }>(s, "/api/v1/admin/labellers");

export const setLabellerStatus = (s: Session, email: string, status: Exclude<LabellerStatusAdmin, "applied">) =>
  adminCall(s, "/api/v1/admin/labellers/status", post({ email, status }));

export const addLabeller = (s: Session, email: string, languages_read: string[]) =>
  adminCall(s, "/api/v1/admin/labellers/add", post({ email, languages_read }));

export const setQualification = (s: Session, email: string, kind: string, granted: boolean) =>
  adminCall(s, "/api/v1/admin/labellers/qualify", post({ email, kind, granted }));

export const fetchBatches = (s: Session) => adminCall<{ batches: AdminBatch[] }>(s, "/api/v1/admin/batches");

export const setListed = (s: Session, key: string, on: boolean) => adminCall(s, batchPath(key, "listed"), post({ on }));

export const setOpen = (s: Session, key: string, on: boolean) => adminCall(s, batchPath(key, "open"), post({ on }));

export const gateLanguages = (s: Session, key: string) =>
  adminCall<{ gated: Record<string, number> }>(s, batchPath(key, "languages"), { method: "POST" });

export const fetchRound = (s: Session, key: string) =>
  adminCall<{ items: RoundItem[]; check: RoundCheck }>(s, batchPath(key, "items"));

export const saveExplanations = (s: Session, key: string, edits: { position: number; explanation: string }[]) =>
  adminCall<{ saved: number; check: RoundCheck }>(s, batchPath(key, "explanations"), {
    method: "PUT",
    body: JSON.stringify({ edits }),
  });

// ── The product's numbers (api/routes/admin_metrics.py, common/metrics.py) ────

export type MetricUnit = "count" | "inr" | "usd" | "time";

export interface MetricRow {
  key: string;
  label: string;
  /** null: not counted (yet) — never shown as zero. */
  current: number | string | null;
  previous: number | string | null;
  /** One value per IST day of the period; null before counting began. */
  series: Array<number | null> | null;
  /** The period before, day by day, for the dashed line under `series`. */
  prev_series?: Array<number | null> | null;
  unit: MetricUnit;
  source: string;
  note: string | null;
}

export interface SplitRow {
  label: string;
  current: number | null;
  previous: number | null;
}

export interface Breakdown {
  key: string;
  title: string;
  rows: SplitRow[];
  source: string;
  /** Each word's own day-by-day, where the breakdown is drawn stacked. */
  series?: Record<string, Array<number | null>>;
}

export interface MetricSection {
  key: string;
  title: string;
  rows: MetricRow[];
  breakdowns: Breakdown[];
  retention?: { title: string; source: string; rows: { week: string; accounts: number; by_week: Array<number | null> }[] };
  lag?: { title: string; source: string; min_stories: number; rows: { outlet: string; stories: number; first: number; median_hours: number }[] };
}

export interface Metrics {
  range: { days: number; start: string; end: string; prev_start: string; prev_end: string; tz: string };
  counting_since: { usage: string | null; active: string | null };
  sections: MetricSection[];
}

export const fetchMetrics = (s: Session, days: number) => adminCall<Metrics>(s, `/api/v1/admin/metrics?days=${days}`);

/** The weekly CSV. A plain link cannot carry the Bearer session, so fetch it
 *  and hand the browser a file. */
export async function downloadWeeklyCsv(s: Session, weeks = 12): Promise<void> {
  const res = await fetch(`${API_URL}/api/v1/admin/metrics/weekly.csv?weeks=${weeks}`, {
    headers: authHeader(s),
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) throw new AdminError(res.status, "Could not download the CSV");
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: "prism-weekly.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

// ── People, switches, the collection trigger (api/routes/admin_controls.py) ──

export interface Person {
  email: string;
  name: string | null;
  profession: string | null;
  languages: string[];
  state: string | null;
  created_at: string;
  plan: string | null;
  plan_status: string | null;
  provider: string | null;
  active_days: number;
  /** The IST days in the window they used Prism signed in, oldest first. */
  active_on: string[];
  last_active: string | null;
  labeller: string | null;
}

export interface Flag {
  name: string;
  value: boolean | number;
  does: string;
}

export const fetchPeople = (s: Session) =>
  adminCall<{ total: number; active_window_days: number; window_start: string; people: Person[] }>(s, "/api/v1/admin/people?limit=500");

export const fetchFlags = (s: Session) => adminCall<{ seen_by: string; flags: Flag[] }>(s, "/api/v1/admin/flags");

export const triggerCollection = (s: Session) =>
  adminCall<{ status: string; collecting: boolean }>(s, "/api/v1/admin/pipeline/trigger", { method: "POST" });

// ── Who covers what with whom (api/routes/admin_metrics.py, common/coverage.py) ──

export interface CoverageOutlet {
  id: string;
  name: string;
  language: string;
  country: string | null;
  stories: number;
  /** Of those, stories at least one other outlet also reported. */
  shared: number;
}

export interface Coverage {
  range: { start: string; end: string };
  source: string;
  outlets: CoverageOutlet[];
  links: Array<{ a: string; b: string; shared: number }>;
  languages: Array<{ a: string; b: string; stories: number }>;
  per_language: Array<{ language: string; stories: number }>;
}

export const fetchCoverage = (s: Session, days: number) => adminCall<Coverage>(s, `/api/v1/admin/coverage?days=${days}`);

// ── What the models cost (api/routes/admin_metrics.py, common/spend.py) ──

export interface SpendStage {
  stage: string;
  model: string;
  calls: number;
  input_tokens: number;
  cached_tokens: number;
  output_tokens: number;
  cost: number;
}

export interface SpendDay {
  day: string;
  /** False on a day before the ledger existed: absent, not zero. */
  recorded: boolean;
  cost: number;
  calls: number;
  stages: SpendStage[];
}

export interface Spend {
  days: SpendDay[];
  balance: { balance: number; at: number } | null;
  floor: number;
}

export const fetchSpend = (s: Session, days: number) => adminCall<Spend>(s, `/api/v1/admin/spend?days=${days}`);

/** Dollars: two places, four under a dollar (a stage can cost fractions of a cent a day). */
export const usd = (v: number) => `$${v.toFixed(v >= 1 ? 2 : 4)}`;

/** Stages summed over the recorded days, most expensive first. */
export function byStage(data: Spend): SpendStage[] {
  const acc = new Map<string, SpendStage>();
  for (const d of data.days) {
    for (const s of d.stages) {
      const k = `${s.stage}|${s.model}`;
      const a = acc.get(k) ?? { ...s, calls: 0, input_tokens: 0, cached_tokens: 0, output_tokens: 0, cost: 0 };
      acc.set(k, {
        ...a,
        calls: a.calls + s.calls,
        input_tokens: a.input_tokens + s.input_tokens,
        cached_tokens: a.cached_tokens + s.cached_tokens,
        output_tokens: a.output_tokens + s.output_tokens,
        cost: a.cost + s.cost,
      });
    }
  }
  return [...acc.values()].sort((a, b) => b.cost - a.cost);
}

/** Days until the balance reaches the floor at the recorded days' average; null without both. */
export function runwayDays(data: Spend): number | null {
  const recorded = data.days.filter((d) => d.recorded);
  if (!data.balance || recorded.length === 0) return null;
  const perDay = recorded.reduce((n, d) => n + d.cost, 0) / recorded.length;
  if (perDay <= 0) return null;
  return Math.max(0, (data.balance.balance - data.floor) / perDay);
}

// ── Pipeline timings (api/routes/admin_metrics.py) ───────────────────────────

/** p50/p95 are a histogram bucket's upper bound; null past the largest (24 h). */
export interface PipelineTiming {
  name: string;
  n: number;
  p50_ms: number | null;
  p95_ms: number | null;
  /** Exact, not a bound; absent on a day recorded by an older worker. */
  mean_ms?: number | null;
}

export interface PipelineDay {
  day: string;
  /** False when nothing was recorded that day: absent, not zero. */
  recorded: boolean;
  timings: PipelineTiming[];
  counters: Array<{ name: string; n: number }>;
}

export interface PipelineHour {
  hour: string;
  observed: number;
  classified: number;
  enriched: number;
  correlated: number;
}

/** Each part is null when it could not be read: not available, never empty or zero. */
export interface Pipeline {
  days: PipelineDay[] | null;
  /** oldest_due_age_s is null when nothing is due. */
  sweeper: { due: number; oldest_due_age_s: number | null } | null;
  /** Newest hour first. */
  throughput: PipelineHour[] | null;
}

export const fetchPipeline = (s: Session, days: number) => adminCall<Pipeline>(s, `/api/v1/admin/pipeline?days=${days}`);

// ── Daily quality figures (common/quality.py, UTC days, oldest first) ───────

/** num and n null: not counted that day, never 0. value is num/n, null when n is 0. */
export interface QualityDay {
  day: string;
  num: number | null;
  n: number | null;
  value: number | null;
  /** The judges may still change this day. */
  provisional?: true;
}

/** A watched story's day: n records matched (0 when none), num in the largest served
 *  story (0 when none placed, then value is null), stories they sit in. */
export type QualityWatchedDay = QualityDay & { n: number; stories: number };

/** A figure that could not be read is absent; the others still answer. */
export type QualityFigure = { key: string; label: string; unit: "usd" | "ratio"; source: string; note: string } & (
  | { absent: "unavailable" }
  | { days: QualityDay[]; floor?: number }
  | { watched: Array<{ name: string; days: QualityWatchedDay[] }> }
);

export interface Quality {
  range: { days: number; start: string; end: string; tz: "UTC" };
  figures: QualityFigure[];
}

export const fetchQuality = (s: Session, days: number) => adminCall<Quality>(s, `/api/v1/admin/quality?days=${days}`);

const trim = (v: number) => String(Number(v.toFixed(1)));

/** 700 ms · 1.5 s · 5 min · 2 h. */
export function duration(ms: number): string {
  if (ms < 1000) return `${trim(ms)} ms`;
  if (ms < 60_000) return `${trim(ms / 1000)} s`;
  if (ms < 3_600_000) return `${trim(ms / 60_000)} min`;
  return `${trim(ms / 3_600_000)} h`;
}

/** A bucket's upper bound: the true value is at most this. */
export const bound = (ms: number | null) => (ms === null ? "over 24 h" : `≤ ${duration(ms)}`);

// ── Grievances (api/routes/grievances.py) ─────────────────────────────────────

export type GrievanceStatus = "open" | "resolved" | "rejected";

export interface AdminGrievance {
  ref: string;
  created_at: string;
  name: string | null;
  email: string;
  category: string;
  subject_url: string | null;
  body: string;
  status: GrievanceStatus;
  /** Null when the acknowledgement email did not go out: acknowledge by hand. */
  acknowledged_at: string | null;
  resolved_at: string | null;
  outcome: string | null;
  decide_by: string;
}

export const fetchGrievances = (s: Session) =>
  adminCall<{ decide_within_days: number; grievances: AdminGrievance[] }>(s, "/api/v1/admin/grievances");

/** Resolve or reject, once; `emailed` says whether the complainant was told. */
export const decideGrievance = (s: Session, ref: string, status: Exclude<GrievanceStatus, "open">, outcome: string) =>
  adminCall<{ ref: string; status: GrievanceStatus; emailed: boolean }>(s, `/api/v1/admin/grievances/${encodeURIComponent(ref)}`, {
    method: "PATCH",
    body: JSON.stringify({ status, outcome }),
  });

/** A founder link (api/routes/admin_marketing.py) with what its visits did in the period asked for. */
export type LinkGoal = "read2" | "signin" | "account" | "plus" | "digest";
export interface ShareLink {
  code: string;
  path: string;
  kind: string;
  title: string;
  platform: string;
  medium: string;
  campaign: string;
  note: string;
  created_by: string;
  created_at: string;
  archived_at: string | null;
  /** The page with its tags; `short_url` is /go/<code> and opens the same. */
  url: string;
  short_url: string;
}
export interface CountedLink extends ShareLink {
  visits: number;
  goals: Record<LinkGoal, number>;
  /** Visits per IST day of the period; null before the link was made. */
  series: (number | null)[];
}
export interface LinksPayload {
  range: { days: number; start: string; end: string; tz: string };
  /** Platform → the medium a link for it gets by default. */
  platforms: Record<string, string>;
  media: string[];
  campaigns: string[];
  links: CountedLink[];
}
export interface NewLink {
  target: string;
  platform: string;
  medium?: string;
  campaign?: string;
  title?: string;
  note?: string;
}

export const fetchLinks = (s: Session, days: number) => adminCall<LinksPayload>(s, `/api/v1/admin/links?days=${days}`);
export const makeLink = (s: Session, link: NewLink) =>
  adminCall<ShareLink>(s, "/api/v1/admin/links", { method: "POST", body: JSON.stringify(link) });
export const setLinkArchived = (s: Session, code: string, archived: boolean) =>
  adminCall<ShareLink>(s, `/api/v1/admin/links/${encodeURIComponent(code)}`, { method: "PATCH", body: JSON.stringify({ archived }) });

// ── /admin/stories: what /trending leads with (api/routes/admin_stories.py) ──

export interface AdminStory {
  slug: string;
  label: string;
  status: string;
  developments: number;
  source_count: number;
  velocity: number;
  running: boolean;
  pinned: boolean;
  pinned_until: string | null;
  last_updated_at: string | null;
}

export function fetchAdminStories(s: Session, q = ""): Promise<{ stories: AdminStory[]; pin_days_max: number }> {
  return adminCall(s, `/api/v1/admin/stories${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
}

export function pinStory(s: Session, slug: string, days: number): Promise<AdminStory> {
  return adminCall(s, `/api/v1/admin/stories/${encodeURIComponent(slug)}/pin`, { method: "POST", body: JSON.stringify({ days }) });
}

export function unpinStory(s: Session, slug: string): Promise<AdminStory> {
  return adminCall(s, `/api/v1/admin/stories/${encodeURIComponent(slug)}/pin`, { method: "DELETE" });
}

// ── /admin/edition: the day's edition before it is written (api/routes/edition.py `admin`, T-038) ──
// Internal routes, so not in api/openapi.json: the item is the public EditionItem plus `pinned`.

export type EditionAction = "pin" | "remove";

export interface AdminEdition {
  date: string;
  lang: string;
  outlets_read: number;
  items: Array<Schema<"EditionItem"> & { pinned: boolean }>;
  switch: "off" | "shadow" | "live";
  edition_hour: number;
  stored: { version: number; updated_at: string } | null;
  runners_up: Array<{ id: string; title: string | null; subject: string | null; outlets: number; languages: number }>;
  overrides: Array<{ event_id: string; action: EditionAction; actor: string; created_at: string; title: string | null }>;
}

const overridePath = (date: string, id: string) =>
  `/api/v1/admin/edition/${encodeURIComponent(date)}/overrides/${encodeURIComponent(id)}`;

export const fetchAdminEdition = (s: Session, date: string, lang: string) =>
  adminCall<AdminEdition>(s, `/api/v1/admin/edition/${encodeURIComponent(date)}?lang=${encodeURIComponent(lang)}`);
export const setEditionOverride = (s: Session, date: string, id: string, action: EditionAction) =>
  adminCall(s, overridePath(date, id), { method: "PUT", body: JSON.stringify({ action }) });
export const clearEditionOverride = (s: Session, date: string, id: string) =>
  adminCall(s, overridePath(date, id), { method: "DELETE" });

// ── Sources (api/routes/admin.py, T-015) ──────────────────────────────────────

/** k of n, raw; null when there was nothing to count (n = 0). */
export type KofN = { k: number; n: number } | null;

export interface AdminSource {
  slug: string;
  name: string;
  source_type: string;
  publisher: string | null;
  country: string | null;
  language: string | null;
  state: string | null;
  sector: string | null;
  url: string | null;
  enabled: boolean;
  paused_reason: string | null;
  checked_at: string | null;
  ok_at: string | null;
  fail_count: number;
  /** Null with every counter when the counters could not be read (`counters_unavailable`). */
  fetched: number | null;
  fetched_by_day: Array<{ day: string; fetched: number }> | null;
  rejected: KofN;
  duplicate: KofN;
  snippet: KofN;
  median_words: { value: number; n: number } | null;
  attached: KofN;
  cost_usd: number | null;
}

export interface Sources {
  days: number;
  window_start: string;
  cost_recorded_days: number;
  /** The counters query timed out: every row is here, its counters null. */
  counters_unavailable: boolean;
  sources: AdminSource[];
}

export interface NewSource {
  slug: string;
  name: string;
  url: string;
  country: string;
  language: string;
  publisher?: string;
  state?: string;
}

export const fetchSources = (s: Session, days = 7) => adminCall<Sources>(s, `/api/v1/admin/sources?days=${days}`);
export const addSource = (s: Session, source: NewSource) =>
  adminCall<{ slug: string; enabled: boolean }>(s, "/api/v1/admin/sources", post(source));
export const setSourceEnabled = (s: Session, slug: string, enabled: boolean, reason?: string) =>
  adminCall(s, `/api/v1/admin/sources/${encodeURIComponent(slug)}/enabled`, post({ enabled, reason }));
