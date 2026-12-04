import { describe, expect, it } from "vitest";
import { detectScript, textAttrs } from "@/lib/languages";

describe("detectScript", () => {
  it.each([
    ["नई दिल्ली", "hi"],
    ["ಬೆಂಗಳೂರು", "kn"],
    ["சென்னை", "ta"],
    ["హైదరాబాద్", "te"],
    ["কলকাতা", "bn"],
    ["અમદાવાદ", "gu"],
    ["ਅੰਮ੍ਰਿਤਸਰ", "pa"],
    ["തിരുവനന്തപുരം", "ml"],
    ["ଭୁବନେଶ୍ୱର", "or"],
    ["لاہور", "ur"],
  ])("reads %s as %s", (text, lang) => {
    expect(detectScript(text)).toBe(lang);
  });

  it("reads a Bengali sentence ending in a danda as Bengali, not Hindi", () => {
    expect(detectScript("কলকাতায় ভারী বৃষ্টি।")).toBe("bn");
  });

  it("counts the danda, which several scripts share, as no script\x27s letter", () => {
    expect(detectScript("। ॥")).toBeNull();
  });

  it("leaves an English headline holding one Urdu word untagged", () => {
    expect(detectScript("Minister thanks voters with a شکریہ after the result")).toBeNull();
  });

  it("reads a Kannada headline holding an English name as Kannada", () => {
    expect(detectScript("ಬೆಂಗಳೂರಿನಲ್ಲಿ Siddaramaiah ಭಾಷಣ")).toBe("kn");
  });

  it("returns null for Latin script", () => {
    expect(detectScript("New Delhi")).toBeNull();
  });
});

// Urdu runs right to left: `dir="auto"` beside its lang, so the text (not the tag) sets the side.
describe("textAttrs", () => {
  it("adds dir=auto only for a right-to-left language", () => {
    expect(textAttrs("kn")).toEqual({ lang: "kn" });
    expect(textAttrs("ur")).toEqual({ lang: "ur", dir: "auto" });
    expect(textAttrs(null)).toEqual({});
  });
});
