/* The record page: a wall of what every outlet wrote, set as type on the subject's own glass. */
import { $, $$, esc, web, SUBJECTS, LANGS, kind, count, time, at, dayKey, day as dates, lux, GLASS, still, say, wide } from './sys.js';
import { DAY, loadRecord, findItem, headline, headAttr, photo, upTo, bind, midnight, latest, markRead, storiesReady, storyLink, recordLink, offline } from './data.js';
import { place, room, icons, failed, share, wayBack } from './chrome.js';
import { sizeOf, followPill, rise } from './steps.js';

const langOf = (l) => `lang="${esc(l)}"${l === 'ur' ? ' dir="rtl"' : ''}`, tongue = (l) => LANGS[l]?.[1] ?? esc(l);
const home = (d) => (d.date === DAY ? '#/' : `#/day/${d.date}`);
const out = 'target="_blank" rel="noopener"';

/* Counts were taken after the day ended. This says how much of them the day itself had. */
function split(reports, d) {
  if (!d.whole) return `Counted so far. Prism last read the news at ${time(d.to)} on ${dates.long(d.date)}.`;
  const k = upTo(reports, midnight(d.date)), late = reports.filter((r) => r.at && Date.parse(r.at) >= midnight(d.date)), next = dates.next(d.date);
  const and = (a, b) => [a && count(a, 'outlet'), b && count(b, 'report')].filter(Boolean).join(' and '), none = k.untimed ? ` ${and(k.untimedOutlets, k.untimed)} ${k.untimed + k.untimedOutlets === 1 ? 'has' : 'have'} no certain time.` : '';
  if (!late.length) return `${k.untimed ? and(k.outlets, k.reports) || 'None of it' : 'All of it'} by midnight on ${dates.long(d.date)}.${none}`;
  const more = [k.laterOutlets && `${k.laterOutlets} more ${k.laterOutlets === 1 ? 'outlet' : 'outlets'}`, `${k.laterReports} more ${k.laterReports === 1 ? 'report' : 'reports'}`].filter(Boolean).join(' and ');
  return `${and(k.outlets, k.reports)} by midnight, ${more} ${late.every((r) => dayKey(r.at) === next) ? `on ${dates.long(next)}` : 'after it'}.${none}`;
}

/* ---- the wall ---- */
/* An outlet's first report is set large, and larger the fewer words it took; the ones that follow are set small. */
function wall(reports, date) {
  const met = new Set();
  return reports.map((r) => {
    const first = !met.has(r.pub), n = r.title.length; met.add(r.pub);
    const cls = !first ? 'w5' : n <= 48 ? 'w1' : n <= 68 ? 'w2' : n <= 92 ? 'w3' : 'w4';
    return `<li class="${cls}" data-l="${esc(r.lang)}"><a href="${web(r.url)}" ${out}><span class="w" ${langOf(r.lang)}>${esc(r.title)}</span><span class="m"><b>${esc(r.name)}</b><span>${tongue(r.lang)}</span><span class="nb">${at(r.at, date)}${icons.out}</span></span></a></li>`;
  }).join('');
}
const tally = (list) => [...list.reduce((m, r) => m.set(r.lang, (m.get(r.lang) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
function light(host, reports) {
  const ol = $('ol', host), items = $$('li', ol), chips = $('.chips', host);
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    const l = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.l;
    $$('[data-l]', chips).forEach((c) => c.setAttribute('aria-pressed', c.dataset.l === l));
    ol.toggleAttribute('data-on', !!l); items.forEach((li) => li.classList.toggle('on', li.dataset.l === l));
    const first = l && items.find((li) => li.dataset.l === l);
    if (first) first.scrollIntoView({ block: 'center', behavior: still() ? 'instant' : 'smooth' });
    say(l ? `${count(reports.filter((r) => r.lang === l).length, 'headline')} in ${tongue(l)}` : 'Every headline');
  });
}

/* ---- exact words ---- */
const SHOWN = 4;
function words(quotes, date) {
  if (!quotes.length) return '<p class="quiet">No outlet quoted anyone.</p>';
  const by = new Map(); quotes.forEach((q) => { const k = (q.who || 'Speaker not named').trim(); by.set(k, [...(by.get(k) ?? []), q]); });
  const rank = (q) => (q.lang === 'en' ? 0 : 1) + (q.reported ? 2 : 0), groups = [...by].map(([who, qs]) => [who, [...qs].sort((a, b) => rank(a) - rank(b) || a.text.length - b.text.length)]).sort((a, b) => b[1].length - a[1].length);
  let left = SHOWN;
  const one = (q) => { const n = q.text.length, rest = left-- <= 0;
    return `<figure class="q${n <= 90 ? 1 : n <= 190 ? 2 : 3}"${rest ? ' data-rest hidden' : ''}><blockquote ${langOf(q.lang)}>${q.reported ? esc(q.text) : `“${esc(q.text)}”`}</blockquote>
      <figcaption>${q.reported ? '<b>Reported, not a direct quote</b> ' : ''}${q.translated ? '<b>Translated by the outlet</b> ' : ''}${q.from ? `<a href="${web(q.from.url)}" ${out}>${esc(q.from.name)}${icons.out}</a> ` : ''}<span>${tongue(q.lang)}</span> ${q.from?.at ? `<span>${at(q.from.at, date)}</span>` : ''}</figcaption></figure>`; };
  const html = groups.map(([who, qs]) => { const rest = left <= 0, role = qs.find((q) => q.role)?.role, first = left > 0 ? qs.slice(0, 2) : [], more = qs.slice(first.length);
    const body = first.map(one).join('') + more.map((q) => { const keep = left; left = 0; const h = one(q); left = keep; return h; }).join('');
    return `<section class="who"${rest ? ' data-rest hidden' : ''}><h3>${esc(who)}${role ? ` <small>${esc(role)}</small>` : ''}</h3><div>${body}</div></section>`; }).join('');
  return `${html}${quotes.length > SHOWN ? `<button class="pill more" type="button" data-more>Show all ${quotes.length} quotes</button>` : ''}`;
}

/* ---- the plain list, in time order ---- */
function list(reports, date) {
  let last = '';
  return reports.map((r) => { const k = r.at ? dayKey(r.at) : 'none', head = k === last ? '' : `<li class="on-day"><h3>${k === 'none' ? 'No certain time' : dates.long(k)}</h3></li>`; last = k;
    return `${head}<li><a href="${web(r.url)}" ${out}><span class="t">${r.at ? time(r.at) : ''}</span><b>${esc(r.name)}</b><span class="l">${tongue(r.lang)}</span><span class="h" ${langOf(r.lang)}>${esc(r.title)}</span>${icons.out}</a></li>`; }).join('');
}

/* ---- where it sits in its story ---- */
function story(x, rec, d) {
  if (!x.st) return '<section class="sits"><h2>Not part of a longer story</h2><p class="quiet">Prism has not joined it to any other development.</p></section>';
  const near = (n, word) => { if (!n) return ''; const it = d.by.get(n.id), h = it && headline(it);
    return `<li><a ${recordLink(n.id, d)}><span class="f"><b>${word}</b> <span>${at(n.at, d.date)}</span>${n.kind ? kind(n.kind) : ''}</span><span class="h" ${h ? headAttr(h) : ''}>${esc(h ? h.text : n.title)}</span><span class="f">${h ? esc(h.line) : 'Prism’s headline'}</span></a></li>`; };
  return `<section class="sits" aria-labelledby="sits"><p>Part of</p><h2 id="sits"><a ${storyLink(x.st[0])}>${esc(x.st[1])}</a></h2><p class="row2"><span>${count(x.st[2], 'development')}</span>${followPill(x.st)}</p>
    <ol role="list">${near(rec.near.earlier, 'Earlier')}${near(rec.near.later, 'Later')}</ol></section>`;
}
const fixes = (list) => (list.length ? `<ul role="list">${list.map((f) => `<li>${typeof f === 'string' ? esc(f) : `${f.at ? `<b>${at(f.at, '')}</b> ` : ''}${esc(f.text ?? f.note ?? '')}`}</li>`).join('')}</ul>` : '<p>No corrections.</p>');

/* ---- the page ---- */
const bones = '<article class="rec wait2" aria-busy="true"><div class="slab"><div class="lede"><i class="bone c1"></i><i class="bone c2"></i><i class="bone c3"></i></div></div></article><p class="vh">Loading</p>';
export async function record(main, r, how) {
  const via = !!history.state?.from, again = () => record(main, r, { ...how, from: null });
  if (!how.from) { place({ kind: 'record', via }); main.innerHTML = bones; say('Loading'); }
  let item, d, rec = null;
  try { [{ item, day: d }] = await Promise.all([findItem(r.id, how.from?.date), storiesReady]); } catch {
    place({ kind: 'record', via }); main.innerHTML = '<article class="rec"><div class="fail" id="fail"></div></article>'; return failed($('#fail'), 'This story could not load.', again);
  }
  try { rec = await loadRecord(r.id); } catch { /* the block that needs it says so, below */ }
  const h = headline(item), i = d.seven.findIndex((x) => x.id === item.id), next = d.seven[i + 1], glass = GLASS[lux(item.o)], n = d.seven.length;
  const onward = i < 0 ? null : next ? { href: `#/r/${esc(next.id)}`, attr: 'data-next', word: `Next, ${i + 2} of ${n}` } : { href: home(d), attr: 'data-fin', word: 'You’re up to date' };
  document.title = `${h.text} · readPrism.news`; say('');
  place({ kind: 'record', via, act: onward ? `<a class="act glass" href="${onward.href}" ${onward.attr}><span>${onward.word}</span></a>` : `<button class="act glass" type="button" data-share-rec><span>Share</span></button>` });
  const big = (k, one, many) => `<div><dd>${k}</dd><dt>${k === 1 ? one : many ?? `${one}s`}</dt></div>`;
  main.innerHTML = `<article class="rec" data-s="${esc(item.s)}" data-id="${esc(item.id)}"><div class="slab ${glass}">
      <div class="shot">${photo(item.p, '', true)}</div><i class="melt"></i>
      <header class="lede">
        <div class="tools"><a class="pill" href="${home(d)}" data-back aria-label="${wayBack().name}">${icons.back}${wayBack().word}</a><button class="pill" type="button" data-share-rec>Share</button></div>
        ${offline ? `<p class="strip"><span>You are offline.</span> <span>This is the page saved at ${time(Date.now())}.</span></p>` : ''}
        <p class="about"><span>${SUBJECTS[item.s]}</span>${item.k ? kind(item.k) : ''}</p>
        <h1 class="z${sizeOf(h)}" ${headAttr(h)}>${esc(h.text)}</h1>
        <p class="by"><span>${esc(h.line)}</span>${item.p?.[1] ? `<span>Photo: ${esc(item.p[1])}</span>` : ''}</p>
        <div class="tally"><dl class="nums">${big(item.o, 'outlet')}${big(item.l.length, 'language')}${big(item.r, 'report')}</dl>
        <p class="split">${rec ? bind(split(rec.reports, d)) : latest(item, d.date)}</p></div>
      </header>
      ${rec?.summary ? `<section class="sum2"><h2>Summary</h2><p class="s1">${esc(rec.summary)}</p><p class="note2">Written by software from ${count(item.r, 'report')}.</p>${rec.brief ? `<details${wide.matches ? ' open' : ''}><summary>The longer summary${icons.down}</summary><p>${esc(rec.brief)}</p></details>` : ''}</section>` : ''}
      <section class="wall" id="wall" aria-labelledby="wall-h"></section></div>
    <div class="rest" id="rest"></div></article>`;
  const slab = $('.slab'), lift = () => rise(slab, $('.about', slab), '--yh'); lift(); new ResizeObserver(lift).observe($('.lede'));
  room.set({ s: item.s, t: item.a, img: $('.shot img') ?? null }); markRead(d.date, item.id);
  if (!rec) return failed($('#wall'), 'The reports could not load.', again);
  const langs = tally(rec.reports), many = langs.length > 1;
  $('#wall').innerHTML = `<h2 id="wall-h">What every outlet wrote</h2>${many ? `<div class="langs2"><div class="chips" data-scroller role="group" aria-label="Headlines by language">
      <button class="pill" type="button" data-l="" aria-pressed="true">All <small>${rec.reports.length}</small></button>${langs.map(([l, k]) => `<button class="pill" type="button" data-l="${esc(l)}" aria-pressed="false"><span lang="${esc(l)}">${esc(LANGS[l]?.[0] ?? l)}</span>${l === 'en' ? '' : `<span class="vh"> ${tongue(l)}</span>`} <small>${k}</small></button>`).join('')}</div></div>` : ''}
    <ol role="list" class="${rec.reports.length <= 6 ? 'few' : ''}">${wall(rec.reports, d.date)}</ol>`;
  if (many) light($('#wall'), rec.reports);
  const nh = next && headline(next);
  $('#rest').innerHTML = `<section class="said" aria-labelledby="said"><h2 id="said">Exact words</h2>${words(rec.quotes, d.date)}</section>
    <section class="plain" aria-labelledby="plain"><h2 id="plain">${count(rec.reports.length, 'report')}, oldest first</h2><ol role="list">${list(rec.reports, d.date)}</ol></section>
    ${story(item, rec, d)}
    <section class="fixed" aria-labelledby="fixed"><h2 id="fixed">Corrections</h2>${fixes(rec.fixed)}</section>
    ${onward ? `<a class="onward ${next ? GLASS[lux(next.o)] : 'plain-day'}" href="${onward.href}" ${onward.attr}${next ? ` data-s="${esc(next.s)}"` : ''}><span class="about"><span>${next ? onward.word : 'End'}</span>${next ? `<span>${SUBJECTS[next.s]}</span>` : ''}</span><span class="h" ${nh ? headAttr(nh) : ''}>${nh ? esc(nh.text) : onward.word}</span>${icons.next}</a>` : `<a class="onward plain-day" href="${home(d)}"><span class="about"><span>${dates.long(d.date)}</span></span><span class="h">Back to Today</span>${icons.next}</a>`}`;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-share-rec]')) return share($('.rec h1').textContent);
  const m = e.target.closest('[data-more]'); if (!m) return;
  const rest = $$('.said [data-rest]'); rest.forEach((el) => { el.hidden = false; }); m.remove();
  const a = $('a', rest[0]) ?? rest[0]; if (!a.matches('a')) a.tabIndex = -1; a.focus({ preventScroll: true }); say('All quotes shown');
});
