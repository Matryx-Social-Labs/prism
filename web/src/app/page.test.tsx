import { describe, expect, it, vi } from "vitest";

// The returning reader's redirect lives in middleware.ts (middleware.test.ts);
// the page itself must stay free of per-request reads, or Next renders it on
// every hit instead of prerendering it.
const cookies = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies }));
vi.mock("@/components/Landing", () => ({ Landing: () => <main>the landing</main> }));

import Page from "@/app/page";

describe("/ — the landing", () => {
  it("renders the landing and reads no cookie", () => {
    const tree = Page();
    expect(tree).toBeTruthy();
    expect(cookies).not.toHaveBeenCalled();
  });
});
