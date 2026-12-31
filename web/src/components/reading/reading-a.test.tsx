import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { attentionDays } from "@/components/Attention";
import { StoryArc } from "@/components/reading/StoryArc";

const fetchTrendingStory = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async orig => ({ ...await orig<typeof import("@/lib/api")>(), fetchTrendingStory }));
const recordRead = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("@/lib/readmarks", () => ({ recordRead }));
import type { StoryDevelopment, StoryEdge, TrendingStoryDetail } from "@/lib/api";

const dev = (id: string, day: string, title: string, source_count?: number, is_current = false): StoryDevelopment => ({ id, title, sector: "politics", occurred_at: day, image_url: null, is_current, why: null, source_count: source_count as number }); // source_count undefined stands for an older API payload

describe("Sources per day — uncounted days are never zero", () => {
  it("sums each day's sources, and leaves a day with no count as not counted", () => {
    const days = attentionDays([dev("a", "2026-09-19", "A", 3), dev("b", "2026-09-19", "B", 2), dev("c", "2026-09-21", "C", 4), dev("d", "2026-09-22", "D")]);
    expect(days).toEqual([
      { day: "2026-09-19", n: 5 },
      { day: "2026-09-20", n: null }, // no development that day: not counted, not 0
      { day: "2026-09-21", n: 4 },
      { day: "2026-09-22", n: null }, // a development without a count leaves its day uncounted
    ]);
  });
});

const edge = (over: Partial<StoryEdge> = {}): StoryEdge => ({
  ...dev("z", "2026-09-22", "The latest development", 3), first_published_at: "2026-09-22T08:30:00Z",
  headline_by: "prism", lead_outlet: "The Hindu", reports: 3, outlets: 2, languages: 1, ...over,
});

function story(over: Partial<TrendingStoryDetail> = {}): TrendingStoryDetail {
  return {
    id: "story-1", slug: "s", canonical_slug: "s", label: "Jamui harassment case", photos: [], outlets: [], cast: [], sector: "politics",
    source_count: 4, velocity: 1, status: "active", timeline_cast: [], branches: null, related: [], boundary_status: "provisional",
    developments: [dev("b", "2026-09-22", "Newest on the page", 1), dev("a", "2026-09-19", "Older on the page", 3, true)],
    next_before: null, counts: { days: 4, developments: 2, outlets: 4, languages: 1 }, facets: [], latest: null, first: null, indexable: false,
    ...over,
  };
}

// The page holds 2 rows of a 5,690-development story: every figure comes from counts.
const paged = (over: Partial<TrendingStoryDetail> = {}) => story({
  boundary_status: "verified", next_before: "c1",
  counts: { days: 120, developments: 5690, outlets: 41, languages: 6 },
  latest: edge(), first: edge({ id: "f1", title: "Where it began" }),
  ...over,
});

function complete() {
  const latest = edge({ id: crypto.randomUUID() });
  const first = edge({ id: crypto.randomUUID(), title: "First", first_published_at: "2026-09-18T12:00:00Z" });
  return paged({ id: crypto.randomUUID(), developments: [latest, first], latest, first,
    next_before: null, counts: { days: 5, developments: 2, outlets: 4, languages: 1 } });
}

beforeEach(() => {
  fetchTrendingStory.mockReset().mockResolvedValue(null);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-23T12:00:00Z")); // a day after the latest development
});
afterEach(() => vi.useRealTimers());

describe("The story arc — a provisional grouping", () => {
  it("marks the story read by its id", () => {
    render(<StoryArc s={story()} />);
    expect(recordRead).toHaveBeenCalledWith("story-1");
  });

  it("says it is provisional, implies no order, and marks no development as here", () => {
    render(<StoryArc s={story()} />);
    expect(screen.getAllByText("Provisional grouping").length).toBeGreaterThan(0);
    expect(screen.getByText("These reports may belong together. Prism has not confirmed an order of events.")).toBeInTheDocument();
    expect(screen.getAllByText(/may belong together/)).toHaveLength(1);
    expect(screen.queryByText(/You are here/i)).toBeNull();
    expect(screen.queryByText("How it unfolded")).toBeNull();
  });

  // Founder decision (27 Sep): related coverage counts reports, never "developments".
  it("counts its members as stories, not developments", () => {
    const { container } = render(<StoryArc s={paged({ boundary_status: "provisional" })} />);
    expect(screen.getByRole("link", { name: "5,690 stories" })).toHaveAttribute("href", "#developments");
    expect(container.textContent).not.toMatch(/\d+ developments?\b/);
  });
});

describe("Where it stands — the whole story's counts", () => {
  it("prints counts, not the rows on the page, each figure a way in", () => {
    render(<StoryArc s={paged()} />);
    expect(screen.getByRole("list", { name: "Where it stands" })).toHaveAttribute("role", "list"); // list-style: none drops it in VoiceOver
    expect(screen.getByRole("link", { name: "5,690 developments" })).toHaveAttribute("href", "#developments");
    expect(screen.getByRole("link", { name: "120 days running" })).toHaveAttribute("href", "/story/f1");
    expect(screen.getByRole("button", { name: "41 outlets" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.getByRole("button", { name: "6 languages" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(document.getElementById("developments")).toHaveTextContent("Related records");
  });

  it("uses the singular for one, and says one source so far", () => {
    render(<StoryArc s={paged({ counts: { days: 1, developments: 1, outlets: 1, languages: 1 }, latest: edge({ outlets: 1, languages: 1 }) })} />);
    expect(screen.getByRole("link", { name: "1 day running" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "1 development" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 outlet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 language" })).toBeInTheDocument();
    expect(screen.getAllByText("One source so far")).toHaveLength(1); // the header says it; Latest does not repeat it
  });

  it("prints a dash, never 0, for a figure not counted, and does not link it", () => {
    render(<StoryArc s={paged({ counts: { days: null, developments: 5690, outlets: 41, languages: 0 } })} />);
    expect(screen.queryByRole("link", { name: /days running/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /languages/ })).toBeNull();
    expect(screen.getByText("days running")).toBeInTheDocument();
    expect(screen.getAllByText("Not counted yet")).toHaveLength(2);
    expect(screen.getAllByText("Not counted yet")[0].closest(".p-count")).toBeNull(); // words, not the mono count voice
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("says nothing about verification on a verified story", () => {
    render(<StoryArc s={paged()} />);
    expect(screen.queryByText(/^Verified/)).toBeNull();
    expect(screen.queryByText(/Each development was checked/)).toBeNull();
    expect(screen.queryByText("Provisional grouping")).toBeNull();
  });

  it("shares the story by its counts, from one button on the page", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    try {
      render(<StoryArc s={paged()} />);
      const buttons = screen.getAllByRole("button", { name: "Share this story" });
      expect(buttons).toHaveLength(1);
      fireEvent.click(buttons[0]);
      await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ text: "Jamui harassment case — 5,690 developments, 41 outlets, 6 languages." })));
    } finally {
      delete (navigator as { share?: unknown }).share;
    }
  });
});

describe("Latest — where the story is now, above its developments", () => {
  it("links the supplied headline before the list without claiming a chronology for a partial page", () => {
    render(<StoryArc s={paged()} />);
    const latest = screen.getByRole("link", { name: "The latest development" });
    expect(latest).toHaveAttribute("href", "/story/z");
    const list = screen.getByRole("heading", { name: /Related records/ });
    expect(latest.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { name: "From the reporting" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Latest" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Dates in IST" })).toBeNull();
    expect(screen.queryByText(/Nothing new/)).toBeNull();
    expect(screen.getByText("2 outlets · 1 language")).toBeInTheDocument();
  });

  it("says whose headline it is", () => {
    const { unmount } = render(<StoryArc s={paged()} />);
    expect(screen.getByText("Prism's headline, from 3 reports")).toBeInTheDocument();
    unmount();
    render(<StoryArc s={paged({ latest: edge({ headline_by: null, lead_outlet: "Dainik Bhaskar", headline_lang: "hi" }) })} />);
    expect(screen.getByText("Dainik Bhaskar's headline in Hindi")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "The latest development" })).toHaveAttribute("lang", "hi");
  });

  it("never says a headline came from 0 reports", () => {
    render(<StoryArc s={paged({ latest: edge({ reports: 0 }) })} />);
    expect(screen.getByText("Prism's headline")).toBeInTheDocument();
    expect(screen.queryByText(/from 0/)).toBeNull();
  });

  it("marks the headline's language from its script when the API does not say it", () => {
    render(<StoryArc s={paged({ latest: edge({ title: "बिहार में मतदान", headline_lang: null }) })} />);
    expect(screen.getByRole("link", { name: "बिहार में मतदान" })).toHaveAttribute("lang", "hi");
    expect(screen.queryByText(/ in Hindi/)).toBeNull();
  });

  it("says one source so far for a latest development from one outlet", () => {
    render(<StoryArc s={paged({ latest: edge({ outlets: 1, languages: 1 }) })} />);
    expect(screen.getByText("One source so far").closest(".p-count")).toBeNull(); // words, not the mono count voice
    expect(screen.queryByText(/1 outlet ·/)).toBeNull();
  });

  it("says a story has gone quiet when its latest development is a week old or more", async () => {
    vi.setSystemTime(new Date("2026-10-02T12:00:00Z"));
    const s = complete();
    fetchTrendingStory.mockResolvedValue(s);
    render(<StoryArc s={s} />);
    expect(await screen.findByText("Nothing new in 10 days.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Last development" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Latest" })).toBeNull();
  });
});

describe("The developments list", () => {
  it("starts over when a revalidated page brings a new latest row", () => {
    const { rerender } = render(<StoryArc s={paged()} />);
    rerender(<StoryArc s={paged({ developments: [dev("n", "2026-09-23", "Brand new row", 1), dev("b", "2026-09-22", "Newest on the page", 1)] })} />);
    expect(screen.getByRole("link", { name: "Brand new row" })).toHaveAttribute("href", "/story/n");
  });
});

describe("The rail", () => {
  it("does not infer daily reports from the publisher count, even on a complete story", async () => {
    const s = complete();
    s.outlets = [{ outlet: { slug: "a", publisher: "a", name: "A", code: "A", origin: "national", language: "en" }, reports: 7 }];
    fetchTrendingStory.mockResolvedValue(s);
    render(<StoryArc s={s} />);
    expect(await screen.findByRole("group", { name: "Dates in IST" })).toBeVisible();
    expect(screen.getByText("7 reports")).toBeInTheDocument();
    expect(screen.queryByText(/reports per day/i)).toBeNull();
  });

  it("counts who reported it from the story's counts", () => {
    const outlet = (slug: string) => ({ outlet: { slug, publisher: slug, name: slug, code: "X", origin: "national", language: "en" }, reports: 1 });
    render(<StoryArc s={paged({ outlets: [outlet("a"), outlet("b")] })} />);
    expect(screen.getByRole("heading", { name: "Who reported it · 41" })).toBeInTheDocument();
  });

  it("counts coverage from the story's counts when a masthead has two language editions", () => {
    const edition = (slug: string, name: string, language: string) => ({ outlet: { slug, publisher: "the-hindu", name, code: "TH", origin: "national", language }, reports: 2 });
    render(<StoryArc s={paged({ outlets: [edition("th", "The Hindu", "en"), edition("tht", "Hindu Tamil Thisai", "ta")], counts: { days: 120, developments: 5690, outlets: 1, languages: 2 } })} />);
    expect(within(screen.getByRole("region", { name: "Coverage" })).getByText("1 outlet · 2 languages")).toBeInTheDocument();
  });

  it("lists a masthead once, its language editions' reports summed, most reports first", () => {
    const edition = (slug: string, publisher: string, name: string, language: string, reports: number) => ({ outlet: { slug, publisher, name, code: "X", origin: "national", language }, reports });
    render(<StoryArc s={paged({
      outlets: [edition("ie", "express", "The Indian Express", "en", 5), edition("th", "the-hindu", "The Hindu", "en", 4), edition("tht", "the-hindu", "Hindu Tamil Thisai", "ta", 3)],
      counts: { days: 120, developments: 5690, outlets: 2, languages: 2 },
    })} />);
    const rows = within(screen.getByRole("region", { name: "Who reported it · 2" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["XThe Hindu7 reports", "XThe Indian Express5 reports"]);
  });
});

it("keeps the public links but withholds dates and the chart if the cached owner is stale", async () => {
  const s = complete();
  fetchTrendingStory.mockResolvedValue({ ...s, id: crypto.randomUUID() });
  render(<StoryArc s={s} />);
  await waitFor(() => expect(screen.queryByText(/Checking developments/)).toBeNull());
  expect(screen.getByText("First").closest("a")).toHaveAttribute("href", "/story/" + s.first!.id);
  expect(screen.queryByRole("heading", { name: "Latest" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Reports per day" })).toBeNull();
  expect(screen.queryByRole("group", { name: "Dates in IST" })).toBeNull();
});

describe("one direct history entry across verification states", () => {
  afterEach(() => {
    history.replaceState(null, "", "/");
  });

  it("keeps the pane intent through repeated failures when the neutral first page lacks the clicked row", async () => {
    const s = complete();
    const firstPage = { ...s, developments: [s.latest!], next_before: "more" };
    fetchTrendingStory.mockResolvedValueOnce(s).mockRejectedValueOnce(new Error("503"))
      .mockRejectedValueOnce(new Error("503")).mockResolvedValueOnce(s);
    history.replaceState({}, "", "/trending/s");
    const view = render(<main><StoryArc s={firstPage} /></main>);
    await screen.findByRole("radiogroup");
    fireEvent.click(screen.getByRole("radio", { name: "Oldest first" }));
    fireEvent.click(screen.getByRole("button", { name: "Reporting · First" }));
    const a = within(document.getElementById("developments")!).getByRole("link", { name: "First" });
    a.addEventListener("click", event => event.preventDefault());
    fireEvent.click(a);
    const entry = history.state;
    view.unmount();
    history.replaceState(entry, "", "/trending/s");
    window.dispatchEvent(new PopStateEvent("popstate"));
    render(<main><StoryArc s={firstPage} /></main>);
    for (let i = 0; i < 2; i++) {
      const retry = await screen.findByRole("button", { name: "Try again" });
      expect(screen.queryByRole("link", { name: "First" })).toBeNull();
      expect(document.querySelector("[data-restored-row]")).toBeNull();
      fireEvent.pointerDown(retry);
      fireEvent.click(retry);
    }
    expect(await screen.findByRole("radio", { name: "Oldest first" })).toBeChecked();
    expect(screen.getByRole("link", { name: "First" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Reporting · First" })).toHaveAttribute("aria-expanded", "true");
  });

  it.each([true, false])("returns to the same record when the verified pane is available on Back: %s", async verified => {
    const s = complete();
    // On entry the public links work immediately, even while the walk is pending.
    if (verified) fetchTrendingStory.mockReturnValueOnce(new Promise(() => {}));
    else fetchTrendingStory.mockResolvedValueOnce(s);
    history.replaceState({}, "", "/trending/s");
    const view = render(<main><StoryArc s={s} /></main>);
    if (!verified) await screen.findByRole("radiogroup");
    const a = within(document.getElementById("developments")!).getByRole("link", { name: "First" });
    // Let capture run but keep jsdom on the same document.
    a.addEventListener("click", event => event.preventDefault());
    fireEvent.click(a);
    const entry = history.state;
    expect(entry.prismPlace.href).toBe("/story/" + s.first!.id);
    view.unmount();
    history.replaceState(entry, "", "/trending/s");
    window.dispatchEvent(new PopStateEvent("popstate"));
    fetchTrendingStory.mockResolvedValueOnce(verified ? s : null);
    render(<main><StoryArc s={s} /></main>);
    if (verified) await screen.findByRole("radiogroup");
    else await screen.findByText(/Showing records without/);
    await waitFor(() => expect(within(document.getElementById("developments")!).getByRole("link", { name: "First" })).toHaveFocus());
  });
});
