import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { EventDetail, FeedItem } from "@/lib/api";

// /about prints one live record's Reader brief twice (step 05 and the lens demo in
// step 06) on the page that promises "Prism rates neither an outlet's politics nor
// a report's tone". A brief that rates tone must not print there (T-008 screenshot check).
const fetchFeed = vi.hoisted(() => vi.fn());
const fetchEvent = vi.hoisted(() => vi.fn());
const fetchQuestions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchFeed, fetchEvent, fetchQuestions };
});
vi.mock("@/lib/lenses", () => ({
  useLenses: () => [
    { slug: "reader", name: "General reader", short: "Reader", plain: "what happened", tagline: "", color: "var(--ink)", bg: "var(--sunken)" },
    { slug: "markets", name: "Finance / Trader", short: "Markets", plain: "what this moves in the market, and why", tagline: "", color: "var(--lens-markets)", bg: "var(--lens-markets-soft)" },
  ],
}));

import { revalidate } from "@/app/about/page";
import { HOUR, HowItWorks } from "@/components/HowItWorks";

const outlet = (p: string) => ({ slug: p, publisher: p, name: p, code: p.toUpperCase(), origin: "national", language: "en", domain: null });
const row = { id: "ex", title: "The council widens the road", sector: "politics", source_count: 3, last_updated_at: "2026-09-24T00:00:00Z", regions: [], outlets: [outlet("th"), outlet("ht"), outlet("mint")] } as unknown as FeedItem;
const src = (id: string, name: string) => ({
  article_id: id, source_name: name, source_slug: name, url: `https://example.com/${id}`, title: `Report ${id}`, published_at: `2026-09-24T0${id.slice(-1)}:00:00Z`,
  funding: null, code: name.slice(0, 2).toUpperCase(), origin: "national", language: "en", publisher: name, domain: null, image_url: null,
});
const record = (brief: string, watch: string[]): EventDetail =>
  ({
    id: "ex", title: "The council widens the road", summary: null, sector: "politics", subsector: null, image_url: null, regions: [], occurred_at: null,
    last_updated_at: "2026-09-24T00:00:00Z", coverage: null, entities: [], projection: null, perspectives: [], impacts: [], claims: [],
    sources: [src("a1", "The Hindu"), src("a2", "Mint"), src("a3", "Reuters")],
    lens_briefs: { reader: brief }, lens_points: { reader: watch }, available_lenses: ["reader", "markets"],
  }) as unknown as EventDetail;

beforeEach(() => {
  fetchFeed.mockReset().mockResolvedValue([row]);
  fetchQuestions.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.unstubAllEnvs());

describe("HowItWorks — the example's brief", () => {
  it("prints no brief and no lens demo when the brief rates tone, and keeps the rest of the page", async () => {
    fetchEvent.mockReset().mockResolvedValue(record("Coverage was uniformly positive and neutral in tone. The council met.", ["Whether the plan is notified"]));
    render(await HowItWorks());
    expect(screen.queryByText(/neutral in tone/)).toBeNull();
    expect(screen.queryByText(/Whether the plan is notified/)).toBeNull();
    expect(screen.queryByRole("tablist", { name: "Reading" })).toBeNull();
    expect(screen.getAllByText("The council widens the road").length).toBeGreaterThan(0);
    expect(screen.getByText(/Prism rates neither an outlet’s politics nor a report’s tone/)).toBeInTheDocument();
  });

  it("prints no brief when only a watch point rates tone", async () => {
    fetchEvent.mockReset().mockResolvedValue(record("The council voted to widen the road.", ["Whether the tone of coverage shifts"]));
    render(await HowItWorks());
    expect(screen.queryByText(/tone of coverage/)).toBeNull();
    expect(screen.queryByText("The council voted to widen the road.")).toBeNull();
  });

  it("prints a clean brief and its lens demo", async () => {
    fetchEvent.mockReset().mockResolvedValue(record("The council voted to widen the road.", ["Whether the plan is notified"]));
    render(await HowItWorks());
    expect(screen.getAllByText("The council voted to widen the road.").length).toBeGreaterThan(0);
    expect(screen.getByRole("tablist", { name: "Reading" })).toBeInTheDocument();
  });

  // The tone filter ran only after the example was chosen, so /about printed
  // "not available" while an equal candidate had a usable brief.
  it("picks the candidate whose brief does not rate tone, and prints its brief", async () => {
    const toned = { ...record("Coverage was neutral in tone.", []), id: "toned", title: "Toned record" } as EventDetail;
    const clean = { ...record("The council voted to widen the road.", []), id: "clean", title: "Clean record" } as EventDetail;
    fetchFeed.mockReset().mockResolvedValue([{ ...row, id: "toned" }, { ...row, id: "clean" }]);
    fetchEvent.mockReset().mockImplementation(async (id: string) => (id === "toned" ? toned : clean));
    render(await HowItWorks());
    expect(screen.getAllByText("The council voted to widen the road.").length).toBeGreaterThan(0);
    expect(screen.queryByText(/neutral in tone/)).toBeNull();
  });
});

// Next re-renders /about at its shortest fetch clock, and `next build` has no API, so
// check-cache-windows sees only the feed's: the record and question fetches are held here (T-092).
describe("HowItWorks — every fetch on /about's hour", () => {
  it("asks the feed, the records and the questions for an hour's cache", async () => {
    fetchEvent.mockReset().mockResolvedValue(record("The council voted to widen the road.", []));
    render(await HowItWorks());
    expect(fetchFeed).toHaveBeenCalledWith(expect.anything(), 3600);
    expect(fetchEvent).toHaveBeenCalledWith("ex", 3600);
    expect(fetchQuestions).toHaveBeenCalledWith("ex", undefined, null, 3600);
  });
});

// At 3600 s a refresh that cached "no example" would print it for an hour (T-092 review).
describe("HowItWorks — a failed feed", () => {
  it("fails a refresh whose feed failed, so the cache keeps the last good /about", async () => {
    fetchFeed.mockReset().mockRejectedValue(new Error("feed failed: 503"));
    await expect(HowItWorks()).rejects.toThrow("503");
  });

  it("prints the fallback when a build has no API", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    fetchFeed.mockReset().mockRejectedValue(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }));
    render(await HowItWorks());
    expect(screen.getByText("A live row is not available in the current window.")).toBeInTheDocument();
  });

  it("fails a refresh whose every record failed, so the cache keeps the last good /about", async () => {
    fetchEvent.mockReset().mockRejectedValue(new Error("event failed: 503"));
    await expect(HowItWorks()).rejects.toThrow("no record");
  });

  it("prints the fallback when every record fails during a build", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    fetchEvent.mockReset().mockRejectedValue(new Error("event failed: 503"));
    render(await HowItWorks());
    expect(screen.getByText("A live row is not available in the current window.")).toBeInTheDocument();
  });

  it("prints the fallback for an empty feed", async () => {
    fetchFeed.mockReset().mockResolvedValue([]);
    render(await HowItWorks());
    expect(screen.getByText("A live row is not available in the current window.")).toBeInTheDocument();
  });

  it("keeps the page's literal clock equal to the hour its fetches use", () => {
    expect(revalidate).toBe(HOUR);
  });
});
