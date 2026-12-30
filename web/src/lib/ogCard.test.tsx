import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clusters } from "@/lib/graphemes";
import { CollectionCard, FORMATS, SiteCard, StoryCard, fit, quoteCheckLine, tally } from "@/lib/ogCard";

describe("the quote card's check line", () => {
  // Moved from quotes.test.ts with the v3 card: the card is shared alone, so the
  // words "word for word" must never sit over an outlet's own translation.
  it("never says word for word over an outlet's translation", () => {
    expect(quoteCheckLine(true)).toBe("Checked against the article · the outlet translated these words");
    expect(quoteCheckLine(true)).not.toMatch(/word for word/i);
    expect(quoteCheckLine(false)).toBe("Word for word, checked against the article");
  });

  it("says reported words are the article's report of what was said, never word for word", () => {
    expect(quoteCheckLine(false, true)).toBe("Checked against the article · its report of what was said, not a quote");
    expect(quoteCheckLine(false, true)).not.toMatch(/word for word/i);
  });
});

describe("cutting a line to fit", () => {
  // A cut by UTF-16 unit split क्षि (four code points) or an emoji's surrogate pair.
  it("cuts between graphemes, never inside a conjunct, vowel sign or surrogate pair", () => {
    expect(fit("क्षितिज क्षितिज", 3)).toBe("क्षिति…");
    expect(fit("ab👍🏽cd", 4)).toBe("ab👍🏽…");
    expect(fit("short", 9)).toBe("short");
  });

  // Intl.Segmenter (ICU 78) cuts Kannada at the virama: "ಪ್ರ" → "ಪ್" + "ರ".
  // Every cut of a real headline ends on a whole character, never a hanging virama.
  it.each([
    ["Kannada", "ಪ್ರಧಾನಿ ಮೋದಿ ಅವರು ಬೆಂಗಳೂರಿನಲ್ಲಿ ಪ್ರವಾಹ ಪೀಡಿತ ಪ್ರದೇಶಗಳಿಗೆ ಭೇಟಿ ನೀಡಿ ಪರಿಹಾರ ಕಾರ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿದರು", "ಪ್ರ…"],
    ["Devanagari", "प्रधानमंत्री ने क्षेत्रीय सुरक्षा पर उच्चस्तरीय बैठक में राज्यों के मुख्यमंत्रियों से बात की", "प्र…"],
  ])("cuts a %s headline on whole characters, never after a virama", (_, headline, first) => {
    expect(fit(headline, 2)).toBe(first);
    const ends = new Set(clusters(headline).map((_c, i, all) => all.slice(0, i + 1).join("").length));
    for (let n = 2; n < clusters(headline).length; n++) {
      const cut = fit(headline, n).replace(/…$/, "");
      expect(cut).not.toMatch(/[्್]$/);
      expect(ends.has(cut.length)).toBe(true);
    }
  });

  it("backs up to the last word when one ends near the cut", () => {
    expect(fit("the ring road widening plan", 18)).toBe("the ring road…");
    expect(fit("ringroadwideningplanforthecity", 10)).toBe("ringroadw…");
  });
});

describe("the card's coverage tally", () => {
  it("counts a masthead once, so the legend adds up to the outlet count", () => {
    const t = tally([
      { publisher: "The Hindu", origin: "national", language: "en" },
      { publisher: "The Hindu", origin: "national", language: "en" },
      { publisher: "Prajavani", origin: "regional", language: "kn" },
      { publisher: "Reuters", origin: "wire", language: "en" },
    ]);
    expect(t.outlets).toBe(3);
    expect(t.counts).toEqual({ national: 1, intl: 0, regional: 1, wire: 1 });
    expect(Object.values(t.counts).reduce((a, b) => a + b, 0)).toBe(t.outlets);
    expect(t.languages).toEqual(["en", "kn"]); // most reports first
  });

  it("uses fallback slugs only for mastheads and keeps explicit languages", () => {
    const unknown = { source_slug: "slug", language: null };
    expect(tally([unknown])).toMatchObject({ outlets: 1, languages: [] });
    expect(tally([unknown, { publisher: "p", language: "ta" }, { ...unknown, language: "hi" }]))
      .toMatchObject({ outlets: 1, languages: ["ta", "hi"] });
  });

  it("reads a registered report with no language as English and one with no origin as uncounted", () => {
    const t = tally([{ publisher: "Mint", origin: null, language: null }]);
    expect(t).toEqual({ counts: { national: 0, intl: 0, regional: 0, wire: 0 }, outlets: 1, languages: ["en"] });
  });
});

describe("the card's frame", () => {
  it("pairs the Prism lockup with a complete readable destination or the domain alone", () => {
    const story = render(<StoryCard path="/story/e1" headline="A story" tally={tally([])} count="0 outlets" />);
    expect(story.container.firstElementChild?.firstElementChild?.textContent).toBe("Prism");
    expect(story.getByText("readprism.news/story/e1")).toBeVisible();
    const long = "/story/94ecb8f5-79b2-4e08-bf22-43e2ecd332e4";
    const tall = render(<StoryCard path={long} headline="A story" tally={tally([])} count="0 outlets" format="story" />);
    expect(tall.container).toHaveTextContent("readprism.news");
    expect(tall.container).not.toHaveTextContent(long);
    const state = render(<CollectionCard path="/state/karnataka" meta={["State"]} title="Karnataka" figures={[{ n: 3, label: "outlets" }]} format="portrait" />);
    expect(state.container).toHaveTextContent("readprism.news/state/karnataka");
  });

  it("lays out native sizes on paper, keeping the Story safe area", () => {
    expect(Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, [f.width, f.height]]))).toEqual({
      og: [1200, 630], portrait: [1080, 1350], story: [1080, 1920],
    });
    const tall = render(<SiteCard headline="h" line="l" format="portrait" />);
    const outer = tall.container.firstElementChild as HTMLElement;
    expect([outer.style.width, outer.style.height]).toEqual(["1080px", "1350px"]);
    expect(outer.style.background).toBe("rgb(255, 255, 255)");
    expect(FORMATS.story.pad[0]).toBeGreaterThanOrEqual(250);
    expect(FORMATS.story.pad[2]).toBeGreaterThanOrEqual(340);
  });
});

describe("the record card's headline", () => {
  // The element whose own child is `text`, walked through the card's React tree:
  // jsdom drops lineClamp, which only the renderer reads.
  const find = (node: ReactNode, text: string): ReactElement<{ style: Record<string, number> }> | null => {
    if (!node || typeof node !== "object") return null;
    if (Array.isArray(node)) return node.map((n) => find(n, text)).find(Boolean) ?? null;
    const el = node as ReactElement<{ children?: ReactNode; style: Record<string, number> }>;
    if (el.props.children === text) return el;
    const own = typeof el.type === "function" ? (el.type as (p: unknown) => ReactNode)(el.props) : null;
    return find(own, text) ?? find(el.props.children, text);
  };

  // The tightest record card: a long Tamil headline (77 graphemes, as wide as
  // 186 Latin letters) under a story line, over a byline and four slots. Fails
  // if the size steps or the room arithmetic drift.
  it("fits a long Tamil headline inside its script-specific line boxes", () => {
    const ta = "சென்னையில் பெய்த கனமழையால் பல பகுதிகளில் வெள்ளம் சூழ்ந்தது; பள்ளிகளுக்கு இரண்டு நாட்கள் விடுமுறை என ஆட்சியர் தெரிவித்தார்";
    const t = tally(["national", "intl", "regional", "wire"].map((origin, i) => ({ publisher: `p${i}`, origin, language: "ta" })));
    const card = StoryCard({ path: "/story/e1", story: "சென்னை வெள்ளம்", headline: ta, byline: "Headline by Prism · from 4 reports", tally: t, count: "Reported by 4 outlets in 1 language" });
    const style = find(card, ta)!.props.style;
    expect(style.fontSize).toBeLessThan(76 * 0.9);
    expect(style.lineHeight).toBe(1.35);
    expect(style.lineClamp * style.fontSize * style.lineHeight).toBeLessThanOrEqual(300);
    // An unbroken token (a URL, a long compound) breaks rather than running off the card.
    expect(style.overflowWrap).toBe("anywhere");
  });
});
