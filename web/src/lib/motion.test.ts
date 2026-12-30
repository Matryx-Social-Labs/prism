import { describe, expect, it, vi } from "vitest";
import { flipDuration, revealReaderRows } from "@/lib/motion";

describe("the flip's clock", () => {
  // REGRESSION: the scan line ran 500ms whatever the block's height, so a
  // five-point brief was swept three times faster than the locked Markets box
  // and the re-ink read as a jump. The pace is constant; the clock is the height.
  it("holds a constant pace between a short box and a long brief", () => {
    expect(flipDuration(300)).toBe(500); // floor: a three-line locked box
    expect(flipDuration(720)).toBe(800); // 0.9px per ms
    expect(flipDuration(2000)).toBe(1100); // ceiling: never a slow crawl
  });
});

it.each([true, false])("focuses the first appended headline and cancels only new rows (reduced=%s)", (matches) => {
  vi.stubGlobal("matchMedia", () => ({ matches }));
  const first = document.createElement("button");
  const focus = vi.spyOn(first, "focus");
  const cancel = vi.fn(), animate = vi.fn(() => ({ cancel }));
  const rows = [0, 1].map(() => Object.assign(document.createElement("div"), { animate }));
  const stop = revealReaderRows(first, rows);
  expect(focus).toHaveBeenCalledOnce();
  expect(animate).toHaveBeenCalledTimes(matches ? 0 : 2);
  if (!matches) expect(animate).toHaveBeenLastCalledWith(expect.any(Array), expect.objectContaining({ duration: 200, delay: 40 }));
  stop();
  expect(cancel).toHaveBeenCalledTimes(matches ? 0 : 2);
});
