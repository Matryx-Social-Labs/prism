import { afterEach, expect, it, vi } from "vitest";
import { reportError } from "@/lib/reportError";

vi.mock("@/lib/reportError", () => ({ reportError: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// The handlers are called directly: jsdom treats a dispatched "error" event as a real crash of the test.
async function listeners(dsn: string) {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn);
  vi.resetModules();
  const add = vi.spyOn(window, "addEventListener");
  await import("./instrumentation-client");
  return Object.fromEntries(add.mock.calls.map(([type, handler]) => [type, handler as (event: unknown) => void]));
}

it("listens for nothing when the DSN is unset", async () => {
  expect(await listeners("")).toEqual({});
});

it("reports an uncaught error and an unhandled rejection when the DSN is set", async () => {
  const on = await listeners("https://k@o0.ingest.sentry.io/1");
  const error = new Error("boom");
  on.error({ error });
  on.error({ error: null, message: "Script error." });
  on.unhandledrejection({ reason: "why" });
  expect(vi.mocked(reportError).mock.calls).toEqual([[error], ["Script error."], ["why"]]);
});
