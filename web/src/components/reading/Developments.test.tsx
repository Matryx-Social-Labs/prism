import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { StoryDevelopment, StoryDevelopmentsPage } from "@/lib/api";

const fetchStoryDevelopments = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), fetchStoryDevelopments }));

import { Developments } from "@/components/reading/Developments";

const dev = (id: string, title: string): StoryDevelopment => ({ id, title, sector: "politics", occurred_at: "2026-09-22", image_url: null, is_current: false, why: null, source_count: 1 });
const page = (developments: StoryDevelopment[], next_before: string | null): StoryDevelopmentsPage => ({ developments, next_before });
const titles = () => within(screen.getByRole("list")).getAllByRole("link").map((a) => a.textContent);
const facets = [{ facet: "event", n: 3 }, { facet: "response", n: 2 }];

function setup(nextBefore: string | null = "c1") {
  render(<Developments slug="s" developments={[dev("a", "A"), dev("b", "B")]} nextBefore={nextBefore} facets={facets} total={5} />);
}

beforeEach(() => fetchStoryDevelopments.mockReset());

describe("More records", () => {
  it("fetches the next page by its cursor and appends it after the rows shown, without duplicates", async () => {
    fetchStoryDevelopments.mockResolvedValue(page([dev("b", "B"), dev("c", "C")], null));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "More records" })));
    expect(fetchStoryDevelopments).toHaveBeenCalledWith("s", { before: "c1" });
    expect(titles()).toEqual(["A", "B", "C"]);
    expect(screen.queryByRole("button", { name: "More records" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 5");
    expect(screen.getByRole("link", { name: "C" })).toHaveFocus(); // the reader goes on from the first new row
  });

  it("announces loading in the status line", async () => {
    fetchStoryDevelopments.mockReturnValue(new Promise(() => {}));
    setup();
    const button = screen.getByRole("button", { name: "More records" });
    await act(async () => fireEvent.click(button));
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(button).not.toHaveAttribute("aria-busy");
  });

  it("takes the new cursor for the page after", async () => {
    fetchStoryDevelopments.mockResolvedValueOnce(page([dev("c", "C")], "c2")).mockResolvedValueOnce(page([dev("d", "D")], null));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "More records" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "More records" })));
    expect(fetchStoryDevelopments).toHaveBeenLastCalledWith("s", { before: "c2" });
    expect(titles()).toEqual(["A", "B", "C", "D"]);
  });

  it("is absent when there is no older page", () => {
    setup(null);
    expect(screen.queryByRole("button", { name: "More records" })).toBeNull();
  });

  it("says so when the page fails, keeps the rows, and tries again", async () => {
    fetchStoryDevelopments.mockRejectedValueOnce(new Error("503"));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "More records" })));
    expect(screen.getByRole("status")).toHaveTextContent("More records could not load.");
    expect(screen.getByText("More records could not load.").closest(".p-count")).toBeNull(); // a sentence, not the mono count voice
    expect(titles()).toEqual(["A", "B"]);
    fetchStoryDevelopments.mockResolvedValueOnce(page([dev("c", "C")], null));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    expect(fetchStoryDevelopments).toHaveBeenLastCalledWith("s", { before: "c1" });
    expect(titles()).toEqual(["A", "B", "C"]);
  });
});

describe("Facet chips", () => {
  it("count the whole story from facets, not the rows on the page", () => {
    setup();
    expect(screen.getByRole("button", { name: "All 5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "What happened 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Response 2" })).toBeInTheDocument();
  });

  it("refetch the chosen kind and replace the rows", async () => {
    fetchStoryDevelopments.mockResolvedValue(page([dev("r", "R")], "r1"));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Response 2" })));
    expect(fetchStoryDevelopments).toHaveBeenCalledWith("s", { facet: "response" });
    expect(titles()).toEqual(["R"]);
    expect(screen.getByRole("button", { name: "Response 2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 2");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "More records" })));
    expect(fetchStoryDevelopments).toHaveBeenLastCalledWith("s", { before: "r1", facet: "response" });
  });

  it("say when a kind fails to load, and All restores the first page with no count", async () => {
    fetchStoryDevelopments.mockRejectedValueOnce(new Error("503")).mockResolvedValueOnce(page([dev("r", "R")], null));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Response 2" })));
    expect(screen.getByRole("status")).toHaveTextContent("These records could not load.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 2");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "All 5" })));
    expect(titles()).toEqual(["A", "B"]);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 5");
  });

  it("ignore a page that arrives after the reader chose again", async () => {
    let resolve: (v: StoryDevelopmentsPage) => void = () => {};
    fetchStoryDevelopments.mockReturnValue(new Promise((r) => { resolve = r; }));
    setup();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Response 2" })));
    expect(screen.getByRole("list").closest("[aria-busy]")).toHaveAttribute("aria-busy", "true");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "All 5" })));
    await act(async () => resolve(page([dev("r", "R")], null)));
    expect(titles()).toEqual(["A", "B"]);
    expect(screen.getByRole("button", { name: "All 5" })).toHaveAttribute("aria-pressed", "true");
  });
});

it("returns to one deep page without replaying every preceding cursor", async () => {
  const key = "trending:s:direct";
  const href = "/story/c";
  const original = history.state;
  history.replaceState({
    prismPlace: { key, href, y: 0 },
    prismReportPage: { key, href, before: "c20", facet: null },
  }, "");
  window.dispatchEvent(new PopStateEvent("popstate"));
  fetchStoryDevelopments.mockResolvedValue(page([dev("c", "C")], "c21"));
  const { unmount } = render(
    <Developments slug="s" pending={{ current: true }} developments={[dev("a", "A")]}
      nextBefore="c1" facets={[]} total={1200} />,
  );
  try {
    expect(await screen.findByRole("link", { name: "C" })).toHaveAttribute("href", href);
    expect(fetchStoryDevelopments).toHaveBeenCalledTimes(1);
    expect(fetchStoryDevelopments).toHaveBeenCalledWith("s", expect.objectContaining({ before: "c20" }));
    expect(screen.queryByRole("group", { name: "Dates in IST" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to first page" }));
    expect(titles()).toEqual(["A"]);
  } finally {
    unmount();
    history.replaceState(original, "");
  }
});
