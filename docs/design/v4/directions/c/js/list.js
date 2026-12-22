import { tint, wear, ms, dayStart, dayDiff, dayMonthLong, dayMonth, weekday, clock, air, addDays, year } from './time.js';
import { esc, dir, lang, plural, photo, alive, icon, following } from './data.js';
import { drawSlab, depthAt, reach, UNDER } from './slab.js';
import { go } from './main.js';

const root = document.getElementById('list');
let data, query = '', only = false, again = 0;
const wide = () => innerWidth >= 1024;
const dark = () => document.documentElement.dataset.theme === 'dark';

const said = r => `<li lang="${r[4]}" dir="${dir(r[4])}"><span class="o" lang="en" dir="ltr">${esc(r[0])}</span><span class="t">${esc(r[1])}</span></li>`;
function slab(s, lead) {
  const c = s.counts, n = s.days.length, dot = `<i class="dot" aria-hidden="true"></i>`, since = n === 1 ? `One day, <span class="date0">${dot}${dayMonth(s.first)}</span>` : `${n} days, since <span class="date0">${dot}${dayMonth(s.first)}</span>`, pic = alive(s.photos[0]?.[0]) && s.photos[0];
  return `<article class="slab${lead ? ' lead' : ''}" style="${tint(s.first)}" data-slug="${esc(s.slug)}">
    <canvas class="days" aria-hidden="true"></canvas>
    <a class="face" href="#/s/${esc(s.slug)}">
      ${pic && lead ? `<span class="shot">${photo(...pic)}<span class="cr">${esc(pic[1])}</span></span>` : ''}
      <span class="copy${lead ? ' plate' : ''}">
        <span class="when"><span><b>${plural(c.reports, 'report')}</b> from ${plural(c.outlets, 'outlet')}${c.languages > 1 ? ` in ${c.languages} languages` : ''}</span>${following(s.slug) ? `<span class="fol">${icon('check')}Following</span>` : ''}</span>
        <strong class="hl">${esc(s.label)}</strong>
        ${lead && s.latest !== s.label ? `<span class="dek">${esc(s.latest)}</span>` : ''}
        <ul class="said">${s.recent.map(said).join('')}</ul>
        <span class="sum"><time datetime="${s.last}">Last report ${clock(s.last)}</time><span class="run">${since}</span></span>
      </span>
      ${pic && !lead ? `<span class="pic">${photo(...pic)}<span class="cr">${esc(pic[1])}</span></span>` : ''}
    </a>
    <span class="since">${since}</span>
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
  const none = !list.length, idle = only && !query, top = groups[0]?.[0], most = data.stories.toSorted((a, b) => b.counts.outlets - a.counts.outlets).slice(0, 3);
  const title = query ? `“${esc(query)}”` : only ? 'Following' : dayMonthLong(top);
  root.innerHTML = `<canvas class="sky" width="2" height="2" aria-hidden="true"></canvas>
    <header class="head"><h1>${only || query ? '' : '<span class="sr">Stories, </span>'}${title}</h1>
      ${none ? '' : `<p class="new">${only || query ? plural(list.length, 'story', 'stories') : `${weekday(top)}, ${plural(groups[0][1].length, 'story', 'stories')}, last report at ${clock(data.stories[0].last)}`}</p>`}</header>
    ${groups.map(([d, ss], i) => `<section class="day" data-day="${d}" style="${tint(d)}">${i || only || query ? `<h2><b>${dayMonthLong(d)}</b> <span>${weekday(d)}</span></h2>` : ''}
      <div class="slabs">${ss.map((s, j) => slab(s, i + j === 0 && !query)).join('')}</div></section>`).join('')}
    ${!none ? '' : `<div class="none"><p>${idle ? 'You follow no stories yet. Press Follow inside a story and it stays here.' : 'No story here mentions that'}</p>
      <button class="btn" data-act="${idle ? 'all' : 'clear'}">${idle ? 'See all stories' : 'Clear the search'}</button></div>
      ${idle ? `<section class="day" data-day="${dayStart(data.stories[0].last)}" style="${tint(data.stories[0].last)}"><h2><b>Covered by the most outlets</b></h2><div class="slabs">${most.map(s => slab(s)).join('')}</div></section>` : ''}`}`;
  root.querySelectorAll('img').forEach(i => i.addEventListener('error', () => { // the card has its own form without a photograph; it is shorter, so its days are drawn again
    i.closest('.pic, .shot').remove(); cancelAnimationFrame(again); again = requestAnimationFrame(paint);
  }));
  paint();
}

const bySlug = slug => data.stories.find(s => s.slug === slug);
function slabOf(el, lift = -1) {
  const s = bySlug(el.dataset.slug), side = wide();
  drawSlab(el.querySelector('.days'), { days: s.days, from: s.from_day, born: s.first }, { dir: side ? 'left' : 'up', dark: dark(), lift });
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
  const secs = [...root.querySelectorAll('.day')]; sky.height = 512;
  for (const side of [0, 1]) { // the date's colour on the left, its second light on the right
    const q = c.createLinearGradient(0, 0, 0, 512);
    if (!secs.length) q.addColorStop(0, air(data.stories[0].last, dark(), side));
    secs.forEach(s => { const y = s.offsetTop / H, e = (s.offsetTop + s.offsetHeight) / H, a = air(+s.dataset.day, dark(), side); q.addColorStop(Math.min(1, y + (e - y) * .25), a); q.addColorStop(Math.min(1, y + (e - y) * .9), a); });
    c.fillStyle = q; c.fillRect(side, 0, 1, 512);
  }
  if (secs[0]) wear(document.documentElement, +secs[0].dataset.day);
}

// On a desktop each sheet answers the pointer: it lifts, names its day, and opens the story there.
function dayUnder(e) {
  const cv = e.target.closest('.days'); if (!cv || !wide()) return null;
  const el = cv.closest('.slab'), s = bySlug(el.dataset.slug), b = cv.getBoundingClientRect(), px = b.right - UNDER - e.clientX, k = depthAt(s.days.length, 'left', b.width, px);
  if (px < 0 || px > reach(s.days.length, 'left', b.width)) return { el, s, k: -1 };
  return { el, s, k, x: e.clientX - b.left, day: addDays(s.from_day, s.days.length - 1 - k) };
}
let lifted, named; // named: the day the label shows, which is the day a click opens, even while the block is still unfolding
function drop() { if (lifted) { slabOf(lifted); lifted.querySelector('.tip').hidden = true; lifted = named = null; } }
root.addEventListener('pointermove', e => {
  const u = dayUnder(e);
  if (!u || u.k < 0) return drop();
  if (lifted && lifted !== u.el) drop();
  lifted = u.el; named = u; slabOf(u.el, u.k);
  const [d, r] = u.s.days[u.s.days.length - 1 - u.k], tip = u.el.querySelector('.tip');
  tip.hidden = false; tip.style.setProperty('--x', u.x + 'px'); wear(tip, u.day);
  tip.textContent = `${dayMonth(u.day)}: ${d ? plural(r, 'report') : 'no reports'}`;
});
root.addEventListener('pointerleave', drop);
root.addEventListener('click', e => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) return go(act === 'all' ? '#/' : null, { clear: true });
  const under = dayUnder(e), u = under && named?.el === under.el ? named : under;
  if (u) return go(`#/s/${u.s.slug}${u.k >= 0 ? `/@${new Date(u.day + 198e5).toISOString().slice(0, 10)}` : ''}`, { from: u.el });
  const a = e.target.closest('a.face');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.getAttribute('href'), { from: a.closest('.slab') }); }
});

export function setData(d) { data = d; }
export function filter(f) { if (f.only !== undefined) only = f.only; if (f.query !== undefined) query = f.query; render(); }
export const face = slug => root.querySelector(`.slab[data-slug="${CSS.escape(slug)}"] .face`);
export { bySlug, dayDiff };
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(paint, 120); });
