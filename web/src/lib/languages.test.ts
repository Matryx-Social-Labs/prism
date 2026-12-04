import { describe, expect, it } from "vitest";
import { detectScript } from "@/lib/languages";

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

  it("returns null for Latin script", () => {
    expect(detectScript("New Delhi")).toBeNull();
  });
});
