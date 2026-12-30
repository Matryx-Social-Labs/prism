import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PhotoDeck } from "@/components/PhotoDeck";
import type { DeckPhoto } from "@/lib/photos";

const frame = (k: string, name: string): DeckPhoto => ({ key: k, image_url: `https://img.test/${k}.jpg`, url: `https://news.test/${k}`, source_name: name });
const FRAMES = [frame("a", "The Hindu"), frame("b", "Mint"), frame("c", "TV9 Kannada")];

describe("PhotoDeck", () => {
  it("credits the photo on the stage and opens that outlet's report", () => {
    render(<PhotoDeck frames={FRAMES} />);
    expect(screen.getByRole("group", { name: "Photo 1 of 3: The Hindu" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Their report" });
    expect(link).toHaveAttribute("href", "https://news.test/a");
    expect(link.querySelector("svg")).not.toBeNull(); // the icon, not a ↗ glyph
  });

  it("steps with the arrow keys and the thumbnails, wrapping at the end", () => {
    render(<PhotoDeck frames={FRAMES} />);
    const stage = screen.getByRole("group", { name: /Photo 1 of 3/ });
    fireEvent.keyDown(stage, { key: "ArrowLeft" });
    expect(screen.getByRole("group", { name: "Photo 3 of 3: TV9 Kannada" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Photo 2: Mint" }));
    expect(screen.getByRole("group", { name: "Photo 2 of 3: Mint" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Photo 2: Mint" })).toHaveAttribute("aria-current", "true");
  });

  it("reserves a failed panel with its original link and stable navigation", () => {
    render(<PhotoDeck frames={FRAMES} />);
    fireEvent.error(screen.getByAltText("Photo: The Hindu"));
    expect(screen.getByText("Photo unavailable")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", FRAMES[0].url);
    fireEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(screen.getByRole("group", { name: "Photo 2 of 3: Mint" })).toBeInTheDocument();
    expect(screen.queryByAltText("Photo: The Hindu")).toBeNull();
  });

  it("requires a named source and both URLs and excludes duplicate images", () => {
    const { container } = render(<PhotoDeck frames={[
      { ...FRAMES[0], source_name: " " }, { ...FRAMES[1], url: "javascript:void(0)" },
      { ...FRAMES[2], image_url: "data:,x" },
    ]} />);
    expect(container).toBeEmptyDOMElement();
    render(<PhotoDeck frames={[FRAMES[0], { ...FRAMES[1], image_url: FRAMES[0].image_url }]} />);
    expect(screen.getByRole("group", { name: "Photo 1 of 1: The Hindu" })).toBeInTheDocument();
  });
});
