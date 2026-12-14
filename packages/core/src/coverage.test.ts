import { describe, expect, it } from "vitest";
import { coverageCounts, coverageText, languagesOf, monitoredText, publishers } from "./coverage";

describe("monitoredText — the denominator on every count", () => {
  it("prints the count out of the monitored set", () => {
    expect(monitoredText(2, 27)).toBe("2 of the 27 outlets Prism reads");
    expect(monitoredText(1, 27)).toBe("1 of the 27 outlets Prism reads");
  });

  it("falls back to the bare count without a set size, or when the set is smaller than the count", () => {
    expect(monitoredText(1, null)).toBe("1 outlet");
    expect(monitoredText(3, undefined)).toBe("3 outlets");
    expect(monitoredText(5, 4)).toBe("5 outlets");
  });
});

describe("coverage counts — one masthead, however many feeds", () => {
  const hindu = (language: string | null) => ({ publisher: "The Hindu", origin: "national", language });
  const outlets = [hindu("en"), hindu("en"), { publisher: "Dinamalar", origin: "regional", language: "ta" }, { publisher: "PTI", origin: "wire", language: null }];

  it("counts a publisher's state feeds once, in its slot", () => {
    expect(publishers(outlets).map((o) => o.publisher)).toEqual(["The Hindu", "Dinamalar", "PTI"]);
    expect(coverageCounts(outlets)).toEqual({ national: 1, intl: 0, regional: 1, wire: 1 });
  });

  it("prints the count with the languages only when there is more than one", () => {
    expect(languagesOf(outlets)).toEqual(["en", "ta"]);
    expect(coverageText(outlets)).toBe("3 outlets · 2 languages");
    expect(coverageText([hindu("en")])).toBe("1 outlet");
    expect(coverageText([], 4)).toBe("4 outlets");
  });
});
