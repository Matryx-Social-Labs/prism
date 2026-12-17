import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrendingStoryDetail } from "@/lib/api";

const fetchTrendingStory = vi.hoisted(() => vi.fn());
const nav = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn(), permanentRedirect: vi.fn() }));
vi.mock("next/navigation", () => nav);
vi.mock("@/lib/api", async () => ({ ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")), fetchTrendingStory }));

import TrendingStoryPage, { generateMetadata } from "@/app/trending/[slug]/page";

// A story is labelled with its lead record's headline. Titled with the label
// alone, the story and that record were two pages with one title: 25 of 25
// duplicate titles in the crawl of 2026-11-02, the kind of pair Google keeps one
// of. The share card keeps the bare label.
const story = {
  slug: "s", canonical_slug: "s", label: "Sebi urges government to scrap long-term capital gains tax",
  boundary_status: "verified", source_count: 13, developments: [{ title: "Sebi urges government to scrap long-term capital gains tax" }, { title: "Sitharaman signals a review" }],
  counts: { days: 2, developments: 2, outlets: 13, languages: 1 }, latest: null, first: null, indexable: true,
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

  it("says outlet for one, and stories for a provisional grouping, as the page does", async () => {
    fetchTrendingStory.mockResolvedValue({ ...paged, source_count: 1, boundary_status: "provisional", counts: { ...paged.counts, developments: 1 } });
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
    expect(meta.description).toBe("1 outlet · 1 story — The latest development");
  });

  // counts.outlets can be 0 (no masthead resolved); source_count is the API's
  // masthead count with the stored count behind it, so metadata reads that.
  it("never prints or gates on an uncounted 0 outlets", async () => {
    fetchTrendingStory.mockResolvedValue({ ...paged, source_count: 47, counts: { ...paged.counts, outlets: 0 } });
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "s" }) });
    expect(meta.description).toBe("47 outlets · 5690 developments — The latest development");
  });
});

// Whether a story's page asks to be indexed is the API's rule (common/stories.story_indexable);
// the page follows `indexable` whatever the counts beside it say.
describe("robots", () => {
  const meta = async () => (await generateMetadata({ params: Promise.resolve({ slug: "s" }) })).robots;

  it("indexes a story the API calls indexable, even one the old rule would not", async () => {
    fetchTrendingStory.mockResolvedValue({ ...story, indexable: true, boundary_status: "provisional", source_count: 1, counts: { ...story.counts, developments: 1 } });
    expect(await meta()).toBeUndefined();
  });

  it("asks not to be indexed when the API says so, even with counts that pass", async () => {
    fetchTrendingStory.mockResolvedValue({ ...story, indexable: false });
    expect(await meta()).toMatchObject({ index: false });
  });
});

it("moves a merged story's address permanently to its canonical one", async () => {
  fetchTrendingStory.mockResolvedValue({ ...story, canonical_slug: "s" });
  nav.redirect.mockClear();
  nav.permanentRedirect.mockClear();
  await TrendingStoryPage({ params: Promise.resolve({ slug: "old-slug" }) });
  expect(nav.permanentRedirect).toHaveBeenCalledWith("/trending/s");
  expect(nav.redirect).not.toHaveBeenCalled();
});

// A story that holds no records (grouped before the judge; retired from serving, T-028) is a
// 404 from the API: the page is not found, never redirected or rendered empty.
it("is not found when the API says the story does not exist", async () => {
  fetchTrendingStory.mockResolvedValue(null);
  nav.notFound.mockReset().mockImplementation(() => {
    throw new Error("NEXT_NOT_FOUND");
  });
  nav.permanentRedirect.mockClear();
  await expect(TrendingStoryPage({ params: Promise.resolve({ slug: "retired" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  expect(nav.notFound).toHaveBeenCalledOnce();
  expect(nav.permanentRedirect).not.toHaveBeenCalled();
  nav.notFound.mockReset();
});
