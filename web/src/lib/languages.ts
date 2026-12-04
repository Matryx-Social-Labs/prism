// Native-script short labels + English names for the launch/near-term languages.
// Single source for the feed's language-preference chip and the per-card
// headline-language tag (design v3). Codes are ISO 639-1.
// Every language Prism INGESTS, not only the ones the picker offers: quotes now
// carry the language the article printed them in, and a Punjabi quote labelled
// "PA" reads as a code rather than a language. `coverage.ts` reads this registry
// too — it used to keep a second, longer copy of the same map, and the shorter
// one was the one the chips rendered from.
export const LANG_NATIVE: Record<string, string> = {
  en: "EN", hi: "हिंदी", kn: "ಕನ್ನಡ", ta: "தமிழ்", te: "తెలుగు", bn: "বাংলা", mr: "मराठी",
  gu: "ગુજરાતી", pa: "ਪੰਜਾਬੀ", ur: "اردو", ml: "മലയാളം", or: "ଓଡ଼ିଆ", as: "অসমীয়া",
};

export const LANG_NAME: Record<string, string> = {
  en: "English", hi: "Hindi", kn: "Kannada", ta: "Tamil", te: "Telugu", bn: "Bengali", mr: "Marathi",
  gu: "Gujarati", pa: "Punjabi", ur: "Urdu", ml: "Malayalam", or: "Odia", as: "Assamese", ar: "Arabic", ru: "Russian",
};

export const langNative = (code: string): string => LANG_NATIVE[code] ?? code.toUpperCase();
export const langName = (code: string): string => LANG_NAME[code] ?? code.toUpperCase();

// Fallback when the API doesn't tag a headline's language: infer it from the
// script. Covers the launch Indian languages (each has a distinct Unicode block).
// The script with the most letters wins, and only if it outnumbers Latin, so one
// Urdu word in an English headline or an English name in a Kannada one does not
// relabel the line; Latin-led text returns null (English/unknown, no tag).
// Devanagari maps to Hindi — it's also Marathi's script, but Hindi is the common
// label — and leaves out the danda (U+0964–U+0965), which Bengali, Odia, Punjabi
// and Assamese text also ends its sentences with.
const SCRIPT_RANGES: [RegExp, string][] = [
  [/[ऀ-ॣ०-ॿ]/g, "hi"], // Devanagari without the danda
  [/[ಀ-೿]/g, "kn"], // Kannada
  [/[஀-௿]/g, "ta"], // Tamil
  [/[ఀ-౿]/g, "te"], // Telugu
  [/[ঀ-৿]/g, "bn"], // Bengali
  [/[઀-૿]/g, "gu"], // Gujarati
  [/[਀-੿]/g, "pa"], // Gurmukhi
  [/[ഀ-ൿ]/g, "ml"], // Malayalam
  [/[଀-୿]/g, "or"], // Odia
  [/[؀-ۿ]/g, "ur"], // Arabic script: Urdu is the language Prism ingests in it
];

export function detectScript(text: string): string | null {
  let best: string | null = null;
  let most = text.match(/[A-Za-z]/g)?.length ?? 0;
  for (const [re, lang] of SCRIPT_RANGES) {
    const n = text.match(re)?.length ?? 0;
    if (n > most) [best, most] = [lang, n];
  }
  return best;
}

/** The language a headline is in: the API's tag unless it says English, then the script, then the tag. */
export function headlineLang(title: string, tagged?: string | null): string | undefined {
  return (tagged !== "en" && tagged) || detectScript(title) || tagged || undefined;
}

const RIGHT_TO_LEFT = new Set(["ur", "ar"]);

/** `lang`, plus `dir="auto"` for a right-to-left language: the text, not the tag, sets the side, so an
 *  English headline tagged with an Urdu outlet's language stays left to right. */
export function textAttrs(lang: string | null | undefined): { lang?: string; dir?: "auto" } {
  if (!lang) return {};
  return RIGHT_TO_LEFT.has(lang) ? { lang, dir: "auto" } : { lang };
}

/** "Kannada, English and 9 more languages": a list a sentence can hold, in the order given. */
export function languageList(codes: string[], max = 3): string {
  const names = codes.map(langName);
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
  const more = names.length - max;
  return `${names.slice(0, max).join(", ")} and ${more} more ${more === 1 ? "language" : "languages"}`;
}
