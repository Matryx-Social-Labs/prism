// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import { config, middleware } from "@/middleware";

// `/` branches on one cookie: a first visitor gets the landing, anyone who has
// reached the chart before is sent back to it. Both arms are asserted so a
// middleware that always passes through (or always redirects) cannot ship.
const visit = (query = "", cookie?: string) =>
  middleware(new NextRequest(`https://readprism.news/${query}`, { headers: cookie ? { cookie } : {} }));

describe("/ — landing for a first visitor, chart for a returning reader", () => {
  it("runs on / and nowhere else", () => {
    expect(config.matcher).toBe("/");
  });

  // Vercel deploys the web as a service (vercel.json) and refuses Edge output
  // from one: on Next's default runtime the build passes and the deploy fails.
  it("runs on the Node.js runtime, the only one a Vercel service accepts", () => {
    expect(config.runtime).toBe("nodejs");
  });

  it("lets the landing through when the returning cookie is absent", () => {
    const res = visit("?utm_source=x");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects to /feed when the returning cookie is present", () => {
    const res = visit("", "prism.returning=1");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://readprism.news/feed");
  });

  it("keeps the words a link carried on the way to /feed, and nothing else", () => {
    const res = visit("?utm_source=x&utm_content=k3f9qa&ref=hn&s=story&q=drop&a=1&a=2", "prism.returning=1");
    const to = new URL(res.headers.get("location")!);
    expect(to.pathname + to.search).toBe("/feed?utm_source=x&utm_content=k3f9qa&ref=hn&s=story");
  });

  it("drops a carried word given twice, as the page did", () => {
    const res = visit("?ref=hn&ref=x&s=story", "prism.returning=1");
    const to = new URL(res.headers.get("location")!);
    expect(to.pathname + to.search).toBe("/feed?s=story");
  });
});
