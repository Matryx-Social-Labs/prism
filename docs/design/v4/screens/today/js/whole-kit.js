/* One sheet: what Today, the index under it and the record page all use. Every string from the data goes through esc() here or where it is printed. */
import { $, $$, esc, kind, KINDS, count, still, time, dayKey, dayShort, wide } from './sys.js';
import { DAY, headAttr, latest, followed, toggleFollow, offline } from './data.js';
import { icons } from './chrome.js';

export const check = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.500 12.800l5 5L19.500 7"/></svg>';
export const readMark = `<span class="seen">${check}Read</span>`;
export const own = (h, cls = '') => `<span class="own ${cls}" ${headAttr(h)}>${esc(h.text)}</span>`;
export const langAttr = (l) => headAttr({ lang: l });
export const kindOf = (k) => (KINDS[k] ? kind(k) : '');
const tight = (t) => t.replace(/ (?=[ap]m)/g, '\u00a0');     // the hour and its am or pm stay on one line
export const last = (i, date) => tight(latest(i, date));
/** A time beside the day it is read on: the day is named only when it is another one. */
export const when = (t, date) => (!t ? 'no certain time' : `${dayKey(t) === date ? '' : `${dayShort(t)}, `}${tight(time(t))}`);
/** Only the day the preview opens on is called today. */
export const allOf = (date) => `Everything reported${date === DAY ? ' today' : ''}`;
export const devs = (n) => count(n, 'development');

export const strip = () => (offline ? `<p class="strip glass"><b>You are offline.</b> <span>This is the page saved at ${time(Date.now())}.</span></p>` : '');

const followFace = (on) => `${on ? icons.followed : icons.follow}<span>${on ? 'Following' : 'Follow'}</span>`;
export const followBtn = (slug, name) => { const on = followed().has(slug); return `<button class="pill follow touch" type="button" data-follow="${esc(slug)}" aria-pressed="${on}" aria-label="${on ? 'Following' : 'Follow'} ${esc(name)}">${followFace(on)}</button>`; };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-follow]'); if (!b) return;
  const slug = b.dataset.follow, on = toggleFollow(slug);
  $$('[data-follow]').filter((x) => x.dataset.follow === slug).forEach((x) => { x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', x.getAttribute('aria-label').replace(/^Follow(ing)?/, on ? 'Following' : 'Follow')); x.innerHTML = followFace(on); });
  dispatchEvent(new Event('today:follow'));
});

/* ---- motion: one spring, taken from where things are on the screen now, so a second press turns it round mid-flight ---- */
const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
export const spring = () => ({ duration: parseFloat(css('--move')) || 585, easing: css('--smooth') || 'ease-out' });
export const tops = (els) => els.map((e) => e.getBoundingClientRect().top);
export const stop = (els) => els.forEach((e) => e.getAnimations().forEach((a) => a.id === 'slide' && a.cancel()));
export function slide(els, was, now) {
  if (still()) return;
  els.forEach((e, i) => { const y = was[i] - now[i]; if (Math.abs(y) > .5) e.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { ...spring(), id: 'slide' }); });
}
/** Change the page and let `els` travel from where they were. `see` is the element to bring into view, with room for the bars. */
export function settle(els, change, see) {
  const was = tops(els); stop(els); change(); if (see) intoView(see);
  slide(els, was, tops(els));
}
export function intoView(el) {
  const r = el.getBoundingClientRect(), pad = getComputedStyle(document.documentElement), lo = wide.matches ? 96 : parseFloat(pad.scrollPaddingTop), hi = innerHeight - (wide.matches ? 16 : parseFloat(pad.scrollPaddingBottom));
  const by = r.top < lo || r.height > hi - lo ? r.top - lo : r.bottom > hi ? r.bottom - hi : 0;
  if (by) scrollTo({ top: scrollY + by, behavior: 'instant' });
}
export const fade = (e, ms = 260, delay = 0) => e?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still() ? 160 : ms, delay: still() ? 0 : delay, easing: 'ease-out', fill: 'backwards' });

/* ---- the change from the slab to the record ---- */
/** Give the parts that travel their names, and take them back when the change is over: a name that stays would travel on the next change too.
    Resolves when the photograph is ready to be drawn, so the change does not start from an empty box. */
export function carry(parts) {
  const { s } = document.body.dataset; if (s) document.documentElement.dataset.s = s; else delete document.documentElement.dataset.s;   // the pieces in flight hang from the root, and take their glass from it. An empty subject would be green
  const set = Object.entries(parts).filter(([, e]) => e);
  set.forEach(([k, e]) => { e.style.viewTransitionName = `w-${k}`; });
  setTimeout(() => set.forEach(([, e]) => { e.style.viewTransitionName = ''; }), 1200);
  const img = parts.photo?.querySelector?.('img');
  return img?.decode?.().then(() => { img.style.transition = 'none'; img.closest('.ph').classList.add('in'); }, () => {});
}
/** Draw at once when the data is here within a moment; otherwise show the boxes and fill them when it comes. A page left behind draws nothing. */
let turn = 0;
export async function drawWhen(promise, { bones, paint, fail }) {
  const mine = ++turn; let done = false;
  const all = promise.then((v) => { done = true; return mine === turn && paint(v); }, (e) => { done = true; console.info('Prism preview:', e.message); if (mine === turn) fail(e); });
  await Promise.race([all, new Promise((r) => setTimeout(r, 260))]);
  if (!done && mine === turn) bones();
}
