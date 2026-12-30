"use client";

import { useEffect } from "react";
import { RouteFailure } from "@/components/reader/ReadingOptions";
import { reportError } from "@/lib/reportError";

// A page that threw while rendering. The digest is Next's reference for the
// server log, printed so a reader can quote it; reset() re-renders the segment.
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // A digest means the server threw and has reported it (instrumentation.ts); this copy has no stack.
  useEffect(() => {
    if (!error.digest) reportError(error);
  }, [error]);
  return <RouteFailure kind="error" reference={error.digest} onRetry={reset} />;
}
