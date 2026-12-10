import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchEntity, fetchEvent, fetchStoryDevelopments, fetchSubject, fetchTrendingStory, NotFound, unlessMissing } from "@/lib/api";

// Search Console, 2026-11-02: twelve live records were reported "Not found (404)",
// all last crawled during the October database outages. The page fetchers read
// any failed response as "no such page", so a 500 from the API went out as a 404
// and Google was told the records were gone. Only an API 404 means missing now.
const answer = (status: number) => vi.stubGlobal("fetch", vi.fn(async () => new Response(status === 200 ? "{}" : "x", { status })));

afterEach(() => vi.unstubAllGlobals());

describe.each([
  ["fetchTrendingStory", () => fetchTrendingStory("s")],
  ["fetchEntity", () => fetchEntity("e")],
  ["fetchSubject", () => fetchSubject("politics")],
])("%s", (_name, call) => {
  it("answers null only when the API says there is no such page", async () => {
    answer(404);
    await expect(call()).resolves.toBeNull();
  });
  it("throws when the API fails, so the page is a 5xx and not a 404", async () => {
    answer(500);
    await expect(call()).rejects.toThrow();
  });
});

const url = async (call: () => Promise<unknown>) => {
  const f = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", f);
  await call();
  return new URL((f.mock.calls[0] as unknown as [string])[0]);
};

// The web can go live minutes before the API in a promote: a story from an API
// older than `indexable` gets the rule as it stood, never a noindex by default.
describe("fetchTrendingStory indexable", () => {
  const counted = { slug: "s", boundary_status: "verified", source_count: 2, counts: { days: 1, developments: 2, outlets: 0, languages: 1 } };
  const serve = (body: object) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)));

  it("falls back to the old rule when the API does not send it", async () => {
    serve(counted);
    expect((await fetchTrendingStory("s"))?.indexable).toBe(true);
    serve({ ...counted, boundary_status: "provisional" });
    expect((await fetchTrendingStory("s"))?.indexable).toBe(false);
  });

  it("keeps the API's false even when the counts would pass", async () => {
    serve({ ...counted, indexable: false });
    expect((await fetchTrendingStory("s"))?.indexable).toBe(false);
  });
});

describe("fetchTrendingStory paging", () => {
  it("sends no query by default, so the cached URL is the one it always was", async () => {
    const u = await url(() => fetchTrendingStory("s"));
    expect(u.pathname).toBe("/api/v1/trending/s");
    expect(u.search).toBe("");
  });

});

// An older page or one kind of development: the lean route, not the whole story again.
describe("fetchStoryDevelopments", () => {
  it("asks the developments route with before and facet", async () => {
    const u = await url(() => fetchStoryDevelopments("s", { before: "c/ur sor", facet: "investigation" }));
    expect(u.pathname).toBe("/api/v1/trending/s/developments");
    expect(Object.fromEntries(u.searchParams)).toEqual({ before: "c/ur sor", facet: "investigation" });
  });

  it("sends no query by default", async () => {
    expect((await url(() => fetchStoryDevelopments("s"))).search).toBe("");
  });

  it.each([404, 500])("throws on a %i, so the reader is told the page did not load", async (status) => {
    // A JSON body, so only the status check can make it throw.
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ developments: [], next_before: null }), { status })));
    await expect(fetchStoryDevelopments("s")).rejects.toThrow();
  });

  it("answers the page", async () => {
    const page = { developments: [{ id: "a" }], next_before: "c2" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(page), { status: 200 })));
    await expect(fetchStoryDevelopments("s")).resolves.toEqual(page);
  });
});

describe("fetchEvent", () => {
  const ID = "2f1c9a3e-8b7d-4e6f-9a0b-1c2d3e4f5a6b";
  it("throws NotFound on an API 404, which unlessMissing reads as null", async () => {
    answer(404);
    await expect(fetchEvent(ID)).rejects.toBeInstanceOf(NotFound);
    await expect(unlessMissing(fetchEvent(ID))).resolves.toBeNull();
  });
  it("lets any other failure through unlessMissing", async () => {
    answer(503);
    await expect(unlessMissing(fetchEvent(ID))).rejects.not.toBeInstanceOf(NotFound);
  });

  // T-009-g: the API types the id as a uuid and answers 422 for anything else,
  // which read as an outage, so /story/the-iran-war-2974be was a 500.
  it.each(["not-a-uuid", "the-iran-war-2974be", "deadbeef", `${ID}x`])(
    "throws NotFound for %s without asking the API",
    async (id) => {
      const f = vi.fn(async () => new Response("x", { status: 422 }));
      vi.stubGlobal("fetch", f);
      await expect(fetchEvent(id)).rejects.toBeInstanceOf(NotFound);
      expect(f).not.toHaveBeenCalled();
    },
  );
});
