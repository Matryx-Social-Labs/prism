// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { ImageResponse } from "takumi-js/response";

import { cardImage, siteCard } from "@/lib/cards";

// One real render, so CI's Linux proves Takumi's native addon loads: the brand
// card with no network, so no fonts (Takumi falls back to its built-in face).
afterEach(() => vi.unstubAllGlobals());

it("renders the brand card with Takumi to a 1200 × 630 PNG", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no network"); }));
  const res = await cardImage(siteCard("og"), "og");
  expect(res).toBeInstanceOf(ImageResponse);
  const png = Buffer.from(await res.arrayBuffer());
  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  // IHDR is the first chunk: its width and height follow the chunk's length and type.
  expect(png.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
}, 30_000);
