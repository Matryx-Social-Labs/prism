import { beforeAll, afterAll, afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StoryView } from "@/components/StoryView";
import { arrivedByTraversal } from "@/lib/nav";
import type { EventDetail } from "@/lib/api";

const { fetchTrendingStory, fetchStoryDevelopments } = vi.hoisted(() => ({ fetchTrendingStory: vi.fn(), fetchStoryDevelopments: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/story/e1", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []), fetchTrendingStory, fetchStoryDevelopments };
});
vi.mock("@/lib/lenses", () => ({
  useLenses: () => [{ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }],
  lensMeta: () => ({ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }),
}));

const src = (id: string, published_at: string | null) => ({
  article_id: id, source_name: "The Hindu", source_slug: "hindu", url: "https://x.test/a", title: "A report", published_at, funding: null,
});

const current = crypto.randomUUID();
const earlier = crypto.randomUUID();

function event(over: Partial<EventDetail> = {}): EventDetail {
  return {
    id: current,
    title: "A story",
    summary: "A summary.",
    sector: "finance",
    subsector: null,
    image_url: null,
    regions: [],
    occurred_at: "2026-09-04T18:00:00Z",
    last_updated_at: "2026-09-10T00:00:00Z",
    projection: {},
    lens_briefs: { reader: "The reader take." },
    lens_points: {},
    available_lenses: ["reader"],
    coverage: { origins: { IN: 6, US: 2 }, unknown: 0 },
    entities: [],
    sources: [src("a1", "2026-09-04T19:55:00Z"), src("a2", "2026-09-03T10:00:00Z")],
    perspectives: [],
    impacts: [],
    claims: [],
    ...over,
  } as unknown as EventDetail;
}

beforeEach(() => {
  localStorage.clear();
  fetchStoryDevelopments.mockReset();
  fetchTrendingStory.mockReset().mockResolvedValue(null);
});

describe("the record — the header", () => {
  it("answers how current and how supported before anything else: updated · subject, then the coverage line", () => {
    render(<StoryView event={event()} />);
    const meta = document.querySelector("header .meta-line")!;
    expect(meta.textContent).toMatch(/Updated/);
    expect(meta.textContent).toMatch(/Business & Markets/);
    // Two reports from one masthead: the coverage line counts outlets AND reports.
    expect(document.querySelector("#sources")!.textContent).toMatch(/1 outlet · 2 reports/);
  });

  it("prints the count out of the monitored set, links the set, and says when it was last read", () => {
    const checked = new Date(Date.now() - 5 * 60_000).toISOString();
    render(<StoryView event={event({ monitored_outlets: 27 })} checkedAt={checked} />);
    // Never "1 outlet" as if that were everyone who covered it.
    const denominator = screen.getByRole("link", { name: "1 of the 27 outlets Prism reads" });
    expect(denominator).toHaveAttribute("href", "/sources");
    expect(document.querySelector("#sources")!.textContent).toMatch(/1 of the 27 outlets Prism reads · 2 reports.* · checked 5m ago/);
  });

  it("marks a corrected record in its header and prints the correction", () => {
    render(<StoryView event={event({ corrections: [{ created_at: "2026-09-24T06:00:00Z", reason: "prism_error", note: "The headline named the wrong district." }] })} />);
    expect(screen.getByText("Corrected 24 Sept")).toBeInTheDocument();
    expect(screen.getByText("The headline named the wrong district.")).toBeInTheDocument();
  });

  it("ends with the structured ways to report a problem, addressed to this record", () => {
    render(<StoryView event={event()} />);
    const links = within(screen.getByRole("list", { name: "Report a problem" })).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["A fact is wrong", "A quote is not in the article", "An outlet says something different", "An outlet that covered this is missing"]);
    // The complaint form, prefilled with the kind and this record (IT Rules grievance, api/routes/grievances.py).
    const href = new URL(links[0].getAttribute("href")!, "https://www.readprism.news");
    expect(href.pathname).toBe("/grievance");
    expect(href.searchParams.get("kind")).toBe("A fact is wrong");
    expect(href.searchParams.get("record")).toMatch(/^\/story\/./);
  });

  it("says so when there is one source, in words — never colour alone", () => {
    render(<StoryView event={event({ sources: [src("a1", "2026-09-04T19:55:00Z")] })} />);
    expect(screen.getByText("One source so far")).toBeInTheDocument();
    expect(document.querySelector("#sources")!.textContent).toMatch(/1 outlet · 1 report/);
  });

  it("sends the reader back to /feed — never to /, which is the landing for a first visitor", () => {
    render(<StoryView event={event()} />);
    for (const a of [...screen.getAllByRole("link", { name: "Back" }), ...screen.getAllByRole("link", { name: /^Today$/ })]) {
      expect(a).toHaveAttribute("href", "/feed");
    }
  });

  it("keeps one Share action in the record bar at every width", () => {
    render(<StoryView event={event()} />);
    expect(screen.getAllByRole("button", { name: /share this story/i })).toHaveLength(1);
  });

  it("offers the lenses as one segmented control, with keys announced on desktop", () => {
    render(<StoryView event={event()} />);
    const tabs = screen.getAllByRole("tablist", { name: /^reading$/i });
    expect(tabs).toHaveLength(1);
    expect(within(tabs[0]).getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("the record — retired sections (D4) and Why it matters", () => {
  // The route and the passenger list are the perspectives, counted and verbatim.
  // A payload that still carries the LLM cards must not revive them. The
  // impacts, though, are back as "So what": extracted per report, direction
  // as an arrow, horizon in mono.
  it("renders no Perspectives cards; renders the impacts as Why it matters", () => {
    render(
      <StoryView
        event={event({
          perspectives: [{ label: "Access won", origin_country: "IN", summary: "A model's summary.", article_ids: ["a1"] }],
          impacts: [{ id: "i1", entity_name: "Someone", effect: "loses", direction: "negative", horizon: "weeks", confidence: 0.5, parent_impact_id: null }],
        })}
      />,
    );
    expect(screen.queryByText("Perspectives")).toBeNull();
    expect(screen.queryByText("A model's summary.")).toBeNull();
    expect(screen.queryByText("What to expect")).toBeNull();
    expect(screen.getByRole("heading", { name: /Why it matters/ })).toBeInTheDocument();
    expect(screen.getByText("Someone")).toBeInTheDocument();
    expect(screen.getByText("loses")).toBeInTheDocument();
    expect(screen.getByLabelText("negative")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Perspectives|What to expect/ })).toBeNull();
  });

  it("prints where the reports were filed from, and single origin when the record says so", () => {
    render(<StoryView event={event({ coverage: { origins: { IN: 3 }, unknown: 0, single_origin: true } })} />);
    expect(screen.getByText(/All filed from/)).toBeInTheDocument();
    expect(screen.getByText("Single origin")).toBeInTheDocument();
  });
});

const story = {
  id: crypto.randomUUID(), slug: "s", canonical_slug: "s", status: "active", indexable: true,
  boundary_status: "verified", next_before: null, timeline_cast: [], branches: null,
  developments: [
    { id: current, title: "A story", first_published_at: "2026-09-04T00:00:00Z", is_current: false },
    { id: earlier, title: "How it started", first_published_at: "2026-09-01T00:00:00Z", is_current: true },
  ],
  counts: { days: 4, developments: 2, outlets: 3, languages: 1 },
};

describe("the record — the route", () => {
  const paged = { ...story, next_before: "cursor", developments: story.developments.slice(0, 1) };

  function expectStandalone() {
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(document.querySelector('#route, a[href="#route"]')).toBeNull();
    expect(screen.queryByText(/Verified record|Provisional grouping|How it unfolded|You are here|The whole story|developments/i)).toBeNull();
  }

  it("asks the owner of the arc — /trending/{slug} — and prints its developments", async () => {
    fetchTrendingStory.mockResolvedValue(story);
    render(<StoryView event={event({ story_slug: "s" })} />);
    expect(fetchTrendingStory).toHaveBeenCalledWith("s", { signal: expect.any(AbortSignal) });
    expect(await screen.findByText("Verified record")).toBeInTheDocument();
    const route = await screen.findByRole("region", { name: /how it unfolded/i });
    expect(within(route).getByRole("link", { name: /How it started/ })).toHaveAttribute("href", `/story/${earlier}`);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    expect(within(screen.getByRole("complementary", { name: "On this story" })).getByRole("link", { name: /^How it unfolded/ })).toHaveAttribute("href", "#route");
  });

  it("centres a long verified route on this event and keeps every development reachable", async () => {
    const members = [1, 2, 3, 4, 5].map((n) => ({
      id: n === 3 ? current : crypto.randomUUID(), title: String(n), first_published_at: new Date(n * 1000).toISOString(),
    }));
    fetchTrendingStory.mockResolvedValue({ ...story, counts: { developments: members.length }, developments: members });
    render(<StoryView event={event({ story_slug: "s" })} />);
    const route = await screen.findByRole("region", { name: "How it unfolded" });
    expect(within(route).getAllByRole("listitem")).toHaveLength(3);
    expect(within(route).getByText("You are here").closest("li")).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: /Timeline · 3 of 5/ })).toBeInTheDocument();
    route.scrollIntoView = vi.fn();
    fireEvent.click(within(route).getByRole("button", { name: "View all 5 developments" }));
    expect(route).toHaveFocus();
    expect(within(route).getAllByRole("listitem")).toHaveLength(5);
    expect(within(route).getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/story/"))
      .map((a) => a.getAttribute("href"))).toEqual(members.filter((m) => m.id !== current).map((m) => `/story/${m.id}`));
  });

  it("shows no route section and no Route anchor when the ticket carries no slug", async () => {
    render(<StoryView event={event()} />);
    expect(await screen.findByText("The reader take.")).toBeInTheDocument();
    expect(fetchTrendingStory).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: /how it unfolded/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /How it unfolded|Provisional grouping/ })).toBeNull();
  });

  it("keeps navigation, badge, title and counts off until the open event and membership are confirmed", async () => {
    let finish!: (page: unknown) => void;
    fetchTrendingStory.mockResolvedValueOnce(paged).mockResolvedValueOnce(story);
    fetchStoryDevelopments.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    render(<StoryView event={event({ id: earlier, story_slug: "s" })} />);
    await waitFor(() => expect(fetchStoryDevelopments).toHaveBeenCalled());
    expectStandalone();
    await act(async () => finish({ developments: [story.developments[1]], next_before: null }));
    expect(screen.getByText("Verified record")).toBeInTheDocument();
    expect(screen.getByText("You are here").closest("li")).toHaveTextContent("How it started");
    expect(document.querySelector("#route")).toHaveTextContent("2 developments");
    expect(document.querySelectorAll('a[href="#route"]')).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Timeline · 1 of 2/ })).toBeInTheDocument();
  });

  it("drops a settled route on a same-slug event switch and ignores a late page after a failed switch", async () => {
    let finish!: (page: unknown) => void;
    fetchTrendingStory.mockResolvedValueOnce(story).mockResolvedValueOnce(paged).mockRejectedValueOnce(new Error("503"));
    fetchStoryDevelopments.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    const { rerender } = render(<StoryView event={event({ story_slug: "s" })} />);
    await screen.findByText("Verified record");
    rerender(<StoryView event={event({ id: earlier, story_slug: "s" })} />);
    expectStandalone();
    await waitFor(() => expect(fetchStoryDevelopments).toHaveBeenCalled());
    rerender(<StoryView event={event({ story_slug: "other" })} />);
    expect(fetchStoryDevelopments.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => finish({ developments: [story.developments[1]], next_before: null }));
    expect(fetchTrendingStory).toHaveBeenCalledTimes(3);
    expectStandalone();
    expect(document.querySelector('a[href^="/trending/"]')).toBeNull();
  });

  it("keeps the record readable if an older page fails even when the open record was on page one", async () => {
    fetchTrendingStory.mockResolvedValue(paged);
    fetchStoryDevelopments.mockRejectedValue(new Error("503"));
    render(<StoryView event={event({ story_slug: "s" })} />);
    await waitFor(() => expect(fetchStoryDevelopments).toHaveBeenCalled());
    expectStandalone();
    expect(screen.getByText("The reader take.")).toBeInTheDocument();
  });

  it("renders a provisional group as a provisional grouping without a route or chronology", async () => {
    fetchTrendingStory.mockResolvedValue({ ...story, boundary_status: "provisional", indexable: false });
    render(<StoryView event={event({ story_slug: "s" })} />);
    expect((await screen.findAllByText("Provisional grouping")).length).toBeGreaterThan(0);
    const coverage = await screen.findByRole("region", { name: /^provisional grouping$/i });
    expect(within(coverage).getByText("These reports may belong together. Prism has not confirmed an order of events.")).toBeInTheDocument();
    expect(within(coverage).queryByRole("list")).toBeNull();
    expect(screen.queryByText(/You are here|developments/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    expect(within(screen.getByRole("complementary", { name: "On this story" })).getByRole("link", { name: "Provisional grouping" })).toHaveAttribute("href", "#route");
  });
});

describe("returning to a record", () => {
  const members = Array.from({ length: 6 }, (_, i) => ({
    id: i === 1 ? current : crypto.randomUUID(), title: String(i), first_published_at: new Date(i * 1000).toISOString(),
  }));
  const full = { ...story, counts: { developments: members.length }, developments: members };
  const origin = event({ story_slug: story.slug });
  const target = members.at(-1)!;
  const path = `/story/${current}?from=reading`;

  afterEach(() => {
    history.replaceState(null, "", "/");
    arrivedByTraversal();
  });

  it("waits for verified rows before restoring the expanded target, focus and viewport offset", async () => {
    history.replaceState({ prismInternal: true }, "", path);
    fetchTrendingStory.mockResolvedValueOnce(full);
    const first = render(<StoryView event={origin} />);
    const route = await screen.findByRole("region", { name: "How it unfolded" });
    route.scrollIntoView = vi.fn();
    expect(within(route).queryByRole("link", { name: target.title })).toBeNull();
    fireEvent.click(within(route).getByRole("button", { name: /View all/ }));
    const row = within(route).getByRole("link", { name: target.title });
    vi.spyOn(row, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 250));
    // Let the capture listener run before the router takes the link.
    row.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(row, { metaKey: true });
    expect(history.state.prismRecordRow).toBeUndefined();
    fireEvent.click(row);
    const saved = history.state;
    expect(saved.prismInternal).toBe(true);
    expect(saved.prismRecordRow).toMatchObject({ expanded: true, target: target.id, top: 250 });
    first.unmount();

    let finish!: (value: typeof full) => void;
    fetchTrendingStory.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    history.replaceState(saved, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
    vi.spyOn(HTMLAnchorElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 850 - window.scrollY));
    render(<StoryView event={origin} />);
    expect(document.getElementById("route")).toBeNull();
    expect(window.scrollY).toBe(0);
    await act(async () => finish(full));
    const back = screen.getByRole("link", { name: target.title });
    expect(back).toHaveFocus();
    expect(back.getBoundingClientRect().top).toBe(250);
    expect(history.state.prismInternal).toBe(true);
  });

  it.each([2, 5])("retains a folded selection at index %i, expanding only if it moved outside the preview", async (index) => {
    const member = members[index];
    const anchor = { event: current, story: story.id, target: member.id, top: 0, expanded: false };
    history.replaceState({ prismRecordRow: anchor }, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
    fetchTrendingStory.mockResolvedValueOnce(full);
    render(<StoryView event={origin} />);
    const route = await screen.findByRole("region", { name: "How it unfolded" });
    expect(within(route).getAllByRole("listitem")).toHaveLength(index === 2 ? 3 : members.length);
    expect(within(route).getByRole("link", { name: member.title })).toHaveFocus();
  });

  it.each(["fresh", "wrong story", "missing member", "interrupted"])("discards an inapplicable timeline anchor on %s", async (reason) => {
    const anchor = {
      event: current, story: reason === "wrong story" ? crypto.randomUUID() : story.id,
      target: reason === "missing member" ? crypto.randomUUID() : target.id, top: 250, expanded: true,
    };
    history.replaceState({ prismRecordRow: anchor, prismInternal: true }, "", path);
    if (reason !== "fresh") window.dispatchEvent(new PopStateEvent("popstate"));
    fetchTrendingStory.mockResolvedValueOnce(full);
    render(<StoryView event={origin} />);
    if (reason === "interrupted") fireEvent.wheel(window);
    const route = await screen.findByRole("region", { name: "How it unfolded" });
    expect(within(route).getAllByRole("listitem")).toHaveLength(3);
    expect(history.state.prismRecordRow).toBeNull();
    expect(history.state.prismInternal).toBe(true);
    expect(window.scrollY).toBe(0);
  });

  it("jumps to a correction without creating an entry or dropping the Back marker", () => {
    history.replaceState({ prismInternal: true }, "", path);
    const length = history.length;
    render(<StoryView event={event({ corrections: [{ created_at: event().last_updated_at, reason: "prism_error", note: "" }] })} />);
    const link = screen.getByRole("link", { name: /^Corrected/ });
    expect(link).toHaveAttribute("href", "#history");
    const section = document.getElementById("history")!;
    section.scrollIntoView = vi.fn();
    const modified = vi.fn((e: MouseEvent) => {
      const handled = e.defaultPrevented;
      e.preventDefault();
      return handled;
    });
    document.addEventListener("click", modified, { once: true });
    fireEvent.click(link, { ctrlKey: true });
    expect(modified).toHaveReturnedWith(false);
    expect(section.scrollIntoView).not.toHaveBeenCalled();
    expect(fireEvent.click(link)).toBe(false);
    expect(section).toHaveFocus();
    expect(section.scrollIntoView).toHaveBeenCalledOnce();
    expect(location.pathname + location.search + location.hash).toBe(path);
    expect(history.length).toBe(length);
    expect(history.state.prismInternal).toBe(true);
  });

  it("keeps coverage current after a jump when the brief and sources share a top edge", () => {
    render(<StoryView event={event()} />);
    const sources = document.getElementById("sources")!;
    sources.scrollIntoView = vi.fn();
    fireEvent.click(screen.getByRole("button", { name: /1 outlet$/ }));
    expect(sources).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    expect(document.querySelector("#record-sections aside [aria-current]")).toHaveAttribute("href", "#sources");
  });
});

describe("the record — the reports", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  });
  afterAll(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });
  it("groups editions under one masthead and opens the complete numbered report sheet", () => {
    const many = Array.from({ length: 12 }, (_, i) => src(`a${i + 1}`, "2026-09-04T19:55:00Z"));
    render(<StoryView event={event({ sources: many })} />);
    const evidence = screen.getByRole("region", { name: "Who reported it" });
    expect(within(evidence).getByText("Other reports (11)", { selector: "summary" })).toBeVisible();
    fireEvent.click(within(evidence).getByRole("button", { name: "All 12 reports" }));
    const sheet = screen.getByRole("dialog", { name: "All reports" });
    expect(within(sheet).getAllByText("A report")).toHaveLength(12);
    expect(within(sheet).getByText("[12]")).toBeVisible();
  });

  it("resets the report fold, menu, media and reading together on a different event", () => {
    const sources = Array.from({ length: 9 }, (_, i) => ({ ...src(String(i), null), image_url: "https://x.test/photo" }));
    const { rerender } = render(<StoryView event={event({ sources })} />);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    fireEvent.click(screen.getByRole("button", { name: "All 9 reports" }));
    expect(screen.getByRole("dialog", { name: "All reports" })).toBeVisible();
    expect(screen.getByRole("figure")).toBeInTheDocument();
    expect(screen.getByText("The reader take.")).toBeInTheDocument();
    rerender(<StoryView event={event({ id: earlier, sources: sources.map((s) => ({ ...s, image_url: null })), lens_briefs: { reader: earlier } })} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "All 9 reports" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sections and navigation" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("figure")).toBeNull();
    expect(screen.queryByText("The reader take.")).toBeNull();
    expect(screen.getByText(earlier)).toBeInTheDocument();
  });

  it("keeps a text opening without evidence and makes no single-source claim", () => {
    render(<StoryView event={event({ sources: [], image_url: "https://x.test/uncredited" })} />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("figure")).toBeNull();
    expect(screen.queryByText("One source so far")).toBeNull();
    expect(screen.getByText("No reports available.")).toBeInTheDocument();
  });

  it("lists what changed newest first, folded past five, each with its outlet and time", async () => {
    const many = Array.from({ length: 7 }, (_, i) => src(`a${i + 1}`, `2026-09-0${(i % 7) + 1}T10:00:00Z`));
    render(<StoryView event={event({ sources: many })} />);
    const changed = screen.getByRole("region", { name: /latest reports/i });
    const items = within(changed).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    // a7 is newest (07 Sept) and leads
    expect(within(items[0]).getByText("[7]")).toBeInTheDocument();
    const { default: userEvent } = await import("@testing-library/user-event");
    await userEvent.click(within(changed).getByRole("button", { name: "Show all 7" }));
    expect(within(changed).getAllByRole("listitem")).toHaveLength(7);
  });
});


describe("the record — the section nav reads in page order", () => {
  it("lists the brief, verified route, coverage and remaining sections in document order", async () => {
    fetchTrendingStory.mockResolvedValue(story);
    render(<StoryView event={event({
      story_slug: "s",
      claims: [{ speaker: "A", languages: [], claims: [{ id: "c1", quote_text: "q", quote_start: 0, quote_end: 1, article_id: "a1", source_name: "The Hindu", url: null, published_at: null, context_before: "", context_after: "", also_in: [], translated: false, speech: "direct" }] }],
      impacts: [{ id: "i1", entity_name: "Someone", effect: "loses", direction: "negative", horizon: "weeks", confidence: 0.5, parent_impact_id: null }],
    })} />);
    await screen.findByText("Verified record");
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    const nav = screen.getByRole("complementary", { name: "On this story" });
    const hrefs = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["#lens-brief", "#route", "#sources", "#changed", "#said", "#so-what", "#ask"]);
    // and the sections themselves come in that order on the page
    const ids = [...document.querySelectorAll("section[id]")].map((s) => s.id).filter((id) => hrefs.includes(`#${id}`));
    expect(ids).toEqual(["lens-brief", "route", "sources", "changed", "said", "so-what", "ask"]);
  });
});
