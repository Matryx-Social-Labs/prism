import { afterEach, describe, expect, it, vi } from "vitest";
import { bodyStack, displayStack, ogFonts } from "@/lib/ogFonts";

describe("script detection for social cards", () => {
  it.each([
    ["उत्तर प्रदेश पुलिस में निकली भर्तियां", "Noto Serif Devanagari"],
    ["தமிழ்நாடு அரசு அறிவிப்பு", "Noto Serif Tamil"],
    ["ఆంధ్రప్రదేశ్ ప్రభుత్వం", "Noto Serif Telugu"],
    ["পশ্চিমবঙ্গ সরকার", "Noto Serif Bengali"],
    ["ગુજરાત સરકાર", "Noto Serif Gujarati"],
    ["ಕರ್ನಾಟಕ ಸರ್ಕಾರ", "Noto Serif Kannada"],
    ["കേരള സർക്കാർ", "Noto Serif Malayalam"],
    ["ਪੰਜਾਬ ਸਰਕਾਰ", "Noto Serif Gurmukhi"],
    ["ଓଡ଼ିଶା ସରକାର", "Noto Serif Oriya"],
    ["پنجاب حکومت", "Noto Nastaliq Urdu"],
  ])("picks a family for %s", (text, family) => {
    expect(displayStack(text)).toBe(`${family}, Newsreader, serif`);
  });

  it("asks for no extra family when the headline is Latin", () => {
    expect(displayStack("Delhi Police · Sonam Wangchuk")).toBe("Newsreader, serif");
  });

  // The Indic face has to win for its own glyphs, so it goes first — Newsreader
  // has no Devanagari and would otherwise claim the run. The record voice is the
  // script's Noto Serif; the reading voice is its Anek (tokens/typography.css).
  it("puts the Indic family ahead of the record voice in the stack", () => {
    expect(displayStack("उत्तर प्रदेश")).toBe("Noto Serif Devanagari, Newsreader, serif");
    expect(bodyStack("ಕರ್ನಾಟಕ ಸರ್ಕಾರ")).toBe("Anek Kannada, Anek Latin, sans-serif");
    expect(bodyStack("Noel Tata")).toBe("Anek Latin, sans-serif");
  });

  // A headline that mixes scripts still needs the non-Latin one covered.
  it("handles a headline that mixes Latin and Indic", () => {
    expect(displayStack("UP Police: 81,000 पदों पर भर्ती")).toContain("Noto Serif Devanagari");
  });

  it("ignores digits and punctuation, which every family covers", () => {
    expect(displayStack("81,000 · 2026 — (updated)")).toBe("Newsreader, serif");
  });
});

// The families a card asks Google for, read off the CSS2 URLs (fetch is stubbed).
async function familiesFor(...text: string[]): Promise<string[]> {
  const asked: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const family = new URL(url).searchParams.get("family");
    if (family) asked.push(family.split(":")[0]);
    return { ok: true, text: async () => "src: url(https://fonts.example/f.woff2)", arrayBuffer: async () => new ArrayBuffer(8) };
  }));
  await ogFonts(...text);
  return [...new Set(asked)];
}

describe("the fonts a card loads", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads both Urdu voices for an Urdu headline: Nastaliq for the record, Naskh for reading", async () => {
    const families = await familiesFor("وزیر اعظم نے پیکیج منظور کر لیا");
    expect(families).toContain("Noto Nastaliq Urdu");
    expect(families).toContain("Noto Naskh Arabic");
  });

  // A Kannada quote under a Hindi-titled record: the first script found is not the only one drawn.
  it("loads the pair for every script the card's words use", async () => {
    const families = await familiesFor("उत्तर प्रदेश पुलिस", "ಕರ್ನಾಟಕ ಸರ್ಕಾರ");
    expect(families).toEqual(expect.arrayContaining(["Noto Serif Devanagari", "Anek Devanagari", "Noto Serif Kannada", "Anek Kannada"]));
  });

  // Noto Naskh Arabic has Latin letters of its own, in a serif: an English
  // byline naming an Urdu outlet was set in them when Naskh led the stack.
  it("leads with the Latin face when most of a line is Latin", () => {
    expect(bodyStack("Headline as filed by روزنامہ جنگ · 1 report")).toBe("Anek Latin, Noto Naskh Arabic, sans-serif");
    expect(bodyStack("روزنامہ جنگ کی رپورٹ")).toBe("Noto Naskh Arabic, Anek Latin, sans-serif");
  });

  // A Bengali headline quoting one Hindi word: Bengali's face draws its digits
  // and punctuation, not Devanagari's.
  it("puts the majority script's face first among the script faces", () => {
    expect(bodyStack("কলকাতায় ১২টি নতুন লাইন: 'उत्तर' বলেছেন মন্ত্রী")).toBe("Anek Bangla, Anek Devanagari, Anek Latin, sans-serif");
  });

  it("puts every script's family ahead of Newsreader when one block mixes two", () => {
    expect(displayStack("उत्तर ಕರ್ನಾಟಕ")).toBe("Noto Serif Kannada, Noto Serif Devanagari, Newsreader, serif");
  });
});
