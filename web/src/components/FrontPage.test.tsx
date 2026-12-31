import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FrontPage } from "@/components/FrontPage";
import type { FeedItem } from "@/lib/api";
import { longDay, istToday } from "@/lib/archive";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

const fetchFeed = vi.hoisted(() => vi.fn());
const fetchTrending = vi.hoisted(() => vi.fn());
const loadProfile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ fetchFeed, fetchTrending, fetchRegions: () => Promise.resolve([{ code: "IN-KL", name: "Kerala", covered: true }]) }));
const syncProfileOnce = vi.hoisted(() => vi.fn());
vi.mock("@/lib/profile", () => ({ loadProfile, syncProfileOnce }));
const useScrollRestore = vi.hoisted(() => vi.fn());
vi.mock("@/lib/useScrollRestore", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/useScrollRestore")>(), useScrollRestore,
}));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));
// @/lib/scope stays real — the persisted value is the thing under test.

const item = (over: Partial<FeedItem> = {}): FeedItem =>
  ({
    id: "e1",
    title: "A story on the chart",
    headline_lang: "en",
    available_languages: [],
    available_lenses: ["reader"],
    summary: null,
    sector: "politics",
    subsector: null,
    regions: [],
    image_url: null,
    is_regional: false,
    coverage: null,
    event_type: null,
    source_count: 3,
    cvss_score: null,
    cvss_severity: null,
    kev_listed: false,
    cve_ids: [],
    tickers: [],
    catalyst: null,
    price_impact_direction: null,
    last_updated_at: "2026-09-05T16:05:00Z",
    score: 1,
    ...over,
  }) as FeedItem;

// jsdom's sessionStorage does not route through Storage.prototype, so a spy
// never fires (CLAUDE.md). Stub the global instead.
const session = { store: new Map<string, string>() };
beforeEach(() => {
  fetchFeed.mockReset().mockResolvedValue([item()]);
  fetchTrending.mockReset().mockResolvedValue([]);
  loadProfile.mockReset().mockReturnValue(null);
  syncProfileOnce.mockReset().mockResolvedValue(false);
  localStorage.clear();
  session.store.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => session.store.get(k) ?? null,
    setItem: (k: string, v: string) => void session.store.set(k, v),
    clear: () => session.store.clear(),
  });
});
afterEach(() => vi.unstubAllGlobals());

const lastQuery = () => fetchFeed.mock.calls.at(-1)![0];

describe("FrontPage — one chart for everyone (D2)", () => {
  it("TODAY sends no interests, even for a reader who has them", async () => {
    loadProfile.mockReturnValue({ state: "IN-KA", interests: ["sports"], languages: ["en"] });
    render(<FrontPage />);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalled());
    expect(lastQuery().interests).toBeUndefined();
    expect(lastQuery().sector).toBeUndefined();
  });

  it("offers FOR YOU only once the reader has picked interests, and only that tab sends them", async () => {
    render(<FrontPage />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByRole("tab", { name: "For you" })).toBeNull();

    loadProfile.mockReturnValue({ state: "IN-KA", interests: ["sports"], languages: ["en"] });
    render(<FrontPage />);
    await userEvent.click(await screen.findByRole("tab", { name: "For you" }));
    await waitFor(() => expect(lastQuery().interests).toEqual(["sports"]));
    // Counted once, on the switch to it (audit 2026-09-29, §2.5).
    await userEvent.click(screen.getByRole("tab", { name: "For you" }));
    expect(track.mock.calls).toEqual([["Tab", { tab: "foryou" }]]);
  });

  it("asks the API for the whole group when a sector is chosen — BIZ is business AND finance", async () => {
    render(<FrontPage sector="business" />);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalled());
    expect(lastQuery().sector).toBe("business,finance");
    expect(screen.getByRole("link", { name: /BIZ/ })).toHaveAttribute("aria-current", "page");
  });

  it("resolves a legacy pipeline slug to its group", async () => {
    render(<FrontPage sector="finance" />);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalled());
    expect(lastQuery().sector).toBe("business,finance");
  });

  it("names the subject when a sector has nothing today", async () => {
    fetchFeed.mockResolvedValue([]);
    render(<FrontPage sector="sports" />);
    expect(await screen.findByText(/No Sports stories today/)).toBeInTheDocument();
  });
});

// The scope pills live on the subject pages since 2026-11-02: Today is the whole
// day in sections (TodayDesk), the reader's state its own section.
describe("FrontPage — scope", () => {
  // REGRESSION (carried from the old feed): scope was per-page state re-seeded
  // from the profile on every mount, so picking All and reloading snapped
  // straight back to your state.
  it("keeps the All the reader picked instead of snapping back to their state", async () => {
    localStorage.setItem("parse.scope.v2", "all");
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<FrontPage sector="politics" />);
    expect(await screen.findByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Your state|Kerala/ })).toHaveAttribute("aria-pressed", "false");
  });

  // REGRESSION (ISSUE-001): a saved region scope can outlive the state it named.
  it("offers no state pill to a reader with no state, and forgets a saved state scope", async () => {
    localStorage.setItem("parse.scope.v2", "region");
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByRole("button", { name: /Your state/ })).toBeNull();
    // National and World are absolute slices; everyone gets them.
    expect(screen.getByRole("button", { name: "National" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "World" })).toBeInTheDocument();
    expect(lastQuery().scope).toBe("all");
  });

  it("World is what does not involve India, for any reader", async () => {
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    await userEvent.click(screen.getByRole("button", { name: "World" }));
    await waitFor(() => expect(lastQuery().scope).toBe("world"));
  });

  it("persists the pick so it survives a reload and carries to Trending", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<FrontPage sector="politics" />);
    await userEvent.click(await screen.findByRole("button", { name: "National" }));
    expect(localStorage.getItem("parse.scope.v2")).toBe("national");
  });

  // REGRESSION: the three pills filtered ONE state-first page in the browser. A
  // Karnataka reader (more than a page of Karnataka news) saw "National" empty
  // and "All" identical to "Your state". Each pill is now its own server slice.
  it("asks the API for each slice instead of filtering one page", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(lastQuery().scope).toBe("all");
    await userEvent.click(screen.getByRole("button", { name: /Your state|Kerala/ }));
    await waitFor(() => expect(lastQuery().scope).toBe("region"));
    await userEvent.click(screen.getByRole("button", { name: "National" }));
    await waitFor(() => expect(lastQuery().scope).toBe("national"));
    expect(fetchFeed).toHaveBeenCalledTimes(3);
  });

  it("syncs the profile on mount and picks up what the sync wrote", async () => {
    syncProfileOnce.mockImplementation(async () => {
      await null;
      loadProfile.mockReturnValue({ state: "IN-KL" });
      return true;
    });
    render(<FrontPage sector="politics" />);
    expect(syncProfileOnce).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: "Kerala" })).toBeInTheDocument();
  });

  it("does not re-read when the sync changed nothing", async () => {
    syncProfileOnce.mockImplementation(async () => {
      await null;
      loadProfile.mockReturnValue({ state: "IN-KL" });
      return false;
    });
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByRole("button", { name: /Your state|Kerala/ })).toBeNull();
  });

  it("names the reader's state on the pill once the regions have loaded", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL" });
    render(<FrontPage sector="politics" />);
    expect(await screen.findByRole("button", { name: "Kerala" })).toBeInTheDocument();
  });
});

// Today printed its five most reported twice, a card rail and then the head of
// the list (2026-11-02). The desk prints every record once: the lead, the next
// four ranked, then sections, the world's last.
describe("FrontPage — Today's desk", () => {
  it("prints each record once: the lead, then the most reported, ranked", async () => {
    fetchFeed.mockResolvedValue([item({ id: "a", title: "Two outlets", source_count: 2 }), item({ id: "b", title: "Nine outlets", source_count: 9 }), item({ id: "c", title: "One outlet", source_count: 1 })]);
    render(<FrontPage />);
    const ranked = (await screen.findByRole("heading", { name: "Most reported today" })).parentElement!;
    expect(within(ranked).getAllByRole("link").map((a) => a.textContent)).toEqual([expect.stringContaining("Two outlets"), expect.stringContaining("One outlet")]);
    for (const title of ["Nine outlets", "Two outlets", "One outlet"]) expect(screen.getAllByText(title)).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Top of the record" })).toBeNull();
  });

  it("files a story that does not involve India under World, after India's", async () => {
    fetchFeed.mockResolvedValue([...["a", "b", "c", "d", "e"].map((id, i) => item({ id, title: `Lead ${id}`, source_count: 20 - i })), item({ id: "w", title: "Abroad", source_count: 3, regions: ["US"] }), item({ id: "p", title: "At home", source_count: 4 })]);
    render(<FrontPage />);
    const world = (await screen.findByRole("heading", { name: /^World/ })).closest("section")!;
    expect(within(world).getByText("Abroad")).toBeInTheDocument();
    expect(within(world).queryByText("At home")).toBeNull();
  });

  it("reads the whole day: a scope saved from the old pills cannot filter it, until a location is explicitly selected", async () => {
    localStorage.setItem("parse.scope.v2", "world");
    render(<FrontPage />);
    await screen.findAllByText("A story on the chart");
    expect(lastQuery().scope).toBe("all");
    await userEvent.click(screen.getByText("Filters"));
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  });

  it("is not on a subject page", async () => {
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByRole("heading", { name: "Most reported today" })).toBeNull();
  });
});

describe("FrontPage — mount fetches", () => {
  // REGRESSION: loadProfile() is a synchronous localStorage read but runs in a
  // mount effect, so every fetch effect fired once with profile=null and again
  // with the profile — discarded round trips on a page that re-mounts every
  // time the reader returns from a story.
  it("never fetches before the profile has loaded", async () => {
    loadProfile.mockReturnValue({ state: "IN-KL", languages: ["kn", "en"] });
    render(<FrontPage />);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalled());
    for (const [query] of fetchFeed.mock.calls) {
      expect(query.state).toBe("IN-KL");
      expect(query.languages).toEqual(["kn", "en"]);
    }
  });

  it("keeps readable rows during a failed refresh and retries the same slice", async () => {
    render(<FrontPage initial={[item()]} />);
    fetchFeed.mockRejectedValueOnce(new Error("offline"));
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByText(/refresh failed/);
    expect(screen.getByText("A story on the chart")).toBeInTheDocument();
    fetchFeed.mockResolvedValueOnce([item({ title: "Refreshed" })]);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Refreshed")).toBeInTheDocument();
    expect(lastQuery().interests).toBeUndefined();
  });

  it("says what failed on the chart itself, never a blank list", async () => {
    fetchFeed.mockRejectedValue(new Error("offline"));
    render(<FrontPage />);
    expect(await screen.findByText(/API is unreachable/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("FrontPage — marks the reader as returning", () => {
  // `/` reads this cookie server-side to skip the landing. jsdom implements
  // document.cookie, so assert the real thing rather than a spy.
  it("sets the prism.returning cookie on mount", async () => {
    document.cookie = "prism.returning=; path=/; max-age=0";
    render(<FrontPage />);
    await screen.findByRole("list");
    expect(document.cookie).toContain("prism.returning=1");
  });
});

describe("the masthead says when the record went quiet", () => {
  it("prints 'quiet since' once no report has arrived for twelve hours", async () => {
    const old = new Date(Date.now() - 20 * 3_600_000).toISOString();
    fetchFeed.mockResolvedValue([item({ latest_published_at: old, last_updated_at: old })]);
    render(<FrontPage />);
    // Every rung of the phone dateline ladder keeps it: narrower phones drop the day and the time, never the "quiet".
    expect(await screen.findAllByText(/quiet since/i)).toHaveLength(3);
  });

  it("uses the calendar as the only live date on Today", async () => {
    const fresh = new Date().toISOString();
    fetchFeed.mockResolvedValue([item({ latest_published_at: fresh, last_updated_at: fresh })]);
    const { container } = render(<FrontPage days={[]} />);
    await screen.findByRole("list");
    expect(container.querySelector(".reader-date")?.textContent).toBe("");
    expect(screen.getByRole("button", { name: `Browse dates · ${longDay(istToday())}` })).toBeVisible();
    expect(container).not.toHaveTextContent(/quiet since/i);
  });
});

// REGRESSION (founder, 2026-09-20): back from a story landed at the top of the
// chart. The chart restores its scroll once its list is present, keyed by the
// slice so one scope's offset never lands on another's.
describe("FrontPage — coming back", () => {
  it("restores scroll for the slice on screen, only once the list has loaded", async () => {
    useScrollRestore.mockClear();
    loadProfile.mockReturnValue({ state: "IN-KA", interests: [], languages: ["en"] });
    fetchFeed.mockResolvedValue([item()]);
    render(<FrontPage />);
    // Before the list: not ready.
    expect(useScrollRestore.mock.calls[0][1]).toBe(false);
    await waitFor(() => expect(useScrollRestore.mock.calls.at(-1)?.slice(0, 2)).toEqual([expect.stringMatching(/^feed:all:today:(all|region):scrollY$/), true]));
  });
});

describe("FrontPage — has a professional read", () => {
  it("keeps only the rows that earn a lens, counts them against the loaded window, and says so when none do", async () => {
    const user = userEvent.setup();
    // On a subject page, where the list and the scope pills are (Today is the desk, TodayDesk).
    fetchFeed.mockResolvedValue([
      item({ id: "m", title: "Markets", available_lenses: ["markets", "reader"], source_count: 1 }),
      item({ id: "p", title: "Plain story", tickers: ["X"], source_count: 1 }),
    ]);
    render(<FrontPage sector="politics" />);
    await screen.findByRole("heading", { name: "Plain story" });
    await user.click(screen.getByRole("button", { name: "Has a closer reading" }));
    expect(screen.queryByRole("heading", { name: "Plain story" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Markets" })).toBeInTheDocument();
    expect(screen.getByText("1 of 2 stories · most reported first")).toBeInTheDocument();

    fetchFeed.mockResolvedValue([item({ id: "p", title: "Plain story", source_count: 1 })]);
    await user.click(screen.getByRole("button", { name: "World" }));
    expect(await screen.findByText("No stories with a closer reading in Politics today")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show every story" }));
    expect(screen.getByRole("heading", { name: "Plain story" })).toBeInTheDocument();
  });

  it("keeps an older feed visible when a selected filter loses its offer data", async () => {
    const user = userEvent.setup();
    fetchFeed.mockResolvedValueOnce([item({ available_lenses: ["cyber", "reader"] })]);
    render(<FrontPage sector="politics" />);
    await user.click(await screen.findByRole("button", { name: "Has a closer reading" }));
    fetchFeed.mockResolvedValue([item({ title: "Older", available_lenses: undefined, kev_listed: true })]);
    await user.click(screen.getByRole("button", { name: "World" }));
    expect(await screen.findByRole("heading", { name: "Older" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Has a closer reading" })).toBeNull();
    expect(screen.queryByText("Cyber reading")).toBeNull();
  });
});

describe("FrontPage — activation nudges (monetisation audit 04)", () => {
  it("invites a reader with no subjects to For you, and never on a subject page (P2-2)", async () => {
    render(<FrontPage />);
    await userEvent.click(screen.getByText("Filters"));
    expect(await screen.findByRole("link", { name: "Pick subjects" })).toHaveAttribute("href", "/you");
    cleanup();
    loadProfile.mockReturnValue({ state: "IN-KA", interests: ["sports"], languages: ["en"] });
    render(<FrontPage />);
    await screen.findByRole("tab", { name: "For you" });
    expect(screen.queryByRole("link", { name: /pick subjects/i })).toBeNull();
    cleanup();
    loadProfile.mockReturnValue(null);
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByRole("link", { name: /pick subjects/i })).toBeNull();
  });

  it("ends Today with the dated edition link", async () => {
    render(<FrontPage days={[{ date: "2026-12-14", read: true, multi_outlet: 1, read_from: null, read_to: null, records: 1, settled: true, whole_day: true, indexable: true }]} archiveToday="2026-12-15" />);
    expect(await screen.findByRole("link", { name: /Stories from/ })).toHaveAttribute("href", "/feed/2026-12-14");
    expect(screen.getByRole("heading", { name: "Earlier edition" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Continue free" })).toBeNull();
  });
});

describe("FrontPage — podcast discovery", () => {
  it("uses only records with podcast evidence and keeps the public candidate list", async () => {
    fetchFeed.mockResolvedValue([item({id: "a", title: "With clips", clip_shows: ["show"]}), item({id: "b", title: "Without clips"})]);
    render(<FrontPage />);
    await screen.findByText("With clips");
    await userEvent.click(screen.getByText("Filters"));
    await userEvent.click(screen.getByRole("button", { name: "Podcast coverage" }));
    expect(screen.getByText("Without clips")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.queryByText("Without clips")).toBeNull();
    expect(screen.getByText("With clips")).toBeInTheDocument();
    expect(fetchFeed).toHaveBeenCalledTimes(1);
  });
});

describe("FrontPage — how to read this", () => {
  it("keys the rows on Today, once, above the record", async () => {
    render(<FrontPage />);
    await screen.findAllByText("A story on the chart");
    expect(screen.getAllByText("How to read this")).toHaveLength(1);
  });

  it("is not printed over an empty day, nor on a subject page", async () => {
    fetchFeed.mockResolvedValue([]);
    render(<FrontPage />);
    expect(await screen.findByText("No stories yet today")).toBeInTheDocument();
    expect(screen.queryByText("How to read this")).toBeNull();
    cleanup();
    fetchFeed.mockResolvedValue([item()]);
    render(<FrontPage sector="politics" />);
    await screen.findAllByText("A story on the chart");
    expect(screen.queryByText("How to read this")).toBeNull();
  });
});

describe("Today filtered slices", () => {
  it("waits for the profile slice before restoring against seeded HTML", async () => {
    loadProfile.mockReturnValue({ state: "IN-KA", languages: ["en"] });
    let resolve!: (items: FeedItem[]) => void;
    fetchFeed.mockReturnValue(new Promise<FeedItem[]>(done => { resolve = done; }));
    useScrollRestore.mockClear();
    render(<FrontPage initial={[item({ title: "Public seed" })]} />);
    await waitFor(() => expect(fetchFeed).toHaveBeenCalled());
    expect(useScrollRestore.mock.calls.every(([, ready]) => !ready)).toBe(true);
    resolve([item({ title: "Requested slice" })]);
    await screen.findByText("Requested slice");
    expect(useScrollRestore.mock.calls.at(-1)?.[1]).toBe(true);
  });

  it.each([
    [[], "No records match these filters"],
    [undefined, "Podcast coverage information is unavailable"],
  ] as const)("keeps a podcast selection and explains a slice with %j clip metadata", async (shows, message) => {
    fetchFeed.mockResolvedValueOnce([item({ clip_shows: ["show"] })]);
    render(<FrontPage />);
    await userEvent.click(screen.getByRole("button", { name: "Filters" }));
    await userEvent.click(await screen.findByRole("button", { name: "Podcast coverage" }));
    fetchFeed.mockResolvedValueOnce([item({ title: "Without a clip", clip_shows: shows ? [...shows] : undefined })]);
    await userEvent.click(screen.getByRole("button", { name: "World" }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText(message);
    expect(screen.queryByText("Without a clip")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Clear Podcast coverage" }));
    expect(screen.getByText("Without a clip")).toBeVisible();
  });

  it("marks offered compact records and applies only the chosen reading", async () => {
    loadProfile.mockReturnValue({ lens: "cyber" });
    fetchFeed.mockResolvedValue([
      item({ id: "1", title: "Lead", source_count: 8 }),
      item({ id: "2", title: "Offered", available_lenses: ["cyber"], clip_shows: ["show"] }),
      item({ id: "3", title: "Markets only", available_lenses: ["markets"] }),
    ]);
    render(<FrontPage />);
    const row = await screen.findByRole("link", { name: /Offered/ });
    expect(row).toHaveTextContent("Cyber reading · preferred");
    expect(row).toHaveTextContent("Heard on 1 show");
    expect(row).toHaveAttribute("href", "/story/2");
    await userEvent.click(screen.getByRole("button", { name: "Filters" }));
    await userEvent.click(screen.getByRole("button", { name: "Cyber reading · preferred" }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.queryByText("Markets only")).toBeNull();
    expect(screen.getByText("Offered")).toBeVisible();
    expect(fetchFeed).toHaveBeenCalledTimes(1);
  });
});

it("holds the first personalized response while Details is open and focuses the applied record", async () => {
  loadProfile.mockReturnValue({ languages: ["hi"] });
  let complete!: (rows: FeedItem[]) => void;
  fetchFeed.mockReturnValue(new Promise(resolve => { complete = resolve; }));
  render(<FrontPage initial={[item({ id: "first", title: "Public lead", source_count: 9 }), item({ id: "second", title: "Runner" })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Details for Runner" }));
  await act(async () => complete([item({ id: "next", title: "Requested lead" })]));
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.getByText("Public lead")).toBeVisible();
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
  await userEvent.click(screen.getByRole("button", { name: "Show updated list" }));
  expect(screen.getByText("Requested lead").closest("a")).toHaveFocus();
  expect(screen.queryByRole("link", { name: /Stories from/ })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Earlier edition" })).toBeNull();
});

it("applies an already-held language slice with the staged reading in one request", async () => {
  loadProfile.mockReturnValue({ languages: ["hi"] });
  let release!: (rows: FeedItem[]) => void;
  fetchFeed.mockReturnValue(new Promise(resolve => { release = resolve; }));
  render(<FrontPage initial={[item({ title: "Public lead", available_lenses: ["reader", "markets"] })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Filters" }));
  await userEvent.click(screen.getByRole("button", { name: "Markets reading" }));
  await act(async () => release([item({ title: "Requested markets record", available_lenses: ["reader", "markets"] })]));
  await userEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(screen.getByText("Requested markets record")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Show updated list" })).toBeNull();
  expect(screen.queryByLabelText("Loading today's stories")).toBeNull();
  expect(fetchFeed).toHaveBeenCalledTimes(1);
});

it("captures a public Enter before navigation while the profile slice is pending", async () => {
  loadProfile.mockReturnValue({ languages: ["hi"] });
  fetchFeed.mockReturnValue(new Promise(() => {}));
  const previous = history.state;
  try {
    render(<FrontPage initial={[item({ id: "public", title: "Public record" })]} />);
    expect(useScrollRestore.mock.calls.at(-1)?.[1]).toBe(false);
    const link = screen.getByRole("link", { name: /Public record/ });
    vi.spyOn(link, "getBoundingClientRect").mockReturnValue({ top: 173 } as DOMRect);
    const observed = vi.fn();
    link.addEventListener("click", event => {
      observed(history.state?.prismPlace);
      event.preventDefault(); // inspect the entry at the link, before a router would take it
    });
    for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      fireEvent.click(link, options);
    }
    expect(observed.mock.calls.every(([place]) => place === previous?.prismPlace)).toBe(true);
    link.focus();
    await userEvent.keyboard("{Enter}");
    expect(observed).toHaveBeenLastCalledWith(expect.objectContaining({
      key: "feed:all:today:all:scrollY", href: "/story/public", top: 173, todayTarget: "record",
    }));
    expect(history.state.prismToday).toMatchObject({ sector: null, tab: "today", scope: "all" });
  } finally {
    history.replaceState(previous, "");
  }
});
