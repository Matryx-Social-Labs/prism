"use client";

import "./globals.css";
import "@prism/tokens/reader.css";
import "./reader-navigation.css";
import { useEffect } from "react";
import { ReadingOptions } from "@/components/reader/ReadingOptions";
import { reportError } from "@/lib/reportError";

// The root layout itself failed, so this page brings its own <html>. The
// next/font faces live in that layout and are absent here: the voices fall
// back to their stacks (Georgia, the system sans), which is enough for one line.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!error.digest) reportError(error); // with a digest the server has reported it
  }, [error]);
  return (
    <html lang="en-IN">
      <body>
        <main><ReadingOptions kind="error" reference={error.digest} onRetry={error.digest ? () => window.location.reload() : reset} /></main>
      </body>
    </html>
  );
}
