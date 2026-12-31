import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { StoriesPage as TrendingPage } from "@/components/StoriesPage";
import { noteOpened } from "./reading/TimelinePane";
import type { TrendingStory } from "@/lib/api";

const fetchTrending = vi.hoisted(() => vi.fn());
const fetchRegions = vi.hoisted(() => vi.fn());
const loadProfile = vi.hoisted(() => vi.fn());
const fetchTrendingStory = vi.hoisted(() => vi.fn());
const fetchStoryDevelopments = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ fetchTrending, fetchRegions, fetchTrendingStory, fetchStoryDevelopments }));
vi.mock("@/lib/profile", () => ({ loadProfile }));
// @/lib/scope is deliberately NOT mocked: the persisted value is the point.

const DAY = 86_400_000;
const now = Date.now();
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

function story(over: Partial<TrendingStory> = {}): TrendingStory {
  return {
    slug: "kerala-power", label: "CPI(M) · Pinarayi Vijayan", cast: ["CPI(M)", "Pinarayi Vijayan"],
    source_count: 4, velocity: 3, developments: 5, sector: "politics",
    hero_title: "Kerala power crisis deepens", hero_image: null, route: null, photos: [],
    hero_event_id: "ev-1", first_seen_at: iso(6 * DAY), last_updated_at: iso(2 * 3_600_000), days: 7,
    ...over,
  };
}

const lastQuery = () => fetchTrending.mock.calls.at(-1)![0];
const row = (name: string | RegExp) => screen.getByRole("link", { name });

beforeEach(() => {
  fetchTrendingStory.mockReset().mockResolvedValue(null);
  fetchStoryDevelopments.mockReset();
  fetchRegions.mockReset().mockResolvedValue([{ code: "IN-KL", name: "Kerala" }, { code: "IN-BR", name: "Bihar" }]);
  fetchTrending.mockReset().mockResolvedValue([story()]);
  loadProfile.mockReset().mockReturnValue(null);
  localStorage.clear();
});

describe("Trending — scope", () => {
  it("offers no scope control and asks nationally when the reader has no state", async () => {
    render(<TrendingPage />);
    await screen.findByRole("list");
    expect(screen.queryByRole("button", { name: "National" })).toBeNull();
    expect(lastQuery()).toMatchObject({ state: null });
  });

  it("opens on the reader's own state, named from /regions, when they have one", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<TrendingPage />);
    expect(await screen.findByRole("button", { name: "Kerala" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(lastQuery()).toMatchObject({ state: "IN-KL" }));
  });

  it("shows the code until a name arrives, and keeps it when none does", async () => {
    loadProfile.mockReturnValue({ state: "IN-GJ" });
    render(<TrendingPage />);
    expect(await screen.findByRole("button", { name: "IN-GJ" })).toBeInTheDocument();
  });

  it("switches to National and persists the pick for the Feed", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<TrendingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "National" }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ state: null }));
    expect(localStorage.getItem("parse.scope.v2")).toBe("national");
  });

  // REGRESSION: Trending has no "all" tier. A Feed-saved "all" opens here as
  // National, and tapping National must NOT narrow the Feed's "all" to "national".
  it("reads a Feed-saved 'all' as National without overwriting it", async () => {
    localStorage.setItem("parse.scope.v2", "all");
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<TrendingPage />);
    expect(await screen.findByRole("button", { name: "National" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "National" }));
    expect(localStorage.getItem("parse.scope.v2")).toBe("all");
  });
});

describe("Trending — the sector strip", () => {
  it("asks for the whole group, comma-separated, and ALL clears it", async () => {
    render(<TrendingPage />);
    await screen.findByRole("list");
    await userEvent.click(screen.getByRole("button", { name: /Business & Markets/ }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: "business,finance" }));
    await userEvent.click(screen.getByRole("button", { name: /All stories/ }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: null }));
  });

  // REGRESSION (audit 2026-09-27): Education and Civic & Safety have no sector
  // group, so the chip lit up and the list stayed unfiltered.
  it("asks for Education and Civic & Safety by subject, not by sector", async () => {
    render(<TrendingPage />);
    await screen.findByRole("list");
    await userEvent.click(screen.getByRole("button", { name: /Education/ }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: null, subject: "education" }));
    await userEvent.click(screen.getByRole("button", { name: /Civic & Safety/ }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: null, subject: "civic" }));
    await userEvent.click(screen.getByRole("button", { name: /Politics/ }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: "politics", subject: null }));
  });
});

describe("Trending — the chart of arcs", () => {
  // The Reading board's ArcRow: subject · span · last update, the name, and the
  // one-ink bar labelled with what it counts. Founder decision (27 Sep): stories
  // are related coverage — a provisional grouping counts records, not
  // "developments", and says "provisional" once for the page, not per row.
  it("counts a provisional grouping's records and opens its honest group page", async () => {
    render(<TrendingPage />);
    const r = await screen.findByRole("link", { name: /CPI\(M\) · Pinarayi Vijayan/ });
    expect(r).toHaveAttribute("href", "/trending/kerala-power");
    // The group page asks not to be indexed while provisional; the hub does not follow it (audit A5).
    expect(r).toHaveAttribute("rel", "nofollow");
    expect(r.textContent).toMatch(/5 stories · 4 outlets/);
    expect(r.textContent).not.toMatch(/development/);
    expect(r.textContent).toMatch(/7 days/); // the API's count, inclusive (lib/arc), as the story page prints it
    expect(r.textContent).toMatch(/updated 2h ago/);
    expect(r.textContent).not.toMatch(/Provisional|Verified/);
  });

  it("says provisional once for the page, promises no order, and prints no developer note", async () => {
    fetchTrending.mockResolvedValue([story({ slug: "a", hero_event_id: "a" }), story({ slug: "b", hero_event_id: "b" })]);
    const { container } = render(<TrendingPage />);
    await screen.findAllByRole("link", { name: /CPI\(M\)/ });
    expect(container.textContent!.match(/provisional/gi)).toHaveLength(1);
    expect(container.textContent).not.toMatch(/in order|how it unfolded/i);
    expect(container.textContent).not.toMatch(/drawn in one ink|outlet-origin split/);
  });

  it("says a founder's pin in words, first on the row", async () => {
    fetchTrending.mockResolvedValue([story({ boundary_status: "verified", pinned: true })]);
    render(<TrendingPage />);
    const r = await screen.findByRole("link", { name: /CPI\(M\) · Pinarayi Vijayan/ });
    expect(r.textContent).toMatch(/^Pinned/);
  });

  it("opens a verified story on its own page, followed, counted in developments", async () => {
    fetchTrending.mockResolvedValue([story({ boundary_status: "verified" })]);
    render(<TrendingPage />);
    const r = await screen.findByRole("link", { name: /CPI\(M\) · Pinarayi Vijayan/ });
    expect(r).toHaveAttribute("href", `/trending/${story().slug}`);
    expect(r).not.toHaveAttribute("rel");
    expect(r.textContent).toMatch(/5 developments/);
    expect(r.textContent).toMatch(/Verified/);
    // Nothing on a page of verified stories is called provisional.
    expect(screen.queryByText(/provisional/i)).toBeNull();
  });

  it("opens the arc page when a story has no hero event, and falls back to the hero headline without a label", async () => {
    fetchTrending.mockResolvedValue([story({ hero_event_id: null, label: null as unknown as string })]);
    render(<TrendingPage />);
    expect(await screen.findByRole("link", { name: /Kerala power crisis deepens/ })).toHaveAttribute("href", "/trending/kerala-power");
  });

  // State is line form: dashed for a single outlet, half-weight when the arc has not moved in three days.
  it("prints a single-outlet story on a dashed card and a stale one at reduced weight", async () => {
    fetchTrending.mockResolvedValue([
      story({ slug: "one", label: "One outlet", source_count: 1 }),
      story({ slug: "old", label: "Old arc", last_updated_at: iso(5 * DAY), velocity: 0 }),
      story({ slug: "live", label: "Live arc" }),
    ]);
    render(<TrendingPage />);
    await screen.findByRole("list");
    expect(row(/One outlet/).className).toContain("single");
    expect(row(/Old arc/).className).toContain("p-row--stale");
    expect(row(/Live arc/).className).not.toContain("single");
    expect(row(/Live arc/).className).not.toContain("p-row--stale");
  });

  it("says so when nothing is moving, and when the API is down", async () => {
    fetchTrending.mockResolvedValue([]);
    const { unmount } = render(<TrendingPage />);
    expect(await screen.findByText("No developing stories right now")).toBeInTheDocument();
    unmount();
    fetchTrending.mockRejectedValue(new Error("down"));
    render(<TrendingPage />);
    expect(await screen.findByText(/unreachable/)).toBeInTheDocument();
  });
});

// The Reading board draws no photographs on the Stories list: a row is its
// status, its counts and its name.
describe("Stories — no photographs on the list", () => {
  it("draws no photograph even when the story has some", async () => {
    const outlet = { slug: "thehindu", publisher: "thehindu", name: "The Hindu", code: "TH", origin: "national", language: "en", domain: "thehindu.com" };
    fetchTrending.mockResolvedValue([story({ photos: [{ url: "https://x/0.jpg", article_url: null, outlet }] })]);
    render(<TrendingPage />);
    await screen.findAllByText(/CPI\(M\)/);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("figure")).toBeNull();
  });
});

describe("Stories — an empty subject", () => {
  it("retries a ranking failure in the same scope without implying no coverage", async () => {
    render(<TrendingPage initialFailed />);
    expect(screen.getByText(/unreachable/)).toBeVisible();
    expect(fetchTrending).not.toHaveBeenCalled();
    fetchTrending.mockRejectedValueOnce(new Error("503")).mockResolvedValueOnce([]);
    await userEvent.click(screen.getByRole("button", { name: "Sports" }));
    expect(await screen.findByText(/unreachable/)).toBeVisible();
    expect(screen.queryByText(/No developing/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No developing Sports stories right now")).toBeVisible();
    expect(screen.queryByText(/two or more outlets/)).toBeNull();
    expect(fetchTrending.mock.calls[0][0]).toEqual(fetchTrending.mock.calls[1][0]);
    expect(lastQuery()).toMatchObject({ sector: "sports", throwOnError: true });
  });

  it("names the subject and offers every subject back", async () => {
    render(<TrendingPage />);
    await screen.findByRole("list");
    fetchTrending.mockResolvedValue([]);
    await userEvent.click(screen.getByRole("button", { name: /Sports/ }));
    expect(await screen.findByText("No developing Sports stories right now")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "All subjects" }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ sector: null }));
  });
});

describe("Stories — the counted line is honest about the capped page", () => {
  // The API serves a ranked page of 24. Ranked by new reporting, the moving ones
  // come first, so a full page of them may hide more: "24+", like the total.
  it("prints a full page of moving stories as 24+, not 24", async () => {
    fetchTrending.mockResolvedValue(Array.from({ length: 24 }, (_, i) => story({ slug: `s-${i}`, hero_event_id: `e-${i}`, velocity: 2 })));
    render(<TrendingPage />);
    expect(await screen.findByText(/24\+ developing stories · 24\+ moving now/)).toBeInTheDocument();
  });

  it("prints fewer moving stories exactly", async () => {
    fetchTrending.mockResolvedValue([story({ slug: "a", hero_event_id: "a", velocity: 2 }), story({ slug: "b", hero_event_id: "b", velocity: 0 })]);
    render(<TrendingPage />);
    expect(await screen.findByText(/2 developing stories · 1 moving now/)).toBeInTheDocument();
  });
});

// REGRESSION (T-008): with no origin split the bar was one full-width grey
// segment on every row: no data, shaped like a chart. The counts say it.
describe("Trending — a row's counts", () => {
  it("prints the counts and draws no coverage bar", async () => {
    const { container } = render(<TrendingPage />);
    await screen.findByRole("list");
    expect(screen.getAllByText("5 stories · 4 outlets")).toHaveLength(2); // selector and selected pane
    expect(container.querySelector(".covbar")).toBeNull();
  });
});

describe("Stories selection", () => {
  const picked = story({ boundary_status: "verified", developments: 3, hero_event_id: null });
  const other = story({ slug: "other", label: "Other" });
  const rows = [0, 1, 2].map(n => ({
    id: crypto.randomUUID(), title: String(n), source_count: n + 1,
    first_published_at: new Date(Date.UTC(2026, 0, 2 - n, 20)).toISOString(),
  }));
  const detail = { id: crypto.randomUUID(), slug: picked.slug, canonical_slug: picked.slug,
    status: "active", boundary_status: "verified", counts: { developments: 3 },
    developments: rows, next_before: null, latest: rows[0], first: rows[2] };

  it("uses explicit indexing flags for both server links independently of chronology", () => {
    for (const [boundary, indexable] of [["verified", false], ["provisional", true]] as const) {
      const html = renderToString(<TrendingPage initial={[{ ...picked, boundary_status: boundary, indexable }]} />);
      const root = new DOMParser().parseFromString(html, "text/html");
      const links = root.querySelectorAll(".story-index a, [data-story-action=details]");
      expect(links).toHaveLength(2);
      for (const link of links) expect(link.getAttribute("rel")).toBe(indexable ? null : "nofollow");
    }
  });

  it("keeps ranked nofollow through pending and failure, then honors the resolved detail", async () => {
    let fail!: (reason: Error) => void;
    fetchTrendingStory.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }))
      .mockResolvedValueOnce({ ...detail, indexable: true });
    render(<TrendingPage initial={[{ ...picked, indexable: false }]} />);
    const selector = row(/CPI/);
    expect(selector).toHaveAttribute("rel", "nofollow");
    expect(row(/Open related reporting/)).toHaveAttribute("rel", "nofollow");
    await act(async () => fail(new Error("503")));
    expect(row(/Open related reporting/)).toHaveAttribute("rel", "nofollow");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: /All 3/ })).not.toHaveAttribute("rel");
    expect(selector).toHaveAttribute("rel", "nofollow");
  });

  it("preserves order, isolates the provisional notice and verifies the final page before showing dates", async () => {
    fetchTrendingStory.mockResolvedValueOnce({ ...detail, developments: rows.slice(0, 2), next_before: "more" })
      .mockResolvedValue(detail);
    let finish!: (value: unknown) => void;
    fetchStoryDevelopments.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    render(<TrendingPage initial={[picked, other]} />);
    const links = within(screen.getByRole("list")).getAllByRole("link");
    expect(links.map(a => a.getAttribute("href"))).toEqual(["/trending/kerala-power", "/trending/other"]);
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(screen.queryByText(/provisional/i)).toBeNull();
    await waitFor(() => expect(fetchStoryDevelopments).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Latest")).toBeNull();
    await act(async () => finish({ developments: [rows[2]], next_before: null }));
    expect(screen.getByText("Latest").closest("a")).toHaveAttribute("href", "/story/" + rows[0].id);
    const pane = within(screen.getByRole("region", { name: "Earlier developments in IST" }));
    expect(pane.getAllByRole("link").map(a => a.textContent)).toEqual(["1", "2"]);
    const order = within(screen.getByRole("radiogroup", { name: "Timeline order" }));
    expect(order.getByRole("radio", { name: "Latest first" })).toBeChecked();
    fireEvent.click(order.getByRole("radio", { name: "Oldest first" }));
    expect(pane.getAllByRole("link").map(a => a.textContent)).toEqual(["2", "1"]);
    fireEvent.click(pane.getByRole("button", { name: "Reporting · 2" }));
    const first = pane.getByRole("button", { name: "Reporting · 1" });
    fireEvent.click(first);
    expect(pane.getByText(/3 outlets/)).toBeVisible();
    expect(pane.getByText(/2 outlets/)).toBeVisible();
    fireEvent.click(first);
    expect(pane.queryByText(/2 outlets/)).toBeNull();
    expect(pane.getByText(/3 outlets/)).toBeVisible();
    expect(fetchStoryDevelopments).toHaveBeenCalledTimes(1);
    const day = screen.getByRole("button", { name: "1 Jan 2026" });
    fireEvent.keyDown(day, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "2 Jan 2026" })).toHaveFocus();
    fireEvent.keyDown(links[0], { key: "ArrowRight" });
    expect(links[1]).toHaveFocus();
    expect(screen.getByText(/provisional/i)).toBeVisible();
    expect(screen.queryByText("Latest")).toBeNull();
    fireEvent.keyDown(links[1], { key: "Home" });
    expect(await screen.findByRole("radio", { name: "Oldest first" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Reporting · 2" })).toHaveAttribute("aria-expanded", "true");
    expect(fetchTrending).not.toHaveBeenCalled();
  });

  it("counts only strictly later publications from the opened member of this verified owner", async () => {
    const tied = { ...rows[2], first_published_at: rows[1].first_published_at };
    const members = [rows[0], rows[1], tied].sort((a, b) =>
      Date.parse(b.first_published_at) - Date.parse(a.first_published_at) || b.id.localeCompare(a.id));
    const owner = crypto.randomUUID();
    fetchTrendingStory.mockResolvedValue({ ...detail, id: owner, indexable: false, developments: members, first: members[2] });
    noteOpened(owner, members[2].id);
    render(<TrendingPage initial={[picked]} />);
    const resume = await screen.findByRole("link", { name: /Resume/ });
    expect(resume).toHaveAttribute("href", "/story/" + members[2].id);
    expect(resume).toHaveTextContent("Resume · 1 later");
    expect(screen.getByRole("link", { name: /All 3/ })).toHaveAttribute("rel", "nofollow");
    noteOpened(owner, members[0].id);
    act(() => window.dispatchEvent(new Event("pageshow")));
    expect(screen.queryByRole("link", { name: /Resume/ })).toBeNull();
  });

  it("remembers the offset inside each day across pointer and keyboard switches", async () => {
    fetchTrendingStory.mockResolvedValue(detail);
    const geometry = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const list = this.closest(".story-scroll");
      if (!list || !this.matches("li")) return new DOMRect(0, 0, 300, 100);
      return new DOMRect(0, (this.previousElementSibling ? 500 : 0) - list.scrollTop, 300, 500);
    });
    try {
      render(<TrendingPage initial={[picked, other]} />);
      const list = await screen.findByRole("region", { name: /Earlier developments/ });
      list.scrollTop = 170;
      fireEvent.scroll(list);
      const first = screen.getByRole("button", { name: "1 Jan 2026" });
      fireEvent.click(first, { detail: 1 });
      expect(list.scrollTop).toBe(500);
      list.scrollTop = 850;
      fireEvent.scroll(list);
      fireEvent.keyDown(first, { key: "ArrowLeft" });
      expect(list.scrollTop).toBe(170);
      fireEvent.click(first);
      expect(list.scrollTop).toBe(850);
      fireEvent.click(row(/Other/));
      fireEvent.click(row(/CPI/));
      const day = await screen.findByRole("button", { name: "2 Jan 2026" });
      expect(history.state.prismTimeline.view).not.toHaveProperty("positions");
      fireEvent.click(day);
      expect(screen.getByRole("region", { name: /Earlier developments/ }).scrollTop).toBe(170);
    } finally {
      geometry.mockRestore();
    }
  });

  it("anchors the chosen member when the preceding title grows, then reverses order without losing its day", async () => {
    fetchTrendingStory.mockResolvedValue(detail);
    let height = 80;
    const geometry = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const list = this.closest(".story-scroll");
      if (!list || !this.matches("li")) return new DOMRect(0, 0, 300, 100);
      const top = (this.previousElementSibling ? height : 0) - list.scrollTop;
      return new DOMRect(0, top, 300, height);
    });
    try {
      render(<TrendingPage initial={[picked, other]} />);
      const first = await screen.findByRole("button", { name: "1 Jan 2026" });
      fireEvent.click(first);
      expect(first).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(row(/Other/));
      height = 240;
      fireEvent.click(row(/CPI/));
      const date = await screen.findByRole("button", { name: "1 Jan 2026" });
      expect(date).toHaveAttribute("aria-pressed", "true");
      const list = screen.getByRole("region", { name: /Earlier developments/ });
      expect(list.scrollTop).toBe(240);
      fireEvent.click(screen.getByRole("radio", { name: "Oldest first" }));
      expect(list.scrollTop).toBe(0);
      expect(date).toHaveAttribute("aria-pressed", "true");
    } finally {
      geometry.mockRestore();
    }
  });

  it.each(["same", "keyboard", "interrupted", "owner", "missing", "timestamp", "facet"])(
    "revalidates the clicked member and visible facet on index retry (%s)", async scenario => {
      const original = { ...detail, developments: rows.map((r, i) => ({ ...r, facet: i === 1 ? "event" : "response" })) };
      fetchTrendingStory.mockResolvedValueOnce(original).mockRejectedValueOnce(new Error("503"));
      history.replaceState({}, "", "/trending");
      const view = render(<main><TrendingPage initial={[picked]} /></main>);
      try {
        fireEvent.click(await screen.findByRole("button", { name: "Filter earlier developments" }));
        fireEvent.click(screen.getByRole("button", { name: "What happened 1" }));
        fireEvent.click(screen.getByRole("button", { name: "Reporting · 1" }));
        const link = screen.getByRole("link", { name: "1" });
        link.addEventListener("click", event => event.preventDefault());
        fireEvent.click(link);
        const entry = history.state;
        view.unmount();
        history.replaceState(entry, "", "/trending");
        window.dispatchEvent(new PopStateEvent("popstate"));
        render(<main><TrendingPage initial={[picked]} /></main>);
        const retry = await screen.findByRole("button", { name: "Try again" });
        const updated = structuredClone(original);
        if (scenario === "owner") updated.id = crypto.randomUUID();
        const row = updated.developments[1];
        if (scenario === "missing") row.id = crypto.randomUUID();
        if (scenario === "timestamp") row.first_published_at = new Date(Date.parse(row.first_published_at) + 1).toISOString();
        if (scenario === "facet") row.facet = "response";
        let finish!: (result: unknown) => void;
        fetchTrendingStory.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
        if (scenario === "keyboard") {
          screen.getByRole("link", { name: /Open related reporting/ }).focus();
          await userEvent.keyboard("{Alt>}{Tab}{/Alt}");
          expect(retry).toHaveFocus();
          await userEvent.keyboard("{Enter}");
        } else {
          await userEvent.click(retry);
        }
        if (scenario === "interrupted") fireEvent.keyDown(window, { key: "Tab" });
        await act(async () => finish(updated));
        const restored = await screen.findByRole("link", { name: "1" });
        const disclosure = screen.getByRole("button", { name: "Reporting · 1" });
        if (scenario === "same" || scenario === "keyboard") {
          expect(restored).toHaveFocus();
          expect(restored).toHaveAttribute("data-restored-row");
          expect(disclosure).toHaveAttribute("aria-expanded", "true");
          expect(screen.getByRole("button", { name: "What happened 1" })).toHaveAttribute("aria-pressed", "true");
        } else {
          expect(restored).not.toHaveFocus();
          expect(restored).not.toHaveAttribute("data-restored-row");
          expect(disclosure).toHaveAttribute("aria-expanded", "false");
        }
      } finally {
        history.replaceState(null, "", "/");
      }
    },
  );

  it("aborts selection on swipe, ignoring a late result and never walking the provisional group", async () => {
    let finish!: (value: unknown) => void;
    fetchTrendingStory.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    render(<TrendingPage initial={[picked, other]} />);
    const focus = document.getElementById("story-focus")!;
    fireEvent.touchStart(focus, { touches: [{ clientX: 250, clientY: 110 }] });
    fireEvent.touchEnd(focus, { touches: [], changedTouches: [{ clientX: 125, clientY: 100 }] });
    await act(async () => finish(detail));
    expect(fetchTrendingStory.mock.calls[0][1].signal.aborted).toBe(true);
    expect(fetchTrendingStory).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Latest")).toBeNull();
    expect(screen.getByRole("heading", { name: "Other" })).toBeVisible();
  });

  it("withholds the timeline if the ranked hero is no longer in the group", async () => {
    fetchTrendingStory.mockResolvedValue(detail);
    render(<TrendingPage initial={[{ ...picked, hero_event_id: crypto.randomUUID() }]} />);
    expect(await screen.findByText(/complete timeline/)).toBeVisible();
    expect(screen.queryByText("Latest")).toBeNull();
  });

  it("keeps a direct route through failure and retry, without promoting a stale count", async () => {
    fetchTrendingStory.mockRejectedValueOnce(new Error()).mockResolvedValue(detail);
    render(<TrendingPage initial={[{ ...picked, developments: 4 }]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/complete timeline/)).toBeVisible();
    expect(screen.getByRole("link", { name: /Open related/ })).toHaveAttribute("href", "/trending/kerala-power");
    expect(screen.queryByText("Latest")).toBeNull();
  });
});
