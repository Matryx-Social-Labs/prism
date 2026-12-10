import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchCorrections, fetchEvent, fetchFeed, fetchQuestions, fetchVersions, NotFound } from "@/lib/api";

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
  it("a signed-in read is never cached and carries the token", async () => {
    const f = serve({ id: ID });
    await fetchEvent(ID, "tok");
    const r = sent(f);
    expect(new URL(r.url).pathname).toBe(`/api/v1/events/${ID}`);
    expect(r.cache).toBe("no-store");
    expect(r.headers.get("Authorization")).toBe("Bearer tok");
    expect(r.credentials).toBe("include");
    expect(nextOf(r)).toBeUndefined();
  });

  it("an anonymous read keeps the shared 60-second cache and sends no token", async () => {
    const f = serve({ id: ID });
    await fetchEvent(ID);
    const r = sent(f);
    expect(nextOf(r)?.revalidate).toBe(60);
    expect(r.cache).not.toBe("no-store");
    expect(r.headers.get("Authorization")).toBeNull();
    expect(r.credentials).toBe("include");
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
