import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChartRow, lensMarkers, rowSubject } from "@/components/ChartRow";
import type { FeedItem, OutletRef } from "@/lib/api";

const outlet = (slug: string, origin: OutletRef["origin"], language = "en", publisher = slug): OutletRef => ({
  slug, publisher, name: slug.toUpperCase(), code: slug.slice(0, 2).toUpperCase(), origin, language,
});

function item(over: Partial<FeedItem> = {}): FeedItem {
  return {
    id: "e1",
    title: "Crime Branch to re-arrest Dr. M.K Ram",
    headline_lang: "en",
    available_languages: [],
    summary: "s",
    sector: "finance",
    subsector: null,
    regions: [],
    image_url: null,
    is_regional: false,
    coverage: { origins: { IN: 3, UK: 1 }, unknown: 0 },
    event_type: null,
    source_count: 4,
    cvss_score: null,
    cvss_severity: null,
    kev_listed: false,
    cve_ids: [],
    tickers: [],
    catalyst: null,
    price_impact_direction: null,
    last_updated_at: "2026-09-05T16:05:00Z",
    latest_published_at: "2026-09-05T16:05:00Z",
    score: 1,
    outlets: [outlet("th", "national"), outlet("ht", "national"), outlet("pv", "regional", "kn"), outlet("bbc", "intl")],
    ...over,
  } as FeedItem;
}

const row = (it: FeedItem, props: Partial<Parameters<typeof ChartRow>[0]> = {}) =>
  render(
    <ol>
      <ChartRow item={it} {...props} />
    </ol>,
  );

describe("ChartRow — the meta line", () => {
  // Subject or place · time since the last report · languages, in that order.
  // finance prints its six-subject group, not the pipeline's ten.
  it("prints the subject group, then the time, then the languages", () => {
    row(item());
    const meta = document.querySelector(".p-meta")!;
    const texts = [...meta.querySelectorAll("span, time")].map((s) => s.textContent).filter((t) => t && t.trim());
    expect(texts[0]).toBe("Business & Markets");
    expect(meta.querySelector("time")).toHaveAttribute("dateTime", "2026-09-05T16:05:00Z");
    expect(texts.at(-1)).toBe("EN·KN");
  });

  it("omits the subject the page is already filtered to", () => {
    row(item(), { pageCode: "BIZ" });
    expect(screen.queryByText("Business & Markets")).toBeNull();
  });

  it('names the place when a story has no subject — never "Other"', () => {
    expect(rowSubject(item({ sector: "other", regions: ["IN", "IN-KA"] }), null)).toBe("Karnataka");
    expect(rowSubject(item({ sector: null, regions: ["IN"] }), null)).toBe("India");
    row(item({ sector: "other", regions: ["IN"] }));
    expect(screen.queryByText(/other/i)).toBeNull();
  });

  it("tags a headline in a script the reader did not choose, and only then", () => {
    row(item({ headline_lang: "kn", outlets: [outlet("th", "national")] }), { primaryLang: "en" });
    expect(screen.getByText("ಕನ್ನಡ")).toBeInTheDocument();
    row(item({ id: "e2", headline_lang: "kn", outlets: [outlet("th", "national")] }), { primaryLang: "kn" });
    expect(screen.getAllByText("ಕನ್ನಡ")).toHaveLength(1);
  });
});

describe("ChartRow — the coverage bar is the row's weight", () => {
  it("draws one segment per outlet origin in the fixed slot order and prints the count", () => {
    const { container } = row(item());
    const segs = [...container.querySelectorAll(".covbar > i")].map((i) => i.className);
    expect(segs).toEqual(["cov-national", "cov-intl", "cov-regional"]);
    expect(screen.getByText("4 outlets · 2 languages")).toBeInTheDocument();
  });

  it("counts mastheads, not feeds — six Hindu state feeds are one outlet", () => {
    row(item({ source_count: 2, outlets: [outlet("thehindu", "national"), outlet("thehindu_karnataka", "national", "en", "thehindu"), outlet("ndtv", "national")] }));
    expect(screen.getByText("2 outlets")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "THEHINDU, NDTV" })).toBeInTheDocument();
  });

  it("keeps the served outlet total when only one masthead is registered", () => {
    const { container } = row(item({ source_count: 3, outlets: [outlet("a", "national")] }));
    expect(screen.getByText("3 outlets")).toBeInTheDocument();
    expect(container.querySelector(".p-row--single")).toBeNull();
  });

  it("falls back to the source count when a row predates outlet data", () => {
    const { container } = row(item({ outlets: undefined, source_count: 6 }));
    expect(container.querySelectorAll(".covbar > i")).toHaveLength(1);
    expect(screen.getByText("6 outlets")).toBeInTheDocument();
  });

  it("sets a single-source story on a dashed card", () => {
    const { container } = row(item({ source_count: 1, outlets: [outlet("th", "national")] }));
    expect(container.querySelector("a")!.className).toContain("p-row--single");
    expect(screen.getByText("1 outlet · one source so far")).toBeInTheDocument();
  });

  it("marks the row the reader last opened", () => {
    row(item(), { lastOpened: true });
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "true");
    expect(screen.getByLabelText("Read")).toBeInTheDocument();
  });
});

describe("ChartRow — offered readings", () => {
  it("never infers an offer from legacy fields or links an unproven story", () => {
    const legacy = item({ tickers: ["X"], catalyst: "x", cve_ids: ["x"], kev_listed: true, cvss_score: 9 });
    row(legacy);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/story/e1");
    expect(screen.queryByText(/Markets reading|Cyber reading/)).toBeNull();
    expect(lensMarkers({ ...legacy, available_lenses: null, story_slug: null })).toEqual([]);
    expect(lensMarkers({ ...legacy, available_lenses: ["reader"] })).toEqual([]);
    expect(lensMarkers({ ...legacy, available_lenses: ["cyber"] }).map((m) => m.key)).toEqual(["cyber"]);
  });

  it("names the read in words, never colour alone", () => {
    row(item({ available_lenses: ["cyber", "markets", "reader"], story_slug: "s" }));
    expect(screen.getByText("Markets reading")).toBeInTheDocument();
    expect(screen.getByText("Cyber reading")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/story/e1");
  });
});

describe("ChartRow — the photograph, credited (founder, 2026-09-20)", () => {
  it("shows the report's image as a credited thumbnail: the outlet's icon on it, the alt says whose it is", () => {
    const outlet = { slug: "thehindu", publisher: "thehindu", name: "The Hindu", code: "TH", origin: "national", language: "en", domain: "thehindu.com" };
    const { container } = row(item({ image_url: "https://x/y.jpg", image_outlet: outlet }), { lead: true });
    const img = container.querySelector("figure img")!;
    expect(img).toHaveAttribute("src", "https://x/y.jpg");
    expect(img).toHaveAttribute("alt", "Photo: The Hindu");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(container.querySelector("figure [title='Photo: The Hindu']")).toBeInTheDocument();
  });

  it("keeps an uncredited photo off the lead and counts a multilingual masthead once", () => {
    const { container } = row(item({ image_url: "https://img.test/a", image_outlet: null, source_count: 1,
      outlets: [outlet("a", "national"), outlet("b", "national", "kn", "a")] }), { lead: true });
    expect(container.querySelector("figure")).toBeNull();
    expect(screen.getByText("1 outlet · 2 languages")).toBeInTheDocument();
  });

  it("a row without a picture keeps its shape: no figure, no empty box", () => {
    const { container } = row(item({ image_url: null }));
    expect(container.querySelector("figure")).toBeNull();
  });

  it("prints what changed on every row, larger on the lead", () => {
    // The lead's summary is set larger by .p-row--lead .p-row__sum (Design System v2).
    row(item({ summary: "The summary." }), { lead: true });
    expect(screen.getByText("The summary.").closest(".p-row--lead")).not.toBeNull();
    row(item({ id: "e2", summary: "Also shown." }));
    expect(screen.getByText("Also shown.").className).toContain("p-row__sum");
    expect(screen.getByText("Also shown.").closest(".p-row--lead")).toBeNull();
  });
});

describe("ChartRow — a hub follows only what asks to be indexed", () => {
  // Audit A3: 49–58 of a hub's 60 row links pointed at one-outlet records that
  // ask not to be indexed; each follow was a render of a page Google drops.
  it("marks a one-outlet record's link nofollow", () => {
    row(item({ indexable: false, source_count: 1 }));
    expect(screen.getByRole("link")).toHaveAttribute("rel", "nofollow");
  });

  it("leaves a record that asks to be indexed, or an older payload that does not say, plain", () => {
    row(item({ indexable: true }));
    row(item({ id: "e2", indexable: undefined }));
    for (const link of screen.getAllByRole("link")) expect(link).not.toHaveAttribute("rel");
  });
});

// The :lang() rules in globals.css (upright, taller line-height) need the row to say its language.
describe("ChartRow — the title's language", () => {
  it("tags a Kannada title and summary, and an English one only when the API says so", () => {
    row(item({ title: "ಬೆಂಗಳೂರು ಸುದ್ದಿ", summary: "ಬೆಂಗಳೂರು", headline_lang: null }));
    row(item({ id: "e2", title: "A tagged English title", headline_lang: "en" }));
    row(item({ id: "e3", title: "An untagged English title", headline_lang: null }));
    expect(screen.getByRole("heading", { name: "ಬೆಂಗಳೂರು ಸುದ್ದಿ" })).toHaveAttribute("lang", "kn");
    expect(screen.getByText("ಬೆಂಗಳೂರು")).toHaveAttribute("lang", "kn");
    expect(screen.getByRole("heading", { name: "A tagged English title" })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("heading", { name: "An untagged English title" })).not.toHaveAttribute("lang");
  });

  // Devanagari alone reads as Hindi; the API's tag is what tells Marathi apart.
  it("takes a Marathi title's language from the API's tag", () => {
    row(item({ title: "मुंबईत पावसाचा जोर", headline_lang: "mr" }));
    expect(screen.getByRole("heading", { name: "मुंबईत पावसाचा जोर" })).toHaveAttribute("lang", "mr");
  });

  // dir=auto, not rtl: the text sets the side, so an English title is never flipped.
  it("lets an Urdu title run right to left and leaves an English one alone", () => {
    row(item({ title: "شہر کی لائبریری پیر کو دوبارہ کھلے گی", headline_lang: "ur" }));
    row(item({ id: "e2", title: "An English title", headline_lang: "en" }));
    const urdu = screen.getByRole("heading", { name: "شہر کی لائبریری پیر کو دوبارہ کھلے گی" });
    expect(urdu).toHaveAttribute("lang", "ur");
    expect(urdu).toHaveAttribute("dir", "auto");
    expect(screen.getByRole("heading", { name: "An English title" })).not.toHaveAttribute("dir");
  });
});
