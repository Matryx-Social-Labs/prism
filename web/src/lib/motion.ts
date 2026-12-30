/**
 * How long the lens flip sweeps a block of this height (ms). A constant pace
 * of ~0.9px per ms, held between 500ms (a short locked box) and 1100ms (a long
 * brief with its watch points), so the scan line and the re-ink read the same
 * on every record instead of racing through the tall ones.
 */
export function flipDuration(heightPx: number): number {
  return Math.round(Math.min(1100, Math.max(500, heightPx / 0.9)));
}

/** Call once after a requested append commits. Only pass new rows, never a
 * restored list. Focus is synchronous and cleanup cancels interrupted arrivals. */
export function revealReaderRows(firstHeadline: HTMLElement, rows: readonly HTMLElement[]) {
  firstHeadline.focus();
  const fill: FillMode = "backwards"; // Hold only during the stagger, never after arrival.
  const animations = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? [] :
    rows.map((row, index) => row.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 200, delay: index * 40, easing: "cubic-bezier(.2,.7,.2,1)", fill,
    }));
  return () => animations.forEach((animation) => animation?.cancel());
}
