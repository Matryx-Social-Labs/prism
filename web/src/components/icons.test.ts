import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// A text glyph renders in whatever face the fallback stack finds and reads as
// costume; the stroke icon is the same ink at every size (icons.tsx, DESIGN.md).
// The audit (2026-09-27) found "Their report ↗" and "Open at the quote ↗"; T-043
// moved ✓ › ↓ to Check, ChevronRight and ArrowDown, and → ← to ForwardArrow and
// BackArrow (T-043-b). Comments may still name them.
// An arrow also counts in its JSX-entity and escape spellings.
const ARROWS = ["→", "←", "&rarr;", "&larr;", "\\u2192", "\\u2190"];
const GLYPHS = ["↗", "✓", "✔", "›", "↓", ...ARROWS];
// signin/page.tsx belongs to T-034: whoever lands T-034 removes this.
const ARROWS_ALLOWED = ["app/signin/page.tsx"];

describe("icons are icons, never text glyphs", () => {
  it("no source file prints ↗ ✓ ✔ › ↓ → ← as text", () => {
    const src = path.resolve(__dirname, "..");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("icons.tsx"));
    const offenders = files.flatMap((f) =>
      readFileSync(path.join(src, f), "utf8").split("\n")
        .filter((line) => !/^\s*(\/\/|\/?\*)/.test(line))
        .filter((line) => GLYPHS.some((g) => line.includes(g) && !(ARROWS.includes(g) && ARROWS_ALLOWED.includes(f))))
        .map((line) => `${f}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });

  it("the arrow allowance expires once its file stops printing an arrow", () => {
    const src = path.resolve(__dirname, "..");
    for (const f of ARROWS_ALLOWED) {
      const text = readFileSync(path.join(src, f), "utf8");
      expect(ARROWS.some((a) => text.includes(a)), `${f} no longer prints an arrow: remove it from ARROWS_ALLOWED (T-034)`).toBe(true);
    }
  });
});
