import { describe, expect, it } from "vitest";

import type { TrendingStory } from "@/lib/api";
import { spanDays } from "@/lib/arc";

// The list row and the story page must print the same span, so both read the
// API's inclusive day count; the row no longer derives its own from timestamps
// (which floored a same-day story to 0 while the story page said 1).
describe("spanDays", () => {
  it("returns the API's days, not a span worked out from the timestamps", () => {
    const s = { days: 1, first_seen_at: "2026-11-01T00:00:00Z", last_updated_at: "2026-11-09T00:00:00Z" } as TrendingStory;
    expect(spanDays(s)).toBe(1);
  });

  it("keeps an uncounted span null", () => {
    const s = { days: null, first_seen_at: "2026-11-01T00:00:00Z", last_updated_at: "2026-11-09T00:00:00Z" } as TrendingStory;
    expect(spanDays(s)).toBeNull();
  });
});
