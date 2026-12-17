import { describe, expect, it, vi } from "vitest";

// The returning reader's redirect lives in next.config.ts (next.config.test.ts).
// That the page reads nothing per request is pinned by the build, not here:
// scripts/check-cache-windows.mjs (`"/": 60`) fails it if `/` stops prerendering.
vi.mock("@/components/Landing", () => ({ Landing: () => <main>the landing</main> }));

import Page from "@/app/page";

describe("/ — the landing", () => {
  it("renders the landing", () => {
    expect(Page()).toEqual(<main>the landing</main>);
  });
});
