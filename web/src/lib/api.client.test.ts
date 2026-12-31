import { afterEach, describe, expect, it, vi } from "vitest";

import {
  API_URL,
  fetchArchive,
  fetchArchiveDay,
  fetchBrief,
  fetchCorrections,
  fetchDigest,
  fetchEntity,
  fetchEvent,
  fetchFeed,
  fetchLenses,
  fetchProfessions,
  fetchQuestions,
  fetchRegions,
  fetchSources,
  fetchStateHub,
  fetchStateHubs,
  fetchStorySitemap,
  fetchTaxonomy,
  fetchStoryDevelopments,
  fetchSubject,
  fetchSubjects,
  fetchTrending,
  fetchTrendingStory,
  fetchVersions,
  NotFound,
  searchEvents,
  TooManySearches,
} from "@/lib/api";

// T-032 phase 2: these five go through the typed client, which hands fetch a Request.
// Each test pins the URL, cache policy and error mapping the hand-written fetch had.
const ID = "2f1c9a3e-8b7d-4e6f-9a0b-1c2d3e4f5a6b";

const serve = (body: unknown, status = 200) => {
  const f = vi.fn<(input: Request) => Promise<Response>>(async () =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", f);
  return f;
};
const sent = (f: ReturnType<typeof serve>) => f.mock.calls[0][0];
const nextOf = (r: Request) => (r as unknown as { next?: { revalidate: number } }).next;

afterEach(() => vi.unstubAllGlobals());

describe("fetchEvent", () => {
  it("fetchEvent sends no Authorization and no credentials", async () => {
    const f = serve({ id: ID });
    await fetchEvent(ID);
    const r = sent(f);
    expect(new URL(r.url).pathname).toBe(`/api/v1/events/${ID}`);
    expect(nextOf(r)?.revalidate).toBe(60);
    expect(r.cache).toBe("default");
    expect(r.headers.get("Authorization")).toBeNull();
    expect(r.credentials).not.toBe("include");
  });

  it("a 404 is NotFound", async () => {
    serve({ detail: "nope" }, 404);
    await expect(fetchEvent(ID)).rejects.toBeInstanceOf(NotFound);
  });

  it("a 502 with an HTML body is a plain failure, not NotFound or a parse crash", async () => {
    serve("<html>Bad Gateway</html>", 502);
    const err = await fetchEvent(ID).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(NotFound);
    expect((err as Error).message).toBe("event failed: 502");
  });

  it("an empty 200 is a failure, never an undefined record", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200, headers: { "Content-Length": "0" } })));
    await expect(fetchEvent(ID)).rejects.toThrow("event failed: 200");
  });
});

describe("fetchFeed", () => {
  it("sends only the set params, lists comma-joined, on the caller's clock", async () => {
    const f = serve({ items: [{ id: "a" }] });
    const items = await fetchFeed(
      { lens: "cyber", sector: "", interests: ["a", "b"], languages: [], limit: 0, sort: "latest", state: "kerala" },
      120,
    );
    const r = sent(f);
    const u = new URL(r.url);
    expect(u.pathname).toBe("/api/v1/feed");
    expect(Object.fromEntries(u.searchParams)).toEqual({ lens: "cyber", interests: "a,b", state: "kerala", sort: "latest" });
    expect(u.search).toContain("interests=a%2Cb");
    expect(nextOf(r)?.revalidate).toBe(120);
    expect(items).toEqual([{ id: "a" }]);
  });

  it("throws on a failed answer", async () => {
    serve("<html>oops</html>", 500);
    await expect(fetchFeed()).rejects.toThrow("feed failed: 500");
  });
});

describe("fetchQuestions", () => {
  it("answers no questions when the API fails", async () => {
    serve("x", 500);
    await expect(fetchQuestions(ID)).resolves.toEqual([]);
  });

  it("asks with the lens, never cached when signed in", async () => {
    const f = serve({ questions: ["q"] });
    await expect(fetchQuestions(ID, "cyber", "tok")).resolves.toEqual(["q"]);
    const r = sent(f);
    const u = new URL(r.url);
    expect(u.pathname).toBe(`/api/v1/events/${ID}/questions`);
    expect(u.searchParams.get("lens")).toBe("cyber");
    expect(r.cache).toBe("no-store");
    expect(r.headers.get("Authorization")).toBe("Bearer tok");
    expect(r.credentials).toBe("include");
  });

  it("anonymous: no query without a lens and a 300-second cache", async () => {
    const f = serve({ questions: [] });
    await fetchQuestions(ID);
    const r = sent(f);
    expect(new URL(r.url).search).toBe("");
    expect(nextOf(r)?.revalidate).toBe(300);
  });
});

describe("fetchCorrections", () => {
  it("answers the list on a 300-second cache", async () => {
    const list = [{ created_at: "2026-12-01", reason: "prism_error", note: "n" }];
    const f = serve({ corrections: list });
    await expect(fetchCorrections()).resolves.toEqual(list);
    expect(new URL(sent(f).url).pathname).toBe("/api/v1/corrections");
    expect(nextOf(sent(f))?.revalidate).toBe(300);
  });

  it("is null on a failed answer", async () => {
    serve("x", 500);
    await expect(fetchCorrections()).resolves.toBeNull();
  });

  it("is null when the fetch itself throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(fetchCorrections()).resolves.toBeNull();
  });
});

describe("fetchVersions", () => {
  it("answers the body", async () => {
    const body = { versions: [], corrections: [] };
    const f = serve(body);
    await expect(fetchVersions("a b")).resolves.toEqual(body);
    expect(sent(f).url).toMatch(/\/api\/v1\/events\/a%20b\/versions$/);
  });

  it("throws on a failed answer", async () => {
    serve("x", 500);
    await expect(fetchVersions(ID)).rejects.toThrow("versions 500");
  });
});

// T-032 phase 3: the story, subject and search reads. URLs are pinned byte for byte:
// they are Next's cache keys. Known differences from the hand-written fetch: no
// trailing `?` and a space in a query value is %20, not +.
const empty200 = () =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200, headers: { "Content-Length": "0" } })));

describe("fetchTrending", () => {
  it("no options: the bare path on a 120-second cache", async () => {
    const f = serve({ stories: [{ slug: "s" }] });
    await expect(fetchTrending()).resolves.toEqual([{ slug: "s" }]);
    expect(sent(f).url).toBe(`${API_URL}/api/v1/trending`);
    expect(nextOf(sent(f))?.revalidate).toBe(120);
  });

  it("sends the set filters in order, leaves the empty and null ones off, keeps the caller's clock", async () => {
    const f = serve({ stories: [] });
    await fetchTrending({ state: "kerala", sector: null, subject: "politics.elections", limit: 5 }, 300);
    expect(sent(f).url).toBe(`${API_URL}/api/v1/trending?state=kerala&subject=politics.elections&limit=5`);
    expect(nextOf(sent(f))?.revalidate).toBe(300);
    const g = serve({ stories: [] });
    await fetchTrending({ state: "", subject: null, limit: 0 });
    expect(sent(g).url).toBe(`${API_URL}/api/v1/trending`);
  });

  it("preserves HTTP failures for Stories without changing the ranking query", async () => {
    const f = serve({ detail: "unavailable" }, 503);
    await expect(fetchTrending({ throwOnError: true, sector: "sports" })).rejects.toThrow("503");
    expect(sent(f).url).toBe(`${API_URL}/api/v1/trending?sector=sports`);
    serve({ stories: [] });
    await expect(fetchTrending({ throwOnError: true })).resolves.toEqual([]);
  });

  it("answers no stories on a 5xx or an empty 2xx", async () => {
    serve("<html>oops</html>", 503);
    await expect(fetchTrending()).resolves.toEqual([]);
    empty200();
    await expect(fetchTrending()).resolves.toEqual([]);
  });

  it("a 2xx without stories answers no stories", async () => {
    serve({});
    await expect(fetchTrending()).resolves.toEqual([]);
  });
});

describe("fetchTrendingStory", () => {
  it("asks the encoded slug on a 120-second cache", async () => {
    const f = serve({ slug: "a b" });
    await fetchTrendingStory("a b");
    expect(sent(f).url).toBe(`${API_URL}/api/v1/trending/a%20b`);
    expect(nextOf(sent(f))?.revalidate).toBe(120);
  });
});

describe("fetchStoryDevelopments", () => {
  it("sends before and facet on a 120-second cache", async () => {
    const f = serve({ developments: [], next_before: null });
    await fetchStoryDevelopments("s", { before: "c/ur sor", facet: "investigation" });
    expect(sent(f).url).toBe(`${API_URL}/api/v1/trending/s/developments?before=c%2Fur%20sor&facet=investigation`);
    expect(nextOf(sent(f))?.revalidate).toBe(120);
  });
});

it.each([
  ["fetchTrendingStory", () => fetchTrendingStory("s")],
  ["fetchStoryDevelopments", () => fetchStoryDevelopments("s")],
])("%s: an empty 2xx is a failure, never an undefined answer", async (_name, call) => {
  empty200();
  await expect(call()).rejects.toThrow("failed: 200");
});

describe("fetchSubject", () => {
  it("keeps the slashes literal and encodes each segment, on a 120-second cache", async () => {
    const f = serve({ node: { path: "politics.elections" } });
    await fetchSubject("/politics/elections/");
    expect(sent(f).url).toBe(`${API_URL}/api/v1/subject/politics/elections`);
    expect(nextOf(sent(f))?.revalidate).toBe(120);
    const g = serve({});
    await fetchSubject("a b/c&d");
    expect(sent(g).url).toBe(`${API_URL}/api/v1/subject/a%20b/c%26d`);
  });

  it("a 404 is null; a 500 throws, so the page is a 5xx and not a 404", async () => {
    serve({ detail: "nope" }, 404);
    await expect(fetchSubject("politics")).resolves.toBeNull();
    serve("<html>oops</html>", 500);
    await expect(fetchSubject("politics")).rejects.toThrow("subject failed: 500");
  });
});

describe("fetchSubjects", () => {
  it("reads the tree on a 900-second cache by default", async () => {
    const f = serve({ roots: [], nodes: [] });
    await expect(fetchSubjects()).resolves.toEqual({ roots: [], nodes: [] });
    expect(sent(f).url).toBe(`${API_URL}/api/v1/subjects`);
    expect(nextOf(sent(f))?.revalidate).toBe(900);
  });

  it("is null on a 5xx", async () => {
    serve("x", 502);
    await expect(fetchSubjects()).resolves.toBeNull();
  });
});

describe("searchEvents", () => {
  it("is never cached and encodes q as it always did", async () => {
    const f = serve({ items: [], stories: [] });
    await searchEvents("a b&c/d");
    expect(sent(f).url).toBe(`${API_URL}/api/v1/search?q=a%20b%26c%2Fd`);
    expect(sent(f).cache).toBe("no-store");
  });

  // A 5xx is the API failing, never "Nothing found": the page reads a rejection as unreachable.
  it("rejects on a 5xx, the first page too", async () => {
    serve("x", 500);
    await expect(searchEvents("q")).rejects.toThrow("HTTP 500");
  });

  it("answers nothing on a 4xx other than the rate limit", async () => {
    serve("x", 422);
    await expect(searchEvents("q")).resolves.toEqual({ items: [], stories: [], nextBefore: null, people: [], storyMatches: [], partialIds: [] });
  });

  // Past the per-address limit the API answers 429: an empty page would read as "Nothing found".
  it("rejects with TooManySearches when the first page is rate limited", async () => {
    serve("x", 429);
    await expect(searchEvents("q")).rejects.toBeInstanceOf(TooManySearches);
  });

  it("asks for the page after a cursor, and passes the next one, the people and the stories by name on", async () => {
    const f = serve({ items: [], stories: [], next_before: "1~t~x", people: [{ slug: "p" }], story_matches: [{ slug: "s" }] });
    await expect(searchEvents("q", "0~t~a")).resolves.toEqual({ items: [], stories: [], nextBefore: "1~t~x", people: [{ slug: "p" }], storyMatches: [{ slug: "s" }], partialIds: [] });
    expect(sent(f).url).toBe(`${API_URL}/api/v1/search?q=q&before=0~t~a`);
  });

  // A real cursor carries the time's "+": sent raw, the API would read a space.
  it("sends a real cursor with its + and : escaped", async () => {
    const f = serve({ items: [], stories: [] });
    await searchEvents("q", "0~2026-12-10T00:00:00+00:00~r1");
    expect(sent(f).url).toBe(`${API_URL}/api/v1/search?q=q&before=0~2026-12-10T00%3A00%3A00%2B00%3A00~r1`);
  });

  // A later page that fails is an error the reader can retry, never "no more results".
  it("throws when a later page fails", async () => {
    serve("x", 500);
    await expect(searchEvents("q", "0~t~a")).rejects.toThrow();
  });

  it("rejects with TooManySearches when a later page is rate limited", async () => {
    serve("x", 429);
    await expect(searchEvents("q", "0~t~a")).rejects.toBeInstanceOf(TooManySearches);
  });

  it("an older payload without stories answers an empty list", async () => {
    serve({ items: [{ id: "a" }] });
    await expect(searchEvents("q")).resolves.toEqual({ items: [{ id: "a" }], stories: [], nextBefore: null, people: [], storyMatches: [], partialIds: [] });
  });

  // T-037 phase 3d: the records holding only some of the words are asked for, and named, apart.
  it("asks for partial matches only when told to, after the cursor", async () => {
    const f = serve({ items: [], stories: [] });
    await searchEvents("q", "0~t~a", true);
    expect(sent(f).url).toBe(`${API_URL}/api/v1/search?q=q&before=0~t~a&partial=true`);
  });

  it("leaves partial off the URL by default", async () => {
    const f = serve({ items: [], stories: [] });
    await searchEvents("q", undefined, false);
    expect(sent(f).url).toBe(`${API_URL}/api/v1/search?q=q`);
  });

  it("passes the partial ids on", async () => {
    serve({ items: [{ id: "a" }, { id: "b" }], stories: [], partial_ids: ["b"] });
    await expect(searchEvents("q", undefined, true)).resolves.toMatchObject({ partialIds: ["b"] });
  });

  it("answers the every-word page and no partial ids when the partial lookup timed out", async () => {
    serve({ items: [{ id: "a" }], stories: [], partial_ids: [], partial_timed_out: true });
    await expect(searchEvents("q", undefined, true)).resolves.toMatchObject({ items: [{ id: "a" }], partialIds: [] });
  });
});

// T-032 phase 4: the hub, archive, entity and meta reads. Same URLs byte for byte, same clocks.
describe("phase 4 URLs and clocks", () => {
  it.each([
    ["fetchStateHubs", () => fetchStateHubs(), "/api/v1/regions/hubs", 600],
    ["fetchStateHub", () => fetchStateHub("KA"), "/api/v1/regions/KA", 600],
    ["fetchArchive", () => fetchArchive(), "/api/v1/archive", 3600],
    ["fetchArchiveDay", () => fetchArchiveDay("2026-10-01", 77), "/api/v1/archive/2026-10-01", 77],
    ["fetchStorySitemap", () => fetchStorySitemap(1800), "/api/v1/sitemap/stories", 1800],
    ["fetchEntity page 1", () => fetchEntity("dk-shivakumar"), "/api/v1/entity/dk-shivakumar", 300],
    // The cursor's "+" (its UTC offset) must reach the API as %2B, never read back as a space.
    ["fetchEntity older", () => fetchEntity("x", "2026-10-27T10:00:00+00:00~e1"), "/api/v1/entity/x?before=2026-10-27T10%3A00%3A00%2B00%3A00~e1", 300],
    ["fetchEntity encoded slug", () => fetchEntity("a b"), "/api/v1/entity/a%20b", 300],
    ["fetchSources", () => fetchSources(), "/api/v1/sources", 300],
    ["fetchRegions", () => fetchRegions(), "/api/v1/regions", 3600],
    ["fetchDigest", () => fetchDigest(), "/api/v1/digest/markets", 900],
    ["fetchTaxonomy", () => fetchTaxonomy(), "/api/v1/taxonomy", 3600],
    ["fetchProfessions", () => fetchProfessions(), "/api/v1/professions", 3600],
    ["fetchLenses", () => fetchLenses(), "/api/v1/lenses", 3600],
  ])("%s", async (_name, call, path, revalidate) => {
    const f = serve({ states: [], sectors: [], groups: [], lenses: [] });
    await call();
    expect(sent(f).url).toBe(`${API_URL}${path}`);
    expect(nextOf(sent(f))?.revalidate).toBe(revalidate);
  });
});

describe("the settled reads (hubs, archive, sitemap)", () => {
  it("a 404 is null", async () => {
    serve({ detail: "nope" }, 404);
    await expect(fetchStateHub("XX")).resolves.toBeNull();
    serve({ detail: "nope" }, 404);
    await expect(fetchArchiveDay("1999-01-01", 60)).resolves.toBeNull();
  });

  it("a 500 throws with the path in the message", async () => {
    serve("<html>oops</html>", 500);
    await expect(fetchStateHubs()).rejects.toThrow(/^\/api\/v1\/regions\/hubs failed: 500$/);
  });

  it("an empty 200 throws, never a null that reads as missing", async () => {
    empty200();
    await expect(fetchArchive()).rejects.toThrow("/api/v1/archive failed: 200");
  });
});

describe("fetchEntity errors", () => {
  it("a 404 is null; a 500 and an empty 200 throw", async () => {
    serve({ detail: "nope" }, 404);
    await expect(fetchEntity("x")).resolves.toBeNull();
    serve("x", 500);
    await expect(fetchEntity("x")).rejects.toThrow("entity failed: 500");
    empty200();
    await expect(fetchEntity("x")).rejects.toThrow("entity failed: 200");
  });

  it("a malformed cursor's 422 is null (the page's 404); without a cursor a 422 still throws", async () => {
    serve({ detail: "malformed cursor" }, 422);
    await expect(fetchEntity("x", "junk")).resolves.toBeNull();
    serve({ detail: "nope" }, 422);
    await expect(fetchEntity("x")).rejects.toThrow("entity failed: 422");
  });
});

describe("the soft reads", () => {
  it.each([
    ["fetchSources", fetchSources],
    ["fetchDigest", fetchDigest],
  ])("%s is null on a 500 and on a thrown fetch", async (_name, call) => {
    serve("x", 500);
    await expect(call()).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(call()).resolves.toBeNull();
  });

  it.each([
    ["fetchRegions", fetchRegions],
    ["fetchTaxonomy", fetchTaxonomy],
    ["fetchProfessions", fetchProfessions],
    ["fetchLenses", fetchLenses],
  ])("%s answers [] on a 500 and on an empty 200, and throws on a thrown fetch", async (_name, call) => {
    serve("x", 500);
    await expect(call()).resolves.toEqual([]);
    empty200();
    await expect(call()).resolves.toEqual([]);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(call()).rejects.toThrow("fetch failed");
  });

  it("fetchProfessions fills lens and interests from the table, keeping the API's own", async () => {
    serve({
      groups: [
        {
          group: "Money",
          options: [
            { slug: "trader", label: "Trader" },
            { slug: "nobody", label: "Nobody" },
            { slug: "ciso", label: "CISO", lens: "markets", interests: ["x"] },
          ],
        },
      ],
    });
    await expect(fetchProfessions()).resolves.toEqual([
      {
        group: "Money",
        options: [
          { slug: "trader", label: "Trader", lens: "markets", interests: ["finance"] },
          { slug: "nobody", label: "Nobody", lens: "reader", interests: [] },
          { slug: "ciso", label: "CISO", lens: "markets", interests: ["x"] },
        ],
      },
    ]);
  });
});

// T-032 phase 5a: the metered brief. The 401/402 are the paywall, so each mapping is pinned.
describe("fetchBrief", () => {
  const SESSION = "11111111-2222-4333-8444-555555555555";
  const brief = { lens: "markets", brief: "b", points: [], cached: true, pending: false };
  const withSession = () =>
    vi.stubGlobal("sessionStorage", { getItem: () => SESSION, setItem: () => {} });

  it("anonymous: lens, generate, then this session's id, never cached, with the cookie", async () => {
    withSession();
    const f = serve(brief);
    await expect(fetchBrief("e1", "markets")).resolves.toEqual({ state: "ok", ...brief });
    const r = sent(f);
    expect(r.url).toBe(`${API_URL}/api/v1/events/e1/brief?lens=markets&generate=true&anon_session=${SESSION}`);
    expect(r.cache).toBe("no-store");
    expect(r.credentials).toBe("include");
    expect(r.headers.get("Authorization")).toBeNull();
  });

  it("with a token: the bearer and no anonymous id", async () => {
    withSession();
    const f = serve(brief);
    await fetchBrief("e1", "markets", "tok", false);
    const r = sent(f);
    expect(r.url).toBe(`${API_URL}/api/v1/events/e1/brief?lens=markets&generate=false`);
    expect(r.headers.get("Authorization")).toBe("Bearer tok");
    expect(r.cache).toBe("no-store");
    expect(r.credentials).toBe("include");
  });

  it("a 401 asks the reader to sign in, with no meter", async () => {
    serve({ detail: "Sign in" }, 401);
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "signin_required", used: null, limit: null });
  });

  it("a 402 reads the meter from detail: sign in when that helps, otherwise the limit", async () => {
    withSession();
    serve({ detail: { used: 3, limit: 3, signin_helps: true } }, 402);
    await expect(fetchBrief("e1", "markets")).resolves.toEqual({ state: "signin_required", used: 3, limit: 3 });
    serve({ detail: { used: 3, limit: 3, signin_helps: false } }, 402);
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "limit", used: 3, limit: 3 });
    serve("<html>Payment Required</html>", 402);
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "limit", used: null, limit: null });
  });

  it("separates an absent reading from a failed or mismatched answer", async () => {
    const request = serve({ lens: "cyber", brief: "other" });
    await expect(fetchBrief("e1", "markets", "tok", false)).resolves.toEqual({ state: "failed" });
    expect(sent(request).redirect).toBe("error");
    serve({ detail: "Not served" }, 422);
    await expect(fetchBrief("e1", "markets", "tok", false)).resolves.toEqual({ state: "unavailable" });
  });

  it("a 500, an empty 200 and a thrown fetch are failed reads", async () => {
    serve("<html>oops</html>", 500);
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "failed" });
    empty200();
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "failed" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(fetchBrief("e1", "markets", "tok")).resolves.toEqual({ state: "failed" });
  });
});
