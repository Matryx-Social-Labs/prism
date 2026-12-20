// The grievance mechanism's client (api/routes/grievances.py): the kinds of
// complaint, the form's address, filing one, and the public monthly report.

import type { Schema } from "@prism/api-client";
import { api } from "@/lib/api";
import { GRIEVANCE_OFFICER } from "@/lib/legal";

/** Exactly the API's list (KINDS); tests/test_grievances.py fails if they differ. The first four are a record's. */
export const GRIEVANCE_KINDS = [
  "A fact is wrong",
  "A quote is not in the article",
  "An outlet says something different",
  "An outlet that covered this is missing",
  "Privacy or my data",
  "Payments or my plan",
  "Something else",
] as const;
export type GrievanceKind = (typeof GRIEVANCE_KINDS)[number];

export const isKind = (v: unknown): v is GrievanceKind => GRIEVANCE_KINDS.includes(v as GrievanceKind);

/** A ?record= worth prefilling: a path on this site, never another site's (`//host`). */
export const recordPath = (v: unknown): string => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : "");

/** The form, with the kind and the record already filled in. */
export function grievanceHref(kind: string, record?: string): string {
  const q = new URLSearchParams({ kind });
  if (record) q.set("record", record);
  return `/grievance?${q.toString()}#complain`;
}

/** month is YYYY-MM, IST. */
export type GrievanceMonth = Schema<"GrievanceMonth">;
/** months: newest first, every month since `since`. */
export type GrievanceReport = Schema<"GrievanceReport">;

/** Throws on any failure: /grievance is prerendered, so a failed refresh must keep the last good count (lib/build). */
export async function fetchGrievanceReport(): Promise<GrievanceReport> {
  const { data, response } = await api.GET("/api/v1/grievances/report", { next: { revalidate: 300 } });
  if (!response.ok || !data) throw new Error(`/api/v1/grievances/report failed: ${response.status}`);
  return data;
}

export interface GrievanceInput {
  email: string;
  category: GrievanceKind;
  body: string;
  name: string;
  subject_url: string;
  website: string; // the honeypot
}
export type FiledGrievance = Schema<"GrievanceFiled">;

const WRITE_INSTEAD = `Write to ${GRIEVANCE_OFFICER.email} instead.`;

/** File a complaint; throws an Error whose message is what to tell the reader. */
export async function fileGrievance(input: GrievanceInput): Promise<FiledGrievance> {
  let reply;
  try {
    // The input is the API's GrievanceIn: the client types the body against it.
    reply = await api.POST("/api/v1/grievances", { body: input });
  } catch {
    throw new Error(`Prism could not be reached. ${WRITE_INSTEAD}`);
  }
  if (reply.data) return reply.data;
  // `error` is the parsed reply (an object, raw text, or nothing).
  const detail = (reply.error as { detail?: unknown } | undefined)?.detail;
  // A 422's detail is a list of field errors; every other refusal is one sentence.
  if (typeof detail === "string") throw new Error(detail);
  if (reply.response.status === 422) throw new Error("Check the email address, and the page if you gave one, then send again.");
  throw new Error(`Your complaint could not be sent. ${WRITE_INSTEAD}`);
}
