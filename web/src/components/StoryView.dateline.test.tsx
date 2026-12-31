/**
 * The record prints when it was first reported (audit 01 P1-2, 06 E9): the same
 * instant its NewsArticle JSON-LD publishes as datePublished, so the visible
 * date and the structured one cannot disagree. Absolute, on the IST clock.
 */
import { describe, expect, it, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { resizeObservers } from "../../vitest.setup";
import { StoryView } from "@/components/StoryView";
import type { EventDetail } from "@/lib/api";
import { newsArticleLd } from "@/lib/seo";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []) };
});
vi.mock("@/lib/lenses", () => ({
  useLenses: () => [{ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }],
  lensMeta: () => ({ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }),
}));

const SRC = (id: string, publisher: string, published_at: string | null) => ({
  article_id: id, source_name: publisher, source_slug: publisher, publisher, code: "X", origin: "national", language: "en",
  url: `https://x.example/${id}`, title: `T ${id}`, published_at, funding: null,
});

const event = (sources: ReturnType<typeof SRC>[]) => ({
  id: "e1", title: "A story", summary: "S", sector: "news", subsector: null, image_url: null,
  regions: [], occurred_at: "2026-09-27T00:00:00Z", last_updated_at: "2026-09-28T09:00:00Z",
  projection: {}, lens_briefs: { reader: "brief" }, lens_points: {}, available_lenses: ["reader"],
  coverage: null, entities: [], perspectives: [], impacts: [], sources,
}) as unknown as EventDetail;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});
beforeEach(() => localStorage.clear());

it("keeps the first touch for the lead entity card and restores its word on Escape", () => {
  const e = event([SRC("a1", "reuters", null)]);
  const entity = { name: e.sources[0].source_name, entity_type: "company", role: "", indexable: false };
  render(<StoryView event={{ ...e, summary: entity.name, entities: [entity] }} />);
  const word = document.querySelector<HTMLElement>(".record-dek .p-ent")!;
  const down = (pointerType: string) => fireEvent(word, Object.assign(
    new Event("pointerdown", { bubbles: true, cancelable: true }), { pointerType },
  ));
  let hit: Element = word.closest("p")!;
  Object.defineProperty(document, "elementFromPoint", { value: () => hit, configurable: true });
  try {
    // A browser-adjusted touch can send both mouseover and click to
    // the nearest anchor even though the finger landed on plain text.
    expect(down("touch")).toBe(false);
    fireEvent.mouseOver(word);
    expect(fireEvent.click(word)).toBe(false);
    expect(screen.queryByRole("tooltip")).toBeNull();
    hit = word;
    expect(down("touch")).toBe(false);
    expect(down("mouse")).toBe(true);
    fireEvent.mouseOver(word);
    expect(screen.getByRole("tooltip")).toBeVisible();
  } finally {
    Reflect.deleteProperty(document, "elementFromPoint");
  }
  fireEvent.focus(word);
  const action = screen.getByRole("link", { name: /All stories about/ });
  act(() => action.focus());
  fireEvent.keyDown(action, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
  expect(word).toHaveFocus();
});

describe("the record's first-reported time", () => {
  it("prints the earliest report's time in IST, the instant the JSON-LD publishes", () => {
    // Listed newest first, as the API does: the earliest is not the first row.
    const e = event([SRC("a2", "thehindu", "2026-09-28T04:10:00Z"), SRC("a1", "reuters", "2026-09-27T20:45:00Z"), SRC("a3", "mint", null)]);
    render(<StoryView event={e} />);
    const line = screen.getByText("28 Sept 2026 · 02:15 IST");
    expect(line.closest("summary")).toHaveAccessibleName(/First reported 28 Sept 2026 · 02:15 IST/);
    expect(newsArticleLd(e).datePublished).toBe("2026-09-27T20:45:00Z");
  });

  it("takes the API's first_published_at over a report dated outside the record's window", () => {
    // A live blog carrying the date of its first post, months back: the API's
    // window drops it, the bare minimum over the sources did not.
    const e = { ...event([SRC("a1", "reuters", "2026-06-02T10:00:00Z"), SRC("a2", "thehindu", "2026-09-27T20:45:00Z")]),
      first_published_at: "2026-09-27T20:45:00Z" } as EventDetail;
    render(<StoryView event={e} />);
    expect(screen.getByText("28 Sept 2026 · 02:15 IST")).toBeInTheDocument();
    expect(newsArticleLd(e).datePublished).toBe("2026-09-27T20:45:00Z");
  });

  it("keeps the same first article positions, publisher count and date on the page and in metadata", () => {
    const first = SRC("a1", "thehindu", "2026-09-27T20:45:00Z");
    const repeated = { ...SRC("a1", "reuters", "2026-09-26T00:00:00Z"), url: "https://x.test/repeat" };
    const edition = { ...SRC("a2", "thehindu", null), source_slug: "other", language: "hi", url: "https://x.test/edition" };
    const e = event([first, repeated, edition]);
    render(<StoryView event={e} />);
    expect(screen.getByText("28 Sept 2026 · 02:15 IST")).toBeInTheDocument();
    expect(screen.getByText("One source so far")).toBeInTheDocument();
    fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
    expect(document.getElementById("record-about")).toHaveTextContent("1 outlet · 2 reports");
    fireEvent.click(screen.getByRole("button", { name: "View 2 original reports" }));
    const coverage = screen.getByRole("dialog", { name: "All reports" });
    expect(coverage).toHaveTextContent("[3]");
    expect(coverage).not.toHaveTextContent("[2]");
    expect(document.querySelector('a[href="https://x.test/repeat"]')).toBeNull();
    const ld = newsArticleLd(e);
    expect(ld.datePublished).toBe(first.published_at);
    expect(ld.description).toMatch(/^1 outlet · 2 languages/);
    expect(ld.isBasedOn.map((s) => s.url)).not.toContain(repeated.url);
  });

  it("keeps the headline attribution and update together behind the first report time", () => {
    const source = SRC("a1", "reuters", "2026-09-27T20:45:00Z");
    const e = event([source]);
    render(<StoryView event={{ ...e, summary: e.title }} />);
    const first = screen.getByLabelText(/First reported/);
    const byline = screen.getByText(/reuters's headline/);
    expect(byline).not.toBeVisible();
    expect(document.querySelector(".record-dek")).toBeNull();
    expect(screen.getByRole("link", { name: /One source so far · Open report/ })).toHaveAttribute("href", source.url);
    fireEvent.click(first);
    expect(byline).toBeVisible();
    expect(screen.getByText(/^Updated/)).toBeVisible();
  });

  it("prints nothing when no report carries a time, rather than a guess", () => {
    render(<StoryView event={event([SRC("a1", "thehindu", null)])} />);
    expect(screen.queryByLabelText(/First reported/)).toBeNull();
  });
});

it("keeps the copy and link order when a multiline name needs more space", async () => {
  const entities = ["First", "Second"].map(name => ({ name, entity_type: "company", role: "", indexable: false }));
  const summary = "First went on to meet Second, then First left.";
  const { container } = render(<StoryView event={{ ...event([]), entities, summary }} />);
  const lead = container.querySelector<HTMLElement>(".record-dek p")!;
  const links = Array.from(lead.querySelectorAll("a"));
  expect(lead.textContent).toBe(summary);
  expect(links.map(link => link.textContent)).toEqual(["First", "Second"]);
  const phrase = lead.querySelector<HTMLElement>(".record-phrase")!;
  const term = links[1].closest(".record-term")!;
  expect(term.textContent).toBe("Second,");
  expect(links[1].textContent).toBe("Second");
  expect(phrase).not.toHaveAttribute("data-keep");
  let clearance = "group";
  links[0].getBoundingClientRect = () => new DOMRect(0, 0, 68, 78);
  links[1].getBoundingClientRect = () => {
    const kept = phrase.hasAttribute("data-keep");
    if (clearance === "extra line" && kept) return new DOMRect(0, 100, 44, 44);
    const clear = clearance === "natural" || (clearance === "group" && kept);
    return new DOMRect(clear ? 70 : 0, 68, 44, 44);
  };
  const resize = () => act(async () => {
    for (const entry of resizeObservers) if (!entry.disconnected) entry.cb([], {} as ResizeObserver);
    await new Promise(requestAnimationFrame);
  });
  await resize();
  expect(phrase).toHaveAttribute("data-keep");
  expect(lead.dataset.wrap).toBeUndefined();
  for (const mode of ["dense", "extra line"]) {
    clearance = mode;
    await resize();
    expect(lead.dataset.wrap).toBe("dense");
    expect(phrase).not.toHaveAttribute("data-keep");
  }
  clearance = "natural";
  await resize();
  expect(lead.dataset.wrap).toBeUndefined();
  expect(phrase).not.toHaveAttribute("data-keep");
  expect(lead.textContent).toBe(summary);
});

describe("the record's publication and revision clocks", () => {
  const first = "2026-09-27T20:45:00Z";
  const latest = "2026-09-28T03:00:00Z";
  const served = "2026-09-28T05:00:00Z";
  const revision = "2026-09-28T09:00:00Z";

  it.each([
    [served, latest, served],
    [null, latest, latest],
    ["invalid", latest, latest],
    [null, null, revision],
  ])("uses projection %s, then publication %s, then the legacy revision", (projection, report, expected) => {
    const e = {
      ...event([SRC("a1", "thehindu", report), SRC("a2", "mint", null)]),
      first_published_at: first, projection: { latest_published_at: projection }, last_updated_at: revision,
    };
    render(<StoryView event={e} />);
    expect(screen.getByText(/^Updated/).querySelector("time")).toHaveAttribute("datetime", expected);
    expect(screen.getByText("28 Sept 2026 · 02:15 IST")).toHaveAttribute("datetime", first);
    expect(newsArticleLd(e).dateModified).toBe(revision);
  });
});

// Urdu runs right to left: the headline and the summary take their direction from their own text.
describe("an Urdu record's direction", () => {
  it("puts dir=auto on the h1 and the summary", () => {
    const e = { ...event([SRC("a1", "inquilab", null)]), title: "شہر کی لائبریری پیر کو دوبارہ کھلے گی", summary: "لائبریری پیر کو کھلے گی" } as EventDetail;
    render(<StoryView event={e} />);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveAttribute("lang", "ur");
    expect(h1).toHaveAttribute("dir", "auto");
    expect(screen.getByText("لائبریری پیر کو کھلے گی").closest("[lang]")).toHaveAttribute("dir", "auto");
  });
});
