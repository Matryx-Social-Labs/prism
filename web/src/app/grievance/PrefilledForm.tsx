"use client";

import { useSearchParams } from "next/navigation";
import { GrievanceForm } from "@/components/GrievanceForm";
import { recordPath } from "@/lib/grievance";
import { useReadingOwner } from "@/lib/readingNavigation";

/** Preserve existing grievance links and discard private drafts when the reader or prefill changes. */
export function PrefilledForm() {
  const q = useSearchParams();
  const owner = useReadingOwner();
  const kind = q.get("kind") ?? "";
  const record = recordPath(q.get("record"));
  return <GrievanceForm key={JSON.stringify([owner, kind, record])} initialKind={kind} initialRecord={record} />;
}
