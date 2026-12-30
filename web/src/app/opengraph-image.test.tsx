import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The share cards as the routes build them (audit 06 §2.4 I1–I4). Both
// renderers' ImageResponse are swapped for a holder of the element it was
// given, so the card's words can be read in the DOM; the renderers themselves
// are not under test (cards.render.test.tsx renders one for real).
const takumi = vi.hoisted(() => ({ fail: false }));
vi.mock("takumi-js/response", () => ({
  ImageResponse: class {
    renderer = "takumi";
    ready = takumi.fail ? Promise.reject(new Error("render failed")) : Promise.resolve();
    constructor(public element: ReactElement, public init: unknown) {}
  },
}));
vi.mock("next/og", () => ({
  ImageResponse: class {
    renderer = "next/og";
    constructor(public element: ReactElement, public init: unknown) {}
  },
}));
const ogFonts = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ogFonts", async () => ({ ...(await vi.importActual<typeof import("@/lib/ogFonts")>("@/lib/ogFonts")), ogFonts }));
const fetchEvent = vi.hoisted(() => vi.fn());
const fetchSources = vi.hoisted(() => vi.fn());
const fetchTrendingStory = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async () => ({ ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")), fetchEvent, fetchSources, fetchTrendingStory }));

import * as siteRoute from "@/app/opengraph-image";
import * as storyRoute from "@/app/story/[id]/opengraph-image";
import { GET as downloadCard } from "@/app/card/[format]/[...path]/route";
import * as quoteRoute from "@/app/story/[id]/quote/[n]/opengraph-image";
import * as trendingRoute from "@/app/trending/[slug]/opengraph-image";
import { cardImage, storyCard as buildStory } from "@/lib/cards";
import { SITE_HEADLINE, SITE_LINE, SiteCard } from "@/lib/ogCard";

type Held = { element: ReactElement; renderer: string; init: { fonts?: { name: string }[] } };
const cardText = async (res: unknown) => render((await res as Held).element).container.textContent ?? "";
/** The element in a rendered card whose own words are exactly `text`. */
const block = (res: Held, text: string) =>
  [...render(res.element).container.querySelectorAll<HTMLElement>("div, span")].find((el) => el.textContent === text)!;

const report = (id: string, publisher: string, language: string, origin = "national") => ({
  article_id: id, source_name: publisher, source_slug: publisher, publisher, origin, language,
  url: `https://x.example/${id}`, title: `T ${id}`, published_at: "2026-09-27T10:00:00Z", funding: null,
});

const record = (over: Record<string, unknown> = {}) => ({
  id: "e1", title: "The council widens the ring road", summary: null, sector: "politics", story_slug: null,
  last_updated_at: "2026-09-27T12:00:00Z", monitored_outlets: 42,
  sources: [report("a1", "thehindu", "en"), report("a2", "prajavani", "kn", "regional"), report("a3", "reuters", "en", "wire")],
  ...over,
});

const storyCard = () => storyRoute.default({ params: Promise.resolve({ id: "e1" }) });

beforeEach(() => {
  takumi.fail = false;
  ogFonts.mockReset().mockResolvedValue({ fonts: [], complete: true });
  fetchEvent.mockReset();
  fetchSources.mockReset().mockResolvedValue({ outlets: 40, checked_at: null, feeds: [] });
  fetchTrendingStory.mockReset().mockResolvedValue(null);
});

// D-18: a share image carries the labelled headline plus counts and no other generated text.
describe("the record's share card", () => {
  const arc = { slug: "ring-road", label: "The ring road dispute", boundary_status: "verified" };

  it("prints the story's name, the headline, its byline and who reported it", async () => {
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road", headline_by: "prism" }));
    fetchTrendingStory.mockResolvedValue(arc);
    const text = await cardText(storyCard());
    expect(text).toContain("Story: The ring road dispute");
    expect(text).toContain("The council widens the ring road");
    expect(text).toContain("Prism's headline, from 3 reports");
    expect(text).toContain("Reported by 3 outlets in 2 languages");
  });

  it("prints no status pill, no update time and no monitored denominator", async () => {
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road" }));
    fetchTrendingStory.mockResolvedValue(arc);
    const text = await cardText(storyCard());
    expect(text).not.toMatch(/Verified record|Provisional grouping|One source so far/);
    expect(text).not.toMatch(/updated/i);
    expect(text).not.toContain("monitored outlets");
    expect(fetchSources).not.toHaveBeenCalled();
  });

  it("says one outlet in one language for a single source, and names its outlet's headline", async () => {
    fetchEvent.mockResolvedValue(record({ sources: [report("a1", "thehindu", "en")] }));
    const text = await cardText(storyCard());
    expect(text).toContain("Reported by 1 outlet in 1 language");
    expect(text).toContain("thehindu's headline · 1 report");
    expect(text).not.toContain("the record grows");
  });

  it("prints no story line for a record outside a story, or when its story cannot be read", async () => {
    fetchEvent.mockResolvedValue(record());
    expect(await cardText(storyCard())).not.toContain("Story:");
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road" }));
    fetchTrendingStory.mockRejectedValue(new Error("api down"));
    expect(await cardText(storyCard())).not.toContain("Story:");
  });

  // A story is often named after its first record: the card would print one sentence twice.
  it("prints no story line when the story's name is the headline", async () => {
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road" }));
    fetchTrendingStory.mockResolvedValue({ label: "The council widens the ring road" });
    expect(await cardText(storyCard())).not.toContain("Story:");
  });

  // Urdu reads right to left; an English headline on an Urdu outlet's record does not.
  it("sets an Urdu headline right to left, and an English one left to right", async () => {
    const urdu = "وزیر اعظم نے امدادی پیکیج منظور کر لیا";
    fetchEvent.mockResolvedValue(record({ title: urdu, sources: [report("a1", "jang", "ur")] }));
    expect(block(await storyCard() as unknown as Held, urdu).style.direction).toBe("rtl");
    fetchEvent.mockResolvedValue(record({ sources: [report("a1", "jang", "ur")] }));
    expect(block(await storyCard() as unknown as Held, "The council widens the ring road").style.direction).not.toBe("rtl");
  });
  // The story line is the card's own English: it stays left to right, its label
  // in the reading voice, an Urdu story's name isolated inside it.
  it("keeps the story line left to right, with an Urdu story's name isolated after its label", async () => {
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road" }));
    fetchTrendingStory.mockResolvedValue({ ...arc, label: "کووڈ امدادی پیکیج" });
    const line = block(await storyCard() as unknown as Held, "Story: \u2067کووڈ امدادی پیکیج\u2069");
    expect(line.style.direction).not.toBe("rtl");
    expect((line.firstElementChild as HTMLElement).style.fontFamily).toMatch(/^"?Anek Latin"?, sans-serif$/);
  });

  // Isolated run by run, "کووڈ 19 امدادی پیکیج" printed its chunks left to right.
  it("isolates an Urdu story's whole name once, digits and all", async () => {
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road" }));
    fetchTrendingStory.mockResolvedValue({ ...arc, label: "کووڈ 19 امدادی پیکیج" });
    const line = block(await storyCard() as unknown as Held, "Story: \u2067کووڈ 19 امدادی پیکیج\u2069");
    expect(line.textContent!.match(/\u2067/g)).toHaveLength(1);
  });

  // An Urdu headline is set on the right, and the lines above and below it follow it there.
  it("sets the story line and the byline on the right under an Urdu headline only", async () => {
    const urdu = "وزیر اعظم نے امدادی پیکیج منظور کر لیا";
    fetchTrendingStory.mockResolvedValue(arc);
    fetchEvent.mockResolvedValue(record({ title: urdu, story_slug: "ring-road", headline_by: "prism" }));
    const ur = await storyCard() as unknown as Held;
    expect(block(ur, "Story: The ring road dispute").style.textAlign).toBe("right");
    expect(block(ur, "Prism's headline, from 3 reports").style.textAlign).toBe("right");
    fetchEvent.mockResolvedValue(record({ story_slug: "ring-road", headline_by: "prism" }));
    const en = await storyCard() as unknown as Held;
    expect(block(en, "Story: The ring road dispute").style.textAlign).not.toBe("right");
    expect(block(en, "Prism's headline, from 3 reports").style.textAlign).not.toBe("right");
  });

  // Left alone, the bidi algorithm carries the count after an Urdu name into
  // its run and prints "1 · روزنامہ جنگ report".
  it("isolates an Urdu outlet's name inside the English byline", async () => {
    fetchEvent.mockResolvedValue(record({ sources: [{ ...report("a1", "jang", "ur"), source_name: "روزنامہ جنگ" }] }));
    expect(await cardText(storyCard())).toContain("\u2067روزنامہ جنگ\u2069's headline · 1 report");
  });
});

describe("the card's renderer", () => {
  // Satori (next/og) throws on Noto Nastaliq Urdu, so its fallback must never be handed an Arabic-script face.
  it("serves the card through next/og, without the Urdu faces, when Takumi fails", async () => {
    const font = (name: string) => ({ name, data: new ArrayBuffer(8), weight: 400, style: "normal" });
    ogFonts.mockResolvedValue({ fonts: [font("Newsreader"), font("Noto Nastaliq Urdu"), font("Noto Naskh Arabic")], complete: true });
    fetchEvent.mockResolvedValue(record());
    takumi.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await storyCard() as unknown as Held;
    expect(res.renderer).toBe("next/og");
    expect(res.init.fonts?.map((f) => f.name)).toEqual(["Newsreader"]);
    expect(await cardText(res)).toContain("The council widens the ring road");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  // A card's counts move, so it is kept for an hour, not next/og's immutable year.
  it("caches a built card for an hour, the unreadable page's brand card never, and lets a caller's header win", async () => {
    const cache = async (res: unknown) => ((await res) as Held & { init: { headers?: Record<string, string> } }).init.headers?.["cache-control"];
    fetchEvent.mockResolvedValue(record());
    expect(await cache(storyCard())).toBe("public, max-age=3600, s-maxage=3600");
    fetchEvent.mockRejectedValue(new Error("api down"));
    expect(await cache(storyCard())).toBe("no-store");
    fetchEvent.mockResolvedValue(record());
    expect(await cache(cardImage(buildStory("e1", "portrait"), "portrait", { "cache-control": "public, max-age=600" }))).toBe("public, max-age=600");
  });

  // A card drawn while a face failed to download is drawn in the wrong face: a CDN must never keep it.
  it("never caches a card drawn without every face, whatever the caller asked", async () => {
    ogFonts.mockResolvedValue({ fonts: [], complete: false });
    fetchEvent.mockResolvedValue(record());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await cardImage(buildStory("e1", "portrait"), "portrait", { "cache-control": "public, max-age=600", "x-robots-tag": "noindex" });
    const headers = (res as unknown as Held & { init: { headers?: Record<string, string> } }).init.headers;
    expect(headers?.["cache-control"]).toBe("no-store");
    expect(headers?.["x-robots-tag"]).toBe("noindex");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  // The fallback draws Indic unshaped and Urdu not at all: a CDN must never keep it.
  it("never lets a CDN keep the next/og fallback, whatever the caller asked", async () => {
    fetchEvent.mockResolvedValue(record());
    takumi.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const cache = async (res: Promise<unknown>) => ((await res) as Held & { init: { headers?: Record<string, string> } }).init.headers?.["cache-control"];
    expect(await cache(storyCard())).toBe("no-store");
    expect(await cache(cardImage(buildStory("e1", "portrait"), "portrait", { "cache-control": "public, max-age=600" }))).toBe("no-store");
    error.mockRestore();
  });
});

describe("the quote card", () => {
  const quoted = (lang: string, quote_text = "हम हर गांव तक सड़क पहुंचाएंगे") => record({
    claims: [{ speaker: "योगी आदित्यनाथ", role: null, claims: [{
      id: "q1", quote_text, article_id: "a1", source_name: "Dainik Jagran",
      published_at: "2026-09-27T10:00:00Z", lang, translated: false, speech: "direct",
    }] }],
  });
  const quoteCard = () => quoteRoute.default({ params: Promise.resolve({ id: "e1", n: "q1" }) });

  it("refuses a positional quote across a merge for OG and both downloads, but follows a stable ID", async () => {
    const old = "7f9d86ff-1234-4abc-9def-0123456789ab";
    fetchEvent.mockResolvedValue({ ...quoted("en", "Other words"), quote_aliases: { "0-0": "q1" } });
    const image = (id: string, n: string) => quoteRoute.default({ params: Promise.resolve({ id, n }) });
    const fallback = await image(old, "0-0");
    expect(await cardText(fallback)).toContain(SITE_HEADLINE);
    expect((fallback as unknown as { init: { headers: Record<string, string> } }).init.headers["cache-control"]).toBe("no-store");
    for (const format of ["portrait", "story"]) {
      const params = Promise.resolve({ format, path: ["story", old, "quote", "0-0"] });
      await expect(downloadCard(new Request("https://local.test"), { params })).rejects.toThrow(/404/);
    }
    expect(await cardText(image(old, "q1"))).toContain("Other words");
    expect(await cardText(image("e1", "0-0"))).toContain("Other words");
  });

  // A Tamil quote is cut to what its width holds, at a word, so the closing mark
  // prints; the line clamp cut it mid-word and dropped the mark.
  it("cuts a long quote at a word, before its closing quotation mark", async () => {
    const words = ["சென்னையில்", "பெய்த", "கனமழையால்", "பல", "பகுதிகளில்", "வெள்ளம்", "சூழ்ந்தது", "பள்ளிகளுக்கு", "விடுமுறை"];
    const ta = Array.from({ length: 30 }, (_, i) => words[i % words.length]).join(" ");
    fetchEvent.mockResolvedValue(quoted("ta", ta));
    const cut = /“(.*)…”/.exec(await cardText(quoteCard()))?.[1];
    expect(cut).toBeTruthy();
    expect(ta.startsWith(cut!) && ta[cut!.length] === " ").toBe(true);
  });

  it("names the language the article printed in, in its own script", async () => {
    fetchEvent.mockResolvedValue(quoted("hi"));
    expect(await cardText(quoteCard())).toContain("हिंदी");
    fetchEvent.mockResolvedValue(quoted("en"));
    expect(await cardText(quoteCard())).toContain("ENGLISH");
  });

  // LANG_NATIVE names only the languages Prism ingests; any other is named in English, never a bare code.
  it("names a language with no native label by its English name", async () => {
    fetchEvent.mockResolvedValue(quoted("ar"));
    expect(await cardText(quoteCard())).toContain("ARABIC");
  });
});

describe("the developing story's share card", () => {
  it("counts its outlets out of the public list", async () => {
    const outlet = (publisher: string) => ({ outlet: { publisher, origin: "national", language: "en" }, reports: 1 });
    fetchTrendingStory.mockResolvedValue({
      slug: "ring-road", label: "The ring road", sector: "politics", boundary_status: "provisional",
      outlets: [outlet("thehindu"), outlet("deccanherald")],
      developments: [{ id: "d1", occurred_at: "2026-09-26T00:00:00Z" }, { id: "d2", occurred_at: "2026-09-27T00:00:00Z" }],
      counts: { days: 2, developments: 2, outlets: 2, languages: 1 },
    });
    expect(await cardText(trendingRoute.default({ params: Promise.resolve({ slug: "ring-road" }) }))).toContain("2 stories · 2 of the 40 outlets Prism reads");
  });

  // The API sends one page of developments (30, newest first). The card counts
  // the whole story, and draws the route only when it holds every development:
  // thirty dates are never shown as the whole story.
  it("counts the whole story and draws no route from a partial page", async () => {
    const verified = {
      slug: "ring-road", label: "The ring road", sector: "politics", boundary_status: "verified", outlets: [],
      developments: [{ id: "d2", occurred_at: "2026-09-27T00:00:00Z" }, { id: "d1", occurred_at: "2026-09-26T00:00:00Z" }],
      counts: { days: 9, developments: 40, outlets: 2, languages: 1 },
    };
    const card = () => cardText(trendingRoute.default({ params: Promise.resolve({ slug: "ring-road" }) }));
    fetchTrendingStory.mockResolvedValue(verified);
    const partial = await card();
    expect(partial).toContain("40 developments");
    expect(partial).toContain("9 DAYS");
    expect(partial).not.toContain("26 SEPT");
    fetchTrendingStory.mockResolvedValue({ ...verified, counts: { ...verified.counts, developments: 2 } });
    expect(await card()).not.toContain("26 SEPT"); // no first-seen dates or canonical membership
    const full = { ...verified, counts: { ...verified.counts, developments: 2 },
      id: "7f9d86ff-1234-4abc-9def-0123456789ab", next_before: null, canonical_slug: verified.slug,
      developments: verified.developments.map((d, i) => ({ ...d, id: `7f9d86ff-1234-4abc-9def-0123456789a${i}`, first_published_at: d.occurred_at })) };
    fetchTrendingStory.mockResolvedValue(full);
    expect(await card()).toContain("26 SEPT");
    fetchTrendingStory.mockResolvedValue({ ...full, developments: [full.developments[1], full.developments[1]] });
    expect(await card()).not.toContain("26 SEPT");
  });
});

describe("the brand card", () => {
  // DESIGN.md: a coverage bar is always printed with its count. The brand card
  // is prerendered, so it has no count to print, and so no bar.
  it("draws no coverage bar", () => {
    const { container } = render(<SiteCard headline={SITE_HEADLINE} line={SITE_LINE} />);
    expect(container.querySelectorAll('[style*="flex-grow"]')).toHaveLength(0);
  });

  it("says what the landing says: one page per story, word for word, who covered it, free", () => {
    expect(SITE_LINE).toMatch(/^One page per story from the outlets Prism monitors/);
    expect(SITE_LINE).toMatch(/word for word/);
    expect(SITE_LINE).toMatch(/Free to read\.$/);
  });
});

describe("og:image:alt", () => {
  it("every card route describes its card", () => {
    for (const route of [siteRoute, storyRoute, quoteRoute, trendingRoute]) expect(route.alt.length).toBeGreaterThan(40);
    // The brand card's alt is exactly its words.
    expect(siteRoute.alt).toBe(`readPrism.news: ${SITE_HEADLINE} ${SITE_LINE}`);
    expect(storyRoute.alt).toMatch(/how many outlets reported it, in how many languages/);
    expect(quoteRoute.alt).toMatch(/checked against the article/);
  });
});
