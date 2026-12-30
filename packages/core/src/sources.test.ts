import { describe, expect, it } from "vitest";
import { INDIAN_LANGUAGES, fallbackCode, indexSources, missingLanguages, reportEvidence } from "./sources";

describe("fallbackCode", () => {
  it("takes two letters of a one-word name and the initials of a longer one", () => {
    expect(fallbackCode("Mint")).toBe("MI");
    expect(fallbackCode("Deccan Herald")).toBe("DH");
  });

  it("skips the stop-words, so 'The' and 'News' never become a letter", () => {
    expect(fallbackCode("The Times of India")).toBe("TI");
    expect(fallbackCode("Daily News")).toBe("DA");
  });

  it("reads every dash in a name as a space", () => {
    expect(fallbackCode("The Hindu — Business — Line")).toBe("HBL");
    expect(fallbackCode("Mint – Lounge")).toBe("ML");
  });

  it("takes whole characters of an Indian-script name, never a consonant with its virama hanging", () => {
    expect(fallbackCode("ಪ್ರಜಾವಾಣಿ")).toBe("ಪ್ರಜಾ");
    expect(fallbackCode("ಉದಯವಾಣಿ")).toBe("ಉದ");
    expect(fallbackCode("दैनिक भास्कर")).toBe("दैभा");
    expect(fallbackCode("प्रभात खबर")).toBe("प्रख");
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

describe("reportEvidence", () => {
  const source = { article_id: "a", source_slug: "x", publisher: "p", language: null, published_at: null };

  it("counts each article once and keeps its original citation position across editions", () => {
    const evidence = reportEvidence([
      source, { ...source, publisher: "other", language: "ta" },
      { ...source, article_id: "b", source_slug: "y", language: "hi" },
      { ...source, article_id: "c", publisher: "q", source_slug: "z", language: "en" },
    ]);
    expect([...evidence.index]).toEqual([["a", 1], ["b", 3], ["c", 4]]);
    expect(evidence).toMatchObject({ reports: 3, outlets: 2, languages: 2 });
  });

  it("retains an explicit language without counting its unregistered feed as another publisher", () => {
    const unregistered = { ...source, article_id: "b", source_slug: "y", publisher: null, language: "hi" };
    expect(reportEvidence([{ ...source, language: "ta" }, unregistered]))
      .toMatchObject({ reports: 2, outlets: 1, languages: 2 });
  });

  it("uses feed slugs only without registered publishers and excludes raw feeds from outlets", () => {
    const unknown = { ...source, publisher: null };
    const raw = { ...source, article_id: "b", source_slug: "nvd" };
    expect(reportEvidence([unknown, raw])).toMatchObject({ reports: 2, outlets: 1, languages: null });
    expect(reportEvidence([source, { ...unknown, article_id: "c", source_slug: "z" }])).toMatchObject({ reports: 2, outlets: 1, languages: 1 });
  });
});

describe("missingLanguages", () => {
  it("lists the languages with no feed, in INDIAN_LANGUAGES' order", () => {
    const missing = missingLanguages([{ language: "hi" }, { language: "ta" }, { language: null }]);
    expect(missing).toEqual(INDIAN_LANGUAGES.filter((code) => code !== "hi" && code !== "ta"));
  });
});
