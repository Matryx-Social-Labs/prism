import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/lib/site";

const fetchStorySitemap = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({
  fetchSubjects: vi.fn(async () => ({ nodes: [] })),
  fetchFeed: vi.fn(async () => []),
  fetchStateHubs: vi.fn(async () => null),
  fetchArchive: vi.fn(async () => null),
  fetchStorySitemap,
}));

import sitemap from "./sitemap";

afterEach(() => fetchStorySitemap.mockReset());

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

  it("still serves the static pages when the story list fails", async () => {
    fetchStorySitemap.mockRejectedValue(new Error("/api/v1/sitemap/stories failed: 500"));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/about`);
    expect(urls.some((u) => u.includes("/trending/"))).toBe(false);
  });
});
