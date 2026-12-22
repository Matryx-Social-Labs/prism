/* Composition 3, By the hour. The day is a length of time, and the reader holds the hour. */
import { $, $$, node, esc, GLASS, lux, time, day, daysBefore, count, still, wide, saved, say } from './sys.js';
import { DAY, loadDay, loadRecord, photo, midnight, latest, markRead, readOf, sitting, followed, toggleFollow, storiesReady, storyLink, offline } from './data.js';
import { mount, place, room, router, brand, icons, dayHref, failed, share } from './chrome.js';
import { DAY_MIN, clamp, clock, clockText, held, rule, scrub } from './hours-rule.js';
import { band, leaf, columns, key, tongue, followBtn } from './hours-band.js';
import { everything } from './hours-list.js';
import { record } from './hours-record.js';

const root = document.documentElement, main = $('#main');
const st = { date: null, m: null, open: null, subj: null, lang: null };   // what the reader left, for the way back
let page = null;                                                          // the page on screen: its loop, observers and listeners end together
mount('top', false);   // on a phone the clock and the ruler are the bar at the top

/* ---- words ---- */
const edition = (date) => (date === DAY ? 'Today’s edition' : `The edition of ${day.long(date)}`);
const readOfSeven = (d) => d.seven.filter((i) => readOf(d.date).has(i.id)).length;
const facts = (d) => { const k = readOfSeven(d); return `<span>${count(d.seven.length, 'story', 'stories')}</span><span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>${k ? `<span>${k} of ${d.seven.length} read</span>` : ''}`; };
const days = (date) => { const a = daysBefore(date, 1), b = day.next(date);
  return `<nav class="days" aria-label="Days"><a class="pill glass touch" ${dayHref(a)} aria-label="${day.long(a)}, the day before">${icons.back}</a>${b > '2026-12-16' ? '' : `<a class="pill glass touch" ${dayHref(b)} aria-label="${day.long(b)}, the day after">${icons.next}</a>`}</nav>`; };
const LABELS = [[0, 'midnight'], [360, '6 am'], [720, 'noon'], [1080, '6 pm'], [1440, 'midnight']];

/* ---- Today ---- */
const shell = (date, inner = '', rest = '', bare = false) => `<div class="day${bare ? ' bare' : ''}"><header class="top"><div class="glassbar chrome glass" aria-hidden="true"></div>
  <div class="bar">${brand}</div><div class="when"><h1>${day.long(date)}</h1><p class="wd">${day.week(date)}</p><p class="facts"></p></div>${days(date)}${inner}</header>${rest}</div>`;
const bones = (date) => shell(date, `<div class="clock bone"></div><div class="sum"></div><div class="ctl"><span class="seat"></span><div class="play bone"></div></div><div class="rule"><div class="ax"><div class="tube bone"></div></div></div>`,
  `<div class="chart" aria-busy="true"><p class="vh">Loading</p><ol class="bands" aria-hidden="true">${'<li class="band ghost"><div class="bone"></div></li>'.repeat(7)}</ol></div><div class="read" aria-hidden="true"><div class="leaf bone"></div></div>`);

async function today(r, { from, back, same, live }) {
  const date = r.date, keep = (back || same) && st.date === date, again = () => { page?.end(); page = null; today(r, { from, back: true, same: true, live }); };
  if (st.date !== date) Object.assign(st, { date, m: null, open: null, subj: null, lang: null });
  document.title = `${date === DAY ? 'Today' : day.long(date)} · readPrism.news`;
  place({ kind: 'app' });
  if (!same) { main.innerHTML = bones(date); $('.day').style.setProperty('--hh', `${$('.top').offsetHeight}px`); }
  let d;
  try { d = await loadDay(date); } catch { if (!live()) return; main.innerHTML = shell(date, '', '<div class="fail"></div>', true); return failed($('.fail'), `${edition(date)} could not load.`, again); }
  if (!live()) return;
  if (d.read_none || !d.seven.length) return empty(d);
  await storiesReady;
  const recs = await Promise.all(d.seven.map((i) => loadRecord(i.id).catch(() => null)));
  if (live()) build(d, recs, { keep, from, again });
}
function empty(d) {
  room.set({ s: null, img: null });
  main.innerHTML = shell(d.date, `<div class="none"><p>No edition today.</p><p>Prism was not reading the news on ${day.long(d.date)}.</p><a class="pill go" ${dayHref(daysBefore(d.date, 1))}>${icons.back}Go to ${day.long(daysBefore(d.date, 1))}</a></div>`, '', true);
}

function build(d, recs, { keep, from, again }) {
  const S = midnight(d.date) - 864e5, max = d.whole ? DAY_MIN : (Date.parse(d.to) - S) / 6e4, failedAll = recs.every((x) => !x), side = wide.matches, label = `${edition(d.date)}, ${count(d.seven.length, 'story', 'stories')}`;
  main.innerHTML = shell(d.date, `<p class="clock" aria-hidden="true"><b></b><i></i></p>
    <p class="sum"><span><b data-k="o"></b><i>outlets</i></span><span><b data-k="r"></b><i>reports</i></span></p>
    <div class="ctl"><span class="seat"></span><button class="pill glass touch play" type="button">Play the day</button></div>`,
    `<div class="chart">${offline ? `<p class="strip glass" role="status"><b>You are offline.</b> This is the page saved at ${time(Date.now())}.</p>` : ''}${failedAll ? '<div class="fail"></div>' : ''}
      ${side ? `<div class="bands" role="tablist" aria-orientation="vertical" aria-label="${label}">${failedAll ? '' : '<div class="sweep" aria-hidden="true"><span class="run"><i class="tide"></i></span></div>'}</div>${failedAll ? '' : key()}` : `<ol class="bands" role="list" aria-label="${label}"></ol>`}</div>
    ${side ? '<div class="read" id="read" role="tabpanel"></div>' : ''}`);
  const top = $('.top'), chart = $('.chart'), pane = $('.read'), sweep = $('.sweep .run'), clockEl = $('.clock'), [num, ap] = [$('b', clockEl), $('i', clockEl)], sumO = $('[data-k=o]'), sumR = $('[data-k=r]'), play = $('.play');
  $('.facts').innerHTML = facts(d);
  const bands = d.seven.map((i, n) => band(i, n + 1, recs[n], d, S)); $('.bands').append(...bands.map((b) => b.el));
  const every = bands.flatMap((b) => b.marks), firstOf = new Map(); for (const x of every) firstOf.set(x.r.pub, Math.min(firstOf.get(x.r.pub) ?? Infinity, x.m));
  const outs = [...firstOf.values()].sort((a, b) => a - b), reps = every.map((x) => x.m).sort((a, b) => a - b), by = (list, m) => { let a = 0, b = list.length; while (a < b) { const c = (a + b) >> 1; if (list[c] <= m) a = c + 1; else b = c; } return a; };
  if (failedAll) { failed($('.fail'), 'The times of these reports could not load.', again); $('.sum').hidden = true; }

  /* The hour, drawn: transforms every frame, words only when they change. */
  let shown = null, mode = 'bands', driving = false;
  const text = (m) => `${clockText(m)}${!d.whole && m >= max ? ', so far' : ''}`;
  const draw = (v) => {
    const end = v >= max - 0.5, m = end ? max : v === hour.goal ? Math.floor(v) : Math.round(v / 5) * 5, x = `translateX(${(v / DAY_MIN) * 100}%)`;
    ruler.set(v); if (sweep) sweep.style.transform = x; for (const b of bands) if (b.run) b.run.style.transform = x;
    room.set({ t: S + Math.min(v, DAY_MIN - 1) * 6e4 });
    if (m === shown) return; shown = m; settle();
    const [t, half] = clock(m); num.textContent = t; ap.textContent = half + (end && !d.whole ? ', so far' : ''); clockEl.classList.toggle('word', !half);
    for (const [e, k, one] of [[sumO, by(outs, m), 'outlet'], [sumR, by(reps, m), 'report']]) { e.textContent = k; e.nextSibling.textContent = k === 1 ? one : `${one}s`; }
    for (const b of bands) {
      const k = by(b.mins, m); if (b.rec) tally(b.n, b.word, b.base + by(b.firsts, m));
      for (; b.in < k; b.in++) b.beads[b.in].classList.add('in'); for (; b.in > k; b.in--) b.beads[b.in - 1].classList.remove('in');
      if (b.id === st.open) fresh(b, m);
    }
    st.m = hour.running || hour.goal >= max - 0.5 ? null : hour.goal;
  };
  const tally = (n, word, o) => { n.textContent = o; word.textContent = o === 1 ? 'outlet' : 'outlets'; };
  /* What the open story says about the hour. */
  const fresh = (b, m = shown) => {
    if (!b.rec) return; const { n, word, by: when, fresh: now, tongues } = b.view, x = b.marks[b.in - 1], langs = new Set(b.marks.slice(0, b.in).map((z) => z.r.lang)).size, said = x ? `Latest: <b>${esc(x.r.name)}</b>, ${esc(tongue(x.r.lang))}, ${time(x.r.at)}` : 'Not reported yet';
    tally(n, word, b.base + by(b.firsts, m)); when.textContent = ` by ${text(m).toLowerCase().replace(', so far', '')}`;
    if (tongues) { tongues.textContent = langs ? `in ${count(langs, 'language')}` : ''; now.innerHTML = said; } else now.innerHTML = langs ? `In ${count(langs, 'language')}. ${said}` : said;
  };
  const hour = held({ max, value: max, draw });
  const ruler = rule({ max, labels: LABELS, label: 'The hour', on: (m, glide) => { if (mode === 'list') { driving = true; clearTimeout(rest); rest = setTimeout(() => { list.seek(m, line()); driving = false; }, 260); list.seek(m, line()); } hour.to(m, glide); },
    text: (m) => `${text(m)}, ${count(by(outs, m), 'outlet')} and ${count(by(reps, m), 'report')} by then` });
  let rest = 0, told = 0; top.append(ruler.el); ruler.say(max);
  const settle = () => { clearTimeout(told); told = setTimeout(() => ruler.say(shown), 160); };

  /* One of the seven is always the one being read: in the pane beside the day, or, on a phone, open in its place. */
  const seen = (b) => { if (markRead(d.date, b.id)) { b.seen.hidden = false; $('.facts').innerHTML = facts(d); } };
  function light(id, { plain = false } = {}) {
    const next = bands.find((b) => b.id === id) ?? bands[0], prev = bands.find((b) => b.id === st.open && b.el.classList.contains('open')); if (next === prev) return;
    if (prev) seen(prev); st.open = next.id;
    const img = side ? turn(next, prev) : unfold(next, prev, plain || still()); room.set({ s: next.item.s, img }); if (shown !== null) fresh(next);
  }
  function turn(next, prev) {
    const glass = GLASS[lux(next.item.o)];
    if (prev) { prev.el.classList.remove('open'); prev.el.setAttribute('aria-selected', false); prev.el.tabIndex = -1; delete prev.el.dataset.s; $('.n', prev.el).className = 'n'; }
    next.el.classList.add('open'); next.el.setAttribute('aria-selected', true); next.el.tabIndex = 0; next.el.dataset.s = next.item.s; $('.n', next.el).className = `n glass ${glass}`; pane.setAttribute('aria-labelledby', next.el.id);
    const was = [...pane.children], el = leaf(next); was.forEach((e) => { e.inert = true; $$('.vt', e).forEach((x) => x.classList.remove('vt')); }); pane.append(el);
    const clear = () => was.forEach((e) => e.remove());
    if (still() || !was.length) clear(); else el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease' }).finished.then(clear, () => {});
    return $('img', el);
  }
  function unfold(next, prev, plain) {
    const was = plain ? null : bands.map((b) => b.el.getBoundingClientRect()), y = next.el.getBoundingClientRect().top;
    if (prev) { prev.el.classList.remove('open', 'lit', 'half'); prev.el.classList.add('unlit'); delete prev.el.dataset.s; prev.more.hidden = true; prev.view.by.textContent = ''; }
    next.el.dataset.s = next.item.s; next.el.classList.remove('unlit'); next.el.classList.add('open', GLASS[lux(next.item.o)]); next.more.hidden = false;
    const pic = $('.pic', next.el); if (!pic.firstChild) pic.innerHTML = photo(next.item.p, '', true);
    if (prev) scrollBy(0, next.el.getBoundingClientRect().top - y);   // the story under the thumb stays there
    if (was) bands.forEach((b, i) => { const now = b.el.getBoundingClientRect(), dy = was[i].top - now.top; if (dy) b.el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.23,1,.32,1)' });
      if (b === next) b.el.animate([{ clipPath: `inset(0 0 ${now.height - was[i].height}px 0 round 24px)` }, { clipPath: 'inset(0 0 0 0 round 24px)' }], { duration: 480, easing: 'cubic-bezier(.23,1,.32,1)' }); });
    return $('img', pic);
  }
  bands.forEach((b, i) => {
    b.el.addEventListener('click', (e) => {
      if (b.lane.dataset.dragged) return e.preventDefault(); if (e.metaKey || e.ctrlKey) return;
      if (!b.el.classList.contains('open')) { e.preventDefault(); e.stopPropagation(); light(b.id); if (!side) say(`${b.h.text}, open`); return; }
      if (e.target.closest('.lane')) { const a = $('.ax', b.lane).getBoundingClientRect(); hour.to(((e.clientX - a.left) / a.width) * DAY_MIN, 70); }
    });
    if (side) b.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('.leaf:last-child .go', pane).focus(); return; }
      const to = { ArrowDown: bands[i + 1], ArrowUp: bands[i - 1], Home: bands[0], End: bands.at(-1) }[e.key]; if (!to) return; e.preventDefault(); light(to.id); to.el.focus();
    }); else b.link.addEventListener('focus', () => { if (b.link.matches(':focus-visible')) light(b.id, { plain: true }); });
    scrub(b.lane, $('.ax', b.lane), (p, glide) => hour.to(p * DAY_MIN, glide));
  });

  /* Play, and stop at any touch. */
  const labelPlay = (on) => { play.textContent = on ? 'Stop' : 'Play the day'; play.setAttribute('aria-pressed', on); };
  play.addEventListener('click', () => { if (play.dataset.halt) return delete play.dataset.halt; labelPlay(true); hour.play(0, max, 7000, undefined, () => labelPlay(false)); });
  const halt = (e) => { if (e.type !== 'wheel') delete play.dataset.halt; if (!hour.running || play.getAttribute('aria-pressed') !== 'true') return; if (e.type === 'keydown' && ['Tab', 'Shift'].includes(e.key)) return; if (e.target.closest?.('.play')) { play.dataset.halt = 1; if (e.type === 'keydown') setTimeout(() => delete play.dataset.halt, 400); } hour.stop(); };

  /* The end of the day, then everything in it. */
  const end = closing(d), list = everything(d, { S, max, st }); $('.day').append(end, list.el);

  /* What the scroll does: the clock shrinks into the bar; the end closes the day; the list carries the hour with it. */
  let H = 0, stick = 0, sh = 0, dx = 0, dy = 0, k = 1, tick = 0;
  const line = () => (side ? 330 : 250);
  const measure = () => {
    const cs = getComputedStyle(top); stick = parseFloat(cs.getPropertyValue('--stick')); sh = parseFloat(cs.getPropertyValue('--sh')); H = top.offsetHeight; $('.day').style.setProperty('--hh', `${H}px`);
    const seat = $('.seat'); k = seat.offsetHeight / clockEl.offsetHeight; dx = off(seat, 'offsetLeft') - clockEl.offsetLeft; dy = off(seat, 'offsetTop') - clockEl.offsetTop; columns(bands, chart); slide();
  };
  const off = (e, p) => { let v = 0; while (e && e !== top) { v += e[p]; e = e.offsetParent; } return v; };
  const slide = () => {
    const p = clamp(scrollY / Math.max(1, H - sh - stick), 0, 1), e = p * p * (3 - 2 * p);
    clockEl.style.transform = `translate(${dx * e}px,${dy * e}px) scale(${1 - (1 - k) * e})`; top.style.setProperty('--p', p.toFixed(3)); top.classList.toggle('stuck', p > 0.96); play.inert = !side && p > 0.6;
  };
  const onScroll = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; slide(); if (mode === 'list' && !driving) { const m = list.at(line()); if (m !== null) hour.to(m, 90); } }); };
  const life = new AbortController(), sig = { signal: life.signal, passive: true };
  addEventListener('scroll', onScroll, sig); addEventListener('scrollend', onScroll, sig);
  for (const ev of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(ev, halt, { ...sig, capture: true });
  const closes = new IntersectionObserver(([e]) => { const on = e.isIntersecting; root.classList.toggle('closed', on); end.classList.toggle('on', on); if (on) { seen(bands.find((b) => b.id === st.open)); $('.facts', end).innerHTML = endFacts(d); if (hour.value < max) hour.to(max, 160); } }, { rootMargin: '-45% 0px -45% 0px' });
  let opens = null; const watch = () => { opens?.disconnect(); opens = new IntersectionObserver(([e]) => { const left = mode === 'list' && !e.isIntersecting; mode = e.isIntersecting ? 'list' : 'bands'; if (mode === 'list') { onScroll(); setTimeout(onScroll, 160); } top.classList.toggle('in-list', e.isIntersecting); if (left && e.boundingClientRect.top > 0) hour.to(max, 160); }, { rootMargin: `-${line()}px 0px -${Math.max(0, innerHeight - line() - 1)}px 0px` }); opens.observe(list.host); };
  closes.observe(end); watch(); addEventListener('resize', () => { measure(); watch(); }, sig);
  wide.addEventListener('change', again, { signal: life.signal });
  addEventListener('today:read', (e) => $(`[data-item="${CSS.escape(e.detail.id)}"] .meta`, list.host)?.insertAdjacentHTML('beforeend', '<b class="seen">Read</b>'), sig);
  document.addEventListener('click', act, { signal: life.signal });

  const m0 = keep ? st.m : null; measure(); light(keep && bands.some((b) => b.id === from?.id) ? from.id : st.open ?? bands[0].id, { plain: true }); hour.now(m0 ?? max);
  /* On the way back the photograph and the headline go home to the pane, the band or the row they came from. */
  if (keep && from?.page === 'record') morph((side ? st.open === from.id && pane.lastChild : bands.find((b) => b.id === from.id)?.el) || $(`.hours [data-item="${CSS.escape(from.id)}"]`));
  else if (!keep && !failedAll && !still()) { hour.now(0); hour.play(0, max, 1600, (p) => 1 - (1 - p) ** 2.6); }
  document.fonts.ready.then(() => page?.life === life && measure());
  setTimeout(() => bands.forEach((b) => { if (b.item.p?.[0]) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = b.item.p[0]; } }), 2500);
  page = { life, follows() { $('.mine', end).innerHTML = mine(d); }, end() { life.abort(); hour.end(); closes.disconnect(); opens.disconnect(); root.classList.remove('closed', 'holding'); } };
}

/* ---- the end ---- */
const endFacts = (d) => { const t = sitting(), k = readOfSeven(d), of = d.seven.length; return `<span><b>${k} of ${of}</b>${k < of ? ' read' : ''}</span><span>${d.whole ? 'updated' : 'last read'} ${time(d.to)}</span>${t && k === of ? `<span>read in ${t}</span>` : ''}`; };
function mine(d) {
  const list = [...followed()].map((s) => d.items.find((i) => i.st?.[0] === s)).filter(Boolean).slice(0, 3);
  return list.length ? `<h3>Stories you follow</h3><ul>${list.map((i) => `<li><a ${storyLink(i.st[0])}><span>${esc(i.st[1])}</span><span>${latest(i, d.date)}</span></a></li>`).join('')}</ul>` : '<p>Follow a story and its changes appear here.</p>';
}
function closing(d) {
  return node(`<section class="end" aria-labelledby="end-h"><h2 id="end-h">You’re up to date${d.whole ? '' : ' so far'}</h2><p class="facts">${endFacts(d)}</p>
    <div class="mine">${mine(d)}</div>
    <div class="acts">${tell(saved.get('today.tell', false))}<button class="pill glass touch" type="button" data-act="share">Share ${d.date === DAY ? 'today’s' : 'this'} edition</button></div></section>`);
}
const tell = (on) => (on ? `<p class="told" tabindex="-1"><span>You’ll be told when tomorrow’s edition is ready.</span><button class="pill glass touch" type="button" data-act="untell">Undo</button></p>` : `<button class="pill glass touch tell" type="button" data-act="tell">Tell me when tomorrow’s edition is ready</button>`);
function act(e) {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'share') return share(`${st.date === DAY ? 'Today on Prism' : 'Prism'}, ${day.long(st.date)}`, st.date === DAY ? '#/' : `#/day/${st.date}`);
  const on = a === 'tell'; saved.set('today.tell', on); const old = $(on ? '.tell' : '.told'), now = node(tell(on)); old.replaceWith(now); $('button', now)?.focus() ?? now.focus(); say(on ? 'You’ll be told when tomorrow’s edition is ready' : 'Undone');
}

/* ---- shared by both pages ---- */
document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-follow]'); if (!f) return; const on = toggleFollow(f.dataset.follow);
  $$(`[data-follow="${CSS.escape(f.dataset.follow)}"]`).forEach((b) => { b.setAttribute('aria-pressed', on); b.innerHTML = `${on ? icons.followed : icons.follow}<span>${on ? 'Following' : 'Follow'}</span>`; }); page?.follows?.(); say(on ? 'Following' : 'No longer following');
});
/* The headline and the photograph that were pressed are the ones that grow into the record. */
export function morph(el) { $$('.vt').forEach((x) => x.classList.remove('vt')); if (el) $$('[data-vt]', el).forEach((x) => x.classList.add('vt')); }
document.addEventListener('click', (e) => { const a = e.target.closest('main a'); if (a) morph(a.getAttribute('href')?.startsWith('#/r/') ? a.closest('[data-item]') : null); }, true);

let turnNo = 0;
router(async (r, how) => {
  page?.end(); page = null; const me = ++turnNo, live = () => me === turnNo;   // a page that was left while it loaded does not draw over the next one
  if (r.page !== 'record') return today(r, { ...how, live });
  const p = await record(r, { ...how, live }, { main, st, morph, followBtn }); if (live()) page = p; else p?.end();
});
