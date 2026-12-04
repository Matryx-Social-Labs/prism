import { describe, expect, it } from "vitest";
import { INDIAN_LANGUAGES, fallbackCode, indexSources, missingLanguages } from "./sources";

describe("fallbackCode", () => {
  it("takes two letters of a one-word name and the initials of a longer one", () => {
    expect(fallbackCode("Mint")).toBe("MI");
    expect(fallbackCode("Deccan Herald")).toBe("DH");
  });

  it("skips the stop-words, so 'The' and 'News' never become a letter", () => {
    expect(fallbackCode("The Times of India")).toBe("TI");
    expect(fallbackCode("Daily News")).toBe("DA");
  });

  it("prints ? when there is no name", () => {
    expect(fallbackCode(null)).toBe("?");
    expect(fallbackCode("")).toBe("?");
  });
});

describe("indexSources", () => {
  it("numbers reports from 1 by article id", () => {
    const index = indexSources([{ article_id: "a" }, { article_id: "b" }]);
    expect([...index]).toEqual([["a", 1], ["b", 2]]);
  });
});

describe("missingLanguages", () => {
  it("lists the languages with no feed, in INDIAN_LANGUAGES' order", () => {
    const missing = missingLanguages([{ language: "hi" }, { language: "ta" }, { language: null }]);
    expect(missing).toEqual(INDIAN_LANGUAGES.filter((code) => code !== "hi" && code !== "ta"));
  });
});
