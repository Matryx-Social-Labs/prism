import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SectorStrip } from "@/components/SectorStrip";

// The chip row scrolls sideways on the phone; the fade at its end says so.
describe("SectorStrip", () => {
  it("fades the chip row's trailing edge so a reader sees it scrolls", () => {
    render(<SectorStrip active={null} />);
    expect(screen.getByRole("navigation", { name: "Subjects" })).toHaveClass("p-scroll-cue");
  });

  it("turns the fade off where the row becomes the desktop rail", () => {
    render(<SectorStrip active={null} responsiveRail />);
    expect(screen.getByRole("navigation", { name: "Subjects" })).toHaveClass("p-scroll-cue", "lg:[mask-image:none]");
  });
});
