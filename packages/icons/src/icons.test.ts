import { tokens } from "@prism/tokens/tokens";
import { describe, expect, it } from "vitest";
import { icons, lensShapes } from "./icons";

describe("the icon data", () => {
  it("every attribute is camelCase, as React and react-native-svg both need", () => {
    const nodes = [...Object.values(icons).flatMap((d) => d.nodes), ...Object.values(lensShapes).flat()];
    const dashed = nodes.flatMap(([, attrs]) => Object.keys(attrs)).filter((k) => k.includes("-"));
    expect(nodes.length).toBeGreaterThan(0);
    expect(dashed).toEqual([]);
  });

  it("every lens shape the tokens name has a mark, Reader's none excepted", () => {
    const named = Object.values(tokens.primitive.lens.shape).filter((s) => s !== "none");
    expect(Object.keys(lensShapes).sort()).toEqual([...new Set(named)].sort());
  });
});
