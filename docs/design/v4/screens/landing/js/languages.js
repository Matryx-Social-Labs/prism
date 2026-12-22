// The clock over one Monday, and the same story one language at a time.
import { $, $$, count, esc, lightAt, minuteOf, reports, say, scrub, time, web } from './base.js';

const hero = $('.hero'), hours = $('.hours'), panes = $$('.wall li'), picks = $$('.picks .pill'), DAY = 1440;
const clock = $('.clock b'), half = $('.clock .ap'), so = $('.so'), midnight = Math.floor((+hours.dataset.day + 198e5) / 864e5) * 864e5 - 198e5;
let now = +hours.getAttribute('aria-valuenow'), at = null;
const counts = $$('i', hours).map((i) => +i.dataset.n);
reports().then((r) => { at = r.map((x) => x.t).filter((t) => t >= midnight && t < midnight + 864e5).map(minuteOf); }).catch(() => {});

function tell(m) {
  const [t, ap] = time(midnight + m * 6e4).split(/\s/);
  clock.textContent = t; half.textContent = ap;
  const heard = panes.filter((p) => +p.dataset.m <= m);
  const n = at ? at.filter((x) => x <= m).length : counts.slice(0, Math.floor(m / 30) + 1).reduce((a, b) => a + b, 0);
  so.innerHTML = `<b>${heard.length}</b> language${heard.length === 1 ? '' : 's'} <b class="r">${n}</b> report${n === 1 ? '' : 's'}`;
  const latest = heard.at(-1) || panes[0];
  panes.forEach((p) => { const d = +p.dataset.m > m; p.classList.toggle('dark', d); p.inert = d; p.classList.toggle('now', p === latest); });
  picks.forEach((b) => { b.classList.toggle('dark', +b.dataset.m > m); b.setAttribute('aria-pressed', String(b.dataset.lang === latest.dataset.lang)); });
  return heard.length;
}
function go(m) {
  hero.classList.add('scrubbed'); document.body.classList.add('scrubbed'); now = m;
  hours.style.setProperty('--f', m / DAY);
  lightAt(m);
  const n = tell(m);
  hours.setAttribute('aria-valuenow', m); hours.setAttribute('aria-valuetext', `${time(midnight + m * 6e4)}, ${count(n, 'language')}`);
}
scrub(hours, { at: (e) => { const r = hours.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (DAY - 1)); }, go, now: () => now, min: 0, max: DAY - 1, step: 15, page: 60 });
picks.forEach((b) => b.addEventListener('click', () => { go(+b.dataset.m); say($('.own', panes.find((p) => p.dataset.lang === b.dataset.lang)).textContent); }));

/* The opening is CSS; the digits read the hand's own position, so the two cannot disagree. */
const run = hours.getAnimations?.().find((a) => a.animationName === 'run');
if (run) {
  const tick = () => { if (hero.classList.contains('scrubbed')) return; const done = run.playState === 'finished'; tell(done ? now : Math.round(getComputedStyle(hours).getPropertyValue('--f') * DAY)); if (!done) requestAnimationFrame(tick); };
  tick(); run.finished.then(() => { if (!hero.classList.contains('scrubbed')) tell(now); }).catch(() => {});
}

const lines = $('.lines'), rows = $$('.row .pill'), arrow = $('.lines svg').outerHTML;
rows.forEach((b) => b.addEventListener('click', async () => {
  rows.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  let all; try { all = await reports(); } catch { return; }
  if (b.getAttribute('aria-pressed') !== 'true') return;
  const mine = all.filter((r) => r.lang === b.dataset.lang), shown = mine.slice(0, 6);
  lines.innerHTML = shown.map((r) => `<li><a href="${esc(web(r.url))}" target="_blank" rel="noopener"><time>${time(r.t)}</time><span class="who">${esc(r.name)}</span><span class="own" lang="${r.lang}">${esc(r.own)}</span>${arrow}</a></li>`).join('');
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) lines.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'ease' });
  say(`${count(shown.length, 'report')} of ${mine.length} shown`);
}));
