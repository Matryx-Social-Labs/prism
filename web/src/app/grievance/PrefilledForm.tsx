"use client";

import { useSearchParams } from "next/navigation";
import { GrievanceForm } from "@/components/GrievanceForm";
import { recordPath } from "@/lib/grievance";

/** The form, prefilled from a record's "Something wrong?" link (?kind=, ?record=), read in the browser so /grievance stays prerendered. */
export function PrefilledForm() {
  const q = useSearchParams();
  return <GrievanceForm initialKind={q.get("kind") ?? ""} initialRecord={recordPath(q.get("record"))} />;
}
