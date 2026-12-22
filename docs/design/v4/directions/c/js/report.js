// A report opens out of its own row, into the reader's hand. Pull it down, or press Close, and it goes back into the row.
import { wear, dayMonth, dayMonthLong, clock } from './time.js';
import { esc, dir, lang, plural, photo, icon, safeUrl } from './data.js';
import { Spring, Velocity, project, rubber, clamp, lerp, calm } from './motion.js';
import { row, pushed, saidIn } from './story.js';
import { back, place } from './main.js';

const el = document.getElementById('report'), scrim = document.getElementById('scrim');
const q = new Spring(0, .42), dy = new Spring(0, .36);
let ctx = null, F, R, raf = 0, last = 0, drag = null, home = null;
const wide = () => innerWidth >= 1024;
export const isOpen = () => !!ctx;

function statement(s) {
  const by = `${esc(s.speaker || 'Not named')}${s.role ? `, ${esc(s.role)}` : ''}`;
  return s.speech === 'direct'
    ? `<blockquote lang="${s.lang}" dir="${dir(s.lang)}"><p>“${esc(s.quote)}”</p><footer lang="en" dir="ltr">${by}</footer></blockquote>`
    : `<div class="rs" lang="${s.lang}" dir="${dir(s.lang)}"><p>${esc(s.quote)}</p><footer lang="en" dir="ltr">${by}. Reported by the outlet, not a direct quote</footer></div>`;
}
function body({ S, d, k }) {
  const n = d.reports.length;
  if (k === 'all') return `<header><p class="src plate"><b>All ${n} reports</b><span>${dayMonthLong(d.at)}, oldest first</span></p>
      <button class="ic plate" data-x aria-label="Close">${icon('close')}</button></header><div class="scroll list" tabindex="-1">${d.reports.map((r, i) => row(r, i, d.at)).join('')}</div>`;
  const r = d.reports[k], o = S.outlets[r[0]]?.name || r[0], said = saidIn(d, r);
  return `<header><p class="src plate"><b>${esc(o)}</b><span>${lang(r[4])}, ${dayMonthLong(r[2])}, ${clock(r[2])}</span></p>
      <button class="ic plate" data-x aria-label="Close">${icon('close')}</button></header>
    <div class="scroll" tabindex="-1">
      ${r[5] ? `<figure>${photo(r[5], o)}<figcaption>Photo: ${esc(o)}</figcaption></figure>` : ''}
      <h2 lang="${r[4]}" dir="${dir(r[4])}" class="${r[1].length > 90 ? 'long' : ''}">${esc(r[1])}</h2>
      <p class="of">${n === 1 ? 'The only report on this development' : `Report ${k + 1} of ${n} on this development`}: ${esc(d.title)}</p>
      ${said.length ? `<section><h3>${plural(said.length, 'statement')} in this report</h3>${said.map(statement).join('')}</section>` : '<p class="nil">No statement found in this report</p>'}
    </div>
    <footer class="foot plate">${n > 1 ? `<span class="step"><button class="ic" data-go="${k - 1}" ${k ? '' : 'disabled'} aria-label="Previous report">${icon('back')}</button><span>${k + 1} of ${n}</span><button class="ic" data-go="${k + 1}" ${k < n - 1 ? '' : 'disabled'} aria-label="Next report">${icon('next')}</button></span>` : ''}
      <a class="btn read" href="${safeUrl(r[3])}" target="_blank" rel="noopener noreferrer"><span>Read at ${esc(o)}</span>${icon('out')}</a></footer>`;
}
function fill() {
  el.innerHTML = `<i class="grab" aria-hidden="true"></i>${body(ctx)}`;
  wear(el, ctx.d.at);
  el.setAttribute('aria-label', ctx.k === 'all' ? 'All reports' : `Report by ${ctx.S.outlets[ctx.d.reports[ctx.k][0]]?.name}`);
  el.querySelectorAll('img').forEach(i => i.addEventListener('error', () => (i.closest('figure') || i).remove(), { once: true }));
}
// It goes back into the row it came from; a report reached through the full list goes back into the button for that list.
const origin = () => { const at = wide() ? '#tiles' : '.pane.front'; return document.querySelector(`${at} [data-r="${ctx?.k ?? home}"]`) || document.querySelector(`${at} [data-r="all"]`) || document.querySelector('.pane.front'); };
const toText = () => el.querySelector('.scroll').focus({ preventScroll: true }); // so Space, Page Down and End scroll what is being read
// On a phone the sheet covers the page, so the page behind it is out of reach. On a desktop it stands beside it.
const behind = document.querySelectorAll('#story > .bar, #title, #stage, #tiles, #dockrow');
function modal() { const on = !!ctx && !wide(); on ? el.setAttribute('aria-modal', 'true') : el.removeAttribute('aria-modal'); behind.forEach(b => { b.inert = on; }); }
addEventListener('resize', modal);
const measure = () => { F = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; };

export function open({ S, d, k, from }) {
  ctx = { S, d, k: k === 'all' ? 'all' : clamp(+k || 0, 0, d.reports.length - 1) }; home = ctx.k;
  el.hidden = scrim.hidden = el.inert = false; scrim.style.pointerEvents = ''; fill(); measure();
  R = (from || origin()).getBoundingClientRect();
  document.body.classList.add('reading'); modal();
  dy.jump(0); q.set(.44, 1); q.to = 1; pushed(1);
  if (calm.matches) { q.jump(1); draw(); el.animate([{ opacity: 0 }, { opacity: 1 }], 140); } else run();
  toText();
}
export function close(v = 0) {
  if (!ctx) return;
  const o = origin(); if (o) R = o.getBoundingClientRect(); measure();
  home = ctx.k; ctx = null; document.body.classList.remove('reading'); modal(); pushed(0);
  el.inert = true; scrim.style.pointerEvents = 'none'; // a sheet on its way out must not catch the next touch
  q.set(.36, 1); q.to = 0; dy.to = 0; dy.v = v;
  if (calm.matches) el.animate([{ opacity: 1 }, { opacity: 0 }], 140).finished.then(() => { if (!ctx) { q.jump(0); dy.jump(0); draw(); } }); else run();
  (o?.matches('button') ? o : document.getElementById('stage')).focus({ preventScroll: true });
}
function draw() {
  const t = clamp(q.x, 0, 1.02);
  if (q.x < .004 && !ctx) { el.hidden = scrim.hidden = true; el.innerHTML = ''; return; }
  el.style.transform = `translate3d(${lerp(R.x - F.x, 0, t).toFixed(1)}px,${(lerp(R.y - F.y, 0, t) + dy.x).toFixed(1)}px,0)`;
  el.style.clipPath = t >= 1 ? '' : `inset(0 ${Math.max(0, lerp(F.w - R.width, 0, t)).toFixed(1)}px ${Math.max(0, lerp(F.h - R.height, 0, t)).toFixed(1)}px 0 round ${lerp(16, 30, t).toFixed(1)}px)`;
  el.style.opacity = clamp(q.x * 5, 0, 1); scrim.style.opacity = (t * (1 - clamp(dy.x / 700, 0, .7))).toFixed(3);
  el.style.setProperty('--in', clamp((t - .3) / .5, 0, 1).toFixed(2));
}
function tick(now) {
  const dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
  q.step(dt); if (!drag?.on) dy.step(dt); draw();
  raf = q.still && dy.still && !drag?.on ? 0 : requestAnimationFrame(tick);
}
const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

function swap(k) {
  ctx.k = k; fill(); toText(); place(`#/s/${ctx.S.slug}/${ctx.d.id.slice(0, 8)}/${k}`);
  if (!calm.matches) el.querySelector('.scroll').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
el.addEventListener('click', e => {
  if (e.target.closest('[data-x]')) return back();
  const g = e.target.closest('[data-go]'); if (g && !g.disabled) { const step = +g.dataset.go > ctx.k ? 1 : -1; swap(+g.dataset.go); (el.querySelector(`[data-go="${ctx.k + step}"]:not(:disabled)`) || el.querySelector('.read')).focus({ preventScroll: true }); return; }
  const r = e.target.closest('.rep'); if (r) swap(+r.dataset.r);
});
scrim.addEventListener('click', () => ctx && back());
document.addEventListener('keydown', e => {
  if (!ctx) return;
  if (e.key === 'Escape') { e.preventDefault(); return back(); }
  const n = ctx.d.reports.length;
  if (ctx.k !== 'all' && e.key === 'ArrowRight' && ctx.k < n - 1) swap(ctx.k + 1);
  if (ctx.k !== 'all' && e.key === 'ArrowLeft' && ctx.k > 0) swap(ctx.k - 1);
  if (e.key === 'Tab' && !wide()) { // the sheet covers the page on a phone, so focus stays inside it
    const f = [...el.querySelectorAll('a[href],button:not(:disabled)')], i = f.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus(); }
  }
});
// Pull down to put it back: from the top edge at any time, from the text once it is at its start.
el.addEventListener('touchstart', e => { if (!ctx || drag || wide()) return; const s = e.target.closest('.scroll'); drag = { y: e.touches[0].clientY, s, on: false, vel: new Velocity(), from: dy.x }; }, { passive: true });
el.addEventListener('touchmove', e => {
  if (!drag) return;
  const y = e.touches[0].clientY, d = y - drag.y; drag.vel.add(y);
  if (!drag.on) { if (Math.abs(d) < 8) return; if (d < 0 || (drag.s && drag.s.scrollTop > 0)) { drag = null; return; } drag.on = true; drag.y += 8; }
  e.preventDefault(); const m = drag.from + y - drag.y;
  dy.x = dy.to = m < 0 ? -rubber(-m, 300) : m; dy.v = 0; if (!calm.matches) pushed(1 - clamp(m / 520, 0, 1)); run();
}, { passive: false });
const release = () => {
  if (!drag?.on) { drag = null; return; }
  const v = drag.vel.get(); drag = null;
  if (dy.x + project(v, .996) > 190) { dy.v = v; back(v); } else if (calm.matches) { dy.jump(0); draw(); } else { dy.to = 0; pushed(1); run(); }
};
el.addEventListener('touchend', release); el.addEventListener('touchcancel', release);
