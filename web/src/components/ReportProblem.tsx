"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { GrievanceForm, type ReportContext } from "@/components/GrievanceForm";
import { GRIEVANCE_KINDS, grievanceHref } from "@/lib/grievance";

export const PROBLEMS = GRIEVANCE_KINDS.slice(0, 4);

export function ReportProblem({ path, context }: { path?: string; context?: ReportContext }) {
  const [kind, setKind] = useState("");
  const list = useRef<HTMLUListElement>(null);
  if (kind && path && context) return (
    <GrievanceForm initialKind={kind} initialRecord={path} context={context} onCancel={() => {
      setKind("");
      requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`button[value="${kind}"]`)?.focus());
    }} />
  );
  return (
    <ul ref={list} aria-label="Report a problem" className="record-feedback">
      {PROBLEMS.map(problem => <li key={problem} className="border-t first:border-t-0">
        {context && path ? <button type="button" className="p-link text-left" value={problem} onClick={() => setKind(problem)}>{problem}</button>
          : <Link href={grievanceHref(problem, path)} prefetch={false} rel="nofollow" className="p-link">{problem}</Link>}
      </li>)}
    </ul>
  );
}
