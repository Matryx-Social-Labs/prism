import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { StoryDevelopment, TrendingStoryDetail } from "@/lib/api";

const fetchTrendingStory = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), fetchTrendingStory }));

import { Developments } from "@/components/reading/Developments";

const dev = (id: string, title: string): StoryDevelopment => ({ id, title, sector: "politics", occurred_at: "2026-09-22", image_url: null, is_current: false, why: null });
const page = (developments: StoryDevelopment[], next_before: string | null) => ({ developments, next_before }) as TrendingStoryDetail;
const titles = () => within(screen.getByRole("list")).getAllByRole("link").map((a) => a.textContent);
const facets = [{ facet: "event", n: 3 }, { facet: "response", n: 2 }];

function setup(nextBefore: string | null = "c1") {
  render(<Developments slug="s" developments={[dev("a", "A"), dev("b", "B")]} nextBefore={nextBefore} facets={facets} total={5} cast={[]} mode="timeline" />);
}

beforeEach(() => fetchTrendingStory.mockReset());

describe("Older developments", () => {
  it("fetches the next page by its cursor and appends it after the rows shown, without duplicates", async () => {
    fetchTrendingStory.mockResolvedValue(page([dev("b", "B"), dev("c", "C")], null));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Older developments" })));
    expect(fetchTrendingStory).toHaveBeenCalledWith("s", { before: "c1" });
    expect(titles()).toEqual(["A", "B", "C"]);
    expect(screen.queryByRole("button", { name: "Older developments" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 5");
  });

  it("takes the new cursor for the page after", async () => {
    fetchTrendingStory.mockResolvedValueOnce(page([dev("c", "C")], "c2")).mockResolvedValueOnce(page([dev("d", "D")], null));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Older developments" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Older developments" })));
    expect(fetchTrendingStory).toHaveBeenLastCalledWith("s", { before: "c2" });
    expect(titles()).toEqual(["A", "B", "C", "D"]);
  });

  it("is absent when there is no older page", () => {
    setup(null);
    expect(screen.queryByRole("button", { name: "Older developments" })).toBeNull();
  });

  it("says so when the page fails, keeps the rows, and tries again", async () => {
    fetchTrendingStory.mockRejectedValueOnce(new Error("503"));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Older developments" })));
    expect(screen.getByText("Older developments could not load.")).toBeInTheDocument();
    expect(titles()).toEqual(["A", "B"]);
    fetchTrendingStory.mockResolvedValueOnce(page([dev("c", "C")], null));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    expect(fetchTrendingStory).toHaveBeenLastCalledWith("s", { before: "c1" });
    expect(titles()).toEqual(["A", "B", "C"]);
  });
});

describe("Facet chips", () => {
  it("count the whole story from facets, not the rows on the page", () => {
    setup();
    expect(screen.getByRole("button", { name: "All 5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "The event 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Response 2" })).toBeInTheDocument();
  });

  it("refetch the chosen kind and replace the rows", async () => {
    fetchTrendingStory.mockResolvedValue(page([dev("r", "R")], "r1"));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Response 2" })));
    expect(fetchTrendingStory).toHaveBeenCalledWith("s", { facet: "response" });
    expect(titles()).toEqual(["R"]);
    expect(screen.getByRole("button", { name: "Response 2" })).toHaveAttribute("aria-pressed", "true");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Older developments" })));
    expect(fetchTrendingStory).toHaveBeenLastCalledWith("s", { before: "r1", facet: "response" });
  });

  it("ignore a page that arrives after the reader chose again", async () => {
    let resolve: (v: TrendingStoryDetail) => void = () => {};
    fetchTrendingStory.mockReturnValue(new Promise((r) => { resolve = r; }));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Response 2" })));
    expect(screen.getByRole("list").closest("[aria-busy]")).toHaveAttribute("aria-busy", "true");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "All 5" })));
    await act(async () => resolve(page([dev("r", "R")], null)));
    expect(titles()).toEqual(["A", "B"]);
    expect(screen.getByRole("button", { name: "All 5" })).toHaveAttribute("aria-pressed", "true");
  });
});
