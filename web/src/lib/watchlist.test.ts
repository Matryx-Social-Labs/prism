import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics", () => ({ track: () => {} }));

import { API_URL } from "@/lib/api";
import { follow, getWatchlist, unfollow, watchlistEvents } from "@/lib/watchlist";

// T-032 phase 5: the watchlist goes through the typed client, which hands fetch one Request.
const S = { userId: "u1", email: "a@b.c", token: "tok" };
const ITEMS = [{ id: "w1", kind: "ticker", value: "AAPL" }];

const serve = (body: unknown, status = 200) => {
  const f = vi.fn<(input: Request) => Promise<Response>>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", f);
  return f;
};
const sent = (f: ReturnType<typeof serve>) => f.mock.calls[0][0];

afterEach(() => vi.unstubAllGlobals());

describe("watchlist", () => {
  it("reads the list with Content-Type json, the old token and credentials", async () => {
    const f = serve({ items: ITEMS });
    await expect(getWatchlist(S)).resolves.toEqual(ITEMS);
    const r = sent(f);
    expect(r.url).toBe(`${API_URL}/api/v1/watchlist`);
    expect(r.method).toBe("GET");
    expect(r.credentials).toBe("include");
    expect(r.headers.get("Content-Type")).toBe("application/json");
    expect(r.headers.get("Authorization")).toBe("Bearer tok");
  });

  it("sends no Authorization on the cookie alone", async () => {
    const f = serve({ items: [] });
    await getWatchlist({ userId: "u1", email: "a@b.c" });
    expect(sent(f).headers.get("Authorization")).toBeNull();
  });

  it("follow posts kind and value", async () => {
    const f = serve({ items: ITEMS });
    await expect(follow(S, "ticker", "AAPL")).resolves.toEqual(ITEMS);
    const r = sent(f);
    expect(r.url).toBe(`${API_URL}/api/v1/watchlist`);
    expect(r.method).toBe("POST");
    expect(r.credentials).toBe("include");
    expect(r.headers.get("Content-Type")).toBe("application/json");
    expect(await r.clone().text()).toBe('{"kind":"ticker","value":"AAPL"}');
  });

  it("unfollow puts kind then value on the query, each URI-encoded", async () => {
    const f = serve({ items: [] });
    await expect(unfollow(S, "ticker", "A B&C/é")).resolves.toEqual([]);
    const r = sent(f);
    expect(r.url).toBe(`${API_URL}/api/v1/watchlist?kind=ticker&value=A%20B%26C%2F%C3%A9`);
    expect(r.method).toBe("DELETE");
    expect(r.headers.get("Content-Type")).toBe("application/json");
    expect(r.headers.get("Authorization")).toBe("Bearer tok");
  });

  it("reads the followed events", async () => {
    const events = [
      { id: "e1", title: "t", summary: null, sector: null, tickers: ["AAPL"], catalyst: null, last_updated_at: "2026-12-01T00:00:00Z" },
    ];
    const f = serve({ items: events });
    await expect(watchlistEvents(S)).resolves.toEqual(events);
    expect(sent(f).url).toBe(`${API_URL}/api/v1/watchlist/events`);
  });

  it("throws the status on a failure", async () => {
    serve({ detail: "boom" }, 500);
    await expect(getWatchlist(S)).rejects.toThrow(/^watchlist 500$/);
    serve({ detail: "no" }, 401);
    await expect(unfollow(S, "ticker", "A")).rejects.toThrow(/^watchlist 401$/);
  });
});
