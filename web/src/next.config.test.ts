// @vitest-environment node
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("/ — landing for a first visitor, chart for a returning reader", () => {
  it("sends a request carrying the returning cookie to /feed, by routing rule", async () => {
    expect(await nextConfig.redirects!()).toEqual([
      { source: "/", has: [{ type: "cookie", key: "prism.returning" }], destination: "/feed", permanent: false },
    ]);
  });

  // A middleware on `/` puts a function back on every request to the landing (T-055-e).
  it("has no middleware", () => {
    for (const dir of [__dirname, path.join(__dirname, "..")]) {
      for (const f of ["middleware.ts", "middleware.js", "proxy.ts"]) expect(existsSync(path.join(dir, f))).toBe(false);
    }
  });
});
