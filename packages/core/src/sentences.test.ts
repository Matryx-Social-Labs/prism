import { describe, expect, it } from "vitest";
import { sentences } from "./sentences";

// One rule on every engine (no Intl.Segmenter), so the web and the app cut a brief into the same points.
const CASES: [string, string[]][] = [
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
  // A full stop before a figure ends a point, unless the word before it numbers what follows.
  ["Five died. 12 were hurt. Rescue continues.", ["Five died.", "12 were hurt.", "Rescue continues."]],
  ["Police imposed Sec. 144 in the district. Schools shut.", ["Police imposed Sec. 144 in the district.", "Schools shut."]],
  ["Sec. 144 in the district was imposed.", ["Sec. 144 in the district was imposed."]],
  ["Art. 370 was abrogated in 2019. The court upheld it.", ["Art. 370 was abrogated in 2019.", "The court upheld it."]],
  ["Rs. 500 was paid.", ["Rs. 500 was paid."]],
  // "No." keeps its figure only when capitalised: a lower-case "no." is an ordinary word. The trade:
  // "train no. 20608" is cut (2 of 332,813 distinct stored briefs), as it cannot be told from this.
  ["No. 12 was sealed.", ["No. 12 was sealed."]],
  ["He said no. 12 Indians were hurt.", ["He said no.", "12 Indians were hurt."]],
  // A listed abbreviation may follow a hyphen or a sign.
  ["A sub-Rs. 500 crore fund and ~Rs. 200 more were set up.", ["A sub-Rs. 500 crore fund and ~Rs. 200 more were set up."]],
  // A single capital is an initial only after a space: these end a sentence.
  ["It struck down Section 66A. The case ended.", ["It struck down Section 66A.", "The case ended."]],
  ["It is not about M&A. It fell to 10°C. The rest is noise.", ["It is not about M&A.", "It fell to 10°C.", "The rest is noise."]],
  ["Researchers at KMC-R.I. Hospital spoke.", ["Researchers at KMC-R.I. Hospital spoke."]],
  // A clock time ends a point before a capital, unless an all-capitals zone follows. Upper-case "A.M."
  // and "P.M." stay initials ("P.M. Prasanna").
  ["It ended at 5 p.m. Police said.", ["It ended at 5 p.m.", "Police said."]],
  ["It opens at 9 a.m. ET on Monday. Fans can watch.", ["It opens at 9 a.m. ET on Monday.", "Fans can watch."]],
  ["It ended at 5 p.m. on Friday.", ["It ended at 5 p.m. on Friday."]],
  ["Minister P.M. Prasanna spoke.", ["Minister P.M. Prasanna spoke."]],
  // A Han full stop, exclamation or question mark ends a point with no space after it.
  ["北京宣布新政策。市场上涨！投资者满意吗？是的。", ["北京宣布新政策。", "市场上涨！", "投资者满意吗？", "是的。"]],
  // A dotted abbreviation (two or more single letters, each with its stop, in any script) never ends a point.
  ["The U.S. President said so.", ["The U.S. President said so."]],
  ["The U.S. 10-year Treasury yield rose. Stocks fell.", ["The U.S. 10-year Treasury yield rose.", "Stocks fell."]],
  ["Senior Congress leader V.M. Sudheeran said so. He left.", ["Senior Congress leader V.M. Sudheeran said so.", "He left."]],
  ["Leaders of the I.N.D.I.A. Bloc met. It agreed.", ["Leaders of the I.N.D.I.A. Bloc met.", "It agreed."]],
  ["पी.वी. सिंधु ने जीता। वह खुश हैं।", ["पी.वी. सिंधु ने जीता।", "वह खुश हैं।"]],
  ["45.6 मि.मी. बारिश हुई।", ["45.6 मि.मी. बारिश हुई।"]],
  ["மு.க. ஸ்டாலின் பேசினார். கூட்டம் முடிந்தது.", ["மு.க. ஸ்டாலின் பேசினார்.", "கூட்டம் முடிந்தது."]],
  // The chosen trade: a sentence that really ends on one stays joined to the next. Of 332,813 distinct
  // stored briefs, 15,894 had initials or a dotted abbreviation cut before; of 323 U.S./U.K./U.N. joins
  // about 5 are a real sentence end (T-064-d).
  ["It happened in the U.S. India replied.", ["It happened in the U.S. India replied."]],
  ["Wait... what happened? Nothing.", ["Wait... what happened?", "Nothing."]],
  ["He said (why?). Nobody knew.", ["He said (why?).", "Nobody knew."]],
  ["महंगाई बढ़ी।खाद्य कीमतें गिरीं।", ["महंगाई बढ़ी।", "खाद्य कीमतें गिरीं।"]],
  ["Key points:\nGrowth slowed\nInflation rose", ["Key points:", "Growth slowed", "Inflation rose"]],
  ["Key points:\r\nGrowth slowed\r\nInflation rose", ["Key points:", "Growth slowed", "Inflation rose"]],
  ["”ہم پیچھے نہیں ہٹیں گے۔“ اجلاس ختم ہوا۔", ["”ہم پیچھے نہیں ہٹیں گے۔“", "اجلاس ختم ہوا۔"]],
  ["One sentence with no stop", ["One sentence with no stop"]],
  ["", []],
];

describe("sentences", () => {
  it.each(CASES)("%s", (text, expected) => {
    expect(sentences(text)).toEqual(expected);
  });

  // Every word that numbers what follows, in any case.
  it.each(["sec", "art", "cl", "ch", "vol", "para", "fig", "pg", "pp"])("keeps %s. with its figure", (word) => {
    expect(sentences(`See ${word}. 12 of the order.`)).toEqual([`See ${word}. 12 of the order.`]);
  });

  // Recorded behaviour, not a requirement: written down so a change to it is seen.
  it.each([
    ["no space after a full stop: one point", "It was passed in 2019.The court upheld it.", ["It was passed in 2019.The court upheld it."]],
    ["a dash after a full stop: two points", "He won. — The end.", ["He won.", "— The end."]],
    ["a closing quote with no space after: one point", "“No.”She left.", ["“No.”She left."]],
  ])("records today's cut for %s", (_what, text, expected) => {
    expect(sentences(text)).toEqual(expected);
  });

  // Each of these took seconds on a regex written for this: 15 s and 4 s.
  it.each([
    ["a run of full stops", `${".".repeat(50_000)}x`],
    ["a run of spaces after a full stop", `a.${" ".repeat(50_000)}X`],
    ["a stop after every letter", `${"a?".repeat(50_000)}.`],
    ["a run of end marks", `${"!".repeat(50_000)}.`],
    ["a run of initials", "A. ".repeat(16_667)],
  ])("is not slowed by %s", (_what, text) => {
    const started = performance.now();
    sentences(text);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
