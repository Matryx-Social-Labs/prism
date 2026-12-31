/**
 * Every "outlets" count on the record page counts MASTHEADS (audit P0 #8 and the
 * story-page row in P1). One outlet's five reports are one outlet, not yet
 * corroborated; The Times of India and The Times of India — Delhi are one
 * publisher, so the header said "3 outlets" while "Quotes" said "4".
 */
import { describe, expect, it, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { OutletDirectory } from "@/components/story/ReportEvidence";
import { StoryView } from "@/components/StoryView";
import type { EventDetail } from "@/lib/api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []) };
});
vi.mock("@/lib/lenses", () => ({
  useLenses: () => [{ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }],
  lensMeta: () => ({ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }),
}));

const SRC = (id: string, slug: string, publisher: string, name: string, code: string) => ({
  article_id: id, source_name: name, source_slug: slug, publisher, code, origin: "national", language: "en",
  url: `https://x.example/${id}`, title: `T ${id}`, published_at: "2026-09-27T10:00:00Z", funding: null,
});

const BASE = {
  id: "e1", title: "A story", summary: "S", sector: "news", subsector: null, image_url: null,
  regions: [], occurred_at: "2026-09-27T00:00:00Z", last_updated_at: "2026-09-27T00:00:00Z",
  projection: {}, lens_briefs: { reader: "brief" }, lens_points: {}, available_lenses: ["reader"],
  coverage: null, entities: [], perspectives: [], impacts: [],
};

const quote = (text: string, article_id: string, source_name: string) => ({
  quote_text: text, quote_start: 0, quote_end: 0, article_id, source_name, url: `https://x.example/${article_id}`, published_at: null,
});

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

beforeEach(() => localStorage.clear());

describe("outlets are counted by masthead on the record page", () => {
  it("five reports from one newsroom: one outlet, not yet corroborated, one on the coverage legend", () => {
    const sources = [1, 2, 3, 4, 5].map((i) => SRC(`a${i}`, i % 2 ? "ie_india" : "ie_cities", "indianexpress", "The Indian Express", "IE"));
    render(<StoryView event={{ ...BASE, sources } as unknown as EventDetail} />);

    expect(screen.getAllByText("One source so far").length).toBeGreaterThan(0);
    const coverage = screen.getAllByRole("region", { name: /^coverage$/i })[0];
    expect(within(coverage).getByText("Reported by")).toBeInTheDocument();
    // The legend's count is outlets, the same number the heading prints — not reports.
    expect(within(document.getElementById("record-about")!).getByText("English national").textContent).toBe("English national1");
  });

  it("The Times of India and its Delhi desk are one outlet in Quotes, as in the header", () => {
    const sources = [
      SRC("a1", "toi", "timesofindia", "The Times of India", "TOI"),
      SRC("a2", "toi_delhi", "timesofindia", "The Times of India — Delhi", "TOI"),
      SRC("a3", "thehindu", "thehindu", "The Hindu", "TH"),
    ];
    const claims = [
      { speaker: "Parvesh Verma", claims: [quote("first thing said here at length", "a1", "The Times of India"), quote("second thing said here at length", "a2", "The Times of India — Delhi")] },
      { speaker: "Saheb Singh", claims: [quote("third thing said here at length", "a2", "The Times of India — Delhi")] },
    ];
    render(<StoryView event={{ ...BASE, sources, claims } as unknown as EventDetail} />);

    const said = screen.getAllByRole("region", { name: /quotes/i })[0];
    expect(within(said).getByRole("heading", { name: "Quotes 3" })).toBeVisible();
    // Each edition links to its own report, even under a shared masthead.
    expect(within(said).getByRole("link", { name: "Source 1: The Times of India" })).toHaveAttribute("href", expect.stringContaining("/a1#"));
    expect(within(said).getAllByRole("link", { name: "Source 2: The Times of India — Delhi" })[0]).toHaveAttribute("href", expect.stringContaining("/a2#"));
    const coverage = screen.getAllByRole("region", { name: /^coverage$/i })[0];
    expect(within(coverage).getByText("2 outlets")).toBeInTheDocument();
    expect(within(document.getElementById("record-about")!).getByText("English national").textContent).toBe("English national2");
  });
});

describe("the record's header on a phone", () => {
  // REGRESSION: `-order-1` on the deck (and `-order-2` on the arrival note) lifted
  // the photos above the header below 1024px, so a cold reader met chrome, a photo
  // and a thumbnail strip, and the headline started ~465px down.
  it("composes one headline and credited frame in reading order", () => {
    const source = { ...SRC("a1", "thehindu", "thehindu", "The Hindu", "TH"), image_url: "https://x.example/image", domain: "thehindu.com" };
    render(<StoryView event={{ ...BASE, sources: [source] } as unknown as EventDetail} />);
    const hero = document.querySelector("article header")!;
    const h1 = screen.getByRole("heading", { level: 1 });
    const deck = screen.getByRole("figure", { name: "Photographs from the reports" });
    expect(hero).toContainElement(h1);
    expect(hero).toContainElement(deck);
    expect(h1.compareDocumentPosition(deck) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(deck).getByRole("link")).toHaveAttribute("href", source.url);
    expect(within(deck).getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(deck).getByText(source.source_name)).toBeInTheDocument();
    expect(deck.querySelector(".outlet-mark img")).toBeInTheDocument();
  });
});

describe("the reading key under the coverage line", () => {
  it("shows with outlets", () => {
    const sources = [SRC("a1", "thehindu", "thehindu", "The Hindu", "TH")];
    render(<StoryView event={{ ...BASE, sources } as unknown as EventDetail} />);
    expect(within(document.getElementById("record-about")!).getByText("How to read this")).toBeInTheDocument();
  });

  it("is absent without", () => {
    render(<StoryView event={{ ...BASE, sources: [] } as unknown as EventDetail} />);
    expect(screen.queryByText("How to read this")).not.toBeInTheDocument();
  });
});

it("inspects the cited edition using its first API position and keeps unsupported readings unnumbered", () => {
  const first = SRC("a", "desk", "publisher", "Desk", "D");
  const edition = { ...first, article_id: "b", language: "ta", url: "https://x.example/edition?lang=ta" };
  const unavailable = { ...first, article_id: "c", url: "javascript:void(0)" };
  const claims = [{ speaker: "Speaker", claims: [
    quote("One attributed line", edition.article_id, edition.source_name),
    quote("Another attributed line", unavailable.article_id, unavailable.source_name),
    quote("Unmapped line", "absent", "Elsewhere"),
  ] }];
  render(<StoryView event={{ ...BASE, sources: [first, first, edition, unavailable], claims } as unknown as EventDetail} />);
  const coverage = within(document.getElementById("sources")!);
  expect(coverage.getByText("Reported by")).toBeVisible();
  fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
  expect(within(document.getElementById("record-about")!).getByText(/2 languages/)).toBeVisible();
  expect(coverage.getAllByRole("link")).toHaveLength(1);
  const brief = within(document.getElementById("lens-brief")!);
  expect(brief.queryByRole("button", { name: /Inspect report/ })).toBeNull();
  fireEvent.click(within(document.getElementById("said")!).getByRole("button", { name: "View all" }));
  const said = within(screen.getByRole("dialog", { name: "All quotes" }));
  for (const summary of said.getAllByText("Inspect report", { selector: "summary" })) fireEvent.click(summary);
  const marker = said.getByRole("button", { name: "Inspect report 3 from Desk" });
  fireEvent.click(marker);
  const preview = within(said.getByRole("region", { name: "Original report 3" }));
  const original = preview.getByRole("link");
  expect(original).toHaveAttribute("href", edition.url);
  expect(original).toHaveAttribute("target", "_blank");
  expect(original.querySelector("time")).toHaveAttribute("datetime", edition.published_at);
  expect(preview.getByText(edition.title)).toHaveAttribute("lang", "ta");
  expect(said.getByRole("link", { name: "Source 3: Desk" }).getAttribute("href")).toContain(edition.url);
  fireEvent.keyDown(marker, { key: "Escape" });
  expect(marker).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(said.getByRole("button", { name: "Inspect report 4 from Desk" }));
  const missing = within(said.getByRole("region", { name: "Original report 4" }));
  expect(missing.getByText("Original link unavailable")).toBeVisible();
  expect(missing.queryByRole("link")).toBeNull();
  expect(said.queryByRole("link", { name: "Source 4: Desk" })).toBeNull();
});

it("applies outlet eligibility before limiting the coverage preview", () => {
  const raw = ["nvd", "cisa_kev"].map(slug => SRC(slug, slug, "", slug, ""));
  const feeds = Array.from({ length: 4 }, (_, i) => ({
    ...SRC(String(i), String(i), "", "Unregistered", ""), language: "hi",
  }));
  const linked = SRC("linked", "edition", "publisher", "Publisher", "P");
  const missing = { ...linked, article_id: "missing", url: null };
  const { rerender } = render(<StoryView event={{
    ...BASE, sources: [...raw, ...feeds, missing, linked],
  } as unknown as EventDetail} />);
  const coverage = within(document.getElementById("sources")!);
  const lead = coverage.getByRole("link", { name: /Publisher/ });
  expect(lead).toHaveAttribute("href", linked.url);
  expect(lead).toHaveAttribute("title", linked.title);
  fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
  expect(within(document.getElementById("record-about")!).getByText(/2 languages/)).toBeVisible();
  expect(coverage.queryByText("Unregistered")).toBeNull();
  expect(screen.getByRole("button", { name: "View 8 original reports" })).toBeVisible();

  rerender(<StoryView event={{ ...BASE, sources: raw } as unknown as EventDetail} />);
  expect(document.getElementById("sources")).toBeNull();
  fireEvent.click(screen.getByText("About this record", { selector: "summary" }));
  expect(screen.getByRole("button", { name: "View 2 original reports" })).toBeVisible();
});

it("keeps pointer focus inside the citation through a second marker press or a preview action", () => {
  const source = SRC("id", "desk", "publisher", "Desk", "D");
  const claims = [{ speaker: "Speaker", claims: [quote("Attributed line", source.article_id, source.source_name)] }];
  render(<StoryView event={{ ...BASE, sources: [source], claims } as unknown as EventDetail} />);
  fireEvent.click(screen.getByRole("button", { name: /Expand statement/ }));
  fireEvent.click(screen.getByText("Inspect report", { selector: "summary" }));
  const marker = screen.getByRole("button", { name: "Inspect report 1 from Desk" });
  const previewRegion = () => screen.getByRole("region", { name: "Original report 1" });
  // WebKit moves focus to the nearest focusable ancestor before delivering click.
  function pointerDown(target: HTMLElement) {
    fireEvent.pointerDown(target);
    const ancestor = target.parentElement?.closest<HTMLElement>("[tabindex]");
    expect(ancestor).toBeTruthy();
    ancestor!.focus();
    expect(ancestor).toHaveFocus();
  }
  marker.focus();
  fireEvent.click(marker);
  pointerDown(marker);
  expect(marker).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(marker);
  expect(marker).toHaveAttribute("aria-expanded", "false");
  expect(marker).toHaveFocus();

  fireEvent.click(marker);
  pointerDown(within(previewRegion()).getByRole("link"));
  expect(marker).toHaveAttribute("aria-expanded", "true");
  fireEvent.pointerDown(document.body);
  expect(marker).toHaveAttribute("aria-expanded", "false");
});

it("keeps the current record's optional posts separate from its reports and citations", () => {
  const sources = ["a", "b"].map(id => SRC(id, "desk", "publisher", "Desk", "D"));
  const claims = [{ speaker: "Speaker", claims: [quote("Attributed line", "b", "Desk")] }];
  const event = { ...BASE, sources, claims } as unknown as EventDetail;
  const { rerender } = render(<StoryView event={event} />);
  const reporting = () => ["sources", "said"].map(id => document.getElementById(id)!.innerHTML);
  const before = reporting();
  expect(document.querySelector("#on-x")).toBeNull();
  const post = {
    post_id: "1", handle: "acct", name: "Account", tier: "media", profile_image_url: null,
    url: "https://x.com/acct/status/1", text: "Post", method: "url", score: 1,
    created_at: "2026-09-20T00:00:00Z",
  };
  const current = { ...event, x_posts: [post, { ...post, text: " " }] };
  rerender(<StoryView event={current} />);
  expect(within(screen.getByRole("region", { name: "On X" })).getAllByRole("listitem")).toHaveLength(1);
  expect(reporting()).toEqual(before);
  expect(screen.getAllByText("One source so far").length).toBeGreaterThan(0);
  expect(document.querySelector("#route")).toBeNull();

  vi.stubEnv("NEXT_PUBLIC_X_POSTS", "0");
  try {
    rerender(<StoryView event={current} />);
    expect(document.querySelector("#on-x, a[href='#on-x']")).toBeNull();
    expect(reporting()).toEqual(before);
  } finally {
    vi.unstubAllEnvs();
  }
  rerender(<StoryView event={{ ...event, id: "e2" }} />);
  expect(document.querySelector("#on-x, a[href='#on-x']")).toBeNull();
});


it("filters each masthead to matching editions before choosing a safe original", () => {
  const editions = Array.from({ length: 6 }, (_, i) => SRC(String(i), String(i), String(i), `Outlet ${i}`, String(i)));
  const first = { ...editions[0], source_name: "Hindi edition" };
  const tamil = { ...first, source_name: "Delhi edition", article_id: "ta", language: "ta", url: first.url + "/ta" };
  const missing = { ...first, article_id: "hi", language: "hi", url: null };
  render(<StoryView event={{ ...BASE, sources: [{ ...first, article_id: "unsafe", url: null }, first, tamil, missing, ...editions.slice(1)] } as unknown as EventDetail} />);
  const coverage = within(screen.getByRole("region", { name: "Coverage" }));
  expect(coverage.getAllByRole("link")[0]).toHaveAttribute("href", first.url);
  fireEvent.click(coverage.getByRole("button", { name: /View all 6 outlets/ }));
  const directory = within(screen.getByRole("dialog", { name: "Coverage" }));
  const expand = directory.getByRole("button", { name: "Expand sheet", pressed: false });
  fireEvent.click(expand);
  const reduce = directory.getByRole("button", { name: "Reduce sheet", pressed: true });
  expect(reduce).toHaveTextContent("Reduce");
  fireEvent.click(reduce);
  expect(expand).toHaveAccessibleName("Expand sheet");
  const input = directory.getByRole("searchbox");
  const search = (value: string) => fireEvent.change(input, { target: { value } });
  search("Tamil");
  expect(directory.getByRole("link")).toHaveAttribute("href", tamil.url);
  search("Hindi edition தமிழ்");
  expect(directory.getByRole("link")).toHaveAttribute("href", tamil.url);
  expect(directory.queryByText(tamil.title)).toBeNull();
  search("Hindi edition Hindi");
  expect(directory.queryByRole("link")).toBeNull();
  search("Hindi");
  expect(directory.queryByRole("link")).toBeNull();
  expect(directory.getByText("Original link unavailable")).toBeVisible();
  search("unmatched");
  expect(directory.getByRole("status")).toHaveTextContent("No matching outlets");
  fireEvent.click(directory.getByRole("button", { name: "Clear search" }));
  expect(input).toHaveFocus();
  expect(directory.getAllByRole("link")).toHaveLength(6);
});

it("reveals either clipped edge of the focused outlet within the results pane", () => {
  render(<OutletDirectory groups={[[SRC("a", "a", "a", "Outlet", "A")]]} />);
  const row = screen.getByRole("link");
  const list = row.parentElement!;
  vi.spyOn(list, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 280, 120));
  const bounds = vi.spyOn(row, "getBoundingClientRect");
  bounds.mockReturnValue(new DOMRect(0, 210, 280, 61));
  fireEvent.focus(row);
  expect(list.scrollTop).toBe(51);
  bounds.mockReturnValue(new DOMRect(0, 80, 280, 61));
  fireEvent.focus(row);
  expect(list.scrollTop).toBe(31);
  bounds.mockReturnValue(new DOMRect(0, 120, 280, 61));
  fireEvent.focus(row);
  expect(list.scrollTop).toBe(31);
});
