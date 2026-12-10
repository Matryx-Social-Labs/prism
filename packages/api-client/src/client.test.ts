import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./index";

const ok = () => new Response(JSON.stringify({ questions: ["q"] }), { headers: { "Content-Type": "application/json" } });

describe("createApiClient", () => {
  it("hands the injected fetch one Request with the URL, query and per-call init keys", async () => {
    const seen = vi.fn(async (_request: Request) => ok());
    const api = createApiClient("https://api.example/", seen);

    const { data } = await api.GET("/api/v1/events/{event_id}/questions", {
      params: { path: { event_id: "a b" }, query: { lens: "cyber" } },
      cache: "no-store",
      headers: { Authorization: "Bearer t" },
    });
    const nextInit = { next: { revalidate: 60 } }; // Next's RequestInit extension: not in the DOM type
    await api.GET("/api/v1/corrections", { ...nextInit });

    const first = seen.mock.calls[0][0];
    expect(first.url).toBe("https://api.example/api/v1/events/a%20b/questions?lens=cyber");
    expect(first.cache).toBe("no-store");
    expect(first.headers.get("Authorization")).toBe("Bearer t");
    expect(data).toEqual({ questions: ["q"] });
    // Next reads `next` off a Request input; openapi-fetch copies unknown init keys onto it.
    expect((seen.mock.calls[1][0] as unknown as { next: { revalidate: number } }).next.revalidate).toBe(60);
  });
});
