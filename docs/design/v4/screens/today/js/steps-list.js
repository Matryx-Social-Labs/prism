/* Everything reported today: one long list of headlines. On a desktop the one under the hand lights the room and shows its photograph beside the list. */
import { $, $$, esc, SUBJECTS, LANGS, kind, count, node, say, lux, GLASS, wide, day } from './sys.js';
import { headline, headAttr, photo, latest, readOf, bind } from './data.js';
import { room } from './chrome.js';

const row = (x, d) => { const h = headline(x);
  return `<li data-id="${esc(x.id)}"><a href="#/r/${esc(x.id)}" data-s="${esc(x.s)}"><span class="o"><b>${x.o}</b><small>${x.o === 1 ? 'outlet' : 'outlets'}</small></span>
    <span class="what"><span class="h" ${headAttr(h)}>${esc(h.text)}</span>
    <span class="f"><span class="s">${SUBJECTS[x.s]}</span>${x.k ? kind(x.k) : ''}<span data-mark="${esc(x.id)}">${readOf(d.date).has(x.id) ? 'Read' : ''}</span><span>${esc(h.line)}</span>${x.st ? `<span class="pt">Part of ${esc(x.st[1])}</span>` : ''}</span></span></a></li>`; };
const beside = (x, d) => { const h = headline(x); return `<div class="face ${GLASS[lux(x.o)]}" data-s="${esc(x.s)}"><div class="shot">${photo(x.p, '', true)}</div><p class="own" ${headAttr(h)}>${esc(h.text)}</p><div class="tell2"><p class="big">${x.o}</p><p class="u">${x.o === 1 ? 'outlet' : 'outlets'}</p>
  <p>${count(x.r, 'report')} in ${x.l.map((l) => LANGS[l][1]).join(', ')}</p><p>${latest(x, d.date)}</p>${x.k ? `<p>${kind(x.k)}</p>` : ''}${x.st ? `<p>${count(x.st[2], 'development')} in this story</p>` : ''}</div></div>`; };

const FIRST = 20;                // a day has hundreds; the rest come when they are asked for
const pick = { s: '', l: '', all: false };   // the choice lasts while the reader is here
let stood = 0, put = null;       // how far down the window the pressed row was, and what puts it back there
/** Coming back to the list: rows that were never drawn had a guessed height when the scroll was kept, so the row itself says where to stop. */
export const land = () => { put?.(); put = null; };
export function everything(host, d, { room: home, from }) {
  const n = (k) => k.toLocaleString('en-IN'), items = d.items;
  host.innerHTML = `<div class="top"><h2 id="all-h" tabindex="-1">Everything reported today</h2>
    <p>${bind(`${count(d.multi, 'story', 'stories')} from two outlets or more on ${day.long(d.date)}${d.whole ? '' : ' so far'}. Another ${n(d.single)} came from one outlet each${items.length > d.multi ? `, and ${items.length - d.multi} of them are listed here` : ' and are not listed'}.`)}</p></div>
    <div class="chips" data-scroller role="group" aria-label="Subject"></div><div class="chips" data-scroller role="group" aria-label="Language"></div>
    <div class="sheet2"><div><ol role="list">${items.map((x) => row(x, d)).join('')}</ol><button class="pill every" type="button" data-every></button></div><aside class="beside glass" aria-hidden="true"></aside></div>`;
  const rows = $$('ol>li', host), [subs, langs] = $$('.chips', host), side = $('.beside', host), every = $('.every', host);
  const fits = (x, s, l) => (!s || x.s === s) && (!l || x.l.includes(l));
  const chip = (set, v, label, k, attr = '') => `<button class="pill" type="button" data-set="${set}" data-v="${v}" aria-pressed="${pick[set] === v}"${attr}${k ? '' : ' disabled'}>${label} <small>${n(k)}</small></button>`;
  const draw = () => {
    const tally = (f) => items.filter(f).length;
    subs.innerHTML = chip('s', '', 'All', tally((x) => fits(x, '', pick.l))) + Object.keys(SUBJECTS).map((s) => chip('s', s, SUBJECTS[s], tally((x) => fits(x, s, pick.l)), ` data-s="${s}"`)).join('');
    langs.innerHTML = chip('l', '', 'All languages', tally((x) => fits(x, pick.s, ''))) + Object.keys(LANGS).filter((l) => items.some((x) => x.l.includes(l))).map((l) => chip('l', l, `<span lang="${l}">${LANGS[l][0]}</span>${l === 'en' ? '' : `<span class="vh"> ${LANGS[l][1]}</span>`}`, tally((x) => fits(x, pick.s, l)))).join('');
    let k = 0; rows.forEach((li, i) => { const ok = fits(items[i], pick.s, pick.l); li.hidden = !ok || (!pick.all && k >= FIRST); k += ok; });
    every.hidden = pick.all || k <= FIRST;
    every.textContent = `Show all ${n(k)}${pick.s ? ` in ${SUBJECTS[pick.s]}` : ''}${pick.s && pick.l ? ',' : ''}${pick.l ? ` in ${LANGS[pick.l][1]}` : ''}`;
  };
  let shown = null;
  const show = (x) => {
    if (x === shown || !wide.matches) return; shown = x;
    const old = $$('.face', side); side.dataset.s = x.s; side.append(node(beside(x, d))); setTimeout(() => old.forEach((o) => o.remove()), 320);
    if (host.getBoundingClientRect().top < innerHeight / 2) { document.documentElement.removeAttribute('data-end'); room.set({ s: x.s, t: x.a, img: $('.face:last-child img', side) }); }
  };
  host.addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (!b) return;
    const { set, v } = b.dataset, xs = [subs.scrollLeft, langs.scrollLeft]; pick[set] = pick[set] === v ? '' : v; pick.all = false; draw(); [subs.scrollLeft, langs.scrollLeft] = xs;
    $(`[data-set=${set}][data-v="${v}"]`, host).focus({ preventScroll: true }); const f = items.find((x) => fits(x, pick.s, pick.l)); if (f) show(f); say(count(items.filter((x) => fits(x, pick.s, pick.l)).length, 'story', 'stories')); });
  every.addEventListener('click', () => { const next = rows.find((li, i) => li.hidden && fits(items[i], pick.s, pick.l)); pick.all = true; draw(); $('a', next).focus({ preventScroll: true }); say('All shown'); });
  const over = (e) => { const li = e.target.closest('li[data-id]'); if (li) show(d.by.get(li.dataset.id)); };
  host.addEventListener('pointerover', over); host.addEventListener('focusin', over);
  /* The row that opens a record carries its headline there. */
  host.addEventListener('click', (e) => { const li = e.target.closest('li[data-id]'), h = li && $('.h', li); if (h) { stood = li.getBoundingClientRect().top; document.documentElement.dataset.src = 'list'; h.classList.add('going'); } });
  if (from && !pick.all && items.filter((x) => fits(x, pick.s, pick.l)).findIndex((x) => x.id === from) >= FIRST) pick.all = true;
  draw(); show(d.by.get(from) ?? items[0]);
  const li = from && rows.find((x) => x.dataset.id === from);
  if (li) { host.classList.add('real'); $('.h', li).classList.add('going'); put = () => scrollBy({ top: li.getBoundingClientRect().top - stood, behavior: 'instant' }); }
  let below = false;
  new IntersectionObserver(([e]) => { const b = e.isIntersecting; if (b === below || !host.isConnected) return; below = b; if (!wide.matches) return; if (b) { const x = shown; shown = null; show(x); } else home(); }, { rootMargin: '0px 0px -50% 0px' }).observe(host);
}
