import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchQuality } from "@/lib/admin";

afterEach(() => vi.unstubAllGlobals());

describe("fetchQuality", () => {
  it("asks the quality route for the days given, with the founder's session", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ range: {}, figures: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    await fetchQuality({ token: "t", userId: "u", email: "f@example.test" }, 7);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/admin\/quality\?days=7$/);
    expect(init.headers).toMatchObject({ Authorization: "Bearer t" });
  });
});
