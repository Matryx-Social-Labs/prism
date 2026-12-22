// On a desktop time runs sideways and the wheel runs down, so the page's scroll is the place in time.
// The board stays pinned while the page scrolls: a pixel down is a pixel back in time, so the wheel, the keys and the scrollbar all work as they do anywhere.
// A day taller than the window rises as it crosses, so its last report has been in view before the day leaves.
import { $, $$, phone } from "./core.js";

const BAR = 88, FOOT = 24, GAP = 20; // where the board stops under the bar, the room under a day's last tile, between columns
const STAND = 0.25; // a day keeps its top in view until it is this far across, then rises
let g = null, held = null, mute = false, ro = null;

const board = () => $(".board");
const over = (u) => Math.max(0, u.rise.offsetHeight + 8 + FOOT - u.box.clientHeight);
const clamp = (v, a, z) => Math.min(Math.max(v, a), z);
const place = () => scrollY - g.y0; // how far the page has gone since the board was pinned; under 0 the top of the story still shows
export const riding = () => !!g;
export const pinned = () => !!g && place() > 0.5;

// Scroll is counted in three parts: `lead` (the days first in view rise), `base` (time moves, from the board's place at the pin back to 0), `tail` (the first days rise).
function setBase(x) {
  g.base = clamp(x, 0, g.max);
  const right = (u) => u.x + u.w - g.cw + g.pad; // the board's place when this column reaches the right edge
  const seen = (x) => g.units.filter((u) => u.x + u.w > x && u.x < x + g.cw);
  g.lead = Math.max(0, ...seen(g.base).map((u) => over(u) - Math.max(0, g.base - right(u))));
  g.tail = Math.max(0, ...seen(0).map((u) => over(u) - Math.max(0, u.x - g.pad - STAND * (g.cw - 2 * g.pad - u.w))));
  $(".boardwrap").style.height = `${innerHeight - g.pin + g.lead + g.base + g.tail}px`;
}
// between which two places a column rises
function span(u) {
  const t0 = g.lead + g.base, end = u.x + u.w - g.cw + g.pad;
  const from = clamp(t0 - (u.x - g.pad - STAND * (g.cw - 2 * g.pad - u.w)), 0, t0), to = end <= 0 ? t0 + g.tail : Math.max(t0 - end, g.lead);
  return [from, Math.max(to, from + 1)];
}
const risen = (u, s) => { if (held?.box === u.box) return held.t; const [a, z] = span(u); return clamp((s - a) / (z - a), 0, 1); };

export function measure(x) {
  const b = board(), wrap = $(".boardwrap"), on = !!b && !phone() && !b.classList.contains("few");
  const above = wrap?.previousElementSibling; wrap?.classList.toggle("pin", on); above?.removeAttribute("style");
  if (!on) { g = null; wrap?.style.removeProperty("height"); return; }
  // As tall as most days need, and no less than the tallest tile. Days that are taller rise. A low board stops lower, with the head of the story still in view.
  const room = innerHeight - BAR, head = $(".day>header", b).offsetHeight, fit = (h) => Math.min(room, 8 + head + h + FOOT), rises = $$(".rise", b);
  const usual = (list) => list.map((r) => r.offsetHeight).sort((a, z) => a - z)[Math.floor((list.length - 1) / 2)];
  const h = $(".slot", b) || fit(usual(rises.slice(0, 12))) === room ? room : fit(Math.max(usual(rises), ...$$(".dev", b).map((d) => d.offsetHeight)));
  const top = wrap.offsetTop, pin = clamp(innerHeight - h, BAR, Math.max(BAR, top));
  if (pin > BAR) above.style.cssText = `position:sticky;z-index:1;top:${above.offsetTop - top + pin}px`;
  wrap.style.setProperty("--pin", `${pin}px`); wrap.style.setProperty("--tall", `${h}px`);
  const units = $$(".day", b).flatMap((d) => { const wide = d.classList.contains("wide"); return $$(".stack", d).map((box) => ({ box, rise: box.firstElementChild, x: (wide ? box : d).offsetLeft, w: (wide ? box : d).offsetWidth })); });
  g = { b, pin, y0: top - pin, cw: b.clientWidth, pad: parseFloat(getComputedStyle(b).paddingLeft), max: b.scrollWidth - b.clientWidth, units, x: b.scrollLeft };
  setBase(x ?? (pinned() ? g.max : b.scrollLeft));
}

// the page moved: the board goes to the same place in time
export function ride() {
  if (!g || mute) return;
  const s = clamp(place(), 0, g.lead + g.base + g.tail), x = clamp(g.lead + g.base - s, 0, g.base);
  const near = g.units.filter((u) => u.x + u.w > x - 80 && u.x < x + g.cw + 80).map((u) => [u, Math.round(over(u) * risen(u, place() > 0 ? s : 0) * 2) / 2]);
  for (const [u, y] of near) if (u.y !== y) { u.y = y; u.rise.style.transform = y ? `translateY(${-y}px)` : ""; u.box.classList.toggle("up", y > 0); }
  if (Math.abs(x - g.x) > 1) { g.x = x; g.b.scrollLeft = x; }
}
// the board was moved sideways, by a hand or by the strip: the page goes to the same place in time
export function swept() {
  if (!g || mute || Math.abs(g.b.scrollLeft - g.x) <= 1.5) return;
  go(g.b.scrollLeft);
}
// Above the pin the page stays where it is, and the wheel will start from here.
export function go(x) {
  g.x = g.b.scrollLeft;
  if (Math.abs(x - g.x) > 1) { g.b.scrollLeft = x; g.x = x; }
  if (pinned()) { if (g.base !== g.max) setBase(g.max); scrollTo({ top: g.y0 + g.lead + g.max - x, behavior: "instant" }); } else setBase(x);
  ride();
}
export function goPlace(s, behavior = "instant") { if (g.base !== g.max) setBase(g.max); scrollTo({ top: g.y0 + s, behavior }); if (behavior === "instant") ride(); }

// where the board stands to show a day from its top
export const stand = (c) => (g ? clamp(c.offsetLeft - g.pad - STAND * (g.cw - 2 * g.pad - c.offsetWidth), 0, g.max) : 0);
export const placeOf = (c) => { const x = stand(c); return x >= g.max ? 0 : g.lead + g.max - x; };

// ---- one tile in view, with the least movement ----
const unitOf = (el) => g?.units.find((u) => u.box === el.closest(".stack"));
function inView(el, u) { const r = el.getBoundingClientRect(), c = u.box.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= Math.max(c.top, BAR) && r.bottom <= innerHeight; }
function reach(el, u) { const o = over(u), y = el.getBoundingClientRect().top - u.rise.getBoundingClientRect().top; return o ? [clamp((y + el.offsetHeight + FOOT + 8 - u.box.clientHeight) / o, 0, 1), clamp((y - 12) / o, 0, 1)] : [0, 1]; }
export function show(el) {
  const u = unitOf(el); if (!u || inView(el, u)) return;
  if (g.base !== g.max) { const x = g.x, p = pinned(); setBase(g.max); if (p) scrollTo({ top: g.y0 + g.lead + g.max - x, behavior: "instant" }); }
  const [lo, hi] = reach(el, u), [a, z] = span(u), enter = clamp(g.lead + g.base - (u.x - g.pad), 0, g.lead + g.base);
  const from = lo <= 0 ? enter : a + lo * (z - a), to = hi >= 1 ? z : a + hi * (z - a);
  goPlace(clamp(place(), Math.min(from, to), to));
}
// While its report is open a column stays at the height it had, so the tile stays beside the report.
export function hold(el) { const u = el && unitOf(el); if (!u) { held = null; return; } const [lo, hi] = reach(el, u); held = { box: u.box, t: Math.min(Math.max(risen(u, place()), lo), hi) }; }

// The keyboard: a browser brings a focused tile into view by moving the board, the page or both. Here the two are one place, so it is put back and set once.
// Coming in from outside, focus starts at the day on screen, not at the end of the story.
export function focused(e, day) {
  const u = unitOf(e.target); if (!u || !e.target.matches(":focus-visible")) return;
  const { x } = g, y = scrollY, was = g.lastY - g.y0 > 0.5 ? g.lastY : null, away = u.x + u.w < x || u.x > x + g.cw;
  const el = (away && !g.b.contains(e.relatedTarget) && $(`.day[data-day="${day}"] .rep`)) || e.target;
  mute = true;
  requestAnimationFrame(() => {
    mute = false; if (!g || document.activeElement !== e.target) return;
    g.b.scrollLeft = x; if (was != null) scrollTo({ top: was, behavior: "instant" }); else if (away) scrollTo({ top: y, behavior: "instant" });
    ride(); if (el !== e.target) el.focus({ preventScroll: true }); show(el);
  });
}
addEventListener("scroll", () => { if (!g || mute) return; g.lastY = scrollY; ride(); }, { passive: true });

// the report opens beside its tile: both in the middle of the window
export function beside(tile, col, slot) {
  hold(tile); const { t } = held ?? {}; measure(); if (!g) return;
  if (held) held.t = t;
  go(clamp(col.offsetLeft - Math.max(g.cw - col.offsetWidth - slot.offsetWidth - GAP, 64) / 2, 0, g.max));
}
export const pin = (behavior) => scrollTo({ top: g.y0, behavior });
// the columns changed width: what stands at the right stays there, and time goes on to the left of it
export function refit() { if (!g) return; const right = g.max - g.x, down = pinned(); measure(); if (down) ride(); else go(g.max - right); }
export const stop = () => { ro?.disconnect(); g = held = null; };

export function mark() { return { x: g ? g.x : 0, y: scrollY, base: g?.base }; }
export function restore(m) { if (!g) return; const up = m.y - g.y0 > 0.5; setBase(m.base ?? g.max); g.b.scrollLeft = g.x = m.x; if (up) scrollTo({ top: m.y, behavior: "instant" }); ride(); }

// a new board: measured now, and again when a font arrives or the window changes its size
export function mount(x) {
  held = null; ro?.disconnect(); measure(x); if (!g) return;
  g.b.scrollLeft = g.x = g.base; g.lastY = scrollY; ride();
  let first = true;
  ro = new ResizeObserver(() => { if (first) first = false; else again(); });
  ro.observe(g.b); ro.observe(g.units[0].rise);
}
function again() {
  if (!g || mute) return;
  const { x, lead, base, max } = g, s = place(); measure(); if (!g) return;
  if (s > 0.5 && base === max && s < lead) goPlace(s); else go(x >= max - 1 ? g.max : Math.min(x, g.max));
}
document.fonts.addEventListener("loadingdone", again);
