import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrendingStoryDetail } from "@/lib/api";

const fetchTrendingStory = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/api", async () => ({ ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")), fetchTrendingStory }));

import { generateMetadata } from "@/app/trending/[slug]/page";

// A story is labelled with its lead record's headline. Titled with the label
// alone, the story and that record were two pages with one title: 25 of 25
// duplicate titles in the crawl of 2026-11-02, the kind of pair Google keeps one
// of. The share card keeps the bare label.
const story = {
  slug: "s", canonical_slug: "s", label: "Sebi urges government to scrap long-term capital gains tax",
  boundary_status: "verified", source_count: 13, developments: [{ title: "Sebi urges government to scrap long-term capital gains tax" }, { title: "Sitharaman signals a review" }],
  counts: { days: 2, developments: 2, outlets: 13, languages: 1 }, latest: null, first: null,
} as unknown as TrendingStoryDetail;

beforeEach(() => fetchTrendingStory.mockReset().mockResolvedValue(story));

it("titles a story apart from the record it is labelled after", async () => {
  const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
  expect(meta.title).toBe(`${story.label}: the story so far`);
  expect(meta.title).not.toBe(story.developments[0].title);
  expect(meta.openGraph?.title).toBe(story.label);
});

// The API pages a story's developments (newest first, 30 at a time): one live
// story has 5,690. The description and the index rule count the whole story,
// never the page it happened to send.
describe("a story whose page holds fewer developments than it has", () => {
  const paged = {
    ...story, source_count: 41,
    developments: [{ title: "Newest on the page" }, { title: "Second on the page" }],
    counts: { days: 120, developments: 5690, outlets: 41, languages: 6 },
    latest: { title: "The latest development" },
  } as unknown as TrendingStoryDetail;

  it("describes it by its counts and its latest development", async () => {
    fetchTrendingStory.mockResolvedValue(paged);
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
    expect(meta.description).toBe("41 outlets · 5690 developments — The latest development");
  });

  it("says outlet for one, and reports for a provisional grouping, as the page does", async () => {
    fetchTrendingStory.mockResolvedValue({ ...paged, source_count: 1, boundary_status: "provisional", counts: { ...paged.counts, developments: 1 } });
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
    expect(meta.description).toBe("1 outlet · 1 report — The latest development");
  });

  // counts.outlets can be 0 (no masthead resolved); source_count is the API's
  // masthead count with the stored count behind it, so metadata reads that.
  it("never prints or gates on an uncounted 0 outlets", async () => {
    fetchTrendingStory.mockResolvedValue({ ...paged, source_count: 47, counts: { ...paged.counts, outlets: 0 } });
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
    expect(meta.description).toBe("47 outlets · 5690 developments — The latest development");
    expect(meta.robots).toBeUndefined();
  });

  it("indexes by the story's counts, not the page's rows", async () => {
    fetchTrendingStory.mockResolvedValue({ ...paged, developments: [{ title: "Only row" }] });
    expect((await generateMetadata({ params: Promise.resolve({ slug: "s" }) })).robots).toBeUndefined();
    fetchTrendingStory.mockResolvedValue({ ...paged, counts: { ...paged.counts, developments: 1 } });
    expect((await generateMetadata({ params: Promise.resolve({ slug: "s" }) })).robots).toBeDefined();
  });
});
