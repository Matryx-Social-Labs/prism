// Fonts for the social cards.
//
// next/font can't help here: the card renderer (Takumi, lib/cards) needs raw
// font bytes, not a CSS class. A script with no font loaded renders as tofu
// boxes, so every Hindi, Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam
// or Urdu headline needs its own face — on an India-first product whose
// most-shared surface is a WhatsApp preview.
//
// Each request asks Google for a SUBSET (`text=`), so we fetch only the glyphs
// this one headline actually uses — a few KB, not a megabyte — and the result is
// cached per (family, weight, text) for the life of the server process, which
// covers the repeat scrapes that follow a share.

import { detectScript } from "@/lib/languages";

// Design System v2 light tokens (design/tokens.json): share cards are light,
// except the site card, which keeps the ink ground (outside/ShareCards.html v3).
const DESIGN = {
  ground: "#F7F6F2",
  surface: "#FFFFFF",
  ink: "#111317",
  inkMuted: "#3F434A",
  inkFaint: "#5B6069",
  line: "#DFDDD6",
  lineStrong: "#8E8B82",
  accent: "#0B57D0",
  coverage: { national: "#1E3A6E", intl: "#1583A8", regional: "#C4470F", wire: "#767872" },
  // The ink ground and the slot colours that hold 4.5:1 on it (dark tokens).
  inkGround: "#111317",
  onInk: "#F2F1ED",
  onInkMuted: "#C3C6CC",
  coverageOnInk: { national: "#A9B6F5", intl: "#2FA8C9", regional: "#F0914F", wire: "#767872" },
} as const;

export const OG_COLORS = DESIGN;

// Script → the record voice's Noto Serif and the reading voice's Anek for it
// (tokens/typography.css --font-record / --font-read); Urdu's are Noto Nastaliq
// Urdu and Noto Naskh Arabic (DESIGN.md). A card loads the pair for every
// script its words use: a Kannada quote can sit under a Hindi-titled record.
/** Urdu's record and reading faces: next/og (the fallback renderer, lib/cards) cannot draw them. */
export const URDU_FAMILIES = ["Noto Nastaliq Urdu", "Noto Naskh Arabic"];
/** Urdu's letters: Arabic, Arabic Supplement, and both presentation-form blocks (a regex class body). */
export const ARABIC = "\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF";

const SCRIPTS: [RegExp, string, string][] = [
  [/[\u0900-\u097F]/, "Noto Serif Devanagari", "Anek Devanagari"], // Hindi, Marathi
  [/[\u0B80-\u0BFF]/, "Noto Serif Tamil", "Anek Tamil"],
  [/[\u0C00-\u0C7F]/, "Noto Serif Telugu", "Anek Telugu"],
  [/[\u0980-\u09FF]/, "Noto Serif Bengali", "Anek Bangla"],
  [/[\u0A80-\u0AFF]/, "Noto Serif Gujarati", "Anek Gujarati"],
  [/[\u0C80-\u0CFF]/, "Noto Serif Kannada", "Anek Kannada"],
  [/[\u0D00-\u0D7F]/, "Noto Serif Malayalam", "Anek Malayalam"],
  [/[\u0A00-\u0A7F]/, "Noto Serif Gurmukhi", "Anek Gurmukhi"],
  [/[\u0B00-\u0B7F]/, "Noto Serif Oriya", "Anek Odia"],
  [new RegExp(`[${ARABIC}]`), URDU_FAMILIES[0], URDU_FAMILIES[1]],
];

const scriptOf = (text: string) => SCRIPTS.find(([re]) => re.test(text));
const scriptsOf = (text: string) => SCRIPTS.filter(([re]) => re.test(text));

/** The record voice's family for this text's script, or null when it is plain Latin. */
export function indicFamilyFor(text: string): string | null {
  return scriptOf(text)?.[1] ?? null;
}

const cache = new Map<string, ArrayBuffer | null>();

async function fetchFont(family: string, weight: number, text: string, italic = false): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}:${italic ? "i" : "n"}:${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  let data: ArrayBuffer | null = null;
  try {
    const axis = italic ? `ital,wght@1,${weight}` : `wght@${weight}`;
    const url =
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:${axis}` +
      `&text=${encodeURIComponent(text)}`;
    // Without a modern UA Google serves a TTF fallback; the renderer reads
    // either, but the woff2 is a fraction of the size.
    const css = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120 Safari/537.36" },
    }).then((r) => (r.ok ? r.text() : ""));
    const src = css.match(/src:\s*url\(([^)]+)\)/)?.[1];
    if (src) {
      const res = await fetch(src);
      if (res.ok) data = await res.arrayBuffer();
    }
  } catch {
    // A card in the wrong typeface beats no card: the caller renders without it.
  }
  cache.set(key, data);
  return data;
}

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" | "italic" };

/**
 * Fonts for one card, the three voices of Design System v2: Newsreader for the
 * headline (and its italic for a verbatim quote), Anek Latin for the reading text,
 * Geist Mono for provenance (600 for the counts). Each other script the text
 * uses adds its record and reading faces (SCRIPTS) only when the text needs them.
 *
 * Pass EVERY string the card draws. The subset contains exactly the glyphs you
 * ask for, so anything omitted silently disappears from the render — the first
 * cut subsetted on the headline alone and the tagline came out as "Every
 * perspective." with the space dropped.
 *
 * Returns whatever loaded; an empty array means the card renders in the
 * renderer's default face rather than failing the share.
 */
export async function ogFonts(...text: string[]): Promise<OgFont[]> {
  const joined = text.join(" ");
  const all = [...new Set((joined + joined.toUpperCase() + joined.toLowerCase() + "0123456789·—–’“”[]").split(""))].join("");
  const wanted: [string, 400 | 600, boolean][] = [
    ["Newsreader", 600, false],
    ["Newsreader", 400, false], // the lockup's quiet "read" and ".news"
    ["Newsreader", 400, true],
    ["Anek Latin", 400, false],
    ["Anek Latin", 600, false],
    ["Geist Mono", 400, false],
    ["Geist Mono", 600, false],
    ...scriptsOf(all).flatMap(([, record, read]) =>
      [[record, 600, false], [record, 400, false], [read, 400, false], [read, 600, false]] as [string, 400 | 600, boolean][]),
  ];
  const loaded = await Promise.all(
    wanted.map(async ([family, weight, italic]) => {
      const data = await fetchFont(family, weight, all, italic);
      return data ? ({ name: family, data, weight, style: italic ? "italic" : "normal" } as OgFont) : null;
    }),
  );
  return loaded.filter((f): f is OgFont => f !== null);
}

/**
 * The face of the script most of the text is in leads the stack, so it sets
 * the letters both faces have: Noto Naskh Arabic carries a serif Latin of its
 * own, and an English byline naming an Urdu outlet came out in it.
 */
function stack(text: string, faces: string[], latin: string, generic: string): string {
  return [...(detectScript(text) ? [...faces, latin] : [latin, ...faces]), generic].join(", ");
}
/** font-family stack for the record voice: each script's face, the majority's first. */
export function displayStack(text: string): string {
  return stack(text, scriptsOf(text).map((s) => s[1]), "Newsreader", "serif");
}
/** font-family stack for the reading voice: each script's face, the majority's first. */
export function bodyStack(text: string): string {
  return stack(text, scriptsOf(text).map((s) => s[2]), "Anek Latin", "sans-serif");
}

export const OG_MONO = "Geist Mono, monospace";
export const OG_DISPLAY = "Newsreader, serif";
export const OG_SANS = "Anek Latin, sans-serif";
