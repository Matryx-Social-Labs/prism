import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/lib/site";

const api = vi.hoisted(() => ({
  fetchSubjects: vi.fn(),
  fetchFeed: vi.fn(),
  fetchStateHubs: vi.fn(),
  fetchArchive: vi.fn(),
  fetchStorySitemap: vi.fn(),
}));
const { fetchStorySitemap } = api;
vi.mock("@/lib/api", () => api);

import sitemap from "./sitemap";

beforeEach(() => {
  api.fetchSubjects.mockResolvedValue({ nodes: [] });
  api.fetchFeed.mockResolvedValue([]);
  api.fetchStateHubs.mockResolvedValue({ states: [] });
  api.fetchArchive.mockResolvedValue({ days: [] });
  fetchStorySitemap.mockResolvedValue({ stories: [] });
});

afterEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// The arcs came from /api/v1/trending?limit=100, which the API clamps to 50, then
// filtered here: stories that asked to be indexed past the fiftieth were never offered.
describe("sitemap.xml stories", () => {
  it("lists every story the API says asks to be indexed, with its lastmod", async () => {
    const stories = Array.from({ length: 120 }, (_, i) => ({ slug: `s-${i}`, lastmod: i ? `2026-12-0${(i % 4) + 1}T00:00:00+00:00` : null }));
    fetchStorySitemap.mockResolvedValue({ stories });
    const urls = new Map((await sitemap()).map((e) => [e.url, e.lastModified]));
    for (const s of stories) {
      expect(urls.has(`${SITE_URL}/trending/${s.slug}`)).toBe(true);
      expect(urls.get(`${SITE_URL}/trending/${s.slug}`)).toBe(s.lastmod ?? undefined);
    }
  });

  // A sitemap answered without the API's part is cached for the hour (revalidate):
  // at request time every fetch failure throws instead, so Next keeps the last good copy.
  it.each(Object.keys(api) as (keyof typeof api)[])("throws at request time when %s fails", async (name) => {
    vi.stubEnv("NEXT_PHASE", "phase-production-server");
    const down = new Error("/api/v1/feed failed: 500");
    api[name].mockRejectedValue(down);
    await expect(sitemap()).rejects.toBe(down);
  });

  // Each of these lists always exists: a null (a 404 or a failed reply) is a failure too.
  it.each(["fetchSubjects", "fetchStateHubs", "fetchArchive", "fetchStorySitemap"] as const)("throws at request time when %s answers null", async (name) => {
    vi.stubEnv("NEXT_PHASE", "phase-production-server");
    api[name].mockResolvedValue(null);
    await expect(sitemap()).rejects.toThrow(/failed$/);
  });

  it("serves the static pages at build when every fetch fails", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    for (const fn of Object.values(api)) fn.mockRejectedValue(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/about`);
    expect(urls.some((u) => u.includes("/trending/") || u.includes("/story/"))).toBe(false);
    expect(log).toHaveBeenCalledOnce();
  });

  // CI builds with no API, so the build-time fetch is refused on every passing build:
  // one line, with the reason, and no stack that reads as a failure.
  it("says in one line, with the reason, that the build had no API", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    fetchStorySitemap.mockRejectedValue(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(error).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0]).toEqual([
      "sitemap: no API at build time (fetch failed: ECONNREFUSED) — stories are added at the first hourly refresh",
    ]);
  });

  // Node's real shape for a refused localhost connection: the cause is an
  // AggregateError (one error per address tried) carrying the code.
  it("serves the static pages at build when the refusal comes as Node gives it", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    const cause = Object.assign(new AggregateError([]), { code: "ECONNREFUSED" });
    for (const fn of Object.values(api)) fn.mockRejectedValue(new TypeError("fetch failed", { cause }));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(log).toHaveBeenCalledOnce();
  });

  // The production build reads the live API, and a deploy discards the last good
  // sitemap: an API that answered badly fails the build (the old deployment stays)
  // instead of shipping a story-less sitemap fresh for the hour. Only a refused
  // connection is "no API" (CI's test build, localhost:8000).
  it.each(Object.keys(api) as (keyof typeof api)[])("fails the build when %s answers with an error", async (name) => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    const down = new Error("/api/v1/feed failed: 500");
    api[name].mockRejectedValue(down);
    await expect(sitemap()).rejects.toBe(down);
  });

  it.each(["fetchSubjects", "fetchStateHubs", "fetchArchive", "fetchStorySitemap"] as const)("fails the build when %s answers null", async (name) => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    api[name].mockResolvedValue(null);
    await expect(sitemap()).rejects.toThrow(/failed$/);
  });

  // A configured API that cannot be reached in time (connect timeout, DNS) is not "no API".
  it.each(["UND_ERR_CONNECT_TIMEOUT", "ENOTFOUND"])("fails the build when the API is unreachable with %s", async (code) => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    const unreachable = new TypeError("fetch failed", { cause: { code } });
    api.fetchStorySitemap.mockRejectedValue(unreachable);
    await expect(sitemap()).rejects.toBe(unreachable);
  });
});
