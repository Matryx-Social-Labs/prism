// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn(), flush: vi.fn(), loaded: vi.fn() }));
vi.mock("@sentry/node", () => {
  sentry.loaded();
  return { init: sentry.init, captureException: sentry.captureException, flush: sentry.flush };
});

const request = { path: "/label/SECRETKEY?q=reader", method: "GET", headers: {} };
const context = { routerKind: "App Router", routePath: "/label/[key]", routeType: "render", revalidateReason: undefined } as const;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
});
afterEach(() => vi.unstubAllEnvs());

describe("server error reporting", () => {
  it("imports nothing when the DSN is unset", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    const { register, onRequestError } = await import("./instrumentation");
    await register();
    await onRequestError(new Error("boom"), request, context);
    expect(sentry.loaded).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it("does nothing outside the Node.js runtime", async () => {
    vi.stubEnv("SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    vi.stubEnv("NEXT_RUNTIME", "edge");
    const { register } = await import("./instrumentation");
    await register();
    expect(sentry.loaded).not.toHaveBeenCalled();
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it("initialises with no personal data and no default integrations", async () => {
    vi.stubEnv("SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    vi.stubEnv("NEXT_PUBLIC_RELEASE", "0.0.1.0");
    const { register } = await import("./instrumentation");
    await register();
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: "https://k@o0.ingest.sentry.io/1",
        release: "0.0.1.0",
        maxBreadcrumbs: 0,
        defaultIntegrations: false,
        dataCollection: expect.objectContaining({ userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, stackFrameVariables: false }),
      }),
    );
  });

  it("does not take the site down when error tracking cannot start", async () => {
    vi.stubEnv("SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    sentry.init.mockImplementationOnce(() => {
      throw new Error("cannot start");
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { register } = await import("./instrumentation");
    await expect(register()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith("sentry_init_failed", expect.any(Error));
    logged.mockRestore();
  });

  it("captures with the route template, never the request path, and flushes before returning", async () => {
    vi.stubEnv("SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
    let flushed = false;
    sentry.flush.mockImplementation(() => new Promise((r) => setTimeout(() => r((flushed = true)), 5)));
    const { onRequestError } = await import("./instrumentation");
    const err = new Error("boom");
    await onRequestError(err, request, context);
    expect(sentry.captureException).toHaveBeenCalledWith(err, { tags: { route: "/label/[key]", routeType: "render" } });
    expect(JSON.stringify(sentry.captureException.mock.calls)).not.toContain("SECRETKEY");
    expect(sentry.flush).toHaveBeenCalledWith(2000);
    expect(flushed).toBe(true);
  });
});
