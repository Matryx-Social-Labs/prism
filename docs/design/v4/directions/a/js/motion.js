import { still, wide } from './util.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const MOVE = 585, BACK = 420;
const running = new WeakMap();

/* Grow a layer out of the pane or tile that was touched, or (out) shrink it back into it.
   Both ends are clip-path + transform, so either can be reversed in flight. */
export function grow(layer, from, { round = 30, end = 0, slab, fromSlab, photo, out } = {}) {
  const to = layer.getBoundingClientRect();
  running.get(layer)?.cancel();
  if (still() || !from) return fade(layer, out ? 0 : 1);
  const pin = slab ? { x: 0, y: 0 } : { x: from.left - to.left, y: from.top - to.top };
  const box = slab
    ? [from.top - to.top, to.right - from.right, to.bottom - from.bottom, from.left - to.left]
    : [0, to.width - from.width, to.height - from.height, 0];
  const inset = (b, r) => `inset(${b.map((v) => Math.max(0, v).toFixed(1) + 'px').join(' ')} round ${typeof r === 'number' ? r + 'px' : r})`;
  const opts = { duration: out ? BACK : MOVE, easing: css('--smooth'), fill: 'both' }, way = (f) => (out ? f.reverse().map((k) => ('offset' in k ? { ...k, offset: 1 - k.offset } : k)) : f);
  const group = [layer.animate(way([
    { clipPath: inset(box, round), transform: `translate(${pin.x}px,${pin.y}px)` },
    ...(slab && wide.matches ? [{ clipPath: inset(box.map((v) => v * 0.08), round), transform: 'translate(0px,0px)', offset: 0.92 }] : []),   // the corners stay round until it is nearly there
    { clipPath: inset([0, 0, 0, 0], end), transform: 'translate(0px,0px)' }]), opts)];
  /* A report turns into its tile, and a tile into its report, instead of one being swapped for the other at the end. In a story the headline
     does that by itself, so what stands around the headline has to be out of its way while it travels. */
  const show = way([{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 1 }]);
  const late = way([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 1 }]).map((k) => ({ ...k, offset: out ? k.offset ** 3 : k.offset }));
  if (slab) layer.querySelectorAll(wide.matches ? '.langs,.time,.facts,.acts' : '.langs,.time').forEach((e) => group.push(e.animate(late, { ...opts, easing: 'linear' })));
  if (!slab || out) group.push(layer.animate(show, { ...opts, easing: 'linear' }));
  if (slab && fromSlab) {
    const s = slab.getBoundingClientRect(), k = fromSlab.width / s.width;
    group.push(slab.animate(way([
      { transform: `translate(${fromSlab.left - s.left}px,${fromSlab.bottom - s.bottom}px) scale(${k})` }, { transform: 'none' }]), opts));
  }
  const moving = photo && carry(layer, photo, { ...opts, way, out });
  return track(layer, moving ? [...group, ...moving.group] : group, moving?.el);
}
/* The pane's own photograph travels with it and becomes the story's: a copy fills the opening pane from its first frame, and gives way to the real one
   only where the two lie on each other, so there are never two pictures to be seen. */
function carry(layer, photo, { way, out, ...opts }) {
  const fig = layer.querySelector('.hero figure'); if (!fig?.offsetWidth) return null;
  const a = photo.getBoundingClientRect(), b = fig.getBoundingClientRect(), o = fig.offsetParent.getBoundingClientRect(), k = Math.max(b.width / a.width, b.height / a.height), el = photo.cloneNode();
  el.removeAttribute('loading');
  el.style.cssText += `;position:absolute;left:${a.left - o.left}px;top:${a.top - o.top}px;width:${a.width}px;height:${a.height}px;object-fit:cover;transform-origin:0 0`; fig.after(el);
  return { el, group: [
    el.animate(way([{ transform: 'none' }, { transform: `translate(${b.left + (b.width - a.width * k) / 2 - a.left}px,${b.top + (b.height - a.height * k) / 2 - a.top}px) scale(${k})` }]), opts),
    el.animate(out ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { ...opts, easing: 'linear' })] };
}

export function fade(layer, to) {
  const a = layer.animate([{ opacity: 1 - to }, { opacity: to }], { duration: 160, fill: 'both' });
  return track(layer, [a]);
}

function track(layer, group, extra) {
  const t = {
    done: Promise.all(group.map((a) => a.finished)).then(() => true, () => false),
    reverse() { group.forEach((a) => a.reverse()); t.done = Promise.all(group.map((a) => a.finished)).then(() => true, () => false); return t; },
    cancel() { group.forEach((a) => a.cancel()); },
    clear() { group.forEach((a) => a.cancel()); extra?.remove(); running.delete(layer); },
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
    const b = e.getBoundingClientRect(), w = was.get(e.dataset.k), a = w && w.top < innerHeight && w.bottom > 0 && w;   // from off the screen it arrives; it does not cross an empty screen
    if (b.top > innerHeight || b.bottom < 0) continue;
    if (a && Math.abs(a.top - b.top) + Math.abs(a.left - b.left) < 1) continue;
    e.animate(a ? [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }]
      : [{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }],
    { duration: a ? 480 : 320, delay: a ? 0 : Math.min(i++, 6) * 35, easing: css('--smooth'), fill: 'backwards' });
  }
}

/* What a choice has changed comes up into place. */
export function arrive(el) {
  if (!still()) el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: css('--smooth') });
}

/* The hidden sheets fan out from under the last one. */
export function fan(els) {
  if (still()) return;
  els.slice(0, 10).forEach((e, i) => e.animate(
    [{ transform: `translateY(${-28 - i * 22}px) scale(${1 - Math.min(i, 4) * 0.02})`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }],
    { duration: 520, delay: i * 28, easing: css('--flick'), fill: 'backwards' }));
}

/* Panes after one that has just grown slide down to make room. */
export function makeRoom(els, was) {
  if (still()) return;
  els.forEach((e, i) => { const d = was[i] - e.getBoundingClientRect().top; if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: BACK, easing: css('--smooth') }); });
}

/* Pull a sheet down to close it: by its handle at any time, by its content once that is at the top.
   Follows the finger, resists upwards, takes hold in mid-flight, and a flick is enough. */
export function dragDown(sheet, { scroller, handle, onDismiss }) {
  const SLOP = 8, FRESH = 80;
  let y0 = 0, x0 = 0, base = 0, dy = 0, last = [], held = false, on = false, byHandle = false;
  const down = (x, y, target) => { x0 = x; y0 = y; dy = 0; on = false; held = true; byHandle = !!target.closest(handle); last = []; };
  const move = (x, y, t) => {
    if (!held) return false;
    if (!on) {
      const d = y - y0;
      if (!byHandle && (scroller().scrollTop > 0 || d <= 0 || Math.abs(x - x0) > d)) { held = false; return false; }
      if (Math.abs(d) < (byHandle ? 2 : SLOP)) return true;
      on = true; y0 = y; base = new DOMMatrix(getComputedStyle(sheet).transform).m42;
      running.get(sheet)?.clear(); sheet.getAnimations().forEach((a) => a.cancel());
    }
    const d = base + y - y0;
    dy = d > 0 ? d : -((-d * 60 * 0.55) / (60 + 0.55 * -d));
    last = [...last.filter(([q]) => t - q < FRESH), [t, y]];
    sheet.style.transform = `translateY(${dy}px)`;
    return true;
  };
  const up = (t) => {
    if (!held) return; held = false; if (!on) return; on = false;
    const s = last.filter(([q]) => t - q < FRESH), a = s[0], b = s[s.length - 1], v = s.length > 1 && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
    if (dy + v * 180 > sheet.offsetHeight * 0.32) return onDismiss(v);
    sheet.style.transform = '';
    if (dy) sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: still() ? 0 : 520, easing: css('--flick') });
  };
  sheet.addEventListener('touchstart', (e) => { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY, e.target); else if (!on) held = false; }, { passive: true });
  sheet.addEventListener('touchmove', (e) => { if (move(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp) && e.cancelable) e.preventDefault(); }, { passive: false });
  sheet.addEventListener('touchend', (e) => up(e.timeStamp)); sheet.addEventListener('touchcancel', (e) => up(e.timeStamp));
  /* A mouse in a narrow window has the handle. */
  sheet.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.target.closest(handle) && !e.target.closest('button,a')) { down(e.clientX, e.clientY, e.target); sheet.setPointerCapture(e.pointerId); } });
  sheet.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY, e.timeStamp); });
  sheet.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') up(e.timeStamp); });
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
