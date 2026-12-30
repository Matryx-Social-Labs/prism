import { tokens } from "@prism/tokens/tokens";
import { describe, expect, it } from "vitest";
import { icons, lensShapes } from "./icons";
import { readerIcons } from "./reader";

describe("the icon data", () => {
  it("every attribute is camelCase, as React and react-native-svg both need", () => {
    const nodes = [
      ...Object.values(readerIcons).flatMap((d) => d.nodes),
      ...Object.values(icons).flatMap((d) => d.nodes),
      ...Object.values(lensShapes).flat(),
    ];
    const dashed = nodes.flatMap(([, attrs]) => Object.keys(attrs)).filter((k) => k.includes("-"));
    expect(nodes.length).toBeGreaterThan(0);
    expect(dashed).toEqual([]);
  });

  it("every lens shape the tokens name has a mark, Reader's none excepted", () => {
    const named = Object.values(tokens.primitive.lens.shape).filter((s) => s !== "none");
    expect(Object.keys(lensShapes).sort()).toEqual([...new Set(named)].sort());
  });
});

it("keeps reader geometry separate, including the full duotone layers and mixed fills", () => {
  expect(Object.keys(readerIcons)).toHaveLength(30);
  expect(readerIcons.today.nodes).toHaveLength(10);
  expect(readerIcons.filters.strokeWidth).toBe(2);
  expect(readerIcons.follow.nodes).toEqual(icons.plus.nodes);
  expect(readerIcons.follow.strokeWidth).toBe(1.8);
  expect(readerIcons.next.nodes[1][1]).toMatchObject({ fill: "currentColor", stroke: "none" });
  for (const icon of [readerIcons.citation, readerIcons.outlet, readerIcons.photographs]) {
    expect(icon.filled).toBe(true);
    expect(icon.nodes[0][1].opacity).toBe("0.2");
    for (const [, attrs] of icon.nodes) expect(attrs.transform).toBe("scale(.09375)");
  }
});
