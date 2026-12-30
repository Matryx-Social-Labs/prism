// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { ImageResponse } from "takumi-js/response";

import { ImageResponse as Satori } from "next/og";
import { StoryCard, tally } from "@/lib/ogCard";
import { cardImage, siteCard } from "@/lib/cards";

// Real renders, so CI's Linux proves Takumi's native addon loads: the brand
// card with no network, so no fonts (Takumi falls back to its built-in face).
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["og", 1200, 630],
  ["portrait", 1080, 1350],
  ["story", 1080, 1920],
] as const)("renders a native-size %s PNG without publisher images", async (format, width, height) => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no network"); }));
  const res = await cardImage(siteCard(format), format);
  expect(res).toBeInstanceOf(ImageResponse);
  expect(res.headers.get("cache-control")).toBe("no-store");
  for (const [url] of vi.mocked(fetch).mock.calls) expect(new URL(String(url)).hostname).toBe("fonts.googleapis.com");
  const png = Buffer.from(await res.arrayBuffer());
  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  // IHDR is the first chunk: its width and height follow the chunk's length and type.
  expect(png.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
}, 30_000);

it("renders a labelled story with the next/og fallback", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no network"); }));
  const res = new Satori(
    <StoryCard path="/story/id" headline="Headline" story="Story" tally={tally([])} count="" />,
    { width: 1200, height: 630 },
  );
  expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
});
