/* The hour: one axis, one value, one loop. The ruler, the marks on a band and the climbing counts all read from here. */
import { $, $$, node, esc, still } from './sys.js';

export const DAY_MIN = 1440;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad = (k) => String(k).padStart(2, '0');
/** A minute of the day as ['6:20', 'pm']. The last minute has a name of its own. */
export function clock(m) { if (m >= DAY_MIN) return ['Midnight', '']; const h = Math.floor(m / 60), q = Math.floor(m % 60); return [`${h % 12 || 12}:${pad(q)}`, h < 12 ? 'am' : 'pm']; }
export const clockText = (m) => clock(m).join(' ').trim();
export const hourName = (h) => (h === 0 || h === 24 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`);

/** A value that can be dragged, pressed to, keyed, played and grabbed again at any moment. `draw(value)` runs once a frame. */
export function held({ min = 0, max, value = max, draw }) {
  let v = value, goal = value, tau = 0, run = null, raf = 0, last = 0;
  const frame = (now) => {
    raf = 0; const dt = Math.min(64, now - last); last = now;
    if (run) { const p = clamp((now - run.t0) / run.ms, 0, 1); v = run.from + (run.to - run.from) * run.ease(p); if (p === 1) { const f = run.done; run = null; v = goal; f?.(true); } } else v = tau ? v + (goal - v) * (1 - Math.exp(-dt / tau)) : goal;
    if (!run && Math.abs(goal - v) < 0.4) v = goal;
    draw(v); if (run || v !== goal) ask();
  };
  const ask = () => { if (!raf) { raf = requestAnimationFrame(frame); } };
  const wake = () => { if (!raf) last = performance.now(); ask(); };
  const stop = () => { if (run) { const f = run.done; run = null; goal = v; f?.(false); } };
  return {
    get value() { return v; }, get goal() { return goal; }, get running() { return !!run; }, min, max, stop,
    /** glide: ms for the value to close most of the distance; 0 moves at once. */
    to(x, glide = 0) { stop(); goal = clamp(x, min, max); tau = still() ? 0 : glide; wake(); },
    now(x) { stop(); goal = v = clamp(x, min, max); draw(v); },
    /** From one value to another in `ms`. With reduced motion the steps are whole hours, so nothing glides. */
    play(from, to, ms, ease = (p) => p, done) { stop(); v = from; goal = to; const e = still() ? (p) => Math.floor(p * 24) / 24 : ease; run = { from, to, ms, ease: e, done, t0: performance.now() }; wake(); },
    end() { cancelAnimationFrame(raf); raf = 0; run = null; },
  };
}

/** The ruler. `labels` is [[minute, words]], `text(v)` is what a screen reader hears, `on(v, glide)` moves the hour. */
export function rule({ max, span = DAY_MIN, labels, ticks = 24, label, text, on, step = 10, page = 60 }) {
  const el = node(`<div class="rule"><div class="ax">
    <div class="tube">${max < span ? `<i class="yet" style="left:${(max / span) * 100}%"></i>` : ''}<span class="run"><i class="full"></i></span></div>
    <div class="ticks" aria-hidden="true">${Array.from({ length: ticks + 1 }, (_, i) => `<i style="left:${(i / ticks) * 100}%"></i>`).join('')}</div>
    <div class="names" aria-hidden="true">${labels.map(([m, w]) => `<span style="left:${(m / span) * 100}%"${m <= 0 ? ' class="a"' : m >= span ? ' class="z"' : ''}>${esc(w)}</span>`).join('')}</div>
    <div class="run lead"><div class="hand glass" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${Math.round(max)}"><i></i></div></div>
  </div></div>`), hand = $('.hand', el), ax = $('.ax', el), runs = $$('.run', el);
  const move = (v, glide) => on(clamp(v, 0, max), glide);
  /* Past either end of the hours it can hold, the handle gives a little and comes back. */
  const pull = (v) => { const over = still() ? 0 : ((v - clamp(v, 0, max)) / span) * (v < 0 || v > max ? ax.clientWidth : 0); hand.style.translate = over ? `${(over * 26) / (Math.abs(over) + 60)}px` : ''; };
  scrub(el, ax, (p, glide) => { pull(p * span); move(p * span, glide); }, { now: true, hand });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => { hand.style.translate = ''; });
  el.addEventListener('mousedown', (e) => e.preventDefault());   // or the press would take the focus off the handle
  let v = max;
  hand.addEventListener('keydown', (e) => {
    const d = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: page, PageDown: -page }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? max : d ? (v >= max && d < 0 ? Math.ceil(max / step) * step : Math.round(v / step) * step) + d : null;
    if (to === null) return; e.preventDefault(); move(to, 0);
  });
  return { el, hand, set(x) { v = x; const t = `translateX(${(x / span) * 100}%)`; for (const r of runs) r.style.transform = t; }, say(x) { hand.setAttribute('aria-valuenow', Math.round(x)); hand.setAttribute('aria-valuetext', text(x)); } };
}

/** Press or drag sideways along `ax`. A finger that goes up or down scrolls the page; a press alone counts only with `now`. */
export function scrub(el, ax, on, { now = false, hand = null, ready = () => true } = {}) {
  let id = null, x0 = 0, y0 = 0, live = false, box = null, off = 0;
  const at = (e, glide) => on((e.clientX - off - box.left) / box.width, glide);
  const start = (e) => { live = true; el.setPointerCapture(id); el.classList.add('held'); document.documentElement.classList.add('holding'); hand?.focus({ preventScroll: true }); at(e, off ? 0 : 60); };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null || e.button > 0 || !ready()) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; box = ax.getBoundingClientRect(); live = false;
    const h = e.target.closest('.hand')?.getBoundingClientRect(); off = h ? e.clientX - (h.left + h.width / 2) : 0;   // the handle stays where it was taken hold of
    if (now) start(e);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; const dx = Math.abs(e.clientX - x0), dy = Math.abs(e.clientY - y0);
    if (!live && dx > 7 && dx > dy) start(e); else if (live) at(e, dx > 3 ? 28 : 60);
  });
  const stop = (e) => { if (e.pointerId !== id) return; if (live) { el.classList.remove('held'); document.documentElement.classList.remove('holding'); el.dataset.dragged = '1'; setTimeout(() => { delete el.dataset.dragged; }, 60); } id = null; live = false; };
  el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
}
