/* One at a time: a story fills the window, a day is seven of them and an end. This file is Today; the list under it is steps-list.js, the record page steps-record.js. */
import { $, $$, esc, SUBJECTS, LANGS, kind, count, time, day, lux, GLASS, still, say, saved, wide } from './sys.js';
import { DAY, loadDay, loadRecord, headline, headAttr, photo, latest, markRead, readOf, sitting, followed, toggleFollow, storiesReady, storyLink, recordLink, offline, pref } from './data.js';
import { mount, place, room, router, brand, icons, dayHref, failed, share, toast } from './chrome.js';
import { everything, land } from './steps-list.js';
import { record } from './steps-record.js';

const root = document.documentElement, main = $('#main'), PAUSE = 800;   // a story left sooner than this was passed over, not read
const at = new Map();                                                      // the page of the pager each day was left on
let live = null;                                                           // the pager on screen: { go, by, now }

/* ---- words ---- */
const dirOf = (l) => `lang="${l}"${l === 'ur' ? ' dir="rtl"' : ''}`;
/* How long a headline is decides how large it is set; Indian scripts take more room for each letter. */
export const sizeOf = (h) => { const n = h.text.length * (h.lang === 'en' ? 1 : 0.92); return n <= 50 ? 1 : n <= 72 ? 2 : n <= 92 ? 3 : 4; };
/* Where the words begin, so that the frosted part of the glass begins just above them however long the headline is. */
export const rise = (box, mark, name) => box.style.setProperty(name, `${Math.round(mark.getBoundingClientRect().top - box.getBoundingClientRect().top)}px`);
export const followPill = ([slug, name]) => { const on = followed().has(slug); return `<button class="pill follow" type="button" data-follow="${esc(slug)}" data-name="${esc(name)}" aria-pressed="${on}" aria-label="${on ? 'Following' : 'Follow'} ${esc(name)}">${on ? icons.followed : icons.follow}<span>${on ? 'Following' : 'Follow'}</span></button>`; };
/* One direct quote, in the reader's language or in English, short enough to stand in the page: the longest that fits. */
const LONGEST = 74;
function short(rec) {
  const fit = (l) => rec?.quotes.filter((q) => q.lang === l && !q.reported && !q.translated && q.who && q.from && q.text.length <= LONGEST).sort((a, b) => b.text.length - a.text.length)[0];
  return rec && (fit(pref.lang) ?? fit('en'));
}
const said = (q) => `<figure class="say"><blockquote ${dirOf(q.lang)}>“${esc(q.text.trim().replace(/,$/, ''))}”</blockquote>
  <figcaption>${esc(q.who)}${q.role ? `, ${esc(q.role)}` : ''} in ${esc(q.from.name)}${q.lang === 'en' ? '' : ` in ${LANGS[q.lang][1]}`}${q.from.at ? `, ${time(q.from.at).replace(' ', '&nbsp;')}` : ''}</figcaption></figure>`;

/* ---- one page ---- */
function page(x, i, d, quote, near) {
  const h = headline(x), glass = GLASS[lux(x.o)];
  return `<li class="page ${glass}" data-s="${esc(x.s)}" data-i="${i}"><article aria-label="${i + 1} of ${d.seven.length}">
    <div class="shot">${photo(x.p, '', i < 2)}</div><i class="melt"></i>
    ${near.map(([side, s]) => `<i class="seam ${side}"${s ? ` data-s="${esc(s)}"` : ''}></i>`).join('')}
    <div class="words">
      <p class="about"><span>${SUBJECTS[x.s]}</span>${x.k ? kind(x.k) : ''}</p>
      <h2 class="z${sizeOf(h)}" ${headAttr(h)}><a href="#/r/${esc(x.id)}">${esc(h.text)}</a></h2>
      <p class="by"><span>${esc(h.line)}</span>${x.p?.[1] ? `<span>Photo: ${esc(x.p[1])}</span>` : ''}</p>
      <p class="count"><b>${x.o}</b><span><span>${x.o === 1 ? 'outlet' : 'outlets'}</span> <span>in ${count(x.l.length, 'language')}</span> <span>${latest(x, d.date)}</span></span></p>
      ${quote ? said(quote) : ''}
      ${x.st ? `<div class="part"><p>Part of <a ${storyLink(x.st[0])}>${esc(x.st[1])}</a> <span>${count(x.st[2], 'development')}</span></p>${followPill(x.st)}</div>` : '<div class="part"><p>Not part of a longer story</p></div>'}
      <a class="pill read" href="#/r/${esc(x.id)}">${x.r === 1 ? 'Read the report' : `Read all ${x.r} reports`}</a>
    </div></article></li>`;
}

/* ---- the end ---- */
/* What was read is counted, not assumed: the time it took is only told when all of it was. */
const ends = (d) => { const n = d.seven.length, k = d.seven.filter((x) => readOf(d.date).has(x.id)).length, m = k === n && sitting();
  return `<span>${k === n ? `${n} of ${n}` : `${k} of ${n} read`}</span><span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>${m ? `<span>${m}</span>` : ''}`; };
const theirs = (d) => {
  const set = followed(); if (!set.size) return '<p>Follow a story and its changes appear here.</p>';
  const mine = [...new Map(d.items.filter((x) => x.st && set.has(x.st[0])).sort((a, b) => Date.parse(a.z) - Date.parse(b.z)).map((x) => [x.st[0], x])).values()].slice(0, 3);
  return mine.length ? `<ul role="list">${mine.map((x) => `<li><a ${storyLink(x.st[0])}>${esc(x.st[1])}</a><span>${latest(x, d.date)}</span></li>`).join('')}</ul>`
    : `<p>No report on this day in the ${set.size === 1 ? 'story' : `${set.size} stories`} you follow.</p>`;
};
const TELL = "Tell me when tomorrow’s edition is ready";
const tell = () => { const on = saved.get('tell', false); return `<button class="pill tell" type="button" data-tell aria-pressed="${on}">${on ? "You’ll be told when it is ready <u>Undo</u>" : TELL}</button>`; };
function end(d) {
  const k = d.seven.length, total = d.seven.reduce((a, x) => a + x.r, 0), langs = new Set(d.seven.flatMap((x) => x.l)).size, last = d.seven.reduce((a, x) => (a.z > x.z ? a : x)), read = readOf(d.date);
  return `<li class="page end" data-i="${k}"><section aria-labelledby="done"><i class="silver"></i><i class="seam l" data-s="${esc(d.seven[k - 1].s)}"></i>
    <div class="fin">
      <div class="close"><h2 id="done">You’re up <br>to date</h2>
        <p class="sum">${k === 1 ? 'This story' : `These ${k} stories`} had <b>${count(total, 'report')}</b> in <b>${count(langs, 'language')}</b>, ${latest(last, d.date)}.${d.whole ? '' : ' The day is still filling.'}</p>
        <p class="line" data-ends>${ends(d)}</p></div>
      <ol class="again" role="list" aria-label="The ${k} stories">${d.seven.map((x, i) => { const h = headline(x); return `<li><a href="#/r/${esc(x.id)}"><b>${i + 1}</b><span ${headAttr(h)}>${esc(h.text)}</span><em data-mark="${esc(x.id)}">${read.has(x.id) ? 'Read' : ''}</em></a></li>`; }).join('')}</ol>
      <div class="mine"><h3>Your stories</h3><div data-mine>${theirs(d)}</div></div>
      <div class="acts">${tell()}<button class="pill" type="button" data-share>Share ${d.date === DAY ? 'today’s' : 'this'} edition</button></div>
      <button class="door" type="button" data-all><span>Everything reported today</span>${icons.down}</button>
    </div></section></li>`;
}

/* ---- the head: the date, the facts, and the index ---- */
const facts = (d) => { const k = d.seven.filter((x) => readOf(d.date).has(x.id)).length, n = count(d.seven.length, 'story', 'stories');
  return `<span>${d.whole ? n : `${n} so far`}</span>${k ? `<span>${k} of ${d.seven.length} read</span>` : ''}<span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>`; };
const dates = (d) => { const way = (k, w, i) => (k ? `<a class="turn" ${dayHref(k)} aria-label="${day.long(k)}, the day ${w}">${icons[i]}</a>` : '<span></span>');
  return `<div class="date">${way(d.prev, 'before', 'back')}<h1><span class="full">${day.long(d.date)}</span><span class="brief">${day.long(d.date).replace(/( \w{3})\w*$/, '$1')}</span> <small>${day.week(d.date)}</small></h1>${way(d.next, 'after', 'next')}</div>`; };
function head(d) {
  const read = readOf(d.date), stop = (i, name, more = '', s = '') => `<li><button type="button" data-go="${i}"${s ? ` data-s="${esc(s)}"` : ''}>${name}${more}</button></li>`;
  return `<header class="head">${brand}${dates(d)}<p class="line${d.whole ? '' : ' more'}" data-facts>${facts(d)}</p>
    ${offline ? `<p class="strip"><span>You are offline.</span> <span>This is the page saved at ${time(Date.now())}.</span></p>` : ''}
    <nav aria-label="The ${d.seven.length} stories"><i class="disc"></i><ol class="index" role="list">${d.seven.map((x, i) => { const h = headline(x);
      return stop(i, `<b>${i + 1}</b>`, `<span class="t" ${headAttr(h)}>${esc(h.text)}</span><span class="o">${x.o}<span class="vh"> outlets</span></span><i class="tick" data-tick="${esc(x.id)}">${read.has(x.id) ? done : ''}</i>`, x.s); }).join('')}
      ${stop(d.seven.length, '<b class="e">End</b>', '<span class="t vh">You’re up to date</span>')}</ol></nav></header>`;
}
const done = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.500 6.300l2.400 2.400L9.500 3.700"/></svg><span class="vh">Read</span>`;

/* ---- the pager: native scrolling with snap points. This only watches where it is, and moves it when a control asks. ---- */
function drive(d, start) {
  const pager = $('.pager'), pages = $$('.page', pager), stops = $$('.index button'), disc = $('.disc'), step = $('.step'), n = pages.length - 1;
  let now = -1, want = start, since = Date.now(), tick = 0, spots = [], tops = [], wide1 = 1;
  const measure = () => {
    wide1 = pages[1].offsetLeft - pages[0].offsetLeft || 1; tops = pages.map((p) => p.offsetHeight); pager.style.setProperty('--w', `${wide1}px`);
    pages.forEach((p) => $('.count', p) && [['.count', '--y'], ['.about', '--yh']].forEach(([q, v]) => rise(p, $(q, p), v)));
    const o = $('.head nav').getBoundingClientRect(); spots = stops.map((s) => { const r = $('b', s).getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2]; });
    follow(); put();
  };
  const put = () => { disc.style.transform = `translate(${spots[now][0]}px,${spots[now][1]}px)`; };
  const current = (i) => {
    if (i === now) return;
    const x = d.seven[i], left = d.seven[now];
    if (left && i > now && Date.now() - since >= PAUSE) markRead(d.date, left.id);
    now = i; since = Date.now(); at.set(d.date, i); put();
    pages.forEach((p, j) => p.classList.toggle('now', j === i));
    stops.forEach((s, j) => (j === i ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current')));
    root.toggleAttribute('data-end', !x);
    if (x) { disc.dataset.s = x.s; light(x, pages[i]); } else { delete disc.dataset.s; $('[data-ends]').innerHTML = ends(d); }
    $('[data-step="1"]', step).hidden = i === n; $('[data-step="-1"]', step).disabled = i === 0;
    $('.step .of').textContent = x ? `${i + 1} of ${n}` : 'End';
  };
  const follow = () => {
    tick = 0; if (pager.scrollTop) pager.scrollTop = 0;   // the end is taller than a story, so the box could be scrolled down inside; it never should be
    const p = Math.max(0, Math.min(n, pager.scrollLeft / wide1)), a = Math.floor(p), b = Math.ceil(p);
    const tall = `${Math.max(tops[a], tops[b])}px`; if (pager.style.height !== tall) pager.style.height = tall;
    current(Math.round(p));
  };
  const go = (i, tellIt = true) => {
    want = Math.max(0, Math.min(n, i)); const left = want * wide1, far = Math.abs(left - pager.scrollLeft) > wide1 * 1.5;
    if (scrollY > 40) scrollTo({ top: 0, behavior: still() ? 'instant' : 'smooth' });
    if (far || still()) {
      pager.animate({ opacity: [1, 0] }, { duration: 110, easing: 'ease' }).finished.then(() => { pager.scrollTo({ left, behavior: 'instant' }); pager.animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease' }); });
    } else pager.scrollTo({ left, behavior: 'smooth' });
    if (tellIt) say(want === n ? "You’re up to date" : `${want + 1} of ${n}. ${headline(d.seven[want]).text}`);
  };
  pager.addEventListener('scroll', () => { tick ||= requestAnimationFrame(follow); }, { passive: true });
  for (const e of ['touchstart', 'wheel']) pager.addEventListener(e, () => { want = null; }, { passive: true });
  /* Tab walks through every story in order, and the page goes with it. */
  pager.addEventListener('focusin', (e) => { const i = +e.target.closest('.page').dataset.i; if (i !== now) { pager.scrollTo({ left: i * wide1, behavior: 'instant' }); follow(); } });
  const eye = new ResizeObserver(() => { const keep = now < 0 ? start : now; measure(); if (Math.abs(pager.scrollLeft - keep * wide1) > 2 && !want) pager.scrollTo({ left: keep * wide1, behavior: 'instant' }); });
  measure(); pager.scrollTo({ left: start * wide1, behavior: 'instant' }); follow(); pages.forEach((p) => eye.observe(p)); eye.observe($('.head nav'));
  document.fonts.ready.then(() => pager.isConnected && measure());
  return { go, by: (k) => go((want ?? now) + k), now: () => now, light: () => { const x = d.seven[now]; root.toggleAttribute('data-end', !x); if (x) light(x, pages[now]); }, stop: () => eye.disconnect() };
}
const light = (x, el) => room.set({ s: x.s, t: x.a, img: $('img', el) });

/* ---- Today ---- */
const bones = `<div class="day wait" aria-busy="true"><header class="head">${brand}<div class="date"><span></span><h1 class="vh">Today</h1><span></span></div><i class="bone b1"></i><i class="bone b2"></i></header>
  <div class="stage"><div class="page"><i class="bone b3"></i><i class="bone b4"></i><i class="bone b5"></i><i class="bone b6"></i></div></div></div><p class="vh">Loading</p>`;
async function today(r, { from, back }) {
  place({ kind: 'app' });
  if (!from) { main.innerHTML = bones; say('Loading'); }
  const again = () => today(r, { from: null });
  let d; try { [d] = await Promise.all([loadDay(r.date), storiesReady]); } catch {
    main.innerHTML = `<div class="day none"><header class="head">${brand}</header><div class="stage"><div class="page fail" id="fail"></div></div></div>`; return failed($('#fail'), "Today’s edition could not load.", again);
  }
  document.title = `${day.long(d.date)} · readPrism.news`; say('');
  if (d.read_none || !d.seven.length) return nothing(d);
  const recs = await Promise.all(d.seven.map((x) => loadRecord(x.id).catch(() => null)));   // only for the one quote: a story without it stands without it
  live?.stop();
  const left = back && from?.page === 'record' ? d.seven.findIndex((x) => x.id === from.id) : -1;
  const kept = Math.min(at.get(d.date) ?? 0, d.seven.length), start = left >= 0 && kept !== d.seven.length ? left : kept;
  if (!back) delete root.dataset.src;
  main.innerHTML = `<div class="day">${head(d)}<div class="stage"><ol class="pager" role="list" data-scroller aria-label="Today’s edition, ${count(d.seven.length, 'story', 'stories')}">
    ${d.seven.map((x, i) => page(x, i, d, short(recs[i]), [i && ['l', d.seven[i - 1].s], ['r', d.seven[i + 1]?.s]].filter(Boolean))).join('')}${end(d)}</ol>
    <div class="step"><span class="of" aria-hidden="true"></span><button class="glass chrome" type="button" data-step="-1" aria-label="Previous story">${icons.back}</button><button class="glass chrome" type="button" data-step="1"><span>Next</span>${icons.next}</button></div></div></div>
    <section class="all" id="all" aria-labelledby="all-h"></section>`;
  live = { ...drive(d, start), d };
  everything($('#all'), d, { room: () => live.light(), from: back && root.dataset.src === 'list' ? from?.id : null });
}
/* A day Prism was not reading the news. */
function nothing(d) {
  live?.stop(); live = null; root.setAttribute('data-end', ''); room.set({ s: null, img: null });
  main.innerHTML = `<div class="day none"><header class="head">${brand}${dates(d)}</header><div class="stage"><div class="page end"><i class="silver"></i><div class="fin"><div class="close"><h2>No edition today.</h2>
    <p class="sum">Prism was not reading the news on ${day.long(d.date)}.</p></div>${d.prev ? `<div class="acts"><a class="pill" ${dayHref(d.prev)}>Go to ${day.long(d.prev)}</a></div>` : ''}</div></div></div></div>`;
}

/* ---- what the reader presses ---- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('a,button'), b = (k) => e.target.closest(`[data-${k}]`);
  if (b('go')) return live.go(+b('go').dataset.go);
  if (b('step')) return live.by(+b('step').dataset.step);
  if (b('all')) { $('#all').scrollIntoView({ behavior: still() ? 'instant' : 'smooth' }); return $('#all-h').focus({ preventScroll: true }); }
  if (b('share')) { const { d } = live, x = d.seven[0]; return share(`Today on Prism: ${d.seven.length} stories. ${headline(x).text}: ${count(x.o, 'outlet')}, ${count(x.l.length, 'language')}.`, location.hash || '#/'); }
  if (b('tell')) { const on = !saved.get('tell', false); saved.set('tell', on); b('tell').outerHTML = tell(); $('[data-tell]').focus({ preventScroll: true }); return say(on ? "You’ll be told when tomorrow’s edition is ready" : 'Undone'); }
  if (b('follow')) {
    const el = b('follow'), { follow: slug, name } = el.dataset, on = toggleFollow(slug);
    $$('[data-follow]').filter((f) => f.dataset.follow === slug).forEach((f) => { f.outerHTML = followPill([slug, name]); });
    $$('[data-follow]').find((f) => f.dataset.follow === slug && f.getClientRects().length)?.focus({ preventScroll: true });
    if ($('[data-mine]')) $('[data-mine]').innerHTML = theirs(live.d);
    return toast(on ? 'Following this story' : 'No longer following this story');
  }
  if (b('fin')) { at.set(b('fin').hash.split('/')[2] || DAY, Infinity); return; }
  const p = !t && e.target.closest('.page[data-s]'); if (p && !String(getSelection())) $('h2 a', p).click();
});
document.addEventListener('click', (e) => { if (live && $('.pager') && e.target.closest('a.brand,[data-place=today]') && (location.hash || '#/') === '#/') live.go(0); });
document.addEventListener('keydown', (e) => {
  const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key], s = $('.pager');
  if (!k || !s || e.metaKey || e.altKey || e.ctrlKey || e.target.closest('input,dialog,.chips') || s.getBoundingClientRect().bottom < innerHeight / 2) return;
  e.preventDefault(); live.by(k);
});
addEventListener('today:read', ({ detail: { id } }) => {
  $$('[data-tick]').filter((i) => i.dataset.tick === id).forEach((i) => { i.innerHTML = done; });
  $$('[data-mark]').filter((i) => i.dataset.mark === id).forEach((i) => { i.textContent = 'Read'; });
  if ($('[data-facts]') && live) $('[data-facts]').innerHTML = facts(live.d);
});
wide.addEventListener('change', () => { if (!$('.pager')) return; const y = scrollY; live.go(live.now(), false); scrollTo({ top: y, behavior: 'instant' }); });

mount('rail');
router(async (r, how) => {
  if (r.page === 'today') { await today(r, how); queueMicrotask(() => queueMicrotask(land)); return; }   // two turns on, after the router has put the scroll back
  live?.stop(); live = null; root.removeAttribute('data-end');
  return record(main, r, how);
});
