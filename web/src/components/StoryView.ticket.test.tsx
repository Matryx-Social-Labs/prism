import { beforeAll, afterAll, afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { resizeObservers } from "../../vitest.setup";
import { StoryRoute } from "@/components/StoryRoute";
import { resolveStory } from "@/lib/storyMembership";
import { StoryView } from "@/components/StoryView";
import { arrivedByTraversal } from "@/lib/nav";
import { fetchVersions, type EventDetail } from "@/lib/api";

const { fetchTrendingStory, fetchStoryDevelopments } = vi.hoisted(() => ({ fetchTrendingStory: vi.fn(), fetchStoryDevelopments: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/story/e1", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchVersions: vi.fn(), fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []), fetchTrendingStory, fetchStoryDevelopments };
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

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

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
    expect(document.querySelector(".record-provenance")!.textContent).toMatch(/1 outlet · 2 reports/);
  });

  it("prints the count out of the monitored set, links the set, and says when it was last read", () => {
    const checked = new Date(Date.now() - 5 * 60_000).toISOString();
    render(<StoryView event={event({ monitored_outlets: 27 })} checkedAt={checked} />);
    // Never "1 outlet" as if that were everyone who covered it.
    const denominator = screen.getByRole("link", { name: "1 of the 27 outlets Prism reads" });
    expect(denominator).toHaveAttribute("href", "/sources");
    expect(document.querySelector(".record-provenance")!.textContent).toMatch(/1 of the 27 outlets Prism reads · 2 reports.* · checked 5m ago/);
  });

  it("keeps the dated correction and reason inline without adding a hero action", () => {
    render(<StoryView event={event({ corrections: [{ created_at: "2026-09-24T06:00:00Z", reason: "prism_error", note: "The headline named the wrong district." }] })} />);
    expect(document.querySelector(".record-hero")).not.toHaveTextContent(/Corrected/);
    const correction = within(document.getElementById("history")!);
    expect(correction.getByRole("heading", { name: "Correction" })).toBeVisible();
    expect(correction.getByText("24 Sept")).toHaveAttribute("datetime", "2026-09-24T06:00:00Z");
    expect(correction.getByText(/Prism corrected its own error/)).toBeVisible();
    expect(correction.getByText("The headline named the wrong district.")).toBeVisible();
  });

  it("retains current corrections across a failed refresh, a retry and a partial overlapping log", async () => {
    const first = { note: "Current note", reason: "prism_error" as const, created_at: "" };
    const next = { ...first, note: "Another note", created_at: event().last_updated_at };
    const tied = { ...next, note: "Outlet note", reason: "source_correction" as const };
    vi.mocked(fetchVersions).mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce({
      versions: [], corrections: [next, tied, { ...first, note: "Other record", event_id: earlier }],
    });
    render(<StoryView event={event({ corrections: [first, next] })} />);
    expect(document.querySelector(".record-hero a[href='#history']")).toBeNull();
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    fireEvent.click(screen.getByRole("button", { name: "Compare earlier readings" }));
    const retry = await screen.findByRole("button", { name: "Retry earlier versions" });
    expect(document.querySelectorAll(".record-correction")).toHaveLength(2);
    fireEvent.click(retry);
    await screen.findByText(tied.note);
    expect(Array.from(document.querySelectorAll(".record-correction p"), p => p.textContent)).toEqual([first.note, next.note, tied.note]);
    expect(document.querySelector("#history time")).toBeNull();
    expect(screen.queryByText("Other record")).toBeNull();
  });

  it("ends with the structured ways to report a problem, addressed to this record", () => {
    render(<StoryView event={event()} />);
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    fireEvent.click(screen.getByText("Report a problem", { selector: "summary" }));
    const choices = within(screen.getByRole("list", { name: "Report a problem" })).getAllByRole("button");
    expect(choices.map(a => a.textContent)).toEqual(["A fact is wrong", "A quote is not in the article", "An outlet says something different", "An outlet that covered this is missing"]);
    fireEvent.click(choices[1]);
    expect(screen.getByLabelText("What is it about?")).toHaveValue(choices[1].textContent);
    expect(screen.getByText(`Record · /story/${event().id}`)).toBeVisible();
  });

  it("says so when there is one source, in words — never colour alone", () => {
    render(<StoryView event={event({ sources: [src("a1", "2026-09-04T19:55:00Z")] })} />);
    expect(screen.getByText("One source so far")).toBeInTheDocument();
    expect(document.querySelector(".record-provenance")!.textContent).toMatch(/1 outlet · 1 report/);
  });

  it("sends the reader back to /feed — never to /, which is the landing for a first visitor", () => {
    render(<StoryView event={event()} />);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    for (const a of [...screen.getAllByRole("link", { name: "Back to Today" }), ...screen.getAllByRole("link", { name: /^Today$/ })]) {
      expect(a).toHaveAttribute("href", "/feed");
    }
  });

  it("keeps one Share action in the record bar at every width", () => {
    render(<StoryView event={event()} />);
    expect(screen.getAllByRole("button", { name: /share this story/i })).toHaveLength(1);
  });

  it("keeps the brief and omits redundant controls for a single reading", () => {
    render(<StoryView event={event()} />);
    expect(screen.getByRole("heading", { name: "The brief" })).toBeVisible();
    expect(screen.queryByRole("tablist", { name: "Reading" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Compare perspectives" })).toBeNull();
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
  id: crypto.randomUUID(), label: "Group", slug: "s", canonical_slug: "s", status: "active", indexable: true,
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
    expect(document.querySelector('#route, a[href="#route"], .route-jump')).toBeNull();
    expect(screen.queryByText(/Verified record|Provisional grouping|How it unfolded|You are here|The whole story|developments/i)).toBeNull();
  }

  it("asks the owner of the arc — /trending/{slug} — and prints its developments", async () => {
    fetchTrendingStory.mockResolvedValue(story);
    render(<StoryView event={event({ story_slug: "s" })} />);
    expect(fetchTrendingStory).toHaveBeenCalledWith("s", { signal: expect.any(AbortSignal) });
    expect(await screen.findByText(story.label)).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to Stories" })).toHaveAttribute("href", "/trending");
    expect(screen.queryByRole("link", { name: "The whole story" })).toBeNull();
    expect(screen.queryByText(/Verified record|How it unfold|Open this story|developments/i)).toBeNull();
    const route = await screen.findByRole("region", { name: "Story timeline" });
    const jump = screen.getByRole("button", { name: "Story timeline · Reading 2 of 2" });
    expect(jump).toHaveTextContent("Timeline · 2 of 2");
    route.scrollIntoView = vi.fn();
    fireEvent.click(jump);
    expect(route).toHaveFocus();
    expect(route.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    expect(within(route).getByRole("link", { name: /How it started/ })).toHaveAttribute("href", `/story/${earlier}`);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    expect(within(screen.getByRole("complementary", { name: "On this story" })).getByRole("link", { name: /^Story timeline$/ })).toHaveAttribute("href", "#route");
  });

  it("centres a long verified route on this event and keeps every development reachable", async () => {
    const members = [1, 2, 3, 4, 5].map((n) => ({
      id: n === 3 ? current : crypto.randomUUID(), title: String(n), first_published_at: new Date(n * 1000).toISOString(),
    }));
    fetchTrendingStory.mockResolvedValue({ ...story, counts: { developments: members.length }, developments: members });
    render(<StoryView event={event({ story_slug: "s" })} />);
    const route = await screen.findByRole("region", { name: "Story timeline" });
    expect(within(route).getAllByRole("listitem")).toHaveLength(3);
    expect(within(route).getByText("Reading now").closest("li")).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: "Story timeline · Reading 3 of 5" })).toHaveTextContent("Timeline · 3 of 5");
    const open = within(route).getByRole("button", { name: "View all 5 records" });
    fireEvent.click(open);
    const sheet = within(screen.getByRole("dialog", { name: story.label }));
    expect(sheet.getByRole("button", { name: /Reading now/ })).toHaveFocus();
    expect(sheet.getAllByRole("link").map(a => a.getAttribute("href")))
      .toEqual(members.filter(m => m.id !== current).map(m => `/story/${m.id}`));
    fireEvent.click(sheet.getByRole("button", { name: "Close" }));
    expect(open).toHaveFocus();
  });

  it("shows no route section and no Route anchor when the ticket carries no slug", async () => {
    render(<StoryView event={event()} />);
    expect(await screen.findByText("The reader take.")).toBeInTheDocument();
    expect(fetchTrendingStory).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Story timeline" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Story timeline|Provisional grouping/ })).toBeNull();
  });

  it("keeps navigation, badge, title and counts off until the open event and membership are confirmed", async () => {
    let finish!: (page: unknown) => void;
    fetchTrendingStory.mockResolvedValueOnce(paged).mockResolvedValueOnce(story);
    fetchStoryDevelopments.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    render(<StoryView event={event({ id: earlier, story_slug: "s" })} />);
    await waitFor(() => expect(fetchStoryDevelopments).toHaveBeenCalled());
    expectStandalone();
    await act(async () => finish({ developments: [story.developments[1]], next_before: null }));
    expect(screen.getByText(story.label)).toBeInTheDocument();
    expect(screen.getByText("Reading now").closest("li")).toHaveTextContent("How it started");
    expect(document.querySelector("#route")).toHaveTextContent("1 of 2");
    expect(document.querySelectorAll('a[href="#route"]')).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Story timeline · Reading 1 of 2" })).toHaveTextContent("Timeline · 1 of 2");
  });

  it("drops a settled route on a same-slug event switch and ignores a late page after a failed switch", async () => {
    let finish!: (page: unknown) => void;
    fetchTrendingStory.mockResolvedValueOnce(story).mockResolvedValueOnce(paged).mockRejectedValueOnce(new Error("503"));
    fetchStoryDevelopments.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    const { rerender } = render(<StoryView event={event({ story_slug: "s" })} />);
    await screen.findByText(story.label);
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

  it("keeps shared Back linked and recovers focus when the grouping check fails", async () => {
    let fail!: (reason: Error) => void;
    fetchTrendingStory.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    render(<StoryView event={event({ story_slug: "s" })} />);
    const more = screen.getByRole("button", { name: "Sections and navigation" });
    fireEvent.click(more);
    screen.getByRole("link", { name: "Open the grouping" }).focus();
    await act(async () => fail(new Error("503")));
    expect(more).toHaveFocus();
    expect(screen.getByRole("link", { name: "Back to Stories" })).toHaveAttribute("href", "/trending");
    expect(screen.queryByRole("link", { name: "Open the grouping" })).toBeNull();
    expectStandalone();
  });

  it("retains the provisional destination without a banner or chronology", async () => {
    fetchTrendingStory.mockResolvedValue({ ...story, boundary_status: "provisional", indexable: false });
    render(<StoryView event={event({ story_slug: "s" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /Open the grouping/ })).toHaveAttribute("rel", "nofollow"));
    expectStandalone();
  });

  it("associates one notice per surface with all and only metered destinations", async () => {
    const later = { id: crypto.randomUUID(), title: "Later report", first_published_at: "2026-09-06T00:00:00Z" };
    fetchTrendingStory.mockResolvedValue({ ...story, counts: { developments: 3 }, developments: [later, ...story.developments] });
    const verified = (await resolveStory("s", new AbortController().signal, current))!;
    const carry = { label: "Markets", navigate: vi.fn() };
    const { rerender } = render(<StoryRoute story={verified} />);
    expect(screen.queryByText(/May use a reading/)).toBeNull();
    expect(screen.getAllByRole("link").every(a => !a.hasAttribute("aria-describedby"))).toBe(true);
    rerender(<StoryRoute story={verified} carry={carry} />);
    const message = "Markets when available · May use a reading";
    expect(screen.getAllByText(/May use a reading/)).toHaveLength(1);
    expect(screen.getAllByRole("link", { description: message })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "View all 3 records" }));
    const browse = screen.getByRole("dialog");
    const sheet = within(browse);
    expect(sheet.getAllByText(/May use a reading/)).toHaveLength(1);
    const links = browse.querySelectorAll("a");
    expect(links).toHaveLength(2);
    links.forEach(link => expect(link).toHaveAccessibleDescription(message));
    expect(sheet.getByRole("button", { name: /Reading now/ })).not.toHaveAttribute("aria-describedby");
    expect(carry.navigate).not.toHaveBeenCalled();
  });

  it("uses IST days, keyboard date changes, and an explicit current locator even for two records", async () => {
    fetchTrendingStory.mockResolvedValue(story);
    render(<StoryView event={event({ story_slug: "s" })} />);
    const open = await screen.findByRole("button", { name: "View all 2 records" });
    expect(document.querySelector("#route time")).toHaveTextContent("1 Sept · 05:30 IST");
    fireEvent.click(open);
    const sheet = within(screen.getByRole("dialog", { name: story.label }));
    const days = within(sheet.getByRole("group", { name: "Reporting date" })).getAllByRole("button");
    expect(days[1]).toHaveAttribute("aria-pressed", "true");
    const train = document.querySelector<HTMLElement>(".route-train")!;
    fireEvent.click(days[0], { detail: 0 }); // Enter or Space
    expect(train.style.transitionDuration).toBe("0s");
    fireEvent.click(days[1], { detail: 1 });
    expect(train.style.transitionDuration).toBe("");
    fireEvent.keyDown(days[1], { key: "Home" });
    expect(days[0]).toHaveFocus();
    expect(sheet.getByRole("link")).toHaveAttribute("href", `/story/${earlier}`);
    fireEvent.keyDown(days[0], { key: "End" });
    expect(days[1]).toHaveFocus();
    fireEvent.keyDown(days[1], { key: "ArrowLeft" });
    expect(days[0]).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(sheet.getByRole("button", { name: "Current record · 2 of 2" }));
    const active = sheet.getByRole("button", { name: /Reading now/ });
    await waitFor(() => expect(active).toHaveFocus());
    const pane = active.parentElement!;
    pane.scrollTo = vi.fn();
    const locate = sheet.getByRole("button", { name: "Current record · 2 of 2" });
    fireEvent.click(locate, { detail: 1 });
    expect(pane.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
    pane.scrollTop = 50;
    fireEvent.click(locate, { detail: 0 });
    expect(pane.scrollTop).toBe(0);
    pane.classList.add("p-reduce");
    pane.scrollTop = 50;
    fireEvent.click(locate, { detail: 1 });
    expect(pane.scrollTop).toBe(0);
    expect(pane.scrollTo).toHaveBeenCalledTimes(1);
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

  it.each(["fresh", "keyboard", "traversal", "identity", "ask"])("honors a delayed #route only on uninterrupted entry (%s)", async mode => {
    history.replaceState({}, "", path + "#route");
    if (mode === "traversal") window.dispatchEvent(new PopStateEvent("popstate"));
    let finish!: (value: unknown) => void;
    fetchTrendingStory.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const previous = Element.prototype.scrollIntoView;
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      render(<StoryView event={origin} />);
      expect(document.getElementById("route")).toBeNull();
      if (mode === "keyboard") fireEvent.keyDown(window, { key: "Tab" });
      if (mode === "identity") window.dispatchEvent(new Event("prism-session"));
      if (mode === "ask") {
        history.replaceState({}, "", path + "#ask");
        fireEvent(window, new Event("hashchange"));
        expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
      }
      await act(async () => finish(full));
      const heading = await screen.findByRole("heading", { name: "Story timeline" });
      await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)); });
      if (mode === "fresh") {
        expect(heading).toHaveFocus();
        expect(scroll).toHaveBeenCalledOnce();
        expect(scroll.mock.instances[0]).toBe(document.getElementById("route"));
      } else {
        expect(heading).not.toHaveFocus();
        expect(scroll).not.toHaveBeenCalled();
        if (mode === "ask") expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
      }
    } finally {
      Element.prototype.scrollIntoView = previous;
    }
  });

  it.each(["push", "fallback", "traverse", "interrupted", "owner", "input", "marked"])(
    "honors only deliberate native corrections after timeline verification (%s)", async mode => {
      const navigation = new EventTarget();
      vi.stubGlobal("navigation", mode === "fallback" ? undefined : navigation);
      history.replaceState(null, "", path);
      let finish!: (value: unknown) => void;
      fetchTrendingStory.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
      render(<StoryView event={{ ...origin, corrections: [
        { created_at: origin.last_updated_at, reason: "prism_error", note: origin.title },
      ] }} />);
      const section = document.getElementById("history")!;
      section.scrollIntoView = vi.fn();
      const marker = mode === "marked" ? { prismRecordRow: { target: earlier } } : { prismInternal: true };
      history.pushState(marker, "", path + "#history");
      navigation.dispatchEvent(Object.assign(new Event("currententrychange"), {
        navigationType: mode === "traverse" ? "traverse" : "push",
      }));
      fireEvent.popState(window);
      fireEvent(window, new HashChangeEvent("hashchange"));
      if (mode === "interrupted") fireEvent.wheel(window);
      if (mode === "owner") fireEvent(window, new Event("prism-session"));
      const field = document.createElement("input");
      if (mode === "input") {
        section.appendChild(field);
        act(() => field.focus());
      }
      await act(async () => finish(full));
      await act(async () => { await new Promise(requestAnimationFrame); });
      const arrived = mode === "push" || mode === "fallback";
      expect(section.scrollIntoView).toHaveBeenCalledTimes(arrived ? 1 : 0);
      if (arrived) expect(section.querySelector("h2")).toHaveFocus();
      if (mode === "input") expect(field).toHaveFocus();
      expect(history.state).toEqual(marker);
    },
  );

  it.each(["navigation", "fallback"])("keeps the last of two queued native links (%s)", async mode => {
    const navigation = new EventTarget();
    vi.stubGlobal("navigation", mode === "fallback" ? undefined : navigation);
    history.replaceState(null, "", path);
    render(<StoryView event={event({ corrections: [
      { created_at: origin.last_updated_at, reason: "prism_error", note: origin.title },
    ] })} />);
    const section = document.getElementById("history")!;
    section.scrollIntoView = vi.fn();
    // Browsers can commit both entries before delivering either hashchange.
    const changes = ["record-about", "history"].map(id => {
      const oldURL = location.href;
      history.pushState(null, "", "#" + id);
      navigation.dispatchEvent(Object.assign(new Event("currententrychange"), { navigationType: "push" }));
      fireEvent.popState(window);
      return new HashChangeEvent("hashchange", { oldURL, newURL: location.href });
    });
    for (const change of changes) fireEvent(window, change);
    await act(async () => { await new Promise(requestAnimationFrame); });
    expect(section.querySelector("h2")).toHaveFocus();
    expect(section.scrollIntoView).toHaveBeenCalledOnce();
  });

  it("releases Correction for a new About fragment at the same scroll position", async () => {
    const navigation = new EventTarget();
    vi.stubGlobal("navigation", navigation);
    history.replaceState(null, "", path);
    render(<StoryView event={event({ corrections: [
      { created_at: origin.last_updated_at, reason: "prism_error", note: origin.title },
    ] })} />);
    const article = document.querySelector(".record-page")!;
    article.getBoundingClientRect = () => new DOMRect(0, -500, 1360, innerHeight + 500);
    for (const id of ["history", "record-about"]) {
      const section = document.getElementById(id)!;
      section.getBoundingClientRect = () => new DOMRect(0, 500, 600, 90);
      section.scrollIntoView = vi.fn();
      const oldURL = location.href;
      history.pushState(null, "", "#" + id);
      navigation.dispatchEvent(Object.assign(new Event("currententrychange"), { navigationType: "push" }));
      fireEvent.popState(window);
      fireEvent(window, new HashChangeEvent("hashchange", { oldURL, newURL: location.href }));
      await act(async () => { await new Promise(requestAnimationFrame); });
      expect(section.querySelector("h2, summary")).toHaveFocus();
      expect(document.querySelector(".record-mast aside [aria-current]")).toHaveAttribute("href", "#" + id);
    }
  });

  it.each(["push", "traverse", "interrupted", "fallback"])("leaves #ask for a delayed #route (%s)", async mode => {
    const navigation = new EventTarget();
    vi.stubGlobal("navigation", mode === "fallback" ? undefined : navigation);
    history.replaceState({}, "", path + "#ask");
    let finish!: (value: unknown) => void;
    fetchTrendingStory.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const previous = Element.prototype.scrollIntoView;
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      render(<StoryView event={origin} />);
      const field = await screen.findByRole("textbox", { name: "Ask" });
      fireEvent.change(field, { target: { value: "Why ४२?" } });
      const marker = { prismInternal: true };
      history.pushState(marker, "", path + "#route");
      navigation.dispatchEvent(Object.assign(new Event("currententrychange"), {
        navigationType: mode === "traverse" ? "traverse" : "push",
      }));
      fireEvent.popState(window);
      fireEvent(window, new Event("hashchange"));
      expect(field).not.toBeInTheDocument();
      if (mode === "interrupted") fireEvent.wheel(window);
      await act(async () => finish(full));
      const heading = await screen.findByRole("heading", { name: "Story timeline" });
      await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)); });
      if (mode === "push" || mode === "fallback") {
        expect(heading).toHaveFocus();
        expect(scroll).toHaveBeenCalledOnce();
        expect(scroll.mock.instances[0]).toBe(document.getElementById("route"));
      } else {
        expect(heading).not.toHaveFocus();
        expect(scroll).not.toHaveBeenCalled();
      }
      expect(history.state).toEqual(marker);
      fireEvent.click(document.getElementById("ask")!);
      expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Why ४२?");
    } finally {
      Element.prototype.scrollIntoView = previous;
    }
  });

  it.each(["anchored", "scrolled", "marked"])("only restores a section jump still owned by Ask (%s)", async mode => {
    const navigation = Object.assign(new EventTarget(), { currentEntry: { key: "ask", url: path + "#ask" } });
    vi.stubGlobal("navigation", navigation);
    history.replaceState(null, "", path + "#ask");
    render(<StoryView event={event()} />);
    const brief = document.getElementById("lens-brief")!;
    brief.scrollIntoView = vi.fn();
    brief.style.scrollMarginTop = "128px";
    let top = mode === "scrolled" ? 20 : 128;
    brief.getBoundingClientRect = () => new DOMRect(0, top, 390, 300);
    async function move(key: string, navigationType: "push" | "traverse", state: object | null = null) {
      const from = navigation.currentEntry;
      navigation.currentEntry = { key, url: path + "#" + key };
      history.replaceState(state, "", path + "#" + key);
      navigation.dispatchEvent(Object.assign(new Event("currententrychange"), { navigationType, from }));
      fireEvent.popState(window);
      fireEvent(window, new Event("hashchange"));
      await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)); });
    }
    await move("lens-brief", "push");
    expect(brief.querySelector("h2")).toHaveFocus();
    await move("ask", "traverse");
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
    const marker = mode === "marked" ? { prismRecordRow: { target: earlier } } : null;
    await move("lens-brief", "traverse", marker);
    expect(brief.scrollIntoView).toHaveBeenCalledTimes(mode === "anchored" ? 2 : 1);
    expect(history.state).toEqual(marker);
    if (mode === "anchored") {
      // WebKit can release the split width, then lay out the hero and survey.
      const reflow = (offset: number) => act(() => {
        top += offset;
        for (const observer of resizeObservers) if (!observer.disconnected) observer.cb([], {} as ResizeObserver);
      });
      fireEvent.scroll(window);
      fireEvent(window, new Event("hashchange"));
      reflow(50);
      reflow(0);
      reflow(95);
      expect(brief.scrollIntoView).toHaveBeenCalledTimes(4);
      fireEvent.wheel(window);
      reflow(40);
      expect(brief.scrollIntoView).toHaveBeenCalledTimes(4);
    }
  });

  it("waits for verified rows before restoring the expanded target, focus and viewport offset", async () => {
    history.replaceState({ prismInternal: true }, "", path);
    fetchTrendingStory.mockResolvedValueOnce(full);
    const first = render(<StoryView event={origin} />);
    const route = await screen.findByRole("region", { name: "Story timeline" });
    expect(route.querySelector(`a[href="/story/${target.id}"]`)).toBeNull();
    fireEvent.click(within(route).getByRole("button", { name: /View all/ }));
    const row = route.querySelector<HTMLAnchorElement>(`dialog a[href="/story/${target.id}"]`)!;
    vi.spyOn(route.querySelector(".route-all")!, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 250));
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
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 850 - window.scrollY));
    render(<StoryView event={origin} />);
    expect(document.getElementById("route")).toBeNull();
    expect(window.scrollY).toBe(0);
    await act(async () => finish(full));
    const back = document.querySelector(`dialog a[href="/story/${target.id}"]`)!;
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
    const route = await screen.findByRole("region", { name: "Story timeline" });
    expect(!!route.querySelector("dialog[open]")).toBe(index === 5);
    expect(route.querySelector(`a[href="/story/${member.id}"]`)).toHaveFocus();
  });

  it.each([
    { scenario: "formerly inline after insertion", innerTop: undefined, expected: 127 },
    { scenario: "partly above", innerTop: -25, expected: -25 },
    { scenario: "partly below", innerTop: 520, expected: 520 },
    { scenario: "interrupted by wheel", innerTop: -25, expected: -25, interrupt: "wheel" },
    { scenario: "interrupted by keyboard", innerTop: 520, expected: 520, interrupt: "keydown" },
    { scenario: "fully above", innerTop: -70, expected: 0 },
    { scenario: "fully below", innerTop: 555, expected: 485 },
  ])("restores a deep sheet link when $scenario", async ({ innerTop, expected, interrupt }) => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const anchor = {
      event: current, story: story.id, target: target.id, top: 370, openerTop: 460,
      expanded: innerTop !== undefined, innerTop,
    };
    history.replaceState({ prismRecordRow: anchor }, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
    fetchTrendingStory.mockResolvedValueOnce(full);
    const boxes = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.matches(".route-page")) return new DOMRect(0, 243, 390, 555);
      if (this.matches(".route-all")) return new DOMRect(0, 460, 170, 44);
      if (this.matches(".route-page a")) return new DOMRect(0, 1529 - this.parentElement!.scrollTop, 360, 70);
      return new DOMRect();
    });
    try {
      await act(async () => { render(<StoryView event={origin} />); });
      const sheet = screen.getByRole("dialog");
      const link = sheet.querySelector<HTMLAnchorElement>(`a[href="/story/${target.id}"]`)!;
      expect(link).toHaveFocus();
      const pane = link.parentElement!;
      const bounds = pane.getBoundingClientRect();
      const row = link.getBoundingClientRect();
      expect(row.top - bounds.top).toBe(expected);
      expect(row.bottom).toBeGreaterThan(bounds.top);
      expect(row.top).toBeLessThan(bounds.bottom);
      expect(pane.scrollTop).toBe(1529 - bounds.top - expected);
      expect(document.querySelector(".route-all")!.getBoundingClientRect().top).toBe(anchor.openerTop);

      // A native reveal can align the focused link to an edge after first paint.
      act(() => { vi.advanceTimersToNextFrame(); });
      if (interrupt) fireEvent(pane, new Event(interrupt, { bubbles: true }));
      pane.scrollTop = 1529 - bounds.top;
      act(() => { vi.advanceTimersToNextFrame(); });
      expect(link.getBoundingClientRect().top - bounds.top).toBe(interrupt ? 0 : expected);
      expect(link).toHaveFocus();
      // Further movement is never pinned, even without another input event.
      pane.scrollTop = 700;
      act(() => { vi.advanceTimersToNextFrame(); });
      expect(pane.scrollTop).toBe(700);
    } finally {
      vi.useRealTimers();
      boxes.mockRestore();
    }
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
    const route = await screen.findByRole("region", { name: "Story timeline" });
    expect(within(route).getAllByRole("listitem")).toHaveLength(3);
    expect(history.state.prismRecordRow).toBeNull();
    expect(history.state.prismInternal).toBe(true);
    expect(window.scrollY).toBe(0);
  });

  it("jumps to a correction without creating an entry or dropping the Back marker", async () => {
    history.replaceState({ prismInternal: true }, "", path);
    const length = history.length;
    render(<StoryView event={event({ corrections: [{ created_at: event().last_updated_at, reason: "prism_error", note: event().title }] })} />);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    const link = screen.getByRole("link", { name: "Correction" });
    expect(link).toHaveAttribute("href", "#history");
    const section = document.getElementById("history")!;
    section.scrollIntoView = vi.fn();
    const article = document.querySelector(".record-page")!;
    article.classList.add("p-reduce");
    let end = 900;
    article.getBoundingClientRect = () => new DOMRect(0, 0, 320, innerHeight + end);
    section.getBoundingClientRect = () => new DOMRect(0, 1200, 320, 110);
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
    expect(section.querySelector("h2")).toHaveFocus();
    // Instant activation selects the heading before the first scroll event.
    expect(document.querySelector(".record-mast aside [aria-current]")).toHaveAttribute("href", "#history");
    expect(section.scrollIntoView).toHaveBeenCalledOnce();
    expect(location.pathname + location.search + location.hash).toBe(path);
    expect(history.length).toBe(length);
    expect(history.state.prismInternal).toBe(true);
    // The dock can extend the document after the clip has changed height.
    const grow = (delta: number) => act(() => {
      end += delta;
      for (const observer of resizeObservers) if (!observer.disconnected) observer.cb([], {} as ResizeObserver);
    });
    grow(44);
    grow(84);
    grow(0);
    expect(section.scrollIntoView).toHaveBeenCalledTimes(3);
    fireEvent.wheel(window);
    grow(50);
    expect(section.scrollIntoView).toHaveBeenCalledTimes(3);
    await act(async () => { await new Promise(requestAnimationFrame); });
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

  it("keeps About current at the rounded final scroll pixel without an Ask section", () => {
    render(<StoryView event={event()} />);
    const article = document.querySelector(".record-page")!;
    article.getBoundingClientRect = () => new DOMRect(0, -500, 390, innerHeight + 500.4);
    const about = document.getElementById("record-about")!;
    about.getBoundingClientRect = () => new DOMRect(0, innerHeight - 90, 390, 90);
    act(() => about.querySelector("summary")!.focus());
    expect(document.querySelector(".record-mast aside [aria-current]")).toHaveAttribute("href", "#record-about");
  });
});

describe("the record — the reports", () => {
  it("groups editions under one masthead and opens the complete numbered report sheet", () => {
    const many = Array.from({ length: 12 }, (_, i) => src(`a${i + 1}`, "2026-09-04T19:55:00Z"));
    render(<StoryView event={event({ sources: many })} />);
    const evidence = screen.getByRole("region", { name: "Coverage" });
    expect(within(evidence).getAllByRole("link")).toHaveLength(1);
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    fireEvent.click(screen.getByRole("button", { name: "View 12 original reports" }));
    const sheet = screen.getByRole("dialog", { name: "All reports" });
    expect(within(sheet).getAllByText("A report")).toHaveLength(12);
    expect(within(sheet).getByText("[12]")).toBeVisible();
  });

  it("resets the report fold, menu, media and reading together on a different event", () => {
    const sources = Array.from({ length: 9 }, (_, i) => ({ ...src(String(i), null), image_url: "https://x.test/photo" }));
    const { rerender } = render(<StoryView event={event({ sources })} />);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    fireEvent.click(screen.getByRole("button", { name: "View 9 original reports" }));
    expect(screen.getByRole("dialog", { name: "All reports" })).toBeVisible();
    expect(screen.getByRole("figure")).toBeInTheDocument();
    expect(screen.getByText("The reader take.")).toBeInTheDocument();
    rerender(<StoryView event={event({ id: earlier, sources: sources.map((s) => ({ ...s, image_url: null })), lens_briefs: { reader: earlier } })} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    expect(screen.getByRole("button", { name: "View 9 original reports" })).toBeInTheDocument();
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
    expect(document.getElementById("sources")).toBeNull();
  });

  it("lists all original reports newest first with stable citation positions on inspection", async () => {
    const many = Array.from({ length: 7 }, (_, i) => src(`a${i + 1}`, `2026-09-0${(i % 7) + 1}T10:00:00Z`));
    render(<StoryView event={event({ sources: many })} />);
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    fireEvent.click(screen.getByRole("button", { name: "View 7 original reports" }));
    const dialog = within(screen.getByRole("dialog", { name: "All reports" }));
    expect(within(dialog.getAllByRole("listitem")[0]).getByText("[1]")).toBeVisible();
    fireEvent.change(dialog.getByRole("combobox", { name: "Report order" }), { target: { value: "latest" } });
    const items = dialog.getAllByRole("listitem");
    expect(items).toHaveLength(7);
    expect(within(items[0]).getByText("[7]")).toBeInTheDocument();
    expect(within(items[6]).getByText("[1]")).toBeInTheDocument();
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
    await screen.findByText(story.label);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    const nav = screen.getByRole("complementary", { name: "On this story" });
    const hrefs = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["#lens-brief", "#route", "#sources", "#said", "#record-about"]);
    expect(screen.getByRole("link", { name: "Ask" })).toHaveAttribute("href", "#ask");
    expect(document.getElementById("ask")).toHaveAttribute("aria-haspopup", "dialog");
    const ids = [...document.querySelectorAll("section[id], #record-about")].map((s) => s.id).filter((id) => hrefs.includes(`#${id}`));
    expect(ids).toEqual(["lens-brief", "route", "sources", "said", "record-about"]);
  });
});
