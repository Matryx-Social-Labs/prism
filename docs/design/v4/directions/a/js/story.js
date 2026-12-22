import { $, $$, esc, web, icon, n, count, at, dayKey, day, lux, GLASS, SUBJECTS, LANGS, node, wide, say, lightAt, litFrom, lightUp } from './util.js';
import { state, headline, loadStory } from './data.js';
import { arrive, fan, makeRoom } from './motion.js';
import { images } from './list.js';
import { ambience } from './ambience.js';

/* The hour a development stands at is the hour of its first report. */
const firstAt = ({ d, r }) => r[0][0][2] || d.at;
/* A day is lit like its brightest pane: by its most widely reported development. */
const outlets = (r) => new Set(r.map(([x]) => x[0])).size;
const widest = (devs) => Math.max(...devs.map(({ r }) => outlets(r)));

/* Builds one story's layer. The hero needs only the index, so it is on screen at once; the reports follow. */
export function buildStory(s, { onDays, onDay }) {
  const g = GLASS[lux(s.outlets)], h = headline(s);
  const el = node(`<section class="story" data-s="${s.subject}" data-slug="${s.slug}" tabindex="-1" aria-label="${esc(h.text)}"><div class="wash"><canvas></canvas><canvas></canvas><i class="sun"></i></div><div class="edge"></div><div class="body">
    <div class="hero">${s.photo ? `<figure><img src="${web(s.photo[0])}" style="object-position:${esc(s.photo[3])}" alt="" referrerpolicy="no-referrer"><figcaption class="glass chrome"><a href="${web(s.photo[2])}" target="_blank" rel="noopener">Photo: ${esc(s.photo[1])}</a></figcaption></figure>` : ''}
      <div class="slab glass ${g}"><p class="subject">${SUBJECTS[s.subject]}<span>Headline by ${esc(h.by || 'Prism')}</span></p><h1 lang="${h.lang}">${esc(h.text)}</h1>
        <p class="facts">${n(s.reports, 'report')}${n(s.outlets, 'outlet')}${n(s.languages, 'language')}${n(s.days, 'day')}</p>
        <div class="acts"><div class="seg" role="group" aria-label="Order"><i></i><button data-order="new" aria-pressed="true">Latest first</button><button data-order="old" aria-pressed="false">From the start</button></div>
          <button class="pill follow desk" data-act="follow" aria-pressed="${state.followed.has(s.slug)}"></button></div></div></div>
    <div class="chips langs" role="group" aria-label="Language of the reports"></div>
    <div class="time" aria-busy="true"><div class="day"><div class="devs"><div class="dev glass unlit" style="min-height:180px"></div></div></div></div></div></section>`);
  images(el);
  const view = { el, s, data: null, order: 'new', lang: s.langs[state.lang] && state.lang !== 'en' ? state.lang : null, days: [] };
  const time = $('.time', el);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) fill(e.target); }), { root: el, rootMargin: '1100px 0px' });

  function group() {
    const m = new Map();
    for (const d of view.data.devs) {
      const r = view.lang ? d.r.map((x, i) => [x, i]).filter(([x]) => x[4] === view.lang) : d.r.map((x, i) => [x, i]);
      if (!r.length) continue;
      const k = dayKey(d.at); if (!m.has(k)) m.set(k, []);
      m.get(k).push({ d, r });
    }
    const days = [...m].map(([k, devs]) => ({ k, devs, n: devs.reduce((a, x) => a + x.r.length, 0) })).sort((a, b) => (a.k < b.k ? 1 : -1));
    if (view.order === 'old') { days.reverse(); days.forEach((x) => x.devs.reverse()); }
    return days;
  }
  function render(focusDay) {
    view.days = group(); io.disconnect();
    time.removeAttribute('aria-busy');
    const gap = (i) => Math.round(Math.abs(new Date(view.days[i - 1].k) - new Date(view.days[i].k)) / 864e5) - 1;
    time.innerHTML = view.days.map((x, i) => `${i && gap(i) ? `<p class="quiet" style="--gap:${Math.min(12, gap(i))}"><span>${count(gap(i), 'day')} without a report${view.lang ? ` in ${LANGS[view.lang][1]}` : ''}</span></p>` : ''}<section class="day" data-d="${x.k}" style="min-height:${x.devs.length * (wide.matches ? 170 : 230) + 80}px" aria-label="${day.long(x.k)}"></section>`).join('')
      + `<p class="end">${view.order === 'new' ? `The first report here is from ${day.long(view.days[view.days.length - 1].k)}.` : `The latest report here is from ${day.long(view.days[view.days.length - 1].k)}.`} Prism writes the headline of each development; every report keeps its outlet’s own words.</p>`;
    view.sections = $$('.day', time);
    view.sections.slice(0, 2).forEach(fill);
    view.sections.forEach((x) => io.observe(x));
    const shown = view.days.reduce((a, x) => a + x.n, 0);
    langs(shown);
    onDays?.(view);
    if (focusDay) seek(focusDay);
  }
  function fill(sec) {
    if (sec.firstChild) return;
    const x = view.days[view.sections.indexOf(sec)];
    const l = lux(widest(x.devs));
    sec.innerHTML = `<header class="date glass chrome"><b data-lux="${l}">${day.num(x.k)}</b><span>${day.long(x.k).replace(/^\d+ /, '')}</span><em>${count(x.n, 'report')}</em></header>
      <div class="devs">${devs(x)}</div>`;
    images(sec);
    sec.style.minHeight = '';
    io.unobserve(sec);
    soon();
  }
  const alone = (r) => r.length === 1 && ['en', state.lang].includes(r[0][0][4]);
  /* One development is one pane, lit by the same rule as the list: how many outlets reported it. */
  function dev({ d, r }, k, pair, second) {
    const outs = outlets(r), g = GLASS[lux(outs)], big = outs >= 3, show = wide.matches && big ? 3 : 2;
    const all = r.length <= show + 1 || view.openDevs?.has(d.id), first = all ? r : r.slice(0, show), rest = r.length - first.length;
    const own = alone(r), pic = big && r.find(([x]) => x[5]);
    const light = litFrom(firstAt({ d, r })), sheets = rest > 0 ? `;--sheets:${Math.min(3, rest)}` : '';
    return `<article class="dev glass ${g}${big ? ' big' : ''}${pair ? ' pair' : ''}${own ? ' own-only' : ''}" data-dev="${d.id}" style="${light}${sheets}">${second ? '' : `<span class="hr" aria-hidden="true">${at(r[0][0][2], k)}</span>`}${pic ? shot(d, pic) : ''}
      ${own ? '' : `<header><h3>${esc(d.t)}</h3>${r.length > 1 ? `<p class="facts">${n(r.length, 'report')}${n(outs, 'outlet')}</p>` : ''}</header>`}
      <ol class="reps${(first.length + (rest > 0 ? 1 : 0)) % 2 ? ' odd' : ''}">${first.map((x) => rep(d, x, k, r.length, !big)).join('')}${rest > 0 ? more(d, rest) : ''}</ol></article>`;
  }
  const shot = (d, [x, i]) => `<a class="shot" href="#/s/${s.slug}/${d.id.slice(0, 8)}/${i}" tabindex="-1"><img src="${web(x[5])}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async"><span class="by glass chrome">Photo: ${esc(outlet(x))}</span></a>`;
  /* Reports not shown yet are sheets under the pane; their edges show. */
  const more = (d, rest) => `<li class="hid"><button class="more touch" data-more="${d.id}"><span>${count(rest, 'more report', 'more reports')}</span>${icon.down}</button>${[1, 2, 3].slice(0, Math.min(3, rest)).map((q) => `<i style="--k:${q}"></i>`).join('')}</li>`;
  const outlet = (x) => (view.data.outlets[x[0]] || [x[0]])[0];
  function rep(d, [x, i], k, total, small) {
    const name = outlet(x), pic = small && x[5];   // in a small pane each outlet's photograph stands in its own row, which is its credit
    return `<li class="rep touch${pic ? ' pic' : ''}" data-rep="${d.id}:${i}"><a href="#/s/${s.slug}/${d.id.slice(0, 8)}/${i}"><span class="words"><span class="who">${esc(name)} <time>${at(x[2], k)}</time>${i === 0 && total > 1 ? '<span class="n">first</span>' : ''}</span><span class="own" lang="${x[4]}">${esc(x[1])}</span></span>${pic ? `<img class="th" src="${web(x[5])}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async">` : ''}</a>
      <a class="out" href="${web(x[3])}" target="_blank" rel="noopener" aria-label="Read at ${esc(name)}, opens the publisher’s site">${icon.out}</a></li>`;
  }
  /* On a desktop two small panes share a row when they will be about as tall as each other, so neither is mostly empty glass.
     Time still reads left to right, top to bottom. */
  const small = ({ r }) => outlets(r) < 3;
  const tall = ({ d, r }) => (alone(r) ? 45 + r[0][0][1].length + (r[0][0][5] ? 155 : 0) : 60 + d.t.length + r.slice(0, 3).reduce((a, [q]) => a + (q[5] ? Math.max(120, 45 + q[1].length * 1.4) : 45 + q[1].length * 0.75), 0));
  const alike = (a, b) => { const [p, q] = [tall(a), tall(b)]; return Math.max(p, q) < Math.min(p, q) * 1.35; };
  function devs(x) {
    let html = '';
    for (let i = 0; i < x.devs.length; i++) {
      const a = x.devs[i], b = x.devs[i + 1], pair = b && wide.matches && small(a) && small(b) && alike(a, b);
      html += dev(a, x.k, pair); if (pair) { html += dev(b, x.k, true, true); i++; }
    }
    return html;
  }
  function langs(shown) {
    const e = Object.entries(s.langs).sort((a, b) => b[1] - a[1]), box = $('.langs', el);
    if (e.length < 2) { box.remove(); return; }
    box.innerHTML = `<button class="pill touch glass" data-lang="" aria-pressed="${!view.lang}">All languages</button>${e.map(([k, c]) => `<button class="pill touch glass" data-lang="${k}" aria-pressed="${view.lang === k}" aria-label="${LANGS[k][1]}, ${count(c, 'report')}"><span lang="${k}">${LANGS[k][0]}</span> <small>${c}</small></button>`).join('')}`;
    if (view.touched) say(`${count(shown, 'report')} shown`);
  }
  function seek(k) {
    const i = view.days.findIndex((x) => x.k === k); if (i < 0) return;
    [i - 1, i, i + 1].forEach((j) => view.sections[j] && fill(view.sections[j]));
    const sec = view.sections[i];
    el.scrollTop += sec.getBoundingClientRect().top - (wide.matches ? 0 : -14);
  }
  /* Lay out the reports that were under a pane. */
  function unfold(m, quietly) {
    const ol = m.closest('.reps'), id = m.dataset.more, pane = m.closest('.dev'), sec = m.closest('.day'), x = view.days[view.sections.indexOf(sec)], { d, r } = x.devs.find((q) => q.d.id === id), had = ol.children.length - 1;
    const after = [...$$('.dev', sec).slice($$('.dev', sec).indexOf(pane) + 1), ...$$('.day,.quiet', time).filter((q) => sec.compareDocumentPosition(q) & 4)].filter((q) => q.getBoundingClientRect().top < innerHeight).slice(0, 8), was = after.map((q) => q.getBoundingClientRect().top);
    (view.openDevs ??= new Set()).add(id);
    m.closest('li').remove(); ol.classList.toggle('odd', r.length % 2 === 1); pane.style.removeProperty('--sheets');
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
  view.setLang = (l) => { view.lang = l || null; view.touched = true; const y = el.scrollTop; render(); el.scrollTop = Math.min(y, time.offsetTop); arrive(time); };
  view.destroy = () => { io.disconnect(); el.remove(); };
  const segment = () => { const b = $(`[data-order="${view.order}"]`, el), i = $('.seg i', el); if (!b?.offsetWidth) return; i.style.width = b.offsetWidth - 8 + 'px'; i.style.transform = `translateX(${b.offsetLeft + 4}px)`; };
  view.segment = segment;
  view.followLabel = () => { const b = $('.follow', el), on = state.followed.has(s.slug); if (b) { b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${on ? icon.followed : icon.follow}<span>${on ? 'Following' : 'Follow'}</span>`; } };
  view.followLabel();

  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-order]'), l = e.target.closest('[data-lang]'), m = e.target.closest('[data-more]');
    if (o) view.setOrder(o.dataset.order);
    if (l) { view.setLang(l.dataset.lang); $(`[data-lang="${l.dataset.lang}"]`, el)?.focus({ preventScroll: true }); }
    if (m) unfold(m);
  });
  /* The light stands at the hour printed on the pane being read, and that pane takes it on its rim. */
  const sunEl = $('.sun', el), cast = ambience($$('.wash canvas', el));
  const shine = (t) => { sunEl.style.transform = lightAt(t); lightUp(sunEl, t); };
  shine(s.at); cast($('.hero figure img', el));
  const under = (els, line) => { let lo = 0, hi = els.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (els[m].getBoundingClientRect().top <= line) lo = m; else hi = m - 1; } return lo; };
  let raf = 0, lit = null;
  function soon() {
    raf ||= requestAnimationFrame(() => {
      raf = 0; if (!view.sections) return;
      el.classList.toggle('past', el.scrollTop > time.offsetTop - 40);
      const line = innerHeight * 0.36, i = under(view.sections, line), day = view.days[i], panes = $$('.dev', view.sections[i]), top = el.scrollTop < innerHeight * 0.4;
      let k = panes.length ? under(panes, line) : -1;
      if (k > 0 && !$('.hr', panes[k])) { const b = panes[k].getBoundingClientRect(); if (line < b.top + b.height / 2) k--; }   // of two side by side, the left is read first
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

  view.ready = loadStory(s.slug).then((d) => { view.data = d; render(); return view; }).catch(() => {
    time.removeAttribute('aria-busy');
    time.innerHTML = '<div class="empty glass"><h2>The reports did not load</h2><p>Check your connection, then try again.</p><button class="pill" data-act="retry">Try again</button></div>';
    throw new Error('story data');
  });
  return view;
}

/* Every day from the first to the last, so an empty week looks empty. */
export function calendar(view) {
  const has = new Map(view.days.map((x) => [x.k, x])), ks = [...has.keys()].sort(), out = [];
  for (let k = ks[0]; k <= ks[ks.length - 1]; k = day.next(k)) {
    const x = has.get(k);
    out.push({ k, n: x?.n || 0, wide: x ? widest(x.devs) : 0, head: x && x.devs.reduce((a, b) => (b.r.length > a.r.length ? b : a)).d.t });
  }
  return out;
}
