// A day under the hand, and what is left of the story when only one day is shown.
import { $, $$, count, date, dayOf, reports, say, scrub, time, web, week } from './base.js';

const hero = $('.hero'), axis = $('.axis'), days = $$('i', axis), loupe = $('.loupe'), sub = $('.sub'), seg = $('.seg'), first = dayOf(+axis.dataset.from), only = +axis.dataset.only;
let n = axis.getAttribute('aria-valuenow') - 1;
const none = 'No report that day';
async function go(to) {
  if (to === n) return;
  if (hero.classList.contains('one')) show('whole');
  days[n].classList.remove('on'); n = to; days[n].classList.add('on');
  const all = await reports(); if (to !== n) return;
  const mine = all.filter((r) => dayOf(r.t) - first === n), noon = (first + n) * 864e5 + 432e5 - 198e5;
  const lead = [...mine].sort((a, b) => b.wide - a.wide || (b.lang === 'en') - (a.lang === 'en') || a.t - b.t)[0], own = $('.own', loupe);
  const [d, m] = date(noon).split(' ');
  $('.date', loupe).innerHTML = `<b>${d}</b> ${m}`;
  $('.who', loupe).innerHTML = ''; own.lang = lead ? lead.lang : 'en'; own.textContent = lead ? lead.own : none;
  if (lead) { const b = document.createElement('b'); b.textContent = lead.name; $('.who', loupe).append(b, ` ${time(lead.t)}`); loupe.href = web(lead.url); } else { $('.who', loupe).textContent = week(noon); loupe.removeAttribute('href'); }
  $('.n', loupe).textContent = lead ? `${count(mine.length, 'report')} that day` : '';
  axis.setAttribute('aria-valuenow', n + 1); axis.setAttribute('aria-valuetext', `${week(noon)} ${date(noon)}, ${lead ? `${count(mine.length, 'report')}. ${lead.own}` : 'no report'}`);
}
const across = matchMedia('(min-width:1000px)');
scrub(axis, {
  at: (e) => { const r = axis.getBoundingClientRect(), p = across.matches ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height; return Math.max(0, Math.min(days.length - 1, Math.floor(p * days.length))); },
  go: (v) => go(v).catch(() => {}), now: () => n, min: 0, max: days.length - 1, page: 7,
});
axis.dataset.hover = '';

const buttons = $$('button', seg), thumb = $('i', seg);
const slide = () => { const b = buttons.find((x) => x.getAttribute('aria-pressed') === 'true'); thumb.style.cssText = `width:${b.offsetWidth - 8}px;transform:translateX(${b.offsetLeft + 4}px)`; };
function show(v) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === v))); slide();
  hero.classList.toggle('one', v === 'day'); sub.textContent = sub.dataset[v];
}
buttons.forEach((b) => b.addEventListener('click', async () => { if (b.dataset.show === 'day') await go(only).catch(() => {}); show(b.dataset.show); say(sub.textContent); }));
slide(); requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.add('set'))); addEventListener('resize', slide); document.fonts?.ready.then(slide);
