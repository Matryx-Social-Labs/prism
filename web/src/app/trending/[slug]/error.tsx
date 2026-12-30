"use client";

import { useEffect } from "react";
import { RouteFailure } from "@/components/reader/ReadingOptions";
import { reportError } from "@/lib/reportError";

// A story page that threw while rendering, announced as an alert. The digest is Next's reference for the server log, printed so a
// reader can quote it; reset() re-renders the segment.
export default function StoryError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!error.digest) reportError(error); // with a digest the server has reported it (instrumentation.ts)
  }, [error]);
  return <RouteFailure kind="story" reference={error.digest} onRetry={reset} />;
}
