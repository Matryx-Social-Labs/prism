// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// T-008-c: next/font's automatic metric fallbacks (local Times New Roman / Arial)
// carry no unicode-range, so on Apple and Windows they drew Urdu in the system's
// Arabic before the stack reached Nastaliq and Naskh. The fallbacks are written by
// hand in globals.css instead, ranged to everything except the Arabic blocks.
const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

const ARABIC: [number, number][] = [[0x0600, 0x06ff], [0x0750, 0x077f], [0x0870, 0x08ff], [0xfb50, 0xfdff], [0xfe70, 0xfeff]];

const fontCalls = [...layout.matchAll(/^const \w+ = (\w+)\(\{[\s\S]*?\}\);$/gm)];
const localFaces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]).filter((body) => /src:\s*local\(/.test(body));

function ranges(body: string): [number, number][] {
  const decl = /(?<![-\w])unicode-range:\s*([^;]+)/.exec(body)?.[1] ?? "";
  return decl.split(",").map((part) => {
    const [lo, hi = lo] = part.trim().replace(/^U\+/i, "").split("-");
    return [parseInt(lo.replace(/\?/g, "0"), 16), parseInt(hi.replace(/\?/g, "f"), 16)];
  });
}

describe("font fallbacks", () => {
  it("no next/font call emits its own unranged fallback face", () => {
    // Check that every call was inspected, including multi-weight local families.
    expect(fontCalls.length).toBe(layout.match(/= \w+\(\{/g)?.length);
    for (const [call] of fontCalls) expect(call).toContain("adjustFontFallback: false");
  });

  it("loads the bundled General Sans weights on demand for the reader", () => {
    const call = fontCalls.find((m) => m[1] === "localFont")?.[0] ?? "";
    expect(call).toContain('variable: "--font-general-sans"');
    expect(call).toContain("preload: false");
    expect(layout).toMatch(/const FONT_VARIABLES = \[.*\bgeneralSans\b/);
    for (const weight of [400, 500, 600, 700]) {
      const path = `../fonts/general-sans/GeneralSans-${weight}.woff2`;
      expect(call).toContain(`path: "${path}", weight: "${weight}"`);
      expect(readFileSync(new URL(path, import.meta.url)).toString("ascii", 0, 4)).toBe("wOF2");
    }
  });

  it("each Latin face names a hand-written fallback in its own stack", () => {
    for (const family of ["Newsreader", "Anek_Latin", "Geist_Mono"]) {
      const call = fontCalls.find((m) => m[1] === family)?.[0] ?? "";
      const name = /fallback: \["([^"]+)"\]/.exec(call)?.[1];
      expect(name, family).toBeDefined();
      expect(localFaces.some((body) => body.includes(`font-family: "${name}"`)), name).toBe(true);
    }
  });

  it("every local() face covers exactly everything but the Arabic blocks", () => {
    expect(localFaces.length).toBeGreaterThanOrEqual(3);
    for (const body of localFaces) {
      const own = ranges(body);
      expect(own.every(([lo, hi]) => Number.isFinite(lo) && Number.isFinite(hi)), body).toBe(true);
      for (const [lo, hi] of own) for (const [a, b] of ARABIC) expect(lo <= b && hi >= a, `${body} hits U+${a.toString(16)}`).toBe(false);
      // ...and leaves nothing else out: its ranges plus the Arabic blocks tile 0..10FFFF.
      let next = 0;
      for (const [lo, hi] of [...own, ...ARABIC].sort((x, y) => x[0] - y[0])) {
        expect(lo <= next, `${body} misses U+${next.toString(16)}`).toBe(true);
        next = Math.max(next, hi + 1);
      }
      expect(next, body).toBe(0x110000);
    }
  });
});
