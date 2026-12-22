/* Composition 1, one sheet: the whole day is one pane of glass. One line of it is open, and that line holds the light. */
import { $, $$, node, esc, SUBJECTS, lux, GLASS, count, time, day, dayKey, daysBefore, still, wide, say } from './sys.js';
import { DAY, loadDay, loadRecord, headline, photo, markRead, readOf, sitting, followed, storyLink } from './data.js';
import { mount, place, room, router, brand, icons, dayHref, share, toast, failed } from './chrome.js';
import { own, allOf, last, readMark, kindOf, when, devs, followBtn, langAttr, spring, tops, stop, slide, intoView, fade, carry, drawWhen, strip } from './whole-kit.js';
import { everything } from './whole-all.js';
import { record } from './whole-record.js';

mount('top');
const main = $('main'), kept = new Map();                 // date -> { at: the open line, ended: the end was reached }
const keep = (date) => { if (!kept.has(date)) kept.set(date, { at: null, ended: false }); return kept.get(date); };
let leave = () => {};                                      // undoes what the page before left running

router((r, way) => { leave(); leave = () => {}; main.onclick = null; return r.page === 'record' ? record(r.id, way) : today(r.date, way); });
wide.addEventListener('change', () => dispatchEvent(new Event('today:lang')));

/* ---- the page ---- */
const dayLink = (date, icon, cls) => (date ? `<a class="pill touch ${cls}" ${dayHref(date)}>${cls === 'was' ? icon : ''}<span>${day.long(date)}</span>${cls === 'was' ? '' : icon}</a>` : '');
const head = (date, facts, d = {}) => `${wide.matches ? '' : `<div class="top">${brand}</div>`}${strip()}
  <header class="date"><h1>${day.long(date)}</h1><div class="on"><p class="week">${day.week(date)}</p><p class="facts">${facts}</p></div>
  <nav class="days" aria-label="Other days">${dayLink(d.prev ?? daysBefore(date, 1), icons.back, 'was')}${d.date && !d.next ? '' : dayLink(d.next ?? day.next(date), icons.next, 'will')}</nav></header>`;
const factsOf = (d) => { const k = d.seven.filter((i) => readOf(d.date).has(i.id)).length; return `<span>${count(d.seven.length, 'story', 'stories')}${d.whole ? '' : ' so far'}<span class="how">, most reported first</span></span> <span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>${k ? ` <span>${k} of ${d.seven.length} read</span>` : ''}${d.seven.some((i) => dayKey(i.z) !== d.date) ? ' <span class="past">Outlet counts include reports after midnight</span>' : ''}`; };

const edition = (date) => (date === DAY ? 'Today’s edition' : `The edition of ${day.long(date)}`);
function today(date, { from, back, same }) {
  place({ kind: 'app' }); document.title = `${date === DAY ? 'Today, ' : ''}${day.long(date)} · readPrism.news`;
  const got = loadDay(date).then(async (d) => ({ d, said: wide.matches ? await Promise.all(d.seven.map(quoteOf)) : [] }));   // a phone's slab leaves the quote to the page it opens
  return drawWhen(got, {
    bones: () => { main.innerHTML = `<div class="page" aria-busy="true">${head(date, '<span class="bone f"></span><span class="vh">Loading</span>')}<div class="whole unlit glass" aria-hidden="true"><div class="bone s"></div>${'<div class="bone l"></div>'.repeat(6)}<div class="bone e"></div></div></div>`; },
    fail: () => { main.innerHTML = `<div class="page">${head(date, '')}<div class="block"></div></div>`; failed($('.block', main), `${edition(date)} could not load.`, () => today(date, {})); },
    paint: ({ d, said }) => (d.items.length ? sheet(d, said, { from, back, same }) : empty(d)),
  });
}
function empty(d) {
  delete document.body.dataset.s; room.set({ img: null });
  main.innerHTML = `<div class="page none">${head(d.date, '', d)}<section class="whole unlit glass"><h2>No edition today.</h2><p>Prism was not reading the news on ${day.long(d.date)}.</p><a class="pill touch" ${dayHref(d.prev)}>${icons.back}<span>Read ${day.long(d.prev)}</span></a></section></div>`;
}
/* One exact quote for a line: direct speech, whole, in the language of the headline when somebody was quoted in it. */
async function quoteOf(i) {
  const lang = headline(i).lang;
  try {
    const fit = (await loadRecord(i.id)).quotes.filter((q) => !q.reported && !q.translated && q.from && q.text.length > 24 && q.text.length < 190);
    return fit.sort((a, b) => (b.lang === lang) - (a.lang === lang) || Math.abs(a.text.length - 105) - Math.abs(b.text.length - 105))[0] ?? null;
  } catch { return null; }                                 // the line reads without one, as it does when nobody was quoted
}

/* ---- the sheet ---- */
const facts = (i) => `<span class="sub">${SUBJECTS[i.s]}</span>${kindOf(i.k)}`;
const line = (i, d) => { const h = headline(i); return `<li class="line" data-s="${esc(i.s)}" data-id="${esc(i.id)}"><h2 class="shut"><button class="touch" type="button" aria-expanded="false">
  <span class="n"><b>${i.o}</b> <span>${i.o === 1 ? 'outlet' : 'outlets'}</span></span>
  <span class="t">${own(h)}<span class="whose"><span class="sub">${SUBJECTS[i.s]}</span>${esc(h.line)}</span></span>
  <span class="k">${facts(i)}</span>
  <span class="z"><span>${count(i.l.length, 'language')}</span><span>${last(i, d.date)}</span></span>
  <span class="m">${readOf(d.date).has(i.id) ? readMark : ''}${icons.down}</span></button></h2></li>`; };

const face = (i, q, d, n) => { const h = headline(i), [slug, name, size] = i.st ?? []; return `<div class="face ${GLASS[lux(i.o)]}" data-s="${esc(i.s)}">
  ${photo(i.p, 'shot', true)}${i.p?.[1] ? `<p class="by">Photo: ${esc(i.p[1])}</p>` : ''}
  <p class="n"><b>${i.o}</b><span>${i.o === 1 ? 'outlet' : 'outlets'}</span><span>${count(i.l.length, 'language')}</span><span>${last(i, d.date)}</span></p>
  <div class="say"><p class="kick"><span>${n + 1} of ${d.seven.length}</span><span>${SUBJECTS[i.s]}</span>${kindOf(i.k)}</p>
    <h2 class="hl"><a href="#/r/${esc(i.id)}">${own(h)}</a></h2><p class="whose">${esc(h.line)}${i.p?.[1] ? `<span class="credit">Photo: ${esc(i.p[1])}</span>` : ''}</p>
    ${q ? `<blockquote><p class="own" ${langAttr(q.lang)}>“${esc(q.text)}”</p><footer>${esc(q.who)}${q.role ? `, ${esc(q.role)}` : ''}, in ${esc(q.from.name)}, ${when(q.from.at, d.date)}</footer></blockquote>` : ''}</div>
  <div class="go"><a class="pill main touch" href="#/r/${esc(i.id)}">${i.r === 1 ? 'Read the report' : `Read all ${i.r} reports`}${icons.next}</a>
    ${slug ? `<div class="story"><p class="part">Part of <a ${storyLink(slug)}>${esc(name)}</a></p><span>${devs(size)}</span>${followBtn(slug, name)}</div>` : ''}</div>
  <button class="fold glass" type="button" aria-expanded="true" aria-label="Close: ${esc(h.text)}">${icons.up}</button></div>`; };

function sheet(d, said, { from, back, same }) {
  const mem = keep(d.date), first = d.seven.findIndex((i) => !readOf(d.date).has(i.id));
  const came = from?.page === 'record' && back ? d.seven.findIndex((i) => i.id === from.id) : -1;
  let at = came >= 0 ? came : mem.at ?? Math.max(0, first);
  main.innerHTML = `<div class="page">${head(d.date, factsOf(d), d)}
    <section class="whole unlit glass" aria-label="${edition(d.date)}, ${count(d.seven.length, 'story', 'stories')}"><ol class="lines" role="list">${d.seven.map((i) => line(i, d)).join('')}</ol><footer class="foot"></footer></section>
    <section class="all" aria-labelledby="all-h"></section></div>`;
  const ol = $('.lines', main), lines = $$('.line', ol), foot = $('.foot', main), all = $('.all', main);
  everything(all, d);

  const lit = (j) => { const i = d.seven[j], s = node(`<div class="slab glass">${face(i, said[j], d, j)}</div>`); return s; };
  const light = (j) => { const i = d.seven[j]; room.set({ s: i.s, t: i.a, img: $('.slab .shot img', lines[j]) }); };
  const mark = (j) => {
    if (j < 0 || !markRead(d.date, d.seven[j].id)) return;
    $('.shut .m', lines[j]).insertAdjacentHTML('afterbegin', readMark); $('.facts', main).innerHTML = factsOf(d); footing(d, foot, all, mem);
  };
  const put = (j) => { const s = lit(j); lines[j].classList.add('open'); $('.shut', lines[j]).inert = true; lines[j].append(s); return s; };
  const clear = (j) => { if (j < 0) return; lines[j].classList.remove('open'); $('.shut', lines[j]).inert = false; $('.slab', lines[j])?.remove(); lines[j].style.height = ''; };

  /* The light moves. One slab leaves the line it was on and crosses the sheet to the next, changing colour on the way, while the lines make room for it. */
  function open(j, focus) {
    if (j === at) j = -1;
    const els = [...lines, foot, all], was = tops(els), old = $('.slab', ol), here = (old ?? lines[Math.max(j, 0)]).getBoundingClientRect(), last = old && $$('.face', old).at(-1), prev = at;
    stop(els); clear(at); at = mem.at = j;
    const s = j < 0 ? null : put(j);
    if (s) intoView(lines[j]);
    const now = tops(els), box = s?.getBoundingClientRect();
    slide(els, was, now);
    if (s) { light(j); mark(prev); mark(j); say(`${headline(d.seven[j]).text}, open`); } else mark(prev);
    if (focus) $(j < 0 ? '.shut button' : '.fold', lines[j < 0 ? prev : j]).focus({ preventScroll: true });
    if (!s || still()) { if (s) fade(s.firstChild); return; }
    /* The glass and the photograph dissolve into the next; words never lie over other words, so the old ones go first. */
    const words = (f) => $$(':scope > :not(.shot)', f);
    if (last) { last.inert = true; last.classList.add('ghost'); s.prepend(last); words(last).forEach((e) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' })); }
    const next = $$('.face', s).at(-1); fade(next, last ? 320 : 200); words(next).forEach((e) => fade(e, 240, last ? 130 : 60));
    const y = here.top - box.top - (was[j] - now[j]);
    lines[j].style.height = `${lines[j].offsetHeight}px`;
    const a = s.animate([{ transform: `translateY(${y}px)`, height: `${here.height}px` }, { transform: 'none', height: `${box.height}px` }], spring());
    a.finished.then(() => { if (!s.isConnected) return; $('.ghost', s)?.remove(); lines[j].style.height = ''; }, () => {});   // a slab already gone leaves the line alone
  }
  ol.addEventListener('click', (e) => {
    const b = e.target.closest('.shut button,.fold'); if (b) open(lines.indexOf(b.closest('.line')), b.matches('.fold') || b === document.activeElement);
    if (e.target.closest('.slab a[href^="#/r/"]')) { mark(at); names(); }
  });
  ol.addEventListener('keydown', (e) => {
    const k = { ArrowDown: 1, ArrowUp: -1 }[e.key], b = e.target.closest('.shut button,.fold'); if (!k || !b) return;
    e.preventDefault(); const to = lines[lines.indexOf(b.closest('.line')) + k]; if (!to) return;
    const c = $(to.classList.contains('open') ? '.fold' : '.shut button', to); c.focus({ preventScroll: true }); intoView(c);
  });
  const names = () => { const s = $('.slab', ol), f = s && $$('.face', s).at(-1); return s && carry({ glass: s, photo: $('.shot', f), head: $('.hl .own', f) }); }; let ready;

  if (at >= 0) { put(at); light(at); if (came >= 0) { ready = names(); requestAnimationFrame(() => $('.hl a', lines[at])?.focus({ preventScroll: true })); } }
  else room.set({ s: d.seven[0].s, t: d.seven[0].a });
  footing(d, foot, all, mem, true);

  /* The end is reached when the seven are read, or when the reader has scrolled to it and half of it has been on screen for a second. */
  let wait = 0;
  const eye = new IntersectionObserver(([x]) => { clearTimeout(wait); if (x.isIntersecting && scrollY > 40) wait = setTimeout(() => { mark(at); finish(d, foot, all, mem); }, 1000); }, { threshold: .5 });
  const woke = () => { if (scrollY > 40) { removeEventListener('scroll', woke); eye.observe(foot); } };
  if (!mem.ended) addEventListener('scroll', woke, { passive: true });
  const low = new IntersectionObserver(([x]) => { document.documentElement.toggleAttribute('data-low', x.isIntersecting); }, { rootMargin: '0px 0px -45% 0px' });
  low.observe(all);
  const follow = () => { const f = $('.yours', foot); if (f) f.outerHTML = yours(d); };
  addEventListener('today:follow', follow);
  leave = () => { eye.disconnect(); low.disconnect(); document.documentElement.removeAttribute('data-low'); clearTimeout(wait); removeEventListener('scroll', woke); removeEventListener('today:follow', follow); };
  return ready;
}

/* ---- the foot of the pane, which is the end of the day ---- */
let told = false;                                          // the choice lasts for this visit
function yours(d) {
  const mine = [...followed()].map((slug) => d.items.filter((i) => i.st?.[0] === slug)).filter((a) => a.length).slice(0, 3);
  return `<div class="yours">${mine.length ? `<h3>Stories you follow</h3><ul>${mine.map((a) => { const [slug, name] = a[0].st, z = a.map((i) => i.z).sort().at(-1); return `<li><a ${storyLink(slug)}>${esc(name)}</a> <span>latest ${when(z, d.date)}</span></li>`; }).join('')}</ul>` : '<p>Follow a story and its changes appear here.</p>'}</div>`;
}
const tell = () => `<button class="pill tell touch" type="button" aria-pressed="${told}">${told ? `${readMark.replace('Read', '')}<span>You will be told when it is ready</span><span class="undo">Undo</span>` : 'Tell me when tomorrow’s edition is ready'}</button>`;
/* "7 of 7" and the time it took are said only of a day that was read; the time stands as it was then. */
function endFacts(d, mem) {
  const n = d.seven.length, k = d.seven.filter((i) => readOf(d.date).has(i.id)).length, all = k === n;
  if (all) mem.took ??= sitting() ?? '';
  return `<span>${k} of ${n}${all ? '' : ' read'}</span> <span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>${all && mem.took ? ` <span>${mem.took}</span>` : ''}`;
}
function footing(d, foot, all, mem, now = false) {
  const n = d.seven.length, k = d.seven.filter((i) => readOf(d.date).has(i.id)).length;
  if (k === n && !mem.ended) return now ? finish(d, foot, all, mem, true) : setTimeout(() => finish(d, foot, all, mem), 700);
  if (mem.ended) { if (now) finish(d, foot, all, mem, true); else $('.end .facts', foot).innerHTML = endFacts(d, mem); return; }
  foot.innerHTML = `<p class="n"><b>${k}</b> <span>of ${n} read</span></p><button class="pill jump touch" type="button">${allOf(d.date)}${icons.down}</button>`;
  $('.jump', foot).onclick = () => { all.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' }); $('h2', all).focus({ preventScroll: true }); };
}
function finish(d, foot, all, mem, quiet = false) {
  if (!foot.isConnected || foot.classList.contains('done')) return;
  mem.ended = true; const n = d.seven.length, h = foot.offsetHeight, els = [$('.date', main), $('.lines', main), all];
  const was = tops(els); stop(els);
  foot.classList.add('done');
  foot.innerHTML = `<div class="end glass"><div><h2>You’re up to date</h2><p class="facts">${endFacts(d, mem)}</p></div>${yours(d)}
    <div class="acts">${tell()}<button class="pill share touch" type="button">Share ${d.date === DAY ? 'today’s' : 'this'} edition</button></div></div>`;
  const acts = $('.acts', foot);
  acts.onclick = (e) => {
    if (e.target.closest('.tell')) { told = !told; $('.tell', acts).outerHTML = tell(); $('.tell', acts).focus(); if (!told) toast('You will not be told'); }
    if (e.target.closest('.share')) share(`${d.date === DAY ? 'Today on Prism' : `Prism, ${day.long(d.date)}`}: ${n} stories. ${headline(d.seven[0]).text}`);
  };
  if (quiet) return;
  say('You’re up to date');
  if (was[2] < innerHeight * .7) scrollBy({ top: tops([all])[0] - was[2], behavior: 'instant' });   // a reader already in the index keeps their place, and the pane grows upward
  slide(els, was, tops(els));
  const end = $('.end', foot); if (still()) return void fade(end);
  end.animate([{ clipPath: `inset(0 0 ${end.offsetHeight - h}px round 28px)`, opacity: 0 }, { opacity: 1, offset: .3 }, { clipPath: 'inset(0 0 0 round 28px)', opacity: 1 }], spring());
  [...end.children].forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { ...spring(), delay: 90 + i * 60, fill: 'backwards' }));
}
