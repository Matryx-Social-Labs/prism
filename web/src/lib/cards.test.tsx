import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cardForPath } from "@/lib/cards";

const fetchEvent = vi.hoisted(() => vi.fn());
const fetchEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  fetchEvent, fetchEntity, fetchSources: async () => ({ outlets: 41 }), fetchTrendingStory: async () => null,
}));

beforeEach(() => {
  fetchEvent.mockReset().mockResolvedValue({ title: "A headline", sources: [{ publisher: "a", origin: "national", language: "en", published_at: "2026-09-28T01:00:00Z" }], sector: null, last_updated_at: "2026-09-28T01:00:00Z", monitored_outlets: 41, claims: [], quote_aliases: {} });
  fetchEntity.mockReset().mockResolvedValue(null);
});

describe("which card a /card path draws", () => {
  // The route is public and every render costs CPU: a path that is not a real
  // page's card must be refused before anything is fetched or drawn.
  it("draws nothing, and fetches nothing, for a path that is not a page's card", async () => {
    // A real record id where the id is not what is wrong, so each later guard is tested on its own.
    const id = "7f9d86ff-1234-4abc-9def-0123456789ab";
    const junk = [["a1"], ["story", "not an id"], ["story", "7f9d86ff-1234-4abc"], ["story", id, "extra"], ["story", id, "quote", "q 1"],
      ["entity", "a/b"], ["entity", "x", "y"], ["plus"], ["site", "", "extra"], ["subject", "a"], ["you"], ["following"], ["entity", "a?private"], ["site", "x"], ["story", id, "quote", "q1", "more"], []];
    for (const path of junk) expect(await cardForPath(path, "portrait"), path.join("/")).toBeNull();
    expect(fetchEvent).not.toHaveBeenCalled();
    expect(fetchEntity).not.toHaveBeenCalled();
  });

  it("draws a real page's card, the brand card at site, and nothing for a page that is not there", async () => {
    expect((await cardForPath(["story", "7f9d86ff-1234-4abc-9def-0123456789ab"], "story"))?.text).toContain("A headline");
    expect(await cardForPath(["site"], "portrait")).not.toBeNull();
    expect(await cardForPath(["entity", "नाम"], "portrait")).toBeNull(); // any script's slug is asked for; this one is not there
    expect(fetchEntity).toHaveBeenCalledWith("नाम");
  });
});

describe("public share data", () => {
  const id = "7f9d86ff-1234-4abc-9def-0123456789ab";
  const source = { article_id: "a", source_name: "Outlet", publisher: "p", origin: "national", language: "en" };

  it("counts editions once, excludes raw and social evidence, and never exports private or publisher assets", async () => {
    const hidden = "https://private.test/hidden";
    fetchEvent.mockResolvedValue({ id, title: "Title", headline_by: "prism", image_url: hidden, summary: hidden,
      sources: [{ ...source, url: hidden, image_url: hidden }, { ...source, article_id: "b", language: "kn" },
        { article_id: "c", source_slug: "nvd" }], x_posts: [{ text: hidden }], brief: hidden, claims: [hidden] });
    const card = await cardForPath(["story", id], "portrait");
    expect(JSON.stringify(card)).not.toContain(hidden);
    const { container } = render(card!.el);
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("Reported by 1 outlet in 2 languages");
    expect(container).toHaveTextContent("1 national");
  });

  it("uses first article positions for the byline and legend, and preserves unknown counts", async () => {
    const unknown = { article_id: "b", source_slug: "b", source_name: "Other" };
    const registered = { ...source, language: "ta", origin: "regional" };
    const text = async (sources: unknown[]) => {
      fetchEvent.mockResolvedValue({ id, title: "Title", headline_by: "prism", sources });
      const card = await cardForPath(["story", id], "og");
      return render(card!.el).container.textContent;
    };
    const untagged = await text([unknown]);
    expect(untagged).toContain("Reported by 1 outlet");
    expect(untagged).not.toContain("language");
    expect(await text([{ ...unknown, source_slug: "" }])).not.toMatch(/outlet|language/);
    expect(await text([registered, unknown])).toContain("Reported by 1 outlet in 1 language");
    expect(await text([registered, { ...unknown, language: "hi" }])).toContain("Reported by 1 outlet in 2 languages");
    const duplicate = await text([registered, { ...source, publisher: "other" }]);
    expect(duplicate).toContain("from 1 report");
    expect(duplicate).toContain("1 Indian-language");
    expect(duplicate).toContain("Reported by 1 outlet in 1 language");
    expect(duplicate).not.toMatch(/national|2 reports/);
  });

  it.each(["og", "portrait", "story"] as const)("retains both reported and translated disclosures on %s", async (format) => {
    const claim = { id: "q", article_id: "b", source_name: "Outlet", quote_text: "Words", speech: "reported", translated: true };
    const second = { ...source, article_id: "b" };
    fetchEvent.mockResolvedValue({ id, sources: [source, source, second, second], claims: [{ speaker: "Speaker", claims: [claim] }] });
    const card = await cardForPath(["story", id, "quote", "q"], format);
    const { container } = render(card!.el);
    expect(container).toHaveTextContent("Outlet · [3]");
    expect(container).toHaveTextContent("not a quote");
    expect(container).toHaveTextContent("the outlet translated these words");
    expect(container.textContent).not.toMatch(/“|”|word for word/i);
    expect(container.querySelector('[style*="italic"]')).toBeNull();
  });

  it("keeps the exact speaker, article and resolved quote id while distinguishing reported speech", async () => {
    const claim = { id: "q", article_id: "a", source_name: "Outlet", quote_text: "Words", speech: "reported" };
    fetchEvent.mockResolvedValue({ id, sources: [source], quote_aliases: { "0-0": "q" },
      claims: [{ speaker: "Speaker", role: "Role", claims: [claim] }] });
    const card = await cardForPath(["story", id, "quote", "0-0"], "story");
    expect(card?.text).toContain(`/story/${id}/quote/q`);
    const { container } = render(card!.el);
    expect(container).toHaveTextContent("Speaker");
    expect(container).toHaveTextContent("Role");
    expect(container).toHaveTextContent("Outlet · [1]");
    expect(container).toHaveTextContent("not a quote");
    expect(container.textContent).not.toMatch(/“|word for word/i);
    expect(await cardForPath(["story", id, "quote", "withdrawn"], "og")).toBeNull();
  });

  it("keeps a named subject's own counts, separate from the size of its current page", async () => {
    fetchEntity.mockResolvedValue({ entity: { slug: "subject", name: "Subject" }, record_count: 17,
      quote_count: 3, reported_count: 1, items: [] });
    const card = await cardForPath(["entity", "subject"], "og");
    const { container } = render(card!.el);
    expect(container).toHaveTextContent("17 stories that name them · 3 quotes, word for word · 1 reported statement");
  });
});
