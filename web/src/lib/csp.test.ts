import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig, { CSP } from "../../next.config";

describe("the Content-Security-Policy, report-only first", () => {
  it("is sent report-only on every page, never enforced yet", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*")!.headers;
    expect(all.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value).toBe(CSP);
    expect(all.find((h) => h.key === "Content-Security-Policy")).toBeUndefined();
  });

  it("allows what sign-in, checkout, photographs and podcast audio load, and reports to the API", () => {
    for (const needed of ["https://accounts.google.com", "https://checkout.razorpay.com", "img-src 'self' data: blob: https:", "media-src 'self' https:", "frame-ancestors 'none'", "object-src 'none'"]) {
      expect(CSP).toContain(needed);
    }
    expect(CSP).toMatch(/report-uri \S+\/api\/v1\/csp-report/);
  });

  describe("error reports", () => {
    afterEach(() => vi.unstubAllEnvs());
    const load = async () => {
      vi.resetModules();
      return import("../../next.config");
    };

    it("lets the browser reach the Sentry DSN's origin when one is set", async () => {
      vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/1");
      const { CSP: csp } = await load();
      expect(csp).toMatch(/connect-src [^;]* https:\/\/o0\.ingest\.sentry\.io(;| )/);
    });

    it("names no Sentry host when the DSN is unset", async () => {
      vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
      const { CSP: csp } = await load();
      expect(csp).not.toContain("sentry");
    });
  });
});

describe("the release", () => {
  it("is the VERSION file, exposed to the browser and the server", () => {
    const version = readFileSync(path.join(__dirname, "../../../VERSION"), "utf8").trim();
    expect(nextConfig.env?.NEXT_PUBLIC_RELEASE).toBe(version);
  });
});
