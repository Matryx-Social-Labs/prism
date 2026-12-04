"use client";

import "./globals.css";
import { useEffect } from "react";
import { SystemPage } from "@/components/ui";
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
        <SystemPage kind="error" reference={error.digest} onRetry={reset} />
      </body>
    </html>
  );
}
