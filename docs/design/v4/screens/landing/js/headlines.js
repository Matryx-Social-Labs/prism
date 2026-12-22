// The report under the hand, between the two headlines.
import { $, $$, date, glass, lightAt, minuteOf, reports, scrub, time, web, week } from './base.js';

const cols = $('.cols'), loupe = $('.loupe'), sheets = $$('i[data-n]', cols).sort((a, b) => a.dataset.n - b.dataset.n);
let n = cols.getAttribute('aria-valuenow') - 1;
async function go(to) {
  if (to === n) return;
  sheets[n].classList.remove('on'); n = to; sheets[n].classList.add('on');
  const r = (await reports())[n]; if (to !== n) return;   // the hand has moved on
  const own = $('.own', loupe), when = $('.when', loupe);
  loupe.href = web(r.url); own.lang = r.lang; own.textContent = r.own; $('.who', loupe).textContent = r.name;
  when.innerHTML = `${week(r.t)} <i>${date(r.t)}, ${time(r.t)}</i>`;
  lightAt(minuteOf(r.t));
  loupe.classList.remove('lit', 'half', 'unlit'); loupe.classList.add(glass(r.wide));
  cols.setAttribute('aria-valuenow', n + 1); cols.setAttribute('aria-valuetext', `${r.name}, ${week(r.t)} ${date(r.t)}, ${time(r.t)}: ${r.own}`);
}
/* The nearest day under the finger, then the nearest sheet in it. */
const near = (els, v, mid) => els.reduce((a, b) => (Math.abs(mid(b) - v) < Math.abs(mid(a) - v) ? b : a));
const x = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }, y = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
scrub(cols, { at: (e) => +near($$('i', near($$('.col', cols), e.clientX, x)), e.clientY, y).dataset.n, go: (v) => go(v).catch(() => {}), now: () => n, min: 0, max: sheets.length - 1 });
cols.dataset.hover = '';
const warm = () => reports().catch(() => {});
cols.addEventListener('pointerenter', warm, { once: true }); cols.addEventListener('focus', warm, { once: true });
