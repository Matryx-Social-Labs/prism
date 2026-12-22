// The story as a space. Developments stand one behind another, the newest nearest; the reader pulls the past forward.
import { hue, ms, dayStart, dayDiff, dayMonth, dayMonthLong, dayNum, month, weekday, clock, air, addDays } from './time.js';
import { esc, dir, lang, plural, photo, icon, following, toggleFollow, story as load } from './data.js';
import { Spring, Velocity, project, rubber, clamp, lerp, calm } from './motion.js';
import { dock as makeDock } from './dock.js';
import { place, note } from './main.js';
import * as report from './report.js';

const $ = (s, r = document) => r.querySelector(s);
const root = $('#story'), stage = $('#stage'), sky = $('#sky'), tiles = $('#tiles'), big = $('#bigdate'), title = $('#title');
const AHEAD = 6, POOL = AHEAD + 3, SPAN = 15; // SPAN: how many days of sky one screen shows
const p = new Spring(0), open = new Spring(1, .55), push = new Spring(0, .42), look = [new Spring(0, .6), new Spring(0, .6)];
let S, meta, N = 0, g = {}, raf = 0, lastT = 0, drag = null, wheelTo = null, wheelIdle, settled = -1, seen = false, light = 0;
const pool = Array.from({ length: POOL }, () => { const el = document.createElement('article'); el.className = 'pane'; el.i = -1; stage.append(el); return el; });
export const state = () => ({ S, i: clamp(Math.round(p.x), 0, N - 1) });
const wide = () => innerWidth >= 1024;
const dark = () => document.documentElement.dataset.theme === 'dark';

// ---- what a pane says
export function row(r, k, n, plain) {
  const l = r[4], o = S.outlets[r[0]]?.name || r[0];
  return `<button class="rep" data-r="${k}" aria-label="Open the report by ${esc(o)}, in ${lang(l)}">
    <span class="rt"><span class="o">${esc(o)}</span><span class="m">${lang(l)}, ${clock(r[2])}${n !== undefined && dayDiff(r[2], n) ? ' ' + dayMonth(r[2]) : ''}</span></span>
    <span class="t" lang="${l}" dir="${dir(l)}">${esc(r[1])}</span>${plain ? '' : photo(r[5], o)}</button>`;
}
function edges(n) { // a pane is as thick as its reports: one sheet for each, up to seven
  const out = []; for (let i = 1; i <= Math.min(7, n); i++) out.push(`0 ${(-3.4 * i).toFixed(1)}px 0 ${(-1.5 * i).toFixed(1)}px var(--e${i % 2})`);
  return out.join(',');
}
function fill(el, i) {
  const d = S.developments[i], n = d.reports.length, room = wide() ? 0 : g.rows, first = i === N - 1, outs = new Set(d.reports.map(r => S.outlets[r[0]]?.name || r[0]));
  el.i = i; el.style.setProperty('--h', hue(ms(d.at))); el.style.setProperty('--edges', edges(n));
  el.setAttribute('aria-label', `${dayMonth(d.at)}, ${clock(d.at)}. ${d.title}. ${plural(n, 'report')}`);
  const pic = (wide() || n === 1) && d.reports.find(r => r[5]);
  el.innerHTML = `<div class="in"><p class="meta"><time datetime="${d.at}"><b>${dayMonth(d.at)}</b> ${clock(d.at)}</time><span>${plural(n, 'report')}</span></p>
    <div class="say2"><h2 class="${d.title.length > 74 ? 'long' : ''}">${esc(d.title)}</h2>${pic && wide() ? `<span class="pic">${photo(pic[5], S.outlets[pic[0]].name)}<span class="cr">${esc(S.outlets[pic[0]].name)}</span></span>` : ''}</div>
    ${wide() ? `<p class="who">${[...outs].slice(0, outs.size > 4 ? 3 : 4).map(esc).join(', ')}${outs.size > 4 ? ` and ${plural(outs.size - 3, 'other outlet')}` : ''}</p>`
      : `${pic ? `<span class="pic">${photo(pic[5], S.outlets[pic[0]].name)}</span>` : ''}<div class="rows${pic ? ' bare' : ''}">${d.reports.slice(0, n > room ? room : n).map((r, k) => row(r, k, d.at)).join('')}</div>${n > room ? `<button class="all" data-r="all">All ${n} reports</button>` : ''}`}
    ${first && N > 1 ? '<p class="origin">The first report of this story</p>' : ''}</div>`;
  el.querySelectorAll('img').forEach(im => im.addEventListener('error', () => (im.closest('.pic') || im).remove(), { once: true }));
}

// ---- where everything stands
export function measure() {
  if (root.hidden || !S) return;
  const W = root.clientWidth, H = root.clientHeight, w = wide(), top = title.offsetTop + title.offsetHeight;
  if (w) {
    const pw = clamp(W * .4, 470, 660), ph = clamp(H * .36, 280, 350);
    g = { W, H, pw, ph, x: clamp(W * .305, 330, 620), y: H - 116 - ph - 22, r: .9, s: .945, far: 66, n: 5, side: 14, fall: 210, rows: 0 };
  } else {
    const pw = Math.min(W - 24, 600), ph = clamp(H * .425, 270, 400);
    g = { W, H, pw, ph, x: (W - pw) / 2, y: H - 98 - ph, r: .9, s: .945, far: top + 22, n: 4, side: 0, fall: 190, rows: ph > 310 ? 2 : 1 };
  }
  g.e = clamp((g.y - g.far) / ((1 - g.r ** g.n) / (1 - g.r)), 34, w ? 92 : 76);
  stage.style.setProperty('--pw', g.pw + 'px'); stage.style.setProperty('--ph', g.ph + 'px');
  pool.forEach(el => { el.i = -1; });
  paintSky(); bar.draw(); frame(true);
}
function paintSky() { // the sky is the calendar: now at the foot, the days before it further up
  const days = S.span + SPAN, c = sky.getContext('2d'), h = Math.min(2048, days * 6);
  sky.width = 2; sky.height = h;
  const q = c.createLinearGradient(0, h, 0, 0), stops = Math.min(60, days);
  for (let i = 0; i <= stops; i++) q.addColorStop(i / stops, air(hue(addDays(S.last, -days * i / stops)), dark()));
  c.fillStyle = q; c.fillRect(0, 0, 2, h);
  sky.style.height = days / SPAN * 100 + '%';
  g.skyH = days / SPAN * g.H; g.perDay = g.H / SPAN;
}
const dayAt = x => { const i = clamp(x, 0, N - 1), a = Math.floor(i), b = Math.min(N - 1, a + 1); return lerp(S.pos[a], S.pos[b], i - a); };

function frame(force) {
  const x = p.x, u = open.x, back = push.x, base = Math.floor(x), t = dayAt(x);
  for (let i = base - 1; i <= base + AHEAD + 1; i++) {
    const el = pool[((i % POOL) + POOL) % POOL];
    if (i < 0 || i >= N) { if (el.i !== -1 || force) { el.style.visibility = 'hidden'; el.i = -1; } continue; }
    if (el.i !== i) fill(el, i);
    const z = i - x; let y, s, o = 1;
    if (z >= 0) { y = g.y - u * g.e * (1 - g.r ** z) / (1 - g.r); s = 1 - (1 - g.s ** z) * (.35 + .65 * u); o = clamp(g.n + 1 - z, 0, 1) * (z > .02 ? clamp(u * 3, 0, 1) : 1); }
    else { y = g.y - z * g.fall; s = 1 - z * .07; o = clamp(1 + z * 1.55, 0, 1); }
    const px = look[0].x * z * (wide() ? 7 : 0), py = look[1].x * z * (wide() ? 4 : 0);
    s *= 1 - back * .05;
    el.style.transform = `translate3d(${(g.x + z * g.side + (g.pw - g.pw * s) / 2 + px - back * (wide() ? 74 : 0)).toFixed(2)}px,${(y + py - back * (wide() ? 0 : 14)).toFixed(2)}px,0) scale(${s.toFixed(4)})`;
    el.style.opacity = o.toFixed(3);
    el.style.zIndex = 500 - (i - base); el.style.visibility = o > .01 ? 'visible' : 'hidden';
  }
  light += (t - light) * (force ? 1 : .16);
  sky.style.transform = `translate3d(0,${(-(g.skyH - g.H) + light * g.perDay).toFixed(1)}px,0)`;
  bar.at(S.span - 1 - t);
}
function tick(now) {
  const dt = Math.min(.032, (now - lastT) / 1000 || .016); lastT = now;
  if (!drag) p.step(dt);
  open.step(dt); push.step(dt); look.forEach(l => l.step(dt));
  frame();
  const still = p.still && open.still && push.still && look.every(l => l.still) && !drag && Math.abs(dayAt(p.x) - light) < .02;
  if (Math.abs(p.v) < 2.2 && !drag) arrive();
  raf = still ? 0 : requestAnimationFrame(tick);
}
export const run = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };

// ---- arriving at a development: its reports come out beside it, the date turns
function arrive() {
  const i = clamp(Math.round(p.to), 0, N - 1);
  if (i === settled || Math.abs(p.x - i) > .45) return;
  const was = settled, d = S.developments[i]; settled = i;
  pool.forEach(el => { const on = el.i === i; el.inert = !on; el.classList.toggle('front', on); });
  if (was !== -1 && was !== i) seen = true;
  root.classList.toggle('travelled', seen); root.style.setProperty('--h', hue(ms(d.at)));
  const day = dayStart(d.at), changed = big.dataset.day !== String(day);
  if (changed) {
    const later = +big.dataset.day < day; big.dataset.day = day;
    const [n, r] = S.days[S.days.length - 1 - dayDiff(S.last, day)];
    big.innerHTML = `<b>${dayNum(d.at)}</b><span><strong>${month(d.at)}</strong>${weekday(d.at)}<br>${plural(n, 'development')}, ${plural(r, 'report')} that day</span>`;
    if (was !== -1 && !calm.matches) big.firstChild.animate([{ transform: `translateY(${later ? 26 : -26}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  if (wide()) {
    tiles.innerHTML = `<div class="col" style="--n:${d.reports.length};--ph:${g.ph}px">${d.reports.map((r, k) => row(r, k, d.at, r === d.reports.find(x => x[5]))).join('')}</div>`;
    tiles.style.setProperty('--h', hue(ms(d.at))); tiles.scrollTop = 0;
    tiles.querySelectorAll('img').forEach(im => im.addEventListener('error', () => im.remove(), { once: true }));
    if (!calm.matches) tiles.querySelectorAll('.rep').forEach((el, k) => k < 7 && el.animate([{ transform: 'translate3d(-56px,14px,0) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 40 + k * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  }
  note(`${dayMonthLong(d.at)}. ${d.title}. ${plural(d.reports.length, 'report')}`);
  if (was !== -1) place(`#/s/${S.slug}/${d.id.slice(0, 8)}`);
}

// ---- travelling
export function travel(to, { v = 0, quick = false } = {}) {
  to = clamp(Math.round(to), 0, N - 1);
  if (report.isOpen()) report.close();
  if (calm.matches) { p.jump(to); light = dayAt(to); frame(true); arrive(); return; }
  p.set(quick ? .24 : clamp(.4 + Math.abs(to - p.x) * .018, .4, .85), v ? .9 : 1); p.to = to; if (v) p.v = v; run();
}
const older = (n = 1) => travel(Math.round(p.to) + n), newer = (n = 1) => travel(Math.round(p.to) - n);
function keys(e) {
  const big = Math.max(5, Math.round(N / 12)), m = { ArrowUp: () => older(), ArrowLeft: () => older(), ArrowDown: () => newer(), ArrowRight: () => newer(), PageUp: () => older(big), PageDown: () => newer(big), Home: () => travel(N - 1), End: () => travel(0) }[e.key];
  if (m) { e.preventDefault(); e.stopPropagation(); m(); }
}
root.addEventListener('keydown', e => { if (!report.isOpen() && !e.target.closest('input')) keys(e); });
$('#older').onclick = () => older(); $('#newer').onclick = () => newer();

const bar = makeDock($('#dock'), { onKey: keys, onDrag(x, held) {
  if (!held) { travel(Math.round(p.to)); return; }
  if (report.isOpen()) report.close();
  const back = S.span - 1 - Math.round(x); // whole days before the newest
  let i = S.pos.findIndex(d => Math.floor(d + .001) >= back); if (i < 0) i = N - 1;
  if (calm.matches) return travel(i);
  p.set(.26); p.to = i; run();
} });

stage.addEventListener('pointerdown', e => {
  if (e.button || report.isOpen() && !wide()) return;
  drag = { y: e.clientY, x: e.clientX, p: p.x, on: false, id: e.pointerId, vel: new Velocity(), was: p.to, target: e.target }; drag.vel.add(e.clientY);
});
addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) {
    drag.vel.add(e.clientY); const dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.abs(dy) < 8) return; drag.on = true; drag.y += Math.sign(dy) * 8; stage.setPointerCapture(e.pointerId); if (report.isOpen()) report.close(); if (calm.matches) return; }
    if (calm.matches) return;
    let x = drag.p + (e.clientY - drag.y) / (g.fall * .82);
    if (x < 0) x = -rubber(-x, 1.1); if (x > N - 1) x = N - 1 + rubber(x - N + 1, 1.1);
    p.x = p.to = x; p.v = 0; run(); return;
  }
  if (e.pointerType === 'mouse' && wide() && !calm.matches && !root.hidden) { look[0].to = (e.clientX / g.W - .5) * -1; look[1].to = (e.clientY / g.H - .5) * -1; run(); }
});
function lift(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, v = d.vel.get() / (g.fall * .82); drag = null;
  if (!d.on) { p.to = d.was; run(); return; }
  if (calm.matches) return travel(Math.round(d.p) + (e.clientY > d.y ? 1 : -1));
  const to = clamp(Math.round(p.x + project(v, .9965)), 0, N - 1);
  travel(to === Math.round(d.p) && Math.abs(v) > 1.2 ? to + Math.sign(v) : to, { v });
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
stage.addEventListener('click', e => {
  const el = e.target.closest('.pane'); if (!el) return;
  if (el.i !== settled) return travel(el.i);
  const r = e.target.closest('[data-r]'); if (r) openReport(r.dataset.r, r);
});
// An older pane is inert, so a tap on it lands on the stage: find it by where it stands.
stage.addEventListener('pointerup', e => {
  if (drag?.on || e.target.closest?.('.pane.front')) return;
  const hit = pool.filter(el => el.i > settled && el.style.visibility !== 'hidden').map(el => [el, el.getBoundingClientRect()]).filter(([, b]) => e.clientX > b.left && e.clientX < b.right && e.clientY > b.top - 10 && e.clientY < b.bottom).sort((a, b) => a[0].i - b[0].i)[0];
  if (hit) setTimeout(() => travel(hit[0].i));
});
tiles.addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) openReport(r.dataset.r, r); });
root.addEventListener('wheel', e => {
  if (e.target.closest('#tiles, #report') || e.ctrlKey) return;
  e.preventDefault(); if (calm.matches) { if (!wheelIdle) { (e.deltaY > 0 ? older : newer)(); wheelIdle = setTimeout(() => { wheelIdle = 0; }, 220); } return; }
  const d = e.deltaMode ? e.deltaY * 34 : e.deltaY;
  if (wheelTo === null) wheelTo = p.to;
  wheelTo = clamp(wheelTo + d / 130, -.3, N - .7); if (report.isOpen()) report.close();
  p.set(.22); p.to = wheelTo; run();
  clearTimeout(wheelIdle); wheelIdle = setTimeout(() => { wheelTo = null; wheelIdle = 0; travel(p.to); }, 130);
}, { passive: false });

export function openReport(k, from) {
  const i = settled, d = S.developments[i];
  place(`#/s/${S.slug}/${d.id.slice(0, 8)}/${k}`, true);
  report.open({ S, d, k, from });
}
export const pushed = v => { push.to = v; if (calm.matches) { push.jump(v); frame(true); } else run(); };

// ---- opening and leaving the story
export async function show(entry, at) {
  const s = await load(entry.slug), span = entry.days.length, last = addDays(entry.from_day, span - 1);
  const perDay = new Map(); s.developments.forEach(d => { const k = dayStart(d.at); perDay.set(k, (perDay.get(k) || 0) + 1); });
  const seenDay = new Map();
  S = { ...s, days: entry.days, from: entry.from_day, last, span,
    pos: s.developments.map(d => { const k = dayStart(d.at), j = seenDay.get(k) || 0; seenDay.set(k, j + 1); return dayDiff(last, k) + (perDay.get(k) > 1 ? (j / perDay.get(k) - .5) * .82 : 0); }) };
  N = s.developments.length; meta = entry; settled = -1; big.dataset.day = '';
  const c = entry.counts;
  title.innerHTML = `<h1 class="${entry.label.length > 60 ? 'long' : ''}">${esc(entry.label)}</h1><p>${plural(c.reports, 'report')} from ${plural(c.outlets, 'outlet')} in ${plural(c.languages, 'language')}</p>`;
  followed();
  let i = 0;
  if (at?.startsWith('@')) { const t = dayStart(at.slice(1)); i = S.developments.findIndex(d => dayStart(d.at) <= t); if (i < 0) i = N - 1; }
  else if (at) { i = S.developments.findIndex(d => d.id.startsWith(at)); if (i < 0) i = 0; }
  p.jump(i); push.jump(0); seen = false; root.classList.remove('travelled'); $('#hint').textContent = N < 2 ? '' : wide() ? 'Scroll to go back in time' : 'Drag down to go back in time';
  root.classList.toggle('few', N < 2);
  bar.set({ days: entry.days, from: entry.from_day });
  open.jump(calm.matches ? 1 : 0); open.to = 1; light = dayAt(i);
  measure(); arrive();
}
export function moveTo(at) { const i = at ? S.developments.findIndex(d => d.id.startsWith(at)) : 0; if (i >= 0 && i !== settled) travel(i); }
export const unfold = () => { open.to = 1; run(); };
export function fold() { open.jump(.0); frame(true); }
export const front = () => pool.find(el => el.i === clamp(Math.round(p.x), 0, N - 1));
export const current = () => S?.slug;
function followed() { const on = following(S.slug), b = $('#follow'); b.setAttribute('aria-pressed', on); b.innerHTML = `${icon(on ? 'check' : 'plus')}<span>${on ? 'Following' : 'Follow'}</span>`; }
$('#follow').onclick = () => { const on = toggleFollow(S.slug); followed(); note(on ? `Following ${meta.label}` : `Stopped following ${meta.label}`, true); };
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(measure, 60); });
