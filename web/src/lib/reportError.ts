// Sends a browser error to Sentry. NEXT_PUBLIC_SENTRY_DSN is inlined at build
// time (next.config `env`), so with it unset the import below is dead code and
// no SDK chunk is built or fetched. The SDK runs with no default integrations:
// nothing reads the URL, cookies, the console or clicks; the window listeners in
// instrumentation-client.ts and the error boundaries are the only ways in.
type Capture = typeof import("@sentry/browser").captureException;
type Frame = { filename?: string; abs_path?: string };
type Sent = {
  event_id?: string; timestamp?: number; platform?: string; level?: string; release?: string; environment?: string;
  tags?: Record<string, unknown>; sdk?: unknown; message?: string;
  exception?: { values?: { type?: string; value?: string; mechanism?: unknown; stacktrace?: { frames?: Frame[] } }[] };
};

const MAX_MESSAGE_CHARS = 200;
const MAX_SCANNED_CHARS = 2000; // bounds the regexes' work on a huge message
// An error message's first line only, without a query string or an email address
// (lib/api.ts throws `${path} failed`, and a search path carries the reader's query).
export const scrubMessage = (text: string): string =>
  // Redacted first, cut second: cutting first could leave half an address that no longer reads as one.
  text.split("\n")[0].slice(0, MAX_SCANNED_CHARS).replace(/\?[^\s'"`]\S*/g, "").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]").slice(0, MAX_MESSAGE_CHARS);
// Inline and eval'd code is "in" the page's own address, path and query included; a built file is under /_next/.
const scrubFile = (file?: string): string | undefined =>
  file && /^https?:/.test(file) ? (file.includes("/_next/") ? file.split("?")[0] : "<page>") : file;

// Shared with the server (instrumentation.ts). Every data-collection category in
// SDK v11 defaults to ON (user IP, cookies, headers, query strings, local
// variables), so each is switched off by name. beforeSend then keeps a fixed list
// of fields and nothing else: a rejected plain object would otherwise go out whole
// in `extra`, and whatever a later SDK version adds would go out unseen.
export const SENTRY_PRIVACY = {
  maxBreadcrumbs: 0,
  dataCollection: {
    userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false,
    graphQL: { document: false, variables: false }, genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false }, databaseQueryData: false, queues: false,
  },
  defaultIntegrations: false as const,
  beforeSend: <E extends Sent>(event: E): E => {
    const { event_id, timestamp, platform, level, release, environment, tags, sdk } = event;
    const values = event.exception?.values?.map(({ type, value, mechanism, stacktrace }) => ({
      type, mechanism, value: value && scrubMessage(value),
      stacktrace: stacktrace && { frames: stacktrace.frames?.map((f) => ({ ...f, filename: scrubFile(f.filename), abs_path: scrubFile(f.abs_path) })) },
    }));
    return {
      event_id, timestamp, platform, level, release, environment, tags, sdk,
      ...(event.message && { message: scrubMessage(event.message) }),
      ...(values && { exception: { values } }),
    } as E;
  },
};

let capture: Promise<Capture> | undefined;
// A page stuck in an error loop reports its first few and then stops (the API side throttles by time).
const MAX_REPORTS_PER_PAGE = 5;
let reports = 0;

export function reportError(error: unknown): void {
  // The import must sit inside a branch on the inlined variable itself: webpack
  // drops a constant-false branch, but not code after an early return.
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    if (reports++ >= MAX_REPORTS_PER_PAGE) return;
    // webpackExports: only these four are bundled (a namespace import ships the whole SDK, replay included).
    capture ??= import(/* webpackExports: ["init", "captureException", "dedupeIntegration", "eventFiltersIntegration"] */ "@sentry/browser").then(({ init, captureException, dedupeIntegration, eventFiltersIntegration }) => {
      init({
        dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        release: process.env.NEXT_PUBLIC_RELEASE,
        ...SENTRY_PRIVACY,
        // Dedupe, and the filter that drops "Script error." and extension noise.
        integrations: [dedupeIntegration(), eventFiltersIntegration()],
      });
      return captureException;
    });
    // Only the section ("/story"), never the path or query: a search query is
    // reader text and /label/<key> holds a credential.
    const section = `/${location.pathname.split("/")[1] ?? ""}`;
    // An error reporter that throws makes things worse: a failed chunk, init or capture is dropped,
    // and a failed load is forgotten so the next error tries again.
    capture.then((captureException) => captureException(error, { tags: { section } })).catch(() => {
      capture = undefined;
    });
  }
}
