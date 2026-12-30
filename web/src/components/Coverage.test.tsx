import { readFileSync } from "node:fs";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import domains from "@/lib/publisherDomains.json";
import { Monogram, OutletIcon } from "@/components/Coverage";

describe("the outlet monogram", () => {
  // The small face is for four characters as a reader counts them, not four
  // UTF-16 units: "ಪ್ರಜಾ" is two characters in five units.
  it.each([
    ["TOI", false],
    ["NDTV", true],
    ["ಪ್ರಜಾ", false],
    ["प्रभा", false],
    ["ਪ੍ਰਜਾ", false],
    ["جنگ", false],
  ])("sets %s in the small face: %s", (code, small) => {
    const { container } = render(<Monogram code={code} name="An outlet" />);
    expect(container.firstElementChild!.classList.contains("n4")).toBe(small);
  });
});

describe("publisher identity", () => {
  it("uses the explicit site pairs in the product registry, without feed-host guesses", () => {
    const registry = readFileSync("../common/outlets.py", "utf8").split("DOMAINS:")[1].split("}")[0];
    expect(domains).toEqual(Object.fromEntries([...registry.matchAll(/"(\w+)": "([^"]+)"/g)].map(([, key, site]) => [key, site])));
  });

  it("requires matching metadata, falls back on failure and retries a new identity", () => {
    const mark = (publisher: string, domain: string) => <OutletIcon publisher={publisher} domain={domain} name={publisher} code="AB" />;
    const { container, rerender } = render(mark("unknown", "bbc.com"));
    expect(container.querySelector("img")).toBeNull();
    rerender(mark("bbc", "news.test"));
    expect(container.querySelector("img")).toBeNull();
    rerender(mark("bbc", "bbc.com"));
    const image = container.querySelector("img")!;
    expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
    fireEvent.error(image);
    expect(container).toHaveTextContent("AB");
    rerender(mark("scroll", "scroll.in"));
    expect(container.querySelector("img")?.src).toContain("domain=scroll.in");
  });
});
