import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import SourcesPage from "@/app/admin/sources/page";
import { AdminError, type AdminSource, type Sources } from "@/lib/admin";

const fetchSources = vi.hoisted(() => vi.fn());
const addSource = vi.hoisted(() => vi.fn());
const setSourceEnabled = vi.hoisted(() => vi.fn());
const ADMIN = vi.hoisted(() => ({ session: { token: "t", userId: "u", email: "f@example.test" }, email: "f@example.test" }));
vi.mock("@/components/admin/AdminShell", async (orig) => ({ ...(await orig<typeof import("@/components/admin/AdminShell")>()), useAdmin: () => ADMIN }));
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), fetchSources, addSource, setSourceEnabled }));

const WEEK = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"];
const strip = (counts: number[]) => WEEK.map((day, i) => ({ day, fetched: counts[i] }));

const row = (over: Partial<AdminSource>): AdminSource => ({
  slug: "t_a", name: "Alpha Times", source_type: "rss", publisher: null, country: "IN", language: "en", state: null,
  sector: null, url: "https://example.test/a.xml", enabled: true, paused_reason: null,
  checked_at: "2026-12-12T04:00:00Z", ok_at: "2026-12-12T03:00:00Z", fail_count: 0,
  fetched: 0, fetched_by_day: strip([0, 0, 0, 0, 0, 0, 0]),
  rejected: null, duplicate: null, snippet: null, median_words: null, attached: null, cost_usd: null,
  ...over,
});

const data: Sources = {
  days: 7,
  window_start: WEEK[0],
  cost_recorded_days: 3,
  counters_unavailable: false,
  sources: [
    row({ slug: "t_a", name: "Alpha Times", fetched: 12, fetched_by_day: strip([1, 1, 2, 2, 2, 2, 2]),
      rejected: { k: 3, n: 4 }, duplicate: { k: 0, n: 12 }, snippet: { k: 2, n: 8 },
      median_words: { value: 412, n: 8 }, attached: { k: 5, n: 8 }, cost_usd: 0.0123 }),
    row({ slug: "t_b", name: "Beta Daily", fetched: 300, fetched_by_day: strip([40, 40, 40, 40, 40, 50, 50]),
      rejected: { k: 30, n: 120 }, duplicate: { k: 3, n: 300 }, snippet: { k: 60, n: 240 },
      median_words: { value: 650, n: 240 }, attached: { k: 180, n: 240 }, cost_usd: 0.5 }),
    row({ slug: "t_c", name: "Gamma Post", enabled: false, paused_reason: "Publisher asked us to stop" }),
  ],
};

const table = async () => within(await screen.findByRole("table"));
/** The table's source rows (a <tr> with a row header), not the confirm rows between them. */
const bodyRows = (t: ReturnType<typeof within>): HTMLElement[] =>
  t.getAllByRole("row").slice(1).filter((r: HTMLElement) => r.querySelector("th[scope=row]"));
const cell = (r: HTMLElement, column: string) => {
  const heads = [...r.closest("table")!.querySelectorAll("thead th")].map((h) => h.textContent?.trim());
  return r.children[heads.indexOf(column)] as HTMLElement;
};

beforeEach(() => {
  fetchSources.mockReset().mockResolvedValue(data);
  addSource.mockReset().mockResolvedValue({ slug: "t_new", enabled: true });
  setSourceEnabled.mockReset().mockResolvedValue({});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the sources page", () => {
  it("lists every source with its seven-day strip and its last poll", async () => {
    render(<SourcesPage />);
    const t = await table();
    expect(bodyRows(t).map((r) => r.querySelector("th")!.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining("t_a"), expect.stringContaining("t_b"), expect.stringContaining("t_c")]),
    );
    const a = bodyRows(t).find((r) => r.textContent?.includes("t_a"))!;
    expect(within(a).getByRole("img", { name: /12 fetched in 7 days/ })).toBeInTheDocument();
    expect(cell(a, "Attributed cost")).toHaveTextContent("$0.0123");
    expect(screen.getByText(/only the stages that carry a source/i)).toHaveTextContent("3 of the last 7 days");
  });

  it("prints k of n below 30 and a percentage from 30 on, with the median's n", async () => {
    render(<SourcesPage />);
    const t = await table();
    const [a, b] = ["t_a", "t_b"].map((s) => bodyRows(t).find((r) => r.textContent?.includes(s))!);
    expect(cell(a, "Rejected")).toHaveTextContent("3 of 4");
    expect(cell(b, "Rejected")).toHaveTextContent("25%");
    expect(cell(b, "Rejected")).not.toHaveTextContent("of");
    expect(cell(a, "Median words")).toHaveTextContent("412");
    expect(cell(a, "Median words")).toHaveTextContent("n 8");
  });

  it("prints a counter with nothing to count as not counted yet, never 0", async () => {
    render(<SourcesPage />);
    const c = bodyRows(await table()).find((r) => r.textContent?.includes("t_c"))!;
    for (const column of ["Rejected", "Duplicate", "Snippet only", "Median words", "Attached", "Attributed cost"]) {
      expect(cell(c, column).textContent, column).toBe("—");
      expect(within(cell(c, column)).getByLabelText("Not counted yet"), column).toBeInTheDocument();
    }
  });

  it("says it is loading until the sources arrive, and a timed-out count in words", async () => {
    let fail: (e: unknown) => void = () => {};
    fetchSources.mockReset().mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    render(<SourcesPage />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    fail(new AdminError(503, "counters timed out"));
    expect(await screen.findByRole("alert")).toHaveTextContent("counters timed out");
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  it("still lists every source and its controls when the counters could not be read", async () => {
    const uncounted = { fetched: null, fetched_by_day: null, rejected: null, duplicate: null, snippet: null, median_words: null, attached: null };
    fetchSources.mockReset().mockResolvedValue({
      ...data,
      counters_unavailable: true,
      sources: data.sources.map((s) => ({ ...s, ...uncounted, cost_usd: null })),
    });
    render(<SourcesPage />);
    expect(await screen.findByText(/counters could not be read/i)).toBeInTheDocument();
    const a = bodyRows(await table()).find((r) => r.textContent?.includes("t_a"))!;
    expect(cell(a, "Fetched").textContent).toBe("—");
    expect(cell(a, "Last 7 days").textContent).toBe("—");
    expect(screen.getByRole("button", { name: "Pause t_a" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resume t_c" })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Add a source" })).toBeInTheDocument();
  });

  it("sorts by a clicked header and says so with aria-sort", async () => {
    const user = userEvent.setup();
    render(<SourcesPage />);
    const t = await table();
    const head = t.getByRole("columnheader", { name: /Fetched/ });
    expect(t.getByRole("columnheader", { name: /Source/ })).toHaveAttribute("aria-sort", "ascending");
    expect(head).not.toHaveAttribute("aria-sort");
    await user.click(within(head).getByRole("button"));
    expect(head).toHaveAttribute("aria-sort", "descending");
    expect(bodyRows(t).map((r) => r.querySelector("th")!.textContent)[0]).toContain("t_b");
    await user.click(within(head).getByRole("button"));
    expect(head).toHaveAttribute("aria-sort", "ascending");
    expect(bodyRows(t).map((r) => r.querySelector("th")!.textContent)[0]).toContain("t_c");
  });

  it("sorts attributed cost both ways with the uncounted row last each time", async () => {
    const user = userEvent.setup();
    render(<SourcesPage />);
    const t = await table();
    const cost = within(t.getByRole("columnheader", { name: /Attributed cost/ })).getByRole("button");
    const order = () => bodyRows(t).map((r) => r.querySelector("th")!.textContent!.match(/t_[a-z]/)![0]);
    await user.click(cost);
    expect(order()).toEqual(["t_b", "t_a", "t_c"]);
    await user.click(cost);
    expect(order()).toEqual(["t_a", "t_b", "t_c"]);
  });

  it("asks before pausing, refuses without a reason, then posts it", async () => {
    const user = userEvent.setup();
    render(<SourcesPage />);
    await user.click(await screen.findByRole("button", { name: "Pause t_a" }));
    const ask = screen.getByRole("group", { name: "Yes, pause" });
    expect(screen.getByLabelText(/Why pause/)).toHaveFocus();
    expect(within(ask).getByRole("button", { name: "Yes, pause" })).toBeDisabled();
    await user.click(within(ask).getByRole("button", { name: "Yes, pause" }));
    expect(setSourceEnabled).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Why pause/), "Paywalled now");
    await user.click(within(ask).getByRole("button", { name: "Yes, pause" }));
    expect(setSourceEnabled).toHaveBeenCalledWith(ADMIN.session, "t_a", false, "Paywalled now");
    expect(screen.queryByRole("group", { name: "Yes, pause" })).not.toBeInTheDocument();
    await waitFor(() => expect(fetchSources).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "Pause t_a" })).toHaveFocus();
  });

  it("keeps the confirm open and says so when a pause is refused", async () => {
    const user = userEvent.setup();
    setSourceEnabled.mockRejectedValueOnce(new AdminError(422, "say why the source is paused"));
    render(<SourcesPage />);
    await user.click(await screen.findByRole("button", { name: "Pause t_a" }));
    await user.type(screen.getByLabelText(/Why pause/), "x");
    await user.click(screen.getByRole("button", { name: "Yes, pause" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("say why the source is paused");
    expect(screen.getByRole("group", { name: "Yes, pause" })).toBeInTheDocument();
  });

  it("gives focus back to the row's button when the confirm is dismissed", async () => {
    const user = userEvent.setup();
    render(<SourcesPage />);
    await user.click(await screen.findByRole("button", { name: "Resume t_c" }));
    expect(screen.getByRole("button", { name: "Yes, resume" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.getByRole("button", { name: "Resume t_c" })).toHaveFocus();
  });

  it("shows why a source was paused before it is resumed", async () => {
    const user = userEvent.setup();
    render(<SourcesPage />);
    await user.click(await screen.findByRole("button", { name: "Resume t_c" }));
    const ask = screen.getByRole("group", { name: "Yes, resume" });
    expect(ask).toHaveTextContent("Publisher asked us to stop");
    await user.click(within(ask).getByRole("button", { name: "Yes, resume" }));
    expect(setSourceEnabled).toHaveBeenCalledWith(ADMIN.session, "t_c", true, undefined);
    expect(screen.queryByRole("group", { name: "Yes, resume" })).not.toBeInTheDocument();
    await waitFor(() => expect(fetchSources).toHaveBeenCalledTimes(2));
  });

  it("adds a source and shows the API's refusal in its words", async () => {
    const user = userEvent.setup();
    addSource.mockRejectedValueOnce(new AdminError(409, "already a source: t_a"));
    render(<SourcesPage />);
    const form = within(await screen.findByRole("form", { name: "Add a source" }));
    await user.type(form.getByLabelText("Slug"), "t_new");
    await user.type(form.getByLabelText("Name"), "New Times");
    await user.type(form.getByLabelText("Feed address"), "https://example.test/new.xml");
    await user.click(form.getByRole("button", { name: "Add" }));
    expect(await form.findByRole("alert")).toHaveTextContent("already a source: t_a");
    expect(addSource).toHaveBeenCalledWith(ADMIN.session, {
      slug: "t_new", name: "New Times", url: "https://example.test/new.xml", country: "IN", language: "en",
      publisher: undefined, state: undefined,
    });
    await user.click(form.getByRole("button", { name: "Add" }));
    expect(await form.findByRole("status")).toHaveTextContent("t_new");
    expect(fetchSources).toHaveBeenCalledTimes(2);
  });

  it("prints FastAPI's own validation answer as words, not [object Object]", async () => {
    const real = await vi.importActual<typeof import("@/lib/admin")>("@/lib/admin");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: [{ loc: ["body", "slug"], msg: "String should match pattern" }] }), { status: 422 })));
    await expect(real.addSource(ADMIN.session, { slug: "x", name: "n", url: "u", country: "IN", language: "en" })).rejects.toThrow(
      "String should match pattern",
    );
  });
});
