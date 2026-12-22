import { still } from './util.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const MOVE = 585;
const running = new WeakMap();

/* Grow a layer out of the pane or tile that was touched; play it backwards to put it back.
   Both ends are clip-path + transform, so it can be reversed in flight. */
export function grow(layer, from, { round = 30, end = 0, slab, fromSlab } = {}) {
  const to = layer.getBoundingClientRect();
  running.get(layer)?.cancel();
  if (still() || !from) return fade(layer, 1);
  const pin = slab ? { x: 0, y: 0 } : { x: from.left - to.left, y: from.top - to.top };
  const box = slab
    ? [from.top - to.top, to.right - from.right, to.bottom - from.bottom, from.left - to.left]
    : [0, to.width - from.width, to.height - from.height, 0];
  const inset = (b, r) => `inset(${b.map((v) => Math.max(0, v).toFixed(1) + 'px').join(' ')} round ${typeof r === 'number' ? r + 'px' : r})`;
  const opts = { duration: MOVE, easing: css('--smooth'), fill: 'both' };
  const group = [layer.animate([
    { clipPath: inset(box, round), transform: `translate(${pin.x}px,${pin.y}px)` },
    { clipPath: inset([0, 0, 0, 0], end), transform: 'translate(0,0)' },
  ], opts)];
  if (slab && fromSlab) {
    const s = slab.getBoundingClientRect(), k = fromSlab.width / s.width;
    group.push(slab.animate([
      { transform: `translate(${fromSlab.left - s.left}px,${fromSlab.bottom - s.bottom}px) scale(${k})` }, { transform: 'none' }], opts));
  }
  return track(layer, group);
}

export function fade(layer, to) {
  const a = layer.animate([{ opacity: 1 - to }, { opacity: to }], { duration: 160, fill: 'both' });
  return track(layer, [a]);
}

function track(layer, group) {
  const t = {
    done: Promise.all(group.map((a) => a.finished)).then(() => true, () => false),
    reverse() { group.forEach((a) => a.reverse()); t.done = Promise.all(group.map((a) => a.finished)).then(() => true, () => false); return t; },
    cancel() { group.forEach((a) => a.cancel()); },
    clear() { group.forEach((a) => a.cancel()); running.delete(layer); },
    get live() { return group.some((a) => a.playState === 'running'); },
  };
  running.set(layer, t);
  return t;
}

/* Things that stay on screen while a list changes slide to their new place; new ones arrive. */
export function flip(root, sel, change) {
  if (still()) return change();
  const was = new Map([...root.querySelectorAll(sel)].map((e) => [e.dataset.k, e.getBoundingClientRect()]));
  change();
  let i = 0;
  for (const e of root.querySelectorAll(sel)) {
    const b = e.getBoundingClientRect(), a = was.get(e.dataset.k);
    if (b.top > innerHeight || b.bottom < 0) continue;
    if (a && Math.abs(a.top - b.top) + Math.abs(a.left - b.left) < 1) continue;
    e.animate(a ? [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }]
      : [{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }],
    { duration: a ? 480 : 320, delay: a ? 0 : Math.min(i++, 6) * 35, easing: css('--smooth'), fill: 'backwards' });
  }
}

/* The hidden sheets fan out from under the last one. */
export function fan(els) {
  if (still()) return;
  els.slice(0, 10).forEach((e, i) => e.animate(
    [{ transform: `translateY(${-28 - i * 22}px) scale(${1 - Math.min(i, 4) * 0.02})`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }],
    { duration: 520, delay: i * 28, easing: css('--flick'), fill: 'backwards' }));
}

/* Drag a sheet down by its header. Follows the finger, resists upwards, and a flick is enough. */
export function dragDown(sheet, handle, onDismiss) {
  let y0 = 0, dy = 0, last = [], id = null;
  handle.addEventListener('pointerdown', (e) => {
    if (id !== null || e.target.closest('button,a')) return;
    id = e.pointerId; y0 = e.clientY; dy = 0; last = [[e.timeStamp, e.clientY]];
    handle.setPointerCapture(id); running.get(sheet)?.clear();
  });
  handle.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const d = e.clientY - y0;
    dy = d > 0 ? d : -((-d * 60 * 0.55) / (60 + 0.55 * -d));
    last = [...last.slice(-4), [e.timeStamp, e.clientY]];
    sheet.style.transform = `translateY(${dy}px)`;
  });
  const up = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const [a, b] = [last[0], last[last.length - 1]], v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
    if (dy + v * 180 > sheet.offsetHeight * 0.32) { onDismiss(dy); return; }
    sheet.style.transform = '';
    if (dy) sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: still() ? 0 : 520, easing: css('--flick') });
  };
  handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
}

/* Light gathers where the pointer is. */
export function followLight(root) {
  let raf = 0, ev;
  root.addEventListener('pointermove', (e) => {
    ev = e;
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      const t = ev.target.closest?.('.touch'); if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--x', ev.clientX - r.left + 'px'); t.style.setProperty('--y', ev.clientY - r.top + 'px');
    });
  }, { passive: true });
  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest?.('.touch'); if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty('--x', e.clientX - r.left + 'px'); t.style.setProperty('--y', e.clientY - r.top + 'px');
  }, { passive: true });
}
