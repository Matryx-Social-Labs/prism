import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn(), loaded: vi.fn() }));
const fakeSdk = vi.hoisted(() => () => {
  sentry.loaded();
  return {
    init: sentry.init,
    captureException: sentry.captureException,
    dedupeIntegration: () => ({ name: "Dedupe" }),
    eventFiltersIntegration: () => ({ name: "EventFilters" }),
  };
});
vi.mock("@sentry/browser", fakeSdk);

async function load() {
  return (await import("./reportError")).reportError;
}
// The import and the capture are promise chains; let them settle.
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.doMock("@sentry/browser", fakeSdk);
  window.history.pushState({}, "", "/");
});

describe("scrubMessage", () => {
  it("keeps the first line without a query string or an email address", async () => {
    const { scrubMessage, SENTRY_PRIVACY } = await import("./reportError");
    expect(scrubMessage("/api/v1/search?q=reader+text failed: 500\nmore")).toBe("/api/v1/search failed: 500");
    expect(scrubMessage("no account for a.b@c.org")).toBe("no account for [email]");
    expect(scrubMessage("Unexpected token '?'")).toBe("Unexpected token '?'");
    expect(scrubMessage("GET https://x.test/a-?q=reader failed")).toBe("GET https://x.test/a- failed");
    // An address that straddles the cut is masked before the cut, not left as a readable half.
    expect(scrubMessage(`${"x ".repeat(96)}reader.name@example.org`)).not.toMatch(/reader|example/);
    const sent = SENTRY_PRIVACY.beforeSend({ exception: { values: [{ value: "/x?q=reader failed" }] } });
    expect(JSON.stringify(sent)).not.toContain("reader");
  });
});

describe("reportError", () => {
  it("imports and sends nothing when the DSN is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const reportError = await load();
    reportError(new Error("boom"));
    await settle();
    expect(sentry.loaded).not.toHaveBeenCalled();
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it("initialises once, collects no personal data, and tags only the first path segment", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    window.history.pushState({}, "", "/label/SECRETKEY?q=reader+text");
    const reportError = await load();
    const first = new Error("one");
    reportError(first);
    reportError(new Error("two"));
    await settle();

    expect(sentry.init).toHaveBeenCalledTimes(1);
    const options = sentry.init.mock.calls[0][0];
    expect(options.maxBreadcrumbs).toBe(0);
    expect(options.defaultIntegrations).toBe(false);
    expect(options.dataCollection).toMatchObject({ userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, stackFrameVariables: false, httpBodies: [] });
    expect(options.dataCollection).toMatchObject({ genAI: { inputs: false, outputs: false }, databaseQueryData: false, queues: false });
    // Only the listed fields leave: no request, user, extra (a rejected plain object lands there whole) or contexts.
    const kept = options.beforeSend({
      request: { url: "x" }, user: { id: "1" }, extra: { __serialized__: { note: "reader text" } }, contexts: { a: 1 },
      message: "m", release: "1.2.3",
      exception: { values: [{ type: "Error", value: "boom", stacktrace: { frames: [
        { filename: "https://www.example.com/search?q=reader+text", abs_path: "https://www.example.com/label/SECRETKEY", lineno: 3 },
        { filename: "https://www.example.com/_next/static/chunks/1.js?dpl=x", lineno: 7 },
        { filename: "/var/task/web/.next/server/app/page.js", lineno: 9 },
      ] } }] },
    });
    expect(Object.keys(JSON.parse(JSON.stringify(kept))).sort()).toEqual(["exception", "message", "release"]);
    expect(kept.exception.values[0].stacktrace.frames.map((f: { filename: string }) => f.filename)).toEqual([
      "<page>", "https://www.example.com/_next/static/chunks/1.js", "/var/task/web/.next/server/app/page.js",
    ]);
    expect(JSON.stringify(kept)).not.toMatch(/reader|SECRETKEY/);

    expect(sentry.captureException).toHaveBeenCalledTimes(2);
    expect(sentry.captureException).toHaveBeenCalledWith(first, { tags: { section: "/label" } });
    const sent = JSON.stringify([...sentry.init.mock.calls, ...sentry.captureException.mock.calls]);
    expect(sent).not.toContain("SECRETKEY");
    expect(sent).not.toContain("reader");
  });

  it("stops after five reports from one page", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    const reportError = await load();
    for (let i = 0; i < 8; i++) reportError(new Error(`loop ${i}`));
    await settle();
    expect(sentry.captureException).toHaveBeenCalledTimes(5);
  });

  it("tags the landing as /", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    const reportError = await load();
    reportError(new Error("x"));
    await settle();
    expect(sentry.captureException).toHaveBeenCalledWith(expect.any(Error), { tags: { section: "/" } });
  });

  it("does not throw when the SDK fails to load", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    vi.doMock("@sentry/browser", () => {
      throw new Error("chunk failed");
    });
    const reportError = await load();
    expect(() => reportError(new Error("x"))).not.toThrow();
    await settle();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it("does not throw when init throws", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    sentry.init.mockImplementationOnce(() => {
      throw new Error("bad dsn");
    });
    const reportError = await load();
    expect(() => reportError(new Error("x"))).not.toThrow();
    await settle();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });
});
