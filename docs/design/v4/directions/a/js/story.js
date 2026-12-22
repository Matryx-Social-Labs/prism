import { $, $$, esc, tongue, web, icon, n, count, at, dayKey, day, lux, GLASS, SUBJECTS, LANGS, KINDS, node, wide, say, LOGO, MARK, lightAt, litFrom, lightUp, kind, named } from './util.js';
import { state, headline, loadStory } from './data.js';
import { arrive, fan, makeRoom } from './motion.js';
import { watchPhotos, soft } from './list.js';
import { credit } from './front.js';
import { ambience, sun } from './ambience.js';

/* The hour a development stands at is the hour of its first report. */
const firstAt = ({ d, r }) => r[0][0][2] || d.at;
/* A day is lit like its brightest pane: by its most widely reported development. */
const outlets = (r, names) => new Set(r.map(([x]) => names[x[0]][2])).size;
const widest = (devs, names) => Math.max(...devs.map(({ r }) => outlets(r, names)));

/* While the reports load, their places are there in the story's own glass; how many are coming is known, so it is said. */
const ghosts = (s) => `<section class="day wait"><header class="date glass chrome"><b></b><span>Loading</span><em>${count(s.reports, 'report')}</em></header><div class="devs" aria-hidden="true">${['big', 'pair', 'pair', ''].map((k, i) => `<i class="dev glass unlit ghost ${k}" style="--i:${i}"></i>`).join('')}</div></section>`;
/* What a reader chose or unfolded in a story is kept while the page is open, so closing a story does not undo it. */
const kept = new Map();
export const forgetLang = () => kept.forEach((k, slug) => kept.set(slug, { ...k, lang: undefined }));

/* Builds one story's layer. The hero needs only the index, so it is on screen at once; the reports follow. */
export function buildStory(s, { onDays, onDay }) {
  const g = GLASS[lux(s.outlets)], h = headline(s), was = kept.get(s.slug) || {};
  const el = node(`<section class="story" data-s="${s.subject}" data-slug="${s.slug}" tabindex="-1" aria-label="${esc(h.text)}"><div class="wash"><canvas></canvas><canvas></canvas><i class="sun"><b></b><b></b></i></div><div class="edge"></div><div class="up-story glass chrome">${LOGO}<button class="pill" data-act="back">${icon.back}All stories</button></div><div class="body">
    <div class="hero">${wide.matches ? '' : MARK}${s.photo ? `<figure><img src="${web(s.photo[0])}" style="object-position:${esc(s.photo[3])}" alt="" referrerpolicy="no-referrer"><figcaption class="glass chrome"><a href="${web(s.photo[2])}" target="_blank" rel="noopener">${credit(s)}</a></figcaption></figure>${soft(s)}` : ''}
      <div class="slab glass ${g}"><p class="subject">${SUBJECTS[s.subject]}<span>Headline by ${esc(h.by || 'Prism')}</span></p><h1 ${tongue(h.lang, h.text)}>${esc(h.text)}</h1>${h.by ? `<p class="said name" lang="en">${esc(h.story)}</p>` : ''}
        <div class="line"><p class="facts">${n(s.reports, 'report')}${n(s.outlets, 'outlet')}${n(s.languages, 'language')}${n(s.days, 'day')}</p>
        <div class="acts"><div class="seg" role="group" aria-label="Order"><i></i><button data-order="new" aria-pressed="${was.order !== 'old'}">Latest first</button><button data-order="old" aria-pressed="${was.order === 'old'}">From the start</button></div>
          <button class="pill follow desk" data-act="follow" aria-pressed="${state.followed.has(s.slug)}"></button></div></div></div></div>
    <div class="chips langs" role="group" aria-label="Which reports are shown"></div>
    <div class="time" tabindex="-1"></div></div></section>`);
  watchPhotos(el);
  const view = { el, s, data: null, order: 'new', kind: null, openDevs: new Set(), days: [], ...was, lang: was.lang !== undefined ? was.lang : s.langs[state.lang] && state.lang !== 'en' ? state.lang : null };
  const time = $('.time', el);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) fill(e.target); }), { root: el, rootMargin: '1800px 0px' });

  function group() {
    /* A development stands on the day it began. A day's figure is the reports published on that calendar day in India, whichever development they are of. */
    const m = new Map(), tally = new Map(), names = view.data.outlets;
    for (const d of view.data.devs) {
      const r = d.r.map((x, i) => [x, i]).filter(([x]) => !view.lang || x[4] === view.lang);
      if (!r.length || (view.kind && d.k !== view.kind)) continue;
      const k = dayKey(d.at), w = outlets(r, names); if (!m.has(k)) m.set(k, []);
      m.get(k).push({ d, r });
      for (const [x] of r) { const p = dayKey(x[2] || d.at), c = tally.get(p); tally.set(p, { n: (c?.n || 0) + 1, wide: Math.max(c?.wide || 0, w) }); }
    }
    view.tally = tally;
    const days = [...m].map(([k, devs]) => ({ k, devs, n: tally.get(k)?.n || 0 })).sort((a, b) => (a.k < b.k ? 1 : -1));
    if (view.order === 'old') { days.reverse(); days.forEach((x) => x.devs.reverse()); }
    return days;
  }
  function render(focusDay) {
    view.days = group(); io.disconnect();
    time.removeAttribute('aria-busy');
    const which = `${view.lang ? ` in ${LANGS[view.lang][1]}` : ''}${view.kind ? ' of this kind' : ''}`;
    const quiet = (i) => {
      if (!i) return '';
      const [a, z] = [view.days[i - 1].k, view.days[i].k].sort(), between = []; for (let k = day.next(a); k < z; k = day.next(k)) between.push(k);
      if (!between.length) return '';
      const late = between.reduce((t, k) => t + (view.tally.get(k)?.n || 0), 0);
      return `<p class="quiet" style="--gap:${Math.min(12, between.length)}"><span>${count(between.length, 'day')} ${late ? `with nothing new${which}, only ${count(late, 'more report')} on earlier news` : `without a report${which}`}</span></p>`;
    };
    time.innerHTML = view.days.map((x, i) => `${quiet(i)}<section class="day" data-d="${x.k}" style="min-height:${x.devs.length * (wide.matches ? 170 : 230) + 80}px" aria-label="${day.long(x.k)}"></section>`).join('')
      + `<p class="end">${view.order === 'new' ? `The first report here is from ${day.long(view.days[view.days.length - 1].k)}.` : `The latest report here is from ${day.long(view.days[view.days.length - 1].k)}.`} Prism writes the headline of each development; every report keeps its outlet’s own words.</p>`;
    view.sections = $$('.day', time);
    view.sections.slice(0, 2).forEach((x) => fill(x, true));
    view.sections.forEach((x) => io.observe(x));
    chips([...view.tally.values()].reduce((a, x) => a + x.n, 0));
    onDays?.(view);
    if (focusDay) seek(focusDay);
  }
  /* A day can hold forty developments, too much to lay out in one frame of a scroll, so off screen it is filled between frames, a row at a time, for as long as
     SPARE ms: a fast machine lays out several rows in that, a slow phone one. The row is laid out here (offsetHeight), not in the next frame.
     `whole` is for a day that is needed now. */
  const SPARE = 5, soonish = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 160 }) : (f) => setTimeout(f, 16);
  const left = new WeakMap();
  function fill(sec, whole) {
    if (!left.has(sec)) {
      const x = view.days[view.sections.indexOf(sec)], l = lux(widest(x.devs, view.data.outlets));
      sec.innerHTML = `<header class="date glass chrome"><b data-lux="${l}">${day.num(x.k)}</b><span>${day.long(x.k).replace(/^\d+ /, '')}</span><em>${count(x.n, 'report')}</em></header><div class="devs"></div>`;
      left.set(sec, devs(x)); io.unobserve(sec);
    }
    const q = left.get(sec); if (!q.length) return;
    const box = $('.devs', sec), from = performance.now();
    do { box.insertAdjacentHTML('beforeend', q.splice(0, whole ? q.length : 1).join('')); } while (q.length && box.offsetHeight && performance.now() - from < SPARE);
    if (q.length) soonish(() => sec.isConnected && fill(sec)); else sec.style.minHeight = '';
    soon();
  }
  /* How many cells a development's reports take, so the first can be made wide when a row would end with a gap. */
  const cells = (n) => `${n % 2 ? 'odd' : 'even'} t${n % 3}`;
  const alone = (r) => r.length === 1 && ['en', state.lang].includes(r[0][0][4]);
  /* A development is counted whole, on the day it began. Where that is more than the whole day's count, the pane says how many of its reports are of that day. */
  const ofDay = (r, k) => { const c = r.filter(([x]) => !x[2] || dayKey(x[2]) === k).length; return r.length > (view.tally.get(k)?.n || 0) ? `<span><b>${c}</b> on this day</span>` : ''; };
  /* One development is one pane, lit by the same rule as the list: how many outlets reported it. */
  function dev({ d, r }, k, pair, second) {
    const outs = outlets(r, view.data.outlets), g = GLASS[lux(outs)], big = outs >= 3, show = wide.matches && big ? 3 : 2;
    const all = r.length <= show + 1 || view.openDevs.has(d.id), first = all ? r : r.slice(0, show), rest = r.length - first.length;
    const own = alone(r), pic = big && r.find(([x]) => shown(x, k));
    const light = litFrom(firstAt({ d, r })), sheets = rest > 0 ? `;--sheets:${Math.min(3, rest)}` : '';
    return `<article class="dev glass ${g}${big ? ' big' : ''}${pair || ''}${own ? ' own-only' : ''}" data-dev="${d.id}" style="${light}${sheets}">${second ? '' : `<span class="hr" aria-hidden="true">${at(r[0][0][2], k)}</span>`}${pic ? shot(d, pic) : ''}
      ${own ? '' : `<header>${kind(d.k)}<h3>${esc(d.t)}</h3>${r.length > 1 ? `<p class="facts">${n(r.length, 'report')}${n(outs, 'outlet')}${ofDay(r, k)}</p>` : ''}</header>`}
      <ol class="reps" data-n="${cells(first.length + (rest > 0 ? 1 : 0))}">${first.map((x) => rep(d, x, k, r.length, !big, own)).join('')}${rest > 0 ? more(d, rest) : ''}</ol></article>`;
  }
  /* The first day stands right under the opening photograph, so that one is not shown there again. */
  const shown = (x, k) => x[5] && (x[5] !== s.photo?.[0] || k !== view.days[0].k);
  const shot = (d, [x, i]) => `<a class="shot" href="#/s/${s.slug}/${d.id.slice(0, 8)}/${i}" tabindex="-1"><img src="${web(x[5])}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async"><span class="by glass chrome">Photo: ${esc(outlet(x))}</span></a>`;
  /* Reports not shown yet are sheets under the pane; their edges show. */
  const more = (d, rest) => `<li class="hid"><button class="more touch" data-more="${d.id}"><span>${count(rest, 'more report', 'more reports')}</span>${icon.down}</button>${[1, 2, 3].slice(0, Math.min(3, rest)).map((q) => `<i style="--k:${q}"></i>`).join('')}</li>`;
  const outlet = (x) => named(view.data.outlets[x[0]]);
  function rep(d, [x, i], k, total, small, own) {
    const name = outlet(x), pic = small && shown(x, k);   // in a small pane each outlet's photograph stands in its own row, which is its credit
    return `<li class="rep touch${pic ? ' pic' : ''}" data-rep="${d.id}:${i}"><a href="#/s/${s.slug}/${d.id.slice(0, 8)}/${i}"><span class="words">${own ? kind(d.k) : ''}<span class="who">${esc(name)} <time>${at(x[2], k)}</time>${i === 0 && total > 1 ? '<span class="n">first</span>' : ''}</span><span class="own" ${tongue(x[4], x[1])}>${esc(x[1])}</span></span>${pic ? `<img class="th" src="${web(x[5])}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async">` : ''}</a>
      <a class="out" href="${web(x[3])}" target="_blank" rel="noopener" aria-label="Read at ${esc(name)}, opens the publisher’s site">${icon.out}</a></li>`;
  }
  /* On a desktop two small panes share a row when they will be about as tall as each other, so neither is mostly empty glass; three do in a very wide window.
     Time still reads left to right, top to bottom. */
  const broad = matchMedia('(min-width:1760px)');
  const small = ({ r }) => outlets(r, view.data.outlets) < 3;
  const tall = ({ d, r }, w) => (alone(r) ? 45 + r[0][0][1].length / w + (r[0][0][5] ? 155 * w : 0) : 60 + d.t.length / w + r.slice(0, 3).reduce((a, [q]) => a + (q[5] ? Math.max(120, 45 + (q[1].length * 1.4) / w) : 45 + (q[1].length * 0.75) / w), 0));
  const alike = (row, w) => { const t = row.map((a) => tall(a, w)); return Math.max(...t) < Math.min(...t) * 1.35; };   // w: how much wider than a half of the usual column each would be
  function devs(x) {
    const out = [], fits = (i, k, w) => { const row = x.devs.slice(i, i + k); return row.length === k && row.every(small) && alike(row, w); };
    for (let i = 0, k; i < x.devs.length; i += k) {
      k = broad.matches && fits(i, 3, 1.1) ? 3 : wide.matches && fits(i, 2, broad.matches ? 1.7 : 1) ? 2 : 1;
      out.push(x.devs.slice(i, i + k).map((a, j) => dev(a, x.k, k > 1 && ` pair${k > 2 ? ' trio' : ''}`, j > 0)).join(''));
    }
    return out;
  }
  /* Two counted filters that hold together: each one's numbers are what is left under the other. Kinds stand in the row; languages, up to thirteen, in a menu at its
     head. They are written once and then only recounted, so a row keeps its place and the chip under the finger keeps the focus. */
  const inLang = {};
  function chips(shown) {
    const k = {}, box = $('.langs', el); let kinds = 0, reports = 0;
    Object.keys(inLang).forEach((l) => { inLang[l] = 0; });
    for (const d of view.data.devs) {
      if (!view.kind || d.k === view.kind) d.r.forEach((x) => { inLang[x[4]] = (inLang[x[4]] || 0) + 1; reports++; });
      if (!view.lang || d.r.some((x) => x[4] === view.lang)) { k[d.k] = (k[d.k] || 0) + 1; kinds++; }
    }
    inLang[''] = reports;
    if (!box.firstChild) {
      const ks = Object.keys(k).sort((a, b) => k[b] - k[a]), langs = Object.keys(inLang).length > 2;
      if (ks.length < 2 && !langs) { box.remove(); return; }
      box.innerHTML = `${langs ? '<button class="pill touch glass" data-act="reports-lang" aria-haspopup="menu"></button>' : ''}${ks.length < 2 ? '' : ['', ...ks].map((x) => `<button class="pill touch glass" data-kind="${x}">${x ? `${KINDS[x][1]}${KINDS[x][0]}` : 'All kinds'} <small></small></button>`).join('')}`;
    }
    $$('[data-kind]', box).forEach((b) => { const x = b.dataset.kind, c = x ? k[x] || 0 : kinds; $('small', b).textContent = c.toLocaleString('en-IN'); b.setAttribute('aria-pressed', String((view.kind || '') === x)); b.disabled = !c; });
    const b = $('[data-act]', box);
    if (b) { b.innerHTML = `${view.lang ? `<span lang="${view.lang}">${LANGS[view.lang][0]}</span>` : 'All languages'} <small>${inLang[view.lang || ''].toLocaleString('en-IN')}</small>${icon.down}`; b.classList.toggle('on', !!view.lang); b.setAttribute('aria-label', `Language of the reports: ${view.lang ? LANGS[view.lang][1] : 'all'}, ${count(inLang[view.lang || ''], 'report')}`); }
    $('.hero .facts > span', el).innerHTML = view.lang ? `<b>${s.langs[view.lang].toLocaleString('en-IN')}</b> of ${count(s.reports, 'report')} in ${LANGS[view.lang][1]}` : `<b>${s.reports.toLocaleString('en-IN')}</b> ${s.reports === 1 ? 'report' : 'reports'}`;
    if (view.touched) say(`${count(shown, 'report')} shown`);
  }
  function seek(k) {
    const i = view.days.findIndex((x) => x.k === k); if (i < 0) return;
    [i - 1, i, i + 1].forEach((j) => view.sections[j] && fill(view.sections[j], true));
    const sec = view.sections[i];
    el.scrollTop += sec.getBoundingClientRect().top - (wide.matches ? 0 : -14);
  }
  /* Lay out the reports that were under a pane. */
  function unfold(m, quietly) {
    const ol = m.closest('.reps'), id = m.dataset.more, pane = m.closest('.dev'), sec = m.closest('.day'), x = view.days[view.sections.indexOf(sec)], { d, r } = x.devs.find((q) => q.d.id === id), had = ol.children.length - 1;
    const after = [...$$('.dev', sec).slice($$('.dev', sec).indexOf(pane) + 1), ...$$('.day,.quiet', time).filter((q) => sec.compareDocumentPosition(q) & 4)].filter((q) => q.getBoundingClientRect().top < innerHeight).slice(0, 8), was = after.map((q) => q.getBoundingClientRect().top);
    view.openDevs.add(id);
    m.closest('li').remove(); ol.dataset.n = cells(r.length); pane.style.removeProperty('--sheets');
    ol.insertAdjacentHTML('beforeend', r.slice(had).map((q) => rep(d, q, x.k, r.length, !pane.matches('.big'))).join(''));
    const added = [...ol.children].slice(had);
    if (!quietly) { makeRoom(after, was); fan(added); $('a', added[0]).focus({ preventScroll: true }); }
  }
  /* Bring one report of one development into view, unfolding it if it was under the pane. */
  view.show = (d, i, y = 104) => {
    const k = view.days.find((x) => x.devs.some((q) => q.d === d))?.k; if (!k) return;
    seek(k);
    const p = $(`.dev[data-dev="${d.id}"]`, time), m = p && $('.more', p);
    if (m && !$(`[data-rep="${CSS.escape(`${d.id}:${i}`)}"]`, p)) unfold(m, true);
    if (p) el.scrollTop += p.getBoundingClientRect().top - Math.max(y, 120 - p.offsetHeight);   // a pane that was unfolded may be shorter now
  };
  /* Where the reader is: the pane being read and how high it stands, or how far down the opening of the story. */
  view.place = () => (lit?.isConnected ? { d: view.data.devs.find((x) => x.id === lit.dataset.dev), y: lit.getBoundingClientRect().top } : { top: el.scrollTop });
  view.put = ({ d, y, top }) => { if (d) view.show(d, 0, y); else el.scrollTop = top; };
  view.seek = seek;
  view.setOrder = (o) => { view.order = o; $$('[data-order]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === o))); segment(); const y = el.scrollTop; render(); el.scrollTop = Math.min(y, time.offsetTop); arrive(time); };
  view.pick = (by, v) => { view[by] = v || null; view.touched = true; const y = el.scrollTop; render(); el.scrollTop = Math.min(y, time.offsetTop); arrive(time); };
  view.langItems = (item) => Object.keys(inLang).sort((a, b) => !b - !a || inLang[b] - inLang[a]).map((l) => item('pick-lang', l, l ? `<span lang="${l}">${LANGS[l][0]}</span>` : 'All languages', (view.lang || '') === l, `${l && l !== 'en' ? `${LANGS[l][1]} ` : ''}${inLang[l].toLocaleString('en-IN')}`)).join('');
  view.destroy = () => { kept.set(s.slug, { order: view.order, lang: view.lang, kind: view.kind, openDevs: view.openDevs }); io.disconnect(); el.remove(); };
  const segment = () => { const b = $(`[data-order="${view.order}"]`, el), i = $('.seg i', el); if (!b?.offsetWidth) return; i.style.width = b.offsetWidth - 8 + 'px'; i.style.transform = `translateX(${b.offsetLeft + 4}px)`; };
  view.segment = segment; document.fonts.ready.then(segment);   // the words take their real width when the typeface arrives
  view.followLabel = () => { const b = $('.follow', el), on = state.followed.has(s.slug); if (b) { b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${on ? icon.followed : icon.follow}<span>${on ? 'Following' : 'Follow'}</span>`; } };
  view.followLabel();

  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-order]'), l = e.target.closest('[data-kind]'), m = e.target.closest('[data-more]');
    if (o) view.setOrder(o.dataset.order);
    if (l) view.pick('kind', l.dataset.kind);
    if (m) unfold(m);
  });
  /* The light stands at the hour printed on the pane being read, and that pane takes it on its rim. */
  const sunEl = $('.sun', el), cast = ambience($$('.wash canvas', el)), tint = sun(sunEl, litFrom, lightUp);
  const shine = (t) => { sunEl.style.transform = lightAt(t); tint(t); };
  shine(s.at); cast($('.hero figure img', el));
  const under = (els, line) => { let lo = 0, hi = els.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (els[m].getBoundingClientRect().top <= line) lo = m; else hi = m - 1; } return lo; };
  let raf = 0, lit = null;
  function soon() {
    raf ||= requestAnimationFrame(() => {
      raf = 0; if (!view.sections?.length) return;
      el.classList.toggle('past', el.scrollTop > time.offsetTop - 40);
      const line = innerHeight * 0.36, i = under(view.sections, line), day = view.days[i], panes = $$('.dev', view.sections[i]), top = el.scrollTop < innerHeight * 0.4;
      let k = panes.length ? under(panes, line) : -1;
      if (k > 0 && !$('.hr', panes[k])) { const b = panes[k].getBoundingClientRect(); if (line < b.top + b.height / 2) while (k > 0 && !$('.hr', panes[k])) k--; }   // of those side by side, the left is read first
      const now = top ? undefined : panes[k];
      if (now !== lit) { lit?.classList.remove('now'); now?.classList.add('now'); lit = now; }
      /* The room takes its colours from the photograph being read: the pane's own, or the last one passed. */
      let p = k; while (p > 0 && !$('img:not(.gone)', panes[p])) p--;
      cast(top ? $('.hero figure img', el) : p >= 0 && $('img:not(.gone)', panes[p]));
      onDay?.(day.k);
      if (top) shine(s.at); else if (k >= 0) shine(firstAt(day.devs[k]));
    });
  }
  el.addEventListener('scroll', soon, { passive: true });

  /* Asked again, it takes at least half a second to answer, so a press is seen to do something even when the answer is the same. */
  view.load = (again) => {
    view.data = null; view.sections = null; io.disconnect(); time.setAttribute('aria-busy', 'true'); time.innerHTML = ghosts(s);
    if (again) { time.focus({ preventScroll: true }); say('Loading the reports'); }
    view.ready = Promise.allSettled([loadStory(s.slug), again && new Promise((r) => setTimeout(r, 500))]).then(([got]) => {
      if (got.status === 'fulfilled') { view.data = got.value; render(); return view; }
      const held = time.contains(document.activeElement);
      time.removeAttribute('aria-busy');
      time.innerHTML = `<div class="empty glass" role="alert"><h2>The reports did not load</h2><p>${again ? 'They did not load this time either. ' : ''}Check your connection, then try again.</p><button class="pill" data-act="retry">Try again</button></div>`;
      if (held) $('button', time).focus({ preventScroll: true });
      throw got.reason;
    });
    return view.ready;
  };
  return view;
}

/* Every day from the first to the last, so an empty week looks empty. */
export function calendar(view) {
  const has = new Map(view.days.map((x) => [x.k, x])), ks = [...has.keys(), ...view.tally.keys()].sort(), out = [];
  for (let k = ks[0]; k <= ks[ks.length - 1]; k = day.next(k)) {
    const x = has.get(k);
    const t = view.tally.get(k);
    out.push({ k, on: !!x, n: t?.n || 0, wide: x ? widest(x.devs, view.data.outlets) : t?.wide || 0, head: x && x.devs.reduce((a, b) => (b.r.length > a.r.length ? b : a)).d.t });
  }
  return out;
}
