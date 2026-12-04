import { reportError } from "@/lib/reportError";

// Runs before hydration. These two listeners and the error boundaries are the
// only ways an error reaches Sentry (the SDK's own global handlers are not
// installed). The DSN is inlined at build time: unset, this is empty.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  window.addEventListener("error", (event) => reportError(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => reportError(event.reason));
}
