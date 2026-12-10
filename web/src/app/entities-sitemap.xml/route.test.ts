// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL } from "@/lib/api";
import { SITE_URL } from "@/lib/site";
import { GET } from "./route";

afterEach(() => vi.unstubAllGlobals());

describe("entities-sitemap.xml", () => {
  it("lists the API's indexable entities, asked fresh each time", async () => {
    const f = vi.fn<(input: string | Request) => Promise<Response>>(async () => Response.json({ entities: [{ slug: "a b", last_updated_at: "2026-10-01T00:00:00+00:00" }, { slug: "c", last_updated_at: null }] }));
    vi.stubGlobal("fetch", f);
    const xml = await (await GET()).text();
    const req = f.mock.calls[0][0];
    expect(typeof req === "string" ? req : req.url).toBe(`${API_URL}/api/v1/sitemap/entities`);
    expect((req as Request).cache).toBe("no-store");
    expect(xml).toContain(`<url><loc>${SITE_URL}/entity/a%20b</loc><lastmod>2026-10-01T00:00:00+00:00</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${SITE_URL}/entity/c</loc></url>`);
  });

  it("is a 503 with Retry-After when the API cannot answer, never an empty sitemap", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET();
    expect(res.status).toBe(503);
    expect(res.headers.get("Retry-After")).toBe("300");
  });
});
