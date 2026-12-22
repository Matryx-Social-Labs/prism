import { hue, ms, dayStart, dayDiff, dayMonthLong, dayMonth, weekday, clock, air, addDays, year } from './time.js';
import { esc, dir, lang, plural, photo, icon, following } from './data.js';
import { drawSlab, depthAt, reach, UNDER } from './slab.js';
import { go } from './main.js';

const root = document.getElementById('list');
let data, query = '', only = false;
const wide = () => innerWidth >= 1024;
const dark = () => document.documentElement.dataset.theme === 'dark';

const said = r => `<li lang="${r[4]}" dir="${dir(r[4])}"><span class="o" lang="en" dir="ltr">${esc(r[0])}</span><span class="t">${esc(r[1])}</span></li>`;
function slab(s, lead) {
  const c = s.counts, n = s.days.length, h = hue(ms(s.last));
  return `<article class="slab${lead ? ' lead' : ''}" style="--h:${h};--h0:${hue(ms(s.first))}" data-slug="${esc(s.slug)}">
    <canvas class="days" aria-hidden="true"></canvas>
    <a class="face" href="#/s/${esc(s.slug)}">
      <span class="copy">
        <span class="when"><time datetime="${s.last}">${clock(s.last)}</time><span class="run">${n === 1 ? 'one day' : `${n} days`}</span>${following(s.slug) ? `<span class="fol">${icon('check')}Following</span>` : ''}</span>
        <strong class="hl">${esc(s.label)}</strong>
        ${lead && s.latest !== s.label ? `<span class="dek">${esc(s.latest)}</span>` : ''}
        <ul class="said">${s.recent.map(said).join('')}</ul>
        <span class="sum">${plural(c.reports, 'report')} from ${plural(c.outlets, 'outlet')} in ${plural(c.languages, 'language')}</span>
      </span>
      ${s.photos[0] ? `<span class="pic">${photo(...s.photos[0])}<span class="cr">${esc(s.photos[0][1])}</span></span>` : ''}
    </a>
    <span class="since">${n === 1 ? `one day, ${dayMonth(s.first)}` : `${n} days, since ${dayMonth(s.first)}`}</span>
    <output class="tip" hidden></output>
  </article>`;
}

function shown() {
  const q = query.trim().toLocaleLowerCase();
  return data.stories.filter(s => (!only || following(s.slug)) && (!q || [s.label, s.latest, ...s.recent.flatMap(r => [r[0], r[1]])].join('\n').toLocaleLowerCase().includes(q)));
}

export function render() {
  const list = shown(), days = new Map();
  for (const s of list) { const d = dayStart(s.last); days.set(d, [...(days.get(d) || []), s]); }
  const groups = [...days].sort((a, b) => b[0] - a[0]).map(([d, ss]) => [d, ss.toSorted((a, b) => b.counts.outlets - a.counts.outlets)]);
  const newest = data.stories[0].last;
  root.innerHTML = `<canvas class="sky" width="2" height="2" aria-hidden="true"></canvas>
    <header class="head"><h1>${only ? 'Following' : 'Stories'}</h1>
      <p class="new">${only || query ? plural(list.length, 'story', 'stories') : `Newest report ${dayMonthLong(newest)} ${year(newest)}, ${clock(newest)}`}</p></header>
    ${groups.map(([d, ss], i) => `<section class="day" data-day="${d}" style="--h:${hue(d + 432e5)}"><h2><b>${dayMonthLong(d)}</b> <span>${weekday(d)}</span></h2>
      <div class="slabs">${ss.map((s, j) => slab(s, i + j === 0 && !query)).join('')}</div></section>`).join('')}
    ${list.length ? '' : `<div class="none"><p>${only && !query ? 'You follow no stories yet' : `No story here mentions “${esc(query)}”`}</p>
      <button class="btn" data-act="${only && !query ? 'all' : 'clear'}">${only && !query ? 'See all stories' : 'Clear the search'}</button></div>`}`;
  root.querySelectorAll('img').forEach(i => i.addEventListener('error', () => i.closest('.pic')?.remove(), { once: true }));
  paint();
}

const bySlug = slug => data.stories.find(s => s.slug === slug);
function slabOf(el, lift = -1) {
  const s = bySlug(el.dataset.slug), side = wide();
  drawSlab(el.querySelector('.days'), { days: s.days, from: s.from_day }, { dir: side ? 'left' : 'up', dark: dark(), lift });
}
export function paint() {
  if (!data || root.hidden) return;
  root.querySelectorAll('.slab').forEach(el => {
    const s = bySlug(el.dataset.slug), cv = el.querySelector('.days'), side = wide();
    el.style.setProperty('--reach', Math.ceil(reach(s.days.length, side ? 'left' : 'up', side ? cv.clientWidth : cv.clientHeight)) + 'px');
    slabOf(el);
  });
  // The ground is the calendar: behind each story, the colour of the day it last moved.
  const sky = root.querySelector('.sky'), H = root.scrollHeight, c = sky.getContext('2d');
  sky.height = 512; const g = c.createLinearGradient(0, 0, 0, 512), secs = [...root.querySelectorAll('.day')];
  const top = secs[0] ? +secs[0].dataset.day : ms(data.stories[0].last);
  g.addColorStop(0, air(hue(top + 9 * 864e5), dark()));
  secs.forEach(s => { const y = s.offsetTop / H, e = (s.offsetTop + s.offsetHeight) / H, a = air(hue(+s.dataset.day), dark()); g.addColorStop(Math.min(1, y + (e - y) * .3), a); g.addColorStop(Math.min(1, y + (e - y) * .8), a); });
  c.fillStyle = g; c.fillRect(0, 0, 2, 512);
}

// On a desktop each sheet answers the pointer: it lifts, names its day, and opens the story there.
function dayUnder(e) {
  const cv = e.target.closest('.days'); if (!cv || !wide()) return null;
  const el = cv.closest('.slab'), s = bySlug(el.dataset.slug), b = cv.getBoundingClientRect(), px = b.right - UNDER - e.clientX, k = depthAt(s.days.length, 'left', b.width, px);
  if (px < 0 || px > reach(s.days.length, 'left', b.width)) return { el, s, k: -1 };
  return { el, s, k, x: e.clientX - b.left, day: addDays(s.from_day, s.days.length - 1 - k) };
}
let lifted;
function drop() { if (lifted) { slabOf(lifted); lifted.querySelector('.tip').hidden = true; lifted = null; } }
root.addEventListener('pointermove', e => {
  const u = dayUnder(e);
  if (!u || u.k < 0) return drop();
  if (lifted && lifted !== u.el) drop();
  lifted = u.el; slabOf(u.el, u.k);
  const [d, r] = u.s.days[u.s.days.length - 1 - u.k], tip = u.el.querySelector('.tip');
  tip.hidden = false; tip.style.setProperty('--x', u.x + 'px'); tip.style.setProperty('--h', hue(u.day));
  tip.textContent = `${dayMonth(u.day)}: ${d ? plural(r, 'report') : 'no reports'}`;
});
root.addEventListener('pointerleave', drop);
root.addEventListener('click', e => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) return go(act === 'all' ? '#/' : null, { clear: true });
  const u = dayUnder(e);
  if (u) return go(`#/s/${u.s.slug}${u.k >= 0 ? `/@${new Date(u.day + 198e5).toISOString().slice(0, 10)}` : ''}`, { from: u.el });
  const a = e.target.closest('a.face');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.getAttribute('href'), { from: a.closest('.slab') }); }
});

export function setData(d) { data = d; }
export function filter(f) { if (f.only !== undefined) only = f.only; if (f.query !== undefined) query = f.query; render(); }
export const face = slug => root.querySelector(`.slab[data-slug="${CSS.escape(slug)}"] .face`);
export { bySlug, dayDiff };
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(paint, 120); });
