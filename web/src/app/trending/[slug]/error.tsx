"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportError } from "@/lib/reportError";

// A story page that threw while rendering (SystemPage's layout, the story's
// words), announced as an alert. The digest is Next's reference for the server log, printed so a
// reader can quote it; reset() re-renders the segment.
export default function StoryError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!error.digest) reportError(error); // with a digest the server has reported it (instrumentation.ts)
  }, [error]);
  return (
    <div className="mx-auto grid w-full max-w-[560px] gap-3.5 px-[var(--gutter)] py-12 lg:py-24">
      <div role="alert">
        <h1 className="text-balance" style={{ font: "var(--t-display-l)", letterSpacing: "var(--track-display)" }}>This story could not load.</h1>
      </div>
      {error.digest && <p className="p-mono" style={{ fontSize: 12, color: "var(--ink-3)" }}>{error.digest}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="p-btn p-btn--primary" onClick={reset}>Try again</button>
        <Link href="/trending" className="p-btn p-btn--secondary">All stories</Link>
      </div>
    </div>
  );
}
