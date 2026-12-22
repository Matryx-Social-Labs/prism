/* Under the sheet: everything reported that day, as an index. Type only, grouped by subject; each group opens in place. */
import { $, $$, esc, SUBJECTS, LANGS, wide } from './sys.js';
import { headline, readOf, markRead } from './data.js';
import { icons } from './chrome.js';
import { own, allOf, readMark, kindOf, fade, slide, tops, carry } from './whole-kit.js';

const kept = new Map();                                    // date -> { lang, open } so the way back finds the index as it was left
const FEW = () => (wide.matches ? 6 : 8);
const nf = (n) => n.toLocaleString('en-IN');

export function everything(host, d) {
  if (!kept.has(d.date)) kept.set(d.date, { lang: '', open: new Set(), unfold: new Set() });
  const my = kept.get(d.date), seen = readOf(d.date), langs = new Map(), lone = d.items.filter((i) => i.o === 1).length;
  d.items.forEach((i) => i.l.forEach((l) => langs.set(l, (langs.get(l) ?? 0) + 1)));
  const order = [...langs].sort((a, b) => b[1] - a[1]);
  const pick = (v, l, n, attr = '') => `<button class="pill touch" type="button" data-l="${esc(v)}" aria-pressed="${my.lang === v}"><span${attr}>${l}</span><small>${nf(n)}</small></button>`;

  host.innerHTML = `<header><h2 id="all-h" tabindex="-1">${allOf(d.date)}</h2>
    <p>${nf(d.items.length)} stories${d.whole ? '' : ' so far'}. The number beside each counts its outlets, with any that reported after midnight. ${lone ? `${nf(lone)} of the ${nf(d.single)} stories from one outlet each are listed, and the rest are not.` : `${nf(d.single)} more came from one outlet each and are not listed.`}</p></header>
    <div class="langs" role="group" aria-label="Show stories reported in" data-scroller>${pick('', 'All languages', d.items.length)}${order.map(([l, n]) => pick(l, LANGS[l]?.[0] ?? esc(l), n, ` lang="${esc(l)}"`)).join('')}</div>
    <div class="subjects"></div>`;
  const list = $('.subjects', host);

  const entry = (i) => { const h = headline(i, my.lang || undefined); return `<li><a class="entry touch" href="#/r/${esc(i.id)}"><b class="n">${i.o}<span class="vh"> ${i.o === 1 ? 'outlet' : 'outlets'}</span></b><span class="t">${own(h)}<span class="whose">${esc(h.line)}</span>
    <span class="more">${kindOf(i.k)}<span>${i.st ? `Part of ${esc(i.st[1])}` : 'Not part of a longer story'}</span>${seen.has(i.id) ? readMark : ''}</span></span></a></li>`; };
  const group = ([s, items]) => {
    const full = my.unfold.has(s), open = wide.matches || my.open.has(s), few = full ? items : items.slice(0, FEW());
    const name = `<span class="name">${SUBJECTS[s]}</span> <span class="many">${nf(items.length)}</span>`;
    return `<section class="group${open ? ' open' : ''}" data-s="${s}"><h3>${wide.matches ? name : `<button class="touch" type="button" data-open aria-expanded="${open}">${name}${icons.down}</button>`}</h3>
      ${open ? `<div class="in"><ol role="list">${few.map(entry).join('')}</ol>${items.length > FEW() ? `<button class="pill touch" type="button" data-unfold aria-expanded="${full}">${full ? 'Show fewer' : `All ${nf(items.length)} in ${SUBJECTS[s]}`}${full ? icons.up : icons.down}</button>` : ''}</div>` : ''}</section>`;
  };
  const draw = () => {
    const by = new Map();
    d.items.filter((i) => !my.lang || i.l.includes(my.lang)).forEach((i) => by.set(i.s, [...(by.get(i.s) ?? []), i]));
    list.innerHTML = [...by].filter(([s]) => SUBJECTS[s]).sort((a, b) => b[1].length - a[1].length).map(group).join('');
  };
  draw();

  host.onclick = (e) => {
    const l = e.target.closest('[data-l]'), o = e.target.closest('[data-open],[data-unfold]'), a = e.target.closest('.entry');
    if (l) {
      my.lang = l.dataset.l; $$('[data-l]', host).forEach((b) => b.setAttribute('aria-pressed', b === l)); draw(); fade(list, 220);
    }
    if (o) {
      const s = o.closest('.group').dataset.s, set = o.matches('[data-open]') ? my.open : my.unfold, on = !set.has(s), g = () => $(`.group[data-s=${s}]`, list), y = g().getBoundingClientRect().top;
      const was = new Map($$('.group', list).map((x) => [x.dataset.s, x.getBoundingClientRect().top]));
      set[on ? 'add' : 'delete'](s); draw();
      if (!on && y < 0) scrollBy({ top: g().getBoundingClientRect().top - 110, behavior: 'instant' });   // folding a long group must not leave the reader somewhere else
      else { const els = $$('.group', list); slide(els, els.map((x) => was.get(x.dataset.s)), tops(els)); }
      if (on) fade($('.in', g()), 260, 40);
      $(o.matches('[data-open]') ? '[data-open]' : '[data-unfold]', g()).focus({ preventScroll: true });
    }
    if (a) { markRead(d.date, a.hash.slice(4)); carry({ head: $('.own', a) }); }
  };
}
