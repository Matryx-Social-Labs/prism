import { $, $$, esc, tongue, web, n, count, at, dayShort, daysBefore, lux, GLASS, SUBJECTS, wide, LOGO } from './util.js';
import { DAYS, db, state, visible, headline, loadStory } from './data.js';
import { said, chips, chipCounts, finder, sorter, lens, title, today, last, empty, groups, soft, TOOLS } from './list.js';
import { flip } from './motion.js';
import { REST } from './ambience.js';

/* The desktop's front page. On a phone the list is the front page, and this stays empty. */
const front = $('#front'), roomy = matchMedia('(min-width:1240px)');
let act = {};

/* ---- how large each pane is: [columns of 12, rows, columns, rows ...] in order ----
   Ranked by outlets, no pane is larger than the one before it, and every row is full. `lit` is how many of the n are reported by ten outlets or more;
   the rest are slim rows at the end. A lead is 8 rows high, a wide pane 4, a third of the page 5, a quarter 6, a slim one 2. */
const LEAD = 8, WIDE = 4, THIRD = 5, QUARTER = 6, SLIM = 2;
const times = (k, w, h) => Array.from({ length: k }, () => [w, h]);
/* Slim rows for n stories: two to a row first, so the rest go three to a row. */
export function slims(n, per = 4) {
  if (n === 1) return [[6, SLIM]];
  if (per === 3) return n % 2 ? [...times(n - 3, 6, SLIM), ...times(3, 4, SLIM)] : times(n, 6, SLIM);
  const two = { 0: 0, 1: Math.min(n, 4), 2: 2 }[n % 3]; return [...times(two, 6, SLIM), ...times(n - two, 4, SLIM)];
}
export function plan(n, lit, per = 4) {
  const least = lit < 3 ? Math.min(n, 3) : lit, big = n - least === 1 ? n : least;   // one slim row alone would be the widest thing on the page
  const two = [[7, LEAD], [5, LEAD]], halves = times(2, 6, WIDE), three = per === 4 ? [[7, LEAD], ...times(2, 5, WIDE)] : [[6, LEAD], ...times(2, 6, WIDE)], m = big - 3, thirds = (3 * m) % 4;
  const few = { 0: [], 1: [[12, LEAD]], 2: two, ...(per === 4 && { 4: [...two, ...halves], 5: [...two, ...times(3, 4, THIRD)], 8: [...two, ...halves, ...times(4, 3, QUARTER)] }) }[big];
  const many = per === 4 ? () => [...three, ...times(thirds * 3, 4, THIRD), ...times(m - thirds * 3, 3, QUARTER)]
    : () => [() => [...three, ...times(m, 4, THIRD)], () => [...two, ...halves, ...times(m - 1, 4, THIRD)], () => [...two, ...times(m + 1, 4, THIRD)]][m % 3]();
  return [...(few || many()), ...(n > big ? slims(n - big, per) : [])];
}
/* Latest first, place is time and not rank, so size says less: panes stand in rows in their order, and the widely reported take what room is left. */
export function inOrder(luxes) {
  const rows = luxes.reduce((all, l) => { const w = l === 3 ? 4 : 3, row = all.at(-1); return row && row.reduce((a, b) => a + b, w) <= 12 ? [...all.slice(0, -1), [...row, w]] : [...all, [w]]; }, []);
  return rows.flatMap((r) => {
    const most = Math.max(...r), takers = r.filter((w) => w === most).length, left = 12 - r.reduce((a, b) => a + b, 0); let k = 0;
    const out = r.map((w) => (w === most ? w + Math.floor(left / takers) + (k++ < left % takers ? 1 : 0) : w));
    return out.map((w) => [w, out.includes(3) ? QUARTER : out.includes(4) ? THIRD : WIDE]);
  });
}

/* ---- one pane ---- */
const lost = new Set();   // stories whose photograph did not load
/* Who took the photograph a story shows, and from which day it is when the story has moved on since. */
const STALE = 2 * 864e5;
export const credit = ({ photo: [, by, , , t], new: [, , now] }) => `Photo: ${esc(by)}${Date.parse(now) - Date.parse(t) > STALE ? `, ${dayShort(t)}` : ''}`;
/* The story's last fourteen days in its own ink: a column a day. Each story is on its own scale, so the tallest column's count and day are printed.
   The scale never closes in on fewer than ten reports, or a story with one report a day would stand as tall as one with a hundred. */
const LEAST = 10;
function columns(s, ends) {
  const per = Array.from({ length: DAYS }, (_, i) => s.by[daysBefore(today(), DAYS - 1 - i)] || 0), sum = per.reduce((a, b) => a + b, 0), top = Math.max(...per), newest = per.findLastIndex((k) => k);
  if (!sum) return '';
  const day = (i) => dayShort(`${daysBefore(today(), DAYS - 1 - i)}T12:00:00+05:30`), most = `${count(top, 'report')} on ${day(per.lastIndexOf(top))}`, end = (i) => (ends ? `<time>${day(i)}</time>` : '');
  return `<span class="cols" role="img" aria-label="${count(sum, 'report')} in the last ${DAYS} days, the most in one day: ${most}"><span>${per.map((k, i) => `<i${i === newest ? ' class="now"' : ''} style="--v:${(k / Math.max(LEAST, top)).toFixed(3) * 1}"></i>`).join('')}</span><small aria-hidden="true">${end(0)}<span>${most}</span>${end(DAYS - 1)}</small></span>`;
}
/* Every pane has its story's photograph under the glass. On a large one the glass lies over the picture's edge, not over what it is of: the picture melts, under
   the glass, into its own colours (`--soft`, eight pixels across, in the data), and the glass has the same colours behind it. Nothing is blurred by the browser. */
function tile(s, i, [w, h]) {
  const g = GLASS[lux(s.outlets)], hd = headline(s), shape = { [LEAD]: 'lead', [WIDE]: 'wide', [SLIM]: 'slim' }[h] || 'std', slim = shape === 'slim';
  const pic = s.photo && !lost.has(s.slug), over = pic && !slim, top = over && shape !== 'wide', subject = SUBJECTS[s.subject];
  const img = pic ? `<img src="${web(s.photo[0])}" style="object-position:${esc(s.photo[3])}" alt="" referrerpolicy="no-referrer" decoding="async"${i > 6 ? ' loading="lazy"' : ''}>` : '';
  return `<a class="tile touch glass ${shape}${over ? ' over' : ` ${g}`}${pic ? '' : ' bare'}${shape === 'lead' && w < 7 ? ' tall' : ''}${hd.text.length > 46 ? ' long' : ''}" data-k="${s.slug}" data-s="${s.subject}" href="#/s/${s.slug}" style="--i:${i};--w:${w};--rows:${h}${over ? `;--soft:url(${esc(s.photo[5])});--at:${esc(s.photo[3])}` : ''}">
    ${over ? `<span class="pic"><i></i>${img}</span>` : ''}${top ? `<span class="subject pill ${g}">${subject}</span>` : ''}${over ? `<span class="by glass">${credit(s)}</span>${soft(s)}` : ''}
    <div class="slab${over ? ` glass ${g}` : ''}">${top || slim ? '' : `<p class="subject">${subject}</p>`}<h2 ${tongue(hd.lang, hd.text)}>${esc(hd.text)}</h2>${said(hd)}
      <div class="news">${last(s)}${s.new[1] === hd.text ? '' : `<p class="late">${esc(s.new[1])}</p>`}</div>
      <div class="foot"><p class="fig">${slim ? `<span class="subject">${subject}</span>${n(s.outlets, 'outlet')}` : `<b>${s.outlets.toLocaleString('en-IN')}</b><span>${s.outlets === 1 ? 'outlet' : 'outlets'}</span>`}<span>${count(s.languages, 'language')}</span></p>${slim ? '' : columns(s, shape === 'lead')}</div></div>${over ? '' : img}</a>`;
}
function panes(all, quiet) {
  const per = roomy.matches ? 4 : 3, few = all.findIndex((s) => s.outlets < 10);
  const sizes = quiet ? slims(all.length, per) : state.sort === 'wide' ? plan(all.length, few < 0 ? all.length : few, per) : inOrder(all.map((s) => lux(s.outlets)));
  return `<div class="mosaic">${all.map((s, i) => tile(s, i, sizes[i])).join('')}</div>`;
}
const mosaic = () => { const all = groups(); return all.length ? `<div class="lights" aria-hidden="true"></div>${all.map((g) => (g.head ? `<h2 class="rest">${g.head}</h2>` : '') + panes(g.all, g.quiet)).join('')}` : empty(); };
const says = () => { const k = visible().length; return k ? count(k, 'story', 'stories') : ''; };

/* ---- the page ---- */
/* While the stories load their places are already there, and if they do not load it is said in the same place. */
const BAR = `<header class="bar glass chrome">${LOGO}`;
export function waiting() {
  if (!wide.matches) return;
  const per = roomy.matches ? 4 : 3;
  front.innerHTML = `${BAR}</header><div class="head"><h1>Loading</h1></div><div class="chips" aria-hidden="true">${[93, 110, 157, 196, 159, 107].map((w, i) => `<i class="pill glass unlit ghost" style="--i:${i};width:${w}px"></i>`).join('')}</div>
    <div class="all" aria-hidden="true"><div class="mosaic">${plan(18, 18, per).slice(0, 2 * per + 2).map(([w, h], i) => `<i class="tile glass unlit ghost" style="--i:${i};--w:${w};--rows:${h}"></i>`).join('')}</div></div>`;
}
export function failed(html) {
  $('h1', front).textContent = 'Stories'; $('.chips', front).remove(); const all = $('.all', front); all.removeAttribute('aria-hidden'); all.innerHTML = html; $('button', all).focus();
}
export function renderFront(handlers) {
  if (handlers) act = handlers;
  if (!wide.matches) { front.replaceChildren(); return; }
  front.innerHTML = `<div class="edge"></div>
    ${BAR}${finder()}${TOOLS}</header>
    <div class="head"><h1>${title()}</h1><p class="says">${says()}</p>${sorter()}</div>
    ${chips()}
    <div class="all">${mosaic()}</div>
    <p class="end">The newest report here is from ${at(db.at)}. All times are India time.</p>`;
  chipCounts(front); lens($('.sort', front));
  placed.disconnect(); placed.observe($('.all', front));
}
/* Each pane throws its subject's light on the ground round it. The lights lie under all the panes, one behind each, and move only when the panes do. */
function lights() {
  const box = $('.lights', front); if (!box) return;
  box.innerHTML = $$('.tile[data-k]', front).map((t) => `<i data-s="${t.dataset.s}" style="left:${t.offsetLeft - box.offsetLeft}px;top:${t.offsetTop - box.offsetTop}px;width:${t.offsetWidth}px;height:${t.offsetHeight}px"></i>`).join('');
}
const placed = new ResizeObserver(lights);
/* Only the panes change, so what the reader is holding, the search field or a chip, keeps its place and its focus. */
export function refreshFront() {
  if (!wide.matches || !front.firstChild) return;
  flip(front, '.tile', () => { $('.all', front).innerHTML = mosaic(); });
  $('.says', front).textContent = says(); $('h1', front).textContent = title();
  chipCounts(front); lights(); frontLight();
}
export const tileFor = (slug) => $(`.tile[data-k="${CSS.escape(slug)}"]`, front);

/* The room takes the colour and the hour of the story at the reading line. */
let rest = 0;
export function frontLight(e) {
  if (!wide.matches || front.inert) return;
  front.classList.toggle('past', front.scrollTop > 8);
  clearTimeout(rest);
  rest = setTimeout(() => {   // a new subject restyles the whole page, so it waits until the page has come to rest
    const line = innerHeight * 0.45;
    const t = $$('.tile', front).find((e) => e.getBoundingClientRect().bottom > line); if (!t || front.inert) return;
    act.light(t.dataset.s, db.bySlug.get(t.dataset.k).at);
  }, e?.type === 'scroll' ? REST : 0);
}
/* A photograph that does not load leaves a pane of coloured glass, drawn as one from the start. */
front.addEventListener('error', ({ target }) => {
  const t = target.closest?.('.tile'); if (!t) return;
  const held = t === document.activeElement, { k } = t.dataset, css = (p) => +t.style.getPropertyValue(p); lost.add(k);
  t.outerHTML = tile(db.bySlug.get(k), css('--i'), [css('--w'), css('--rows')]);
  if (held) tileFor(k).focus({ preventScroll: true });
}, true);
front.addEventListener('scroll', frontLight, { passive: true });
['pointerover', 'pointerdown', 'focusin'].forEach((e) => front.addEventListener(e, ({ target }) => { const t = target.closest?.('.tile'); if (t) loadStory(t.dataset.k).catch(() => { /* the story says so itself when it is opened */ }); }, { passive: true }));
roomy.addEventListener('change', refreshFront);
