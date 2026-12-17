import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchPage from "@/app/search/page";
import { TooManySearches, type FeedItem, type SearchResult, type SearchStory } from "@/lib/api";

const searchEvents = vi.hoisted(() => vi.fn());
const fetchTrending = vi.hoisted(() => vi.fn());
const fetchFeed = vi.hoisted(() => vi.fn());
const fetchArchive = vi.hoisted(() => vi.fn());
// ONE object for the whole file. `router` is in the search effect's dep array,
// so a mock that built a fresh object per render would re-run the effect on
// every render and spin forever.
const router = vi.hoisted(() => ({ replace: vi.fn() }));
const params = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/lib/api", async (orig) => ({
  TooManySearches: (await orig<typeof import("@/lib/api")>()).TooManySearches,
  searchEvents, fetchTrending, fetchFeed, fetchArchive,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => params,
}));

// The debounce is a real 250ms timer; these tests run on real timers and let
// waitFor (1s budget) absorb it, so user-event's own async stepping stays honest.
const DEBOUNCE_SETTLED = 400;

function item(over: Partial<FeedItem> = {}): FeedItem {
  return {
    id: "e1",
    title: "Monsoon freight corridor reopens",
    headline_lang: "en",
    available_languages: ["en"],
    summary: null,
    sector: "logistics",
    subsector: null,
    regions: [],
    image_url: null,
    is_regional: false,
    coverage: null,
    event_type: null,
    source_count: 4,
    cvss_score: null,
    cvss_severity: null,
    kev_listed: false,
    cve_ids: [],
    tickers: [],
    catalyst: null,
    price_impact_direction: null,
    last_updated_at: new Date().toISOString(),
    score: 1,
    clip_shows: [],
    indexable: true,
    outlets: [],
    ...over,
  };
}

/** What /api/v1/search returns: every match, and the stories two or more of them share. */
function found(items: FeedItem[], stories: SearchStory[] = [], rest: Partial<SearchResult> = {}): SearchResult {
  return { items, stories, nextBefore: null, people: [], storyMatches: [], partialIds: [], ...rest };
}

/** The line that marks the start screen: what can be searched. */
const START = "Search every story by its headline, its summary and the people and organisations it names: a person, an organisation or a place.";

/** The page's partial switch (ASK_PARTIAL), whatever it is set to: a page file may export nothing else. */
const ASKED = expect.any(Boolean);

function input() {
  return screen.getByRole("searchbox", { name: "Search stories" });
}

beforeEach(() => {
  searchEvents.mockReset().mockResolvedValue(found([]));
  fetchTrending.mockReset().mockResolvedValue([]);
  fetchFeed.mockReset().mockResolvedValue([]);
  fetchArchive.mockReset().mockResolvedValue(null);
  router.replace.mockReset();
  params.get.mockReset().mockReturnValue(null);
});

describe("Search — querying", () => {
  it("searches for what the reader typed", async () => {
    render(<SearchPage />);
    await userEvent.type(input(), "reliance jio");
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("reliance jio", undefined, ASKED));
  });

  it("runs the query in the URL without the reader typing anything", async () => {
    params.get.mockReturnValue("cve-2026-62144");
    render(<SearchPage />);
    expect(input()).toHaveValue("cve-2026-62144");
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("cve-2026-62144", undefined, ASKED));
  });

  it("does not fire a request on a single character", async () => {
    render(<SearchPage />);
    await userEvent.type(input(), "r");
    await new Promise((r) => setTimeout(r, DEBOUNCE_SETTLED));
    expect(searchEvents).not.toHaveBeenCalled();
    // Still on the start screen, not a half-committed search.
    expect(screen.getByText(START)).toBeInTheDocument();
  });

  it("writes the query back to the URL, escaped", async () => {
    render(<SearchPage />);
    await userEvent.type(input(), "tata steel");
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/search?q=tata%20steel", { scroll: false })
    );
  });

  // A slow response for a query the reader has already moved on from must not
  // land on top of the newer results.
  it("ignores a late response for an abandoned query", async () => {
    let landStale: (v: SearchResult) => void = () => {};
    searchEvents.mockImplementation((term: string) =>
      term === "old query"
        ? new Promise<SearchResult>((res) => {
            landStale = res;
          })
        : Promise.resolve(found([item({ id: "fresh", title: "Fresh result headline" })]))
    );

    render(<SearchPage />);
    await userEvent.type(input(), "old query");
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("old query", undefined, ASKED));

    await userEvent.clear(input());
    await userEvent.type(input(), "new query");
    expect(await screen.findByText("Fresh result headline")).toBeInTheDocument();

    landStale(found([item({ id: "stale", title: "Stale result headline" })]));
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.queryByText("Stale result headline")).not.toBeInTheDocument();
    expect(screen.getByText("Fresh result headline")).toBeInTheDocument();
  });
});

describe("Search — results", () => {
  it("renders each hit as a link to its story", async () => {
    searchEvents.mockResolvedValue(found([item()]));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    const link = await screen.findByRole("link", { name: /Monsoon freight corridor reopens/ });
    expect(link).toHaveAttribute("href", "/story/e1");
  });

  it("says nothing matched instead of showing a blank screen", async () => {
    searchEvents.mockResolvedValue(found([]));
    render(<SearchPage />);
    await userEvent.type(input(), "zzzqqq");
    const msg = await screen.findByText(/Nothing found for/);
    expect(msg).toHaveTextContent(/^Nothing found for “zzzqqq”\.$/);
  });

  // REGRESSION: a network failure REJECTS searchEvents, and an escaped rejection
  // left setLoading(true) — "Searching…" forever on a flaky mobile connection.
  it("stops searching when the request fails", async () => {
    searchEvents.mockRejectedValue(new Error("offline"));
    render(<SearchPage />);
    await userEvent.type(input(), "of");
    expect(screen.getByText("Searching…")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Searching…")).not.toBeInTheDocument());
  });
});

describe("Search — start screen", () => {
  it("offers real trending entities, once each, and searches the one tapped", async () => {
    fetchTrending.mockResolvedValue([
      { cast: ["Adani Group", "SEBI"] },
      { cast: ["Adani Group"] },
      { cast: [] },
    ]);
    render(<SearchPage />);

    const chip = await screen.findByRole("button", { name: "Adani Group" });
    expect(screen.getAllByRole("button", { name: "Adani Group" })).toHaveLength(1);
    expect(fetchTrending).toHaveBeenCalledWith({ limit: 6 });

    await userEvent.click(chip);
    expect(input()).toHaveValue("Adani Group");
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("Adani Group", undefined, ASKED));
  });

  // No invented suggestions (Design System v2 honesty rule): with trending down
  // there is nothing real to offer, so the start screen offers nothing — no
  // empty "In the news now" heading, no canned queries — and the box still works.
  it("offers no suggestions when trending is down, and the box still searches", async () => {
    fetchTrending.mockRejectedValue(new Error("unreachable"));
    render(<SearchPage />);
    await waitFor(() => expect(fetchTrending).toHaveBeenCalled());
    expect(screen.queryByText("In the news now")).toBeNull();
    expect(screen.queryByRole("button", { name: "RELIANCE" })).toBeNull();
    await userEvent.type(input(), "RELIANCE");
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("RELIANCE", undefined, ASKED));
  });
});

describe("Search — ways in before a query", () => {
  // The start screen offered six names and nothing else; it now lists the most
  // reported records today and the days before (2026-11-02).
  it("ranks today's most-reported records and offers the days before", async () => {
    // The strip names yesterday from the clock: pin it to the archive's own today.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-02T06:30:00Z"));
    fetchFeed.mockResolvedValue([item({ id: "a", title: "Two outlets", source_count: 2 }), item({ id: "b", title: "Nine outlets", source_count: 9 })]);
    fetchArchive.mockResolvedValue({ first_day: "2026-10-30", today: "2026-11-02", floor: 20, days: [
      { date: "2026-11-01", read: true, whole_day: true, read_from: null, read_to: null, settled: true, records: 9, multi_outlet: 4, indexable: true },
    ] });
    render(<SearchPage />);
    await waitFor(() => expect(screen.getByText("Most reported today")).toBeInTheDocument());
    const links = screen.getAllByRole("link").map((a) => a.textContent);
    expect(links.indexOf("Nine outlets")).toBeLessThan(links.indexOf("Two outlets"));
    expect(screen.getByRole("navigation", { name: "Days" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Yesterday/ })).toHaveAttribute("href", "/feed/2026-11-01");
    vi.useRealTimers();
  });
});

describe("Search — a failed request", () => {
  // REGRESSION: on a rejected searchEvents the page rendered NOTHING. `searched`
  // is set after the await so it stays false, `loading` is false, `results` is
  // empty, and a term of 2+ characters hides the start screen — every branch
  // false. The reader got a blank page with no error and no way to know why.
  it("tells the reader the search failed instead of going blank", async () => {
    searchEvents.mockRejectedValue(new Error("offline"));
    render(<SearchPage />);
    await userEvent.type(screen.getByRole("searchbox"), "reliance");

    expect(await screen.findByText(/Search is unreachable right now/i)).toBeInTheDocument();
    // And it must NOT claim the query simply had no matches — that's a lie.
    expect(screen.queryByText(/Nothing found for/)).not.toBeInTheDocument();
  });

  it("still says 'no match' when the search genuinely returned nothing", async () => {
    searchEvents.mockResolvedValue(found([]));
    render(<SearchPage />);
    await userEvent.type(screen.getByRole("searchbox"), "zzzz");

    expect(await screen.findByText(/Nothing found for/)).toBeInTheDocument();
    expect(screen.queryByText(/unreachable/i)).not.toBeInTheDocument();
  });

  // The API limits searches per address (HTTP 429): "Nothing found" would be a false statement.
  it("says the reader searched too often when the first page is rate limited", async () => {
    searchEvents.mockRejectedValue(new TooManySearches());
    render(<SearchPage />);
    await userEvent.type(screen.getByRole("searchbox"), "reliance");

    expect(await screen.findByText("Too many searches just now. Try again in a minute.")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing found for/)).not.toBeInTheDocument();
    expect(screen.queryByText(/unreachable/i)).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("reliance");
  });

  it("replaces the rate-limit line with results when a later search succeeds", async () => {
    searchEvents.mockRejectedValueOnce(new TooManySearches()).mockResolvedValue(found([item()]));
    render(<SearchPage />);
    const box = screen.getByRole("searchbox");
    await userEvent.type(box, "reliance");
    await screen.findByText(/Too many searches/);

    await userEvent.type(box, " jio");
    expect(await screen.findByText("Monsoon freight corridor reopens")).toBeInTheDocument();
    expect(screen.queryByText(/Too many searches/)).not.toBeInTheDocument();
  });

  it("clears the failure when the reader keeps typing, without clearing the box", async () => {
    // Typing MORE rather than clearing is the case that matters: emptying the
    // input resets `failed` through the short-term branch, so a test that clears
    // first passes even with the reset on the search path deleted.
    searchEvents.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(found([]));
    render(<SearchPage />);
    const box = screen.getByRole("searchbox");
    await userEvent.type(box, "reliance");
    await screen.findByText(/unreachable/i);

    await userEvent.type(box, " jio");
    // Wait for the SETTLED result first. Asserting "no error" directly races the
    // loading state: while `loading` is true the error is hidden anyway, so
    // waitFor passes on that instant and the test guards nothing.
    expect(await screen.findByText(/Nothing found for/)).toBeInTheDocument();
    expect(screen.queryByText(/unreachable/i)).not.toBeInTheDocument();
  });
});

describe("Search — the Records head counts the results", () => {
  it("counts what matched and the sources behind it, on the masthead's dateline", async () => {
    searchEvents.mockResolvedValue(found([
      item({ id: "a", source_count: 5 }),
      item({ id: "b", title: "Second hit", source_count: 3 }),
    ]));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    // Distinct mastheads across the results, not a per-row sum: two rows from
    // the same two outlets count two, and rows that predate outlet data count none.
    expect(await screen.findByText("2 results")).toBeInTheDocument();
  });

  // The API says when a further page exists (`next_before`); the count says so with a "+".
  it("prints a page with more behind it as 30+, and draws no people section it has no data for", async () => {
    searchEvents.mockResolvedValue(found(Array.from({ length: 30 }, (_, i) => item({ id: `r${i}` })), [], { nextBefore: "0~t~r29" }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    expect(await screen.findByText("30+ results")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Results" })).toBeInTheDocument();
    expect(screen.queryByText(/People and organisations/)).toBeNull();
  });

  it("Esc empties the box, and so does the Clear button", async () => {
    render(<SearchPage />);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();

    await userEvent.type(input(), "kerala");
    expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("kerala", undefined, ASKED));

    await userEvent.type(input(), "{Escape}");
    expect(input()).toHaveValue("");
    expect(await screen.findByText(START)).toBeInTheDocument();
  });

  // The strip filters what came back; the API searched everything.
  it("filters the results by sector group in place, and says so when the group is empty", async () => {
    searchEvents.mockResolvedValue(found([
      item({ id: "a", title: "Rupee slides", sector: "finance" }),
      item({ id: "b", title: "Poll result", sector: "politics" }),
    ]));
    render(<SearchPage />);
    await userEvent.type(input(), "result");
    await screen.findByRole("link", { name: /Poll result/ });
    await userEvent.click(screen.getByRole("button", { name: /Business & Markets/ }));
    expect(screen.getByRole("link", { name: /Rupee slides/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Poll result/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Sports/ }));
    expect(screen.getByText(/None of the 2 matches for “result” are in Sports/)).toBeInTheDocument();
  });

  // REGRESSION (audit 2026-09-27): Education and Civic & Safety records are
  // sector `other`; with no sector group behind the key the chip lit up and the
  // list stayed unfiltered. They filter on the subject root.
  it("filters by the Education and Civic & Safety chips too, on the subject root", async () => {
    searchEvents.mockResolvedValue(found([
      item({ id: "a", title: "Board exam postponed", sector: "other", subject_path: "education.exams" }),
      item({ id: "b", title: "Bus overturns on highway", sector: "other", subject_path: "civic" }),
    ]));
    render(<SearchPage />);
    await userEvent.type(input(), "board");
    await screen.findByRole("link", { name: /Board exam postponed/ });
    await userEvent.click(screen.getByRole("button", { name: /Education/ }));
    expect(screen.getByRole("link", { name: /Board exam postponed/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Bus overturns/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Civic & Safety/ }));
    expect(screen.getByRole("link", { name: /Bus overturns/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Board exam postponed/ })).toBeNull();
  });
});

describe("Search — matches that share a story", () => {
  // "pilot" listed 20 sibling records of the Flydubai story, four of them one
  // award (2026-10-01). The API names the stories two or more matches share.
  const story: SearchStory = {
    slug: "flydubai", label: "Captain Machchhar saves the Flydubai flight", developments: 21,
    latest_published_at: "2026-10-01T06:40:00Z", event_ids: ["rescue", "award"], boundary_status: "provisional",
  };
  const hits = [
    item({ id: "award", title: "Pilot to receive Gujarat award", sector: "politics", first_published_at: "2026-10-01T04:23:00Z" }),
    item({ id: "other", title: "Pilot training rules eased", sector: "logistics" }),
    item({ id: "rescue", title: "Pilot saves the flight", sector: "logistics", first_published_at: "2026-09-30T08:03:00Z" }),
  ];

  it("collapses them under the story, where its best match stood, in the order first reported", async () => {
    searchEvents.mockResolvedValue(found(hits, [story]));
    render(<SearchPage />);
    await userEvent.type(input(), "pilot");
    const title = await screen.findByRole("link", { name: story.label });
    expect(title).toHaveAttribute("href", "/trending/flydubai");
    const group = title.closest("li")!;
    expect(within(group).getByText("2 of 21 stories")).toBeInTheDocument();
    expect(within(group).getByText("Provisional grouping")).toBeInTheDocument();
    expect(within(group).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/trending/flydubai", "/story/rescue", "/story/award"]);
    const hrefs = within(group.closest("ol")!).getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/trending/flydubai", "/story/rescue", "/story/award", "/story/other"]);
  });

  it("is a row again when the subject strip leaves it one match", async () => {
    searchEvents.mockResolvedValue(found(hits, [story]));
    render(<SearchPage />);
    await userEvent.type(input(), "pilot");
    await screen.findByRole("link", { name: story.label });
    await userEvent.click(screen.getByRole("button", { name: /Politics/ }));
    expect(screen.queryByRole("link", { name: story.label })).toBeNull();
    expect(screen.getByRole("link", { name: /Pilot to receive Gujarat award/ })).toHaveAttribute("href", "/story/award");
  });
});

describe("Search — order", () => {
  // REGRESSION (audit 2026-09-27): the page re-sorted results most-outlets-first,
  // so the exact "Sun Pharma" record sank below market stories that merely
  // mention it. A search list keeps the order the API returned.
  it("keeps the API's order rather than re-sorting by outlet count", async () => {
    searchEvents.mockResolvedValue(found([
      item({ id: "exact", title: "Sun Pharma Chengalpattu expansion not yet implemented", source_count: 1 }),
      item({ id: "broad", title: "Pharma stocks lead the index", source_count: 6 }),
    ]));
    render(<SearchPage />);
    await userEvent.type(input(), "Sun Pharma");
    await screen.findByRole("link", { name: /Pharma stocks lead/ });
    const titles = screen.getAllByRole("link").map((a) => a.getAttribute("href")).filter((h) => h?.startsWith("/story/"));
    expect(titles).toEqual(["/story/exact", "/story/broad"]);
  });
});

describe("Search — clearing the box", () => {
  // REGRESSION: clearing WHILE a request was in flight stranded `loading` at
  // true. The effect cleanup cancels, and the in-flight `finally` is guarded by
  // `if (!cancelled)`, so nothing ever reset it — the reader sat on "Searching…"
  // forever and the start screen stayed hidden behind the same !loading gate.
  //
  // The timing is the whole bug: clear AFTER the request settles and the page
  // recovers fine, which is why this has to hold the promise open by hand.
  it("returns to the start screen when cleared mid-request", async () => {
    let release!: (v: unknown) => void;
    searchEvents.mockImplementation(() => new Promise((res) => (release = res)));

    render(<SearchPage />);
    const box = screen.getByRole("searchbox");
    await userEvent.type(box, "kerala");
    expect(await screen.findByText(/Searching/i)).toBeInTheDocument();
    // Wait past the 250ms debounce so the request is genuinely OPEN — clearing
    // before it fires is a different (and already-working) path.
    await waitFor(() => expect(searchEvents).toHaveBeenCalledWith("kerala", undefined, ASKED));

    // Reader gives up and empties the box while the request is still open.
    await userEvent.clear(box);

    await waitFor(() => expect(screen.queryByText(/Searching/i)).not.toBeInTheDocument());
    expect(screen.getByText(START)).toBeInTheDocument();

    // The abandoned response landing later must not resurrect anything.
    release(found([]));
    await waitFor(() => expect(screen.getByText(START)).toBeInTheDocument());
    expect(screen.queryByText(/Searching/i)).not.toBeInTheDocument();
  });
});

describe("Search — people and stories by name (T-037 phase 5)", () => {
  const tata = { slug: "tata-steel", name: "Tata Steel", entity_type: "company", schema_type: "Organization", aliases: [] };
  const karnataka = { slug: "karnataka", name: "Karnataka", entity_type: "government", schema_type: "GovernmentOrganization", aliases: [] };
  const session: SearchStory = {
    slug: "monsoon-session", label: "Monsoon session of Parliament", developments: 12,
    latest_published_at: "2026-12-12T06:40:00Z", event_ids: [], boundary_status: "verified",
  };

  it("draws the people and organisations named, each a link to its page, above the Results head", async () => {
    searchEvents.mockResolvedValue(found([item()], [], { people: [tata, karnataka] }));
    render(<SearchPage />);
    await userEvent.type(input(), "tata");
    expect(await screen.findByRole("link", { name: "Tata Steel" })).toHaveAttribute("href", "/entity/tata-steel");
    // A state's own name goes to its hub, as every other entity link does.
    expect(screen.getByRole("link", { name: "Karnataka" })).toHaveAttribute("href", "/state/karnataka");
    const people = screen.getByRole("heading", { name: "People and organisations" });
    const results = screen.getByRole("heading", { name: "Results" });
    expect(people.compareDocumentPosition(results) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("lists the stories whose name holds the phrase, outside the Results landmark", async () => {
    searchEvents.mockResolvedValue(found([item()], [], { storyMatches: [session] }));
    render(<SearchPage />);
    await userEvent.type(input(), "monsoon");
    const link = await screen.findByRole("link", { name: session.label });
    expect(link).toHaveAttribute("href", "/trending/monsoon-session");
    expect(within(link.closest("li")!).getByText("12 developments")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Results" })).queryByRole("link", { name: session.label })).toBeNull();
    // A story's name sits under its section's heading, a level below it.
    expect(screen.getByRole("heading", { level: 3, name: session.label })).toBeInTheDocument();
  });

  it("is not 'nothing found' when only a person matched", async () => {
    searchEvents.mockResolvedValue(found([], [], { people: [tata] }));
    render(<SearchPage />);
    await userEvent.type(input(), "tata");
    expect(await screen.findByRole("link", { name: "Tata Steel" })).toBeInTheDocument();
    expect(screen.queryByText(/Nothing found for/)).toBeNull();
  });
});

describe("Search — more results (T-037 phase 5)", () => {
  const CURSOR = "0~2026-12-10T00:00:00+00:00~r1";

  it("loads the next page under the first, and stops when there is none", async () => {
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before
        ? found([item({ id: "r2", title: "Second page row" })])
        : found([item({ id: "r1", title: "First page row" })], [], { nextBefore: CURSOR })),
    );
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    expect(await screen.findByText("1+ results")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More results" }));
    expect(await screen.findByRole("link", { name: /Second page row/ })).toBeInTheDocument();
    expect(searchEvents).toHaveBeenLastCalledWith("freight", CURSOR, ASKED);
    expect(screen.getByRole("link", { name: /First page row/ })).toBeInTheDocument();
    expect(screen.getByText("2 results")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 results shown");
    expect(screen.queryByRole("button", { name: "More results" })).toBeNull();
  });

  it("merges a story that spans pages into one group, in the order first reported", async () => {
    const story: SearchStory = {
      slug: "flydubai", label: "Captain saves the flight", developments: 9,
      latest_published_at: null, event_ids: ["b", "a"], boundary_status: "verified",
    };
    const at = (d: number) => `2026-12-0${d}T00:00:00Z`;
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before
        ? found([item({ id: "c", title: "Row c", first_published_at: at(1) }), item({ id: "d", title: "Row d", first_published_at: at(5) })],
          [{ ...story, event_ids: ["c", "d"] }])
        : found([item({ id: "a", title: "Row a", first_published_at: at(4) }), item({ id: "b", title: "Row b", first_published_at: at(2) })],
          [story], { nextBefore: CURSOR })),
    );
    render(<SearchPage />);
    await userEvent.type(input(), "pilot");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("link", { name: /Row c/ });
    const titles = screen.getAllByRole("link", { name: story.label });
    expect(titles).toHaveLength(1);
    const group = titles[0].closest("li")!;
    expect(within(group).getByText("4 of 9 developments")).toBeInTheDocument();
    expect(within(group).getAllByRole("link").map((a) => a.getAttribute("href")))
      .toEqual(["/trending/flydubai", "/story/c", "/story/b", "/story/a", "/story/d"]);
  });

  it("says a failed page failed, keeps the button, and the retry appends", async () => {
    let calls = 0;
    searchEvents.mockImplementation((_q: string, before?: string) => {
      if (!before) return Promise.resolve(found([item({ id: "r1", title: "First page row" })], [], { nextBefore: CURSOR }));
      calls += 1;
      // The retried page has a page after it, so the button stays and the alert must clear on its own.
      return calls === 1 ? Promise.reject(new Error("429"))
        : Promise.resolve(found([item({ id: "r2", title: "Second page row" })], [], { nextBefore: "1~t~r2" }));
    });
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("More results did not load");
    expect(screen.getByRole("link", { name: /First page row/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More results" }));
    expect(await screen.findByRole("link", { name: /Second page row/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    // Ready for the page after: no longer busy.
    expect(screen.getByRole("button", { name: "More results" })).toHaveAttribute("aria-busy", "false");
  });

  // A rate-limited page is not the reader's connection: retrying at once spends more of the allowance.
  it("says a rate-limited page was too many searches, keeps the button, and the retry appends", async () => {
    let calls = 0;
    searchEvents.mockImplementation((_q: string, before?: string) => {
      if (!before) return Promise.resolve(found([item({ id: "r1", title: "First page row" })], [], { nextBefore: CURSOR }));
      calls += 1;
      return calls === 1 ? Promise.reject(new TooManySearches())
        : Promise.resolve(found([item({ id: "r2", title: "Second page row" })], [], { nextBefore: "1~t~r2" }));
    });
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many searches just now. Try again in a minute.");
    expect(screen.queryByText(/check your connection/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "More results" }));
    expect(await screen.findByRole("link", { name: /Second page row/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /First page row/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves no failed-page alert over a new query's results", async () => {
    searchEvents.mockImplementation((q: string, before?: string) =>
      before ? Promise.reject(new Error("429"))
        : Promise.resolve(found([item({ id: q, title: `Row for ${q}` })], [], { nextBefore: CURSOR })),
    );
    render(<SearchPage />);
    await userEvent.type(input(), "old");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("alert");
    await userEvent.clear(input());
    await userEvent.type(input(), "new");
    expect(await screen.findByRole("link", { name: /Row for new/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  // Rows can move between two page fetches (a record updated in between): it is listed once.
  // The reader typed on while page 2 was out; it fails before the new search lands: no alert for it.
  it("ignores a page that fails after the reader typed on", async () => {
    let fail: (e: Error) => void = () => {};
    searchEvents.mockImplementation((q: string, before?: string) => {
      if (before) return new Promise<SearchResult>((_, rej) => { fail = rej; });
      return Promise.resolve(found([item({ id: q, title: `Row for ${q}` })], [], { nextBefore: CURSOR }));
    });
    render(<SearchPage />);
    await userEvent.type(input(), "gaza");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await userEvent.type(input(), " strip");
    fail(new Error("429"));
    expect(await screen.findByRole("link", { name: /Row for gaza strip/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists a row once when the next page repeats it", async () => {
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before
        ? found([item({ id: "r1", title: "First page row" }), item({ id: "r2", title: "Second page row" })])
        : found([item({ id: "r1", title: "First page row" })], [], { nextBefore: CURSOR })),
    );
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("link", { name: /Second page row/ });
    expect(screen.getAllByRole("link", { name: /First page row/ })).toHaveLength(1);
  });

  it("is busy in place and does not ask twice", async () => {
    let land: (v: SearchResult) => void = () => {};
    searchEvents.mockImplementation((_q: string, before?: string) =>
      before
        ? new Promise<SearchResult>((res) => { land = res; })
        : Promise.resolve(found([item({ id: "r1" })], [], { nextBefore: CURSOR })),
    );
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    const button = await screen.findByRole("button", { name: "More results" });
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveTextContent("Loading…");
    expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button);
    expect(searchEvents.mock.calls.filter(([, b]) => b)).toHaveLength(1);
    land(found([item({ id: "r2", title: "Second page row" })]));
    expect(await screen.findByRole("link", { name: /Second page row/ })).toBeInTheDocument();
  });

  it("drops a page that lands after the reader moved to another query", async () => {
    let land: (v: SearchResult) => void = () => {};
    searchEvents.mockImplementation((q: string, before?: string) => {
      if (before) return new Promise<SearchResult>((res) => { land = res; });
      return Promise.resolve(q === "old"
        ? found([item({ id: "r1", title: "Old first row" })], [], { nextBefore: CURSOR })
        : found([item({ id: "n1", title: "New first row" })]));
    });
    render(<SearchPage />);
    await userEvent.type(input(), "old");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await userEvent.clear(input());
    await userEvent.type(input(), "new");
    expect(await screen.findByRole("link", { name: /New first row/ })).toBeInTheDocument();
    land(found([item({ id: "r2", title: "Old second row" })]));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("link", { name: /Old second row/ })).toBeNull();
  });
});

describe("Search — matches holding most of the words (T-037 phase 3d)", () => {
  const LABEL = "Matching most of your words";
  const CURSOR = "5~2026-12-10T00:00:00+00:00~p1";
  const region = () => screen.getByRole("region", { name: LABEL });
  const every = item({ id: "w1", title: "Every word row" });
  const some = item({ id: "p1", title: "Some words row" });

  it("lists a partial match under its own label, below and outside the every-word list", async () => {
    searchEvents.mockResolvedValue(found([every, some], [], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight corridor rail");
    const row = await screen.findByRole("link", { name: /Some words row/ });
    expect(within(region()).getByRole("link", { name: /Some words row/ })).toBe(row);
    const top = screen.getByRole("link", { name: /Every word row/ });
    expect(within(region()).queryByRole("link", { name: /Every word row/ })).toBeNull();
    expect(top.closest("ol")!.contains(row)).toBe(false);
    expect(top.compareDocumentPosition(region()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Beside the Results landmark, not inside it under a head of the same level; each head counts its own rows.
    expect(within(screen.getByRole("region", { name: "Results" })).queryByRole("region", { name: LABEL })).toBeNull();
    expect(screen.getAllByText("1 result")).toHaveLength(2);
    expect(within(region()).getByText("1 result")).toBeInTheDocument();
  });

  it("draws no region when no partial rows came back", async () => {
    searchEvents.mockResolvedValue(found([every], [], { nextBefore: CURSOR }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("link", { name: /Every word row/ });
    expect(screen.queryByRole("region", { name: LABEL })).toBeNull();
    expect(screen.queryByText(LABEL)).toBeNull();
  });

  // partial_timed_out: the API answers a short every-word page and no partial ids; the reader sees only that page.
  it("draws no region and no error when the partial lookup timed out", async () => {
    searchEvents.mockResolvedValue(found([every]));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("link", { name: /Every word row/ });
    expect(screen.queryByRole("region", { name: LABEL })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/No story has every word|Nothing found|unreachable/)).toBeNull();
    expect(screen.getByText("1 result")).toBeInTheDocument();
  });

  it("asks for partial rows on every page it asks for", async () => {
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before ? found([item({ id: "w2", title: "Second every row" })]) : found([every], [], { nextBefore: CURSOR })));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("link", { name: /Second every row/ });
    const [first, more] = searchEvents.mock.calls;
    expect(first).toEqual(["freight", undefined, true]);
    expect(more).toEqual(["freight", CURSOR, true]);
  });

  // Exactly 30 every-word matches: the server's partial lookup only fills the 31st lookahead row, so page 1
  // carries no partial ids and a cursor; the partial rows come with More results or never.
  it("shows the partial rows More results brings after a full every-word first page", async () => {
    const thirty = Array.from({ length: 30 }, (_, i) => item({ id: `w${i}`, title: `Every row ${i}` }));
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before ? found([some], [], { partialIds: ["p1"], nextBefore: "5~2026-12-09T00:00:00+00:00~p2" })
        : found(thirty, [], { nextBefore: CURSOR })));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    expect(await screen.findByText("30+ results")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More results" }));
    expect(within(await screen.findByRole("region", { name: LABEL })).getByRole("link", { name: /Some words row/ })).toBeInTheDocument();
    expect(searchEvents).toHaveBeenLastCalledWith("freight", CURSOR, true);
    // The every-word list is complete and no further page is asked: no +. The partial tier's cursor keeps one.
    expect(screen.getByText("30 results")).toBeInTheDocument();
    expect(within(region()).getByText("1+ results")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More results" })).toBeNull();
  });

  // A cursor in the partial tier needs partial=true; once a partial row has arrived no further page is asked.
  // The every-word list is then complete (no +), but the cursor says more partial rows exist (+).
  it("offers no More results once a partial row has arrived; only the partial count keeps its +", async () => {
    searchEvents.mockResolvedValue(found([every, some], [], { partialIds: ["p1"], nextBefore: CURSOR }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    expect(screen.queryByRole("button", { name: "More results" })).toBeNull();
    expect(screen.getByText("1 result")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Results" })).queryByText(/\+/)).toBeNull();
    expect(within(region()).getByText("1+ results")).toBeInTheDocument();
  });

  // The ruling: a labelled divider (the section rule, an Anek eyebrow), never the display head full matches get.
  it("labels the partial rows with an eyebrow under the section rule, not a Results-style head", async () => {
    searchEvents.mockResolvedValue(found([every, some], [], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    const head = screen.getByRole("heading", { level: 2, name: LABEL });
    expect(head).toHaveClass("p-eyebrow");
    expect(head).not.toHaveClass("p-sechead__title");
    expect(head.parentElement).toHaveClass("p-sechead");
    expect(screen.getByRole("heading", { name: "Results" })).toHaveClass("p-sechead__title");
    const count = within(region()).getByText("1 result");
    expect(count).toHaveClass("p-count");
    expect(head.contains(count)).toBe(false);
  });

  it("never groups a story across the label: one of each is two plain rows", async () => {
    const story: SearchStory = {
      slug: "rail", label: "The rail corridor story", developments: 8,
      latest_published_at: null, event_ids: ["w1", "p1"], boundary_status: "verified",
    };
    searchEvents.mockResolvedValue(found([every, some], [story], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    expect(screen.queryByRole("link", { name: story.label })).toBeNull();
    expect(within(region()).getByRole("link", { name: /Some words row/ })).toBeInTheDocument();
    expect(within(region()).queryByRole("link", { name: /Every word row/ })).toBeNull();
  });

  it("keeps a story's every-word group above, and its partial row in the region", async () => {
    const at = (d: number) => `2026-12-0${d}T00:00:00Z`;
    const rows = ["a", "b", "c"].map((id, i) => item({ id, title: `Every row ${id}`, first_published_at: at(i + 1) }));
    const story: SearchStory = {
      slug: "rail", label: "The rail corridor story", developments: 8,
      latest_published_at: null, event_ids: ["a", "b", "c", "p1"], boundary_status: "verified",
    };
    searchEvents.mockResolvedValue(found([...rows, some], [story], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    const title = await screen.findByRole("link", { name: story.label });
    expect(within(title.closest("li")!).getByText("3 of 8 developments")).toBeInTheDocument();
    expect(within(region()).queryByRole("link", { name: story.label })).toBeNull();
    expect(within(region()).getByRole("link", { name: /Some words row/ })).toBeInTheDocument();
  });

  it("says no story has every word when only partial rows came back, not 'Nothing found'", async () => {
    searchEvents.mockResolvedValue(found([some], [], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight rail");
    expect(await screen.findByText("No story has every word of “freight rail”.")).toBeInTheDocument();
    expect(within(region()).getByRole("link", { name: /Some words row/ })).toBeInTheDocument();
    expect(screen.queryByText(/Nothing found for/)).toBeNull();
    // The line above says it: the Results head prints no "0 results" over a list of results.
    expect(screen.queryByText("0 results")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/^0 results shown, 1 matching most of your words$/);
  });

  // The strip emptying the every-word list reads as it does with no partial rows: the subject holds none of them.
  it("says the subject holds none of the every-word matches when only partial rows remain in it", async () => {
    searchEvents.mockResolvedValue(found(
      [item({ id: "w1", title: "Every word row", sector: "finance" }), item({ id: "w2", title: "Second every row", sector: "finance" }),
        item({ id: "p1", title: "Some words row", sector: "politics" })],
      [], { partialIds: ["p1"] },
    ));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    await userEvent.click(screen.getByRole("button", { name: /Politics/ }));
    expect(screen.queryByRole("link", { name: /Every word row/ })).toBeNull();
    expect(screen.getByText(/None of the 2 matches for “freight” are in Politics/)).toBeInTheDocument();
    expect(within(region()).getByRole("link", { name: /Some words row/ })).toBeInTheDocument();
    expect(screen.queryByText(/No story has every word/)).toBeNull();
  });

  it("still says the subject holds none of the matches when the strip hides every partial-only row", async () => {
    searchEvents.mockResolvedValue(found(
      [item({ id: "p1", title: "Some words row", sector: "politics" }), item({ id: "p2", title: "Another some row", sector: "politics" })],
      [], { partialIds: ["p1", "p2"] },
    ));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    await userEvent.click(screen.getByRole("button", { name: /Business & Markets/ }));
    // One sentence, counting the rows it speaks of: there are no every-word matches to count.
    expect(screen.getByText(/^No story has every word of “freight”; none of the 2 matching most of them are in Business/)).toBeInTheDocument();
    expect(screen.queryByText(/None of the/)).toBeNull();
  });

  it("removes the region when the subject strip hides every partial row", async () => {
    searchEvents.mockResolvedValue(found(
      [item({ id: "w1", title: "Every word row", sector: "finance" }), item({ id: "p1", title: "Some words row", sector: "politics" })],
      [], { partialIds: ["p1"] },
    ));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    await userEvent.click(screen.getByRole("button", { name: /Business & Markets/ }));
    expect(screen.getByRole("link", { name: /Every word row/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: LABEL })).toBeNull();
  });

  it("clears the region on a new query", async () => {
    searchEvents.mockImplementation((q: string) =>
      Promise.resolve(q === "old" ? found([every, some], [], { partialIds: ["p1"] })
        // The new query's every-word row shares an id with the old partial one: it must not inherit the label.
        : found([item({ id: "p1", title: "New every word row" })])));
    render(<SearchPage />);
    await userEvent.type(input(), "old");
    await screen.findByRole("region", { name: LABEL });
    // Typing on, not clearing: an emptied box resets through the short-query branch and would hide a leak.
    await userEvent.type(input(), " new");
    expect(await screen.findByRole("link", { name: /New every word row/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: LABEL })).toBeNull();
  });

  // A row the API repeats on a later page and lists there as partial was already held as an every-word row.
  it("keeps a held every-word row where it is when a later page repeats it as partial", async () => {
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before ? found([every, some], [], { partialIds: ["w1", "p1"] }) : found([every], [], { nextBefore: CURSOR })));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("region", { name: LABEL });
    expect(within(region()).queryByRole("link", { name: /Every word row/ })).toBeNull();
    expect(screen.getAllByText("1 result")).toHaveLength(2);
    expect(screen.queryByText(/No story has every word/)).toBeNull();
  });

  // The button unmounts once partial rows arrive; its focus goes to their head, not to <body>.
  it("moves the focus to the partial head when More results brings partial rows", async () => {
    searchEvents.mockImplementation((_q: string, before?: string) =>
      Promise.resolve(before ? found([some], [], { partialIds: ["p1"] }) : found([every], [], { nextBefore: CURSOR })));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByRole("region", { name: LABEL });
    await waitFor(() => expect(screen.getByRole("heading", { name: LABEL })).toHaveFocus());
  });

  it("leaves the focus in the box when the first page brings partial rows", async () => {
    searchEvents.mockResolvedValue(found([every, some], [], { partialIds: ["p1"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    await new Promise((r) => setTimeout(r, 50));
    expect(input()).toHaveFocus();
  });

  it("leaves the focus where the reader moved it while More results loaded", async () => {
    let land: (v: SearchResult) => void = () => {};
    searchEvents.mockImplementation((_q: string, before?: string) =>
      before ? new Promise<SearchResult>((res) => { land = res; }) : Promise.resolve(found([every], [], { nextBefore: CURSOR })));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    const link = screen.getByRole("link", { name: /Every word row/ });
    link.focus();
    land(found([some], [], { partialIds: ["p1"] }));
    await screen.findByRole("region", { name: LABEL });
    await new Promise((r) => setTimeout(r, 50));
    expect(link).toHaveFocus();
  });

  // A live region that mounts already holding its text is often not read; this one is there before the query.
  it("keeps one status region mounted from the start and changes only its text", async () => {
    searchEvents.mockResolvedValue(found([every, some], [], { partialIds: ["p1"] }));
    render(<SearchPage />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/^$/);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/^1 result shown, 1 matching most of your words$/);
  });

  it("announces both counts in plain words", async () => {
    searchEvents.mockResolvedValue(found([every, some, item({ id: "p2", title: "Another some row" })], [], { partialIds: ["p1", "p2"] }));
    render(<SearchPage />);
    await userEvent.type(input(), "freight");
    await screen.findByRole("region", { name: LABEL });
    expect(screen.getByRole("status")).toHaveTextContent(/^1 result shown, 2 matching most of your words$/);
  });
});
