/* The record page: a spread. The left page holds still and shows one headline, very large; the right page scrolls, and choosing a language or a report
   there puts that outlet's own headline on the left. */
import { $, $$, esc, web, SUBJECTS, LANGS, lux, GLASS, count, time, day, dayKey, dayShort, still, wide } from './sys.js';
import { loadRecord, findItem, headline, photo, upTo, midnight, markRead, storyLink, recordLink, pref } from './data.js';
import { place, room, icons, share, failed, dayHref, wayBack } from './chrome.js';
import { own, kindOf, when, devs, followBtn, langAttr, settle, fade, carry, drawWhen, strip } from './whole-kit.js';

const main = $('main'), HEAD = 3, SAID = 5, MOST = 4.25, LEAST = 1.5;   // reports and quotes shown before the rest; largest and smallest headline, rem
let kept = null;                                           // { id, lang, row }: put back when the reader comes back to the same page

export function record(id, { from, back, same }) {
  const via = !!from || !!history.state?.from;
  if (kept?.id !== id || !(same || back)) kept = { id, lang: null, row: null, all: new Set() };
  if (same) kept.lang = null;
  const go = () => drawWhen(Promise.all([findItem(id), loadRecord(id)]), {
    bones: () => { place({ kind: 'record', via }); main.innerHTML = `<div class="page spread" aria-busy="true"><p class="vh">Loading</p><div class="left"><div class="bone"></div></div><div class="right whole unlit glass" aria-hidden="true">${'<div class="bone l"></div>'.repeat(9)}</div></div>`; },
    fail: () => { place({ kind: 'record', via }); main.innerHTML = '<div class="page"><div class="block"></div></div>'; failed($('.block', main), 'This story could not load.', go); },
    paint: ([{ item, day: d }, x]) => draw(item, d, x, via),
  });
  return go();
}

/* Counts are of the day unless they say otherwise, so what came after midnight is told apart. */
function split(x, date) {
  const t = upTo(x.reports, midnight(date)), next = `${+day.next(date).slice(8)} ${day.long(day.next(date)).split(' ')[1]}`;
  const end = x.reports.filter((r) => r.at).at(-1), then = end && dayKey(end.at) === day.next(date) ? `on ${next}` : 'since';
  if (!t.laterReports && !t.untimed) return '<span>All of it was reported by midnight.</span>';
  const more = (n, un) => `${n ? `, ${n} more ${then}` : ''}${un ? `, ${un} ${un === 1 ? 'gives' : 'give'} no time` : ''}`;
  return `<span>${count(t.outlets, 'outlet')} by midnight${more(t.laterOutlets, t.untimedOutlets)}.</span> <span>${count(t.reports, 'report')} by midnight${more(t.laterReports, t.untimed)}.</span>`;
}

function draw(i, d, x, via) {
  const n = d.seven.findIndex((s) => s.id === i.id), next = n >= 0 ? d.seven[n + 1] : null, seven = d.seven.length, [slug, story, size] = i.st ?? [], h0 = headline(i);
  const home = `${dayHref(d.date)}${wayBack().word === 'Back' ? '' : ' data-back'}`;   // after another story, a step back is not the seven
  const act = next ? `<a class="act glass" href="#/r/${esc(next.id)}"><span>Next, ${n + 2} of ${seven}</span></a>` : n >= 0 ? `<a class="act glass" ${home}><span>Back to the seven</span></a>` : '<button class="act glass" type="button" data-share><span>Share</span></button>';
  place({ kind: 'record', via, act }); document.title = `${h0.text} · readPrism.news`; markRead(d.date, i.id);

  const langs = [...new Set([...i.l, ...x.reports.map((r) => r.lang)])].map((l) => ({ l, rows: x.reports.filter((r) => r.lang === l) })).filter((g) => g.rows.length);
  const first = langs.some((g) => g.l === h0.lang) ? h0.lang : langs[0].l;
  /* The headline for a language is the one the day's list prints for it; without one, its first report's. */
  const headOf = (l) => { const h = i.h[l], row = h && x.reports.find((r) => r.lang === l && r.title === h[0]); return row ?? (h ? { lang: l, title: h[0], name: h[1], i: null } : x.reports.find((r) => r.lang === l)); };
  const said = [...Map.groupBy(x.quotes, (q) => `${q.who}|${q.role ?? ''}`).values()];
  const outlets = new Set(x.reports.map((r) => r.pub)).size;
  const cite = (r) => `<a class="out" href="${web(r.url)}" target="_blank" rel="noopener">${esc(r.name)}${icons.out}<span class="vh">, opens the outlet’s site</span></a>`;
  const lname = (l) => `<span class="own" ${langAttr(l)}>${LANGS[l]?.[0] ?? esc(l)}</span>${l === 'en' ? '' : ` <span class="en">${LANGS[l]?.[1] ?? ''}</span>`}`;

  const report = (r) => `<li class="rep" data-row="${r.i}"><p>${cite(r)}<time>${when(r.at, d.date)}</time></p><button class="touch" type="button" aria-pressed="false">${own({ text: r.title, lang: r.lang })}</button></li>`;
  const quote = (q) => `<li class="q"><p class="own" ${langAttr(q.lang)}>${q.reported ? esc(q.text) : `“${esc(q.text)}”`}</p><footer>${q.reported ? '<span class="told">Reported, not a direct quote</span>' : ''}${q.translated ? '<span class="told">Translated</span>' : ''}${q.from ? `${cite(q.from)}<span>${when(q.from.at, d.date)}</span>` : ''}${q.lang === pref.lang ? '' : `<span>in ${LANGS[q.lang]?.[1] ?? esc(q.lang)}</span>`}</footer></li>`;
  const side = (k, v) => { if (!v) return ''; const it = d.by.get(v.id), h = it ? headline(it) : { text: v.title, lang: 'en', line: 'Prism’s headline' };
    return `<li><p class="kick"><span>${k}</span>${kindOf(v.kind)}<time>${dayKey(v.at) === d.date ? time(v.at) : `${dayShort(v.at)}, ${time(v.at)}`}</time></p><a ${recordLink(v.id, d)}>${own(h)}</a><p class="whose">${esc(h.line)}</p></li>`; };
  const nh = next && headline(next);

  main.innerHTML = `<div class="page spread" data-s="${esc(i.s)}">${strip()}
    <article class="left glass ${GLASS[lux(i.o)]}" data-s="${esc(i.s)}">${photo(i.p, 'shot', true)}${i.p?.[1] ? `<p class="by">Photo: ${esc(i.p[1])}</p>` : ''}
      <div class="plate"><p class="kick"><span>${SUBJECTS[i.s]}</span>${kindOf(i.k)}${n >= 0 ? `<span>${n + 1} of ${seven}</span>` : ''}</p>
        <div class="big"><h1></h1></div><p class="whose" id="whose"></p>
        <div class="base"><div><ul class="counts"><li><b>${outlets}</b> ${outlets === 1 ? 'outlet' : 'outlets'}</li><li><b>${langs.length}</b> ${langs.length === 1 ? 'language' : 'languages'}</li><li><b>${x.reports.length}</b> ${x.reports.length === 1 ? 'report' : 'reports'}</li></ul>
        <p class="split">${split(x, d.date)}</p></div>
        <div class="sum"><h2>Summary</h2><p>${esc(x.summary)}</p><p class="whose">Written by software from ${count(x.reports.length, 'report')}.</p></div></div></div></article>
    <div class="right whole unlit glass">
      <section class="tongues" aria-labelledby="t-h"><div class="now" aria-hidden="true"><div class="glass ${GLASS[lux(i.o)]}" data-s="${esc(i.s)}"></div></div><h2 id="t-h">How each outlet put it</h2>
        ${langs.map(({ l, rows }) => { const o = new Set(rows.map((r) => r.pub)).size; return `<section class="tongue" data-l="${esc(l)}"><h3><button class="touch" type="button" aria-expanded="false"><span class="ln">${lname(l)}</span><span class="c">${count(o, 'outlet')}${rows.length === o ? '' : `, ${count(rows.length, 'report')}`}</span>${icons.down}</button></h3><div class="in" hidden></div></section>`; }).join('')}</section>
      <section class="words" aria-labelledby="w-h"><h2 id="w-h">Exact words</h2>${said.length ? '<div class="who"></div>' : '<p class="quiet">No outlet printed anybody’s exact words.</p>'}</section>
      <section class="where" aria-labelledby="p-h">${slug ? `<h2 id="p-h"><span class="small">Part of</span> <a ${storyLink(slug)}>${esc(story)}</a></h2><div class="row"><span>${devs(size)}</span>${followBtn(slug, story)}</div>${x.near.earlier || x.near.later ? `<ol class="near" role="list">${side('Before this', x.near.earlier)}${side('After this', x.near.later)}</ol>` : ''}` : '<h2 id="p-h">Not part of a longer story</h2>'}</section>
      <section class="fixed" aria-labelledby="c-h"><h2 id="c-h">Corrections</h2>${x.fixed.length ? `<ul>${x.fixed.map((c) => `<li>${esc(typeof c === 'string' ? c : c.text ?? c.note ?? '')}</li>`).join('')}</ul>` : '<p class="quiet">No corrections.</p>'}</section>
      <div class="ways"><button class="pill touch" type="button" data-share>Share this story</button>${n >= 0 && !next ? `<a class="pill touch" ${home}>Back to the seven</a>` : ''}</div>
      ${next ? `<a class="next touch" data-s="${esc(next.s)}" href="#/r/${esc(next.id)}"><b class="n">${next.o}<span class="vh"> ${next.o === 1 ? 'outlet' : 'outlets'}</span></b><span class="t"><span class="kick"><span>Next, ${n + 2} of ${seven}</span><span>${SUBJECTS[next.s]}</span></span>${own(nh)}<span class="whose">${esc(nh.line)}</span></span>${icons.next}</a>` : ''}
    </div></div>`;

  const left = $('.left', main), big = $('.big', main), h1 = $('h1', big), now = $('.now', main), bar = now.firstChild, tongues = $$('.tongue', main);
  room.set({ s: i.s, t: i.a, img: $('.shot img', left) });

  /* On a phone the large headline scrolls away. While neither it nor the report it came from is on the screen, it travels with the rows as a short line. */
  const gone = new Map(), eye = new IntersectionObserver((v) => { v.forEach((e) => gone.set(e.target, !e.isIntersecting && e.boundingClientRect.top < 80)); now.classList.toggle('on', !!gone.get(big) && gone.get(picked) !== false); }, { rootMargin: '-60px 0px -90px' });
  let picked = null; eye.observe(big);
  /* The large headline takes the size its own words and script need: Urdu lines are tall, Malayalam words are long. */
  function fit() {
    const most = wide.matches ? Math.max(170, innerHeight * .262) : 300;
    let s = wide.matches ? MOST : 2.5; h1.style.fontSize = `${s}rem`;
    while (s > LEAST && (h1.offsetHeight > most || h1.scrollWidth > h1.clientWidth + 1)) { s -= .125; h1.style.fontSize = `${s}rem`; }
    big.style.height = `${h1.offsetHeight}px`;
    left.style.top = wide.matches ? `${Math.min(96, innerHeight - left.offsetHeight - 24)}px` : '';
  }
  function show(r, quiet) {
    const line = `${r.name}’s headline${r.lang === 'en' ? '' : ` in ${LANGS[r.lang]?.[1] ?? r.lang}`}`, text = own({ text: r.title, lang: r.lang });
    if (!quiet && !still()) { const g = h1.cloneNode(true); g.className = 'gone'; g.setAttribute('aria-hidden', 'true'); $('.gone', big)?.remove(); big.append(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }).finished.finally(() => g.remove()); }
    h1.innerHTML = text; $('#whose', main).textContent = line; bar.innerHTML = `${text}<span class="whose">${esc(line)}</span>`; fit();
    document.fonts.ready.then(() => h1.isConnected && fit());                // the script's own font may still be on its way
    if (!quiet) { fade(h1, 300, 90); [...bar.children].forEach((e) => fade(e, 300, 60)); }
    if (picked) { eye.unobserve(picked); gone.delete(picked); } picked = null;
    $$('.rep', main).forEach((e) => { const on = +e.dataset.row === r.i && r.i !== null; $('button', e).setAttribute('aria-pressed', on); if (on) eye.observe(picked = e); });
  }
  function fill(t) {
    const g = langs.find((g) => g.l === t.dataset.l), top = headOf(g.l), rows = [...g.rows].sort((a, b) => (b === top) - (a === top)), all = kept.all.has(g.l) || rows.length <= HEAD + 1;
    $('.in', t).innerHTML = `<ol role="list">${(all ? rows : rows.slice(0, HEAD)).map(report).join('')}</ol>${all ? '' : `<button class="pill touch" type="button" data-all>All ${rows.length} reports in ${LANGS[g.l]?.[1] ?? esc(g.l)}</button>`}`;
  }
  function open(l, { quiet, row } = {}) {
    const others = [...tongues, ...$$('.right > :not(.tongues)', main)], t = tongues.find((t) => t.dataset.l === l), was = tongues.find((t) => t.classList.contains('open'));
    const turn = () => {
      if (was) { was.classList.remove('open'); $('.in', was).hidden = true; $('button', was).setAttribute('aria-expanded', false); }
      if (was !== t) { t.classList.add('open'); fill(t); $('.in', t).hidden = false; $('button', t).setAttribute('aria-expanded', true); }
    };
    kept.lang = was === t ? '' : l;
    const r = was === t ? null : x.reports.find((r) => r.i === row) ?? headOf(l), go = () => { turn(); if (r) { kept.row = r.i; show(r, quiet); } };
    if (quiet) return go();
    settle(others, go, $('h3', t));
    if (r) fade($('.in', t), 260, 60);
  }
  if (kept.lang === '') show(headOf(first), true); else open(kept.lang ?? first, { quiet: true, row: kept.row });

  const who = $('.who', main); let allSaid = false;
  const speak = () => {
    let left = allSaid ? Infinity : SAID;
    who.innerHTML = said.map((g) => { const some = g.slice(0, left); left -= some.length; return some.length ? `<section><h3>${esc(g[0].who)}${g[0].role ? `<span>${esc(g[0].role)}</span>` : ''}</h3><ul role="list">${some.map(quote).join('')}</ul></section>` : ''; }).join('')
      + (x.quotes.length > SAID && !allSaid ? `<button class="pill touch" type="button" data-said>All ${x.quotes.length} quotes</button>` : '');
  };
  if (who) speak();

  main.onclick = (e) => {
    const q = (s) => e.target.closest(s);
    if (q('.tongue h3 button')) open(q('.tongue').dataset.l);
    if (q('.rep button')) { const r = x.reports.find((r) => r.i === +q('.rep').dataset.row); kept.row = r.i; show(r); }
    if (q('[data-all]')) { const t = q('.tongue'), at = $$('.rep', t).length; kept.all.add(t.dataset.l); fill(t); show(x.reports.find((r) => r.i === kept.row) ?? headOf(t.dataset.l), true); const l = $$('.rep', t).slice(at); l.forEach((e) => fade(e)); $('a', l[0]).focus({ preventScroll: true }); }
    if (q('[data-said]')) { const at = $$('.q', who).length; allSaid = true; speak(); const l = $$('.q', who).slice(at); l.forEach((e) => fade(e)); $('a', l[0])?.focus({ preventScroll: true }); }
    if (q('[data-share]')) share(h0.text);
  };
  $('#nav [data-share]')?.addEventListener('click', () => share(h0.text));

  let wake = 0; const again = () => { if (!h1.isConnected) return removeEventListener('resize', again); clearTimeout(wake); wake = setTimeout(fit, 80); };
  addEventListener('resize', again);
  return carry({ glass: left, photo: $('.shot', left), head: $('.own', h1) });
}
