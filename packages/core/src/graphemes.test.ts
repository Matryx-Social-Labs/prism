import { describe, expect, it } from "vitest";
import { clip, clusters } from "./graphemes";

describe("clusters — one character as a reader counts them", () => {
  it.each([
    // A conjunct stays whole: Intl.Segmenter cuts the Kannada and the Gurmukhi at the virama (ICU 78).
    ["ಪ್ರಜಾವಾಣಿ", ["ಪ್ರ", "ಜಾ", "ವಾ", "ಣಿ"]],
    ["ਟ੍ਰਿਬਿਊਨ", ["ਟ੍ਰਿ", "ਬਿ", "ਊ", "ਨ"]],
    ["भास्कर", ["भा", "स्क", "र"]],
    ["আনন্দবাজার", ["আ", "ন", "ন্দ", "বা", "জা", "র"]],
    ["ചന്ദ്രിക", ["ച", "ന്ദ്രി", "ക"]],
    ["દિવ્ય ભાસ્કર", ["દિ", "વ્ય", " ", "ભા", "સ્ક", "ર"]],
    ["ఆంధ్రజ్యోతి", ["ఆం", "ధ్ర", "జ్యో", "తి"]],
    ["ସମ୍ବାଦ", ["ସ", "ମ୍ବା", "ଦ"]],
    // Tamil's pulli makes a whole letter, not a conjunct.
    ["தமிழ்நாடு", ["த", "மி", "ழ்", "நா", "டு"]],
    // A non-joiner says "show the virama": the cut after it is a real one.
    ["ರಾಜ್\u200Cಕುಮಾರ್", ["ರಾ", "ಜ್\u200C", "ಕು", "ಮಾ", "ರ್"]],
    // A joiner asks for the half form: the letter after it belongs to the cluster.
    ["क्\u200Dष", ["क्\u200Dष"]],
    ["اُردُو", ["اُ", "ر", "دُ", "و"]],
    ["a👍🏽b", ["a", "👍🏽", "b"]],
    ["", []],
  ])("%s", (text, expected) => {
    expect(clusters(text)).toEqual(expected);
  });

  it("loses nothing, a stray mark at the start included", () => {
    for (const text of ["ಪ್ರಜಾವಾಣಿ ಮತ್ತು ಉದಯವಾಣಿ", "\u093Fक", "line\nbreak", "रिज़र्व बैंक ने 6.5% पर रेपो दर रखी"]) {
      expect(clusters(text).join("")).toBe(text);
    }
  });
});

describe("clip — the whole characters that fit", () => {
  it("never ends inside a syllable or an emoji, at any budget", () => {
    const text = "ಪೌರಕಾರ್ಮಿಕರ ಪಾತ್ರ 👍 किसानों की आय";
    const whole = clusters(text);
    for (let max = 0; max <= text.length; max += 1) {
      const cut = clip(text, max);
      expect(cut.length).toBeLessThanOrEqual(max);
      expect(whole.slice(0, clusters(cut).length).join("")).toBe(cut);
    }
    expect(clip(text, text.length)).toBe(text);
  });
});
