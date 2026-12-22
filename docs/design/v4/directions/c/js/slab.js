// A story drawn as a block of coloured glass: one sheet for each day it has run, the newest nearest the reader.
// The whole block is the colour of the month the story began. A sheet under the pointer takes its own day's colour.
// days = [[developments, reports], ...] from the first day to the last.
import { hues, addDays, sheet, amount } from './time.js';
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

export function drawSlab(cv, { days, from, born }, { dir, dark, lift = -1 }) {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const n = days.length, up = dir === 'up', size = (up ? h : w) - UNDER, across = up ? w : h, at = layout(n, dir, size), F = NEAR[dir];
  for (let k = n - 1; k >= 0; k--) {
    const [, reports] = days[n - 1 - k], s = F / (F + k), on = k === lift, day = on ? addDays(from, n - 1 - k) : born, a = on ? 1 : amount(reports);
    const start = at(k), end = at(k + 1), inset = across * (1 - s) * (up ? .085 : .055), raised = on && !up ? -12 : 0;
    const r = Math.max(9, (up ? 24 : 26) * s), len = end - start;
    const x = up ? inset : size - end, y = up ? size - end : inset + raised, W = up ? w - inset * 2 : len + UNDER, H = up ? len + UNDER : h - inset * 2;
    c.beginPath();
    if (up) c.roundRect(x, y, W, H, [r, r, 0, 0]); else c.roundRect(x, y, W, H, [r, 0, 0, r]);
    const g = up ? c.createLinearGradient(0, y, 0, y + len + 2) : c.createLinearGradient(x, 0, x + len + 2, 0);
    g.addColorStop(0, sheet(day, a * .5, dark)); g.addColorStop(1, sheet(day, a, dark));
    c.globalAlpha = 1; c.fillStyle = g; c.fill();
    if (len > 1.3) { // the cut edge catches light
      const [hu] = hues(day);
      c.globalAlpha = Math.min(1, len / 7) * (dark ? .75 : 1); c.strokeStyle = dark ? `oklch(.9 .09 ${hu})` : '#fff'; c.lineWidth = on ? 2.5 : 1.2;
      c.beginPath();
      if (up) { c.moveTo(x + .5, y + r); c.arcTo(x + .5, y + .5, x + r, y + .5, r); c.arcTo(x + W - .5, y + .5, x + W - .5, y + r, r); }
      else { c.moveTo(x + r, y + .5); c.arcTo(x + .5, y + .5, x + .5, y + r, r); c.arcTo(x + .5, y + H - .5, x + r, y + H - .5, r); }
      c.stroke();
    }
  }
}
