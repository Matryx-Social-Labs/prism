import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { resizeObservers } from "../../vitest.setup";
import { PhotoDeck } from "@/components/PhotoDeck";
import type { DeckPhoto } from "@/lib/photos";

const frame = (k: string, name: string): DeckPhoto => ({ key: k, image_url: `https://img.test/${k}.jpg`, url: `https://news.test/${k}`, source_name: name });
const FRAMES = [frame("a", "The Hindu"), frame("b", "Mint"), frame("c", "TV9 Kannada")];

describe("PhotoDeck", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  });
  afterAll(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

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

  it("keeps keyboard navigation on the opener as each adjacent source becomes active", () => {
    render(<PhotoDeck frames={[...FRAMES, frame("d", "Fourth")]} />);
    const panels = screen.getAllByRole("button", { name: /^Show photo from/ });
    expect(panels).toHaveLength(2);
    panels[0].focus();
    fireEvent.keyDown(panels[0], { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "Open photo viewer" })).toHaveFocus();
    expect(screen.getByRole("link")).toHaveAttribute("href", FRAMES[1].url);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("link")).toHaveAttribute("href", FRAMES[2].url);
  });

  it("retries the same credited URL in place and keeps keyboard focus", () => {
    render(<PhotoDeck frames={FRAMES} />);
    const opener = screen.getByRole("button", { name: "Open photo viewer" });
    opener.focus();
    fireEvent.error(screen.getByAltText("Photo: The Hindu"));
    const retry = screen.getByRole("button", { name: "Retry photo" });
    expect(retry).toHaveFocus();
    fireEvent.click(retry);
    const image = screen.getByAltText("Photo: The Hindu");
    expect(image).toHaveAttribute("src", FRAMES[0].image_url);
    fireEvent.load(image);
    expect(screen.getByRole("button", { name: "Open photo viewer" })).toHaveFocus();
    expect(screen.getByRole("link")).toHaveAttribute("href", FRAMES[0].url);
    expect(screen.queryByRole("dialog")).toBeNull();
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

  it("keeps the strip in the viewer and returns the selected report to the opening", () => {
    render(<PhotoDeck hero frames={FRAMES} />);
    const opener = screen.getByRole("button", { name: "Open photo viewer · 3 photos" });
    expect(opener).toHaveTextContent("3 photos");
    expect(screen.queryByRole("button", { name: /Photo 2/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Show photo from/ })).toBeNull();
    fireEvent.click(opener);
    const viewer = within(screen.getByRole("dialog"));
    fireEvent.click(viewer.getByRole("button", { name: "Photo 2: Mint" }));
    expect(viewer.getByRole("link")).toHaveAttribute("href", FRAMES[1].url);
    fireEvent.click(viewer.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
    expect(screen.getByRole("link", { name: /Via Mint/ })).toHaveAttribute("href", FRAMES[1].url);
  });

  it("samples only a fitted image and reuses the bounded wash without another request", () => {
    render(<PhotoDeck hero frames={FRAMES} />);
    const image = screen.getByAltText("Photo: The Hindu");
    const frame = image.closest(".record-photo-frame")!;
    const wash = frame.querySelector(".record-wash")!;
    const drawImage = vi.fn();
    for (const canvas of wash.querySelectorAll("canvas")) {
      Object.defineProperty(canvas, "getContext", { value: () => ({ canvas, drawImage }) });
    }
    Object.defineProperties(image, {
      naturalWidth: { value: 960 }, naturalHeight: { value: 540 }, complete: { value: false, configurable: true },
    });
    const resize = () => resizeObservers.at(-1)!.cb([], {} as ResizeObserver);
    const bounds = vi.spyOn(frame, "getBoundingClientRect");
    bounds.mockReturnValue(new DOMRect(0, 0, 320, 180));
    resize(); // Decodable header but the response body has not finished.
    expect(wash).toHaveAttribute("hidden");
    expect(drawImage).not.toHaveBeenCalled();
    Object.defineProperty(image, "complete", { value: true });
    fireEvent.load(image);
    expect(drawImage).toHaveBeenCalledTimes(3);
    bounds.mockReturnValue(new DOMRect(0, 0, 320, 320));
    resize();
    expect(wash).toHaveAttribute("hidden");
    bounds.mockReturnValue(new DOMRect(0, 0, 320, 180));
    resize();
    fireEvent.load(image);
    expect(wash).not.toHaveAttribute("hidden");
    expect(drawImage).toHaveBeenCalledTimes(3);
    for (const [source, , , , , , , width, height] of drawImage.mock.calls) {
      expect(source).toBe(image);
      expect(width * height).toBeLessThanOrEqual(16);
    }
    expect(frame.querySelectorAll("img")).toHaveLength(1);
  });

  it("opens from the photo or the viewer control, leaving empty figure space inert", () => {
    render(<PhotoDeck hero frames={FRAMES} />);
    const figure = screen.getByRole("figure");
    const image = screen.getByAltText("Photo: The Hindu");
    const opener = screen.getByRole("button", { name: /Open photo viewer/ });
    fireEvent.click(figure);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveAccessibleName("Open photo viewer · 3 photos");
    expect(image.closest("label")).toHaveAttribute("for", opener.id);
    Object.defineProperty(document, "elementFromPoint", { value: () => null, configurable: true });
    try {
      fireEvent(image, Object.assign(new Event("pointerdown", { bubbles: true }), { pointerType: "touch" }));
      fireEvent.click(image, { detail: 1 });
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.pointerDown(image);
      fireEvent.click(image);
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
      expect(figure).toHaveFocus();
    } finally {
      Reflect.deleteProperty(document, "elementFromPoint");
    }
  });

  it("retains the direct credit, frame and viewer access when the hero fails", () => {
    render(<PhotoDeck hero frames={FRAMES} />);
    const image = screen.getByAltText("Photo: The Hindu");
    const frame = image.closest(".record-photo-frame");
    expect(frame?.querySelectorAll("img")).toHaveLength(1);
    expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("fetchpriority", "high");
    fireEvent.error(image);
    const retry = screen.getByRole("button", { name: /Retry photo/ });
    expect(retry.parentElement).toBe(frame);
    expect(screen.getByRole("link")).toHaveAttribute("href", FRAMES[0].url);
    fireEvent.click(retry);
    expect(screen.getByAltText("Photo: The Hindu")).toHaveAttribute("src", FRAMES[0].image_url);
    expect(screen.getByRole("button", { name: "Open photo viewer · 3 photos" })).toHaveFocus();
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
