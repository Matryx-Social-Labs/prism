import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const recordRead = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("@/lib/readmarks", () => ({ recordRead }));

import { MarkRead } from "@/components/reading/MarkRead";

afterEach(() => {
  cleanup();
  recordRead.mockClear();
});

describe("MarkRead", () => {
  it("marks the story read once per story, rendering nothing", () => {
    const { container, rerender } = render(<MarkRead storyId="s-1" />);
    rerender(<MarkRead storyId="s-1" />);
    expect(recordRead).toHaveBeenCalledTimes(1);
    expect(recordRead).toHaveBeenCalledWith("s-1");
    expect(container).toBeEmptyDOMElement();
    rerender(<MarkRead storyId="s-2" />);
    expect(recordRead).toHaveBeenLastCalledWith("s-2");
    expect(recordRead).toHaveBeenCalledTimes(2);
  });
});
