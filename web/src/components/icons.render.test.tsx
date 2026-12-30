import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readerIcons } from "@prism/icons/reader";
import * as components from "./icons";

const { ReaderIcon, ...icons } = components;

// The proof that moving the paths into @prism/icons changed nothing on screen:
// every export's markup (attributes sorted), at its default size and with props,
// against a fixture taken from icons.tsx before the move.
const normalise = (el: Element): string => {
  const attrs = [...el.attributes].map((a) => `${a.name}="${a.value}"`).sort().join(" ");
  return `<${el.tagName.toLowerCase()} ${attrs}>${[...el.children].map(normalise).join("")}</${el.tagName.toLowerCase()}>`;
};
const markup = (node: React.ReactElement) => {
  const box = document.createElement("div");
  box.innerHTML = renderToStaticMarkup(node);
  return normalise(box.firstElementChild!);
};

describe("every icon renders as it did before the move", () => {
  it("matches the fixture", async () => {
    const rendered = Object.fromEntries(
      Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)).map(([name, Icon]) => [
        name,
        [markup(<Icon />), markup(<Icon size={20} className="c" />)],
      ]),
    );
    await expect(JSON.stringify(rendered, null, 1)).toMatchFileSnapshot("./__fixtures__/icons.markup.json");
  });
});

it("renders every reader drawing as decorative ink at the reader size", () => {
  for (const name of Object.keys(readerIcons) as (keyof typeof readerIcons)[]) {
    const svg = markup(<ReaderIcon name={name} />);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('width="20"');
    expect(svg).toContain('height="20"');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain("currentColor");
    expect(svg.match(/<(path|rect|circle) /g)).toHaveLength(readerIcons[name].nodes.length);
  }
});
