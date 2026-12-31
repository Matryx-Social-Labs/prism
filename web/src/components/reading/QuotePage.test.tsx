import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ClaimOut, EventDetail } from "@/lib/api";
import QuotePage from "@/app/story/[id]/quote/[n]/page";

const fetchEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async () => ({ ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")), fetchEvent }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NEXT_NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`NEXT_REDIRECT ${to}`); },
  permanentRedirect: (to: string) => { throw new Error(`NEXT_PERMANENT_REDIRECT ${to}`); },
}));

const claim = (over: Partial<ClaimOut> = {}): ClaimOut => ({
  id: "q1",
  also_in: [],
  speech: "direct",
  quote_text: "We will reopen the bridge on Monday.",
  quote_start: null,
  quote_end: null,
  context_before: "The minister told reporters",
  context_after: "Traffic police will manage the diversion.",
  article_id: "a2",
  source_name: "The Hindu",
  url: "https://x.test/a2",
  published_at: "2026-09-24T06:00:00Z",
  lang: "en",
  translated: false,
  ...over,
});

const event = (c: ClaimOut): EventDetail =>
  ({
    id: "e1",
    title: "Bridge reopens",
    summary: null,
    sector: "politics",
    subsector: null,
    image_url: null,
    regions: [],
    occurred_at: null,
    last_updated_at: "2026-09-24T06:00:00Z",
    projection: {},
    lens_briefs: {},
    lens_points: {},
    available_lenses: [],
    coverage: null,
    entities: [],
    sources: [
      { article_id: "a1", source_name: "Mint", source_slug: "mint", code: "LM", origin: "national", url: null, title: "r", published_at: null, funding: null },
      { article_id: "a2", source_name: "The Hindu", source_slug: "hindu", code: "TH", origin: "national", url: null, title: "r", published_at: null, funding: null },
    ],
    perspectives: [],
    impacts: [],
    claims: [{ speaker: "A Minister", role: "Minister of Roads", claims: [c] }],
  }) as unknown as EventDetail;

const open = async (id = "0-0") => render(await QuotePage({ params: Promise.resolve({ id: "e1", n: id }) }));

beforeEach(() => fetchEvent.mockReset());

describe("/story/[id]/quote/[n] — the quote's own page", () => {
  it("prints the words, who said them, where and when, and the article around them", async () => {
    fetchEvent.mockResolvedValue(event(claim()));
    await open();
    expect(screen.getByText("“We will reopen the bridge on Monday.”")).toBeInTheDocument();
    expect(screen.getByText("A Minister")).toBeInTheDocument();
    expect(screen.getByText("Minister of Roads")).toBeInTheDocument();
    // [n] is the report's place in the record's own list, the index the story page uses.
    expect(screen.getByText(/^THE HINDU · \[2\] · 24 SEPT/)).toBeInTheDocument();
    expect(screen.getByText("Word for word, checked against the article.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open at the quote/ }).getAttribute("href")).toMatch(/^https:\/\/x\.test\/a2#:~:text=/);
    expect(screen.getByRole("heading", { name: "In the article" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Bridge reopens/ })).toHaveAttribute("href", "/story/e1");
  });

  it("says the outlet translated the words, never that they are word for word", async () => {
    fetchEvent.mockResolvedValue(event(claim({ lang: "hi", translated: true, quote_text: "सोमवार को पुल खुलेगा।" })));
    await open();
    expect(screen.getByText("Checked against the article. The outlet translated these words.")).toBeInTheDocument();
    expect(screen.queryByText("Word for word, checked against the article.")).not.toBeInTheDocument();
    expect(screen.getByText("translation")).toBeInTheDocument();
  });

  it("marks an untagged Hindi quote as Hindi from its script, as Said does", async () => {
    fetchEvent.mockResolvedValue(event(claim({ lang: null, quote_text: "सोमवार को पुल खुलेगा।" })));
    await open();
    expect(screen.getByText("“सोमवार को पुल खुलेगा।”").closest("blockquote")).toHaveAttribute("lang", "hi");
    expect(screen.getByText("सोमवार को पुल खुलेगा।", { selector: "mark" }).closest("p")).toHaveAttribute("lang", "hi");
  });

  it("leaves out the article's words when the span could not be re-verified", async () => {
    fetchEvent.mockResolvedValue(event(claim({ context_before: "", context_after: "" })));
    await open();
    expect(screen.queryByRole("heading", { name: "In the article" })).not.toBeInTheDocument();
  });

  it("opens a quote at its words' address, and shares that address", async () => {
    fetchEvent.mockResolvedValue(event(claim({ id: "a1b2c3d4e5f6" })));
    await open("a1b2c3d4e5f6");
    expect(screen.getByText("“We will reopen the bridge on Monday.”")).toBeInTheDocument();
  });

  it("keeps a link shared before the quote checks working", async () => {
    // 1-0 was this quote's position on the card before a withdrawn speaker
    // (0) left it; the API maps the old position to the words' id.
    fetchEvent.mockResolvedValue({ ...event(claim({ id: "a1b2c3d4e5f6" })), quote_aliases: { "1-0": "a1b2c3d4e5f6" } });
    await open("1-0");
    expect(screen.getByText("“We will reopen the bridge on Monday.”")).toBeInTheDocument();
  });

  it("follows a merged record by the quote's words; an old position can only follow to the record", async () => {
    // The record e1 was folded into e9: fetchEvent answers with the survivor.
    fetchEvent.mockResolvedValue({ ...event(claim({ id: "a1b2c3d4e5f6" })), id: "e9" });
    await expect(open("a1b2c3d4e5f6")).rejects.toThrow("NEXT_PERMANENT_REDIRECT /story/e9/quote/a1b2c3d4e5f6");
    await expect(open("0-0")).rejects.toThrow(/^NEXT_PERMANENT_REDIRECT \/story\/e9$/);
  });

  it("prints reported words as the article's report, never inside quotation marks", async () => {
    fetchEvent.mockResolvedValue(event(claim({ id: "r1", lang: "kn", speech: "reported", quote_text: "ಪೌರಕಾರ್ಮಿಕ ಪಾತ್ರ ಅತ್ಯಂತ ಮಹತ್ವದ್ದಾಗಿದೆ" })));
    await open("r1");
    // The words as the page's lead (the "In the article" passage marks them too).
    const [lead] = screen.getAllByText("ಪೌರಕಾರ್ಮಿಕ ಪಾತ್ರ ಅತ್ಯಂತ ಮಹತ್ವದ್ದಾಗಿದೆ");
    expect(lead.closest("blockquote")).toBeNull();
    expect(screen.queryByText(/“ಪೌರಕಾರ್ಮಿಕ/)).not.toBeInTheDocument();
    expect(screen.getByText("reported")).toBeInTheDocument();
    expect(screen.getByText("The article's report of what was said, checked against the article. Not a quote.")).toBeInTheDocument();
    expect(screen.queryByText("Word for word, checked against the article.")).not.toBeInTheDocument();
  });

  it("keeps both evidence labels and omits an unavailable original", async () => {
    fetchEvent.mockResolvedValue(event(claim({ speech: "reported", translated: true, lang: null, url: "javascript:void(0)" })));
    await open();
    expect(screen.getByText("reported")).toBeVisible();
    expect(screen.getByText("translation")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Open at the line" })).toBeNull();
  });

  it("sends a link to a withdrawn or unknown quote to its story, never a 404", async () => {
    fetchEvent.mockResolvedValue({ ...event(claim({ id: "a1b2c3d4e5f6" })), quote_aliases: { "1-0": "a1b2c3d4e5f6" } });
    await expect(open("0-0")).rejects.toThrow(/^NEXT_REDIRECT \/story\/e1$/);
    await expect(open("ffffffffffff")).rejects.toThrow(/^NEXT_REDIRECT \/story\/e1$/);
  });
});
