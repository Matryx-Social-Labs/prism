/* Can this device scroll the page through live blur? The page finds out from the reader's first second of scrolling: when more than one frame in ten took over
   34 ms, two screen refreshes, the live blur gives way to a blurred picture (main.js) and the device is remembered. The list, the front page and every story opened are
   each judged once, because a story asks more of a phone than the list does.
   shortcut: it counts frames on the page's own thread, and Safari scrolls on another, so a slow iPhone can pass; look again once a real one has been measured. */
export const SLOW = 34, SHARE = 0.1, SPAN = 1000, FEWEST = 20;   // FEWEST: one long wait, such as a phone waking up, is not a second of scrolling
const REST = 120;
export const stutters = (gaps) => gaps.filter((g) => g > SLOW).length > gaps.length * SHARE;

/* The time each frame took goes in; once there is a second of them, the answer comes out. */
export function meter() {
  const gaps = []; let sum = 0;
  return (gap) => { gaps.push(gap); sum += gap; return sum < SPAN || gaps.length < FEWEST ? null : stutters(gaps); };
}

/* Watches what scrolls and matches `what`, and calls `slow` once, when the page has come to rest, so the change itself is not one more long frame of the scroll. */
export function watch(what, slow) {
  const meters = new WeakMap(); let el = null, last = 0, before = 0, found = false;
  const frame = (now) => {
    if (now - last > REST) { el = null; if (found) { removeEventListener('scroll', on, true); slow(); } return; }
    const m = before && last > before && meters.get(el), say = m ? m(now - before) : null;   // only frames in which the page moved
    if (say !== null) { meters.set(el, null); found ||= say; }
    before = now; requestAnimationFrame(frame);
  };
  function on({ target: t }) {
    if (!t.matches?.(what)) return;
    last = performance.now(); if (!meters.has(t)) meters.set(t, meter());
    if (!el) requestAnimationFrame(frame);
    if (el !== t) { el = t; before = 0; }
  }
  addEventListener('scroll', on, { capture: true, passive: true });
}
