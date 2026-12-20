import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { icons, lensShapes } from "./icons";

const TAGS = ["path", "rect", "circle"];

describe("the icon data", () => {
  it.each(Object.entries(icons))("%s draws only what react-native-svg also has", (_, def) => {
    expect(def.nodes.length).toBeGreaterThan(0);
    expect(def.nodes.every(([tag]) => TAGS.includes(tag))).toBe(true);
    expect(def.strokeWidth).toBeGreaterThan(0);
    expect(def.size).toBeGreaterThan(0);
  });

  it("every lens shape the tokens name has a mark, Reader's none excepted", () => {
    const tokens = readFileSync(new URL("../../tokens/src/tokens.ts", import.meta.url), "utf8");
    const block = tokens.match(/"shape": \{([^}]*)\}/)?.[1] ?? "";
    const named = [...block.matchAll(/: "([^"]+)"/g)].map((m) => m[1]).filter((s) => s !== "none");
    expect(named.length).toBeGreaterThan(0);
    expect(Object.keys(lensShapes).sort()).toEqual([...new Set(named)].sort());
    for (const nodes of Object.values(lensShapes)) expect(nodes.every(([tag]) => TAGS.includes(tag))).toBe(true);
  });
});
