// A story drawn as a slab of coloured glass: one sheet for each day it has run, the newest nearest the reader.
// days = [[developments, reports], ...] from the first day to the last.
import { hue, addDays, sheet, amount } from './time.js';
const NEAR = { up: 13, left: 15 };
export const UNDER = 30; // how far the sheets run on beneath the face, so its round corners show them

export function layout(n, dir, size) { // where each sheet stands: k days back from the newest
  const F = NEAR[dir];
  return k => size * k / (F + k);
}
export function depthAt(n, dir, full, px) { // the day under the pointer
  const at = layout(n, dir, full - UNDER);
  let k = 0;
  while (k < n - 1 && at(k + 1) < px) k++;
  return k;
}
export function reach(n, dir, full) { return layout(n, dir, full - UNDER)(n); }

export function drawSlab(cv, { days, from }, { dir, dark, lift = -1 }) {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const n = days.length, up = dir === 'up', size = (up ? h : w) - UNDER, across = up ? w : h, at = layout(n, dir, size), F = NEAR[dir];
  for (let k = n - 1; k >= 0; k--) {
    const [, reports] = days[n - 1 - k], s = F / (F + k), hu = hue(addDays(from, n - 1 - k)), a = amount(reports);
    const start = at(k), end = at(k + 1), inset = across * (up ? (1 - s) * .16 : (1 - s) * .27 + (k ? .1 * (1 - a) * s : 0)), raised = k === lift ? (up ? 0 : -10) : 0;
    const r = Math.max(4, (up ? 24 : 26) * s), len = end - start;
    const x = up ? inset : size - end, y = up ? size - end : inset + raised, W = up ? w - inset * 2 : len + UNDER, H = up ? len + UNDER : h - inset * 2;
    c.beginPath();
    if (up) c.roundRect(x, y, W, H, [r, r, 0, 0]); else c.roundRect(x, y, W, H, [r, 0, 0, r]);
    const g = up ? c.createLinearGradient(0, y, 0, y + len + 1) : c.createLinearGradient(x, 0, x + len + 1, 0);
    g.addColorStop(0, sheet(hu, a, dark)); g.addColorStop(1, sheet(hu + 5, a * .72, dark));
    c.globalAlpha = a ? 1 : .55; c.fillStyle = g; c.fill();
    if (len > 1.6) { // the cut edge catches light
      c.globalAlpha = Math.min(.9, len / 9) * (dark ? .5 : .95); c.strokeStyle = dark ? `oklch(.93 .07 ${hu})` : '#fff'; c.lineWidth = k === lift ? 2.5 : 1.1;
      c.beginPath();
      if (up) { c.moveTo(x + .5, y + r); c.arcTo(x + .5, y + .5, x + r, y + .5, r); c.arcTo(x + W - .5, y + .5, x + W - .5, y + r, r); }
      else { c.moveTo(x + r, y + .5); c.arcTo(x + .5, y + .5, x + .5, y + r, r); c.arcTo(x + .5, y + H - .5, x + r, y + H - .5, r); }
      c.stroke();
    }
  }
}
