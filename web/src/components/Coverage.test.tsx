import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Monogram } from "@/components/Coverage";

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
