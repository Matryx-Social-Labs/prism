import { afterEach, describe, expect, it, vi } from "vitest";
import { sentences } from "./sentences";

describe("sentences", () => {
  it("does not end a sentence on an initial or an abbreviation", () => {
    expect(sentences("Tata Trusts has declared the reappointment of N. Chandrasekaran invalid. The Trusts argue it breached the Articles.")).toEqual([
      "Tata Trusts has declared the reappointment of N. Chandrasekaran invalid.",
      "The Trusts argue it breached the Articles.",
    ]);
    expect(sentences("The fee is Rs. 500 a month. Dr. Rao disagreed.")).toEqual(["The fee is Rs. 500 a month.", "Dr. Rao disagreed."]);
  });

  it("still splits ordinary sentences, and keeps a closing quote with its sentence", () => {
    expect(sentences("It rained. “We object,” he said. Then it stopped!")).toEqual(["It rained.", "“We object,” he said.", "Then it stopped!"]);
  });
});

// Hermes (the app) and Firefox before 125 have no Intl.Segmenter, so they take
// the regex. A reader must get the same points from either.
const SAME_ON_EVERY_ENGINE: [string, string[]][] = [
  ["Retail inflation rose 2.5 per cent in May. Food prices fell.", ["Retail inflation rose 2.5 per cent in May.", "Food prices fell."]],
  ["The index closed at 81,234.56 points. It grew 7.8%. That beat forecasts.", ["The index closed at 81,234.56 points.", "It grew 7.8%.", "That beat forecasts."]],
  ["He scored 3.5 runs an over (the best of 2026). Others managed 2.9.", ["He scored 3.5 runs an over (the best of 2026).", "Others managed 2.9."]],
  ["Tata Trusts has declared the reappointment of N. Chandrasekaran invalid. The Trusts argue it breached the Articles.", ["Tata Trusts has declared the reappointment of N. Chandrasekaran invalid.", "The Trusts argue it breached the Articles."]],
  ["A. P. J. Abdul Kalam spoke. The hall listened.", ["A. P. J. Abdul Kalam spoke.", "The hall listened."]],
  ["The fee is Rs. 500 a month. Dr. Rao disagreed.", ["The fee is Rs. 500 a month.", "Dr. Rao disagreed."]],
  ["The firm, Acme Pvt. Ltd., was fined. It will appeal.", ["The firm, Acme Pvt. Ltd., was fined.", "It will appeal."]],
  ["The U.S. said so. India replied.", ["The U.S. said so.", "India replied."]],
  ["The rate, i.e. the repo rate, is unchanged. Markets rose.", ["The rate, i.e. the repo rate, is unchanged.", "Markets rose."]],
  ["It rained. “We object,” he said. Then it stopped!", ["It rained.", "“We object,” he said.", "Then it stopped!"]],
  ["The court said: 'No.' He appealed.", ["The court said: 'No.'", "He appealed."]],
  ["Did it pass? Yes. By 245 votes to 190!", ["Did it pass?", "Yes.", "By 245 votes to 190!"]],
  ["महंगाई दर 2.5 प्रतिशत रही। खाद्य कीमतें गिरीं।", ["महंगाई दर 2.5 प्रतिशत रही।", "खाद्य कीमतें गिरीं।"]],
  ["ಸರ್ಕಾರ ಹೊಸ ನೀತಿಯನ್ನು ಘೋಷಿಸಿತು. ವಿರೋಧ ಪಕ್ಷ ವಿರೋಧಿಸಿತು.", ["ಸರ್ಕಾರ ಹೊಸ ನೀತಿಯನ್ನು ಘೋಷಿಸಿತು.", "ವಿರೋಧ ಪಕ್ಷ ವಿರೋಧಿಸಿತು."]],
  ["حکومت نے نئی پالیسی کا اعلان کیا۔ اپوزیشن نے مخالفت کی۔", ["حکومت نے نئی پالیسی کا اعلان کیا۔", "اپوزیشن نے مخالفت کی۔"]],
  // A full stop carries on to a lower-case word across figures: the commonest abbreviations in Indian news.
  ["Police imposed Sec. 144 in the district. Schools shut.", ["Police imposed Sec. 144 in the district.", "Schools shut."]],
  ["Art. 370 was abrogated in 2019. The court upheld it.", ["Art. 370 was abrogated in 2019.", "The court upheld it."]],
  ["The U.S. 10-year Treasury yield rose. Stocks fell.", ["The U.S. 10-year Treasury yield rose.", "Stocks fell."]],
  ["Wait... what happened? Nothing.", ["Wait... what happened?", "Nothing."]],
  ["He said (why?). Nobody knew.", ["He said (why?).", "Nobody knew."]],
  ["महंगाई बढ़ी।खाद्य कीमतें गिरीं।", ["महंगाई बढ़ी।", "खाद्य कीमतें गिरीं।"]],
  ["Key points:\nGrowth slowed\nInflation rose", ["Key points:", "Growth slowed", "Inflation rose"]],
  ["One sentence with no stop", ["One sentence with no stop"]],
  ["", []],
];

describe.each([
  ["with Intl.Segmenter", false],
  ["without Intl.Segmenter", true],
])("sentences, %s", (_engine, removed) => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(SAME_ON_EVERY_ENGINE)("%s", (text, expected) => {
    if (removed) {
      vi.stubGlobal("Intl", Object.create(Intl, { Segmenter: { value: undefined } }));
      expect(() => new Intl.Segmenter("en")).toThrow(TypeError);
    }
    expect(sentences(text)).toEqual(expected);
  });

  it("takes no longer on a long run of stops", () => {
    if (removed) vi.stubGlobal("Intl", Object.create(Intl, { Segmenter: { value: undefined } }));
    const started = performance.now();
    sentences(`${".".repeat(50_000)}x`);
    expect(performance.now() - started).toBeLessThan(1_000); // the first regex written for this took 15 s
  });
});
