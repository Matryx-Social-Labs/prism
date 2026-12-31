import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import type { EventDetail, TrendingStoryDetail } from "@/lib/api";
import { eventDescription, itemListLd, jsonLd, newsArticleLd, siteGraph, storyLd } from "@/lib/seo";

const event = {
  id: "e1",
  title: "A headline with </script> in it",
  summary: "Two people died after an electric shock near a pandal.",
  sector: "politics",
  occurred_at: "2026-09-20T10:00:00Z",
  last_updated_at: "2026-09-20T12:00:00Z",
  lens_briefs: {},
  entities: [{ name: "Lalbaug", entity_type: "place", role: "location" }, { name: "Mumbai Police", entity_type: "org", role: "actor" }],
  sources: [
    { article_id: "a1", source_name: "Amar Ujala", source_slug: "amar-ujala", publisher: "amarujala", domain: "www.amarujala.com", language: "hi", url: "https://example.com/a1", title: "Report one", published_at: "2026-09-20T09:00:00Z", funding: null },
    { article_id: "a2", source_name: "No link", source_slug: "x", url: null, title: "Unlinked", published_at: null, funding: null },
  ],
  image_url: "https://publisher.example/photo.jpg",
} as unknown as EventDetail;

describe("structured data", () => {
  it("a record is a NewsArticle grounded in the reports it is based on, pictured by its own card", () => {
    const ld = newsArticleLd(event) as Record<string, unknown>;
    expect(ld["@type"]).toBe("NewsArticle");
    expect(ld.url).toMatch(/\/story\/e1$/);
    expect(ld.isBasedOn).toEqual([
      expect.objectContaining({ url: "https://example.com/a1", headline: "Report one", inLanguage: "hi", publisher: { "@type": "Organization", name: "Amar Ujala", url: "https://www.amarujala.com/" } }),
    ]);
    expect(ld.about).toEqual([{ "@type": "Thing", name: "Lalbaug" }, { "@type": "Thing", name: "Mumbai Police" }]);
    expect(ld.isAccessibleForFree).toBe(true);
    // The image is Prism's own OG card, never the publisher's photograph — and
    // without one Top Stories and Discover do not consider the record.
    expect(ld.image).toEqual([expect.objectContaining({ url: expect.stringMatching(/\/story\/.+\/opengraph-image$/), width: 1200, height: 630 })]);
    expect(ld.publisher).toEqual({ "@id": expect.stringMatching(/#organization$/) });
  });

  it("addresses an actor only when its page asks to be indexed", () => {
    // A stub's URL in structured data is one more way for a crawler to find a
    // noindex page (85% of crawled entity pages, 2026-09-27); its name stays.
    const ld = newsArticleLd({
      ...event,
      entities: [
        { name: "Mumbai Police", entity_type: "org", role: "actor", slug: "mumbai-police", indexable: true },
        { name: "Asha Rao", entity_type: "person", role: "subject", slug: "asha-rao", indexable: false },
      ],
    } as EventDetail) as Record<string, unknown>;
    expect(ld.about).toEqual([
      { "@type": "Thing", name: "Mumbai Police", "@id": expect.stringMatching(/\/entity\/mumbai-police#entity$/), url: expect.stringMatching(/\/entity\/mumbai-police$/) },
      { "@type": "Thing", name: "Asha Rao" },
    ]);
  });

  it("serialising never lets a scraped headline close the script element", () => {
    const out = jsonLd(newsArticleLd(event));
    expect(out).not.toContain("</script>");
    expect(out).toContain("\\u003c/script>");
  });

  // The API sends one page of developments, newest first (one live story has
  // 5,690). The story's dates come from its first and latest developments and
  // its count from the whole story; the parts are the page it has.
  it("a story arc is dated from its first and latest developments and counted whole; its parts are the page", () => {
    const s = {
      canonical_slug: "sir-notices",
      label: "SIR notices",
      sector: "politics",
      source_count: 9,
      cast: ["Election Commission"],
      developments: [
        { id: "d9", title: "Ninth", occurred_at: "2026-09-19T00:00:00Z", sector: null, image_url: null, is_current: true, why: null },
        { id: "d8", title: "Eighth", occurred_at: "2026-09-18T00:00:00Z", sector: null, image_url: null, is_current: false, why: null },
      ],
      counts: { days: 30, developments: 5690, outlets: 9, languages: 3 },
      first: { id: "d1", title: "First", occurred_at: "2026-08-21T00:00:00Z" },
      latest: { id: "d9", title: "Ninth", occurred_at: "2026-09-19T00:00:00Z" },
      boundary_status: "verified",
    } as unknown as TrendingStoryDetail;
    const ld = storyLd(s) as Record<string, unknown>;
    expect(ld.datePublished).toBe("2026-08-21T00:00:00Z");
    expect(ld.dateModified).toBe("2026-09-19T00:00:00Z");
    expect(ld.description).toBe("9 outlets · 5690 developments — Ninth");
    expect((ld.hasPart as { url: string }[]).map((p) => p.url)).toEqual([expect.stringMatching(/\/story\/d9$/), expect.stringMatching(/\/story\/d8$/)]);
  });

  // The story's edges are dated by when they were first reported: a record
  // extracted late can carry an older occurred_at, which would invert the two.
  it("a story arc is dated on the publication clock and counts outlets from source_count", () => {
    const s = {
      canonical_slug: "s", label: "S", sector: null, source_count: 47, cast: [], developments: [], boundary_status: "verified",
      counts: { days: 30, developments: 5690, outlets: 0, languages: 3 },
      first: { id: "d1", title: "First", occurred_at: "2026-09-20", first_published_at: "2026-08-21T04:00:00Z" },
      latest: { id: "d9", title: "Ninth", occurred_at: "2026-08-01", first_published_at: "2026-09-19T06:00:00Z" },
    } as unknown as TrendingStoryDetail;
    const ld = storyLd(s) as Record<string, unknown>;
    expect(ld.datePublished).toBe("2026-08-21T04:00:00Z");
    expect(ld.dateModified).toBe("2026-09-19T06:00:00Z");
    expect(ld.description).toBe("47 outlets · 5690 developments — Ninth");
  });

  it("the list of the day is an ItemList with positions; the site graph names the publisher and how to search", () => {
    const ld = itemListLd("Today", "https://x.test/feed", [{ url: "https://x.test/story/1", name: "One" }, { url: "https://x.test/story/2", name: "Two" }]);
    expect(ld.numberOfItems).toBe(2);
    expect(ld.itemListElement[1]).toEqual({ "@type": "ListItem", position: 2, url: "https://x.test/story/2", name: "Two" });
    const g = siteGraph()["@graph"] as Record<string, unknown>[];
    expect(g[0]).toMatchObject({ "@type": "NewsMediaOrganization", name: "Prism", legalName: "Prism Media Intelligence LLP" });
    expect((g[1].potentialAction as { target: { urlTemplate: string } }).target.urlTemplate).toMatch(/\/search\?q=\{search_term_string\}$/);
  });
});

describe("robots", () => {
  it("keeps the record open to search and citing crawlers, closed to training crawlers, and closes the account, search and the labelling tool", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.userAgent).toBe("*");
    expect(rule.allow).toBe("/");
    // "/label", not "/label/": the trailing slash left the labeller workspace itself crawlable.
    for (const p of ["/account", "/search", "/label", "/admin", "/you", "/plus/welcome", "/card/"]) expect(rule.disallow).toContain(p);
    // A short link must stay open to link-preview crawlers (X's obeys robots.txt), or a founder's post shows no card.
    expect(rule.disallow).not.toContain("/go/");
    expect(r.sitemap).toEqual([expect.stringMatching(/\/sitemap\.xml$/), expect.stringMatching(/\/news-sitemap\.xml$/), expect.stringMatching(/\/records-sitemap\.xml$/), expect.stringMatching(/\/entities-sitemap\.xml$/)]);
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const blocked = rules.filter((x) => x.disallow === "/").map((x) => x.userAgent);
    // GPTBot and ClaudeBot are their vendors' TRAINING crawlers (2026-09-29).
    expect(blocked).toEqual(expect.arrayContaining(["Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "meta-externalagent", "GPTBot", "ClaudeBot"]));
    // One by one: `not.arrayContaining` of the whole list passes if any ONE is missing.
    for (const citing of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Googlebot", "Bingbot"]) {
      expect(blocked).not.toContain(citing);
    }
  });

  it("closes the prefilled complaint forms, keeps the Grievance page open, and refuses SEO-tool crawlers", () => {
    // Every story links to four /grievance?kind=…&record=… forms: Claude-SearchBot
    // was rendering them as pages, 43% of all Vercel renders (2026-11-02).
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules[0].disallow).toContain("/grievance?");
    expect(rules[0].disallow).not.toContain("/grievance"); // the IT Rules page itself stays findable
    const blocked = rules.filter((x) => x.disallow === "/").map((x) => x.userAgent);
    for (const tool of ["AhrefsBot", "SERankingBacklinksBot", "Reflectionbot"]) expect(blocked).toContain(tool);
  });
});

describe("a record's search snippet", () => {
  // Search Console, 2026-11-02: 83% of impressions sat at positions 3-10 at about 2%
  // CTR, beside the outlets' own articles. What a result adds is the count across
  // outlets, so the description leads with it, in the page's own words.
  const src = (slug: string, publisher: string, language: string) =>
    ({ article_id: slug, source_slug: slug, source_name: slug, publisher, code: slug.toUpperCase(), origin: "national", language });
  const record = (sources: unknown[], summary = "Trump dismissed his press secretary after five days.") =>
    ({ ...event, summary, sources }) as unknown as EventDetail;

  it("leads with the outlets and languages the page counts, then the brief", () => {
    const e = record([src("mint", "mint", "en"), src("nbt", "nbt", "hi"), src("ht", "ht", "en"), src("ht_delhi", "ht", "en")]);
    expect(eventDescription(e)).toBe("3 outlets · 2 languages. Trump dismissed his press secretary after five days.");
  });

  it("names no language count for a record in one language", () => {
    expect(eventDescription(record([src("mint", "mint", "en"), src("ht", "ht", "en")]))).toMatch(/^2 outlets\. Trump/);
  });

  it("stays within the snippet length", () => {
    const long = record([src("mint", "mint", "en"), src("ht", "ht", "en")], "word ".repeat(80));
    expect(eventDescription(long).length).toBeLessThanOrEqual(200);
  });
});
