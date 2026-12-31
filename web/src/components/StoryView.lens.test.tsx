import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { resizeObservers } from "../../vitest.setup";
import { StoryView } from "@/components/StoryView";
import { fetchBrief, fetchQuestions, fetchTrendingStory } from "@/lib/api";
import type { BriefResult, EventDetail } from "@/lib/api";

vi.mock("next/link", () => ({
  default: ({ href, children, onNavigate, "aria-describedby": description }: { "aria-describedby"?: string; href: string; children: React.ReactNode; onNavigate?: () => void }) =>
    <a href={href} aria-describedby={description} onClick={e => {
      e.preventDefault();
      if (!e.metaKey) onNavigate?.();
    }}>{children}</a>,
}));
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []), fetchTrendingStory: vi.fn() };
});
vi.mock("@/lib/watchlist", () => ({ getWatchlist: vi.fn(async () => []), follow: vi.fn(), unfollow: vi.fn() }));
const billing = vi.hoisted(() => ({ fetchPlans: vi.fn(), subscribe: vi.fn() }));
vi.mock("@/lib/billing", async (orig) => ({ ...(await orig<typeof import("@/lib/billing")>()), ...billing }));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", async (orig) => ({ ...(await orig<typeof import("@/lib/analytics")>()), track }));
const PLANS = { offer: false, offer_ends: null, founding_left: 0, checkout_ready: true, key_id: "rzp_test_x", plans: [{ plan: "plus_monthly", label: "Plus · monthly", amount_paise: 14900, period: "month" }] };
const META = {
  future: { slug: "new-role", short: "Additional", color: "#111", bg: "#eee", tagline: "t" },
  reader: { slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" },
  cyber: { slug: "cyber", short: "Cyber", color: "#06B6D4", bg: "#e0f7fa", tagline: "t" },
  markets: { slug: "markets", short: "Markets", color: "#117A48", bg: "#e0f5ea", tagline: "t" },
};
vi.mock("@/lib/lenses", async () => ({
  ...(await vi.importActual<typeof import("@/lib/lenses")>("@/lib/lenses")),
  useLenses: () => Object.values(META),
  lensMeta: (slug: string) => META[slug as keyof typeof META] ?? META.reader,
}));

// jsdom has no viewport, so every composition renders; the article is the
// one-brief-at-a-time tree these tests are about.
function mobile() {
  const root = document.querySelector("article");
  if (!root) throw new Error("mobile tree not found");
  return within(root as HTMLElement);
}

const READER_BRIEF = "The reader take on this story.";
const CYBER_BRIEF = "The cyber take on this story.";
const MARKETS_BRIEF = "The markets take on this story.";
const SIGNED_IN = JSON.stringify({ token: "t", userId: "u", email: "e@x.dev" });

// As the page receives it: fetched anonymously, so only the Reader brief and
// no lens facts (api/routes/events.py strips them).
const EVENT = {
  id: "e1",
  title: "A story",
  summary: "A summary.",
  sector: "cybersecurity",
  subsector: null,
  image_url: null,
  regions: [],
  occurred_at: "2026-07-01T00:00:00Z",
  last_updated_at: "2026-07-01T00:00:00Z",
  projection: {},
  lens_briefs: { reader: READER_BRIEF },
  lens_points: {},
  available_lenses: ["reader", "cyber", "markets"],
  coverage: null,
  entities: [],
  sources: [],
  perspectives: [],
  impacts: [],
  claims: [],
} as unknown as EventDetail;

const ok = (lens: string, brief: string | null, over: Partial<BriefResult> = {}) =>
  ({ state: "ok", lens, brief, cached: true, facts: null, ...over }) as BriefResult;

beforeEach(() => {
  localStorage.clear();
  router.replace.mockClear();
  history.replaceState(null, "", "/story/e1");
  vi.mocked(fetchQuestions).mockClear();
  vi.mocked(fetchTrendingStory).mockReset();
  track.mockReset();
  billing.fetchPlans.mockReset().mockResolvedValue(PLANS);
  billing.subscribe.mockReset();
  vi.mocked(fetchBrief).mockReset().mockResolvedValue(null as unknown as BriefResult);
  // jsdom implements no scrollIntoView, and the pinned rail — the one
  // tablist on the page now — calls it on every pick.
  Element.prototype.scrollIntoView = vi.fn();
});

describe("lens flip", () => {
  // REGRESSION (ISSUE-004): a tap on a lens has to flip it — no dead button.
  // Since 2026-09-27 a reader without an account reads it too, against the
  // meter (three a session), so the tap asks the server rather than locking.
  it("flips a signed-out reader to the lens and reads it against the meter", async () => {
    vi.mocked(fetchBrief).mockResolvedValue(ok("cyber", CYBER_BRIEF));
    render(<StoryView event={EVENT} />);
    expect(await mobile().findByText(READER_BRIEF)).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("tab", { name: /Cyber/ })[0]);

    expect(await mobile().findByText(CYBER_BRIEF)).toBeInTheDocument();
    expect(mobile().queryByText(READER_BRIEF)).not.toBeInTheDocument();
    expect(vi.mocked(fetchBrief)).toHaveBeenCalledWith("e1", "cyber", undefined, false, expect.any(AbortSignal));
  });

  it("shows a signed-out reader past the meter the way in, and Plus beside it", async () => {
    vi.mocked(fetchBrief).mockResolvedValue({ state: "signin_required", used: 3, limit: 3 });
    render(<StoryView event={EVENT} />);
    await userEvent.click(screen.getAllByRole("tab", { name: /Cyber/ })[0]);

    expect(await mobile().findByRole("button", { name: "Sign in to keep reading" })).toBeInTheDocument();
    // The door is the anonymous wall's own, and /plus brings the reader back here (audit 2026-09-29, P1-3).
    expect(mobile().getByRole("link", { name: /Every reading with Plus/ })).toHaveAttribute("href", "/plus?from=lens-signin&next=%2Fstory%2Fe1");
    expect(screen.getByRole("tab", { name: /Cybersecurity/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(READER_BRIEF)).toBeVisible();
  });

  // The out-of-readings card offered only "Back to the reader view": the one
  // reader Plus is for was given no way to it (audit P0 #6d). Then it sent
  // them off the story to /plus and never back (audit 2026-09-29, P1-2): Plus
  // opens over the story now, and paying opens the lens they were stopped at.
  it("shows a free account past its day's readings Plus in place, and opens the lens once they pay", async () => {
    localStorage.setItem("prism.session.v1", SIGNED_IN);
    vi.mocked(fetchBrief).mockResolvedValue({ state: "limit", used: 10, limit: 10 });
    billing.subscribe.mockResolvedValue({ plan: "plus_monthly", status: "active", entitled: true });
    render(<StoryView event={EVENT} />);
    await userEvent.click(screen.getAllByRole("tab", { name: /Markets/ })[0]);

    expect(await mobile().findByText("You have read 10 of 10 free closer readings today")).toBeInTheDocument();
    expect(mobile().getByRole("button", { name: "Back to the reader view" })).toBeInTheDocument();
    await userEvent.click(mobile().getByRole("button", { name: "Get Plus" }));
    const sheet = screen.getByRole("dialog", { name: "Every closer reading on this story" });
    expect(sheet).toHaveTextContent("10 of 10 today");
    expect(within(sheet).getByRole("link", { name: "All plans" })).toHaveAttribute("href", "/plus?from=lens-limit&next=%2Fstory%2Fe1");

    vi.mocked(fetchBrief).mockResolvedValue(ok("markets", MARKETS_BRIEF));
    await userEvent.click(await within(sheet).findByRole("button", { name: /Get Plus · ₹149 a month/ }));
    expect(await within(sheet).findByRole("status")).toHaveTextContent("The Markets reading is open.");
    expect(await mobile().findByText(MARKETS_BRIEF)).toBeInTheDocument();
    expect(mobile().queryByText(/free closer readings today/)).not.toBeInTheDocument();
  });

  // The count read the gate as it stood BEFORE the server answered, so the
  // first locked tap was counted as an open (audit 2026-09-29, §2.5 bug 1).
  it("counts a lens from the server's answer, once per lens on the page", async () => {
    vi.mocked(fetchBrief).mockResolvedValue({ state: "signin_required", used: 3, limit: 3 });
    render(<StoryView event={EVENT} />);
    await userEvent.click(screen.getAllByRole("tab", { name: /Markets/ })[0]);
    await mobile().findByRole("button", { name: "Sign in to keep reading" });
    await userEvent.click(screen.getAllByRole("tab", { name: /General/ })[0]);
    await userEvent.click(screen.getAllByRole("tab", { name: /Markets/ })[0]);
    await waitFor(() => expect(vi.mocked(fetchBrief)).toHaveBeenCalledTimes(2));
    await userEvent.click(screen.getAllByRole("tab", { name: /General/ })[0]);

    const lensCounts = track.mock.calls.filter(([e]) => e === "Lens").map(([, p]) => p);
    expect(lensCounts).toEqual([{ lens: "markets", locked: true }, { lens: "reader", locked: false }]);
    expect(track).toHaveBeenCalledWith("Subscribe", { stage: "prompt", from: "lens-signin" });
    expect(track.mock.calls.filter(([e]) => e === "Subscribe")).toHaveLength(1);
  });

  // The lens facts (tickers, catalyst, CVSS…) were shown to nobody: the page is
  // fetched anonymously and the record strips them. They come with /brief now,
  // and they print while the prose is still being written.
  it("prints the facts at once and holds only the prose behind the skeleton", async () => {
    localStorage.setItem("prism.session.v1", SIGNED_IN);
    const facts = { tickers: ["RELIANCE"], catalyst: "earnings" };
    let write!: (r: BriefResult) => void;
    vi.mocked(fetchBrief)
      .mockResolvedValueOnce(ok("markets", null, { pending: true, facts }))
      .mockImplementationOnce(() => new Promise((resolve) => (write = resolve)));
    render(<StoryView event={EVENT} />);
    await userEvent.click(screen.getAllByRole("tab", { name: /Markets/ })[0]);

    expect(await mobile().findByText("RELIANCE")).toBeInTheDocument();
    expect(mobile().getByText(/Writing the Markets read/)).toBeInTheDocument();
    expect(vi.mocked(fetchBrief)).toHaveBeenLastCalledWith("e1", "markets", "t", true, expect.any(AbortSignal));

    write(ok("markets", MARKETS_BRIEF, { facts, cached: false }));
    expect(await mobile().findByText(MARKETS_BRIEF)).toBeInTheDocument();
    expect(mobile().getByText("RELIANCE")).toBeInTheDocument();
    expect(mobile().queryByText(/Writing the Markets read/)).not.toBeInTheDocument();
  });

  // The token has to reach /questions too, not only /brief. One suggested
  // question is derived from story data — the cyber lens swaps in the
  // exploited-in-the-wild phrasing when the CVE is KEV-listed — and the server
  // now serves it only to a reader who unlocked that lens. Fetching it
  // unauthenticated would hand the paying reader the free copy, so plugging the
  // leak would have quietly removed what they are paying for.
  //
  // mockClear first: beforeEach only clears localStorage, so without it this
  // would pass on the signed-in call left behind by the test above.
  it("sends the session token when it asks for suggested questions", async () => {
    localStorage.setItem("prism.session.v1", SIGNED_IN);
    vi.mocked(fetchQuestions).mockClear();
    render(<StoryView event={EVENT} />);
    await waitFor(() =>
      expect(vi.mocked(fetchQuestions)).toHaveBeenCalledWith(EVENT.id, "reader", "t", 300, expect.any(AbortSignal)),
    );
  });

  it.each([false, true])("opens General without a specialist request even with an offered preference (signed in %s)", async signedIn => {
    if (signedIn) localStorage.setItem("prism.session.v1", SIGNED_IN);
    localStorage.setItem("prism.profile.v1", JSON.stringify({ lens: "cyber", profession: "cyber" }));
    history.replaceState(null, "", "/story/e1?lens=cyber");
    render(<StoryView event={{ ...EVENT, lens_briefs: { ...EVENT.lens_briefs, cyber: CYBER_BRIEF },
      lens_points: { markets: [MARKETS_BRIEF] }, projection: { finance: { tickers: ["Private"] } } as EventDetail["projection"] }} />);
    expect(await mobile().findByText(READER_BRIEF)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
    expect(fetchBrief).not.toHaveBeenCalled();
    expect(vi.mocked(fetchQuestions).mock.calls.map(call => call[1])).toEqual(expect.arrayContaining(["reader"]));
    expect(vi.mocked(fetchQuestions).mock.calls.every(call => call[1] === "reader")).toBe(true);
    expect(track).not.toHaveBeenCalledWith("Lens", expect.anything());
    expect(track).not.toHaveBeenCalledWith("Subscribe", expect.anything());
    expect(screen.queryByText(/Private|cyber take|markets take/)).toBeNull();
  });

  it.each(["signin_required", "limit"] as const)("keeps a settled %s on persisted return only for the same owner", async state => {
    if (state === "limit") localStorage.setItem("prism.session.v1", SIGNED_IN);
    vi.mocked(fetchBrief).mockResolvedValue({ state, used: 3, limit: 3 });
    render(<StoryView event={EVENT} />);
    await pick("Markets");
    const action = state === "limit" ? "Get Plus" : "Sign in to keep reading";
    expect(await screen.findByRole("button", { name: action })).toBeVisible();
    const cycle = async (changeOwner: boolean) => {
      await act(async () => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        if (changeOwner) {
          if (state === "limit") localStorage.removeItem("prism.session.v1");
          else localStorage.setItem("prism.session.v1", SIGNED_IN);
        }
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
    };
    await cycle(false);
    expect(screen.getByRole("button", { name: action })).toBeVisible();
    expect(screen.getByRole("tab", { name: /Markets/ })).toHaveAttribute("aria-selected", "false");
    await cycle(true);
    expect(screen.queryByRole("button", { name: action })).toBeNull();
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(track.mock.calls.filter(([event]) => event === "Lens")).toHaveLength(1);
  });

  it("drops an unfinished reading across a persisted return without resuming or generating", async () => {
    let finish!: (answer: BriefResult) => void;
    vi.mocked(fetchBrief).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<StoryView event={EVENT} />);
    await pick("Cybersecurity");
    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      finish(ok("cyber", null, { pending: true }));
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    expect(vi.mocked(fetchBrief).mock.calls[0][4]?.aborted).toBe(true);
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Checking the Cyber/)).toBeNull();
    expect(track).not.toHaveBeenCalledWith("Lens", expect.anything());
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF));
    await pick("Cybersecurity");
    expect(await screen.findByText(CYBER_BRIEF)).toBeVisible();
  });

  it("never generates during hydration when General is missing and a profile is offered", async () => {
    localStorage.setItem("prism.profile.v1", JSON.stringify({ lens: "cyber" }));
    vi.mocked(fetchBrief).mockResolvedValue(ok("reader", null, { pending: true }));
    render(<StoryView event={{ ...EVENT, lens_briefs: {} }} />);
    await screen.findByText(/No General reading available/);
    expect(vi.mocked(fetchBrief).mock.calls.map(([, lens, , generate]) => [lens, generate])).toEqual([["reader", false]]);
    expect(track).not.toHaveBeenCalledWith("Lens", expect.anything());
  });

  it.each(["absent", "failed", "limit", "signin"])("retains both readings during a comparison replacement (%s)", async reason => {
    let finish!: (answer: BriefResult) => void;
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("markets", MARKETS_BRIEF))
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<StoryView event={EVENT} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare perspectives" }));
    const markets = screen.getByRole("button", { name: "Compare with Markets" });
    await userEvent.click(markets);
    const original = await screen.findByText(MARKETS_BRIEF);
    const cyber = screen.getByRole("button", { name: "Compare with Cybersecurity" });
    await userEvent.click(cyber);
    expect(original).toBeVisible();
    expect(markets).toHaveAttribute("aria-pressed", "true");
    expect(cyber).toHaveAttribute("aria-busy", "true");
    await act(async () => finish(reason === "absent" ? ok("cyber", null) : reason === "failed" ? { state: "failed" } :
      { state: reason === "limit" ? "limit" : "signin_required", used: 3, limit: 3 }));
    expect(original).toBeVisible();
    expect(screen.getByText(READER_BRIEF)).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Cyber");
    expect(vi.mocked(fetchQuestions).mock.calls.map(call => call[1])).toEqual(["reader"]);
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF));
    await userEvent.click(cyber);
    expect(await screen.findByText(CYBER_BRIEF)).toBeVisible();
    expect(original).not.toBeInTheDocument();
    expect(document.querySelectorAll(".is-flipping")).toHaveLength(1);
  });

  it.each([[], ["unknown"], undefined])("fails closed on absent or unknown offerings (%j)", async available_lenses => {
    render(<StoryView event={{ ...EVENT, available_lenses } as EventDetail} />);
    await userEvent.keyboard("2");
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText(READER_BRIEF)).toBeVisible();
    expect(fetchBrief).not.toHaveBeenCalled();
  });

  it("keeps a readable answer during an unavailable or failed switch and retries on demand", async () => {
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF))
      .mockResolvedValueOnce({ state: "unavailable" }).mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce(ok("markets", MARKETS_BRIEF));
    render(<StoryView event={EVENT} />);
    await pick("Cybersecurity");
    await pick("Markets");
    expect(await screen.findByText(/No Markets reading/)).toBeInTheDocument();
    expect(screen.getByText(CYBER_BRIEF)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/Couldn’t load/)).toBeInTheDocument();
    expect(screen.getByText(CYBER_BRIEF)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(MARKETS_BRIEF)).toBeInTheDocument();
  });

  it("compares only independently authorized readings, keeping questions and active text on the first", async () => {
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF))
      .mockResolvedValueOnce({ state: "limit", used: 10, limit: 10 }).mockResolvedValueOnce(ok("markets", MARKETS_BRIEF));
    render(<StoryView event={{ ...EVENT, lens_briefs: { ...EVENT.lens_briefs, markets: MARKETS_BRIEF } }} />);
    await pick("Cybersecurity");
    await userEvent.click(screen.getByRole("button", { name: "Compare perspectives" }));
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(MARKETS_BRIEF)).toBeNull();
    const compare = screen.getByRole("button", { name: "Compare with Markets" });
    await userEvent.click(compare);
    expect(await screen.findByText(/10 of 10/)).toBeInTheDocument();
    expect(screen.queryByText(MARKETS_BRIEF)).toBeNull();
    expect(screen.getByText(CYBER_BRIEF)).toBeInTheDocument();
    await userEvent.click(compare);
    const other = await screen.findByRole("region", { name: "Markets reading" });
    const current = screen.getByRole("region", { name: "Cybersecurity reading" });
    expect(other).toHaveTextContent(MARKETS_BRIEF);
    expect(other).not.toHaveTextContent(CYBER_BRIEF);
    expect(current).toHaveTextContent(CYBER_BRIEF);
    expect(current).not.toHaveTextContent(MARKETS_BRIEF);
    expect(screen.getByRole("tab", { name: "Cybersecurity" })).toHaveAttribute("aria-selected", "true");
    expect(vi.mocked(fetchQuestions).mock.calls.map(call => call[1])).toEqual(["reader", "cyber"]);
    await userEvent.click(screen.getByRole("button", { name: "Close comparison" }));
    expect(screen.queryByText(MARKETS_BRIEF)).toBeNull();
  });

  it("aborts superseded requests before any generation, facts, questions or counts", async () => {
    let late!: (r: BriefResult) => void;
    vi.mocked(fetchBrief).mockImplementationOnce(() => new Promise(resolve => { late = resolve; }))
      .mockResolvedValueOnce(ok("markets", MARKETS_BRIEF));
    render(<StoryView event={EVENT} />);
    await pick("Cybersecurity");
    expect(screen.getByText(READER_BRIEF)).toBeInTheDocument();
    await pick("Markets");
    expect(vi.mocked(fetchBrief).mock.calls[0][4]?.aborted).toBe(true);
    await act(() => late(ok("cyber", null, { pending: true })));
    expect(await screen.findByText(MARKETS_BRIEF)).toBeInTheDocument();
    expect(fetchBrief).toHaveBeenCalledTimes(2);
    expect(track).not.toHaveBeenCalledWith("Lens", expect.objectContaining({ lens: "cyber" }));
    expect(vi.mocked(fetchQuestions).mock.calls.map(call => call[1])).toEqual(["reader", "markets"]);
  });

  it.each(["sign-out", "switch", "revision", "unrelated"])("clears an open reading and drops late answers on %s", async reason => {
    localStorage.setItem("prism.session.v1", SIGNED_IN);
    let late!: (r: BriefResult) => void;
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF))
      .mockImplementationOnce(() => new Promise(resolve => { late = resolve; }));
    const { rerender } = render(<StoryView event={EVENT} />);
    await pick("Cybersecurity");
    expect(await screen.findByText(CYBER_BRIEF)).toBeInTheDocument();
    await pick("Markets");
    await act(async () => {
      if (reason === "revision") rerender(<StoryView event={{ ...EVENT, last_updated_at: "2026-07-03T00:00:00Z" }} />);
      else if (reason === "unrelated") {
        history.pushState(null, "", "/story/other");
        rerender(<StoryView event={{ ...EVENT, id: "other" }} />);
      }
      else {
        if (reason === "sign-out") localStorage.removeItem("prism.session.v1");
        else localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "b", email: "b@example.org" }));
        window.dispatchEvent(new StorageEvent("storage", { key: "prism.session.v1" }));
      }
    });
    await act(() => late(ok("markets", MARKETS_BRIEF)));
    expect(screen.getByText(READER_BRIEF)).toBeInTheDocument();
    expect(screen.queryByText(CYBER_BRIEF)).toBeNull();
    expect(screen.queryByText(MARKETS_BRIEF)).toBeNull();
    expect(fetchBrief).toHaveBeenCalledTimes(2);
  });
});

function pick(name: string) {
  return userEvent.click(screen.getByRole("tab", { name }));
}

describe("intentional navigation", () => {
  const origin = crypto.randomUUID();
  const target = crypto.randomUUID();
  const first = { ...EVENT, id: origin, story_slug: "group" };
  const next = { ...first, id: target };
  const group = {
    id: crypto.randomUUID(), slug: "group", label: "Group", canonical_slug: "group", status: "active",
    boundary_status: "verified", next_before: null, counts: { developments: 2 }, timeline_cast: [],
    developments: [
      { id: target, title: "Later", first_published_at: "2026-09-04T00:00:00Z" },
      { id: origin, title: "Earlier", first_published_at: "2026-09-01T00:00:00Z" },
    ],
  } as unknown as NonNullable<Awaited<ReturnType<typeof fetchTrendingStory>>>;

  async function leave() {
    vi.mocked(fetchTrendingStory).mockResolvedValue(group);
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF));
    history.replaceState(null, "", "/story/" + origin);
    const view = render(<StoryView event={first} />);
    expect(await screen.findByRole("link", { name: /Later/ })).toBeInTheDocument();
    await pick("Cybersecurity");
    const link = await screen.findByRole("link", { name: /Later/, description: "Cybersecurity when available · May use a reading" });
    expect(link).not.toHaveAccessibleName(/May use/);
    await userEvent.click(link);
    const previous = history.state;
    expect(JSON.stringify(previous)).not.toContain(CYBER_BRIEF);
    history.pushState(null, "", "/story/" + target);
    return { ...view, previous };
  }

  it("checks both complete memberships and meters the next event separately, then rechecks on Back", async () => {
    const { rerender, previous } = await leave();
    vi.mocked(fetchBrief).mockResolvedValueOnce({ state: "signin_required", used: 3, limit: 3 });
    rerender(<StoryView event={next} />);
    expect(await screen.findByRole("button", { name: /Sign in to keep reading/ })).toBeInTheDocument();
    expect(screen.getByText(READER_BRIEF)).toBeInTheDocument();
    expect(screen.queryByText(CYBER_BRIEF)).toBeNull();
    expect(screen.queryByText(/May use a reading/)).toBeNull();
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF));
    history.replaceState(previous, "", "/story/" + origin);
    act(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
    rerender(<StoryView event={first} />);
    expect(await screen.findByText(CYBER_BRIEF)).toBeInTheDocument();
    expect(vi.mocked(fetchBrief).mock.calls.map(([id, lens]) => [id, lens])).toEqual([
      [origin, "cyber"], [target, "cyber"], [origin, "cyber"],
    ]);
  });

  it("rejects a late mount after rapid Back and Forward and reconciles once without a paid retry", async () => {
    const { rerender, previous } = await leave();
    const destination = { ...next, available_lenses: ["reader"] };
    await act(async () => rerender(<StoryView event={destination} />));
    await act(async () => {
      history.replaceState(previous, "", "/story/" + origin);
      window.dispatchEvent(new PopStateEvent("popstate"));
      history.replaceState(null, "", "/story/" + target);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    vi.mocked(fetchQuestions).mockClear();
    track.mockClear();
    rerender(<StoryView event={first} />);
    await userEvent.keyboard("12");
    expect(screen.queryByRole("tab")).toBeNull();
    expect(fetchQuestions).not.toHaveBeenCalled();
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(track).not.toHaveBeenCalledWith("Lens", expect.anything());
    expect(history.state?.prismReading).toBeUndefined();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/story/" + target, { scroll: false }));
    rerender(<StoryView event={first} />);
    await act(async () => rerender(<StoryView event={destination} />));
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText(READER_BRIEF)).toBeVisible();
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetchQuestions).mock.calls.map(([id, lens]) => [id, lens])).toEqual([[target, "reader"]]);
  });

  it.each(["pending", "success", "gate", "membership"])("invalidates late %s before Back unmounts the outgoing record", async reason => {
    const { rerender, previous } = await leave();
    let finish!: () => void;
    if (reason === "membership") {
      vi.mocked(fetchTrendingStory).mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(group); }));
    } else {
      vi.mocked(fetchBrief).mockImplementationOnce(() => new Promise(resolve => {
        finish = () => resolve(reason === "pending" ? ok("cyber", null, { pending: true }) :
          reason === "success" ? ok("cyber", CYBER_BRIEF) : { state: "signin_required", used: 3, limit: 3 });
      }));
    }
    await act(async () => rerender(<StoryView event={next} />));
    const count = reason === "membership" ? 1 : 2;
    expect(fetchBrief).toHaveBeenCalledTimes(count);
    const questions = vi.mocked(fetchQuestions).mock.calls.at(-1)!;
    history.replaceState(previous, "", "/story/" + origin);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      // Assert synchronously before React can flush the new route.
      expect(questions[4]?.aborted).toBe(true);
      if (count === 2) expect(vi.mocked(fetchBrief).mock.calls[1][4]?.aborted).toBe(true);
    });
    await act(async () => { finish(); });
    expect(fetchBrief).toHaveBeenCalledTimes(count);
    expect(vi.mocked(fetchQuestions).mock.calls.at(-1)).toBe(questions);
    expect(track.mock.calls.filter(([event]) => event === "Lens")).toHaveLength(1);
    expect(history.state.prismReading).toBe(previous.prismReading);
    vi.mocked(fetchBrief).mockResolvedValueOnce(ok("cyber", CYBER_BRIEF));
    rerender(<StoryView event={first} />);
    expect(await screen.findByText(CYBER_BRIEF)).toBeVisible();
    expect(fetchBrief).toHaveBeenCalledTimes(count + 1);
    expect(fetchBrief).toHaveBeenLastCalledWith(origin, "cyber", undefined, false, expect.any(AbortSignal));
  });

  it.each(["unsupported", "old payload", "different story", "different slug", "missing origin", "missing target",
    "provisional", "incomplete", "owner change", "new visit"])("does not transfer on %s", async reason => {
    const { rerender } = await leave();
    const destination = { ...next };
    const detail = { ...group };
    if (reason === "unsupported") destination.available_lenses = ["reader", "markets"];
    if (reason === "old payload") Reflect.deleteProperty(destination, "available_lenses");
    if (reason === "different story") detail.id = crypto.randomUUID();
    if (reason === "different slug") destination.story_slug = detail.slug = detail.canonical_slug = "other";
    if (reason === "missing origin" || reason === "missing target") {
      detail.developments = group.developments.map(d => d.id === (reason === "missing origin" ? origin : target)
        ? { ...d, id: crypto.randomUUID() } : d);
    }
    if (reason === "provisional") detail.boundary_status = "provisional";
    if (reason === "incomplete") detail.counts = { ...group.counts, developments: 3 };
    if (reason === "owner change") {
      localStorage.setItem("prism.session.v1", SIGNED_IN);
      act(() => { window.dispatchEvent(new Event("prism-session")); });
    }
    if (reason === "new visit") window.dispatchEvent(new Event("pagehide"));
    vi.mocked(fetchTrendingStory).mockResolvedValue(detail);
    await act(async () => rerender(<StoryView event={destination} />));
    expect(screen.getByText(READER_BRIEF)).toBeInTheDocument();
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetchQuestions).mock.calls.every(([id, lens]) => id !== target || lens === "reader")).toBe(true);
  });

  it("keeps an explicit gate on a same-owner return, never on a fresh visit or after an identity change", async () => {
    vi.mocked(fetchBrief).mockResolvedValue({ state: "signin_required", used: 3, limit: 3 });
    const view = render(<StoryView event={EVENT} />);
    await pick("Cybersecurity");
    await screen.findByRole("button", { name: /Sign in to keep reading/ });
    view.unmount();
    const saved = history.state;
    history.replaceState(null, "", "/other");
    window.dispatchEvent(new PopStateEvent("popstate"));
    history.replaceState(saved, "", "/story/e1");
    const fresh = render(<StoryView event={EVENT} />);
    expect(fetchBrief).toHaveBeenCalledTimes(1);
    fresh.unmount();
    window.dispatchEvent(new PopStateEvent("popstate"));
    const back = render(<StoryView event={EVENT} />);
    await screen.findByRole("button", { name: /Sign in to keep reading/ });
    expect(fetchBrief).toHaveBeenCalledTimes(2);
    await act(async () => back.rerender(<StoryView event={{ ...EVENT, last_updated_at: "2026-07-03T00:00:00Z" }} />));
    expect(screen.getByText(READER_BRIEF)).toBeInTheDocument();
    expect(fetchBrief).toHaveBeenCalledTimes(2);
    back.unmount();
    localStorage.setItem("prism.session.v1", SIGNED_IN);
    window.dispatchEvent(new Event("prism-session"));
    window.dispatchEvent(new PopStateEvent("popstate"));
    render(<StoryView event={EVENT} />);
    await screen.findByText(READER_BRIEF);
    expect(fetchBrief).toHaveBeenCalledTimes(2);
  });
});

describe("reading controls and context", () => {
  it("keeps shortcuts in displayed order and changes the record accent only on success", async () => {
    vi.mocked(fetchBrief).mockResolvedValueOnce({ state: "unavailable" }).mockResolvedValueOnce(ok("markets", MARKETS_BRIEF));
    render(<StoryView event={EVENT} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map(t => t.textContent)).toEqual(["General", "Markets", "Cybersecurity"]);
    expect(tabs.map(t => t.getAttribute("aria-keyshortcuts"))).toEqual(["1", "2", "3"]);
    expect(document.querySelector("#lens-brief kbd")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Summary" })).toBeNull();
    const article = screen.getByRole("article");
    await userEvent.keyboard("3");
    expect(await screen.findByText(/No Cybersecurity reading/)).toBeVisible();
    expect(article.style.getPropertyValue("--lens")).toContain("reader-lens-reader-ink");
    await userEvent.keyboard("2");
    expect(await screen.findByText(MARKETS_BRIEF)).toBeVisible();
    expect(article.style.getPropertyValue("--lens")).toContain("reader-lens-markets-ink");
    expect(vi.mocked(fetchBrief).mock.calls.map(call => call[1])).toEqual(["cyber", "markets"]);
  });

  it.each(["signin_required", "limit"] as const)("keeps the focused tab in view across a %s gate", async state => {
    vi.mocked(fetchBrief).mockResolvedValueOnce({ state, used: 3, limit: 3 });
    render(<StoryView event={{ ...EVENT, available_lenses: [...EVENT.available_lenses!, "new-role"] }} />);
    const strip = screen.getByRole("tablist", { name: "Reading" });
    const general = screen.getByRole("tab", { name: "General" });
    const cyber = screen.getByRole("tab", { name: "Cybersecurity" });
    const extra = screen.getByRole("tab", { name: "Additional" });
    strip.getBoundingClientRect = () => new DOMRect(16, 0, 288, 50);
    general.getBoundingClientRect = () => new DOMRect(20 - strip.scrollLeft, 0, 150, 44);
    cyber.getBoundingClientRect = () => new DOMRect(330 - strip.scrollLeft, 0, cyber.hasAttribute("aria-label") ? 215 : 199, 44);
    extra.getBoundingClientRect = () => new DOMRect(545 - strip.scrollLeft, 0, 150, 44);
    general.focus();
    await userEvent.keyboard("{End}");
    expect(extra).toHaveFocus();
    expect(extra.getBoundingClientRect().right).toBeLessThanOrEqual(304);
    await userEvent.keyboard("{ArrowLeft}");
    expect(cyber).toHaveFocus();
    expect(fetchBrief).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(cyber).toHaveAccessibleName(/spent/);
    act(() => {
      for (const observer of resizeObservers) {
        if (!observer.disconnected) observer.cb([], {} as ResizeObserver);
      }
    });
    expect(cyber).toHaveFocus();
    expect(cyber.getBoundingClientRect().left).toBeGreaterThanOrEqual(16);
    expect(cyber.getBoundingClientRect().right).toBeLessThanOrEqual(304);
    expect(general).toHaveAttribute("aria-selected", "true");
    expect(fetchBrief).toHaveBeenCalledTimes(1);
  });

  it("uses a served future lens by slug and never opens a reading on keyboard focus", async () => {
    vi.mocked(fetchBrief).mockResolvedValue(ok("new-role", MARKETS_BRIEF));
    render(<StoryView event={{ ...EVENT, available_lenses: ["new-role", "unknown"] }} />);
    const general = screen.getByRole("tab", { name: "General" });
    general.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Additional" })).toHaveFocus();
    expect(fetchBrief).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("region", { name: "Additional reading" })).toBeInTheDocument();
    expect(fetchBrief).toHaveBeenCalledWith("e1", "new-role", undefined, false, expect.any(AbortSignal));
  });

  it("keeps the evidence and linked consequence groups unchanged in a comparison", async () => {
    const source = { article_id: "a1", source_name: "A", source_slug: "a", language: "en",
      publisher: "a", title: "Report", url: "https://a.test/report", published_at: EVENT.last_updated_at };
    const effect = { id: "p", entity_name: "Company", effect: "cost_increase", direction: "negative",
      horizon: "weeks", confidence: null, parent_impact_id: null };
    const event = { ...EVENT, sources: [source], entities: [{ name: "Company", slug: "company" }], impacts: [
      { ...effect, id: "c", effect: "delay", parent_impact_id: "p", entity_name: "Other" },
      effect, { ...effect, id: "q", entity_name: "Another" },
    ] } as unknown as EventDetail;
    vi.mocked(fetchBrief).mockResolvedValue(ok("markets", MARKETS_BRIEF));
    render(<StoryView event={event} />);
    const impacts = within(screen.getByRole("region", { name: /Why it matters/ }));
    expect(impacts.getByRole("link", { name: "Company" })).toHaveAttribute("href", "/entity/company");
    expect(impacts.getByRole("heading", { name: "cost increase" })).toBeInTheDocument();
    expect(impacts.getAllByRole("listitem").map(row => row.textContent)).toEqual([
      expect.stringContaining("Company"), expect.stringContaining("Follow-on · delay"), expect.stringContaining("Another"),
    ]);
    const snapshot = () => Array.from(document.querySelectorAll(".record-hero, #sources, #so-what"), n => n.outerHTML);
    const before = snapshot();
    await userEvent.click(screen.getByRole("button", { name: "Compare perspectives" }));
    await userEvent.click(screen.getByRole("button", { name: "Compare with Markets" }));
    expect(await screen.findByText(MARKETS_BRIEF)).toBeInTheDocument();
    expect(snapshot()).toEqual(before);
  });
});
